import { AudioEngine } from './audio.js';
import { ACT3_BLOCK_INDEX, BEAT_DUR, ECHO_DELAY, MAIN_SONG_BLOCKS, PHASES, createBlock } from './chart.js';
import { Duelist } from './duelists.js';
import { VFXManager } from './vfx.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

const ui = {
  hud: document.getElementById('hud'),
  hpGroup: document.getElementById('hp-group'),
  scoreBlock: document.getElementById('score-block'),
  practiceSeals: document.getElementById('practice-seals'),
  sealPip0: document.getElementById('seal-pip-0'),
  sealPip1: document.getElementById('seal-pip-1'),
  progressBar: document.getElementById('progress-bar'),
  progressFill: document.getElementById('progress-fill'),
  titleScreen: document.getElementById('title-screen'),
  resultScreen: document.getElementById('result-screen'),
  actNum: document.getElementById('act-num'),
  actTitle: document.getElementById('act-title'),
  playerHp: document.getElementById('player-hp'),
  rivalHp: document.getElementById('rival-hp'),
  phraseBanner: document.getElementById('phrase-banner'),
  phrasePattern: document.getElementById('phrase-pattern'),
  phraseJp: document.getElementById('phrase-jp'),
  phraseHint: document.getElementById('phrase-hint'),
  comboWrap: document.getElementById('combo-wrap'),
  comboNum: document.getElementById('combo-num'),
  btnStartFull: document.getElementById('btn-start-full'),
  btnStartSong: document.getElementById('btn-start-song'),
  btnOpenDebug: document.getElementById('btn-open-debug'),
  btnDebugHud: document.getElementById('btn-debug-hud'),
  btnSkipPractice: document.getElementById('btn-skip-practice'),
  btnRestartHud: document.getElementById('btn-restart-hud'),
  btnMenuHud: document.getElementById('btn-menu-hud'),
  btnRetry: document.getElementById('btn-retry'),
  btnRetrySong: document.getElementById('btn-retry-song'),
  btnBackTitle: document.getElementById('btn-back-title'),
  btnSettings: document.getElementById('btn-settings'),
  settingsPopover: document.getElementById('settings-popover'),
  debugDock: document.getElementById('debug-dock'),
  debugDelta: document.getElementById('debug-delta'),
  btnCloseDebug: document.getElementById('btn-close-debug'),
  debugPatternBtns: document.getElementById('debug-pattern-btns'),
  debugSpeedBtns: document.getElementById('debug-speed-btns'),
  btnDbgAutoplay: document.getElementById('btn-dbg-autoplay'),
  btnDbgBacking: document.getElementById('btn-dbg-backing'),
  offsetSlider: document.getElementById('offset-slider'),
  offsetVal: document.getElementById('offset-val'),
  chkGuideRing: document.getElementById('chk-guide-ring'),
  resultStamp: document.getElementById('result-stamp'),
  resultTitle: document.getElementById('result-title'),
  resultSub: document.getElementById('result-sub'),
  statRank: document.getElementById('stat-rank'),
  statAcc: document.getElementById('stat-acc'),
  statPerfect: document.getElementById('stat-perfect'),
  statGood: document.getElementById('stat-good'),
  statMiss: document.getElementById('stat-miss'),
  statMaxCombo: document.getElementById('stat-maxcombo'),
};

const audio = new AudioEngine();
const vfx = new VFXManager();
const player = new Duelist('player');
const rival = new Duelist('rival');
const cloneL = new Duelist('cloneL');
const cloneR = new Duelist('cloneR');
const actors = { rival, cloneL, cloneR };

const state = {
  screen: 'title',
  skipTutorial: false,
  songStartTime: 0,
  audioOffsetMs: 0,
  showGuideRing: true,

  // 调试实验台
  debugOpen: false,
  debugLoopType: null, // null | 'IAI' | 'DOUBLE' | 'DUET_RELAY' | 'TRIO_RELAY' | 'TRIO_HALF' | 'QUAD_HALF' | 'ACT3_FULL'
  speedScale: 1.0,
  autoPlay: false,
  minimalBacking: false,

  // 两拍回声尺动画反馈
  railCuePulses: [],
  railHitPulses: [],

  // 多小节块动态流
  flowStage: 'practice_intro_a',
  practiceAPasses: 0,
  practiceBPasses: 0,
  mainSongStartBar: -1,
  mainSongTotalBars: 0,
  mainSongBlockIdx: 0,
  songEndBeat: Infinity,

  blocks: [],
  cues: [],
  hits: [],
  nextBlockStartBar: 0,
  scheduledBackingBar: 0,
  scheduledCueIdx: 0,
  visualCueIdx: 0,
  activeBlockStartBar: -1,
  currentPhase: 0,
  activeCloneCount: 0,

  playerHp: 100,
  rivalHp: 100,
  combo: 0,
  maxCombo: 0,
  momentum: 0.2,
  perfectCount: 0,
  goodCount: 0,
  missCount: 0,

  width: window.innerWidth,
  height: window.innerHeight,
  dpr: Math.min(window.devicePixelRatio || 1, 2),
  arenaOrbit: -0.14,
  targetArenaOrbit: -0.14,
  duelistSpread: 185,
  targetSpread: 185,
  rivalLateral: 0,
  rivalDepth: 0,
  cloneLKick: 0,
  cloneRKick: 0,
  playerLookTarget: rival,

  camZoom: 1.05,
  targetCamZoom: 1.05,
  camRoll: 0,
  targetCamRoll: 0,
  shakeMag: 0,
  hitstop: 0,
  elapsed: 0,
  lastFrameTime: performance.now(),
  beatPulse: 0,
  lastBeatInt: -1,
  bannerTimer: 0,
  phaseBannerFade: 0,
  phaseBannerText: '',
  titleGlintTimer: 1.4,
};

function getStageMetrics() {
  const isNarrow = state.width < 560;
  const cx = state.width * 0.5;
  const cy = isNarrow
    ? state.height * 0.57
    : (state.screen === 'title' ? state.height * 0.51 : state.height * 0.53);
  const arenaR = isNarrow
    ? Math.min(state.width * 0.44, state.height * 0.26)
    : Math.min(state.width, state.height) * 0.36;
  const baseSpread = isNarrow
    ? Math.max(102, state.width * 0.28)
    : Math.min(205, state.width * 0.19);
  const unitScale = isNarrow ? 0.76 : 1.0;
  return { isNarrow, cx, cy, arenaR, baseSpread, unitScale };
}

function resize() {
  state.width = window.innerWidth;
  state.height = window.innerHeight;
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(state.width * state.dpr);
  canvas.height = Math.floor(state.height * state.dpr);
  canvas.style.width = `${state.width}px`;
  canvas.style.height = `${state.height}px`;
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

  const { unitScale } = getStageMetrics();
  player.scale = unitScale;
  rival.scale = unitScale;
  cloneL.scale = unitScale;
  cloneR.scale = unitScale;
}

window.addEventListener('resize', resize);
resize();

function initTitleStage() {
  const { cx, cy, arenaR, baseSpread } = getStageMetrics();
  state.currentPhase = 2;
  state.activeCloneCount = 0;
  state.arenaOrbit = -0.12;
  state.targetArenaOrbit = -0.12;
  state.duelistSpread = baseSpread;
  state.targetSpread = baseSpread;
  state.camZoom = 1.05;
  state.targetCamZoom = 1.05;
  state.camRoll = 0;
  state.targetCamRoll = 0;
  state.rivalDepth = 0;
  state.rivalLateral = 0;
  state.playerLookTarget = rival;

  vfx.reset(cx, cy, arenaR);
  player.snapTo(cx - state.duelistSpread, cy + 14);
  rival.snapTo(cx + state.duelistSpread, cy - 14);
  cloneL.snapTo(rival.x, rival.y);
  cloneR.snapTo(rival.x, rival.y);
  cloneL.opacity = 0;
  cloneL.targetOpacity = 0;
  cloneR.opacity = 0;
  cloneR.targetOpacity = 0;
  player.pose = 'idle';
  rival.pose = 'iaiSheath';
}
initTitleStage();

