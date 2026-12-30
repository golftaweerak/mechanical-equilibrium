/**
 * Live Expandable Mini-Chart Card (#meMiniChartCard)
 * Mode 2 shows CCW vs CW torque balance bars: Στทวน vs Στตาม (N·m).
 * Pure Canvas 2D — ZERO roundRect() calls.
 */

import { solveConcurrentForces, sampleSymmetricTensionCurve } from '../core/physics-concurrent.js?v=15';
import { solveHingedBoom, solveOverhangBeam, sampleBoomLoadCurve } from '../core/physics-torque-boom.js?v=15';
import { solveLadderEquilibrium, sampleLadderFrictionCurve } from '../core/physics-ladder.js?v=15';
import { solvePushBlock, solveTiltBlock, sampleSlideToppleBoundaries } from '../core/physics-slide-topple.js?v=15';
import { tokenizeCanvasMath, drawMeMathTokens } from '../core/math-render.js?v=15';
import { prepChartCanvas, getChartPalette } from '../../share/physics-charts-core.js?v=13';

export function computeBarSnapshot(state = {}) {
  const mode = state.activeMode || 'mode1';
  if (mode === 'mode1') {
    const s = solveConcurrentForces({ massKg: state.massKg, theta1Deg: state.theta1Deg, theta2Deg: state.theta2Deg, tMaxN: state.tMaxN, g: state.g });
    const cap = s.tMaxN * 1.4;
    return {
      title: `แรงตึงเชือกเทียบ Tmax (${s.tMaxN.toFixed(0)} N)`,
      unit: 'N',
      refVal: s.tMaxN,
      bars: [
        { label: 'T1', val: Math.min(s.t1, cap), displayVal: s.t1, clamped: s.t1 > cap, colorKey: s.t1 > s.tMaxN ? 'mg' : 'n' },
        { label: 'T2', val: Math.min(s.t2, cap), displayVal: s.t2, clamped: s.t2 > cap, colorKey: s.t2 > s.tMaxN ? 'mg' : 'es' },
        { label: 'mg', val: s.mg, displayVal: s.mg, clamped: false, colorKey: 'f' }
      ]
    };
  }
  if (mode === 'mode2') {
    const is2B = state.mode2SubView === '2B';
    const s = is2B
      ? solveOverhangBeam({ beamMassKg: state.beamMassKg, beamLengthM: state.beamLengthM, supportBX: state.supportBX, loadMassKg: state.overhangLoadMassKg, loadX: state.overhangLoadX, g: state.g })
      : solveHingedBoom({ beamMassKg: state.beamMassKg, beamLengthM: state.beamLengthM, loadMassKg: state.loadMassKg2, loadX: state.boomLoadX, wireAngleDeg: state.wireAngleDeg, g: state.g });
    return {
      title: 'ผลรวมโมเมนต์ทวนเข็ม Στทวน vs ตามเข็ม Στตาม (N·m)',
      unit: 'N·m',
      refVal: null,
      bars: [
        { label: 'Στทวน', val: s.tauCCW, colorKey: 'es' },
        { label: 'Στตาม', val: s.tauCW, colorKey: 'f' }
      ]
    };
  }
  if (mode === 'mode3') {
    const s = solveLadderEquilibrium({ ladderLengthM: state.ladderLengthM, ladderMassKg: state.ladderMassKg, ladderAngleDeg: state.ladderAngleDeg, muS: state.ladderMuS, wallMuS: state.wallMuS, climberMassKg: state.climberMassKg, climberFrac: state.climberFrac, g: state.g });
    return {
      title: `แรงเสียดทานเทียบ fs,max (${s.fsMax.toFixed(0)} N)${s.isRoughWall ? ' • ค่าขีดจำกัด' : ''}`,
      unit: 'N',
      refVal: s.fsMax,
      bars: [
        { label: 'fs', val: s.fsActual, displayVal: s.fsActual, clamped: false, colorKey: s.isSlipping ? 'mg' : 'f' },
        { label: 'Nกำแพง', val: s.nWall, displayVal: s.nWall, clamped: false, colorKey: 'es' },
        { label: 'Nพื้น', val: s.nFloor, displayVal: s.nFloor, clamped: false, colorKey: 'ep' }
      ]
    };
  }
  const isTilt = state.mode4SubView === '4B';
  if (isTilt) {
    const s = solveTiltBlock({ widthM: state.blockWidthM, heightM: state.blockHeightM, massKg: state.blockMassKg, muS: state.blockMuS, tiltAngleDeg: state.tiltAngleDeg, g: state.g });
    return {
      title: 'มุมเอียง α เทียบเกณฑ์ไถล / คว่ำ (°)',
      unit: '°',
      refVal: null,
      bars: [
        { label: 'α', val: s.tiltAngleDeg, colorKey: s.regime === 'equilibrium' ? 'ep' : 'mg' },
        { label: 'αslide', val: s.alphaSlideDeg, colorKey: 'f' },
        { label: 'αtopple', val: s.alphaToppleDeg, colorKey: 'es' }
      ]
    };
  }
  const s = solvePushBlock({ widthM: state.blockWidthM, heightM: state.blockHeightM, massKg: state.blockMassKg, muS: state.blockMuS, pushForceN: state.pushForceN, pushHeightM: state.pushHeightM, g: state.g });
  const pCap = Math.max(s.pSlide * 1.6, 120);
  return {
    title: 'แรงผลัก P เทียบเกณฑ์ไถล / คว่ำ (N)',
    unit: 'N',
    refVal: null,
    bars: [
      { label: 'P', val: s.pushForceN, displayVal: s.pushForceN, clamped: false, colorKey: s.regime === 'equilibrium' ? 'ep' : 'mg' },
      { label: 'Pslide', val: s.pSlide, displayVal: s.pSlide, clamped: false, colorKey: 'f' },
      { label: 'Ptopple', val: Math.min(s.pTopple, pCap), displayVal: s.pTopple, clamped: s.pTopple > pCap, colorKey: 'es' }
    ]
  };
}

