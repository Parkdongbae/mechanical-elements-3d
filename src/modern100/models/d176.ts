// 176 닻 감는 장치 — 선미의 손 닻감개. 크랭크가 축을 돌리면 홈 바퀴의 이가 눕힌 링크를 걸어
// 사슬을 끌어 올리고, 같은 축의 멈춤 톱니바퀴에 멈춤쇠가 걸려 닻 무게의 뒤돌림을 막는다.
// 설계표 docs/modern100-sheets/176.md · 식 kit/k176.ts. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { leaderTo, setMM, tag } from '../../mm507/kit';
import { castIron,darkSteel, glow, paint, rubber, steel, wood } from '../../models/materials';
import { circlePath, extrude, hexPrism, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k176';

const D = Math.PI / 180;
const PURPLE = 0x7a4fd0;
const DECK = 1.08; // 갑판 윗면
const WATER = 0.36;
const BOTTOM = -0.52; // 물 덩어리 바닥
const LIFT_Y = 0.54; // 물 바닥이 화면 바닥 위에 오도록 전체를 올린 높이
const BOW = -1.95; // 배를 자른 앞쪽 끝
const CUT = 0xf2c79b;
const CRANK_R = 0.36;
const PSI0 = -40; // 감기 전 크랭크 방향(도)
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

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

/** xy 모양을 z0~z1 두께의 판으로(모서리 c 모따기) */
function plate(shape: THREE.Shape, z0: number, z1: number, c = 0.005, segs = 24): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, c, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
/** 축이 z 인 회전체: 단면 (r, z) */
function lathZ(profile: V2[], segs = 40): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateX(Math.PI / 2);
  return g;
}
const rodZ = (r: number, z0: number, z1: number, c = 0.004, segs = 32): THREE.BufferGeometry => lathZ(rodProfile(r, z0, z1, c, c), segs);
function disc(r: number, holes: THREE.Path[] = []): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, 0, r, 0, Math.PI * 2, false);
  s.holes.push(...holes);
  return s;
}
function nutZ(x: number, y: number, z: number, af = 0.04): THREE.BufferGeometry {
  const g = hexPrism(af, 0.02, false, true);
  g.rotateX(Math.PI / 2);
  g.computeBoundingBox();
  g.translate(x, y, z - g.boundingBox!.min.z);
  return g;
}
function nutY(x: number, y: number, z: number, af = 0.04): THREE.BufferGeometry {
  const g = hexPrism(af, 0.022, false, true);
  g.computeBoundingBox();
  g.translate(x, y - g.boundingBox!.min.y, z);
  return g;
}

/** 쇠사슬 링크 하나: x 축이 당기는 방향, x-y 평면에 선 타원 고리 */
function linkGeo(): THREE.BufferGeometry {
  const r = (K.LINK_W - K.WIRE) / 2;
  const a = (K.PITCH + K.WIRE) / 2 - r;
  const pts: THREE.Vector3[] = [];
  const N = 10;
  for (let i = 0; i <= N; i++) {
    const t = -Math.PI / 2 + (Math.PI * i) / N;
    pts.push(v3(a + r * Math.cos(t), r * Math.sin(t), 0));
  }
  for (let i = 0; i <= N; i++) {
    const t = Math.PI / 2 + (Math.PI * i) / N;
    pts.push(v3(-a + r * Math.cos(t), r * Math.sin(t), 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  return new THREE.TubeGeometry(curve, 48, K.WIRE / 2, 10, true);
}

/** 홈 바퀴의 옆 판 윤곽: 안반지름 .17 인 정10각형에서, 선 링크 쪽 변마다 이가 솟는다 */
function pocketShape(): THREE.Shape {
  const H = 0.17;
  const pts: V2[] = [];
  const corner = (ang: number): V2 => [(H / Math.cos(18 * D)) * Math.cos(ang * D), (H / Math.cos(18 * D)) * Math.sin(ang * D)];
  // 각이 커지는(반시계) 차례. 변 m 의 가운데 각 = 162 − 36m
  for (let j = 0; j < 10; j++) {
    const m = (9 - j + 10) % 10;
    const mid = 162 - 36 * m;
    pts.push(corner(mid - 18));
    if ((K.K0 + m) % 2 !== 0) {
      const n: V2 = [Math.cos(mid * D), Math.sin(mid * D)];
      const t: V2 = [-n[1], n[0]];
      for (const [u, r] of [
        [-0.022, H],
        [-0.012, 0.228],
        [0.012, 0.228],
        [0.022, H]
      ] as V2[])
        pts.push([n[0] * r + t[0] * u, n[1] * r + t[1] * u]);
    }
  }
  const s = shapeFrom(pts);
  s.holes.push(circlePath(0, 0, 0.031));
  return s;
}

/** 멈춤 톱니바퀴 윤곽 */
function ratchetShape(): THREE.Shape {
  const pts: V2[] = [];
  for (let k = 0; k < K.TEETH; k++) {
    const a = K.FACE0 + K.CLICK * k;
    for (const da of [0, 3, 6, 9, K.CLICK - 0.05]) {
      const r = K.R_TIP - (K.R_TIP - K.R_ROOT) * (da / K.CLICK);
      pts.push([r * Math.cos((a + da) * D), r * Math.sin((a + da) * D)]);
    }
  }
  const s = shapeFrom(pts);
  s.holes.push(circlePath(0, 0, 0.031));
  for (let i = 0; i < 5; i++) s.holes.push(circlePath(0.093 * Math.cos((i * 72 + 18) * D), 0.093 * Math.sin((i * 72 + 18) * D), 0.026));
  return s;
}

/** 굽은 화살(반지름 r, a0 에서 a1 까지 반시계) */
function arcArrow(r: number, a0: number, a1: number, m: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const span = (a1 - a0) * D;
  const t = new THREE.TorusGeometry(r, 0.014, 8, 32, span);
  t.rotateZ(a0 * D);
  const head = new THREE.ConeGeometry(0.042, 0.095, 16);
  const tx = -Math.sin(a1 * D);
  const ty = Math.cos(a1 * D);
  head.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(tx, ty, 0)));
  head.translate(r * Math.cos(a1 * D) + tx * 0.04, r * Math.sin(a1 * D) + ty * 0.04, 0);
  g.add(mesh(t, m), mesh(head, m));
  return g;
}
/** 곧은 화살(+y 방향, 길이 len) */
function lineArrow(len: number, m: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const bar = new THREE.CylinderGeometry(0.016, 0.016, len - 0.09, 12);
  bar.translate(0, (len - 0.09) / 2, 0);
  const head = new THREE.ConeGeometry(0.047, 0.09, 16);
  head.translate(0, len - 0.045, 0);
  g.add(mesh(bar, m), mesh(head, m));
  return g;
}
function asArrow(g: THREE.Group): THREE.Group {
  g.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
    o.userData.noAO = true;
  });
  return setMM(g, { kind: 'arrow' });
}

