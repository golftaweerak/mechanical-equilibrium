/**
 * Quick Scenarios (10), Bridge Schema & Dynamic Mechanism Summaries
 * Pure JS — Zero DOM imports, zero institutional abbreviations.
 */

import { solveConcurrentForces } from './physics-concurrent.js?v=11';
import { solveHingedBoom, solveOverhangBeam } from './physics-torque-boom.js?v=11';
import { solveLadderEquilibrium } from './physics-ladder.js?v=11';
import { solvePushBlock, solveTiltBlock } from './physics-slide-topple.js?v=11';

export const ME_BRIDGE_SCHEMA = {
  defaultSub: '1A',
  subMap: {
    '1A': { mode: 'mode1', subKey: 'mode1SubView' },
    '1B': { mode: 'mode1', subKey: 'mode1SubView' },
    '2A': { mode: 'mode2', subKey: 'mode2SubView' },
    '2B': { mode: 'mode2', subKey: 'mode2SubView' },
    '3A': { mode: 'mode3', subKey: 'mode3SubView' },
    '4A': { mode: 'mode4', subKey: 'mode4SubView' },
    '4B': { mode: 'mode4', subKey: 'mode4SubView' }
  },
  fields: [
    // Mode 1: Concurrent Forces
    { key: 'm', stateKey: 'massKg', type: 'number', min: 0.5, max: 50, subs: ['1A', '1B'] },
    { key: 'th1', stateKey: 'theta1Deg', type: 'number', min: 0, max: 85, subs: ['1A', '1B'] },
    { key: 'th2', stateKey: 'theta2Deg', type: 'number', min: 0, max: 85, subs: ['1A', '1B'] },
    { key: 'tmax', stateKey: 'tMaxN', type: 'number', min: 30, max: 500, subs: ['1A', '1B'] },
    // Mode 2A: Hinged Boom
    { key: 'mb', stateKey: 'beamMassKg', type: 'number', min: 1, max: 40, subs: ['2A', '2B'] },
    { key: 'L', stateKey: 'beamLengthM', type: 'number', min: 2, max: 6, subs: ['2A', '2B'] },
    { key: 'M', stateKey: 'loadMassKg2', type: 'number', min: 0, max: 50, subs: ['2A'] },
    { key: 'x', stateKey: 'boomLoadX', type: 'number', min: 0.2, max: 6, subs: ['2A'] },
    { key: 'phi', stateKey: 'wireAngleDeg', type: 'number', min: 15, max: 75, subs: ['2A'] },
    // Mode 2B: Overhang Supports
    { key: 'xb', stateKey: 'supportBX', type: 'number', min: 1.2, max: 5.5, subs: ['2B'] },
    { key: 'M', stateKey: 'overhangLoadMassKg', type: 'number', min: 0, max: 50, subs: ['2B'] },
    { key: 'x', stateKey: 'overhangLoadX', type: 'number', min: 0, max: 6, subs: ['2B'] },
    // Mode 3A: Ladder
    { key: 'L', stateKey: 'ladderLengthM', type: 'number', min: 2, max: 6, subs: ['3A'] },
    { key: 'mL', stateKey: 'ladderMassKg', type: 'number', min: 4, max: 40, subs: ['3A'] },
    { key: 'th', stateKey: 'ladderAngleDeg', type: 'number', min: 20, max: 82, subs: ['3A'] },
    { key: 'mu', stateKey: 'ladderMuS', type: 'number', min: 0.05, max: 1.0, subs: ['3A'] },
    { key: 'muw', stateKey: 'wallMuS', type: 'number', min: 0, max: 0.5, subs: ['3A'] },
    { key: 'mp', stateKey: 'climberMassKg', type: 'number', min: 0, max: 120, subs: ['3A'] },
    { key: 's', stateKey: 'climberFrac', type: 'number', min: 0, max: 1, subs: ['3A'] },
    // Mode 4A & 4B: Slide vs Topple
    { key: 'b', stateKey: 'blockWidthM', type: 'number', min: 0.4, max: 2.0, subs: ['4A', '4B'] },
    { key: 'h', stateKey: 'blockHeightM', type: 'number', min: 0.4, max: 2.4, subs: ['4A', '4B'] },
    { key: 'm', stateKey: 'blockMassKg', type: 'number', min: 1, max: 50, subs: ['4A', '4B'] },
    { key: 'mu', stateKey: 'blockMuS', type: 'number', min: 0.05, max: 1.0, subs: ['4A', '4B'] },
    { key: 'P', stateKey: 'pushForceN', type: 'number', min: 0, max: 200, subs: ['4A'] },
    { key: 'y', stateKey: 'pushHeightM', type: 'number', min: 0.1, max: 2.4, subs: ['4A'] },
    { key: 'alpha', stateKey: 'tiltAngleDeg', type: 'number', min: 0, max: 60, subs: ['4B'] }
  ]
};

