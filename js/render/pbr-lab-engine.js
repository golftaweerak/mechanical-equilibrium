/**
 * Mechanical Equilibrium 3D Lab Apparatus Engine
 * Consumes shared offline engine: ../../share/realworld/physics-lab-core.js?v=12
 *   - True 1:1 Retina DPR WebGL2 compositing
 *   - ACESFilmicToneMapping + PCFSoftShadowMap on Matte Slate Bench
 *   - Projected TikZ Stealth vectors via projectVec3D (zero chunky 3D cones)
 *   - 4 lazy-initialized 3D apparatus scenes:
 *       1. Concurrent Forces & Overhead Gantry (Mode 1)
 *       2. Hinged Boom with Wire (2A) & Overhang Supports (2B) — independent THREE.Groups
 *       3. Ladder Leaning Against Wall (Mode 3)
 *       4. Sliding vs Toppling Block — Push (4A) & Tilt Ramp (4B) — independent THREE.Groups
 */

import * as THREE from '../../share/vendor/three.module.min.js';
import { clamp, DEG2RAD } from '../../share/realworld/diorama-core.js?v=12';
import {
  getPhysicsRenderer,
  getPhysicsStudioEnvMap,
  compositeRetinaWebGL,
  createLabStudioLights,
  createLabBenchSurface,
  setBenchTheme,
  makeWoodTexture,
  createBrassMassStack,
  createPinnedClevisHinge3D,
  createKnifeEdgeFulcrum3D,
  createGraduatedBeam3D,
  positionOrbitCamera,
  projectPoint,
  projectVec3D,
  disposeThreeScene,
  registerPhysicsSceneDisposer,
  disposePhysicsLabCore
} from '../../share/realworld/physics-lab-core.js?v=12';

const scenes = {
  concurrent: null,
  torqueBoom: null,
  ladder: null,
  slideTopple: null
};

function placeRodBetween(mesh, p1, p2) {
  const v1 = new THREE.Vector3(p1[0], p1[1], p1[2] || 0);
  const v2 = new THREE.Vector3(p2[0], p2[1], p2[2] || 0);
  const dir = v2.clone().sub(v1);
  const len = Math.max(0.01, dir.length());
  mesh.scale.set(1, len, 1);
  mesh.position.copy(v1.clone().add(v2).multiplyScalar(0.5));
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}

function makeMats(renderer) {
  return {
    alumMat: new THREE.MeshStandardMaterial({ color: 0xc2cddb, metalness: 0.88, roughness: 0.22 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.30 }),
    brassMat: new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.94, roughness: 0.16 }),
    woodMat: new THREE.MeshStandardMaterial({ map: makeWoodTexture(renderer), metalness: 0.08, roughness: 0.62 }),
    wallMat: new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.15, roughness: 0.78 }),
    ropeMat: new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0x4c1d95, emissiveIntensity: 0.12, roughness: 0.45, metalness: 0.22 }),
    wireMat: new THREE.MeshStandardMaterial({ color: 0xa5b4fc, roughness: 0.36, metalness: 0.65 }),
    accentMat: new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.42, roughness: 0.28 }),
    warnMat: new THREE.MeshStandardMaterial({ color: 0xf87171, emissive: 0x7f1d1d, emissiveIntensity: 0.22, roughness: 0.35, metalness: 0.25 }),
    rampMat: new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.35, roughness: 0.58 })
  };
}

// =========================================================================
// SCENE 1: CONCURRENT FORCES & LAMI GANTRY
// =========================================================================
function getConcurrentScene(renderer) {
  if (scenes.concurrent) return scenes.concurrent;
  const scene = new THREE.Scene();
  scene.environment = getPhysicsStudioEnvMap(renderer);
  createLabStudioLights(scene, { shadowSpan: 5.5 });
  const bench = createLabBenchSurface(renderer, { width: 16, depth: 9, y: -1.45 });
  scene.add(bench);
  const camera = new THREE.PerspectiveCamera(35, 1.6, 0.1, 60);
  const m = makeMats(renderer);

  // Overhead gantry frame
  const beamY = 1.95;
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.22, 0.44), m.darkSteel);
  topBeam.position.set(0, beamY + 0.11, 0);
  topBeam.castShadow = true;
  scene.add(topBeam);

  for (const px of [-3.0, 3.0]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, beamY + 1.45, 0.44), m.darkSteel);
    col.position.set(px, (beamY - 1.45) * 0.5, 0);
    col.castShadow = true;
    scene.add(col);
  }

  // Optional left vertical wall anchor post (hidden; ropes anchor directly on z=0 gantry columns)
  const leftWallAnchor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.2, 0.52), m.wallMat);
  leftWallAnchor.position.set(-2.95, 0.45, 0);
  leftWallAnchor.castShadow = true;
  leftWallAnchor.visible = false;
  scene.add(leftWallAnchor);

  const rope1 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 10), m.ropeMat);
  const rope2 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 10), m.ropeMat);
  const hangRope = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 10), m.alumMat);
  const knotRing = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.026, 12, 22), m.brassMat);
  const massGroup = new THREE.Group();
  const massStack = createBrassMassStack(m.brassMat);
  massStack.scale.setScalar(1.35);
  massGroup.add(massStack);

  const anchorL = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 14), m.alumMat);
  const anchorR = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 14), m.alumMat);
  const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.16, 0.48), m.brassMat);
  const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.16, 0.48), m.brassMat);
  collarL.visible = false;
  collarR.visible = false;

  scene.add(rope1, rope2, hangRope, knotRing, massGroup, anchorL, anchorR, collarL, collarR);
  scenes.concurrent = { scene, camera, bench, beamY, postInnerX: 2.89, leftWallAnchor, rope1, rope2, hangRope, knotRing, massGroup, massStack, anchorL, anchorR, collarL, collarR, ropeMat: m.ropeMat, warnMat: m.warnMat };
  return scenes.concurrent;
}

