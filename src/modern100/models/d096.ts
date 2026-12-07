// 096 오르골 — 손잡이로 감은 태엽이 원통을 돌리고, 원통의 핀이 길이가 다른 쇠 빗살을 들어 올렸다 놓는다. 기어와 벌레 기어를 거친 공기 날개가 원통이 너무 빨라지지 않게 한다.
// 설계표 docs/modern100-sheets/096.md · 식은 kit/k096.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 15 초).
// 좌표: 축은 세계 +x. 각 θ 는 (y, z) = (r cos θ, r sin θ)(three 의 rotation.x 와 같다). `drive` 그룹은 quaternion (.5,.5,.5,.5)라
// 로컬 (X, Y, Z) = 세계 (y, z, x) — 로컬 rotation.z = 세계 +x 둘레 회전.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag, wormScrew, wormWheel } from '../../mm507/kit';
import { brass, darkSteel, glow, paint, plastic, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { circlePath, circlePts, extrude, loft, lathe, merge, mesh, shapeFrom, tubeProfile, annularSector } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k096';
import { mdPluck } from '../sound';
import { boxGeo, boxMesh, cylGeo, named, permuteXYZtoYZX, permuteXYZtoZXY } from '../kit/k001b';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const HAND = 0x7a4fd0;
const FORCE = 0xe03a2e;
const GREEN = 0x2fae5a;
const CUT = 0xf2c79b;
const ORANGE_HI = 0xff9d45;
const BLUEGRAY = 0x6d8495;
/** 빗살의 실제 음(도 = 1초에 523.25번 떨림) */
const NOTE_HZ = K.RATIO.map((r) => 523.25 * r);

// 원통 중심
const DCY = 0.95;
const DCZ = 0.35;
// 태엽통 중심
const BCY = 0.95;
const BCZ = -0.73;
const BODY_A = 0.48; // 태엽통 바깥 반지름

const Q = new THREE.Quaternion(0.5, 0.5, 0.5, 0.5);

// ───────────── 휘는 살(직육면체, 길이 방향 50칸) ─────────────
interface Beam {
  geo: THREE.BufferGeometry;
  set(w: number): void;
}
/** frame(xi, a, b, dy): xi = 길이 방향(0 고정 끝 ~ 1 안쪽 끝), a = ±1 폭 쪽, b = 0 밑 / 1 윗면, dy = 그 자리의 들림 */
function makeBeam(frame: (xi: number, a: number, b: number, dy: number) => [number, number, number], stubXi: number): Beam {
  const XI: number[] = [stubXi];
  for (let k = 0; k <= 48; k++) XI.push(k / 48);
  const N = XI.length;
  const refs: number[] = [];
  const quads: number[][] = [];
  const addV = (si: number, a: number, b: number): number => {
    refs.push(si, a, b);
    return refs.length / 3 - 1;
  };
  const strip = (p0: [number, number], p1: [number, number]): void => {
    const ids: [number, number][] = [];
    for (let s = 0; s < N; s++) ids.push([addV(s, p0[0], p0[1]), addV(s, p1[0], p1[1])]);
    for (let s = 0; s < N - 1; s++) quads.push([ids[s]![0], ids[s]![1], ids[s + 1]![1], ids[s + 1]![0]]);
  };
  strip([-1, 1], [1, 1]);
  strip([-1, 0], [1, 0]);
  strip([-1, 0], [-1, 1]);
  strip([1, 0], [1, 1]);
  for (const s of [0, N - 1]) quads.push([addV(s, -1, 0), addV(s, 1, 0), addV(s, 1, 1), addV(s, -1, 1)]);
  const nV = refs.length / 3;
  const pos = new Float32Array(nV * 3);
  const fill = (w: number): void => {
    for (let i = 0; i < nV; i++) {
      const xi = XI[refs[3 * i]!]!;
      const p = frame(xi, refs[3 * i + 1]!, refs[3 * i + 2]!, w * (xi <= 0 ? 0 : K.hOf(xi)));
      pos[3 * i] = p[0];
      pos[3 * i + 1] = p[1];
      pos[3 * i + 2] = p[2];
    }
  };
  fill(0);
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let i = 0; i < nV; i++) {
    cx += pos[3 * i]!;
    cy += pos[3 * i + 1]!;
    cz += pos[3 * i + 2]!;
  }
  cx /= nV;
  cy /= nV;
  cz /= nV;
  const idx: number[] = [];
  for (const q of quads) {
    const P = (k: number): [number, number, number] => [pos[3 * q[k]!]!, pos[3 * q[k]! + 1]!, pos[3 * q[k]! + 2]!];
    const a = P(0);
    const b = P(1);
    const c = P(2);
    const d = P(3);
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const wx = c[0] - a[0];
    const wy = c[1] - a[1];
    const wz = c[2] - a[2];
    const nx = uy * wz - uz * wy;
    const ny = uz * wx - ux * wz;
    const nz = ux * wy - uy * wx;
    const mx = (a[0] + b[0] + c[0] + d[0]) / 4 - cx;
    const my = (a[1] + b[1] + c[1] + d[1]) / 4 - cy;
    const mz = (a[2] + b[2] + c[2] + d[2]) / 4 - cz;
    if (nx * mx + ny * my + nz * mz >= 0) idx.push(q[0]!, q[1]!, q[2]!, q[0]!, q[2]!, q[3]!);
    else idx.push(q[0]!, q[2]!, q[1]!, q[0]!, q[3]!, q[2]!);
  }
  const geo = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(pos, 3);
  geo.setAttribute('position', attr);
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  if (geo.boundingSphere !== null) geo.boundingSphere.radius += 0.5;
  return {
    geo,
    set(w: number): void {
      fill(w);
      attr.needsUpdate = true;
      geo.computeVertexNormals();
    }
  };
}

