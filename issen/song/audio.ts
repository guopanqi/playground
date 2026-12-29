import track from "./moon.mp3?url";
import { bars, type Note } from "./chart";
export const ac = new AudioContext();
const out = ac.createDynamicsCompressor();
out.threshold.value = -9;
out.ratio.value = 5;
out.attack.value = 0.002;
out.release.value = 0.135;
out.connect(ac.destination);
const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
const samples = noise.getChannelData(0);
for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
let bus = ac.createGain(),
  music = ac.createGain();
let buffer: AudioBuffer;
export async function load() {
  buffer = await ac.decodeAudioData(await (await fetch(track)).arrayBuffer());
}
function tone(
  t: number,
  hz: number,
  end: number,
  len: number,
  vol: number,
  air = false,
  rise = 0.002,
) {
  const g = ac.createGain();
  const src = air ? ac.createBufferSource() : ac.createOscillator();
  let freq: AudioParam;
  if (src instanceof AudioBufferSourceNode) {
    src.buffer = noise;
    const f = ac.createBiquadFilter();
    f.type = "bandpass";
    freq = f.frequency;
    src.connect(f).connect(g);
  } else {
    freq = src.frequency;
    src.connect(g);
  }
  freq.setValueAtTime(hz, t);
  freq.exponentialRampToValueAtTime(end, t + len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + rise);
  g.gain.exponentialRampToValueAtTime(0.00001, t + len);
  g.connect(bus);
  src.start(t);
  src.stop(t + len);
}
export function cue(t: number, triple = false) {
  let f = triple ? 832 : 622;
  tone(t, f, f * 0.91, triple ? 0.102 : 0.155, 0.245);
  tone(t, f * 2.62, f * 2.54, 0.108, 0.093);
  tone(t, 3200, 1300, 0.084, 0.52, true);
  tone(t, 252, 104, 0.13, 0.165);
}
export function ring(t: number, n: Note, light = false) {
  const rapid = bars[n.bar].type.toUpperCase() === "B";
  const v = light ? 0.58 : 1;
  const f = rapid ? [887, 1080, 1243][n.index] : 964;
  for (let [ratio, amp] of [
    [1, 0.146],
    [1.517, 0.092],
    [2.77, 0.063],
    [3.14, 0.044],
    [4.07, 0.045],
  ]) {
    tone(
      t,
      f * ratio,
      f * ratio * 0.995,
      rapid && n.index !== 2 ? 0.29 : 1.13,
      amp * v,
    );
  }
  tone(t, 6600, 520, 0.24, 0.8 * v, true);
  tone(t, 167, 39, rapid ? 0.23 : 0.52, 0.45 * v);
  if (!rapid || n.index === 2) tone(t, 2350, 310, 0.57, 0.21 * v, true, 0.038);
}
export function miss() {
  tone(ac.currentTime, 134, 42, 0.32, 0.24);
  tone(ac.currentTime, 810, 260, 0.22, 0.28, true);
}
let source: AudioBufferSourceNode | undefined;
export function reset() {
  source?.stop();
  source = undefined;
  bus.disconnect();
  bus = ac.createGain();
  bus.connect(out);
}
export function play(
  origin: number,
  from: number,
  until: number,
  cues: number[],
  notes: Note[],
  auto: boolean,
  volume: number,
) {
  reset();
  source = ac.createBufferSource();
  source.buffer = buffer;
  music = ac.createGain();
  source.connect(music).connect(bus);
  const start = origin + from;
  music.gain.setValueAtTime(0.001, start);
  music.gain.linearRampToValueAtTime(volume, start + 0.055);
  if (from < 60 && until > 60) {
    music.gain.setValueAtTime(volume, origin + 59.8);
    music.gain.linearRampToValueAtTime(volume * 0.27, origin + 60.4);
  }
  music.gain.setValueAtTime(
    from < 60 && until <= 60 ? volume : volume * 0.27,
    origin + until - 0.12,
  );
  music.gain.linearRampToValueAtTime(0, origin + until);
  source.start(start, from, until - from);
  for (const at of cues)
    if (at >= from && at < until)
      cue(origin + at, bars[Math.floor(at / 2)].type.toLowerCase() === "b");
  for (const n of notes)
    if (n.at >= from && n.at < until) {
      if (auto || n.demo) ring(origin + n.at, n);
      if (n.index === 0 && n.at - 0.139 >= from)
        tone(origin + n.at - 0.139, 550, 3000, 0.19, 0.157, true, 0.11);
    }
}
