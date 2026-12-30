importScripts('./share/sw-core.js');

const CACHE_PREFIX = 'mechanical-equilibrium-';
const CACHE_NAME = 'mechanical-equilibrium-v12';

self.GGieSwCore.initLabServiceWorker({
  cachePrefix: CACHE_PREFIX,
  cacheName: CACHE_NAME,
  shareBase: './share/',
  labUrls: [
    './',
    './index.html',
    './manifest.webmanifest',
    './styles/main.css',
    './assets/icon.svg',
    './js/core/math-render.js',
    './js/core/physics-concurrent.js',
    './js/core/physics-torque-boom.js',
    './js/core/physics-ladder.js',
    './js/core/physics-slide-topple.js',
    './js/core/scenarios.js',
    './js/core/missions.js',
    './js/render/pbr-lab-engine.js',
    './js/render/mode1-concurrent.js',
    './js/render/mode2-torque-boom.js',
    './js/render/mode3-ladder.js',
    './js/render/mode4-slide-topple.js',
    './js/render/diagram-2d.js',
    './js/render/mini-chart.js',
    './js/render/charts.js',
    './js/app.js'
  ]
});