function getBeatDur() {
  return BEAT_DUR / state.speedScale;
}

function getCurrentSongTime() {
  return audio.currentTime - state.songStartTime - state.audioOffsetMs / 1000;
}

function getCurrentBeat() {
  return getCurrentSongTime() / getBeatDur();
}

function findBlockAtBar(barIdx) {
  for (let i = state.blocks.length - 1; i >= 0; i--) {
    const b = state.blocks[i];
    if (barIdx >= b.startBar && barIdx < b.endBar) return b;
  }
  return null;
}

function syncPracticeSealsUI() {
  const inPracticeA = state.flowStage === 'practice_intro_a' || state.flowStage === 'practice_a';
  const inPracticeB = state.flowStage === 'practice_intro_b' || state.flowStage === 'practice_b';
  const showSeals = state.screen === 'playing' && (inPracticeA || inPracticeB);

  ui.practiceSeals.classList.toggle('hidden-soft', !showSeals);
  ui.btnSkipPractice.classList.toggle('hidden-soft', !showSeals);

  const showBattleHud = state.screen === 'playing' && !showSeals && state.flowStage !== 'transition_to_song';
  ui.hpGroup.classList.toggle('hidden-soft', !showBattleHud);
  ui.scoreBlock.classList.toggle('hidden-soft', !showBattleHud);
  ui.progressBar.classList.toggle('hidden', !showBattleHud || state.flowStage === 'debug_loop');

  if (inPracticeA) {
    ui.sealPip0.classList.toggle('done', state.practiceAPasses >= 1);
    ui.sealPip1.classList.toggle('done', state.practiceAPasses >= 2);
  } else if (inPracticeB) {
    ui.sealPip0.classList.toggle('done', state.practiceBPasses >= 1);
    ui.sealPip1.classList.toggle('done', state.practiceBPasses >= 2);
  }
}

async function startGame(skipTutorial = false, debugLoop = null) {
  await audio.init();
  if (document.activeElement && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }
  ui.settingsPopover.classList.add('hidden');

  state.skipTutorial = skipTutorial;
  state.debugLoopType = debugLoop;
  state.screen = 'playing';
  state.songStartTime = audio.currentTime + 0.36;

  state.blocks = [];
  state.cues = [];
  state.hits = [];
  state.railCuePulses = [];
  state.railHitPulses = [];
  state.nextBlockStartBar = 0;
  state.scheduledBackingBar = 0;
  state.scheduledCueIdx = 0;
  state.visualCueIdx = 0;
  state.activeBlockStartBar = -1;
  state.activeCloneCount = 0;

  state.practiceAPasses = 0;
  state.practiceBPasses = 0;
  state.mainSongBlockIdx = 0;
  state.mainSongTotalBars = 39;
  state.songEndBeat = Infinity;

  const startActParam = Number(new URLSearchParams(window.location.search).get('act') || 0);
  if (debugLoop === 'ACT3_FULL') {
    state.flowStage = 'debug_act3';
    state.mainSongStartBar = 1;
    state.mainSongBlockIdx = ACT3_BLOCK_INDEX;
    state.mainSongTotalBars = 21;
    state.currentPhase = 3;
  } else if (debugLoop) {
    state.flowStage = 'debug_loop';
    state.mainSongStartBar = -1;
    state.currentPhase = (debugLoop === 'TRIO_RELAY' || debugLoop === 'TRIO_HALF' || debugLoop === 'QUAD_HALF')
      ? 3
      : (debugLoop === 'DUET_RELAY' ? 2 : 1);
  } else if (skipTutorial) {
    state.flowStage = 'transition_to_song';
    state.mainSongStartBar = 1;
    state.mainSongBlockIdx = startActParam === 3 ? ACT3_BLOCK_INDEX : 0;
    state.currentPhase = startActParam === 3 ? 3 : 1;
  } else {
    state.flowStage = 'practice_intro_a';
    state.mainSongStartBar = -1;
    state.currentPhase = 0;
  }

  state.playerHp = 100;
  state.rivalHp = 100;
  state.combo = 0;
  state.maxCombo = 0;
  state.momentum = skipTutorial ? 0.35 : 0.15;
  state.perfectCount = 0;
  state.goodCount = 0;
  state.missCount = 0;
  state.hitstop = 0;
  state.shakeMag = 0;
  state.lastBeatInt = -1;

  const { cx, cy, arenaR, baseSpread } = getStageMetrics();
  state.arenaOrbit = -0.18;
  state.targetArenaOrbit = -0.18;
  state.duelistSpread = baseSpread;
  state.targetSpread = baseSpread;
  state.rivalLateral = 0;
  state.rivalDepth = 0;
  state.cloneLKick = 0;
  state.cloneRKick = 0;
  state.playerLookTarget = rival;
  state.camZoom = 1.03;
  state.targetCamZoom = 1.0;
  state.camRoll = 0;
  state.targetCamRoll = 0;

  vfx.reset(cx, cy, arenaR);
  player.snapTo(cx - state.duelistSpread, cy + 14);
  rival.snapTo(cx + state.duelistSpread, cy - 14);
  cloneL.snapTo(rival.x, rival.y);
  cloneR.snapTo(rival.x, rival.y);
  cloneL.opacity = 0;
  cloneL.targetOpacity = 0;
  cloneR.opacity = 0;
  cloneR.targetOpacity = 0;
  player.pose = 'idle';
  rival.pose = 'idle';

  updatePhaseUI(state.currentPhase, false);
  updateCombatUI();
  syncPracticeSealsUI();

  ui.titleScreen.classList.add('hidden');
  ui.resultScreen.classList.add('hidden');
  ui.hud.classList.remove('hidden');
}

function showTitle() {
  state.screen = 'title';
  ui.hud.classList.add('hidden');
  ui.progressBar.classList.add('hidden');
  ui.resultScreen.classList.add('hidden');
  ui.titleScreen.classList.remove('hidden');
  initTitleStage();
}

function finishSong() {
  state.screen = 'result';
  ui.hud.classList.add('hidden');
  ui.progressBar.classList.add('hidden');

  const total = state.perfectCount + state.goodCount + state.missCount;
  const weighted = state.perfectCount * 1 + state.goodCount * 0.68;
  const acc = total > 0 ? Math.round((weighted / total) * 100) : 100;

  let rank = 'C';
  let title = '初闻回声';
  let sub = '记住唯一心法：闻芒两拍后落刃，再试一局会立刻顺手！';
  let stamp = '修';

  if (acc >= 96 && state.missCount === 0) {
    rank = '极';
    title = '万影归真';
    sub = '绯月三影轮唱之下寸心不乱，两拍回声尽入掌中！';
    stamp = '极';
  } else if (acc >= 88) {
    rank = 'S';
    title = '一闪破阵';
    sub = '闻芒两拍，万影皆在一念之中。';
    stamp = '斩';
  } else if (acc >= 75) {
    rank = 'A';
    title = '心手相应';
    sub = '渐入佳境！试着关掉底部回声尺，纯凭听觉迎战三影轮唱。';
    stamp = '合';
  } else if (acc >= 60) {
    rank = 'B';
    title = '渐明回声';
    sub = '单挑与接力已很稳，最后半拍三连只需顺着两拍滑珠按下即可。';
    stamp = '进';
  }

  ui.resultStamp.textContent = stamp;
  ui.resultTitle.textContent = title;
  ui.resultSub.textContent = sub;
  ui.statRank.textContent = rank;
  ui.statAcc.textContent = `${acc}%`;
  ui.statPerfect.textContent = String(state.perfectCount);
  ui.statGood.textContent = String(state.goodCount);
  ui.statMiss.textContent = String(state.missCount);
  ui.statMaxCombo.textContent = String(state.maxCombo);

  ui.resultScreen.classList.remove('hidden');
}

