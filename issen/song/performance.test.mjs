import { test } from "node:test";
import assert from "node:assert/strict";
import { chart, judge } from "./chart.ts";
import { performanceAt } from "./performance.ts";
test("unanswered climax never pays out", () => {
  const { notes } = chart();
  for (let t = 48; t < 66; t += 0.1)
    assert.equal(performanceAt(notes, t, 0), undefined);
});
test("missing the middle hit spoils only the current flourish", () => {
  const { notes } = chart();
  judge(notes, 23);
  const missed = notes.find((n) => n.at === 23.25);
  missed.grade = "失误";
  missed.error = 0.14;
  assert.equal(performanceAt(notes, 23.4, 0).type, "miss");
  judge(notes, 23.5);
  assert.equal(performanceAt(notes, 23.58, 0).type, "tide");
  for (const t of [25, 25.25, 25.5]) judge(notes, t);
  assert.equal(performanceAt(notes, 25.65, 0).type, "ink");
});
test("late final hit and practice boundaries", () => {
  const { notes } = chart();
  judge(notes, 63.59);
  assert.equal(performanceAt(notes, 63.55, 0), undefined);
  assert.equal(performanceAt(notes, 64, 0).type, "moon");
  assert.equal(performanceAt(notes, 64, 64), undefined);
});
