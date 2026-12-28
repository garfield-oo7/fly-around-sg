// Deterministic before/after verification suite for every proven flicker root cause.
// With npm run serve running, use node scripts/check/flicker.mjs --mode laptop --engine chromium
import {chromium, webkit} from 'playwright';
import fs from 'node:fs';
import {chromiumOptions} from './browser.mjs';
import path from 'node:path';
import {parseArgs} from 'node:util';

const {values: A} = parseArgs({
  options: {
    mode: {type: 'string', default: 'laptop'},
    engine: {type: 'string', default: 'chromium'},
    out: {type: 'string', default: 'tmp/flicker/suite'},
  },
});

const url = process.env.SG_URL || 'http://localhost:4180';
const phone = A.mode === 'iphone';
const cr = A.engine === 'chromium';
const outDir = path.resolve(A.out);
fs.rmSync(outDir, {recursive: true, force: true});
fs.mkdirSync(outDir, {recursive: true});

const b = cr
  ? await chromium.launch({
      ...chromiumOptions,
      handleSIGTERM: false,
    })
  : await webkit.launch({handleSIGTERM: false});

const c = await b.newContext({
  viewport: phone ? {width: 393, height: 852} : {width: 1280, height: 720},
  deviceScaleFactor: phone ? 3 : 2,
  isMobile: phone,
  hasTouch: phone,
  userAgent: phone
    ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'
    : undefined,
});
const p = await c.newPage();

const cores = +(process.env.CORES || (phone ? 6 : 5));
await p.addInitScript((n) => {
  Object.defineProperty(navigator, 'hardwareConcurrency', {get: () => n});
}, cores);

const errors = [];
p.on('console', (m) => {
  const t = m.text().slice(0, 400);
  if (m.type() === 'error' || (m.type() === 'warning' && /THREE|WebGL|GL_/.test(t))) errors.push(`${m.type()}: ${t}`);
});
p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

// Open at Marina Bay daytime (clean)
await p.goto(`${url}/?clean&at=1.2842,103.8538,0,92&tod=14.4${phone ? '&level=phone' : ''}`, {waitUntil: 'commit', timeout: 60000});
if (phone) {
  const btn = p.getByRole('button', {name: 'Continue anyway', exact: true});
  await btn.waitFor({timeout: 3000}).then(() => btn.tap()).catch(() => {});
}
await p.waitForFunction(() => window.__sg?.ready(), null, {timeout: 120000, polling: 100});
await p.evaluate(() => window.__sg.settle(15000));

const results = {};

// ============================================================================
// TEST 1: Adaptive resolution blank-frame bug (game.ts: adapt() after frame())
// Checks canvas pixels IMMEDIATELY when adapt() finishes (at end of loop tick)
// ============================================================================
results.test1_adaptBlank = await p.evaluate(async () => {
  const G = window.__sg.game;
  const W = 96, H = 54;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d', {willReadFrequently: true});

  const lumaOf = () => {
    ctx.drawImage(G.canvas, 0, 0, W, H);
    const d = ctx.getImageData(0, 0, W, H).data;
    let sum = 0, dark = 0;
    for (let i = 0; i < d.length; i += 4) {
      const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      sum += y;
      if (y < 4) dark++;
    }
    return {luma: +(sum / (W * H)).toFixed(2), darkPct: +((dark / (W * H)) * 100).toFixed(2)};
  };

  // Observe whether adapt() runs BEFORE or AFTER frame() in the same tick, and canvas luma at end of tick
  const events = [];
  let frameRanThisTick = false;
  let adaptResizedThisTick = false;
  const origFrame = G.frame.bind(G);
  const origAdapt = G.adapt.bind(G);
  let forced = 0;

  G.frame = function(dt) {
    origFrame(dt);
    frameRanThisTick = true;
    // Schedule microtask to read canvas at end of Game.loop callback (same tick, right before compositor!)
    queueMicrotask(() => {
      if (adaptResizedThisTick) {
        events.push({
          when: 'end-of-tick-after-adapt',
          dpr: window.__sg.stats().dpr,
          canvasW: G.canvas.width,
          ...lumaOf(),
        });
      }
      frameRanThisTick = false;
      adaptResizedThisTick = false;
    });
  };

  G.adapt = function() {
    const beforeW = G.canvas.width;
    const beforeDpr = window.__sg.stats().dpr;
    if (forced < 2 && G.region?.idle) {
      G.frames = Array(60).fill(42);
      G.slow = 2;
      forced++;
    }
    const r = origAdapt();
    const afterW = G.canvas.width;
    const afterDpr = window.__sg.stats().dpr;
    if (afterW !== beforeW || afterDpr !== beforeDpr) {
      adaptResizedThisTick = true;
      events.push({
        when: frameRanThisTick ? 'AFTER-frame-resized' : 'BEFORE-frame-resized',
        beforeDpr,
        afterDpr,
        beforeW,
        afterW,
        ...lumaOf(),
      });
    }
    return r;
  };

  G.looked = performance.now() - 2400;
  await new Promise((r) => setTimeout(r, 3200));
  G.frame = origFrame;
  G.adapt = origAdapt;

  const blankEndOfTick = events.filter((e) => e.when === 'end-of-tick-after-adapt' && e.darkPct > 90).length;
  const resizedAfterFrame = events.filter((e) => e.when === 'AFTER-frame-resized').length;
  return {events, blankEndOfTick, resizedAfterFrame};
});

