// 曲谱与动态小节工厂：动态达标习拍 → 鸣弦 → 旋阵 → 分身轮唱（二影/三影/四连多重唱高潮！）

export const BPM = 114;
export const BEAT_DUR = 60 / BPM; // ~0.5263s

export const PHASES = [
  {
    id: 0,
    num: '习',
    title: '剑式 · 初演',
    sub: 'PRACTICE · PASS TWICE TO ADVANCE',
    theme: 'calm',
  },
  {
    id: 1,
    num: '壹',
    title: '鸣弦 · 开锋',
    sub: 'MOVEMENT I · THE MELODY AWAKENS',
    theme: 'strings',
  },
  {
    id: 2,
    num: '贰',
    title: '旋阵 · 流光',
    sub: 'MOVEMENT II · THE ARENA TURNS',
    theme: 'vortex',
  },
  {
    id: 3,
    num: '叁',
    title: '分身 · 轮唱',
    sub: 'MOVEMENT III · SHADOW CLONE CANON',
    theme: 'aurora',
  },
];

export function createBar(spec) {
  const {
    bar,
    type,
    phase,
    isFinale = false,
    isTransitionFill = false,
    showTutorialHint = false,
    customBanner = null,
    practiceTag = null,
    cloneCount = 0, // 0=本体单挑, 1=双影(本体+左分身), 2=三影(本体+左+右分身)
  } = spec;

  const base = bar * 4;
  const cues = [];
  const hits = [];
  let banner = { pattern: '', jp: '', hint: '' };

  if (type === 'INTRO') {
    banner = { pattern: '1 · 2 · 3 · 4', jp: '静听鼓点', hint: '' };
  } else if (type === 'PRACTICE_INTRO_B') {
    banner = { pattern: '◈ · ◈ ｜ ⚔ · ⚔', jp: '第二式 · 二连斩', hint: '两声报刀 · 随后连按两下' };
  } else if (type === 'TRANSITION') {
    banner = { pattern: '正曲开幕', jp: '鸣弦启阵', hint: '' };
  } else if (type === 'AAAB') {
    banner = {
      pattern: '· · ◈ ｜ ⚔',
      jp: practiceTag ? '第一式 · 普通斩' : '普通斩',
      hint: showTutorialHint ? '两拍踏步 · 第三拍寒芒 → 第四拍斩' : '',
    };
    cues.push(
      { beat: base + 0, kind: 'cue_aaab', step: 0, actor: 'rival', flashColor: '#f5cd79' },
      { beat: base + 1, kind: 'cue_aaab', step: 1, actor: 'rival', flashColor: '#f5cd79' },
      { beat: base + 2, kind: 'cue_aaab', step: 2, actor: 'rival', flashColor: '#ffffff' },
    );
    hits.push({
      id: `${bar}-b3`,
      bar,
      beat: base + 3,
      style: 'aaab',
      actor: 'rival',
      slashDir: bar % 2 === 0 ? 1 : -1,
      phrase: type,
      phase,
      practiceTag,
      judged: false,
      result: null,
    });
  } else if (type === 'AABB') {
    banner = {
      pattern: '◈ · ◈ ｜ ⚔ · ⚔',
      jp: practiceTag ? '第二式 · 二连斩' : '二连斩',
      hint: showTutorialHint ? '两声报刀 · 随后连按两下' : '',
    };
    cues.push(
      { beat: base + 0, kind: 'cue_aabb', step: 0, actor: 'rival', flashColor: '#ff5d73' },
      { beat: base + 1, kind: 'cue_aabb', step: 1, actor: 'rival', flashColor: '#ff5d73' },
    );
    hits.push(
      {
        id: `${bar}-b2`,
        bar,
        beat: base + 2,
        style: 'aabb',
        actor: 'rival',
        slashDir: 1,
        phrase: type,
        phase,
        practiceTag,
        judged: false,
        result: null,
      },
      {
        id: `${bar}-b3`,
        bar,
        beat: base + 3,
        style: 'aabb',
        actor: 'rival',
        slashDir: -1,
        phrase: type,
        phase,
        practiceTag,
        judged: false,
        result: null,
      },
    );
  } else if (type === 'AA_SILENT_B') {
    banner = isFinale
      ? { pattern: '· ◈ · ｜ ⚔', jp: '三影归真 · 终结居合', hint: '万籁俱寂 · 第四拍破花' }
      : { pattern: '· ◈ · ｜ ⚔', jp: '居合 · 静默一拍', hint: showTutorialHint ? '第二拍鸣铃 · 第三拍静默 → 第四拍一闪' : '' };

    cues.push(
      { beat: base + 0, kind: 'cue_aaab', step: 0, actor: 'rival', isSilentPrep: true, flashColor: '#f5cd79' },
      { beat: base + 1, kind: 'cue_aaab', step: 1, actor: 'rival', isSilentPrep: true, flashColor: '#ffffff' },
      { beat: base + 1.15, kind: 'duck', durationBeats: 1.75 },
    );
    hits.push({
      id: `${bar}-silent`,
      bar,
      beat: base + 3,
      style: isFinale ? 'finale' : 'silent',
      actor: 'rival',
      slashDir: 0,
      phrase: type,
      phase,
      isFinale,
      practiceTag: null,
      judged: false,
      result: null,
    });
  } else if (type === 'CLONE_PINGPONG') {
    // 双影快刀对抽（把 +1 拍快刀「- - o X」直接盘活成左右乒乓互搏！红 0->1，紫 2->3）
    banner = {
      pattern: '◈ ⚔ ｜ ◈ ⚔',
      jp: '双影 · 快刀对抽',
      hint: showTutorialHint ? '闻拔刀「嚓!」下一拍立斩 · 左右交替快刀！' : '',
    };
    cues.push(
      { beat: base + 0, kind: 'cue_quick', voice: 0, actor: 'rival', flashColor: '#ffd88a' },
      { beat: base + 2, kind: 'cue_quick', voice: 1, actor: 'cloneL', flashColor: '#d096ff' },
    );
    hits.push(
      { id: `${bar}-pp0`, bar, beat: base + 1, style: 'quick', actor: 'rival', slashDir: 1, phrase: type, phase, judged: false, result: null },
      { id: `${bar}-pp1`, bar, beat: base + 3, style: 'quick', actor: 'cloneL', slashDir: -1, phrase: type, phase, judged: false, result: null },
    );
  } else if (type === 'CLONE_INTERLUDE') {
    // 空拍插刀（最惊艳的快慢刀复调合奏！红静默居合 1->3 隔两拍，紫影同时发 +1 拍快刀 1->2 精准插进空拍！）
    banner = {
      pattern: '· ◈◈ ｜ ⚔ ⚔',
      jp: '快慢合奏 · 空拍插刀',
      hint: showTutorialHint ? '拍2紫影快刀插空拍 → 拍3紧接红本体居合！' : '',
    };
    cues.push(
      { beat: base + 0, kind: 'cue_aaab', step: 0, actor: 'rival', isSilentPrep: true, flashColor: '#f5cd79' },
      { beat: base + 1, kind: 'cue_aaab', step: 1, actor: 'rival', isSilentPrep: true, flashColor: '#ffffff' },
      { beat: base + 1, kind: 'cue_quick', voice: 1, actor: 'cloneL', flashColor: '#d096ff', stacked: true },
      { beat: base + 1.2, kind: 'duck', durationBeats: 1.65 },
    );
    hits.push(
      { id: `${bar}-in0`, bar, beat: base + 2, style: 'quick', actor: 'cloneL', slashDir: -1, phrase: type, phase, judged: false, result: null },
      { id: `${bar}-in1`, bar, beat: base + 3, style: 'silent', actor: 'rival', slashDir: 0, phrase: type, phase, judged: false, result: null },
    );
  } else if (type === 'CLONE_DUET') {
    banner = {
      pattern: '◈ · ◈◈ ｜ ⚔ · ⚔⚔',
      jp: '二影 · 切分轮唱',
      hint: showTutorialHint ? '本体两声 + 紫影插半拍 → 原样三连弹反' : '',
    };
    cues.push(
      { beat: base + 0, kind: 'cue_clone', voice: 0, actor: 'rival', flashColor: '#ff5d73' },
      { beat: base + 1, kind: 'cue_clone', voice: 1, actor: 'rival', flashColor: '#ff9068' },
      { beat: base + 1.5, kind: 'cue_clone', voice: 2, actor: 'cloneL', flashColor: '#c084ff' },
    );
    hits.push(
      { id: `${bar}-d0`, bar, beat: base + 2, style: 'clone', actor: 'rival', slashDir: 1, phrase: type, phase, judged: false, result: null },
      { id: `${bar}-d1`, bar, beat: base + 3, style: 'clone', actor: 'rival', slashDir: -1, phrase: type, phase, judged: false, result: null },
      { id: `${bar}-d2`, bar, beat: base + 3.5, style: 'clone', actor: 'cloneL', slashDir: 1, phrase: type, phase, judged: false, result: null },
    );
  } else if (type === 'CLONE_TRIO') {
    banner = {
      pattern: '◈◈◈ · ｜ ⚔⚔⚔ ·',
      jp: '三影 · 疾速轮唱',
      hint: showTutorialHint ? '红紫青三声阶梯报刀 → 半拍间隔三连弹反' : '',
    };
    cues.push(
      { beat: base + 0, kind: 'cue_clone', voice: 0, actor: 'rival', flashColor: '#ff5d73' },
      { beat: base + 0.5, kind: 'cue_clone', voice: 1, actor: 'cloneL', flashColor: '#c084ff' },
      { beat: base + 1.0, kind: 'cue_clone', voice: 2, actor: 'cloneR', flashColor: '#9ef0ff' },
    );
    hits.push(
      { id: `${bar}-t0`, bar, beat: base + 2.0, style: 'clone', actor: 'rival', slashDir: 1, phrase: type, phase, judged: false, result: null },
      { id: `${bar}-t1`, bar, beat: base + 2.5, style: 'clone', actor: 'cloneL', slashDir: -1, phrase: type, phase, judged: false, result: null },
      { id: `${bar}-t2`, bar, beat: base + 3.0, style: 'clone', actor: 'cloneR', slashDir: 1, phrase: type, phase, judged: false, result: null },
    );
  } else if (type === 'CLONE_QUAD') {
    banner = {
      pattern: '◈◈◈◈ ｜ ⚔⚔⚔⚔',
      jp: '万影 · 四连疾斩',
      hint: showTutorialHint ? '四声阶梯报刀 → 半拍四连疾斩' : '',
    };
    cues.push(
      { beat: base + 0, kind: 'cue_clone', voice: 0, actor: 'rival', flashColor: '#ff5d73' },
      { beat: base + 0.5, kind: 'cue_clone', voice: 1, actor: 'cloneL', flashColor: '#c084ff' },
      { beat: base + 1.0, kind: 'cue_clone', voice: 2, actor: 'cloneR', flashColor: '#9ef0ff' },
      { beat: base + 1.5, kind: 'cue_clone', voice: 3, actor: 'rival', flashColor: '#ffffff' },
    );
    hits.push(
      { id: `${bar}-q0`, bar, beat: base + 2.0, style: 'clone', actor: 'rival', slashDir: 1, phrase: type, phase, judged: false, result: null },
      { id: `${bar}-q1`, bar, beat: base + 2.5, style: 'clone', actor: 'cloneL', slashDir: -1, phrase: type, phase, judged: false, result: null },
      { id: `${bar}-q2`, bar, beat: base + 3.0, style: 'clone', actor: 'cloneR', slashDir: 1, phrase: type, phase, judged: false, result: null },
      { id: `${bar}-q3`, bar, beat: base + 3.5, style: 'clone', actor: 'rival', slashDir: -1, phrase: type, phase, judged: false, result: null },
    );
  }

  if (customBanner) {
    banner = { ...banner, ...customBanner };
  }

  const barObj = {
    bar,
    baseBeat: base,
    type,
    phase,
    cloneCount,
    isFinale,
    isTransitionFill,
    isSilentBar: type === 'AA_SILENT_B',
    isOutro: type === 'OUTRO',
    practiceTag,
    practiceCounted: false,
    banner,
    cues: [],
    hits,
  };
  barObj.cues = cues.map((c) => ({ ...c, bar, phase, barRef: barObj }));
  barObj.hits.forEach((h) => { h.barRef = barObj; });
  return barObj;
}

