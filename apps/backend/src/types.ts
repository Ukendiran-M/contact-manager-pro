import type { DrizzleD1Database } from 'drizzle-orm/d1';

export interface AuthUser {
    userId: string;
    email: string;
    role: string;
}

export interface AppEnv {
    Bindings: {
        DB: D1Database;
        /** Secret: `wrangler secret put JWT_SECRET` (local: .dev.vars) */
        JWT_SECRET: string;
        /** e.g. "7d", "12h" */
        JWT_EXPIRES_IN?: string;
        /** Comma-separated list of allowed frontend origins */
        CORS_ORIGIN?: string;
        /** "true" lets anyone create an account; anything else keeps registration closed */
        ALLOW_REGISTRATION?: string;
    };
    Variables: {
        db: DrizzleD1Database;
        user: AuthUser;
    };
}