export function renderEquilibriumBarsOnCanvas(ctx, w, h, state = {}, isDark = true) {
  const c = getChartPalette(isDark);
  const snap = computeBarSnapshot(state);
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, w, h);

  const compact = w < 300 || h < 160;
  const padL = compact ? 12 : 18;
  const padR = compact ? 12 : 18;
  const padT = compact ? 26 : 32;
  const padB = compact ? 24 : 28;
  const pw = Math.max(80, w - padL - padR);
  const ph = Math.max(40, h - padT - padB);

  ctx.fillStyle = c.muted;
  ctx.font = `600 ${compact ? 9 : 10.5}px Sarabun, Kanit, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(snap.title, padL, 5);

  const maxData = Math.max(1, snap.refVal || 0, ...snap.bars.map((b) => b.val));
  const maxVal = maxData * 1.24;
  const slotW = pw / snap.bars.length;
  const barW = Math.max(18, slotW * 0.54);

  if (snap.refVal && snap.refVal > 0) {
    const ry = padT + ph - (snap.refVal / maxVal) * ph;
    ctx.save();
    ctx.strokeStyle = c.mg;
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.moveTo(padL, ry); ctx.lineTo(w - padR, ry); ctx.stroke();
    ctx.restore();
  }

  snap.bars.forEach((b, i) => {
    const bx = padL + i * slotW + (slotW - barW) * 0.5;
    const bh = Math.max(0, Math.min(1, b.val / maxVal)) * ph;
    const col = c[b.colorKey] || c.es;
    ctx.fillStyle = isDark ? 'rgba(30,41,59,0.7)' : 'rgba(203,213,225,0.5)';
    ctx.fillRect(bx, padT, barW, ph);
    ctx.fillStyle = col;
    ctx.fillRect(bx, padT + ph - bh, barW, bh);

    drawMeMathTokens(ctx, tokenizeCanvasMath(b.label), bx + barW * 0.5, padT + ph + 11, c.ink, compact ? 9.5 : 11, '600', 'Sarabun, Kanit, sans-serif', 'center', null);
    ctx.fillStyle = col;
    ctx.font = `700 ${compact ? 8.5 : 10}px Sarabun, Kanit, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const dVal = Number.isFinite(b.displayVal) ? b.displayVal : b.val;
    ctx.fillText(`${dVal.toFixed(0)}${b.clamped ? '▲' : ''}`, bx + barW * 0.5, Math.max(padT + 10, padT + ph - bh - 4));
  });
}

