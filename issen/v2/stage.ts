import { blocking, foot } from "../song/blocking";
import { gait, follow, wake, bladeWave } from "../song/tracking";
import type { Performance } from "../song/performance";
import { motion, ramp } from "./clash";

import { moon } from "./moon";
import * as T from "three";
import {
  scene,
  cam,
  renderer,
  V,
  sin,
  cos,
  PI,
  uniforms as U,
  rand,
} from "./world";
import { actor, mesh, strip } from "./actor";

const clamp = (n: number) => Math.max(0, Math.min(1, n));
function ease(n: number) {
  let v = clamp(n);
  return v * v * (3 - 2 * v);
}
const actors = [actor(1), actor(-1)];
const glow = document.createElement("canvas");
glow.width = glow.height = 128;
let ctx = glow.getContext("2d")!,
  g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
["#ffffffeF", "#ffffff7a", "#ffffff23", "#ffffff00"].forEach((v, i) =>
  g.addColorStop([0, 0.09, 0.32, 1][i], v),
);
ctx.fillStyle = g;
ctx.fillRect(0, 0, 128, 128);
const tex = new T.CanvasTexture(glow);
function flare(color: number) {
  const s = new T.Sprite(
    new T.SpriteMaterial({
      map: tex,
      color,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  scene.add(s);
  return s;
}
const core = flare(0xffc05b),
  bar = flare(0xffdc92),
  shine = new T.PointLight(0xffcb74, 0, 6);
scene.add(shine);
shine.position.set(0, 1.4, 0.6);
const trails = actors.map((_, i) => [
  strip(36, i ? 0xff451a : 0x41afff, scene),
  strip(36, 0xfff9de, scene),
]);
const ribbons = Array.from({ length: 18 }, (_, i) =>
  strip(70, i % 3 ? 0xffc058 : 0xfffada, scene),
);
const ink = Array.from({ length: 32 }, () => strip(25, 0x020512, scene));
const slashes = Array.from({ length: 5 }, (_, i) =>
  strip(40, i % 2 ? 0xffb446 : 0xe8fbff, scene),
);
const dummy = new T.Object3D();
function batch(geo: T.BufferGeometry, count: number) {
  const o = new T.InstancedMesh(
    geo,
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    count,
  );
  scene.add(o);
  o.frustumCulled = false;
  return o;
}
const shards = batch(new T.OctahedronGeometry(), 900),
  sparks = batch(new T.ConeGeometry(1, 1, 4), 350);
for (let i = 0; i < 900; i++) {
  shards.setColorAt(
    i,
    new T.Color([0xcdfaff, 0x5285ab, 0xeee9c6, 0x83e0ff, 0xffbb51][i % 5]),
  );
  if (i < 350) sparks.setColorAt(i, new T.Color(i % 3 ? 0xffc44c : 0xfffbe5));
}
export type Show = {
  fx?: Performance;
  shot?: number;
  flourish?: (f: Performance | undefined, weak: boolean, side: number) => void;
  clock: number;
  side: number;
  step: number;
  end: boolean;
  cue: number;
  finale: number;
  strength: number;
  combo: number;
  angle: number;
};
export function render(
  t: number,
  ok: boolean,
  {
    revised,
    clean,
    weak,
    mode,
    camera,
    show,
  }: {
    revised: boolean;
    clean: boolean;
    weak: boolean;
    mode: number;
    camera: number;
    show?: Show;
  },
) {
  const fx = show?.fx,
    shot = show?.shot ?? 0;
  const wounded = fx?.type === "miss",
    paint = fx?.type === "ink",
    flower = fx?.type === "lotus" || fx?.type === "snow";
  const age = fx?.age ?? 9;
  const pulse =
    ramp(age, 0, 0.05) * (1 - ramp(age, 0.23, flower ? 0.94 : 0.61));
  const impact = fx && !wounded ? pulse : 0;
  const triple = show && show.step >= 0;
  const time = show?.clock ?? t;
  const route = show?.flourish ? blocking(time) : undefined;
  const beat = show?.cue ?? 0;
  const force = show?.strength ?? 1;

  const d = t - 3.8,
    b = show ? show.finale : t - 5,
    charge = ease((t - 2.1) / 1.42),
    dash = ease((t - 3.46) / 0.34),
    pass = ease((d - 0.19) / 0.34),
    settle = ease((d - 0.58) / 0.55),
    wave =
      ok || (show && b > -0.12)
        ? ease((b + 0.12) / 0.53) * (1 - ease((b - 1.16) / 0.8))
        : 0;
  const shock = d < 0 ? 0 : Math.exp(-d * (show ? 9 : 6)) * force,
    power = weak ? 0.18 : 1;
  function place(i: number, Tm: number, sample = false) {
    const s = i ? -1 : 1,
      D = Tm - 3.8,
      A = ease((Tm - 3.46) / 0.34),
      P = ease((D - 0.19) / 0.34);
    const m = motion(D, !!i);
    // During a triple, keep the fighters close until the last beat.
    if (triple) {
      if (show.step > 0 && D < 0) {
        m.x = i ? -1.31 : -1.38;
        m.z = 0.27;
      }
      if (!show.end && D > 0) {
        m.x = i ? -1.31 : -1.38;
        m.z = 0.27;
      }
    }
    const side = show?.side ?? 1;
    const turnBack = show && show.end ? ramp(D, 0.36, 0.744) : 0;

    // Solve the sword contact in local duel space, then rotate the pair together.
    if (show) {
      m.x += (2.8 - m.x) * turnBack;
      m.z += (-0.63 - m.z) * turnBack;
    }
    const b = route ? (sample ? blocking(time + Tm - t) : route) : undefined;
    const walk = b && !sample ? gait(time, b, i) : undefined;
    if (walk) walk.speed *= ramp(Math.abs(D), 0.045, 0.24);
    if (b) {
      m.x = -b.r + (i ? 0.035 : -0.035);
      m.z = 0.27;
    }
    const bodyTime =
      triple && !show.end && D > 0
        ? 3.8 - 0.114 * ramp(D, 0.033, 0.136)
        : show && D > 0.32
          ? Tm + 0.63 * turnBack
          : Tm;
    // White sends the cut on the third cue, black turns it on the fourth.
    const poseTime =
      i && b?.bolt !== undefined ? bodyTime + 0.434 * b.reach : bodyTime;
    actors[i].pose(
      poseTime,
      s * (revised ? m.x : -2.8 + 1.72 * A + 3.81 * P),
      s * (revised ? m.z : 0.63 - 0.53 * A - 0.8 * P),
      0.08 +
        0.45 * ease((Tm - 2.1) / 1.42) +
        0.27 * A -
        0.76 * ease((D - 0.58) / 0.55),
      ease((Tm - 3.6) / 0.21) *
        (1 - ease((D - 0.2) / 0.36)) *
        (i || ok ? 1 : 0.24),
      !ok && !i ? (1 - turnBack) * ease((D - (revised ? 0.16 : 0)) / 0.25) : 0,
      revised,
      sample,
      walk,
    );
    if (show) {
      const root = actors[i].root;
      if (b && route) {
        const pos = foot(b, i);
        root.position.set(pos.x - route.x, i ? b.leap : 0, pos.z - route.z);
        root.rotation.y += b.yaw;
        if (i) root.rotation.y += b.leap * 1.35;
      } else {
        root.position.x *= side;
        root.position.z *= side;
        root.rotation.y += (side < 0 ? PI : 0) + PI * turnBack;
      }
      if (triple) {
        const pulse = sin(PI * ramp(D, -0.107, 0.121));
        root.rotation.y +=
          (show.step === 1 ? -0.34 : 0.19) *
          (1 - pulse) *
          (1 - ramp(D, 0.2, 0.47)) *
          ramp(D, -0.3, -0.08);
      }
      if (i) root.position.y += 0.055 * beat;
      const response = ramp(age, 0, 0.12) * (1 - ramp(age, 0.13, 0.53));
      root.rotation.z = 0;
      if (wounded && !i) {
        root.position.x -= (b?.c ?? side) * response * 0.51;
        root.position.z += (b?.s ?? 0) * response * 0.51;
        root.rotation.z = response * 0.66;
        root.position.y += response * 0.17;
      } else if (i && fx?.complete && !wounded) {
        root.position.y += response * (shot === 2 ? 0.94 : 0.3);
        root.rotation.z = -0.51 * response;
      }
    }
  }
  actors.forEach((a, i) => {
    const tail = trails[i],
      alpha = clean
        ? 0
        : revised
          ? ramp(d, -0.09, 0) * (1 - ramp(d, 0.115, 0.31))
          : ease((t - 3.44) / 0.27) * (1 - ease((d - 0.22) / 0.32));
    if (route?.bolt !== undefined && i) {
      const glow = ramp(d, -0.51, -0.434) * (1 - ramp(d, -0.4, -0.215));
      tail[0].m.visible = tail[1].m.visible = glow > 0;
      tail[0].m.material.opacity = 0.47 * glow;
      tail[1].m.material.opacity = glow;
    } else {
      tail[0].m.visible = tail[1].m.visible = true;
      tail[0].m.material.opacity = 0.43 * alpha;
      tail[1].m.material.opacity = alpha;
    }
    // Sample the animated sword in world coordinates, newest pose last.
    if (tail[1].m.material.opacity > 0)
      for (let j = 0; j <= 36; j++) {
        let v = j / 36;
        place(i, t - (1 - v) * (revised ? 0.163 : 0.245), true);
        const tip = a.blade.localToWorld(new V(1.46, 0.12, 0)),
          heel = a.blade.localToWorld(new V(0.3, 0, 0));
        tail[0].set(
          j,
          tip,
          tip.clone().lerp(heel, (revised ? 0.32 : 0.48) * v),
        );
        tail[1].set(j, tip, tip.clone().lerp(heel, 0.047 * v));
      }
    place(i, t);
    a.shadow.position.y = 0.014 - a.root.position.y;
    a.shadow.material.opacity = 0.65 / (1 + 2 * a.root.position.y);
  });
  wake(time, route);
  bladeWave(route, ok);
  const reach = route ? route.reach * (route.r - 1.345) : 0;
  const strike = new V(-reach * (route?.c ?? 0), 0, reach * (route?.s ?? 0));
  sparks.position.copy(strike);
  shine.position.set(strike.x, 1.4, strike.z + 0.6);
  U.hit.value.set(strike.x, strike.z);
  U.origin.value.set(route?.x ?? 0, route?.z ?? 0);
  U.other.value.set(actors[0].root.position.x, actors[0].root.position.z);
  U.depth.value = actors[1].root.position.z;
  U.clock.value = time;
  U.dark.value = (0.49 * shock + 0.53 * wave) * power;
  const shade =
    (weak ? 0.35 : 1) *
    pulse *
    (paint
      ? 0.99
      : flower
        ? 0.93
        : wounded
          ? 0.68
          : fx?.type === "wind"
            ? 0.79
            : 0.39);
  U.paper.value =
    paint && !weak
      ? 0.86 * ramp(age, 0.17, 0.24) * (1 - ramp(age, 0.31, 0.53))
      : 0;
  U.dark.value = Math.min(0.96, U.dark.value + shade);
  U.focus.value = actors[1].root.position.x;
  U.rings.value = Math.max(0, d);
  U.burst.value = d < 0 ? beat * 0.55 : Math.exp(-d * 2) * force;
  const zoom = triple
    ? 1 -
      0.27 *
        ramp(d, show.step === 0 ? -0.42 : -2, show.step === 0 ? -0.07 : -1) +
      0.27 * (show.end ? ramp(d, 0.08, 0.41) : 0) +
      0.11 * wave
    : revised
      ? 1 -
        0.31 * ramp(d, -0.52, -0.05) +
        0.31 * ramp(d, 0.076, 0.405) +
        0.13 * wave
      : 1 - 0.24 * (dash - settle) + 0.13 * wave;
  const az = show ? show.angle : 0.21 * sin(t * 0.92) + 0.36 * (pass - settle);
  let position = [
    [
      8.7 * sin(az) * zoom,
      3.1 +
        (show ? 1.35 * (1 - cos(time * 0.54)) : 0) +
        (revised
          ? 2.5 *
            ((triple && show.step > 0 ? 1 : ramp(d, -0.5, -0.12)) -
              ramp(d, 0.18, 0.74))
          : 2.65 * (dash - settle)) +
        wave * 0.45,
      8.7 * cos(az) * zoom,
    ],
    [3.8, 7, 6],
    [0, 1.85, 9.8],
    [0, 11.9, 0.05],
  ][camera];
  cam.position
    .set(position[0], position[1], position[2])
    .multiplyScalar(Math.max(1, 1.77 / cam.aspect));
  if (!route && show?.flourish && !weak) {
    const tilt = shot === 0 ? 5.2 : shot === 1 ? -2 : shot === 4 ? 2 : 0;
    cam.position.y += tilt * impact;
    cam.position.multiplyScalar(1 - 0.16 * impact + 0.08 * wave);
  }
  cam.lookAt(
    0.1 * shock * sin(105 * d) * power,
    (mode === 3 ? 0.73 : 1.02) + 0.086 * shock * cos(d * 138) * power,
    0,
  );
  if (route) follow(time, route, weak, shock * power);
  if (!weak && fx)
    cam.rotateZ((wounded ? -0.09 : shot === 3 ? 0.065 : -0.035) * pulse);
  moon(b, wave);
  if (show) {
    cam.position.y += 0.08 * beat;
    cam.updateMatrixWorld();
  }
  scene.backgroundIntensity = Math.max(0.035, 1 - 0.93 * wave - shade);
  const intensity = shock + 0.31 * wave + beat * 0.16;
  core.position.set(strike.x, 1.28, strike.z);
  if (beat > 0.001 && d < 0)
    core.position.copy(actors[1].blade.localToWorld(new V(1.38, 0.12, 0)));
  bar.position.copy(core.position);
  core.scale.setScalar(7 * intensity);
  bar.scale.set(18 * intensity, 0.34 * intensity, 1);
  shine.intensity = power * (shock * 38 + wave * 9);
  core.material.opacity = bar.material.opacity = power;
  ink.forEach((o, i) => {
    const f = i % 2 ? 1 : -1,
      jump = t > (revised ? 3.91 : 4),
      age = revised ? (jump ? d - 0.11 : d + 0.169) : jump ? t - 4 : t - 3.48;
    o.m.visible = !route && age >= 0 && age < 0.59;
    if (!o.m.visible) return;
    const k = rand(i + 98),
      h = rand(234 + i),
      a = jump ? 1.08 : 2.8,
      b = jump ? -2.73 : 1.08;
    o.m.material.opacity = (0.42 + 0.51 * k) * (1 - ease((age - 0.22) / 0.36));
    for (let j = 0; j <= 25; j++) {
      const v = j / 25,
        q = ease(age / (revised ? 0.161 : 0.31)) * v;
      const w =
        (0.023 + 0.22 * k) * sin(v * PI) * (0.65 + 0.46 * rand(i * 25 + j));
      const p = new V(
        (show?.side ?? 1) * f * (a + (b - a) * q + 0.23 * k),
        0.29 + 0.88 * h + 0.44 * sin(PI * q + h * 2) + 0.04 * rand(i + j),
        f * (-0.15 * a + q * 0.59) + 0.3 * k,
      );
      o.set(j, p, p.clone().add(new V(0.09, w, w * 0.6)));
    }
  });
  slashes.forEach((o, i) => {
    let v = d - i * 0.058;
    o.m.visible =
      v >= 0 && v < (revised ? 0.21 : 0.47) && (revised ? !i : ok || !i);
    if (!o.m.visible) return;
    o.m.material.opacity =
      1 - ease((v - (revised ? 0.048 : 0.14)) / (revised ? 0.162 : 0.33));
    const angle =
      show && triple
        ? [0.41, -0.52, 0.07][show.step]
        : [0.14, -0.65, 1.19, -0.07, 0.48][i];
    for (let j = 0; j <= 40; j++) {
      let q = j / 40,
        L = (q * 2 - 1) * (1.2 + 5 * ease(v / (revised ? 0.024 : 0.115))),
        w = sin(q * PI) * (0.038 + 0.14 * rand(j + i)) * (1 - v);
      let p = new V(
        L * cos(angle),
        1.31 + L * sin(angle) + 0.16 * L * L * (i % 2 ? -0.24 : 0.19),
        L * 0.14,
      );
      o.set(j, p, p.clone().add(new V(0, w, 0.03)));
    }
  });
  ribbons.forEach((o, i) => {
    const f = show
      ? Math.max(wave, i < Math.min(12, show.combo) ? 0.56 : 0)
      : ok
        ? ease((d - i * 0.04) / 0.33) * (1 - ease((b - 1) / 0.86))
        : 0;
    o.m.visible = f > 0;
    if (!f) return;
    o.m.material.opacity = 0.94 * f;
    for (let j = 0; j <= 70; j++) {
      let q = j / 70,
        a = q * (1.9 + 2 * wave) * f + i * 2.4 + time * 0.49,
        r = (1 + wave * 1.4 + rand(i) * 2.3) * (0.43 + 0.7 * q),
        h = i * 0.03 + wave * 2.7;
      const p = new V(
        r * cos(a),
        0.09 + h * (0.5 + 0.47 * sin(a + i)) + q * 0.15,
        r * sin(a),
      );
      o.set(
        j,
        p,
        p
          .clone()
          .add(new V(0.006, (0.012 + 0.023 * wave) * sin(PI * q), 0.008)),
      );
    }
  });
  for (let i = 0; i < 900; i++) {
    const a = rand(i) * PI * 2,
      r = rand(i + 923),
      k = rand(i + 3543);
    const idle = i < 130;
    if (!idle && !wave) break;
    const v = idle ? 0.008 + r * 0.011 : wave * (0.017 + 0.089 * r ** 6),
      radius = idle
        ? 1 + k * 6
        : (1.86 + k * 3.1) * (0.32 + 1.17 * ease((b + 0.1) / 1.5));
    const theta = a + (idle ? time * 0.12 : 1.65 * ease(b / 1.65));
    dummy.position.set(
      cos(theta) * radius,
      idle
        ? 0.16 + 2.8 * rand(i + 645) + 0.11 * sin(time + a)
        : 0.03 + wave * (0.5 + 3.6 * r) + 0.42 * sin(a * 3 + b),
      sin(theta) * radius,
    );
    dummy.rotation.set(a, time * 2 + k * 3, a + b);
    dummy.scale.set(v, v * (idle ? 1 : 2.1), v * 0.16);
    dummy.updateMatrix();
    shards.setMatrixAt(i, dummy.matrix);
  }
  shards.count = wave ? 540 : 130;
  shards.instanceMatrix.needsUpdate = true;
  sparks.visible = d > 0 && d < 1;
  if (sparks.visible)
    for (let i = 0; i < 350; i++) {
      const a = rand(i) * 6.28,
        k = rand(i + 430),
        v = (1 - Math.exp(-d * 4)) * (0.7 + 5 * k);
      dummy.position.set(
        v * cos(a),
        1.3 + v * sin(a) * 0.7 - d * d * 3,
        v * (rand(i + 400) - 0.5),
      );
      dummy.rotation.set(0, 0, a - PI / 2);
      dummy.scale.set(0.014, 0.64 * (1 - d) ** 4 * k + 0.023, 0.012);
      dummy.updateMatrix();
      sparks.setMatrixAt(i, dummy.matrix);
    }
  sparks.instanceMatrix.needsUpdate = true;
  if (show) {
    sparks.count = Math.floor(350 * force);
    slashes[0].m.material.opacity *= force;
    if (!show.end && d > 0) ink.forEach((o) => (o.m.visible = false));
    if (!ok && d >= 0) shine.color.setHex(0xff3612);
    else shine.color.setHex(0xffcb74);
  }
  if (show?.flourish) {
    show.flourish(fx, weak, show.side);
    slashes.forEach((o) => (o.m.visible = false));
    if (wounded || paint || flower || !ok || fx?.type === "wind")
      sparks.visible = false;
    if (wounded || paint || flower)
      ribbons.forEach((o) => (o.m.visible = false));
    actors.forEach(({ root }, i) =>
      root.traverse((child) => {
        if (
          !(child instanceof T.Mesh) ||
          !(child.material instanceof T.MeshStandardMaterial)
        )
          return;
        const mat = child.material;
        if (!mat.userData.base) mat.userData.base = mat.color.clone();
        mat.color.copy(mat.userData.base).multiplyScalar(1 - shade * 0.99);
        mat.emissive.setHex(wounded ? 0x9c111e : 0xffedcb);
        mat.emissiveIntensity =
          fx && i === (wounded ? 0 : 1)
            ? (weak ? 0.13 : 1) * Math.max(0, 1 - age / 0.077)
            : 0;
      }),
    );
  }
  if (clean) {
    for (const o of [...slashes, ...ink, ...ribbons]) o.m.visible = false;
    sparks.visible = false;
    shine.intensity = 0;
    core.material.opacity = bar.material.opacity = 0;
    U.dark.value = 0;
    U.burst.value = 0;
  }
  renderer.render(scene, cam);
}
