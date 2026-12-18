import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { compare } from "bcryptjs";
import {
  Account,
  getServerSession as originalGetServerSession,
  Session,
  type AuthOptions,
  type User as NextAuthUser,
} from "next-auth";
import { AdapterUser } from "next-auth/adapters";
import { JWT } from "next-auth/jwt";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { cache } from "react";
import { prisma } from "./prisma";
import { checkRateLimit } from "./rate-limit";

function getHeaderValue(
  headers: Record<string, unknown> | undefined,
  name: string,
): string | null {
  if (!headers) return null;
  const val = headers[name] ?? headers[name.toLowerCase()];
  if (typeof val === "string") return val;
  if (Array.isArray(val) && typeof val[0] === "string") return val[0];
  return null;
}

function getRequestClientIp(req: { headers?: Record<string, unknown> } | undefined): string {
  const forwarded = getHeaderValue(req?.headers, "x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = getHeaderValue(req?.headers, "x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

async function refreshAccessToken(token: JWT): Promise<JWT> {
  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID ?? "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        grant_type: "refresh_token",
        refresh_token: token.refreshToken ?? "",
      }),
      signal: AbortSignal.timeout(8_000),
    });

    const refreshed = (await response.json()) as {
      access_token?: string;
      expires_in?: number;
      refresh_token?: string;
      error?: string;
    };

    if (!response.ok) {
      const permanentFailure =
        response.status === 400 ||
        response.status === 401 ||
        refreshed.error === "invalid_grant";
      console.error("Error refreshing access token:", refreshed);
      return {
        ...token,
        ...(permanentFailure ? { refreshToken: undefined } : {}),
        error: "RefreshAccessTokenError",
      };
    }

    return {
      ...token,
      accessToken: refreshed.access_token ?? token.accessToken,
      accessTokenExpires: refreshed.expires_in
        ? Date.now() + refreshed.expires_in * 1000
        : Date.now() + 3600 * 1000,
      refreshToken: refreshed.refresh_token ?? token.refreshToken,
      error: undefined,
    };
  } catch (error) {
    console.error("Error refreshing access token:", error);
    return { ...token, error: "RefreshAccessTokenError" };
  }
}

const baseAdapter = PrismaAdapter(prisma);
const normalizedPrismaAdapter = {
  ...baseAdapter,
  createUser(data: Omit<AdapterUser, "id">) {
    return baseAdapter.createUser!({
      ...data,
      email: data.email.toLowerCase().trim(),
    });
  },
  getUserByEmail(email: string) {
    return baseAdapter.getUserByEmail!(email.toLowerCase().trim());
  },
};

export const authOptions: AuthOptions = {
  adapter: normalizedPrismaAdapter,
  session: {
    strategy: "jwt",
  },
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      authorization: {
        params: {
          prompt: "consent",
          access_type: "offline",
          response_type: "code",
          // Temporarily disabled until Google OAuth verification is complete:
          // scope: "openid email profile https://www.googleapis.com/auth/calendar.events",
        },
      },
    }),
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req): Promise<NextAuthUser | null> {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Please enter both email and password.");
        }

        const lowerCaseEmail = credentials.email.toLowerCase().trim();
        const ip = getRequestClientIp(req);

        const [ipLimit, emailLimit] = await Promise.all([
          checkRateLimit(`login:ip:${ip}`, {
            limit: 20,
            windowMs: 15 * 60 * 1000,
          }),
          checkRateLimit(`login:email:${lowerCaseEmail}`, {
            limit: 10,
            windowMs: 15 * 60 * 1000,
          }),
        ]);

        if (!ipLimit.allowed || !emailLimit.allowed) {
          throw new Error("Too many sign-in attempts. Please try again later.");
        }

        const user = await prisma.user.findUnique({
          where: { email: lowerCaseEmail },
        });

        if (!user || !user.password) {
          throw new Error("Invalid credentials.");
        }

        const isValid = await compare(credentials.password, user.password);
        if (!isValid) {
          throw new Error("Invalid credentials.");
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.type === "oauth" && user.email) {
        const normalizedEmail = user.email.toLowerCase().trim();
        const isEmailVerified = Boolean(
          (profile as { email_verified?: boolean } | undefined)?.email_verified,
        );

        if (!isEmailVerified) {
          return false;
        }

        const existingDbUser = await prisma.user.findUnique({
          where: { email: normalizedEmail },
        });

        if (existingDbUser) {
          const existingAccount = await prisma.account.findFirst({
            where: {
              provider: account.provider,
              providerAccountId: account.providerAccountId,
            },
          });

          if (!existingAccount) {
            if (existingDbUser.password && !existingDbUser.emailVerified) {
              return "/login?error=OAuthAccountNotLinked";
            }

            await prisma.account.create({
              data: {
                userId: existingDbUser.id,
                type: account.type,
                provider: account.provider,
                providerAccountId: account.providerAccountId,
                access_token: account.access_token,
                expires_at: account.expires_at,
                id_token: account.id_token,
                refresh_token: account.refresh_token,
                scope: account.scope,
                session_state: account.session_state,
                token_type: account.token_type,
              },
            });

            await prisma.user.update({
              where: { id: existingDbUser.id },
              data: { emailVerified: new Date() },
            });
          }
        }
      }
      return true;
    },
    async jwt({
      token,
      user,
      account,
    }: {
      token: JWT;
      user?: NextAuthUser | AdapterUser;
      account?: Account | null;
    }): Promise<JWT> {
      if (user) {
        token.id = user.id;
        token.name = user.name;
        token.email = user.email;
      }

      if (account) {
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        token.scope = account.scope;
        token.accessTokenExpires = account.expires_at
          ? account.expires_at * 1000
          : null;
        return token;
      }

      if (
        token.error === "RefreshAccessTokenError" ||
        !token.refreshToken ||
        !token.scope?.includes("calendar")
      ) {
        return token;
      }

      if (
        token.accessTokenExpires &&
        Date.now() < token.accessTokenExpires - 60_000
      ) {
        return token;
      }

      return refreshAccessToken(token);
    },
    async session({
      session,
      token,
    }: {
      session: Session;
      token: JWT;
    }): Promise<Session> {
      if (token && session.user) {
        session.user.id = token.id as string;
        session.user.name = token.name;
        if (token.error) {
          session.error = token.error;
        }
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  events: {
    async linkAccount({ user }) {
      if (user.email) {
        await prisma.user.update({
          where: { id: user.id },
          data: { emailVerified: new Date() },
        });
      }
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};

export const getServerAuthSession: () => Promise<Session | null> = cache(() =>
  originalGetServerSession(authOptions),
);