function renderMiniCurve(ctx, w, h, state, isDark) {
  const c = getChartPalette(isDark);
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, w, h);
  const pad = { l: 28, r: 10, t: 22, b: 18 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  ctx.strokeStyle = c.axis; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, h - pad.b); ctx.lineTo(w - pad.r, h - pad.b); ctx.stroke();
  const title = (t) => {
    ctx.fillStyle = c.muted; ctx.font = '600 9.5px Sarabun, Kanit, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(t, 8, 4);
  };

  const drawTicks = (xMinL, xMaxL, yMaxL) => {
    ctx.fillStyle = c.muted;
    ctx.font = '500 8.5px Sarabun, Kanit, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(yMaxL, pad.l - 3, pad.t);
    ctx.textBaseline = 'bottom';
    ctx.fillText('0', pad.l - 3, h - pad.b);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(xMinL, pad.l, h - pad.b + 3);
    ctx.textAlign = 'right';
    ctx.fillText(xMaxL, w - pad.r, h - pad.b + 3);
  };
  const drawDot = (x, y, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, 3.3, 0, Math.PI * 2);
    ctx.fill();
  };

  const mode = state.activeMode || 'mode1';
  if (mode === 'mode1') {
    const s = sampleSymmetricTensionCurve({ massKg: state.massKg, tMaxN: state.tMaxN, g: state.g }, 32);
    title('T(θ) เทียบ Tmax');
    const yMax = Math.max(s.tMaxN * 1.4, 100);
    drawTicks('5°', '85°', `${Math.round(yMax)}`);
    const yLim = h - pad.b - Math.min(1, s.tMaxN / yMax) * ph;
    ctx.save(); ctx.strokeStyle = c.mg; ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pad.l, yLim); ctx.lineTo(w - pad.r, yLim); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = c.n; ctx.lineWidth = 1.9;
    ctx.beginPath();
    s.points.forEach((p, i) => {
      const px = pad.l + ((p.thetaDeg - 5) / 80) * pw;
      const py = h - pad.b - Math.min(1, p.T / yMax) * ph;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    const cur = solveConcurrentForces({ massKg: state.massKg, theta1Deg: state.theta1Deg, theta2Deg: state.theta2Deg, tMaxN: state.tMaxN, g: state.g });
    const avgTh = Math.max(5, Math.min(85, (cur.theta1Deg + cur.theta2Deg) * 0.5));
    drawDot(pad.l + ((avgTh - 5) / 80) * pw, h - pad.b - Math.min(1, Math.max(cur.t1, cur.t2) / yMax) * ph, c.es);
    return;
  }
  if (mode === 'mode2') {
    const s = sampleBoomLoadCurve({ beamMassKg: state.beamMassKg, beamLengthM: state.beamLengthM, loadMassKg: state.loadMassKg2, wireAngleDeg: state.wireAngleDeg, g: state.g }, 24);
    title('T(x) และ R(x) (2A)');
    const yMax = Math.max(20, ...s.points.map((p) => Math.max(p.wireT, p.R))) * 1.15;
    drawTicks('0', `${s.L.toFixed(1)}m`, `${Math.round(yMax)}`);
    ctx.strokeStyle = c.n; ctx.lineWidth = 1.9;
    ctx.beginPath();
    s.points.forEach((p, i) => { const px = pad.l + (p.x / s.L) * pw; const py = h - pad.b - (p.wireT / yMax) * ph; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
    ctx.stroke();
    ctx.strokeStyle = c.es; ctx.lineWidth = 1.7;
    ctx.beginPath();
    s.points.forEach((p, i) => { const px = pad.l + (p.x / s.L) * pw; const py = h - pad.b - (p.R / yMax) * ph; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
    ctx.stroke();
    const cur = solveHingedBoom({ beamMassKg: state.beamMassKg, beamLengthM: state.beamLengthM, loadMassKg: state.loadMassKg2, loadX: state.boomLoadX, wireAngleDeg: state.wireAngleDeg, g: state.g });
    drawDot(pad.l + (cur.loadX / s.L) * pw, h - pad.b - Math.min(1, cur.wireT / yMax) * ph, c.n);
    drawDot(pad.l + (cur.loadX / s.L) * pw, h - pad.b - Math.min(1, cur.R / yMax) * ph, c.es);
    return;
  }
  if (mode === 'mode3') {
    const s = sampleLadderFrictionCurve({ ladderLengthM: state.ladderLengthM, ladderMassKg: state.ladderMassKg, muS: state.ladderMuS, wallMuS: state.wallMuS, climberMassKg: state.climberMassKg, climberFrac: state.climberFrac, g: state.g }, 28);
    title('fs(θ) เทียบ fs,max');
    const yMax = Math.max(s.fsMax * 1.6, 80);
    drawTicks('20°', '80°', `${Math.round(yMax)}`);
    const yLim = h - pad.b - Math.min(1, s.fsMax / yMax) * ph;
    ctx.save(); ctx.strokeStyle = c.ep; ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pad.l, yLim); ctx.lineTo(w - pad.r, yLim); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = c.f; ctx.lineWidth = 1.9;
    ctx.beginPath();
    s.points.forEach((p, i) => { const px = pad.l + ((p.thetaDeg - 20) / 60) * pw; const py = h - pad.b - Math.min(1, p.fsReq / yMax) * ph; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
    ctx.stroke();
    const cur = solveLadderEquilibrium({ ladderLengthM: state.ladderLengthM, ladderMassKg: state.ladderMassKg, ladderAngleDeg: state.ladderAngleDeg, muS: state.ladderMuS, wallMuS: state.wallMuS, climberMassKg: state.climberMassKg, climberFrac: state.climberFrac, g: state.g });
    drawDot(pad.l + ((cur.ladderAngleDeg - 20) / 60) * pw, h - pad.b - Math.min(1, cur.fsRequired / yMax) * ph, c.es);
    return;
  }
  const s = sampleSlideToppleBoundaries({ widthM: state.blockWidthM, heightM: state.blockHeightM, massKg: state.blockMassKg, muS: state.blockMuS, g: state.g }, 28);
  title('Pslide vs Ptopple(y)');
  const yMax = Math.max(s.pSlide * 2.2, 80);
  drawTicks('0', `${s.heightM.toFixed(1)}m`, `${Math.round(yMax)}`);
  const yS = h - pad.b - Math.min(1, s.pSlide / yMax) * ph;
  ctx.save(); ctx.strokeStyle = c.f; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(pad.l, yS); ctx.lineTo(w - pad.r, yS); ctx.stroke(); ctx.restore();
  ctx.strokeStyle = c.es; ctx.lineWidth = 1.9;
  ctx.beginPath();
  s.points.forEach((p, i) => { const px = pad.l + (p.y / s.heightM) * pw; const py = h - pad.b - Math.min(1, p.pTopple / yMax) * ph; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
  ctx.stroke();
  const cur = solvePushBlock({ widthM: state.blockWidthM, heightM: state.blockHeightM, massKg: state.blockMassKg, muS: state.blockMuS, pushForceN: state.pushForceN, pushHeightM: state.pushHeightM, g: state.g });
  drawDot(pad.l + (cur.pushHeightM / s.heightM) * pw, h - pad.b - Math.min(1, cur.pushForceN / yMax) * ph, c.ek);
}

export function renderMiniChart(canvas, state = {}, { view = 'bars', isDark = true } = {}) {
  const prep = prepChartCanvas(canvas, 40, 40);
  if (!prep) return;
  if (view === 'curve') renderMiniCurve(prep.ctx, prep.w, prep.h, state, isDark);
  else renderEquilibriumBarsOnCanvas(prep.ctx, prep.w, prep.h, state, isDark);
}