export function getActiveParamSubview(state = {}) {
  if (state.activeMode === 'mode1') return state.mode1SubView || '1A';
  if (state.activeMode === 'mode2') return state.mode2SubView || '2A';
  if (state.activeMode === 'mode3') return state.mode3SubView || '3A';
  if (state.activeMode === 'mode4') return state.mode4SubView || '4A';
  return '1A';
}

export const QUICK_SCENARIOS = [
  {
    id: 'lami-sym-45',
    titleTh: '1. สมดุลสมมาตร 45°–45°',
    descTh: 'เชือกสองเส้นรับแรงตึงเท่ากัน $T_1 = T_2 = mg/\\sqrt{2}$',
    patch: { activeMode: 'mode1', mode1SubView: '1A', massKg: 5, theta1Deg: 45, theta2Deg: 45, tMaxN: 150, simTime1: 0 }
  },
  {
    id: 'lami-asym-30-60',
    titleTh: '2. อสมมาตร 30°–60° (ลามี)',
    descTh: 'เชือกฝั่งชันรับแรงตึงมากกว่า: $T_2 = \\sqrt{3}\\,T_1$',
    patch: { activeMode: 'mode1', mode1SubView: '1B', massKg: 5, theta1Deg: 30, theta2Deg: 60, tMaxN: 150, simTime1: 0 }
  },
  {
    id: 'lami-taut-snap',
    titleTh: '3. ดึงเกือบตึง 5° เชือกขาด!',
    descTh: 'มุมแคบทำให้แรงดึงพุ่งสูงเกิน $T_{\\max} = 150\\,\\text{N}$',
    patch: { activeMode: 'mode1', mode1SubView: '1A', massKg: 5, theta1Deg: 5, theta2Deg: 5, tMaxN: 150, simTime1: 0 }
  },
  {
    id: 'boom-low-phi',
    titleTh: '4. คานยึดลวดมุมต่ำ (φ = 22°)',
    descTh: 'ลวดเอียงราบทำให้แรงตึง $T$ และแรงดันบานพับ $R_x$ สูงมาก',
    patch: { activeMode: 'mode2', mode2SubView: '2A', beamMassKg: 10, beamLengthM: 4.0, loadMassKg2: 15, boomLoadX: 3.5, wireAngleDeg: 22 }
  },
  {
    id: 'boom-steep-phi',
    titleTh: '5. คานยึดลวดมุมสูง (φ = 60°)',
    descTh: 'เพิ่มมุมลวดลดแรงตึง $T$ ลงอย่างเห็นได้ชัด',
    patch: { activeMode: 'mode2', mode2SubView: '2A', beamMassKg: 10, beamLengthM: 4.0, loadMassKg2: 15, boomLoadX: 2.5, wireAngleDeg: 60 }
  },
  {
    id: 'overhang-tipping',
    titleTh: '6. คานยื่นเริ่มกระดก (NA = 0)',
    descTh: 'เลื่อนมวลไปปลายขวาจนโมเมนต์ปลายยื่นชนะน้ำหนักคาน',
    patch: { activeMode: 'mode2', mode2SubView: '2B', beamMassKg: 10, beamLengthM: 4.0, supportBX: 2.4, overhangLoadMassKg: 16, overhangLoadX: 3.8, simTime2: 0.45 }
  },
  {
    id: 'ladder-safe',
    titleTh: '7. บันไดตั้งชันปลอดภัย (68°)',
    descTh: 'แรงเสียดทาน $f_s$ ยังต่ำกว่า $f_{s,\\max}$ มาก',
    patch: { activeMode: 'mode3', mode3SubView: '3A', ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: 68, ladderMuS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.5, simTime3: 0 }
  },
  {
    id: 'ladder-slip',
    titleTh: '8. บันไดเอียงเกินไปจนไถล!',
    descTh: 'มุม $\\theta < \\theta_{\\min}$ เกินขีดจำกัดความเสียดทานสถิต',
    patch: { activeMode: 'mode3', mode3SubView: '3A', ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: 40, ladderMuS: 0.40, wallMuS: 0, climberMassKg: 60, climberFrac: 0.75, simTime3: 0.65 }
  },
  {
    id: 'block-slide',
    titleTh: '9. ผลักต่ำ → ไถลก่อนล้ม',
    descTh: 'ออกแรงต่ำกว่า $y_{\\mathrm{crit}} = b/(2\\mu_s)$ วัตถุไถลไปข้างหน้า',
    patch: { activeMode: 'mode4', mode4SubView: '4A', blockWidthM: 0.80, blockHeightM: 1.60, blockMassKg: 10, blockMuS: 0.35, pushForceN: 48, pushHeightM: 0.40, simTime4: 0.5 }
  },
  {
    id: 'block-topple',
    titleTh: '10. เอียงพื้นสูง → ล้มคว่ำก่อนไถล',
    descTh: 'วัตถุทรงสูงบนพื้นฝืด CG ออกนอกฐานเมื่อ $\\tan\\alpha > b/h$',
    patch: { activeMode: 'mode4', mode4SubView: '4B', blockWidthM: 0.70, blockHeightM: 1.80, blockMassKg: 10, blockMuS: 0.65, tiltAngleDeg: 28, simTime4: 0.45 }
  }
];

