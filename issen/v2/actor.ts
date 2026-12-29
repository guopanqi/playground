import { motion, ramp } from "./clash";
import * as T from "three";
import { scene, V, PI, sin, cos } from "./world";
export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const o = new T.Group();
  parent.add(o);
  o.position.set(x, y, z);
  return o;
}
export function mesh(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  color: number,
  x = 0,
  y = 0,
  z = 0,
  lit = true,
) {
  const o = new T.Mesh(
    geo,
    lit
      ? new T.MeshStandardMaterial({
          color,
          flatShading: true,
          side: T.DoubleSide,
        })
      : new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
  );
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
function tube(
  parent: T.Object3D,
  color: number,
  top: number,
  bottom: number,
  h: number,
  x: number,
  y: number,
  z: number,
  n = 10,
) {
  return mesh(
    parent,
    new T.CylinderGeometry(top, bottom, h, n),
    color,
    x,
    y,
    z,
  );
}
export function strip(
  count: number,
  color: number,
  parent: T.Object3D,
  alpha = 1,
) {
  const geo = new T.BufferGeometry(),
    arr = new T.BufferAttribute(new Float32Array((count + 1) * 6), 3);
  const idx = [];
  for (let i = 0; i < count * 2; i += 2)
    idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  geo.setAttribute("position", arr);
  geo.setIndex(idx);
  const m = mesh(parent, geo, color, 0, 0, 0, false);
  m.frustumCulled = false;
  m.material.transparent = true;
  m.material.depthWrite = false;
  m.material.opacity = alpha;
  return {
    m,
    set(i: number, a: T.Vector3, b: T.Vector3) {
      arr.setXYZ(i * 2, a.x, a.y, a.z);
      arr.setXYZ(i * 2 + 1, b.x, b.y, b.z);
      arr.needsUpdate = true;
    },
  };
}
type Gait = { speed: number; forward: number; lateral: number; phase: number };
export function actor(side: number) {
  const root = group(scene),
    body = group(root),
    ivory = side < 0,
    base = ivory ? 0xd6dce2 : 0x132037,
    shade = ivory ? 0x6d859e : 0x070d1c,
    trim = ivory ? 0x98271a : 0x136182,
    black = 0x090c17,
    gold = 0xd89d4a;
  root.rotation.y = ivory ? PI : 0;
  const shadow = mesh(
    root,
    new T.CircleGeometry(0.59, 32),
    0x000416,
    0,
    0.014,
    0.1,
    false,
  );
  shadow.rotation.x = -PI / 2;
  shadow.scale.set(1.55, 0.6, 1);
  shadow.material.transparent = true;
  shadow.material.opacity = 0.65;
  const legs = [-1, 1].map((s) => {
    const thigh = tube(root, shade, 0.118, 0.16, 0.46, 0, 0, 0),
      shin = tube(root, black, 0.09, 0.057, 0.4, 0, 0, 0);
    const foot = mesh(root, new T.BoxGeometry(0.29, 0.105, 0.123), black);
    return (h: number, l: number, d?: number, walk?: Gait) => {
      const ankle = new V(s * (0.29 + l * 0.36), 0.09, s * 0.12),
        hip = new V(0, h, 0.08 * s),
        knee = ankle.clone().lerp(hip, 0.48);
      if (walk) {
        const swing = walk.speed * s * sin(walk.phase);
        ankle.x += swing * 0.25 * walk.forward;
        ankle.z += swing * 0.24 * walk.lateral;
        ankle.y += Math.max(0, s * cos(walk.phase)) * 0.14 * walk.speed;
      }
      if (d !== undefined) {
        const m = motion(d, ivory),
          front = s > 0,
          a = d - m.delay;
        const step = ramp(a, -0.185, -0.02),
          through = ramp(a, 0.082, 0.32);
        const lift = front
          ? 0.21 * sin(PI * step) + 0.13 * sin(PI * through)
          : 0.31 * sin(PI * step) + 0.23 * sin(PI * through);
        ankle.y += lift;
        ankle.x =
          s * (0.36 + 0.15 * m.push - 0.214 * m.recover) +
          0.14 * (m.load - m.push) +
          (front ? 0.08 : -0.13) * sin(PI * step) -
          0.16 * sin(PI * through) +
          0.22 * m.brake;
        ankle.z = s * (0.15 + 0.085 * m.load - 0.08 * m.recover);
        // Bend a two-segment leg in the plane of the foot.
        const axis = hip.clone().sub(ankle),
          len = axis.length();
        axis.normalize();
        const along = (0.4 ** 2 - 0.46 ** 2 + len * len) / (2 * len);
        const pole = new V(1, 0, s * 0.25);
        pole.addScaledVector(axis, -pole.dot(axis)).normalize();
        knee
          .copy(ankle)
          .addScaledVector(axis, along)
          .addScaledVector(pole, Math.sqrt(Math.max(0, 0.4 ** 2 - along ** 2)));
        foot.rotation.z = -lift * 1.9;
      } else {
        foot.rotation.z = 0;
        knee.x += 0.16 * (1 + l);
      }
      foot.position.copy(ankle);
      foot.position.y = ankle.y - 0.035;
      foot.position.x += 0.04;
      for (const [o, a, b] of [
        [thigh, knee, hip],
        [shin, ankle, knee],
      ] as const) {
        o.position.copy(a).lerp(b, 0.5);
        o.scale.y = a.distanceTo(b) / (o === thigh ? 0.46 : 0.4);
        o.quaternion.setFromUnitVectors(
          new V(0, 1, 0),
          b.clone().sub(a).normalize(),
        );
      }
    };
  });
  tube(body, base, 0.225, 0.145, 0.5, 0, 0.27, 0).scale.x = 0.78;
  for (let s of [-1, 1]) {
    const sash = mesh(
      body,
      new T.BoxGeometry(0.045, 0.52, 0.077),
      shade,
      0.132,
      0.29,
      0,
    );
    sash.rotation.x = s * 0.36;
  }
  tube(body, black, 0.193, 0.192, 0.135, 0, 0.07, 0);
  tube(body, gold, 0.196, 0.196, 0.018, 0, 0.084, 0);
  const skirt = group(body);
  for (let i = 0; i < 14; i++) {
    let a = (i * PI) / 7;
    const flap = group(skirt);
    flap.rotation.y = a;
    const panel = mesh(
      flap,
      new T.PlaneGeometry(0.185, 0.62 + 0.13 * cos(a)),
      i % 2 ? shade : base,
      0,
      -0.25,
      0.278,
    );
    panel.rotation.x = -0.39;
    panel.rotation.z = 0.16;
  }
  const head = group(body, 0, 0.65, 0);
  mesh(head, new T.SphereGeometry(0.16, 10, 8), black).scale.y = 1.15;
  tube(body, trim, 0.218, 0.185, 0.11, 0, 0.505, 0);
  mesh(
    head,
    new T.BoxGeometry(0.02, 0.014, 0.164),
    0xffdc8a,
    0.154,
    0.003,
    0,
    false,
  );
  const hat = group(head, 0, 0.105, 0);
  hat.rotation.z = -0.14;
  tube(hat, ivory ? 0xb4bcc9 : 0x182234, 0.055, 0.48, 0.206, 0, 0.1, 0, 32);
  tube(hat, gold, 0.476, 0.484, 0.012, 0, -0.003, 0, 32);
  tube(hat, black, 0.48, 0.24, 0.05, 0, -0.034, 0, 32);
  tube(hat, gold, 0.047, 0.08, 0.06, 0, 0.21, 0);
  for (let i = 0; i < 16; i++) {
    const g = group(hat);
    g.rotation.y = (i * PI) / 8;
    const rib = mesh(
      g,
      new T.BoxGeometry(0.006, 0.006, 0.46),
      shade,
      0,
      0.108,
      0.26,
    );
    rib.rotation.x = 0.447;
  }
  const scarves = [0, 1, 2, 3].map((i) =>
    strip(24, [trim, ivory ? 0xff542d : 0x56dcff, base, gold][i], body),
  );
  const arm = group(body, 0, 0.398, 0.175),
    fore = group(arm, 0.316, 0, 0);
  tube(arm, base, 0.197, 0.128, 0.38, 0.15, 0, 0).rotation.z = -PI / 2;
  tube(fore, shade, 0.09, 0.133, 0.32, 0.16, 0, 0).rotation.z = -PI / 2;
  tube(fore, gold, 0.094, 0.094, 0.034, 0.292, 0, 0).rotation.z = -PI / 2;
  const hand = group(fore, 0.344, 0, 0);
  mesh(hand, new T.SphereGeometry(0.082), black);
  const blade = group(hand);
  tube(blade, black, 0.032, 0.032, 0.41, -0.058, 0, 0).rotation.z = -PI / 2;
  tube(blade, gold, 0.102, 0.102, 0.032, 0.133, 0, 0, 16).rotation.z = -PI / 2;
  const edge = strip(20, 0xfffbe3, blade);
  for (let i = 0; i <= 20; i++) {
    let u = i / 20;
    edge.set(
      i,
      new V(0.15 + u * 1.29, 0.117 * u * u, 0),
      new V(0.15 + u * 1.29, 0.117 * u * u + 0.047 * (1 - u ** 9), 0),
    );
  }
  const back = group(body, 0, 0.4, -0.18);
  tube(back, base, 0.17, 0.108, 0.5, -0.202, -0.131, 0).rotation.z = 2.13;
  tube(body, black, 0.039, 0.035, 1.45, -0.35, 0.045, -0.2).rotation.z = 1.31;
  function pose(
    t: number,
    x: number,
    z: number,
    l: number,
    a: number,
    fall: number,
    revised = false,
    sample = false,
    walk?: Gait,
  ) {
    root.rotation.z = 0;
    root.position.set(x, 0, z);
    root.rotation.y = (ivory ? PI : 0) + 0.13 + 0.22 * sin(a * PI);
    const d = t - 3.8,
      m = motion(d, ivory);
    const active = revised && d >= -0.8 && d < 1.28;
    const blend = active ? ramp(d, -0.8, -0.55) * (1 - ramp(d, 0.97, 1.28)) : 0;
    const h =
      (0.83 - 0.25 * l - 0.2 * fall) * (1 - blend) +
      blend *
        (0.805 -
          0.21 * m.load +
          0.09 * m.turn -
          0.09 * m.recoil -
          0.15 * m.brake +
          0.125 * m.recover -
          0.14 * fall);
    if (!sample) legs.forEach((f) => f(h, l, active ? d : undefined, walk));
    arm.rotation.y =
      fore.rotation.y =
      back.rotation.y =
      head.rotation.y =
      skirt.rotation.y =
        0;
    blade.rotation.set(0, 0, 0);
    body.position.y = h;
    body.rotation.set(
      0.04,
      a * 0.64 - 0.26,
      -0.12 - 0.74 * l + 0.98 * fall,
      "ZXY",
    );
    head.rotation.z = 0.32 * l - 0.05;
    skirt.rotation.z = -0.28 * l;
    arm.rotation.z = -1.06 + 0.55 * l + 1.92 * a;
    fore.rotation.z = 0.64 - 0.85 * a;
    blade.rotation.z = 0.17 - 0.16 * l + 0.59 * a;
    blade.rotation.y = -0.42 + a * 0.99;
    back.rotation.z = 0.54 * l;
    if (active) {
      const mix = (a: number, b: number) => a + (b - a) * blend;
      const { load, turn, release, twist, brake, recoil, run, recover } = m;
      const follow = release - recover;
      const strike = turn - release;
      const wind = load - m.cut;
      const spin = ivory ? 1 : -1;
      root.rotation.y = mix(
        root.rotation.y,
        (ivory ? PI : 0) + 0.1 + spin * (0.32 * twist - 0.22 * follow),
      );
      body.rotation.y = mix(
        body.rotation.y,
        -0.19 + spin * (0.91 * twist - 0.49 * strike - 1.04 * follow),
      );
      body.rotation.z = mix(
        body.rotation.z,
        -0.16 -
          0.44 * load -
          0.36 * (m.push - turn) +
          0.19 * strike -
          0.25 * follow +
          0.52 * recover +
          0.22 * brake +
          (ivory ? 0.34 : -0.21) * recoil +
          0.93 * fall,
      );
      head.rotation.y = -body.rotation.y * 0.78 * blend;
      head.rotation.z = mix(head.rotation.z, -body.rotation.z * 0.67 - 0.11);
      skirt.rotation.y = -body.rotation.y * 0.69 * blend;
      skirt.rotation.z = mix(
        skirt.rotation.z,
        -0.12 - 0.48 * (m.push - turn) - 0.6 * (run - recover) + 0.41 * brake,
      );
      arm.rotation.z = mix(
        arm.rotation.z,
        -0.91 +
          (ivory ? 1.95 : 0.32) * twist +
          (ivory ? -0.03 : 0.38) * strike +
          0.53 * follow -
          0.42 * recoil,
      );
      arm.rotation.y =
        blend * (-1.75 * twist + 0.3 * strike + spin * 1.12 * follow);
      fore.rotation.z = mix(
        fore.rotation.z,
        0.66 - 0.4 * twist + 0.25 * strike - 0.66 * follow,
      );
      fore.rotation.y = blend * (-0.56 * twist + 0.25 * follow);
      back.rotation.y = blend * (twist * 1.15 - strike * 0.7 + follow * 0.8);
      back.rotation.z = mix(
        back.rotation.z,
        0.38 - 0.79 * twist + 0.68 * strike - 0.5 * follow,
      );
      // Aim both cutting edges at the same world-space impact, then sweep through.
      const base = blade.quaternion.clone();
      const origin = hand.getWorldPosition(new V());
      const aim = new V(0, 1.28, 0).sub(origin);
      const distance = aim.length();
      aim.normalize().applyQuaternion(root.quaternion.clone().invert());
      aim.applyAxisAngle(
        new V(0, 1, 0),
        -(ivory ? 1.32 : 2.32) * wind + 1.83 * follow,
      );
      aim.applyAxisAngle(
        new V(0, 0, 1),
        (ivory ? 0.91 : -0.21) * wind - 0.54 * follow,
      );
      const world = root.quaternion
        .clone()
        .multiply(new T.Quaternion().setFromUnitVectors(new V(1, 0, 0), aim));
      const u = Math.max(0, (distance - 0.15) / 1.29);
      const local = hand
        .getWorldQuaternion(new T.Quaternion())
        .invert()
        .multiply(world);
      local.multiply(
        new T.Quaternion().setFromAxisAngle(
          new V(0, 0, 1),
          -Math.atan2(0.117 * u * u + 0.02, distance),
        ),
      );
      blade.quaternion.copy(base).slerp(local, blend * (1 - fall));
    }
    if (walk) {
      body.rotation.z -= 0.23 * walk.speed * walk.forward;
      body.rotation.x += 0.28 * walk.speed * walk.lateral;
      body.position.y += 0.063 * walk.speed * Math.abs(sin(walk.phase));
      back.rotation.z += 0.51 * walk.speed * cos(walk.phase);
      skirt.rotation.z -= 0.27 * walk.forward * walk.speed;
    }
    if (sample) return;
    for (let i = 0; i < 4; i++)
      for (let j = 0; j <= 24; j++) {
        const v = j / 24,
          w = (1 - v ** 3) * [0.065, 0.039, 0.082, 0.009][i],
          p = new V(
            -0.1 - v * (1.23 + i * 0.14 + l * 0.41),
            0.5 +
              v * (0.24 * sin(v * 5 - t * 4 + i) + 0.15 * i - 0.18 - l * 0.45),
            v * (sin(v * 6 - t * 2 + i) * 0.27) + 0.08,
          );
        if (active) {
          const lag =
            ramp(d - v * 0.15, -0.13, 0) - ramp(d - v * 0.23, 0.22, 0.52);
          p.applyAxisAngle(new V(0, 1, 0), -body.rotation.y * v * blend);
          p.z += v * lag * 0.72 * (ivory ? -1 : 1);
          p.y -= v * (0.46 * lag + 0.36 * m.brake);
        }
        scarves[i].set(j, p, p.clone().add(new V(0, w, 0.6 * w)));
      }
  }
  return { root, pose, blade, shadow };
}
