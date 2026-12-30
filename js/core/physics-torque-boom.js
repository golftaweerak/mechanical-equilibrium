/**
 * Mode 2 Pure Physics Solver: Hinged Boom (2A) & Overhanging Beam on 2 Supports (2B)
 * Zero DOM / Canvas / Three.js dependencies.
 */

import { DEG2RAD, RAD2DEG, G_DEFAULT, clampNum, normalizeGravity, resolveSupportType } from '../../share/realworld/physics-solvers.js?v=13';

export function solveHingedBoom({
  beamMassKg = 10,
  beamLengthM = 4.0,
  loadMassKg = 15,
  loadX = 2.5,
  wireAngleDeg = 37,
  g = G_DEFAULT
} = {}) {
  const mb = clampNum(beamMassKg, 1, 40, 10);
  const L = clampNum(beamLengthM, 2, 6, 4.0);
  const M = clampNum(loadMassKg, 0, 50, 15);
  const x = clampNum(loadX, 0.2, L, Math.min(2.5, L));
  const phiDeg = clampNum(wireAngleDeg, 15, 75, 37);
  const effG = normalizeGravity(g, G_DEFAULT);

  const phi = phiDeg * DEG2RAD;
  const wBeam = mb * effG;
  const wLoad = M * effG;

  // Torque balance about wall hinge (x = 0): CCW positive
  const tauCW = wBeam * (L * 0.5) + wLoad * x;
  const wireT = tauCW / Math.max(1e-6, L * Math.sin(phi));
  const tauCCW = wireT * Math.sin(phi) * L;

  const Tx = -wireT * Math.cos(phi);
  const Ty = wireT * Math.sin(phi);

  const Rx = wireT * Math.cos(phi); // pushes right away from wall
  const Ry = (wBeam + wLoad) - wireT * Math.sin(phi);
  const R = Math.hypot(Rx, Ry);
  const rAngleDeg = Math.atan2(Ry, Rx) * RAD2DEG;
  const supportType = resolveSupportType({ Rx, Ry });

  return {
    subMode: '2A',
    beamMassKg: mb,
    beamLengthM: L,
    loadMassKg: M,
    loadX: x,
    wireAngleDeg: phiDeg,
    g: effG,
    wBeam,
    wLoad,
    wireT,
    Tx,
    Ty,
    Rx,
    Ry,
    R,
    rAngleDeg,
    tauCCW,
    tauCW,
    tauNet: tauCCW - tauCW,
    supportType
  };
}

export function solveOverhangBeam({
  beamMassKg = 10,
  beamLengthM = 4.0,
  supportBX = 2.6,
  loadMassKg = 12,
  loadX = 2.8,
  g = G_DEFAULT
} = {}) {
  const mb = clampNum(beamMassKg, 1, 40, 10);
  const L = clampNum(beamLengthM, 2, 6, 4.0);
  const xB = clampNum(supportBX, 1.2, Math.max(1.2, L - 0.5), Math.min(2.6, L - 0.5));
  const M = clampNum(loadMassKg, 0, 50, 12);
  const x = clampNum(loadX, 0, L, Math.min(2.8, L));
  const effG = normalizeGravity(g, G_DEFAULT);

  const wBeam = mb * effG;
  const wLoad = M * effG;

  // Moments about support B (x = xB), CCW positive
  const tauBeamB = wBeam * (xB - L * 0.5);
  const tauLoadB = wLoad * (xB - x);
  const naRaw = (tauBeamB + tauLoadB) / xB;
  const isTipping = naRaw <= 1e-6;
  const NA = isTipping ? 0 : naRaw;
  const NB = (wBeam + wLoad) - NA;

  // Explicit CCW vs CW torque magnitudes about support B
  const tauCCW = Math.max(0, tauBeamB) + Math.max(0, tauLoadB);
  const tauCW = Math.max(0, -tauBeamB) + Math.max(0, -tauLoadB) + NA * xB;
  const xCritTip = xB + (mb * (xB - L * 0.5)) / Math.max(0.1, M);

  return {
    subMode: '2B',
    beamMassKg: mb,
    beamLengthM: L,
    supportAX: 0,
    supportBX: xB,
    loadMassKg: M,
    loadX: x,
    g: effG,
    wBeam,
    wLoad,
    NA,
    NB,
    naRaw,
    isTipping,
    tauCCW,
    tauCW,
    tauNet: tauCCW - tauCW,
    xCritTip
  };
}

export function evaluateOverhangAt(simTime = 0, params = {}) {
  const sol = solveOverhangBeam(params);
  const t = Math.max(0, Number(simTime) || 0);
  const tiltDeg = sol.isTipping
    ? Math.min(22, 18 * (1 - Math.exp(-1.8 * t)) + 8 * t * t)
    : 0;
  return { t, tiltDeg, solution: sol };
}

export function sampleBoomLoadCurve(params = {}, steps = 40) {
  const L = clampNum(params.beamLengthM ?? 4.0, 2, 6, 4.0);
  const n = Math.max(10, Math.round(steps));
  const points = [];
  for (let i = 0; i <= n; i += 1) {
    const x = 0.2 + ((L - 0.2) * i) / n;
    const s = solveHingedBoom({ ...params, beamLengthM: L, loadX: x });
    points.push({ x, wireT: s.wireT, R: s.R, Rx: s.Rx, Ry: s.Ry });
  }
  return { L, points };
}
