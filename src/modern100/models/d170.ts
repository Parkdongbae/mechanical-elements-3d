// 170 연료 분사기 — 흡기 통로에 꽂히고 위에서 연료 관에 물리는 전자식 분사기.
// 코일에 전류가 흐르면 쇠심이 아마추어를 끌어 바늘이 들리고, 그동안만 노즐로 연료가 뿜어진다. 끊기면 용수철이 닫는다.
// 겉모습은 온전한 분사기, 코일·분사 단계는 앞쪽 반을 잘라 낸 단면. 설계표 170.md · 식 k170.ts. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, chrome, copper, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { extrude, hexPrism, lathe, merge, mesh, polygonFace, shapeFrom, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k170';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const HALF = Math.PI / 2;

// ───────────── 큰 치수(세계 좌표, 분사기 축 x = 0 · z = 0) ─────────────
const DUCT_Y = 0.9; //   흡기 통로 가운데 높이
const DUCT_RI = 0.55;
const DUCT_RO = 0.62;
const DUCT_X = 1.0; //   통로 반 길이
const RAIL_Y = 3.13; //  연료 관 가운데 높이
const RAIL_RI = 0.11;
const RAIL_RO = 0.15;
const TIP_Y = 1.4; //    분사구 끝
const SEAT_Y = 1.98; //  용수철 아래 받침(아마추어 속)
const PLUG_DIR = 30 * (Math.PI / 180); // 전선 꽂이가 뻗는 각