function updatePhaseUI(phaseId, showBigBanner = false) {
  state.currentPhase = phaseId;
  const info = PHASES.find((p) => p.id === phaseId) || PHASES[0];
  ui.actNum.textContent = info.num;
  ui.actTitle.textContent = info.title;

  if (showBigBanner && phaseId >= 1) {
    state.phaseBannerText = `${info.num} · ${info.title}`;
    state.phaseBannerFade = 1.9;
  }
}

function updateCombatUI() {
  ui.playerHp.style.width = `${Math.max(4, state.playerHp)}%`;
  ui.rivalHp.style.width = `${Math.max(0, state.rivalHp)}%`;
  ui.comboNum.textContent = String(state.combo);
  ui.comboWrap.classList.toggle('active', state.combo >= 2);
}

function showPhraseBanner(pattern, jp, hint, duration = 2.0) {
  if (!jp && !pattern) {
    ui.phraseBanner.classList.remove('show');
    return;
  }
  ui.phrasePattern.textContent = pattern || '';
  ui.phraseJp.textContent = jp || '';
  ui.phraseHint.textContent = hint || '';
  ui.phraseBanner.classList.add('show');
  state.bannerTimer = duration;
}

function syncClonePresence(targetCount) {
  if (targetCount === state.activeCloneCount) return;
  const prev = state.activeCloneCount;
  state.activeCloneCount = targetCount;

  if (targetCount >= 1 && prev < 1) {
    cloneL.snapTo(rival.x, rival.y);
    cloneL.targetOpacity = 0.92;
    vfx.spawnInkPool(rival.x, rival.y, 150, 0.95);
    vfx.spawnShockRing(rival.x, rival.y, 260, 'rgba(198, 132, 255, 0.8)', 8, 0.45);
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      vfx.field.spawnPetal(rival.x, rival.y, Math.cos(a) * (160 + Math.random() * 340), Math.sin(a) * (160 + Math.random() * 340), 'sakura');
    }
    vfx.spawnCalligraphy(rival.x, rival.y - 68, '影分身', '#e0b8ff', 1.12);
  }
  if (targetCount >= 2 && prev < 2) {
    cloneR.snapTo(rival.x, rival.y);
    cloneR.targetOpacity = 0.92;
    vfx.spawnInkPool(rival.x, rival.y, 175, 1.0);
    vfx.spawnShockRing(rival.x, rival.y, 320, 'rgba(160, 232, 255, 0.85)', 8, 0.48);
    for (let i = 0; i < 32; i++) {
      const a = Math.random() * Math.PI * 2;
      vfx.field.spawnPetal(rival.x, rival.y, Math.cos(a) * (180 + Math.random() * 380), Math.sin(a) * (180 + Math.random() * 380), i % 2 ? 'red_lily' : 'sakura');
    }
    vfx.spawnCalligraphy(state.width * 0.5, state.height * 0.36, '三影轮唱', '#ffffff', 1.2);
  }
  if (targetCount === 0 && prev > 0) {
    [cloneL, cloneR].forEach((cl) => {
      if (cl.opacity > 0.1) {
        for (let i = 0; i < 20; i++) {
          const a = Math.random() * Math.PI * 2;
          vfx.field.spawnPetal(cl.x, cl.y, (rival.x - cl.x) * 1.4 + Math.cos(a) * 120, (rival.y - cl.y) * 1.4 + Math.sin(a) * 120, 'white_lily');
        }
      }
      cl.targetOpacity = 0;
    });
  }
}

// ====== 按需生成下一乐段块（可为 1 / 2 / 3 小节！） ======
function generateNextBlock(startBar) {
  let block = null;

  if (state.flowStage === 'debug_loop') {
    const t = state.debugLoopType || 'TRIO_RELAY';
    const cloneCount = t === 'DUET_RELAY' ? 1 : ((t === 'TRIO_RELAY' || t === 'TRIO_HALF' || t === 'QUAD_HALF') ? 2 : 0);
    const phase = cloneCount === 2 ? 3 : (cloneCount === 1 ? 2 : 1);
    block = createBlock({ startBar, type: t, phase, cloneCount, showHint: true });
  } else if (state.flowStage === 'debug_act3') {
    if (startBar === 0) {
      block = createBlock({ startBar, type: 'INTRO', phase: 3, cloneCount: 2 });
    } else if (state.mainSongBlockIdx < MAIN_SONG_BLOCKS.length) {
      const spec = MAIN_SONG_BLOCKS[state.mainSongBlockIdx++];
      block = createBlock({ ...spec, startBar });
      if (state.mainSongBlockIdx === MAIN_SONG_BLOCKS.length) {
        state.songEndBeat = block.endBar * 4 - 0.5;
        state.flowStage = 'done';
      }
    }
  } else if (state.flowStage === 'practice_intro_a') {
    block = createBlock({ startBar, type: 'INTRO', phase: 0 });
    state.flowStage = 'practice_a';
  } else if (state.flowStage === 'practice_a') {
    block = createBlock({ startBar, type: 'IAI', phase: 0, practiceTag: 'A', showHint: true });
  } else if (state.flowStage === 'practice_intro_b') {
    block = createBlock({ startBar, type: 'PRACTICE_INTRO_B', phase: 0 });
    state.flowStage = 'practice_b';
  } else if (state.flowStage === 'practice_b') {
    block = createBlock({ startBar, type: 'DOUBLE', phase: 0, practiceTag: 'B', showHint: true });
  } else if (state.flowStage === 'transition_to_song') {
    block = createBlock({ startBar, type: 'TRANSITION', phase: 0 });
    const startActParam = Number(new URLSearchParams(window.location.search).get('act') || 0);
    state.mainSongStartBar = block.endBar;
    state.mainSongBlockIdx = startActParam === 3 ? ACT3_BLOCK_INDEX : 0;
    state.flowStage = 'main_song';
  } else if (state.flowStage === 'main_song') {
    if (state.mainSongBlockIdx < MAIN_SONG_BLOCKS.length) {
      const spec = MAIN_SONG_BLOCKS[state.mainSongBlockIdx++];
      block = createBlock({ ...spec, startBar });
      if (state.mainSongBlockIdx === MAIN_SONG_BLOCKS.length) {
        state.songEndBeat = block.endBar * 4 - 0.5;
        state.flowStage = 'done';
      }
    }
  }

  if (block) {
    state.blocks.push(block);
    block.cues.forEach((c) => state.cues.push(c));
    block.hits.forEach((h) => state.hits.push(h));
    state.nextBlockStartBar = block.endBar;
  }
  return block;
}

