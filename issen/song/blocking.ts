// World-space contact points, unwrapped headings in degrees.
// bar, x, z, duel heading, approach, camera yaw, elevation, distance, sweep of triple
type Move =
  | "guard"
  | "drive"
  | "pursue"
  | "wheel"
  | "cross"
  | "leap"
  | "reverse"
  | "last";
type Beat = [
  number,
  number,
  number,
  number,
  Move,
  number,
  number,
  number,
  number?,
];
export const remote = [9.5, 37.5];
const score: Beat[] = [
  // Approach the far bank. White commits first, black holds ground.
  [2, -1, 0, 12, "guard", -8, 22, 8],
  [3, -2.9, 1, 38, "drive", 9, 38, 7.8],
  [4, -3.8, -1, 57, "wheel", 31, 58, 8.9],
  [5, -3, -3, 123, "reverse", 50, 51, 8.5],
  [6, -0.5, -4, 160, "cross", 14, 26, 9],
  // Cut behind the other fighter during the rest.
  [8, 2, -2, 349, "leap", -16, 39, 8.3],
  [9, 0, -0.8, 387, "guard", 5, 19, 7.7],
  // White chases black across the lake, then loses the initiative.
  [10, -2, 1, 397, "drive", 3, 39, 9, 12],
  [11, -5, 3, 372, "pursue", -8, 31, 8.2, -23],
  [12, -8, 2, 322, "wheel", -12, 68, 9.6, -82],
  [13, -7, -1, 235, "reverse", 14, 55, 7.6],
  [14, -5, -3, 205, "drive", -8, 24, 8.4, -13],
  [15, -1, -3, 173, "pursue", -23, 40, 9, -34],
  // A rising cut, circling counter, two changes of lead.
  [16, 1, -1, 122, "leap", -32, 49, 8.2],
  [17, 2, 1, 80, "wheel", -13, 75, 9.7, -96],
  [18, 4, 2, -14, "reverse", 12, 32, 7.6],
  [19, 6, 3, -22, "reverse", 18, 20, 8.4, 18],
  [20, 8, 2, 14, "pursue", -11, 36, 8.5, 29],
  [21, 7, -1, 61, "wheel", -24, 70, 10, 100],
  [22, 5, -3, 184, "cross", -6, 27, 8.8],
  [23, 2, -2, 372, "guard", 21, 17, 8],
  // Spiral in, drive back out, leave space for the last draw.
  [24, 0, 0, 403, "pursue", -7, 50, 8.7, 29],
  [25, -2, 2, 444, "wheel", -16, 71, 9.3, 86],
  [26, -1, 4, 551, "leap", -5, 30, 8],
  [27, 2, 3, 570, "drive", 8, 25, 8.4, 18],
  [28, 4, 1, 609, "wheel", 33, 64, 9.6, 73],
  [29, 3, -1, 712, "reverse", 20, 47, 9.5],
  [31, 0, 0, 726, "last", -3, 14, 7.7],
];
const rad = Math.PI / 180;
type Key = { t: number; v: number[] };
const keys: Key[] = [];
function add(
  t: number,
  x: number,
  z: number,
  yaw: number,
  r: number,
  height: number,
  y: number,
  e: number,
  dist: number,
) {
  keys.push({ t, v: [x, z, yaw * rad, r, height, y * rad, e * rad, dist] });
}
add(0, 0, 0, -32, 3.6, 0, -22, 13, 11);
add(2, 0.2, 0.3, -14, 3.2, 0, -8, 17, 10);
add(3.9, 0.5, 0.15, 4, 2.9, 0, -1, 20, 9.2);
for (const [bar, x, z, heading, move, pan, tilt, distance, sweep] of score) {
  const triple = sweep !== undefined,
    at = bar * 2 + (triple ? 1 : 1.5),
    end = bar * 2 + 1.5;
  if (remote.includes(at)) {
    const angle = heading * rad;
    const away = (r: number) =>
      [
        x + (r - 1.345) * Math.cos(angle),
        z - (r - 1.345) * Math.sin(angle),
      ] as const;
    add(at - 1.1, ...away(2.1), heading - 25, 2.1, 0, pan - 9, tilt + 6, 10);
    add(at - 0.56, ...away(3.43), heading, 3.43, 0.4, pan - 5, tilt, 11.6);
    add(at, ...away(3.43), heading, 3.43, 0, pan, tilt, 11.3);
    add(at + 0.38, ...away(3.43), heading, 3.43, 0, pan + 4, tilt + 4, 11.7);
    continue;
  }
  const reverse = move === "reverse" || bar === 14 || bar === 15 || bar === 20;
  const sign = reverse ? 1 : -1;
  const push =
    move === "wheel" ? 0.2 : move === "pursue" ? 1.35 : triple ? 0.87 : 0;
  const gap =
    move === "guard"
      ? 1.94
      : move === "pursue"
        ? 1.73
        : move === "wheel"
          ? 1.98
          : move === "last"
            ? 3.98
            : 2.8;
  const strafe =
    move === "wheel" ? 38 : move === "guard" ? -23 : move === "leap" ? -31 : 0;
  const entry = move === "cross" || move === "last" ? 0 : -sign * (gap - 1.35);
  const axis = heading * rad;
  // Place one foot near the next contact before the attacker closes the gap.
  const px = x + Math.cos(axis) * entry,
    pz = z - Math.sin(axis) * entry;
  add(
    at - 0.55,
    px - 0.18,
    pz + 0.23,
    heading - strafe,
    gap,
    0,
    pan - 5,
    tilt + 4,
    Math.max(distance + 0.8, gap * 3.02),
  );
  add(
    at - 0.204,
    px,
    pz,
    heading - strafe * 0.35,
    gap,
    move === "leap" ? 1.57 : 0,
    pan - 2,
    tilt + 2,
    Math.max(distance + 0.3, gap * 2.87),
  );
  add(at, x, z, heading, 1.345, 0, pan, tilt, distance);
  if (triple) {
    for (const k of [1, 2]) {
      const u = k / 2,
        theta = axis + sweep * rad * u * 0.5;
      add(
        at + 0.25 * k,
        x + sign * push * u * Math.cos(theta),
        z - sign * push * u * Math.sin(theta),
        heading + sweep * u,
        1.345,
        0,
        pan + sweep * 0.18 * u,
        tilt + u * 3,
        distance + 0.15 * k,
      );
    }
  }
  const [cx, cz, h, , , yaw, el, range] = keys.at(-1)!.v;
  const cross = move === "cross" || move === "last";
  if (cross) {
    add(
      end + 0.17,
      cx,
      cz,
      h / rad + 89,
      0.62,
      0,
      yaw / rad,
      tilt + 5,
      range + 0.3,
    );
    add(
      end + 0.355,
      cx,
      cz,
      h / rad + 178,
      2.95,
      0,
      yaw / rad + 4,
      tilt + 10,
      10.3,
    );
  } else {
    const exit =
      move === "pursue"
        ? 1.64
        : move === "guard"
          ? 2.48
          : move === "wheel"
            ? 2.14
            : 2.3;
    const shift = move === "wheel" ? 0 : sign * (exit - 1.345);
    add(
      end + 0.34,
      cx + Math.cos(h) * shift,
      cz - Math.sin(h) * shift,
      h / rad + (move === "wheel" ? 22 : sign * 7),
      exit,
      0,
      yaw / rad + 3,
      el / rad + 5,
      Math.max(range + 0.6, exit * 3.35),
    );
  }
  if (bar === 6) add(15.57, 1, -3.1, 347, 3.37, 0, 1, 58, 11.6);
  if (bar === 29) add(61.32, 0.12, 0, 723, 4, 0, -12, 11, 13);
}
add(66, 0, 0, 906, 3.29, 0, 12, 22, 11.7);
// Shape-preserving cubic interpolation avoids overshooting at a planted foot.
function sample(t: number) {
  let j = 1;
  while (j < keys.length - 1 && keys[j].t < t) j++;
  const a = keys[j - 1],
    b = keys[j],
    dt = b.t - a.t,
    u = Math.max(0, Math.min(1, (t - a.t) / dt));
  return a.v.map((p, k) => {
    const slope = (l: Key, r: Key) => (r.v[k] - l.v[k]) / (r.t - l.t);
    const tangent = (l: number, r: number) =>
      l * r <= 0 ? 0 : (2 * l * r) / (l + r);
    const v = slope(a, b);
    const before = j === 1 ? 0 : tangent(slope(keys[j - 2], a), v);
    const after = j === keys.length - 1 ? 0 : tangent(v, slope(b, keys[j + 1]));
    return (
      p +
      (b.v[k] - p) * u * u * (3 - 2 * u) +
      dt * u * (1 - u) * ((1 - u) * before - u * after)
    );
  });
}
export function blocking(t: number) {
  const [x, z, yaw, r, leap, pan, elevation, distance] = sample(t);
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const bolt = remote.find((at) => t > at - 0.93 && t < at + 0.69);
  const drift = bolt === undefined ? 0 : t - bolt;
  const reach =
    bolt === undefined
      ? 0
      : Math.max(0, Math.min(1, (drift + 0.93) / 0.35, (0.69 - drift) / 0.31));
  return {
    x,
    z,
    yaw,
    r,
    leap,
    pan,
    elevation,
    distance,
    c,
    s,
    bolt,
    drift,
    reach,
  };
}
export type Block = ReturnType<typeof blocking>;
export function foot(p: Block, i: number) {
  const sign = i ? -1 : 1;
  const local = sign * (-p.r + (i ? 0.035 : -0.035)),
    depth = sign * 0.27;
  return {
    x: p.x + local * p.c + depth * p.s,
    z: p.z - local * p.s + depth * p.c,
  };
}
