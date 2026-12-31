import { createMiddleware } from 'hono/factory';
import { sign, verify } from 'hono/jwt';
import type { AppEnv, AuthUser } from '../types';
import { AppError } from './errorHandler';

const UNIT_SECONDS = { s: 1, m: 60, h: 3600, d: 86400 } as const;

const parseDuration = (value: string): number => {
    const match = /^(\d+)([smhd])$/.exec(value);
    if (!match) throw new Error(`Invalid JWT_EXPIRES_IN "${value}": use a number and a unit, such as 7d or 12h`);
    return Number(match[1]) * UNIT_SECONDS[match[2] as keyof typeof UNIT_SECONDS];
};

const getSecret = (env: AppEnv['Bindings']): string => {
    if (!env.JWT_SECRET) throw new Error('JWT_SECRET is not configured');
    return env.JWT_SECRET;
};

export const authMiddleware = createMiddleware<AppEnv>(async (c, next) => {
    const header = c.req.header('Authorization');
    if (!header?.startsWith('Bearer ')) {
        throw new AppError('No token provided', 401);
    }

    const secret = getSecret(c.env);
    let user: AuthUser;
    try {
        user = (await verify(header.slice('Bearer '.length), secret, 'HS256')) as unknown as AuthUser;
    } catch (error) {
        const expired = error instanceof Error && error.name === 'JwtTokenExpired';
        throw new AppError(expired ? 'Token expired' : 'Invalid token', 401);
    }

    c.set('user', user);
    await next();
});

export const generateToken = (user: AuthUser, env: AppEnv['Bindings']): Promise<string> => {
    const iat = Math.floor(Date.now() / 1000);
    return sign({ ...user, iat, exp: iat + parseDuration(env.JWT_EXPIRES_IN || '7d') }, getSecret(env), 'HS256');
};