// ====== 音频精准前瞻调度 ======
function scheduleUpcomingAudio() {
  if (state.screen !== 'playing') return;
  const beatDur = getBeatDur();
  const lookaheadTime = audio.currentTime + 0.16;

  // 1. 按需生成未来的乐段块
  while (state.flowStage !== 'done') {
    const nextTime = state.songStartTime + state.nextBlockStartBar * 4 * beatDur;
    if (nextTime > lookaheadTime) break;
    const blk = generateNextBlock(state.nextBlockStartBar);
    if (!blk) break;
  }

  // 2. 逐小节调度和风伴奏
  while (state.scheduledBackingBar < state.nextBlockStartBar) {
    const barIdx = state.scheduledBackingBar;
    const barTime = state.songStartTime + barIdx * 4 * beatDur;
    if (barTime > lookaheadTime) break;

    state.scheduledBackingBar++;
    const blk = findBlockAtBar(barIdx);
    if (!blk) continue;

    const backingIndex = blk.phase >= 1 && state.mainSongStartBar >= 0
      ? Math.max(0, barIdx - state.mainSongStartBar)
      : barIdx;

    const isHalfCanon = blk.type === 'TRIO_HALF' || blk.type === 'QUAD_HALF';
    const isIaiSilentBar = (blk.type === 'IAI') || (blk.type === 'TRIO_RELAY' && barIdx === blk.startBar + 2);
    const effectivePhase = state.minimalBacking ? 0 : blk.phase;

    audio.scheduleBarBacking(barTime, beatDur, backingIndex, effectivePhase, state.momentum, {
      isSilentBar: isIaiSilentBar,
      isTransitionFill: blk.isTransitionFill,
      isOutro: blk.isOutro,
      isCloneCanonBar: !state.minimalBacking && isHalfCanon,
    });
  }

  // 3. 调度全部「两拍回声」报刀提示音
  while (state.scheduledCueIdx < state.cues.length) {
    const cue = state.cues[state.scheduledCueIdx];
    const cueTime = state.songStartTime + cue.beat * beatDur;
    if (cueTime > lookaheadTime) break;

    state.scheduledCueIdx++;
    if (cue.kind === 'echo_iai') {
      audio.playEchoIaiCue(cueTime, cue.isFinale);
    } else if (cue.kind === 'echo_strike') {
      audio.playCueCloneVoice(cueTime, cue.voice);
    } else if (cue.kind === 'duck') {
      audio.duckMusic(cueTime, cue.durationBeats * beatDur, 250, 0.08);
    }
  }
}

// ====== 视觉舞台时间线 ======
function processVisualTimeline(curBeat) {
  const { cx, cy, baseSpread } = getStageMetrics();
  const barIdx = Math.floor(curBeat / 4);
  const blk = findBlockAtBar(barIdx);

  if (blk && blk.startBar !== state.activeBlockStartBar) {
    state.activeBlockStartBar = blk.startBar;

    if (blk.phase !== state.currentPhase) {
      updatePhaseUI(blk.phase, true);
      vfx.spawnShockRing(cx, cy, 420, 'rgba(255, 224, 210, 0.72)', 10, 0.55);
      vfx.field.spawnStoneDebris(cx, cy, 24, 520);
      vfx.addArenaSpin(1.6);
      state.camZoom = 1.1;
    }

    syncClonePresence(blk.cloneCount || 0);
    syncPracticeSealsUI();

    if (blk.banner.jp && (blk.phase === 0 || blk.isTransitionFill || blk.isFinale || blk.banner.hint)) {
      showPhraseBanner(blk.banner.pattern, blk.banner.jp, blk.banner.hint, blk.lengthBars >= 2 ? 2.6 : 1.95);
    }

    if (blk.phase === 0) {
      state.targetCamZoom = 1.0;
      state.targetCamRoll = 0;
      state.targetSpread = baseSpread;
    } else if (blk.phase === 1) {
      state.targetCamZoom = blk.type === 'IAI' ? 1.07 : 1.02;
      state.targetCamRoll = 0;
      state.targetSpread = baseSpread * 1.04;
    } else if (blk.phase === 2) {
      state.targetArenaOrbit += (barIdx % 2 === 0 ? 0.42 : -0.36);
      state.targetCamZoom = blk.type === 'IAI' ? 1.12 : 1.05;
      state.targetCamRoll = (barIdx % 2 === 0 ? 0.04 : -0.04);
      state.targetSpread = baseSpread * 1.08;
    } else {
      state.targetArenaOrbit += (barIdx % 2 === 0 ? 0.62 : -0.55);
      state.targetCamZoom = blk.isFinale ? 1.2 : (blk.cloneCount >= 2 ? 1.0 : 1.06);
      state.targetCamRoll = (barIdx % 2 === 0 ? 0.05 : -0.05);
      state.targetSpread = blk.cloneCount >= 1 ? baseSpread * 1.14 : baseSpread * 1.05;
    }
  }

  // 处理每一个报刀寒芒视觉表现（与 2 拍回声尺左端 ◈ 精准同步！）
  while (state.visualCueIdx < state.cues.length && curBeat >= state.cues[state.visualCueIdx].beat) {
    const cue = state.cues[state.visualCueIdx++];
    const actor = actors[cue.actor || 'rival'] || rival;
    const p = cue.phase || 0;

    if (cue.kind === 'step_prep') {
      actor.leaveAfterimage();
      actor.setPose('stepBack', 0.5);
      state.rivalDepth = 36;
      vfx.spawnShockRing(actor.x, actor.y, 90, 'rgba(220, 215, 208, 0.55)', 4, 0.28);
      vfx.field.spawnStoneDebris(actor.x, actor.y, 8, 260);
    } else if (cue.kind === 'echo_iai') {
      state.railCuePulses.push({ color: cue.color, life: 0.36, maxLife: 0.36 });
      actor.leaveAfterimage();
      actor.setPose('iaiSheath', 1.8);
      actor.flashWhite = 0.45;
      state.rivalDepth = 66;
      vfx.spawnInkPool(actor.x, actor.y, 120 + p * 16, 1.0);
      const hilt = actor.getHiltPos();
      vfx.spawnBladeGleam(hilt.x, hilt.y, actor.facing + Math.PI * 0.5, '#ffffff', cue.color, 1.48);
      vfx.spawnShockRing(actor.x, actor.y, 130, cue.color, 3.5, 0.32);
    } else if (cue.kind === 'echo_strike') {
      state.railCuePulses.push({ color: cue.color, life: 0.34, maxLife: 0.34 });
      const side = (Math.round(cue.beat * 2) % 2 === 0) ? -1 : 1;
      actor.leaveAfterimage();
      actor.flashWhite = 0.4;
      actor.setPose(side < 0 ? 'sidestepL' : 'sidestepR', 0.4);
      if (cue.actor === 'rival') {
        state.rivalLateral = side * (62 + p * 10);
        state.rivalDepth = 16;
      }
      vfx.spawnInkWhip(actor.x, actor.y, 76, actor.facing + side * 0.2, actor.facing + side * 2.0, 0.3);
      vfx.spawnShockRing(actor.x, actor.y, 110, cue.color, 4, 0.28);
      const tip = actor.getBladeTip(0.75);
      vfx.spawnBladeGleam(tip.x, tip.y, actor.swordAngle, '#ffffff', cue.color, 1.25 + p * 0.1);
    }
  }
}

function evaluatePracticeProgress(hit) {
  const blk = hit.blockRef;
  if (!blk || !blk.practiceTag || blk.practiceCounted) return;
  if (!blk.hits.every((h) => h.judged)) return;

  const success = blk.hits.every((h) => h.result === 'perfect' || h.result === 'good');
  blk.practiceCounted = true;
  const cx = state.width * 0.5;
  const cy = state.height * 0.42;

  if (blk.practiceTag === 'A' && state.flowStage === 'practice_a') {
    if (success) {
      state.practiceAPasses = Math.min(2, state.practiceAPasses + 1);
      syncPracticeSealsUI();
      if (state.practiceAPasses >= 2) {
        state.flowStage = 'practice_intro_b';
        audio.playChime(audio.currentTime + 0.05, false);
        vfx.spawnCalligraphy(cx, cy, '一式习成', '#f5cd79', 1.15);
      }
    }
  } else if (blk.practiceTag === 'B' && state.flowStage === 'practice_b') {
    if (success) {
      state.practiceBPasses = Math.min(2, state.practiceBPasses + 1);
      syncPracticeSealsUI();
      if (state.practiceBPasses >= 2) {
        state.flowStage = 'transition_to_song';
        audio.playChime(audio.currentTime + 0.05, true);
        vfx.spawnCalligraphy(cx, cy, '正曲开幕', '#ffffff', 1.22);
      }
    } else if (blk.hits.some((h) => h.result === 'perfect' || h.result === 'good')) {
      vfx.spawnCalligraphy(cx, cy + 28, '需连破两刀', '#ffb3ba', 0.8);
    }
  }
}

