export const layer = () =>
  Object.assign(document.createElement("canvas"), { width: 1600, height: 900 });
export const board = layer(),
  bg = layer();
let c = bg.getContext("2d")!;
const { sin, cos, PI } = Math;
let seed = 47;
const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function path(color: string, p: string) {
  c.fillStyle = color;
  c.fill(new Path2D(p));
}
function oval(
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
  a = 0,
) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, a, 0, 7);
  c.fill();
}
function gradient(y: number, z: number, ...colors: string[]) {
  let g = c.createLinearGradient(0, y, 0, z);
  colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s));
  c.fillStyle = g;
  c.fillRect(0, y, 1600, z - y);
}
gradient(0, 610, "#14202f", "#7c909c", "#eee1cc", "#b7c8c9");
oval("#fff4d9", 800, 286, 174, 174);
for (let j = 0; j < 4; j++) {
  let p = "M-5 650",
    n = 0;
  for (let x = -5; x <= 1610; x += 4) {
    n = n * 0.92 + r() * 12 - 6;
    p +=
      "L" +
      x +
      " " +
      (366 +
        j * 59 -
        (135 * Math.abs(x - 800)) / 800 +
        sin(x * 0.013 + j * 3) * 44 +
        sin(x * 0.035 + j) * 14 +
        n);
  }
  path(["#7c879369", "#607282aa", "#33485ee0", "#192d40"][j], p + "V650Z");
  if (j === 1) {
    c.save();
    c.translate(1150, 430);
    for (let k = 0; k < 5; k++) {
      let w = 73 - k * 9;
      c.fillStyle = "#334354";
      c.fillRect(-w * 0.46, -27, w * 0.92, 33);
      path(
        "#334354",
        `M-${w} -35 Q-${w * 0.7} -19 0 -60 Q${w * 0.7} -19 ${w} -35 L${w * 0.72} -22 H-${w * 0.72}Z`,
      );
      for (let x = -w * 0.34; x < w * 0.4; x += 9)
        ((c.fillStyle = "#e6b58a"), c.fillRect(x, -18, 3, 8));
      c.translate(0, -32);
    }
    path("#334354", "M-4 -16 L0 -92 L4 -16Z");
    c.restore();
  }
  for (let i = 0; i < 180; i++)
    oval(
      "#ede4d408",
      r() * 1600,
      335 + j * 66 + r() * 90,
      40 + r() * 270,
      1 + r() * 15,
    );
}
gradient(550, 900, "#9eabb6", "#263d53", "#0b1625", "#05080f");
for (let i = 0; i < 3800; i++) {
  let y = r() * 300;
  oval(
    Math.abs(r() - 0.5) < 0.23 ? "#070d1970" : "#dfedff32",
    r() * 1600,
    550 + y,
    r() * 75,
    r() * 1.6,
  );
}
for (let i = 0; i < 370; i++) {
  let y = r() * 195;
  oval("#fff1c566", 800 + (r() - 0.5) * (130 + y), 550 + y, r() * 37, r());
}
function tree(x: number, y: number, len: number, a: number, d: number) {
  let X = x + cos(a) * len,
    Y = y + sin(a) * len,
    w = len * 0.105;
  path(
    "#0c1420",
    `M${x} ${y - w} L${X} ${Y - w * 0.42} l0 ${w * 0.88} L${x} ${y + w}Z`,
  );
  if (d)
    for (let k of [-1, 1])
      tree(X, Y, len * (0.56 + r() * 0.29), a + k * (0.1 + r() * 0.62), d - 1);
  else
    for (let i = 0; i < 33; i++)
      oval(
        ["#440f20", "#841927", "#b82527", "#ef4832", "#1c1620"][i % 5],
        X + r() * 88 - 44,
        Y + r() * 43 - 21,
        r() * 10,
        1 + r() * 3,
        r() * 3,
      );
}
tree(-55, 286, 207, -0.75, 6);
tree(1650, 50, 147, 2.8, 6);
gradient(0, 180, "#040911cc", "#04091100");
for (let i = 0; i < 460; i++)
  oval(
    "#bd2933aa",
    1600 * r(),
    635 + r() * 186,
    1 + r() * 9,
    r() * 2,
    r() * 0.3,
  );
