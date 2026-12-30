/**
 * Live Analytical Charts Panel (4 charts) for Mechanical Equilibrium 3D Lab
 * Pure Canvas 2D — ZERO roundRect() calls, full numeric X/Y ticks & live marker dots.
 */

import { solveConcurrentForces, sampleSymmetricTensionCurve } from '../core/physics-concurrent.js?v=14';
import { solveHingedBoom, sampleBoomLoadCurve } from '../core/physics-torque-boom.js?v=14';
import { solveLadderEquilibrium, sampleLadderFrictionCurve } from '../core/physics-ladder.js?v=14';
import { solvePushBlock, sampleSlideToppleBoundaries } from '../core/physics-slide-topple.js?v=14';
import { prepChartCanvas, getChartPalette } from '../../share/physics-charts-core.js?v=12';

function drawGridFrame(ctx, w, h, pad, pal, xLabel, yLabel, xTicks = [], yTicks = []) {
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = pal.grid || 'rgba(148,163,184,0.14)';
  ctx.lineWidth = 1;
  yTicks.forEach((tk) => {
    const gy = h - pad.b - tk.frac * ph;
    ctx.beginPath(); ctx.moveTo(pad.l, gy); ctx.lineTo(w - pad.r, gy); ctx.stroke();
  });

  ctx.strokeStyle = pal.axis;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t);
  ctx.lineTo(pad.l, h - pad.b);
  ctx.lineTo(w - pad.r, h - pad.b);
  ctx.stroke();

  ctx.fillStyle = pal.muted;
  ctx.font = '500 9.5px Sarabun, Kanit, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  yTicks.forEach((tk) => {
    ctx.fillText(tk.label, pad.l - 5, h - pad.b - tk.frac * ph);
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  xTicks.forEach((tk) => {
    ctx.fillText(tk.label, pad.l + tk.frac * pw, h - pad.b + 4);
  });
  ctx.font = '600 10px Sarabun, Kanit, sans-serif';
  ctx.textBaseline = 'bottom';
  ctx.fillText(xLabel, pad.l + pw * 0.5, h - 3);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(yLabel, 6, 4);
  return { pw, ph };
}