export function renderConcurrentLab3D(ctx, rect, evalData, state, cam, isDark = true) {
  const renderer = getPhysicsRenderer();
  if (!renderer) return { rendered: false, vectors: [], fbdLabels: [], anchors: {} };

  const s = getConcurrentScene(renderer);
  setBenchTheme(s.bench, isDark);
  const sol = evalData.solution;
  const th1 = sol.theta1Deg * DEG2RAD;
  const th2 = sol.theta2Deg * DEG2RAD;

  const knotX = 0;
  const knotY = 0.28;
  const isHoriz1 = sol.theta1Deg <= 2;
  const isHoriz2 = sol.theta2Deg <= 2;
  s.leftWallAnchor.visible = false;

  // Compute ceiling / gantry column anchor points directly on z = 0 frame
  const postInnerX = s.postInnerX;
  const dy = s.beamY - knotY;
  const dx1 = isHoriz1 ? Infinity : dy / Math.max(1e-4, Math.tan(th1));
  const dx2 = isHoriz2 ? Infinity : dy / Math.max(1e-4, Math.tan(th2));
  const onColL = isHoriz1 || sol.theta1Deg < 35 && dx1 >= postInnerX;
  const onColR = isHoriz2 || sol.theta2Deg < 35 && dx2 >= postInnerX;

  const p1 = onColL
    ? [-postInnerX, clamp(knotY + postInnerX * Math.tan(th1), -1.0, s.beamY), 0]
    : [Math.max(-postInnerX, knotX - dx1), s.beamY, 0];
  const p2 = onColR
    ? [postInnerX, clamp(knotY + postInnerX * Math.tan(th2), -1.0, s.beamY), 0]
    : [Math.min(postInnerX, knotX + dx2), s.beamY, 0];

  s.anchorL.position.set(p1[0], p1[1], 0);
  s.anchorR.position.set(p2[0], p2[1], 0);
  s.collarL.visible = onColL;
  s.collarR.visible = onColR;
  if (onColL) s.collarL.position.set(-postInnerX - 0.04, p1[1], 0);
  if (onColR) s.collarR.position.set(postInnerX + 0.04, p2[1], 0);
  s.rope1.material = (sol.snappedRope === 'rope1' || sol.snappedRope === 'both') ? s.warnMat : s.ropeMat;
  s.rope2.material = (sol.snappedRope === 'rope2' || sol.snappedRope === 'both') ? s.warnMat : s.ropeMat;

  const dropOff = sol.isSnapped ? clamp(evalData.dropM, 0, 1.05) : 0;
  const curKnotY = knotY - dropOff;
  s.knotRing.position.set(knotX, curKnotY, 0);

  if (sol.isSnapped) {
    const mid1 = [(p1[0] + knotX) * 0.5 - 0.25, (p1[1] + knotY) * 0.5, 0];
    const mid2 = [(p2[0] + knotX) * 0.5 + 0.25, (p2[1] + knotY) * 0.5, 0];
    placeRodBetween(s.rope1, p1, (sol.snappedRope === 'rope1' || sol.snappedRope === 'both') ? mid1 : [knotX, curKnotY, 0]);
    placeRodBetween(s.rope2, p2, (sol.snappedRope === 'rope2' || sol.snappedRope === 'both') ? mid2 : [knotX, curKnotY, 0]);
  } else {
    placeRodBetween(s.rope1, p1, [knotX, curKnotY, 0]);
    placeRodBetween(s.rope2, p2, [knotX, curKnotY, 0]);
  }

  const sMass = clamp(0.85 + sol.massKg * 0.04, 0.85, 1.55);
  const hangLen = 0.62;
  const massTopY = Math.max(-1.45 + 0.215 * sMass + 0.02, curKnotY - hangLen);
  placeRodBetween(s.hangRope, [knotX, curKnotY, 0], [knotX, massTopY, 0]);
  s.massStack.scale.setScalar(sMass);
  // Top knob of createBrassMassStack sits at local y = 0.215
  s.massGroup.position.set(knotX, massTopY - 0.215 * sMass, 0);

  positionOrbitCamera(s.camera, [0, 0.45, 0], cam, 7.6, rect, 1.72);
  const comp = compositeRetinaWebGL(ctx, renderer, s.scene, s.camera, rect);
  if (comp && comp.rendered === false) return { rendered: false, vectors: [], fbdLabels: [], anchors: {} };

  const layers = state.layers || {};
  const showFbdVecs = Boolean(state.showFBD && layers.showForceVec !== false);
  const vectors = [];
  const fbdLabels = [];
  const origin = [knotX, curKnotY, 0.16];
  const fScale = 1.35 / Math.max(sol.mg, sol.t1, sol.t2, 1);

  if (showFbdVecs) {
    const t1Len = clamp(sol.t1 * fScale, 0.35, 1.65);
    const t2Len = clamp(sol.t2 * fScale, 0.35, 1.65);
    const mgLen = clamp(sol.mg * fScale, 0.42, 1.25);
    const v1 = projectVec3D(s.camera, rect, origin, [-Math.cos(th1), Math.sin(th1), 0], t1Len, { kind: sol.snappedRope === 'rope1' || sol.snappedRope === 'both' ? 'mg' : 't', originDot: true, lineWidth: 2.3 });
    const v2 = projectVec3D(s.camera, rect, origin, [Math.cos(th2), Math.sin(th2), 0], t2Len, { kind: sol.snappedRope === 'rope2' || sol.snappedRope === 'both' ? 'mg' : 't', originDot: true, lineWidth: 2.3 });
    const vW = projectVec3D(s.camera, rect, [knotX, massTopY - 0.20, 0.32], [0, -1, 0], mgLen, { kind: 'mg', originDot: true, lineWidth: 2.2 });
    if (v1) { vectors.push(v1); fbdLabels.push({ text: `T1 = ${sol.t1.toFixed(1)} N`, sx: v1.sx1 - 10, sy: v1.sy1 - 12, kind: 't' }); }
    if (v2) { vectors.push(v2); fbdLabels.push({ text: `T2 = ${sol.t2.toFixed(1)} N`, sx: v2.sx1 + 10, sy: v2.sy1 - 12, kind: 't' }); }
    if (vW) { vectors.push(vW); fbdLabels.push({ text: `mg = ${sol.mg.toFixed(1)} N`, sx: vW.sx1 + 12, sy: vW.sy1, kind: 'mg' }); }
  }

  return {
    rendered: true,
    vectors,
    fbdLabels,
    anchors: {
      knot: projectPoint(s.camera, rect, knotX, curKnotY, 0.2),
      mass: projectPoint(s.camera, rect, knotX, massTopY - 0.56, 0.3)
    }
  };
}

