import "server-only";
import { pbkdf2Sync, timingSafeEqual } from "crypto";

export type StoredUser = { usuario: string; salt: string; hash: string };

export const builtInUsers: StoredUser[] = [
  {
    usuario: "Alex Alonso",
    salt: "Q4xCMqfk+W/hv7SaigD/pA==",
    hash: "uTfBrPacAUqYj40b+klHMIDzeH9AgzYX9r7UdP9Jr5c=",
  },
  {
    usuario: "Nicolas",
    salt: "yl6vlvanS3rNflb3GHFhXQ==",
    hash: "U1BrR/9rLtcJPEd9uSL/37AZIsj/PAnKeDtm5iL8W2U=",
  },
  {
    usuario: "Vicente",
    salt: "BmGrxassMMgcIbr8thB4eQ==",
    hash: "a3C10M5EGH8s/ZpL+zfgDz8VfNdlYtiF4WzyvxkqeK0=",
  },
  {
    usuario: "Tiara",
    salt: "P1ATQ31xKKAxr8GrXYRHUQ==",
    hash: "N1DTzMwUmIAvnvH9Pmye1oKqLMAJHse2dHth26sDHAw=",
  },
];

export function validPassword(password: string, user: StoredUser) {
  const calculated = pbkdf2Sync(password, Buffer.from(user.salt, "base64"), 210000, 32, "sha256");
  const stored = Buffer.from(user.hash, "base64");
  return calculated.length === stored.length && timingSafeEqual(calculated, stored);
}
