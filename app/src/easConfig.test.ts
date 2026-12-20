import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PLACEHOLDER_IDENTIFIER, isValidIdentifier } from "./releaseCheck";

/** 2026-12-01 주인이 정한 앱 식별자. 스토어에 올린 뒤에는 바꿀 수 없다. */
const STORE_IDENTIFIER = "dev.mydav.mwonmal";

interface Profile {
  extends?: string;
  distribution?: string;
  developmentClient?: boolean;
  autoIncrement?: boolean;
  env?: Record<string, string>;
}
interface Eas {
  cli: { version: string; appVersionSource: string };
  build: Record<string, Profile>;
  submit: Record<"production" | "testflight", { ios?: { ascAppId?: string } } | undefined> & { production: { ios?: { ascAppId?: string } } };
}

const eas = JSON.parse(readFileSync(join(import.meta.dirname, "..", "eas.json"), "utf8")) as Eas;
const ALLOWED_ENV = ["APP_PROFILE", "APP_IDENTIFIER", "EXPO_PUBLIC_WEB_URL", "EAS_PROJECT_ID", "ADMOB_IOS_APP_ID", "ADMOB_ANDROID_APP_ID", "EXPO_PUBLIC_ADMOB_IOS_BANNER_ID", "EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID", "EXPO_PUBLIC_DEV_TOOLS"];

describe("eas.json 모양", () => {
  it("프로필 넷이 있다", () => {
    expect(Object.keys(eas.build).sort()).toEqual(["development", "preview", "production", "testflight"]);
  });

  it("testflight 는 production 과 같은 스토어 빌드에 테스트 도구 깃발만 더한다 (심사 · 판매는 production 으로 낸다)", () => {
    const testflight = eas.build.testflight;
    expect(testflight.extends).toBe("production");
    expect(testflight.env).toEqual({ ...eas.build.production.env, APP_PROFILE: "testflight", EXPO_PUBLIC_DEV_TOOLS: "testflight" });
    expect(eas.build.production.env?.EXPO_PUBLIC_DEV_TOOLS).toBeUndefined();
    expect(eas.submit.testflight?.ios?.ascAppId).toBe(eas.submit.production.ios?.ascAppId);
  });

  it("production 은 스토어용이다 (internal 로 바꾸면 빨개진다)", () => {
    expect(eas.build.production.distribution).toBe("store");
    expect(eas.build.production.developmentClient).not.toBe(true);
  });

  it("development 는 개발 클라이언트 + internal, preview 는 internal 이다", () => {
    expect(eas.build.development).toMatchObject({ developmentClient: true, distribution: "internal" });
    expect(eas.build.preview.distribution).toBe("internal");
    expect(eas.build.preview.developmentClient).not.toBe(true);
  });

  it("빌드 번호는 서버가 올린다 (remote + production autoIncrement)", () => {
    expect(eas.cli.appVersionSource).toBe("remote");
    expect(eas.build.production.autoIncrement).toBe(true);
    expect(eas.cli.version).toMatch(/^[<>=~^ 0-9.]+$/);
  });

  it("프로필마다 APP_PROFILE 이 자기 이름이다 (복사해 두고 안 바꾸면 빨개진다)", () => {
    for (const [name, profile] of Object.entries(eas.build)) expect(profile.env?.APP_PROFILE).toBe(name);
  });

  it("preview · production 은 주인이 정한 식별자를 쓰고, development 는 자리표시 그대로다 (시뮬레이터 · Maestro 는 자리표시 식별자를 연다)", () => {
    for (const name of ["preview", "production"]) {
      expect(eas.build[name].env?.APP_IDENTIFIER).toBe(STORE_IDENTIFIER);
    }
    expect(isValidIdentifier(STORE_IDENTIFIER)).toBe(true);
    expect(STORE_IDENTIFIER).not.toBe(PLACEHOLDER_IDENTIFIER);
    expect(eas.build.development.env?.APP_IDENTIFIER).toBeUndefined();
  });

  it("preview · production 은 같은 EAS 프로젝트를 쓰고, development 는 비워 둔다 (빌드가 다른 프로젝트로 가면 빨개진다)", () => {
    const ids = ["preview", "production"].map((name) => eas.build[name].env?.EAS_PROJECT_ID);
    expect(ids[0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(ids[1]).toBe(ids[0]);
    expect(eas.build.development.env?.EAS_PROJECT_ID).toBeUndefined();
  });

  it("production 제출은 App Store Connect 의 앱 번호(숫자)를 가리킨다", () => {
    expect(eas.submit.production.ios?.ascAppId).toMatch(/^[0-9]{6,}$/);
  });

  it("env 에는 허용한 이름만, 비밀처럼 보이는 값은 없다", () => {
    for (const profile of Object.values(eas.build)) {
      for (const [key, value] of Object.entries(profile.env ?? {})) {
        expect(ALLOWED_ENV).toContain(key);
        expect(key).not.toMatch(/SECRET|TOKEN|PASSWORD|PRIVATE/i);
        expect(value).not.toMatch(/^[A-Za-z0-9+/_=-]{40,}$/);
      }
    }
  });

  it("파일 전체에 비밀 모양이 없다", () => {
    const text = readFileSync(join(import.meta.dirname, "..", "eas.json"), "utf8");
    expect(text).not.toMatch(/-----BEGIN|AKIA[0-9A-Z]{12}|ghp_|(?:secret|token|password)"\s*:/i);
  });
});
