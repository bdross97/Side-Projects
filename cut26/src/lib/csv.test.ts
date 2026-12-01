import { test } from "node:test";
import assert from "node:assert/strict";
import { toCsv } from "./csv";

test("csv escapes quotes, commas, json, dates", () => {
  const out = toCsv([{ a: 'say "hi", ok', b: { x: 1 }, c: new Date("2026-12-01T00:00:00Z"), d: null }]);
  assert.equal(out, 'a,b,c,d\n"say ""hi"", ok","{""x"":1}",2026-12-01T00:00:00.000Z,\n');
  assert.equal(toCsv([]), "");
});