// ====== 玩家接招判定 ======
function resolveHit(hit, quality) {
  hit.judged = true;
  hit.result = quality;
  const attacker = actors[hit.actor || 'rival'] || rival;
  const cx = (player.x + attacker.x) * 0.5;
  const cy = (player.y + attacker.y) * 0.5;
  const { cx: arenaCx, cy: arenaCy } = getStageMetrics();
  const phase = hit.phase;
  const isPracticeHit = Boolean(hit.practiceTag);

  state.playerLookTarget = attacker;
  if (hit.actor === 'cloneL') state.cloneLKick = 70;
  else if (hit.actor === 'cloneR') state.cloneRKick = 70;
  else {
    state.rivalDepth = 50;
    state.rivalLateral = (hit.slashDir || 1) * 30;
  }

  if (quality === 'perfect' || quality === 'good') {
    const isPerfect = quality === 'perfect';
    state.railHitPulses.push({ color: isPerfect ? '#ffffff' : hit.color, life: 0.3, maxLife: 0.3 });

    if (!isPracticeHit) {
      if (isPerfect) state.perfectCount++;
      else state.goodCount++;
      state.combo++;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      state.momentum = Math.min(1, state.momentum + (isPerfect ? 0.1 : 0.04));
      const dmg = hit.isFinale ? 100 : (hit.style === 'iai' ? 2.4 : 1.25);
      state.rivalHp = Math.max(0, state.rivalHp - dmg);
    }

    const audioStyle = hit.style === 'finale' ? 'finale' : (hit.style === 'iai' ? 'silent' : 'aabb');
    audio.playParry(quality, audioStyle);

    player.facing = Math.atan2(attacker.y - player.y, attacker.x - player.x);
    player.leaveAfterimage('rgba(240, 250, 255, 0.72)');
    attacker.leaveAfterimage(hit.actor === 'cloneL' ? 'rgba(170, 90, 255, 0.75)' : 'rgba(12, 10, 16, 0.85)');

    attacker.x = player.x + Math.cos(player.facing) * 52;
    attacker.y = player.y + Math.sin(player.facing) * 52;
    player.setPose('parry', 0.2, hit.slashDir || 1);
    attacker.setPose('slash', 0.22, -(hit.slashDir || 1));
    player.flashWhite = isPerfect ? 1.0 : 0.45;
    attacker.flashWhite = isPerfect ? 0.9 : 0.4;

    const orbitKick = (phase >= 3 ? 0.34 : (phase === 2 ? 0.26 : 0.14)) * (hit.slashDir >= 0 ? 1 : -1);
    state.targetArenaOrbit += orbitKick;
    vfx.addArenaSpin(isPerfect ? (0.85 + phase * 0.42) : 0.35);

    const clashAngle = player.facing;
    const sweepAngle = clashAngle + (hit.slashDir || 1) * 0.4;
    const isHeavy = hit.style === 'iai' || hit.style === 'finale';

    if (isPerfect || isHeavy) {
      vfx.spawnFloorCrack(cx, cy, arenaCx, arenaCy, isHeavy ? 1.2 : 0.8);
      vfx.field.spawnStoneDebris(cx, cy, isHeavy ? 18 : 9, isHeavy ? 520 : 340);
    }

    vfx.field.spawnBladeSparks(cx, cy, clashAngle + Math.PI * 0.5, isPerfect ? 30 : 14, hit.color, isHeavy ? 820 : 580);
    vfx.field.spawnBladeSparks(cx, cy, clashAngle - Math.PI * 0.5, isPerfect ? 18 : 8, '#ffffff', 620);

    if (phase >= 1) {
      const petalBurst = phase >= 3 ? 22 : (isHeavy ? 16 : 8);
      for (let i = 0; i < petalBurst; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 180 + Math.random() * 440;
        const pKind = phase >= 3
          ? (i % 3 === 0 ? 'white_lily' : (i % 3 === 1 ? 'red_lily' : 'sakura'))
          : 'sakura';
        vfx.field.spawnPetal(cx, cy, Math.cos(a) * sp, Math.sin(a) * sp, pKind);
      }
    }

    if (hit.style === 'finale') {
      vfx.spawnCutLine(cx, cy, -0.22, 'finale', 0.85);
      vfx.spawnCutLine(cx, cy, 0.25, 'crimson_white', 0.65);
      vfx.spawnFlashBloom(cx, cy, Math.min(state.width, state.height) * 0.52, 'white');
      vfx.spawnSlash({
        x: cx, y: cy, radius: 148,
        startAngle: sweepAngle - 2.4, endAngle: sweepAngle + 2.1,
        color: '#ffffff', accent: '#ffb8d4', thickness: 50, life: 0.48,
      });
      vfx.triggerImpact(0.12, 'finale');
      vfx.spawnCalligraphy(cx, cy - 86, isPerfect ? '万影归真' : '一闪', '#ffffff', 1.4);
      state.hitstop = 0.095;
      state.shakeMag = 26;
      state.camZoom = 1.3;
    } else if (hit.style === 'iai') {
      vfx.spawnCutLine(cx, cy, clashAngle - 0.18, 'crimson_white', 0.42);
      vfx.spawnSlash({
        x: cx, y: cy, radius: 122 + phase * 12,
        startAngle: sweepAngle - 2.1, endAngle: sweepAngle + 1.8,
        color: '#ffffff', accent: '#ff5270', thickness: 38, life: 0.36,
      });
      vfx.spawnShockRing(cx, cy, 320, 'rgba(255, 224, 232, 0.85)', 9, 0.4);
      if (phase >= 2 && isPerfect) {
        vfx.spawnFlashBloom(cx, cy, Math.min(state.width, state.height) * 0.38, 'crimson');
      }
      vfx.triggerImpact(isPerfect ? 0.068 : 0.036, 'clash');
      vfx.spawnCalligraphy(cx, cy - 72, isPerfect ? '一闪' : '格挡', isPerfect ? '#fff5cc' : '#b2e4ff', isPerfect ? 1.2 : 0.92);
      state.hitstop = isPerfect ? 0.052 : 0.022;
      state.shakeMag = isPerfect ? 18 : 9;
      state.camZoom = isPerfect ? 1.16 : 1.06;
    } else {
      vfx.spawnSlash({
        x: cx, y: cy, radius: 98 + phase * 14,
        startAngle: sweepAngle - 1.85, endAngle: sweepAngle + 1.55,
        color: '#ffffff',
        accent: hit.color,
        thickness: (isPerfect ? 32 : 22) + phase * 4,
        life: 0.32,
      });
      vfx.spawnShockRing(cx, cy, 185 + phase * 36, 'rgba(255, 236, 240, 0.72)', 6, 0.32);

      if (isPerfect && phase >= 2) {
        vfx.spawnCutLine(cx, cy, clashAngle + (hit.slashDir || 1) * 0.25, phase >= 3 ? 'crimson_white' : 'white', 0.22);
      }
      if (isPerfect && phase >= 3 && hit.actor === 'cloneR') {
        vfx.spawnFlashBloom(cx, cy, Math.min(state.width, state.height) * 0.34, 'white');
      }
      if (isPerfect) {
        vfx.triggerImpact(hit.style === 'half' ? 0.024 : (0.035 + phase * 0.01), 'clash');
      }

      const label = isPerfect ? (hit.actor !== 'rival' ? '破影' : '弹反') : '格挡';
      vfx.spawnCalligraphy(cx, cy - 58, label, isPerfect ? '#ffffff' : '#cfe2f0', isPerfect ? (1.0 + phase * 0.05) : 0.82);
      state.hitstop = isPerfect ? (hit.style === 'half' ? 0.016 : 0.026 + phase * 0.007) : 0;
      state.shakeMag = (isPerfect ? 9 : 4.5) + phase * 2.2;
      state.camZoom = state.targetCamZoom + (isPerfect ? 0.055 + phase * 0.015 : 0.02);
    }
  } else {
    state.railHitPulses.push({ color: '#ff4b5c', life: 0.28, maxLife: 0.28 });
    if (!isPracticeHit) {
      state.missCount++;
      state.combo = 0;
      state.momentum = Math.max(0.06, state.momentum - 0.2);
      state.playerHp = Math.max(6, state.playerHp - (hit.style === 'iai' ? 10 : 5.5));
    }

    audio.playMiss();
    attacker.setPose('slash', 0.25, 1);
    player.setPose('stagger', 0.28);
    vfx.triggerImpact(0.05, 'miss');
    vfx.spawnSlash({
      x: player.x, y: player.y, radius: 86,
      startAngle: -1.6, endAngle: 1.5,
      color: '#ffdfe3', accent: '#e62238', thickness: 28, life: 0.28,
    });
    vfx.spawnCalligraphy(player.x, player.y - 60, isPracticeHit ? '再试' : '失势', '#ff7082', 0.88);
    state.shakeMag = isPracticeHit ? 8 : 14;
  }

  evaluatePracticeProgress(hit);
  updateCombatUI();
}

