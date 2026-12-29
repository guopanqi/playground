// Web Audio API 渐进式和风剑戟音频引擎（序章习拍 → 鸣弦 → 旋阵 → 绚烂终章）

const SCALE = {
  D2: 73.42, Eb2: 77.78, E2: 82.41, F2: 87.31, G2: 98.00, A2: 110.00, Bb2: 116.54, C3: 130.81,
  D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, Bb3: 233.08, C4: 261.63,
  D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, Bb4: 466.16, C5: 523.25,
  D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, C6: 1046.5,
};

// 真正的四小节起承转合和风主旋律（D 小调 / 都节音阶混合，既有张力又极顺耳）
const MELODY_M1 = [
  ['D4', null, 'F4', 'G4', 'A4', null, 'G4', 'F4'],
  ['D4', null, 'C4', 'D4', 'A3', null, 'C4', 'D4'],
  ['G4', null, 'A4', 'Bb4', 'A4', null, 'G4', 'F4'],
  ['E4', null, 'G4', 'A4', 'A4', null, null, null],
];

const MELODY_M2 = [
  ['D5', null, 'C5', 'A4', 'G4', 'A4', 'C5', 'A4'],
  ['D5', 'C5', 'A4', 'G4', 'F4', null, 'G4', 'A4'],
  ['Bb4', null, 'A4', 'G4', 'A4', 'C5', 'D5', 'C5'],
  ['A4', 'G4', 'F4', 'G4', 'A4', null, 'C5', 'D5'],
];

const MELODY_M3 = [
  ['D5', 'F5', 'G5', 'A5', 'G5', 'F5', 'D5', 'C5'],
  ['D5', 'C5', 'A4', 'C5', 'D5', 'F5', 'A5', 'G5'],
  ['F5', 'G5', 'A5', 'C6', 'A5', 'G5', 'F5', 'D5'],
  ['C5', 'D5', 'F5', 'G5', 'A5', 'G5', 'F5', 'D5'],
];

