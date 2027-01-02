// 기어 묶음 (2D: public/game507/js/parts/gear.js)
import * as THREE from 'three';
import { circlePts, loft, mesh } from '../../../models/parts/geom';
import { involuteOutline } from '../../../models/parts/gears';
import { bevelGear, meshAngle } from '../../../mm507/kit/gear';
import { B, C, gear, grp, M, type Mat, pin, plate, type P2, screwRod, TAU } from '../kit';
import { transfer } from '../shared';
import type { Ctx, Model, ModelMap } from '../types';

const W = 0.2;

/** 나란히 맞물린 기어 줄. teeth 를 왼쪽부터 */
function train(D: number, teeth: number[], fills: Mat[] = [M.red(), M.brass()]): Model {
  const g = grp();
  const span = teeth.reduce((s, z, i) => s + (i === 0 || i === teeth.length - 1 ? z / 2 : z), 0);
  const m = D / span;
  const xs: number[] = [];
  const gs = teeth.map((N, i) => {
    const x = i === 0 ? 0 : xs[i - 1]! + ((teeth[i - 1]! + N) * m) / 2;
    xs.push(x);
    const q = gear(N, m, fills[i] ?? M.brass(), W);
    q.position.x = x;
    g.add(q);
    return q;
  });
  return {
    group: g, out: [D, 0, 0],
    update(_t, s) {
      let a = -s.in;
      gs[0]!.rotation.z = a;
      for (let i = 1; i < gs.length; i++) { a = meshAngle([xs[i - 1]!, 0], teeth[i - 1]!, a, [xs[i]!, 0], teeth[i]!); gs[i]!.rotation.z = a; }
    }
  };
}

/** 안쪽에 이가 난 고리(0번 이골이 +x) */
function ring(N: number, m: number, rim: number, body: Mat): THREE.Mesh {
  const rp = (N * m) / 2;
  return mesh(loft(circlePts(rp + rim, 72), [involuteOutline(N, rp + m, rp - 1.25 * m, 0)], [{ z: -W / 2, s: 1 }, { z: W / 2, s: 1 }]), body);
}

function bevelWheel(N: number, m: number, body: Mat): THREE.Group {
  const g = bevelGear(N, m, { width: 0.2, spokes: 0, bore: 0.05 });
  g.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh) q.material = body; });
  g.add(C('z', 0.1, 0.2, M.steelD(), 0, 0, -0.1), C('z', 0.03, 0.02, M.yellow(), (N * m) / 2 * 0.66, 0, -0.15));
  return g;
}

/** 랙 막대: 피치선 y=0, 이가 아래로. 이골 하나의 가운데가 x = g0 */
function rackBar(x0: number, x1: number, m: number, g0: number): THREE.Mesh {
  const p = Math.PI * m;
  const r = 1.2 * m;
  const pts: P2[] = [[x0, 0.26], [x0, r]];
  for (let i = Math.ceil((x0 - g0) / p + 0.5); i < (x1 - g0) / p - 0.5; i++) { const c = g0 + (i + 0.5) * p; pts.push([c - p * 0.33, r], [c - p * 0.15, -m * 0.9], [c + p * 0.15, -m * 0.9], [c + p * 0.33, r]); }
  pts.push([x1, r], [x1, 0.26]);
  return plate(pts, W, M.brass(), 0, 0, 0, 0);
}

const RP = 0.5; // 40px/rad
function rackPinion(c: Ctx): Model {
  const g = grp();
  const N = 16;
  const m = (2 * RP) / N;
  const lin = c.inSig.kind === 'lin';
  const dir = (lin ? c.inSig.dir : c.outSig?.dir ?? 1) < 0 ? -1 : 1;
  const px = lin ? 1.6 : 0;
  const py = lin ? -RP : 0;
  const x0 = lin ? 0.12 : dir > 0 ? -1.75 : -0.45;
  const x1 = lin ? (dir > 0 ? 2.1 : 3.1) : dir > 0 ? 0.75 : 1.75;
  const end = lin ? 0 : dir > 0 ? 1.1 : 2.1;
  const pinion = gear(N, m, M.red(), W);
  pinion.position.set(px, py, 0);
  const rack = grp(g, 0, py + RP);
  // kit 의 기어는 +x(0°)에 이골이 온다. 16이면 맨 위(90°)도 이골이므로 랙의 이를 그 자리에 둔다(이골은 반 피치 옆)
  rack.add(rackBar(x0, x1, m, px + (Math.PI * m) / 2));
  rack.add(C('x', 0.045, Math.abs(end - (lin ? x0 : x1)) + 0.1, M.steel(), (end + (lin ? x0 : x1)) / 2, 0.12));
  if (!lin) rack.children[1]!.position.y = 0.12;
  g.add(pinion);
  for (const x of [-0.34, 0.34]) { g.add(C('z', 0.09, 0.28, M.steel(), px + x, py + RP + 0.36, 0)); }
  g.add(B(0.95, 0.12, 0.06, M.iron(), px, py + RP + 0.36, -0.17));
  c.stand(px, py + RP + 0.42, -0.24, 'leg', 0.12);
  // 막대의 높이(.12)를 포트 높이로 삼는다
  if (lin) { for (const q of g.children) q.position.y -= 0.12; }
  return {
    group: g, out: lin ? [px, py - 0.12, 0] : [end, RP + 0.12, 0], back: 0.35,
    update(_t, s) { const x = (lin ? s.in : s.out) * 0.0125; rack.position.x = x; pinion.rotation.z = -x / RP; }
  };
}

