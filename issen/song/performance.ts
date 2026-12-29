import type { Note } from "./chart";
// A separate score for the choreography. Each entry is the payoff of one bar.
const score = [
  "-",
  "-",
  "tide",
  "tide",
  "tide",
  "ink",
  "lotus",
  "-",
  "tide",
  "lotus",
  "wind",
  "wind",
  "ink",
  "tide",
  "wind",
  "lotus",
  "ink",
  "wind",
  "tide",
  "ink",
  "wind",
  "lotus",
  "ink",
  "snow",
  "wind",
  "ink",
  "lotus",
  "wind",
  "snow",
  "moon",
  "-",
  "moon",
];
export function performanceAt(notes: Note[], time: number, first: number) {
  let streak = 0,
    last: Note | undefined;
  for (const note of notes) {
    if (note.at < first || note.at > time || !note.grade) continue;
    last = note;
    streak = note.grade === "失误" ? 0 : streak + 1;
  }
  if (!last) return;
  const triple = last.at % 2 !== 1.5 || last.index === 2;
  const complete = !triple || (last.index === 2 && streak >= 3);
  const type =
    last.grade === "失误"
      ? "miss"
      : complete
        ? score[last.bar]
        : triple && last.index === 2
          ? "tide"
          : "cut";
  const age = time - (last.at + Math.max(0, last.error ?? 0));
  if (age < 0 || age > (type === "moon" ? 2.42 : 1.34)) return;
  return {
    type,
    age,
    streak,
    bar: last.bar,
    index: last.index,
    perfect: last.grade === "完美",
    complete,
  };
}
export type Performance = NonNullable<ReturnType<typeof performanceAt>>;
