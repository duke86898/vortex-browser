import { pbkdf2Sha256, randomHex, timingSafeEqual } from './crypto';

/** Production cost. Tests pass a smaller number so they stay fast. */
export const PASSWORD_ITERATIONS = 10000;

export type UserRecord = {
  email: string;
  salt: string;
  hash: string;
  createdAt: number;
};

export type AuthResult =
  | { ok: true; email: string; users: UserRecord[] }
  | { ok: false; error: string; field?: 'email' | 'password' | 'confirm' };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSignup(
  email: string,
  password: string,
  confirm?: string,
): { ok: true; email: string } | { ok: false; error: string; field: 'email' | 'password' | 'confirm' } {
  const normalized = String(email || '').trim().toLowerCase();
  if (!EMAIL.test(normalized)) return { ok: false, field: 'email', error: 'Enter a valid email address.' };
  if (typeof password !== 'string' || password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      ok: false,
      field: 'password',
      error: 'Password must be at least 8 characters and include a letter and a number.',
    };
  }
  if (confirm !== undefined && password !== confirm) {
    return { ok: false, field: 'confirm', error: 'Passwords do not match.' };
  }
  return { ok: true, email: normalized };
}

export async function registerUser(
  users: readonly UserRecord[],
  email: string,
  password: string,
  confirm: string,
  now = Date.now(),
  iterations = PASSWORD_ITERATIONS,
): Promise<AuthResult> {
  const check = validateSignup(email, password, confirm);
  if (!check.ok) return check;
  if (users.some((user) => user.email === check.email)) {
    return { ok: false, field: 'email', error: 'An account with that email already exists.' };
  }
  const salt = randomHex(16);
  const hash = await pbkdf2Sha256(password, salt, iterations);
  const next: UserRecord = { email: check.email, salt, hash, createdAt: now };
  return { ok: true, email: check.email, users: [...users, next] };
}

export async function loginUser(
  users: readonly UserRecord[],
  email: string,
  password: string,
  iterations = PASSWORD_ITERATIONS,
): Promise<AuthResult> {
  const normalized = String(email || '').trim().toLowerCase();
  if (!EMAIL.test(normalized) || typeof password !== 'string' || !password) {
    return { ok: false, error: 'Enter a valid email and password.' };
  }
  const user = users.find((item) => item.email === normalized);
  if (!user) return { ok: false, field: 'email', error: 'No account found with that email.' };
  const hash = await pbkdf2Sha256(password, user.salt, iterations);
  if (!timingSafeEqual(hash, user.hash)) return { ok: false, field: 'password', error: 'Incorrect password.' };
  return { ok: true, email: user.email, users: [...users] };
}
