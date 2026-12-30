/**
 * Mode 4 Pure Physics Solver: Sliding vs Toppling & Center of Gravity (4A Push / 4B Tilt)
 * Zero DOM / Canvas / Three.js dependencies.
 */

import { DEG2RAD, RAD2DEG, G_DEFAULT, clampNum, normalizeGravity } from '../../share/realworld/physics-solvers.js?v=11';

export function solvePushBlock({
  widthM = 0.80,
  heightM = 1.60,
  massKg = 10,
  muS = 0.45,
  pushForceN = 25,
  pushHeightM = 0.90,
  g = G_DEFAULT
} = {}) {
  const b = clampNum(widthM, 0.4, 2.0, 0.80);
  const h = clampNum(heightM, 0.4, 2.4, 1.60);
  const m = clampNum(massKg, 1, 50, 10);
  const mu = clampNum(muS, 0.05, 1.0, 0.45);
  const P = clampNum(pushForceN, 0, 200, 25);
  const y = clampNum(pushHeightM, 0.1, h, Math.min(0.90, h));
  const effG = normalizeGravity(g, G_DEFAULT);

  const mg = m * effG;
  const N = mg;
  const pSlide = mu * mg;
  const pTopple = (mg * b) / (2 * y);
  const yCrit = b / (2 * mu);
  const halfBase = b * 0.5;
  const xN = Math.min(halfBase, (P * y) / Math.max(1e-6, mg));

  const firstFailure = Math.abs(pSlide - pTopple) < 1e-3
    ? 'simultaneous'
    : (pSlide < pTopple ? 'slide' : 'topple');
  const pCrit = Math.min(pSlide, pTopple);
  const regime = P <= pCrit + 1e-6
    ? 'equilibrium'
    : (pTopple < pSlide ? 'toppling' : 'sliding');
  const fs = regime === 'equilibrium' ? P : pSlide;
  const tipTorque = P * y - mg * halfBase;
  const accelSlide = regime === 'sliding' ? Math.max(0.2, (P - 0.8 * pSlide) / m) : 0;

  return {
    subMode: '4A',
    widthM: b,
    heightM: h,
    massKg: m,
    muS: mu,
    pushForceN: P,
    pushHeightM: y,
    g: effG,
    mg,
    N,
    pSlide,
    pTopple,
    pCrit,
    yCrit,
    xN,
    halfBase,
    fs,
    firstFailure,
    regime,
    tipTorque,
    accelSlide
  };
}

export function solveTiltBlock({
  widthM = 0.80,
  heightM = 1.60,
  massKg = 10,
  muS = 0.45,
  tiltAngleDeg = 15,
  g = G_DEFAULT
} = {}) {
  const b = clampNum(widthM, 0.4, 2.0, 0.80);
  const h = clampNum(heightM, 0.4, 2.4, 1.60);
  const m = clampNum(massKg, 1, 50, 10);
  const mu = clampNum(muS, 0.05, 1.0, 0.45);
  const alphaDeg = clampNum(tiltAngleDeg, 0, 60, 15);
  const effG = normalizeGravity(g, G_DEFAULT);

  const alpha = alphaDeg * DEG2RAD;
  const mg = m * effG;
  const N = mg * Math.cos(alpha);
  const mgSin = mg * Math.sin(alpha);
  const alphaSlideDeg = Math.atan(mu) * RAD2DEG;
  const alphaToppleDeg = Math.atan(b / h) * RAD2DEG;
  const alphaCritDeg = Math.min(alphaSlideDeg, alphaToppleDeg);
  const halfBase = b * 0.5;
  const cgShift = 0.5 * h * Math.tan(alpha);
  const xN = Math.min(halfBase, cgShift);
  const cgOutsideBase = cgShift > halfBase + 1e-6;

  const firstFailure = Math.abs(alphaSlideDeg - alphaToppleDeg) < 0.05
    ? 'simultaneous'
    : (alphaSlideDeg < alphaToppleDeg ? 'slide' : 'topple');
  const regime = alphaDeg <= alphaCritDeg + 1e-4
    ? 'equilibrium'
    : (alphaToppleDeg < alphaSlideDeg ? 'toppling' : 'sliding');
  const fs = regime === 'equilibrium' ? mgSin : mu * N;

  return {
    subMode: '4B',
    widthM: b,
    heightM: h,
    massKg: m,
    muS: mu,
    tiltAngleDeg: alphaDeg,
    g: effG,
    mg,
    N,
    mgSin,
    fs,
    alphaSlideDeg,
    alphaToppleDeg,
    alphaCritDeg,
    xN,
    halfBase,
    cgOutsideBase,
    firstFailure,
    regime
  };
}

export function evaluateBlockAt(simTime = 0, state = {}) {
  const isTilt = (state.mode4SubView || '4A') === '4B';
  const t = Math.max(0, Number(simTime) || 0);
  const sol = isTilt
    ? solveTiltBlock({
      widthM: state.blockWidthM,
      heightM: state.blockHeightM,
      massKg: state.blockMassKg,
      muS: state.blockMuS,
      tiltAngleDeg: state.tiltAngleDeg,
      g: state.g
    })
    : solvePushBlock({
      widthM: state.blockWidthM,
      heightM: state.blockHeightM,
      massKg: state.blockMassKg,
      muS: state.blockMuS,
      pushForceN: state.pushForceN,
      pushHeightM: state.pushHeightM,
      g: state.g
    });

  let slideDistM = 0;
  let tipDeg = 0;
  if (sol.regime === 'sliding') {
    const accel = isTilt
      ? Math.max(0.25, sol.g * (Math.sin(sol.tiltAngleDeg * DEG2RAD) - 0.8 * sol.muS * Math.cos(sol.tiltAngleDeg * DEG2RAD)))
      : sol.accelSlide;
    slideDistM = Math.min(1.6, 0.5 * accel * t * t);
  } else if (sol.regime === 'toppling') {
    tipDeg = Math.min(42, 26 * (1 - Math.exp(-2.2 * t)) + 16 * t * t);
  }
  return { t, slideDistM, tipDeg, solution: sol };
}

export function sampleSlideToppleBoundaries({
  widthM = 0.80,
  heightM = 1.60,
  massKg = 10,
  muS = 0.45,
  g = G_DEFAULT
} = {}, steps = 48) {
  const b = clampNum(widthM, 0.4, 2.0, 0.80);
  const h = clampNum(heightM, 0.4, 2.4, 1.60);
  const m = clampNum(massKg, 1, 50, 10);
  const mu = clampNum(muS, 0.05, 1.0, 0.45);
  const effG = normalizeGravity(g, G_DEFAULT);
  const mg = m * effG;
  const pSlide = mu * mg;
  const yCrit = b / (2 * mu);
  const yMin = 0.1;
  const n = Math.max(12, Math.round(steps));
  const points = [];
  for (let i = 0; i <= n; i += 1) {
    const y = yMin + ((h - yMin) * i) / n;
    const pTopple = (mg * b) / (2 * y);
    points.push({ y, pSlide, pTopple });
  }
  return { points, yCrit, pSlide, mg, heightM: h, widthM: b, muS: mu };
}
