import { AudioEngine } from './audio.js';
import { BEAT_DUR, BPM, MAIN_SONG_SPECS, PHASES, createBar } from './chart.js';
import { Duelist } from './duelists.js';
import { VFXManager } from './vfx.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

const ui = {
  hud: document.getElementById('hud'),
  hpGroup: document.getElementById('hp-group'),
  scoreBlock: document.getElementById('score-block'),
  practiceSeals: document.getElementById('practice-seals'),
  practiceLabel: document.getElementById('practice-label'),
  sealPip0: document.getElementById('seal-pip-0'),
  sealPip1: document.getElementById('seal-pip-1'),
  progressBar: document.getElementById('progress-bar'),
  progressFill: document.getElementById('progress-fill'),
  titleScreen: document.getElementById('title-screen'),
  resultScreen: document.getElementById('result-screen'),
  actNum: document.getElementById('act-num'),
  actTitle: document.getElementById('act-title'),
  actSub: document.getElementById('act-sub'),
  playerHp: document.getElementById('player-hp'),
  rivalHp: document.getElementById('rival-hp'),
  phraseBanner: document.getElementById('phrase-banner'),
  phrasePattern: document.getElementById('phrase-pattern'),
  phraseJp: document.getElementById('phrase-jp'),
  phraseHint: document.getElementById('phrase-hint'),
  comboWrap: document.getElementById('combo-wrap'),
  comboNum: document.getElementById('combo-num'),
  momentumFill: document.getElementById('momentum-fill'),
  btnStartFull: document.getElementById('btn-start-full'),
  btnStartSong: document.getElementById('btn-start-song'),
  btnSkipPractice: document.getElementById('btn-skip-practice'),
  btnToggleGuide: document.getElementById('btn-toggle-guide'),
  btnRestartHud: document.getElementById('btn-restart-hud'),
  btnMenuHud: document.getElementById('btn-menu-hud'),
  btnRetry: document.getElementById('btn-retry'),
  btnRetrySong: document.getElementById('btn-retry-song'),
  btnBackTitle: document.getElementById('btn-back-title'),
  btnSettings: document.getElementById('btn-settings'),
  settingsPopover: document.getElementById('settings-popover'),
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

const state = {
  screen: 'title', // 'title' | 'playing' | 'result'
  skipTutorial: false,
  songStartTime: 0,
  audioOffsetMs: 0,
  showGuideRing: true,

  // 动态乐节流水线（支持无限循环习拍达标 -> 无缝切入正曲！）
  flowStage: 'practice_intro_a', // 'practice_intro_a' | 'practice_a' | 'practice_intro_b' | 'practice_b' | 'transition_to_song' | 'main_song' | 'done'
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

  // 正曲计分（习拍阶段不扣血、不污染正曲评价）
  playerHp: 100,
  rivalHp: 100,
  combo: 0,
  maxCombo: 0,
  momentum: 0.2,
  perfectCount: 0,
  goodCount: 0,
  missCount: 0,

  // 舞台与武士身法状态
  width: window.innerWidth,
  height: window.innerHeight,
  dpr: Math.min(window.devicePixelRatio || 1, 2),
  arenaOrbit: -0.14,
  targetArenaOrbit: -0.14,
  duelistSpread: 185,
  targetSpread: 185,
  rivalLateral: 0,
  rivalDepth: 0,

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

function resize() {
  state.width = window.innerWidth;
  state.height = window.innerHeight;
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(state.width * state.dpr);
  canvas.height = Math.floor(state.height * state.dpr);
  canvas.style.width = `${state.width}px`;
  canvas.style.height = `${state.height}px`;
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
}

window.addEventListener('resize', resize);
resize();

// 开屏极具张力的拔刀对峙舞台（无卡片遮挡，双武士居中静默对望、刀锋偶闪寒芒！）
function initTitleStage() {
  const cx = state.width * 0.5;
  const cy = state.height * 0.51;
  const arenaR = Math.min(state.width, state.height) * 0.37;
  state.currentPhase = 2;
  state.arenaOrbit = -0.12;
  state.targetArenaOrbit = -0.12;
  state.duelistSpread = Math.min(210, state.width * 0.2);
  state.targetSpread = state.duelistSpread;
  state.camZoom = 1.08;
  state.targetCamZoom = 1.08;
  state.camRoll = 0;
  state.targetCamRoll = 0;
  state.rivalDepth = 0;
  state.rivalLateral = 0;
  vfx.reset(cx, cy, arenaR);
  player.snapTo(cx - state.duelistSpread, cy + 16);
  rival.snapTo(cx + state.duelistSpread, cy - 16);
  player.pose = 'idle';
  rival.pose = 'iaiSheath';
}
initTitleStage();

function getCurrentSongTime() {
  return audio.currentTime - state.songStartTime - state.audioOffsetMs / 1000;
}

function getCurrentBeat() {
  return getCurrentSongTime() / BEAT_DUR;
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
    ui.practiceLabel.textContent = `第一式 · 居合（完成 ${state.practiceAPasses} / 2）`;
    ui.sealPip0.classList.toggle('done', state.practiceAPasses >= 1);
    ui.sealPip1.classList.toggle('done', state.practiceAPasses >= 2);
  } else if (inPracticeB) {
    ui.practiceLabel.textContent = `第二式 · 影步双斩（完成 ${state.practiceBPasses} / 2）`;
    ui.sealPip0.classList.toggle('done', state.practiceBPasses >= 1);
    ui.sealPip1.classList.toggle('done', state.practiceBPasses >= 2);
  }
}

async function startGame(skipTutorial = false) {
  await audio.init();
  ui.settingsPopover.classList.add('hidden');

  state.skipTutorial = skipTutorial;
  state.screen = 'playing';
  state.songStartTime = audio.currentTime + 0.42;

  state.bars = [];
  state.cues = [];
  state.hits = [];
  state.nextScheduleBar = 0;
  state.scheduledCueIdx = 0;
  state.visualCueIdx = 0;
  state.currentBarIdx = -1;

  state.practiceAPasses = 0;
  state.practiceBPasses = 0;
  state.mainSongSpecIdx = 0;
  state.songEndBeat = Infinity;

  if (skipTutorial) {
    state.flowStage = 'transition_to_song';
    state.mainSongStartBar = 1;
    state.currentPhase = 1;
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

  state.arenaOrbit = -0.18;
  state.targetArenaOrbit = -0.18;
  state.duelistSpread = Math.min(205, state.width * 0.19);
  state.targetSpread = state.duelistSpread;
  state.rivalLateral = 0;
  state.rivalDepth = 0;
  state.camZoom = 1.04;
  state.targetCamZoom = 1.0;
  state.camRoll = 0;
  state.targetCamRoll = 0;

  const cx = state.width * 0.5;
  const cy = state.height * 0.53;
  const arenaR = Math.min(state.width, state.height) * 0.36;
  vfx.reset(cx, cy, arenaR);
  player.snapTo(cx - state.duelistSpread, cy + 16);
  rival.snapTo(cx + state.duelistSpread, cy - 16);
  player.pose = 'idle';
  rival.pose = 'idle';

  updatePhaseUI(state.currentPhase, !skipTutorial);
  updateCombatUI();
  syncPracticeSealsUI();

  ui.titleScreen.classList.add('hidden');
  ui.resultScreen.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  syncGuideButton();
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
  let sub = '再听一遍居合（AAAB）与影步双斩（AABB）的节拍，下一局会顺手得多。';
  let stamp = '修';

  if (acc >= 96 && state.missCount === 0) {
    rank = '極';
    title = '剑心无双';
    sub = '旋转石阵与漫天花雨之间，每一刀皆合天拍！';
    stamp = '極';
  } else if (acc >= 88) {
    rank = 'S';
    title = '一闪破阵';
    sub = '刀锋寒芒未落而心已至，已得听刃真意。';
    stamp = '斬';
  } else if (acc >= 75) {
    rank = 'A';
    title = '心手相应';
    sub = '渐入佳境！可以关掉底部节拍环，纯靠鼓点与对手身法接招。';
    stamp = '合';
  } else if (acc >= 60) {
    rank = 'B';
    title = '渐明节拍';
    sub = '前半段很稳，石阵旋动后盯紧刀锷寒芒与突进节奏。';
    stamp = '進';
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
  ui.actSub.textContent = info.sub;

  if (showBigBanner) {
    state.phaseBannerText = `${info.num} · ${info.title}`;
    state.phaseBannerSub = info.sub;
    state.phaseBannerFade = 2.3;
  }
}

function updateCombatUI() {
  ui.playerHp.style.width = `${Math.max(4, state.playerHp)}%`;
  ui.rivalHp.style.width = `${Math.max(0, state.rivalHp)}%`;
  ui.comboNum.textContent = String(state.combo);
  ui.comboWrap.classList.toggle('active', state.combo >= 2);
  ui.momentumFill.style.width = `${Math.round(state.momentum * 100)}%`;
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

// ====== 动态按需生成下一小节（节奏天国式达标推进，音乐节拍丝滑不断拍！） ======
function generateNextBar(barIndex) {
  let barObj = null;

  if (state.flowStage === 'practice_intro_a') {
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
    state.mainSongStartBar = barIndex + 1;
    state.mainSongSpecIdx = 0;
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

// ====== 音频精准前瞻调度（Lookahead 150ms） ======
function scheduleUpcomingAudio() {
  if (state.screen !== 'playing') return;
  const lookaheadTime = audio.currentTime + 0.15;

  while (state.flowStage !== 'done') {
    const barTime = state.songStartTime + state.nextScheduleBar * 4 * BEAT_DUR;
    if (barTime > lookaheadTime) break;

    const bar = generateNextBar(state.nextScheduleBar);
    state.nextScheduleBar++;
    if (!bar) break;

    const backingIndex = bar.phase >= 1 && state.mainSongStartBar >= 0
      ? Math.max(0, bar.bar - state.mainSongStartBar)
      : bar.bar;

    audio.scheduleBarBacking(barTime, BEAT_DUR, backingIndex, bar.phase, state.momentum, {
      isSilentBar: bar.isSilentBar,
      isTransitionFill: bar.isTransitionFill,
      isOutro: bar.isOutro,
    });
  }

  while (state.scheduledCueIdx < state.cues.length) {
    const cue = state.cues[state.scheduledCueIdx];
    const cueTime = state.songStartTime + cue.beat * BEAT_DUR;
    if (cueTime > lookaheadTime) break;

    state.scheduledCueIdx++;
    if (cue.kind === 'cue_aaab') {
      audio.playCueAAAB(cueTime, cue.step, cue.isSilentPrep);
    } else if (cue.kind === 'cue_aabb') {
      audio.playCueAABB(cueTime, cue.step);
    } else if (cue.kind === 'duck') {
      audio.duckMusic(cueTime, cue.durationBeats * BEAT_DUR, 250, 0.08);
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
      vfx.spawnShockRing(cx, cy, 420, 'rgba(255, 255, 255, 0.65)', 10, 0.55);
      vfx.field.spawnStoneDebris(cx, cy, 24, 520);
      vfx.addArenaSpin(1.6);
      state.camZoom = 1.1;
    }

    syncPracticeSealsUI();

    if (bar.banner.jp && (bar.phase === 0 || bar.isTransitionFill || bar.isFinale || bar.banner.hint)) {
      showPhraseBanner(bar.banner.pattern, bar.banner.jp, bar.banner.hint, 2.05);
    }

    if (bar.phase === 0) {
      state.targetCamZoom = 1.0;
      state.targetCamRoll = 0;
      state.targetSpread = Math.min(195, state.width * 0.19);
    } else if (bar.phase === 1) {
      state.targetCamZoom = bar.isSilentBar ? 1.08 : 1.02;
      state.targetCamRoll = 0;
      state.targetSpread = Math.min(205, state.width * 0.2);
    } else if (bar.phase === 2) {
      state.targetArenaOrbit += (barIdx % 2 === 0 ? 0.45 : -0.38);
      state.targetCamZoom = bar.isSilentBar ? 1.14 : 1.06;
      state.targetCamRoll = (barIdx % 2 === 0 ? 0.04 : -0.04);
      state.targetSpread = Math.min(215, state.width * 0.21);
    } else {
      state.targetArenaOrbit += (barIdx % 2 === 0 ? 0.72 : -0.62);
      state.targetCamZoom = bar.isFinale ? 1.2 : (bar.isSilentBar ? 1.15 : 1.09);
      state.targetCamRoll = (barIdx % 2 === 0 ? 0.068 : -0.068);
      state.targetSpread = Math.min(220, state.width * 0.21);
    }
  }

  while (state.visualCueIdx < state.cues.length && curBeat >= state.cues[state.visualCueIdx].beat) {
    const cue = state.cues[state.visualCueIdx++];
    const p = cue.phase;

    if (cue.kind === 'cue_aaab') {
      if (cue.step === 0) {
        rival.leaveAfterimage();
        rival.setPose('stepBack', 0.55);
        state.rivalDepth = 38;
        state.rivalLateral = 0;
        vfx.spawnShockRing(rival.x, rival.y, 90, 'rgba(220, 215, 208, 0.55)', 4, 0.28);
        vfx.field.spawnStoneDebris(rival.x, rival.y, 8, 280);
      } else if (cue.step === 1) {
        rival.leaveAfterimage();
        rival.setPose('iaiSheath', 1.5);
        state.rivalDepth = 68;
        vfx.spawnInkPool(rival.x, rival.y, 115 + p * 16, 0.9);
        const hilt = rival.getHiltPos();
        vfx.spawnBladeGleam(
          hilt.x, hilt.y,
          rival.facing + Math.PI * 0.5,
          '#ffffff',
          cue.isSilentPrep ? '#ff4b5c' : '#ffd280',
          cue.isSilentPrep ? 1.35 : 0.95
        );
      } else {
        rival.setPose('iaiSheath', 0.9);
        rival.flashWhite = 0.45;
        const hilt = rival.getHiltPos();
        vfx.spawnBladeGleam(hilt.x, hilt.y, rival.facing + Math.PI * 0.5, '#ffffff', '#ffdf9a', 1.45 + p * 0.16);
        vfx.spawnShockRing(rival.x, rival.y, 130, 'rgba(255, 236, 190, 0.72)', 3, 0.26);
      }
    } else if (cue.kind === 'cue_aabb') {
      const side = cue.step === 0 ? -1 : 1;
      rival.leaveAfterimage('rgba(10, 10, 14, 0.8)');
      rival.setPose(side < 0 ? 'sidestepL' : 'sidestepR', 0.45);
      state.rivalLateral = side * (78 + p * 12);
      state.rivalDepth = 18;

      vfx.spawnInkWhip(
        rival.x, rival.y,
        78 + p * 8,
        rival.facing + side * 0.2,
        rival.facing + side * 2.1,
        0.34
      );
      vfx.field.spawnStoneDebris(rival.x, rival.y, 7, 260);

      const tip = rival.getBladeTip(0.75);
      vfx.spawnBladeGleam(tip.x, tip.y, rival.swordAngle, '#ffffff', '#ff475c', 1.15 + p * 0.14);
      if (p >= 2) {
        state.targetArenaOrbit += side * 0.16;
      }
    }
  }
}

// 检查习拍小节是否完整达标（语句一完成2次 -> 进语句二 -> 语句二完成2次 -> 无缝进正曲！）
function evaluatePracticeProgress(hit) {
  const bar = hit.barRef;
  if (!bar || !bar.practiceTag || bar.practiceCounted) return;

  const allJudged = bar.hits.every((h) => h.judged);
  if (!allJudged) return;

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
        vfx.spawnCalligraphy(cx, cy, '一式習成！', '#f5cd79', 1.2);
      }
    }
  } else if (bar.practiceTag === 'B' && state.flowStage === 'practice_b') {
    if (barSuccess) {
      state.practiceBPasses = Math.min(2, state.practiceBPasses + 1);
      syncPracticeSealsUI();
      if (state.practiceBPasses >= 2) {
        state.flowStage = 'transition_to_song';
        audio.playChime(audio.currentTime + 0.05, true);
        vfx.spawnCalligraphy(cx, cy, '皆通 · 正曲開幕！', '#ffffff', 1.28);
      }
    } else if (bar.hits.some((h) => h.result === 'perfect' || h.result === 'good')) {
      vfx.spawnCalligraphy(cx, cy + 28, '两刀皆接方为成', '#ffb3ba', 0.82);
    }
  }
}

// ====== 玩家接招判定 ======
function resolveHit(hit, quality) {
  hit.judged = true;
  hit.result = quality;
  const cx = (player.x + rival.x) * 0.5;
  const cy = (player.y + rival.y) * 0.5;
  const arenaCx = state.width * 0.5;
  const arenaCy = state.height * 0.53;
  const phase = hit.phase;
  const isPracticeHit = Boolean(hit.practiceTag);

  state.rivalDepth = 52;
  state.rivalLateral = (hit.slashDir || 1) * 32;

  if (quality === 'perfect' || quality === 'good') {
    const isPerfect = quality === 'perfect';

    if (!isPracticeHit) {
      if (isPerfect) state.perfectCount++;
      else state.goodCount++;
      state.combo++;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      state.momentum = Math.min(1, state.momentum + (isPerfect ? 0.1 : 0.04));
      const dmg = hit.isFinale ? 100 : (hit.style === 'silent' ? 5.5 : 2.6);
      state.rivalHp = Math.max(0, state.rivalHp - dmg);
    }

    audio.playParry(quality, hit.style);

    player.leaveAfterimage('rgba(240, 250, 255, 0.72)');
    rival.leaveAfterimage('rgba(12, 10, 16, 0.85)');
    player.x = cx - Math.cos(player.facing) * 30;
    player.y = cy - Math.sin(player.facing) * 30;
    rival.x = cx + Math.cos(player.facing) * 30;
    rival.y = cy + Math.sin(player.facing) * 30;

    player.setPose('parry', 0.25, hit.slashDir || 1);
    rival.setPose('slash', 0.26, -(hit.slashDir || 1));
    player.flashWhite = isPerfect ? 1.0 : 0.45;
    rival.flashWhite = isPerfect ? 0.85 : 0.35;

    const orbitKick = (phase >= 3 ? 0.42 : (phase === 2 ? 0.28 : 0.14)) * (hit.slashDir >= 0 ? 1 : -1);
    state.targetArenaOrbit += orbitKick;
    vfx.addArenaSpin(isPerfect ? (0.85 + phase * 0.45) : 0.35);

    const clashAngle = Math.atan2(rival.y - player.y, rival.x - player.x);
    const sweepAngle = clashAngle + (hit.slashDir || 1) * 0.4;
    const isHeavy = hit.style === 'silent' || hit.style === 'finale' || (hit.style === 'aaab' && phase >= 1);

    if (isPerfect || isHeavy) {
      vfx.spawnFloorCrack(cx, cy, arenaCx, arenaCy, isHeavy ? 1.25 : 0.85);
      vfx.field.spawnStoneDebris(cx, cy, isHeavy ? 18 : 10, isHeavy ? 520 : 360);
    }
    vfx.field.spawnBladeSparks(cx, cy, clashAngle + Math.PI * 0.5, isPerfect ? 32 : 16, isPerfect ? '#ffe29c' : '#d8eeff', isHeavy ? 820 : 580);
    vfx.field.spawnBladeSparks(cx, cy, clashAngle - Math.PI * 0.5, isPerfect ? 20 : 10, '#ffffff', 620);

    if (phase >= 1) {
      const petalBurst = isHeavy ? 18 : 8;
      for (let i = 0; i < petalBurst; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 180 + Math.random() * 420;
        vfx.field.spawnPetal(cx, cy, Math.cos(a) * sp, Math.sin(a) * sp, phase >= 3 && Math.random() < 0.4 ? 'red_lily' : 'sakura');
      }
    }

    if (hit.style === 'finale') {
      vfx.spawnCutLine(cx, cy, -0.22, 'finale', 0.82);
      vfx.spawnCutLine(cx, cy, 0.25, 'crimson_white', 0.62);
      vfx.spawnFlashBloom(cx, cy, Math.min(state.width, state.height) * 0.48, 'white');
      vfx.spawnSlash({
        x: cx, y: cy, radius: 140,
        startAngle: sweepAngle - 2.4, endAngle: sweepAngle + 2.1,
        color: '#ffffff', accent: '#9ee6ff', thickness: 48, life: 0.44,
      });
      vfx.triggerImpact(0.12, 'finale');
      vfx.spawnCalligraphy(cx, cy - 86, isPerfect ? '剑心 · 一閃' : '一閃', '#ffffff', 1.45);
      state.hitstop = 0.095;
      state.shakeMag = 26;
      state.camZoom = 1.3;
    } else if (hit.style === 'silent') {
      vfx.spawnCutLine(cx, cy, clashAngle - 0.18, 'crimson_white', 0.44);
      vfx.spawnSlash({
        x: cx, y: cy, radius: 125 + phase * 12,
        startAngle: sweepAngle - 2.1, endAngle: sweepAngle + 1.8,
        color: '#ffffff', accent: '#ff475c', thickness: 40, life: 0.36,
      });
      vfx.spawnShockRing(cx, cy, 340, 'rgba(255, 255, 255, 0.85)', 10, 0.42);
      if (phase >= 2 && isPerfect) {
        vfx.spawnFlashBloom(cx, cy, Math.min(state.width, state.height) * 0.38, 'crimson');
      }
      vfx.triggerImpact(isPerfect ? 0.075 : 0.04, 'clash');
      vfx.spawnCalligraphy(cx, cy - 72, isPerfect ? '一閃' : '格擋', isPerfect ? '#fff5cc' : '#b2e4ff', isPerfect ? 1.25 : 0.95);
      state.hitstop = isPerfect ? 0.058 : 0.025;
      state.shakeMag = isPerfect ? 20 : 10;
      state.camZoom = isPerfect ? 1.18 : 1.07;
    } else {
      vfx.spawnSlash({
        x: cx, y: cy, radius: 98 + phase * 12,
        startAngle: sweepAngle - 1.85, endAngle: sweepAngle + 1.55,
        color: '#ffffff',
        accent: hit.style === 'aabb' ? '#6be0ff' : '#ffd88a',
        thickness: (isPerfect ? 32 : 22) + phase * 4,
        life: 0.3,
      });
      vfx.spawnShockRing(cx, cy, 180 + phase * 35, 'rgba(255, 255, 255, 0.72)', 6, 0.3);

      if (isPerfect && phase >= 2) {
        vfx.spawnCutLine(cx, cy, clashAngle + (hit.slashDir || 1) * 0.25, phase >= 3 ? 'crimson_white' : 'white', 0.26);
      }
      if (isPerfect && phase >= 3 && hit.style === 'aaab') {
        vfx.spawnFlashBloom(cx, cy, Math.min(state.width, state.height) * 0.34, 'crimson');
      }
      if (isPerfect) {
        vfx.triggerImpact(0.035 + phase * 0.01, 'clash');
      }

      const label = isPerfect ? (hit.style === 'aaab' ? '一閃' : '彈反') : '格擋';
      vfx.spawnCalligraphy(cx, cy - 58, label, isPerfect ? '#ffffff' : '#cfe2f0', isPerfect ? (1.0 + phase * 0.05) : 0.82);
      state.hitstop = isPerfect ? (0.028 + phase * 0.008) : 0;
      state.shakeMag = (isPerfect ? 10 : 5) + phase * 2.5;
      state.camZoom = state.targetCamZoom + (isPerfect ? 0.065 + phase * 0.02 : 0.025);
    }
  } else {
    // 习拍阶段失误温柔提示，不扣血、不计入正曲失误
    if (!isPracticeHit) {
      state.missCount++;
      state.combo = 0;
      state.momentum = Math.max(0.06, state.momentum - 0.22);
      state.playerHp = Math.max(6, state.playerHp - (hit.style === 'silent' ? 11 : 6));
    }

    audio.playMiss();
    rival.setPose('slash', 0.28, 1);
    player.setPose('stagger', 0.32);
    vfx.triggerImpact(0.05, 'miss');
    vfx.spawnSlash({
      x: player.x, y: player.y, radius: 86,
      startAngle: -1.6, endAngle: 1.5,
      color: '#ffdfe3', accent: '#e62238', thickness: 28, life: 0.28,
    });
    vfx.spawnCalligraphy(player.x, player.y - 60, isPracticeHit ? '再試' : '失勢', '#ff7082', 0.9);
    state.shakeMag = isPracticeHit ? 8 : 14;
  }

  evaluatePracticeProgress(hit);
  updateCombatUI();
}

function handleTap() {
  if (state.screen !== 'playing') return;
  const curBeat = getCurrentBeat();

  let best = null;
  let bestDelta = Infinity;
  for (const h of state.hits) {
    if (h.judged) continue;
    const deltaMs = (curBeat - h.beat) * BEAT_DUR * 1000;
    if (Math.abs(deltaMs) <= 185 && Math.abs(deltaMs) < Math.abs(bestDelta)) {
      best = h;
      bestDelta = deltaMs;
    }
  }

  if (best) {
    const absMs = Math.abs(bestDelta);
    if (absMs <= 82) resolveHit(best, 'perfect');
    else if (absMs <= 172) resolveHit(best, 'good');
    else resolveHit(best, 'miss');
    return;
  }

  audio.playGhostSwing();
  player.setPose('slash', 0.14, 1);
}

function sweepMissedHits(curBeat) {
  const lateBeats = 0.185 / BEAT_DUR;
  for (const h of state.hits) {
    if (!h.judged && curBeat > h.beat + lateBeats) {
      resolveHit(h, 'miss');
    }
  }
}

// 底部极简节拍环
function drawGuideRing(curBeat) {
  if (!state.showGuideRing || state.screen !== 'playing' || state.bars.length === 0) return;
  const cx = state.width * 0.5;
  const cy = state.height - 64;
  const barIdx = Math.max(0, Math.min(state.bars.length - 1, Math.floor(curBeat / 4)));
  const curBar = state.bars[barIdx];
  const beatInBar = ((curBeat % 4) + 4) % 4;

  const labels = curBar.type === 'AABB'
    ? ['A', 'A', 'B', 'B']
    : (curBar.type === 'AA_SILENT_B'
      ? ['A', 'A', '·', 'B']
      : (curBar.type === 'AAAB' ? ['A', 'A', 'A', 'B'] : ['·', '·', '·', '·']));

  ctx.save();
  ctx.translate(cx, cy);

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

  const baseR = 21;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, baseR, 0, Math.PI * 2);
  ctx.stroke();

  for (const h of state.hits) {
    if (h.judged) continue;
    const remain = h.beat - curBeat;
    if (remain > -0.14 && remain < 1.25) {
      const r = baseR + Math.max(0, remain) * 44;
      const alpha = Math.max(0, 1 - Math.abs(remain) * 0.78);
      ctx.strokeStyle = h.style === 'aabb' ? '#6be0ff' : '#ffd88a';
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
  let incomingHit = null;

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

      for (const h of state.hits) {
        if (!h.judged && curBeat >= h.beat - 0.44 && curBeat <= h.beat + 0.08) {
          incomingHit = h;
          break;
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
    // 开屏肃杀呼吸与偶发刀锋寒芒，拉满对决张力！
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
      if (onRival) {
        vfx.spawnInkPool(rival.x, rival.y, 88, 1.1);
      }
    }
  }

  let visDt = rawDt;
  if (state.hitstop > 0) {
    state.hitstop = Math.max(0, state.hitstop - rawDt);
    visDt = rawDt * 0.05;
  }

  state.beatPulse = Math.max(0, state.beatPulse - rawDt * 4.2);
  state.shakeMag *= Math.pow(0.0008, rawDt);
  state.camZoom += (state.targetCamZoom - state.camZoom) * Math.min(1, visDt * 6.5);
  state.camRoll += (state.targetCamRoll - state.camRoll) * Math.min(1, visDt * 4.2);
  state.arenaOrbit += (state.targetArenaOrbit - state.arenaOrbit) * Math.min(1, visDt * 3.8);
  state.duelistSpread += (state.targetSpread - state.duelistSpread) * Math.min(1, visDt * 4.8);
  state.rivalLateral *= Math.pow(0.04, visDt);
  state.rivalDepth *= Math.pow(0.06, visDt);

  if (state.bannerTimer > 0) {
    state.bannerTimer -= rawDt;
    if (state.bannerTimer <= 0) ui.phraseBanner.classList.remove('show');
  }
  if (state.phaseBannerFade > 0) {
    state.phaseBannerFade = Math.max(0, state.phaseBannerFade - rawDt);
  }

  const cx = state.width * 0.5;
  const cy = state.screen === 'title' ? state.height * 0.51 : state.height * 0.53;
  const arenaR = Math.min(state.width, state.height) * 0.36;
  const phase = state.currentPhase;

  const instability = state.screen === 'playing'
    ? (phase === 0 ? 0 : (phase === 1 ? 0.2 : (phase === 2 ? 0.58 : 0.95))) * (isSilentMoment ? 0.12 : 1)
    : 0.08;

  const liveRoll = state.camRoll + Math.sin(state.elapsed * 1.8) * 0.036 * instability;
  const liveZoom = state.camZoom + state.beatPulse * 0.025 * (0.25 + instability);
  const driftX = Math.sin(state.elapsed * 1.35) * 14 * instability;
  const driftY = Math.cos(state.elapsed * 1.65) * 10 * instability;

  const continuousOrbit = state.screen === 'playing' && phase >= 2
    ? state.elapsed * (phase >= 3 ? 0.36 : 0.16)
    : 0;
  const orbitAngle = state.arenaOrbit + continuousOrbit + Math.sin(state.elapsed * 0.55) * 0.05;
  const cosO = Math.cos(orbitAngle);
  const sinO = Math.sin(orbitAngle);

  const pBaseX = cx - cosO * state.duelistSpread;
  const pBaseY = cy - sinO * state.duelistSpread * 0.64;
  const rBaseX = cx + cosO * state.duelistSpread;
  const rBaseY = cy + sinO * state.duelistSpread * 0.64;

  player.targetX = pBaseX;
  player.targetY = pBaseY;

  let rivalMoveSpeed = 14;
  if (incomingHit) {
    const p = Math.max(0, Math.min(1, (curBeat - (incomingHit.beat - 0.44)) / 0.44));
    const dash = Math.pow(p, 1.8);
    const dx = pBaseX - rBaseX;
    const dy = pBaseY - rBaseY;
    const dist = Math.hypot(dx, dy) || 1;
    const stopX = pBaseX - (dx / dist) * 54;
    const stopY = pBaseY - (dy / dist) * 54;
    const perpX = -dy / dist;
    const perpY = dx / dist;
    const curve = (incomingHit.slashDir || 0) * Math.sin(p * Math.PI) * 58;

    rival.targetX = rBaseX + (stopX - rBaseX) * dash + perpX * curve;
    rival.targetY = rBaseY + (stopY - rBaseY) * dash + perpY * curve;
    rivalMoveSpeed = 30;
    if (rival.pose !== 'lunge') {
      rival.setPose('lunge', 0.32);
    }
  } else {
    const perpX = -sinO;
    const perpY = cosO * 0.64;
    rival.targetX = rBaseX + cosO * state.rivalDepth + perpX * state.rivalLateral;
    rival.targetY = rBaseY + sinO * state.rivalDepth * 0.64 + perpY * state.rivalLateral;
  }

  const windLevel = state.screen === 'title' ? 0.95 : (phase === 0 ? 0.25 : (phase === 1 ? 0.55 : (phase === 2 ? 0.95 : 1.45)));
  player.update(visDt, state.elapsed, windLevel, rival, 16);
  rival.update(visDt, state.elapsed, windLevel, player, rivalMoveSpeed);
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
    vfx.drawAttackTelegraph(ctx, state.hits, curBeat, rival, player, phase);
  }

  if (player.y < rival.y) {
    player.draw(ctx, state.beatPulse);
    rival.draw(ctx, state.beatPulse);
  } else {
    rival.draw(ctx, state.beatPulse);
    player.draw(ctx, state.beatPulse);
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
    const a = Math.min(1, state.phaseBannerFade * 0.9) * Math.min(1, (2.3 - state.phaseBannerFade) * 3.5);
    ctx.save();
    ctx.globalAlpha = a * 0.92;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.92)';
    ctx.shadowBlur = 24;
    ctx.font = '700 40px "Songti SC", "Noto Serif SC", serif';
    ctx.fillText(state.phaseBannerText, cx, state.height * 0.28);
    ctx.font = '400 12px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillStyle = 'rgba(244, 239, 230, 0.72)';
    ctx.fillText(state.phaseBannerSub, cx, state.height * 0.28 + 36);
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
  } else if (e.code === 'KeyR' && state.screen === 'playing') {
    startGame(state.skipTutorial);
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

function syncGuideButton() {
  ui.btnToggleGuide.textContent = `节拍环: ${state.showGuideRing ? '开' : '关'}`;
  ui.btnToggleGuide.classList.toggle('active', state.showGuideRing);
  ui.chkGuideRing.checked = state.showGuideRing;
}

ui.btnStartFull.addEventListener('click', () => startGame(false));
ui.btnStartSong.addEventListener('click', () => startGame(true));
ui.btnRetry.addEventListener('click', () => startGame(false));
ui.btnRetrySong.addEventListener('click', () => startGame(true));
ui.btnBackTitle.addEventListener('click', showTitle);
ui.btnRestartHud.addEventListener('click', () => startGame(state.skipTutorial));
ui.btnMenuHud.addEventListener('click', showTitle);

ui.btnSkipPractice.addEventListener('click', () => {
  if (state.screen !== 'playing') return;
  if (state.flowStage !== 'main_song' && state.flowStage !== 'done' && state.flowStage !== 'transition_to_song') {
    state.flowStage = 'transition_to_song';
    vfx.spawnCalligraphy(state.width * 0.5, state.height * 0.42, '直入正曲！', '#f5cd79', 1.15);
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

ui.btnToggleGuide.addEventListener('click', () => {
  state.showGuideRing = !state.showGuideRing;
  syncGuideButton();
});

ui.chkGuideRing.addEventListener('change', (e) => {
  state.showGuideRing = e.target.checked;
  syncGuideButton();
});

ui.offsetSlider.addEventListener('input', (e) => {
  state.audioOffsetMs = Number(e.target.value);
  ui.offsetVal.textContent = `${state.audioOffsetMs > 0 ? '+' : ''}${state.audioOffsetMs} ms`;
});
