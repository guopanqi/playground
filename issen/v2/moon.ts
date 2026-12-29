import * as T from "three";
import { scene, cam, PI, cos, sin, rand, V } from "./world";
const group = new T.Group();
scene.add(group);
const pieces: T.Mesh[] = [];
const rings = [0, 0.23, 0.44, 0.64, 0.82, 1];
function pt(i: number, j: number) {
  const a =
    ((j % 26) * 2 * PI) / 26 + i * 0.07 + rand(i * 21 + (j % 26)) * 0.07;
  const r =
    rings[i] + (i > 0 && i < 5 ? 0.16 * (rand(i * 35 + (j % 26)) - 0.5) : 0);
  return new V(r * cos(a), r * sin(a), 0);
}
for (let i = 0; i < 5; i++)
  for (let j = 0; j < 26; j++) {
    const p = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)];
    const mid = p.reduce((a, b) => a.add(b), new V()).multiplyScalar(0.25);
    const geo = new T.BufferGeometry().setFromPoints(p.map((q) => q.sub(mid)));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const color = new T.Color(0xffffed).lerp(
      new T.Color(0x618cb2),
      rand(i * 26 + j) * 0.34 + Math.max(0, -mid.y) * 0.28,
    );
    const m = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
    );
    m.userData.mid = mid;
    pieces.push(m);
    group.add(m);
  }
export function moon(b: number, wave: number) {
  group.visible = wave > 0;
  if (!wave) return;
  group.position.set(0, 1.58, 0);
  group.quaternion.copy(cam.quaternion);
  const open = Math.min(1, Math.max(0, (b - 0.58) / 1.19)) ** 2;
  group.scale.setScalar(1.36 * Math.min(1, wave * 1.3));
  pieces.forEach((p, i) => {
    const k = rand(i + 572),
      v = open * (1 + 3 * k),
      f = rand(i + 333);
    p.position.copy(p.userData.mid).multiplyScalar(1.018 + 0.034 * k + v * 2.7);
    p.position.z = v * (f - 0.3) * 1.6;
    p.rotation.set(v * 6 * f, v * 4 * k, v * 0.46);
    p.scale.setScalar((0.986 - 0.06 * k) * (1 - open * 0.6));
  });
}
