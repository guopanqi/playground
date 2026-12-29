import { blocking, foot, type Block } from "./blocking";
import { cam, scene, V, PI, rand, sin, cos } from "../v2/world";
import { strip } from "../v2/actor";
import { ramp } from "../v2/clash";

// Render relative to the travelling pair. The water keeps world coordinates.
export function follow(t: number, p: Block, weak: boolean, kick: number) {
  const prev = blocking(t - 0.27),
    next = blocking(t + 0.36);
  const clamp = (u: number) => Math.min(1.17, Math.max(-1.17, u));
  const az = p.pan,
    tilt = weak ? 0.58 + p.elevation * 0.23 : p.elevation;
  const lead = weak ? 0 : 0.87 * sin(0.91 * t + 0.53) + 0.28 * cos(1.65 * t);
  const x = clamp(
    0.64 * (prev.x - p.x) + 0.37 * (next.x - p.x) + lead * cos(az),
  );
  const z = clamp(
    0.64 * (prev.z - p.z) + 0.37 * (next.z - p.z) - lead * sin(az),
  );
  const target = new V(x, 0.86 + p.leap * 0.23, z);
  const eye = new V(sin(az) * cos(tilt), sin(tilt), cos(az) * cos(tilt));
  const right = new V(cos(az), 0, -sin(az)),
    up = eye.clone().cross(right);
  // Fit both silhouettes, including the landing foot and the hat, in the action area.
  let radius = p.distance + (weak ? 0.55 : 0);
  const half = Math.tan((cam.fov * PI) / 360);
  for (let i = 0; i < 2; i++) {
    const pos = foot(p, i);
    for (const y of [0, 2.02]) {
      const pt = new V(pos.x - p.x, y + (i ? p.leap : 0), pos.z - p.z).sub(
        target,
      );
      const depth = pt.dot(eye);
      const v = pt.dot(up);
      radius = Math.max(
        radius,
        depth + (Math.abs(pt.dot(right)) + 0.48) / (0.92 * half * cam.aspect),
        depth + Math.abs(v) / ((v > 0 ? 0.86 : 0.75) * half),
      );
    }
  }
  cam.position.copy(eye).multiplyScalar(radius).add(target);
  target.x += kick * 0.055 * sin(t * 125);
  target.y += kick * 0.045 * cos(t * 112);
  cam.lookAt(target);
}
const wakes = Array.from({ length: 12 }, (_, i) =>
  strip(24, i % 6 === 0 ? 0x061228 : i < 6 ? 0x97e3ff : 0xffdcac, scene),
);
export function wake(t: number, p: Block | undefined) {
  wakes.forEach((o) => (o.m.visible = !!p));
  if (!p) return;
  for (let j = 0; j <= 24; j++) {
    const u = j / 24,
      b = blocking(t - 0.33 * u),
      a = blocking(t - 0.33 * u - 0.028);
    for (let i = 0; i < 2; i++) {
      const here = foot(b, i),
        past = foot(a, i);
      const dx = here.x - past.x,
        dz = here.z - past.z,
        len = Math.hypot(dx, dz),
        speed = Math.min(1, len * 3);
      const nx = -dz / (len + 0.00001),
        nz = dx / (len + 0.00001);
      for (let k = 0; k < 6; k++) {
        const dark = k === 0,
          spread = (k % 2 ? 1 : -1) * (0.15 + u * 0.56 + rand(k) * 0.14),
          offset = dark ? 0 : spread;
        const point = new V(
          here.x - p.x + nx * offset,
          dark ? 0.38 + (i ? b.leap : 0) : 0.021,
          here.z - p.z + nz * offset,
        );
        const width =
          (1 - u) ** 1.4 *
          speed *
          (dark ? 0.87 : 0.08) *
          (1 + 0.23 * rand(k + j * 9));
        const o = wakes[i * 6 + k];
        o.m.material.opacity = dark ? 0.68 : 0.55;
        o.set(
          j,
          point,
          point.clone().add(new V(nx * width, dark ? width : 0.01, nz * width)),
        );
      }
    }
  }
}
export function gait(t: number, p: Block, i: number) {
  const q = blocking(t - 0.055),
    pos = foot(p, i),
    last = foot(q, i);
  const dx = (pos.x - last.x) / 0.055,
    dz = (pos.z - last.z) / 0.055;
  const sign = i ? -1 : 1,
    speed = Math.hypot(dx, dz);
  return {
    speed: Math.min(1, speed / 3.2),
    forward: (sign * (p.c * dx - p.s * dz)) / (speed + 0.001),
    lateral: (sign * (p.s * dx + p.c * dz)) / (speed + 0.001),
    phase: PI * (t * 4 + i * 0.42),
  };
}

// A crescent travels the distance between the blades; it adds no input.
const waves = Array.from({ length: 5 }, () => strip(32, 0xffffff, scene));
export function bladeWave(p: Block | undefined, parried: boolean) {
  const t = p?.drift ?? 0;
  for (let k = 0; k < waves.length; k++) {
    const o = waves[k];
    o.m.visible =
      p?.bolt !== undefined && t >= -0.434 && t < (parried ? 0.36 : 0.07);
    if (!o.m.visible || !p) continue;
    const back = t >= 0 && parried;
    const progress = back ? ramp(t, 0, 0.36) : ramp(t, -0.434, 0.015);
    const x = (p.r - 1.345) * (back ? 2 * progress - 1 : 1 - 2 * progress);
    const dir = back ? 1 : -1;
    o.m.material.color.setHex(k === 0 ? 0xffffef : back ? 0x56dcff : 0xff743c);
    o.m.material.opacity =
      (1 - ramp(t, back ? 0.26 : 0, back ? 0.36 : 0.07)) * (k === 0 ? 1 : 0.59);
    for (let j = 0; j <= 32; j++) {
      const a = j / 32 - 0.5,
        z = a * 2.36,
        u = x - dir * (a * a * 2.47 + k * 0.103),
        y = 1.26 + z * 0.52;
      const v = new V(u * p.c + z * p.s, y, z * p.c - u * p.s);
      o.set(
        j,
        v,
        v
          .clone()
          .addScaledVector(
            new V(-dir * p.c, 0.03, dir * p.s),
            (0.05 + k * 0.047) * cos(a * PI),
          ),
      );
    }
  }
}
