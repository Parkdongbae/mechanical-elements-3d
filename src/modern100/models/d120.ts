// 120 창문 올림 장치 — 스위치를 당기면 문 속 모터가 돌고, 웜이 웜 휠과 줄 감는 통을 천천히 돌린다.
// 통이 줄 B 를 감으면 줄 A 가 풀려, 위 도르래를 넘은 줄이 유리 받침을 레일을 따라 끌어 올린다. 멈추면 웜이 휠을 붙잡아 유리가 그 자리에 선다.
// 설계표 docs/modern100-sheets/120.md · 식은 kit/k120.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 10 초).
// 조작(스위치)은 모든 단계에서 되고, 정지 중에도 스위치·화살표·notes 가 바로 바뀐다(유리는 시간이 흐를 때 움직인다).
// 좌표는 세계 좌표(전시대 뒤판 앞면 z −0.30). 통·웜 휠·웜은 앞에서 보아 올릴 때 통이 시계 방향.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { extrude, lathe, merge, mesh, pathFrom, circlePath, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { MdTone } from '../sound';
import type { ModernModel } from '../types';
import * as K from '../kit/k120';

const DEG = K.DEG;
const TAU = K.TAU;
const CUT = 0xf2c79b;
const PURPLE = 0x7a4fd0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tipMesh(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

/** 축이 z 인 회전체: 단면 (r, z) */
function lathZ(profile: V2[], segs = 48): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateX(Math.PI / 2); // 단면의 y → 세계 z
  return g;
}

/** 축이 x 인 회전체: 단면 (r, x) */
function lathX(profile: V2[], segs = 32): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateZ(-Math.PI / 2); // 단면의 y → 세계 x
  return g;
}

