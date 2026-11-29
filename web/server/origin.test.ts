import { describe, expect, it } from "vitest";
import { siteOrigin } from "./origin";

const headers = (init: Record<string, string>) => new Headers(init);

describe("siteOrigin", () => {
  it("SITE_ORIGIN 이 있으면 그것(끝 슬래시 없이)", () => {
    expect(siteOrigin("https://mwonmal.mydav.dev/", headers({ host: "other.test", "x-forwarded-proto": "http" }))).toBe("https://mwonmal.mydav.dev");
  });

  it("없으면 요청의 host 와 Worker 가 적은 x-forwarded-proto", () => {
    expect(siteOrigin(undefined, headers({ host: "localhost:4173", "x-forwarded-proto": "http" }))).toBe("http://localhost:4173");
    expect(siteOrigin(undefined, headers({ host: "staging.example", "x-forwarded-proto": "https" }))).toBe("https://staging.example");
  });

  it("host 나 x-forwarded-proto 가 없거나 이상하면 던진다(Worker 를 거치지 않은 요청)", () => {
    expect(() => siteOrigin(undefined, headers({ "x-forwarded-proto": "https" }))).toThrow("host");
    expect(() => siteOrigin(undefined, headers({ host: "a.test" }))).toThrow("x-forwarded-proto");
    expect(() => siteOrigin(undefined, headers({ host: "a.test", "x-forwarded-proto": "ftp" }))).toThrow("x-forwarded-proto");
    expect(() => siteOrigin(undefined, headers({ host: "a.test/evil", "x-forwarded-proto": "https" }))).toThrow("host");
  });
});
