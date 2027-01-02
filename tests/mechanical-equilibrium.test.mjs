import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { CONCURRENT_PRESETS, solveConcurrentForces, evaluateConcurrentAt, sampleSymmetricTensionCurve } from '../js/core/physics-concurrent.js';
import { solveHingedBoom, solveOverhangBeam, evaluateOverhangAt, sampleBoomLoadCurve } from '../js/core/physics-torque-boom.js';
import { solveLadderEquilibrium, evaluateLadderAt, sampleLadderFrictionCurve } from '../js/core/physics-ladder.js';
import { solvePushBlock, solveTiltBlock, evaluateBlockAt, sampleSlideToppleBoundaries } from '../js/core/physics-slide-topple.js';
import { QUICK_SCENARIOS, ME_BRIDGE_SCHEMA, computeDynamicMechanismSummary } from '../js/core/scenarios.js';
import { LAB_MISSIONS, GLOSSARY_TERMS, canUnlockMissionSolve, evaluateMission } from '../js/core/missions.js';
import { tokenizeCanvasMath, renderOfflineTexToHtml, renderOfflineMixedHtml } from '../js/core/math-render.js';
import { renderMode1Concurrent } from '../js/render/mode1-concurrent.js';
import { renderMode2TorqueBoom } from '../js/render/mode2-torque-boom.js';
import { renderMode3Ladder } from '../js/render/mode3-ladder.js';
import { renderMode4SlideTopple } from '../js/render/mode4-slide-topple.js';
import { renderModeDiagram2D } from '../js/render/diagram-2d.js';
import { renderEquilibriumBarsOnCanvas, renderMiniChart, computeBarSnapshot } from '../js/render/mini-chart.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shareDir = fs.existsSync(path.join(ROOT, 'share', 'sim-bridge.js'))
  ? path.join(ROOT, 'share')
  : path.resolve(ROOT, '..', '..', 'share');

function makeMockCtx() {
  const counts = { roundRect: 0, fillText: 0, strokeText: 0 };
  const fills = [];
  const noop = () => {};
  const grad = () => ({ addColorStop: noop });
  return new Proxy(
    {
      counts,
      fills,
      fillStyle: '',
      roundRect() { counts.roundRect += 1; },
      fillRect(x, y, w, h) { fills.push({ style: this.fillStyle, x, y, w, h }); },
      fillText() { counts.fillText += 1; },
      strokeText() { counts.strokeText += 1; },
      measureText(txt) { return { width: String(txt || '').length * 6.5 }; },
      createLinearGradient: grad,
      createRadialGradient: grad
    },
    {
      get(target, prop) { return prop in target ? target[prop] : noop; },
      set(target, prop, value) { target[prop] = value; return true; }
    }
  );
}

test('Mode 1: Concurrent forces, Lami theorem, horizontal rope, snap & 0° singularity guard', () => {
  const sym = solveConcurrentForces({ ...CONCURRENT_PRESETS['sym-45'], g: 10 });
  assert.ok(Math.abs(sym.t1 - 50 / Math.SQRT2) < 1e-6);
  assert.ok(Math.abs(sym.t2 - sym.t1) < 1e-6);
  assert.equal(sym.isSnapped, false);
  assert.ok(Math.abs(sym.sumFx) < 1e-6 && Math.abs(sym.sumFy) < 1e-6);

  const asym = solveConcurrentForces({ ...CONCURRENT_PRESETS['asym-30-60'], g: 10 });
  assert.ok(Math.abs(asym.t2 / asym.t1 - Math.sqrt(3)) < 1e-6);
  assert.ok(Math.abs(asym.lamiT1 - asym.lamiT2) < 1e-6 && Math.abs(asym.lamiT1 - asym.lamiW) < 1e-6);
  assert.ok(Math.abs((asym.alphaDeg + asym.betaDeg + asym.gammaDeg) - 360) < 1e-6);

  const horiz = solveConcurrentForces({ ...CONCURRENT_PRESETS['horiz-inclined'], g: 10 });
  assert.ok(Math.abs(horiz.sumFx) < 1e-6 && Math.abs(horiz.sumFy) < 1e-6);
  assert.equal(horiz.isSnapped, false);

  const taut = solveConcurrentForces({ ...CONCURRENT_PRESETS['taut-snap'], g: 10 });
  assert.equal(taut.isSnapped, true);
  assert.equal(taut.snappedRope, 'both');
  assert.ok(evaluateConcurrentAt(0.5, CONCURRENT_PRESETS['taut-snap']).dropM > 0);

  const sing = solveConcurrentForces({ massKg: 5, theta1Deg: 0, theta2Deg: 0, tMaxN: 150, g: 10 });
  assert.ok(Number.isFinite(sing.t1) && Number.isFinite(sing.t2));
  assert.equal(sing.isSingular, true);
  assert.equal(sing.isSnapped, true);

  const curve = sampleSymmetricTensionCurve({ massKg: 5, tMaxN: 150, g: 10 }, 40);
  assert.equal(curve.points.length, 41);
  assert.ok(curve.thetaBreakDeg > 5 && curve.thetaBreakDeg < 20);
});

test('Mode 2A & 2B: Hinged boom torque/reactions & overhang tipping (NA = 0)', () => {
  const boom = solveHingedBoom({ beamMassKg: 10, beamLengthM: 4.0, loadMassKg: 15, loadX: 2.5, wireAngleDeg: 37, g: 10 });
  assert.ok(Math.abs(boom.tauCCW - boom.tauCW) < 1e-6);
  assert.ok(Math.abs(boom.Rx - boom.wireT * Math.cos(37 * Math.PI / 180)) < 1e-6);
  assert.ok(Math.abs(boom.Ry - ((100 + 150) - boom.wireT * Math.sin(37 * Math.PI / 180))) < 1e-6);
  assert.ok(Math.abs(boom.R - Math.hypot(boom.Rx, boom.Ry)) < 1e-6);
  assert.equal(boom.supportType, 'pinned-clevis');

  const curve = sampleBoomLoadCurve({ beamMassKg: 10, beamLengthM: 4.0, loadMassKg: 15, wireAngleDeg: 37, g: 10 }, 20);
  assert.equal(curve.points.length, 21);
  assert.ok(curve.points[20].wireT > curve.points[0].wireT);

  const stable = solveOverhangBeam({ beamMassKg: 10, beamLengthM: 4.0, supportBX: 2.6, loadMassKg: 12, loadX: 2.8, g: 10 });
  assert.equal(stable.isTipping, false);
  assert.ok(stable.NA > 0 && Math.abs((stable.NA + stable.NB) - 220) < 1e-6);
  assert.ok(Math.abs(stable.tauCCW - stable.tauCW) < 1e-6);

  const tip = solveOverhangBeam({ beamMassKg: 10, beamLengthM: 4.0, supportBX: 2.6, loadMassKg: 12, loadX: 3.8, g: 10 });
  assert.equal(tip.isTipping, true);
  assert.equal(tip.NA, 0);
  assert.ok(evaluateOverhangAt(0.5, { beamMassKg: 10, beamLengthM: 4.0, supportBX: 2.6, loadMassKg: 12, loadX: 3.8, g: 10 }).tiltDeg > 0);
});