// =========================================================================
// SCENE 2: TORQUE BOOM (2A) & OVERHANG BEAM (2B) — TWO INDEPENDENT GROUPS
// =========================================================================
function getTorqueBoomScene(renderer) {
  if (scenes.torqueBoom) return scenes.torqueBoom;
  const scene = new THREE.Scene();
  scene.environment = getPhysicsStudioEnvMap(renderer);
  createLabStudioLights(scene, { shadowSpan: 6.2 });
  const bench = createLabBenchSurface(renderer, { width: 16, depth: 9, y: -1.35 });
  scene.add(bench);
  const camera = new THREE.PerspectiveCamera(35, 1.6, 0.1, 60);
  const m = makeMats(renderer);

  // Group 2A: Hinged Boom + Tie Wire
  const boomGroup = new THREE.Group();
  const clevisHeight = 0.42;
  const wallFaceX = -2.0 - clevisHeight;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1, 1.6), m.wallMat);
  wall.scale.set(1, 3.6, 1);
  wall.position.set(wallFaceX - 0.225, -1.35 + 1.8, 0);
  wall.castShadow = true;
  wall.receiveShadow = true;
  boomGroup.add(wall);

  const clevis = createPinnedClevisHinge3D(renderer, { height: clevisHeight, baseWidth: 0.52, depth: 0.42, beamDepth: 0.34 });
  clevis.group.rotation.z = -Math.PI * 0.5;
  // Local pin axis is (0, clevisHeight, 0); rotated -90 deg about Z maps it to (+clevisHeight, 0, 0)
  // so placing base at x = xHinge - clevisHeight puts the pin strictly at x = xHinge (-2.0).
  clevis.group.position.set(wallFaceX, -0.35, 0);
  boomGroup.add(clevis.group);

  const boomBeam = createGraduatedBeam3D(renderer, { length: 4.0, height: 0.14, depth: 0.34, maxMeters: 4.0, alumMat: m.alumMat });
  boomBeam.group.position.set(-0.10, -0.35, 0);
  boomGroup.add(boomBeam.group);

  const tieWire = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 1, 10), m.wireMat);
  const wallAnchorBracket = new THREE.Mesh(new THREE.BoxGeometry(clevisHeight + 0.08, 0.12, 0.28), m.darkSteel);
  const boomRope = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 1, 10), m.alumMat);
  const boomLoad = createBrassMassStack(m.brassMat);
  boomLoad.scale.setScalar(1.3);
  boomGroup.add(tieWire, wallAnchorBracket, boomRope, boomLoad);
  scene.add(boomGroup);

  // Group 2B: Overhang Beam on 2 Knife-Edge Fulcrums
  const overhangGroup = new THREE.Group();
  const fulcA = createKnifeEdgeFulcrum3D(renderer, { height: 0.90, baseWidth: 0.56, depth: 0.48 });
  const fulcB = createKnifeEdgeFulcrum3D(renderer, { height: 0.90, baseWidth: 0.56, depth: 0.48 });
  fulcA.group.position.set(-2.0, -1.35, 0);
  fulcB.group.position.set(0.6, -1.35, 0);
  overhangGroup.add(fulcA.group, fulcB.group);

  const overhangPivot = new THREE.Group();
  const overhangBeam = createGraduatedBeam3D(renderer, { length: 4.0, height: 0.14, depth: 0.36, maxMeters: 4.0, alumMat: m.alumMat });
  const overhangLoad = createBrassMassStack(m.brassMat);
  overhangLoad.scale.setScalar(1.25);
  overhangPivot.add(overhangBeam.group, overhangLoad);
  overhangGroup.add(overhangPivot);
  overhangGroup.visible = false;
  scene.add(overhangGroup);

  scenes.torqueBoom = {
    scene, camera, bench,
    boomGroup, wall, wallFaceX, wallAnchorBracket, boomBeam, tieWire, boomRope, boomLoad,
    overhangGroup, fulcA, fulcB, overhangPivot, overhangBeam, overhangLoad
  };
  return scenes.torqueBoom;
}

