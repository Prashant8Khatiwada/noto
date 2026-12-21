import { hash, verify } from '@node-rs/argon2';

export const hashPassword = (pw: string) => hash(pw);
export const verifyPassword = (hashed: string, pw: string) => verify(hashed, pw);
