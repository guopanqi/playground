import { blocking, foot } from "./blocking";
import * as T from "three";
import { scene, cam, PI, sin, cos, V, rand } from "../v2/world";
import { ramp } from "../v2/clash";
import type { Performance } from "./performance";

// Petals are cupped, tapered surfaces, with a pale ridge on the fold.
function petal() {
  const g = new T.PlaneGeometry(1, 1, 8, 22),
    p = g.attributes.position,
    colors = [];
  for (let i = 0; i < p.count; i++) {
    const v = 0.5 - p.getY(i),
      x = 2 * p.getX(i),
      s = Math.max(0, sin(PI * v)) ** 0.74;
    p.setXYZ(
      i,
      x * 0.159 * s + 0.084 * v ** 2,
      v,
      0.18 * sin(PI * v) - 0.13 * v ** 4 + 0.075 * x * x * s,
    );
    const light =
      (0.31 + 0.69 * v ** 0.5) * (0.78 + 0.22 * cos(x * 6) + 0.1 * sin(24 * x));
    colors.push(light, light * (0.58 + 0.42 * v), light * (0.53 + 0.47 * v));
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
const shape = petal(),
  dummy = new T.Object3D();
function instances(n: number) {
  const obj = new T.InstancedMesh(
    shape,
    new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }),
    n,
  );
  obj.frustumCulled = false;
  obj.visible = false;
  scene.add(obj);
  return obj;
}
const bloom = instances(54),
  rain = instances(600);
