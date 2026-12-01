import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPhases, tally } from "./protocol";

test("contrast: 3 rounds, ends on cold", () => {
  const p = buildPhases("contrast", 0);
  assert.equal(p.length, 8);
  assert.deepEqual(p.map((x) => x.kind), ["sauna", "plunge", "rest", "sauna", "plunge", "rest", "sauna", "plunge"]);
  assert.equal(p.at(-1)!.kind, "plunge");
  assert.equal(p[0].sec, 12 * 60);
});

test("tally counts minutes and full plunge rounds", () => {
  const p = buildPhases("contrast", 0);
  const full = p.map((x) => x.sec);
  assert.deepEqual(tally(p, full), { sauna: 36, plunge: 6, rounds: 3 });
  const partial = [720, 120, 120, 300];
  assert.deepEqual(tally(p, partial), { sauna: 17, plunge: 2, rounds: 1 });
  assert.deepEqual(tally(buildPhases("sauna", 15), [900]), { sauna: 15, plunge: 0, rounds: 0 });
});
