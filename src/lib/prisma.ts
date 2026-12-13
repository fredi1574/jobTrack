import { PrismaClient } from "@prisma/client";

declare global {
  var prisma: PrismaClient | undefined;
}

function getDatasourceUrl(): string | undefined {
  const raw = process.env.NEON_DATABASE_URL;
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    // Neon free-tier compute scales to zero and can take >5s to cold-start
    // across regions; increase Prisma's default 5s connect_timeout.
    if (!url.searchParams.has("connect_timeout")) {
      url.searchParams.set("connect_timeout", "30");
    }
    if (!url.searchParams.has("pool_timeout")) {
      url.searchParams.set("pool_timeout", "30");
    }
    return url.toString();
  } catch {
    return raw;
  }
}

const datasourceUrl = getDatasourceUrl();

const prisma =
  globalThis.prisma ??
  new PrismaClient({
    ...(datasourceUrl ? { datasourceUrl } : {}),
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.prisma = prisma;
}

export { prisma };
