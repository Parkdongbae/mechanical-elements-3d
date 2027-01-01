// 통나무 톱·실톱: 톱날이 지나간 만큼만 잘리고, 다 잘리면 앞 도막이 떨어진다 (2D: public/game507/js/loads.js)
import * as THREE from 'three';
import { castIron, chrome, paint, steel, wood } from '../../../models/materials';
import { extrude, lathe, mesh, shapeFrom, tubeProfile } from '../../../models/parts/geom';
import { U } from '../kit';
import { live } from '../loadkit';
import type { Ctx, Model, ModelMap, State } from '../types';
import { box, cylX, Flow, PAINT, TAU } from '../util';

type Mode = 'idle' | 'ok' | 'fast' | 'slow' | 'weak' | 'run';
const modeOf = (s: State): Mode => (s.mode !== 'run' ? 'idle' : live(s) ? 'ok' : s.show === 'fast' || s.show === 'slow' || s.show === 'weak' ? s.show : 'run');

/** 나이테 무늬(통나무 마구리) */
function ringTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  x.fillStyle = '#e8c38d';
  x.fillRect(0, 0, 256, 256);
  for (let r = 8; r < 126; r += 9) {
    x.beginPath();
    x.ellipse(126, 130, r, r * 0.96, 0.3, 0, TAU);
    x.strokeStyle = r % 2 ? '#b9824a' : '#c99659';
    x.lineWidth = 2.5;
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function saw(c0: Ctx): Model {
  const Y = 1.875;
  const board = c0.look === 'board'; // 얇은 나무판을 켜는 실톱
  const root = new THREE.Group();
  const g = new THREE.Group();
  g.position.x = 0.5;
  root.add(g);
  const gm = castIron({ color: 0x4d6076 });
  // 좌우 안내 기둥: 톱 막대가 이 안에서만 미끄러진다
  const posts = [0.1, 3.3];
  for (const x of posts) {
    g.add(box(0.16, Y - 0.1, 0.2, gm, x, -Y + (Y - 0.1) / 2, 0), box(0.5, 0.07, 0.5, gm, x, -Y + 0.035, 0));
    const b = lathe(tubeProfile(0.055, 0.13, -0.12, 0.12, 0.012), 28);
    b.rotateZ(Math.PI / 2);
    const o = mesh(b, steel());
    o.position.x = x;
    g.add(o);
  }
  // 톱틀
  const frame = new THREE.Group();
  const fm = paint(PAINT.red);
  frame.add(cylX(0.05, -0.5, 0.65, steel()), cylX(0.05, 2.75, 3.95, steel()));
  const flange = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 24).rotateZ(Math.PI / 2), paint(PAINT.yellow));
  flange.position.x = -0.46;
  frame.add(flange);
  frame.add(box(0.12, 1.3, 0.12, fm, 0.65, 0.52, 0), box(0.12, 1.3, 0.12, fm, 2.75, 0.52, 0), box(2.22, 0.12, 0.12, fm, 1.7, 1.15, 0));
  const teeth: [number, number][] = [[0.68, 0.1], [0.68, -0.06]];
  const nt = 34;
  for (let i = 0; i < nt; i++) { const a = 0.7 + (i * 2.0) / nt; teeth.push([a, -0.03], [a + 1.0 / nt, -0.09]); }
  teeth.push([2.72, -0.03], [2.72, 0.1]);
  frame.add(mesh(extrude(shapeFrom(teeth), 0.022), chrome({ color: 0xdfe6ec, roughness: 0.2 })));
  g.add(frame);
  // 통나무: 앞·뒤 두 도막 + 가운데 톱길(아직 안 잘린 부분만 남는 얇은 원판)
  const R = board ? 0.14 : 0.45; // 나무 높이의 절반
  const gap = 0.045;
  const lx = 1.7;
  const lift = new THREE.Group();
  lift.position.x = lx;
  const bark = wood(0x8a5a34);
  const tex = ringTexture();
  const endMat = (): THREE.MeshStandardMaterial => { const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }); m.userData.ownMap = true; return m; };
  const piece = (z0: number, z1: number): THREE.Group => {
    const p = new THREE.Group();
    if (board) { p.add(box(1.5, 2 * R, z1 - z0, wood(0xe0b67c), 0, 0, (z0 + z1) / 2)); return p; }
    const c = new THREE.CylinderGeometry(R, R, z1 - z0, 40, 1, true);
    c.rotateX(Math.PI / 2);
    c.translate(0, 0, (z0 + z1) / 2);
    p.add(mesh(c, bark));
    const a = mesh(new THREE.CircleGeometry(R, 40), endMat());
    a.position.z = z1;
    const b = mesh(new THREE.CircleGeometry(R, 40), endMat());
    b.rotation.y = Math.PI;
    b.position.z = z0;
    p.add(a, b);
    return p;
  };
  const front = piece(gap / 2, 0.85);
  lift.add(piece(-1.05, -gap / 2), front);
  const kg: THREE.BufferGeometry = board ? new THREE.BoxGeometry(1.492, 2 * R - 0.008, gap) : new THREE.CylinderGeometry(R - 0.004, R - 0.004, gap, 40, 1, false).rotateX(Math.PI / 2);
  const kpos = kg.attributes.position as THREE.BufferAttribute;
  const ky = Float32Array.from({ length: kpos.count }, (_, i) => kpos.getY(i));
  const kerf = mesh(kg, wood(0xe0b67c));
  lift.add(kerf);
  // 통나무를 밀어 올리는 받침
  const vm = paint(PAINT.teal);
  for (const z of [-0.6, 0.45]) {
    if (board) { const o = box(1.3, 0.5, 0.14, vm, 0, -R - 0.26, z); (z > 0 ? front : lift).add(o); continue; }
    const v = new THREE.Shape();
    v.moveTo(-0.5, -0.66); v.lineTo(0.5, -0.66); v.lineTo(0.5, -0.2); v.lineTo(0.02, -0.62); v.lineTo(-0.02, -0.62); v.lineTo(-0.5, -0.2); v.closePath();
    const o = mesh(extrude(v, 0.16, 0.01), vm);
    o.position.z = z;
    (z > 0 ? front : lift).add(o); // 앞 받침은 잘린 도막과 함께 미끄러진다
  }
  const base = board ? R + 0.5 : 0.71;
  lift.add(box(1.3, 0.1, 2.05, steel(), 0, -base, 0.22));
  g.add(lift);
  const screwM = steel();
  const screws = [-0.5, 0.4].map((z) => { const s = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 20), screwM); s.position.set(lx, 0, z); g.add(s); return s; });
  for (const z of [-0.5, 0.4]) { const s = mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.3, 24), gm); s.position.set(lx, -Y + 0.15, z); g.add(s); }
  const dust = new Flow(40, 0xe9c48c);
  g.add(dust.mesh);
  const yStart = -0.09 - R - 0.03;
  const yEnd = -0.09 + R + 0.02;
  let cut = -1;
  const setCut = (p: number): void => {
    if (p === cut) return;
    cut = p;
    const y = yStart + (yEnd - yStart) * p;
    lift.position.y = y;
    const lim = -0.09 - y; // 통나무 좌표에서 톱날 끝 높이
    for (let i = 0; i < kpos.count; i++) kpos.setY(i, Math.min(ky[i]!, lim));
    kpos.needsUpdate = true;
    kerf.visible = lim > -R;
    const t = y - base - 0.05;
    screws.forEach((s) => { const len = t + Y - 0.1; s.scale.y = len; s.position.y = -Y + 0.1 + len / 2; });
  };
  let slid = 0;
  return {
    group: root, floor: Y,
    update(t, s) {
      const f = { t, dt: s.dt, mode: modeOf(s) };
      frame.position.x = s.in * U;
      const p = f.mode === 'ok' ? Math.min(1, Math.max(0, f.t - 0.5) / 6) : f.mode === 'weak' ? Math.min(0.12, f.t * 0.1) : 0;
      setCut(p);
      const done = p >= 1;
      slid = done ? Math.min(1, slid + f.dt * 1.6) : 0;
      const e = slid * slid * (3 - 2 * slid);
      front.position.z = e * 0.5;
      if (f.mode === 'ok' && !done && f.t > 0.5) {
        dust.step(f.dt, 1.5, (u, s, q) => {
          const d = s > 0.5 ? 1 : -1;
          q.set(lx + d * (0.3 + ((s * 7) % 0.2) + u * 0.35), Math.max(-Y + 0.02, -0.1 + u * 0.5 - u * u * 2.6), ((s * 13) % 0.2) - 0.1 + u * (((s * 29) % 1) - 0.3) * 0.5);
          return 0.026;
        });
      } else dust.hide();
    }
  };
}


export default { saw: { build: saw } } satisfies ModelMap;