// ============================================================================
// TEST 2: Live-clock night moonlight 1-frame 2x-4.8x flash every 2s (env.ts)
// ============================================================================
results.test2_moonFlash = await p.evaluate(async () => {
  const G = window.__sg.game;
  const E = G.env;
  if (!G.fly.on) G.toggleFly();
  const [mx, mz] = window.__sg.latlon(1.2842, 103.8538);
  G.fly.pos.set(mx, 180, mz);
  G.fly.yaw = 1.6;
  G.fly.pitch = 0.25;

  const origNow = E.now.bind(E);
  E.day = Math.floor(Date.parse('2026-12-25T00:00:00Z') / 864e5);
  E.now = function() {
    E.hour = 22.0;
    E.apply(false);
  };
  E.live = true;
  E.now();
  E.beat = 0.2;

  const seq = [];
  const origFrame = G.frame.bind(G);
  let capture = true;
  G.frame = function(dt) {
    origFrame(dt);
    if (!capture) return;
    seq.push(+E.sun.intensity.toFixed(5));
  };

  await new Promise((r) => setTimeout(r, 2600));
  capture = false;
  G.frame = origFrame;
  E.now = origNow;
  E.live = false;

  const minSun = Math.min(...seq);
  const maxSun = Math.max(...seq);
  return {
    frames: seq.length,
    minSun,
    maxSun,
    sunRatio: minSun > 0 ? +(maxSun / minSun).toFixed(2) : 0,
    sunSpikeFrames: seq.filter((v) => v > minSun * 1.25).length,
  };
});