function handleTap() {
  if (state.screen !== 'playing') return;
  const curBeat = getCurrentBeat();
  const beatDur = getBeatDur();

  let best = null;
  let bestDelta = Infinity;
  for (const h of state.hits) {
    if (h.judged) continue;
    const deltaMs = (curBeat - h.beat) * beatDur * 1000;
    if (Math.abs(deltaMs) <= 190 && Math.abs(deltaMs) < Math.abs(bestDelta)) {
      best = h;
      bestDelta = deltaMs;
    }
  }

  if (best) {
    const absMs = Math.abs(bestDelta);
    const rounded = Math.round(bestDelta);
    if (ui.debugDelta) {
      ui.debugDelta.textContent = absMs <= 18
        ? `准 ${rounded >= 0 ? '+' : ''}${rounded}ms`
        : (rounded < 0 ? `早 ${rounded}ms` : `晚 +${rounded}ms`);
    }
    if (absMs <= 86) resolveHit(best, 'perfect');
    else if (absMs <= 176) resolveHit(best, 'good');
    else resolveHit(best, 'miss');
    return;
  }

  audio.playGhostSwing();
  player.setPose('slash', 0.14, 1);
}

function sweepMissedHits(curBeat) {
  const beatDur = getBeatDur();
  const lateBeats = 0.19 / beatDur;
  for (const h of state.hits) {
    if (h.judged) continue;
    if (state.autoPlay && curBeat >= h.beat) {
      if (ui.debugDelta) ui.debugDelta.textContent = '自动 +0ms';
      resolveHit(h, 'perfect');
      continue;
    }
    if (curBeat > h.beat + lateBeats) {
      if (ui.debugDelta) ui.debugDelta.textContent = '漏拍';
      resolveHit(h, 'miss');
    }
  }
}

