import { randomHex } from './crypto';

const SHORT = 'abcdefghijklmnopqrstuvwxyz0123456789';

export function createId(): string {
  return randomHex(8);
}

/** Short id shown in chat so someone can cancel a reminder or delete a note. */
export function createShortId(): string {
  const raw = randomHex(6);
  let out = '';
  for (let i = 0; i < 6; i++) {
    const byte = Number.parseInt(raw.slice(i * 2, i * 2 + 2), 16);
    out += SHORT[byte % SHORT.length];
  }
  return out;
}