const center = new V(0, 1.13, 0);
const color = new T.Color();
function update(obj: T.InstancedMesh) {
  obj.instanceMatrix.needsUpdate = true;
  obj.instanceColor!.needsUpdate = true;
}
function flower(t: number, snow: boolean, power: number) {
  const open = ramp(t, 0.025, 0.31),
    breakup = ramp(t, 0.51, 0.81);
  bloom.visible = t > 0.025 && t < 0.81;
  if (!bloom.visible) return;
  for (let i = 0; i < 54; i++) {
    const ring = Math.floor(i / 18),
      a = (i * PI) / 9 + ring * 0.18 + t * 0.34,
      fracture = breakup * (1 + rand(i)),
      length = (2.46 - ring * 0.61) * (0.77 + 0.35 * rand(i + 5)) * power;
    dummy.position.set(
      -sin(a) * fracture * 1.6,
      cos(a) * fracture * 1.6,
      ring * 0.19 + fracture * (rand(i + 48) * 3 - 1),
    );
    dummy.rotation.set(
      0.31 * ring + (1 - open) * 1.42 - 0.13 + fracture,
      fracture * 3 + 0.31,
      a,
      "ZXY",
    );
    dummy.scale
      .set(0.15 + open, open, 0.74)
      .multiplyScalar(length * (1 - breakup));
    dummy.updateMatrix();
    bloom.setMatrixAt(i, dummy.matrix);
    bloom.setColorAt(
      i,
      color
        .setHex(
          snow
            ? [0xdafcff, 0xfffbf3, 0xa2dfee][i % 3]
            : [0xff252b, 0xfd525c, 0xef122b][i % 3],
        )
        .multiplyScalar(0.84 + rand(i + 76) * 0.81),
    );
  }
  update(bloom);
}
function storm(t: number, white: boolean, wind: boolean, power: number) {
  const scale = ramp(t, 0, 0.18) * (1 - ramp(t, 0.55, 0.95));
  rain.visible = scale > 0;
  if (!rain.visible) return;
  rain.count = wind ? 550 : 360;
  for (let i = 0; i < rain.count; i++) {
    const k = rand(i),
      v = rand(i + 825),
      j = rand(i + 371),
      a = k * PI * 2 + 1.72 * t + v * 1.2;
    const r = (0.16 + v * 5.5) * ramp(t, 0, 0.38);
    const z =
      (j - 0.19) *
      Math.min(5.3, cam.position.length() * 0.93) *
      ramp(t, 0, 0.53);
    dummy.position.set(
      cos(a) * r + (wind ? 3 * t - 1 : 0),
      sin(a) * r * 0.73 - 0.9 * t * t,
      z,
    );
    dummy.rotation.set(k * 6 + t * 4, j * 3 + t * 3, a + t * 1.7);
    dummy.scale
      .set(1.5, 1, 1)
      .multiplyScalar((0.095 + 0.65 * j ** 4) * scale * power);
    dummy.updateMatrix();
    rain.setMatrixAt(i, dummy.matrix);
    rain.setColorAt(
      i,
      color
        .setHex(
          white
            ? [0xfffff6, 0x97e5ff, 0xe0fbff][i % 3]
            : wind
              ? [0xff9bc1, 0xffdbda, 0xffedee][i % 3]
              : [0xff212f, 0xfb493d, 0xff6770][i % 3],
        )
        .multiplyScalar(1.55),
    );
  }
  update(rain);
}
// Dry-brush marks with separately split tips and trailing bristles.
function brush() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  for (let i = 0; i < 445; i++) {
    const y = rand(i) * 120 + 4;
    ctx.strokeStyle = "rgba(255,255,255," + (0.12 + 0.7 * rand(i + 77)) + ")";
    ctx.lineWidth = 0.42 + rand(i + 24) * 2;
    ctx.beginPath();
    ctx.moveTo(rand(i + 100) ** 2 * 396, y);
    ctx.quadraticCurveTo(
      460,
      y + rand(i + 80) * 13 - 7,
      1024 - rand(i + 50) ** 2 * 354,
      64 + (y - 64) * 1.4,
    );
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 72; i++) {
    const y = rand(i + 3) * 128;
    ctx.strokeStyle = "rgba(0,0,0," + (0.12 + 0.45 * rand(i + 31)) + ")";
    ctx.lineWidth = rand(i) * 2.2;
    ctx.beginPath();
    ctx.moveTo(850 * rand(i + 17), y);
    ctx.lineTo(1024, y - 10 + rand(i + 93) * 20);
    ctx.stroke();
  }
  return new T.CanvasTexture(c);
}
const ink = brush();
const group = new T.Group();
scene.add(group);
group.add(bloom, rain);
const marks = Array.from({ length: 5 }, (_, i) => {
  const o = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: ink,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }),
  );
  o.renderOrder = 5 + i;
  group.add(o);
  return o;
});
const spray = new T.InstancedMesh(
  new T.ConeGeometry(1, 1, 3),
  new T.MeshBasicMaterial({
    color: 0x080917,
    depthTest: false,
    transparent: true,
  }),
  170,
);
spray.frustumCulled = false;
spray.renderOrder = 12;
group.add(spray);
const arcs = Array.from({ length: 30 }, () => {
  const geo = new T.PlaneGeometry(1, 1, 64, 1);
  const o = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
  );
  o.frustumCulled = false;
  group.add(o);
  return o;
});
export function flourish(
  f: Performance | undefined,
  weak: boolean,
  side: number,
  time?: number,
) {
  group.visible = !!f;
  if (!f) return;
  const { type, age: t } = f,
    fail = type === "miss",
    snow = type === "snow",
    lotus = snow || type === "lotus",
    wind = type === "wind",
    inked = type === "ink",
    cut = type === "cut";
  const size =
    (0.84 + Math.min(6, f.streak) * 0.039) *
    (f.perfect ? 1 : 0.84) *
    (weak ? 0.79 : 1);
  group.position.copy(center);
  if (time !== undefined) {
    const p = blocking(time),
      at = blocking(time - t);
    const pos = fail
      ? foot(p, 0)
      : {
          x: at.x - at.reach * (at.r - 1.345) * at.c,
          z: at.z + at.reach * (at.r - 1.345) * at.s,
        };
    group.position.x = pos.x - p.x;
    group.position.z = pos.z - p.z;
  } else if (fail) group.position.x = -side * 0.8;
  group.quaternion.copy(cam.quaternion);
  group.scale.setScalar(Math.min(1, cam.aspect * 0.92));
  flower(lotus ? t : -1, snow, size);
  storm(lotus ? t - 0.47 : wind ? t : -1, snow, wind, size);
  const sign = f.bar % 2 === 0 ? 1 : -1;
  marks.forEach((o, i) => {
    const age = t - i * 0.055;
    o.visible = age >= 0 && age < (inked ? 0.51 : 0.24) && i < (inked ? 4 : 1);
    if (!o.visible) return;
    const a = fail
      ? -0.72 * side
      : inked
        ? [0.26, -1.14, 0.67, -0.06][i] * sign
        : cut
          ? [0.56, -0.78][f.index]
          : -0.15 * sign;
    const span = ramp(age, -0.012, 0.075),
      x = (span - 1) * 4.8;
    o.position.set(cos(a) * x, sin(a) * x, 0);
    o.rotation.z = a;
    o.scale.set(
      span * (inked ? 10.8 : 15),
      inked ? (1.02 - i * 0.19) * size : fail ? 0.29 : 0.084,
      1,
    );
    o.material.color.setHex(
      fail ? 0xe13936 : inked ? (i === 3 ? 0xffdda3 : 0xff3616) : 0xfffbd6,
    );
    o.material.opacity =
      (1 - ramp(age, inked ? 0.27 : 0.08, inked ? 0.51 : 0.24)) *
      (weak ? 0.55 : 1);
  });
  spray.visible = (fail || inked) && t > (fail ? 0 : 0.17) && t < 0.62;
  if (spray.visible) {
    const u = fail ? t : t - 0.17,
      fade = 1 - ramp(u, 0.17, 0.44);
    for (let i = 0; i < 170; i++) {
      const a = i * 2.4,
        r = rand(i) ** 3,
        L = (0.49 + 2.55 * r) * ramp(u, 0, 0.13) * (fail ? 0.51 : 1);
      dummy.position.set(cos(a) * L * 0.5, sin(a) * L * 0.5, 0.12);
      dummy.rotation.set(0, 0, a - PI / 2);
      dummy.scale.set((0.015 + 0.15 * rand(325 + i)) * fade, L * fade, 0.01);
      dummy.updateMatrix();
      spray.setMatrixAt(i, dummy.matrix);
    }
    spray.material.color.setHex(fail ? 0x25030b : 0x060910);
    spray.instanceMatrix.needsUpdate = true;
  }
  arcs.forEach((o, i) => {
    const filament = lotus && i >= 6;
    o.visible =
      !fail && !inked && t < (filament ? 0.8 : 0.56) && (i < 6 || filament);
    if (!o.visible) return;
    const p = o.geometry.attributes.position;
    const end = ramp(t, -0.02, filament ? 0.38 : 0.162);
    const tilt = cut ? (f.index === 1 ? -0.81 : 0.56) : sign * 0.36;
    const width = i === 0 ? 0.26 : 0.014;
    o.material.color.setHex(
      filament
        ? snow
          ? 0xf8553d
          : 0xff9b60
        : i === 0
          ? wind
            ? 0xffb6d3
            : 0x70d5ff
          : 0xfff9df,
    );
    o.material.opacity =
      (1 - ramp(t, filament ? 0.49 : 0.17, filament ? 0.8 : 0.56)) *
      (i === 0 ? 0.59 : 1);
    o.rotation.z = filament ? i * 2.4 + t * 0.5 : tilt;
    for (let j = 0; j < 65; j++) {
      const v = j / 64,
        q = v * end;
      for (let k = 0; k < 2; k++) {
        if (filament) {
          p.setXYZ(
            j + k * 65,
            q * q * (rand(i) - 0.5) * 2 + k * 0.014,
            q * (2.1 + rand(i + 75) * 1.47) * size,
            0.5 + 0.38 * sin(q * PI),
          );
        } else {
          const a = sign * (q * 4.85 - 2.64 + t * 2.8);
          const r =
            (1.87 + 0.056 * i + 0.77 * t + width * k * sin(v * PI)) * size;
          p.setXYZ(j + k * 65, cos(a) * r, sin(a) * r * 0.48, 0.8 * sin(a) * r);
        }
      }
    }
    p.needsUpdate = true;
  });
}
