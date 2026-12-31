/**
 * Mode 3 Renderer: Ladder Static Equilibrium
 * ZERO roundRect() calls — frameless drawCleanLabel + flushCleanLabels.
 */

import { drawCleanLabel, flushCleanLabels, getCleanLabelColors } from '../../share/canvas-labels.js?v=13';
import { getTikzPalette, drawProjectedVectorSet } from '../../share/realworld/tikz-diagram-core.js?v=13';
import { makeCanvasMathOpts } from '../core/math-render.js?v=18';
import { evaluateLadderAt } from '../core/physics-ladder.js?v=18';
import { renderLadderLab3D } from './pbr-lab-engine.js?v=18';

export function renderMode3Ladder(ctx, rect, state, cam, { isDark = true, compact = false } = {}) {
  const pal = getCleanLabelColors(isDark);
  const tPal = getTikzPalette(isDark);

  const evalData = evaluateLadderAt(state.simTime3 ?? 0, {
    ladderLengthM: state.ladderLengthM ?? 4.0,
    ladderMassKg: state.ladderMassKg ?? 12,
    ladderAngleDeg: state.ladderAngleDeg ?? 60,
    muS: state.ladderMuS ?? 0.45,
    wallMuS: state.wallMuS ?? 0,
    climberMassKg: state.climberMassKg ?? 60,
    climberFrac: state.climberFrac ?? 0.5,
    g: state.g
  });
  const sol = evalData.solution;
  const res3d = renderLadderLab3D(ctx, rect, evalData, state, cam, isDark);
  if (!res3d.rendered) return { fellBack: true };

  drawProjectedVectorSet(ctx, res3d.vectors, tPal, { useHalo: true });
  const q = [];
  for (const fl of res3d.fbdLabels) {
    q.push({ text: fl.text, sx: fl.sx, sy: fl.sy, priority: 1, opts: makeCanvasMathOpts({ isDark, color: tPal[fl.kind] || tPal.ink, haloWidth: 3.4, fontSize: compact ? 10 : 11, weight: '700', palette: pal }) });
  }
  flushCleanLabels(ctx, q, { minX: rect.x + 12, maxX: rect.x + rect.w - 12, minY: rect.y + 30, maxY: rect.y + rect.h - 10 }, { isDark, dropSecondary: compact, palette: pal });

  const tele = sol.isSlipping
    ? 'เกินขีดจำกัดความเสียดทานสถิต — บันไดไถล!'
    : (compact || rect.w < 430
      ? `fs ${sol.fsActual.toFixed(0)} / ${sol.fsMax.toFixed(0)} N • θmin ${sol.thetaMinDeg.toFixed(1)}°`
      : `fs = ${sol.fsActual.toFixed(1)} N (สูงสุด ${sol.fsMax.toFixed(1)} N)  •  Nกำแพง = ${sol.nWall.toFixed(1)} N  •  θmin = ${sol.thetaMinDeg.toFixed(1)}°`);
  drawCleanLabel(ctx, tele, rect.x + 14, rect.y + 18, rect, makeCanvasMathOpts({
    isDark, align: 'left', color: sol.isSlipping ? tPal.mg : tPal.v, fontSize: compact ? 10.5 : 12, weight: '700', palette: pal
  }));
  return { rendered: true };
}
