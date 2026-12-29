let revised = true,
  clean = false;
const lab = location.search.includes("clash");
import { render } from "./stage";
import { ac, score, impact } from "../src/sound";
const el = (s: string) => document.querySelector<HTMLElement>(s)!,
  camera = el("#cam") as HTMLSelectElement,
  slider = el("input") as HTMLInputElement,
  info = el("#info");
let weak = matchMedia("(prefers-reduced-motion: reduce)").matches,
  live = false,
  paused = false,
  start = 0,
  now = 0,
  last = performance.now(),
  mode = 0,
  delta = Infinity,
  ok = true,
  sounded = false;
const clips = [
  [0, 7],
  [0, 3],
  [3, 4],
  [3.06, 4.95],
  [5, 7],
];
function toggle(v: boolean) {
  paused = v;
  el("#pause").textContent = v ? "继续" : "暂停";
}
function light() {
  el("#weak").classList.toggle("on", weak);
}
light();
el("#weak").onclick = () => {
  weak = !weak;
  light();
};
function choose(i: number) {
  mode = i;
  now = clips[i][0];
  ok = true;
  toggle(false);
  document
    .querySelectorAll("nav button")
    .forEach((b, j) => b.classList.toggle("on", i === j));
  info.textContent = "听三声刀鸣，第四拍弹反";
}
["全段", "对峙", "瞬身", "交锋", "绽放"].forEach((label, i) => {
  let b = document.createElement("button");
  b.textContent = label;
  b.onclick = () => choose(i);
  el("nav").append(b);
});
choose(lab ? 3 : 0);
const compare = el("#compare"),
  bare = el("#bare");
compare.onclick = () => {
  revised = !revised;
  compare.textContent = revised ? "新版动作" : "原动作";
  compare.classList.toggle("on", revised);
};
bare.onclick = () => {
  clean = !clean;
  bare.classList.toggle("on", clean);
};

slider.oninput = () => {
  toggle(true);
  let [a, b] = clips[mode];
  now = a + ((b - a) * Number(slider.value)) / 1000;
};
el("#pause").onclick = () => toggle(!paused);
function clock() {
  return ac.currentTime - start - (ac.outputLatency || 0);
}
function press() {
  if (!live) {
    ac.resume();
    start = ac.currentTime + 0.05;
    score(start);
    ok = false;
    live = true;
    sounded = false;
    delta = Infinity;
    document.body.classList.add("live");
    return;
  }
  let t = clock();
  if (t >= 1.94 && t < 4.12 && delta === Infinity) {
    delta = t - 3.8;
    ok = Math.abs(delta) <= 0.16;
    if (ok) {
      impact(true);
      sounded = true;
    }
  }
}
el("#play").onclick = press;
el("canvas").onpointerdown = press;
document.onkeydown = (e) => {
  if (!live && mode === 3 && ["ArrowLeft", "ArrowRight"].includes(e.code)) {
    e.preventDefault();
    toggle(true);
    now = Math.min(
      clips[3][1],
      Math.max(clips[3][0], now + (e.code === "ArrowLeft" ? -1 : 1) / 60),
    );
    return;
  }
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) press();
  }
};
function frame(ms: number) {
  const [a, b] = clips[mode];
  if (live) {
    now = clock();
    if (now > 3.96 && !sounded) {
      impact(false);
      sounded = true;
    }
    info.textContent =
      now < 2
        ? "听三声刀鸣"
        : now < 3.8
          ? ["◆　◇　◇", "◆　◆　◇", "◆　◆　◆"][Math.floor((now - 2) / 0.6)]
          : now < 4.16
            ? ""
            : delta === Infinity
              ? "未出刀"
              : (ok ? "弹反成功　" : "错过　") +
                (delta < 0 ? "早 " : "晚 ") +
                Math.round(Math.abs(delta) * 1000) +
                " ms";
    if (now >= 8.9) {
      live = false;
      document.body.classList.remove("live");
      now = ok ? 5.54 : 4.55;
      mode = 0;
      document
        .querySelectorAll("nav button")
        .forEach((v, i) => v.classList.toggle("on", i === 0));
      toggle(true);
    }
  } else {
    if (!paused)
      now =
        a +
        ((now -
          a +
          (ms - last) *
            0.001 *
            Number((el("#speed") as HTMLSelectElement).value)) %
          (b - a));
    slider.value = String(((now - a) / (b - a)) * 1000);
  }
  if (!live && mode === 3)
    info.textContent =
      (paused ? Math.round((now - 3.8) * 1000) + " ms　" : "") +
      "← → 逐帧　·　点击画面出战";
  last = ms;
  render(now, ok, { revised, clean, weak, mode, camera: camera.selectedIndex });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