const IN = 8; // 간헐 기어: 종동 바퀴 홈 수
function interm(): Model { // 2D 와 같은 도형: 중심 거리 80px, 이 50, 큰 바퀴 42.5
  const u = 0.0125;
  const g = grp();
  const drv = grp(g);
  drv.add(C('z', 35 * u, 0.1, M.red()), C('z', 24 * u, 0.2, M.redD()), C('z', 0.1, 0.28, M.steelD()), plate([[28 * u, -8 * u], [44 * u, -5 * u], [48.5 * u, 0], [44 * u, 5 * u], [28 * u, 8 * u]], 0.16, M.yellow()));
  const wheel = grp(g, 80 * u);
  const pts: P2[] = [];
  for (let i = 0; i < IN; i++) for (const [d, r] of [[0.17, 26], [0.2, 42.5], [TAU / IN - 0.2, 42.5], [TAU / IN - 0.17, 26]] as P2[]) { const a = (i * TAU) / IN + d; pts.push([r * u * Math.cos(a), r * u * Math.sin(a)]); }
  wheel.add(plate(pts, 0.14, M.brass()), C('z', 20 * u, 0.2, M.brassD()), C('z', 0.1, 0.28, M.steelD()), C('z', 0.045, 0.02, M.yellow(), 0, 33 * u, 0.085));
  return { group: g, out: [80 * u, 0, 0], update(_t, s) { drv.rotation.z = -(s.in - Math.PI); wheel.rotation.z = -(s.out + Math.PI); } };
}

