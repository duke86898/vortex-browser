import { describe, expect, it } from 'vitest';
import { loginUser, registerUser, validateSignup } from '../src/logic/auth';
import { pbkdf2Sha256, sha256, toHex } from '../src/logic/crypto';

describe('passwords', () => {
  it('matches SHA-256 test vectors', () => {
    expect(toHex(sha256(new Uint8Array()))).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(toHex(sha256(new TextEncoder().encode('abc')))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('matches a PBKDF2-HMAC-SHA256 vector', async () => {
    const hash = await pbkdf2Sha256('password', 'salt', 1);
    expect(hash).toBe('120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b');
  });
});

describe('local accounts', () => {
  it('checks the same rules as the desktop app', () => {
    expect(validateSignup('not-an-email', 'password1', 'password1').ok).toBe(false);
    expect(validateSignup('a@b.co', 'short1', 'short1').ok).toBe(false);
    expect(validateSignup('a@b.co', 'password', 'password').ok).toBe(false);
    expect(validateSignup('a@b.co', 'password1', 'password2').ok).toBe(false);
    expect(validateSignup('A@B.co', 'password1', 'password1')).toMatchObject({ ok: true, email: 'a@b.co' });
  });

  it('stores a hash, then logs in with the same password', async () => {
    const signed = await registerUser([], 'Person@Example.com', 'password1', 'password1', 50, 2);
    expect(signed.ok).toBe(true);
    if (!signed.ok) return;
    expect(signed.users[0].hash).not.toContain('password1');
    expect(signed.users[0].salt).not.toBe(signed.users[0].hash);
    const again = await registerUser(signed.users, 'person@example.com', 'password1', 'password1', 60, 2);
    expect(again.ok).toBe(false);
    const bad = await loginUser(signed.users, 'person@example.com', 'password2', 2);
    expect(bad.ok).toBe(false);
    const good = await loginUser(signed.users, 'person@example.com', 'password1', 2);
    expect(good).toMatchObject({ ok: true, email: 'person@example.com' });
  });
});