export function renderTorqueBoomLab3D(ctx, rect, evalData, state, cam, isDark = true) {
  const renderer = getPhysicsRenderer();
  if (!renderer) return { rendered: false, vectors: [], fbdLabels: [], anchors: {} };

  const s = getTorqueBoomScene(renderer);
  setBenchTheme(s.bench, isDark);
  const sol = evalData.solution;
  const is2B = sol.subMode === '2B';
  s.boomGroup.visible = !is2B;
  s.overhangGroup.visible = is2B;

  const vectors = [];
  const fbdLabels = [];
  const layers = state.layers || {};
  const showFbdVecs = Boolean(state.showFBD && layers.showForceVec !== false);

  if (!is2B) {
    const scaleL = 4.0 / Math.max(2, sol.beamLengthM);
    const Lvis = sol.beamLengthM * scaleL;
    const xHinge = -2.0;
    const yBeam = -0.35;
    s.boomBeam.group.scale.set(Lvis / 4.0, 1, 1);
    s.boomBeam.group.position.set(xHinge + Lvis * 0.5, yBeam, 0);

    const xEnd = xHinge + Lvis;
    const phi = sol.wireAngleDeg * DEG2RAD;
    // Exact wire angle up to 75 deg with 0 deg divergence from FBD vector T
    const wallAnchorY = (yBeam + 0.06) + Lvis * Math.tan(phi);
    const reqWallH = Math.max(3.6, (wallAnchorY + 0.55) - (-1.35));
    s.wall.scale.set(1, reqWallH, 1);
    s.wall.position.set(s.wallFaceX - 0.225, -1.35 + reqWallH * 0.5, 0);
    s.wallAnchorBracket.position.set(s.wallFaceX + (xHinge - s.wallFaceX) * 0.5, wallAnchorY, 0);
    placeRodBetween(s.tieWire, [xEnd, yBeam + 0.06, 0], [xHinge, wallAnchorY, 0]);

    const hasLoad = sol.loadMassKg > 0.05;
    const xLoad = xHinge + sol.loadX * scaleL;
    s.boomRope.visible = hasLoad;
    s.boomLoad.visible = hasLoad;
    if (hasLoad) {
      const sLoad = clamp(0.85 + sol.loadMassKg * 0.03, 0.75, 1.5);
      const ropeBotY = yBeam - 0.58;
      placeRodBetween(s.boomRope, [xLoad, yBeam - 0.07, 0], [xLoad, ropeBotY, 0]);
      s.boomLoad.scale.setScalar(sLoad);
      s.boomLoad.position.set(xLoad, ropeBotY - 0.215 * sLoad, 0);
    }

    const camDist = sol.wireAngleDeg > 45 ? 7.8 + Math.min(8.5, (wallAnchorY - 2.4) * 0.9) : 7.8;
    const camTargetY = sol.wireAngleDeg > 45 ? clamp(0.22 + (wallAnchorY - 2.4) * 0.30, 0.22, 3.2) : 0.22;
    positionOrbitCamera(s.camera, [-0.15, camTargetY, 0], cam, camDist, rect, 1.72);
    const comp = compositeRetinaWebGL(ctx, renderer, s.scene, s.camera, rect);
    if (comp && comp.rendered === false) return { rendered: false, vectors: [], fbdLabels: [], anchors: {} };

    if (showFbdVecs) {
      const fScale = 1.45 / Math.max(sol.wireT, sol.R, sol.wLoad, 1);
      const tVec = projectVec3D(s.camera, rect, [xEnd, yBeam + 0.06, 0.18], [-Math.cos(phi), Math.sin(phi), 0], clamp(sol.wireT * fScale, 0.4, 1.55), { kind: 't', originDot: true, lineWidth: 2.3 });
      if (tVec) { vectors.push(tVec); fbdLabels.push({ text: `T = ${sol.wireT.toFixed(0)} N`, sx: tVec.sx1 - 10, sy: tVec.sy1 - 12, kind: 't' }); }
      const rVec = projectVec3D(s.camera, rect, [xHinge, yBeam, 0.24], [sol.Rx / Math.max(1, sol.R), sol.Ry / Math.max(1, sol.R), 0], clamp(sol.R * fScale, 0.4, 1.45), { kind: 'n', originDot: true, lineWidth: 2.2 });
      if (rVec) { vectors.push(rVec); fbdLabels.push({ text: `R = ${sol.R.toFixed(0)} N`, sx: rVec.sx1 + 10, sy: rVec.sy1 - 10, kind: 'n' }); }
      const rxVec = projectVec3D(s.camera, rect, [xHinge, yBeam, 0.24], [1, 0, 0], clamp(sol.Rx * fScale, 0.3, 1.15), { kind: 'n', dashed: true, lineWidth: 1.7 });
      if (rxVec) { vectors.push(rxVec); fbdLabels.push({ text: 'Rx', sx: rxVec.sx1 + 10, sy: rxVec.sy1 + 6, kind: 'n' }); }
      if (Math.abs(sol.Ry) > 0.5) {
        const ryVec = projectVec3D(s.camera, rect, [xHinge, yBeam, 0.24], [0, sol.Ry >= 0 ? 1 : -1, 0], clamp(Math.abs(sol.Ry) * fScale, 0.26, 1.0), { kind: 'n', dashed: true, lineWidth: 1.7 });
        if (ryVec) { vectors.push(ryVec); fbdLabels.push({ text: 'Ry', sx: ryVec.sx1 + 10, sy: ryVec.sy1, kind: 'n' }); }
      }
      if (sol.wLoad > 0.5) {
        const wVec = projectVec3D(s.camera, rect, [xLoad, yBeam - 0.80, 0.26], [0, -1, 0], clamp(sol.wLoad * fScale, 0.35, 1.05), { kind: 'mg', originDot: true, lineWidth: 2.0 });
        if (wVec) { vectors.push(wVec); fbdLabels.push({ text: 'Mg', sx: wVec.sx1 + 12, sy: wVec.sy1, kind: 'mg' }); }
      }
      const midX = xHinge + Lvis * 0.5;
      const wbVec = projectVec3D(s.camera, rect, [midX, yBeam, 0.24], [0, -1, 0], 0.62, { kind: 'mg', originDot: true, lineWidth: 1.9 });
      if (wbVec) { vectors.push(wbVec); fbdLabels.push({ text: 'mคานg', sx: wbVec.sx1 + 10, sy: wbVec.sy1, kind: 'mg' }); }
    }
    return { rendered: true, vectors, fbdLabels, anchors: {} };
  }

  // Submode 2B: Overhang Beam on 2 Supports
  const scaleL = 4.2 / Math.max(2, sol.beamLengthM);
  const Lvis = sol.beamLengthM * scaleL;
  const xA = -2.1;
  const xB = xA + sol.supportBX * scaleL;
  const yApex = -1.35 + 0.90;
  s.fulcA.group.position.set(xA, -1.35, 0);
  s.fulcB.group.position.set(xB, -1.35, 0);

  // Pivot around the bottom contact face (yApex) so the beam never clips fulcrum B when tipping
  const tiltRad = -evalData.tiltDeg * DEG2RAD;
  s.overhangPivot.position.set(xB, yApex, 0);
  s.overhangPivot.rotation.set(0, 0, tiltRad);
  s.overhangBeam.group.scale.set(Lvis / 4.0, 1, 1);
  s.overhangBeam.group.position.set((xA + Lvis * 0.5) - xB, 0.07, 0);
  const relLoadX = (xA + sol.loadX * scaleL) - xB;
  const hasLoad2B = sol.loadMassKg > 0.05;
  s.overhangLoad.visible = hasLoad2B;
  if (hasLoad2B) {
    s.overhangLoad.position.set(relLoadX, 0.14, 0);
    s.overhangLoad.scale.setScalar(clamp(0.8 + sol.loadMassKg * 0.03, 0.75, 1.45));
  }

  positionOrbitCamera(s.camera, [0, -0.35, 0], cam, 7.6, rect, 1.72);
  const comp = compositeRetinaWebGL(ctx, renderer, s.scene, s.camera, rect);
  if (comp && comp.rendered === false) return { rendered: false, vectors: [], fbdLabels: [], anchors: {} };

  if (showFbdVecs) {
    const fScale = 1.2 / Math.max(sol.NB, sol.wBeam + sol.wLoad, 1);
    const rotPivot2B = (lx, ly, lz = 0.25) => [
      xB + lx * Math.cos(tiltRad) - ly * Math.sin(tiltRad),
      yApex + lx * Math.sin(tiltRad) + ly * Math.cos(tiltRad),
      lz
    ];
    if (sol.NA > 0.5) {
      const naV = projectVec3D(s.camera, rect, [xA, yApex, 0.25], [0, 1, 0], clamp(sol.NA * fScale, 0.35, 1.15), { kind: 'n', originDot: true, lineWidth: 2.2 });
      if (naV) { vectors.push(naV); fbdLabels.push({ text: `NA = ${sol.NA.toFixed(0)} N`, sx: naV.sx1, sy: naV.sy1 - 12, kind: 'n' }); }
    }
    const nbV = projectVec3D(s.camera, rect, [xB, yApex, 0.25], [0, 1, 0], clamp(sol.NB * fScale, 0.4, 1.35), { kind: 'n', originDot: true, lineWidth: 2.2 });
    if (nbV) { vectors.push(nbV); fbdLabels.push({ text: `NB = ${sol.NB.toFixed(0)} N`, sx: nbV.sx1, sy: nbV.sy1 - 12, kind: 'n' }); }
    const wbOrg = rotPivot2B((xA + Lvis * 0.5) - xB, 0.07, 0.25);
    const wbV = projectVec3D(s.camera, rect, wbOrg, [0, -1, 0], clamp(sol.wBeam * fScale, 0.32, 0.85), { kind: 'mg', originDot: true, lineWidth: 1.9 });
    if (wbV) { vectors.push(wbV); fbdLabels.push({ text: 'mคานg', sx: wbV.sx1 + 10, sy: wbV.sy1, kind: 'mg' }); }
    if (sol.wLoad > 0.5) {
      const wlOrg = rotPivot2B(relLoadX, 0.14 + 0.16, 0.25);
      const wlV = projectVec3D(s.camera, rect, wlOrg, [0, -1, 0], clamp(sol.wLoad * fScale, 0.32, 0.95), { kind: 'mg', originDot: true, lineWidth: 2.0 });
      if (wlV) { vectors.push(wlV); fbdLabels.push({ text: 'Mg', sx: wlV.sx1 + 10, sy: wlV.sy1, kind: 'mg' }); }
    }
  }
  return { rendered: true, vectors, fbdLabels, anchors: {} };
}

