// 曲谱与动态小节工厂：支持《节奏天国》式动态达标习拍（语句A过2次 → 语句B过2次）无缝衔接三乐章正曲！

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
    title: '星穹 · 绚烂',
    sub: 'MOVEMENT III · KINETIC CRESCENDO',
    theme: 'aurora',
  },
];

// 将任意单小节配置展开为精准的 cues 和 hits（可供动态习拍循环与正曲共用！）
export function createBar(spec) {
  const {
    bar,
    type,
    phase,
    isFinale = false,
    isTransitionFill = false,
    showTutorialHint = false,
    customBanner = null,
    practiceTag = null, // 'A' | 'B' | null
  } = spec;

  const base = bar * 4;
  const cues = [];
  const hits = [];
  let banner = { pattern: '', jp: '', hint: '' };

  if (type === 'INTRO') {
    banner = { pattern: '1 · 2 · 3 · 4', jp: '静 听 鼓 点', hint: '先习第一式 · 居合（完成两次即可过关）' };
  } else if (type === 'PRACTICE_INTRO_B') {
    banner = { pattern: 'A · A · B · B', jp: '一式已成 · 试接双斩', hint: '前两拍影步起势，后两拍连按两下！' };
  } else if (type === 'TRANSITION') {
    banner = { pattern: '皆 通 · 正 曲 开 幕', jp: '鸣 弦 启 阵', hint: '正乐起，宿命对决正式开始！' };
  } else if (type === 'AAAB') {
    banner = {
      pattern: 'A · A · A · B',
      jp: practiceTag ? '第一式 · 居合' : '居 合 一 闪',
      hint: showTutorialHint ? '前三拍踏步入墨、刀锷泛寒芒 → 第四拍单按！' : '',
    };
    cues.push(
      { beat: base + 0, kind: 'cue_aaab', step: 0, flashColor: '#f5cd79' },
      { beat: base + 1, kind: 'cue_aaab', step: 1, flashColor: '#f5cd79' },
      { beat: base + 2, kind: 'cue_aaab', step: 2, flashColor: '#ffffff' },
    );
    hits.push({
      id: `${bar}-b3`,
      bar,
      beat: base + 3,
      style: 'aaab',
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
      jp: practiceTag ? '第二式 · 影步双斩' : '影 步 双 斩',
      hint: showTutorialHint ? '前两拍左右晃身闪芒 → 后两拍连按两下！' : '',
    };
    cues.push(
      { beat: base + 0, kind: 'cue_aabb', step: 0, flashColor: '#ff5d73' },
      { beat: base + 1, kind: 'cue_aabb', step: 1, flashColor: '#ff5d73' },
    );
    hits.push(
      {
        id: `${bar}-b2`,
        bar,
        beat: base + 2,
        style: 'aabb',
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
      ? { pattern: 'A · A · (静) · B', jp: '终 结 一 闪', hint: '天地静默 · 第四拍劈开星穹！' }
      : { pattern: 'A · A · (静) · B', jp: '静 默 一 闪', hint: showTutorialHint ? '第三拍万籁俱寂 → 第四拍单按！' : '' };

    cues.push(
      { beat: base + 0, kind: 'cue_aaab', step: 0, isSilentPrep: true, flashColor: '#f5cd79' },
      { beat: base + 1, kind: 'cue_aaab', step: 1, isSilentPrep: true, flashColor: '#ffffff' },
      { beat: base + 1.15, kind: 'duck', durationBeats: 1.75 },
    );
    hits.push({
      id: `${bar}-silent`,
      bar,
      beat: base + 3,
      style: isFinale ? 'finale' : 'silent',
      slashDir: 0,
      phrase: type,
      phase,
      isFinale,
      practiceTag: null,
      judged: false,
      result: null,
    });
  }

  if (customBanner) {
    banner = { ...banner, ...customBanner };
  }

  const barObj = {
    bar,
    baseBeat: base,
    type,
    phase,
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

// 正式三乐章曲谱（共 28 小节，约 59 秒高潮迭起）
export const MAIN_SONG_SPECS = [
  // ===== 第一乐章 · 鸣弦开锋 =====
  { type: 'AAAB', phase: 1 },
  { type: 'AAAB', phase: 1 },
  { type: 'AABB', phase: 1 },
  { type: 'AAAB', phase: 1 },
  { type: 'AAAB', phase: 1 },
  { type: 'AABB', phase: 1 },
  { type: 'AABB', phase: 1 },
  { type: 'AA_SILENT_B', phase: 1, showTutorialHint: true },

  // ===== 第二乐章 · 旋阵流光 =====
  { type: 'AAAB', phase: 2 },
  { type: 'AABB', phase: 2 },
  { type: 'AAAB', phase: 2 },
  { type: 'AABB', phase: 2 },
  { type: 'AA_SILENT_B', phase: 2 },
  { type: 'AABB', phase: 2 },
  { type: 'AABB', phase: 2 },
  { type: 'AA_SILENT_B', phase: 2 },

  // ===== 第三乐章 · 星穹绚烂 =====
  { type: 'AABB', phase: 3 },
  { type: 'AAAB', phase: 3 },
  { type: 'AABB', phase: 3 },
  { type: 'AABB', phase: 3 },
  { type: 'AA_SILENT_B', phase: 3 },
  { type: 'AABB', phase: 3 },
  { type: 'AAAB', phase: 3 },
  { type: 'AABB', phase: 3 },
  { type: 'AABB', phase: 3 },
  { type: 'AA_SILENT_B', phase: 3, isFinale: true },
  { type: 'OUTRO', phase: 3 },
  { type: 'OUTRO', phase: 3 },
];
