// 「两拍回声律」统一多轨总谱引擎
// 唯一底层铁律：场上任意武士在 cueBeat 亮出报刀寒芒 ◈，必在 cueBeat + 2.0 拍准时落刃 ⚔！

export const BPM = 114;
export const BEAT_DUR = 60 / BPM; // ~0.5263s
export const ECHO_DELAY = 2.0;    // 全游戏唯一时间常亮：永远 +2 拍回声！

export const PHASES = [
  { id: 0, num: '习', title: '两拍 · 回声', theme: 'calm' },
  { id: 1, num: '壹', title: '鸣弦 · 开锋', theme: 'strings' },
  { id: 2, num: '贰', title: '旋阵 · 轮唱', theme: 'vortex' },
  { id: 3, num: '叁', title: '三影 · 多重奏', theme: 'aurora' },
];

// 构造一个严格的「两拍回声」报刀-落刃对（不可能违背 +2 拍铁律！）
function makeEchoPair(startBar, offsetBeat, opts) {
  const cueBeat = startBar * 4 + offsetBeat;
  const hitBeat = cueBeat + ECHO_DELAY;
  const {
    id,
    actor = 'rival',      // 'rival' | 'cloneL' | 'cloneR'
    voice = 0,            // 0=本体红, 1=左影紫, 2=右影青, 3=顶音白
    style = 'slash',      // 'iai' | 'slash' | 'relay' | 'half' | 'finale'
    slashDir = 1,
    phase = 1,
    practiceTag = null,
    isFinale = false,
    silentMiddle = false, // 居合专属：cueBeat + 1 拍抽空伴奏制造极致静默屏息！
  } = opts;

  const colorMap = {
    rival: style === 'iai' || style === 'finale' ? '#f5cd79' : '#ff6b57',
    cloneL: '#d096ff',
    cloneR: '#9ef0ff',
  };
  const color = isFinale ? '#ffffff' : (colorMap[actor] || '#ff6b57');

  const cue = {
    id: `${id}-cue`,
    beat: cueBeat,
    hitBeat,
    kind: style === 'iai' || style === 'finale' ? 'echo_iai' : 'echo_strike',
    actor,
    voice,
    style,
    color,
    phase,
    isFinale,
    silentMiddle,
  };

  const hit = {
    id: `${id}-hit`,
    cueBeat,
    beat: hitBeat,
    actor,
    voice,
    style,
    color,
    slashDir,
    phase,
    practiceTag,
    isFinale,
    judged: false,
    result: null,
  };

  return { cue, hit };
}

