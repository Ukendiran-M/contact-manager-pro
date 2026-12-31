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

/** Turns validation issues into a message for the user, e.g. "Primary email: Invalid email address". */
export const describeIssues = (issues: ZodError['issues']): string => {
    const messages = issues.map(({ path, message }) => {
        const field = path.filter((part) => typeof part === 'string').at(-1);
        if (!field) return message;
        const words = field.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
        return `${words[0].toUpperCase()}${words.slice(1)}: ${message}`;
    });
    return [...new Set(messages)].slice(0, 3).join('. ') || 'Validation failed';
};

export const errorHandler: ErrorHandler = (err, c) => {
    if (err instanceof AppError) {
        return c.json({ status: 'error', message: err.message }, err.statusCode);
    }

    if (err instanceof ZodError) {
        return c.json({ status: 'error', message: describeIssues(err.issues), errors: err.issues }, 400);
    }

    if (isConstraintError(err, 'FOREIGN KEY')) {
        return c.json({ status: 'error', message: 'Referenced record does not exist' }, 400);
    }

    console.error('Unhandled error:', err);
    return c.json({ status: 'error', message: 'Internal server error' }, 500);
};