export default {
  spur_pair: { build: () => train(1.2, [16, 16]) },
  idler_train: { build: () => train(1.8, [14, 14, 14], [M.red(), M.teal(), M.brass()]) },
  gear_reduce: { build: () => train(1.9, [12, 48]) },
  gear_increase: { build: () => train(1.9, [48, 12]) },
  internal_gear: {
    build(c) {
      const g = grp();
      const m = 0.065;
      const D = m * 8;
      const p = gear(16, m, M.red(), W);
      const r = grp(g, D);
      r.add(ring(32, m, 0.14, M.brass()));
      // 고리의 살은 작은 기어의 허브(z ≤ .14)와 들어오는 축 끝보다 앞(z ≥ .175)에서 돈다. 고리와는 받침 조각으로 잇는다
      for (let i = 0; i < 3; i++) { const q = grp(r); q.rotation.z = (i * TAU) / 3 + 0.5; q.add(B(16 * m + 0.19, 0.13, 0.07, M.brassD(), 8 * m + 0.045, 0, 0.21), B(0.07, 0.13, 0.09, M.brassD(), 16 * m + 0.105, 0, 0.135)); }
      r.add(C('z', 0.15, 0.13, M.steelD(), 0, 0, 0.225), C('z', 0.04, 0.02, M.yellow(), 16 * m + 0.07, 0, W / 2 + 0.01));
      g.add(p);
      // 고리의 축은 작은 기어 앞에서 시작해야 하므로(뒤로 가면 작은 기어를 뚫는다) 받침 기둥을 직접 앞에 세운다
      c.stand(D, 0, 0.38);
      // 안쪽 기어의 이골(+x)에 고리의 이(+x)가 물린다: 같은 쪽으로 반만큼 돈다
      return { group: g, out: [D, 0, 0.46], nose: 0.13, ownShaft: true, update(_t, s) { p.rotation.z = -s.in; r.rotation.z = -s.in / 2; } };
    }
  },
  planetary: {
    build(c) {
      const g = grp();
      const m = 0.05;
      const r = ring(36, m, 0.19, M.blue());
      g.add(r);
      c.stand(0, -1.05, 0, 'leg', 0.3);
      const sun = gear(12, m, M.red(), W);
      const arm = grp(g);
      const planets: THREE.Group[] = [];
      for (let i = 0; i < 3; i++) {
        const t = (i * TAU) / 3;
        const p = gear(12, m, M.brass(), W);
        p.position.set(Math.cos(t) * 12 * m, Math.sin(t) * 12 * m, 0);
        planets.push(p);
        const q = grp(arm);
        q.rotation.z = t;
        q.add(B(12 * m + 0.14, 0.15, 0.05, M.tealD(), 6 * m, 0, 0.16));
        arm.add(p, pin(p.position.x, p.position.y, 0.08, 0.05, 0.3));
      }
      g.add(sun);
      arm.add(C('z', 0.13, 0.1, M.tealD(), 0, 0, 0.18));
      const tr = transfer(g, 1.95, 0.32);
      return {
        group: g, out: [1.95, 0, 0.32],
        update(_t, s) {
          sun.rotation.z = -s.in;
          arm.rotation.z = -s.out;
          for (const p of planets) p.rotation.z = TAU / 24 + s.in - s.out; // 팔에서 본 유성 기어의 자전
          tr(s.out);
        }
      };
    }
  },
  bevel: {
    axisAware: true,
    build(c) {
      const g = grp();
      const N = 16;
      const m = 0.065;
      const R = (N * m) / 2;
      const a = bevelWheel(N, m, M.red());
      const b = bevelWheel(N, m, M.brass());
      const half = Math.PI / N;
      if (c.inSig.axis !== 'v') { // 눕힌 축 → 세운 축: 위에 놓인 바퀴가 세운 축을 돌리고, 청록 벨트가 옆으로 꺼내 준다
        const up = grp(g, 0, R, R);
        up.rotation.x = Math.PI / 2;
        up.add(b);
        const top = R + 0.46;
        g.add(a, C('y', 0.055, 0.75, M.steel(), 0, R + 0.35, R));
        for (const x of [-0.72, 0.72]) { g.add(B(0.1, 0.1, 0.16, M.iron(), x, R + 0.24, R)); c.stand(x, R + 0.24, R, 'leg', 0.12); }
        g.add(B(1.5, 0.1, 0.2, M.iron(), 0, R + 0.24, R));
        const q = grp(g, 0, top, R);
        q.rotation.x = -Math.PI / 2;
        const tr = transfer(q, 2, 0);
        return { group: g, out: [2, top, R], back: 0.32, update(_t, s) { a.rotation.z = -s.in; b.rotation.z = s.in + half; tr(s.out); } };
      }
      const low = grp(g); // 세운 축 → 눕힌 축
      low.rotation.x = -Math.PI / 2;
      low.add(a);
      const f = grp(g, 0, R, R);
      f.rotation.y = Math.PI; // 이가 뒤(꼭짓점)를 본다
      f.add(b);
      return { group: g, out: [0, R, R], back: 0.35, update(_t, s) { a.rotation.z = -s.in; b.rotation.z = s.in + half; } };
    }
  },
  worm: {
    axisAware: true,
    build(c) {
      const g = grp();
      const N = 16;
      const m = 0.08;
      const r = (N * m) / 2;
      const Rw = 0.24;
      const P = Math.PI * m;
      const X = Rw + r;
      const v = c.inSig.axis === 'v';
      const wheel = gear(N, m, M.brass(), 0.24);
      const worm = grp();
      const rod = screwRod(Rw + m * 0.9, P, -P * 3, P * 3, M.red(), 1.9 * m);
      worm.add(rod);
      const put = grp(g, X);
      const spin = grp(put);
      spin.add(wheel);
      if (v) {
        g.add(worm, B(0.3, 0.08, 0.3, M.iron(), 0, P * 3 + 0.1), B(0.3, 0.08, 0.3, M.iron(), 0, -P * 3 - 0.1));
        return { group: g, out: [X, 0, 0], back: P * 3 + 0.1, ownShaft: false, update(_t, s) { worm.rotation.y = -s.in; wheel.rotation.z = Math.PI - s.out; } };
      }
      rod.scale.y = -1; // 왼나사: 앞에서 보아 시계 방향이면 웜기어도 위에서 보아 시계 방향
      const lay = grp(g);
      lay.rotation.x = Math.PI / 2;
      lay.add(worm);
      put.rotation.x = -Math.PI / 2;
      for (const z of [-P * 3 - 0.1, P * 3 + 0.1]) { g.add(B(0.3, 0.3, 0.1, M.iron(), 0, 0, z)); c.stand(0, -0.1, z, 'leg', 0.14); }
      return { group: g, out: [X, 0, 0], back: P * 3 + 0.3, update(_t, s) { worm.rotation.y = -s.in; wheel.rotation.z = Math.PI - s.out; } };
    }
  },
  rack_pinion: { build: rackPinion },
  intermittent_gear: { build: interm }
} satisfies ModelMap;
