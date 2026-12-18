import { DefaultSession } from "next-auth";
import { DefaultJWT } from "next-auth/jwt";

declare module "next-auth" {
  interface Session extends DefaultSession {
    user?: {
      id: string;
    } & DefaultSession["user"];
    error?: "RefreshAccessTokenError";
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    id?: string;
    accessToken?: string | null;
    refreshToken?: string;
    scope?: string;
    /** Token expiration timestamp in milliseconds since Unix epoch */
    accessTokenExpires?: number | null;
    error?: "RefreshAccessTokenError";
  }
}