// =========================================================================
// SCENE 3: LADDER STATIC EQUILIBRIUM
// =========================================================================
function getLadderScene(renderer) {
  if (scenes.ladder) return scenes.ladder;
  const scene = new THREE.Scene();
  scene.environment = getPhysicsStudioEnvMap(renderer);
  createLabStudioLights(scene, { shadowSpan: 6.0 });
  const bench = createLabBenchSurface(renderer, { width: 16, depth: 9, y: -1.45 });
  scene.add(bench);
  const camera = new THREE.PerspectiveCamera(35, 1.6, 0.1, 60);
  const m = makeMats(renderer);

  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.4, 2.0), m.wallMat);
  wall.position.set(-2.0, 0.75, 0);
  wall.castShadow = true;
  wall.receiveShadow = true;
  scene.add(wall);

  // Twin-rail wooden ladder with rungs
  const ladderGroup = new THREE.Group();
  const railGeo = new THREE.BoxGeometry(0.08, 3.6, 0.08);
  const railL = new THREE.Mesh(railGeo, m.woodMat);
  railL.position.set(0, 1.8, -0.28);
  railL.castShadow = true;
  const railR = railL.clone();
  railR.position.z = 0.28;
  ladderGroup.add(railL, railR);

  for (let i = 1; i <= 8; i += 1) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 10), m.alumMat);
    rung.rotation.x = Math.PI / 2;
    rung.position.set(0, (i / 9) * 3.6, 0);
    rung.castShadow = true;
    ladderGroup.add(rung);
  }
  scene.add(ladderGroup);

  // Climber figure proxy (cylindrical torso + sphere head)
  const climberGroup = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.46, 16), m.accentMat);
  torso.position.y = 0.26;
  torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), m.brassMat);
  head.position.y = 0.60;
  head.castShadow = true;
  climberGroup.add(torso, head);
  scene.add(climberGroup);

  scenes.ladder = { scene, camera, bench, ladderGroup, climberGroup, wallX: -1.79, floorY: -1.45, ladderVisLen: 3.6 };
  return scenes.ladder;
}

