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
  // phase: 0=序章习拍, 1=第一乐章鸣弦, 2=第二乐章旋阵, 3=第三乐章分身轮唱
  scheduleBarBacking(barStartTime, beatDur, barIndex, phase, momentum = 0.5, options = {}) {
    const { isSilentBar = false, isTransitionFill = false, isOutro = false, isCloneCanonBar = false } = options;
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

    // 三味线/古筝旋律层（在分身轮唱小节的前两拍自动让出中高频空间，让分身多声部清晰成为主角！）
    if (!isSilentBar) {
      const bank = phase === 1 ? MELODY_M1 : (phase === 2 ? MELODY_M2 : MELODY_M3);
      const line = bank[barIndex % bank.length];
      const baseVol = (phase === 1 ? 0.19 : phase === 2 ? 0.22 : 0.2) + momentum * 0.05;
      const startStep = isCloneCanonBar ? 4 : 0; // 分身轮唱前两拍(step 0..3)留白给多声部提示音，后两拍(step 4..7)合奏爆发！
      for (let i = startStep; i < 8; i++) {
        if (line[i]) {
          this.playKoto(barStartTime + beatDur * (i * 0.5), line[i], baseVol, beatDur * 0.52);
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
      this.playPadChord(barStartTime, chord, beatDur * 3.9, phase >= 3 ? 0.085 : 0.07);

      const fluteLine = phase >= 3 ? ['A5', 'G5', 'F5', 'D5'] : ['A4', 'D5', 'C5', 'A4'];
      this.playShakuhachi(barStartTime, fluteLine[(barIndex >> 1) % fluteLine.length], beatDur * 3.5, isCloneCanonBar ? 0.11 : (phase >= 3 ? 0.15 : 0.12));
    }

    // 乐章 3 绚烂终章：高音钟琴泛音点缀（轮唱小节只在后半拍点缀，不抢 Call 提示音）
    if (phase >= 3 && !isSilentBar) {
      const bells = ['D5', 'A5', 'F5', 'C6'];
      if (!isCloneCanonBar) {
        this.playShimmerBell(barStartTime, bells[barIndex % bells.length], 0.09);
      }
      this.playShimmerBell(barStartTime + beatDur * 2, bells[(barIndex + 2) % bells.length], 0.085);
    }

    // 分身轮唱小节前两拍轻微低通避让伴奏，确保三道分声部 100% 清澈透亮！
    if (isCloneCanonBar) {
      this.duckMusic(barStartTime, beatDur * 1.85, 1900, 0.38);
    }
  }

  // ====== 统一听觉母语：区分「沉步蓄势音」与「同族多声部报刀音」 ======

  // 1. 沉步定拍音（用于 ---x 普通斩前两拍踏步，低沉克制，明确区分于出刀报拍！）
  playStepThump(time, stepIndex = 0) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const f = stepIndex === 0 ? 102 : 114;
    osc.frequency.setValueAtTime(f, time);
    osc.frequency.exponentialRampToValueAtTime(48, time + 0.11);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.32, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    osc.connect(g);
    g.connect(this.cueBus);
    osc.start(time);
    osc.stop(time + 0.16);

    // 轻微踏石沙砾感
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 620;
    bp.Q.value = 1.6;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.14, time);
    ng.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(this.cueBus);
    noise.start(time);
    noise.stop(time + 0.05);
  }

  // 专属「+1 拍快刀」提示音：清脆冷铁拔刀「嚓!」，与 +2 拍木拍声部一耳区分！
  playQuickDrawCue(time, voiceIndex = 0) {
    const pans = [-0.1, -0.58, 0.58];
    const pitchMul = voiceIndex === 1 ? 1.24 : (voiceIndex === 2 ? 1.42 : 1.0);

    const outNode = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : this.ctx.createGain();
    if (outNode.pan) outNode.pan.setValueAtTime(pans[voiceIndex % 3], time);
    outNode.connect(this.cueBus);

    // 1. 锐利金属出鞘擦音（高频上扫噪声）
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400 * pitchMul, time);
    bp.frequency.exponentialRampToValueAtTime(6800 * pitchMul, time + 0.14);
    bp.Q.value = 5.2;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, time);
    ng.gain.linearRampToValueAtTime(0.46, time + 0.012);
    ng.gain.exponentialRampToValueAtTime(0.001, time + 0.17);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(outNode);
    noise.start(time);
    noise.stop(time + 0.19);

    // 2. 冷冽短促刀鸣泛音（听完下一拍立斩！）
    [1975.5 * pitchMul, 3135.9 * pitchMul].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, time);
      osc.frequency.exponentialRampToValueAtTime(f * 1.04, time + 0.09);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.34 : 0.18, time + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
      osc.connect(g);
      g.connect(outNode);
      osc.start(time);
      osc.stop(time + 0.18);
    });
  }

  // 语句一【普通斩 / 静默居合】：普通斩第3拍使用专属「+1拍快刀拔刀嚓!」，与后期快刀合奏完全统一！
  playCueAAAB(time, stepIndex, isSilentPrep = false) {
    if (stepIndex === 0) {
      this.playStepThump(time, 0);
    } else if (stepIndex === 1) {
      if (isSilentPrep) {
        this.playChime(time, true);
      } else {
        this.playStepThump(time, 1);
      }
    } else {
      // 普通斩第 3 拍：专属 +1 拍拔刀声「嚓!」（下一拍立斩！）
      this.playQuickDrawCue(time, 0);
    }
  }

  // 语句二【二连斩 --xx】：从第一小节起就使用与分身重奏完全同族的本体报刀声部（微升一点点尾音区分两刀）！
  playCueAABB(time, stepIndex) {
    this.playCueCloneVoice(time, stepIndex === 0 ? 0 : 0, stepIndex === 1 ? 1.06 : 1.0);
  }

  // 全曲统一报刀声部家族（五声音阶阶梯 D5 → G5 → A5 → D6 + 干脆木拍 + 立体声方位）
  // 单挑时只响声部 0（本体红）；分身登场后，墨紫声部 1 与霜青声部 2 自然叠入形成真·多重唱！
  playCueCloneVoice(time, voiceIndex = 0, pitchMul = 1.0) {
    const voiceProfiles = [
      { note: 587.33, wood: 1580, pan: -0.12 }, // 声部 0（本体 · 赤红）：D5
      { note: 783.99, wood: 2150, pan: -0.58 }, // 声部 1（左影 · 墨紫）：G5 左声道
      { note: 880.00, wood: 2880, pan: 0.58 },  // 声部 2（右影 · 霜青）：A5 右声道
      { note: 1174.66, wood: 3560, pan: 0.0 },  // 声部 3（四连顶音）：D6 居中
    ];
    const p = voiceProfiles[voiceIndex % voiceProfiles.length];
    const noteFreq = p.note * pitchMul;
    const woodFreq = p.wood * pitchMul;

    const outNode = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : this.ctx.createGain();
    if (outNode.pan) outNode.pan.setValueAtTime(p.pan, time);
    outNode.connect(this.cueBus);

    // 1. 清晰音阶铃韵主音
    const tone = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    tone.type = 'triangle';
    overtone.type = 'sine';
    tone.frequency.setValueAtTime(noteFreq, time);
    overtone.frequency.setValueAtTime(noteFreq * 2, time);

    const tGain = this.ctx.createGain();
    tGain.gain.setValueAtTime(0.001, time);
    tGain.gain.linearRampToValueAtTime(0.52, time + 0.004);
    tGain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(0.001, time);
    oGain.gain.linearRampToValueAtTime(0.24, time + 0.003);
    oGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

    tone.connect(tGain);
    overtone.connect(oGain);
    tGain.connect(outNode);
    oGain.connect(outNode);
    tone.start(time);
    overtone.start(time);
    tone.stop(time + 0.24);
    overtone.stop(time + 0.17);

    // 2. 干脆拍子木打击瞬态
    const click = this.ctx.createOscillator();
    click.type = 'triangle';
    click.frequency.setValueAtTime(woodFreq, time);
    click.frequency.exponentialRampToValueAtTime(woodFreq * 0.82, time + 0.045);
    const cGain = this.ctx.createGain();
    cGain.gain.setValueAtTime(0.001, time);
    cGain.gain.linearRampToValueAtTime(0.46, time + 0.002);
    cGain.gain.exponentialRampToValueAtTime(0.001, time + 0.055);
    click.connect(cGain);
    cGain.connect(outNode);
    click.start(time);
    click.stop(time + 0.065);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = woodFreq * 1.15;
    bp.Q.value = 3.0;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.35, time);
    ng.gain.exponentialRampToValueAtTime(0.001, time + 0.028);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(outNode);
    noise.start(time);
    noise.stop(time + 0.035);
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
