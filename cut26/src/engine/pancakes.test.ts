import { test } from "node:test";
import assert from "node:assert/strict";
import { batchStock, nextPancakeStock, pancakeServings, stockLabel } from "./pancakes";

const pc = (slot: string) => ({ slot, optionKey: "protein_pancakes" });

test("servings: full stack is 1, snack is 0.5, other meals 0", () => {
  assert.equal(pancakeServings("meal1", "protein_pancakes"), 1);
  assert.equal(pancakeServings("meal2", "protein_pancakes"), 1);
  assert.equal(pancakeServings("evening_snack", "protein_pancakes"), 0.5);
  assert.equal(pancakeServings("meal1", "eggs_on_daves"), 0);
  assert.equal(pancakeServings("meal1", null), 0);
});

test("a batch sets 7, then a week of logging counts it down", () => {
  let s = batchStock();
  assert.equal(s, 7);
  s = nextPancakeStock(s, null, pc("meal1"));
  assert.equal(s, 6);
  s = nextPancakeStock(s, null, pc("evening_snack"));
  assert.equal(s, 5.5);
  s = nextPancakeStock(s, null, pc("meal2"));
  assert.equal(s, 4.5);
});

test("unlogging or switching away puts servings back", () => {
  assert.equal(nextPancakeStock(4, pc("meal1"), null), 5);
  assert.equal(nextPancakeStock(4, pc("meal1"), { slot: "meal1", optionKey: "eggs_on_daves" }), 5);
  assert.equal(nextPancakeStock(4, { slot: "meal1", optionKey: "eggs_on_daves" }, pc("meal1")), 3);
});

test("re-logging the same pancake meal (a retry or the add-on toggle) changes nothing", () => {
  assert.equal(nextPancakeStock(3, pc("meal1"), pc("meal1")), 3);
});

test("never below 0, and logging at 0 still works", () => {
  assert.equal(nextPancakeStock(0, null, pc("meal1")), 0);
  assert.equal(nextPancakeStock(0.5, null, pc("meal1")), 0);
});

test("label", () => {
  assert.equal(stockLabel(7), "Pancakes left: 7 servings");
  assert.equal(stockLabel(1), "Pancakes left: 1 serving");
  assert.equal(stockLabel(2.5), "Pancakes left: 2.5 servings");
  assert.equal(stockLabel(0), "Out. Make a batch Sunday");
});