// 完整正曲三乐章（39 小节：鸣弦 → 旋阵 → 充裕的二影 / 三影 / 万影四连分身轮唱高潮！）
export const MAIN_SONG_SPECS = [
  // ===== 第一乐章 · 鸣弦开锋（8 小节：单挑基本功，建立心流） =====
  { type: 'AAAB', phase: 1, cloneCount: 0 },
  { type: 'AAAB', phase: 1, cloneCount: 0 },
  { type: 'AABB', phase: 1, cloneCount: 0 },
  { type: 'AAAB', phase: 1, cloneCount: 0 },
  { type: 'AAAB', phase: 1, cloneCount: 0 },
  { type: 'AABB', phase: 1, cloneCount: 0 },
  { type: 'AABB', phase: 1, cloneCount: 0 },
  { type: 'AA_SILENT_B', phase: 1, cloneCount: 0, showTutorialHint: true },

  // ===== 第二乐章 · 旋阵流光（8 小节：圆形石阵旋转，节奏融合升华） =====
  { type: 'AAAB', phase: 2, cloneCount: 0 },
  { type: 'AABB', phase: 2, cloneCount: 0 },
  { type: 'AAAB', phase: 2, cloneCount: 0 },
  { type: 'AABB', phase: 2, cloneCount: 0 },
  { type: 'AA_SILENT_B', phase: 2, cloneCount: 0 },
  { type: 'AABB', phase: 2, cloneCount: 0 },
  { type: 'AABB', phase: 2, cloneCount: 0 },
  { type: 'AA_SILENT_B', phase: 2, cloneCount: 0 },

  // ===== 第三乐章 · 分身轮唱（融合 +1 拍快刀对抽、空拍插刀与 +2 拍多声部轮唱！） =====
  // 段落 A：双影登场 —— 快刀对抽 + 二影切分 + 空拍插刀（8 小节）
  { type: 'CLONE_PINGPONG', phase: 3, cloneCount: 1, showTutorialHint: true },
  { type: 'CLONE_PINGPONG', phase: 3, cloneCount: 1 },
  { type: 'CLONE_DUET', phase: 3, cloneCount: 1, showTutorialHint: true },
  { type: 'CLONE_DUET', phase: 3, cloneCount: 1 },
  { type: 'CLONE_PINGPONG', phase: 3, cloneCount: 1 },
  { type: 'CLONE_DUET', phase: 3, cloneCount: 1 },
  { type: 'CLONE_INTERLUDE', phase: 3, cloneCount: 1, showTutorialHint: true },
  { type: 'CLONE_INTERLUDE', phase: 3, cloneCount: 1 },

  // 段落 B：三影轮唱（8 小节）
  { type: 'CLONE_TRIO', phase: 3, cloneCount: 2, showTutorialHint: true },
  { type: 'CLONE_TRIO', phase: 3, cloneCount: 2 },
  { type: 'CLONE_TRIO', phase: 3, cloneCount: 2 },
  { type: 'CLONE_TRIO', phase: 3, cloneCount: 2 },
  { type: 'CLONE_PINGPONG', phase: 3, cloneCount: 2 },
  { type: 'CLONE_TRIO', phase: 3, cloneCount: 2 },
  { type: 'CLONE_TRIO', phase: 3, cloneCount: 2 },
  { type: 'CLONE_INTERLUDE', phase: 3, cloneCount: 2 },

  // 段落 C：万影四连高潮 + 终结居合（9 小节）
  { type: 'CLONE_QUAD', phase: 3, cloneCount: 2, showTutorialHint: true },
  { type: 'CLONE_QUAD', phase: 3, cloneCount: 2 },
  { type: 'CLONE_QUAD', phase: 3, cloneCount: 2 },
  { type: 'CLONE_QUAD', phase: 3, cloneCount: 2 },
  { type: 'CLONE_TRIO', phase: 3, cloneCount: 2 },
  { type: 'CLONE_QUAD', phase: 3, cloneCount: 2 },
  { type: 'AA_SILENT_B', phase: 3, cloneCount: 0, isFinale: true },
  { type: 'OUTRO', phase: 3, cloneCount: 0 },
  { type: 'OUTRO', phase: 3, cloneCount: 0 },
];
