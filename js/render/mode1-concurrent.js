/**
 * Mode 1 Renderer: Concurrent Forces & Lami's Theorem (1A / 1B)
 * ZERO roundRect() calls — frameless drawCleanLabel + flushCleanLabels.
 */

import { drawCleanLabel, flushCleanLabels, getCleanLabelColors } from '../../share/canvas-labels.js?v=10';
import { getTikzPalette, drawProjectedVectorSet } from '../../share/realworld/tikz-diagram-core.js?v=10';
import { makeCanvasMathOpts } from '../core/math-render.js?v=12';
import { evaluateConcurrentAt } from '../core/physics-concurrent.js?v=12';
import { renderConcurrentLab3D } from './pbr-lab-engine.js?v=12';

export function drawLamiRatioStrip(ctx, rect, sol, { isDark = true, pal = getCleanLabelColors(isDark), compact = false } = {}) {
  ctx.save();
  ctx.fillStyle = isDark ? 'rgba(6, 12, 28, 0.78)' : 'rgba(248, 250, 252, 0.90)';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.28)' : 'rgba(15, 23, 42, 0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

  const midY = rect.y + rect.h * 0.5;
  const cols = [
    { label: `T1 / sin(${sol.alphaDeg.toFixed(0)}°)`, val: `${sol.lamiT1.toFixed(1)} N`, col: isDark ? '#c084fc' : '#6d28d9' },
    { label: `T2 / sin(${sol.betaDeg.toFixed(0)}°)`, val: `${sol.lamiT2.toFixed(1)} N`, col: isDark ? '#c084fc' : '#6d28d9' },
    { label: `mg / sin(${sol.gammaDeg.toFixed(0)}°)`, val: `${sol.lamiW.toFixed(1)} N`, col: isDark ? '#f87171' : '#b91c1c' }
  ];
  const slotW = rect.w / 3;
  cols.forEach((c, i) => {
    const cx = rect.x + slotW * (i + 0.5);
    drawCleanLabel(ctx, c.label, cx, midY - (compact ? 7 : 9), rect, makeCanvasMathOpts({ isDark, tier: 'secondary', fontSize: compact ? 9.5 : 11, palette: pal }));
    drawCleanLabel(ctx, c.val, cx, midY + (compact ? 9 : 11), rect, makeCanvasMathOpts({ isDark, color: c.col, fontSize: compact ? 11 : 13, weight: '700', palette: pal }));
    if (i < 2) {
      drawCleanLabel(ctx, '=', rect.x + slotW * (i + 1), midY + 1, rect, { isDark, tier: 'secondary', fontSize: 13, weight: '700', palette: pal });
    }
  });
  ctx.restore();
}

export function renderMode1Concurrent(ctx, rect, state, cam, { isDark = true, hideBottomPanel = false, compact = false } = {}) {
  const pal = getCleanLabelColors(isDark);
  const tPal = getTikzPalette(isDark);
  const is1B = state.mode1SubView === '1B';
  const showStrip = is1B && !hideBottomPanel && rect.h >= 210;
  const stripH = showStrip ? 56 : 0;
  const stageRect = { x: rect.x, y: rect.y, w: rect.w, h: Math.max(120, rect.h - stripH) };

  const ev = evaluateConcurrentAt(state.simTime1 ?? 0, {
    massKg: state.massKg ?? 5,
    theta1Deg: state.theta1Deg ?? 45,
    theta2Deg: state.theta2Deg ?? 45,
    tMaxN: state.tMaxN ?? 150,
    g: state.g
  });
  const sol = ev.solution;
  const res3d = renderConcurrentLab3D(ctx, stageRect, ev, state, cam, isDark);
  if (!res3d.rendered) return { fellBack: true };

  drawProjectedVectorSet(ctx, res3d.vectors, tPal, { useHalo: true });
  const q = [];
  for (const fl of res3d.fbdLabels) {
    q.push({ text: fl.text, sx: fl.sx, sy: fl.sy, priority: 1, opts: makeCanvasMathOpts({ isDark, color: tPal[fl.kind] || tPal.ink, haloWidth: 3.4, fontSize: compact ? 10 : 11, weight: '700', palette: pal }) });
  }
  flushCleanLabels(ctx, q, { minX: stageRect.x + 12, maxX: stageRect.x + stageRect.w - 12, minY: stageRect.y + 30, maxY: stageRect.y + stageRect.h - 10 }, { isDark, dropSecondary: compact, palette: pal });

  const tele = sol.isSnapped
    ? 'เชือกขาด! (T > Tmax)'
    : (compact || rect.w < 430
      ? `T1 ${sol.t1.toFixed(1)} N • T2 ${sol.t2.toFixed(1)} N`
      : `T1 = ${sol.t1.toFixed(1)} N  •  T2 = ${sol.t2.toFixed(1)} N  •  mg = ${sol.mg.toFixed(1)} N  •  Tmax = ${sol.tMaxN.toFixed(0)} N`);
  drawCleanLabel(ctx, tele, rect.x + 14, rect.y + 18, rect, makeCanvasMathOpts({
    isDark, align: 'left', color: sol.isSnapped ? tPal.mg : tPal.v, fontSize: compact ? 10.5 : 12, weight: '700', palette: pal
  }));

  if (showStrip) {
    const rightReserve = rect.w >= 540 ? 172 : 16;
    drawLamiRatioStrip(ctx, { x: rect.x + 16, y: rect.y + stageRect.h + 4, w: Math.max(160, rect.w - 16 - rightReserve), h: 48 }, sol, { isDark, pal, compact });
  }
  return { rendered: true };
}
