import { describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { decrypt, encrypt } from "./crypto";

const key = randomBytes(32).toString("base64");

describe("crypto", () => {
  it("round-trips a secret", () => {
    const secret = "abcd EFGH 1234 ijkl mnop qrst";
    const enc = encrypt(secret, key);
    expect(enc.startsWith("v1:")).toBe(true);
    expect(enc).not.toContain(secret);
    expect(decrypt(enc, key)).toBe(secret);
  });

  it("uses a fresh IV each time", () => {
    expect(encrypt("same", key)).not.toBe(encrypt("same", key));
  });

  it("rejects tampering and wrong keys", () => {
    const enc = encrypt("secret", key);
    const parts = enc.split(":");
    parts[3] = Buffer.from("tampered").toString("base64");
    expect(() => decrypt(parts.join(":"), key)).toThrow();
    expect(() => decrypt(enc, randomBytes(32).toString("base64"))).toThrow();
    expect(() => decrypt("garbage", key)).toThrow(/format/);
  });
});
