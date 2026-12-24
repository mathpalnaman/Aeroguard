import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// OWASP's scrypt setting for 64 MB of memory: N=2^16, r=8, p=2.
const OPTIONS = { N: 2 ** 16, r: 8, p: 2, maxmem: 128 * 1024 * 1024 };

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, 32, OPTIONS, (error, key) => (error ? reject(error) : resolve(key))),
  );

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt)).toString("hex")}`;
}

/** Does the same slow work when there is no such user, so timing does not reveal who has an account. */
export async function checkPassword(password: string, stored: string | null | undefined) {
  const [salt, hash] = (stored ?? `${"0".repeat(32)}:${"0".repeat(64)}`).split(":");
  const matches = timingSafeEqual(await derive(password, Buffer.from(salt, "hex")), Buffer.from(hash, "hex"));
  return matches && !!stored;
}
