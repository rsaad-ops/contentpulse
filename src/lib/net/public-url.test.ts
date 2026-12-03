import { describe, expect, it } from "vitest";
import { assertPublicHttpsUrl, isPrivateAddress } from "./public-url";

describe("isPrivateAddress", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.5.4",
    "192.168.1.1",
    "169.254.169.254",
    "0.0.0.0",
    "100.64.0.1",
    "::1",
    "fd00::1",
    "::ffff:10.0.0.1",
  ])("blocks %s", (ip) => expect(isPrivateAddress(ip)).toBe(true));

  it.each(["8.8.8.8", "1.1.1.1", "172.32.0.1", "2606:4700:4700::1111"])("allows %s", (ip) =>
    expect(isPrivateAddress(ip)).toBe(false),
  );
});

describe("assertPublicHttpsUrl", () => {
  it("rejects http, credentials, ports, private IPs and junk", async () => {
    await expect(assertPublicHttpsUrl("http://example.com")).rejects.toThrow(/https/);
    await expect(assertPublicHttpsUrl("https://u:p@example.com")).rejects.toThrow(/username/);
    await expect(assertPublicHttpsUrl("https://example.com:8443")).rejects.toThrow(/port/);
    await expect(assertPublicHttpsUrl("https://127.0.0.1")).rejects.toThrow(/private/);
    await expect(assertPublicHttpsUrl("https://[::1]/")).rejects.toThrow(/private/);
    await expect(assertPublicHttpsUrl("not a url")).rejects.toThrow(/valid/);
  });

  it("accepts a public IP over https", async () => {
    const url = await assertPublicHttpsUrl("https://1.1.1.1/wp");
    expect(url.hostname).toBe("1.1.1.1");
  });
});
