import type { ErrorHandler } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { ZodError } from 'zod';

export class AppError extends Error {
    constructor(message: string, readonly statusCode: ContentfulStatusCode) {
        super(message);
    }
}

/** Drizzle wraps D1 errors, so the constraint text can be on the cause. */
export const isConstraintError = (err: unknown, constraint: 'UNIQUE' | 'FOREIGN KEY'): boolean => {
    for (let current = err; current instanceof Error; current = current.cause) {
        if (current.message.includes(`${constraint} constraint failed`)) return true;
    }
    return false;
};

export const errorHandler: ErrorHandler = (err, c) => {
    if (err instanceof AppError) {
        return c.json({ status: 'error', message: err.message }, err.statusCode);
    }

    if (err instanceof ZodError) {
        return c.json({ status: 'error', message: 'Validation failed', errors: err.issues }, 400);
    }

    if (isConstraintError(err, 'FOREIGN KEY')) {
        return c.json({ status: 'error', message: 'Referenced record does not exist' }, 400);
    }

    console.error('Unhandled error:', err);
    return c.json({ status: 'error', message: 'Internal server error' }, 500);
};
