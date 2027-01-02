// 벨트·체인·축 이음 묶음 (2D: public/game507/js/parts/belt.js)
import * as THREE from 'three';
import { chainLinkGeometry, chainMaterial, ChainPath2D } from '../../../models/parts/chain';
import { circlePts, lathe, loft, merge, mesh, tubeProfile } from '../../../models/parts/geom';
import { Belt, crossedBeltPath, type V2 } from '../../../mm507/kit/belt';
import { B, C, clamp, ease, grp, M, type Mat, sign, spray, strut, T, TAU, tr, V } from '../kit';
import { BT, openBelt, transfer } from '../shared';
import type { Model, ModelMap } from '../types';
import { flatPulley, PAINT } from '../util';

const W = 0.2;

/** 엇걸이: 두 가닥이 반 바퀴씩 꼬이면서 가운데에서 앞뒤로 비켜 지난다 */
function crossBelt(D: number, r: number, width: number): Belt {
  const seg = 22;
  const flat = crossedBeltPath([0, 0], r + BT / 2, [D, 0], r + BT / 2, seg);
  const Z = V(0, 0, 1);
  const pts: THREE.Vector3[] = [];
  const dirs: THREE.Vector3[] = [];
  const strand = (a: V2, b: V2, from: number, bump: number): void => {
    const A = V(a[0], a[1]);
    const E = V(b[0], b[1]);
    const N = V().crossVectors(Z, E.clone().sub(A).normalize());
    for (let i = 0; i <= 26; i++) {
      const u = i / 26;
      const e = u * u * (3 - 2 * u);
      const p = A.clone().lerp(E, u);
      p.z = bump * Math.sin(Math.PI * u);
      pts.push(p);
      dirs.push(Z.clone().multiplyScalar(Math.cos(from + Math.PI * e)).addScaledVector(N, Math.sin(from + Math.PI * e)).normalize());
    }
  };
  strand(flat[0]!, flat[1]!, 0, 0.045);
  for (let i = 2; i < seg + 1; i++) { pts.push(V(flat[i]![0], flat[i]![1])); dirs.push(Z.clone().negate()); }
  strand(flat[seg + 1]!, flat[seg + 2]!, Math.PI, -0.045);
  for (let i = seg + 3; i < flat.length; i++) { pts.push(V(flat[i]![0], flat[i]![1])); dirs.push(Z.clone()); }
  return new Belt(pts, { style: 'flat', width, thickness: BT, marks: 12, widthDirs: dirs });
}

function drive(crossed: boolean): Model {
  const g = grp();
  const D = 2;
  const r = 0.45;
  const a = flatPulley(r, W, PAINT.red);
  const b = flatPulley(r, W, PAINT.teal);
  b.position.x = D;
  const belt = crossed ? crossBelt(D, r, W * 0.72) : openBelt(D, r, r, 0, W * 0.72);
  g.add(a, b, belt.group);
  return { group: g, out: [D, 0, 0], update(_t, s) { a.rotation.z = -s.in; b.rotation.z = -s.out; belt.setOffset(-s.in * (r + BT / 2)); } };
}

/** 체인: 체인 피치가 축간거리에 딱 맞게 잇수를 정한다(16이) */
function chain(): Model {
  const g = grp();
  const D = 2;
  const N = 16;
  const k = 10;
  const P = D / k;
  const r = (N * P) / TAU;
  const path = new ChainPath2D(0, 0, r, D, 0, r);
  const count = N + 2 * k;
  const inner = new THREE.InstancedMesh(chainLinkGeometry(P, true), chainMaterial(), count / 2);
  const outer = new THREE.InstancedMesh(chainLinkGeometry(P, false), chainMaterial(), count / 2);
  for (const im of [inner, outer]) { im.castShadow = true; im.frustumCulled = false; g.add(im); }
  const outline: V2[] = []; // 이 중심(각 0)이 링크 가운데 구멍으로 들어간다
  for (let i = 0; i < N; i++) for (const [rad, f] of [[r - P * 0.33, -0.5], [r - P * 0.27, -0.33], [r, -0.17], [r + P * 0.26, -0.07], [r + P * 0.26, 0.07], [r, 0.17], [r - P * 0.27, 0.33]] as V2[]) { const t = ((i + f) * TAU) / N; outline.push([Math.cos(t) * rad, Math.sin(t) * rad]); }
  const sprocket = (m: Mat): THREE.Group => {
    const q = grp(g);
    const holes = [0, 1, 2, 3, 4].map((i) => circlePts(r * 0.16, 18, Math.cos((i * TAU) / 5) * r * 0.5, Math.sin((i * TAU) / 5) * r * 0.5));
    const t = P * 0.17;
    const hub = lathe(tubeProfile(0.05, r * 0.26, -W / 2, W / 2, 0.01), 28);
    hub.rotateX(Math.PI / 2);
    q.add(mesh(merge([loft(outline, holes, [{ z: -t, s: 1 }, { z: t, s: 1 }]), hub]), m), B(r * 0.3, 0.035, 0.012, M.yellow(), Math.cos(TAU / 10) * r * 0.56, Math.sin(TAU / 10) * r * 0.56, t + 0.004));
    return q;
  };
  const a = sprocket(M.red());
  const b = sprocket(M.teal());
  b.position.x = D;
  const o = new THREE.Object3D();
  return {
    group: g, out: [D, 0, 0],
    update(_t, s) {
      a.rotation.z = b.rotation.z = -s.in;
      for (let i = 0; i < count; i++) { // 경로는 시계 방향으로 늘어난다
        const p = path.pointAt(s.in * r + i * P);
        o.position.set(p.x, p.y, 0);
        o.rotation.z = p.angle;
        o.updateMatrix();
        (i % 2 ? outer : inner).setMatrixAt(i >> 1, o.matrix);
      }
      inner.instanceMatrix.needsUpdate = outer.instanceMatrix.needsUpdate = true;
    }
  };
}