export function renderLadderLab3D(ctx, rect, evalData, state, cam, isDark = true) {
  const renderer = getPhysicsRenderer();
  if (!renderer) return { rendered: false, vectors: [], fbdLabels: [], anchors: {} };

  const s = getLadderScene(renderer);
  setBenchTheme(s.bench, isDark);
  const sol = evalData.solution;
  const th = evalData.thetaNowDeg * DEG2RAD;
  const L = s.ladderVisLen;

  const footX = s.wallX + L * Math.cos(th);
  const topY = s.floorY + L * Math.sin(th);
  s.ladderGroup.position.set(footX, s.floorY, 0);
  // Rotate local +Y toward (-cos th, sin th)
  s.ladderGroup.rotation.set(0, 0, Math.PI * 0.5 - th);

  const cx = footX - L * sol.climberFrac * Math.cos(th);
  const cy = s.floorY + L * sol.climberFrac * Math.sin(th);
  s.climberGroup.visible = sol.climberMassKg > 0.5;
  s.climberGroup.position.set(cx, cy, 0);

  positionOrbitCamera(s.camera, [-0.1, 0.25, 0], cam, 7.6, rect, 1.72);
  const comp = compositeRetinaWebGL(ctx, renderer, s.scene, s.camera, rect);
  if (comp && comp.rendered === false) return { rendered: false, vectors: [], fbdLabels: [], anchors: {} };

  const layers = state.layers || {};
  const showFbdVecs = Boolean(state.showFBD && layers.showForceVec !== false);
  const vectors = [];
  const fbdLabels = [];
  if (showFbdVecs) {
    const fScale = 1.25 / Math.max(sol.WTotal, sol.nWall, 1);
    const nFV = projectVec3D(s.camera, rect, [footX, s.floorY + 0.04, 0.34], [0, 1, 0], clamp(sol.nFloor * fScale, 0.45, 1.2), { kind: 'n', originDot: true, lineWidth: 2.2 });
    const fsV = projectVec3D(s.camera, rect, [footX, s.floorY + 0.04, 0.34], [-1, 0, 0], clamp(sol.fsActual * fScale, 0.3, 1.15), { kind: 'f', originDot: true, lineWidth: 2.2 });
    const nWV = projectVec3D(s.camera, rect, [s.wallX + 0.02, topY, 0.34], [1, 0, 0], clamp(sol.nWall * fScale, 0.3, 1.15), { kind: 'n', originDot: true, lineWidth: 2.2 });
    if (nFV) { vectors.push(nFV); fbdLabels.push({ text: 'Nพื้น', sx: nFV.sx1 + 10, sy: nFV.sy1 - 10, kind: 'n' }); }
    if (fsV) { vectors.push(fsV); fbdLabels.push({ text: `fs = ${sol.fsActual.toFixed(0)} N`, sx: fsV.sx1 - 8, sy: fsV.sy1 - 12, kind: 'f' }); }
    if (nWV) { vectors.push(nWV); fbdLabels.push({ text: 'Nกำแพง', sx: nWV.sx1 + 12, sy: nWV.sy1 - 10, kind: 'n' }); }
    if (sol.isRoughWall && sol.fWall > 0.5) {
      const fwV = projectVec3D(s.camera, rect, [s.wallX + 0.02, topY, 0.34], [0, 1, 0], clamp(sol.fWall * fScale, 0.25, 0.85), { kind: 'f', originDot: true, lineWidth: 2.0 });
      if (fwV) { vectors.push(fwV); fbdLabels.push({ text: 'fw', sx: fwV.sx1 - 12, sy: fwV.sy1, kind: 'f' }); }
    }
    const midX = (footX + s.wallX) * 0.5;
    const midY = (s.floorY + topY) * 0.5;
    const mLV = projectVec3D(s.camera, rect, [midX, midY, 0.34], [0, -1, 0], 0.62, { kind: 'mg', originDot: true, lineWidth: 1.9 });
    if (mLV) { vectors.push(mLV); fbdLabels.push({ text: 'mLg', sx: mLV.sx1 - 10, sy: mLV.sy1, kind: 'mg' }); }
    if (sol.climberMassKg > 0.5) {
      const mPV = projectVec3D(s.camera, rect, [cx, cy + 0.26, 0.34], [0, -1, 0], 0.82, { kind: 'mg', originDot: true, lineWidth: 2.1 });
      if (mPV) { vectors.push(mPV); fbdLabels.push({ text: 'mpg', sx: mPV.sx1 + 12, sy: mPV.sy1, kind: 'mg' }); }
    }
  }
  return { rendered: true, vectors, fbdLabels, anchors: { foot: projectPoint(s.camera, rect, footX, s.floorY, 0.3) } };
}

