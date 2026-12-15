// 한 점의 면 쌓임 보기: 점 pt 에서 법선 f 방향 바깥 2 cm 에서 안쪽으로 광선을 쏘아 맞는 면(거리·메시·재질)을 모두 적는다.
//   node scripts/musk-zfight-probe.mjs <관> '<[[pt],[f]],…>'
import { chromium } from 'playwright';
const [, , hall, json] = process.argv;
const probes = JSON.parse(json);
const BASE = `http://localhost:${process.env.PORT ?? 5274}/`;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
await page.route(/\/@vite\/client(\?.*)?$/, (r) => r.fulfill({ contentType: 'application/javascript', body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}
export function updateStyle(){}
export function removeStyle(){}
export function injectQuery(u){return u}
export class ErrorOverlay extends HTMLElement{}` }));
await page.addInitScript(() => {
  window.__scenes = [];
  window.__THREE_DEVTOOLS__ = new EventTarget();
  window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => e.detail && e.detail.isScene && window.__scenes.push(e.detail));
});
await page.goto(BASE + (hall === 'lobby' ? '#/musk' : `#/musk/${hall}`), { waitUntil: 'domcontentloaded' });
await page.waitForFunction((h) => window.__musk && window.__musk.state().ready && window.__musk.state().hall === h, hall, { timeout: 120000 });
await page.waitForTimeout(2000);
const out = await page.evaluate(async (probes) => {
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n));
  const THREE = await import(url);
  let scene = null, best = -1;
  for (const s of window.__scenes) { let n = 0; s.traverse(() => n++); if (n > best) (best = n), (scene = s); }
  scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverse((o) => o.isMesh && meshes.push(o));
  const sides = new Map();
  for (const o of meshes) for (const m of [].concat(o.material)) if (!sides.has(m)) { sides.set(m, m.side); m.side = 2; }
  const rc = new THREE.Raycaster();
  const res = probes.map(([p, f]) => {
    const P = new THREE.Vector3(...p), F = new THREE.Vector3(...f).normalize();
    rc.set(P.clone().addScaledVector(F, 0.02), F.clone().negate());
    rc.far = 0.05;
    return rc.intersectObjects(meshes, false).map((h) => {
      const m = [].concat(h.object.material)[0];
      const names = []; for (let q = h.object; q && names.length < 3; q = q.parent) if (q.name) names.push(q.name);
      const col = h.face && h.object.geometry.attributes.color ? [0, 1, 2].map((k) => +h.object.geometry.attributes.color.getComponent(h.face.a, k).toFixed(2)).join(',') : '';
      return `${(h.distance * 1000 - 20).toFixed(3)}mm ${names.join('<')} ${h.object.geometry.type} ${m.type} #${m.color?.getHexString()} ${col} ${m.name || ''}`;
    });
  });
  for (const [m, s] of sides) m.side = s;
  return res;
}, probes);
out.forEach((r, i) => console.log('probe', i, JSON.stringify(probes[i]), '\n  ' + r.join('\n  ')));
await browser.close();