export function computeDynamicMechanismSummary(state = {}) {
  const sv = getActiveParamSubview(state);

  if (sv === '1A' || sv === '1B') {
    const sol = solveConcurrentForces({
      massKg: state.massKg ?? 5,
      theta1Deg: state.theta1Deg ?? 45,
      theta2Deg: state.theta2Deg ?? 45,
      tMaxN: state.tMaxN ?? 150,
      g: state.g
    });
    if (sol.isSnapped) {
      return {
        titleTh: 'เชือกขาด! (T > Tmax)',
        formulaTex: 'T_1 = \\frac{mg\\cos\\theta_2}{\\sin(\\theta_1+\\theta_2)},\\; T_2 = \\frac{mg\\cos\\theta_1}{\\sin(\\theta_1+\\theta_2)}',
        bodyTex: `แรงตึงสูงสุด ${Math.max(sol.t1, sol.t2).toFixed(1)} N เกินขีดจำกัด $T_{\\max} = ${sol.tMaxN.toFixed(0)}\\,\\text{N}$ ${sol.isSingular ? '(มุมรวมเข้าใกล้ 0°)' : ''}`,
        bodyTh: `เชือกขาด! แรงตึงเกินขีดจำกัด ${sol.tMaxN.toFixed(0)} N`
      };
    }
    return {
      titleTh: 'สมดุลแรงพบกัน & ทฤษฎีบทลามี',
      formulaTex: '\\frac{T_1}{\\sin\\alpha} = \\frac{T_2}{\\sin\\beta} = \\frac{mg}{\\sin\\gamma}',
      bodyTex: `$T_1 = ${sol.t1.toFixed(1)}\\,\\text{N}$, $T_2 = ${sol.t2.toFixed(1)}\\,\\text{N}$, $mg = ${sol.mg.toFixed(1)}\\,\\text{N}$ • อัตราส่วนลามี $= ${sol.lamiRatio.toFixed(1)}\\,\\text{N}$`,
      bodyTh: `T1 = ${sol.t1.toFixed(1)} N, T2 = ${sol.t2.toFixed(1)} N • สมดุลแรงปิดสามเหลี่ยม`
    };
  }

  if (sv === '2A') {
    const sol = solveHingedBoom({
      beamMassKg: state.beamMassKg ?? 10,
      beamLengthM: state.beamLengthM ?? 4.0,
      loadMassKg: state.loadMassKg2 ?? 15,
      loadX: state.boomLoadX ?? 2.5,
      wireAngleDeg: state.wireAngleDeg ?? 37,
      g: state.g
    });
    return {
      titleTh: 'คานติดบานพับยึดลวดสลิง',
      formulaTex: 'T\\sin\\phi\\cdot L = m_{\\text{คาน}}g\\frac{L}{2} + Mgx',
      bodyTex: `ความตึงลวด $T = ${sol.wireT.toFixed(1)}\\,\\text{N}$ • แรงบานพับ $R_x = ${sol.Rx.toFixed(1)}\\,\\text{N}$, $R_y = ${sol.Ry.toFixed(1)}\\,\\text{N}$ ($R = ${sol.R.toFixed(1)}\\,\\text{N}$)`,
      bodyTh: `T = ${sol.wireT.toFixed(1)} N, Rx = ${sol.Rx.toFixed(1)} N, Ry = ${sol.Ry.toFixed(1)} N`
    };
  }

  if (sv === '2B') {
    const sol = solveOverhangBeam({
      beamMassKg: state.beamMassKg ?? 10,
      beamLengthM: state.beamLengthM ?? 4.0,
      supportBX: state.supportBX ?? 2.6,
      loadMassKg: state.overhangLoadMassKg ?? 12,
      loadX: state.overhangLoadX ?? 2.8,
      g: state.g
    });
    if (sol.isTipping) {
      return {
        titleTh: 'คานเริ่มกระดก! (NA = 0)',
        formulaTex: '\\Sigma\\tau_{\\text{ตาม}} > \\Sigma\\tau_{\\text{ทวน}} \\implies N_A = 0',
        bodyTex: `โมเมนต์ปลายยื่นชนะน้ำหนักคาน (ตำแหน่งวิกฤต $x_{\\text{crit}} = ${sol.xCritTip.toFixed(2)}\\,\\text{m}$) คานกระดกรอบจุดรองรับ B`,
        bodyTh: `คานเริ่มกระดก! NA = 0 N, NB = ${sol.NB.toFixed(1)} N`
      };
    }
    return {
      titleTh: 'คานวางบนฐานรองรับ 2 จุด',
      formulaTex: 'N_A + N_B = (m_{\\text{คาน}} + M)g,\\; \\Sigma\\tau_B = 0',
      bodyTex: `แรงรองรับ $N_A = ${sol.NA.toFixed(1)}\\,\\text{N}$, $N_B = ${sol.NB.toFixed(1)}\\,\\text{N}$ • ระยะวิกฤตเริ่มกระดก $x = ${sol.xCritTip.toFixed(2)}\\,\\text{m}$`,
      bodyTh: `NA = ${sol.NA.toFixed(1)} N, NB = ${sol.NB.toFixed(1)} N`
    };
  }

  if (sv === '3A') {
    const sol = solveLadderEquilibrium({
      ladderLengthM: state.ladderLengthM ?? 4.0,
      ladderMassKg: state.ladderMassKg ?? 12,
      ladderAngleDeg: state.ladderAngleDeg ?? 60,
      muS: state.ladderMuS ?? 0.45,
      wallMuS: state.wallMuS ?? 0,
      climberMassKg: state.climberMassKg ?? 60,
      climberFrac: state.climberFrac ?? 0.5,
      g: state.g
    });
    const roughNote = sol.isRoughWall ? ' (กำแพงฝืด: แสดงค่ามุมวิกฤตและแรงขีดจำกัด)' : '';
    return {
      titleTh: sol.isSlipping ? 'เกินขีดจำกัดความเสียดทานสถิต — บันไดไถล!' : 'สมดุลบันไดพิงกำแพง',
      formulaTex: sol.isRoughWall
        ? '\\tan\\theta_{\\min} = \\frac{r_{\\mathrm{CM}} - \\mu_s\\mu_w(1 - r_{\\mathrm{CM}})}{\\mu_s}'
        : 'f_s = N_{\\text{กำแพง}} \\le \\mu_s N_{\\text{พื้น}}',
      bodyTex: `มุมวิกฤต $\\theta_{\\min} = ${sol.thetaMinDeg.toFixed(1)}^\\circ$ • $f_s = ${sol.fsActual.toFixed(1)}\\,\\text{N}$ เทียบ $f_{s,\\max} = ${sol.fsMax.toFixed(1)}\\,\\text{N}$${roughNote}`,
      bodyTh: `θmin = ${sol.thetaMinDeg.toFixed(1)}°, fs = ${sol.fsActual.toFixed(1)} N / fs,max = ${sol.fsMax.toFixed(1)} N`
    };
  }

  if (sv === '4A') {
    const sol = solvePushBlock({
      widthM: state.blockWidthM ?? 0.80,
      heightM: state.blockHeightM ?? 1.60,
      massKg: state.blockMassKg ?? 10,
      muS: state.blockMuS ?? 0.45,
      pushForceN: state.pushForceN ?? 25,
      pushHeightM: state.pushHeightM ?? 0.90,
      g: state.g
    });
    const regTh = sol.regime === 'sliding' ? 'วัตถุไถลก่อน!' : (sol.regime === 'toppling' ? 'วัตถุล้มคว่ำก่อน!' : 'สมดุลอยู่นิ่ง');
    return {
      titleTh: `แรงผลักแนวระดับ: ${regTh}`,
      formulaTex: 'P_{\\mathrm{slide}} = \\mu_s mg,\\; P_{\\mathrm{topple}} = \\frac{mgb}{2y}',
      bodyTex: `$P_{\\mathrm{slide}} = ${sol.pSlide.toFixed(1)}\\,\\text{N}$, $P_{\\mathrm{topple}} = ${sol.pTopple.toFixed(1)}\\,\\text{N}$ • จุดแรง $x_N = ${sol.xN.toFixed(2)}\\,\\text{m}$ (ครึ่งฐาน ${(sol.halfBase).toFixed(2)} m)`,
      bodyTh: `${regTh} • xN = ${sol.xN.toFixed(2)} m • ycrit = ${sol.yCrit.toFixed(2)} m`
    };
  }

  const sol = solveTiltBlock({
    widthM: state.blockWidthM ?? 0.80,
    heightM: state.blockHeightM ?? 1.60,
    massKg: state.blockMassKg ?? 10,
    muS: state.blockMuS ?? 0.45,
    tiltAngleDeg: state.tiltAngleDeg ?? 15,
    g: state.g
  });
  const regTh = sol.regime === 'sliding' ? 'วัตถุไถลลงพื้นเอียง!' : (sol.regime === 'toppling' ? 'วัตถุล้มคว่ำก่อนไถล!' : 'สมดุลอยู่นิ่ง');
  return {
    titleTh: `ค่อยๆ เอียงพื้น: ${regTh}`,
    formulaTex: '\\tan\\alpha_{\\mathrm{slide}} = \\mu_s,\\; \\tan\\alpha_{\\mathrm{topple}} = \\frac{b}{h}',
    bodyTex: `มุมไถล $\\alpha_{\\mathrm{slide}} = ${sol.alphaSlideDeg.toFixed(1)}^\\circ$, มุมคว่ำ $\\alpha_{\\mathrm{topple}} = ${sol.alphaToppleDeg.toFixed(1)}^\\circ$ • เส้นดิ่ง CG ${sol.cgOutsideBase ? 'ออกนอกฐาน!' : 'อยู่ในฐาน'}`,
    bodyTh: `${regTh} • αslide = ${sol.alphaSlideDeg.toFixed(1)}°, αtopple = ${sol.alphaToppleDeg.toFixed(1)}°`
  };
}