// 构造一段完整的乐段块（可占 1 小节、2 小节或 3 小节，确保多轨轮唱自然跨小节不断裂！）
export function createBlock(spec) {
  const {
    startBar,
    type,
    phase = 1,
    cloneCount = 0,
    practiceTag = null,
    showHint = false,
    isFinale = false,
  } = spec;

  const baseBeat = startBar * 4;
  let lengthBars = 1;
  let banner = { pattern: '', jp: '', hint: '' };
  let isTransitionFill = false;
  let isOutro = false;
  const pairs = [];
  const stepCues = []; // 非报刀的纯粹脚步/铺垫/低通事件

  if (type === 'INTRO') {
    banner = { pattern: '◈ ── 2 拍 ── ⚔', jp: '静听鼓点', hint: '闻芒两拍后落刃' };
  } else if (type === 'PRACTICE_INTRO_B') {
    banner = { pattern: '◈ · ◈ → ⚔ · ⚔', jp: '第二式 · 双斩', hint: '两道寒芒 · 依次隔两拍接' };
  } else if (type === 'TRANSITION') {
    isTransitionFill = true;
    banner = { pattern: '正曲开幕', jp: '鸣弦启阵', hint: '' };
  } else if (type === 'OUTRO') {
    isOutro = true;
    lengthBars = 2;
  } else if (type === 'IAI') {
    // 居合一闪（1小节）：拍0踏步 → 拍1报刀◈ → 拍2静默留白 → 拍3落刃⚔（1+2=3！）
    lengthBars = 1;
    banner = isFinale
      ? { pattern: '·  ◈  ·  ⚔', jp: '三影归真 · 终结一闪', hint: '闻铃静默 · 两拍破花' }
      : {
          pattern: '·  ◈  ·  ⚔',
          jp: practiceTag ? '第一式 · 居合' : '居合一闪',
          hint: showHint ? '听铃亮芒 → 空一拍 → 隔两拍斩' : '',
        };
    stepCues.push({ beat: baseBeat + 0, kind: 'step_prep', actor: 'rival', phase });
    stepCues.push({ beat: baseBeat + 1.18, kind: 'duck', durationBeats: 1.65, phase });
    pairs.push(makeEchoPair(startBar, 1, {
      id: `${startBar}-iai`,
      actor: 'rival',
      voice: 0,
      style: isFinale ? 'finale' : 'iai',
      slashDir: 0,
      phase,
      practiceTag,
      isFinale,
      silentMiddle: true,
    }));
  } else if (type === 'DOUBLE') {
    // 影步双斩（1小节）：拍0,1报刀◈◈ → 拍2,3落刃⚔⚔（各+2拍！）
    lengthBars = 1;
    banner = {
      pattern: '◈  ◈  ⚔  ⚔',
      jp: practiceTag ? '第二式 · 双斩' : '影步双斩',
      hint: showHint ? '两道寒芒 → 各自隔两拍连斩' : '',
    };
    pairs.push(
      makeEchoPair(startBar, 0, { id: `${startBar}-d0`, actor: 'rival', voice: 0, style: 'slash', slashDir: 1, phase, practiceTag }),
      makeEchoPair(startBar, 1, { id: `${startBar}-d1`, actor: 'rival', voice: 0, style: 'slash', slashDir: -1, phase, practiceTag }),
    );
  } else if (type === 'DUET_RELAY') {
    // 二声部轮唱接力（2小节=8拍，完全不变速！红1,2报刀→3,4落刃；紫3,4报刀→5,6落刃 → 无缝4连斩！）
    lengthBars = 2;
    banner = {
      pattern: '红◈◈ → 紫◈◈ → ⚔⚔⚔⚔',
      jp: '二影 · 轮唱接力',
      hint: showHint ? '接红两刀的同时，紫影踩同拍亮芒接力！' : '',
    };
    pairs.push(
      // 红（本体）：拍 0, 1 报刀 → 拍 2, 3 落刃
      makeEchoPair(startBar, 0, { id: `${startBar}-r0`, actor: 'rival', voice: 0, style: 'relay', slashDir: 1, phase }),
      makeEchoPair(startBar, 1, { id: `${startBar}-r1`, actor: 'rival', voice: 0, style: 'relay', slashDir: -1, phase }),
      // 紫（左分身）：晚 2 拍切入，拍 2, 3 报刀 → 拍 4, 5 落刃
      makeEchoPair(startBar, 2, { id: `${startBar}-l0`, actor: 'cloneL', voice: 1, style: 'relay', slashDir: 1, phase }),
      makeEchoPair(startBar, 3, { id: `${startBar}-l1`, actor: 'cloneL', voice: 1, style: 'relay', slashDir: -1, phase }),
    );
  } else if (type === 'TRIO_RELAY') {
    // 三声部轮唱接力（3小节=12拍：红0,1 → 紫2,3 → 青4,5 无缝6连斩 + 第3小节居合收束！）
    lengthBars = 3;
    banner = {
      pattern: '红 · 紫 · 青 依次轮唱接力',
      jp: '三影 · 六连轮唱',
      hint: showHint ? '每拍一刀：接红2 → 接紫2 → 接青2 → 居合收刀' : '',
    };
    pairs.push(
      // 红：0, 1 → 2, 3
      makeEchoPair(startBar, 0, { id: `${startBar}-tr0`, actor: 'rival', voice: 0, style: 'relay', slashDir: 1, phase }),
      makeEchoPair(startBar, 1, { id: `${startBar}-tr1`, actor: 'rival', voice: 0, style: 'relay', slashDir: -1, phase }),
      // 紫：2, 3 → 4, 5
      makeEchoPair(startBar, 2, { id: `${startBar}-tl0`, actor: 'cloneL', voice: 1, style: 'relay', slashDir: 1, phase }),
      makeEchoPair(startBar, 3, { id: `${startBar}-tl1`, actor: 'cloneL', voice: 1, style: 'relay', slashDir: -1, phase }),
      // 青：4, 5 → 6, 7
      makeEchoPair(startBar, 4, { id: `${startBar}-tc0`, actor: 'cloneR', voice: 2, style: 'relay', slashDir: 1, phase }),
      makeEchoPair(startBar, 5, { id: `${startBar}-tc1`, actor: 'cloneR', voice: 2, style: 'relay', slashDir: -1, phase }),
      // 拍 9 居合报刀 → 拍 11 静默收刀一闪！
      makeEchoPair(startBar, 9, { id: `${startBar}-tiai`, actor: 'rival', voice: 0, style: 'iai', slashDir: 0, phase, silentMiddle: true }),
    );
    stepCues.push({ beat: baseBeat + 9.18, kind: 'duck', durationBeats: 1.65, phase });
  } else if (type === 'TRIO_HALF') {
    // 三影半拍错位轮唱（1小节=4拍：红0.0、紫0.5、青1.0各报一刀 → 严格+2拍在2.0、2.5、3.0三连落刃！）
    lengthBars = 1;
    banner = {
      pattern: '◈◈◈ · ⚔⚔⚔ ·',
      jp: '三影 · 疾轮唱',
      hint: showHint ? '三影错开半拍依次亮芒 → 两拍后三连疾斩' : '',
    };
    pairs.push(
      makeEchoPair(startBar, 0.0, { id: `${startBar}-h0`, actor: 'rival', voice: 0, style: 'half', slashDir: 1, phase }),
      makeEchoPair(startBar, 0.5, { id: `${startBar}-h1`, actor: 'cloneL', voice: 1, style: 'half', slashDir: -1, phase }),
      makeEchoPair(startBar, 1.0, { id: `${startBar}-h2`, actor: 'cloneR', voice: 2, style: 'half', slashDir: 1, phase }),
    );
  } else if (type === 'QUAD_HALF') {
    // 万影半拍四连（1小节=4拍：0.0, 0.5, 1.0, 1.5 依次报刀 → 严格+2拍在 2.0, 2.5, 3.0, 3.5 四连落刃！）
    lengthBars = 1;
    banner = {
      pattern: '◈◈◈◈ → ⚔⚔⚔⚔',
      jp: '万影 · 四连回声',
      hint: showHint ? '四声阶梯亮芒 → 两拍后四连疾斩' : '',
    };
    pairs.push(
      makeEchoPair(startBar, 0.0, { id: `${startBar}-q0`, actor: 'rival', voice: 0, style: 'half', slashDir: 1, phase }),
      makeEchoPair(startBar, 0.5, { id: `${startBar}-q1`, actor: 'cloneL', voice: 1, style: 'half', slashDir: -1, phase }),
      makeEchoPair(startBar, 1.0, { id: `${startBar}-q2`, actor: 'cloneR', voice: 2, style: 'half', slashDir: 1, phase }),
      makeEchoPair(startBar, 1.5, { id: `${startBar}-q3`, actor: 'rival', voice: 3, style: 'half', slashDir: -1, phase }),
    );
  }

  const blockObj = {
    startBar,
    endBar: startBar + lengthBars, // exclusive
    lengthBars,
    baseBeat,
    type,
    phase,
    cloneCount,
    practiceTag,
    practiceCounted: false,
    isTransitionFill,
    isOutro,
    isFinale,
    banner,
    cues: [],
    hits: [],
  };

  pairs.forEach(({ cue, hit }) => {
    cue.blockRef = blockObj;
    hit.blockRef = blockObj;
    blockObj.cues.push(cue);
    blockObj.hits.push(hit);
  });
  stepCues.forEach((sc) => {
    sc.blockRef = blockObj;
    blockObj.cues.push(sc);
  });

  // 按时间排序 cues
  blockObj.cues.sort((a, b) => a.beat - b.beat);
  return blockObj;
}

