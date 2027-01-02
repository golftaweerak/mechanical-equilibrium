/**
 * Mode 2 Renderer: Hinged Boom (2A) & Overhang Supports (2B)
 * ZERO roundRect() calls — frameless drawCleanLabel + flushCleanLabels.
 */

import { drawCleanLabel, flushCleanLabels, getCleanLabelColors } from '../../share/canvas-labels.js?v=13';
import { getTikzPalette, drawProjectedVectorSet } from '../../share/realworld/tikz-diagram-core.js?v=13';
import { makeCanvasMathOpts } from '../core/math-render.js?v=22';
import { solveHingedBoom, evaluateOverhangAt } from '../core/physics-torque-boom.js?v=22';
import { renderTorqueBoomLab3D } from './pbr-lab-engine.js?v=22';

export function renderMode2TorqueBoom(ctx, rect, state, cam, { isDark = true, compact = false } = {}) {
  const pal = getCleanLabelColors(isDark);
  const tPal = getTikzPalette(isDark);
  const is2B = state.mode2SubView === '2B';

  const evalData = is2B
    ? evaluateOverhangAt(state.simTime2 ?? 0, {
      beamMassKg: state.beamMassKg ?? 10,
      beamLengthM: state.beamLengthM ?? 4.0,
      supportBX: state.supportBX ?? 2.6,
      loadMassKg: state.overhangLoadMassKg ?? 12,
      loadX: state.overhangLoadX ?? 2.8,
      g: state.g
    })
    : {
      t: 0,
      tiltDeg: 0,
      solution: solveHingedBoom({
        beamMassKg: state.beamMassKg ?? 10,
        beamLengthM: state.beamLengthM ?? 4.0,
        loadMassKg: state.loadMassKg2 ?? 15,
        loadX: state.boomLoadX ?? 2.5,
        wireAngleDeg: state.wireAngleDeg ?? 37,
        g: state.g
      })
    };

  const sol = evalData.solution;
  const res3d = renderTorqueBoomLab3D(ctx, rect, evalData, state, cam, isDark);
  if (!res3d.rendered) return { fellBack: true };

  drawProjectedVectorSet(ctx, res3d.vectors, tPal, { useHalo: true });
  const q = [];
  for (const fl of res3d.fbdLabels) {
    q.push({ text: fl.text, sx: fl.sx, sy: fl.sy, priority: 1, opts: makeCanvasMathOpts({ isDark, color: tPal[fl.kind] || tPal.ink, haloWidth: 3.4, fontSize: compact ? 10 : 11, weight: '700', palette: pal }) });
  }
  flushCleanLabels(ctx, q, { minX: rect.x + 12, maxX: rect.x + rect.w - 12, minY: rect.y + 30, maxY: rect.y + rect.h - 10 }, { isDark, dropSecondary: compact, palette: pal });

  let tele = '';
  let teleCol = tPal.v;
  if (is2B) {
    if (sol.isTipping) {
      tele = 'คานเริ่มกระดก! (NA = 0)';
      teleCol = tPal.mg;
    } else {
      tele = compact || rect.w < 430
        ? `NA ${sol.NA.toFixed(0)} N • NB ${sol.NB.toFixed(0)} N`
        : `NA = ${sol.NA.toFixed(1)} N  •  NB = ${sol.NB.toFixed(1)} N  •  ระยะเริ่มกระดก x = ${sol.xCritTip.toFixed(2)} m`;
    }
  } else {
    tele = compact || rect.w < 430
      ? `T ${sol.wireT.toFixed(0)} N • R ${sol.R.toFixed(0)} N`
      : `T = ${sol.wireT.toFixed(1)} N  •  Rx = ${sol.Rx.toFixed(1)} N  •  Ry = ${sol.Ry.toFixed(1)} N  •  R = ${sol.R.toFixed(1)} N`;
  }
  drawCleanLabel(ctx, tele, rect.x + 14, rect.y + 18, rect, makeCanvasMathOpts({
    isDark, align: 'left', color: teleCol, fontSize: compact ? 10.5 : 12, weight: '700', palette: pal
  }));
  return { rendered: true };
}