// ====== 核心创新：唯一统一的「两拍匀速回声尺」 ======
// 无论单人居合、双斩、二影接力、三影六连还是半拍三连——
// 只要任意武士报刀 ◈，左端菱形立刻诞生一颗对应颜色的刀芒光珠，以 100% 恒定速度走过正好 2 拍，抵达右端判定环 ◎ 的瞬间即落刃！
function drawEchoRail(curBeat) {
  if (!state.showGuideRing || state.screen !== 'playing') return;
  const cx = state.width * 0.5;
  const cy = state.height - 54;
  const railW = state.width < 460 ? 210 : 280;
  const leftX = -railW * 0.5;
  const rightX = railW * 0.5;

  ctx.save();
  ctx.translate(cx, cy);

  // 1. 极简水平回声轨道 + 中点（+1 拍）微刻痕
  const railGrad = ctx.createLinearGradient(leftX, 0, rightX, 0);
  railGrad.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
  railGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.24)');
  railGrad.addColorStop(1, 'rgba(255, 255, 255, 0.45)');
  ctx.strokeStyle = railGrad;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(leftX + 10, 0);
  ctx.lineTo(rightX - 18, 0);
  ctx.stroke();

  // 中点刻度（正好代表「隔 1 拍」）
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(0, 6);
  ctx.stroke();

  // 2. 左端：报刀源头菱形 ◈（每次报刀向外泛起同色波纹）
  for (const cp of state.railCuePulses) {
    const u = 1 - cp.life / cp.maxLife;
    ctx.save();
    ctx.translate(leftX, 0);
    ctx.rotate(Math.PI / 4);
    const sz = 8 + u * 16;
    ctx.strokeStyle = cp.color;
    ctx.globalAlpha = (1 - u) * 0.85;
    ctx.lineWidth = 2;
    ctx.strokeRect(-sz * 0.5, -sz * 0.5, sz, sz);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(leftX, 0);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = 'rgba(255, 232, 180, 0.65)';
  ctx.fillStyle = 'rgba(18, 16, 24, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.fillRect(-5.5, -5.5, 11, 11);
  ctx.strokeRect(-5.5, -5.5, 11, 11);
  ctx.restore();

  // 3. 右端：落刃判定圆环 ◎
  const ringR = 17;
  for (const hp of state.railHitPulses) {
    const u = 1 - hp.life / hp.maxLife;
    ctx.strokeStyle = hp.color;
    ctx.globalAlpha = (1 - u) * 0.85;
    ctx.lineWidth = 3 * (1 - u * 0.5);
    ctx.beginPath();
    ctx.arc(rightX, 0, ringR + u * 24, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 + state.beatPulse * 0.24})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(rightX, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  // 极简微字标注（仅两字：左「闻芒」右「落刃」，克制不抢镜）
  ctx.font = '500 10px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(244, 239, 230, 0.42)';
  ctx.fillText('闻芒', leftX, 24);
  ctx.fillText('落刃', rightX, 26);

  // 4. 沿轨道匀速滑行的两拍回声光珠（100% 恒速，多声部一目了然！）
  for (const h of state.hits) {
    if (h.judged) continue;
    const elapsed = curBeat - h.cueBeat;
    if (elapsed < -0.02 || elapsed > ECHO_DELAY + 0.16) continue;

    const u = Math.max(0, Math.min(1.06, elapsed / ECHO_DELAY));
    const px = leftX + (rightX - leftX) * u;
    const tailLen = Math.min(px - leftX, 28);

    ctx.save();
    // 拖尾微光
    const tGrad = ctx.createLinearGradient(px - tailLen, 0, px, 0);
    tGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    tGrad.addColorStop(1, h.color);
    ctx.strokeStyle = tGrad;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px - tailLen, 0);
    ctx.lineTo(px, 0);
    ctx.stroke();

    // 刀芒光珠主体（逼近 ◎ 时骤然亮白放大提示！）
    const nearHit = u > 0.78 ? (u - 0.78) / 0.22 : 0;
    const r = 6 + nearHit * 3.5;
    ctx.shadowColor = h.color;
    ctx.shadowBlur = 14 + nearHit * 10;
    ctx.fillStyle = h.color;
    ctx.beginPath();
    ctx.arc(px, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, 0, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

// ====== 主循环 ======
function loop(now) {
  requestAnimationFrame(loop);

  const rawDt = Math.min(0.05, Math.max(0.001, (now - state.lastFrameTime) / 1000));
  state.lastFrameTime = now;
  state.elapsed += rawDt;

  let curBeat = 0;
  let isSilentMoment = false;
  const activeLunges = {};

  if (state.screen === 'playing') {
    scheduleUpcomingAudio();
    curBeat = getCurrentBeat();

    if (curBeat >= 0) {
      const beatInt = Math.floor(curBeat);
      if (beatInt !== state.lastBeatInt) {
        state.lastBeatInt = beatInt;
        state.beatPulse = 1.0;
      }
      processVisualTimeline(curBeat);
      sweepMissedHits(curBeat);

      // 检测是否处于任意居合的「静默中拍」（cueBeat + 0.25 .. cueBeat + 1.85）
      for (const h of state.hits) {
        if (!h.judged && (h.style === 'iai' || h.style === 'finale')) {
          if (curBeat >= h.cueBeat + 0.2 && curBeat < h.beat - 0.12) {
            isSilentMoment = true;
          }
        }
        if (h.judged) continue;
        const lead = h.style === 'half' ? 0.36 : 0.44;
        if (curBeat >= h.beat - lead && curBeat <= h.beat + 0.08) {
          const id = h.actor || 'rival';
          if (!activeLunges[id]) activeLunges[id] = h;
        }
      }

      if (state.mainSongStartBar >= 0 && state.flowStage !== 'debug_loop') {
        const startBeat = state.mainSongStartBar * 4;
        const totalBeats = state.mainSongTotalBars * 4;
        const pct = Math.max(0, Math.min(100, ((curBeat - startBeat) / totalBeats) * 100));
        ui.progressFill.style.width = `${pct}%`;
      }

      if (curBeat >= state.songEndBeat) {
        finishSong();
      }
    }
  } else if (state.screen === 'title') {
    state.beatPulse = Math.max(0, Math.sin(state.elapsed * 1.9) * 0.28);
    state.titleGlintTimer -= rawDt;
    if (state.titleGlintTimer <= 0) {
      state.titleGlintTimer = 2.6 + Math.random() * 1.8;
      const onRival = Math.random() < 0.55;
      const pos = onRival ? rival.getHiltPos() : player.getBladeTip(0.6);
      vfx.spawnBladeGleam(
        pos.x, pos.y,
        onRival ? rival.facing + Math.PI * 0.5 : player.swordAngle,
        '#ffffff',
        onRival ? '#ff4b5c' : '#6be0ff',
        1.2
      );
      if (onRival) vfx.spawnInkPool(rival.x, rival.y, 88, 1.1);
    }
  }

  let visDt = rawDt;
  if (state.hitstop > 0) {
    state.hitstop = Math.max(0, state.hitstop - rawDt);
    visDt = rawDt * 0.05;
  }

  state.beatPulse = Math.max(0, state.beatPulse - rawDt * 4.2);
  for (let i = state.railCuePulses.length - 1; i >= 0; i--) {
    state.railCuePulses[i].life -= rawDt;
    if (state.railCuePulses[i].life <= 0) state.railCuePulses.splice(i, 1);
  }
  for (let i = state.railHitPulses.length - 1; i >= 0; i--) {
    state.railHitPulses[i].life -= rawDt;
    if (state.railHitPulses[i].life <= 0) state.railHitPulses.splice(i, 1);
  }

  state.shakeMag *= Math.pow(0.0008, rawDt);
  state.camZoom += (state.targetCamZoom - state.camZoom) * Math.min(1, visDt * 6.5);
  state.camRoll += (state.targetCamRoll - state.camRoll) * Math.min(1, visDt * 4.2);
  state.arenaOrbit += (state.targetArenaOrbit - state.arenaOrbit) * Math.min(1, visDt * 3.8);
  state.duelistSpread += (state.targetSpread - state.duelistSpread) * Math.min(1, visDt * 4.8);
  state.rivalLateral *= Math.pow(0.04, visDt);
  state.rivalDepth *= Math.pow(0.06, visDt);
  state.cloneLKick *= Math.pow(0.04, visDt);
  state.cloneRKick *= Math.pow(0.04, visDt);

  if (state.bannerTimer > 0) {
    state.bannerTimer -= rawDt;
    if (state.bannerTimer <= 0) ui.phraseBanner.classList.remove('show');
  }
  if (state.phaseBannerFade > 0) {
    state.phaseBannerFade = Math.max(0, state.phaseBannerFade - rawDt);
  }

  const { isNarrow, cx, cy, arenaR } = getStageMetrics();
  const phase = state.currentPhase;

  const instability = state.screen === 'playing'
    ? (phase === 0 ? 0 : (phase === 1 ? 0.2 : (phase === 2 ? 0.56 : 0.92))) * (isSilentMoment ? 0.12 : 1)
    : 0.08;

  const liveRoll = state.camRoll + Math.sin(state.elapsed * 1.8) * 0.036 * instability;
  const liveZoom = state.camZoom + state.beatPulse * 0.025 * (0.25 + instability);
  const driftX = Math.sin(state.elapsed * 1.35) * 14 * instability;
  const driftY = Math.cos(state.elapsed * 1.65) * 10 * instability;

  const continuousOrbit = state.screen === 'playing' && phase >= 2
    ? state.elapsed * (phase >= 3 ? 0.34 : 0.16)
    : 0;
  const orbitAngle = state.arenaOrbit + continuousOrbit + Math.sin(state.elapsed * 0.55) * 0.05;
  const cosO = Math.cos(orbitAngle);
  const sinO = Math.sin(orbitAngle);

  const inSurround = state.screen === 'playing' && state.activeCloneCount >= 1;
  const pBaseX = inSurround ? cx - cosO * 34 : cx - cosO * state.duelistSpread;
  const pBaseY = inSurround ? cy - sinO * 22 : cy - sinO * state.duelistSpread * 0.64;

  const surroundR = isNarrow ? Math.max(120, state.width * 0.33) : Math.min(238, state.width * 0.24);
  const rBaseX = inSurround ? cx + cosO * surroundR : cx + cosO * state.duelistSpread;
  const rBaseY = inSurround ? cy + sinO * surroundR * 0.72 : cy + sinO * state.duelistSpread * 0.64;

  const angL = orbitAngle + 2.15;
  const angR = orbitAngle - 2.15;
  const cLBaseX = cx + Math.cos(angL) * (surroundR + state.cloneLKick);
  const cLBaseY = cy + Math.sin(angL) * (surroundR + state.cloneLKick) * 0.72;
  const cRBaseX = cx + Math.cos(angR) * (surroundR + state.cloneRKick);
  const cRBaseY = cy + Math.sin(angR) * (surroundR + state.cloneRKick) * 0.72;

  player.targetX = pBaseX;
  player.targetY = pBaseY;

  const applyLungeOrIdle = (unit, id, baseX, baseY, extraX = 0, extraY = 0) => {
    const h = activeLunges[id];
    if (h) {
      const lead = h.style === 'half' ? 0.36 : 0.44;
      const p = Math.max(0, Math.min(1, (curBeat - (h.beat - lead)) / lead));
      const dash = Math.pow(p, 1.8);
      const dx = pBaseX - baseX;
      const dy = pBaseY - baseY;
      const dist = Math.hypot(dx, dy) || 1;
      const stopX = pBaseX - (dx / dist) * 54;
      const stopY = pBaseY - (dy / dist) * 54;
      const perpX = -dy / dist;
      const perpY = dx / dist;
      const curve = (h.slashDir || 0) * Math.sin(p * Math.PI) * 48;
      unit.targetX = baseX + (stopX - baseX) * dash + perpX * curve;
      unit.targetY = baseY + (stopY - baseY) * dash + perpY * curve;
      if (unit.pose !== 'lunge') unit.setPose('lunge', 0.28);
      return 32;
    }
    unit.targetX = baseX + extraX;
    unit.targetY = baseY + extraY;
    return 14;
  };

  const perpX = -sinO;
  const perpY = cosO * 0.64;
  const rivalSpd = applyLungeOrIdle(rival, 'rival', rBaseX, rBaseY, cosO * state.rivalDepth + perpX * state.rivalLateral, sinO * state.rivalDepth * 0.64 + perpY * state.rivalLateral);
  const cloneLSpd = applyLungeOrIdle(cloneL, 'cloneL', cLBaseX, cLBaseY);
  const cloneRSpd = applyLungeOrIdle(cloneR, 'cloneR', cRBaseX, cRBaseY);

  const windLevel = state.screen === 'title' ? 0.95 : (phase === 0 ? 0.25 : (phase === 1 ? 0.55 : (phase === 2 ? 0.95 : 1.5)));
  const lookUnit = (state.playerLookTarget && state.playerLookTarget.opacity > 0.2) ? state.playerLookTarget : rival;
  player.update(visDt, state.elapsed, windLevel, lookUnit, 16);
  rival.update(visDt, state.elapsed, windLevel, player, rivalSpd);
  cloneL.update(visDt, state.elapsed, windLevel, player, cloneLSpd);
  cloneR.update(visDt, state.elapsed, windLevel, player, cloneRSpd);
  vfx.update(visDt, cx, cy, arenaR, phase, state.beatPulse, isSilentMoment);

  // ====== 渲染 ======
  vfx.drawBackdrop(ctx, state.width, state.height, cx, cy, phase, state.beatPulse);

  const shakeX = (Math.random() - 0.5) * state.shakeMag * 2;
  const shakeY = (Math.random() - 0.5) * state.shakeMag * 2;

  ctx.save();
  ctx.translate(cx + shakeX + driftX, cy + shakeY + driftY);
  ctx.rotate(liveRoll);
  ctx.scale(liveZoom, liveZoom);
  ctx.translate(-cx, -cy);

  vfx.drawArena(ctx, cx, cy, arenaR, phase, state.beatPulse);
  vfx.field.drawPetals(ctx);

  if (state.screen === 'playing') {
    vfx.drawAttackTelegraph(ctx, state.hits, curBeat, actors, player, phase);
  }

  const drawList = [player, rival, cloneL, cloneR].sort((a, b) => a.y - b.y);
  for (const unit of drawList) {
    unit.draw(ctx, state.beatPulse);
  }

  vfx.drawCombatFX(ctx);
  ctx.restore();

  vfx.drawPostFX(ctx, state.width, state.height);

  if (isSilentMoment) {
    const vig = ctx.createRadialGradient(cx, cy, arenaR * 0.45, cx, cy, Math.max(state.width, state.height) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4, 4, 8, 0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, state.width, state.height);
  }

  if (state.phaseBannerFade > 0 && state.screen === 'playing') {
    const a = Math.min(1, state.phaseBannerFade * 0.9) * Math.min(1, (1.9 - state.phaseBannerFade) * 3.8);
    ctx.save();
    ctx.globalAlpha = a * 0.9;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.92)';
    ctx.shadowBlur = 22;
    const fontSize = Math.min(36, Math.max(22, Math.round(state.width * 0.055)));
    ctx.font = `700 ${fontSize}px "Songti SC", "Noto Serif SC", serif`;
    ctx.fillText(state.phaseBannerText, cx, state.height * 0.23);
    ctx.restore();
  }

  drawEchoRail(curBeat);
}

requestAnimationFrame(loop);

// ====== 输入与控制台 ======
function toggleDebugDock(open) {
  state.debugOpen = open;
  ui.debugDock.classList.toggle('hidden', !open);
  ui.btnDebugHud.classList.toggle('active', open);
}

function syncDebugButtons() {
  ui.debugPatternBtns.querySelectorAll('.dbg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.loop === (state.debugLoopType || 'TRIO_RELAY'));
  });
  ui.debugSpeedBtns.querySelectorAll('.dbg-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.speed) === state.speedScale);
  });
  ui.btnDbgAutoplay.textContent = `自动示范: ${state.autoPlay ? '开' : '关'}`;
  ui.btnDbgAutoplay.classList.toggle('active', state.autoPlay);
  ui.btnDbgBacking.textContent = `伴奏: ${state.minimalBacking ? '纯鼓与提示' : '全配乐'}`;
  ui.btnDbgBacking.classList.toggle('active', state.minimalBacking);
}

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'Enter') {
    if (state.screen === 'playing') {
      e.preventDefault();
      handleTap();
    } else if (state.screen === 'title' && e.code === 'Enter') {
      e.preventDefault();
      startGame(false, null);
    }
  } else if (e.code === 'KeyD') {
    toggleDebugDock(!state.debugOpen);
    syncDebugButtons();
  } else if (e.code === 'KeyR' && state.screen === 'playing') {
    startGame(state.skipTutorial, state.debugLoopType);
  } else if (e.code === 'Escape') {
    if (!ui.settingsPopover.classList.contains('hidden')) {
      ui.settingsPopover.classList.add('hidden');
    } else if (state.screen !== 'title') {
      toggleDebugDock(false);
      showTitle();
    }
  }
});

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  if (state.screen === 'playing') {
    handleTap();
  }
});