// 完整正曲总谱（三大乐章，由浅入深、充裕流畅）
export const MAIN_SONG_BLOCKS = [
  // ===== 第一乐章 · 鸣弦开锋（8 小节，单人稳固「两拍回声」直觉） =====
  { type: 'IAI', phase: 1, cloneCount: 0 },
  { type: 'IAI', phase: 1, cloneCount: 0 },
  { type: 'DOUBLE', phase: 1, cloneCount: 0 },
  { type: 'IAI', phase: 1, cloneCount: 0 },
  { type: 'DOUBLE', phase: 1, cloneCount: 0 },
  { type: 'DOUBLE', phase: 1, cloneCount: 0 },
  { type: 'IAI', phase: 1, cloneCount: 0 },
  { type: 'DOUBLE', phase: 1, cloneCount: 0 },

  // ===== 第二乐章 · 旋阵轮唱（10 小节，圆形石阵旋转 + 二影接力轮唱登场！） =====
  { type: 'IAI', phase: 2, cloneCount: 0 },
  { type: 'DOUBLE', phase: 2, cloneCount: 0 },
  { type: 'DUET_RELAY', phase: 2, cloneCount: 1, showHint: true }, // 2 bars
  { type: 'DUET_RELAY', phase: 2, cloneCount: 1 },                 // 2 bars
  { type: 'IAI', phase: 2, cloneCount: 1 },
  { type: 'DUET_RELAY', phase: 2, cloneCount: 1 },                 // 2 bars
  { type: 'IAI', phase: 2, cloneCount: 1 },

  // ===== 第三乐章 · 三影多重奏（21 小节：三影6连接力 → 半拍三连 → 万影四连 → 终结一闪！） =====
  // (Index 15 onward = Act 3!)
  { type: 'TRIO_RELAY', phase: 3, cloneCount: 2, showHint: true }, // 3 bars (6连+居合)
  { type: 'TRIO_RELAY', phase: 3, cloneCount: 2 },                 // 3 bars (6连+居合)
  { type: 'DUET_RELAY', phase: 3, cloneCount: 2 },                 // 2 bars (回旋调剂)
  { type: 'TRIO_HALF', phase: 3, cloneCount: 2, showHint: true },  // 1 bar
  { type: 'TRIO_HALF', phase: 3, cloneCount: 2 },                  // 1 bar
  { type: 'TRIO_HALF', phase: 3, cloneCount: 2 },                  // 1 bar
  { type: 'TRIO_HALF', phase: 3, cloneCount: 2 },                  // 1 bar
  { type: 'IAI', phase: 3, cloneCount: 2 },                        // 1 bar (深呼吸一闪)
  { type: 'QUAD_HALF', phase: 3, cloneCount: 2, showHint: true },  // 1 bar
  { type: 'QUAD_HALF', phase: 3, cloneCount: 2 },                  // 1 bar
  { type: 'QUAD_HALF', phase: 3, cloneCount: 2 },                  // 1 bar
  { type: 'QUAD_HALF', phase: 3, cloneCount: 2 },                  // 1 bar
  { type: 'TRIO_HALF', phase: 3, cloneCount: 2 },                  // 1 bar
  { type: 'IAI', phase: 3, cloneCount: 0, isFinale: true },        // 1 bar (三影归真终结一闪!)
  { type: 'OUTRO', phase: 3, cloneCount: 0 },                      // 2 bars
];

export const ACT3_BLOCK_INDEX = 15;