c = board.getContext("2d")!;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
function ease(x: number) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}
function fighter(
  x: number,
  s: number,
  t: number,
  bend: number,
  attack: number,
  hurt: number,
  blade = 1,
) {
  c.save();
  c.translate(x, 668);
  c.scale(s * 1.23, 1.23);
  const ink = "#080d18",
    rim = "#63778a",
    cloth = s === 1 ? "#132033" : "#f0e6d7",
    shade = s === 1 ? "#26384d" : "#9296a1";
  oval("#030710aa", -10, 0, 120, 7);
  path(
    ink,
    "M-46 -99 L5 -79 L-76 -6 L-69 0 H-109 L-90 -22 Z M-15 -90 L50 -60 L52 -12 L73 -3 L74 0 H33 L15 -47Z",
  );
  path(
    ink,
    "M-43 -107 Q-67 -54 -128 -32 L-90 -34 L-111 -18 Q-58 -10 -12 -42 L-17 -27 L53 -33 L43 -73 L-11 -111Z",
  );
  path(
    shade,
    "M-40 -99 Q-70 -46 -110 -33 L-63 -50 L-86 -30 L-44 -53 L-8 -99 L-24 -40 L10 -85 L45 -40 L33 -78Z",
  );
  c.translate(-15, -91);
  c.rotate(0.08 + bend * 0.61 - hurt * 0.74 + 0.018 * sin(t * 3));
  path(
    ink,
    "M-14 -77 Q-49 -58 -49 -18 L-73 8 L-42 0 L-4 14 L31 2 L32 -44 L12 -71Z",
  );
  path(
    cloth,
    "M-13 -77 L-39 -57 L-46 -16 L-64 0 L-10 -12 L26 -1 L30 -47 L11 -70Z",
  );
  path(
    shade,
    "M-33 -58 L-17 -23 L-45 -9 L15 -13 L-7 -65 L14 -40 L25 -60 L12 -70Z",
  );
  path(
    ink,
    "M-20 -92 L18 -108 L31 -84 L35 -80 L30 -78 L28 -69 L15 -66 L-8 -64Z",
  );
  path("#ffd6af", "M18 -86 L30 -86 L24 -84Z");
  for (let i = 0; i < 3; i++) {
    let h = sin(t * 4 + i) * 17;
    path(
      s === 1 ? "#d41c25" : ink,
      `M8 -61 Q-56 ${-91 + i * 14} -95 ${-67 + h} T${-179 - i * 24} ${-78 - h} Q-139 ${-39 + h} -88 ${-62 + h} T7 -51Z`,
    );
  }
  path(s === 1 ? "#ed3025" : "#242637", "M-24 -74 L29 -68 L22 -57 L-12 -52Z");
  path(ink, "M-74 -86 Q-32 -107 0 -126 L79 -94 Q46 -87 -74 -86");
  path(rim, "M-74 -86 L0 -126 L79 -94 L4 -119 L-8 -101 L-6 -118Z");
  path("#e6d9b6", "M-71 -86 L79 -95 L54 -91Z");
  path(ink, "M-154 30 L62 -25 L66 -19 L-147 39Z");
  c.save();
  c.translate(8, -44);
  c.rotate(-bend * 0.61 + attack * 0.34);
  path(cloth, "M-22 -19 Q-7 -30 24 -6 L54 4 L43 24 L-26 35 L-39 15Z");
  path(shade, "M-29 -10 L-9 17 L42 6 L-24 31Z");
  c.translate(48, 10);
  c.rotate(-0.23 - attack * 1.13 + hurt * 1.1);
  path(ink, "M-27 -4 H28 V4 H-27Z M21 -13 H26 V13 H21Z");
  c.translate(27, 0);
  c.scale(blade, 1);
  c.translate(-27, 0);
  path("#faf7dc", "M27 -3 Q112 0 169 -10 Q132 3 27 2Z");
  c.restore();
  c.restore();
}
const petals = Array.from({ length: 850 }, () => [r(), r(), r(), r(), r()]);
export function draw(
  t: number,
  time: number,
  ok: boolean,
  low: boolean,
  hit: number,
) {
  const d = t - 3.8,
    u = t - hit,
    burst = ok && u >= 0,
    approach = ease((t - 3.54) / 0.26),
    cross = ease((d - 0.13) / 0.26),
    zoom =
      1 + 0.08 * ease(t / 3.8) + 0.28 * (approach - ease((d - 0.13) / 0.65)),
    kick = low || u < 0 ? 0 : Math.exp(-u * 9) * 22;
  c.save();
  c.translate(800 + kick * sin(u * 122), 450 + kick * cos(u * 154));
  c.scale(zoom, zoom);
  c.translate(-800, -450);
  c.drawImage(bg, 0, 0);
  const dark = 0.55 * (ease((t - 3.1) / 0.7) - ease((d - 0.15) / 1.2));
  c.fillStyle = "rgba(3,6,19," + dark + ")";
  c.fillRect(0, 0, 1600, 900);
  for (const beat of [2, 2.6, 3.2]) {
    const age = t - beat;
    if (age >= 0 && age < 0.56) {
      c.save();
      c.globalAlpha = (1 - age / 0.56) ** 2;
      c.strokeStyle = "#ffe7b1";
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(1215, 666, 18 + age * 282, 3 + age * 38, 0, 0, 7);
      c.stroke();
      c.restore();
    }
  }
  const b = ease((t - 1.65) / 1.9) - approach + cross - ease((d - 1.1) / 2);
  let x = 385 + approach * 325 + cross * 457;
  for (const s of [-1, 1]) {
    const pos = s === 1 ? x : 1600 - x;
    if (approach > 0 && cross < 1)
      for (let j = 5; j > 0; j--) {
        c.globalAlpha = 0.055;
        fighter(pos - s * 52 * j, s, time, b, 1, 0);
      }
    c.globalAlpha = 1;
    fighter(
      pos,
      s,
      time,
      b,
      (s === -1 || ok ? approach : 0) * (1 - ease((d - 0.4) / 1.5)),
      s === 1 && !ok ? ease(d / 0.18) - ease((d - 1) / 2) : 0,
      1 - ease((t - 7.7) / 0.38),
    );
  }
  if (d > -0.14 && d < 0.64) {
    c.save();
    c.translate(800, 514);
    c.rotate(-0.18);
    c.globalAlpha = clamp((d + 0.14) * 10) * clamp((0.64 - d) * 2);
    c.scale(1 + cross * 1.3, 1);
    path("#ff2325", "M-670 19 Q-40 -64 680 -18 Q-31 -18 -670 19");
    path("#fffbea", "M-730 20 Q-40 -32 710 -20 L-100 5Z");
    if (burst) {
      c.rotate(0.5);
      path("#fff5d4", "M-590 0 Q-146 33 540 -6 Q42 104 -590 0");
    }
    c.restore();
  }
  if (burst && u < 1) {
    c.save();
    c.translate(800, 520);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = clamp(1 - u * 1.2);
    for (let i = 0; i < 125; i++) {
      const [a, v, w] = petals[i];
      c.rotate(a * 7);
      const z = 1200 * v * (1 - Math.exp(-u * 5));
      path(
        i % 3 ? "#ff7726" : "#fff9ca",
        `M${z} 0 l${w * 155} 2 l${-w * 138} 3Z`,
      );
    }
    c.restore();
  }
  petals.forEach(([a, v, w, k, m], i) => {
    let X, Y, size;
    if (i < 92) {
      X = ((1600 * a + time * (w * 66 + 20)) % 1700) - 50;
      Y =
        ((950 * v + time * (k * 40 + 22) + sin(time + a * 30) * 25) % 970) - 30;
      size = 2 + w * w * 11;
    } else {
      if (!burst || u > 4.6) return;
      const age = u * (0.6 + k),
        angle = a * 6.28 + 1.7 * (1 - Math.exp(-age * 2)),
        radius = (130 + v * 1080) * (1 - Math.exp(-age * 2.9));
      X = 800 + radius * cos(angle) + age * 64;
      Y = 520 + radius * 0.68 * sin(angle) + age * age * 155;
      size = (4 + 32 * m ** 5) * clamp(age * 6);
    }
    if (Y > 930 || X < -60 || X > 1660) return;
    c.save();
    c.translate(X, Y);
    c.rotate(a * 15 + time * (2 + w * 4));
    c.scale(size, size * (0.15 + 0.68 * Math.abs(sin(time * 4 + v * 30))));
    path(
      ["#cb1027", "#f63331", "#95122a", "#ff7664", "#fe2335"][i % 5],
      "M-1 0 Q-.1 -1 .98 -.26 L.75 0 L1 .18 Q0 1 -1 0",
    );
    c.restore();
  });
  c.restore();
}