/** (z, y) 평면의 모양을 x0 ~ x1 두께의 판으로(모양의 x = 세계 z, y = 세계 y) */
function plateX(shape: THREE.Shape, x0: number, x1: number): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, 0, 16);
  g.rotateY(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 모양을 z0 ~ z1 두께의 판으로 */
function plateZ(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, 24);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 단추(중심 y 1.25, z 0.33 둘레로 rotation.x = a 만큼 돌린 판)의 윗면에서 앞뒤로 dz 떨어진 점의 높이 */
function buttonTopY(dz: number, a: number): number {
  const zl = (dz - 0.02 * Math.sin(a)) / Math.cos(a);
  return 1.25 + 0.02 * Math.cos(a) - zl * Math.sin(a);
}

/** 웜 나사산: 사다리꼴 단면(뿌리 r .035 폭 .060, 끝 r .100 폭 .024)을 리드 .0942 의 오른나사 나선으로 쓸어 만든다 */
function wormThread(): THREE.BufferGeometry {
  const C = 0.0942 / TAU;
  const U = 19.34;
  const n = Math.round(((2 * U) / TAU) * 24);
  const RR = 0.035;
  const HR = 0.03;
  const RC = 0.1;
  const HC = 0.012;
  const pt = (u: number, r: number, dx: number): number[] => [0.12 + C * u + dx, r * Math.cos(u), r * Math.sin(u)];
  const prof = (u: number): number[][] => [pt(u, RR, -HR), pt(u, RC, -HC), pt(u, RC, HC), pt(u, RR, HR)];
  const pos: number[] = [];
  const idx: number[] = [];
  // 면 셋(왼쪽 옆면 · 꼭대기 · 오른쪽 옆면)을 각각 따로 이어, 면 사이는 각이 지고 나선 방향은 매끈하게
  for (let e = 0; e < 3; e++) {
    const base = pos.length / 3;
    for (let k = 0; k <= n; k++) {
      const u = -U + (2 * U * k) / n;
      const pr = prof(u);
      pos.push(...pr[e]!, ...pr[e + 1]!);
    }
    for (let k = 0; k < n; k++) {
      const a = base + 2 * k;
      idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  }
  // 두 끝 마개
  for (const [u, flip] of [[-U, false], [U, true]] as const) {
    const base = pos.length / 3;
    for (const q of prof(u)) pos.push(...q);
    if (flip) idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** 부채꼴 창(웜 휠의 구멍): 반지름 r0~r1, 가운데 각 c, 반각 half */
function windowPath(r0: number, r1: number, c: number, half: number): THREE.Path {
  const pts: V2[] = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const a = c - half + (2 * half * i) / n;
    pts.push([r1 * Math.cos(a), r1 * Math.sin(a)]);
  }
  for (let i = n; i >= 0; i--) {
    const a = c - half + (2 * half * i) / n;
    pts.push([r0 * Math.cos(a), r0 * Math.sin(a)]);
  }
  return pathFrom(pts);
}

/** +y 방향 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}

function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.015, 0.015, 1, 12);
  barG.translate(0, 0.5, 0);
  const headG = new THREE.ConeGeometry(0.04, 0.09, 16);
  headG.translate(0, 0.045, 0);
  const bar = named(mesh(barG, m), 'bar');
  const head = named(mesh(headG, m), 'head');
  for (const o of [bar, head]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
  }
  grp.add(bar, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  const a = { grp, bar, head };
  setArrow(a, 0, 0, 0, false, 0.25);
  return a;
}

/** 화살표를 (x, y, z) 에서 시작해 위(또는 아래)로 len 만큼 */
function setArrow(a: Arrow, x: number, y: number, z: number, down: boolean, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.z = down ? Math.PI : 0;
  const l = Math.max(0.01, len - 0.09);
  a.bar.scale.y = l;
  a.head.position.y = l;
}

interface St {
  h: number;
  sw: number;
  v: number;
  ygb: number;
}

interface TagDef {
  stages: number[];
  text: string;
  k: number;
  pos: [number, number, number];
  target: string | null;
  still?: boolean;
  dyn?: (s: St) => [number, number, number];
  show?: (s: St) => boolean;
}

export default function buildD120(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matSkin = paint(0x8fa2af, { roughness: 0.5 });
  const matFrame = paint(0x728c9b, { roughness: 0.5 });
  const matBlack = paint(0x2b2f33, { roughness: 0.6 });
  const matGlass = paint(0xa9cfe6, { metalness: 0.1, roughness: 0.25 });
  const matRail = paint(0x5f6a75, { metalness: 0.5, roughness: 0.35 });
  const matCarrier = paint(0x4d5a64, { roughness: 0.5 });
  const matPulley = paint(0x8fa2af, { roughness: 0.4 });
  const matBracket = paint(0x647f90, { roughness: 0.5 });
  const matDrum = paint(0x2f7fd8, { roughness: 0.4 });
  const matWheel = paint(0xe8c25a, { roughness: 0.35, metalness: 0.3 });
  const matWorm = paint(0xf08c1e, { roughness: 0.35, metalness: 0.3 });
  matWorm.side = THREE.DoubleSide;
  const matShaft = paint(0xc9d0d6, { roughness: 0.3, metalness: 0.5 });
  const matMotor = paint(0x4d5a64, { roughness: 0.45 });
  const matRope = paint(0x8a96a0, { roughness: 0.6 });
  const matBead = paint(0xb75c1b, { roughness: 0.5 });
  const matWhite = paint(0xf5f5f5, { roughness: 0.5 });
  const matTrim = paint(0x6d6f73, { roughness: 0.6 });
  const matArm = paint(0x55575b, { roughness: 0.6 });
  const matSwitch = paint(0x1a1d22, { roughness: 0.5 });
  const matCut = paint(CUT, { roughness: 0.6 });
  const matWire = paint(0x2b2f33, { roughness: 0.6 });

  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => named(mesh(geo, mat), name);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, parent: THREE.Object3D = g): THREE.Mesh => {
    const m = mk(geo, mat, name);
    parent.add(m);
    return m;
  };

  // ───────────── 문 틀(고정) ─────────────
  add(boxGeo(-1.95, 1.95, 0.2, 2.1, -0.3, -0.26), matSkin, 'doorSkin');
  add(merge([boxGeo(-1.95, -1.9, 0.2, 2.1, -0.26, -0.13), boxGeo(1.9, 1.95, 0.2, 2.1, -0.26, -0.13)]), matSkin, 'sideWalls');
  {
    // 안쪽 틀: 테두리만(바깥 x ±1.90, y 0.20~2.10 · 구멍 x ±1.75, y 0.44~1.98), z −0.16~−0.13
    const s = shapeFrom([[-1.9, 0.2], [1.9, 0.2], [1.9, 2.1], [-1.9, 2.1]]);
    s.holes.push(pathFrom([[-1.75, 0.44], [-1.75, 1.98], [1.75, 1.98], [1.75, 0.44]]));
    add(plateZ(s, -0.16, -0.13), matFrame, 'innerFrame');
  }
  // 허리 띠: 바깥(z −0.30~−0.21)과 안(z −0.16~−0.10). 유리는 그 사이(−0.21~−0.16)로 지난다
  add(merge([boxGeo(-1.95, 1.95, 2.1, 2.14, -0.3, -0.21), boxGeo(-1.95, 1.95, 2.1, 2.14, -0.16, -0.1)]), matBlack, 'beltCaps');
  {
    // 창틀: 기둥 둘은 홈 모양, 위 막대는 아래로 홈이 열린다. 서로 겹치지 않게 나눠 한 덩어리로
    const parts: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const x = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
      let [x0, x1] = x(1.7, 1.8);
      parts.push(boxGeo(x0, x1, 2.14, 3.15, -0.26, -0.11));
      [x0, x1] = x(1.62, 1.7);
      parts.push(boxGeo(x0, x1, 2.14, 3.07, -0.26, -0.21), boxGeo(x0, x1, 2.14, 3.07, -0.16, -0.11));
    }
    parts.push(boxGeo(-1.7, 1.7, 3.07, 3.15, -0.26, -0.11));
    parts.push(boxGeo(-1.62, 1.62, 2.99, 3.07, -0.26, -0.21), boxGeo(-1.62, 1.62, 2.99, 3.07, -0.16, -0.11));
    add(merge(parts), matBlack, 'winFrame');
  }

  // ───────────── 레일 · 모터 판 · 도르래 받침(고정) ─────────────
  add(boxGeo(-0.06, 0.06, 0.68, 2.1, -0.13, -0.11), matRail, 'rail');
  add(boxGeo(-0.3, 1.0, 0.21, 0.68, -0.13, -0.11), matBracket, 'motorPlate');
  add(boxGeo(0.06, 0.3, 1.9, 2.1, -0.13, -0.11), matBracket, 'pulleyBracket');
  // 도르래 축(고정): 받침 앞면에서 도르래 앞 .005 까지
  add(cylGeo('z', 0.02, -0.11, -0.025, K.PULLEY[0], K.PULLEY[1], 20), matShaft, 'pulleyAxle');

  // ───────────── 유리와 유리 받침(ygb 를 따라 오르내린다) ─────────────
  const glassG = named(new THREE.Group(), 'glassG');
  g.add(glassG);
  glassG.add(mk(boxGeo(-1.65, 1.65, 0, 1.3, -0.2, -0.17), matGlass, 'glass'));

  const carrierG = named(new THREE.Group(), 'carrierG');
  g.add(carrierG);
  carrierG.add(
    mk(
      merge([
        boxGeo(-0.12, 0.12, -0.04, 0.1, -0.1, -0.04), // 앞판
        boxGeo(-0.11, -0.065, -0.04, 0.1, -0.14, -0.1), // 옆 볼(레일 양옆)
        boxGeo(0.065, 0.11, -0.04, 0.1, -0.14, -0.1),
        boxGeo(-0.3, 0.3, -0.03, 0, -0.23, -0.14), // 유리 물림 홈 바닥
        boxGeo(-0.3, 0.3, 0, 0.08, -0.17, -0.14), // 앞 날개
        boxGeo(-0.3, 0.3, 0, 0.08, -0.23, -0.2) // 뒤 날개
      ]),
      matCarrier,
      'carrier'
    )
  );

  // ───────────── 위 도르래(rotation.z = θp) ─────────────
  const pulleyG = named(new THREE.Group(), 'pulleyG');
  pulleyG.position.set(K.PULLEY[0], K.PULLEY[1], 0);
  g.add(pulleyG);
  pulleyG.add(
    mk(
      lathZ([[0.02, -0.08], [0.14, -0.08], [0.14, -0.07], [0.111, -0.07], [0.111, -0.04], [0.14, -0.04], [0.14, -0.03], [0.02, -0.03], [0.02, -0.08]], 64),
      matPulley,
      'pulley'
    )
  );
  pulleyG.add(mk(cylGeo('z', 0.012, -0.03, -0.025, 0.125 * Math.cos(60 * DEG), 0.125 * Math.sin(60 * DEG), 14), matWhite, 'pulleyDot'));

  // ───────────── 줄 감는 통 · 웜 휠(rotation.z = θd) ─────────────
  const drumG = named(new THREE.Group(), 'drumG');
  drumG.position.set(K.DRUM[0], K.DRUM[1], 0);
  g.add(drumG);
  // 통: 테 셋(−0.10~−0.095, −0.072~−0.068, −0.045~−0.04)과 홈 둘, 줄 자리 r .12 (홈 바닥 r .111)
  drumG.add(
    mk(
      lathZ([[0.025, -0.1], [0.14, -0.1], [0.14, -0.095], [0.111, -0.095], [0.111, -0.072], [0.14, -0.072], [0.14, -0.068], [0.111, -0.068], [0.111, -0.045], [0.14, -0.045], [0.14, -0.04], [0.025, -0.04], [0.025, -0.1]], 64),
      matDrum,
      'drum'
    )
  );
  // 감긴 줄 고리(홈마다 한 바퀴)
  drumG.add(mk(new THREE.TorusGeometry(K.R_ROPE, 0.009, 8, 72).translate(0, 0, -0.085), matRope, 'windA'));
  drumG.add(mk(new THREE.TorusGeometry(K.R_ROPE, 0.009, 8, 72).translate(0, 0, -0.055), matRope, 'windB'));
  drumG.add(mk(cylGeo('z', 0.014, -0.04, -0.035, 0.085 * Math.cos(45 * DEG), 0.085 * Math.sin(45 * DEG), 14), matWhite, 'drumDot'));
  // 웜 휠: 12이(이끝 r .21 · 이뿌리 r .1425). θd = 0 에서 맨 아래(−90°)가 이 사이 가운데가 되게 위상 −105°.
  // 뒤의 통이 보이게 안쪽 판에 창 넷을 냈다(보기 위한 모양)
  {
    const teeth = 12;
    const phase = -Math.PI / 2 - Math.PI / teeth;
    const shape = shapeFrom(involuteOutline(teeth, 0.21, 0.1425, phase));
    shape.holes.push(circlePath(0, 0, 0.025));
    for (let k = 0; k < 4; k++) shape.holes.push(windowPath(0.055, 0.108, (45 + 90 * k) * DEG, 36 * DEG));
    drumG.add(mk(plateZ(shape, -0.02, 0.02), matWheel, 'wormWheel'));
  }
  // 통·휠의 축: 모터 판(−0.11)에서 휠 앞 .005 까지
  drumG.add(mk(cylGeo('z', 0.025, -0.11, 0.025, 0, 0, 24), matShaft, 'drumAxle'));

  // ───────────── 웜(rotation.x = ψ) · 받침 · 모터 ─────────────
  const wormG = named(new THREE.Group(), 'wormG');
  wormG.position.set(0, 0.33, 0);
  g.add(wormG);
  wormG.add(mk(lathX([[0.02, -0.2], [0.035, -0.2], [0.035, 0.44], [0.02, 0.44], [0.02, -0.2]], 32), matWorm, 'wormCore'));
  wormG.add(mk(wormThread(), matWorm, 'wormThread'));
  wormG.add(mk(cylGeo('x', 0.02, -0.25, 0.49, 0, 0, 20), matShaft, 'wormShaft'));
  {
    // 웜 받침: 판에 붙은 축 구멍 판(x −0.27~−0.20)
    const s = shapeFrom([[-0.11, 0.25], [0.06, 0.25], [0.06, 0.41], [-0.11, 0.41]]);
    s.holes.push(circlePath(0, 0.33, 0.02));
    add(plateX(s, -0.27, -0.2), matBracket, 'wormBearing');
  }
  add(cylGeo('x', 0.1, 0.49, 0.99, 0.33, 0, 40), matMotor, 'motor');
  add(cylGeo('x', 0.08, 0.99, 1.01, 0.33, 0, 32), matShaft, 'motorCap');
  add(boxGeo(0.6, 0.9, 0.25, 0.41, -0.11, -0.09), matBracket, 'motorMount');

  // ───────────── 줄(길이가 바뀌는 곧은 줄은 크기만 고친다) ─────────────
  const unitRope = (): THREE.BufferGeometry => new THREE.CylinderGeometry(0.009, 0.009, 1, 10);
  const cableA = mk(unitRope(), matRope, 'cableA');
  cableA.position.set(0, 0, -0.085);
  g.add(cableA);
  const cableBL = mk(unitRope(), matRope, 'cableBLeft');
  cableBL.position.set(0, 0, -0.055);
  g.add(cableBL);
  add(new THREE.TorusGeometry(K.R_ROPE, 0.009, 8, 48, Math.PI).translate(K.PULLEY[0], K.PULLEY[1], -0.055), matRope, 'cableBArc');
  add(cylGeo('y', 0.009, K.DRUM[1], K.PULLEY[1], K.PULLEY[0] + K.R_ROPE, -0.055, 10), matRope, 'cableBRight');
  // 줄 위의 표시(줄을 따라 움직인다)
  const beadGeo = new THREE.SphereGeometry(0.018, 12, 8);
  const makeBeads = (prefix: string, n: number): THREE.Mesh[] => {
    const list: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const b = mk(beadGeo, matBead, `${prefix}${i + 1}`);
      b.userData.noAO = true;
      b.visible = false;
      g.add(b);
      list.push(b);
    }
    return list;
  };
  const beadsA = makeBeads('beadA', 8);
  const beadsB = makeBeads('beadB', 20);

  // ───────────── 문 안쪽 덮개 · 팔걸이 · 스위치 · 전선 ─────────────
  const trimFull = named(new THREE.Group(), 'trimFull');
  g.add(trimFull);
  trimFull.add(mk(boxGeo(-1.95, 1.95, 0.2, 2.1, 0.16, 0.21), matTrim, 'trimFace'));
  trimFull.add(mk(merge([boxGeo(1.9, 1.95, 0.2, 2.1, -0.13, 0.16), boxGeo(-1.95, -1.9, 0.2, 2.1, -0.13, 0.16)]), matTrim, 'trimWings'));
  const trimCut = named(new THREE.Group(), 'trimCut');
  g.add(trimCut);
  {
    // 1·2단계: 스위치가 있는 띠 조각만 남긴다. 잘린 면(x 0.95 의 옆, y 1.25 의 윗면)은 살구색
    const strip = new THREE.Mesh(boxGeo(0.95, 1.95, 1.0, 1.25, 0.16, 0.21), [matTrim, matCut, matCut, matTrim, matTrim, matTrim]);
    strip.name = 'trimStrip';
    strip.castShadow = true;
    strip.receiveShadow = true;
    trimCut.add(strip);
    trimCut.add(mk(boxGeo(1.9, 1.95, 1.0, 1.25, -0.13, 0.16), matTrim, 'trimStripWing'));
  }
  add(boxGeo(0.95, 1.85, 1.05, 1.2, 0.21, 0.42), matArm, 'armrest');
  add(boxGeo(1.38, 1.62, 1.2, 1.225, 0.26, 0.4), matSwitch, 'switchHouse');
  const buttonG = named(new THREE.Group(), 'buttonG');
  buttonG.position.set(1.5, 1.25, 0.33);
  g.add(buttonG);
  buttonG.add(mk(boxGeo(-0.09, 0.09, -0.02, 0.02, -0.05, 0.05), matSwitch, 'switchButton'));
  {
    const w = K.WIRE;
    const parts = [
      cylGeo('z', 0.012, w[1]![2], w[0]![2], w[0]![0], w[0]![1], 12),
      cylGeo('y', 0.012, w[2]![1], w[1]![1], w[1]![0], w[1]![2], 12),
      cylGeo('x', 0.012, w[3]![0], w[2]![0], w[2]![1], w[2]![2], 12),
      new THREE.SphereGeometry(0.012, 12, 8).translate(w[1]![0], w[1]![1], w[1]![2]),
      new THREE.SphereGeometry(0.012, 12, 8).translate(w[2]![0], w[2]![1], w[2]![2])
    ];
    add(merge(parts), matWire, 'wire');
  }
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 10, 8), glow(0xffd23e, 1.0), K.WIRE_DOTS);
  dots.name = 'wireCurrent';
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  g.add(dots);

  // ───────────── 화살표 ─────────────
  const handPull = makeArrow('handPull', PURPLE);
  const glassWeight = makeArrow('glassWeight', 0x27313a);
  const cablePull = makeArrow('cablePull', 0x2fae5a);
  g.add(handPull.grp, glassWeight.grp, cablePull.grp);

  // ───────────── 지시선 끝 ─────────────
  tipMesh('tipGlass', glassG, -0.8, 1.2, -0.165);
  tipMesh('tipSwitch', buttonG, 0, 0.02, 0);
  tipMesh('tipTrim', g, -1.0, 0.8, 0.21);
  tipMesh('tipCarrier', carrierG, -0.08, 0.03, -0.04);
  tipMesh('tipRail', g, -0.04, 1.9, -0.11);
  tipMesh('tipPulley', g, K.PULLEY[0] + 0.14 * Math.cos(40 * DEG), K.PULLEY[1] + 0.14 * Math.sin(40 * DEG), -0.03);
  tipMesh('tipRope', g, 0.24, 1.3, -0.046);
  tipMesh('tipDrum', g, K.DRUM[0] + 0.085 * Math.cos(135 * DEG), K.DRUM[1] + 0.085 * Math.sin(135 * DEG), -0.04);
  tipMesh('tipMotor1', g, 0.75, 0.33, 0.1);
  tipMesh('tipWorm', g, -0.1, 0.33, 0.035);
  tipMesh('tipWheel', g, K.DRUM[0] + 0.134 * Math.cos(45 * DEG), K.DRUM[1] + 0.134 * Math.sin(45 * DEG), 0.02);
  tipMesh('tipMotor2', g, 0.8, 0.43, 0);
  const tipGlass = g.getObjectByName('tipGlass')!;

  // ───────────── 이름표 ─────────────
  const hand = (s: St): [number, number, number] => (s.sw > 0 ? [1.78, 1.45, 0.4] : [1.78, 1.38, 0.36]);
  const TAGS: TagDef[] = [
    { stages: [0], text: '유리', k: 0.66, pos: [-1.2, 2.5, 0.3], target: 'tipGlass', dyn: (s) => [-1.2, (2.16 + s.ygb + 1.3) / 2, 0.3], show: (s) => s.ygb + 1.3 - 2.14 > 0.12 },
    { stages: [0], text: '창문 스위치', k: 0.66, pos: [1.2, 1.62, 0.6], target: 'tipSwitch' },
    { stages: [0], text: '문 안쪽 덮개', k: 0.62, pos: [-1.3, 0.75, 0.4], target: 'tipTrim' },
    { stages: [0, 1, 2], text: '손이 미는 힘', k: 0.55, pos: [1.78, 1.45, 0.4], target: null, dyn: hand, show: (s) => s.sw !== 0 },
    { stages: [1], text: '유리 받침', k: 0.58, pos: [-0.7, 0.92, 0.3], target: 'tipCarrier', dyn: (s) => [-0.7, s.ygb + 0.1, 0.3] },
    { stages: [1], text: '레일', k: 0.58, pos: [-0.65, 2.3, 0.3], target: 'tipRail' },
    { stages: [1], text: '위 도르래', k: 0.58, pos: [0.7, 2.3, 0.3], target: 'tipPulley', still: true },
    { stages: [1], text: '줄', k: 0.58, pos: [0.7, 1.35, 0.3], target: 'tipRope' },
    { stages: [1], text: '줄 감는 통', k: 0.58, pos: [-0.75, 0.62, 0.3], target: 'tipDrum', still: true },
    { stages: [1], text: '모터', k: 0.58, pos: [0.75, 0.23, 0.4], target: 'tipMotor1' },
    { stages: [2], text: '웜(나사 모양 기어)', k: 0.5, pos: [-0.3, 0.23, 0.3], target: 'tipWorm', still: true },
    { stages: [2], text: '웜 휠(12이)', k: 0.5, pos: [0.55, 0.92, 0.3], target: 'tipWheel', still: true },
    { stages: [2], text: '줄 감는 통', k: 0.5, pos: [-0.3, 0.82, 0.3], target: 'tipDrum', still: true },
    { stages: [2], text: '모터', k: 0.5, pos: [0.95, 0.55, 0.3], target: 'tipMotor2' },
    { stages: [2], text: '줄 A', k: 0.46, pos: [-0.25, 0.9, 0.3], target: null, dyn: (s) => [-0.25, K.clamp((s.ygb - 0.04 + K.DRUM[1]) / 2, 1.05, 1.35), 0.3] },
    { stages: [2], text: '줄 B', k: 0.46, pos: [0.37, 1.05, 0.3], target: null }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stages.join('')}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    if (def.still === true) t.userData.leaderStill = true;
    // 지시선 없는 이름표: 대상을 빈 자기 그룹으로 정해 자동 고르기를 막는다
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  // 조작: 스위치 값 sw 와 h(update 가 시간에 따라 갱신). 조작 중이 아니면 h 는 tm 만으로 정해진다
  let manual = false;
  let sw = 0;
  let hMan = 0;
  let lastDir = 1;
  // 정지 단추를 누르면 update 가 오지 않는다. 마지막 update 뒤 250ms 가 지났거나 아직 받지 못했으면 정지로 보고,
  // 그때 스위치를 바꾸면 유리를 바로 그 끝(올림 → 맨 위, 내림 → 맨 아래)에 놓는다(113번 검증에서 정한 방식)
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  const tone = new MdTone('brass');
  const cur: St = { h: 0, sw: 0, v: 0, ygb: 0.82 };
  const M4 = new THREE.Matrix4();
  const pb: [number, number] = [0, 0];
  const pw: [number, number, number] = [0, 0, 0];

  const stateNow = (): St => {
    if (manual) return { h: hMan, sw, v: K.vManual(hMan, sw), ygb: K.ygbOf(hMan) };
    const h = K.hAuto(tm);
    return { h, sw: K.swAuto(tm), v: K.vAuto(tm), ygb: K.ygbOf(h) };
  };

  const apply = (): void => {
    const s = stateNow();
    cur.h = s.h;
    cur.sw = s.sw;
    cur.v = s.v;
    cur.ygb = s.ygb;
    const { h, ygb } = s;

    glassG.position.y = ygb;
    carrierG.position.y = ygb;
    drumG.rotation.z = K.thetaD(h);
    pulleyG.rotation.z = K.thetaD(h);
    wormG.rotation.x = K.psiOf(h);

    // 곧은 줄
    const la = K.lenA(ygb);
    cableA.scale.y = la;
    cableA.position.y = (ygb - 0.04 + K.DRUM[1]) / 2;
    const lb = K.lenBL(ygb);
    cableBL.scale.y = lb;
    cableBL.position.y = (ygb + 0.1 + K.PULLEY[1]) / 2;
    // 줄 위의 점: 줄 A 는 받침 아래 끝에서 0.15i 아래(통에 닿기 전까지), 줄 B 는 받침 위 끝에서 줄의 길을 따라 0.15i
    for (let i = 1; i <= 8; i++) {
      const y = ygb - 0.04 - 0.15 * i;
      const b = beadsA[i - 1]!;
      b.visible = y > K.DRUM[1] + K.BEAD_END;
      b.position.set(0, y, -0.085);
    }
    for (let i = 1; i <= 20; i++) {
      const b = beadsB[i - 1]!;
      b.visible = K.ropeBPoint(ygb, 0.15 * i, pb);
      if (b.visible) b.position.set(pb[0], pb[1], -0.055);
    }

    // 전선 위 점: 올릴 때 스위치 → 모터, 멈추면 선다
    for (let j = 0; j < K.WIRE_DOTS; j++) {
      K.wirePoint(K.flowPhase(j, h) * K.WIRE_LEN, pw);
      M4.makeTranslation(pw[0], pw[1], pw[2]);
      dots.setMatrixAt(j, M4);
    }
    dots.instanceMatrix.needsUpdate = true;

    // 스위치 단추: sw = +1 이면 앞쪽(+z)이 들린다
    const tilt = K.tiltOf(s.sw);
    buttonG.rotation.x = -tilt;

    // 화살표
    handPull.grp.visible = s.sw !== 0;
    if (s.sw > 0) {
      // 앞쪽 끝이 들린 단추의 앞 끝 위에서 위로
      setArrow(handPull, 1.5, 1.25 + 0.02 * Math.cos(tilt) + 0.05 * Math.sin(tilt) + 0.01, 0.4, false, 0.25);
    } else if (s.sw < 0) {
      // 앞쪽이 눌린 단추의 윗면(z 0.36)까지 위에서 아래로
      const ySurf = buttonTopY(0.03, -tilt);
      setArrow(handPull, 1.5, ySurf + 0.25, 0.36, true, 0.25);
    }
    glassWeight.grp.visible = stage >= 1;
    setArrow(glassWeight, 0.8, ygb + 0.5, -0.16, true, 0.35);
    const pull = Math.abs(s.v) >= 0.02;
    cablePull.grp.visible = stage === 1 && pull;
    if (pull) {
      if (s.v > 0) setArrow(cablePull, 0, ygb + 0.1, -0.03, false, 0.3);
      else setArrow(cablePull, 0, ygb - 0.04, -0.03, true, 0.3);
    }

    // 덮개
    trimFull.visible = stage === 0;
    trimCut.visible = stage >= 1;

    // 지시선 끝과 이름표
    tipGlass.position.y = (3.46 - ygb) / 2;
    for (const { w, def } of wraps) {
      let vis = def.stages.includes(stage);
      if (def.show !== undefined) vis = vis && def.show(s);
      if (def.dyn !== undefined) {
        const p = def.dyn(s);
        w.position.set(p[0], p[1], p[2]);
      }
      w.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  const setControl = (id: string, v: number): void => {
    if (id !== 'sw') return;
    if (!manual) {
      manual = true;
      hMan = K.hAuto(tm);
    }
    sw = v > 0.5 ? 1 : v < -0.5 ? -1 : 0;
    if (sw !== 0) lastDir = sw;
    if (sw !== 0 && stopped()) hMan = sw > 0 ? 1 : 0;
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const s = stateNow();
    const out: MovementNote[] = [];
    out.push({ label: '스위치', value: s.sw > 0 ? '올림' : s.sw < 0 ? '내림' : '멈춤' });
    out.push({ label: '유리', value: `${Math.round(100 * s.h)}% 올라감` });
    let motor = Math.abs(s.v) > 0.02 ? '도는 중' : '멈춤';
    if (s.sw > 0 && s.h >= 1) motor = '끝에 닿아 멈춤';
    else if (s.sw < 0 && s.h <= 0) motor = '끝에 닿아 멈춤';
    out.push({ label: '모터', value: motor });
    out.push({ label: '기어비', value: '웜 12바퀴에 휠·통 1바퀴' });
    out.push({ label: '통이 돈 양(맨 아래부터)', value: `${Math.round(K.drumDeg(s.h))}°` });
    const principle = [
      '스위치가 문 속 모터에 전기를 보내요. 당기면 한쪽, 누르면 반대쪽으로 전류가 흘러 모터가 반대로 돌아요.',
      '통이 한 줄을 감으면 다른 줄이 같은 길이만큼 풀려요. 위 도르래를 넘은 줄이 받침을 끌어, 유리가 레일을 따라 올라가요.',
      '웜이 한 바퀴 돌면 휠은 이 하나만큼만 돌아 힘이 커져요. 휠 쪽에서 웜을 돌리기는 어려워서, 모터가 멈추면 유리의 무게로 내려가지 않아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '색', value: '보라 화살표는 손이 스위치를 미는 힘, 초록은 줄이 끄는 힘, 검정은 유리의 무게예요. 노란 점은 전기가 흐르는 길, 주황 점은 줄이 움직이는 것을 보이는 표시예요.' });
    out.push({ label: '메모', value: '장치를 크게 그렸고 웜 휠의 이를 12개로 줄였어요. 통에 감긴 줄은 늘 한 바퀴씩으로 그렸고, 줄 위의 점이 줄이 움직이는 것을 보여요. 유리는 3.5초에 다 올라가요.' });
    out.push({ label: '메모', value: '웜이 늘 잠기는 것은 아니고 나사의 기울기와 마찰에 따라 달라요. 일부 차는 유리에 무엇이 끼면 알아채고 되돌려요(여기서는 뺐어요).' });
    out.push({ label: '메모', value: '문 안쪽 판은 테두리만 그렸어요. 고무 홈·잠금 장치·스피커·멈춤 회로는 뺐어요.' });
    if (stage === 0) {
      out.push({ label: '메모', value: '문 안쪽 덮개가 장치를 모두 가려요. 유리가 문 속에 다 내려가면 보이지 않아서 「유리」 이름표도 숨겨요.' });
    } else {
      out.push({ label: '메모', value: '덮개는 스위치가 있는 띠 조각만 남기고 떼어 냈어요(잘린 면은 살구색). 그래서 전선과 장치가 보여요.' });
    }
    if (stage === 2) {
      out.push({ label: '메모', value: '웜 휠 뒤의 파란 통이 보이게 휠의 안쪽 판에 창을 냈어요(보기 위한 모양이에요). 이 단계에서는 스위치와 손 화살표가 화면 가장자리에 있거나 화면 밖에 있어요.' });
    }
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '문 안쪽', hint: '스위치를 당기면 유리가 올라가고, 누르면 내려가요. 문 속에서 무엇이 유리를 움직일까요?', view: { pos: [0.4, 1.85, 4.75], target: [0.05, 1.62, 0] } },
      { id: 'inside', label: '덮개를 떼면', hint: '파란 통이 한쪽 줄을 감으면 다른 쪽 줄이 풀려요. 위 도르래를 넘은 줄이 유리 받침을 끌어 올려요.', view: { pos: [0.55, 1.5, 4.6], target: [0.15, 1.2, 0] } },
      { id: 'gear', label: '웜과 감는 통', hint: '모터의 웜이 12번 돌아야 웜 휠이 1번 돌아요. 멈추면 웜이 휠을 붙잡아 유리가 내려가지 않아요.', view: { pos: [-0.45, 1.05, 1.55], target: [0.32, 0.53, -0.02] } }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'sw', label: '스위치 올림·내림', min: -1, max: 1, step: 1, value: 0 }],
    presets: [
      { label: '내림', values: { sw: -1 } },
      { label: '멈춤', values: { sw: 0 } },
      { label: '올림', values: { sw: 1 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual) return;
      // 지금 자세와 같은 자동 시각으로 이어 붙인다(마지막으로 움직인 쪽을 이어 간다)
      const c = K.autoTimeFor(hMan, lastDir);
      tm = tm - K.mod(tm, K.T) + c;
      manual = false;
      sw = 0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const sim = dt * speed;
      tm += sim;
      if (manual) hMan = K.stepManual(hMan, sw, sim);
      apply();
      const a = Math.abs(cur.v) / K.V;
      if (speed > 0 && a > 0.02 / K.V) tone.set(90 + 40 * a, 0.35 * a);
    },
    view: { pos: [0.4, 1.85, 4.75], target: [0.05, 1.62, 0] },
    dispose(): void {
      tone.dispose();
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
