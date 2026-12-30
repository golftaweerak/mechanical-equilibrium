/**
 * Procedural TikZ-Style 2D Diagram Renderer for Mechanical Equilibrium 3D Lab
 * Pure Canvas 2D — ZERO roundRect() calls, synced 1:1 with core physics modules.
 * Supports printWhite: true (solid #ffffff, zero halo strokeText, crisp exam sheet PNG).
 */

import { flushCleanLabels, getCleanLabelColors } from '../../share/canvas-labels.js?v=13';
import {
  getTikzPalette,
  drawTikzHatchedSurface,
  drawTikzStealthArrow,
  drawTikzMassBlock,
  drawTikzDimensionLine,
  drawTikzAngleArc,
  drawTikzFulcrum,
  drawTikzTorqueArc
} from '../../share/realworld/tikz-diagram-core.js?v=13';
import { makeCanvasMathOpts } from '../core/math-render.js?v=15';
import { evaluateConcurrentAt } from '../core/physics-concurrent.js?v=15';
import { solveHingedBoom, evaluateOverhangAt } from '../core/physics-torque-boom.js?v=15';
import { evaluateLadderAt } from '../core/physics-ladder.js?v=15';
import { evaluateBlockAt } from '../core/physics-slide-topple.js?v=15';
import { drawLamiRatioStrip } from './mode1-concurrent.js?v=15';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const DEG2RAD = Math.PI / 180;

function pushLabel(queue, text, sx, sy, { tp, lPal, color, align = 'center', fontSize = 11.5, weight = '600', tier = 'primary', priority = 1 } = {}) {
  const noHalo = Boolean(tp.printWhite);
  queue.push({
    text, sx, sy, priority,
    opts: makeCanvasMathOpts({
      isDark: tp.isDark,
      color: color || (tier === 'secondary' ? tp.muted : tp.ink),
      haloColor: noHalo ? null : tp.halo,
      haloWidth: noHalo ? 0 : 3.2,
      noHalo,
      align,
      fontSize: tp.printWhite ? fontSize * 1.06 : fontSize,
      weight,
      palette: lPal
    })
  });
}

function flushQueue(ctx, queue, rect, tp, lPal, compact) {
  if (!queue.length) return;
  flushCleanLabels(ctx, queue, {
    minX: rect.x + 12, maxX: rect.x + rect.w - 12,
    minY: rect.y + 12, maxY: rect.y + rect.h - 12
  }, { isDark: tp.isDark, minGap: 6, dropSecondary: compact && !tp.printWhite, palette: lPal });
}

