import { test, before } from "node:test";
import assert from "node:assert/strict";
import { AUTH_MAX_AGE_SEC, createToken, passcodeMatches, safeEqual, verifyToken } from "./auth";

before(() => {
  process.env.AUTH_SECRET = "test-secret-at-least-16";
  process.env.APP_PASSCODE = "1234";
});

test("token round-trips", async () => {
  assert.equal(await verifyToken(await createToken()), true);
});

test("tampered signature or expiry fails", async () => {
  const t = await createToken();
  const [exp, sig] = t.split(".");
  const flipped = sig.slice(0, -1) + (sig.endsWith("A") ? "B" : "A");
  assert.equal(await verifyToken(`${exp}.${flipped}`), false);
  assert.equal(await verifyToken(`${Number(exp) + 1000}.${sig}`), false);
  assert.equal(await verifyToken("garbage"), false);
  assert.equal(await verifyToken(undefined), false);
});

test("expired token fails", async () => {
  const t = await createToken(0);
  assert.equal(await verifyToken(t, AUTH_MAX_AGE_SEC * 1000 + 1), false);
});

test("token signed with another secret fails", async () => {
  const t = await createToken();
  process.env.AUTH_SECRET = "a-different-secret-xyz";
  assert.equal(await verifyToken(t), false);
  process.env.AUTH_SECRET = "test-secret-at-least-16";
});

test("passcode check", () => {
  assert.equal(passcodeMatches("1234"), true);
  assert.equal(passcodeMatches("12345"), false);
  assert.equal(passcodeMatches(""), false);
  assert.equal(safeEqual("abc", "abd"), false);
});
