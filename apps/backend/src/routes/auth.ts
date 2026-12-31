import { desc, eq, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { portfolios, users } from '../db/schema';
import { hashPassword, isLegacyHash, verifyPassword } from '../lib/password';
import { readJson } from '../lib/request';
import { authMiddleware, generateToken } from '../middleware/auth';
import { AppError, isConstraintError } from '../middleware/errorHandler';
import type { AppEnv } from '../types';

const router = new Hono<AppEnv>();

// Validation schemas
const registerSchema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(8),
    name: z.string().min(2),
});

const loginSchema = z.object({
    email: z.string().trim().email(),
    password: z.string(),
});

/** Finds a user whatever the capitals in the email, preferring an exact match. */
const findUserByEmail = async (db: AppEnv['Variables']['db'], email: string) => {
    const [user] = await db
        .select()
        .from(users)
        .where(sql`lower(${users.email}) = ${email.toLowerCase()}`)
        .orderBy(desc(sql`${users.email} = ${email}`))
        .limit(1);
    return user;
};

// Register endpoint. Every user can see and edit all companies, so it stays closed unless explicitly enabled.
router.post('/register', async (c) => {
    if (c.env.ALLOW_REGISTRATION !== 'true') {
        throw new AppError('Registration is closed', 403);
    }

    const { email, password, name } = registerSchema.parse(await readJson(c));
    const db = c.get('db');

    if (await findUserByEmail(db, email)) {
        throw new AppError('User already exists', 400);
    }

    // Create user with default portfolio
    const id = crypto.randomUUID();
    const hashedPassword = await hashPassword(password);
    const [[user]] = await db
        .batch([
            db.insert(users).values({ id, email, password: hashedPassword, name }).returning(),
            db.insert(portfolios).values({ name: 'My Portfolio', description: 'Default portfolio', userId: id }),
        ])
        .catch((error) => {
            throw isConstraintError(error, 'UNIQUE') ? new AppError('User already exists', 400) : error;
        });

    const token = await generateToken({ userId: user.id, email: user.email, role: user.role }, c.env);

    return c.json({
        status: 'success',
        data: {
            user: { id: user.id, email: user.email, name: user.name, role: user.role, createdAt: user.createdAt },
            token,
        },
    }, 201);
});

// Login endpoint
router.post('/login', async (c) => {
    const { email, password } = loginSchema.parse(await readJson(c));
    const db = c.get('db');

    const user = await findUserByEmail(db, email);
    if (!user || !(await verifyPassword(password, user.password))) {
        throw new AppError('Invalid credentials', 401);
    }

    if (isLegacyHash(user.password)) {
        await db.update(users).set({ password: await hashPassword(password) }).where(eq(users.id, user.id));
    }

    const token = await generateToken({ userId: user.id, email: user.email, role: user.role }, c.env);

    return c.json({
        status: 'success',
        data: {
            user: { id: user.id, email: user.email, name: user.name, role: user.role },
            token,
        },
    });
});

// Get current user
router.get('/me', authMiddleware, async (c) => {
    const [user] = await c.get('db')
        .select({ id: users.id, email: users.email, name: users.name, role: users.role, createdAt: users.createdAt })
        .from(users)
        .where(eq(users.id, c.get('user').userId));

    if (!user) {
        throw new AppError('User not found', 404);
    }

    return c.json({ status: 'success', data: { user } });
});

export default router;
