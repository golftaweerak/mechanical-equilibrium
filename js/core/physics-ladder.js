/**
 * Mode 3 Pure Physics Solver: Ladder Static Equilibrium
 * Zero DOM / Canvas / Three.js dependencies.
 */

import { DEG2RAD, RAD2DEG, G_DEFAULT, clampNum, normalizeGravity } from '../../share/realworld/physics-solvers.js?v=10';

export function solveLadderEquilibrium({
  ladderLengthM = 4.0,
  ladderMassKg = 12,
  ladderAngleDeg = 60,
  muS = 0.45,
  wallMuS = 0,
  climberMassKg = 60,
  climberFrac = 0.50,
  g = G_DEFAULT
} = {}) {
  const L = clampNum(ladderLengthM, 2, 6, 4.0);
  const mL = clampNum(ladderMassKg, 4, 40, 12);
  const thetaDeg = clampNum(ladderAngleDeg, 20, 82, 60);
  const muFloor = clampNum(muS, 0.05, 1.0, 0.45);
  const muWall = clampNum(wallMuS, 0, 0.5, 0);
  const mp = clampNum(climberMassKg, 0, 120, 60);
  const frac = clampNum(climberFrac, 0, 1, 0.50);
  const effG = normalizeGravity(g, G_DEFAULT);

  const theta = thetaDeg * DEG2RAD;
  const totalMass = mL + mp;
  const WTotal = totalMass * effG;
  const rCM = (0.5 * mL + mp * frac) / totalMass;
  const isRoughWall = muWall > 1e-6;

  // Exact impending-slip critical angle (works for both smooth muW=0 and rough muW>0)
  const num = rCM - muFloor * muWall * (1 - rCM);
  const thetaMinDeg = num <= 0 ? 0 : Math.atan(num / muFloor) * RAD2DEG;

  let nFloor;
  let nWall;
  let fWall;
  let fsMax;
  let fsRequired;
  let fsActual;
  let isSlipping;

  if (!isRoughWall) {
    // Smooth wall (muW = 0): statically determinate for all angles
    nFloor = WTotal;
    nWall = ((0.5 * mL + mp * frac) * effG) / Math.tan(theta);
    fWall = 0;
    fsRequired = nWall;
    fsMax = muFloor * nFloor;
    isSlipping = fsRequired > fsMax + 1e-6;
    fsActual = isSlipping ? fsMax : fsRequired;
  } else {
    // Rough wall (muW > 0): exact equilibrium with minimum wall friction needed to prevent slip.
    // Smoothly continuous as wallMuS -> 0+ and always satisfies ΣFx = 0, ΣFy = 0, Στ = 0 when safe.
    const tanTheta = Math.tan(theta);
    const thetaMinSmoothDeg = Math.atan(rCM / muFloor) * RAD2DEG;
    isSlipping = thetaDeg < thetaMinDeg - 1e-4;

    if (isSlipping) {
      // Both contacts at limiting friction (impending/active slip)
      const denom = 1 + muFloor * muWall;
      nFloor = WTotal / denom;
      nWall = (muFloor * WTotal) / denom;
      fWall = muWall * nWall;
      fsMax = muFloor * nFloor;
      fsRequired = Math.max(0, (rCM * WTotal - fWall) / tanTheta);
      fsActual = fsMax;
    } else if (thetaDeg >= thetaMinSmoothDeg - 1e-6) {
      // Safe even without wall friction: fWall = 0 -> identical to smooth-wall solution
      fWall = 0;
      nFloor = WTotal;
      nWall = (rCM * WTotal) / tanTheta;
      fsRequired = nWall;
      fsMax = muFloor * nFloor;
      fsActual = fsRequired;
    } else {
      // Safe only with wall friction (thetaMinDeg <= thetaDeg < thetaMinSmoothDeg):
      // Minimum wall friction such that fsFloor = muFloor * nFloor (exact moment balance)
      const fWallReq = (WTotal * (rCM - muFloor * tanTheta)) / Math.max(1e-6, 1 - muFloor * tanTheta);
      const nFloorEq = WTotal - fWallReq;
      const nWallEq = (rCM * WTotal - fWallReq) / tanTheta;
      const fWallMax = muWall * nWallEq;
      fWall = Math.max(0, Math.min(fWallMax, fWallReq));
      nFloor = WTotal - fWall;
      nWall = (rCM * WTotal - fWall) / tanTheta;
      fsRequired = nWall;
      fsMax = muFloor * nFloor;
      fsActual = Math.min(fsMax, fsRequired);
    }
  }

  const tauCW = (0.5 * mL + mp * frac) * effG * L * Math.cos(theta);
  const tauCCW = nWall * L * Math.sin(theta) + fWall * L * Math.cos(theta);

  return {
    ladderLengthM: L,
    ladderMassKg: mL,
    ladderAngleDeg: thetaDeg,
    muS: muFloor,
    wallMuS: muWall,
    isRoughWall,
    climberMassKg: mp,
    climberFrac: frac,
    g: effG,
    WTotal,
    rCM,
    nFloor,
    nWall,
    fWall,
    fsRequired,
    fsMax,
    fsActual,
    thetaMinDeg,
    isSlipping,
    tauCCW,
    tauCW,
    footX: L * Math.cos(theta),
    topY: L * Math.sin(theta)
  };
}

export function evaluateLadderAt(simTime = 0, params = {}) {
  const sol = solveLadderEquilibrium(params);
  const t = Math.max(0, Number(simTime) || 0);
  const thetaNowDeg = sol.isSlipping
    ? Math.max(10, sol.ladderAngleDeg - 14 * t * t)
    : sol.ladderAngleDeg;
  const thRad = thetaNowDeg * DEG2RAD;
  const L = sol.ladderLengthM;
  const footX = L * Math.cos(thRad);
  const topY = L * Math.sin(thRad);
  const climberX = footX * (1 - sol.climberFrac);
  const climberY = topY * sol.climberFrac;
  return { t, thetaNowDeg, footX, topY, climberX, climberY, solution: sol };
}

export function sampleLadderFrictionCurve(params = {}, steps = 60) {
  const n = Math.max(12, Math.round(steps));
  const points = [];
  const base = solveLadderEquilibrium(params);
  for (let i = 0; i <= n; i += 1) {
    const thetaDeg = 20 + (60 * i) / n;
    const s = solveLadderEquilibrium({ ...params, ladderAngleDeg: thetaDeg });
    points.push({ thetaDeg, fsReq: s.fsRequired, fsMax: s.fsMax });
  }
  return { points, thetaMinDeg: base.thetaMinDeg, fsMax: base.fsMax };
}