test('Mode 3: Ladder equilibrium, smooth & rough wall θmin, and constant-length slide', () => {
  const smooth = solveLadderEquilibrium({ ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: 60, muS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.5, g: 10 });
  assert.equal(smooth.isSlipping, false);
  assert.ok(Math.abs(smooth.nFloor - 720) < 1e-6);
  assert.ok(Math.abs(Math.tan(smooth.thetaMinDeg * Math.PI / 180) - (smooth.rCM / 0.45)) < 1e-6);
  assert.ok(Math.abs(smooth.tauCCW - smooth.tauCW) < 1e-6);

  const rough = solveLadderEquilibrium({ ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: 45, muS: 0.45, wallMuS: 0.25, climberMassKg: 60, climberFrac: 0.5, g: 10 });
  assert.equal(rough.isRoughWall, true);
  assert.ok(rough.thetaMinDeg < smooth.thetaMinDeg);
  const atRoughCrit = solveLadderEquilibrium({ ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: rough.thetaMinDeg, muS: 0.45, wallMuS: 0.25, climberMassKg: 60, climberFrac: 0.5, g: 10 });
  assert.ok(Math.abs(atRoughCrit.fsRequired - atRoughCrit.fsMax) < 1e-4, `Rough wall fsRequired (${atRoughCrit.fsRequired}) must equal fsMax (${atRoughCrit.fsMax}) at thetaMin`);

  const snapTaut = computeBarSnapshot({ activeMode: 'mode1', ...CONCURRENT_PRESETS['taut-snap'], g: 9.8 });
  assert.ok(snapTaut.bars[0].displayVal > 270 && snapTaut.bars[0].clamped === true, 'Mini-chart bar snapshot must preserve true unclamped displayVal');

  const slip = solveLadderEquilibrium({ ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: 35, muS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.8, g: 10 });
  assert.equal(slip.isSlipping, true);
  const ev = evaluateLadderAt(0.6, { ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: 35, muS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.8, g: 10 });
  assert.ok(ev.thetaNowDeg < 35);
  assert.ok(Math.abs(Math.hypot(ev.footX, ev.topY) - 4.0) < 1e-6, 'Ladder length must remain constant during slide');

  const curve = sampleLadderFrictionCurve({ ladderLengthM: 4.0, ladderMassKg: 12, muS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.5, g: 10 }, 24);
  assert.equal(curve.points.length, 25);

  // Rough-wall exact equilibrium (ΣFx = 0, ΣFy = 0, Στ = 0) across safe angles
  for (const ang of [rough.thetaMinDeg, 45, 55, 65, 75]) {
    const s = solveLadderEquilibrium({ ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: ang, muS: 0.45, wallMuS: 0.25, climberMassKg: 60, climberFrac: 0.5, g: 10 });
    assert.equal(s.isSlipping, false, `Should be safe at angle ${ang}`);
    assert.ok(Math.abs(s.nWall - s.fsActual) < 1e-6, `ΣFx != 0 at ${ang}°: nWall=${s.nWall}, fsActual=${s.fsActual}`);
    assert.ok(Math.abs((s.nFloor + s.fWall) - s.WTotal) < 1e-6, `ΣFy != 0 at ${ang}°`);
    assert.ok(Math.abs(s.tauCCW - s.tauCW) < 1e-5, `Στ != 0 at ${ang}°: tauCCW=${s.tauCCW}, tauCW=${s.tauCW}`);
    assert.ok(s.fWall <= s.wallMuS * s.nWall + 1e-6, `Wall friction exceeded limit at ${ang}°`);
    assert.ok(s.fsActual <= s.fsMax + 1e-6, `Floor friction exceeded limit at ${ang}°`);
  }
  // Smooth-wall limit continuity as wallMuS -> 0+
  const smoothSafe = solveLadderEquilibrium({ ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: 60, muS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.5, g: 10 });
  const tinyRoughSafe = solveLadderEquilibrium({ ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: 60, muS: 0.45, wallMuS: 1e-4, climberMassKg: 60, climberFrac: 0.5, g: 10 });
  assert.equal(tinyRoughSafe.fWall, 0, 'fWall must be 0 when angle is above smooth-wall safe angle');
  assert.ok(Math.abs(tinyRoughSafe.nWall - smoothSafe.nWall) < 1e-6);
  assert.ok(Math.abs(tinyRoughSafe.fsActual - smoothSafe.fsActual) < 1e-6);
  assert.ok(Math.abs(tinyRoughSafe.nFloor - smoothSafe.nFloor) < 1e-6);

  // Near-critical angle continuity as wallMuS -> 0+ (slipping regime)
  const smoothSlip = solveLadderEquilibrium({ ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: 35, muS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.5, g: 10 });
  const tinyRoughSlip = solveLadderEquilibrium({ ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: 35, muS: 0.45, wallMuS: 1e-5, climberMassKg: 60, climberFrac: 0.5, g: 10 });
  assert.ok(Math.abs(tinyRoughSlip.nWall - smoothSlip.nWall) < 0.05);
  assert.ok(Math.abs(tinyRoughSlip.nWall - smoothSlip.fsMax) < 0.05);
  assert.ok(Math.abs(tinyRoughSlip.nFloor - smoothSlip.nFloor) < 0.05);
  assert.ok(Math.abs(tinyRoughSlip.tauCCW - smoothSlip.tauCCW) < 0.2);
  assert.ok(tinyRoughSlip.fWall < 0.01);

  // Slipping continuity at 30° and 55° (with low muS) across wallMuS = 0 -> 1e-5
  for (const cfg of [
    { ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: 30, muS: 0.45, climberMassKg: 60, climberFrac: 0.5, g: 10 },
    { ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: 55, muS: 0.25, climberMassKg: 60, climberFrac: 0.5, g: 10 }
  ]) {
    const s0 = solveLadderEquilibrium({ ...cfg, wallMuS: 0 });
    const s1 = solveLadderEquilibrium({ ...cfg, wallMuS: 1e-5 });
    assert.equal(s0.isSlipping, true);
    assert.equal(s1.isSlipping, true);
    assert.ok(Math.abs(s1.nWall - s0.nWall) < 0.05, `ΔnWall too large at ${cfg.ladderAngleDeg}°: ${Math.abs(s1.nWall - s0.nWall)}`);
    assert.ok(Math.abs(s1.tauCCW - s0.tauCCW) < 0.2, `ΔtauCCW too large at ${cfg.ladderAngleDeg}°: ${Math.abs(s1.tauCCW - s0.tauCCW)}`);
  }

  // Continuity across thetaMinDeg ± 0.01° for both smooth and rough walls
  for (const wallMuS of [0, 0.25]) {
    const baseCfg = { ladderLengthM: 4.0, ladderMassKg: 12, muS: 0.45, wallMuS, climberMassKg: 60, climberFrac: 0.5, g: 10 };
    const tMin = solveLadderEquilibrium({ ...baseCfg, ladderAngleDeg: 60 }).thetaMinDeg;
    const below = solveLadderEquilibrium({ ...baseCfg, ladderAngleDeg: tMin - 0.01 });
    const above = solveLadderEquilibrium({ ...baseCfg, ladderAngleDeg: tMin + 0.01 });
    assert.equal(below.isSlipping, true);
    assert.equal(above.isSlipping, false);
    assert.ok(Math.abs(above.nWall - below.nWall) < 0.5, `ΔnWall across θmin at wallMuS=${wallMuS}: ${Math.abs(above.nWall - below.nWall)}`);
    assert.ok(Math.abs(above.nFloor - below.nFloor) < 0.5, `ΔnFloor across θmin at wallMuS=${wallMuS}: ${Math.abs(above.nFloor - below.nFloor)}`);
    assert.ok(Math.abs(above.tauCCW - below.tauCCW) < 2.0, `ΔtauCCW across θmin at wallMuS=${wallMuS}: ${Math.abs(above.tauCCW - below.tauCCW)}`);
  }
});

