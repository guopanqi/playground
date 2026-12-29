import { test } from "node:test";
import assert from "node:assert/strict";
import { blocking, foot, remote } from "./blocking.ts";
import { chart } from "./chart.ts";

test("each attack ends at blade reach or a timed ranged parry", () => {
  for (const n of chart().notes) {
    const p = blocking(n.at);
    assert.equal(p.leap, 0);
    if (remote.includes(n.at)) {
      assert.equal(p.bolt, n.at);
      assert.equal(p.reach, 1);
      assert.ok(p.r > 3);
    } else assert.ok(Math.abs(p.r - 1.345) < 0.001);
  }
});
test("both fighters keep moving through every triple", () => {
  const notes = chart().notes;
  for (const n of notes.filter((n) => n.index === 2)) {
    const a = blocking(n.at - 0.5),
      b = blocking(n.at);
    for (let i = 0; i < 2; i++) {
      const start = foot(a, i),
        finish = foot(b, i);
      assert.ok(
        Math.hypot(start.x - finish.x, start.z - finish.z) > 0.4,
        n.at + " " + i,
      );
    }
  }
});
test("continuous paths, no body overlap or camera flips", () => {
  let prev = blocking(0);
  for (let frame = 1; frame <= 66 * 120; frame++) {
    const p = blocking(frame / 120);
    assert.ok(p.r > 0.58 && p.distance > 7);
    assert.ok(Math.abs(p.pan - prev.pan) < 0.03);
    for (let i = 0; i < 2; i++) {
      const a = foot(prev, i),
        b = foot(p, i);
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.25);
    }
    prev = p;
  }
});