export function renderLiveCharts(state = {}, isDark = true) {
  const pal = getChartPalette(isDark);

  // Card 1: T(θ) vs Tmax (symmetric θ1 = θ2 = θ)
  const p1 = prepChartCanvas('meChartConcurrent', 40, 40);
  if (p1) {
    const { ctx, w, h } = p1;
    const pad = { l: 48, r: 16, t: 24, b: 36 };
    const curve = sampleSymmetricTensionCurve({ massKg: state.massKg ?? 5, tMaxN: state.tMaxN ?? 150, g: state.g }, 64);
    const yMax = Math.max(curve.tMaxN * 1.45, Math.ceil((curve.mg * 2.2) / 50) * 50);
    const { pw, ph } = drawGridFrame(
      ctx, w, h, pad, pal,
      'มุมเชือก θ (กรณีสมมาตร θ1 = θ2 = θ)', 'T (N)',
      [{ frac: 0, label: '5°' }, { frac: 0.25, label: '25°' }, { frac: 0.5, label: '45°' }, { frac: 0.75, label: '65°' }, { frac: 1, label: '85°' }],
      [{ frac: 0, label: '0' }, { frac: 0.5, label: `${Math.round(yMax * 0.5)}` }, { frac: 1, label: `${Math.round(yMax)}` }]
    );

    // Red snap zone above Tmax
    const yTmax = h - pad.b - Math.min(1, curve.tMaxN / yMax) * ph;
    ctx.fillStyle = isDark ? 'rgba(248,113,113,0.14)' : 'rgba(220,38,38,0.10)';
    ctx.fillRect(pad.l, pad.t, pw, Math.max(0, yTmax - pad.t));
    ctx.save(); ctx.strokeStyle = pal.mg; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(pad.l, yTmax); ctx.lineTo(w - pad.r, yTmax); ctx.stroke(); ctx.restore();
    ctx.fillStyle = pal.mg; ctx.font = '600 9.5px Sarabun, Kanit, sans-serif';
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText(`Tmax = ${curve.tMaxN.toFixed(0)} N`, w - pad.r - 4, yTmax - 3);

    // Curve
    ctx.strokeStyle = isDark ? '#c084fc' : '#6d28d9'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    curve.points.forEach((pt, i) => {
      const px = pad.l + ((pt.thetaDeg - 5) / 80) * pw;
      const py = h - pad.b - Math.min(1, pt.T / yMax) * ph;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // Live dot
    const cur = solveConcurrentForces({ massKg: state.massKg ?? 5, theta1Deg: state.theta1Deg ?? 45, theta2Deg: state.theta2Deg ?? 45, tMaxN: state.tMaxN ?? 150, g: state.g });
    const avgTh = Math.max(5, Math.min(85, (cur.theta1Deg + cur.theta2Deg) * 0.5));
    const maxT = Math.min(yMax, Math.max(cur.t1, cur.t2));
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(pad.l + ((avgTh - 5) / 80) * pw, h - pad.b - (maxT / yMax) * ph, 4.8, 0, Math.PI * 2); ctx.fill();
    if (Math.abs(cur.theta1Deg - cur.theta2Deg) > 1) {
      ctx.fillStyle = pal.muted; ctx.font = '500 8.5px Sarabun, Kanit, sans-serif';
      ctx.textAlign = 'right'; ctx.textBaseline = 'top';
      const lblY = (yTmax - pad.t >= 26) ? pad.t + 4 : yTmax + 6;
      ctx.fillText('(จุด: θเฉลี่ย, max T)', w - pad.r - 6, lblY);
    }
  }

  // Card 2: Boom wire tension T(x) & hinge reaction R(x)
  const p2 = prepChartCanvas('meChartBoom', 40, 40);
  if (p2) {
    const { ctx, w, h } = p2;
    const pad = { l: 48, r: 16, t: 24, b: 36 };
    const params = { beamMassKg: state.beamMassKg ?? 10, beamLengthM: state.beamLengthM ?? 4.0, loadMassKg: state.loadMassKg2 ?? 15, wireAngleDeg: state.wireAngleDeg ?? 37, g: state.g };
    const curve = sampleBoomLoadCurve(params, 40);
    const yMax = Math.ceil((Math.max(40, ...curve.points.map((p) => Math.max(p.wireT, p.R))) * 1.18) / 50) * 50;
    const { pw, ph } = drawGridFrame(
      ctx, w, h, pad, pal,
      'ระยะแขวนมวล x (m)', 'แรง (N)',
      [{ frac: 0, label: '0' }, { frac: 0.5, label: (curve.L * 0.5).toFixed(1) }, { frac: 1, label: curve.L.toFixed(1) }],
      [{ frac: 0, label: '0' }, { frac: 0.5, label: `${Math.round(yMax * 0.5)}` }, { frac: 1, label: `${Math.round(yMax)}` }]
    );

    ctx.strokeStyle = isDark ? '#c084fc' : '#6d28d9'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    curve.points.forEach((pt, i) => {
      const px = pad.l + (pt.x / curve.L) * pw;
      const py = h - pad.b - (pt.wireT / yMax) * ph;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();

    ctx.strokeStyle = pal.es; ctx.lineWidth = 2.1;
    ctx.beginPath();
    curve.points.forEach((pt, i) => {
      const px = pad.l + (pt.x / curve.L) * pw;
      const py = h - pad.b - (pt.R / yMax) * ph;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();

    const cur = solveHingedBoom({ ...params, loadX: state.boomLoadX ?? 2.5 });
    const cx = pad.l + (cur.loadX / curve.L) * pw;
    ctx.fillStyle = isDark ? '#c084fc' : '#6d28d9';
    ctx.beginPath(); ctx.arc(cx, h - pad.b - (cur.wireT / yMax) * ph, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.es;
    ctx.beginPath(); ctx.arc(cx, h - pad.b - (cur.R / yMax) * ph, 4.6, 0, Math.PI * 2); ctx.fill();

    // Direct in-canvas curve legend & scope note
    ctx.font = '600 9px Sarabun, Kanit, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = isDark ? '#c084fc' : '#6d28d9';
    ctx.fillText('— T(x) ลวด', pad.l + 6, pad.t + 2);
    ctx.fillStyle = pal.es;
    ctx.fillText('— R(x) บานพับ', pad.l + 68, pad.t + 2);
    ctx.fillStyle = pal.muted; ctx.textAlign = 'right';
    ctx.fillText('(เฉพาะโหมด 2A)', w - pad.r - 4, pad.t + 2);
  }

  // Card 3: Ladder fs(θ) vs fs,max with θmin dashed line
  const p3 = prepChartCanvas('meChartLadder', 40, 40);
  if (p3) {
    const { ctx, w, h } = p3;
    const pad = { l: 48, r: 16, t: 24, b: 36 };
    const params = { ladderLengthM: state.ladderLengthM ?? 4.0, ladderMassKg: state.ladderMassKg ?? 12, ladderAngleDeg: state.ladderAngleDeg ?? 60, muS: state.ladderMuS ?? 0.45, wallMuS: state.wallMuS ?? 0, climberMassKg: state.climberMassKg ?? 60, climberFrac: state.climberFrac ?? 0.5, g: state.g };
    const curve = sampleLadderFrictionCurve(params, 60);
    const yMax = Math.ceil((Math.max(curve.fsMax * 1.65, 100)) / 50) * 50;
    const { pw, ph } = drawGridFrame(
      ctx, w, h, pad, pal,
      'มุมบันไดกับพื้น θ (องศา)', 'แรงเสียดทาน (N)',
      [{ frac: 0, label: '20°' }, { frac: 0.33, label: '40°' }, { frac: 0.67, label: '60°' }, { frac: 1, label: '80°' }],
      [{ frac: 0, label: '0' }, { frac: 0.5, label: `${Math.round(yMax * 0.5)}` }, { frac: 1, label: `${Math.round(yMax)}` }]
    );

    // Slip zone shading θ < θmin
    if (curve.thetaMinDeg > 20) {
      const xm = pad.l + Math.min(1, (curve.thetaMinDeg - 20) / 60) * pw;
      ctx.fillStyle = isDark ? 'rgba(248,113,113,0.14)' : 'rgba(220,38,38,0.10)';
      ctx.fillRect(pad.l, pad.t, xm - pad.l, ph);
      ctx.save(); ctx.strokeStyle = pal.mg; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(xm, pad.t); ctx.lineTo(xm, h - pad.b); ctx.stroke(); ctx.restore();
      ctx.fillStyle = pal.mg; ctx.font = '600 9.5px Sarabun, Kanit, sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(`θmin = ${curve.thetaMinDeg.toFixed(1)}°`, xm + 4, pad.t + 2);
    }

    const yLim = h - pad.b - Math.min(1, curve.fsMax / yMax) * ph;
    ctx.save(); ctx.strokeStyle = pal.ep; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(pad.l, yLim); ctx.lineTo(w - pad.r, yLim); ctx.stroke(); ctx.restore();
    ctx.fillStyle = pal.ep; ctx.font = '600 9px Sarabun, Kanit, sans-serif';
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText(`fs,max = ${curve.fsMax.toFixed(0)} N${params.wallMuS > 1e-6 ? ' (กำแพงฝืด)' : ''}`, w - pad.r - 4, yLim - 3);

    ctx.strokeStyle = pal.f; ctx.lineWidth = 2.2;
    ctx.beginPath();
    curve.points.forEach((pt, i) => {
      const px = pad.l + ((pt.thetaDeg - 20) / 60) * pw;
      const py = h - pad.b - Math.min(1, pt.fsReq / yMax) * ph;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();

    const cur = solveLadderEquilibrium(params);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(pad.l + ((cur.ladderAngleDeg - 20) / 60) * pw, h - pad.b - Math.min(1, cur.fsRequired / yMax) * ph, 4.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Card 4: Pslide vs Ptopple(y) regime map
  const p4 = prepChartCanvas('meChartSlideTopple', 40, 40);
  if (p4) {
    const { ctx, w, h } = p4;
    const pad = { l: 48, r: 16, t: 24, b: 36 };
    const curve = sampleSlideToppleBoundaries({ widthM: state.blockWidthM ?? 0.8, heightM: state.blockHeightM ?? 1.6, massKg: state.blockMassKg ?? 10, muS: state.blockMuS ?? 0.45, g: state.g }, 48);
    const yMax = Math.ceil((Math.max(curve.pSlide * 2.2, 80)) / 20) * 20;
    const { pw, ph } = drawGridFrame(
      ctx, w, h, pad, pal,
      'ความสูงตำแหน่งผลัก y (m)', 'แรง P (N)',
      [{ frac: 0, label: '0' }, { frac: 0.5, label: (curve.heightM * 0.5).toFixed(1) }, { frac: 1, label: curve.heightM.toFixed(1) }],
      [{ frac: 0, label: '0' }, { frac: 0.5, label: `${Math.round(yMax * 0.5)}` }, { frac: 1, label: `${Math.round(yMax)}` }]
    );

    const ySlide = h - pad.b - Math.min(1, curve.pSlide / yMax) * ph;
    ctx.strokeStyle = pal.f; ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.moveTo(pad.l, ySlide); ctx.lineTo(w - pad.r, ySlide); ctx.stroke();
    ctx.fillStyle = pal.f; ctx.font = '600 9px Sarabun, Kanit, sans-serif';
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText(`Pslide = ${curve.pSlide.toFixed(0)} N`, w - pad.r - 4, ySlide - 3);

    ctx.strokeStyle = pal.es; ctx.lineWidth = 2.2;
    ctx.beginPath();
    curve.points.forEach((pt, i) => {
      const px = pad.l + (pt.y / curve.heightM) * pw;
      const py = h - pad.b - Math.min(1, pt.pTopple / yMax) * ph;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.fillStyle = pal.es; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('Ptopple(y)', pad.l + 6, pad.t + 16);

    // Intersection marker ycrit
    if (curve.yCrit > 0 && curve.yCrit <= curve.heightM) {
      const xc = pad.l + (curve.yCrit / curve.heightM) * pw;
      ctx.fillStyle = pal.ep;
      ctx.beginPath(); ctx.arc(xc, ySlide, 4.4, 0, Math.PI * 2); ctx.fill();
      ctx.font = '600 9px Sarabun, Kanit, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(`ycrit=${curve.yCrit.toFixed(2)}m`, xc, ySlide - 6);
    }

    // Region captions
    ctx.font = '600 9px Sarabun, Kanit, sans-serif';
    ctx.fillStyle = pal.ep; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText('สมดุลอยู่นิ่ง', pad.l + 8, h - pad.b - 6);
    ctx.fillStyle = pal.f; ctx.textBaseline = 'top';
    ctx.fillText('ไถลก่อน', pad.l + 8, pad.t + 4);
    ctx.fillStyle = pal.es; ctx.textAlign = 'right';
    ctx.fillText('ล้มคว่ำก่อน', w - pad.r - 8, pad.t + 4);

    // Live dot
    const cur = solvePushBlock({ widthM: state.blockWidthM ?? 0.8, heightM: state.blockHeightM ?? 1.6, massKg: state.blockMassKg ?? 10, muS: state.blockMuS ?? 0.45, pushForceN: state.pushForceN ?? 25, pushHeightM: state.pushHeightM ?? 0.9, g: state.g });
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(pad.l + (cur.pushHeightM / curve.heightM) * pw, h - pad.b - Math.min(1, cur.pushForceN / yMax) * ph, 4.8, 0, Math.PI * 2);
    ctx.fill();
  }
}
