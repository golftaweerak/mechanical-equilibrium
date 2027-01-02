/**
 * 8 Auto-Checked Interactive Missions for Mechanical Equilibrium 3D Lab
 * Zero institutional abbreviations, zero emojis. Initial DEFAULT_STATE yields 0/8.
 */

import { solveConcurrentForces } from './physics-concurrent.js?v=23';
import { solveHingedBoom, solveOverhangBeam } from './physics-torque-boom.js?v=23';
import { solveLadderEquilibrium } from './physics-ladder.js?v=23';
import { solvePushBlock, solveTiltBlock } from './physics-slide-topple.js?v=23';

export const GLOSSARY_TERMS = {
  LamiTheorem: {
    title: "ทฤษฎีบทลามี (Lami's Theorem)",
    formulaLatex: '\\frac{T_1}{\\sin\\alpha} = \\frac{T_2}{\\sin\\beta} = \\frac{mg}{\\sin\\gamma}',
    body: 'เมื่อวัตถุอยู่ในสมดุลภายใต้แรง 3 แรงที่พบกัน ณ จุดเดียว อัตราส่วนระหว่างขนาดของแต่ละแรงกับค่าไซน์ของมุมตรงข้ามแรงนั้นจะมีค่าเท่ากันเสมอ'
  },
  TorqueEquilibrium: {
    title: 'สมดุลต่อการหมุน',
    formulaLatex: '\\Sigma\\tau = 0 \\implies \\Sigma\\tau_{\\text{ทวน}} = \\Sigma\\tau_{\\text{ตาม}}',
    body: 'วัตถุจะไม่หมุนหรือหมุนด้วยความเร็วเชิงมุมคงที่เมื่อผลรวมของโมเมนต์ทวนเข็มนาฬิกาเท่ากับผลรวมของโมเมนต์ตามเข็มนาฬิกา รอบจุดหมุนใดๆ'
  },
  OverhangTipping: {
    title: 'เงื่อนไขคานเริ่มกระดก',
    formulaLatex: 'N_A = 0 \\implies \\Sigma\\tau_B = 0',
    body: 'เมื่อมีมวลกดที่ส่วนยื่นเลยฐานรองรับ B จนโมเมนต์ปลายยื่นเอาชนะโมเมนต์ถ่วงของน้ำหนักคาน แรงปฏิกิริยาที่ฐานรองรับ A จะลดลงเหลือศูนย์พอดี และคานเริ่มกระดกรอบจุด B'
  },
  LadderFriction: {
    title: 'มุมวิกฤตบันไดพิงกำแพง',
    formulaLatex: 'f_s \\le f_{s,\\max} = \\mu_s N_{\\text{พื้น}},\\; \\tan\\theta_{\\min} = \\frac{r_{\\mathrm{CM}}}{\\mu_s}',
    body: 'เมื่อวางบันไดเอียงราบลง แรงกดกำแพงและแรงเสียดทานสถิตที่พื้นจะเพิ่มขึ้นเรื่อยๆ จนแตะค่าสูงสุดที่มุมต่ำสุด หากเอียงต่ำกว่านี้บันไดจะเริ่มไถล'
  },
  SlideVsTopple: {
    title: 'เกณฑ์ไถล vs ล้มคว่ำ',
    formulaLatex: 'P_{\\mathrm{slide}} = \\mu_s mg,\\; P_{\\mathrm{topple}} = \\frac{mgb}{2y}',
    body: 'วัตถุจะเกิดสภาวะใดก่อนขึ้นกับค่าแรงหรือมุมที่ถึงขีดจำกัดน้อยกว่า สำหรับพื้นเอียงจะเทียบมุมเริ่มไถลกับมุมเริ่มล้มคว่ำตามอัตราส่วนฐานต่อความสูง'
  },
  CenterOfPressure: {
    title: 'ระยะเลื่อนแรงแนวฉาก',
    formulaLatex: 'x_N = \\frac{Py}{mg} \\le \\frac{b}{2}',
    body: 'เมื่อออกแรงผลักด้านข้างหรือเอียงพื้น ตำแหน่งออกแรงแนวฉาก N จากพื้นจะเลื่อนออกจากจุดกึ่งกลางฐานเป็นระยะ xN เพื่อสร้างโมเมนต์ต้านการล้มคว่ำ เมื่อชนขอบฐาน (b/2) วัตถุจะเริ่มล้ม'
  }
};

export function canUnlockMissionSolve({ attempts = 0, hintViewed = false } = {}) {
  return Number(attempts) >= 1 || Boolean(hintViewed);
}