// ───────────── 태엽(나선 띠, 정점 241쌍을 매 프레임 고쳐 쓴다) ─────────────
const SP_X0 = -0.91;
const SP_X1 = -0.45;
const SP_N = 241;
interface Spiral {
  geo: THREE.BufferGeometry;
  set(psi: number, E: number): void;
}
function makeSpiral(): Spiral {
  // 면 네 개(바깥·안·두 옆) × 정점 241쌍
  const faces: [number, number, number, number][] = [
    [SP_X0, 1, SP_X1, 1], // 바깥 면(반지름 + 두께/2)
    [SP_X0, -1, SP_X1, -1], // 안쪽 면
    [SP_X0, -1, SP_X0, 1], // 왼쪽 옆
    [SP_X1, -1, SP_X1, 1] // 오른쪽 옆
  ];
  const nV = faces.length * SP_N * 2;
  const pos = new Float32Array(nV * 3);
  const set = (psi: number, E: number): void => {
    const span = E + 4 * Math.PI;
    let o = 0;
    for (const f of faces) {
      for (let j = 0; j < SP_N; j++) {
        const s = j / (SP_N - 1);
        const r = 0.4 - 0.32 * s;
        const th = psi + s * span;
        const c = Math.cos(th);
        const sn = Math.sin(th);
        const r0 = r + f[1] * 0.005;
        const r1 = r + f[3] * 0.005;
        pos[o++] = f[0];
        pos[o++] = BCY + r0 * c;
        pos[o++] = BCZ + r0 * sn;
        pos[o++] = f[2];
        pos[o++] = BCY + r1 * c;
        pos[o++] = BCZ + r1 * sn;
      }
    }
  };
  set(0, K.E0);
  // 방향: 면마다 바깥쪽 법선 쪽으로
  const idx: number[] = [];
  for (let fi = 0; fi < faces.length; fi++) {
    const base = fi * SP_N * 2;
    for (let j = 0; j < SP_N - 1; j++) {
      const a = base + 2 * j;
      const b = a + 1;
      const c = a + 3;
      const d = a + 2;
      const P = (k: number): [number, number, number] => [pos[3 * k]!, pos[3 * k + 1]!, pos[3 * k + 2]!];
      const pa = P(a);
      const pb = P(b);
      const pc = P(c);
      const ux = pb[0] - pa[0];
      const uy = pb[1] - pa[1];
      const uz = pb[2] - pa[2];
      const wx = pc[0] - pa[0];
      const wy = pc[1] - pa[1];
      const wz = pc[2] - pa[2];
      const nx = uy * wz - uz * wy;
      const ny = uz * wx - ux * wz;
      const nz = ux * wy - uy * wx;
      // 기대 방향(띠 단면의 가운데에서 면 쪽)
      const f = faces[fi]!;
      const s = j / (SP_N - 1);
      const r = 0.4 - 0.32 * s;
      const th = s * (K.E0 + 4 * Math.PI);
      const cy = Math.cos(th);
      const cz = Math.sin(th);
      let ex = 0;
      let ey = 0;
      let ez = 0;
      if (fi === 0) (ey = cy), (ez = cz);
      else if (fi === 1) (ey = -cy), (ez = -cz);
      else if (fi === 2) ex = -1;
      else ex = 1;
      void f;
      void r;
      if (nx * ex + ny * ey + nz * ez >= 0) idx.push(a, b, c, a, c, d);
      else idx.push(a, c, b, a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(pos, 3);
  geo.setAttribute('position', attr);
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  if (geo.boundingSphere !== null) geo.boundingSphere.radius += 0.6;
  return {
    geo,
    set(psi: number, E: number): void {
      set(psi, E);
      attr.needsUpdate = true;
      geo.computeVertexNormals();
    }
  };
}

// ───────────── 기어(빈 구멍·허브·스포크를 고를 수 있는 spurGear 와 같은 모양, 축 = 로컬 Z, 폭은 가운데 기준) ─────────────
function makeGear(teeth: number, m: number, w: number, bore: number, hubR: number, spokes: number, mat: THREE.Material, hubMat: THREE.Material): THREE.Group {
  const rp = (teeth * m) / 2;
  const ra = rp + m;
  const rf = rp - 1.25 * m;
  const c = Math.min(m * 0.35, w * 0.16);
  const outline = involuteOutline(teeth, ra, rf, Math.PI / teeth);
  const g = new THREE.Group();
  const holeR = spokes > 0 ? rf * 0.72 : bore;
  const hole = circlePts(holeR, 64);
  const layers = [
    { z: -w / 2, s: (ra - c) / ra, hs: (holeR + c) / holeR },
    { z: -w / 2 + c, s: 1, hs: 1 },
    { z: w / 2 - c, s: 1, hs: 1 },
    { z: w / 2, s: (ra - c) / ra, hs: (holeR + c) / holeR }
  ];
  g.add(mesh(loft(outline, [hole], layers), mat));
  const hubGeo = lathe(tubeProfile(bore, hubR, -(w / 2 + 0.018), w / 2 + 0.018, 0.006), 32);
  hubGeo.rotateX(Math.PI / 2);
  g.add(mesh(hubGeo, hubMat));
  if (spokes > 0) {
    const geos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < spokes; i++) {
      const b = new THREE.BoxGeometry(holeR - hubR + 0.02, Math.max(0.02, rp * 0.13), w * 0.4);
      b.translate(hubR - 0.01 + (holeR - hubR + 0.02) / 2, 0, 0);
      b.rotateZ((i / spokes) * TAU);
      geos.push(b);
    }
    g.add(mesh(merge(geos), mat));
  }
  const markX = spokes > 0 ? (hubR + holeR) / 2 : (hubR + rf) / 2;
  const markGeo = new THREE.BoxGeometry(Math.max(0.03, rp * 0.12), 0.016, 0.01);
  markGeo.translate(markX, 0, spokes > 0 ? w * 0.2 + 0.004 : w / 2 + 0.004);
  g.add(mesh(markGeo, paint(0xf2b619)));
  setMM(g, { kind: 'gear', fn: 'spurGear', teeth, module: m, internal: false, rp, ra, rf, width: w, axis: 'z' });
  return g;
}

/** 태엽통과 한 몸인 기어 고리(가운데 큰 구멍). 검사 표식을 달지 않는다 */
function makeRingGear(teeth: number, m: number, w: number, holeR: number, mat: THREE.Material): THREE.Mesh {
  const rp = (teeth * m) / 2;
  const ra = rp + m;
  const rf = rp - 1.25 * m;
  const c = Math.min(m * 0.35, w * 0.16);
  const outline = involuteOutline(teeth, ra, rf, Math.PI / teeth);
  const layers = [
    { z: -w / 2, s: (ra - c) / ra, hs: (holeR + c) / holeR },
    { z: -w / 2 + c, s: 1, hs: 1 },
    { z: w / 2 - c, s: 1, hs: 1 },
    { z: w / 2, s: (ra - c) / ra, hs: (holeR + c) / holeR }
  ];
  return mesh(loft(outline, [circlePts(holeR, 96)], layers), mat);
}

// ───────────── 작은 도우미 ─────────────
/** 가운데 구멍이 뚫린 판(세계 x 방향 두께): (y, z) 윤곽의 사각형 y0~y1, z0~z1 + 원 구멍들 [y, z, r] */
function plateX(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, holes: [number, number, number][], mat: THREE.Material, name: string): THREE.Mesh {
  const sh = shapeFrom([
    [y0, z0],
    [y1, z0],
    [y1, z1],
    [y0, z1]
  ]);
  for (const [hy, hz, hr] of holes) sh.holes.push(circlePath(hy, hz, hr));
  const g = extrude(sh, x1 - x0, 0, 24);
  permuteXYZtoZXY(g);
  g.translate((x0 + x1) / 2, 0, 0);
  return named(mesh(g, mat), name);
}

/** 세로(y) 방향 두께 y0~y1 의 판: (z, x) 윤곽 사각형 + 원 구멍 [x, z, r] */
function plateY(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, holes: [number, number, number][], mat: THREE.Material, name: string): THREE.Mesh {
  const sh = shapeFrom([
    [z0, x0],
    [z1, x0],
    [z1, x1],
    [z0, x1]
  ]);
  for (const [hx, hz, hr] of holes) sh.holes.push(circlePath(hz, hx, hr));
  const g = extrude(sh, y1 - y0, 0, 24);
  permuteXYZtoYZX(g);
  g.translate(0, (y0 + y1) / 2, 0);
  return named(mesh(g, mat), name);
}

/** 보이지 않는 작은 삼각형 메시(이름표 지시선이 닿는 자리) */
function tipMesh(name: string): THREE.Mesh {
  return named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
}

/** +x 방향 화살표(0 에서 시작해 len 에서 끝남). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(len: number, color: number, name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const hl = 0.075;
  const sl = Math.max(0.01, len - hl);
  const sg = new THREE.CylinderGeometry(0.014, 0.014, sl, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(0.04, hl, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(len - hl / 2, 0, 0);
  for (const g of [sg, hg]) {
    const m = mesh(g, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
    grp.add(m);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 세로축 둘레의 휜 띠 화살표(세운 띠 + 옆에서 세모로 보이는 촉). 중심 원점, 반지름 R, 각 a0 → a1(라디안, 세계 +y 둘레 + 방향) */
function makeSpinArrow(R: number, a0: number, a1: number, color: number, name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  mat.side = THREE.DoubleSide;
  const hh = 0.05; // 띠의 반 높이
  const th = 0.012; // 띠의 반 두께(반지름 방향)
  const n = 14;
  const pos: number[] = [];
  const idx: number[] = [];
  const P = (a: number, r: number, y: number): [number, number, number] => [r * Math.cos(a), y, -r * Math.sin(a)];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pos.push(...P(a, R + th, hh), ...P(a, R + th, -hh), ...P(a, R - th, hh), ...P(a, R - th, -hh));
  }
  for (let i = 0; i < n; i++) {
    const b = i * 4;
    const c = b + 4;
    // 바깥·안쪽·위·아래
    idx.push(b, b + 1, c, b + 1, c + 1, c);
    idx.push(b + 2, c + 2, b + 3, b + 3, c + 2, c + 3);
    idx.push(b, c, b + 2, b + 2, c, c + 2);
    idx.push(b + 1, b + 3, c + 1, b + 3, c + 3, c + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // 촉: 끝점 접선 방향으로 뾰족한 세운 삼각 판(반지름 방향 얇음)
  const tl = 0.17;
  const tw = 0.1;
  const tip = new THREE.BufferGeometry();
  const s0 = P(a1, R + th, tw);
  const s1 = P(a1, R + th, -tw);
  const s2 = P(a1, R - th, tw);
  const s3 = P(a1, R - th, -tw);
  // 접선(각이 늘어나는 쪽): d/da (cos a, −sin a) = (−sin a, −cos a)
  const tx = -Math.sin(a1) * tl;
  const tz = -Math.cos(a1) * tl;
  const e0: [number, number, number] = [(R + th) * Math.cos(a1) + tx, 0, -(R + th) * Math.sin(a1) + tz];
  const e1: [number, number, number] = [(R - th) * Math.cos(a1) + tx, 0, -(R - th) * Math.sin(a1) + tz];
  tip.setAttribute('position', new THREE.Float32BufferAttribute([...s0, ...s1, ...e0, ...s2, ...s3, ...e1, ...s0, ...s2, ...e0, ...e0, ...s2, ...e1, ...s1, ...s3, ...e0, ...e0, ...s3, ...e1], 3));
  tip.computeVertexNormals();
  for (const gg of [geo, tip]) {
    const m = mesh(gg, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
    grp.add(m);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 안에서 단계마다 보일 곳 */
type StageSet = readonly number[];

export default function buildD096(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 4.1));

  // ───────────── 재질 ─────────────
  const matBase = plastic(0x7a5a3c, { grain: false });
  const matDrum = paint(0xe7bd43, { roughness: 0.42, metalness: 0.15 });
  const matPin = darkSteel();
  const matBlueGray = plastic(BLUEGRAY, { grain: false });
  const matWeight = plastic(0x715d8a, { grain: false });
  const matOrange = plastic(0xe78f31, { grain: false });
  const matBarrel = plastic(0xd88932, { grain: false });
  const matSpring = darkSteel({ color: 0x4a5560 });
  const matCrank = plastic(0xd8483d, { grain: false });
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  const matWing = plastic(0x4fa4d8, { grain: false });
  const matWhite = paint(0xf4f6f8, { roughness: 0.4, metalness: 0 });
  const matShaft = steel();
  const matBrass = brass();
  const matHub = darkSteel();
  const matToothBase: THREE.MeshStandardMaterial[] = [];
  const toothBaseColor = new THREE.Color();
  for (let i = 0; i < 8; i++) matToothBase.push(steel());
  toothBaseColor.copy(matToothBase[0]!.color);
  const matPluck = steel();
  const hiColor = new THREE.Color(ORANGE_HI);

  // 단계마다 보일 것
  const showOn: { o: THREE.Object3D; st: StageSet }[] = [];
  const reg = <T extends THREE.Object3D>(o: T, st: StageSet, parent: THREE.Object3D = g): T => {
    parent.add(o);
    showOn.push({ o, st });
    return o;
  };
  const ALL01: StageSet = [0, 1];
  const S0: StageSet = [0];
  const S03: StageSet = [0, 3];
  const S013: StageSet = [0, 1, 3];

  // ───────────── 바탕판 ─────────────
  reg(boxMesh(-1.5, 1.25, 0.18, 0.3, -2.0, 1.97, matBase, 'baseBoard'), ALL01);
  reg(boxMesh(0.35, 1.25, 0.18, 0.3, -2.0, 0.95, matBase, 'baseBoard3'), [3]);

  // ───────────── 핀 박힌 원통(축 +x, −φ) ─────────────
  const drumRot = new THREE.Group();
  drumRot.name = 'melodyDrum';
  drumRot.position.set(0, DCY, DCZ);
  reg(drumRot, S013);
  // 설계표 좌표는 (y .95, z .35)가 원점이 되도록 그룹에 두고, 자식은 그 둘레 좌표(y, z)로 쓴다
  reg(named(mesh(cylGeo('x', 0.42, -0.95, 0.55, 0, 0, 96), matDrum), 'drumBody'), ALL01, drumRot);
  {
    // 3단계의 잘린 원통: 옆면은 열고, 오른쪽 끝은 노랑, 잘린 왼쪽 면은 살구색
    const side = new THREE.CylinderGeometry(0.42, 0.42, 0.2, 96, 1, true);
    side.rotateZ(-Math.PI / 2);
    side.translate(0.45, 0, 0);
    const cutSide = named(mesh(side, matDrum), 'drumCut');
    reg(cutSide, [3], drumRot);
    const capR = new THREE.CircleGeometry(0.42, 96);
    capR.rotateY(Math.PI / 2);
    capR.translate(0.55, 0, 0);
    reg(named(mesh(capR, matDrum), 'drumCutCap'), [3], drumRot);
    const capL = new THREE.CircleGeometry(0.42, 96);
    capL.rotateY(-Math.PI / 2);
    capL.translate(0.35, 0, 0);
    reg(named(mesh(capL, matCut), 'drumCutFace'), [3], drumRot);
    // 도는 모습이 보이게 오른쪽 끝면과 옆면에 흰 줄
    const bar = boxGeo(0.551, 0.557, -0.34, -0.1, -0.012, 0.012);
    reg(named(mesh(bar, matWhite), 'drumBar'), [3], drumRot);
    const bar2 = boxGeo(0.4, 0.55, -0.426, -0.419, -0.016, 0.016);
    reg(named(mesh(bar2, matWhite), 'drumBar2'), [3], drumRot);
  }
  // 축(원통과 함께 돈다): 0·1단계는 전체, 3단계는 잘린 면 안쪽부터
  reg(named(mesh(cylGeo('x', 0.04, -1.4, 1.12, 0, 0, 32), matShaft), 'drumShaft'), ALL01, drumRot);
  reg(named(mesh(cylGeo('x', 0.04, 0.353, 1.12, 0, 0, 32), matShaft), 'drumShaftCut'), [3], drumRot);
  // 핀 11개(같은 그룹, 로컬 방향 (z, y) = (cos a, −sin a)): 막대 r .014 + 둥근 끝
  const pinGeos: THREE.BufferGeometry[] = [];
  const pinsList: { x: number; a: number; tooth: number }[] = [];
  for (let i = 0; i < 8; i++) for (const a of K.PINS[i]!) pinsList.push({ x: K.XT(i), a, tooth: i });
  for (const p of pinsList) {
    const rod = new THREE.CylinderGeometry(K.RP, K.RP, K.RH - 0.41, 12);
    rod.rotateX(Math.PI / 2);
    rod.translate(0, 0, 0.41 + (K.RH - 0.41) / 2);
    const ball = new THREE.SphereGeometry(K.RP, 14, 10);
    ball.translate(0, 0, K.RH);
    const one = merge([rod, ball]);
    one.rotateX(p.a * DEG);
    one.translate(p.x, 0, 0);
    pinGeos.push(one);
  }
  reg(named(mesh(merge(pinGeos), matPin), 'pins'), ALL01, drumRot);

  // 원통 왼쪽 받침(축 구멍을 실제로 뚫는다)
  reg(plateX(-1.35, -1.25, 0.3, 1.03, 0.28, 0.42, [[DCY, DCZ, 0.042]], matBlueGray, 'drumLeftBearing'), ALL01);

  // ───────────── 왼쪽 기어(원통 왼쪽 기어 ↔ 태엽통 기어) ─────────────
  const leftQ = new THREE.Group();
  leftQ.name = 'leftDrive';
  leftQ.quaternion.copy(Q);
  reg(leftQ, ALL01);
  const drumGear = makeGear(36, 0.03, 0.08, 0.04, 0.075, 0, matOrange, matHub);
  drumGear.name = 'drumGear';
  // 맞물리는 태엽통 기어처럼 검사 표식을 두지 않는다(3단계에서 숨겨 개수가 달라진다. 물림은 실제 메시로 따로 쟀다)
  delete drumGear.userData.mm;
  const dgHolder = new THREE.Group();
  dgHolder.position.set(DCY, DCZ, -1.11);
  dgHolder.add(drumGear);
  leftQ.add(dgHolder);

  // ───────────── 태엽통·태엽·손잡이(0단계) ─────────────
  const barrel = new THREE.Group(); // 태엽통과 기어 고리: +x 둘레 ψb(= φ − 15°)
  barrel.name = 'springBarrel';
  barrel.position.set(0, BCY, BCZ);
  reg(barrel, S0);
  {
    // 몸통과 덮개(몸통은 기어 고리 안쪽까지 겹쳐 한 몸)
    const tube = lathe(tubeProfile(0.44, BODY_A, -1.1, -0.35, 0), 96);
    tube.rotateZ(-Math.PI / 2);
    barrel.add(named(mesh(tube, matBarrel), 'barrelTube'));
    const cover = lathe(tubeProfile(0.062, 0.445, -0.4, -0.35, 0), 96);
    cover.rotateZ(-Math.PI / 2);
    barrel.add(named(mesh(cover, matBarrel), 'barrelCover'));
    const hold = new THREE.Group();
    hold.quaternion.copy(Q);
    hold.position.set(-1.11, 0, 0);
    hold.add(named(makeRingGear(36, 0.03, 0.08, 0.44, matBarrel), 'barrelGear'));
    barrel.add(hold);
    // 태엽의 바깥 끝을 잡는 조각(r .395~.44, x −.91~−.45, 각 ±5°)
    const clip = extrude(annularSector(0.395, 0.44, -5 * DEG, 5 * DEG), 0.46, 0, 6);
    permuteXYZtoZXY(clip);
    clip.translate(-0.68, 0, 0);
    barrel.add(named(mesh(clip, matSpring), 'springOuterClip'));
  }
  const spiral = makeSpiral();
  const springMesh = named(mesh(spiral.geo, matSpring), 'mainSpring');
  springMesh.castShadow = false;
  reg(springMesh, S0);

  const handleRot = new THREE.Group(); // 손잡이·축·태엽의 안쪽 끝: +x 둘레 H
  handleRot.name = 'handleRot';
  handleRot.position.set(0, BCY, BCZ);
  reg(handleRot, S0);
  {
    handleRot.add(named(mesh(cylGeo('x', 0.06, -1.79, -0.2, 0, 0, 32), matShaft), 'barrelShaft'));
    const ring = lathe(tubeProfile(0.06, 0.085, SP_X0, SP_X1, 0), 48);
    ring.rotateZ(-Math.PI / 2);
    handleRot.add(named(mesh(ring, matSpring), 'springInnerClip'));
    // 크랭크: 허브 + 팔(처음 각은 +y) + 노브
    handleRot.add(named(mesh(cylGeo('x', 0.09, -1.8, -1.68, 0, 0, 32), matCrank), 'crankHub'));
    handleRot.add(named(mesh(boxGeo(-1.795, -1.685, 0, 0.32, -0.035, 0.035), matCrank), 'crankArm'));
    handleRot.add(named(mesh(cylGeo('x', 0.055, -2.05, -1.78, 0.32, 0, 24), matCrank), 'crankKnob'));
  }
  // 태엽통 받침 둘(축 구멍을 실제로 뚫는다)
  reg(plateX(-1.3, -1.23, 0.3, 1.03, BCZ - 0.1, BCZ + 0.1, [[BCY, BCZ, 0.062]], matBlueGray, 'barrelBearingL'), S0);
  reg(plateX(-0.3, -0.22, 0.3, 1.03, BCZ - 0.1, BCZ + 0.1, [[BCY, BCZ, 0.062]], matBlueGray, 'barrelBearingR'), S0);

  // ───────────── 쇠 빗살 8개·받침·작은 추 ─────────────
  const beams: Beam[] = [];
  const toothMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const L = K.LEN[i]!;
    const xc = K.XT(i);
    const bm = makeBeam((xi, a, b, dy) => [xc + a * 0.065, DCY + b * 0.03 + dy, DCZ + K.UT + L * (1 - xi)], -0.006 / L);
    beams.push(bm);
    const tm = named(mesh(bm.geo, matToothBase[i]!), `combTooth${i}`);
    tm.castShadow = false;
    reg(tm, ALL01);
    toothMeshes.push(tm);
  }
  {
    // 쇠 빗의 받침: 살마다 xᵢ ± .0825, y .92~1.02, z .818 + Lᵢ ~ 1.95 계단 + 밑 받침
    const pts: [number, number][] = []; // (z, x)
    pts.push([1.95, K.XT(0) - 0.0825]);
    for (let i = 0; i < 8; i++) {
      const z = DCZ + K.UT + K.LEN[i]!;
      pts.push([z, K.XT(i) - 0.0825], [z, K.XT(i) + 0.0825]);
    }
    pts.push([1.95, K.XT(7) + 0.0825]);
    const sh = shapeFrom(pts);
    const gg = extrude(sh, 0.1, 0, 6);
    permuteXYZtoYZX(gg);
    gg.translate(0, 0.97, 0);
    reg(named(mesh(gg, matBlueGray), 'combBase'), ALL01);
    reg(boxMesh(-0.87, 0.48, 0.3, 0.92, 1.8, 1.95, matBlueGray, 'combBaseLow'), ALL01);
  }
  const weightG = new THREE.Group();
  weightG.name = 'toneWeightG';
  reg(weightG, ALL01);
  weightG.add(named(mesh(boxGeo(-0.05, 0.05, -0.07, 0.004, -0.05, 0.05), matWeight), 'toneWeight'));

  // ───────────── 오른쪽의 속도 올림 ─────────────
  const drive = new THREE.Group();
  drive.name = 'drive';
  drive.quaternion.copy(Q);
  reg(drive, S03);
  const O1: [number, number] = [0.95, 0.35];
  const O2: [number, number] = [0.95, -0.46];
  const O3: [number, number] = [0.95, -1.06];
  const rot1 = new THREE.Group();
  rot1.position.set(O1[0], O1[1], 0);
  drive.add(rot1);
  const gear1 = makeGear(36, 0.03, 0.08, 0.04, 0.075, 0, matBrass, matHub);
  gear1.name = 'gear1';
  gear1.position.z = 1.01;
  rot1.add(gear1);
  const rot2 = new THREE.Group();
  rot2.position.set(O2[0], O2[1], 0);
  drive.add(rot2);
  const gear2 = makeGear(18, 0.03, 0.08, 0.033, 0.06, 0, matBrass, matHub);
  gear2.name = 'gear2';
  gear2.position.z = 1.01;
  const gear2b = makeGear(24, 0.03, 0.07, 0.033, 0.06, 5, matBrass, matHub);
  gear2b.name = 'gear2b';
  gear2b.position.z = 0.875;
  rot2.add(gear2, gear2b);
  {
    // O2 축: 세계 x .60~1.08 (= 로컬 Z)
    const sh = cylGeo('z', 0.035, 0.6, 1.08, 0, 0, 24);
    rot2.add(named(mesh(sh, matShaft), 'shaft2'));
  }
  const rot3 = new THREE.Group();
  rot3.position.set(O3[0], O3[1], 0);
  drive.add(rot3);
  const gear3 = makeGear(16, 0.03, 0.07, 0.033, 0.055, 0, matBrass, matHub);
  gear3.name = 'pinion16';
  gear3.position.z = 0.875;
  rot3.add(gear3);
  rot3.add(named(mesh(cylGeo('z', 0.035, 0.6, 0.94, 0, 0, 24), matShaft), 'shaft3'));
  {
    // 벌레 바퀴의 축 구멍(.050)과 축(.035) 사이를 메우는 통
    const sl = lathe(tubeProfile(0.035, 0.0524, 0.69, 0.814, 0), 24);
    sl.rotateX(Math.PI / 2);
    rot3.add(named(mesh(sl, matShaft), 'wheelSleeve'));
  }
  // 벌레 바퀴와 벌레 기어
  const wormUnit = new THREE.Group();
  wormUnit.name = 'wormUnit';
  wormUnit.position.set(O3[0], O3[1], 0.752);
  wormUnit.rotation.z = Math.PI;
  drive.add(wormUnit);
  const wheel = wormWheel(24, 0.05, { width: 0.14, tanLead: 0.2083333 });
  wheel.name = 'wormWheel';
  wheel.scale.setScalar(0.6);
  wormUnit.add(wheel);
  const screw = wormScrew(0.0575, 0.17, Math.PI * 0.05, 0.6, { driver: true, leftHand: true });
  screw.name = 'wormScrew';
  screw.scale.setScalar(0.6);
  screw.position.set(0, 0.432, 0);
  wormUnit.add(screw);

  // 오른쪽 받침판(축 구멍을 실제로 뚫는다)
  reg(plateX(0.6, 0.66, 0.3, 1.14, -1.2, 0.5, [[0.95, 0.35, 0.042], [0.95, -0.46, 0.038], [0.95, -1.06, 0.038]], matBlueGray, 'gearBearing'), S03);

  // ───────────── 벌레 기어 축·받침·공기 날개 ─────────────
  const AXX = 0.752;
  const AXZ = -1.492;
  const spinG = new THREE.Group(); // 세로축(세계 +y) 둘레 −72φ
  spinG.name = 'airSpin';
  spinG.position.set(AXX, 0, AXZ);
  reg(spinG, S03);
  spinG.add(named(mesh(cylGeo('y', 0.028, 0.56, 0.774, 0, 0, 24), matShaft), 'airShaftLow'));
  spinG.add(named(mesh(cylGeo('y', 0.028, 1.126, 1.99, 0, 0, 24), matShaft), 'airShaftHigh'));
  spinG.add(named(mesh(cylGeo('y', 0.06, 1.46, 1.94, 0, 0, 32), matWing), 'wingHub'));
  const wingScale = new THREE.Group();
  wingScale.position.set(0, 1.46, 0);
  spinG.add(wingScale);
  {
    const bladeA = boxGeo(0.055, 0.34, 0, 1, -0.006, 0.006);
    const bladeB = boxGeo(-0.34, -0.055, 0, 1, -0.006, 0.006);
    wingScale.add(named(mesh(merge([bladeA, bladeB]), matWing), 'wingBlades'));
  }
  reg(plateY(0.72, 0.784, 0.3, 1.36, -1.98, -1.91, [], matBlueGray, 'airPost'), S03);
  reg(plateY(0.72, 0.784, 0.5, 0.56, -1.91, -1.44, [], matBlueGray, 'airArmLow'), S03);
  reg(plateY(0.72, 0.784, 1.3, 1.36, -1.91, -1.44, [[AXX, AXZ, 0.03]], matBlueGray, 'airArmHigh'), S03);

  // ───────────── 2단계: 1.9배 핀 원판과 살 하나 ─────────────
  const SC = 1.9;
  const PC: [number, number] = [-1.02, 1.35];
  const diskRot = new THREE.Group();
  diskRot.name = 'plucker';
  diskRot.position.set(PC[0], PC[1], 0);
  reg(diskRot, [2]);
  diskRot.add(named(mesh(cylGeo('z', 0.798, -0.1, 0.1, 0, 0, 96), matDrum), 'pluckDisk'));
  diskRot.add(named(mesh(cylGeo('z', 0.1, -0.2, 0.2, 0, 0, 32), matShaft), 'pluckAxle'));
  const pluckPins: number[] = [30, 90, 150, 210, 270, 330];
  {
    const geos: THREE.BufferGeometry[] = [];
    const lines: THREE.BufferGeometry[] = [];
    for (const a of pluckPins) {
      const rod = new THREE.CylinderGeometry(K.RP * SC, K.RP * SC, (K.RH - 0.41) * SC, 14);
      rod.rotateZ(Math.PI / 2);
      rod.translate(0.41 * SC + ((K.RH - 0.41) * SC) / 2, 0, 0);
      const ball = new THREE.SphereGeometry(K.RP * SC, 16, 12);
      ball.translate(K.RH * SC, 0, 0);
      const one = merge([rod, ball]);
      one.rotateZ(-a * DEG);
      geos.push(one);
      const ln = boxGeo(0.3, 0.7, -0.008, 0.008, 0.1, 0.103);
      ln.rotateZ(-a * DEG);
      lines.push(ln);
    }
    diskRot.add(named(mesh(merge(geos), matPin), 'pluckPins'));
    diskRot.add(named(mesh(merge(lines), matWhite), 'pluckLines'));
  }
  // 살 하나(미 살): 시작 x −.1308 ~ 고정 끝 x 1.58157, 두께 .057, z ±.12
  const Lm = K.LEN[2]!;
  const pluckBeam = makeBeam((xi, a, b, dy) => [PC[0] + SC * (K.UT + Lm * (1 - xi)), PC[1] + b * 0.057 + SC * dy, a * 0.12], -0.006 / (SC * Lm));
  const pluckTooth = named(mesh(pluckBeam.geo, matPluck), 'pluckTooth');
  pluckTooth.castShadow = false;
  reg(pluckTooth, [2]);
  const xFix = PC[0] + SC * (K.UT + Lm);
  reg(boxMesh(xFix, 1.83, 1.293, 1.483, -0.18, 0.18, matBlueGray, 'pluckBase'), [2]);
  reg(boxMesh(1.7, 1.82, 0.18, 1.293, -0.18, 0.18, matBlueGray, 'pluckPost'), [2]);
  for (const [z0, z1, nm] of [[0.12, 0.2, 'pluckPlateF'], [-0.2, -0.12, 'pluckPlateB']] as [number, number, string][]) {
    const sh = shapeFrom([[-1.15, 0.18], [-0.89, 0.18], [-0.89, 1.49], [-1.15, 1.49]]);
    sh.holes.push(circlePath(PC[0], PC[1], 0.102));
    const pg = extrude(sh, z1 - z0, 0, 24);
    pg.translate(0, 0, (z0 + z1) / 2);
    reg(named(mesh(pg, matBlueGray), nm), [2]);
  }

  // ───────────── 화살표 ─────────────
  // 손으로 감는 힘(보라): 손잡이 노브 x −1.95, 원 궤도의 접선 +x 둘레 방향 .30
  const handHolder = new THREE.Group();
  handHolder.position.set(-1.95, 0.32, 0);
  handHolder.rotation.y = -Math.PI / 2; // +x → +z (손잡이가 돌지 않는 때의 접선)
  handHolder.add(makeArrow(0.3, HAND, 'handArrow'));
  handleRot.add(handHolder);
  // 들어 올리는 힘(초록): 접촉점에서 위로 .34
  const liftHolder = new THREE.Group();
  liftHolder.rotation.z = Math.PI / 2;
  liftHolder.add(makeArrow(0.34, GREEN, 'liftArrow'));
  reg(liftHolder, [2]);
  // 공기가 막는 힘(빨강): 날개 위 +y 둘레 60°, 반시계(위에서 봐서 날개의 시계 방향의 반대)
  const airArrow = makeSpinArrow(0.4, -60 * DEG, 0, FORCE, 'airArrow');
  airArrow.position.set(AXX, 1.76, AXZ);
  reg(airArrow, [3]);

  // ───────────── 이름표 ─────────────
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const tips: THREE.Object3D = g;
  const tipAt = (name: string, p: [number, number, number], parent: THREE.Object3D = tips): THREE.Mesh => {
    const m = tipMesh(name);
    m.position.set(...p);
    parent.add(m);
    return m;
  };
  const onSurf = (cy: number, cz: number, y: number, z: number, r: number): [number, number] => {
    const dy = y - cy;
    const dz = z - cz;
    const L = Math.hypot(dy, dz);
    return [cy + (dy / L) * r, cz + (dz / L) * r];
  };
  // 0단계 목표 점(실제 면 위)
  const pDrum = onSurf(DCY, DCZ, 1.3, 0.566, 0.42);
  const tDrum0 = tipAt('tipDrum0', [-0.1, pDrum[0], pDrum[1]]);
  const tComb0 = tipAt('tipComb0', [0.38, 0.97, 1.951]);
  const pBar = onSurf(BCY, BCZ, 1.32, -0.427, BODY_A);
  const tBar0 = tipAt('tipBarrel0', [-0.75, pBar[0], pBar[1]]);
  const pHub = onSurf(BCY, BCZ, 1.02, -0.68, 0.09);
  const tHub0 = tipAt('tipHub0', [-1.74, pHub[0], pHub[1]]);
  const tWing0 = tipAt('tipWing0', [AXX, 1.92, AXZ + 0.06]);
  const pGear0 = onSurf(O1[0], O1[1], 0.88, 0.7, 0.357);
  const tGear0 = tipAt('tipGear0', [1.051, pGear0[0], pGear0[1]]);
  // 1단계
  const tTooth: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) tTooth.push(tipAt(`tipTooth${i}`, [K.XT(i), 0.98, 0.9]));
  const tPin1 = tipAt('tipPin1', [0.85, 1.3, 0.5]);
  const tComb1 = tipAt('tipComb1', [K.XT(7) + 0.064, 0.98, 0.98]);
  const tWeight1 = tipAt('tipWeight1', [-0.05, -0.035, 0.05], weightG);
  const pDrumL = onSurf(DCY, DCZ, 1.247, 0.647, 0.42);
  const tDrum1 = tipAt('tipDrum1', [-0.93, pDrumL[0], pDrumL[1]]);
  // 2단계
  const tPin2 = tipAt('tipPin2', [PC[0], PC[1], 0.027]);
  const xi42 = 0.42;
  const tTooth2 = tipAt('tipPluckTooth', [PC[0] + SC * (K.UT + Lm * (1 - xi42)), PC[1] + 0.0285, 0.121]);
  const tDisk2 = tipAt('tipDisk2', [-1.35, 1.8, 0.101]);
  const tBase2 = tipAt('tipBase2', [1.7, 1.3, 0.181]);
  // 3단계: 날개의 가운데 통 앞면
  const tWing3 = tipAt('tipWing3', [AXX + 0.0464, 1.6, AXZ + 0.0381]);
  const pGear3 = onSurf(O1[0], O1[1], 1.35, 0.45, 0.412);
  const tGear3 = tipAt('tipGear3', [1.051, pGear3[0], pGear3[1]]);

  interface TagDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    scale: number;
    target: THREE.Object3D | string | null;
    still?: boolean;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '핀 박힌 원통', pos: [0.15, 1.66, 0.35], scale: 0.7, target: tDrum0 },
    { stage: 0, text: '쇠 빗', pos: [0.55, 0.55, 1.85], scale: 0.7, target: tComb0 },
    { stage: 0, text: '태엽통', pos: [-0.75, 1.85, -0.73], scale: 0.7, target: tBar0 },
    { stage: 0, text: '손잡이', pos: [-1.45, 1.98, -0.73], scale: 0.7, target: tHub0 },
    { stage: 0, text: '공기 날개', pos: [0.75, 2.22, -1.5], scale: 0.7, target: tWing0 },
    { stage: 0, text: '빠르기를 높이는 기어', pos: [1.35, 1.12, 0.55], scale: 0.7, target: tGear0 },
    { stage: 0, text: '손으로 감는 힘', pos: [0, 0, 0], scale: 0.62, target: null },
    ...K.NOTES.map(
      (n, i): TagDef => ({ stage: 1, text: n, pos: [K.XT(i), 1.02, 1.5 + (i % 2) * 0.17], scale: 0.42, target: tTooth[i]! })
    ),
    { stage: 1, text: '핀', pos: [0.85, 1.36, 0.45], scale: 0.55, target: tPin1 },
    { stage: 1, text: '쇠 빗살', pos: [0.85, 1.02, 1.12], scale: 0.55, target: tComb1 },
    { stage: 1, text: '작은 추', pos: [-1.12, 0.8, 1.05], scale: 0.55, target: tWeight1 },
    { stage: 1, text: '원통', pos: [-1.12, 1.32, 0.3], scale: 0.55, target: tDrum1 },
    { stage: 2, text: '핀', pos: [0.05, 0.55, 0.3], scale: 0.6, target: tPin2 },
    { stage: 2, text: '쇠 빗살', pos: [1.05, 1.8, 0.2], scale: 0.6, target: tTooth2 },
    { stage: 2, text: '핀 박힌 원통', pos: [-1.45, 2.45, 0.3], scale: 0.6, target: tDisk2 },
    { stage: 2, text: '빗살의 받침', pos: [1.62, 0.72, 0.3], scale: 0.6, target: tBase2 },
    { stage: 2, text: '들어 올리는 힘', pos: [0, 0, 0], scale: 0.55, target: null },
    { stage: 3, text: '원통의 기어', pos: [1.1, 1.68, 0.55], scale: 0.6, target: tGear3 },
    { stage: 3, text: '작은 기어', pos: [1.1, 1.5, -0.3], scale: 0.55, target: gear2, still: true },
    { stage: 3, text: '가운데 큰 기어', pos: [1.1, 0.38, -0.36], scale: 0.55, target: gear2b, still: true },
    { stage: 3, text: '벌레 바퀴', pos: [1.0, 0.38, -1.05], scale: 0.55, target: wheel, still: true },
    { stage: 3, text: '벌레 기어', pos: [1.0, 0.62, -1.75], scale: 0.55, target: screw, still: true },
    { stage: 3, text: '공기 날개', pos: [0.8, 1.8, -0.88], scale: 0.6, target: tWing3 },
    { stage: 3, text: '공기가 막는 힘', pos: [0, 0, 0], scale: 0.55, target: null }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const tagWraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${d.stage}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    if (d.still === true) sp.userData.leaderStill = true;
    w.add(leaderTo(sp, d.target ?? noLeader));
    w.position.set(...d.pos);
    w.scale.set(d.scale, d.scale, 1);
    tagRoot.add(w);
    tagWraps.push(w);
  }
  const tagIdx = (stage: number, text: string): number => TAGS.findIndex((d) => d.stage === stage && d.text === text);
  const iHandTag = tagIdx(0, '손으로 감는 힘');
  const iLiftTag = tagIdx(2, '들어 올리는 힘');
  const iAirTag = tagIdx(3, '공기가 막는 힘');

  // ───────────── 상태와 한 장면 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let area = 100;
  // 날개넓이를 모든 단계에서 쓴다: 날개가 보이는 단계(0·3)는 넓이와 돌기, 나머지 단계는 원통의 빠르기(시간이 sf 배로 흐름).
  // 자동 ↔ 조작을 바꿀 때 넓이를 0.45초 부드럽게 잇는다(update 의 dt 로 센다)
  const BLEND = 0.45;
  let blendT = BLEND;
  let aFrom = 100;
  let aLast = 100;
  // 3단계 조작: 원통의 돈 양을 「빠르기 × 시각」으로 정하지 않고 이어서 센다(빠르기를 바꿔도 건너뛰지 않는다)
  let phM = 0;
  let phValid = false;
  const areaNow = (): number => {
    const tgt = manual ? area : 100;
    if (blendT >= BLEND) return tgt;
    return aFrom + (tgt - aFrom) * K.smooth(blendT / BLEND);
  };
  const toothOut: K.ToothOut[] = [];
  for (let i = 0; i < 8; i++) toothOut.push(K.newTooth());
  const plOut = K.newTooth();
  const lastW: number[] = new Array<number>(8).fill(Number.NaN);
  let lastPl = Number.NaN;

  const setStageVis = (): void => {
    for (const r of showOn) r.o.visible = r.st.includes(stage);
    for (let i = 0; i < TAGS.length; i++) tagWraps[i]!.visible = TAGS[i]!.stage === stage;
  };

  const pinAlpha = (ph: number, aDeg: number): number => K.mod(ph - aDeg * DEG + Math.PI, TAU) - Math.PI;

  const apply = (): void => {
    const phA = K.phiOf(tm);
    const manualNow = manual && stage === 3;
    if (manualNow && !phValid) {
      phM = phA;
      phValid = true;
    }
    const aNow = areaNow();
    aLast = aNow;
    const ph = manualNow ? phM : phA;
    // ── 원통과 오른쪽 기어 ──
    drumRot.rotation.x = -K.mod(ph, TAU);
    const th1 = -ph;
    rot1.rotation.z = th1;
    dgHolder.rotation.z = th1;
    const th2 = K.meshAngle(O1, 36, th1, O2, 18);
    rot2.rotation.z = th2;
    const th3 = K.meshAngle(O2, 24, th2, O3, 16);
    rot3.rotation.z = th3;
    wheel.rotation.z = -3 * ph + Math.PI / 2 - Math.PI / 24;
    screw.rotation.x = K.mod(72 * ph, TAU);
    spinG.rotation.y = -K.mod(72 * ph, TAU);
    wingScale.scale.y = (0.24 * aNow) / 100;
    airArrow.position.y = 1.46 + (0.24 * aNow) / 100 + 0.06;
    // ── 태엽통·태엽·손잡이(0단계) ──
    if (stage === 0) {
      const psiB = K.meshAngle(O1, 36, -phA, [0.95, BCZ], 36);
      barrel.rotation.x = psiB;
      const E = K.windE(tm);
      const H = K.handleOf(tm);
      handleRot.rotation.x = H;
      spiral.set(psiB, E);
      // 안쪽 클립은 태엽의 안쪽 끝과 이어진다: 안쪽 끝의 각 = ψb + E + 4π = H + (E0 + 4π + (ψb − φ))
      const p = K.mod(tm, K.T);
      const on = p >= 0.12 && p <= 2.88;
      handHolder.visible = on;
      tagWraps[iHandTag]!.visible = on;
      // 손잡이 노브 위치 → 화살표 끝 + 접선 .12
      const th = H;
      const ty = -Math.sin(th);
      const tz = Math.cos(th);
      const ky = BCY + 0.32 * Math.cos(th);
      const kz = BCZ + 0.32 * Math.sin(th);
      // 화살표 끝에서 접선으로 .12, 거기서 축에서 멀어지는 쪽으로 .26 더 — 화살표·손잡이 위에 겹치지 않게
      const tipY = ky + 0.3 * ty - BCY;
      const tipZ = kz + 0.3 * tz - BCZ;
      const tl = Math.hypot(tipY, tipZ);
      tagWraps[iHandTag]!.position.set(-1.95, BCY + tipY + 0.12 * ty + (0.26 * tipY) / tl, BCZ + tipZ + 0.12 * tz + (0.26 * tipZ) / tl);
    }
    // ── 쇠 빗살(0·1단계) ──
    if (stage <= 1) {
      let hiTooth = 0;
      for (let i = 0; i < 8; i++) {
        const o = toothOut[i]!;
        K.toothState(K.PINS[i]!, K.LEN[i]!, K.FREQ[i]!, tm, o);
        if (Math.abs(o.w - lastW[i]!) > 1e-9 || Number.isNaN(lastW[i]!)) {
          beams[i]!.set(o.w);
          lastW[i] = o.w;
        }
        const L = K.LEN[i]!;
        const xi = 1 - (0.9 - (DCZ + K.UT)) / L;
        tTooth[i]!.position.y = 0.98 + o.w * K.hOf(xi);
        // 이름표의 점은 같은 ξ 의 자리를 따라간다
        if (stage === 1) {
          const col = matToothBase[i]!.color;
          col.copy(toothBaseColor).lerp(hiColor, o.amp);
        } else matToothBase[i]!.color.copy(toothBaseColor);
        if (i === 7) {
          const x7 = 1 - (0.98 - (DCZ + K.UT)) / L;
          tComb1.position.y = 0.98 + o.w * K.hOf(x7);
        }
        if (i === 0) {
          // 추: 같은 ξ 의 자리와 기울기
          const xw = 0.82;
          weightG.position.set(K.XT(0), DCY + o.w * K.hOf(xw), DCZ + K.UT + L * (1 - xw));
          weightG.rotation.x = Math.atan((o.w * K.dhOf(xw)) / L);
        }
        hiTooth += 0;
      }
      void hiTooth;
      // 핀 이름표의 점: α 15~75° 가운데 45° 에 가장 가까운 핀의 바깥 끝(반지름 .481)
      let bestA = 99;
      let bx = 0;
      let by = 0;
      let bz = 0;
      for (let i = 0; i < 8; i++) {
        for (const a of K.PINS[i]!) {
          const al = pinAlpha(phA, a);
          const score = al >= 15 * DEG && al <= 75 * DEG ? Math.abs(al - 45 * DEG) : 10 + Math.abs(al - 45 * DEG);
          if (score < bestA) {
            bestA = score;
            bx = K.XT(i);
            by = DCY + 0.481 * Math.sin(al);
            bz = DCZ + 0.481 * Math.cos(al);
          }
        }
      }
      tPin1.position.set(bx, by, bz);
    }
    // ── 2단계 ──
    if (stage === 2) {
      diskRot.rotation.z = K.mod(phA, TAU);
      const o = K.toothState(pluckPins, Lm, 5, tm, plOut);
      if (Math.abs(o.w - lastPl) > 1e-9 || Number.isNaN(lastPl)) {
        pluckBeam.set(o.w);
        lastPl = o.w;
      }
      // 핀 이름표의 점: α −45~15° 인 핀의 둥근 끝 앞면
      let best = 99;
      let px = PC[0];
      let py = PC[1];
      for (const a of pluckPins) {
        const al = pinAlpha(phA, a);
        const score = al >= -45 * DEG && al < 15 * DEG ? 0 : 10 + Math.abs(al);
        if (score < best) {
          best = score;
          px = PC[0] + SC * K.RH * Math.cos(al);
          py = PC[1] + SC * K.RH * Math.sin(al);
        }
      }
      tPin2.position.set(px, py, 0.027);
      const xi = xi42;
      tTooth2.position.y = PC[1] + 0.0285 + SC * o.w * K.hOf(xi);
      liftHolder.visible = o.contact;
      tagWraps[iLiftTag]!.visible = o.contact;
      if (o.contact) {
        const cx = PC[0] + SC * o.cu;
        const cy = PC[1] + SC * o.cv;
        liftHolder.position.set(cx, cy, 0.35);
        tagWraps[iLiftTag]!.position.set(cx + 0.42, cy + 0.34 - 0.02, 0.35);
      }
    }
    // ── 3단계 ──
    if (stage === 3) {
      tagWraps[iAirTag]!.position.set(AXX + 0.4, airArrow.position.y + 0.17, AXZ - 0.14);
    }
  };

  // ── 소리: 핀이 빗살을 놓는 순간(원통의 돈 양이 핀의 설치각 + AR 을 지날 때) 그 살의 음을 낸다 ──
  const sndK: number[] = [];
  let sndSync = true;
  const sndStep = (speed: number): void => {
    const ph = manual && stage === 3 && phValid ? phM : K.phiOf(tm);
    const fire = !sndSync && speed > 0;
    let n = 0;
    const pin = (aDeg: number, hz: number): void => {
      const k = Math.floor((ph - aDeg * DEG - K.AR) / TAU);
      if (fire && k === sndK[n]! + 1) mdPluck(hz);
      sndK[n++] = k;
    };
    // 2단계는 크게 그린 원판의 핀 여섯 개가 미 살 하나를 튕긴다
    if (stage === 2) for (const a of pluckPins) pin(a, NOTE_HZ[2]!);
    else for (let i = 0; i < 8; i++) for (const a of K.PINS[i]!) pin(a, NOTE_HZ[i]!);
    sndSync = false;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    phValid = false;
    sndSync = true;
    setStageVis();
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const p = K.mod(tm, K.T);
    const manualNow = manual && stage === 3;
    const sf = Math.sqrt(100 / aLast);
    const spd = manualNow ? `${Math.round(100 * sf)}%` : `${Math.round((100 * K.omegaOf(tm) * sf) / K.WM)}%`;
    out.push({ label: '원통의 빠르기(한 바퀴 평균 = 100%)', value: spd });
    if (manual && stage < 3) {
      out.push({ label: '날개넓이(처음 값 = 100%)', value: `${Math.round(aLast)}%` });
      if (stage > 0) out.push({ label: '날개', value: '이 단계에서는 날개가 보이지 않지만, 날개가 넓을수록 원통이 느리게 돌아요.' });
    }
    if (stage === 0) {
      out.push({ label: '태엽에 남은 감김(모형)', value: `${(K.windE(tm) / TAU).toFixed(2)}바퀴` });
      out.push({ label: '손잡이', value: p < 3 ? '태엽을 감는 중' : '멈춤' });
      out.push({ label: '태엽의 상태', value: p < 3 ? '감으면서 풀리는 중' : '풀리는 중' });
    } else if (stage === 1) {
      out.push({ label: '방금 놓은 빗살의 음', value: K.NOTES[K.lastReleased(tm)]! });
      out.push({ label: '핀의 음 차례', value: '도·미·솔·시·높은 도·라·파·레·솔·미·레·쉼' });
      out.push({ label: '보이는 떨림', value: '실제보다 크고 느리게' });
    } else if (stage === 2) {
      const o = plOut;
      out.push({ label: '핀과 빗살', value: o.contact ? '핀이 빗살을 들어 올림' : '빗살의 떨림이 줄어듦' });
      out.push({ label: '떨림의 크기(놓을 때 = 100%)', value: o.contact ? '들어 올리는 중' : `${Math.round(Math.max(0, Math.min(100, 100 * o.amp)))}%` });
    } else {
      out.push({ label: '원통이 1바퀴 돌 때', value: '공기 날개는 72바퀴' });
      out.push({ label: '날개 넓이(처음 값 = 100%)', value: `${Math.round(aLast)}%` });
      if (manual) out.push({ label: '태엽의 힘', value: '평균값으로 같다고 봄' });
    }
    const principle = [
      '손으로 감은 태엽이 풀리며 원통을 돌려요. 속도를 높이는 기어가 공기 날개를 빨리 돌려요. 공기의 저항이 너무 빨라지는 것을 막지만, 태엽이 풀리면 조금씩 느려져요.',
      '핀의 자리는 어떤 음을 언제 낼지 정해요. 살의 재질과 두께가 같으면 길이가 짧을수록 더 빨리 떨려 높은 소리를 내요. 낮은 살에는 추를 달아 떨림을 더 느리게 하기도 해요.',
      '핀이 끝을 들어 올리면 살이 휘어요. 핀이 벗어나면 살이 제 탄성으로 떨리고, 떨림은 점점 작아져요.',
      '공기의 저항은 날개가 빨라질수록 크게 커져요. 날개가 넓으면 같은 빠르기에서 저항도 커지므로, 같은 태엽의 힘에서는 더 느린 빠르기에서 두 힘이 맞아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '핀, 휨, 떨림을 크게 그리고 1초에 4~8번으로 느리게 나타냈어요. 실제로는 훨씬 빠르게 떨려요. 소리 단추를 켜면 핀이 살을 놓을 때마다 그 살의 음이 실제 높이로 들려요. 음의 차례는 이 교재에서 새로 정했어요.' });
    out.push({ label: '메모', value: '실제 오르골의 기어 배율과 날개 모양은 제품마다 달라요. 실제로 거꾸로 풀리지 않게 하는 걸쇠와 너무 감는 것을 막는 부분은 뺐어요. 살의 두께와 추를 바꾸면 길이만으로 음을 정할 수 없어요.' });
    const memo = [
      '태엽통의 왼쪽 덮개를 빼서 속의 태엽을 보여요. 태엽의 힘은 남은 감김에 비례한다고 보았어요. 태엽이 풀릴수록 조금씩 느려져요. 실제로는 여러 바퀴를 감아 오래 연주해요. 여기서는 되풀이할 때 이어지도록 손잡이를 한 바퀴 감아요.',
      '가장 왼쪽의 도 살은 레 살과 길이가 같고 작은 추를 달았어요. 추는 실제 제품의 모양을 그대로 그린 것이 아니에요. 소리를 멈추는 얇은 조각도 쓰이지만 생략했어요. 다음 핀이 닿기 전에 살의 떨림을 부드럽게 줄였어요.',
      '핀 여섯 개의 설명용 원판과 미 살 하나를 1.9배 크게 그렸어요. 실제 악보의 핀은 핀의 자리마다 다른 살에 닿아요. 초록 화살표 길이는 힘의 크기가 아니에요.',
      '실제 날개는 이보다 빨리 돌 수 있어요. 움직임을 볼 수 있게 설명용 배율 72배로 줄였어요. 벌레 바퀴가 벌레 기어를 돌릴 만큼 나사줄이 비스듬하고 마찰이 작다고 보았어요. 모든 벌레 기어를 거꾸로 돌릴 수 있는 것은 아니에요. 값을 바꿀 때는 손으로 감지 않고 태엽의 힘이 같다고 보고 비교해요. 값을 바꿔도 원통의 자리는 그대로 이어져요. 빨간 화살표의 길이는 힘의 크기가 아니에요.'
    ];
    out.push({ label: '메모', value: memo[stage]! });
    return out;
  };

  const views = [
    { pos: [-2.65, 3.15, 4.75] as [number, number, number], target: [-0.32, 0.72, -0.02] as [number, number, number] },
    { pos: [-0.6, 2.95, 3.55] as [number, number, number], target: [-0.12, 0.92, 0.98] as [number, number, number] },
    { pos: [0, 1.55, 4.85] as [number, number, number], target: [-0.04, 1.36, 0] as [number, number, number] },
    { pos: [4.75, 2.1, -0.35] as [number, number, number], target: [0.85, 1.08, -0.55] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '태엽 오르골', hint: '손잡이로 태엽을 감은 뒤, 원통이 풀리면서 어떻게 변하는지 보세요.', view: views[0]! },
      { id: 'notes', label: '핀의 악보', hint: '핀이 어느 빗살을 놓는지 보세요. 같은 두께의 살은 짧을수록 높은 소리를 내요.', view: views[1]! },
      { id: 'pluck', label: '핀과 빗살', hint: '핀이 살에 닿아 들어 올려요. 핀이 살의 끝을 벗어난 순간부터 떨림이 어떻게 줄어드나요?', view: views[2]! },
      { id: 'governor', label: '빠르기 조절', hint: '원통 한 바퀴에 날개는 72바퀴 돌아요. 날개의 넓이를 바꾸면 빠르기가 어떻게 달라지나요?', view: views[3]! }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'area', label: '날개넓이 (처음 값 = 100%)', min: 50, max: 200, step: 10, value: 100, unit: '%' }],
    presets: [
      { label: '절반', values: { area: 50 } },
      { label: '처음 값', values: { area: 100 } },
      { label: '두 배', values: { area: 200 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'area') return;
      if (!manual) {
        aFrom = aLast;
        blendT = 0.03;
        manual = true;
      }
      area = Math.max(50, Math.min(200, Math.round(v / 10) * 10));
      apply();
    },
    resetControls(): void {
      if (manual) {
        aFrom = aLast;
        blendT = 0;
        // 3단계 조작 중이면 지금의 원통 자리에서 자동이 이어지게 시각을 맞춘다
        if (stage === 3 && phValid) tm = K.tOfPhi(phM);
      }
      manual = false;
      phValid = false;
      sndSync = true;
      area = 100;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      const sf = Math.sqrt(100 / areaNow());
      tm += dt * speed * sf;
      if (manual && stage === 3 && phValid) phM += K.omegaManual(100) * sf * dt * speed;
      if (blendT < BLEND) blendT = Math.min(BLEND, blendT + dt);
      apply();
      sndStep(speed);
    },
    view: views[0]!,
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
      for (const b of beams) b.geo.dispose();
      pluckBeam.geo.dispose();
      spiral.geo.dispose();
    }
  };
}
