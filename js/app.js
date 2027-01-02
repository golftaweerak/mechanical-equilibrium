/**
 * Mechanical Equilibrium 3D Lab — Main App Controller
 * Zero-Idle-GPU on-demand rAF, Retina 1:1 DPR WebGL2 + TikZ 2D + Compare + FBD,
 * 8 Auto-Checked Missions (0/8 initial), 10 Quick Scenarios,
 * Clean White 2x PNG Export, Quiz Embed Bridge & Offline PWA.
 */

import { CONCURRENT_PRESETS, solveConcurrentForces } from './core/physics-concurrent.js?v=23';
import { solveHingedBoom, solveOverhangBeam } from './core/physics-torque-boom.js?v=23';
import { solveLadderEquilibrium } from './core/physics-ladder.js?v=23';
import { solvePushBlock, solveTiltBlock } from './core/physics-slide-topple.js?v=23';
import { QUICK_SCENARIOS, ME_BRIDGE_SCHEMA, getActiveParamSubview, computeDynamicMechanismSummary } from './core/scenarios.js?v=23';
import { LAB_MISSIONS, GLOSSARY_TERMS, canUnlockMissionSolve, evaluateMission } from './core/missions.js?v=23';
import { renderOfflineStaticMath, renderOfflineMixedHtml, renderOfflineTexToHtml } from './core/math-render.js?v=23';
import { drawStaticBackdrop, getDefaultPhysicsLayers } from '../share/realworld/physics-lab-core.js?v=13';
import { G_DEFAULT } from '../share/realworld/physics-solvers.js?v=13';
import { parseSimBridgeParams } from '../share/sim-bridge.js?v=13';
import { attachSharedLabControls, initPhysicsGoldenUx, syncCameraHintTip } from '../share/physics-lab-shell.js?v=13';
import { applyExternalThemeSync, syncRangeSliderFills } from '../share/aurora-sidebar.js?v=13';
import {
  registerLabMissions,
  recordMissionComplete,
  markMissionAssisted,
  clearMissionAssisted,
  isMissionAssisted,
  recordSimInteract,
  bindSimInteractListeners
} from '../share/sim-gamification.js?v=13';
import { renderMode1Concurrent, drawLamiRatioStrip } from './render/mode1-concurrent.js?v=23';
import { renderMode2TorqueBoom } from './render/mode2-torque-boom.js?v=23';
import { renderMode3Ladder } from './render/mode3-ladder.js?v=23';
import { renderMode4SlideTopple } from './render/mode4-slide-topple.js?v=23';
import { renderModeDiagram2D } from './render/diagram-2d.js?v=23';
import { renderMiniChart } from './render/mini-chart.js?v=23';
import { renderLiveCharts } from './render/charts.js?v=23';
import { disposeEquilibriumLab3D } from './render/pbr-lab-engine.js?v=23';
import { resetCanvasOverlayRects, drawCleanLabel, getCleanLabelColors } from '../share/canvas-labels.js?v=13';

const TIP_KEY = 'me_tip_dismissed_v1';
const MISSIONS_DONE_KEY = 'me_missions_done_v1';
const LAB_KEY = 'mechanical-equilibrium';
const SPEEDS = [0.25, 0.5, 1, 2];

const SUB_VIEWS = {
  mode1: [
    { key: '1A', label: 'แรงพบกัน & ลามี' },
    { key: '1B', label: 'เทียบอัตราส่วนลามี' }
  ],
  mode2: [
    { key: '2A', label: 'คานติดบานพับยึดลวด' },
    { key: '2B', label: 'ฐานรองรับ 2 จุด' }
  ],
  mode3: [
    { key: '3A', label: 'บันไดพิงกำแพง' }
  ],
  mode4: [
    { key: '4A', label: 'ผลักแนวระดับ P' },
    { key: '4B', label: 'ค่อยๆ เอียงพื้น α' }
  ]
};

const DEFAULT_STATE = {
  activeMode: 'mode1',
  mode1SubView: '1A',
  mode2SubView: '2A',
  mode3SubView: '3A',
  mode4SubView: '4A',
  // Mode 1
  massKg: 5.0,
  theta1Deg: 45,
  theta2Deg: 45,
  tMaxN: 150,
  simTime1: 0,
  // Mode 2
  beamMassKg: 10,
  beamLengthM: 4.0,
  loadMassKg2: 15,
  boomLoadX: 2.5,
  wireAngleDeg: 37,
  supportBX: 2.6,
  overhangLoadMassKg: 12,
  overhangLoadX: 2.8,
  simTime2: 0,
  // Mode 3
  ladderLengthM: 4.0,
  ladderMassKg: 12,
  ladderAngleDeg: 60,
  ladderMuS: 0.45,
  wallMuS: 0,
  climberMassKg: 60,
  climberFrac: 0.50,
  simTime3: 0,
  // Mode 4
  blockWidthM: 0.80,
  blockHeightM: 1.60,
  blockMassKg: 10,
  blockMuS: 0.45,
  pushForceN: 25,
  pushHeightM: 0.90,
  tiltAngleDeg: 15,
  simTime4: 0,
  // Controls
  g: G_DEFAULT,
  playing: false,
  speedIdx: 2,
  splitActive: false,
  viewMode: '3d',
  showFBD: false,
  layers: {
    showForceVec: true,
    showSecondaryLabels: true,
    showMechBar: true
  }
};

function defaultCams() {
  return {
    mode1: { yawDeg: -8, pitchDeg: 12, zoom: 1.0 },
    mode2: { yawDeg: -10, pitchDeg: 12, zoom: 1.0 },
    mode3: { yawDeg: -10, pitchDeg: 14, zoom: 1.0 },
    mode4: { yawDeg: -12, pitchDeg: 14, zoom: 1.0 }
  };
}

function isDarkMode() {
  const root = document.documentElement;
  return root.classList.contains('dark')
    || root.getAttribute('data-color-mode') === 'dark'
    || root.getAttribute('data-theme') === 'dark';
}

function syncThemeMeta() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', isDarkMode() ? '#060b19' : '#eef2f9');
}

