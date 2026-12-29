import { AudioEngine } from './audio.js';
import { BEAT_DUR, MAIN_SONG_SPECS, PHASES, createBar } from './chart.js';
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

  // 调试实验台状态
  debugOpen: false,
  debugLoopType: null, // null | 'AAAB' | 'AABB' | 'AA_SILENT_B' | 'CLONE_DUET' | 'CLONE_TRIO' | 'CLONE_QUAD' | 'ACT3_FULL'
  speedScale: 1.0,
  autoPlay: false,
  minimalBacking: false,
  guideCallPulses: [], // A 拍起势在底部基准环上向外扩散的预备波纹

  flowStage: 'practice_intro_a',
  practiceAPasses: 0,
  practiceBPasses: 0,
  mainSongStartBar: -1,
  mainSongSpecIdx: 0,
  songEndBeat: Infinity,

  bars: [],
  cues: [],
  hits: [],
  nextScheduleBar: 0,
  scheduledCueIdx: 0,
  visualCueIdx: 0,
  currentBarIdx: -1,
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

  camZoom: 1.08,
  targetCamZoom: 1.08,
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
  phaseBannerSub: '',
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

function isInMainSong() {
  return state.mainSongStartBar >= 0 && state.currentBarIdx >= state.mainSongStartBar;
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
  ui.progressBar.classList.toggle('hidden', !showBattleHud);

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

  state.bars = [];
  state.cues = [];
  state.hits = [];
  state.guideCallPulses = [];
  state.nextScheduleBar = 0;
  state.scheduledCueIdx = 0;
  state.visualCueIdx = 0;
  state.currentBarIdx = -1;
  state.activeCloneCount = 0;

  state.practiceAPasses = 0;
  state.practiceBPasses = 0;
  state.mainSongSpecIdx = 0;
  state.songEndBeat = Infinity;

  const startActParam = Number(new URLSearchParams(window.location.search).get('act') || 0);
  if (debugLoop === 'ACT3_FULL') {
    state.flowStage = 'debug_act3';
    state.mainSongStartBar = 1;
    state.mainSongSpecIdx = 16;
    state.currentPhase = 3;
  } else if (debugLoop) {
    state.flowStage = 'debug_loop';
    state.mainSongStartBar = -1;
    state.currentPhase = (debugLoop === 'CLONE_DUET' || debugLoop === 'CLONE_TRIO' || debugLoop === 'CLONE_QUAD') ? 3 : 1;
  } else if (skipTutorial) {
    state.flowStage = 'transition_to_song';
    state.mainSongStartBar = 1;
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
  let title = '初闻剑律';
  let sub = '分身轮唱的半拍律动其实非常工整，听准三声阶梯再试一局！';
  let stamp = '修';

  if (acc >= 96 && state.missCount === 0) {
    rank = '极';
    title = '万影归真';
    sub = '绯月落樱、三影轮唱之下寸心不乱，已臻剑道化境！';
    stamp = '极';
  } else if (acc >= 88) {
    rank = 'S';
    title = '一闪破阵';
    sub = '群影合击如听多重唱，每一刀皆落于天拍之上。';
    stamp = '斩';
  } else if (acc >= 75) {
    rank = 'A';
    title = '心手相应';
    sub = '渐入佳境！试着关掉底部节拍环，纯靠轮唱声部连弹分身。';
    stamp = '合';
  } else if (acc >= 60) {
    rank = 'B';
    title = '渐明节拍';
    sub = '单挑已极稳健，终章分身轮唱只需紧跟半拍阶梯即可迎刃而解。';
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

// 召唤/合体分身时的水墨落樱浪漫爆发！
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
    vfx.spawnCalligraphy(rival.x, rival.y - 68, '影 分 身', '#e0b8ff', 1.15);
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
    vfx.spawnCalligraphy(state.width * 0.5, state.height * 0.36, '三 影 轮 唱', '#ffffff', 1.22);
  }
  if (targetCount === 0 && prev > 0) {
    // 终结技前分身化作樱花雨回归本体！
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

// ====== 动态按需生成下一小节 ======
function generateNextBar(barIndex) {
  let barObj = null;

  if (state.flowStage === 'debug_loop') {
    const t = state.debugLoopType || 'CLONE_TRIO';
    const isClone = t === 'CLONE_DUET' || t === 'CLONE_TRIO' || t === 'CLONE_QUAD';
    const cloneCount = t === 'CLONE_DUET' ? 1 : (isClone ? 2 : 0);
    barObj = createBar({
      bar: barIndex,
      type: t,
      phase: isClone ? 3 : 1,
      cloneCount,
      showTutorialHint: true,
    });
  } else if (state.flowStage === 'debug_act3') {
    if (barIndex === 0) {
      barObj = createBar({ bar: barIndex, type: 'INTRO', phase: 3, cloneCount: 1, customBanner: { pattern: '分身 · 轮唱', jp: '第三乐章准备', hint: '' } });
    } else if (state.mainSongSpecIdx < MAIN_SONG_SPECS.length) {
      const spec = MAIN_SONG_SPECS[state.mainSongSpecIdx++];
      barObj = createBar({ ...spec, bar: barIndex });
      if (state.mainSongSpecIdx === MAIN_SONG_SPECS.length) {
        state.songEndBeat = (barIndex + 1) * 4 - 0.5;
        state.flowStage = 'done';
      }
    }
  } else if (state.flowStage === 'practice_intro_a') {
    barObj = createBar({ bar: barIndex, type: 'INTRO', phase: 0 });
    state.flowStage = 'practice_a';
  } else if (state.flowStage === 'practice_a') {
    barObj = createBar({
      bar: barIndex,
      type: 'AAAB',
      phase: 0,
      practiceTag: 'A',
      showTutorialHint: true,
    });
  } else if (state.flowStage === 'practice_intro_b') {
    barObj = createBar({ bar: barIndex, type: 'PRACTICE_INTRO_B', phase: 0 });
    state.flowStage = 'practice_b';
  } else if (state.flowStage === 'practice_b') {
    barObj = createBar({
      bar: barIndex,
      type: 'AABB',
      phase: 0,
      practiceTag: 'B',
      showTutorialHint: true,
    });
  } else if (state.flowStage === 'transition_to_song') {
    barObj = createBar({
      bar: barIndex,
      type: 'TRANSITION',
      phase: 0,
      isTransitionFill: true,
    });
    const startActParam = Number(new URLSearchParams(window.location.search).get('act') || 0);
    state.mainSongStartBar = barIndex + 1;
    state.mainSongSpecIdx = startActParam === 3 ? 16 : 0;
    state.flowStage = 'main_song';
  } else if (state.flowStage === 'main_song') {
    if (state.mainSongSpecIdx < MAIN_SONG_SPECS.length) {
      const spec = MAIN_SONG_SPECS[state.mainSongSpecIdx++];
      barObj = createBar({ ...spec, bar: barIndex });
      if (state.mainSongSpecIdx === MAIN_SONG_SPECS.length) {
        state.songEndBeat = (barIndex + 1) * 4 - 0.5;
        state.flowStage = 'done';
      }
    }
  }

  if (barObj) {
    state.bars.push(barObj);
    barObj.cues.forEach((c) => state.cues.push(c));
    barObj.hits.forEach((h) => state.hits.push(h));
  }
  return barObj;
}

// ====== 音频精准前瞻调度 ======
function scheduleUpcomingAudio() {
  if (state.screen !== 'playing') return;
  const beatDur = getBeatDur();
  const lookaheadTime = audio.currentTime + 0.15;

  while (state.flowStage !== 'done') {
    const barTime = state.songStartTime + state.nextScheduleBar * 4 * beatDur;
    if (barTime > lookaheadTime) break;

    const bar = generateNextBar(state.nextScheduleBar);
    state.nextScheduleBar++;
    if (!bar) break;

    const backingIndex = bar.phase >= 1 && state.mainSongStartBar >= 0
      ? Math.max(0, bar.bar - state.mainSongStartBar)
      : bar.bar;

    const isCloneCanonBar = bar.type === 'CLONE_DUET' || bar.type === 'CLONE_TRIO' || bar.type === 'CLONE_QUAD';
    const effectivePhase = state.minimalBacking ? 0 : bar.phase;
    audio.scheduleBarBacking(barTime, beatDur, backingIndex, effectivePhase, state.momentum, {
      isSilentBar: bar.isSilentBar,
      isTransitionFill: bar.isTransitionFill,
      isOutro: bar.isOutro,
      isCloneCanonBar: !state.minimalBacking && isCloneCanonBar,
    });
  }

  while (state.scheduledCueIdx < state.cues.length) {
    const cue = state.cues[state.scheduledCueIdx];
    const cueTime = state.songStartTime + cue.beat * beatDur;
    if (cueTime > lookaheadTime) break;

    state.scheduledCueIdx++;
    if (cue.kind === 'cue_aaab') {
      audio.playCueAAAB(cueTime, cue.step, cue.isSilentPrep);
    } else if (cue.kind === 'cue_aabb') {
      audio.playCueAABB(cueTime, cue.step);
    } else if (cue.kind === 'cue_clone') {
      audio.playCueCloneVoice(cueTime, cue.voice);
    } else if (cue.kind === 'duck') {
      audio.duckMusic(cueTime, cue.durationBeats * beatDur, 250, 0.08);
    }
  }
}

// ====== 视觉舞台时间线 ======
function processVisualTimeline(curBeat) {
  const cx = state.width * 0.5;
  const cy = state.height * 0.53;

  const barIdx = Math.floor(curBeat / 4);
  if (barIdx >= 0 && barIdx < state.bars.length && barIdx !== state.currentBarIdx) {
    state.currentBarIdx = barIdx;
    const bar = state.bars[barIdx];

    if (bar.phase !== state.currentPhase) {
      updatePhaseUI(bar.phase, true);
      vfx.spawnShockRing(cx, cy, 420, 'rgba(255, 224, 210, 0.72)', 10, 0.55);
      vfx.field.spawnStoneDebris(cx, cy, 24, 520);
      vfx.addArenaSpin(1.6);
      state.camZoom = 1.1;
    }

    syncClonePresence(bar.cloneCount || 0);
    syncPracticeSealsUI();

    if (bar.banner.jp && (bar.phase === 0 || bar.isTransitionFill || bar.isFinale || bar.banner.hint)) {
      showPhraseBanner(bar.banner.pattern, bar.banner.jp, bar.banner.hint, 2.1);
    }

    const { baseSpread } = getStageMetrics();
    if (bar.phase === 0) {
      state.targetCamZoom = 1.0;
      state.targetCamRoll = 0;
      state.targetSpread = baseSpread;
    } else if (bar.phase === 1) {
      state.targetCamZoom = bar.isSilentBar ? 1.07 : 1.02;
      state.targetCamRoll = 0;
      state.targetSpread = baseSpread * 1.04;
    } else if (bar.phase === 2) {
      state.targetArenaOrbit += (barIdx % 2 === 0 ? 0.45 : -0.38);
      state.targetCamZoom = bar.isSilentBar ? 1.13 : 1.05;
      state.targetCamRoll = (barIdx % 2 === 0 ? 0.04 : -0.04);
      state.targetSpread = baseSpread * 1.06;
    } else {
      state.targetArenaOrbit += (barIdx % 2 === 0 ? 0.65 : -0.58);
      state.targetCamZoom = bar.isFinale ? 1.2 : (bar.cloneCount >= 2 ? 1.0 : 1.06);
      state.targetCamRoll = (barIdx % 2 === 0 ? 0.055 : -0.055);
      state.targetSpread = bar.cloneCount >= 1 ? baseSpread * 1.14 : baseSpread * 1.05;
    }
  }

  while (state.visualCueIdx < state.cues.length && curBeat >= state.cues[state.visualCueIdx].beat) {
    const cue = state.cues[state.visualCueIdx++];
    const p = cue.phase;
    const actor = actors[cue.actor || 'rival'] || rival;

    if (cue.kind === 'cue_aaab') {
      state.guideCallPulses.push({ color: cue.flashColor || '#ffd88a', life: 0.34, maxLife: 0.34 });
      if (cue.step === 0) {
        actor.leaveAfterimage();
        actor.setPose('stepBack', 0.55);
        state.rivalDepth = 38;
        state.rivalLateral = 0;
        vfx.spawnShockRing(actor.x, actor.y, 90, 'rgba(220, 215, 208, 0.55)', 4, 0.28);
        vfx.field.spawnStoneDebris(actor.x, actor.y, 8, 280);
      } else if (cue.step === 1) {
        actor.leaveAfterimage();
        actor.setPose('iaiSheath', 1.5);
        state.rivalDepth = 68;
        vfx.spawnInkPool(actor.x, actor.y, 115 + p * 16, 0.9);
        const hilt = actor.getHiltPos();
        vfx.spawnBladeGleam(
          hilt.x, hilt.y,
          actor.facing + Math.PI * 0.5,
          '#ffffff',
          cue.isSilentPrep ? '#ff4b5c' : '#ffd280',
          cue.isSilentPrep ? 1.35 : 0.95
        );
      } else {
        actor.setPose('iaiSheath', 0.9);
        actor.flashWhite = 0.45;
        const hilt = actor.getHiltPos();
        vfx.spawnBladeGleam(hilt.x, hilt.y, actor.facing + Math.PI * 0.5, '#ffffff', '#ffdf9a', 1.45 + p * 0.16);
        vfx.spawnShockRing(actor.x, actor.y, 130, 'rgba(255, 236, 190, 0.72)', 3, 0.26);
      }
    } else if (cue.kind === 'cue_aabb') {
      state.guideCallPulses.push({ color: '#ff6b7d', life: 0.34, maxLife: 0.34 });
      const side = cue.step === 0 ? -1 : 1;
      actor.leaveAfterimage('rgba(10, 10, 14, 0.8)');
      actor.setPose(side < 0 ? 'sidestepL' : 'sidestepR', 0.45);
      state.rivalLateral = side * (78 + p * 12);
      state.rivalDepth = 18;

      vfx.spawnInkWhip(actor.x, actor.y, 78 + p * 8, actor.facing + side * 0.2, actor.facing + side * 2.1, 0.34);
      vfx.field.spawnStoneDebris(actor.x, actor.y, 7, 260);
      const tip = actor.getBladeTip(0.75);
      vfx.spawnBladeGleam(tip.x, tip.y, actor.swordAngle, '#ffffff', '#ff475c', 1.15 + p * 0.14);
      if (p >= 2) state.targetArenaOrbit += side * 0.16;
    } else if (cue.kind === 'cue_clone') {
      state.guideCallPulses.push({ color: cue.flashColor || '#d096ff', life: 0.34, maxLife: 0.34 });
      // 分身轮唱起手：每个声部对应的武士依次踏步甩墨鞭 + 刀锋亮起专属冷芒！
      actor.leaveAfterimage();
      actor.flashWhite = 0.42;
      actor.setPose(cue.voice % 2 === 0 ? 'sidestepL' : 'sidestepR', 0.38);
      vfx.spawnInkWhip(actor.x, actor.y, 74, actor.facing - 0.9, actor.facing + 1.2, 0.28);
      vfx.spawnShockRing(actor.x, actor.y, 115, cue.flashColor, 4, 0.26);
      const tip = actor.getBladeTip(0.75);
      vfx.spawnBladeGleam(tip.x, tip.y, actor.swordAngle, '#ffffff', cue.flashColor, 1.32);
      // 玩家警觉转向刚亮刀的分身方向！
      state.playerLookTarget = actor;
    }
  }
}

function evaluatePracticeProgress(hit) {
  const bar = hit.barRef;
  if (!bar || !bar.practiceTag || bar.practiceCounted) return;
  if (!bar.hits.every((h) => h.judged)) return;

  const barSuccess = bar.hits.every((h) => h.result === 'perfect' || h.result === 'good');
  bar.practiceCounted = true;

  const cx = state.width * 0.5;
  const cy = state.height * 0.42;

  if (bar.practiceTag === 'A' && state.flowStage === 'practice_a') {
    if (barSuccess) {
      state.practiceAPasses = Math.min(2, state.practiceAPasses + 1);
      syncPracticeSealsUI();
      if (state.practiceAPasses >= 2) {
        state.flowStage = 'practice_intro_b';
        audio.playChime(audio.currentTime + 0.05, false);
        vfx.spawnCalligraphy(cx, cy, '一式习成', '#f5cd79', 1.15);
      }
    }
  } else if (bar.practiceTag === 'B' && state.flowStage === 'practice_b') {
    if (barSuccess) {
      state.practiceBPasses = Math.min(2, state.practiceBPasses + 1);
      syncPracticeSealsUI();
      if (state.practiceBPasses >= 2) {
        state.flowStage = 'transition_to_song';
        audio.playChime(audio.currentTime + 0.05, true);
        vfx.spawnCalligraphy(cx, cy, '正曲开幕', '#ffffff', 1.22);
      }
    } else if (bar.hits.some((h) => h.result === 'perfect' || h.result === 'good')) {
      vfx.spawnCalligraphy(cx, cy + 28, '需连破两刀', '#ffb3ba', 0.8);
    }
  }
}

// ====== 玩家接招判定（支持迎击本体及左右分身的多向连弹！） ======
function resolveHit(hit, quality) {
  hit.judged = true;
  hit.result = quality;
  const attacker = actors[hit.actor || 'rival'] || rival;
  const cx = (player.x + attacker.x) * 0.5;
  const cy = (player.y + attacker.y) * 0.5;
  const arenaCx = state.width * 0.5;
  const arenaCy = state.height * 0.53;
  const phase = hit.phase;
  const isPracticeHit = Boolean(hit.practiceTag);

  state.playerLookTarget = attacker;
  if (hit.actor === 'cloneL') state.cloneLKick = 72;
  else if (hit.actor === 'cloneR') state.cloneRKick = 72;
  else {
    state.rivalDepth = 52;
    state.rivalLateral = (hit.slashDir || 1) * 32;
  }

  if (quality === 'perfect' || quality === 'good') {
    const isPerfect = quality === 'perfect';

    if (!isPracticeHit) {
      if (isPerfect) state.perfectCount++;
      else state.goodCount++;
      state.combo++;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      state.momentum = Math.min(1, state.momentum + (isPerfect ? 0.1 : 0.04));
      const dmg = hit.isFinale ? 100 : (hit.style === 'silent' ? 2.4 : 1.15);
      state.rivalHp = Math.max(0, state.rivalHp - dmg);
    }

    audio.playParry(quality, hit.style === 'clone' ? 'aabb' : hit.style);

    // 玩家疾速转身面向该攻击者硬碰弹反！
    player.facing = Math.atan2(attacker.y - player.y, attacker.x - player.x);
    player.leaveAfterimage('rgba(240, 250, 255, 0.72)');
    attacker.leaveAfterimage(hit.actor === 'cloneL' ? 'rgba(170, 90, 255, 0.75)' : 'rgba(12, 10, 16, 0.85)');

    attacker.x = player.x + Math.cos(player.facing) * 52;
    attacker.y = player.y + Math.sin(player.facing) * 52;
    player.setPose('parry', 0.2, hit.slashDir || 1);
    attacker.setPose('slash', 0.22, -(hit.slashDir || 1));
    player.flashWhite = isPerfect ? 1.0 : 0.45;
    attacker.flashWhite = isPerfect ? 0.9 : 0.4;

    const orbitKick = (phase >= 3 ? 0.36 : (phase === 2 ? 0.28 : 0.14)) * (hit.slashDir >= 0 ? 1 : -1);
    state.targetArenaOrbit += orbitKick;
    vfx.addArenaSpin(isPerfect ? (0.85 + phase * 0.45) : 0.35);

    const clashAngle = player.facing;
    const sweepAngle = clashAngle + (hit.slashDir || 1) * 0.4;
    const isHeavy = hit.style === 'silent' || hit.style === 'finale' || (hit.style === 'aaab' && phase >= 1);

    if (isPerfect || isHeavy) {
      vfx.spawnFloorCrack(cx, cy, arenaCx, arenaCy, isHeavy ? 1.25 : 0.8);
      vfx.field.spawnStoneDebris(cx, cy, isHeavy ? 18 : 9, isHeavy ? 520 : 340);
    }

    const sparkCol = hit.actor === 'cloneL' ? '#e0b8ff' : (hit.actor === 'cloneR' ? '#a8f0ff' : '#ffe29c');
    vfx.field.spawnBladeSparks(cx, cy, clashAngle + Math.PI * 0.5, isPerfect ? 30 : 14, sparkCol, isHeavy ? 820 : 580);
    vfx.field.spawnBladeSparks(cx, cy, clashAngle - Math.PI * 0.5, isPerfect ? 18 : 8, '#ffffff', 620);

    // 后期华丽浪漫樱花与彼岸花瓣雨随每次弹反盛放！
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
      // 终结一闪：满月清辉下，巨型纯白彼岸花在剑锋交汇处轰然盛开并震成漫天浪漫花雨！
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
    } else if (hit.style === 'silent') {
      vfx.spawnCutLine(cx, cy, clashAngle - 0.18, 'crimson_white', 0.44);
      vfx.spawnSlash({
        x: cx, y: cy, radius: 125 + phase * 12,
        startAngle: sweepAngle - 2.1, endAngle: sweepAngle + 1.8,
        color: '#ffffff', accent: '#ff5270', thickness: 40, life: 0.36,
      });
      vfx.spawnShockRing(cx, cy, 340, 'rgba(255, 224, 232, 0.85)', 10, 0.42);
      if (phase >= 2 && isPerfect) {
        vfx.spawnFlashBloom(cx, cy, Math.min(state.width, state.height) * 0.4, 'crimson');
      }
      vfx.triggerImpact(isPerfect ? 0.075 : 0.04, 'clash');
      vfx.spawnCalligraphy(cx, cy - 72, isPerfect ? '一闪' : '格挡', isPerfect ? '#fff5cc' : '#b2e4ff', isPerfect ? 1.2 : 0.92);
      state.hitstop = isPerfect ? 0.058 : 0.025;
      state.shakeMag = isPerfect ? 20 : 10;
      state.camZoom = isPerfect ? 1.18 : 1.07;
    } else {
      const slashAccent = hit.actor === 'cloneL'
        ? '#c77dff'
        : (hit.actor === 'cloneR'
          ? '#ffb3cf'
          : (hit.style === 'aabb' || hit.style === 'clone' ? '#6be0ff' : '#ffd88a'));

      vfx.spawnSlash({
        x: cx, y: cy, radius: 98 + phase * 14,
        startAngle: sweepAngle - 1.85, endAngle: sweepAngle + 1.55,
        color: '#ffffff',
        accent: slashAccent,
        thickness: (isPerfect ? 32 : 22) + phase * 4,
        life: 0.32,
      });
      vfx.spawnShockRing(cx, cy, 185 + phase * 38, 'rgba(255, 236, 240, 0.72)', 6, 0.32);

      if (isPerfect && phase >= 2) {
        vfx.spawnCutLine(cx, cy, clashAngle + (hit.slashDir || 1) * 0.25, phase >= 3 ? 'crimson_white' : 'white', 0.24);
      }
      if (isPerfect && phase >= 3 && (hit.style === 'aaab' || hit.actor === 'cloneR')) {
        vfx.spawnFlashBloom(cx, cy, Math.min(state.width, state.height) * 0.34, hit.actor === 'cloneR' ? 'white' : 'crimson');
      }
      if (isPerfect) {
        vfx.triggerImpact(hit.style === 'clone' ? 0.026 : (0.035 + phase * 0.01), 'clash');
      }

      const label = isPerfect ? (hit.style === 'clone' ? '破影' : (hit.style === 'aaab' ? '一闪' : '弹反')) : '格挡';
      vfx.spawnCalligraphy(cx, cy - 58, label, isPerfect ? '#ffffff' : '#cfe2f0', isPerfect ? (1.0 + phase * 0.05) : 0.82);
      state.hitstop = isPerfect ? (hit.style === 'clone' ? 0.016 : 0.028 + phase * 0.008) : 0;
      state.shakeMag = (isPerfect ? 9 : 4.5) + phase * 2.2;
      state.camZoom = state.targetCamZoom + (isPerfect ? 0.055 + phase * 0.015 : 0.02);
    }
  } else {
    if (!isPracticeHit) {
      state.missCount++;
      state.combo = 0;
      state.momentum = Math.max(0.06, state.momentum - 0.2);
      state.playerHp = Math.max(6, state.playerHp - (hit.style === 'silent' ? 11 : 5.5));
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
    // 调试自动示范模式：精确在 0ms 完美替你接招，让你直接听和看清节奏律动！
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

// 底部极简节拍环（自动适配 4 拍与分身轮唱 8 分音符半拍时间轴，精确标出每一道分身的 A 起势与 B 落刃！）
function drawGuideRing(curBeat) {
  if (!state.showGuideRing || state.screen !== 'playing' || state.bars.length === 0) return;
  const cx = state.width * 0.5;
  const cy = state.height - 64;
  const barIdx = Math.max(0, Math.min(state.bars.length - 1, Math.floor(curBeat / 4)));
  const curBar = state.bars[barIdx];
  const beatInBar = ((curBeat % 4) + 4) % 4;
  const baseBeat = curBar.baseBeat;

  const isCanonBar = curBar.type === 'CLONE_DUET' || curBar.type === 'CLONE_TRIO' || curBar.type === 'CLONE_QUAD';
  const actorColor = (actor) => (
    actor === 'cloneL' ? '#d096ff' : (actor === 'cloneR' ? '#a8f0ff' : '#ff7b66')
  );

  ctx.save();
  ctx.translate(cx, cy);

  if (isCanonBar) {
    // 8 格半拍时间轴 + 连续滑动光游标 + 左「听」右「斩」清晰对照！
    const stepW = state.width < 420 ? 23 : 27;
    const curSlot = Math.floor(beatInBar * 2);
    const leftEdge = -3.5 * stepW - 6;
    const rightEdge = 3.5 * stepW + 6;

    // 底层轨道线
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(leftEdge, 34);
    ctx.lineTo(rightEdge, 34);
    ctx.stroke();

    // 连续滑动的时间游标（让你一眼看清「听 → 过中线 → 斩」的准备进度！）
    const playheadU = Math.max(0, Math.min(1, beatInBar / 4));
    const playheadX = leftEdge + (rightEdge - leftEdge) * playheadU;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(playheadX, 24);
    ctx.lineTo(playheadX, 44);
    ctx.stroke();

    // 中间分隔竖线 + 极简「听 / 斩」标签
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.lineTo(0, 46);
    ctx.stroke();

    ctx.font = '600 9px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = beatInBar < 2 ? 'rgba(255, 224, 155, 0.9)' : 'rgba(255, 255, 255, 0.35)';
    ctx.fillText('听', leftEdge * 0.5, 19);
    ctx.fillStyle = beatInBar >= 2 ? 'rgba(130, 232, 255, 0.95)' : 'rgba(255, 255, 255, 0.35)';
    ctx.fillText('斩', rightEdge * 0.5, 19);

    for (let s = 0; s < 8; s++) {
      const slotBeat = baseBeat + s * 0.5;
      const x = (s - 3.5) * stepW + (s >= 4 ? 6 : -6);
      const isNow = curSlot === s;

      const cue = curBar.cues.find((c) => Math.abs(c.beat - slotBeat) < 0.05 && c.kind === 'cue_clone');
      const hit = curBar.hits.find((h) => Math.abs(h.beat - slotBeat) < 0.05);

      if (hit) {
        const col = actorColor(hit.actor);
        const r = isNow ? 6.4 : 4.8;
        ctx.fillStyle = hit.judged
          ? (hit.result === 'miss' ? 'rgba(255, 70, 90, 0.45)' : '#ffffff')
          : col;
        if (isNow) {
          ctx.shadowColor = col;
          ctx.shadowBlur = 14;
        }
        ctx.beginPath();
        ctx.arc(x, 34, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.font = '700 9px -apple-system, BlinkMacSystemFont, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isNow ? '#ffffff' : col;
        ctx.fillText('B', x, 49);
      } else if (cue) {
        const col = actorColor(cue.actor);
        const r = isNow ? 6.0 : 4.2;
        ctx.strokeStyle = col;
        ctx.lineWidth = isNow ? 2.6 : 1.8;
        ctx.fillStyle = isNow ? col : 'rgba(12, 12, 18, 0.72)';
        ctx.beginPath();
        ctx.arc(x, 34, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = '700 9px -apple-system, BlinkMacSystemFont, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isNow ? '#ffffff' : 'rgba(255,255,255,0.6)';
        ctx.fillText('A', x, 49);
      } else {
        ctx.fillStyle = isNow ? 'rgba(255,255,255,0.45)' : 'rgba(255, 255, 255, 0.14)';
        ctx.beginPath();
        ctx.arc(x, 34, isNow ? 2.8 : 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // 常规 4 拍时间轴 + 滑动游标
    const labels = curBar.type === 'AABB'
      ? ['A', 'A', 'B', 'B']
      : (curBar.type === 'AA_SILENT_B'
        ? ['A', 'A', '·', 'B']
        : (curBar.type === 'AAAB' ? ['A', 'A', 'A', 'B'] : ['·', '·', '·', '·']));

    const leftX = -1.5 * 32;
    const rightX = 1.5 * 32;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(leftX, 34);
    ctx.lineTo(rightX, 34);
    ctx.stroke();

    const playheadX = leftX + (rightX - leftX) * Math.min(1, beatInBar / 3.99);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(playheadX, 26);
    ctx.lineTo(playheadX, 42);
    ctx.stroke();

    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 32;
      const isNow = Math.floor(beatInBar) === i;
      const isB = labels[i] === 'B';
      ctx.fillStyle = isNow
        ? (isB ? '#6be0ff' : '#ffd88a')
        : (isB ? 'rgba(107, 224, 255, 0.36)' : 'rgba(255, 255, 255, 0.2)');
      ctx.beginPath();
      ctx.arc(x, 34, isNow ? 5.2 + state.beatPulse * 2 : (isB ? 4 : 3), 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '700 10px -apple-system, BlinkMacSystemFont, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isNow ? '#ffffff' : 'rgba(255,255,255,0.45)';
      ctx.fillText(labels[i], x, 48);
    }
  }

  const baseR = 21;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, baseR, 0, Math.PI * 2);
  ctx.stroke();

  // A 拍起势外扩波纹（视觉直觉：外扩 = 对手在报节奏「听」，内缩 = 即将落刃「按」！）
  for (const cp of state.guideCallPulses) {
    const u = 1 - cp.life / cp.maxLife;
    ctx.strokeStyle = cp.color;
    ctx.globalAlpha = (1 - u) * 0.78;
    ctx.lineWidth = 2.4 * (1 - u * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, baseR + u * 36, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (const h of state.hits) {
    if (h.judged) continue;
    const remain = h.beat - curBeat;
    if (remain > -0.14 && remain < 1.25) {
      const r = baseR + Math.max(0, remain) * 44;
      const alpha = Math.max(0, 1 - Math.abs(remain) * 0.78);
      ctx.strokeStyle = h.actor === 'cloneL'
        ? '#d096ff'
        : (h.actor === 'cloneR' ? '#a8f0ff' : (h.style === 'aabb' || h.style === 'clone' ? '#6be0ff' : '#ffd88a'));
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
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
  const activeLunges = {}; // actorId -> hit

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

      if (state.bars.length > 0) {
        const barIdx = Math.max(0, Math.min(state.bars.length - 1, Math.floor(curBeat / 4)));
        const curBar = state.bars[barIdx];
        const beatInBar = ((curBeat % 4) + 4) % 4;
        isSilentMoment = Boolean(curBar && curBar.isSilentBar && beatInBar >= 1.2 && beatInBar < 2.9);
      }

      // 分身轮唱时支持多个分身按半拍节奏相继贴地冲杀！
      for (const h of state.hits) {
        if (h.judged) continue;
        const lead = h.style === 'clone' ? 0.38 : 0.44;
        if (curBeat >= h.beat - lead && curBeat <= h.beat + 0.08) {
          const id = h.actor || 'rival';
          if (!activeLunges[id]) activeLunges[id] = h;
        }
      }

      if (isInMainSong()) {
        const startBeat = state.mainSongStartBar * 4;
        const totalSongBeats = MAIN_SONG_SPECS.length * 4;
        const pct = Math.max(0, Math.min(100, ((curBeat - startBeat) / totalSongBeats) * 100));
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
  for (let i = state.guideCallPulses.length - 1; i >= 0; i--) {
    state.guideCallPulses[i].life -= rawDt;
    if (state.guideCallPulses[i].life <= 0) state.guideCallPulses.splice(i, 1);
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
    ? (phase === 0 ? 0 : (phase === 1 ? 0.2 : (phase === 2 ? 0.58 : 0.92))) * (isSilentMoment ? 0.12 : 1)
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

  // 分身出现时玩家稳坐圆阵中心附近，三道敌人呈三角包围之势（极像武侠电影孤身战群影！）
  const inSurround = state.screen === 'playing' && state.activeCloneCount >= 1;
  const pBaseX = inSurround ? cx - cosO * 36 : cx - cosO * state.duelistSpread;
  const pBaseY = inSurround ? cy - sinO * 24 : cy - sinO * state.duelistSpread * 0.64;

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
      const lead = h.style === 'clone' ? 0.38 : 0.44;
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

  // 按 Y 轴深度排序渲染玩家 + 本体 + 双分身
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

  drawGuideRing(curBeat);
}

requestAnimationFrame(loop);

// ====== 输入与控制台事件 ======
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'Enter') {
    if (state.screen === 'playing') {
      e.preventDefault();
      handleTap();
    } else if (state.screen === 'title' && e.code === 'Enter') {
      e.preventDefault();
      startGame(false);
    }
  } else if (e.code === 'KeyD') {
    toggleDebugDock(!state.debugOpen);
  } else if (e.code === 'KeyR' && state.screen === 'playing') {
    startGame(state.skipTutorial, state.debugLoopType);
  } else if (e.code === 'Escape') {
    if (!ui.settingsPopover.classList.contains('hidden')) {
      ui.settingsPopover.classList.add('hidden');
    } else if (state.screen !== 'title') {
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

function toggleDebugDock(open) {
  state.debugOpen = open;
  ui.debugDock.classList.toggle('hidden', !open);
  ui.btnDebugHud.classList.toggle('active', open);
}

function syncDebugButtons() {
  ui.debugPatternBtns.querySelectorAll('.dbg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.loop === (state.debugLoopType || 'CLONE_TRIO'));
  });
  ui.debugSpeedBtns.querySelectorAll('.dbg-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.speed) === state.speedScale);
  });
  ui.btnDbgAutoplay.textContent = `自动示范: ${state.autoPlay ? '开' : '关'}`;
  ui.btnDbgAutoplay.classList.toggle('active', state.autoPlay);
  ui.btnDbgBacking.textContent = `伴奏: ${state.minimalBacking ? '纯鼓与提示' : '全配乐'}`;
  ui.btnDbgBacking.classList.toggle('active', state.minimalBacking);
}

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
  state.debugLoopType = 'CLONE_TRIO';
  syncDebugButtons();
  startGame(true, 'CLONE_TRIO');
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

// 支持 URL ?debug=1 直接打开调试实验台
if (new URLSearchParams(window.location.search).get('debug') === '1') {
  toggleDebugDock(true);
  syncDebugButtons();
}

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
