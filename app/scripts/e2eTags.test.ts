import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// 태그가 없는 흐름은 --include-tags 에서 조용히 빠진다. .github/workflows/e2e-app.yml 이 smoke · full 을 고르고, external 은 손으로만 돌린다.
const DIR = join(import.meta.dirname, "..", "e2e");
const TAGS = ["smoke", "full", "external"];

describe("app/e2e 흐름의 태그", () => {
  const flows = readdirSync(DIR).filter((f) => f.endsWith(".yaml"));

  test.each(flows)("%s 는 태그가 하나이고 아는 이름이다", (file) => {
    const header = readFileSync(join(DIR, file), "utf8").split(/^---$/m)[0] ?? "";
    const tags = [...header.matchAll(/^ {2}- (.+)$/gm)].map((m) => m[1]);
    expect(tags).toHaveLength(1);
    expect(TAGS).toContain(tags[0]);
  });

  test("smoke 흐름이 있다", () => {
    expect(flows.some((f) => /^ {2}- smoke$/m.test(readFileSync(join(DIR, f), "utf8").split(/^---$/m)[0] ?? ""))).toBe(true);
  });
});
