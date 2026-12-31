import { compareSync } from 'bcryptjs';

// The Workers free plan allows 10 ms of CPU per request, which pure-JS bcrypt
// far exceeds. New hashes use the runtime's native PBKDF2 instead; 100,000 is
// the highest iteration count Workers accepts.
const PREFIX = 'pbkdf2-sha256';
const ITERATIONS = 100_000;

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));

const derive = async (password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) => {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
};

export const hashPassword = async (password: string): Promise<string> => {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await derive(password, salt, ITERATIONS);
    return [PREFIX, ITERATIONS, toBase64(salt), toBase64(hash)].join('$');
};

export const verifyPassword = async (password: string, stored: string): Promise<boolean> => {
    if (isLegacyHash(stored)) {
        return compareSync(password, stored);
    }

    const [prefix, iterations, salt, hash] = stored.split('$');
    if (prefix !== PREFIX || !iterations || !salt || !hash) return false;

    const expected = fromBase64(hash);
    const actual = await derive(password, fromBase64(salt), Number(iterations));
    return expected.length === actual.length && crypto.subtle.timingSafeEqual(expected, actual);
};

/** bcrypt hashes created by the old Express backend; replaced on next login. */
export const isLegacyHash = (stored: string): boolean => /^\$2[aby]\$/.test(stored);