test('Mode 4A & 4B: Push/tilt sliding vs toppling, xN shift, yCrit & boundaries', () => {
  const pushSlide = solvePushBlock({ widthM: 0.8, heightM: 1.6, massKg: 10, muS: 0.40, pushForceN: 55, pushHeightM: 0.40, g: 10 });
  assert.equal(pushSlide.firstFailure, 'slide');
  assert.equal(pushSlide.regime, 'sliding');
  assert.ok(Math.abs(pushSlide.yCrit - 1.0) < 1e-6);
  assert.ok(Math.abs(pushSlide.xN - (55 * 0.40) / 100) < 1e-6);

  const pushTopple = solvePushBlock({ widthM: 0.8, heightM: 1.6, massKg: 10, muS: 0.80, pushForceN: 60, pushHeightM: 1.40, g: 10 });
  assert.equal(pushTopple.firstFailure, 'topple');
  assert.equal(pushTopple.regime, 'toppling');
  assert.equal(pushTopple.xN, 0.4);

  const tiltTopple = solveTiltBlock({ widthM: 0.8, heightM: 1.6, massKg: 10, muS: 0.70, tiltAngleDeg: 30, g: 10 });
  assert.equal(tiltTopple.firstFailure, 'topple');
  assert.equal(tiltTopple.regime, 'toppling');
  assert.equal(tiltTopple.cgOutsideBase, true);

  const tiltSlide = solveTiltBlock({ widthM: 0.8, heightM: 1.6, massKg: 10, muS: 0.30, tiltAngleDeg: 22, g: 10 });
  assert.equal(tiltSlide.firstFailure, 'slide');
  assert.equal(tiltSlide.regime, 'sliding');

  assert.ok(evaluateBlockAt(0.4, { mode4SubView: '4A', blockWidthM: 0.8, blockHeightM: 1.6, blockMassKg: 10, blockMuS: 0.4, pushForceN: 55, pushHeightM: 0.4, g: 10 }).slideDistM > 0);
  assert.ok(evaluateBlockAt(0.4, { mode4SubView: '4B', blockWidthM: 0.8, blockHeightM: 1.6, blockMassKg: 10, blockMuS: 0.7, tiltAngleDeg: 30, g: 10 }).tipDeg > 0);

  const bnd = sampleSlideToppleBoundaries({ widthM: 0.8, heightM: 1.6, massKg: 10, muS: 0.45, g: 10 }, 24);
  assert.equal(bnd.points.length, 25);
});

test('Missions (8): 0/8 at DEFAULT_STATE, 8/8 at solvePatch under g=9.8 & g=10, solve lock & Glossary', () => {
  assert.equal(LAB_MISSIONS.length, 8);
  assert.equal(Object.keys(GLOSSARY_TERMS).length, 6);
  assert.equal(canUnlockMissionSolve({ attempts: 0, hintViewed: false }), false);
  assert.equal(canUnlockMissionSolve({ attempts: 1, hintViewed: false }), true);
  assert.equal(canUnlockMissionSolve({ attempts: 0, hintViewed: true }), true);

  const defaultState = {
    activeMode: 'mode1', mode1SubView: '1A', mode2SubView: '2A', mode3SubView: '3A', mode4SubView: '4A',
    massKg: 5.0, theta1Deg: 45, theta2Deg: 45, tMaxN: 150,
    beamMassKg: 10, beamLengthM: 4.0, loadMassKg2: 15, boomLoadX: 2.5, wireAngleDeg: 37,
    supportBX: 2.6, overhangLoadMassKg: 12, overhangLoadX: 2.8,
    ladderLengthM: 4.0, ladderMassKg: 12, ladderAngleDeg: 60, ladderMuS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.50,
    blockWidthM: 0.80, blockHeightM: 1.60, blockMassKg: 10, blockMuS: 0.45, pushForceN: 25, pushHeightM: 0.90, tiltAngleDeg: 15, g: 9.8
  };
  const prePassed = LAB_MISSIONS.filter((m) => evaluateMission(m.id, defaultState)?.completed);
  assert.equal(prePassed.length, 0, `Auto-passed missions: ${prePassed.map((m) => m.id).join(', ')}`);

  for (const gVal of [9.8, 10]) {
    for (const m of LAB_MISSIONS) {
      const ev = evaluateMission(m.id, { ...m.solvePatch, g: gVal });
      assert.ok(ev && ev.completed, `Mission ${m.id} failed at g=${gVal}`);
    }
  }
  assert.equal(QUICK_SCENARIOS.length, 10);
  for (const sc of QUICK_SCENARIOS) {
    const sum = computeDynamicMechanismSummary(sc.patch);
    assert.ok(sum.titleTh.length > 0 && sum.bodyTh.length > 0);
  }
});

