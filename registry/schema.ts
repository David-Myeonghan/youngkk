import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";

export interface SchemaResult { ok: boolean; errors: string[] }

export function schemaValidator(schemaFile: string): (data: unknown) => SchemaResult {
  const ajv = new Ajv2020({ allErrors: true });
  addFormats(ajv);
  const compiled = ajv.compile(JSON.parse(readFileSync(new URL(`../schema/${schemaFile}`, import.meta.url), "utf8")));
  return data => {
    const ok = compiled(data) as boolean;
    const errors = (compiled.errors ?? []).map(e => `${e.instancePath || "/"} ${e.message ?? ""} ${JSON.stringify(e.params)}`);
    return { ok, errors };
  };
}

/** 단어 스키마의 ajv 판정. 실제 검사는 word-rules.ts 의 parseWord 가 하고, 이것은 둘이 같은지 보는 시험의 기준이다. */
export const validateWordSchema = schemaValidator("word.schema.json");