ui.btnStartFull.addEventListener('click', () => {
  toggleDebugDock(false);
  startGame(false, null);
});
ui.btnStartSong.addEventListener('click', () => {
  toggleDebugDock(false);
  startGame(true, null);
});
ui.btnOpenDebug.addEventListener('click', () => {
  toggleDebugDock(true);
  state.debugLoopType = 'TRIO_RELAY';
  syncDebugButtons();
  startGame(true, 'TRIO_RELAY');
});
ui.btnDebugHud.addEventListener('click', () => {
  toggleDebugDock(!state.debugOpen);
  syncDebugButtons();
});
ui.btnCloseDebug.addEventListener('click', () => toggleDebugDock(false));

ui.debugPatternBtns.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-loop]');
  if (!btn) return;
  const loopType = btn.dataset.loop;
  state.debugLoopType = loopType;
  syncDebugButtons();
  startGame(true, loopType);
});

ui.debugSpeedBtns.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-speed]');
  if (!btn) return;
  state.speedScale = Number(btn.dataset.speed);
  syncDebugButtons();
  if (state.screen === 'playing') {
    startGame(state.skipTutorial, state.debugLoopType);
  }
});

ui.btnDbgAutoplay.addEventListener('click', () => {
  state.autoPlay = !state.autoPlay;
  syncDebugButtons();
});

ui.btnDbgBacking.addEventListener('click', () => {
  state.minimalBacking = !state.minimalBacking;
  syncDebugButtons();
  if (state.screen === 'playing') {
    startGame(state.skipTutorial, state.debugLoopType);
  }
});

ui.btnRetry.addEventListener('click', () => startGame(false, null));
ui.btnRetrySong.addEventListener('click', () => startGame(true, null));
ui.btnBackTitle.addEventListener('click', () => {
  toggleDebugDock(false);
  showTitle();
});
ui.btnRestartHud.addEventListener('click', () => startGame(state.skipTutorial, state.debugLoopType));
ui.btnMenuHud.addEventListener('click', () => {
  toggleDebugDock(false);
  showTitle();
});

ui.btnSkipPractice.addEventListener('click', () => {
  if (state.screen !== 'playing') return;
  if (state.flowStage !== 'main_song' && state.flowStage !== 'done' && state.flowStage !== 'transition_to_song') {
    state.flowStage = 'transition_to_song';
    vfx.spawnCalligraphy(state.width * 0.5, state.height * 0.42, '直入正曲', '#f5cd79', 1.1);
    syncPracticeSealsUI();
  }
});

ui.btnSettings.addEventListener('click', (e) => {
  e.stopPropagation();
  ui.settingsPopover.classList.toggle('hidden');
});

ui.settingsPopover.addEventListener('click', (e) => e.stopPropagation());
window.addEventListener('click', () => {
  ui.settingsPopover.classList.add('hidden');
});

ui.chkGuideRing.addEventListener('change', (e) => {
  state.showGuideRing = e.target.checked;
});

ui.offsetSlider.addEventListener('input', (e) => {
  state.audioOffsetMs = Number(e.target.value);
  ui.offsetVal.textContent = `${state.audioOffsetMs > 0 ? '+' : ''}${state.audioOffsetMs} ms`;
});

if (new URLSearchParams(window.location.search).get('debug') === '1') {
  toggleDebugDock(true);
  syncDebugButtons();
}