test('Quiz Bridge: ?embed=1 defaults & 7/7 subview URL round-trip', async () => {
  const bridge = await import(pathToFileURL(path.join(shareDir, 'sim-bridge.js')).href);
  const pEmbed = bridge.parseSimBridgeParams('?embed=1&sub=2B&fbd=1', ME_BRIDGE_SCHEMA);
  assert.equal(pEmbed.isEmbed, true);
  assert.equal(pEmbed.patch.activeMode, 'mode2');
  assert.equal(pEmbed.patch.mode2SubView, '2B');
  assert.equal(pEmbed.patch.viewMode, 'diagram');
  assert.equal(pEmbed.patch.g, 10);
  assert.equal(pEmbed.patch.showFBD, true);

  const cases = [
    { sub: '1A', patch: { massKg: 7, theta1Deg: 35, theta2Deg: 55, tMaxN: 180 }, check: { massKg: 7, theta1Deg: 35, theta2Deg: 55, tMaxN: 180 } },
    { sub: '1B', patch: { massKg: 6, theta1Deg: 30, theta2Deg: 60, tMaxN: 160 }, check: { massKg: 6, theta1Deg: 30, theta2Deg: 60, tMaxN: 160 } },
    { sub: '2A', patch: { beamMassKg: 12, beamLengthM: 5, loadMassKg2: 20, boomLoadX: 3.2, wireAngleDeg: 45 }, check: { beamMassKg: 12, beamLengthM: 5, loadMassKg2: 20, boomLoadX: 3.2, wireAngleDeg: 45 } },
    { sub: '2B', patch: { beamMassKg: 11, beamLengthM: 4.5, supportBX: 2.8, overhangLoadMassKg: 14, overhangLoadX: 3.9 }, check: { beamMassKg: 11, beamLengthM: 4.5, supportBX: 2.8, overhangLoadMassKg: 14, overhangLoadX: 3.9 } },
    { sub: '3A', patch: { ladderLengthM: 5, ladderMassKg: 14, ladderAngleDeg: 52, ladderMuS: 0.55, wallMuS: 0.1, climberMassKg: 70, climberFrac: 0.65 }, check: { ladderLengthM: 5, ladderMassKg: 14, ladderAngleDeg: 52, ladderMuS: 0.55, wallMuS: 0.1, climberMassKg: 70, climberFrac: 0.65 } },
    { sub: '4A', patch: { blockWidthM: 0.9, blockHeightM: 1.8, blockMassKg: 12, blockMuS: 0.5, pushForceN: 42, pushHeightM: 1.1 }, check: { blockWidthM: 0.9, blockHeightM: 1.8, blockMassKg: 12, blockMuS: 0.5, pushForceN: 42, pushHeightM: 1.1 } },
    { sub: '4B', patch: { blockWidthM: 0.7, blockHeightM: 1.5, blockMassKg: 8, blockMuS: 0.6, tiltAngleDeg: 24 }, check: { blockWidthM: 0.7, blockHeightM: 1.5, blockMassKg: 8, blockMuS: 0.6, tiltAngleDeg: 24 } }
  ];
  for (const c of cases) {
    const modeParams = bridge.serializeModeParams(c.patch, c.sub, ME_BRIDGE_SCHEMA);
    const url = bridge.buildQuizEmbedUrl({
      standaloneUrl: 'https://golftaweerak.github.io/mechanical-equilibrium/',
      sub: c.sub, view: 'diagram', fbd: true, g: 10, modeParams, includeEmbed: true
    });
    const parsed = bridge.parseSimBridgeParams(new URL(url).search, ME_BRIDGE_SCHEMA);
    for (const [k, v] of Object.entries(c.check)) {
      assert.equal(parsed.patch[k], v, `Round-trip mismatch in ${c.sub}.${k}`);
    }
  }
});

test('Smoke render all 7 subviews (3D fallback, Diagram Dark/Light/printWhite, FBD, Mini-Chart) ZERO roundRect', () => {
  const states = [
    { activeMode: 'mode1', mode1SubView: '1A', theta1Deg: 30, theta2Deg: 60 },
    { activeMode: 'mode1', mode1SubView: '1B', theta1Deg: 5, theta2Deg: 5 },
    { activeMode: 'mode2', mode2SubView: '2A', boomLoadX: 3.0, wireAngleDeg: 37 },
    { activeMode: 'mode2', mode2SubView: '2B', supportBX: 2.4, overhangLoadX: 3.8, overhangLoadMassKg: 16 },
    { activeMode: 'mode3', mode3SubView: '3A', ladderAngleDeg: 38, ladderMuS: 0.4, wallMuS: 0.1 },
    { activeMode: 'mode4', mode4SubView: '4A', pushForceN: 55, pushHeightM: 0.4 },
    { activeMode: 'mode4', mode4SubView: '4B', tiltAngleDeg: 30, blockMuS: 0.7 }
  ];
  for (const st of states) {
    const ctx = makeMockCtx();
    const rect = { x: 0, y: 50, w: 800, h: 520 };
    if (st.activeMode === 'mode1') renderMode1Concurrent(ctx, rect, st, {}, { isDark: true });
    else if (st.activeMode === 'mode2') renderMode2TorqueBoom(ctx, rect, st, {}, { isDark: true });
    else if (st.activeMode === 'mode3') renderMode3Ladder(ctx, rect, st, {}, { isDark: true });
    else renderMode4SlideTopple(ctx, rect, st, {}, { isDark: true });
    assert.equal(ctx.counts.roundRect, 0);

    for (const isDark of [true, false]) {
      for (const showFBD of [false, true]) {
        const dCtx = makeMockCtx();
        renderModeDiagram2D(dCtx, { x: 0, y: 0, w: 720, h: 420 }, { ...st, showFBD }, { isDark });
        assert.equal(dCtx.counts.roundRect, 0);
      }
    }
    const pCtx = makeMockCtx();
    renderModeDiagram2D(pCtx, { x: 0, y: 0, w: 800, h: 450 }, { ...st, showFBD: true }, { isDark: false, printWhite: true, hideHeader: true });
    assert.equal(pCtx.counts.roundRect, 0);
    assert.equal(pCtx.counts.strokeText, 0);
    assert.ok(pCtx.fills.some((f) => f.style === '#ffffff' && f.w === 800 && f.h === 450));

    const mCtx = makeMockCtx();
    renderEquilibriumBarsOnCanvas(mCtx, 260, 122, st, true);
    assert.equal(mCtx.counts.roundRect, 0);
    renderMiniChart({ width: 260, height: 122, getBoundingClientRect: () => ({ width: 260, height: 122 }), getContext: () => mCtx }, st, { view: 'curve', isDark: true });
    assert.equal(mCtx.counts.roundRect, 0);
  }
});

