import test from "node:test";
import assert from "node:assert/strict";
import { bars, chart, judge } from "./chart.ts";

test("32 bars, 50 playable notes, four automatic responses", () => {
  const { notes } = chart();
  assert.equal(bars.length, 32);
  assert.equal(notes.filter((n) => !n.demo).length, 50);
  assert.equal(notes.at(-1).at, 63.5);
  for (const n of notes)
    assert.equal(judge(notes, n.at)?.grade, n.demo ? undefined : "完美");
  assert.equal(notes.filter((n) => n.demo).length, 4);
});
test("timing windows and repeated press", () => {
  for (const sign of [-1, 1]) {
    for (const [dt, grade] of [
      [0.06, "完美"],
      [0.13, "接住"],
      [0.131, undefined],
    ]) {
      const { notes } = chart();
      assert.equal(judge(notes, 7.5 + sign * dt)?.grade, grade);
      if (grade) assert.equal(judge(notes, 7.5), undefined);
    }
  }
});
test("missing the middle hit does not consume the third", () => {
  const { notes } = chart();
  assert.equal(judge(notes, 23).index, 0);
  assert.equal(judge(notes, 23.5).index, 2);
  assert.equal(notes.find((n) => n.at === 23.25).grade, undefined);
  assert.equal(judge(chart().notes, 23.126).index, 1);
});