// =========================================================================
// SCENE 4: SLIDING VS TOPPLING (4A PUSH / 4B TILT) — INDEPENDENT GROUPS
// =========================================================================
function getSlideToppleScene(renderer) {
  if (scenes.slideTopple) return scenes.slideTopple;
  const scene = new THREE.Scene();
  scene.environment = getPhysicsStudioEnvMap(renderer);
  createLabStudioLights(scene, { shadowSpan: 5.8 });
  const bench = createLabBenchSurface(renderer, { width: 16, depth: 9, y: -1.15 });
  scene.add(bench);
  const camera = new THREE.PerspectiveCamera(35, 1.6, 0.1, 60);
  const m = makeMats(renderer);

  // Group 4A: Push block on rough horizontal base
  const pushGroup = new THREE.Group();
  const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.18, 1.8), m.rampMat);
  baseSlab.position.set(0, -1.06, 0);
  baseSlab.receiveShadow = true;
  pushGroup.add(baseSlab);

  const pushPivot = new THREE.Group();
  const pushBlock = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.9), m.woodMat);
  pushBlock.castShadow = true;
  pushBlock.receiveShadow = true;
  const pushCg = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 14), m.warnMat);
  pushPivot.add(pushBlock, pushCg);
  pushGroup.add(pushPivot);
  scene.add(pushGroup);

  // Group 4B: Hinged tilt ramp + steel base bracket + adjustable support prop + block
  const deckThick = 0.12;
  const tiltGroup = new THREE.Group();
  const hingeBracket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.80), m.darkSteel);
  hingeBracket.position.set(-2.2, -1.075, 0);
  hingeBracket.castShadow = true;
  hingeBracket.receiveShadow = true;
  const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.72, 16), m.brassMat);
  hingePin.rotation.x = Math.PI / 2;
  hingePin.position.set(-2.2, -1.02, 0);
  hingePin.castShadow = true;
  const supportProp = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 14), m.alumMat);
  supportProp.castShadow = true;
  const propFoot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.52), m.darkSteel);
  propFoot.receiveShadow = true;
  tiltGroup.add(hingeBracket, hingePin, supportProp, propFoot);

  const rampPivot = new THREE.Group();
  rampPivot.position.set(-2.2, -1.02, 0);
  const rampDeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, deckThick, 1.6), m.rampMat);
  rampDeck.position.set(2.6, -deckThick * 0.5, 0);
  rampDeck.receiveShadow = true;
  const tiltBlockPivot = new THREE.Group();
  const tiltBlock = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.9), m.woodMat);
  tiltBlock.castShadow = true;
  tiltBlock.receiveShadow = true;
  const tiltCg = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 14), m.warnMat);
  tiltBlockPivot.add(tiltBlock, tiltCg);
  rampPivot.add(rampDeck, tiltBlockPivot);
  tiltGroup.add(rampPivot);
  tiltGroup.visible = false;
  scene.add(tiltGroup);

  scenes.slideTopple = {
    scene, camera, bench,
    pushGroup, pushPivot, pushBlock, pushCg,
    tiltGroup, rampPivot, tiltBlockPivot, tiltBlock, tiltCg,
    supportProp, propFoot, deckThick
  };
  return scenes.slideTopple;
}