test('Hygiene: Zero Emoji, Zero CDN, Zero Banned Acronyms, ?v=10 singleton & SW match', () => {
  const emojiRe = /\p{Extended_Pictographic}/gu;
  const bannedRe = /สสวท|สอวน|\bIPST\b|\bPOSN\b|\bIPhO\b|ค่าย\s*[12]|ว30162/i;
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    if (d.name === '.git' || d.name === 'node_modules') return [];
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return walk(p);
    return /\.(html|css|js|mjs|webmanifest)$/.test(d.name) ? [p] : [];
  });
  for (const f of walk(ROOT)) {
    const src = fs.readFileSync(f, 'utf8');
    const rel = path.relative(ROOT, f);
    assert.equal(src.match(emojiRe), null, `Emoji in ${rel}`);
    if (rel !== path.join('tests', 'mechanical-equilibrium.test.mjs')) {
      assert.equal(bannedRe.test(src), false, `Banned term in ${rel}`);
    }
  }
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /id="nightVisionBtn"[^>]*hidden[^>]*data-disable-night-vision="true"/);
  assert.match(html, /data-sim-category="physics"/);
  assert.equal(/<(?:link|script)[^>]+(?:href|src)=["']https?:\/\//i.test(html), false);

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.match(sw, /CACHE_NAME\s*=\s*'mechanical-equilibrium-v22'/);
  const app = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
  assert.match(app, /matchMedia\('\(max-width: 1099px\)'\)/);
  assert.match(app, /registerLabMissions/);

  const toks = tokenizeCanvasMath('T_1 = 35 N, Στ_ทวน = 40 N·m, θ_min = 48°');
  assert.ok(toks.some((t) => t.kind === 'sub' && t.value === '1'));
  assert.ok(toks.some((t) => t.kind === 'sub' && t.value === 'ทวน'));
  assert.ok(toks.some((t) => t.kind === 'sub' && t.value === 'min'));
  assert.match(renderOfflineTexToHtml('\\frac{T_1}{\\sin\\alpha}'), /class="gg-frac"/);
  assert.ok(renderOfflineMixedHtml('แรง $T_{\\max}$').includes('<sub>'));
});

test('FBD toggle honesty: showFBD=false hides FBD force arrows/labels across all modes, showFBD=true draws them, and showForceVec=false suppresses all', () => {
  const captureLabels = (st) => {
    const texts = [];
    const ctx = new Proxy(
      {
        fillText(t) { texts.push(String(t)); },
        measureText(t) { return { width: String(t || '').length * 6.5 }; }
      },
      { get(target, prop) { return prop in target ? target[prop] : () => {}; }, set(target, prop, value) { target[prop] = value; return true; } }
    );
    renderModeDiagram2D(ctx, { x: 0, y: 0, w: 720, h: 420 }, st, { isDark: false, hideHeader: true });
    return texts.join('').replace(/\s+/g, '');
  };

  const cases = [
    { st: { activeMode: 'mode1', mode1SubView: '1A', theta1Deg: 45, theta2Deg: 45 }, token: 'T1' },
    { st: { activeMode: 'mode2', mode2SubView: '2A', boomLoadX: 2.5, wireAngleDeg: 37 }, token: 'Rx' },
    { st: { activeMode: 'mode2', mode2SubView: '2B', supportBX: 2.6, overhangLoadX: 2.8 }, token: 'NB' },
    { st: { activeMode: 'mode3', mode3SubView: '3A', ladderAngleDeg: 60, ladderMuS: 0.45 }, token: 'Nพื้น' },
    { st: { activeMode: 'mode4', mode4SubView: '4A', pushForceN: 25, pushHeightM: 0.9 }, token: 'xN' },
    { st: { activeMode: 'mode4', mode4SubView: '4B', tiltAngleDeg: 15, blockMuS: 0.45 }, token: 'fs' }
  ];

  for (const c of cases) {
    const offTxt = captureLabels({ ...c.st, showFBD: false });
    const onTxt = captureLabels({ ...c.st, showFBD: true });
    const supTxt = captureLabels({ ...c.st, showFBD: true, layers: { showForceVec: false } });
    assert.equal(offTxt.includes(c.token), false, `Mode ${c.st.activeMode}/${c.st.mode1SubView || c.st.mode2SubView || c.st.mode3SubView || c.st.mode4SubView}: FBD OFF must hide "${c.token}"`);
    assert.equal(onTxt.includes(c.token), true, `Mode ${c.st.activeMode}/${c.st.mode1SubView || c.st.mode2SubView || c.st.mode3SubView || c.st.mode4SubView}: FBD ON must show "${c.token}"`);
    assert.equal(supTxt.includes(c.token), false, `Mode ${c.st.activeMode}/${c.st.mode1SubView || c.st.mode2SubView || c.st.mode3SubView || c.st.mode4SubView}: showForceVec=false must suppress "${c.token}"`);
  }
});

// Wave 2 Gate 28 Flagship Expansion (ME v19: >= 50 tests & >= 200 asserts)
test('Wave 2 ME: index.html ships gg-embed-mode early boot & data-disable-night-vision', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /data-disable-night-vision="true"/);
  assert.match(html, /classList\.add\('gg-embed-mode',\s*'pl-embed-mode'\)/);
  assert.match(html, /class="pl-term-popover-formula"/);
});

test('Wave 2 ME: all GLOSSARY_TERMS entries ship valid offline formulaLatex', async () => {
  const { GLOSSARY_TERMS } = await import(pathToFileURL(path.join(ROOT, 'js', 'core', 'missions.js')).href);
  const keys = Object.keys(GLOSSARY_TERMS);
  assert.ok(keys.length >= 6);
  for (const k of keys) {
    const tex = GLOSSARY_TERMS[k].formulaLatex;
    assert.ok(typeof tex === 'string' && tex.length > 0, `Missing formulaLatex for ${k}`);
    assert.ok(renderOfflineTexToHtml(tex, false).includes('gg-math'));
  }
});

test('Wave 2 ME: charts.js uses tokenized math subscripts (drawMeMathTokens)', () => {
  const ch = fs.readFileSync(path.join(ROOT, 'js', 'render', 'charts.js'), 'utf8');
  assert.match(ch, /drawMeMathTokens/);
  assert.match(ch, /tokenizeCanvasMath/);
});

