import test from "node:test";
import assert from "node:assert/strict";
import { buildScale, normaliseWord, temperatureFor, temperatureLabel } from "../src/game/semantics.js";
import { pointsFor } from "../src/game/rooms.js";

test("normaliseWord strips spaces, case and symbols", () => {
  assert.equal(normaliseWord("  Ocean! "), "ocean");
  assert.equal(normaliseWord("ice-cream"), "icecream");
  assert.equal(normaliseWord(undefined), "");
});

test("temperature is 100 only for an exact match and is capped below it otherwise", () => {
  const scale = buildScale([1, 0.8, 0.7, 0.5, 0.2]);
  assert.equal(temperatureFor(1, scale), 100);
  assert.ok(temperatureFor(0.8, scale) < 100);
  assert.ok(temperatureFor(0.8, scale) > temperatureFor(0.5, scale));
  assert.equal(temperatureFor(-0.5, scale), 0);
});

test("labels move from frozen to found", () => {
  assert.equal(temperatureLabel(0), "frozen");
  assert.equal(temperatureLabel(50), "warm");
  assert.equal(temperatureLabel(90), "scorching");
  assert.equal(temperatureLabel(100), "found");
});

test("solving in fewer guesses and faster earns more points", () => {
  const quick = pointsFor({ solved: true, guesses: 5, elapsedMs: 10_000, bestTemp: 100 });
  const slow = pointsFor({ solved: true, guesses: 40, elapsedMs: 150_000, bestTemp: 100 });
  const unsolved = pointsFor({ solved: false, guesses: 60, elapsedMs: 180_000, bestTemp: 80 });
  assert.ok(quick > slow);
  assert.ok(slow > unsolved);
  assert.equal(unsolved, 240);
});