// ============================================================================
// TEST 3: TAA jitter wobble + Shadow texel crawl (at Chinatown — zero water!)
// ============================================================================
results.test3_taaAndShadow = await p.evaluate(async () => {
  const G = window.__sg.game;
  const E = G.env;
  window.__sg.time(14.4);
  const [cx, cz] = window.__sg.latlon(1.2828, 103.8454);
  await window.__sg.go(cx, cz, 5.2, 0);
  await window.__sg.settle(8000);

  const W = 240, H = 150;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d', {willReadFrequently: true});

  const shadow = E.sun.shadow;
  const texelShifts = [];
  const staticDiffs = [];
  let prevImg = null;
  let prevSnap = null;

  for (let i = 0; i < 20; i++) await new Promise((r) => requestAnimationFrame(r));

  for (let f = 0; f < 32; f++) {
    await new Promise((r) => requestAnimationFrame(r));
    ctx.drawImage(G.canvas, 0, 0, W, H);
    const img = new Uint8ClampedArray(ctx.getImageData(0, 0, W, H).data);
    if (prevImg) {
      let sum = 0, over8 = 0;
      const n = W * H;
      for (let i = 0; i < img.length; i += 4) {
        const d = (Math.abs(img[i] - prevImg[i]) + Math.abs(img[i + 1] - prevImg[i + 1]) + Math.abs(img[i + 2] - prevImg[i + 2])) / 3;
        sum += d;
        if (d > 8) over8++;
      }
      staticDiffs.push({mean: +(sum / n).toFixed(3), pctOver8: +((over8 / n) * 100).toFixed(3)});
    }
    prevImg = img;

    // Project camera world position into cascade 0 shadow space and compute texel grid phase!
    const sc = shadow._cameras?.[0];
    if (sc) {
      const texelSize = (sc.right - sc.left) / shadow.mapSize.x;
      const pLight = G.cam.position.clone().applyMatrix4(sc.matrixWorldInverse);
      const u = (pLight.x - sc.left) / texelSize;
      const v = (pLight.y - sc.bottom) / texelSize;
      const fx = u - Math.floor(u);
      const fy = v - Math.floor(v);
      if (prevSnap) {
        let dx = Math.abs(fx - prevSnap[0]); if (dx > 0.5) dx = 1 - dx;
        let dy = Math.abs(fy - prevSnap[1]); if (dy > 0.5) dy = 1 - dy;
        texelShifts.push(+Math.hypot(dx, dy).toFixed(4));
      }
      prevSnap = [fx, fy];
    }
  }

  return {
    staticMeanDiff: +(staticDiffs.reduce((a, b) => a + b.mean, 0) / Math.max(1, staticDiffs.length)).toFixed(3),
    staticMaxPctOver8: staticDiffs.length ? Math.max(...staticDiffs.map((d) => d.pctOver8)) : 0,
    shadowMeanTexelShift: +(texelShifts.reduce((a, b) => a + b, 0) / Math.max(1, texelShifts.length)).toFixed(4),
    shadowMaxTexelShift: texelShifts.length ? Math.max(...texelShifts) : 0,
    shadowShiftingFrames: texelShifts.filter((s) => s > 0.01).length,
    shadowTotalSamples: texelShifts.length,
    reversedDepthBuffer: !!G.r.capabilities.reversedDepthBuffer,
  };
});

// ============================================================================
// TEST 4: Water reflection abrupt pop across 160m shore boundary + 480m shadow pop
// ============================================================================
results.test4_waterAndShadowCut = await p.evaluate(async () => {
  const G = window.__sg.game;
  const R = G.region;
  const E = G.env;
  if (!G.fly.on) G.toggleFly();
  const [sx, sz] = window.__sg.latlon(1.2842, 103.8548);
  // Fly westward inland from Marina Bay water across the 160m shore cutoff at 60m altitude
  G.fly.pos.set(sx, 60, sz);
  G.fly.yaw = 4.71; // west
  G.fly.pitch = 0.0;

  let maxHasRJump = 0, hasRJumpCount = 0;
  let prevHasR = R.water.mat.uniforms.hasR.value;
  const hasRTrace = [];

  const origFrame = G.frame.bind(G);
  let active = true;
  G.frame = function(dt) {
    G.fly.pitch = 0.0;
    origFrame(dt);
    if (!active) return;
    const h = R.water.mat.uniforms.hasR.value;
    const j = Math.abs(h - prevHasR);
    if (j > maxHasRJump) maxHasRJump = +j.toFixed(3);
    if (j > 0.2) {
      hasRJumpCount++;
      hasRTrace.push({from: +prevHasR.toFixed(3), to: +h.toFixed(3)});
    }
    prevHasR = h;
  };

  if (G.input.stick) G.input.stick = {x: 0, y: -1};
  G.input.keys.add('KeyW');
  G.input.keys.add('ShiftLeft');
  await new Promise((r) => setTimeout(r, 4500));
  G.input.clear();
  active = false;
  G.frame = origFrame;

  // Also test 480m shadow intensity step
  const shSteps = [];
  for (const alt of [410, 440, 460, 479, 481]) {
    G.fly.pos.set(sx, alt, sz);
    G.cam.position.set(sx, alt, sz);
    E.update(0.016, G.cam);
    shSteps.push({alt, intensity: +E.sun.shadow.intensity.toFixed(3)});
  }

  return {maxHasRJump, hasRJumpCount, hasRTrace, shadowAltitudeSteps: shSteps};
});

results.errors = errors;
results.config = {mode: A.mode, engine: A.engine};
fs.writeFileSync(path.join(outDir, 'suite.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
await b.close();
