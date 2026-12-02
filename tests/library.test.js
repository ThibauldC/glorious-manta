import { test } from "node:test";
import assert from "node:assert/strict";
import { nextIndex, isTypingTarget } from "../public/js/library.js";

test("nextIndex moves and clamps", () => {
  assert.equal(nextIndex(-1, 3, 1), 0);
  assert.equal(nextIndex(-1, 3, -1), 2);
  assert.equal(nextIndex(0, 3, 1), 1);
  assert.equal(nextIndex(2, 3, 1), 2);
  assert.equal(nextIndex(0, 3, -1), 0);
  assert.equal(nextIndex(-1, 0, 1), -1);
});

test("isTypingTarget", () => {
  assert.ok(isTypingTarget({ tagName: "INPUT" }));
  assert.ok(isTypingTarget({ tagName: "TEXTAREA" }));
  assert.ok(isTypingTarget({ tagName: "DIV", isContentEditable: true }));
  assert.ok(!isTypingTarget({ tagName: "A" }));
  assert.ok(!isTypingTarget(null));
});
