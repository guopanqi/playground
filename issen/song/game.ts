import { performanceAt } from "./performance";
import { flourish } from "./flourish";
import { render } from "../v2/stage";
import { bars, sections, chart, judge, type Note } from "./chart";
import { ac, load, play, reset, ring, miss, cue } from "./audio";
const $ = (id: string) => document.getElementById(id)!;
const button = (id: string, fn: () => void) => ($(id).onclick = fn);
let first = 0,
  loaded = false,
  weak =
    localStorage.weak === "1" ||
    (localStorage.weak === undefined &&
      matchMedia("(prefers-reduced-motion: reduce)").matches);
let offset = Number(localStorage.offset || 0),
  volume = Number(localStorage.volume ?? 0.68);
let state = "home",
  origin = 0,
  auto = false,
  practice = -1,
  until = 66,
  combo = 0,
  best = 0,
  extra = 0;
let { notes, cues } = chart();
let feedbackAt = -1,
  label = "",
  currentBar = -1,
  pausedAt = 0,
  calibration = 0,
  taps: number[] = [];
const groups = notes.filter((n) => !n.index);
const latency = () => ac.outputLatency || ac.baseLatency || 0;
const clock = () => ac.currentTime - origin - latency();
function screen(name: string) {
  state = name;
  document.body.classList.remove("wounded", "payoff");
  for (const id of ["home", "panel", "game"]) $(id).hidden = id !== name;
  $("pause").hidden = name !== "game";
  $("settings").hidden = name !== "home";
}
function panel(title: string, body: string, back = home) {
  screen("panel");
  $("heading").textContent = title;
  $("options").innerHTML = body;
  button("back", back);
}
function home() {
  reset();
  screen("home");
  $("phase").textContent = "序　章";
  practice = -1;
}
function settings() {
  panel(
    "听觉与画面",
    `<p>配乐音量</p><input aria-label="配乐音量" id="volume" type="range" min="0" max="100" value="${volume * 100}">
 <p id="ms">输入补偿　${offset} ms</p><input aria-label="输入补偿" id="offset" type="range" min="-250" max="250" value="${offset}">
 <small>若总是判晚，调高补偿值</small><button id="cal">跟拍校准</button><button id="weak">弱闪　${weak ? "开" : "关"}</button>`,
  );
  $("offset").oninput = (e) => {
    offset = Number((e.target as HTMLInputElement).value);
    localStorage.offset = offset;
    $("ms").textContent = "输入补偿　" + offset + " ms";
  };
  $("volume").oninput = (e) => {
    volume = Number((e.target as HTMLInputElement).value) / 100;
    localStorage.volume = volume;
  };
  button("weak", () => {
    weak = !weak;
    localStorage.weak = weak ? "1" : "0";
    settings();
  });
  button("cal", () => {
    lastTap = -1;
    ac.resume();
    reset();
    calibration = ac.currentTime + 0.45;
    taps = [];
    panel(
      "跟拍校准",
      '<p>先听两声，再跟着每一声轻点</p><button class="gold" id="tap">跟拍　0 / 8</button>',
      () => {
        reset();
        settings();
      },
    );
    for (let i = 0; i < 40; i++) cue(calibration + i * 0.5);
    button("tap", tap);
  });
}
function tap() {
  const elapsed = ac.currentTime - latency() - calibration;
  const i = Math.round(elapsed * 2);
  if (i >= 40) {
    reset();
    settings();
    return;
  }
  if (i < 2 || i === lastTap) return;
  lastTap = i;
  taps.push(Math.round((elapsed - i * 0.5) * 1000));
  $("tap").textContent = "跟拍　" + taps.length + " / 8";
  if (taps.length === 8) {
    reset();
    taps.sort((a, b) => a - b);
    const value = Math.round((taps[3] + taps[4]) / 2);
    panel(
      "建议补偿　" + value + " ms",
      '<button class="gold" id="apply">应用</button>',
      settings,
    );
    button("apply", () => {
      offset = value;
      localStorage.offset = value;
      settings();
    });
  }
}
let lastTap = -1;
function practiceMenu() {
  panel(
    "分段练习",
    "<small>选一段循环练习，暂停可退出</small>" +
      sections
        .map(
          (s, i) =>
            '<button id="s' +
            i +
            '">' +
            s.name +
            "　" +
            ["学一闪", "稳拍", "学连斩", "混合", "高潮", "决胜"][i] +
            "</button>",
        )
        .join(""),
  );
  sections.forEach((s, i) => button("s" + i, () => begin(false, i)));
}
function begin(watch = false, part = -1) {
  if (!loaded) return;
  ac.resume();
  auto = watch;
  practice = part;
  const from = part < 0 ? 0 : 2 * bars.findIndex((b) => b.section === part);
  until = part < 0 ? 66 : from + sections[part].bars.length * 2;
  ({ notes, cues } = chart());
  combo = best = extra = 0;
  resume(from);
}
function resume(from: number) {
  first = from;
  screen("game");
  currentBar = -1;
  feedbackAt = -10;
  label = "";
  origin = ac.currentTime + 0.26 - from;
  play(origin, from, until, cues, notes, auto, volume);
}
function pause() {
  if (state !== "game") return;
  pausedAt = Math.min(31, Math.max(0, Math.floor(clock() / 2))) * 2;
  reset();
  panel(
    "暂歇",
    '<button class="gold" id="resume">从本小节继续</button><button id="restart">重新开始</button>',
  );
  button("resume", () => {
    notes
      .filter((n) => n.at >= pausedAt)
      .forEach((n) => {
        delete n.grade;
        delete n.error;
      });
    combo = 0;
    resume(Math.max(first, pausedAt));
  });
  button("restart", () => begin(auto, practice));
}
function end() {
  reset();
  $("phase").textContent = auto ? "观演" : "终　章";
  const real = notes.filter((n) => !n.demo),
    perfect = real.filter((n) => n.grade === "完美").length,
    hit = real.filter((n) => n.grade === "接住").length,
    missed = real.length - perfect - hit;
  const win = (perfect + hit - extra * 0.5) / real.length >= 0.75;
  panel(
    auto
      ? "观演结束"
      : perfect === real.length && !extra
        ? "无瑕 · 碎月"
        : win
          ? "一闪 · 胜"
          : "惜败",
    (auto
      ? ""
      : `<p>完美 <b>${perfect}</b>　接住 <b>${hit}</b>　失误 <b>${missed}</b></p><small>最长连击 ${best}　·　多按 ${extra}　·　共 ${real.length} 刀</small>`) +
      '<button id="again" class="gold">' +
      (auto ? "亲自出战" : "再战") +
      '</button><button id="train">分段练习</button>',
  );
  button("again", () => begin());
  button("train", practiceMenu);
}
function echo(n: Note, t: number) {
  if (n.grade === "失误") {
    combo = 0;
    label = "失手";
    miss();
  } else {
    if (!n.demo) {
      combo++;
      best = Math.max(best, combo);
    }
    label = n.demo ? "示范" : n.grade!;
    if (n.error !== undefined && Math.abs(n.error) > 0.06)
      label += n.error > 0 ? " · 晚" : " · 早";
  }
  feedbackAt = t;
}
function press() {
  if ($("tap") && state === "panel") {
    tap();
    return;
  }
  if (state === "home") {
    begin();
    return;
  }
  if (state !== "game" || auto) return;
  const t = clock(),
    bar = bars[Math.floor(t / 2)];
  if (
    t < first ||
    t >= until ||
    !bar ||
    bar.type === "-" ||
    bar.type.toUpperCase() !== bar.type
  )
    return;
  expire(t);
  const n = judge(
    notes.filter((n) => n.at >= first),
    t - offset * 0.001,
  );
  if (n) {
    ring(ac.currentTime, n, n.grade === "接住");
    echo(n, t);
    hud(t);
  } else {
    combo = 0;
    extra++;
    feedbackAt = t;
    label = "空挥";
    miss();
  }
}
button("settings", settings);
button("start", () => begin());
button("watch", () => begin(true));
button("practice", practiceMenu);
button("pause", pause);
$("game").onpointerdown = (e) => {
  if (e.isPrimary && e.button === 0) {
    e.preventDefault();
    press();
  }
};
document.onkeydown = (e) => {
  if (e.key === "Escape") {
    if (state === "game") pause();
    else if (state === "panel") $("back").click();
  }
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) press();
  }
};
document.onvisibilitychange = () => {
  if (document.hidden) pause();
};
function hud(t: number) {
  const j = Math.max(0, Math.min(31, Math.floor(t / 2))),
    { type, section } = bars[j];
  const triple = type.toLowerCase() === "b",
    demo = type === "a" || type === "b";
  const line = notes.filter((n) => n.bar === j);
  if (j !== currentBar) {
    currentBar = j;
    $("phase").textContent =
      (auto ? "观演　" : practice >= 0 ? "练习　" : "") +
      sections[section].name;
    $("prompt").textContent =
      type === "-"
        ? ["静听水声", "收势", "", "", "", "最后一刀"][section]
        : (demo ? "看示范　" : "") + (triple ? "连斩" : "一闪");
    $("help").textContent =
      type === "-"
        ? j === 30
          ? "听三声，第四拍出刀"
          : "空格或轻触画面"
        : demo
          ? "先听，再看回应"
          : triple
            ? "听三声短音　·　原速回三刀"
            : "听三声　·　第四拍出刀";
    $("beats").innerHTML =
      type === "-"
        ? ""
        : "<i></i>".repeat(3) + '<i class="answer"></i>'.repeat(line.length);
  }
  const local = t - j * 2;
  Array.from($("beats").children).forEach((e, k) => {
    const n = line[k - 3];
    e.classList.toggle(
      "lit",
      k < 3 ? local >= k * (triple ? 0.25 : 0.5) : !!n.grade,
    );
    e.classList.toggle("bad", n?.grade === "失误");
  });
  $("feedback").textContent = label;
  $("feedback").style.opacity = String(Math.max(0, 1 - (t - feedbackAt) * 1.9));
  $("combo").textContent = combo > 1 && !auto ? combo + " 连" : "";
  $("progress").style.width = Math.max(0, Math.min(100, (t / 64) * 100)) + "%";
}
function stage(t: number) {
  const count = Math.min(
    groups.length - 1,
    groups.filter(
      (n) => n.at + (bars[n.bar].type.toLowerCase() === "b" ? 1.25 : 0.75) < t,
    ).length,
  );
  const g = groups[Math.min(count, groups.length - 1)];
  const triple = bars[g.bar].type.toLowerCase() === "b";
  const step = triple ? (t < g.at + 0.136 ? 0 : t < g.at + 0.386 ? 1 : 2) : -1;
  const n = notes.find(
    (x) => x.bar === g.bar && x.index === Math.max(0, step),
  )!;
  const d = t - n.at,
    success = n.grade === "完美" || n.grade === "接住";
  const recent = cues.filter((v) => v <= t && v >= first).pop();
  const cue = recent === undefined ? 0 : Math.exp(-15 * (t - recent));
  const fx = performanceAt(notes, t, first);
  const finale = fx?.type === "moon" ? fx.age - 0.22 : -2;
  const action = fx
    ? Math.min(1, fx.age / 0.07) * Math.max(0, 1 - fx.age / 0.87)
    : 0;
  const shot = (g.bar * 7) % 5;
  document.body.classList.toggle(
    "wounded",
    fx?.type === "miss" && fx.age < 0.52,
  );
  document.body.classList.toggle(
    "payoff",
    !!fx && fx.complete && fx.type !== "miss" && fx.age < 0.72,
  );
  const strength =
    n.grade === "完美" ? 1 : success ? 0.64 : n.grade === "失误" ? 0.18 : 0.3;
  render(3.8 + d, success, {
    revised: true,
    clean: false,
    weak,
    mode: 0,
    camera: 0,
    show: {
      clock: t,
      fx,
      flourish: (f, w, s) => flourish(f, w, s, t),
      shot,
      side: count % 2 ? -1 : 1,
      step,
      end: step === -1 || step === 2,
      cue,
      finale,
      combo: Math.min(combo, t < 48 ? 5 : 12),
      angle:
        0.48 * Math.sin(0.7 * t) +
        0.22 * Math.sin(0.31 * t) +
        (weak ? 0 : action * (shot - 2) * 0.25),
      strength,
    },
  });
}
function expire(t: number) {
  for (const n of notes) {
    if (
      !n.demo &&
      !n.grade &&
      n.at >= first &&
      n.at < until &&
      t > n.at + 0.130001 + Math.max(0, offset * 0.001)
    ) {
      n.error = t - n.at;
      n.grade = "失误";
      echo(n, t);
    }
  }
}
function frame(ms: number) {
  if (state === "game") {
    const t = Math.max(first, clock());
    for (const n of notes) {
      if (n.grade || n.at < first || n.at >= until) continue;
      if ((auto || n.demo) && t >= n.at) {
        n.grade = "完美";
        echo(n, t);
      }
    }
    if (!auto) expire(t);
    if (t >= until) {
      if (practice >= 0) begin(false, practice);
      else end();
    } else {
      hud(t);
      stage(t);
    }
  } else if (state === "home") {
    flourish(undefined, weak, 1);
    render(1 + 0.65 * Math.sin(ms * 0.00045), true, {
      revised: true,
      clean: false,
      weak,
      mode: 0,
      camera: 0,
      show: {
        clock: ms * 0.001,
        side: 1,
        step: -1,
        end: true,
        cue: 0,
        finale: -2,
        combo: 0,
        angle: 0.1 * Math.sin(ms * 0.00031),
        strength: 0,
      },
    });
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
load()
  .then(() => {
    loaded = true;
    ($("start") as HTMLButtonElement).disabled = false;
    $("start").textContent = "出战　·　空格";
  })
  .catch(() => {
    $("start").textContent = "配乐加载失败，请刷新";
  });