/** 두 갈래 포크(축 z, 끝이 +z 쪽에서 십자를 잡는다) */
function yoke(m: Mat): THREE.Group {
  const q = grp();
  q.add(C('z', 0.13, 0.16, m, 0, 0, -0.36), B(0.16, 0.5, 0.1, m, 0, 0, -0.26), B(0.16, 0.08, 0.34, m, 0, 0.23, -0.08), B(0.16, 0.08, 0.34, m, 0, -0.23, -0.08));
  return q;
}

export default {
  belt_open: { build: () => drive(false) },
  belt_cross: { build: () => drive(true) },
  step_pulley: {
    build() {
      const g = grp();
      const D = 2;
      const r1 = [0.38, 0.5, 0.62];
      const r2 = [0.76, 0.62, 0.5];
      const a = grp(g);
      const b = grp(g, D);
      [0.2, 0, -0.2].forEach((z, i) => { a.add(flatPulley(r1[i]!, W, i ? 0xc9543f : PAINT.red, z)); b.add(flatPulley(r2[i]!, W, i ? 0x2a857b : PAINT.teal, z)); });
      const belt = openBelt(D, r1[0]!, r2[0]!, 0.2, W * 0.72);
      g.add(belt.group);
      return { group: g, out: [D, 0, 0], front: 0.5, back: 0.5, update(_t, s) { a.rotation.z = -s.in; b.rotation.z = -s.out; belt.setOffset(-s.in * (r1[0]! + BT / 2)); } };
    }
  },
  chain_drive: { build: chain },
  friction_wheel: {
    build() {
      const g = grp();
      const r = 0.52;
      const wheel = (m: Mat, x: number): THREE.Group => {
        const q = grp(g, x);
        q.add(T('z', 0.42, r, 0.16, M.rubber()), C('z', 0.43, 0.1, m), C('z', 0.11, 0.24, M.steelD()), B(0.05, 0.1, 0.17, M.yellow(), 0, 0.47));
        for (let i = 0; i < 5; i++) q.add(C('z', 0.07, 0.11, M.iron(), 0.25 * Math.cos((i * TAU) / 5), 0.25 * Math.sin((i * TAU) / 5)));
        return q;
      };
      const a = wheel(M.red(), 0);
      const b = wheel(M.brass(), 2 * r);
      const smoke = spray(14, 0xaab4bd, 0.9, (u, k, p) => { p.set(r + (k - 0.5) * 0.7 * u, 0.15 + 0.8 * u, 0); return 0.1 * u * (1 - u) * 3; }, 0.5);
      g.add(smoke.o);
      return { group: g, out: [2 * r, 0, 0], update(_t, s) { const slip = s.show === 'slip'; a.rotation.z = -s.in; b.rotation.z = slip ? s.in * 0.06 : s.in; smoke.set(s.dt, slip); } };
    }
  },
  universal_joint: {
    build(c) { // 십자(크로스)의 네 끝을 두 포크가 하나씩 잡는다. 굽은 축(bent)이면 앞 포크가 그만큼 기운다
      const g = grp();
      const bent = c.inSig.traits.bent ? BEND : 0;
      const Z = 0.5;
      const tilt = grp(g, 0, 0, Z);
      tilt.rotation.y = bent;
      const a = yoke(M.red());
      tilt.add(a, C('z', 0.055, 0.5, M.steel(), 0, 0, -0.55));
      const hold = grp(g, 0, 0, Z);
      const b = grp(hold);
      const bo = yoke(M.brass());
      bo.rotation.set(0, Math.PI, Math.PI / 2);
      b.add(bo, C('z', 0.055, 0.5, M.steel(), 0, 0, 0.5));
      const p1 = strut(0.05, M.steelD());
      const p2 = strut(0.05, M.steelD());
      const core = B(0.14, 0.14, 0.14, M.steel());
      const x = grp(g, 0, 0, Z);
      x.add(p1.o, p2.o, core);
      const tr2 = transfer(g, 1.5, Z + 0.68);
      const na = V(Math.sin(bent), 0, Math.cos(bent));
      const nb = V(0, 0, 1);
      return {
        group: g, out: [1.5, 0, Z + 0.68], back: 0.1,
        update(_t, s) {
          const t = -s.in;
          a.rotation.z = t;
          const y1 = V(-Math.sin(t), Math.cos(t), 0).applyAxisAngle(V(0, 1, 0), bent); // 입력 포크 구멍 방향
          const y2 = V().crossVectors(y1, nb).normalize(); // 출력 포크 구멍은 y1 과도, 출력축과도 직각
          b.rotation.z = Math.atan2(y2.y, y2.x);
          p1.set(y1.clone().multiplyScalar(-0.27), y1.clone().multiplyScalar(0.27));
          p2.set(y2.clone().multiplyScalar(-0.27), y2.clone().multiplyScalar(0.27));
          core.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y2.clone(), y1.clone(), V().crossVectors(y2, y1)));
          void na;
          tr2(s.in);
        }
      };
    }
  },
  clutch: {
    build(c) {
      const g = grp();
      const Z = 0.5; // 나가는 원판 자리
      const disc = (m: Mat, face: 1 | -1): THREE.Group => {
        const q = grp();
        q.add(C('z', 0.52, 0.1, m), C('z', 0.5, 0.05, M.rubber(), 0, 0, face * 0.06), C('z', 0.15, 0.26, M.steelD(), 0, 0, -face * 0.1));
        for (let i = 0; i < 6; i++) q.add(C('z', 0.055, 0.12, M.iron(), 0.34 * Math.cos((i * TAU) / 6), 0.34 * Math.sin((i * TAU) / 6), 0));
        q.add(B(0.1, 0.1, 0.11, M.yellow(), 0, 0.46));
        return q;
      };
      const a = disc(M.red(), 1);
      const b = disc(M.brass(), -1);
      b.position.z = Z;
      // 갈래 지레: 아래 핀을 받침점으로 앞뒤로 까딱이며 들어오는 원판을 밀고 당긴다
      const LZ = Z - 0.44; // 받침점의 z (원판이 오가는 가운데)
      const lever = grp(g, -0.05, -0.62, LZ);
      lever.add(B(0.07, 1.42, 0.06, M.teal(), -0.6, 0.665), C('x', 0.05, 0.2, M.steelD(), -0.6, 0), C('y', 0.06, 0.16, M.yellow(), -0.6, 1.42), B(0.5, 0.07, 0.06, M.teal(), -0.38, 0.62));
      c.stand(-0.65, -0.675, LZ, 'leg', 0.1);
      const on = sign(tr('이음 → 돌아요'), 1.15, 0.26, '#fffdf7', '#1f7a45');
      const off = sign(tr('끊음 → 멈춰요'), 1.15, 0.26, '#fffdf7', '#c93a2b');
      for (const q of [on, off]) { q.position.set(0.1, 0.86, Z); g.add(q); }
      g.add(a, b);
      const out = transfer(g, 1.75, Z + 0.34);
      return {
        group: g, out: [1.75, 0, Z + 0.34], back: 0.5,
        update(t, s) {
          const k = s.mode === 'run' ? (s.ok ? gain(t) : 1) * ease(t / 0.35) : 0;
          a.position.z = Z - 0.18 - 0.24 * (1 - clamp(k));
          a.rotation.z = -s.in;
          b.rotation.z = -s.out;
          lever.rotation.x = Math.asin(clamp((a.position.z - 0.14 - LZ) / 0.62, -0.5, 0.5));
          on.visible = s.mode === 'run' && s.ok && k > 0.5;
          off.visible = s.mode === 'run' && s.ok && k <= 0.5;
          out(s.out);
        }
      };
    }
  },
  flywheel: {
    build() {
      const g = grp();
      const w = grp(g);
      w.add(T('z', 0.8, 1.05, 0.24, M.steelD()), C('z', 0.2, 0.3, M.brass()), C('z', 0.05, 0.02, M.red(), 0, 0.92, 0.125), C('z', 0.05, 0.02, M.yellow(), 0, -0.92, 0.125));
      for (let i = 0; i < 6; i++) { const q = grp(w); q.rotation.z = (i * TAU) / 6; q.add(B(0.68, 0.12, 0.1, M.steel(), 0.5)); }
      return { group: g, out: [0, 0, 0], update(_t, s) { w.rotation.z = -s.in; } };
    }
  }
} satisfies ModelMap;

/** 굽은 축 레벨에서 동력원이 기울어진 각(sources/motor 와 함께 쓴다) */
export const BEND = 0.5;
/** 2D 클러치 그림과 같은 붙었다 떨어졌다 하는 주기 */
function gain(t: number): number { return (window as unknown as { G507: { kit: { clutchGain(t: number): number } } }).G507.kit.clutchGain(t); }
