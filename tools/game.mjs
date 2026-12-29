// Opens the game in a headless browser with its clock stopped, so that tools can step it and take pictures.
// Tools only talk to the game through window.__game (see the end of src/main.js).
// Environment: CHROME_PATH (use this browser instead of Playwright's), W and H (window size).
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import { serve, typeOf, ROOT } from './serve.mjs';

const CDN = 'https://cdn.jsdelivr.net/npm/';

export async function openGame({ tier = 'medium', time = 'midday', width, height } = {}) {
  const server = await serve();
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({
    viewport: { width: width || Number(process.env.W) || 1280, height: height || Number(process.env.H) || 720 },
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.stack || String(e)));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  // three.js and the fonts come from node_modules here, so tests do not depend on the network
  await page.route(CDN + '**', route => {
    const name = route
      .request()
      .url()
      .slice(CDN.length)
      .split('?')[0]
      .replace(/^((?:@[^/]+\/)?[^/@]+)@[^/]+/, '$1');
    const file = path.join(ROOT, 'node_modules', name);
    if (!fs.existsSync(file)) return route.continue();
    return route.fulfill({
      body: fs.readFileSync(file),
      contentType: typeOf(file),
      headers: { 'access-control-allow-origin': '*' },
    });
  });
  await page.addInitScript(() => {
    window.__hold = true; // main.js leaves its own animation loop idle while this is set
  });
  await page.goto(`http://localhost:${server.address().port}/index.html`);
  await page.waitForFunction('window.__game?.all', null, { timeout: 300000 });
  await page.evaluate(
    ([a, b]) => {
      __game.set(a, b);
      window.__clock = 1;
      document.querySelector('#splash')?.remove();
      // [east, north] metres, the way layout.js writes them, to world x and z
      window.__drive = async (vehicle, points, { speed = 4, limit = 60, traffic = false } = {}) => {
        const g = __game;
        g.select(vehicle);
        await g.start(true);
        if (!traffic) g.traffic().list.forEach(t => (t.g.visible = false));
        const P = points.map(([e, n]) => [e, -n]);
        g.p.place(P[0][0], P[0][1], Math.atan2(P[1][0] - P[0][0], P[1][1] - P[0][1]));
        let k = 1,
          t = 0;
        for (; t < limit && k < P.length; t += 1 / 60) {
          const dx = P[k][0] - g.p.x,
            dz = P[k][1] - g.p.z;
          if (Math.hypot(dx, dz) < 1.6) {
            k++;
            continue;
          }
          let turn = Math.atan2(dx, dz) - g.p.h;
          turn = Math.atan2(Math.sin(turn), Math.cos(turn));
          Object.assign(g.key, { left: turn > 0.05 ? 1 : 0, right: turn < -0.05 ? 1 : 0, gas: g.p.v < speed ? 1 : 0 });
          g.step(1 / 60, (window.__clock += 1 / 60));
        }
        return { arrived: k === P.length, bumps: g.p.bumps, seconds: Math.round(t), at: [g.p.x, -g.p.z] };
      };
    },
    [tier, time],
  );
  return {
    page,
    errors,
    /** Picture from a camera at [east, north, height] looking at another such point. */
    async look(from, to, file, { menu = false } = {}) {
      await page.evaluate(
        ([a, b, m]) => {
          const g = __game;
          document.querySelector('#menu').style.display = m ? '' : 'none';
          g.camera.clearViewOffset?.();
          g.camera.position.set(a[0], a[2], -a[1]);
          g.camera.lookAt(b[0], b[2], -b[1]);
          g.camera.updateMatrixWorld();
          g.cullNow();
          g.fx.first = true;
          g.draw(1 / 60, window.__clock);
          g.draw(1 / 60, window.__clock);
        },
        [from, to, menu],
      );
      await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
      return page.evaluate(() => ({ drawCalls: __game.info.calls, triangles: __game.info.triangles }));
    },
    drive: (vehicle, points, options) =>
      page.evaluate(([v, p, o]) => window.__drive(v, p, o), [vehicle, points, options]),
    async close() {
      await browser.close();
      server.close();
    },
  };
}

export const VEHICLES = ['tuktuk', 'hatch', 'sport', 'cub', 'city'];