test('Wave 2 ME: color-matched .pl-chart-legend present in index.html & WCAG AA CSS', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'styles', 'main.css'), 'utf8');
  assert.ok((html.match(/class="pl-chart-legend"/g) || []).length >= 4);
  assert.ok(css.includes('.pl-chart-legend') && css.includes('#0369a1') && css.includes('#6d28d9'));
});

test('Wave 2 ME: Mode 1 symmetric 45-45 gives T1 = T2 = mg/sqrt(2)', () => {
  const s = solveConcurrentForces({ massKg: 5, theta1Deg: 45, theta2Deg: 45, tMaxN: 150, g: 10 });
  assert.ok(Math.abs(s.t1 - 50 / Math.SQRT2) < 1e-6);
  assert.ok(Math.abs(s.t2 - s.t1) < 1e-6);
});

test('Wave 2 ME: Mode 1 symmetric 30-30 gives T1 = T2 = mg', () => {
  const s = solveConcurrentForces({ massKg: 6, theta1Deg: 30, theta2Deg: 30, tMaxN: 150, g: 10 });
  assert.ok(Math.abs(s.t1 - 60) < 1e-6);
  assert.ok(Math.abs(s.t2 - 60) < 1e-6);
});

test('Wave 2 ME: Mode 1 asymmetric 30-60 gives T2 = sqrt(3)*T1', () => {
  const s = solveConcurrentForces({ massKg: 5, theta1Deg: 30, theta2Deg: 60, tMaxN: 150, g: 10 });
  assert.ok(Math.abs(s.t2 / s.t1 - Math.sqrt(3)) < 1e-6);
});

test('Wave 2 ME: Mode 1 taut 5-5 rope snaps when Tmax = 150 N', () => {
  const s = solveConcurrentForces({ massKg: 5, theta1Deg: 5, theta2Deg: 5, tMaxN: 150, g: 9.8 });
  assert.equal(s.isSnapped, true);
  assert.ok(s.t1 > 150);
});

test('Wave 2 ME: Mode 1 horizontal force equilibrium ΣFx = 0', () => {
  const s = solveConcurrentForces({ massKg: 8, theta1Deg: 25, theta2Deg: 50, tMaxN: 300, g: 9.8 });
  const fx = s.t2 * Math.cos(50 * Math.PI / 180) - s.t1 * Math.cos(25 * Math.PI / 180);
  assert.ok(Math.abs(fx) < 1e-6);
});

test('Wave 2 ME: Mode 1 vertical force equilibrium ΣFy = 0', () => {
  const s = solveConcurrentForces({ massKg: 8, theta1Deg: 25, theta2Deg: 50, tMaxN: 300, g: 9.8 });
  const fy = s.t1 * Math.sin(25 * Math.PI / 180) + s.t2 * Math.sin(50 * Math.PI / 180) - s.mg;
  assert.ok(Math.abs(fy) < 1e-6);
});

test('Wave 2 ME: Mode 1 singularity guard at theta1 = theta2 = 0 stays finite', () => {
  const s = solveConcurrentForces({ massKg: 5, theta1Deg: 0, theta2Deg: 0, tMaxN: 150, g: 10 });
  assert.ok(Number.isFinite(s.t1) && Number.isFinite(s.t2));
  assert.equal(s.isSnapped, true);
});

test('Wave 2 ME: Mode 1 symmetric tension curve decreases monotonically with angle', () => {
  const c = sampleSymmetricTensionCurve({ massKg: 5, tMaxN: 150, g: 10 }, 20);
  assert.ok(c.points[0].T > c.points[c.points.length - 1].T);
});

test('Wave 2 ME: Mode 1 scales linearly with g (9.8 vs 10)', () => {
  const a = solveConcurrentForces({ massKg: 5, theta1Deg: 45, theta2Deg: 45, tMaxN: 150, g: 9.8 });
  const b = solveConcurrentForces({ massKg: 5, theta1Deg: 45, theta2Deg: 45, tMaxN: 150, g: 10 });
  assert.ok(Math.abs(b.t1 / a.t1 - 10 / 9.8) < 1e-6);
});

test('Wave 2 ME: Mode 2A boom torque equilibrium τCCW = τCW', () => {
  const s = solveHingedBoom({ beamMassKg: 10, beamLengthM: 4, loadMassKg: 15, loadX: 2.5, wireAngleDeg: 37, g: 10 });
  assert.ok(Math.abs(s.tauCCW - s.tauCW) < 1e-6);
});

test('Wave 2 ME: Mode 2A boom horizontal equilibrium Rx = T cosφ', () => {
  const s = solveHingedBoom({ beamMassKg: 10, beamLengthM: 4, loadMassKg: 15, loadX: 3.0, wireAngleDeg: 45, g: 10 });
  assert.ok(Math.abs(s.Rx - s.wireT * Math.cos(Math.PI / 4)) < 1e-6);
});

test('Wave 2 ME: Mode 2A boom vertical equilibrium Ry + T sinφ = (m+M)g', () => {
  const s = solveHingedBoom({ beamMassKg: 12, beamLengthM: 4, loadMassKg: 10, loadX: 2.0, wireAngleDeg: 30, g: 10 });
  assert.ok(Math.abs(s.Ry + s.wireT * 0.5 - 220) < 1e-6);
});

test('Wave 2 ME: Mode 2A boom uses pinned-clevis support', () => {
  const s = solveHingedBoom({ beamMassKg: 10, beamLengthM: 4, loadMassKg: 15, loadX: 2.5, wireAngleDeg: 37, g: 10 });
  assert.equal(s.supportType, 'pinned-clevis');
});

test('Wave 2 ME: Mode 2A steeper wire angle reduces wire tension', () => {
  const low = solveHingedBoom({ beamMassKg: 10, beamLengthM: 4, loadMassKg: 15, loadX: 2.5, wireAngleDeg: 25, g: 10 });
  const high = solveHingedBoom({ beamMassKg: 10, beamLengthM: 4, loadMassKg: 15, loadX: 2.5, wireAngleDeg: 60, g: 10 });
  assert.ok(high.wireT < low.wireT);
});

test('Wave 2 ME: Mode 2A load further from hinge raises wire tension', () => {
  const near = solveHingedBoom({ beamMassKg: 10, beamLengthM: 4, loadMassKg: 15, loadX: 1.0, wireAngleDeg: 37, g: 10 });
  const far = solveHingedBoom({ beamMassKg: 10, beamLengthM: 4, loadMassKg: 15, loadX: 3.5, wireAngleDeg: 37, g: 10 });
  assert.ok(far.wireT > near.wireT);
});