/** 닫힌 단면(r, y)을 한 바퀴 돌린 온 부품 */
function full(prof: V2[], mat: THREE.Material): THREE.Mesh {
  return mesh(lathe([...prof, prof[0]!], 64), mat);
}
/** 앞쪽 반을 잘라 낸 부품: 뒤 반 회전체 + 잘린 면 */
function half(prof: V2[], mat: THREE.Material, face: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(lathe([...prof, prof[0]!], 40, HALF, Math.PI), mat));
  const right = polygonFace(prof);
  const left = polygonFace(prof.map(([x, y]) => [-x, y] as V2).reverse());
  const f = mesh(merge([right, left]).translate(0, 0, 0.0006), face);
  g.add(f);
  return g;
}
/** 축이 x 인 회전체: 단면 (r, x). φ 90°~270° 가 뒤쪽 반, φ 270° 가 위 */
function latheX(prof: V2[], phi0 = 0, len = Math.PI * 2, segs = 48): THREE.BufferGeometry {
  const g = lathe([...prof, prof[0]!], segs, phi0, len);
  g.rotateZ(-HALF);
  return g;
}
const ring = (ri: number, ro: number, a: number, b: number): V2[] => [[ri, a], [ro, a], [ro, b], [ri, b]];
/** 잘린 면에 붙이는 네모 조각(z 평면) */
function strip(x0: number, x1: number, y0: number, y1: number, z: number): THREE.BufferGeometry {
  return polygonFace([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]).translate(0, 0, z);
}
function torusY(R: number, r: number, y: number, arc = Math.PI * 2, start = 0): THREE.BufferGeometry {
  const g = new THREE.TorusGeometry(R, r, 12, 48, arc);
  g.rotateZ(start);
  g.rotateX(-HALF); // 고리의 +y 쪽이 세계 −z(뒤)
  g.translate(0, y, 0);
  return g;
}
function tube(pts: [number, number, number][], r: number, segs = 48): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => v3(...p))), segs, r, 10, false);
}
/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
/** 결정적 난수(물방울마다 늘 같은 값) */
const rnd = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export default function buildD170(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(2.5, 1.7));

  // ───────────── 재질 ─────────────
  const matDuct = aluminum({ color: 0xb9c4cf, roughness: 0.55 });
  matDuct.side = THREE.DoubleSide;
  const matCutShell = paint(0xf2c79b, { roughness: 0.75, metalness: 0 });
  const matRail = steel({ color: 0xaeb8c2, roughness: 0.3 });
  matRail.side = THREE.DoubleSide;
  const matInlet = chrome({ roughness: 0.22 });
  const matHousing = steel({ color: 0xc3ccd6, roughness: 0.26 });
  const matBody = plastic(0x2b2f37, { roughness: 0.42 });
  const matPlug = plastic(0x6b7785, { roughness: 0.5 });
  const matCap = plastic(0x2f8f86, { roughness: 0.45 });
  const matCore = darkSteel({ color: 0x7b8794, roughness: 0.38 });
  const matCoreFace = paint(0x687482, { roughness: 0.5, metalness: 0.35 });
  const matArm = paint(0xd9711c, { roughness: 0.35, metalness: 0.35 });
  const matArmFace = paint(0xf08c1e, { roughness: 0.5, metalness: 0.2 });
  const matNeedle = paint(0xf6a53a, { roughness: 0.22, metalness: 0.55 });
  const matCoil = copper({ roughness: 0.3 });
  const matCoilFace = paint(0xd9844a, { roughness: 0.4, metalness: 0.5 });
  const matBobbin = plastic(0xe9e1c6, { roughness: 0.55 });
  const matSeal = rubber({ color: 0x3d2b22, roughness: 0.75 });
  const matFuel = glow(0xffc61a, 0.75);
  const matCur = glow(0x2f8fff, 1.1);
  const matDark = paint(0x2a2620, { roughness: 0.8, metalness: 0 });
  for (const m of [matCutShell, matCoreFace, matArmFace, matCoilFace, matDark]) m.side = THREE.DoubleSide;

  // ───────────── 흡기 통로(뒤쪽 반) + 분사기 자리 ─────────────
  const ductG = named(new THREE.Group(), 'intake');
  {
    const gap = 0.29; // 분사기 구멍 둘레에서 덜어 내는 각
    const wall = ring(DUCT_RI, DUCT_RO, -DUCT_X + 0.03, -0.175);
    const wallR = ring(DUCT_RI, DUCT_RO, 0.175, DUCT_X - 0.03);
    const mid = ring(DUCT_RI, DUCT_RO, -0.175, 0.175);
    const body = merge([latheX(wall, HALF, Math.PI), latheX(wallR, HALF, Math.PI), latheX(mid, HALF, Math.PI - gap)]);
    body.translate(0, DUCT_Y, 0);
    ductG.add(named(mesh(body, matDuct), 'ductWall'));
    // 양 끝 테(바닥에 닿는다) + 볼트
    const fl: THREE.BufferGeometry[] = [];
    const bolts: THREE.BufferGeometry[] = [];
    const faces: THREE.BufferGeometry[] = [
      strip(-DUCT_X + 0.03, DUCT_X - 0.03, DUCT_Y - DUCT_RO, DUCT_Y - DUCT_RI, 0.0008),
      strip(-DUCT_X + 0.03, -0.18, DUCT_Y + DUCT_RI, DUCT_Y + DUCT_RO, 0.0008),
      strip(0.18, DUCT_X - 0.03, DUCT_Y + DUCT_RI, DUCT_Y + DUCT_RO, 0.0008)
    ];
    for (const s of [-1, 1]) {
      const a = s * DUCT_X - 0.045;
      const b = s * DUCT_X + 0.045;
      fl.push(latheX(ring(DUCT_RI, 0.72, a, b), HALF, Math.PI).translate(0, DUCT_Y, 0));
      faces.push(strip(a, b, DUCT_Y - 0.72, DUCT_Y - DUCT_RI, 0.0012), strip(a, b, DUCT_Y + DUCT_RI, DUCT_Y + 0.72, 0.0012));
      for (const ang of [40, 90, 140]) {
        const t = (ang * Math.PI) / 180;
        const bolt = hexPrism(0.07, 0.04, false, true);
        bolt.rotateZ(-s * HALF);
        bolt.translate(b * (s > 0 ? 1 : 0) + a * (s < 0 ? 1 : 0) + s * 0.02, DUCT_Y + 0.67 * Math.cos(t), -0.67 * Math.sin(t));
        bolts.push(bolt);
      }
    }
    ductG.add(named(mesh(merge(fl), matDuct), 'flanges'));
    ductG.add(named(mesh(merge(bolts), darkSteel()), 'flangeBolts'));
    ductG.add(named(mesh(merge(faces), matCutShell), 'ductCut'));
    // 분사기가 꽂히는 자리
    const boss: V2[] = [[0.178, 1.47], [0.25, 1.47], [0.25, 1.665], [0.235, 1.68], [0.178, 1.68]];
    ductG.add(named(half(boss, matDuct, matCutShell), 'boss'));
  }
  setMM(ductG, { kind: 'block' });
  g.add(ductG);

  // ───────────── 연료 관(겉모습: 온 관 / 단면: 뒤쪽 반) ─────────────
  const railFull = named(new THREE.Group(), 'railFull');
  const railCut = named(new THREE.Group(), 'railCut');
  {
    const railProf = ring(RAIL_RI, RAIL_RO, -1.12, 0.62);
    railFull.add(mesh(latheX(railProf).translate(0, RAIL_Y, 0), matRail));
    const sides = merge([latheX(ring(RAIL_RI, RAIL_RO, -1.12, -0.1), HALF, Math.PI), latheX(ring(RAIL_RI, RAIL_RO, 0.1, 0.62), HALF, Math.PI)]);
    const mid = latheX(ring(RAIL_RI, RAIL_RO, -0.1, 0.1), HALF + 0.55, Math.PI - 0.55);
    railCut.add(mesh(merge([sides, mid]).translate(0, RAIL_Y, 0), matRail));
    railCut.add(
      mesh(
        merge([
          strip(-1.12, 0.62, RAIL_Y + RAIL_RI, RAIL_Y + RAIL_RO, 0.0008),
          strip(-1.12, -0.11, RAIL_Y - RAIL_RO, RAIL_Y - RAIL_RI, 0.0008),
          strip(0.11, 0.62, RAIL_Y - RAIL_RO, RAIL_Y - RAIL_RI, 0.0008)
        ]),
        matCutShell
      )
    );
    // 끝마개와 들어오는 쪽 너트(두 모습 함께)
    const end = latheX([[0, 0.62], [0.162, 0.62], [0.162, 0.7], [0.135, 0.73], [0, 0.73]]).translate(0, RAIL_Y, 0);
    g.add(named(mesh(end, matRail), 'railEnd'));
    const nut = hexPrism(0.31, 0.12, true, true, 0.11);
    nut.rotateZ(HALF);
    nut.translate(-1.17, RAIL_Y, 0);
    g.add(named(mesh(nut, darkSteel()), 'railNut'));
    // 분사기 윗머리를 감싸는 컵
    const cup: V2[] = [[0.15, 2.8], [0.168, 2.8], [0.178, 2.815], [0.178, 3.0], [0.15, 3.0]];
    railFull.add(full(cup, matRail));
    railCut.add(half(cup, matRail, matCutShell));
  }
  setMM(railFull, { kind: 'block' });
  setMM(railCut, { kind: 'block' });
  g.add(railFull, railCut);

  // ───────────── 분사기 바깥 껍질 ─────────────
  const shellFull = named(new THREE.Group(), 'injFull');
  const shellCut = named(new THREE.Group(), 'injCut');
  const addShell = (name: string, prof: V2[], mat: THREE.Material, face: THREE.Material): void => {
    shellFull.add(named(full(prof, mat), `${name}F`));
    shellCut.add(named(half(prof, mat, face), name));
  };
  // 아래 몸통(밀봉 고무 홈 → 얇은 관)
  addShell('valveBody', [[0.105, TIP_Y], [0.14, TIP_Y], [0.14, 1.555], [0.126, 1.558], [0.126, 1.608], [0.14, 1.612], [0.14, 1.8], [0.115, 1.83], [0.115, 2.15], [0.105, 2.15]], matHousing, matCutShell);
  // 자석 길이 되는 강철 겉통
  addShell('housing', [[0.115, 1.855], [0.21, 1.855], [0.226, 1.872], [0.226, 2.5], [0.205, 2.5], [0.205, 1.9], [0.115, 1.9]], matHousing, matCutShell);
  addShell('poleRing', [[0.105, 2.48], [0.205, 2.48], [0.205, 2.5], [0.226, 2.5], [0.226, 2.52], [0.105, 2.52]], matHousing, matCutShell);
  // 플라스틱 윗몸
  addShell('overmold', [[0.105, 2.52], [0.227, 2.52], [0.227, 2.27], [0.245, 2.27], [0.255, 2.285], [0.255, 2.58], [0.215, 2.66], [0.165, 2.72], [0.121, 2.72], [0.121, 2.66], [0.105, 2.66]], matBody, matCutShell);
  // 연료가 들어오는 윗관
  addShell('inlet', [[0.052, 2.66], [0.12, 2.66], [0.12, 2.8], [0.105, 2.815], [0.105, 2.978], [0.07, 2.978], [0.07, 2.72], [0.052, 2.7]], matInlet, matCutShell);
  addShell('tipCap', [[0.14, TIP_Y], [0.158, TIP_Y], [0.166, 1.412], [0.166, 1.462], [0.158, 1.47], [0.14, 1.47]], matCap, matCap);
  {
    // 밀봉 고무 둘(아래 = 통로 자리, 위 = 연료 관 컵)
    for (const [name, R, r, y] of [['oLow', 0.151, 0.026, 1.583], ['oHigh', 0.127, 0.022, 2.855]] as [string, number, number, number][]) {
      shellFull.add(named(mesh(torusY(R, r, y), matSeal), `${name}F`));
      const c = named(new THREE.Group(), name);
      c.add(mesh(torusY(R, r, y, Math.PI), matSeal));
      c.add(mesh(merge([-1, 1].map((s) => new THREE.CircleGeometry(r, 16).translate(s * R, y, 0.001))), matSeal));
      shellCut.add(c);
    }
    // 겉통 돌림 홈 띠
    shellFull.add(named(mesh(merge([torusY(0.227, 0.007, 1.94), torusY(0.227, 0.007, 2.22)]), darkSteel()), 'grooveF'));
  }
  setMM(shellFull, { kind: 'block' });
  setMM(shellCut, { kind: 'block' });
  g.add(shellFull, shellCut);

  // ───────────── 전선 꽂이(몸통과 한 몸) + 꽂은 전선 ─────────────
  const cx = Math.cos(PLUG_DIR);
  const cy = Math.sin(PLUG_DIR);
  const O: V2 = [0.19, 2.57];
  const along = (d: number, n = 0): [number, number] => [O[0] + cx * d - cy * n, O[1] + cy * d + cx * n];
  const block = (d0: number, d1: number, n: number, depth: number, c = 0.02): THREE.BufferGeometry =>
    extrude(shapeFrom([along(d0, -n), along(d1, -n), along(d1, n), along(d0, n)]), depth, c);
  const plugG = named(new THREE.Group(), 'plugG');
  {
    const socket = merge([block(0, 0.2, 0.082, 0.17), block(0.17, 0.215, 0.096, 0.2, 0.01)]);
    plugG.add(named(mesh(socket, matBody), 'socket'));
    const plug = merge([block(0.215, 0.4, 0.1, 0.205, 0.028), block(0.15, 0.33, 0.012, 0.09, 0.004).translate(-cy * 0.112, cx * 0.112, 0)]);
    plugG.add(named(mesh(plug, matPlug), 'plug'));
  }
  const WIRE: [number, number, number][] = [
    [...along(0.37), 0],
    [...along(0.5), 0],
    [0.86, 2.9, -0.02],
    [1.02, 2.72, -0.06],
    [1.06, 2.42, -0.1]
  ];
  {
    const w1 = tube(WIRE.map(([x, y, z]) => [x, y, z + 0.035] as [number, number, number]), 0.022);
    const w2 = tube(WIRE.map(([x, y, z]) => [x, y, z - 0.035] as [number, number, number]), 0.022);
    plugG.add(named(mesh(merge([w1, w2]), plastic(0x1f4f8f, { roughness: 0.4 })), 'wires'));
    const ends = [0.035, -0.035].map((dz) => new THREE.CylinderGeometry(0.012, 0.012, 0.04, 12).translate(1.06, 2.405, -0.1 + dz));
    plugG.add(named(mesh(merge(ends), matCoil), 'wireEnds'));
  }
  setMM(plugG, { kind: 'block' });
  g.add(plugG);

  // ───────────── 속 고정 부품: 쇠심 · 조절관 · 코일 · 노즐 ─────────────
  const inner = named(new THREE.Group(), 'innerG');
  inner.add(named(half([[0.05, 2.126], [0.105, 2.126], [0.105, 2.66], [0.05, 2.66]], matCore, matCoreFace), 'core'));
  inner.add(named(half([[0.022, 2.42], [0.0495, 2.42], [0.0495, 2.7], [0.022, 2.7]], steel(), steel()), 'adjuster'));
  inner.add(named(half([[0.022, 1.43], [0.1045, 1.43], [0.1045, 1.5], [0.07, 1.5]], chrome({ roughness: 0.2 }), matCutShell), 'seat'));
  inner.add(named(half([[0.022, TIP_Y], [0.1045, TIP_Y], [0.1045, 1.43], [0.022, 1.43]], darkSteel(), matCoreFace), 'nozzlePlate'));
  const bobbin: V2[] = [[0.116, 1.912], [0.2, 1.912], [0.2, 1.93], [0.119, 1.93], [0.119, 2.452], [0.2, 2.452], [0.2, 2.47], [0.116, 2.47]];
  inner.add(named(half(bobbin, matBobbin, matBobbin), 'bobbin'));
  const coilG = named(new THREE.Group(), 'coil');
  {
    const RS = [0.133, 0.16, 0.187];
    const TURNS = 19;
    const WR = 0.0118;
    const dots: THREE.BufferGeometry[] = [];
    const m4 = new THREE.Matrix4();
    for (const R of RS) {
      const inst = new THREE.InstancedMesh(torusY(R, WR, 0, Math.PI), matCoil, TURNS);
      inst.castShadow = true;
      for (let i = 0; i < TURNS; i++) {
        const y = 1.944 + (i * (2.438 - 1.944)) / (TURNS - 1);
        inst.setMatrixAt(i, m4.makeTranslation(0, y, 0));
        for (const s of [-1, 1]) dots.push(new THREE.CircleGeometry(WR, 14).translate(s * R, y, 0.0014));
      }
      coilG.add(inst);
    }
    coilG.add(mesh(merge(dots), matCoilFace));
    // 꽂이에서 코일로 내려가는 두 가닥
    const l1 = tube([[...along(0.22, 0.03), 0.008], [0.2, 2.605, 0.008], [0.172, 2.52, 0.008], [0.166, 2.455, 0.008], [0.16, 2.438, 0.004]], 0.01, 32);
    const l2 = tube([[...along(0.22, -0.03), 0.008], [0.225, 2.55, 0.008], [0.196, 2.49, 0.008], [0.187, 2.45, 0.008], [0.187, 2.43, 0.004]], 0.01, 32);
    coilG.add(mesh(merge([l1, l2]), matCoil));
  }
  inner.add(coilG);
  setMM(inner, { kind: 'block' });
  g.add(inner);

  // ───────────── 움직이는 묶음: 아마추어 + 바늘(y = 들림) ─────────────
  const needleG = named(new THREE.Group(), 'needleG');
  {
    const arm: V2[] = [[0, 1.9], [0.035, 1.9], [0.035, 1.86], [0.088, 1.86], [0.098, 1.87], [0.098, 2.05], [0.088, 2.06], [0.05, 2.06], [0.05, SEAT_Y], [0, SEAT_Y]];
    needleG.add(named(half(arm, matArm, matArmFace), 'armature'));
    // 아마추어 속 연료 길(비스듬한 구멍)
    const hole = (s: number): THREE.BufferGeometry =>
      polygonFace(
        (s > 0
          ? [[0.066, 1.862], [0.092, 1.862], [0.022, 1.978], [0.002, 1.978]]
          : [[-0.002, 1.978], [-0.022, 1.978], [-0.092, 1.862], [-0.066, 1.862]]) as V2[]
      ).translate(0, 0, 0.0016);
    needleG.add(named(mesh(merge([hole(1), hole(-1)]), matDark), 'armHole'));
    const prof: V2[] = [[0, 1.433]];
    for (let i = 1; i <= 10; i++) {
      const a = (i / 10) * (Math.PI * 0.72);
      prof.push([0.045 * Math.sin(a), 1.478 - 0.045 * Math.cos(a)]);
    }
    prof.push([0.03, 1.53], [0.03, 1.66], [0.042, 1.67], [0.042, 1.7], [0.03, 1.71], [0.03, 1.9], [0, 1.9]);
    needleG.add(named(mesh(lathe(prof, 32), matNeedle), 'needle'));
  }
  setMM(needleG, { kind: 'lever' });
  g.add(needleG);

  const spring = coilSpring('spring', 11, 0.035, 0.0075, 0x2fae6e);
  spring.group.rotation.z = HALF;
  spring.group.position.set(0, SEAT_Y, 0);
  g.add(spring.group);

  // 안쪽 거름망(윗관 속)
  const filterG = named(new THREE.Group(), 'filter');
  {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) parts.push(torusY(0.062 - i * 0.006, 0.0035, 2.94 - i * 0.035));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      parts.push(tube([[0.064 * Math.cos(a), 2.95, 0.064 * Math.sin(a)], [0.032 * Math.cos(a), 2.76, 0.032 * Math.sin(a)]], 0.0035, 4));
    }
    filterG.add(mesh(merge(parts), plastic(0xd9d3c2)));
  }
  setMM(filterG, { kind: 'block' });
  g.add(filterG);

  // ───────────── 힘 화살표(자석이 끄는 힘) ─────────────
  const pullG = named(new THREE.Group(), 'pullForce');
  {
    const m = glow(0x2f7fd8, 1);
    m.depthTest = false;
    for (const s of [-1, 1]) {
      const a = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.08, 12).translate(0, 0.04, 0), m);
      const h = mesh(new THREE.ConeGeometry(0.025, 0.045, 20).translate(0, 0.102, 0), m);
      for (const o of [a, h]) {
        o.position.set(s * 0.076, 0, 0.02);
        o.renderOrder = 6;
        o.castShadow = false;
        o.userData.noAO = true;
        pullG.add(o);
      }
    }
  }
  setMM(pullG, { kind: 'arrow' });
  g.add(pullG);

  // ───────────── 흐름: 연료 점(속) · 전류 점(전선 → 코일) · 분무 ─────────────
  const flowG = named(new THREE.Group(), 'flowG');
  const Z = 0.014;
  const toCurve = (p: [number, number][]): THREE.CurvePath<THREE.Vector3> => {
    const c = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i + 1 < p.length; i++) c.add(new THREE.LineCurve3(v3(p[i]![0], p[i]![1], Z), v3(p[i + 1]![0], p[i + 1]![1], Z)));
    return c;
  };
  const railPath = toCurve([[-1.08, RAIL_Y], [0, RAIL_Y], [0, 2.72]]);
  const downPath = (s: number): THREE.CurvePath<THREE.Vector3> =>
    toCurve([[0, 2.72], [0, 2.02], [s * 0.012, 1.975], [s * 0.078, 1.855], [s * 0.074, 1.56], [s * 0.056, 1.5]]);
  // 마지막 둘은 바늘이 들렸을 때만 보이는 길: 바늘 끝 → 받침 원뿔 → 노즐 구멍
  const seatPath = (s: number): THREE.CurvePath<THREE.Vector3> =>
    toCurve([[s * 0.056, 1.5], [s * 0.03, 1.452], [s * 0.008, 1.425], [0, TIP_Y]]);
  const paths = [railPath, downPath(-1), downPath(1), seatPath(-1), seatPath(1)];
  const COUNT = [14, 12, 12, 3, 3];
  const fuelDots = paths.map((_, i) => {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(i === 0 ? 0.02 : i < 3 ? 0.014 : 0.01, 10, 8), matFuel, COUNT[i]!);
    m.name = `fuel${i}`;
    m.userData.noAO = true;
    m.frustumCulled = false;
    flowG.add(m);
    return m;
  });
  const leadPath = new THREE.CatmullRomCurve3(
    [...[...WIRE].reverse().map(([x, y, z]) => [x, y, z + 0.035 + 0.024]), [...along(0.3), 0.108], [...along(0.2), 0.092], [0.2, 2.605, 0.022], [0.172, 2.52, 0.022], [0.163, 2.44, 0.022]].map((p) =>
      v3(p[0]!, p[1]!, p[2]!)
    )
  );
  const curDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.019, 10, 8), matCur, 12);
  curDots.name = 'current';
  curDots.userData.noAO = true;
  curDots.frustumCulled = false;
  flowG.add(curDots);
  const NDROP = 72;
  const LIFE = 0.42;
  const EMIT = LIFE / NDROP;
  const spray = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 10, 8), matFuel, NDROP);
  spray.name = 'spray';
  spray.userData.noAO = true;
  spray.frustumCulled = false;
  flowG.add(spray);
  setMM(flowG, { kind: 'flow' });
  g.add(flowG);

  // ───────────── 지시선 끝 ─────────────
  const tRail = tip('tipRail', g, -0.45, RAIL_Y - 0.02, RAIL_RO);
  const tNozzle0 = tip('tipNozzle0', g, -0.1, 1.43, 0.13);
  const tNozzle = tip('tipNozzle', g, -0.07, 1.415, 0.003);
  const tSpray = tip('tipSpray', g, 0.07, 1.12, 0.01);
  const tNeedle = tip('tipNeedle', needleG, 0.028, 1.62, 0.012);
  const tArm = tip('tipArm', needleG, -0.08, 1.93, 0.004);
  const tCore = tip('tipCore', g, -0.085, 2.34, 0.004);
  const tCoil = tip('tipCoil', g, 0.16, 2.2, 0.004);
  const tSpring = tip('tipSpring', g, -0.03, 2.36, 0.03);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    p: [number, number, number];
    when?: 'spray';
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '연료 관', target: tRail, k: 1.05, p: [-0.6, 2.62, 0.3] },
    { st: 0, text: '노즐', target: tNozzle0, k: 1.05, p: [-0.66, 1.82, 0.3] },
    { st: 0, text: '분사', target: tSpray, k: 1.05, p: [0.6, 1.14, 0.3], when: 'spray' },
    { st: 1, text: '코일', target: tCoil, k: 0.44, p: [0.53, 2.22, 0.1] },
    { st: 1, text: '용수철', target: tSpring, k: 0.44, p: [-0.52, 2.55, 0.1] },
    { st: 1, text: '쇠심', target: tCore, k: 0.44, p: [-0.54, 2.29, 0.1] },
    { st: 1, text: '아마추어', target: tArm, k: 0.44, p: [-0.56, 1.88, 0.1] },
    { st: 2, text: '바늘', target: tNeedle, k: 0.44, p: [0.48, 1.74, 0.1] },
    { st: 2, text: '노즐', target: tNozzle, k: 0.44, p: [-0.48, 1.3, 0.1] },
    { st: 2, text: '분사', target: tSpray, k: 0.44, p: [0.5, 1.1, 0.1], when: 'spray' }
  ];
  const wraps: THREE.Group[] = TAGS.map((td) => {
    const w = named(new THREE.Group(), `label_${td.st}_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(...td.p);
    g.add(w);
    return w;
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  type Mode = 'auto' | 'manual' | 'return';
  let mode: Mode = 'auto';
  let pCur = 0;
  let pTgt = 0;
  let fuelU = 0; // 연료 점이 나아간 거리(분사 중에만 늘어난다)
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  const pNow = (): number => (mode === 'auto' ? K.cur(tm) : pCur);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();

  const apply = (): void => {
    const p = pNow();
    const h = K.lift(p);
    const cut = stage !== 0;
    shellFull.visible = !cut;
    shellCut.visible = cut;
    railFull.visible = !cut;
    railCut.visible = cut;
    inner.visible = cut;
    needleG.visible = cut;
    spring.group.visible = cut;
    filterG.visible = cut;
    needleG.position.y = h;
    spring.group.position.y = SEAT_Y + h;
    spring.set(K.SPRING - h);

    // 전류가 흐르는 동안 감긴 줄의 잘린 면이 따뜻하게 밝아진다
    matCoilFace.emissive.setHex(0xa04a08).multiplyScalar(cut ? p * 0.55 : 0);
    pullG.visible = cut && p > 0.15;
    pullG.position.y = 1.96 + h;
    pullG.scale.set(1, 0.35 + 0.65 * p, 1);

    // 연료 점: 겉모습에서는 관 속이라 숨긴다. 닫혀 있으면 그 자리에 멈춘다
    for (let i = 0; i < fuelDots.length; i++) {
      const im = fuelDots[i]!;
      im.visible = cut && (i < 3 || K.spraying(h));
      const len = paths[i]!.getLength();
      for (let k = 0; k < COUNT[i]!; k++) {
        const u = K.mod(k / COUNT[i]! + fuelU / len, 1);
        paths[i]!.getPointAt(u, pos);
        m4.makeTranslation(pos.x, pos.y, pos.z);
        im.setMatrixAt(k, m4);
      }
      im.instanceMatrix.needsUpdate = true;
    }

    // 전류 점: 전선을 타고 꽂이 → 코일
    curDots.visible = p > 0.05;
    for (let k = 0; k < 12; k++) {
      const u = K.mod(k / 12 + tm * 0.55, 1);
      leadPath.getPointAt(u, pos);
      const s = 0.4 + 0.6 * p;
      m4.compose(pos, q, scl.set(s, s, s));
      curDots.setMatrixAt(k, m4);
    }
    curDots.instanceMatrix.needsUpdate = true;

    // 분무: 노즐을 나온 때(e)에 바늘이 열려 있던 물방울만 남아 떨어진다
    const n = Math.floor(tm / EMIT);
    let any = false;
    for (let j = 0; j < NDROP; j++) {
      const id = n - j;
      const e = id * EMIT;
      const age = tm - e;
      const open = mode === 'auto' ? K.spraying(K.lift(K.cur(e))) : K.spraying(h);
      const slot = K.mod(id, NDROP);
      let s = 0;
      pos.set(0, TIP_Y, 0);
      if (open && age >= 0 && age < LIFE) {
        const d = 0.012 + age * 2.0;
        const ang = 0.23 * Math.sqrt(rnd(id));
        const az = rnd(id + 0.5) * Math.PI * 2;
        const rr = d * Math.tan(ang);
        pos.set(rr * Math.cos(az), TIP_Y - d, rr * Math.sin(az));
        s = (0.45 + 0.75 * Math.min(1, age / 0.12)) * (age > LIFE * 0.8 ? (LIFE - age) / (LIFE * 0.2) : 1);
        any = true;
      }
      m4.compose(pos, q, scl.set(s, s * 1.5, s));
      spray.setMatrixAt(slot, m4);
    }
    spray.instanceMatrix.needsUpdate = true;
    spray.visible = any;

    // 「분사」 이름표는 물방울이 지시선 끝까지 내려온 뒤에
    const open = K.spraying(h) && (mode !== 'auto' || K.spraying(K.lift(K.cur(tm - 0.14))));
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage && (TAGS[i]!.when !== 'spray' || open);
  };

  /** 정지 중에는 update 가 오지 않으므로 목표 자세로 바로 간다 */
  const settle = (): void => {
    if (mode === 'auto' || !stopped()) return;
    if (mode === 'return') mode = 'auto';
    else if (pCur === pTgt) return;
    pCur = pTgt;
    apply();
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    settle();
    const p = pNow();
    const h = K.lift(p);
    const out: MovementNote[] = [];
    out.push({ label: '전류', value: `${(p * 100).toFixed(0)}%` });
    out.push({ label: '바늘 들림', value: `${((h / K.LIFT) * 0.1).toFixed(2)}mm` });
    out.push({ label: '분사', value: K.spraying(h) ? '함' : '멈춤' });
    out.push({ label: '단계', value: mode === 'auto' ? K.phaseOf(tm) : '분사 조절 중' });
    const principle = [
      '전자석이 바늘을 들어 올리는 동안만 연료가 뿜어져요.',
      '코일에 전기가 흐르면 아마추어가 들려 용수철이 눌려요.',
      '바늘이 노즐 구멍을 열면 연료가 물방울로 뿜어져요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    if (mode !== 'auto' && p > 0.05 && !K.spraying(h)) out.push({ label: '메모', value: '전류가 약하면 전자석이 용수철을 못 이겨 바늘이 안 들려요.' });
    out.push({ label: '메모', value: '바늘 들림과 물방울 크기는 보기 쉽게 크게 그렸어요(실물 들림은 0.1mm 안팎이에요).' });
    if (stage === 0) out.push({ label: '메모', value: '노란 물방울은 연료, 파란 점은 전선에 흐르는 전류예요. 흡기 통로는 앞쪽 반을 잘라 냈어요.' });
    else out.push({ label: '메모', value: '노란색은 연료, 파란색은 전류와 자석이 끄는 힘이에요. 속을 보이려고 앞쪽 반을 잘라 냈어요.' });
    out.push({ label: '메모', value: '코일은 실물보다 굵은 줄로 적게 감고, 전선은 중간에서 잘라 그렸어요.' });
    return out;
  };

  const VIEW0 = { pos: [1.25, 2.5, 5.2] as [number, number, number], target: [0.03, 1.73, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '전자석이 바늘을 들어 올리는 동안만 연료가 뿜어져요.', view: VIEW0 },
      { id: 'coil', label: '코일', hint: '코일에 전기가 흐르면 아마추어가 들려 용수철이 눌려요.', view: { pos: [0.1, 2.38, 2.25], target: [0, 2.28, 0] } },
      { id: 'spray', label: '분사', hint: '바늘이 노즐 구멍을 열면 연료가 물방울로 뿜어져요.', view: { pos: [0.1, 1.58, 2.1], target: [0, 1.43, 0] } }
    ],
    setStage,
    controls: [{ id: 'inj', label: '분사', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '멈춤', values: { inj: 0 } },
      { label: '반', values: { inj: 50 } },
      { label: '분사', values: { inj: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'inj') return;
      if (mode === 'auto') pCur = K.cur(tm);
      mode = 'manual';
      pTgt = K.clamp(v, 0, 100) / 100;
      if (stopped()) pCur = pTgt;
      apply();
    },
    resetControls(): void {
      if (mode === 'auto') return;
      mode = stopped() ? 'auto' : 'return';
      apply();
    },
    isManual: () => {
      settle();
      return mode === 'manual';
    },
    followPoint: () => {
      settle();
      return null;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      if (mode !== 'auto') {
        const goal = mode === 'return' ? K.cur(tm) : pTgt;
        const step = Math.abs(dt * speed) * 2.5;
        pCur = Math.abs(goal - pCur) <= step ? goal : pCur + Math.sign(goal - pCur) * step;
        if (mode === 'return' && pCur === goal) mode = 'auto';
      }
      if (K.spraying(K.lift(pNow()))) fuelU += dt * speed * 0.45;
      apply();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