const BASS_PROG = ['D2', 'D2', 'Bb2', 'A2', 'G2', 'G2', 'A2', 'A2'];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicBus = null;
    this.musicFilter = null;
    this.cueBus = null;
    this.sfxBus = null;
    this.reverb = null;
    this.noiseBuffer = null;
  }

  async init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -13;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.16;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.92;

      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 16000;
      this.musicFilter.Q.value = 0.7;

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.72;

      this.cueBus = this.ctx.createGain();
      this.cueBus.gain.value = 0.95;

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 1.0;

      this.reverb = this.ctx.createConvolver();
      this.reverb.buffer = this._createReverbImpulse(2.2, 2.7);
      const reverbGain = this.ctx.createGain();
      reverbGain.gain.value = 0.28;

      this.musicBus.connect(this.musicFilter);
      this.musicFilter.connect(this.masterGain);
      this.musicFilter.connect(this.reverb);

      this.cueBus.connect(this.masterGain);
      this.cueBus.connect(this.reverb);

      this.sfxBus.connect(this.masterGain);
      this.sfxBus.connect(this.reverb);

      this.reverb.connect(reverbGain);
      reverbGain.connect(this.masterGain);

      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);

      this.noiseBuffer = this._createNoiseBuffer(2.0);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  get currentTime() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  _createNoiseBuffer(seconds) {
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  _createReverbImpulse(duration, decay) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * duration);
    const impulse = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return impulse;
  }

  // 静默一拍（居合留白）时瞬间抽空伴奏，突出第 4 拍落刃的极致爽感
  duckMusic(time, duration, targetFreq = 260, targetGain = 0.08) {
    if (!this.ctx) return;
    const f = this.musicFilter.frequency;
    const g = this.musicBus.gain;
    f.cancelScheduledValues(time);
    g.cancelScheduledValues(time);
    f.setValueAtTime(Math.max(260, f.value), time);
    f.exponentialRampToValueAtTime(targetFreq, time + 0.06);
    f.setValueAtTime(targetFreq, time + Math.max(0.08, duration - 0.04));
    f.exponentialRampToValueAtTime(16000, time + duration + 0.05);

    g.setValueAtTime(g.value, time);
    g.linearRampToValueAtTime(targetGain, time + 0.05);
    g.setValueAtTime(targetGain, time + Math.max(0.07, duration - 0.03));
    g.linearRampToValueAtTime(0.72, time + duration + 0.04);
  }

  // ====== 乐器合成 ======

  playTaiko(time, accent = 1.0) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(126 * (0.94 + accent * 0.1), time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.18);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.5 * accent, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.36);

    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.38);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 340;
    bp.Q.value = 1.4;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.22 * accent, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.musicBus);
    noise.start(time);
    noise.stop(time + 0.06);
  }

  playTaikoRim(time, level = 0.5) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1750;
    bp.Q.value = 4.5;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.2 * level, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.042);
    noise.connect(bp);
    bp.connect(gain);
    gain.connect(this.musicBus);
    noise.start(time);
    noise.stop(time + 0.05);
  }

  playKoto(time, noteName, level = 0.28, dur = 0.36) {
    const freq = SCALE[noteName] || 293.66;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 2, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(5400, freq * 8.5), time);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.4, time + dur);
    filter.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc2.start(time);
    osc.stop(time + dur + 0.02);
    osc2.stop(time + dur + 0.02);
  }

  playPadChord(time, notes, dur, level = 0.085) {
    notes.forEach((n) => {
      const freq = SCALE[n];
      if (!freq) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1100;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(level, time + 0.35);
      g.gain.setValueAtTime(level * 0.85, time + Math.max(0.4, dur - 0.35));
      g.gain.exponentialRampToValueAtTime(0.001, time + dur);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.musicBus);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    });
  }

  playShakuhachi(time, noteName, dur = 1.7, level = 0.16) {
    const freq = SCALE[noteName] || 587.33;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.985, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.14);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 5.2;
    lfoGain.gain.value = freq * 0.01;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.24);
    gain.gain.setValueAtTime(level * 0.85, time + Math.max(0.3, dur - 0.3));
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    const breath = this.ctx.createBufferSource();
    breath.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq * 1.5;
    bp.Q.value = 7;
    const bGain = this.ctx.createGain();
    bGain.gain.setValueAtTime(0.001, time);
    bGain.gain.linearRampToValueAtTime(level * 0.42, time + 0.18);
    bGain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(gain);
    gain.connect(this.musicBus);
    breath.connect(bp);
    bp.connect(bGain);
    bGain.connect(this.musicBus);

    osc.start(time);
    lfo.start(time);
    breath.start(time);
    osc.stop(time + dur + 0.03);
    lfo.stop(time + dur + 0.03);
    breath.stop(time + dur + 0.03);
  }

  playShimmerBell(time, noteName, level = 0.12) {
    const freq = SCALE[noteName] || 1046.5;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(level, time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, time + 0.75);
    osc.connect(g);
    g.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.78);
  }

  // ====== 按乐章渐进编排每小节配乐 ======
  // phase: 0=序章习拍(极简鼓点), 1=第一乐章鸣弦(主题旋律进入), 2=第二乐章旋阵(尺八+和弦+加密律动), 3=第三乐章绚烂终章(全编配高潮)
  scheduleBarBacking(barStartTime, beatDur, barIndex, phase, momentum = 0.5, options = {}) {
    const { isSilentBar = false, isTransitionFill = false, isOutro = false } = options;
    if (isOutro) return;

    // 序章转正曲的震撼太鼓滚奏 + 铜锣开幕！
    if (isTransitionFill) {
      this.playTaiko(barStartTime, 1.0);
      this.playTaiko(barStartTime + beatDur * 1, 1.05);
      this.playTaiko(barStartTime + beatDur * 2, 1.15);
      this.playTaiko(barStartTime + beatDur * 2.5, 0.9);
      this.playTaiko(barStartTime + beatDur * 3, 1.25);
      this.playTaiko(barStartTime + beatDur * 3.5, 1.25);
      this.playGong(barStartTime + beatDur * 4);
      return;
    }

    const root = BASS_PROG[barIndex % BASS_PROG.length];

    // Phase 0：序章习拍 —— 干净纯粹的太鼓四拍心跳，零干扰帮助玩家吃透 AAAB 与 AABB
    if (phase === 0) {
      this.playTaiko(barStartTime, 0.85);
      this.playTaikoRim(barStartTime + beatDur * 1, 0.38);
      this.playTaiko(barStartTime + beatDur * 2, 0.62);
      this.playTaikoRim(barStartTime + beatDur * 3, 0.42);
      this.playKoto(barStartTime, 'D2', 0.22, beatDur * 1.2);
      return;
    }

    // 正曲鼓组骨架（随乐章逐渐丰富）
    this.playTaiko(barStartTime, phase >= 3 ? 1.18 : 0.98);
    this.playKoto(barStartTime, root, 0.36, beatDur * 1.1);

    if (!isSilentBar) {
      this.playTaikoRim(barStartTime + beatDur * 1, 0.52);
      this.playTaiko(barStartTime + beatDur * 2, phase >= 2 ? 0.82 : 0.68);
      this.playTaikoRim(barStartTime + beatDur * 2.5, phase >= 2 ? 0.5 : 0.28);
      this.playTaikoRim(barStartTime + beatDur * 3, 0.58);
      if (phase >= 2) {
        this.playTaiko(barStartTime + beatDur * 1.5, 0.44);
        this.playTaiko(barStartTime + beatDur * 3.5, phase >= 3 ? 0.72 : 0.52);
      }
    }

    // 三味线/古筝旋律层（随乐章 1 -> 2 -> 3 明显渐进升华！）
    if (!isSilentBar) {
      const bank = phase === 1 ? MELODY_M1 : (phase === 2 ? MELODY_M2 : MELODY_M3);
      const line = bank[barIndex % bank.length];
      const baseVol = (phase === 1 ? 0.19 : phase === 2 ? 0.23 : 0.27) + momentum * 0.06;
      for (let i = 0; i < 8; i++) {
        if (line[i]) {
          this.playKoto(barStartTime + beatDur * (i * 0.5), line[i], baseVol, beatDur * 0.56);
        }
      }
    }

    // 乐章 2 起叠加温暖宽阔的和声弦乐垫底与尺八主旋律
    if (phase >= 2 && barIndex % 2 === 0 && !isSilentBar) {
      const chords = [
        ['D3', 'A3', 'F4'],
        ['Bb2', 'F3', 'D4'],
        ['G2', 'D3', 'Bb3'],
        ['A2', 'E3', 'C4'],
      ];
      const chord = chords[(barIndex >> 1) % chords.length];
      this.playPadChord(barStartTime, chord, beatDur * 3.9, phase >= 3 ? 0.11 : 0.075);

      const fluteLine = phase >= 3 ? ['A5', 'G5', 'F5', 'D5'] : ['A4', 'D5', 'C5', 'A4'];
      this.playShakuhachi(barStartTime, fluteLine[(barIndex >> 1) % fluteLine.length], beatDur * 3.5, phase >= 3 ? 0.18 : 0.13);
    }

    // 乐章 3 绚烂终章：加入星穹般的清澈高音钟琴泛音点缀
    if (phase >= 3 && !isSilentBar) {
      const bells = ['D5', 'A5', 'F5', 'C6'];
      this.playShimmerBell(barStartTime, bells[barIndex % bells.length], 0.11);
      this.playShimmerBell(barStartTime + beatDur * 2, bells[(barIndex + 2) % bells.length], 0.09);
    }
  }

  // ====== 两大基础语句的清晰听觉提示音 ======

  // 语句一【AAAB】的 A 拍：沉稳递增的步点/刀鸣（step 0, 1, 2 逐拍升调，天然导向第 4 拍 B！）
  playCueAAAB(time, stepIndex, isSilentPrep = false) {
    if (stepIndex < 2) {
      const baseFreq = stepIndex === 0 ? 1150 : 1480;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq, time);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.84, time + 0.065);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.36, time + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.08);

      osc.connect(g);
      g.connect(this.cueBus);
      osc.start(time);
      osc.stop(time + 0.09);

      // 干脆木击声
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = baseFreq * 1.4;
      bp.Q.value = 3.5;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.28, time);
      ng.gain.exponentialRampToValueAtTime(0.001, time + 0.032);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.cueBus);
      noise.start(time);
      noise.stop(time + 0.04);

      // 静默变奏：在 Beat 1 响起清越风铃，随后 Beat 2 彻底静默留白，Beat 3 一闪！
      if (isSilentPrep && stepIndex === 1) {
        this.playChime(time, true);
      }
    } else {
      // 标准 AAAB 的第 3 拍 A：清脆金属拔刀/风铃提示（下一拍立刻斩！）
      this.playChime(time, false);
    }
  }

  // 语句二【AABB】的 A 拍：更高亮清脆的双击拍子木「哒！哒！」，一眼/一耳区别于 AAAB！
  playCueAABB(time, stepIndex) {
    const freqs = stepIndex === 0 ? [2080, 2860] : [2480, 3360];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, time);
      osc.frequency.exponentialRampToValueAtTime(f * 0.9, time + 0.055);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.42 : 0.28, time + 0.002);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.07);

      osc.connect(g);
      g.connect(this.cueBus);
      osc.start(time);
      osc.stop(time + 0.08);
    });

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = stepIndex === 0 ? 2900 : 3600;
    bp.Q.value = 3.2;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.32, time);
    ng.gain.exponentialRampToValueAtTime(0.001, time + 0.028);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(this.cueBus);
    noise.start(time);
    noise.stop(time + 0.036);
  }

  playChime(time, longTail = false) {
    const base = longTail ? 1318.5 : 1567.98;
    [1, 2.01, 3.03].forEach((p, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * p, time);
      const g = this.ctx.createGain();
      const dur = longTail ? 0.95 : 0.34;
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime((longTail ? 0.3 : 0.24) / (i + 1), time + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
      osc.connect(g);
      g.connect(this.cueBus);
      osc.start(time);
      osc.stop(time + dur + 0.04);
    });
  }

  // ====== 玩家接招实时反馈音效 ======

  playParry(quality = 'perfect', style = 'aaab') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const heavy = style === 'silent' || style === 'finale' || style === 'aaab';

    if (quality === 'perfect') {
      const freqs = style === 'aabb'
        ? [1568, 3136, 4698, 6272]
        : [1174.7, 2349.3, 3520, 5274, 7040];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.985, t + (heavy ? 0.5 : 0.28));

        const g = this.ctx.createGain();
        const peak = (heavy ? 0.32 : 0.26) / (1 + idx * 0.55);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0008, t + (heavy ? 0.58 : 0.3));

        osc.connect(g);
        g.connect(this.sfxBus);
        osc.start(t);
        osc.stop(t + (heavy ? 0.62 : 0.34));
      });

      // 爆裂火星瞬态
      const spark = this.ctx.createBufferSource();
      spark.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2500;
      const sGain = this.ctx.createGain();
      sGain.gain.setValueAtTime(heavy ? 0.48 : 0.34, t);
      sGain.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.13 : 0.07));
      spark.connect(hp);
      hp.connect(sGain);
      sGain.connect(this.sfxBus);
      spark.start(t);
      spark.stop(t + 0.15);

      if (style === 'silent' || style === 'finale') {
        const sub = this.ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(140, t);
        sub.frequency.exponentialRampToValueAtTime(36, t + 0.4);
        const subG = this.ctx.createGain();
        subG.gain.setValueAtTime(0.65, t);
        subG.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
        sub.connect(subG);
        subG.connect(this.sfxBus);
        sub.start(t);
        sub.stop(t + 0.5);
      }

      if (style === 'finale') {
        this.playGong(t + 0.04);
      }
    } else if (quality === 'good') {
      [920, 1840, 2760].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.2 / (idx + 1), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        osc.connect(g);
        g.connect(this.sfxBus);
        osc.start(t);
        osc.stop(t + 0.17);
      });
    }
  }

  playMiss() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(108, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.22);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.42, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.26);

    this.duckMusic(t, 0.24, 520, 0.38);
  }

  playGhostSwing() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(950, t);
    bp.frequency.exponentialRampToValueAtTime(2400, t + 0.07);
    bp.Q.value = 2.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.13, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    noise.connect(bp);
    bp.connect(g);
    g.connect(this.sfxBus);
    noise.start(t);
    noise.stop(t + 0.09);
  }

  playGong(time) {
    const partials = [146.83, 221, 311, 446, 612, 895];
    partials.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, time);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.24 / (1 + i * 0.4), time + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0005, time + 3.4);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(time);
      osc.stop(time + 3.5);
    });
  }
}