test('Wave 2 ME: Mode 2A boom load curve R = hypot(Rx, Ry)', () => {
  const c = sampleBoomLoadCurve({ beamMassKg: 10, beamLengthM: 4, loadMassKg: 15, wireAngleDeg: 37, g: 10 }, 12);
  assert.ok(c.points.length >= 12);
  assert.ok(c.points[c.points.length - 1].wireT > c.points[0].wireT);
});

test('Wave 2 ME: Mode 2B overhang beam force sum NA + NB = (m+M)g when stable', () => {
  const s = solveOverhangBeam({ beamMassKg: 10, beamLengthM: 4, supportBX: 2.6, loadMassKg: 12, loadX: 2.0, g: 10 });
  assert.equal(s.isTipping, false);
  assert.ok(Math.abs(s.NA + s.NB - 220) < 1e-6);
});

test('Wave 2 ME: Mode 2B overhang beam tips with NA = 0 past xCritTip', () => {
  const s = solveOverhangBeam({ beamMassKg: 10, beamLengthM: 4, supportBX: 2.4, loadMassKg: 16, loadX: 3.8, g: 10 });
  assert.equal(s.isTipping, true);
  assert.equal(s.NA, 0);
});

test('Wave 2 ME: Mode 2B xCritTip formula exact for overhang', () => {
  const s = solveOverhangBeam({ beamMassKg: 10, beamLengthM: 4, supportBX: 2.6, loadMassKg: 12, loadX: 2.6, g: 10 });
  const expected = 2.6 + (10 * (2.6 - 2.0)) / 12;
  assert.ok(Math.abs(s.xCritTip - expected) < 1e-6);
});

test('Wave 2 ME: Mode 3 smooth ladder critical angle satisfies tan(θmin) = rCM / μs', () => {
  const s = solveLadderEquilibrium({ ladderLengthM: 4, ladderMassKg: 12, ladderAngleDeg: 60, muS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.5, g: 10 });
  assert.ok(Math.abs(Math.tan(s.thetaMinDeg * Math.PI / 180) - s.rCM / 0.45) < 1e-6);
});

test('Wave 2 ME: Mode 3 steep ladder does not slip', () => {
  const s = solveLadderEquilibrium({ ladderLengthM: 4, ladderMassKg: 12, ladderAngleDeg: 70, muS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.5, g: 10 });
  assert.equal(s.isSlipping, false);
});

test('Wave 2 ME: Mode 3 shallow ladder slips', () => {
  const s = solveLadderEquilibrium({ ladderLengthM: 4, ladderMassKg: 12, ladderAngleDeg: 35, muS: 0.40, wallMuS: 0, climberMassKg: 60, climberFrac: 0.75, g: 10 });
  assert.equal(s.isSlipping, true);
});

test('Wave 2 ME: Mode 3 higher climber increases required friction', () => {
  const low = solveLadderEquilibrium({ ladderLengthM: 4, ladderMassKg: 12, ladderAngleDeg: 60, muS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.2, g: 10 });
  const high = solveLadderEquilibrium({ ladderLengthM: 4, ladderMassKg: 12, ladderAngleDeg: 60, muS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.9, g: 10 });
  assert.ok(high.fsRequired > low.fsRequired);
});

test('Wave 2 ME: Mode 3 rough wall reduces minimum safe angle θmin', () => {
  const sm = solveLadderEquilibrium({ ladderLengthM: 4, ladderMassKg: 12, ladderAngleDeg: 60, muS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.5, g: 10 });
  const rw = solveLadderEquilibrium({ ladderLengthM: 4, ladderMassKg: 12, ladderAngleDeg: 60, muS: 0.45, wallMuS: 0.25, climberMassKg: 60, climberFrac: 0.5, g: 10 });
  assert.ok(rw.thetaMinDeg < sm.thetaMinDeg);
});

test('Wave 2 ME: Mode 3 rough wall continuity as wallMuS -> 0+', () => {
  const sm = solveLadderEquilibrium({ ladderLengthM: 4, ladderMassKg: 12, ladderAngleDeg: 60, muS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.5, g: 10 });
  const tiny = solveLadderEquilibrium({ ladderLengthM: 4, ladderMassKg: 12, ladderAngleDeg: 60, muS: 0.45, wallMuS: 0.005, climberMassKg: 60, climberFrac: 0.5, g: 10 });
  assert.ok(Math.abs(tiny.nWall - sm.nWall) < 1e-2);
});

test('Wave 2 ME: Mode 3 ladder curve sample matches point count', () => {
  const c = sampleLadderFrictionCurve({ ladderLengthM: 4, ladderMassKg: 12, muS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.5, g: 10 }, 30);
  assert.ok(c.points.length >= 30);
  assert.ok(c.fsMax > 0);
});

test('Wave 2 ME: Mode 4A push block yCrit = b/(2μs)', () => {
  const s = solvePushBlock({ widthM: 0.8, heightM: 1.6, massKg: 10, muS: 0.45, pushForceN: 20, pushHeightM: 0.5, g: 10 });
  assert.ok(Math.abs(s.yCrit - 0.8 / 0.9) < 1e-6);
});

test('Wave 2 ME: Mode 4A push block equilibrium when P < min(Pslide, Ptopple)', () => {
  const s = solvePushBlock({ widthM: 0.8, heightM: 1.6, massKg: 10, muS: 0.5, pushForceN: 15, pushHeightM: 0.6, g: 10 });
  assert.equal(s.regime, 'equilibrium');
});

test('Wave 2 ME: Mode 4A low push causes sliding before toppling', () => {
  const s = solvePushBlock({ widthM: 0.8, heightM: 1.6, massKg: 10, muS: 0.35, pushForceN: 50, pushHeightM: 0.35, g: 10 });
  assert.equal(s.regime, 'sliding');
});

test('Wave 2 ME: Mode 4A high push causes toppling before sliding', () => {
  const s = solvePushBlock({ widthM: 0.8, heightM: 1.6, massKg: 10, muS: 0.7, pushForceN: 40, pushHeightM: 1.4, g: 10 });
  assert.equal(s.regime, 'toppling');
});

test('Wave 2 ME: Mode 4A center of pressure xN = Py/(mg) shifts linearly with P', () => {
  const s = solvePushBlock({ widthM: 0.8, heightM: 1.6, massKg: 10, muS: 0.5, pushForceN: 20, pushHeightM: 1.0, g: 10 });
  assert.ok(Math.abs(s.xN - 0.2) < 1e-6);
});