export function initMechanicalEquilibriumApp({ initAuroraSidebar, toggleColorMode }) {
  if (document.documentElement.getAttribute('data-theme') === 'night-vision') {
    document.documentElement.removeAttribute('data-theme');
  }

  const state = structuredClone(DEFAULT_STATE);
  Object.assign(state.layers, getDefaultPhysicsLayers(window.innerWidth, window.innerHeight));
  const parsedBridge = parseSimBridgeParams(window.location.search, { ...ME_BRIDGE_SCHEMA, speeds: SPEEDS });
  const isEmbed = parsedBridge.isEmbed;
  if (parsedBridge.meta.preset) {
    const sc = QUICK_SCENARIOS.find((x) => x.id === parsedBridge.meta.preset);
    if (sc?.patch) Object.assign(state, sc.patch);
  }
  Object.assign(state, parsedBridge.patch);
  if (parsedBridge.meta.mechOverride !== null) state.layers.showMechBar = parsedBridge.meta.mechOverride;
  else if (state.viewMode === 'compare') state.layers.showMechBar = false;
  const cams = defaultCams();

  let activeMissionId = null;
  let missionAttempts = 0;
  let missionHintViewed = false;
  let missionSolvedExplain = '';
  let completedMissions = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(MISSIONS_DONE_KEY) || '[]');
    if (Array.isArray(saved)) completedMissions = new Set(saved);
  } catch { /* ignore */ }
  const saveMissions = () => {
    try { localStorage.setItem(MISSIONS_DONE_KEY, JSON.stringify([...completedMissions])); } catch { /* ignore */ }
  };

  initAuroraSidebar?.({
    sidebarId: 'controlSidebar',
    toggleBtnId: 'ggSidebarToggleBtn',
    closeBtnId: 'ggSidebarCloseBtn',
    defaultOpenDesktop: !isEmbed,
    currentLab: LAB_KEY
  });

  registerLabMissions(LAB_KEY, LAB_MISSIONS.length);
  bindSimInteractListeners(LAB_KEY);

  const goldenUx = initPhysicsGoldenUx({
    storageKey: 'me_show_all_params_v1',
    glossaryTerms: GLOSSARY_TERMS,
    sidebarId: 'controlSidebar',
    popoverId: 'meTermPopover',
    showAllId: 'chkShowAllParams',
    chartsSheetBtnId: 'meChartsSheetBtn',
    onBeforeOpenSheet: () => {
      if (quickBarOpen) {
        quickBarOpen = false;
        renderQuickControls();
      }
    }
  });

  // Render glossary formulaLatex in capture phase BEFORE initPhysicsGoldenUx positions popover
  const meTermFormulaEl = document.querySelector('#meTermPopover .pl-term-popover-formula');
  const syncMeTermFormula = (e) => {
    if (!meTermFormulaEl) return;
    if ((e.type === 'pointerover' || e.type === 'focusin') && document.querySelector('[data-term].is-pinned')) return;
    const trig = e.target?.closest?.('[data-term]');
    if (!trig) return;
    const entry = GLOSSARY_TERMS[trig.getAttribute('data-term')];
    if (entry?.formulaLatex) {
      meTermFormulaEl.innerHTML = renderOfflineTexToHtml(entry.formulaLatex, false);
      meTermFormulaEl.hidden = false;
    } else {
      meTermFormulaEl.textContent = '';
      meTermFormulaEl.hidden = true;
    }
  };
  document.addEventListener('pointerover', syncMeTermFormula, true);
  document.addEventListener('focusin', syncMeTermFormula, true);
  document.addEventListener('click', syncMeTermFormula, true);

  const syncAdvancedBadgesFromState = () => {
    const d = (k) => Math.abs(Number(state[k]) - Number(DEFAULT_STATE[k])) > 1e-4 ? 1 : 0;
    goldenUx.syncAdvancedBadges({
      '1A': d('tMaxN'),
      '2A': d('beamMassKg') + d('beamLengthM'),
      '2B': d('beamMassKg') + d('beamLengthM'),
      '3A': d('climberMassKg') + d('ladderMassKg') + d('ladderLengthM') + d('wallMuS'),
      '4A': d('blockWidthM') + d('blockHeightM') + d('blockMassKg'),
      '4B': d('blockWidthM') + d('blockHeightM') + d('blockMassKg')
    });
  };

  const expandTouchedAdvanced = (patch = {}) => {
    const diff = (k) => k in patch && Math.abs(Number(patch[k]) - Number(DEFAULT_STATE[k])) > 1e-4;
    if (diff('tMaxN')) goldenUx.expandAdvancedFor('1A');
    if (diff('beamMassKg') || diff('beamLengthM')) { goldenUx.expandAdvancedFor('2A'); goldenUx.expandAdvancedFor('2B'); }
    if (diff('climberMassKg') || diff('ladderMassKg') || diff('ladderLengthM') || diff('wallMuS')) goldenUx.expandAdvancedFor('3A');
    if (diff('blockWidthM') || diff('blockHeightM') || diff('blockMassKg')) { goldenUx.expandAdvancedFor('4A'); goldenUx.expandAdvancedFor('4B'); }
  };

  const recordMissionAttempt = () => {
    if (!activeMissionId) return;
    missionAttempts += 1;
    const solveBtn = document.getElementById('meMissionSolveBtn');
    if (solveBtn) solveBtn.disabled = !canUnlockMissionSolve({ attempts: missionAttempts, hintViewed: missionHintViewed });
  };

  if (parsedBridge.meta.theme || parsedBridge.meta.shop) {
    applyExternalThemeSync({ colorMode: parsedBridge.meta.theme, shopTheme: parsedBridge.meta.shop });
  }
  syncThemeMeta();
  if (parsedBridge.meta.lock) {
    const svb = document.getElementById('meSubViewBar');
    if (svb) svb.hidden = true;
  }

  const canvas = document.getElementById('meCanvas');
  const ctx = canvas?.getContext('2d');
  const panelStage = document.getElementById('panelStage');
  const panelCharts = document.getElementById('panelCharts');
  const mechBar = document.getElementById('meMechanismBar');
  const mechToggleBtn = document.getElementById('meMechToggleBtn');
  const missionHud = document.getElementById('meMissionHud');
  const tipEl = document.getElementById('meFirstTimeTip');
  const displayPop = document.getElementById('meDisplayPopover');
  const displayBtn = document.getElementById('meDisplayBtn');
  const splitBtn = document.getElementById('meSplitBtn');
  const playBtn = document.getElementById('mePlayBtn');
  const speedBtn = document.getElementById('meSpeedBtn');
  const dockStatus = document.getElementById('meDockStatus');
  const quickWrap = document.getElementById('meQuickWrap');
  const quickBar = document.getElementById('meQuickBar');
  const quickToggleBtn = document.getElementById('meQuickToggleBtn');
  const miniCard = document.getElementById('meMiniChartCard');
  const miniCanvas = document.getElementById('meMiniChartCanvas');
  const miniCollapseBtn = document.getElementById('meMiniCollapseBtn');
  const fbdBtn = document.getElementById('meFbdBtn');
  const exportPngBtn = document.getElementById('btnExportDiagramPng');
  const chartsParamSwitch = document.getElementById('meChartsParamSwitch');
  const chartsParamWrap = document.getElementById('meChartsParamWrap');

  let sharedShell = null;
  let quickBarOpen = false;
  let miniView = 'bars';
  let miniCollapsed = window.innerWidth < 1100 || state.viewMode === 'compare';
  let chartsParamGroup = '1A';
  let last3dPaneRect = null;
  let lastFormulaTex = null;
  let lastBodyKey = null;
  let lastHudSyncTs = 0;
  let metrics = { width: 0, height: 0, dpr: 1, topSafe: 54, bottomSafe: 64 };
  const invalidateMetrics = () => { metrics.width = 0; };

  const currentCam = () => cams[state.activeMode] || cams.mode1;
  const syncGravityUi = () => {
    const gVal = Number(state.g);
    document.querySelectorAll('[data-gravity-opt]').forEach((b) => {
      const act = Math.abs(gVal - Number(b.getAttribute('data-gravity-opt'))) < 0.02;
      b.classList.toggle('is-active', act);
      b.setAttribute('aria-pressed', String(act));
    });
  };
  const syncTouchPolicy = () => sharedShell?.applyTouchPolicyToCanvas?.(canvas, null);

  function syncViewModeUi() {
    document.querySelectorAll('[data-view-mode]').forEach((b) => {
      const act = !b.disabled && b.getAttribute('data-view-mode') === state.viewMode;
      b.classList.toggle('is-active', act);
      b.setAttribute('aria-pressed', String(act));
    });
    if (fbdBtn) {
      fbdBtn.classList.toggle('is-active', Boolean(state.showFBD));
      fbdBtn.setAttribute('aria-pressed', String(Boolean(state.showFBD)));
    }
    const cFbd = document.getElementById('chkShowFbd');
    const pFbd = document.getElementById('popShowFbd');
    if (cFbd) cFbd.checked = Boolean(state.showFBD);
    if (pFbd) pFbd.checked = Boolean(state.showFBD);
    if (exportPngBtn) exportPngBtn.hidden = state.viewMode === '3d';
    syncTouchPolicy();
    syncCameraHintTip({ state });
  }

  function syncMiniChartUi() {
    if (!miniCard) return;
    const sv = getActiveParamSubview(state);
    const hasBottomStrip = sv === '1B';
    const quickObscures = quickBarOpen && window.innerWidth < 1100;
    miniCard.hidden = state.activeMode === 'charts' || quickObscures;
    const effCollapsed = miniCollapsed || hasBottomStrip || state.splitActive;
    miniCard.classList.toggle('is-collapsed', effCollapsed);
    if (splitBtn) {
      splitBtn.textContent = state.splitActive ? 'ย่อ' : 'ขยาย';
      splitBtn.setAttribute('aria-pressed', String(state.splitActive));
    }
    if (miniCollapseBtn) {
      miniCollapseBtn.textContent = effCollapsed ? 'กราฟ' : 'พับ';
      miniCollapseBtn.setAttribute('aria-expanded', String(!effCollapsed));
    }
    document.querySelectorAll('.pl-mini-tab').forEach((tab) => {
      const act = tab.getAttribute('data-mini-view') === miniView;
      tab.classList.toggle('is-active', act);
      tab.setAttribute('aria-selected', String(act));
    });
  }

  function syncMechToggleBtn() {
    if (!mechToggleBtn) return;
    const isVisible = Boolean(
      mechBar && !mechBar.hidden && state.activeMode !== 'charts' &&
      (window.innerWidth >= 1100 || mechBar.classList.contains('is-user-shown'))
    );
    mechToggleBtn.classList.toggle('is-active', isVisible);
    mechToggleBtn.setAttribute('aria-pressed', String(isVisible));
  }

  function setMechBarVisible(show) {
    state.layers.showMechBar = show;
    if (mechBar) {
      mechBar.hidden = !show;
      if (window.innerWidth < 1100) mechBar.classList.toggle('is-user-shown', show);
      else mechBar.classList.remove('is-user-shown');
    }
    const chk = document.getElementById('chkShowMechBar');
    const pop = document.getElementById('popShowMechBar');
    if (chk) chk.checked = show;
    if (pop) pop.checked = show;
    syncMechToggleBtn();
    invalidateMetrics();
  }

  function ensureMetrics() {
    if (!canvas) return metrics;
    if (metrics.width > 0 && metrics.height > 0) return metrics;
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, isEmbed ? 1.5 : 2);
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    metrics = { width: w, height: h, dpr, topSafe: 54, bottomSafe: 64 };
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const topEl = document.querySelector('.pl-stage-top');
    let topH = topEl ? Math.round(topEl.getBoundingClientRect().height + 14) : 54;
    const fbNotice = document.getElementById('plWebglFallbackNotice');
    if (fbNotice && !fbNotice.hidden) {
      const fbBot = fbNotice.getBoundingClientRect().bottom - (panelStage ? panelStage.getBoundingClientRect().top : 0);
      topH = Math.max(topH, Math.ceil(fbBot) + 8);
    }
    metrics.topSafe = Math.max(48, topH);
    if (window.innerWidth <= 1099 && window.innerHeight >= 541 && document.body.classList.contains('gg-sidebar-open')) {
      metrics.bottomSafe = 8;
    } else {
      const dockEl = document.getElementById('meControlDock');
      const dockTop = dockEl ? dockEl.getBoundingClientRect().top : window.innerHeight - 58;
      const stageBot = panelStage ? panelStage.getBoundingClientRect().bottom : window.innerHeight;
      let bottomSafe = Math.max(58, Math.round(stageBot - dockTop) + 8);
      if (missionHud && !missionHud.hidden) {
        const mRect = missionHud.getBoundingClientRect();
        if (mRect.height > 0) {
          bottomSafe = Math.max(bottomSafe, Math.min(Math.round(h * 0.42), Math.ceil(stageBot - mRect.top) + 12));
        }
      }
      metrics.bottomSafe = bottomSafe;
    }
    return metrics;
  }

  function drawCurrent() {
    resetCanvasOverlayRects();
    if (!ctx || state.activeMode === 'charts') {
      if (state.activeMode === 'charts') renderLiveCharts(state, isDarkMode());
      return;
    }
    const m = ensureMetrics();
    ctx.setTransform(m.dpr, 0, 0, m.dpr, 0, 0);
    const isDark = isDarkMode();
    const pal = getCleanLabelColors(isDark);
    drawStaticBackdrop(ctx, m.width, m.height, isDark);

    const rect = { x: 0, y: m.topSafe, w: m.width, h: Math.max(120, m.height - m.topSafe - m.bottomSafe) };

    const render3DInto = (targetRect, opts = {}) => {
      const cam = currentCam();
      ctx.save();
      ctx.beginPath(); ctx.rect(targetRect.x, targetRect.y, targetRect.w, targetRect.h); ctx.clip();
      let res = null;
      if (state.activeMode === 'mode1') res = renderMode1Concurrent(ctx, targetRect, state, cam, { isDark, ...opts });
      else if (state.activeMode === 'mode2') res = renderMode2TorqueBoom(ctx, targetRect, state, cam, { isDark, ...opts });
      else if (state.activeMode === 'mode3') res = renderMode3Ladder(ctx, targetRect, state, cam, { isDark, ...opts });
      else res = renderMode4SlideTopple(ctx, targetRect, state, cam, { isDark, ...opts });
      if (res && res.fellBack) {
        sharedShell?.handleWebGLFallback?.(true);
        renderModeDiagram2D(ctx, targetRect, state, { isDark, compact: targetRect.w < 540, ...opts });
      }
      ctx.restore();
    };

    last3dPaneRect = null;
    if (state.viewMode === 'diagram') {
      renderModeDiagram2D(ctx, rect, state, { isDark, compact: rect.w < 540 });
    } else if (state.viewMode === 'compare') {
      const sv = getActiveParamSubview(state);
      const hasStrip = sv === '1B';
      const bottomH = hasStrip ? 56 : 0;
      const panesRect = bottomH > 0 ? { x: rect.x, y: rect.y, w: rect.w, h: Math.max(120, rect.h - bottomH - 6) } : rect;
      const sideBySide = panesRect.w >= 768;
      const r3d = sideBySide
        ? { x: panesRect.x, y: panesRect.y, w: Math.floor(panesRect.w * 0.5), h: panesRect.h }
        : { x: panesRect.x, y: panesRect.y, w: panesRect.w, h: Math.floor(panesRect.h * 0.5) };
      const rDiag = sideBySide
        ? { x: panesRect.x + Math.floor(panesRect.w * 0.5), y: panesRect.y, w: Math.ceil(panesRect.w * 0.5), h: panesRect.h }
        : { x: panesRect.x, y: panesRect.y + Math.floor(panesRect.h * 0.5), w: panesRect.w, h: Math.ceil(panesRect.h * 0.5) };
      last3dPaneRect = r3d;
      render3DInto(r3d, { hideBottomPanel: hasStrip, compact: true });
      renderModeDiagram2D(ctx, rDiag, state, { isDark, compact: true, hideBottomPanel: hasStrip, hideHeader: true });

      ctx.save();
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.36)' : 'rgba(15,23,42,0.24)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      if (sideBySide) { ctx.moveTo(rDiag.x, panesRect.y); ctx.lineTo(rDiag.x, panesRect.y + panesRect.h); }
      else { ctx.moveTo(panesRect.x, rDiag.y); ctx.lineTo(panesRect.x + panesRect.w, rDiag.y); }
      ctx.stroke();
      ctx.restore();
      drawCleanLabel(ctx, 'จำลอง', r3d.x + r3d.w - 14, r3d.y + r3d.h - 14, r3d, { isDark, align: 'right', tier: 'secondary', fontSize: 10.5, weight: '700', palette: pal });
      drawCleanLabel(ctx, 'Diagram', rDiag.x + 14, rDiag.y + rDiag.h - 14, rDiag, { isDark, align: 'left', tier: 'secondary', fontSize: 10.5, weight: '700', palette: pal });

      if (hasStrip) {
        const sol = solveConcurrentForces({ massKg: state.massKg, theta1Deg: state.theta1Deg, theta2Deg: state.theta2Deg, tMaxN: state.tMaxN, g: state.g });
        const rightReserve = rect.w >= 540 ? 172 : 16;
        drawLamiRatioStrip(ctx, { x: rect.x + 16, y: panesRect.y + panesRect.h + 4, w: Math.max(160, rect.w - 16 - rightReserve), h: 48 }, sol, { isDark, pal, compact: rect.w < 460 });
      }
    } else {
      last3dPaneRect = rect;
      render3DInto(rect);
    }

    if (state.splitActive && panelCharts && !panelCharts.hidden) renderLiveCharts(state, isDark);
    if (miniCard && !miniCard.hidden && !miniCard.classList.contains('is-collapsed') && miniCanvas) {
      renderMiniChart(miniCanvas, state, { view: miniView, isDark });
    }
  }

  function renderSubViewBar() {
    const bar = document.getElementById('meSubViewBar');
    if (!bar) return;
    const list = SUB_VIEWS[state.activeMode] || [];
    bar.hidden = list.length === 0;
    const activeKey = getActiveParamSubview(state);
    bar.innerHTML = '';
    list.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pl-chip-btn${activeKey === item.key ? ' is-active' : ''}`;
      btn.setAttribute('data-subview', item.key);
      btn.setAttribute('aria-pressed', String(activeKey === item.key));
      btn.textContent = item.label;
      btn.addEventListener('click', () => {
        if (state.activeMode === 'mode1') state.mode1SubView = item.key;
        else if (state.activeMode === 'mode2') state.mode2SubView = item.key;
        else if (state.activeMode === 'mode3') state.mode3SubView = item.key;
        else if (state.activeMode === 'mode4') state.mode4SubView = item.key;
        syncSidebarParamGroups();
        renderSubViewBar();
        renderQuickControls();
        syncMiniChartUi();
        invalidateMetrics();
        updateHudAndReadouts();
        drawCurrent();
      });
      bar.appendChild(btn);
    });
    invalidateMetrics();
  }

  function syncChartsCardHighlight() {
    const g = chartsParamGroup || '1A';
    const focusId = g === '1A' ? 'meChartConcurrent' : (g === '2A' ? 'meChartBoom' : (g === '3A' ? 'meChartLadder' : 'meChartSlideTopple'));
    document.querySelectorAll('#panelCharts .pl-chart-card').forEach((card) => {
      card.classList.toggle('is-chart-focus', Boolean(card.querySelector(`#${focusId}`)));
    });
  }

  function syncSidebarParamGroups() {
    const isCharts = state.activeMode === 'charts';
    if (chartsParamSwitch) chartsParamSwitch.hidden = !isCharts;
    if (chartsParamWrap) chartsParamWrap.hidden = !isCharts;
    document.body.classList.toggle('is-charts-mode', isCharts);
    const sv = isCharts ? chartsParamGroup : getActiveParamSubview(state);
    document.querySelectorAll('[data-chart-param]').forEach((b) => {
      b.classList.toggle('is-active', b.getAttribute('data-chart-param') === chartsParamGroup);
    });
    document.querySelectorAll('.pl-subview-group').forEach((grp) => {
      const tag = grp.getAttribute('data-param-subview');
      let show = false;
      if (tag === '1A' && (sv === '1A' || sv === '1B')) show = true;
      else if (tag === sv) show = true;
      grp.hidden = !show;
    });
    syncChartsCardHighlight();
  }

  function syncControlsFromState() {
    const setRange = (id, val, text) => {
      const el = document.getElementById(id);
      if (el) el.value = String(val);
      const valEl = document.getElementById(`${id}Val`);
      if (valEl) valEl.textContent = text;
    };
    setRange('slMassKg', state.massKg, `${Number(state.massKg).toFixed(1)} kg`);
    setRange('slTheta1', state.theta1Deg, `${Number(state.theta1Deg).toFixed(0)}°`);
    setRange('slTheta2', state.theta2Deg, `${Number(state.theta2Deg).toFixed(0)}°`);
    setRange('slTMax', state.tMaxN, `${Number(state.tMaxN).toFixed(0)} N`);
    document.querySelectorAll('[data-concurrent-preset]').forEach((b) => {
      const p = CONCURRENT_PRESETS[b.getAttribute('data-concurrent-preset')];
      const act = Boolean(p && Math.abs(p.theta1Deg - state.theta1Deg) < 0.5 && Math.abs(p.theta2Deg - state.theta2Deg) < 0.5);
      b.classList.toggle('is-active', act);
      b.setAttribute('aria-pressed', String(act));
    });

    const bL = state.beamLengthM;
    const slBX = document.getElementById('slBoomX'); if (slBX) slBX.max = String(bL);
    const slOX = document.getElementById('slOverhangX'); if (slOX) slOX.max = String(bL);
    const slSX = document.getElementById('slSupportBX'); if (slSX) slSX.max = String(Math.max(1.5, bL - 0.5));
    if (state.boomLoadX > bL) state.boomLoadX = bL;
    if (state.overhangLoadX > bL) state.overhangLoadX = bL;
    if (state.supportBX > bL - 0.5) state.supportBX = Math.max(1.4, bL - 0.5);

    setRange('slLoadMass2A', state.loadMassKg2, `${Number(state.loadMassKg2).toFixed(0)} kg`);
    setRange('slBoomX', state.boomLoadX, `${Number(state.boomLoadX).toFixed(1)} m`);
    setRange('slWirePhi', state.wireAngleDeg, `${Number(state.wireAngleDeg).toFixed(0)}°`);
    setRange('slBeamMass', state.beamMassKg, `${Number(state.beamMassKg).toFixed(0)} kg`);
    setRange('slBeamLen', state.beamLengthM, `${Number(state.beamLengthM).toFixed(1)} m`);
    setRange('slOverhangM', state.overhangLoadMassKg, `${Number(state.overhangLoadMassKg).toFixed(0)} kg`);
    setRange('slOverhangX', state.overhangLoadX, `${Number(state.overhangLoadX).toFixed(1)} m`);
    setRange('slSupportBX', state.supportBX, `${Number(state.supportBX).toFixed(1)} m`);
    setRange('slBeamMass2B', state.beamMassKg, `${Number(state.beamMassKg).toFixed(0)} kg`);
    setRange('slBeamLen2B', state.beamLengthM, `${Number(state.beamLengthM).toFixed(1)} m`);

    setRange('slLadderTheta', state.ladderAngleDeg, `${Number(state.ladderAngleDeg).toFixed(0)}°`);
    setRange('slLadderMuS', state.ladderMuS, Number(state.ladderMuS).toFixed(2));
    setRange('slClimberFrac', state.climberFrac, Number(state.climberFrac).toFixed(2));
    setRange('slClimberMass', state.climberMassKg, `${Number(state.climberMassKg).toFixed(0)} kg`);
    setRange('slLadderMass', state.ladderMassKg, `${Number(state.ladderMassKg).toFixed(0)} kg`);
    setRange('slLadderLen', state.ladderLengthM, `${Number(state.ladderLengthM).toFixed(1)} m`);
    setRange('slWallMu', state.wallMuS, Number(state.wallMuS).toFixed(2));

    const slPY = document.getElementById('slPushY'); if (slPY) slPY.max = String(state.blockHeightM);
    if (state.pushHeightM > state.blockHeightM) state.pushHeightM = state.blockHeightM;
    setRange('slPushForce', state.pushForceN, `${Number(state.pushForceN).toFixed(0)} N`);
    setRange('slPushY', state.pushHeightM, `${Number(state.pushHeightM).toFixed(2)} m`);
    setRange('slBlockMu4A', state.blockMuS, Number(state.blockMuS).toFixed(2));
    setRange('slBlockW4A', state.blockWidthM, `${Number(state.blockWidthM).toFixed(2)} m`);
    setRange('slBlockH4A', state.blockHeightM, `${Number(state.blockHeightM).toFixed(2)} m`);
    setRange('slBlockM4A', state.blockMassKg, `${Number(state.blockMassKg).toFixed(0)} kg`);
    setRange('slTiltAlpha', state.tiltAngleDeg, `${Number(state.tiltAngleDeg).toFixed(0)}°`);
    setRange('slBlockMu4B', state.blockMuS, Number(state.blockMuS).toFixed(2));
    setRange('slBlockW4B', state.blockWidthM, `${Number(state.blockWidthM).toFixed(2)} m`);
    setRange('slBlockH4B', state.blockHeightM, `${Number(state.blockHeightM).toFixed(2)} m`);
    setRange('slBlockM4B', state.blockMassKg, `${Number(state.blockMassKg).toFixed(0)} kg`);

    syncAdvancedBadgesFromState();
    const syncChk = (a, b, val) => {
      const ea = document.getElementById(a); if (ea) ea.checked = val;
      const eb = document.getElementById(b); if (eb) eb.checked = val;
    };
    syncChk('chkShowForce', 'popShowForce', state.layers.showForceVec);
    syncChk('chkShowSecondary', 'popShowSecondary', state.layers.showSecondaryLabels);
    syncChk('chkShowMechBar', 'popShowMechBar', state.layers.showMechBar);

    if (speedBtn) speedBtn.textContent = `${SPEEDS[state.speedIdx]}×`;
    playBtn?.classList.toggle('is-playing', state.playing);
    syncRangeSliderFills(document);
  }

  function renderQuickControls() {
    if (!quickWrap || !quickBar) return;
    const show = window.innerWidth < 1100 && quickBarOpen && state.activeMode !== 'charts';
    const wasOpen = Boolean(panelStage?.classList.contains('pl-quick-open'));
    quickWrap.hidden = !show;
    panelStage?.classList.toggle('pl-quick-open', show);
    if (wasOpen !== show) invalidateMetrics();
    quickToggleBtn?.setAttribute('aria-expanded', String(show));
    if (!show) return;

    const sv = getActiveParamSubview(state);
    const slider = (key, label, min, max, step, val, unit = '') => (
      `<div class="pl-quick-slider"><label for="qq_${key}">${label}</label>` +
      `<input id="qq_${key}" type="range" aria-label="${label.replace(/<[^>]+>/g, '')}" data-qq-key="${key}" min="${min}" max="${max}" step="${step}" value="${val}">` +
      `<span class="pl-quick-val" id="qqv_${key}">${Number(val).toFixed(step < 0.1 ? 2 : (step < 1 ? 1 : 0))}${unit}</span></div>`
    );
    let html = '';
    if (sv === '1A' || sv === '1B') {
      html = slider('theta1Deg', 'θ<sub>1</sub>', 0, 85, 1, state.theta1Deg, '°') + slider('theta2Deg', 'θ<sub>2</sub>', 0, 85, 1, state.theta2Deg, '°');
    } else if (sv === '2A') {
      html = slider('boomLoadX', 'ระยะ x', 0.2, state.beamLengthM, 0.1, state.boomLoadX, ' m') + slider('wireAngleDeg', 'มุม φ', 15, 75, 1, state.wireAngleDeg, '°');
    } else if (sv === '2B') {
      html = slider('overhangLoadX', 'ตำแหน่ง x', 0, state.beamLengthM, 0.1, state.overhangLoadX, ' m') + slider('supportBX', 'จุด B', 1.4, Math.max(1.5, state.beamLengthM - 0.5), 0.1, state.supportBX, ' m');
    } else if (sv === '3A') {
      html = slider('ladderAngleDeg', 'มุม θ', 20, 82, 1, state.ladderAngleDeg, '°') + slider('ladderMuS', 'μ<sub>s</sub>', 0.1, 1.0, 0.05, state.ladderMuS);
    } else if (sv === '4A') {
      html = slider('pushForceN', 'แรง P', 0, 120, 1, state.pushForceN, ' N') + slider('pushHeightM', 'สูง y', 0.1, state.blockHeightM, 0.05, state.pushHeightM, ' m');
    } else {
      html = slider('tiltAngleDeg', 'มุม α', 0, 55, 1, state.tiltAngleDeg, '°') + slider('blockMuS', 'μ<sub>s</sub>', 0.1, 1.0, 0.05, state.blockMuS);
    }
    quickBar.innerHTML = html + `<div class="pl-quick-row"><button type="button" class="pl-quick-sheet-btn" data-qq-open-sheet="1">ปรับค่าทั้งหมด</button></div>`;
    quickBar.querySelector('[data-qq-open-sheet]')?.addEventListener('click', () => goldenUx.openBottomSheet());
    quickBar.querySelectorAll('input[data-qq-key]').forEach((inp) => {
      const k = inp.getAttribute('data-qq-key');
      inp.addEventListener('input', () => {
        state[k] = Number(inp.value);
        recordMissionAttempt();
        syncControlsFromState();
        const vEl = document.getElementById(`qqv_${k}`);
        if (vEl) {
          const stp = Number(inp.step || 1);
          const u = k.includes('Deg') ? '°' : (k === 'pushForceN' ? ' N' : (k.includes('Mu') ? '' : ' m'));
          vEl.textContent = `${Number(state[k]).toFixed(stp < 0.1 ? 2 : (stp < 1 ? 1 : 0))}${u}`;
        }
        updateHudAndReadouts();
        drawCurrent();
      });
    });
    syncRangeSliderFills(quickBar);
  }

  function updateHudAndReadouts() {
    const sum = computeDynamicMechanismSummary(state);
    const titleEl = document.getElementById('meMechTitle');
    const formulaEl = document.getElementById('meMechFormula');
    const bodyEl = document.getElementById('meMechBody');
    if (titleEl) titleEl.textContent = sum.titleTh;
    if (formulaEl) {
      const fTex = sum.formulaTex || '';
      if (fTex !== lastFormulaTex) {
        lastFormulaTex = fTex;
        if (fTex) { formulaEl.innerHTML = renderOfflineTexToHtml(fTex, false); formulaEl.hidden = false; }
        else { formulaEl.textContent = ''; formulaEl.hidden = true; }
      }
    }
    if (bodyEl) {
      const bKey = sum.bodyTex || sum.bodyTh || '';
      if (bKey !== lastBodyKey) {
        lastBodyKey = bKey;
        if (sum.bodyTex) bodyEl.innerHTML = renderOfflineMixedHtml(sum.bodyTex);
        else bodyEl.textContent = sum.bodyTh || '';
      }
    }
    syncMechToggleBtn();

    if (dockStatus) {
      const sv = getActiveParamSubview(state);
      let statusTex = '';
      if (sv === '1A' || sv === '1B') {
        const s = solveConcurrentForces({ massKg: state.massKg, theta1Deg: state.theta1Deg, theta2Deg: state.theta2Deg, tMaxN: state.tMaxN, g: state.g });
        statusTex = s.isSnapped ? 'เชือกขาด! ($T > T_{\\max}$)' : `$T_1$ ${s.t1.toFixed(1)} N • $T_2$ ${s.t2.toFixed(1)} N`;
      } else if (sv === '2A') {
        const s = solveHingedBoom({ beamMassKg: state.beamMassKg, beamLengthM: state.beamLengthM, loadMassKg: state.loadMassKg2, loadX: state.boomLoadX, wireAngleDeg: state.wireAngleDeg, g: state.g });
        statusTex = `$T$ ${s.wireT.toFixed(1)} N • $R$ ${s.R.toFixed(1)} N`;
      } else if (sv === '2B') {
        const s = solveOverhangBeam({ beamMassKg: state.beamMassKg, beamLengthM: state.beamLengthM, supportBX: state.supportBX, loadMassKg: state.overhangLoadMassKg, loadX: state.overhangLoadX, g: state.g });
        statusTex = s.isTipping ? 'คานเริ่มกระดก! ($N_A = 0$)' : `$N_A$ ${s.NA.toFixed(0)} N • $N_B$ ${s.NB.toFixed(0)} N`;
      } else if (sv === '3A') {
        const s = solveLadderEquilibrium({ ladderLengthM: state.ladderLengthM, ladderMassKg: state.ladderMassKg, ladderAngleDeg: state.ladderAngleDeg, muS: state.ladderMuS, wallMuS: state.wallMuS, climberMassKg: state.climberMassKg, climberFrac: state.climberFrac, g: state.g });
        statusTex = s.isSlipping ? 'บันไดไถล!' : `$f_s$ ${s.fsActual.toFixed(0)} N • $\\theta_{\\min}$ ${s.thetaMinDeg.toFixed(1)}°`;
      } else if (sv === '4A') {
        const s = solvePushBlock({ widthM: state.blockWidthM, heightM: state.blockHeightM, massKg: state.blockMassKg, muS: state.blockMuS, pushForceN: state.pushForceN, pushHeightM: state.pushHeightM, g: state.g });
        statusTex = s.regime === 'toppling' ? 'ล้มคว่ำ!' : (s.regime === 'sliding' ? 'ไถล!' : `$x_N$ ${s.xN.toFixed(2)} m`);
      } else {
        const s = solveTiltBlock({ widthM: state.blockWidthM, heightM: state.blockHeightM, massKg: state.blockMassKg, muS: state.blockMuS, tiltAngleDeg: state.tiltAngleDeg, g: state.g });
        statusTex = s.regime === 'toppling' ? 'ล้มคว่ำก่อน!' : (s.regime === 'sliding' ? 'ไถลก่อน!' : `$\\alpha$ ${s.tiltAngleDeg.toFixed(0)}°`);
      }
      dockStatus.innerHTML = renderOfflineMixedHtml(statusTex);
    }

    const progressEl = document.getElementById('meMissionProgress');
    if (progressEl) progressEl.textContent = `ภารกิจสำเร็จ ${completedMissions.size}/${LAB_MISSIONS.length}`;

    if (activeMissionId) {
      const m = LAB_MISSIONS.find((x) => x.id === activeMissionId);
      const ev = evaluateMission(activeMissionId, state);
      if (m && ev) {
        if (ev.completed) {
          const assisted = isMissionAssisted(LAB_KEY, m.id);
          if (!assisted) {
            completedMissions.add(m.id);
            saveMissions();
          }
          recordMissionComplete(LAB_KEY, m.id, { solvedBySelf: !assisted });
          if (!missionSolvedExplain && m.solveExplanationTh) missionSolvedExplain = m.solveExplanationTh;
        }
        if (progressEl) progressEl.textContent = `ภารกิจสำเร็จ ${completedMissions.size}/${LAB_MISSIONS.length}`;
        document.getElementById('meMissionHudTitle').innerHTML = renderOfflineMixedHtml(m.titleTh);
        document.getElementById('meMissionHudGoal').innerHTML = renderOfflineMixedHtml(m.goalTh);
        document.getElementById('meMissionHudHint').innerHTML = renderOfflineMixedHtml(m.hintTh);
        const passCount = ev.checks.filter((c) => c.pass).length;
        document.getElementById('meMissionHudBadge').textContent = `ขั้นตอนย่อย ${passCount}/${ev.checks.length}`;
        const solveBtn = document.getElementById('meMissionSolveBtn');
        if (solveBtn) solveBtn.disabled = !(ev.completed || canUnlockMissionSolve({ attempts: missionAttempts, hintViewed: missionHintViewed }));
        const expEl = document.getElementById('meMissionHudExplain');
        if (expEl) { expEl.textContent = missionSolvedExplain; expEl.hidden = !missionSolvedExplain; }
        const ul = document.getElementById('meMissionHudChecks');
        ul.innerHTML = '';
        ev.checks.forEach((c) => {
          const li = document.createElement('li');
          li.className = c.pass ? 'is-pass' : '';
          li.innerHTML = renderOfflineMixedHtml(`${c.pass ? '[ผ่าน] ' : ''}${c.label}`);
          ul.appendChild(li);
        });
        renderMissionsList();
      }
    }
  }

  function renderMissionsList() {
    const host = document.getElementById('meMissionList');
    if (!host) return;
    host.innerHTML = '';
    LAB_MISSIONS.forEach((m) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pl-mission-btn${completedMissions.has(m.id) ? ' is-done' : ''}`;
      const strong = document.createElement('strong');
      strong.innerHTML = renderOfflineMixedHtml(m.titleTh);
      const small = document.createElement('small');
      small.innerHTML = completedMissions.has(m.id) ? 'สำเร็จแล้ว • แตะเพื่อทบทวน' : renderOfflineMixedHtml(m.goalTh);
      btn.append(strong, small);
      btn.addEventListener('click', () => {
        activeMissionId = m.id;
        missionAttempts = 0;
        missionHintViewed = false;
        missionSolvedExplain = '';
        if (missionHud) missionHud.hidden = false;
        setMechBarVisible(false);
        document.getElementById('meMissionHudHint').hidden = true;
        const expEl = document.getElementById('meMissionHudExplain');
        if (expEl) { expEl.textContent = ''; expEl.hidden = true; }
        if (m.startPatch && !completedMissions.has(m.id)) {
          clearMissionAssisted(LAB_KEY, m.id);
          Object.assign(state, m.startPatch);
          syncControlsFromState();
        }
        expandTouchedAdvanced(m.startPatch || {});
        if (m.solvePatch.activeMode) switchMode(m.solvePatch.activeMode, true);
        if (window.innerWidth < 1100) document.getElementById('ggSidebarCloseBtn')?.click();
        updateHudAndReadouts();
      });
      host.appendChild(btn);
    });
  }

  function renderScenariosList() {
    const host = document.getElementById('meScenarioList');
    if (!host) return;
    host.innerHTML = '';
    QUICK_SCENARIOS.forEach((sc) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pl-preset-btn';
      const strong = document.createElement('strong');
      strong.innerHTML = renderOfflineMixedHtml(sc.titleTh);
      const small = document.createElement('small');
      small.innerHTML = renderOfflineMixedHtml(sc.descTh);
      btn.append(strong, small);
      btn.addEventListener('click', () => {
        Object.assign(state, sc.patch);
        expandTouchedAdvanced(sc.patch);
        if (sc.patch.activeMode) switchMode(sc.patch.activeMode, false);
        syncControlsFromState();
        syncSidebarParamGroups();
        renderSubViewBar();
        renderQuickControls();
        updateHudAndReadouts();
        drawCurrent();
        if (window.innerWidth < 1100) document.getElementById('ggSidebarCloseBtn')?.click();
      });
      host.appendChild(btn);
    });
  }

  function switchMode(mode, keepMission = false) {
    goldenUx.closePopover();
    state.activeMode = mode;
    if (!keepMission && mode === 'charts' && state.splitActive) setSplitMode(false);
    document.querySelectorAll('[role="tab"][data-mode]').forEach((tab) => {
      tab.setAttribute('aria-selected', String(tab.getAttribute('data-mode') === mode));
    });
    if (panelStage) panelStage.hidden = mode === 'charts';
    if (panelCharts) panelCharts.hidden = mode !== 'charts' && !state.splitActive;

    syncSidebarParamGroups();
    renderSubViewBar();
    renderQuickControls();
    syncMiniChartUi();
    updateHudAndReadouts();
    invalidateMetrics();
    drawCurrent();
  }

  function setSplitMode(active) {
    if (active && window.innerWidth < 1100) {
      switchMode('charts');
      return;
    }
    const next = Boolean(active) && window.innerWidth >= 1100;
    state.splitActive = next;
    document.body.classList.toggle('pl-split-active', next);
    splitBtn?.setAttribute('aria-pressed', String(next));
    splitBtn?.classList.toggle('is-active', next);
    if (next) {
      if (state.activeMode === 'charts') state.activeMode = 'mode1';
      if (panelStage) panelStage.hidden = false;
      if (panelCharts) panelCharts.hidden = false;
      setMechBarVisible(false);
      document.getElementById('ggSidebarCloseBtn')?.click();
    } else if (panelCharts && state.activeMode !== 'charts') {
      panelCharts.hidden = true;
    }
    syncMiniChartUi();
    invalidateMetrics();
    drawCurrent();
  }

  window.matchMedia('(max-width: 1099px)').addEventListener?.('change', (e) => {
    if (e.matches && state.splitActive) setSplitMode(false);
  });

  // Strict On-Demand rAF loop (Zero-Idle-GPU)
  let rafId = 0;
  let lastTs = 0;
  function stepAnimation(ts) {
    if (!state.playing) { rafId = 0; lastTs = 0; return; }
    if (!lastTs) lastTs = ts;
    const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    const dt = rawDt * SPEEDS[state.speedIdx];

    if (state.activeMode === 'mode1') state.simTime1 = (state.simTime1 + dt) % 2.2;
    else if (state.activeMode === 'mode2') state.simTime2 = (state.simTime2 + dt) % 2.5;
    else if (state.activeMode === 'mode3') state.simTime3 = (state.simTime3 + dt) % 2.6;
    else if (state.activeMode === 'mode4') state.simTime4 = (state.simTime4 + dt) % 2.6;

    drawCurrent();
    if (!lastHudSyncTs || ts - lastHudSyncTs >= 90) {
      lastHudSyncTs = ts;
      updateHudAndReadouts();
    }
    rafId = requestAnimationFrame(stepAnimation);
  }

  function setPlaying(play) {
    state.playing = Boolean(play);
    playBtn?.classList.toggle('is-playing', state.playing);
    playBtn?.setAttribute('aria-pressed', String(state.playing));
    playBtn?.setAttribute('aria-label', state.playing ? 'หยุดชั่วคราว' : 'เล่นการจำลอง');
    if (state.playing && !rafId) { lastTs = 0; rafId = requestAnimationFrame(stepAnimation); }
    else if (!state.playing && rafId) { cancelAnimationFrame(rafId); rafId = 0; lastTs = 0; }
  }

  // Bind UI
  document.querySelectorAll('[role="tab"][data-mode]').forEach((tab) => {
    tab.addEventListener('click', () => switchMode(tab.getAttribute('data-mode')));
  });
  document.querySelectorAll('.pl-sb-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      goldenUx.closePopover();
      const target = btn.getAttribute('data-sb-tab');
      document.querySelectorAll('.pl-sb-tab').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('.pl-sb-pane').forEach((p) => {
        p.hidden = p.getAttribute('data-sb-pane') !== target;
      });
    });
  });

  const bindRange = (id, key, resetTimeKey = null) => {
    const el = document.getElementById(id);
    el?.addEventListener('input', () => {
      state[key] = Number(el.value);
      if (resetTimeKey) state[resetTimeKey] = 0;
      recordMissionAttempt();
      syncControlsFromState();
      updateHudAndReadouts();
      drawCurrent();
    });
  };
  bindRange('slMassKg', 'massKg', 'simTime1');
  bindRange('slTheta1', 'theta1Deg', 'simTime1');
  bindRange('slTheta2', 'theta2Deg', 'simTime1');
  bindRange('slTMax', 'tMaxN', 'simTime1');
  bindRange('slLoadMass2A', 'loadMassKg2');
  bindRange('slBoomX', 'boomLoadX');
  bindRange('slWirePhi', 'wireAngleDeg');
  bindRange('slBeamMass', 'beamMassKg');
  bindRange('slBeamLen', 'beamLengthM');
  bindRange('slOverhangM', 'overhangLoadMassKg', 'simTime2');
  bindRange('slOverhangX', 'overhangLoadX', 'simTime2');
  bindRange('slSupportBX', 'supportBX', 'simTime2');
  bindRange('slBeamMass2B', 'beamMassKg', 'simTime2');
  bindRange('slBeamLen2B', 'beamLengthM', 'simTime2');
  bindRange('slLadderTheta', 'ladderAngleDeg', 'simTime3');
  bindRange('slLadderMuS', 'ladderMuS', 'simTime3');
  bindRange('slClimberFrac', 'climberFrac', 'simTime3');
  bindRange('slClimberMass', 'climberMassKg', 'simTime3');
  bindRange('slLadderMass', 'ladderMassKg', 'simTime3');
  bindRange('slLadderLen', 'ladderLengthM', 'simTime3');
  bindRange('slWallMu', 'wallMuS', 'simTime3');
  bindRange('slPushForce', 'pushForceN', 'simTime4');
  bindRange('slPushY', 'pushHeightM', 'simTime4');
  bindRange('slBlockMu4A', 'blockMuS', 'simTime4');
  bindRange('slBlockW4A', 'blockWidthM', 'simTime4');
  bindRange('slBlockH4A', 'blockHeightM', 'simTime4');
  bindRange('slBlockM4A', 'blockMassKg', 'simTime4');
  bindRange('slTiltAlpha', 'tiltAngleDeg', 'simTime4');
  bindRange('slBlockMu4B', 'blockMuS', 'simTime4');
  bindRange('slBlockW4B', 'blockWidthM', 'simTime4');
  bindRange('slBlockH4B', 'blockHeightM', 'simTime4');
  bindRange('slBlockM4B', 'blockMassKg', 'simTime4');

  document.querySelectorAll('[data-concurrent-preset]').forEach((b) => b.addEventListener('click', () => {
    const p = CONCURRENT_PRESETS[b.getAttribute('data-concurrent-preset')];
    if (!p) return;
    state.theta1Deg = p.theta1Deg; state.theta2Deg = p.theta2Deg;
    state.massKg = p.massKg; state.tMaxN = p.tMaxN; state.simTime1 = 0;
    recordMissionAttempt();
    syncControlsFromState(); updateHudAndReadouts(); drawCurrent();
  }));

  document.getElementById('btnResetCam')?.addEventListener('click', () => { const d = defaultCams(); if (d[state.activeMode]) cams[state.activeMode] = d[state.activeMode]; drawCurrent(); });
  ['btnResetCam1', 'btnResetCam2', 'btnResetCam2B', 'btnResetCam3', 'btnResetCam4', 'btnResetCam4B'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      const d = defaultCams();
      cams[state.activeMode] = d[state.activeMode] || d.mode1;
      drawCurrent();
    });
  });

  const bindLayer = (a, b, key) => {
    const h = (val) => {
      state.layers[key] = val;
      if (key === 'showMechBar') setMechBarVisible(val);
      else syncControlsFromState();
      drawCurrent();
    };
    document.getElementById(a)?.addEventListener('change', (e) => h(e.target.checked));
    document.getElementById(b)?.addEventListener('change', (e) => h(e.target.checked));
  };
  bindLayer('chkShowForce', 'popShowForce', 'showForceVec');
  bindLayer('chkShowSecondary', 'popShowSecondary', 'showSecondaryLabels');
  bindLayer('chkShowMechBar', 'popShowMechBar', 'showMechBar');

  playBtn?.addEventListener('click', () => {
    if (!state.playing) recordSimInteract(LAB_KEY, 'run');
    setPlaying(!state.playing);
  });
  speedBtn?.addEventListener('click', () => {
    state.speedIdx = (state.speedIdx + 1) % SPEEDS.length;
    speedBtn.textContent = `${SPEEDS[state.speedIdx]}×`;
  });
  document.getElementById('meResetBtn')?.addEventListener('click', () => {
    setPlaying(false);
    state.simTime1 = 0; state.simTime2 = 0; state.simTime3 = 0; state.simTime4 = 0;
    syncControlsFromState(); updateHudAndReadouts(); drawCurrent();
  });
  quickToggleBtn?.addEventListener('click', () => {
    quickBarOpen = !quickBarOpen;
    if (quickBarOpen && window.innerWidth < 1100) {
      if (state.layers.showMechBar) setMechBarVisible(false);
      if (!miniCollapsed) miniCollapsed = true;
    }
    syncMiniChartUi();
    renderQuickControls(); invalidateMetrics(); drawCurrent();
  });
  document.querySelectorAll('.pl-mini-tab').forEach((tab) => {
    tab.addEventListener('click', () => { miniView = tab.getAttribute('data-mini-view') || 'bars'; syncMiniChartUi(); drawCurrent(); });
  });
  document.querySelectorAll('[data-view-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.disabled || btn.getAttribute('aria-disabled') === 'true') return;
      const next = btn.getAttribute('data-view-mode') || '3d';
      state.viewMode = next;
      if (next === 'compare') {
        miniCollapsed = true;
        if (tipEl) tipEl.hidden = true;
        if (state.layers.showMechBar) setMechBarVisible(false);
      }
      syncViewModeUi(); syncMiniChartUi(); invalidateMetrics(); drawCurrent();
      if (isEmbed) sharedShell?.notifyResize?.(next === 'compare' && window.innerWidth < 768 ? 500 : (window.innerWidth <= 480 ? 360 : 440));
    });
  });
  const setFbd = (val) => { state.showFBD = Boolean(val); syncViewModeUi(); drawCurrent(); };
  fbdBtn?.addEventListener('click', () => setFbd(!state.showFBD));
  document.getElementById('chkShowFbd')?.addEventListener('change', (e) => setFbd(e.target.checked));
  document.getElementById('popShowFbd')?.addEventListener('change', (e) => setFbd(e.target.checked));

  sharedShell = attachSharedLabControls({
    labSlug: LAB_KEY,
    standaloneUrl: 'https://golftaweerak.github.io/mechanical-equilibrium/',
    state,
    bridgeSchema: ME_BRIDGE_SCHEMA,
    isEmbed,
    ids: {
      exportPngBtn: 'btnExportDiagramPng',
      copyQuizBtn: 'btnCopyQuizLink',
      embedOpenBtn: 'meEmbedOpenBtn',
      touchOrbitBtn: 'meTouchOrbitBtn'
    },
    getActiveSubView: getActiveParamSubview,
    renderDiagram2D: renderModeDiagram2D,
    setPlaying,
    syncViewModeUi,
    syncGravityUi,
    syncTouchPolicy,
    updateHud: updateHudAndReadouts,
    drawCurrent,
    invalidateMetrics,
    onResize: () => { renderQuickControls(); syncMechToggleBtn(); },
    syncThemeMetaFn: syncThemeMeta,
    dispose3D: disposeEquilibriumLab3D
  });

  miniCollapseBtn?.addEventListener('click', () => { miniCollapsed = !miniCollapsed; syncMiniChartUi(); drawCurrent(); });
  document.querySelectorAll('[data-chart-param]').forEach((btn) => {
    btn.addEventListener('click', () => {
      chartsParamGroup = btn.getAttribute('data-chart-param') || '1A';
      syncSidebarParamGroups();
      if (state.activeMode === 'charts') renderLiveCharts(state, isDarkMode());
    });
  });
  mechToggleBtn?.addEventListener('click', () => {
    const shown = Boolean(mechBar && !mechBar.hidden && (window.innerWidth >= 1100 || mechBar.classList.contains('is-user-shown')));
    setMechBarVisible(!shown); drawCurrent();
  });
  document.getElementById('meMechCloseBtn')?.addEventListener('click', () => setMechBarVisible(false));
  splitBtn?.addEventListener('click', () => setSplitMode(!state.splitActive));

  const setPopOpen = (open) => {
    if (!displayPop) return;
    displayPop.hidden = !open;
    displayBtn?.setAttribute('aria-expanded', String(open));
  };
  displayBtn?.addEventListener('click', () => setPopOpen(Boolean(displayPop?.hidden)));
  document.getElementById('meDisplayCloseBtn')?.addEventListener('click', () => setPopOpen(false));
  document.addEventListener('pointerdown', (e) => {
    if (displayPop && !displayPop.hidden && !displayPop.contains(e.target) && !displayBtn?.contains(e.target)) setPopOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (displayPop && !displayPop.hidden) setPopOpen(false);
      else if (state.splitActive) setSplitMode(false);
    }
  });

  document.getElementById('ggColorModeBtn')?.addEventListener('click', () => { toggleColorMode?.(); syncThemeMeta(); drawCurrent(); });
  const guideDialog = document.getElementById('guideDialog');
  document.getElementById('openGuideBtn')?.addEventListener('click', () => guideDialog?.showModal?.());
  document.getElementById('closeGuideBtn')?.addEventListener('click', () => guideDialog?.close?.());

  document.getElementById('meMissionHudCloseBtn')?.addEventListener('click', () => { activeMissionId = null; if (missionHud) missionHud.hidden = true; });
  document.getElementById('meMissionHintBtn')?.addEventListener('click', () => {
    const h = document.getElementById('meMissionHudHint');
    if (h) h.hidden = !h.hidden;
    missionHintViewed = true;
    const solveBtn = document.getElementById('meMissionSolveBtn');
    if (solveBtn) solveBtn.disabled = !canUnlockMissionSolve({ attempts: missionAttempts, hintViewed: missionHintViewed });
  });
  document.getElementById('meMissionSolveBtn')?.addEventListener('click', () => {
    const m = LAB_MISSIONS.find((x) => x.id === activeMissionId);
    if (!m || !canUnlockMissionSolve({ attempts: missionAttempts, hintViewed: missionHintViewed })) return;
    markMissionAssisted(LAB_KEY, m.id);
    Object.assign(state, m.solvePatch);
    expandTouchedAdvanced(m.solvePatch);
    missionSolvedExplain = m.solveExplanationTh || '';
    if (m.solvePatch.activeMode) switchMode(m.solvePatch.activeMode, true);
    syncControlsFromState(); updateHudAndReadouts(); drawCurrent();
  });

  try { if (!isEmbed && state.viewMode !== 'compare' && tipEl && localStorage.getItem(TIP_KEY) !== '1' && window.innerWidth >= 1100) tipEl.hidden = false; } catch { /* ignore */ }
  document.getElementById('meTipCloseBtn')?.addEventListener('click', () => { if (tipEl) tipEl.hidden = true; try { localStorage.setItem(TIP_KEY, '1'); } catch { /* ignore */ } });

  // Pane-scoped 1:1 turntable orbit
  const inRect = (px, py, r) => Boolean(r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h);
  let orbiting = false; let lastX = 0; let lastY = 0;
  canvas?.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    if (sharedShell.isTouchOrbitAllowed() && inRect(e.clientX - r.left, e.clientY - r.top, last3dPaneRect)) {
      orbiting = true;
      lastX = e.clientX; lastY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    }
  });
  canvas?.addEventListener('pointermove', (e) => {
    if (!orbiting) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    const cam = currentCam();
    cam.yawDeg = ((cam.yawDeg - dx * 0.42 + 180) % 360) - 180;
    cam.pitchDeg = Math.max(6, Math.min(78, cam.pitchDeg + dy * 0.34));
    drawCurrent();
  });
  const endDrag = () => { orbiting = false; };
  canvas?.addEventListener('pointerup', endDrag);
  canvas?.addEventListener('pointercancel', endDrag);
  canvas?.addEventListener('wheel', (e) => {
    if (!canvas || !last3dPaneRect || !sharedShell.isTouchOrbitAllowed()) return;
    const r = canvas.getBoundingClientRect();
    if (!inRect(e.clientX - r.left, e.clientY - r.top, last3dPaneRect)) return;
    e.preventDefault();
    const cam = currentCam();
    cam.zoom = Math.max(0.6, Math.min(2.0, cam.zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
    drawCurrent();
  }, { passive: false });

  renderOfflineStaticMath(document);
  setMechBarVisible(state.layers.showMechBar);
  renderMissionsList();
  renderScenariosList();
  syncControlsFromState();
  if (parsedBridge.meta.preset) {
    const sc = QUICK_SCENARIOS.find((x) => x.id === parsedBridge.meta.preset);
    if (sc?.patch) expandTouchedAdvanced(sc.patch);
  }
  syncSidebarParamGroups();
  renderSubViewBar();
  renderQuickControls();
  syncGravityUi();
  syncViewModeUi();
  syncMiniChartUi();
  updateHudAndReadouts();
  drawCurrent();
  sharedShell.notifyReady(getActiveParamSubview(state));
  document.fonts?.ready?.then(() => drawCurrent()).catch(() => {});
  window.addEventListener('gg-fonts-ready', () => drawCurrent(), { once: true });
}
