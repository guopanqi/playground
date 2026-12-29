export const sections = [
  { name: "静水", bars: "--aA" },
  { name: "试探", bars: "AAA-AA" },
  { name: "追击", bars: "bBBABB" },
  { name: "交锋", bars: "ABABBBAA" },
  { name: "碎月", bars: "BBABBA" },
  { name: "一闪", bars: "-A" },
];
export const bars = sections.flatMap((s, i) =>
  [...s.bars].map((type) => ({ type, section: i })),
);
export type Note = {
  at: number;
  bar: number;
  index: number;
  demo: boolean;
  grade?: string;
  error?: number;
};
export function chart() {
  let cues: number[] = [],
    notes: Note[] = [];
  bars.forEach(({ type }, bar) => {
    if (type === "-") return;
    const triple = type.toLowerCase() === "b";
    for (let i = 0; i < 3; i++) cues.push(bar * 2 + i * (triple ? 0.25 : 0.5));
    for (let i = 0; i < (triple ? 3 : 1); i++)
      notes.push({
        at: bar * 2 + (triple ? 1 + i * 0.25 : 1.5),
        bar,
        index: i,
        demo: type === type.toLowerCase(),
      });
  });
  return { notes, cues };
}
export function judge(notes: Note[], t: number) {
  const n = notes
    .filter((n) => !n.demo && !n.grade && Math.abs(t - n.at) <= 0.130001)
    .sort((a, b) => Math.abs(a.at - t) - Math.abs(b.at - t))[0];
  if (n) {
    n.error = t - n.at;
    n.grade = Math.abs(n.error) <= 0.060001 ? "完美" : "接住";
  }
  return n;
}
