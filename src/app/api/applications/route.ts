import { getServerAuthSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  STALE_STATUSES,
  STALE_THRESHOLD_DAYS,
} from "@/lib/stale-applications";
import type { Prisma } from "@prisma/client";
import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";

const ALLOWED_SORT_FIELDS = new Set([
  "appliedAt",
  "company",
  "position",
  "status",
  "salary",
  "lastStatusChangeDate",
]);

const NULLABLE_SORT_FIELDS = new Set(["salary", "lastStatusChangeDate"]);

export async function GET(request: NextRequest) {
  const startedAt = performance.now();
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";
  const location = searchParams.get("location")?.trim() || "";
  const staleOnly = searchParams.get("stale") === "true";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number.parseInt(searchParams.get("pageSize") || "25", 10) || 25),
  );

  const rawSort = searchParams.get("sort") || "appliedAt";
  const sortField = ALLOWED_SORT_FIELDS.has(rawSort) ? rawSort : "appliedAt";
  const sortDir = searchParams.get("dir") === "asc" ? "asc" : "desc";

  const where: Prisma.ApplicationWhereInput = {
    UserId: session.user.id,
  };

  if (status) {
    where.status = { equals: status, mode: "insensitive" };
  }

  if (location) {
    where.location = { contains: location, mode: "insensitive" };
  }

  if (q) {
    where.OR = [
      { company: { contains: q, mode: "insensitive" } },
      { position: { contains: q, mode: "insensitive" } },
      { location: { contains: q, mode: "insensitive" } },
      { jobSource: { contains: q, mode: "insensitive" } },
    ];
  }

  if (staleOnly) {
    const cutoff = new Date(
      Date.now() - STALE_THRESHOLD_DAYS * 24 * 60 * 60 * 1000,
    );
    where.AND = [
      { status: { in: [...STALE_STATUSES] } },
      {
        OR: [
          { lastStatusChangeDate: { lte: cutoff } },
          { lastStatusChangeDate: null, appliedAt: { lte: cutoff } },
        ],
      },
    ];
  }

  try {
    const [total, items] = await Promise.all([
      prisma.application.count({ where }),
      prisma.application.findMany({
        where,
        select: {
          id: true,
          UserId: true,
          company: true,
          position: true,
          location: true,
          url: true,
          status: true,
          lastStatusChangeDate: true,
          notes: true,
          resumeUrl: true,
          appliedAt: true,
          jobSource: true,
          salary: true,
          interviewDate: true,
          lastRemindedAt: true,
          pinned: true,
        },
        orderBy: [
          { pinned: "desc" },
          NULLABLE_SORT_FIELDS.has(sortField)
            ? { [sortField]: { sort: sortDir, nulls: "last" } }
            : { [sortField]: sortDir },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return NextResponse.json({
      items,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  } catch (error) {
    console.error("Server pagination query error:", error);
    return NextResponse.json(
      { error: "Failed to load applications." },
      { status: 500 },
    );
  } finally {
    metric("applications.search.duration_ms", performance.now() - startedAt);
  }
}
