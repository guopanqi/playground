export const ac = new AudioContext();
const bus = ac.createDynamicsCompressor();
bus.connect(ac.destination);
const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
for (let a = noise.getChannelData(0), i = 0; i < a.length; i++)
  a[i] = Math.random() * 2 - 1;
function voice(
  t: number,
  hz: number,
  end: number,
  d: number,
  v: number,
  air = false,
  rise = 0.003,
) {
  const gain = ac.createGain(),
    src = air ? ac.createBufferSource() : ac.createOscillator();
  let f: AudioParam;
  if (src instanceof AudioBufferSourceNode) {
    src.buffer = noise;
    src.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = "bandpass";
    f = filter.frequency;
    src.connect(filter).connect(gain);
  } else {
    f = src.frequency;
    src.connect(gain);
  }
  f.setValueAtTime(hz, t);
  f.exponentialRampToValueAtTime(end, t + d);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(v, t + rise);
  gain.gain.exponentialRampToValueAtTime(0.00001, t + d);
  gain.connect(bus);
  src.start(t);
  src.stop(t + d);
}
function steel(t: number, v: number, d: number) {
  [912, 1463, 2242, 3530, 4960].forEach((f, i) =>
    voice(t, f, f * 0.996, d / (1 + i * 0.36), v / (1 + i)),
  );
}
export function score(t: number) {
  voice(t, 240, 760, 6, 0.24, true, 1.4);
  voice(t, 94, 40, 3, 0.34);
  for (const b of [2, 2.6, 3.2]) {
    steel(t + b, 0.19, 0.69);
    voice(t + b, 3400, 980, 0.12, 0.6, true);
    voice(t + b, 155, 54, 0.42, 0.39);
  }
  voice(t + 3.53, 480, 4600, 0.39, 0.46, true, 0.22);
  voice(t + 4.1, 970, 180, 5.8, 0.32, true, 0.6);
  voice(t + 7.7, 4300, 850, 0.53, 0.18, true, 0.38);
  steel(t + 8.08, 0.08, 0.36);
}
export function impact(ok: boolean, delay = 0) {
  const t = ac.currentTime + delay;
  voice(t, 174, 32, 1.25, 0.68);
  voice(t, ok ? 6800 : 850, 220, 0.65, 1, true);
  if (ok) {
    steel(t, 0.34, 3.2);
    voice(t + 0.07, 926, 915, 2.8, 0.14);
    voice(t + 0.14, 1250, 180, 2, 0.5, true, 0.07);
  }
}
