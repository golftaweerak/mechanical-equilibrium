/**
 * Thin Mechanical Equilibrium adapter over shared GGieSimulations/share/math-core.js
 * Re-exports offline textbook HTML math & Canvas math typography v2 (lining numerals + SI Unit Guard).
 */

import {
  renderOfflineTexToHtml as sharedTexToHtml,
  renderOfflineMixedHtml as sharedMixedHtml,
  renderOfflineStaticMath as sharedStaticMath,
  createCanvasMathTokenizer,
  makeCanvasMathOpts as sharedMakeCanvasMathOpts,
  getMathTokenFont,
  measureMathTokens,
  drawMathTokens
} from '../../share/math-core.js?v=13';

export {
  escapeHtml,
  parseMathSegments,
  isKaTeXReady,
  plainFallbackFromTex,
  texToHtml,
  renderMixedHtml,
  renderStaticMath,
  getMathTokenFont,
  measureMathTokens,
  drawMathTokens
} from '../../share/math-core.js?v=13';

export const getMeMathFont = getMathTokenFont;
export const measureMeMathTokens = measureMathTokens;
export const drawMeMathTokens = drawMathTokens;

const SUB_MAP = {
  T_1: ['T', '1'], T1: ['T', '1'],
  T_2: ['T', '2'], T2: ['T', '2'],
  T_max: ['T', 'max'], Tmax: ['T', 'max'],
  m_คาน: ['m', 'คาน'], mคาน: ['m', 'คาน'],
  m_L: ['m', 'L'], mL: ['m', 'L'],
  m_p: ['m', 'p'], mp: ['m', 'p'],
  R_x: ['R', 'x'], Rx: ['R', 'x'],
  R_y: ['R', 'y'], Ry: ['R', 'y'],
  N_A: ['N', 'A'], NA: ['N', 'A'],
  N_B: ['N', 'B'], NB: ['N', 'B'],
  N_พื้น: ['N', 'พื้น'], Nพื้น: ['N', 'พื้น'],
  N_กำแพง: ['N', 'กำแพง'], Nกำแพง: ['N', 'กำแพง'],
  f_s: ['f', 's'], fs: ['f', 's'],
  f_w: ['f', 'w'], fw: ['f', 'w'],
  f_smax: ['f', 's,max'], fsmax: ['f', 's,max'],
  'f_s,max': ['f', 's,max'], 'fs,max': ['f', 's,max'],
  f_k: ['f', 'k'], fk: ['f', 'k'],
  θ_1: ['θ', '1'], θ1: ['θ', '1'],
  θ_2: ['θ', '2'], θ2: ['θ', '2'],
  θ_min: ['θ', 'min'], θmin: ['θ', 'min'],
  x_N: ['x', 'N'], xN: ['x', 'N'],
  x_B: ['x', 'B'], xB: ['x', 'B'],
  P_slide: ['P', 'slide'], Pslide: ['P', 'slide'],
  P_topple: ['P', 'topple'], Ptopple: ['P', 'topple'],
  α_slide: ['α', 'slide'], αslide: ['α', 'slide'],
  α_topple: ['α', 'topple'], αtopple: ['α', 'topple'],
  τ_ทวน: ['τ', 'ทวน'], τทวน: ['τ', 'ทวน'],
  τ_ตาม: ['τ', 'ตาม'], τตาม: ['τ', 'ตาม'],
  Στ_ทวน: ['Στ', 'ทวน'], Στทวน: ['Στ', 'ทวน'],
  Στ_ตาม: ['Στ', 'ตาม'], Στตาม: ['Στ', 'ตาม'],
  μ_s: ['μ', 's'], μs: ['μ', 's'],
  μ_w: ['μ', 'w'], μw: ['μ', 'w'],
  y_crit: ['y', 'crit'], ycrit: ['y', 'crit']
};

export const tokenizeCanvasMath = createCanvasMathTokenizer({ subMap: SUB_MAP });

export function renderOfflineTexToHtml(tex, displayMode = false) {
  return sharedTexToHtml(tex, displayMode, { classPrefix: 'gg' });
}

export function renderOfflineMixedHtml(text) {
  return sharedMixedHtml(text, { classPrefix: 'gg' });
}

export function renderOfflineStaticMath(root) {
  return sharedStaticMath(root, { classPrefix: 'gg' });
}

export function makeCanvasMathOpts(extra = {}) {
  return sharedMakeCanvasMathOpts(tokenizeCanvasMath, extra);
}