function drawDiagramMode1(ctx, rect, state, tp, lPal, { compact = false, hideBottomPanel = false, hideHeader = false } = {}) {
  const is1B = state.mode1SubView === '1B';
  const showStrip = is1B && !hideBottomPanel && !tp.printWhite && rect.h >= 210;
  const stripH = showStrip ? 56 : 0;
  const sRect = { x: rect.x, y: rect.y, w: rect.w, h: rect.h - stripH };
  const q = [];

  const ev = evaluateConcurrentAt(state.simTime1 ?? 0, {
    massKg: state.massKg ?? 5,
    theta1Deg: state.theta1Deg ?? 45,
    theta2Deg: state.theta2Deg ?? 45,
    tMaxN: state.tMaxN ?? 150,
    g: state.g
  });
  const sol = ev.solution;
  const th1 = sol.theta1Deg * DEG2RAD;
  const th2 = sol.theta2Deg * DEG2RAD;
  const splitTri = sRect.w >= 460;
  const leftW = splitTri ? Math.round(sRect.w * 0.56) : sRect.w;

  // Left: Ceiling + ropes + concurrent forces at knot
  const ceilY = sRect.y + Math.max(46, sRect.h * 0.22);
  const ceilL = sRect.x + 28;
  const ceilR = sRect.x + leftW - 22;
  drawTikzHatchedSurface(ctx, ceilL, ceilY, ceilR, ceilY, {
    side: 'above', color: tp.ink, hatchColor: tp.hatch, depth: 11, spacing: 9
  });

  const knotX = sRect.x + leftW * 0.52;
  const knotBaseY = ceilY + clamp(sRect.h * 0.30, 62, 128);
  const dropPx = sol.isSnapped ? clamp(ev.dropM * 56, 0, Math.max(0, sRect.y + sRect.h - knotBaseY - 92)) : 0;
  const knotY = knotBaseY + dropPx;
  const isHoriz1 = sol.theta1Deg <= 2;
  const isHoriz2 = sol.theta2Deg <= 2;

  const postInnerL = ceilL + 4;
  const postInnerR = ceilR - 4;
  const dy = knotBaseY - ceilY;
  const dx1 = isHoriz1 ? Infinity : dy / Math.max(1e-4, Math.tan(th1));
  const dx2 = isHoriz2 ? Infinity : dy / Math.max(1e-4, Math.tan(th2));
  const onWallL = isHoriz1 || (sol.theta1Deg < 35 && dx1 >= (knotX - postInnerL));
  const onWallR = isHoriz2 || (sol.theta2Deg < 35 && dx2 >= (postInnerR - knotX));

  const p1x = onWallL ? postInnerL : Math.max(postInnerL, knotX - dx1);
  const p1y = onWallL ? clamp(knotBaseY - (knotX - postInnerL) * Math.tan(th1), ceilY, knotBaseY) : ceilY;
  const p2x = onWallR ? postInnerR : Math.min(postInnerR, knotX + dx2);
  const p2y = onWallR ? clamp(knotBaseY - (postInnerR - knotX) * Math.tan(th2), ceilY, knotBaseY) : ceilY;

  if (onWallL) {
    drawTikzHatchedSurface(ctx, postInnerL, ceilY, postInnerL, knotBaseY + 46, {
      side: 'left', color: tp.ink, hatchColor: tp.hatch, depth: 10, spacing: 8
    });
    ctx.save(); ctx.fillStyle = tp.accent; ctx.beginPath(); ctx.arc(p1x, p1y, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  if (onWallR) {
    drawTikzHatchedSurface(ctx, postInnerR, ceilY, postInnerR, knotBaseY + 46, {
      side: 'right', color: tp.ink, hatchColor: tp.hatch, depth: 10, spacing: 8
    });
    ctx.save(); ctx.fillStyle = tp.accent; ctx.beginPath(); ctx.arc(p2x, p2y, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }

  // Ropes (split to midpoints when snapped, matching 3D)
  const r1EndX = sol.isSnapped && (sol.snappedRope === 'rope1' || sol.snappedRope === 'both') ? (p1x + knotX) * 0.5 - 12 : knotX;
  const r1EndY = sol.isSnapped && (sol.snappedRope === 'rope1' || sol.snappedRope === 'both') ? (p1y + knotBaseY) * 0.5 : knotY;
  const r2EndX = sol.isSnapped && (sol.snappedRope === 'rope2' || sol.snappedRope === 'both') ? (p2x + knotX) * 0.5 + 12 : knotX;
  const r2EndY = sol.isSnapped && (sol.snappedRope === 'rope2' || sol.snappedRope === 'both') ? (p2y + knotBaseY) * 0.5 : knotY;

  ctx.save();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = (sol.snappedRope === 'rope1' || sol.snappedRope === 'both') ? tp.mg : tp.t;
  if (sol.snappedRope === 'rope1' || sol.snappedRope === 'both') ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(p1x, p1y); ctx.lineTo(r1EndX, r1EndY); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = (sol.snappedRope === 'rope2' || sol.snappedRope === 'both') ? tp.mg : tp.t;
  if (sol.snappedRope === 'rope2' || sol.snappedRope === 'both') ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(p2x, p2y); ctx.lineTo(r2EndX, r2EndY); ctx.stroke();
  ctx.restore();

  // Horizontal dashed guide for theta angles
  ctx.save();
  ctx.strokeStyle = tp.muted; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.0;
  ctx.beginPath(); ctx.moveTo(p1x, ceilY); ctx.lineTo(p2x, ceilY); ctx.stroke();
  ctx.restore();
  if (!isHoriz1 && sol.theta1Deg >= 5) {
    drawTikzAngleArc(ctx, p1x, p1y, 26, 0, th1, { color: tp.angle, lineWidth: 1.4 });
    pushLabel(q, `θ1=${sol.theta1Deg.toFixed(0)}°`, p1x + 38, p1y + 16, { tp, lPal, color: tp.angle, fontSize: 10 });
  }
  if (sol.theta2Deg >= 5) {
    drawTikzAngleArc(ctx, p2x, p2y, 26, Math.PI - th2, Math.PI, { color: tp.angle, lineWidth: 1.4 });
    pushLabel(q, `θ2=${sol.theta2Deg.toFixed(0)}°`, p2x - 38, p2y + 16, { tp, lPal, color: tp.angle, fontSize: 10 });
  }

  // Mass block hanging vertically
  const massY = knotY + 56;
  ctx.save(); ctx.strokeStyle = tp.ink; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(knotX, knotY); ctx.lineTo(knotX, massY - 18); ctx.stroke(); ctx.restore();
  drawTikzMassBlock(ctx, knotX, massY, 44, 34, { fill: tp.blockFill, stroke: tp.ink, lineWidth: 1.8 });
  pushLabel(q, 'm', knotX, massY + 1, { tp, lPal, fontSize: 12.5, weight: '700' });

  // Concurrent force arrows & Lami opposite angles (gated on FBD toggle)
  const showFbdVecs = Boolean(state.showFBD && state.layers?.showForceVec !== false);
  if (showFbdVecs) {
    const fScale = 64 / Math.max(sol.mg, sol.t1, sol.t2, 1);
    const v1Len = clamp(sol.t1 * fScale, 28, 86);
    const v2Len = clamp(sol.t2 * fScale, 28, 86);
    const wLen = clamp(sol.mg * fScale, 32, 72);
    drawTikzStealthArrow(ctx, knotX, knotY, knotX - Math.cos(th1) * v1Len, knotY - Math.sin(th1) * v1Len, { color: tp.t, lineWidth: 2.3, originDot: true });
    drawTikzStealthArrow(ctx, knotX, knotY, knotX + Math.cos(th2) * v2Len, knotY - Math.sin(th2) * v2Len, { color: tp.t, lineWidth: 2.3, originDot: true });
    drawTikzStealthArrow(ctx, knotX, massY + 17, knotX, massY + 17 + wLen, { color: tp.mg, lineWidth: 2.2 });

    pushLabel(q, `T1 = ${sol.t1.toFixed(1)} N`, knotX - Math.cos(th1) * v1Len - 10, knotY - Math.sin(th1) * v1Len - 12, { tp, lPal, color: tp.t, align: 'right', fontSize: 10.5, weight: '700' });
    pushLabel(q, `T2 = ${sol.t2.toFixed(1)} N`, knotX + Math.cos(th2) * v2Len + 10, knotY - Math.sin(th2) * v2Len - 12, { tp, lPal, color: tp.t, align: 'left', fontSize: 10.5, weight: '700' });
    pushLabel(q, `mg = ${sol.mg.toFixed(1)} N`, knotX + 10, massY + 17 + wLen - 2, { tp, lPal, color: tp.mg, align: 'left', fontSize: 10.5, weight: '700' });

    // Lami opposite angles α, β, γ around knot
    pushLabel(q, `γ=${sol.gammaDeg.toFixed(0)}°`, knotX, knotY - 22, { tp, lPal, color: tp.angle, fontSize: 9.5, priority: 2 });
    pushLabel(q, `α=${sol.alphaDeg.toFixed(0)}°`, knotX + 26, knotY + 20, { tp, lPal, color: tp.angle, fontSize: 9.5, priority: 2 });
    pushLabel(q, `β=${sol.betaDeg.toFixed(0)}°`, knotX - 26, knotY + 20, { tp, lPal, color: tp.angle, fontSize: 9.5, priority: 2 });
  }

  // Right: Closed Head-to-Tail Vector Triangle (ΣF = 0)
  if (splitTri && (showFbdVecs || is1B)) {
    const triX0 = sRect.x + leftW + 18;
    const triW = sRect.w - leftW - 36;
    const triH = Math.min(180, sRect.h - 92);
    const triCx = triX0 + triW * 0.42;
    const triCy = sRect.y + sRect.h * 0.50;

    // Divider line
    ctx.save();
    ctx.strokeStyle = tp.hatch; ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(sRect.x + leftW + 2, sRect.y + 28); ctx.lineTo(sRect.x + leftW + 2, sRect.y + sRect.h - 24); ctx.stroke();
    ctx.restore();

    pushLabel(q, sol.isSnapped ? 'เกิน Tmax — เชือกขาด!' : 'สามเหลี่ยมแรงปิดสนิท (ΣF = 0)', triX0 + triW * 0.5, triCy - triH * 0.5 - 18, {
      tp, lPal, color: sol.isSnapped ? tp.mg : tp.accent, fontSize: 11, weight: '700'
    });

    const scaleTri = Math.min((triH * 0.85) / Math.max(sol.mg, 1), (triW * 0.72) / Math.max(Math.abs(sol.T1Vec[0]) + 1, sol.T2Vec[0] + 1));
    // W down -> T2 up-right -> T1 up-left back to start
    const A = { x: triCx, y: triCy - sol.mg * scaleTri * 0.5 };
    const B = { x: A.x, y: A.y + sol.mg * scaleTri };
    const C = { x: B.x + sol.T2Vec[0] * scaleTri, y: B.y - sol.T2Vec[1] * scaleTri };

    drawTikzStealthArrow(ctx, A.x, A.y, B.x, B.y, { color: tp.mg, lineWidth: 2.2 });
    drawTikzStealthArrow(ctx, B.x, B.y, C.x, C.y, { color: tp.t, lineWidth: 2.2, dashed: sol.isSnapped });
    drawTikzStealthArrow(ctx, C.x, C.y, A.x, A.y, { color: tp.n, lineWidth: 2.2, dashed: sol.isSnapped });

    pushLabel(q, 'mg', A.x - 10, (A.y + B.y) * 0.5, { tp, lPal, color: tp.mg, align: 'right', fontSize: 10.5, weight: '700' });
    pushLabel(q, 'T2', (B.x + C.x) * 0.5 + 10, (B.y + C.y) * 0.5 + 8, { tp, lPal, color: tp.t, align: 'left', fontSize: 10.5, weight: '700' });
    pushLabel(q, 'T1', (C.x + A.x) * 0.5 + 10, (C.y + A.y) * 0.5 - 8, { tp, lPal, color: tp.n, align: 'left', fontSize: 10.5, weight: '700' });
  }

  if (!hideHeader) {
    pushLabel(q, sol.statusTh, sRect.x + 14, sRect.y + 18, {
      tp, lPal, align: 'left', color: sol.isSnapped ? tp.mg : tp.v, fontSize: compact ? 10 : 11.5, weight: '700'
    });
  }
  flushQueue(ctx, q, sRect, tp, lPal, compact);

  if (showStrip) {
    const rightReserve = rect.w >= 540 ? 172 : 16;
    drawLamiRatioStrip(ctx, { x: rect.x + 16, y: rect.y + sRect.h + 4, w: Math.max(160, rect.w - 16 - rightReserve), h: 48 }, sol, { isDark: tp.isDark, pal: lPal, compact });
  }
}

function drawDiagramMode2(ctx, rect, state, tp, lPal, { compact = false, hideHeader = false } = {}) {
  const is2B = state.mode2SubView === '2B';
  const q = [];

  if (!is2B) {
    const sol = solveHingedBoom({
      beamMassKg: state.beamMassKg ?? 10,
      beamLengthM: state.beamLengthM ?? 4.0,
      loadMassKg: state.loadMassKg2 ?? 15,
      loadX: state.boomLoadX ?? 2.5,
      wireAngleDeg: state.wireAngleDeg ?? 37,
      g: state.g
    });
    const wallX = rect.x + Math.max(66, rect.w * 0.17);
    const phi = sol.wireAngleDeg * DEG2RAD;
    const beamY = rect.y + rect.h * (sol.wireAngleDeg > 45 ? 0.64 : 0.58);
    // Scale beamLenPx dynamically so wallTopY never clamps prematurely up to 75 deg (0 deg divergence)
    const maxRise = Math.max(60, beamY - 8 - (rect.y + 42));
    const maxBeamByAngle = maxRise / Math.max(0.05, Math.tan(phi));
    const beamLenPx = clamp(Math.min(rect.w * 0.58, maxBeamByAngle), 44, 380);
    const scaleL = beamLenPx / sol.beamLengthM;
    const endX = wallX + beamLenPx;
    const wallTopY = (beamY - 8) - beamLenPx * Math.tan(phi);

    drawTikzHatchedSurface(ctx, wallX, wallTopY - 22, wallX, beamY + 76, {
      side: 'left', color: tp.ink, hatchColor: tp.hatch, depth: 12, spacing: 9
    });

    // Beam
    ctx.save();
    ctx.fillStyle = tp.blockFill; ctx.strokeStyle = tp.ink; ctx.lineWidth = 1.9;
    ctx.fillRect(wallX, beamY - 8, beamLenPx, 16);
    ctx.strokeRect(wallX, beamY - 8, beamLenPx, 16);
    ctx.restore();

    // Pinned hinge circle
    ctx.save(); ctx.fillStyle = tp.accent; ctx.beginPath(); ctx.arc(wallX, beamY, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();

    // Tie wire + angle arc phi
    ctx.save(); ctx.strokeStyle = tp.t; ctx.lineWidth = 2.1;
    ctx.beginPath(); ctx.moveTo(endX, beamY - 8); ctx.lineTo(wallX, wallTopY); ctx.stroke(); ctx.restore();
    drawTikzAngleArc(ctx, endX, beamY - 8, 34, Math.PI, Math.PI + phi, { color: tp.angle, lineWidth: 1.5 });
    pushLabel(q, `φ=${sol.wireAngleDeg.toFixed(0)}°`, endX - 50, beamY - 22, { tp, lPal, color: tp.angle, fontSize: 10 });

    // Hanging mass M (hidden when loadMassKg === 0)
    const mx = wallX + sol.loadX * scaleL;
    if (sol.loadMassKg > 0.05) {
      ctx.save(); ctx.strokeStyle = tp.ink; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(mx, beamY + 8); ctx.lineTo(mx, beamY + 42); ctx.stroke(); ctx.restore();
      drawTikzMassBlock(ctx, mx, beamY + 58, 40, 30, { fill: tp.woodFill, stroke: tp.ink, lineWidth: 1.7 });
      pushLabel(q, 'M', mx, beamY + 59, { tp, lPal, fontSize: 11.5, weight: '700' });
    }

    // Dimensions
    drawTikzDimensionLine(ctx, wallX, beamY + 94, mx, beamY + 94, { color: tp.p, tick: 4 });
    pushLabel(q, `x = ${sol.loadX.toFixed(1)} m`, (wallX + mx) * 0.5, beamY + 106, { tp, lPal, color: tp.p, fontSize: 10 });
    drawTikzDimensionLine(ctx, wallX, beamY + 118, endX, beamY + 118, { color: tp.muted, tick: 4 });
    pushLabel(q, `L = ${sol.beamLengthM.toFixed(1)} m`, (wallX + endX) * 0.5, beamY + 130, { tp, lPal, tier: 'secondary', fontSize: 10 });

    // Force arrows & torque arcs (gated on FBD toggle)
    const showFbdVecs = Boolean(state.showFBD && state.layers?.showForceVec !== false);
    if (showFbdVecs) {
      const fScale = 76 / Math.max(sol.wireT, sol.R, sol.wLoad, 1);
      drawTikzStealthArrow(ctx, endX, beamY - 8, endX - Math.cos(phi) * clamp(sol.wireT * fScale, 36, 92), beamY - 8 - Math.sin(phi) * clamp(sol.wireT * fScale, 36, 92), { color: tp.t, lineWidth: 2.3, originDot: true });
      pushLabel(q, `T = ${sol.wireT.toFixed(0)} N`, endX - 24, beamY - 46, { tp, lPal, color: tp.t, align: 'right', fontSize: 10.5, weight: '700' });

      // Hinge reactions Rx, Ry, R
      const rxLen = clamp(sol.Rx * fScale, 28, 76);
      const ryLen = clamp(Math.abs(sol.Ry) * fScale, 18, 62);
      const ryDir = sol.Ry >= 0 ? -1 : 1;
      drawTikzStealthArrow(ctx, wallX, beamY, wallX + rxLen, beamY, { color: tp.n, dashed: true, lineWidth: 1.7, originDot: true });
      drawTikzStealthArrow(ctx, wallX, beamY, wallX, beamY + ryDir * ryLen, { color: tp.n, dashed: true, lineWidth: 1.7 });
      drawTikzStealthArrow(ctx, wallX, beamY, wallX + rxLen, beamY + ryDir * ryLen, { color: tp.n, lineWidth: 2.2 });
      pushLabel(q, `Rx`, wallX + rxLen + 8, beamY + 8, { tp, lPal, color: tp.n, align: 'left', fontSize: 10 });
      pushLabel(q, `Ry`, wallX + 10, beamY + ryDir * ryLen, { tp, lPal, color: tp.n, align: 'left', fontSize: 10 });
      pushLabel(q, `R=${sol.R.toFixed(0)} N`, wallX + rxLen + 8, beamY + ryDir * ryLen - 8, { tp, lPal, color: tp.n, align: 'left', fontSize: 10.5, weight: '700' });

      // Beam weight mg at L/2 & hanging load Mg
      const midX = wallX + beamLenPx * 0.5;
      drawTikzStealthArrow(ctx, midX, beamY, midX, beamY + 42, { color: tp.mg, lineWidth: 2.0, originDot: true });
      pushLabel(q, 'mคานg', midX, beamY + 54, { tp, lPal, color: tp.mg, fontSize: 10 });
      if (sol.wLoad > 0.5) {
        drawTikzStealthArrow(ctx, mx, beamY + 73, mx, beamY + 73 + clamp(sol.wLoad * fScale, 28, 56), { color: tp.mg, lineWidth: 2.0 });
        pushLabel(q, 'Mg', mx + 10, beamY + 73 + clamp(sol.wLoad * fScale, 28, 56) - 2, { tp, lPal, color: tp.mg, align: 'left', fontSize: 10, weight: '700' });
      }

      drawTikzTorqueArc(ctx, wallX, beamY, 22, { dir: 'ccw', color: tp.t, lineWidth: 1.5 });
      drawTikzTorqueArc(ctx, wallX, beamY, 32, { dir: 'cw', color: tp.mg, lineWidth: 1.5, dashed: true });
    }
    if (!hideHeader) {
      pushLabel(q, `T = ${sol.wireT.toFixed(1)} N • Rx = ${sol.Rx.toFixed(1)} N • Ry = ${sol.Ry.toFixed(1)} N`, rect.x + 14, rect.y + 18, { tp, lPal, align: 'left', color: tp.v, fontSize: compact ? 10 : 11.5, weight: '700' });
    }
    flushQueue(ctx, q, rect, tp, lPal, compact);
    return;
  }

  // Mode 2B: Overhang beam on 2 knife-edge supports
  const ev = evaluateOverhangAt(state.simTime2 ?? 0, {
    beamMassKg: state.beamMassKg ?? 10,
    beamLengthM: state.beamLengthM ?? 4.0,
    supportBX: state.supportBX ?? 2.6,
    loadMassKg: state.overhangLoadMassKg ?? 12,
    loadX: state.overhangLoadX ?? 2.8,
    g: state.g
  });
  const sol = ev.solution;
  const xA = rect.x + Math.max(54, rect.w * 0.14);
  const beamLenPx = clamp(rect.w * 0.72, 180, 420);
  const scaleL = beamLenPx / sol.beamLengthM;
  const xB = xA + sol.supportBX * scaleL;
  const beamY = rect.y + rect.h * 0.56;

  drawTikzFulcrum(ctx, xA, beamY + 8, { size: 22, color: tp.ink, hatchColor: tp.hatch });
  drawTikzFulcrum(ctx, xB, beamY + 8, { size: 22, color: tp.ink, hatchColor: tp.hatch });

  // Beam + mass (tilts CW about support B if tipping!)
  const tiltRad = ev.tiltDeg * DEG2RAD;
  const relLoad = (xA + sol.loadX * scaleL) - xB;
  const rot2B = (lx, ly) => ({
    x: xB + lx * Math.cos(tiltRad) - ly * Math.sin(tiltRad),
    y: (beamY + 8) + lx * Math.sin(tiltRad) + ly * Math.cos(tiltRad)
  });
  const hasLoad2B = sol.loadMassKg > 0.05;

  ctx.save();
  ctx.translate(xB, beamY + 8);
  ctx.rotate(tiltRad);
  ctx.fillStyle = tp.blockFill; ctx.strokeStyle = tp.ink; ctx.lineWidth = 1.9;
  ctx.fillRect(xA - xB, -16, beamLenPx, 16);
  ctx.strokeRect(xA - xB, -16, beamLenPx, 16);
  if (hasLoad2B) {
    drawTikzMassBlock(ctx, relLoad, -31, 38, 30, { fill: tp.woodFill, stroke: tp.ink, lineWidth: 1.7 });
  }
  ctx.restore();
  if (hasLoad2B) {
    const mLblPt = rot2B(relLoad, -31);
    pushLabel(q, 'M', mLblPt.x, mLblPt.y, { tp, lPal, fontSize: 11, weight: '700' });
  }

  const showFbdVecs2B = Boolean(state.showFBD && state.layers?.showForceVec !== false);
  if (showFbdVecs2B) {
    const fScale = 64 / Math.max(sol.NB, sol.wBeam + sol.wLoad, 1);
    if (sol.NA > 0.5) {
      drawTikzStealthArrow(ctx, xA, beamY + 8, xA, beamY + 8 - clamp(sol.NA * fScale, 28, 66), { color: tp.n, lineWidth: 2.2, originDot: true });
      pushLabel(q, `NA=${sol.NA.toFixed(0)} N`, xA, beamY - 58, { tp, lPal, color: tp.n, fontSize: 10, weight: '700' });
    } else {
      pushLabel(q, 'NA = 0', xA, beamY - 24, { tp, lPal, color: tp.mg, fontSize: 10.5, weight: '700' });
    }
    drawTikzStealthArrow(ctx, xB, beamY + 8, xB, beamY + 8 - clamp(sol.NB * fScale, 32, 74), { color: tp.n, lineWidth: 2.2, originDot: true });
    pushLabel(q, `NB=${sol.NB.toFixed(0)} N`, xB, beamY - 68, { tp, lPal, color: tp.n, fontSize: 10, weight: '700' });
    const midPt = rot2B((xA + beamLenPx * 0.5) - xB, -8);
    drawTikzStealthArrow(ctx, midPt.x, midPt.y, midPt.x, midPt.y + 42, { color: tp.mg, lineWidth: 2.0, originDot: true });
    pushLabel(q, 'mคานg', midPt.x, midPt.y + 52, { tp, lPal, color: tp.mg, fontSize: 10 });
    if (sol.wLoad > 0.5) {
      const lPt = rot2B(relLoad, -16);
      drawTikzStealthArrow(ctx, lPt.x, lPt.y, lPt.x, lPt.y + 46, { color: tp.mg, lineWidth: 1.9, originDot: true });
      pushLabel(q, 'Mg', lPt.x + 10, lPt.y + 44, { tp, lPal, color: tp.mg, align: 'left', fontSize: 10, weight: '700' });
    }
  }

  drawTikzDimensionLine(ctx, xA, beamY + 62, xB, beamY + 62, { color: tp.p, tick: 4 });
  pushLabel(q, `xB=${sol.supportBX.toFixed(1)} m`, (xA + xB) * 0.5, beamY + 74, { tp, lPal, color: tp.p, fontSize: 10 });

  if (!hideHeader) {
    pushLabel(q, sol.isTipping ? 'คานเริ่มกระดก! (NA = 0)' : `NA = ${sol.NA.toFixed(1)} N • NB = ${sol.NB.toFixed(1)} N`, rect.x + 14, rect.y + 18, {
      tp, lPal, align: 'left', color: sol.isTipping ? tp.mg : tp.v, fontSize: compact ? 10 : 11.5, weight: '700'
    });
  }
  flushQueue(ctx, q, rect, tp, lPal, compact);
}

function drawDiagramMode3(ctx, rect, state, tp, lPal, { compact = false, hideHeader = false } = {}) {
  const q = [];
  const ev = evaluateLadderAt(state.simTime3 ?? 0, {
    ladderLengthM: state.ladderLengthM ?? 4.0,
    ladderMassKg: state.ladderMassKg ?? 12,
    ladderAngleDeg: state.ladderAngleDeg ?? 60,
    muS: state.ladderMuS ?? 0.45,
    wallMuS: state.wallMuS ?? 0,
    climberMassKg: state.climberMassKg ?? 60,
    climberFrac: state.climberFrac ?? 0.5,
    g: state.g
  });
  const sol = ev.solution;
  const th = ev.thetaNowDeg * DEG2RAD;
  const wallX = rect.x + Math.max(72, rect.w * 0.24);
  const floorY = rect.y + rect.h * 0.78;
  const Lpx = clamp(Math.min(rect.w * 0.52, rect.h * 0.58), 110, 240);

  drawTikzHatchedSurface(ctx, wallX, floorY - Lpx - 26, wallX, floorY, { side: 'left', color: tp.ink, hatchColor: tp.hatch, depth: 12, spacing: 9 });
  drawTikzHatchedSurface(ctx, wallX, floorY, wallX + Lpx + 54, floorY, { side: 'below', color: tp.ink, hatchColor: tp.hatch, depth: 12, spacing: 9 });

  // Dashed critical angle θmin reference
  if (sol.thetaMinDeg > 2 && sol.thetaMinDeg < 85) {
    const thMin = sol.thetaMinDeg * DEG2RAD;
    const fxMin = wallX + Lpx * Math.cos(thMin);
    const tyMin = floorY - Lpx * Math.sin(thMin);
    ctx.save(); ctx.strokeStyle = tp.mg; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.moveTo(fxMin, floorY); ctx.lineTo(wallX, tyMin); ctx.stroke(); ctx.restore();
    pushLabel(q, `θmin=${sol.thetaMinDeg.toFixed(1)}°`, fxMin + 8, floorY - 12, { tp, lPal, color: tp.mg, align: 'left', fontSize: 9.5, priority: 2 });
  }

  const footX = wallX + Lpx * Math.cos(th);
  const topY = floorY - Lpx * Math.sin(th);

  // Ladder beam
  ctx.save();
  ctx.strokeStyle = sol.isSlipping ? tp.mg : tp.accent;
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(footX, floorY); ctx.lineTo(wallX, topY); ctx.stroke();
  ctx.restore();

  // Angle θ arc
  drawTikzAngleArc(ctx, footX, floorY, 32, Math.PI, Math.PI + th, { color: tp.angle, lineWidth: 1.5 });
  pushLabel(q, `θ=${ev.thetaNowDeg.toFixed(0)}°`, footX - 46, floorY - 16, { tp, lPal, color: tp.angle, fontSize: 10 });

  // Climber dot
  const showFbdVecs3 = Boolean(state.showFBD && state.layers?.showForceVec !== false);
  const cx = footX - Lpx * sol.climberFrac * Math.cos(th);
  const cy = floorY - Lpx * sol.climberFrac * Math.sin(th);
  if (sol.climberMassKg > 0.5) {
    ctx.save(); ctx.fillStyle = tp.p; ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    if (showFbdVecs3) {
      drawTikzStealthArrow(ctx, cx, cy, cx, cy + 44, { color: tp.mg, lineWidth: 2.0 });
      pushLabel(q, 'mpg', cx + 10, cy + 44, { tp, lPal, color: tp.mg, align: 'left', fontSize: 10 });
    }
  }

  // Ladder CM weight & contact forces (gated on FBD toggle)
  if (showFbdVecs3) {
    const mx = (footX + wallX) * 0.5;
    const my = (floorY + topY) * 0.5;
    drawTikzStealthArrow(ctx, mx, my, mx, my + 34, { color: tp.mg, lineWidth: 1.8, originDot: true });
    pushLabel(q, 'mLg', mx - 10, my + 36, { tp, lPal, color: tp.mg, align: 'right', fontSize: 10 });

    const fScale = 64 / Math.max(sol.WTotal, sol.nWall, 1);
    drawTikzStealthArrow(ctx, footX, floorY, footX, floorY - clamp(sol.nFloor * fScale, 36, 76), { color: tp.n, lineWidth: 2.2, originDot: true });
    drawTikzStealthArrow(ctx, footX, floorY, footX - clamp(sol.fsActual * fScale, 26, 68), floorY, { color: tp.f, lineWidth: 2.2 });
    drawTikzStealthArrow(ctx, wallX, topY, wallX + clamp(sol.nWall * fScale, 26, 68), topY, { color: tp.n, lineWidth: 2.2, originDot: true });
    pushLabel(q, 'Nพื้น', footX + 10, floorY - 56, { tp, lPal, color: tp.n, align: 'left', fontSize: 10, weight: '700' });
    pushLabel(q, `fs=${sol.fsActual.toFixed(0)} N`, footX - 42, floorY + 18, { tp, lPal, color: tp.f, fontSize: 10, weight: '700' });
    pushLabel(q, 'Nกำแพง', wallX + 46, topY - 14, { tp, lPal, color: tp.n, align: 'left', fontSize: 10, weight: '700' });
    if (sol.isRoughWall && sol.fWall > 0.5) {
      drawTikzStealthArrow(ctx, wallX, topY, wallX, topY - clamp(sol.fWall * fScale, 22, 52), { color: tp.f, lineWidth: 2.0 });
      pushLabel(q, 'fw', wallX - 10, topY - 36, { tp, lPal, color: tp.f, align: 'right', fontSize: 10 });
    }
  }

  if (!hideHeader) {
    pushLabel(q, sol.isSlipping ? 'เกินขีดจำกัดความเสียดทานสถิต — บันไดไถล!' : `fs = ${sol.fsActual.toFixed(1)} N / fs,max = ${sol.fsMax.toFixed(1)} N • θmin = ${sol.thetaMinDeg.toFixed(1)}°`, rect.x + 14, rect.y + 18, {
      tp, lPal, align: 'left', color: sol.isSlipping ? tp.mg : tp.v, fontSize: compact ? 10 : 11.5, weight: '700'
    });
  }
  flushQueue(ctx, q, rect, tp, lPal, compact);
}

function drawDiagramMode4(ctx, rect, state, tp, lPal, { compact = false, hideHeader = false } = {}) {
  const q = [];
  const ev = evaluateBlockAt(state.simTime4 ?? 0, state);
  const sol = ev.solution;
  const pxPerM = clamp(Math.min(rect.w * 0.16, rect.h * 0.24), 56, 98);
  const bw = sol.widthM * pxPerM;
  const bh = sol.heightM * pxPerM;

  if (sol.subMode === '4A') {
    const floorY = rect.y + rect.h * 0.72;
    drawTikzHatchedSurface(ctx, rect.x + 28, floorY, rect.x + rect.w - 28, floorY, { side: 'below', color: tp.ink, hatchColor: tp.hatch, depth: 12, spacing: 9 });
    const cx = rect.x + rect.w * 0.50 + (sol.regime === 'sliding' ? ev.slideDistM * 26 : 0);
    const pivX = cx + bw * 0.5;
    const tipRad = ev.tipDeg * DEG2RAD;
    const toScreen4A = (lx, ly) => ({
      x: pivX + lx * Math.cos(tipRad) - ly * Math.sin(tipRad),
      y: floorY + lx * Math.sin(tipRad) + ly * Math.cos(tipRad)
    });

    ctx.save();
    ctx.translate(pivX, floorY);
    ctx.rotate(tipRad);
    drawTikzMassBlock(ctx, -bw * 0.5, -bh * 0.5, bw, bh, { fill: tp.blockFill, stroke: tp.ink, lineWidth: 2.0 });
    // CG cross
    ctx.strokeStyle = tp.mg; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-bw * 0.5 - 6, -bh * 0.5); ctx.lineTo(-bw * 0.5 + 6, -bh * 0.5); ctx.moveTo(-bw * 0.5, -bh * 0.5 - 6); ctx.lineTo(-bw * 0.5, -bh * 0.5 + 6); ctx.stroke();
    ctx.restore();

    const cgPt = toScreen4A(-bw * 0.5, -bh * 0.5);
    // Vertical CG plumb line straight down in screen space
    ctx.save();
    ctx.strokeStyle = tp.mg; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(cgPt.x, cgPt.y); ctx.lineTo(cgPt.x, floorY + 2); ctx.stroke();
    ctx.restore();
    pushLabel(q, 'CG', cgPt.x, cgPt.y - 14, { tp, lPal, color: tp.mg, fontSize: 10.5, weight: '700' });

    // Applied push force P at height y (rotates with tipping corner)
    const showFbdVecs4 = Boolean(state.showFBD && state.layers?.showForceVec !== false);
    if (state.layers?.showForceVec !== false && sol.pushForceN > 0.2) {
      const pushPt = toScreen4A(-bw, -sol.pushHeightM * pxPerM);
      const pLen = clamp(sol.pushForceN * 1.15, 28, 86);
      drawTikzStealthArrow(ctx, pushPt.x - pLen, pushPt.y, pushPt.x, pushPt.y, { color: tp.f, lineWidth: 2.3 });
      pushLabel(q, `P=${sol.pushForceN.toFixed(0)} N`, pushPt.x - pLen - 6, pushPt.y - 8, { tp, lPal, color: tp.f, align: 'right', fontSize: 10.5, weight: '700' });
    }

    // FBD vectors (N at xN, mg, fs) gated on FBD toggle & rotated with tipping corner
    if (showFbdVecs4) {
      const nPt = toScreen4A(-bw * 0.5 + sol.xN * pxPerM, 0);
      drawTikzStealthArrow(ctx, nPt.x, nPt.y, nPt.x, nPt.y - 54, { color: tp.n, lineWidth: 2.2, originDot: true });
      pushLabel(q, 'N', nPt.x + 8, nPt.y - 54, { tp, lPal, color: tp.n, align: 'left', fontSize: 10.5, weight: '700' });
      drawTikzStealthArrow(ctx, cgPt.x, cgPt.y, cgPt.x, cgPt.y + 52, { color: tp.mg, lineWidth: 2.1, originDot: true });
      pushLabel(q, 'mg', cgPt.x - 10, cgPt.y + 52, { tp, lPal, color: tp.mg, align: 'right', fontSize: 10.5, weight: '700' });
      if (sol.fs > 0.2) {
        const fsPt = toScreen4A(sol.regime === 'toppling' ? 0 : -bw * 0.15, 0);
        drawTikzStealthArrow(ctx, fsPt.x, fsPt.y, fsPt.x - bw * 0.7, fsPt.y, { color: tp.f, lineWidth: 2.0 });
        pushLabel(q, 'fs', fsPt.x - bw * 0.35, fsPt.y + 18, { tp, lPal, color: tp.f, fontSize: 10.5 });
      }
      if (sol.xN > 0.02) {
        drawTikzDimensionLine(ctx, cx, floorY + 34, nPt.x, floorY + 34, { color: tp.p, tick: 4 });
        pushLabel(q, `xN=${sol.xN.toFixed(2)} m`, (cx + nPt.x) * 0.5, floorY + 46, { tp, lPal, color: tp.p, fontSize: 9.5 });
      }
    }
    if (!hideHeader) {
      const regTxt = sol.regime === 'toppling' ? 'วัตถุล้มคว่ำก่อน!' : (sol.regime === 'sliding' ? 'วัตถุไถลก่อน!' : 'สมดุลอยู่นิ่ง');
      pushLabel(q, `${regTxt} • Pslide = ${sol.pSlide.toFixed(1)} N • Ptopple = ${sol.pTopple.toFixed(1)} N`, rect.x + 14, rect.y + 18, {
        tp, lPal, align: 'left', color: sol.regime === 'toppling' ? tp.mg : (sol.regime === 'sliding' ? tp.f : tp.v), fontSize: compact ? 10 : 11.5, weight: '700'
      });
    }
    flushQueue(ctx, q, rect, tp, lPal, compact);
    return;
  }

  // Mode 4B: Tilted ramp
  const a = sol.tiltAngleDeg * DEG2RAD;
  const rx0 = rect.x + Math.max(48, rect.w * 0.16);
  const ry0 = rect.y + rect.h * 0.78;
  const rampLen = clamp(rect.w * 0.68, 180, 360);
  const rx1 = rx0 + rampLen * Math.cos(a);
  const ry1 = ry0 - rampLen * Math.sin(a);

  // Horizontal base reference
  ctx.save(); ctx.strokeStyle = tp.muted; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.0;
  ctx.beginPath(); ctx.moveTo(rx0, ry0); ctx.lineTo(rx0 + rampLen * 0.72, ry0); ctx.stroke(); ctx.restore();
  drawTikzHatchedSurface(ctx, rx0, ry0, rx1, ry1, { side: 'below', color: tp.ink, hatchColor: tp.hatch, depth: 11, spacing: 9 });
  if (sol.tiltAngleDeg > 2) {
    drawTikzAngleArc(ctx, rx0, ry0, 36, -a, 0, { color: tp.angle, lineWidth: 1.5 });
    pushLabel(q, `α=${sol.tiltAngleDeg.toFixed(0)}°`, rx0 + 52, ry0 - 10, { tp, lPal, color: tp.angle, fontSize: 10 });
  }

  const sMid = rampLen * 0.56 - (sol.regime === 'sliding' ? ev.slideDistM * 24 : 0);
  const bx = rx0 + sMid * Math.cos(a);
  const by = ry0 - sMid * Math.sin(a);
  const tipRad = ev.tipDeg * DEG2RAD;
  const netAng = -(a + tipRad);
  const pivX = bx - (bw * 0.5) * Math.cos(a);
  const pivY = by + (bw * 0.5) * Math.sin(a);
  const blockToScreen = (lx, ly) => ({
    x: pivX + lx * Math.cos(netAng) - ly * Math.sin(netAng),
    y: pivY + lx * Math.sin(netAng) + ly * Math.cos(netAng)
  });

  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(-a);
  ctx.translate(-bw * 0.5, 0);
  ctx.rotate(-tipRad);
  drawTikzMassBlock(ctx, bw * 0.5, -bh * 0.5, bw, bh, { fill: tp.blockFill, stroke: tp.ink, lineWidth: 2.0 });
  ctx.restore();

  // Vertical CG plumb line straight down in screen space (rotated with tipping corner)
  const cgPt = blockToScreen(bw * 0.5, -bh * 0.5);
  ctx.save();
  ctx.strokeStyle = tp.mg; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(cgPt.x, cgPt.y); ctx.lineTo(cgPt.x, cgPt.y + Math.max(58, bh * 0.72)); ctx.stroke();
  ctx.restore();
  pushLabel(q, 'CG', cgPt.x + 10, cgPt.y - 8, { tp, lPal, color: tp.mg, align: 'left', fontSize: 10, weight: '700' });

  const showFbdVecs4B = Boolean(state.showFBD && state.layers?.showForceVec !== false);
  if (showFbdVecs4B) {
    drawTikzStealthArrow(ctx, cgPt.x, cgPt.y, cgPt.x, cgPt.y + Math.max(58, bh * 0.72), { color: tp.mg, lineWidth: 2.1, originDot: true });
    pushLabel(q, 'mg', cgPt.x + 12, cgPt.y + 52, { tp, lPal, color: tp.mg, align: 'left', fontSize: 10.5, weight: '700' });
    const nPt = blockToScreen(bw * 0.5 - sol.xN * pxPerM, 0);
    drawTikzStealthArrow(ctx, nPt.x, nPt.y, nPt.x - Math.sin(a) * 52, nPt.y - Math.cos(a) * 52, { color: tp.n, lineWidth: 2.1, originDot: true });
    pushLabel(q, 'N', nPt.x - Math.sin(a) * 58, nPt.y - Math.cos(a) * 58, { tp, lPal, color: tp.n, fontSize: 10.5, weight: '700' });
    if (sol.fs > 0.2) {
      const fsPt = blockToScreen(sol.regime === 'toppling' ? 0 : bw * 0.5, 0);
      drawTikzStealthArrow(ctx, fsPt.x, fsPt.y, fsPt.x + Math.cos(a) * 44, fsPt.y - Math.sin(a) * 44, { color: tp.f, lineWidth: 2.0 });
      pushLabel(q, 'fs', fsPt.x + Math.cos(a) * 50, fsPt.y - Math.sin(a) * 50, { tp, lPal, color: tp.f, fontSize: 10 });
    }
  }

  if (!hideHeader) {
    const regTxt = sol.regime === 'toppling' ? 'ล้มคว่ำก่อนไถล!' : (sol.regime === 'sliding' ? 'ไถลก่อนล้ม!' : 'สมดุลอยู่นิ่ง');
    pushLabel(q, `${regTxt} • αslide=${sol.alphaSlideDeg.toFixed(1)}° • αtopple=${sol.alphaToppleDeg.toFixed(1)}°`, rect.x + 14, rect.y + 18, {
      tp, lPal, align: 'left', color: sol.regime === 'toppling' ? tp.mg : (sol.regime === 'sliding' ? tp.f : tp.v), fontSize: compact ? 10 : 11.5, weight: '700'
    });
  }
  flushQueue(ctx, q, rect, tp, lPal, compact);
}

export function renderModeDiagram2D(ctx, rect, state = {}, { isDark = true, compact = false, hideBottomPanel = false, hideHeader = false, printWhite = false } = {}) {
  const tp = getTikzPalette(isDark, { printWhite });
  const lPal = getCleanLabelColors(tp.isDark);
  ctx.save();
  ctx.fillStyle = tp.bg;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  const effHideHeader = hideHeader || printWhite;

  const mode = state.activeMode || 'mode1';
  if (mode === 'mode1') drawDiagramMode1(ctx, rect, state, tp, lPal, { compact, hideBottomPanel, hideHeader: effHideHeader });
  else if (mode === 'mode2') drawDiagramMode2(ctx, rect, state, tp, lPal, { compact, hideBottomPanel, hideHeader: effHideHeader });
  else if (mode === 'mode3') drawDiagramMode3(ctx, rect, state, tp, lPal, { compact, hideBottomPanel, hideHeader: effHideHeader });
  else drawDiagramMode4(ctx, rect, state, tp, lPal, { compact, hideBottomPanel, hideHeader: effHideHeader });
  ctx.restore();
}