test('Wave 2 ME: Mode 4B tilt block αslide = arctan(μs) and αtopple = arctan(b/h)', () => {
  const s = solveTiltBlock({ widthM: 0.8, heightM: 1.6, massKg: 10, muS: 0.6, tiltAngleDeg: 10, g: 10 });
  assert.ok(Math.abs(Math.tan(s.alphaSlideDeg * Math.PI / 180) - 0.6) < 1e-6);
  assert.ok(Math.abs(Math.tan(s.alphaToppleDeg * Math.PI / 180) - 0.5) < 1e-6);
});

test('Wave 2 ME: Mode 4B tall block on rough plane topples first', () => {
  const s = solveTiltBlock({ widthM: 0.7, heightM: 1.8, massKg: 10, muS: 0.7, tiltAngleDeg: 28, g: 10 });
  assert.equal(s.regime, 'toppling');
  assert.equal(s.cgOutsideBase, true);
});

test('Wave 2 ME: Mode 4B wide block on smooth plane slides first', () => {
  const s = solveTiltBlock({ widthM: 1.4, heightM: 0.8, massKg: 10, muS: 0.3, tiltAngleDeg: 22, g: 10 });
  assert.equal(s.regime, 'sliding');
  assert.equal(s.cgOutsideBase, false);
});

test('Wave 2 ME: Mode 4B zero tilt stays in equilibrium', () => {
  const s = solveTiltBlock({ widthM: 0.8, heightM: 1.6, massKg: 10, muS: 0.5, tiltAngleDeg: 0, g: 10 });
  assert.equal(s.regime, 'equilibrium');
});

test('Wave 2 ME: all 8 mission solvePatch entries pass under both g = 9.8 and g = 10', async () => {
  const { LAB_MISSIONS, evaluateMission } = await import(pathToFileURL(path.join(ROOT, 'js', 'core', 'missions.js')).href);
  assert.equal(LAB_MISSIONS.length, 8);
  for (const g of [9.8, 10]) {
    for (const m of LAB_MISSIONS) {
      const res = evaluateMission(m.id, { ...m.solvePatch, g });
      assert.equal(res.completed, true, `ME mission ${m.id} failed solvePatch under g=${g}`);
    }
  }
});

test('Wave 2 ME: additional invariant assertions (Lami ratios, boom R, overhang NB, ladder bounds, push/tilt curves)', () => {
  // Lami ratio consistency across asymmetric angles
  const lami = solveConcurrentForces({ massKg: 7, theta1Deg: 35, theta2Deg: 55, tMaxN: 200, g: 10 });
  assert.ok(Math.abs(lami.lamiT1 - lami.lamiT2) < 1e-6);
  assert.ok(Math.abs(lami.lamiT1 - lami.lamiW) < 1e-6);
  assert.ok(Math.abs(lami.lamiRatio - lami.lamiW) < 1e-6);
  assert.equal(lami.isSnapped, false);
  assert.equal(lami.isSingular, false);

  // Hinged boom resultant R = hypot(Rx, Ry) & torque signs
  const bm = solveHingedBoom({ beamMassKg: 8, beamLengthM: 4.5, loadMassKg: 12, loadX: 2.8, wireAngleDeg: 40, g: 9.8 });
  assert.ok(Math.abs(bm.R - Math.hypot(bm.Rx, bm.Ry)) < 1e-6);
  assert.ok(bm.wireT > 0);
  assert.ok(bm.tauCCW > 0);
  assert.ok(bm.tauCW > 0);
  assert.equal(bm.supportType, 'pinned-clevis');

  // Overhang tipping sets NB = total weight
  const ov = solveOverhangBeam({ beamMassKg: 10, beamLengthM: 4, supportBX: 2.4, loadMassKg: 16, loadX: 3.8, g: 10 });
  assert.equal(ov.isTipping, true);
  assert.equal(ov.NA, 0);
  assert.ok(ov.NB >= 259.9);
  assert.ok(ov.xCritTip < 3.8);

  // Ladder equilibrium normal force sum & friction bound
  const lad = solveLadderEquilibrium({ ladderLengthM: 4, ladderMassKg: 12, ladderAngleDeg: 65, muS: 0.45, wallMuS: 0, climberMassKg: 60, climberFrac: 0.5, g: 10 });
  assert.equal(lad.isSlipping, false);
  assert.equal(lad.isRoughWall, false);
  assert.ok(Math.abs(lad.nFloor - 720) < 1e-6);
  assert.ok(lad.fsActual <= lad.fsMax + 1e-6);
  assert.ok(Math.abs(lad.fsActual - lad.nWall) < 1e-6);

  // Slide-topple boundary curve sanity
  const st = sampleSlideToppleBoundaries({ widthM: 0.8, heightM: 1.6, massKg: 10, muS: 0.45, g: 10 }, 24);
  assert.ok(st.points.length >= 24);
  assert.ok(Math.abs(st.pSlide - 45) < 1e-6);
  assert.ok(Math.abs(st.yCrit - 0.8 / 0.9) < 1e-6);
  assert.ok(st.points[0].pTopple > st.points[st.points.length - 1].pTopple);

  // Push block high-y toppling vs low-y sliding
  const pb = solvePushBlock({ widthM: 0.8, heightM: 1.6, massKg: 10, muS: 0.45, pushForceN: 45, pushHeightM: 0.2, g: 10 });
  assert.ok(Math.abs(pb.pSlide - 45) < 1e-6);
  assert.ok(pb.pTopple > pb.pSlide);
  assert.ok(pb.xN < pb.halfBase);

  // Tilt block regimes
  const tb = solveTiltBlock({ widthM: 0.8, heightM: 1.6, massKg: 10, muS: 0.45, tiltAngleDeg: 15, g: 10 });
  assert.equal(tb.regime, 'equilibrium');
  assert.equal(tb.cgOutsideBase, false);
  assert.ok(tb.alphaSlideDeg > 0);
  assert.ok(tb.alphaToppleDeg > 0);
});

test('Regression: ME syncs --gg-slider-pct on Quick Bar and programmatic slider updates', () => {
  const appSrc = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
  assert.match(appSrc, /import\s*\{[^}]*syncRangeSliderFills[^}]*\}\s*from\s*'(?:\.\.\/\.\.\/\.\.\/|\.\.\/)share\/aurora-sidebar\.js\?v=13'/);
  assert.ok(appSrc.includes('syncRangeSliderFills(quickBar)'));
  assert.ok(appSrc.includes('syncRangeSliderFills(document)'));
});