export function renderSlideToppleLab3D(ctx, rect, evalData, state, cam, isDark = true) {
  const renderer = getPhysicsRenderer();
  if (!renderer) return { rendered: false, vectors: [], fbdLabels: [], anchors: {} };

  const s = getSlideToppleScene(renderer);
  setBenchTheme(s.bench, isDark);
  const sol = evalData.solution;
  const isTilt = sol.subMode === '4B';
  s.pushGroup.visible = !isTilt;
  s.tiltGroup.visible = isTilt;

  const layers = state.layers || {};
  const showFbdVecs = Boolean(state.showFBD && layers.showForceVec !== false);
  const vectors = [];
  const fbdLabels = [];
  const b = sol.widthM;
  const h = sol.heightM;

  if (!isTilt) {
    const floorY = -0.97;
    const baseCx = -0.55 + (sol.regime === 'sliding' ? evalData.slideDistM : 0);
    // Pivot around front bottom right corner (x = baseCx + b/2) when toppling
    const pivX = baseCx + b * 0.5;
    const tipRad = -evalData.tipDeg * DEG2RAD;
    s.pushPivot.position.set(pivX, floorY, 0);
    s.pushPivot.rotation.set(0, 0, tipRad);
    s.pushBlock.scale.set(b, h, 1);
    s.pushBlock.position.set(-b * 0.5, h * 0.5, 0);
    s.pushCg.position.set(-b * 0.5, h * 0.5, 0.46);

    positionOrbitCamera(s.camera, [0, -0.05, 0], cam, 6.8, rect, 1.72);
    const comp = compositeRetinaWebGL(ctx, renderer, s.scene, s.camera, rect);
    if (comp && comp.rendered === false) return { rendered: false, vectors: [], fbdLabels: [], anchors: {} };

    const toWorld4A = (lx, ly, lz = 0.5) => {
      const c = Math.cos(tipRad);
      const sn = Math.sin(tipRad);
      return [pivX + lx * c - ly * sn, floorY + lx * sn + ly * c, lz];
    };

    const fScale = 1.25 / Math.max(sol.mg, sol.pushForceN, 1);
    if (layers.showForceVec !== false && sol.pushForceN > 0.2) {
      const pLen = clamp(sol.pushForceN * fScale, 0.35, 1.25);
      // Arrowhead tip touches block's left face (-b, pushHeightM) rotated with tipDeg
      const pushTip = toWorld4A(-b, sol.pushHeightM, 0.45);
      const pV = projectVec3D(s.camera, rect, [pushTip[0] - pLen, pushTip[1], pushTip[2]], [1, 0, 0], pLen, { kind: 'f', originDot: true, lineWidth: 2.3 });
      if (pV) { vectors.push(pV); fbdLabels.push({ text: `P = ${sol.pushForceN.toFixed(0)} N`, sx: pV.sx0 - 10, sy: pV.sy0 - 12, kind: 'f' }); }
    }
    if (showFbdVecs) {
      const cgW = toWorld4A(-b * 0.5, h * 0.5, 0.5);
      const nOrg = toWorld4A(-b * 0.5 + sol.xN, 0, 0.5);
      const fsOrg = toWorld4A(sol.regime === 'toppling' ? 0 : -b * 0.5, 0.02, 0.5);
      const mgV = projectVec3D(s.camera, rect, cgW, [0, -1, 0], clamp(sol.mg * fScale, 0.5, 1.15), { kind: 'mg', originDot: true, lineWidth: 2.1 });
      const nV = projectVec3D(s.camera, rect, nOrg, [0, 1, 0], clamp(sol.N * fScale, 0.5, 1.15), { kind: 'n', originDot: true, lineWidth: 2.1 });
      const fsV = projectVec3D(s.camera, rect, fsOrg, [-1, 0, 0], clamp(sol.fs * fScale, 0.28, 1.0), { kind: 'f', originDot: true, lineWidth: 2.0 });
      if (mgV) { vectors.push(mgV); fbdLabels.push({ text: 'mg', sx: mgV.sx1 + 10, sy: mgV.sy1, kind: 'mg' }); }
      if (nV) { vectors.push(nV); fbdLabels.push({ text: 'N', sx: nV.sx1 + 10, sy: nV.sy1 - 8, kind: 'n' }); }
      if (fsV && sol.fs > 0.2) { vectors.push(fsV); fbdLabels.push({ text: 'fs', sx: fsV.sx1 - 10, sy: fsV.sy1 + 12, kind: 'f' }); }
    }
    return { rendered: true, vectors, fbdLabels, anchors: {} };
  }

  // Submode 4B: Tilted ramp + block
  const alpha = sol.tiltAngleDeg * DEG2RAD;
  s.rampPivot.rotation.set(0, 0, alpha);
  const bxLocal = 2.8 - (sol.regime === 'sliding' ? evalData.slideDistM : 0);
  const tipRad = evalData.tipDeg * DEG2RAD;
  // Pivot around lower front corner (bxLocal - b/2) when toppling down-slope
  s.tiltBlockPivot.position.set(bxLocal - b * 0.5, 0, 0);
  s.tiltBlockPivot.rotation.set(0, 0, tipRad);
  s.tiltBlock.scale.set(b, h, 1);
  s.tiltBlock.position.set(b * 0.5, h * 0.5, 0);
  s.tiltCg.position.set(b * 0.5, h * 0.5, 0.46);

  // Adjustable vertical support prop seated cleanly between bench (-1.15) and underside (-deckThick/cos(alpha))
  const benchY = -1.15;
  const propLocalX = 3.4;
  const propWx = -2.2 + propLocalX * Math.cos(alpha);
  const propTopY = -1.02 + (propWx + 2.2) * Math.tan(alpha) - s.deckThick / Math.max(0.25, Math.cos(alpha));
  const showProp = propTopY > benchY + 0.04;
  s.supportProp.visible = showProp;
  s.propFoot.visible = showProp;
  if (showProp) {
    placeRodBetween(s.supportProp, [propWx, benchY + 0.02, 0], [propWx, propTopY, 0]);
    s.propFoot.position.set(propWx, benchY + 0.02, 0);
  }

  const camDist = sol.tiltAngleDeg > 40 ? 7.2 + (sol.tiltAngleDeg - 40) * 0.11 : 7.2;
  const camTargetY = sol.tiltAngleDeg > 40 ? 0.35 + (sol.tiltAngleDeg - 40) * 0.032 : 0.35;
  positionOrbitCamera(s.camera, [0.1, camTargetY, 0], cam, camDist, rect, 1.72);
  const comp = compositeRetinaWebGL(ctx, renderer, s.scene, s.camera, rect);
  if (comp && comp.rendered === false) return { rendered: false, vectors: [], fbdLabels: [], anchors: {} };

  const localToWorld = (lx, ly, lz = 0.5) => [
    -2.2 + lx * Math.cos(alpha) - ly * Math.sin(alpha),
    -1.02 + lx * Math.sin(alpha) + ly * Math.cos(alpha),
    lz
  ];
  const tipCornerX = bxLocal - b * 0.5;
  const blockToRamp = (lx, ly) => [
    tipCornerX + lx * Math.cos(tipRad) - ly * Math.sin(tipRad),
    lx * Math.sin(tipRad) + ly * Math.cos(tipRad)
  ];
  if (showFbdVecs) {
    const [cgRx, cgRy] = blockToRamp(b * 0.5, h * 0.5);
    const [nRx, nRy] = blockToRamp(b * 0.5 - sol.xN, 0);
    const [fsRx, fsRy] = blockToRamp(sol.regime === 'toppling' ? 0 : b * 0.5, 0.02);
    const cgW = localToWorld(cgRx, cgRy, 0.52);
    const nOrg = localToWorld(nRx, nRy, 0.52);
    const fsOrg = localToWorld(fsRx, fsRy, 0.52);
    const mgV = projectVec3D(s.camera, rect, cgW, [0, -1, 0], 1.15, { kind: 'mg', originDot: true, lineWidth: 2.2 });
    const nV = projectVec3D(s.camera, rect, nOrg, [-Math.sin(alpha), Math.cos(alpha), 0], 0.95, { kind: 'n', originDot: true, lineWidth: 2.2 });
    const fsV = projectVec3D(s.camera, rect, fsOrg, [Math.cos(alpha), Math.sin(alpha), 0], clamp(0.65 * (sol.fs / Math.max(1, sol.mg)) + 0.25, 0.3, 0.95), { kind: 'f', originDot: true, lineWidth: 2.0 });
    if (mgV) { vectors.push(mgV); fbdLabels.push({ text: 'mg', sx: mgV.sx1 + 12, sy: mgV.sy1, kind: 'mg' }); }
    if (nV) { vectors.push(nV); fbdLabels.push({ text: 'N', sx: nV.sx1 - 10, sy: nV.sy1 - 10, kind: 'n' }); }
    if (fsV && sol.fs > 0.2) { vectors.push(fsV); fbdLabels.push({ text: 'fs', sx: fsV.sx1 + 10, sy: fsV.sy1 - 8, kind: 'f' }); }
  }
  return { rendered: true, vectors, fbdLabels, anchors: {} };
}

export function disposeEquilibriumLab3D() {
  Object.keys(scenes).forEach((k) => {
    if (scenes[k]?.scene) disposeThreeScene(scenes[k].scene);
    scenes[k] = null;
  });
  disposePhysicsLabCore();
}

registerPhysicsSceneDisposer(disposeEquilibriumLab3D);