export default function buildD176(): ModernModel {
  const outer = new THREE.Group();
  const g = named(new THREE.Group(), 'boat');
  g.position.y = LIFT_Y;
  outer.add(g);

  // ───────────── 재질 ─────────────
  const matHull = paint(0xe9e6de, { roughness: 0.55, metalness: 0.02 });
  const matSide = paint(0x2f5b8c, { roughness: 0.4, metalness: 0.05 });
  const matRail = steel({ roughness: 0.25 });
  const matTrim = wood(0x8a5a34);
  const matCut = paint(CUT, { roughness: 0.8, metalness: 0 });
  const matDeck = wood(0xb98755);
  const matSeam = paint(0x5c4330, { roughness: 0.8, metalness: 0 });
  const matWater = paint(0x4f9bc4, { roughness: 0.25, metalness: 0.05 });
  const matFoam = paint(0xdff1f8, { roughness: 0.6, metalness: 0 });
  const matBody = paint(0xd5dbe0, { roughness: 0.35, metalness: 0.35 });
  const matBack = paint(0xaab4bd, { roughness: 0.4, metalness: 0.35 });
  const matGyp = paint(0xd09a45, { roughness: 0.34, metalness: 0.55 });
  const matGypIn = paint(0x8a5a24, { roughness: 0.45, metalness: 0.5 }); // 홈 바닥(안쪽)
  const matChain = steel();
  const matAnchor = castIron({ color: 0x3f464d });
  const matShaft = steel();
  const matRatchet = darkSteel();
  const matPawl = paint(0xf08c1e, { roughness: 0.38, metalness: 0.2 });
  const matNut = darkSteel();
  const matGrip = rubber();

  const part = (geo: THREE.BufferGeometry, m: THREE.Material, name: string, parent: THREE.Object3D = g): THREE.Mesh =>
    named(mesh(geo, m, parent), name);

  // ───────────── 물(뒤쪽을 잘라 본 단면) ─────────────
  {
    const wave = (x0: number, x1: number, y: number): V2[] => {
      const p: V2[] = [];
      const n = 40;
      for (let i = 0; i <= n; i++) {
        const x = x1 + ((x0 - x1) * i) / n;
        p.push([x, y + 0.012 * Math.sin(x * 17)]);
      }
      return p;
    };
    const back = shapeFrom([[BOW, BOTTOM], [1.5, BOTTOM], ...wave(BOW, 1.5, WATER)]);
    part(plate(back, -0.72, -0.462, 0.004), matWater, 'water');
    // 배 밑과 배 뒤의 물(배 옆모습을 파낸 모양)
    const side = shapeFrom([[BOW, BOTTOM], [1.5, BOTTOM], ...wave(0.35, 1.5, WATER), [0.27, 0.14], [0.12, 0.0], [-0.1, -0.055], [-0.45, -0.075], [BOW, -0.075]]);
    part(plate(side, -0.462, -0.3, 0), matWater, 'waterSide');
    const foam: THREE.BufferGeometry[] = [];
    for (const [x, z, l] of [
      [0.6, -0.36, 0.16],
      [1.22, -0.4, 0.14],
      [0.9, -0.55, 0.2],
      [-1.2, -0.6, 0.14]
    ] as [number, number, number][])
      foam.push(new THREE.CapsuleGeometry(0.008, l, 3, 8).rotateZ(Math.PI / 2).translate(x, WATER + 0.014, z));
    part(merge(foam), matFoam, 'foam');
  }

  // ───────────── 배 뒤끝(앞을 잘라 속을 보인다) ─────────────
  // 둥글게 들린 배 밑과 뒤로 기운 뒤판 — 앞쪽(왼쪽)은 배가 이어지다 잘린 곳
  const keel = (d: number): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(BOW, 1.02);
    s.lineTo(BOW, -0.075 + d);
    s.lineTo(-0.5, -0.075 + d);
    s.bezierCurveTo(0.05, -0.075 + d, 0.24 - d, 0.03 + d, 0.31 - d, 0.3);
    s.quadraticCurveTo(0.38 - d, 0.6, 0.43 - d, 1.02);
    s.closePath();
    return s;
  };
  const hullShell = new THREE.Shape();
  hullShell.moveTo(BOW, -0.075);
  hullShell.lineTo(-0.5, -0.075);
  hullShell.bezierCurveTo(0.05, -0.075, 0.24, 0.03, 0.31, 0.3);
  hullShell.quadraticCurveTo(0.38, 0.6, 0.43, 1.02);
  hullShell.lineTo(0.378, 1.02);
  hullShell.quadraticCurveTo(0.328, 0.6, 0.258, 0.3);
  hullShell.bezierCurveTo(0.2, 0.09, 0.02, -0.023, -0.5, -0.023);
  hullShell.lineTo(BOW, -0.023);
  hullShell.closePath();
  part(plate(hullShell, -0.402, 0.26, 0, 32), matSide, 'hull');
  part(plate(hullShell, 0.26, 0.268, 0, 32), matCut, 'hullCut');
  part(plate(keel(0), -0.462, -0.418, 0, 32), matSide, 'hullBack');
  part(plate(keel(0.03), -0.418, -0.4, 0, 32), matHull, 'hullLining');
  // 사슬 창고: 바닥판과 칸막이(아래는 배 밑의 빈 곳)
  {
    const sole = roundedRect(-1.36, 0.375, 0.262, 0.415, 0.004);
    const wall = roundedRect(-1.4, -0.02, -1.36, 1.02, 0.004);
    part(merge([plate(sole, -0.4, 0.256, 0), plate(wall, -0.4, 0.256, 0)]), matHull, 'locker');
    part(merge([plate(sole, 0.256, 0.266, 0), plate(wall, 0.256, 0.266, 0)]), matCut, 'lockerCut');
  }
  // 뱃전: 앞쪽으로 갈수록 높아지는 턱과 나무 덮개, 난간
  {
    const sheer = (x: number): number => DECK + 0.07 + 0.075 * Math.max(0, (0.42 - x) / (0.42 - BOW)) ** 1.6;
    const top: V2[] = [];
    for (let i = 0; i <= 24; i++) top.push([BOW + ((0.43 - BOW) * i) / 24, 0]);
    const wall = shapeFrom([[BOW, 1.03], [0.43, 1.03], [0.445, DECK + 0.07], ...[...top].reverse().map(([x]): V2 => [x, sheer(x)])]);
    part(plate(wall, -0.49, -0.462, 0.004), matSide, 'bulwark');
    const cap = shapeFrom([...top.map(([x]): V2 => [x, sheer(x) - 0.004]), [0.47, DECK + 0.066], [0.47, DECK + 0.092], ...[...top].reverse().map(([x]): V2 => [x, sheer(x) + 0.022])]);
    part(plate(cap, -0.505, -0.447, 0.005), matTrim, 'capRail');
    const rails: THREE.BufferGeometry[] = [];
    const xs = [-1.8, -1.05, -0.3, 0.38];
    for (const x of xs) {
      const y0 = sheer(x);
      rails.push(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 14).translate(x, y0 + 0.18, -0.476));
      rails.push(lathe([[0, 0], [0.032, 0], [0.032, 0.01], [0.014, 0.022], [0, 0.022]], 24).translate(x, y0 + 0.02, -0.476));
    }
    for (const h of [0.2, 0.36]) {
      const pts = [v3(BOW, sheer(BOW) + h, -0.476), ...xs.map((x) => v3(x, sheer(x) + h, -0.476))];
      rails.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, h > 0.3 ? 0.014 : 0.009, 10, false));
    }
    rails.push(new THREE.SphereGeometry(0.016, 14, 10).translate(0.38, sheer(0.38) + 0.36, -0.476));
    part(merge(rails), matRail, 'handrail');
  }

  // 갑판(사슬이 내려가는 구멍)
  {
    const s = shapeFrom([
      [BOW, -0.27],
      [0.45, -0.27],
      [0.45, 0.462],
      [BOW, 0.462]
    ]);
    s.holes.push(circlePath(K.DROP_X, 0, 0.078)); // 윤곽의 y = 세계 −z
    const d = extrude(s, 0.06, 0.006, 32);
    d.rotateX(-Math.PI / 2);
    d.translate(0, DECK - 0.03, 0);
    part(d, matDeck, 'deck');
    const seams: THREE.BufferGeometry[] = [];
    for (const z of [-0.35, -0.23, -0.11, 0.17]) seams.push(new THREE.BoxGeometry(2.36, 0.003, 0.007).translate(-0.75, DECK + 0.0006, z));
    part(merge(seams), matSeam, 'seams');
  }
  // 사슬 구멍 쇠테와 짧은 관
  {
    const pipe = lathe(
      [
        [0.072, -0.16],
        [0.082, -0.16],
        [0.082, 0],
        [0.098, 0],
        [0.098, 0.016],
        [0.072, 0.022],
        [0.072, -0.16]
      ],
      40
    );
    pipe.translate(K.DROP_X, DECK, 0);
    part(pipe, matBody, 'chainPipe');
  }

  // ───────────── 닻감개 몸(앞뒤 받침 두 장) ─────────────
  const CX = K.CX;
  const CY = K.CY;
  const foot = (z0: number, z1: number): THREE.BufferGeometry => plate(roundedRect(CX - 0.17, DECK, CX + 0.21, DECK + 0.05, 0.014), z0, z1);
  const cheek = (arm: boolean): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(CX - 0.13, DECK + 0.04);
    s.lineTo(CX + 0.17, DECK + 0.04);
    s.quadraticCurveTo(CX + 0.07, DECK + 0.25, CX + 0.075, CY - 0.02);
    if (arm) {
      const px = CX + K.PIVOT.x;
      const py = CY + K.PIVOT.y;
      s.lineTo(px + 0.03, py - 0.03);
      s.absarc(px, py, 0.042, -45 * D, 135 * D, false);
      s.quadraticCurveTo(CX + 0.02, CY + 0.13, CX - 0.02, CY + 0.072);
    } else s.lineTo(CX + 0.045, CY + 0.06);
    s.absarc(CX, CY, 0.076, (arm ? 105 : 55) * D, 190 * D, false);
    s.quadraticCurveTo(CX - 0.07, DECK + 0.25, CX - 0.13, DECK + 0.04);
    s.holes.push(circlePath(CX, CY, 0.031));
    return s;
  };
  part(merge([plate(cheek(false), -0.138, -0.1), foot(-0.19, -0.09)]), matBack, 'cheekBack');
  part(merge([rodZ(0.055, -0.152, -0.138).translate(CX, CY, 0), nutY(CX - 0.12, DECK + 0.05, -0.165), nutY(CX + 0.16, DECK + 0.05, -0.165)]), matNut, 'backBolts');
  const frontG = named(new THREE.Group(), 'frontG'); // 2단계(바퀴)에서 치우는 앞 덮개
  g.add(frontG);
  part(merge([plate(cheek(true), 0.1, 0.138), foot(0.09, 0.19)]), matBody, 'cheekFront', frontG);
  part(merge([nutY(CX - 0.12, DECK + 0.05, 0.165), nutY(CX + 0.16, DECK + 0.05, 0.165), lathZ([[0.031, 0.138], [0.058, 0.138], [0.052, 0.15], [0.031, 0.15], [0.031, 0.138]]).translate(CX, CY, 0)]), matNut, 'frontBolts', frontG);
  part(merge([rodZ(0.016, 0.138, 0.208).translate(CX + K.PIVOT.x, CY + K.PIVOT.y, 0), nutZ(CX + K.PIVOT.x, CY + K.PIVOT.y, 0.207, 0.038)]), matNut, 'pawlPin', frontG);

  // ───────────── 돌아가는 축 묶음: 축 · 홈 바퀴 · 톱니바퀴 ─────────────
  const rot = named(new THREE.Group(), 'rotor');
  rot.position.set(CX, CY, 0);
  g.add(rot);
  part(rodZ(0.029, -0.165, 0.305), matShaft, 'axle', rot);
  {
    const poc = pocketShape();
    const flangeHoles = (): THREE.Path[] => {
      const h = [circlePath(0, 0, 0.031)];
      for (let i = 0; i < 5; i++) h.push(circlePath(0.11 * Math.cos((i * 72 + 36) * D), 0.11 * Math.sin((i * 72 + 36) * D), 0.033));
      return h;
    };
    part(plate(poc, -0.061, -0.022, 0.002, 8), matGyp, 'wildcat', rot);
    part(plate(disc(0.214, flangeHoles()), -0.079, -0.061, 0.005, 48), matGypIn, 'backFlange', rot);
    part(lathZ([[0.031, -0.023], [0.122, -0.023], [0.122, 0.023], [0.031, 0.023], [0.031, -0.023]], 48), matGypIn, 'grooveCore', rot);
  }
  part(plate(pocketShape(), 0.022, 0.061, 0.002, 8), matGyp, 'pockets', rot);
  const frontFlange = part(
    merge([
      plate(disc(0.214, [circlePath(0, 0, 0.031), ...[0, 1, 2, 3, 4].map((i) => circlePath(0.125 * Math.cos((i * 72 + 36) * D), 0.125 * Math.sin((i * 72 + 36) * D), 0.042))]), 0.061, 0.079, 0.005, 48),
      lathZ([[0.031, 0.079], [0.064, 0.079], [0.056, 0.094], [0.031, 0.094], [0.031, 0.079]])
    ]),
    matGyp,
    'frontFlange',
    rot
  );
  const ratchet = part(plate(ratchetShape(), 0.16, 0.2, 0.003, 4), matRatchet, 'ratchet', rot);
  const ratchetHub = part(lathZ([[0.031, 0.15], [0.05, 0.15], [0.05, 0.212], [0.031, 0.212], [0.031, 0.15]]), matShaft, 'ratchetHub', rot);

  // 크랭크
  const crank = named(new THREE.Group(), 'crank');
  rot.add(crank);
  {
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.058, 90 * D, 270 * D, false);
    s.lineTo(CRANK_R, -0.034);
    s.absarc(CRANK_R, 0, 0.034, -90 * D, 90 * D, false);
    s.closePath();
    s.holes.push(circlePath(0, 0, 0.03));
    part(plate(s, 0.252, 0.29, 0.008), matBody, 'crankArm', crank);
    part(merge([rodZ(0.04, 0.29, 0.302, 0.003), nutZ(0, 0, 0.302, 0.05), rodZ(0.014, 0.28, 0.45).translate(CRANK_R, 0, 0), rodZ(0.028, 0.436, 0.452).translate(CRANK_R, 0, 0)]), matNut, 'crankPins', crank);
    const grip = lathZ(
      [
        [0.015, 0.292],
        [0.034, 0.296],
        [0.036, 0.308],
        [0.029, 0.33],
        [0.033, 0.37],
        [0.029, 0.41],
        [0.036, 0.428],
        [0.031, 0.436],
        [0.015, 0.436],
        [0.015, 0.292]
      ],
      32
    );
    grip.translate(CRANK_R, 0, 0);
    part(grip, matGrip, 'grip', crank);
  }

  // ───────────── 멈춤쇠 ─────────────
  const seat0 = K.pawlSeat(0);
  const pawlG = named(new THREE.Group(), 'pawl');
  pawlG.position.set(CX + K.PIVOT.x, CY + K.PIVOT.y, 0);
  g.add(pawlG);
  {
    const nx = K.PAWL_L * Math.cos(seat0 * D);
    const ny = K.PAWL_L * Math.sin(seat0 * D);
    // 바퀴 중심을 기준으로 한 극좌표 → 멈춤쇠 축 기준
    const P = (r: number, a: number): V2 => [r * Math.cos(a * D) - K.PIVOT.x, r * Math.sin(a * D) - K.PIVOT.y];
    const s = new THREE.Shape();
    s.moveTo(nx - K.NOSE * 0.9, ny);
    s.absarc(nx, ny, K.NOSE, Math.PI, 2 * Math.PI, false);
    s.lineTo(...P(0.184, 116));
    s.quadraticCurveTo(...P(0.19, 100), 0.012, -0.028);
    s.absarc(0, 0, 0.031, -65 * D, 115 * D, false);
    s.quadraticCurveTo(...P(0.25, 100), ...P(0.215, 122));
    s.quadraticCurveTo(...P(0.19, 126), nx - K.NOSE * 0.9, ny);
    s.holes.push(circlePath(0, 0, 0.017));
    part(plate(s, 0.162, 0.196, 0.004, 16), matPawl, 'pawlArm', pawlG);
  }

  // ───────────── 끝단 도르래 ─────────────
  const roller = named(new THREE.Group(), 'roller');
  roller.position.set(K.ROLL_X, K.ROLL_Y, 0);
  g.add(roller);
  part(
    lathZ(
      [
        [0.023, -0.07],
        [0.13, -0.07],
        [0.135, -0.062],
        [0.13, -0.056],
        [0.089, -0.052],
        [0.089, -0.026],
        [0.042, -0.02],
        [0.042, 0.02],
        [0.089, 0.026],
        [0.089, 0.052],
        [0.13, 0.056],
        [0.135, 0.062],
        [0.13, 0.07],
        [0.023, 0.07],
        [0.023, -0.07]
      ],
      48
    ),
    matBack,
    'rollerWheel',
    roller
  );
  part(merge([0, 1, 2, 3].map((i) => rodZ(0.014, 0.07, 0.074, 0.001, 16).translate(0.075 * Math.cos((i * 90 + 45) * D), 0.075 * Math.sin((i * 90 + 45) * D), 0))), matNut, 'rollerDots', roller);
  {
    const s = new THREE.Shape();
    // 배 뒤로 내민 팔(닻이 뒤판에 부딪히지 않는다)
    s.moveTo(0.1, DECK);
    s.lineTo(0.43, DECK);
    s.quadraticCurveTo(0.5, DECK + 0.14, K.ROLL_X + 0.035, K.ROLL_Y - 0.035);
    s.absarc(K.ROLL_X, K.ROLL_Y, 0.05, -45 * D, 130 * D, false);
    s.quadraticCurveTo(0.44, 1.33, 0.1, DECK);
    s.holes.push(circlePath(K.ROLL_X, K.ROLL_Y, 0.022));
    part(merge([plate(s, -0.108, -0.078), plate(s, 0.078, 0.108)]), matBody, 'rollerArm');
    part(merge([rodZ(0.022, -0.118, 0.118).translate(K.ROLL_X, K.ROLL_Y, 0), nutZ(K.ROLL_X, K.ROLL_Y, 0.117, 0.045), nutY(0.17, DECK + 0.01, 0.14), nutY(0.36, DECK + 0.01, 0.14)]), matNut, 'rollerPin');
    part(plate(roundedRect(0.1, DECK, 0.43, DECK + 0.012, 0.004), -0.17, 0.17, 0.002), matBody, 'rollerBase');
  }

  // ───────────── 사슬 ─────────────
  const chain = K.newChain();
  const chainG = named(new THREE.Group(), 'chain');
  g.add(chainG);
  const oneLink = linkGeo();
  const links = Array.from({ length: K.N_LINKS }, (_, i) => part(oneLink, matChain, `link${i}`, chainG));
  const qz = new THREE.Quaternion();
  const qx = new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), Math.PI / 2);
  const Z = v3(0, 0, 1);

  // ───────────── 닻(맨 끝 이음점에 샤클로 건다) ─────────────
  const anchorG = named(new THREE.Group(), 'anchor');
  g.add(anchorG);
  const anchorBody = new THREE.Group();
  anchorG.add(anchorBody);
  anchorBody.rotation.y = 35 * D;
  {
    const ring = new THREE.TorusGeometry(0.055, 0.014, 12, 36);
    ring.translate(0, -0.039, 0);
    part(ring, matChain, 'shackle', anchorG);
    const eye = new THREE.TorusGeometry(0.045, 0.022, 12, 32);
    eye.rotateY(Math.PI / 2);
    eye.translate(0, -0.103, 0);
    // 자루: 아래로 갈수록 굵어진다
    const shank = lathe([[0, -0.8], [0.056, -0.8], [0.05, -0.6], [0.036, -0.16], [0.028, -0.145], [0, -0.145]], 24);
    const crown = new THREE.SphereGeometry(0.075, 24, 16).translate(0, -0.79, 0);
    const arms: THREE.BufferGeometry[] = [eye, shank, crown];
    for (const s of [-1, 1]) {
      const curve = new THREE.QuadraticBezierCurve3(v3(0, -0.805, 0), v3(s * 0.25, -0.8, 0), v3(s * 0.335, -0.555, 0));
      arms.push(new THREE.TubeGeometry(curve, 28, 0.046, 14, false));
      const f = shapeFrom([
        [s * 0.22, -0.6],
        [s * 0.365, -0.42],
        [s * 0.425, -0.635]
      ]);
      arms.push(plate(f, -0.075, 0.075, 0.022));
    }
    part(merge(arms), matAnchor, 'anchorArms', anchorBody);
    const stock = lathe(rodProfile(0.028, -0.3, 0.3, 0.008, 0.008), 20);
    stock.rotateX(Math.PI / 2);
    stock.translate(0, -0.225, 0);
    const balls = [-1, 1].map((s) => new THREE.SphereGeometry(0.044, 20, 14).translate(0, -0.225, s * 0.3));
    part(merge([stock, ...balls]), matAnchor, 'anchorStock', anchorBody);
  }

  // ───────────── 힘의 화살표 ─────────────
  const matHand = glow(PURPLE, 0.9);
  const matWeight = glow(0xe0552a, 0.9);
  const handArrow = asArrow(arcArrow(CRANK_R, 16, 62, matHand));
  handArrow.name = 'handForce';
  handArrow.position.set(CX, CY, 0.46);
  g.add(handArrow);
  const liftArrow = asArrow(lineArrow(0.16, matHand));
  liftArrow.name = 'liftForce';
  liftArrow.position.set(CX - 0.13, CY + 0.17, 0.21);
  g.add(liftArrow);
  const weightArrow = asArrow(lineArrow(0.24, matWeight));
  weightArrow.name = 'weight';
  weightArrow.rotation.z = Math.PI;
  g.add(weightArrow);

  // ───────────── 지시선 자리 ─────────────
  const tGyp = tip('t_wheel', g, CX - 0.12, CY - 0.13, 0.095);
  const pChain = K.pathPoint(K.S_WRAP + 0.9);
  const tChain = tip('t_chain', g, pChain.x, pChain.y + 0.02, 0.02);
  const tAnchor = tip('t_anchor', anchorG, 0, -0.5, 0.05);
  const tCrank = tip('t_crank', g, 0, 0, 0.29);
  const tAxle = tip('t_axle', g, CX, CY, 0.2);
  const tTooth = tip('t_tooth', g, 0, 0, 0.065);
  const tPawl = tip('t_pawl', g, CX + 0.01, CY + 0.215, 0.2);
  const tRatchet = tip('t_ratchet', g, CX - 0.145, CY - 0.06, 0.2);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    pos: [number, number, number];
    still?: boolean;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '홈 바퀴', target: tGyp, k: 0.68, pos: [-1.08, 1.4, 0.3] },
    { st: 0, text: '사슬', target: tChain, k: 0.68, pos: [0.4, 2.02, 0.1] },
    { st: 0, text: '닻', target: tAnchor, k: 0.68, pos: [1.42, 0.55, 0.15] },
    { st: 0, text: '크랭크', target: tCrank, k: 0.68, pos: [0.22, 1.24, 0.45] },
    { st: 0, text: '멈춤쇠', target: tPawl, k: 0.68, pos: [-0.9, 2.05, 0.25], still: true },
    { st: 1, text: '크랭크', target: tCrank, k: 0.42, pos: [-0.07, 1.41, 0.4] },
    { st: 1, text: '축', target: tAxle, k: 0.42, pos: [-0.02, 1.95, 0.25], still: true },
    { st: 1, text: '이끝', target: tTooth, k: 0.42, pos: [-0.74, 1.95, 0.15] },
    { st: 2, text: '멈춤쇠', target: tPawl, k: 0.34, pos: [-0.12, 2.02, 0.22], still: true },
    { st: 2, text: '멈춤 톱니바퀴', target: tRatchet, k: 0.34, pos: [-0.74, 2.0, 0.25] }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps = TAGS.map((d) => {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    if (d.still === true) sp.userData.leaderStill = true;
    w.add(leaderTo(sp, d.target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(...d.pos);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let target = 0; // 조작 목표 각(도)
  let th = 0;
  let lift = 0;
  let moving = 0; // 조작 중 도는 방향
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let anchorY = 0;
  let hand = false;
  let lifting = false;
  let phase: K.State['phase'] = 'rest';

  const apply = (): void => {
    if (!manual) {
      const s = K.auto(tm);
      th = s.th;
      lift = s.lift;
      hand = s.hand;
      lifting = s.lifting;
      phase = s.phase;
    } else {
      hand = moving !== 0;
      lifting = moving < 0 && lift < 1;
    }
    rot.rotation.z = th * D;
    crank.rotation.z = PSI0 * D;
    const beta = K.pawlSeat(th) - lift * K.LIFT_DEG;
    pawlG.rotation.z = (beta - seat0) * D;
    roller.rotation.z = (K.RP * th * D) / 0.11;

    K.chainAt(th, chain);
    for (let i = 0; i < K.N_LINKS; i++) {
      const ax = chain.x[i]!;
      const ay = chain.y[i]!;
      const bx = chain.x[i + 1]!;
      const by = chain.y[i + 1]!;
      qz.setFromAxisAngle(Z, Math.atan2(by - ay, bx - ax));
      if (i % 2 === 0) qz.multiply(qx); // 눕힌 링크(바퀴 홈에 앉는다)
      const l = links[i]!;
      l.position.set((ax + bx) / 2, (ay + by) / 2, 0);
      l.quaternion.copy(qz);
    }
    anchorY = chain.y[K.N_LINKS]!;
    anchorG.position.set(chain.x[K.N_LINKS]!, anchorY, 0);

    // 도는 부품의 지시선 끝
    const psi = (PSI0 + th) * D;
    tCrank.position.set(CX + 0.22 * Math.cos(psi), CY + 0.22 * Math.sin(psi), 0.292);
    // 사슬에 안 가리는 아래쪽 이 하나
    const flatFirst = K.K0 % 2 === 0 ? 1 : 0;
    let best = 0;
    let bestD = 999;
    for (let m = flatFirst; m < 10; m += 2) {
      const a = K.mod(162 - 36 * m + th, 360);
      const d = Math.abs(a - 140);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    tTooth.position.set(CX + 0.212 * Math.cos(best * D), CY + 0.212 * Math.sin(best * D), 0.062);
    // 톱니바퀴의 지시선 끝: 크랭크와 멈춤쇠에 안 가리는 쪽
    let far = 20;
    let farD = -1;
    for (const a of [-55, -5, 45, 200, 250]) {
      const d = Math.abs(K.mod(a - (PSI0 + th) + 180, 360) - 180);
      if (d > farD) {
        farD = d;
        far = a;
      }
    }
    tRatchet.position.set(CX + 0.14 * Math.cos(far * D), CY + 0.14 * Math.sin(far * D), 0.202);

    // 2단계(바퀴)에서는 앞 덮개를 치워 홈과 이를 보인다
    const open = stage === 1;
    frontG.visible = !open;
    frontFlange.visible = !open;
    ratchet.visible = !open;
    ratchetHub.visible = !open;
    pawlG.visible = !open;

    handArrow.visible = hand && !lifting;
    handArrow.rotation.z = psi;
    // 화살은 손이 크랭크를 움직이는 쪽: 감으면 반시계, 내리면 시계(거울)
    handArrow.scale.y = (manual ? moving < 0 : phase === 'lower') ? -1 : 1;
    liftArrow.visible = lifting && !open;
    weightArrow.visible = stage === 0 && !manual && (phase === 'release' || phase === 'hold');
    weightArrow.position.set(K.HANG_X + 0.36, anchorY - 0.12, 0);

    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  /** 조작 중 한 걸음: 풀 때는 멈춤쇠를 먼저 젖힌다(물린 채로는 거꾸로 돌 수 없다) */
  const stepManual = (dt: number): void => {
    const diff = target - th;
    if (diff < -0.01) {
      moving = -1;
      if (lift < 1) lift = Math.min(1, lift + dt / 0.25);
      else th = Math.max(target, th - 140 * dt);
    } else {
      if (lift > 0) lift = Math.max(0, lift - dt / 0.25);
      if (diff > 0.01) {
        moving = 1;
        if (lift === 0) th = Math.min(target, th + 140 * dt);
      } else {
        th = target;
        moving = 0;
      }
    }
  };

  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '닻 높이', value: `${Math.max(0, anchorY - K.TOP0).toFixed(2)}칸` });
    out.push({ label: '감은 양', value: `${Math.min(100, (th / K.TH_MAX) * 100).toFixed(0)}%` });
    const turningUp = manual ? moving > 0 : phase === 'wind';
    out.push({ label: '멈춤쇠', value: lift > 0.5 ? '젖힘' : turningUp ? '흔들림' : '물림' });
    const PHASE: Record<K.State['phase'], string> = {
      rest: '기다리는 중',
      wind: '감는 중',
      release: '멈춤쇠 버팀',
      hold: '멈춤쇠 버팀',
      take: '내리는 중',
      lift: '내리는 중',
      lower: '내리는 중',
      drop: '기다리는 중'
    };
    out.push({ label: '단계', value: manual ? '감기 조절 중' : PHASE[phase] });
    const principle = [
      '크랭크가 바퀴를 돌리면 사슬을 물어 닻을 감아 올려요.',
      '바퀴의 이가 사슬 링크를 한 칸씩 물어요.',
      '손을 놓으면 멈춤쇠가 톱니에 걸려 되돌림을 막아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '색과 화살표', value: '보라색 화살표 = 손이 크랭크를 돌리는 방향, 주황색 화살표 = 닻의 무게' });
    out.push({ label: '메모', value: '닻을 내릴 때는 크랭크를 잡은 채 멈춤쇠를 젖히고 천천히 되돌려요.' });
    out.push({ label: '메모', value: '사슬은 짧고 굵게, 닻은 조금 작게 그렸어요(실물은 사슬이 수십 미터예요). 배는 뒤끝만 잘라 그렸어요.' });
    out.push({
      label: '메모',
      value: stage === 1 ? '홈과 이가 보이도록 앞 받침과 톱니바퀴를 치웠어요.' : '배 뒤끝과 사슬 창고는 앞을 잘라 속이 보이게 그렸어요.'
    });
    return out;
  };

  const VIEW0 = { pos: [0.57, 1.54 + LIFT_Y, 4.2] as [number, number, number], target: [-0.1, 0.68 + LIFT_Y, 0] as [number, number, number] };
  return {
    group: outer,
    stages: [
      { id: 'look', label: '겉모습', hint: '크랭크가 바퀴를 돌리면 사슬을 물어 닻을 감아 올려요.', view: VIEW0 },
      { id: 'wheel', label: '바퀴', hint: '바퀴의 이가 사슬 링크를 한 칸씩 물어요.', view: { pos: [-0.56, 1.84 + LIFT_Y, 1.1], target: [K.CX - 0.02, 1.68 + LIFT_Y, 0] } },
      { id: 'pawl', label: '멈춤쇠', hint: '손을 놓으면 멈춤쇠가 톱니에 걸려 되돌림을 막아요.', view: { pos: [-0.24, 1.86 + LIFT_Y, 1.05], target: [K.CX + 0.01, 1.71 + LIFT_Y, 0.12] } }
    ],
    setStage,
    controls: [{ id: 'wind', label: '감기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '내려', values: { wind: 0 } },
      { label: '중간', values: { wind: 50 } },
      { label: '감음', values: { wind: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'wind') return;
      // 20칸 = 멈춤 톱니 20개: 어느 값에서도 멈춤쇠가 곧은 면에 걸린다
      target = (Math.round(Math.max(0, Math.min(100, v)) / 5) * 5 * K.TH_MAX) / 100;
      manual = true;
      if (stopped()) {
        th = target;
        lift = 0;
        moving = 0;
      }
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      moving = 0;
      lift = 0;
      // 지금 각에서 이어 감는다(순간 이동 없이)
      tm = Math.floor(tm / K.T) * K.T + K.windTime(th);
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      if (manual) stepManual(Math.abs(dt));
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
