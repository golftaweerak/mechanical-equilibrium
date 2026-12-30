/**
 * Mode 4 Renderer: Sliding vs Toppling & Center of Gravity (4A Push / 4B Tilt)
 * ZERO roundRect() calls — frameless drawCleanLabel + flushCleanLabels.
 */

import { drawCleanLabel, flushCleanLabels, getCleanLabelColors } from '../../share/canvas-labels.js?v=10';
import { getTikzPalette, drawProjectedVectorSet } from '../../share/realworld/tikz-diagram-core.js?v=10';
import { makeCanvasMathOpts } from '../core/math-render.js?v=10';
import { evaluateBlockAt } from '../core/physics-slide-topple.js?v=10';
import { renderSlideToppleLab3D } from './pbr-lab-engine.js?v=10';

export function renderMode4SlideTopple(ctx, rect, state, cam, { isDark = true, compact = false } = {}) {
  const pal = getCleanLabelColors(isDark);
  const tPal = getTikzPalette(isDark);
  const evalData = evaluateBlockAt(state.simTime4 ?? 0, state);
  const sol = evalData.solution;

  const res3d = renderSlideToppleLab3D(ctx, rect, evalData, state, cam, isDark);
  if (!res3d.rendered) return { fellBack: true };

  drawProjectedVectorSet(ctx, res3d.vectors, tPal, { useHalo: true });
  const q = [];
  for (const fl of res3d.fbdLabels) {
    q.push({ text: fl.text, sx: fl.sx, sy: fl.sy, priority: 1, opts: makeCanvasMathOpts({ isDark, color: tPal[fl.kind] || tPal.ink, haloWidth: 3.4, fontSize: compact ? 10 : 11, weight: '700', palette: pal }) });
  }
  flushCleanLabels(ctx, q, { minX: rect.x + 12, maxX: rect.x + rect.w - 12, minY: rect.y + 30, maxY: rect.y + rect.h - 10 }, { isDark, dropSecondary: compact, palette: pal });

  const regCol = sol.regime === 'toppling' ? tPal.mg : (sol.regime === 'sliding' ? tPal.f : tPal.v);
  let tele;
  if (sol.subMode === '4A') {
    const regTxt = sol.regime === 'toppling' ? 'ล้มคว่ำ!' : (sol.regime === 'sliding' ? 'ไถล!' : 'สมดุล');
    tele = compact || rect.w < 430
      ? `${regTxt} • xN ${sol.xN.toFixed(2)} m`
      : `${regTxt}  •  Pslide = ${sol.pSlide.toFixed(1)} N  •  Ptopple = ${sol.pTopple.toFixed(1)} N  •  xN = ${sol.xN.toFixed(2)} m`;
  } else {
    const regTxt = sol.regime === 'toppling' ? 'ล้มคว่ำก่อนไถล!' : (sol.regime === 'sliding' ? 'ไถลก่อนล้ม!' : 'สมดุล');
    tele = compact || rect.w < 430
      ? `${regTxt} • α ${sol.tiltAngleDeg.toFixed(0)}°`
      : `${regTxt}  •  αslide = ${sol.alphaSlideDeg.toFixed(1)}°  •  αtopple = ${sol.alphaToppleDeg.toFixed(1)}°  •  CG ${sol.cgOutsideBase ? 'ออกนอกฐาน' : 'อยู่ในฐาน'}`;
  }
  drawCleanLabel(ctx, tele, rect.x + 14, rect.y + 18, rect, makeCanvasMathOpts({
    isDark, align: 'left', color: regCol, fontSize: compact ? 10.5 : 12, weight: '700', palette: pal
  }));
  return { rendered: true };
}