export const LAB_MISSIONS = [
  {
    id: 'm1-asymmetric-lami',
    titleTh: '1. สมดุลอสมมาตร (30°–60°)',
    goalTh: 'ตั้งมุมเชือกซ้าย 30° และขวา 60° เพื่อดูว่าเชือกฝั่งชันรับแรงตึงมากกว่า',
    hintTh: 'ปรับมุม $\\theta_1$ เป็น 30° และ $\\theta_2$ เป็น 60° (หรือกดพรีเซ็ตอสมมาตร) ในโหมดสมดุลแรงพบกัน',
    solveExplanationTh: 'จาก ΣFx = 0 จะได้ T₁ cos30° = T₂ cos60° ทำให้ T₂ = √3·T₁ เชือกฝั่งที่ชันกว่า (60°) จึงรับแรงตึงมากกว่าอย่างชัดเจน',
    startPatch: { activeMode: 'mode1', mode1SubView: '1A', theta1Deg: 45, theta2Deg: 45, massKg: 5, tMaxN: 150 },
    solvePatch: { activeMode: 'mode1', mode1SubView: '1A', theta1Deg: 30, theta2Deg: 60, massKg: 5, tMaxN: 150 },
    checks: [
      { label: 'ตั้งมุม $\\theta_1 \\in [28^\\circ, 32^\\circ]$ และ $\\theta_2 \\in [58^\\circ, 62^\\circ]$', test: (s) => s.activeMode === 'mode1' && Math.abs((s.theta1Deg ?? 0) - 30) <= 2 && Math.abs((s.theta2Deg ?? 0) - 60) <= 2 },
      { label: 'เชือกไม่ขาดและ $T_2 > 1.6\\,T_1$', test: (s) => { const sol = solveConcurrentForces(s); return !sol.isSnapped && sol.t2 > sol.t1 * 1.6; } }
    ]
  },
  {
    id: 'm2-taut-rope-snap',
    titleTh: '2. ดึงเชือกตึงจนขาด ($T > T_{\\max}$)',
    goalTh: 'ลดมุมเชือกให้ตึงใกล้แนวระดับจนแรงตึงเกินขีดจำกัดเชือกขาด',
    hintTh: 'ลดมุม $\\theta_1, \\theta_2$ ลงต่ำกว่า 10° หรือกดพรีเซ็ต "ดึงเกือบตึง 5° เชือกขาด!"',
    solveExplanationTh: 'เมื่อ θ₁ = θ₂ = 5° ค่า sin(10°) มีค่าน้อยมาก ทำให้แรงตึง T = mg/(2sin5°) สูงถึง ~281–287 N ซึ่งเกินขีดจำกัด Tmax = 150 N เชือกจึงขาด',
    solvePatch: { activeMode: 'mode1', mode1SubView: '1A', theta1Deg: 5, theta2Deg: 5, massKg: 5, tMaxN: 150 },
    checks: [
      { label: 'อยู่ในโหมดสมดุลแรงพบกัน', test: (s) => s.activeMode === 'mode1' },
      { label: 'เกิดสถานะเชือกขาด ($T > T_{\\max}$)', test: (s) => solveConcurrentForces(s).isSnapped }
    ]
  },
  {
    id: 'm3-boom-reduce-tension',
    titleTh: '3. ลดแรงตึงลวดยึดคาน $< 220\\,\\text{N}$',
    goalTh: 'ปรับมุมลวด $\\phi$ หรือเลื่อนน้ำหนัก $x$ จนแรงตึงลวด $T < 220\\,\\text{N}$',
    hintTh: 'เพิ่มมุมลวด $\\phi$ เกิน 50° หรือเลื่อนน้ำหนัก $M$ เข้าใกล้บานพับ ($x < 1.8\\,\\text{m}$)',
    solveExplanationTh: 'จาก T = (mคานg·L/2 + Mgx)/(L sinφ) การเพิ่มมุม φ ให้สูงขึ้นหรือลดระยะแขนโมเมนต์ x ทำให้แรงตึงลวด T ลดลงได้มาก',
    solvePatch: { activeMode: 'mode2', mode2SubView: '2A', beamMassKg: 10, beamLengthM: 4.0, loadMassKg2: 15, boomLoadX: 2.0, wireAngleDeg: 60 },
    checks: [
      { label: 'อยู่ในโหมด 2A (คานยึดลวดสลิง)', test: (s) => s.activeMode === 'mode2' && (s.mode2SubView || '2A') === '2A' },
      { label: 'แรงตึงลวด $T < 220\\,\\text{N}$', test: (s) => solveHingedBoom({ beamMassKg: s.beamMassKg, beamLengthM: s.beamLengthM, loadMassKg: s.loadMassKg2, loadX: s.boomLoadX, wireAngleDeg: s.wireAngleDeg, g: s.g }).wireT < 220 }
    ]
  },
  {
    id: 'm4-overhang-tipping',
    titleTh: '4. ทดลองคานยื่นเริ่มกระดก ($N_A = 0$)',
    goalTh: 'สลับไปโหมด 2B แล้วเลื่อนมวลไปปลายยื่นจนคานเริ่มกระดก',
    hintTh: 'ในโหมด 2B เลื่อนระยะแขวนมวล $x$ ไปทางขวาเลยจุดรองรับ B จน $x > x_{\\mathrm{crit}}$',
    solveExplanationTh: 'เมื่อวางมวลที่ปลายยื่น x = 3.7 m (เลยจุด B = 2.6 m) โมเมนต์ตามเข็มจากมวลชนะโมเมนต์ทวนเข็มจากน้ำหนักคาน ทำให้ NA = 0 และคานกระดก',
    solvePatch: { activeMode: 'mode2', mode2SubView: '2B', beamMassKg: 10, beamLengthM: 4.0, supportBX: 2.6, overhangLoadMassKg: 12, overhangLoadX: 3.7 },
    checks: [
      { label: 'อยู่ในโหมด 2B (ฐานรองรับ 2 จุด)', test: (s) => s.activeMode === 'mode2' && s.mode2SubView === '2B' },
      { label: 'เกิดสภาวะคานเริ่มกระดก ($N_A = 0$)', test: (s) => solveOverhangBeam({ beamMassKg: s.beamMassKg, beamLengthM: s.beamLengthM, supportBX: s.supportBX, loadMassKg: s.overhangLoadMassKg, loadX: s.overhangLoadX, g: s.g }).isTipping }
    ]
  },
  {
    id: 'm5-ladder-climb-slip',
    titleTh: '5. ปีนบันไดจนเกินแรงเสียดทาน',
    goalTh: 'ให้ผู้สังเกตปีนสูงขึ้นหรือลดมุมบันไดจนบันไดเริ่มไถล ($\\theta < \\theta_{\\min}$)',
    hintTh: 'ในโหมดบันได เพิ่มระยะยืน $s/L$ เป็น 0.90 หรือลดมุม $\\theta$ ต่ำกว่า 50°',
    solveExplanationTh: 'เมื่อผู้สังเกตปีนสูงขึ้น (s/L = 0.90) จุดศูนย์กลางมวลรวมเลื่อนเข้าใกล้กำแพง ทำให้โมเมนต์ตามเข็มเพิ่มขึ้น แรงเสียดทานที่พื้นจึงไม่พอต้านและบันไดไถล',
    solvePatch: { activeMode: 'mode3', mode3SubView: '3A', ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: 55, ladderMuS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.90 },
    checks: [
      { label: 'อยู่ในโหมดบันไดพิงกำแพง', test: (s) => s.activeMode === 'mode3' },
      { label: 'เกินขีดจำกัดความเสียดทานสถิต (บันไดไถล)', test: (s) => solveLadderEquilibrium({ ladderLengthM: s.ladderLengthM, ladderMassKg: s.ladderMassKg, ladderAngleDeg: s.ladderAngleDeg, muS: s.ladderMuS, wallMuS: s.wallMuS, climberMassKg: s.climberMassKg, climberFrac: s.climberFrac, g: s.g }).isSlipping }
    ]
  },
  {
    id: 'm6-ladder-safe-angle',
    titleTh: '6. ปรับพื้นฝืดให้บันไดอยู่นิ่ง',
    goalTh: 'ตั้งมุมบันไดไม่เกิน 50° บนพื้นฝืด $\\mu_s \\ge 0.65$ โดยไม่ไถล',
    hintTh: 'เปิดโหมดบันได ตั้งมุม $\\theta = 48^\\circ$ และเพิ่มความเสียดทานพื้น $\\mu_s \\ge 0.65$',
    solveExplanationTh: 'เมื่อเพิ่มความเสียดทานพื้น μs = 0.70 มุมวิกฤต θmin ลดลงเหลือ ≈ 35.5° ทำให้บันไดที่มุม 48° ยังคงสมดุลได้อย่างปลอดภัย',
    solvePatch: { activeMode: 'mode3', mode3SubView: '3A', ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: 48, ladderMuS: 0.70, wallMuS: 0, climberMassKg: 60, climberFrac: 0.50 },
    checks: [
      { label: 'มุมบันได $\\theta \\le 50^\\circ$ และพื้น $\\mu_s \\ge 0.65$', test: (s) => s.activeMode === 'mode3' && (s.ladderAngleDeg ?? 90) <= 50 && (s.ladderMuS ?? 0) >= 0.65 },
      { label: 'บันไดยังคงสมดุลไม่ไถล', test: (s) => !solveLadderEquilibrium({ ladderLengthM: s.ladderLengthM, ladderMassKg: s.ladderMassKg, ladderAngleDeg: s.ladderAngleDeg, muS: s.ladderMuS, wallMuS: s.wallMuS, climberMassKg: s.climberMassKg, climberFrac: s.climberFrac, g: s.g }).isSlipping }
    ]
  },
  {
    id: 'm7-block-slide-first',
    titleTh: '7. ผลักวัตถุให้ไถลก่อนล้มคว่ำ',
    goalTh: 'ออกแรงผลักระดับต่ำในโหมด 4A จนวัตถุไถลไปข้างหน้าโดยไม่ล้ม',
    hintTh: 'ลดความสูงแรงผลัก $y$ ให้ต่ำกว่า $y_{\\mathrm{crit}} = b/(2\\mu_s)$ แล้วเพิ่มแรง $P$ จนเกิน $\\mu_s mg$',
    solveExplanationTh: 'การผลักต่ำ (y = 0.40 m) ทำให้แรงที่ทำให้ล้มคว่ำ Ptopple สูงกว่า Pslide วัตถุจึงไถลไปข้างหน้าก่อนที่แรงแนวฉาก xN จะชนขอบฐาน',
    solvePatch: { activeMode: 'mode4', mode4SubView: '4A', blockWidthM: 0.80, blockHeightM: 1.60, blockMassKg: 10, blockMuS: 0.40, pushForceN: 55, pushHeightM: 0.40 },
    checks: [
      { label: 'อยู่ในโหมด 4A (แรงผลักแนวระดับ)', test: (s) => s.activeMode === 'mode4' && (s.mode4SubView || '4A') === '4A' },
      { label: 'วัตถุอยู่ในสภาวะไถล (sliding)', test: (s) => solvePushBlock({ widthM: s.blockWidthM, heightM: s.blockHeightM, massKg: s.blockMassKg, muS: s.blockMuS, pushForceN: s.pushForceN, pushHeightM: s.pushHeightM, g: s.g }).regime === 'sliding' }
    ]
  },
  {
    id: 'm8-block-topple-first',
    titleTh: '8. เอียงพื้นให้วัตถุล้มคว่ำก่อนไถล',
    goalTh: 'สลับไปโหมด 4B แล้วทำให้เส้นดิ่ง CG ออกนอกฐานก่อนเกิดการไถล',
    hintTh: 'เพิ่มความเสียดทานพื้น $\\mu_s$ เกิน $b/h$ (เช่น 0.70) แล้วเอียงพื้นมุม $\\alpha$ เกิน $\\arctan(b/h)$',
    solveExplanationTh: 'เมื่อพื้นฝืดมาก (μs = 0.70 > b/h = 0.50) มุมล้มคว่ำ αtopple ≈ 26.6° จะถึงก่อนมุมไถล αslide ≈ 35.0° ทำให้วัตถุล้มคว่ำก่อนไถล',
    solvePatch: { activeMode: 'mode4', mode4SubView: '4B', blockWidthM: 0.80, blockHeightM: 1.60, blockMassKg: 10, blockMuS: 0.70, tiltAngleDeg: 30 },
    checks: [
      { label: 'อยู่ในโหมด 4B (ค่อยๆ เอียงพื้น)', test: (s) => s.activeMode === 'mode4' && s.mode4SubView === '4B' },
      { label: 'วัตถุอยู่ในสภาวะล้มคว่ำก่อนไถล (toppling)', test: (s) => solveTiltBlock({ widthM: s.blockWidthM, heightM: s.blockHeightM, massKg: s.blockMassKg, muS: s.blockMuS, tiltAngleDeg: s.tiltAngleDeg, g: s.g }).regime === 'toppling' }
    ]
  }
];

export function evaluateMission(id, state = {}) {
  const mission = LAB_MISSIONS.find((m) => m.id === id);
  if (!mission) return null;
  const checks = mission.checks.map((c) => ({
    label: c.label,
    pass: Boolean(c.test(state))
  }));
  return {
    id: mission.id,
    checks,
    completed: checks.every((c) => c.pass)
  };
}
