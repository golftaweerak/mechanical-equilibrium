/**
 * Mode 1 Pure Physics Solver: Concurrent Forces & Lami's Theorem
 * Zero DOM / Canvas / Three.js dependencies.
 */

import { DEG2RAD, RAD2DEG, G_DEFAULT, clampNum, normalizeGravity } from '../../share/realworld/physics-solvers.js?v=10';

export const G = G_DEFAULT;

export const CONCURRENT_PRESETS = Object.freeze({
  'sym-45': { label: 'สมมาตร 45°–45°', theta1Deg: 45, theta2Deg: 45, massKg: 5, tMaxN: 150 },
  'asym-30-60': { label: 'อสมมาตร 30°–60°', theta1Deg: 30, theta2Deg: 60, massKg: 5, tMaxN: 150 },
  'horiz-inclined': { label: 'เชือกแนวนอน–เอียง', theta1Deg: 0, theta2Deg: 53, massKg: 5, tMaxN: 150 },
  'taut-snap': { label: 'ดึงเกือบตึง 5° เชือกขาด!', theta1Deg: 5, theta2Deg: 5, massKg: 5, tMaxN: 150 }
});

export function solveConcurrentForces({
  massKg = 5,
  theta1Deg = 45,
  theta2Deg = 45,
  tMaxN = 150,
  g = G_DEFAULT
} = {}) {
  const m = clampNum(massKg, 0.5, 50, 5);
  const th1Deg = clampNum(theta1Deg, 0, 85, 45);
  const th2Deg = clampNum(theta2Deg, 0, 85, 45);
  const tMax = clampNum(tMaxN, 30, 500, 150);
  const effG = normalizeGravity(g, G_DEFAULT);
  const mg = m * effG;

  const th1 = th1Deg * DEG2RAD;
  const th2 = th2Deg * DEG2RAD;
  const sumDeg = th1Deg + th2Deg;
  const rawSinSum = Math.sin(th1 + th2);
  const isSingular = sumDeg <= 0.5 || rawSinSum < 1e-4;
  const safeDen = Math.max(Math.sin(0.5 * DEG2RAD), rawSinSum);

  const t1 = (mg * Math.cos(th2)) / safeDen;
  const t2 = (mg * Math.cos(th1)) / safeDen;

  const t1Exceeds = isSingular || t1 > tMax + 1e-9;
  const t2Exceeds = isSingular || t2 > tMax + 1e-9;
  const isSnapped = t1Exceeds || t2Exceeds;
  const snappedRope = (t1Exceeds && t2Exceeds)
    ? 'both'
    : (t1Exceeds ? 'rope1' : (t2Exceeds ? 'rope2' : 'none'));

  // Lami's theorem opposite angles around the concurrent knot (alpha + beta + gamma = 360°)
  const alphaDeg = 90 + th2Deg; // opposite T1 (between T2 and W)
  const betaDeg = 90 + th1Deg;  // opposite T2 (between T1 and W)
  const gammaDeg = Math.max(0, 180 - sumDeg); // opposite W (between T1 and T2)
  const lamiRatio = mg / safeDen;

  const T1Vec = [-t1 * Math.cos(th1), t1 * Math.sin(th1)];
  const T2Vec = [t2 * Math.cos(th2), t2 * Math.sin(th2)];
  const WVec = [0, -mg];
  const sumFx = T1Vec[0] + T2Vec[0];
  const sumFy = T1Vec[1] + T2Vec[1] + WVec[1];

  const statusTh = isSingular
    ? 'เชือกขาด! (มุมรวมเข้าใกล้ 0° ทำให้ T สูงเกินขีดจำกัด)'
    : (isSnapped ? 'เชือกขาด! (T > Tmax)' : 'สมดุลแรงพบกัน (ΣFx = 0, ΣFy = 0)');

  return {
    massKg: m,
    g: effG,
    mg,
    theta1Deg: th1Deg,
    theta2Deg: th2Deg,
    tMaxN: tMax,
    t1,
    t2,
    alphaDeg,
    betaDeg,
    gammaDeg,
    lamiRatio,
    lamiT1: t1 / Math.max(1e-4, Math.sin(alphaDeg * DEG2RAD)),
    lamiT2: t2 / Math.max(1e-4, Math.sin(betaDeg * DEG2RAD)),
    lamiW: mg / Math.max(1e-4, Math.sin(Math.max(0.5, gammaDeg) * DEG2RAD)),
    sumFx,
    sumFy,
    isSingular,
    isSnapped,
    snappedRope,
    statusTh,
    T1Vec,
    T2Vec,
    WVec
  };
}

export function evaluateConcurrentAt(simTime = 0, params = {}) {
  const sol = solveConcurrentForces(params);
  const t = Math.max(0, Number(simTime) || 0);
  if (sol.isSnapped) {
    const dropM = Math.min(1.35, 0.5 * sol.g * t * t);
    return { t, dropM, swayDeg: 0, solution: sol };
  }
  const swayDeg = 2.5 * Math.exp(-2.8 * t) * Math.sin(6.5 * t);
  return { t, dropM: 0, swayDeg, solution: sol };
}

export function sampleSymmetricTensionCurve({ massKg = 5, tMaxN = 150, g = G_DEFAULT } = {}, steps = 64) {
  const m = clampNum(massKg, 0.5, 50, 5);
  const tMax = clampNum(tMaxN, 30, 500, 150);
  const effG = normalizeGravity(g, G_DEFAULT);
  const mg = m * effG;
  const thetaMin = 5;
  const thetaMax = 85;
  const n = Math.max(12, Math.round(steps));
  const points = [];
  for (let i = 0; i <= n; i += 1) {
    const thetaDeg = thetaMin + ((thetaMax - thetaMin) * i) / n;
    const T = mg / (2 * Math.sin(thetaDeg * DEG2RAD));
    points.push({ thetaDeg, T });
  }
  const sinBreak = clampNum(mg / (2 * tMax), 0, 1, 1);
  const thetaBreakDeg = Math.asin(sinBreak) * RAD2DEG;
  return { points, thetaBreakDeg, tMaxN: tMax, mg };
}
