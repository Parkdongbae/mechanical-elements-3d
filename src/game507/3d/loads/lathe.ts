// 선반: 나무 끝은 어느 각도에서 봐도 막힌 단면으로 보여야 한다 (2D: public/game507/js/loads2.js)
import * as THREE from 'three';
import { castIron, chrome, darkSteel, paint, steel, wood } from '../../../models/materials';
import { extrude, mesh, shapeFrom } from '../../../models/parts/geom';
import { live } from '../loadkit';
import type { Model, ModelMap, State } from '../types';
import { box, cylZ, Flow, PAINT, TAU } from '../util';

type Mode = 'idle' | 'ok' | 'fast' | 'slow' | 'weak' | 'run';
const modeOf = (s: State): Mode => (s.mode !== 'run' ? 'idle' : live(s) ? 'ok' : s.show === 'fast' || s.show === 'slow' || s.show === 'weak' ? s.show : 'run');

function latheMachine(): Model {
  const Y = 1.875;
  const g = new THREE.Group();
  const body = paint(PAINT.green);
  const z0 = 0.5;
  const zA = 1.08; // 나무 시작
  const zB = 2.85; // 나무 끝
  // 받침 + 침대 레일
  const cab = Y - 0.62;
  const iron = castIron({ color: 0x4d6076 });
  for (const z of [0.86, 3.05]) g.add(box(0.8, cab - 0.14, 0.5, body, 0, -Y + cab / 2 - 0.07, z), box(0.94, 0.08, 0.62, iron, 0, -Y + 0.04, z));
  g.add(box(0.8, 0.16, 3.05, body, 0, -0.7, 2.02));
  const railM = steel();
  for (const x of [-0.28, 0.28]) g.add(box(0.12, 0.1, 3.0, railM, x, -0.57, 2.02));
  // 주축대
  const hs = new THREE.Shape();
  hs.moveTo(-0.38, -0.55); hs.lineTo(0.38, -0.55); hs.lineTo(0.38, 0.1); hs.absarc(0, 0.06, 0.38, 0, Math.PI, false); hs.closePath();
  const hm = mesh(extrude(hs, 0.4, 0.02), body);
  hm.position.z = z0 + 0.2;
  g.add(hm);
  const spin = new THREE.Group();
  spin.add(cylZ(0.24, z0 + 0.42, zA - 0.02, darkSteel(), 36));
  for (let i = 0; i < 3; i++) { const j = box(0.14, 0.09, 0.14, chrome(), 0.17, 0, zA - 0.02); const h = new THREE.Group(); h.rotation.z = (i * TAU) / 3; h.add(j); spin.add(h); }
  // 깎이는 나무: 행마다 반지름을 바꾼다
  const rows = 56;
  const segs = 28;
  const wg = new THREE.CylinderGeometry(1, 1, 1, segs, rows, true);
  const pos = wg.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= segs; j++) {
    c.set(j % 7 < 1 ? 0xa8683a : j % 2 ? 0xd7a468 : 0xcf9959);
    const k = (i * (segs + 1) + j) * 3;
    col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
  }
  wg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const wm = wood(0xffffff);
  wm.vertexColors = true;
  wm.side = THREE.DoubleSide;
  const stock = mesh(wg, wm);
  stock.frustumCulled = false;
  spin.add(stock);
  const capM = wood(0xd7a468);
  capM.side = THREE.DoubleSide; // 어느 쪽에서 봐도 막힌 단면으로 보이게
  const cap = mesh(new THREE.CircleGeometry(1, segs), capM); // 끝 단면: 깎인 반지름에 맞춰 크기를 바꾼다
  cap.position.z = zB;
  spin.add(cap);
  const cap0 = mesh(new THREE.CircleGeometry(1, segs), capM); // 척 쪽 단면
  cap0.position.z = zA;
  spin.add(cap0);
  g.add(spin);
  const R0 = 0.3;
  const shape = (u: number): number => { // 완성 모양: 촛대 같은 곡선(u 0 = 척 쪽)
    if (u < 0.08) return 0.28;
    if (u < 0.13) return 0.17;
    if (u < 0.48) return 0.13 + 0.15 * Math.sin(((u - 0.13) / 0.35) * Math.PI) ** 1.2;
    if (u < 0.55) return 0.13;
    if (u < 0.6) return 0.2;
    if (u < 0.9) return 0.115 + 0.06 * ((u - 0.6) / 0.3) ** 2;
    return 0.24;
  };
  let cut = -1;
  const carve = (p: number): void => {
    if (p === cut) return;
    cut = p;
    for (let i = 0; i <= rows; i++) {
      const u = i / rows;
      const k = Math.min(1, Math.max(0, (u - (1 - p * 1.06)) / 0.05)); // 끝(u=1)에서 척 쪽으로 깎아 간다
      const r = R0 + (shape(u) - R0) * k;
      for (let j = 0; j <= segs; j++) {
        const a = (j / segs) * TAU;
        pos.setXYZ(i * (segs + 1) + j, Math.cos(a) * r, Math.sin(a) * r, zA + (zB - zA) * u);
      }
      if (i === 0) cap0.scale.set(r, r, 1);
      if (i === rows) cap.scale.set(r, r, 1);
    }
    pos.needsUpdate = true;
    wg.computeVertexNormals();
  };
  // 심압대
  const ts = mesh(extrude(shapeFrom([[-0.32, -0.55], [0.32, -0.55], [0.18, 0.16], [-0.18, 0.16]]), 0.34, 0.02), body);
  ts.position.z = zB + 0.42;
  const cone = new THREE.ConeGeometry(0.07, 0.2, 24);
  cone.rotateX(-Math.PI / 2);
  cone.translate(0, 0, zB + 0.1);
  g.add(ts, mesh(cone, chrome()), cylZ(0.07, zB + 0.18, zB + 0.3, steel()), cylZ(0.05, zB + 0.55, zB + 0.72, steel()));
  const wheel = mesh(new THREE.TorusGeometry(0.16, 0.025, 10, 30), chrome());
  wheel.position.z = zB + 0.7;
  const wb = box(0.3, 0.03, 0.03, chrome(), 0, 0, zB + 0.7);
  g.add(wheel, wb);
  // 칼과 이송대(나무가 잘 보이게 뒤쪽인 왼쪽에)
  const tool = new THREE.Group();
  tool.add(box(0.7, 0.1, 0.32, darkSteel(), 0.25, -0.47, 0), box(0.2, 0.36, 0.22, paint(PAINT.yellow), 0.56, -0.24, 0), box(0.34, 0.06, 0.07, steel(), 0.5, -0.03, 0));
  const tip = mesh(new THREE.ConeGeometry(0.045, 0.14, 4).rotateZ(Math.PI / 2), chrome());
  tip.position.set(0.27, -0.03, 0);
  tool.add(tip);
  const carriage = new THREE.Group(); // 좌우를 뒤집어 왼쪽에 둔다
  carriage.scale.x = -1;
  carriage.add(tool);
  g.add(carriage);
  const chips = new Flow(34, 0xeac38a, 1, true);
  const smoke = new Flow(18, 0x4b4b4b, 0.4);
  g.add(chips.mesh, smoke.mesh);
  const burnt = new THREE.Color(0x6b4a35);
  const clean = new THREE.Color(0xffffff);
  return {
    group: g,
    floor: Y, front: 0.5,
    update(t, s) {
      const f = { t, dt: s.dt, mode: modeOf(s) };
      spin.rotation.z = -s.in;
      const active = f.mode !== 'idle';
      const p = f.mode === 'ok' ? Math.min(1, Math.max(0, f.t - 0.5) / 5) : f.mode === 'slow' ? Math.min(0.1, f.t * 0.02) : 0;
      carve(p);
      const u = p > 0 ? Math.max(0.11, 1 - p) : 0.97; // 0.11: 이송대가 주축대(z ≤ 1.1)에 닿지 않는 끝
      const tz = zA + (zB - zA) * u;
      tool.position.z = tz;
      const r = p > 0 ? shape(Math.min(1, u + 0.03)) : R0;
      const target = (p >= 1 ? 0.32 : r - 0.2) + (active ? 0 : 0.14);
      tool.position.x += (target - tool.position.x) * Math.min(1, f.dt * 10 + (f.dt === 0 ? 1 : 0));
      if (f.mode === 'ok' && p > 0 && p < 1) {
        chips.step(f.dt, 1.3, (v, s, q) => {
          q.set(-r - v * (0.4 + s * 0.5), Math.max(-Y + 0.03, 0.05 + v * 1.5 * s - v * v * 2.4), tz + (s - 0.5) * 0.3 * v);
          return 0.035;
        });
      } else chips.hide();
      if (f.mode === 'fast') {
        smoke.step(f.dt, 0.7, (v, s, q) => {
          q.set(0.2 + Math.sin(s * 9 + v * 3) * 0.12 * (1 + v), 0.2 + v * 1.1, tz + (s - 0.5) * 0.3);
          return 0.05 + v * 0.14 * (1 - v * 0.6);
        });
        wm.color.lerpColors(clean, burnt, Math.min(1, f.t / 2.5));
      } else { smoke.hide(); wm.color.copy(clean); }
    }
  };
}


export default { lathe: { build: latheMachine } } satisfies ModelMap;
