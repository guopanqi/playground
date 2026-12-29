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
    banner = { pattern: 'A · A · B · B', jp: '第二式 · 双斩', hint: '两拍起势 · 连按两下' };
  } else if (type === 'TRANSITION') {
    banner = { pattern: '正曲开幕', jp: '鸣弦启阵', hint: '' };
  } else if (type === 'AAAB') {
    banner = {
      pattern: 'A · A · A · B',
      jp: practiceTag ? '第一式 · 居合' : '居合一闪',
      hint: showTutorialHint ? '三拍起势 · 第四拍斩' : '',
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
      pattern: 'A · A · B · B',
      jp: practiceTag ? '第二式 · 双斩' : '影步双斩',
      hint: showTutorialHint ? '两拍起势 · 连按两下' : '',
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
      ? { pattern: 'A · A · (静) · B', jp: '三影归真 · 终结一闪', hint: '天地静默 · 第四拍劈碎彼岸！' }
      : { pattern: 'A · A · (静) · B', jp: '静 默 一 闪', hint: showTutorialHint ? '第三拍万籁俱寂 → 第四拍单按！' : '' };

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
  } else if (type === 'CLONE_DUET') {
    // 二影轮唱（本体 + 左墨影分身）：切分三连「咔 · 咔-哒」→「叮 · 叮-叮」（0, 1, 1.5 -> 2, 3, 3.5）
    banner = {
      pattern: 'A · A-a · B · B-b',
      jp: '二 影 轮 唱',
      hint: showTutorialHint ? '分身切入半拍！听「咔 · 咔-哒」→ 连按三下！' : '',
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
    // 三影轮唱（本体 + 左墨影 + 右霜影）：阶梯三连「咔-哒-叮」→ 三方依次扑杀「叮-叮-叮」（0, 0.5, 1.0 -> 2, 2.5, 3.0）
    banner = {
      pattern: 'A-a-a · · B-b-b',
      jp: '三 影 轮 唱',
      hint: showTutorialHint ? '三道身影依次起势 → 半拍间隔三连弹反！' : '',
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
    // 万影四连唱（高潮巅峰！）：四声阶梯「咔-哒-叮-锵」→ 四连半拍疾斩「叮-叮-叮-叮」（0, 0.5, 1.0, 1.5 -> 2, 2.5, 3.0, 3.5）
    banner = {
      pattern: 'A-a-a-A · B-b-b-B',
      jp: '万 影 四 连 斩',
      hint: showTutorialHint ? '四方合击！紧跟半拍律动四连弹反！' : '',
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

  // ===== 第三乐章 · 分身轮唱（23 小节：二影适应 → 三影连打 → 万影四连高潮 → 终结收尾） =====
  // 段落 A：二影初现（6 小节，充分适应双声部切分）
  { type: 'CLONE_DUET', phase: 3, cloneCount: 1, showTutorialHint: true },
  { type: 'CLONE_DUET', phase: 3, cloneCount: 1 },
  { type: 'CLONE_DUET', phase: 3, cloneCount: 1 },
  { type: 'AABB', phase: 3, cloneCount: 1 },
  { type: 'CLONE_DUET', phase: 3, cloneCount: 1 },
  { type: 'AA_SILENT_B', phase: 3, cloneCount: 1 },

  // 段落 B：三影轮唱（8 小节，连续 4 遍吃透律动后再融合变奏）
  { type: 'CLONE_TRIO', phase: 3, cloneCount: 2, showTutorialHint: true },
  { type: 'CLONE_TRIO', phase: 3, cloneCount: 2 },
  { type: 'CLONE_TRIO', phase: 3, cloneCount: 2 },
  { type: 'CLONE_TRIO', phase: 3, cloneCount: 2 },
  { type: 'CLONE_DUET', phase: 3, cloneCount: 2 },
  { type: 'CLONE_TRIO', phase: 3, cloneCount: 2 },
  { type: 'CLONE_TRIO', phase: 3, cloneCount: 2 },
  { type: 'AA_SILENT_B', phase: 3, cloneCount: 2 },

  // 段落 C：万影四连高潮（6 小节四连爽打 + 三影归真终结一闪 + 2 小节余韵）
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
