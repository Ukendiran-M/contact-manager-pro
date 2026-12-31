// Adds a login or resets a password, because public sign-up is closed.
//   npm run login:add | npm run login:reset              production database
//   npm run login:add -- --local                         local database
// The password is hashed here, in the same format as src/lib/password.ts; only the hash is sent.
import { spawnSync } from 'node:child_process';
import { randomUUID, webcrypto } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import readline from 'node:readline';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';

const backend = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [mode, ...options] = process.argv.slice(2);
if (mode !== 'add' && mode !== 'reset') {
    console.error('Usage: node scripts/manage-logins.mjs <add|reset> [--local]');
    process.exit(1);
}
const target = options.length > 0 ? options : ['--remote'];

const query = (sql) => {
    const wrangler = resolve(backend, 'node_modules/wrangler/bin/wrangler.js');
    const args = [wrangler, 'd1', 'execute', 'DB', ...target, '--json', '--command', sql];
    const result = spawnSync(process.execPath, args, { cwd: backend, encoding: 'utf8' });
    if (result.status !== 0) {
        throw new Error('Could not reach the database, so nothing was changed. Check "npx wrangler whoami".');
    }
    return JSON.parse(result.stdout.slice(result.stdout.indexOf('['))).at(-1).results;
};
const quote = (value) => `'${value.replaceAll("'", "''")}'`;

const hashPassword = async (password) => {
    const iterations = 100_000;
    const salt = webcrypto.getRandomValues(new Uint8Array(16));
    const key = await webcrypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await webcrypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
    const toBase64 = (bytes) => Buffer.from(bytes).toString('base64');
    return ['pbkdf2-sha256', iterations, toBase64(salt), toBase64(bits)].join('$');
};

let hidden = false;
const output = new Writable({
    write(chunk, _encoding, done) {
        if (!hidden) process.stdout.write(chunk);
        done();
    },
});
const terminal = Boolean(process.stdin.isTTY) || process.env.FORCE_TERMINAL === '1';
const rl = readline.createInterface({ input: process.stdin, output, terminal });
const lines = [];
const waiting = [];
rl.on('line', (line) => (waiting.length > 0 ? waiting.shift()(line) : lines.push(line)));
// Ctrl+C, or the end of the input, while a question is open
let closed = false;
rl.on('close', () => {
    closed = true;
    if (waiting.length > 0) process.exit(1);
});

const ask = async (label, { secret = false } = {}) => {
    rl.setPrompt(label);
    process.stdout.write(label);
    if (closed && lines.length === 0) process.exit(1);
    hidden = secret;
    const answer = lines.length > 0 ? lines.shift() : await new Promise((done) => waiting.push(done));
    hidden = false;
    if (secret) process.stdout.write('\n');
    return secret ? answer : answer.trim();
};
const askUntil = async (label, isValid, problem) => {
    for (;;) {
        const answer = await ask(label);
        if (isValid(answer)) return answer;
        console.log(problem);
    }
};
const askPassword = async () => {
    for (;;) {
        const password = await ask('Password, 8 characters or more (nothing shows while you type): ', { secret: true });
        if (password.length < 8) {
            console.log('Please use at least 8 characters.');
        } else if ((await ask('Same password again: ', { secret: true })) === password) {
            return password;
        } else {
            console.log('The two passwords did not match. Try again.');
        }
    }
};
const askEmail = () => askUntil('Email: ', (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'That does not look like an email address.');
const findUser = (email) => query(`SELECT id, email FROM User WHERE lower(email) = ${quote(email.toLowerCase())}`)[0];

try {
    if (mode === 'add') {
        console.log('\nAdd a login. It will be able to see and edit all companies.\n');
        const name = await askUntil('Name: ', (value) => value.length >= 2, 'Please enter at least 2 characters.');
        const email = await askEmail();
        const password = await askPassword();
        console.log('\nSaving...');
        if (findUser(email)) throw new Error('That email already has a login. Use "npm run login:reset" to change its password.');
        const id = randomUUID();
        const now = Date.now();
        const hash = await hashPassword(password);
        query(`INSERT INTO User (id, email, password, name, createdAt, updatedAt) VALUES (${[id, email, hash, name].map(quote).join(', ')}, ${now}, ${now})`);
        console.log(`Done. You can now sign in as ${email}`);
    } else {
        console.log('\nReset the password of an existing login.\n');
        const email = await askEmail();
        const user = findUser(email);
        if (!user) throw new Error('No login uses that email.');
        const password = await askPassword();
        console.log('\nSaving...');
        const hash = await hashPassword(password);
        query(`UPDATE User SET password = ${quote(hash)}, updatedAt = ${Date.now()} WHERE id = ${quote(user.id)}`);
        console.log(`Done. ${user.email} can now sign in with the new password.`);
    }
} catch (error) {
    console.error(`\n${error.message}`);
    process.exitCode = 1;
}
rl.close();
