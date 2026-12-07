// 085 천장 스프링클러 — 유리관이 깨진 뒤 물의 압력이 마개를 민다. 설계표 docs/modern100-sheets/085.md.
// 식·길·마개 자세는 kit/k085.ts. 0단계 겉모습 · 1단계 잘난 관과 머리 · 2단계 유리관 속(조작 없음).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { brass, glow, paint, rubber, steel } from '../../models/materials';
import { extrude, lathe, merge, mesh, polygonFace, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, ringGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k085';

const CUT = 0xf2c79b; // 잘린 면 살구색
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 drivePostTip 과 같은 방법) */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): void {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
}

/** 닫힌 단면: 반시계로 바로잡고 첫 점을 맨 끝에 다시 붙여 라테를 닫는다 */
function closedSec(sec: V2[]): V2[] {
  let area = 0;
  for (let i = 0; i < sec.length; i++) {
    const a = sec[i]!;
    const b = sec[(i + 1) % sec.length]!;
    area += a[0] * b[1] - b[0] * a[1];
  }
  const s = area < 0 ? [...sec].reverse() : [...sec];
  const f = s[0]!;
  const l = s[s.length - 1]!;
  if (Math.hypot(f[0] - l[0], f[1] - l[1]) > 1e-9) s.push([f[0], f[1]]);
  return s;
}

/** 절반 회전체: 뒤쪽 절반(z ≤ 0) + z = 0 의 앞 잘린 면 둘(k043 revHalf 방법, 재질을 직접 받는다) */
function halfRev(sec: V2[], mat: THREE.Material, cutMat: THREE.Material, name: string): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const s = closedSec(sec);
  grp.add(named(mesh(lathe(s, 48, Math.PI / 2, Math.PI), mat), `${name}Body`));
  for (const sg of [1, -1] as const) {
    const pts = s.map(([r, y]) => [sg * r, y] as V2);
    if (sg < 0) pts.reverse();
    const m = named(mesh(polygonFace(pts), cutMat), `${name}Cut${sg > 0 ? 'A' : 'B'}`);
    m.castShadow = false;
    m.receiveShadow = false;
    grp.add(m);
  }
  return grp;
}

/** 꺾인 막대의 윤곽(반폭 hw, 마디 접기 제한) — 틀의 팔용 */
function stripShape(pts: V2[], hw: number): THREE.Shape {
  const nrm: V2[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1]![0] - pts[i]![0];
    const dy = pts[i + 1]![1] - pts[i]![1];
    const L = Math.hypot(dx, dy);
    nrm.push([dy / L, -dx / L]);
  }
  const off = (i: number, sgn: number): V2 => {
    let mx: number, my: number;
    if (i === 0) [mx, my] = nrm[0]!;
    else if (i === pts.length - 1) [mx, my] = nrm[nrm.length - 1]!;
    else {
      const [ax, ay] = nrm[i - 1]!;
      const [bx, by] = nrm[i]!;
      mx = ax + bx;
      my = ay + by;
      const L = Math.hypot(mx, my);
      if (L > 1e-9) {
        mx /= L;
        my /= L;
      } else {
        mx = ax;
        my = ay;
      }
      const cos = Math.max(0.35, mx * ax + my * ay);
      mx /= cos;
      my /= cos;
    }
    return [pts[i]![0] + sgn * hw * mx, pts[i]![1] + sgn * hw * my];
  };
  const s = new THREE.Shape();
  const left = pts.map((_, i) => off(i, 1));
  const right = pts.map((_, i) => off(i, -1)).reverse();
  s.moveTo(left[0]![0], left[0]![1]);
  for (let i = 1; i < left.length; i++) s.lineTo(left[i]![0], left[i]![1]);
  for (const p of right) s.lineTo(p[0], p[1]);
  s.closePath();
  return s;
}

/** 평면 화살표(+y 밑변, 막대 r .012 · 머리 원뿔 r .035). 길이는 매 프레임 scale 로 */
function makeArrow(name: string, color: number): { grp: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh } {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const sg = new THREE.CylinderGeometry(0.012, 0.012, 1, 12);
  sg.translate(0, 0.5, 0);
  const shaft = mesh(sg, m);
  const head = mesh(new THREE.ConeGeometry(0.035, 1, 16).translate(0, 0.5, 0), m);
  head.castShadow = shaft.castShadow = false;
  shaft.renderOrder = head.renderOrder = 8;
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, shaft, head };
}

const HEAD_Y = 2.62; // 머리 그룹의 세계 y(1·2단계). 로컬 y = 표의 y − 2.62

interface HeadRefs {
  grp: THREE.Group;
  cap: THREE.Group;
  glass: THREE.Group | null;
  liquid: THREE.Group | null;
  bubble: THREE.Mesh | null;
  shards: THREE.InstancedMesh | null;
}

/** 머리 하나. full = 0단계의 온전한 머리(유리 대신 빨간 덩어리와 유리 끝만). sfx 는 이름표 끝 고리 이름 구별용 */
function buildHead(full: boolean, sfx: string): HeadRefs {
  const grp = named(new THREE.Group(), `head${sfx}`);
  const matBrass = brass({ color: 0xd7a53c });
  const cutBrass = paint(CUT, { roughness: 0.6 });
  // 노즐(절반) + 틀 두 팔 + 목 + 가운데 통
  const nozzlePts: V2[] = [[0.22, 0], [0.22, -0.2], [0.16, -0.28], [0.16, -0.4], [0.3, -0.4], [0.3, -0.26], [0.36, -0.26], [0.36, 0]];
  grp.add(full ? named(mesh(lathe(closedSec(nozzlePts), 48), matBrass), `nozzle${sfx}`) : halfRev(nozzlePts, matBrass, cutBrass, `nozzle${sfx}`));
  const stripR = extrude(stripShape([[0.32, -0.135], [0.62, -0.32], [0.62, -1.17], [0.15, -1.41]], 0.05), 0.12);
  const stripL = extrude(stripShape([[-0.32, -0.135], [-0.62, -0.32], [-0.62, -1.17], [-0.15, -1.41]], 0.05), 0.12);
  const tube = closedSec([[0.07, -1.52], [0.16, -1.52], [0.16, -1.3], [0.07, -1.3]]);
  const neck = closedSec([[0, -1.58], [0.12, -1.52], [0, -1.52]]);
  grp.add(named(mesh(merge([stripR, stripL, lathe(tube, 48), lathe(neck, 32)]), matBrass), `frame${sfx}`));
  // 조임 나사(온전한 회전체)
  grp.add(
    named(
      mesh(lathe(closedSec([[0, -1.52], [0.068, -1.52], [0.068, -1.26], [0.1, -1.26], [0.1, -1.2], [0, -1.2]]), 48), steel({ color: 0x9aa8b3 })),
      `loadScrew${sfx}`
    )
  );
  // 물 퍼뜨리는 판: 원판 r .45에 부채꼴 12개를 한 윤곽으로 압출(y 1.00~1.04)
  const dShape = new THREE.Shape();
  for (let j = 0; j < 12; j++) {
    const a0 = (30 * j + 11) * K.DEG;
    const a1 = (30 * j + 19) * K.DEG;
    const b1 = (30 * j + 41) * K.DEG;
    const px = 0.45 * Math.cos(a0);
    const py = 0.45 * Math.sin(a0);
    if (j === 0) dShape.moveTo(px, py);
    else dShape.lineTo(px, py);
    dShape.absarc(0, 0, 0.45, a0, a1, false);
    dShape.lineTo(0.78 * Math.cos(a1), 0.78 * Math.sin(a1));
    dShape.absarc(0, 0, 0.78, a1, b1, false);
  }
  dShape.closePath();
  const dGeo = extrude(dShape, 0.04);
  dGeo.rotateX(Math.PI / 2);
  dGeo.translate(0, -1.6, 0); // extrude 는 가운데 기준: y 1.00~1.04
  grp.add(named(mesh(dGeo, brass({ color: 0xe3bd5c })), `deflector${sfx}`));
  // 마개(온전함, 그룹 중심 y 2.21)
  const cap = named(new THREE.Group(), `cap${sfx}`);
  cap.position.y = 2.21 - HEAD_Y;
  const teal = paint(0x12958f);
  cap.add(named(mesh(lathe(closedSec([[0, -0.09], [0.24, -0.09], [0.24, -0.01], [0, -0.01]]), 48), teal), `capDisk${sfx}`));
  cap.add(named(mesh(lathe(closedSec([[0, -0.01], [0.14, -0.01], [0.14, 0.09], [0, 0.09]]), 32), teal), `capCol${sfx}`));
  cap.add(named(mesh(lathe(closedSec([[0.165, -0.01], [0.24, -0.01], [0.24, 0.01], [0.165, 0.01]]), 48), rubber({ color: 0x27313a })), `gasket${sfx}`));
  cap.add(named(mesh(ringGeo(0.225, 0.243, -0.056, -0.044, 15, 165), paint(0x2f7fd8, { grain: false })), `capStripe${sfx}`));
  grp.add(cap);
  // 이름표 끝 고리(팔)
  addTip(`tip${sfx}ArmL`, grp, -0.62, -0.72, 0.061);
  addTip(`tip${sfx}ArmR0`, grp, 0.62, -0.72, 0.061);
  addTip(`tip${sfx}ArmR1`, grp, 0.64, -0.67, 0.061);
  let liquid: THREE.Group | null = null;
  let bubble: THREE.Mesh | null = null;
  let shards: THREE.InstancedMesh | null = null;
  let glass: THREE.Group | null = null;
  if (!full) {
    // 유리관(절반, 불투명)과 빨간 액체(절반, flow)
    const glassMat = paint(0xcfe6ee, { roughness: 0.2 });
    glass = halfRev(
        [[0, -1.2], [0.05, -1.18], [0.06, -1.1], [0.13, -1.0], [0.13, -0.64], [0.06, -0.56], [0.05, -0.5], [0, -0.5], [0, -0.6], [0.05, -0.61], [0.112, -0.67], [0.112, -0.97], [0.05, -1.05], [0, -1.06]],
        glassMat,
        glassMat,
        `bulbGlass${sfx}`
    );
    grp.add(glass);
    const redMat = paint(0xd8362f);
    liquid = halfRev([[0, -1.06], [0.05, -1.05], [0.112, -0.97], [0.112, -0.67], [0.05, -0.61], [0, -0.6]], redMat, redMat, `bulbLiquid${sfx}`);
    setMM(liquid, { kind: 'flow' });
    grp.add(liquid);
    // 공기 방울: 액체의 잘린 면에 놓인 반지름 1 원판, scale.x·y = bub
    bubble = named(mesh(new THREE.CircleGeometry(1, 24), paint(0xf4fbff, { grain: false })), `bubble${sfx}`);
    bubble.position.set(0, 1.88 - HEAD_Y, 0.006);
    bubble.castShadow = false;
    bubble.receiveShadow = false;
    setMM(bubble, { kind: 'flow' });
    bubble.userData.noAO = true;
    grp.add(bubble);
    // 흐름(flow) 메시에는 지시선이 생기지 않아 머리 그룹에 둔다
    addTip(`tip${sfx}Bub`, grp, 0.03, 1.88 - HEAD_Y, 0.012);
    // 유리 조각: 한 변 .05 얇은 세모 열 개(머리 그룹의 자식)
    const tri = new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.05, 0, 0, 0, 0.05, 0], 3))
      .setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    shards = new THREE.InstancedMesh(tri, paint(0xcfe6ee, { grain: false }), 10);
    shards.name = `shards${sfx}`;
    shards.castShadow = false;
    shards.receiveShadow = false;
    shards.frustumCulled = false;
    setMM(shards, { kind: 'flow' });
    shards.userData.noAO = true;
    grp.add(shards);
    addTip(`tip${sfx}Glass1`, grp, -0.121, -0.8, 0.002);
    addTip(`tip${sfx}Glass2`, grp, -0.121, -0.92, 0.002);
    addTip(`tip${sfx}Liquid`, grp, 0.07, -0.9, 0.003);
    addTip(`tip${sfx}Screw`, grp, 0.035, -1.23, 0.095);
    addTip(`tip${sfx}Plate`, grp, -0.1, -1.6, 0.773);
    addTip(`tip${sfx}Cap`, cap, -0.042, -0.05, 0.237);
  }
  if (full) {
    // 0단계: 온전한 빨간 덩어리와 위아래 유리 끝. 깨지면 함께 숨긴다
    glass = named(new THREE.Group(), `bulb${sfx}`);
    const ends = merge([cylGeo('y', 0.05, -1.2, -1.06, 0, 0, 24), cylGeo('y', 0.05, -0.6, -0.5, 0, 0, 24)]);
    glass.add(
      named(mesh(lathe(closedSec([[0, -1.06], [0.05, -1.05], [0.112, -0.97], [0.112, -0.67], [0.05, -0.61], [0, -0.6]]), 32), paint(0xd8362f)), `bulbRed${sfx}`),
      named(mesh(ends, paint(0xcfe6ee, { roughness: 0.2 })), `bulbEnds${sfx}`)
    );
    grp.add(glass);
  }
  return { grp, cap, glass, liquid, bubble, shards };
}

export default function buildD085(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.4));
  // ───────────── 재질 ─────────────
  const matPipe = paint(0x8092a0, { grain: false });
  const matPost = paint(0x5b6b76);
  const matWall = paint(0x7f9cae, { grain: false });
  const matCeil = paint(0xdde5ea, { grain: false });
  const matWater = paint(0x8ccbea, { grain: false });

  // ───────────── 0단계 방(겉모습) ─────────────
  const room = named(new THREE.Group(), 'room');
  g.add(room);
  room.add(named(mesh(boxGeo(-1.95, 1.95, 0.18, 3.05, -1.0, -0.95), matWall), 'roomBack'));
  room.add(named(mesh(boxGeo(-1.95, 1.95, 3.05, 3.11, -1.0, 0.25), matCeil), 'ceiling'));
  const pipeGeo = new THREE.CylinderGeometry(0.07, 0.07, 3.8, 24);
  pipeGeo.rotateZ(Math.PI / 2);
  pipeGeo.translate(0, 2.78, 0);
  room.add(named(mesh(pipeGeo, matPipe), 'roomPipe'));
  room.add(named(mesh(merge([boxGeo(0.27, 0.33, 2.849, 3.05, -0.03, 0.03), boxGeo(-0.33, -0.27, 2.849, 3.05, -0.03, 0.03)]), matPost), 'pipeHanger'));
  addTip('tip0Pipe', room, 0, 2.78, 0.071);
  const heatPlate = named(mesh(cylGeo('y', 0.28, 0.18, 0.24, -0.95, 0, 32), paint(0x6b7780)), 'heatPlate');
  room.add(heatPlate);
  addTip('tip0Heat', heatPlate, -0.75, 0.241, 0.12);
  const headA = buildHead(true, 'A');
  headA.grp.position.set(-0.95, 2.71, 0);
  room.add(headA.grp);
  const headB = buildHead(true, 'B');
  headB.grp.position.set(0.95, 2.71, 0);
  room.add(headB.grp);

  // ───────────── 1·2단계 잘린 관 ─────────────
  const cutSet = named(new THREE.Group(), 'cutSet');
  g.add(cutSet);
  const cutFaceMat = paint(CUT, { roughness: 0.6 });
  cutSet.add(named(mesh(boxGeo(-1.9, 1.9, 3.1, 3.18, -0.5, 0), matPipe), 'pipeTop'));
  cutSet.add(named(mesh(boxGeo(-1.9, 1.9, 2.62, 3.18, -0.58, -0.5), matPipe), 'pipeBack'));
  cutSet.add(
    named(
      mesh(merge([boxGeo(-1.9, -0.22, 2.62, 2.7, -0.5, 0), boxGeo(0.22, 1.9, 2.62, 2.7, -0.5, 0), boxGeo(-0.22, 0.22, 2.62, 2.7, -0.5, -0.22)]), matPipe),
      'pipeBottom'
    )
  );
  cutSet.add(named(mesh(boxGeo(1.82, 1.9, 2.7, 3.1, -0.5, 0), matPipe), 'pipeEnd'));
  cutSet.add(
    named(
      mesh(
        merge([boxGeo(-1.9, 1.9, 3.1, 3.18, 0, 0.004), boxGeo(-1.9, -0.22, 2.62, 2.7, 0, 0.004), boxGeo(0.22, 1.9, 2.62, 2.7, 0, 0.004), boxGeo(1.82, 1.9, 2.7, 3.1, 0, 0.004)]),
        cutFaceMat
      ),
      'pipeCut'
    )
  );
  cutSet.add(named(mesh(merge([boxGeo(1.7, 1.8, 0.18, 2.62, -0.58, -0.5), boxGeo(-1.8, -1.7, 0.18, 2.62, -0.58, -0.5)]), matPost), 'pipePosts'));
  const waterPanel = named(mesh(boxGeo(-1.9, 1.82, 0, 1, -0.498, -0.49), matWater), 'waterPanel');
  waterPanel.position.y = 2.7;
  waterPanel.castShadow = false;
  waterPanel.receiveShadow = false;
  setMM(waterPanel, { kind: 'flow' });
  waterPanel.userData.noAO = true;
  cutSet.add(waterPanel);
  addTip('tip1Pipe', cutSet, -1.2, 2.66, 0.005);
  const nozWater = halfRev(closedSec([[0, 2.31], [0.155, 2.31], [0.155, 2.7], [0, 2.7]]), matWater, matWater, 'nozzleWater');
  setMM(nozWater, { kind: 'flow' });
  nozWater.traverse((o) => {
    o.userData.noAO = true;
    const m = o as THREE.Mesh;
    if (m.isMesh === true) {
      m.castShadow = false;
      m.receiveShadow = false;
    }
  });
  cutSet.add(nozWater);
  // 1·2단계의 머리
  const head = buildHead(false, 'H');
  head.grp.position.set(0, HEAD_Y, 0);
  g.add(head.grp);
  // ───────────── 흐름의 점(InstancedMesh · noAO · 깊이 검사 켬) ─────────────
  const mkDots = (name: string, color: number, r: number, n: number): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 10, 8), paint(color, { grain: false }), n);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    setMM(im, { kind: 'flow' });
    im.userData.noAO = true;
    g.add(im);
    return im;
  };
  const N_PIPE = 18; // 한 줄 점 수(간격 .16)
  const N_SPREAD = 19;
  const N_W0 = 18;
  const N_AIR12 = 15;
  const N_AIR0 = 17;
  const pipeDots = mkDots('pipeDots', 0x1464b4, 0.03, 3 * N_PIPE);
  const spreadDots = mkDots('spreadDots', 0x1464b4, 0.026, 10 * N_SPREAD);
  const w0Dots = mkDots('w0Dots', 0x1464b4, 0.024, 8 * N_W0);
  const air12Dots = mkDots('air12Dots', 0xff7a1f, 0.028, 2 * N_AIR12);
  const air0Dots = mkDots('air0Dots', 0xff7a1f, 0.028, 2 * N_AIR0);
  const tmpM = new THREE.Matrix4();
  /** 점 하나를 놓는다. s ≤ 0 이면 숨긴다. 시작과 끝 .06 에서 크기를 줄인다 */
  const putDot = (im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, d: number, len: number, sIn: number): void => {
    const ramp = Math.min(1, d / 0.06, (len - d) / 0.06);
    const s = sIn <= 0.002 || ramp <= 0.002 ? 0 : sIn * Math.min(1, ramp);
    tmpM.makeScale(s, s, s);
    tmpM.setPosition(x, s > 0 ? y : HIDE_Y, z);
    im.setMatrixAt(i, tmpM);
  };
  const HIDE_Y = -10;

  /** 모든 흐름 점의 자리. c 는 주기 안의 시각, stage 로 줄을 고른다 */
  const fr = (x: number, gap: number): number => x - gap * Math.floor(x / gap + 1e-9);
  const p2: K.P2 = [0, 0];
  const capPresent = (c: number): boolean => c < 6.25 || c >= 13.8;
  const placeDots = (c: number, stage: number): void => {
    const q = K.qOf(c);
    const Q = K.bigQ(c);
    const dStop = 1.6 * Math.max(0, c - 11.25);
    const lvl = K.levelOf(c);
    const pipeShow = stage >= 1 && lvl >= 0.98;
    for (let k = 0; k < 3; k++) {
      const pts = K.PIPE_PTS[k]!;
      const len = K.PIPE_LEN[k]!;
      for (let i = 0; i < N_PIPE; i++) {
        const d = 0.16 * i + fr(q, 0.16);
        let s = d <= len ? 1 : 0;
        if (capPresent(c) && d > len - 0.12) s = 0; // 마개가 있으면 끝 .12 를 숨겨 위에서 멈춘다
        if (s > 0) {
          K.pathAt(pts, d, p2);
          putDot(pipeDots, k * N_PIPE + i, p2[0]!, p2[1]!, 0.035, d, len, pipeShow ? s : 0);
        } else putDot(pipeDots, k * N_PIPE + i, 0, 0, 0, d, len, 0);
      }
    }
    const spreadShow = stage >= 1 && c < 13.1;
    for (let j = 0; j < 10; j++) {
      const a = K.SPREAD_A[j]! * K.DEG;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      for (let i = 0; i < N_SPREAD; i++) {
        const d = 0.16 * i + fr(Q, 0.16);
        const s = d <= Q && d >= dStop ? 1 : 0;
        if (s > 0) {
          K.pathAt(K.SPREAD_PTS, d, p2);
          putDot(spreadDots, j * N_SPREAD + i, p2[0]! * ca, p2[1]!, p2[0]! * sa, d, K.SPREAD_LEN, spreadShow ? s : 0);
        } else putDot(spreadDots, j * N_SPREAD + i, 0, 0, 0, d, K.SPREAD_LEN, 0);
      }
    }
    const w0Show = stage === 0 && c < 13.1;
    // 물의 맨 앞은 마개가 옆으로 비킨 뒤(6.42초)에 아래로 나아간다
    const front0 = Math.min(Q, 0.05 + 1.6 * Math.max(0, c - 6.42));
    for (let j = 0; j < 8; j++) {
      const a = K.WATER0_A[j]! * K.DEG;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      for (let i = 0; i < N_W0; i++) {
        const d = 0.16 * i + fr(Q, 0.16);
        const s = d <= front0 && d >= dStop ? 1 : 0;
        if (s > 0) {
          K.pathAt(K.WATER0_PTS, d, p2);
          const sc = d < 0.8 ? 0.6 : 1; // 작은 머리 위쪽의 점은 .6배
          putDot(w0Dots, j * N_W0 + i, -0.95 + p2[0]! * ca, p2[1]!, p2[0]! * sa, d, K.WATER0_LEN, w0Show ? sc : 0);
        } else putDot(w0Dots, j * N_W0 + i, 0, 0, 0, d, K.WATER0_LEN, 0);
      }
    }
    const airMul = K.S((c - 1) / 0.3) - K.S((c - 6.3) / 0.5);
    for (let sgn = 0; sgn < 2; sgn++) {
      const sx = sgn === 0 ? 1 : -1;
      for (let i = 0; i < N_AIR12; i++) {
        const d = 0.14 * i + fr(0.42 * c, 0.14);
        const s = d <= K.AIR12_LEN ? airMul : 0;
        if (s > 0) {
          K.pathAt(K.AIR12_PTS, d, p2);
          putDot(air12Dots, sgn * N_AIR12 + i, p2[0]! * sx, p2[1]!, 0.3, d, K.AIR12_LEN, stage >= 1 ? s : 0);
        } else putDot(air12Dots, sgn * N_AIR12 + i, 0, 0, 0, d, K.AIR12_LEN, 0);
      }
      const x0 = -0.95 + (sgn === 0 ? 0.38 : -0.38);
      for (let i = 0; i < N_AIR0; i++) {
        const d = 0.14 * i + fr(0.42 * c, 0.14);
        const s = d <= K.AIR0_LEN ? airMul : 0;
        putDot(air0Dots, sgn * N_AIR0 + i, x0, 0.3 + d, 0, d, K.AIR0_LEN, stage === 0 ? s : 0);
      }
    }
    pipeDots.instanceMatrix.needsUpdate = true;
    spreadDots.instanceMatrix.needsUpdate = true;
    w0Dots.instanceMatrix.needsUpdate = true;
    air12Dots.instanceMatrix.needsUpdate = true;
    air0Dots.instanceMatrix.needsUpdate = true;
  };

  // ───────────── 힘 화살표(2단계만, 평면형 · 깊이 검사 끔 · renderOrder 8) ─────────────
  const arrWater = makeArrow('arrWater', 0x8e24aa);
  const arrBulb = makeArrow('arrBulb', 0x2fae5a);
  const arrLiq = [makeArrow('arrLiq0', 0xffd23e), makeArrow('arrLiq1', 0xffd23e), makeArrow('arrLiq2', 0xffd23e), makeArrow('arrLiq3', 0xffd23e)];
  g.add(arrWater.grp, arrBulb.grp);
  for (const a of arrLiq) g.add(a.grp);
  const setArrow = (a: { grp: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh }, x: number, y: number, z: number, rot: number, len: number): void => {
    a.grp.position.set(x, y, z);
    a.grp.rotation.z = rot;
    const hl = Math.min(0.07, 0.55 * len);
    a.shaft.scale.y = Math.max(0.01, len - hl);
    a.head.scale.y = hl;
    a.head.position.y = Math.max(0.01, len - hl);
  };

  // ───────────── 이름표(표의 자리·끝 고리·배율) ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: string | null;
    k: number;
    px: number;
    py: number;
    pz: number;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '천장의 물 관', target: 'tip0Pipe', k: 0.75, px: 0, py: 3.12, pz: 0.3 },
    { st: 0, text: '뜨거워진 머리', target: 'tipAArmL', k: 0.72, px: -1.45, py: 2.3, pz: 0.4 },
    { st: 0, text: '덜 뜨거운 머리', target: 'tipBArmR0', k: 0.72, px: 1.5, py: 2.3, pz: 0.4 },
    { st: 0, text: '열이 나는 곳', target: 'tip0Heat', k: 0.72, px: -0.2, py: 0.36, pz: 0.5 },
    { st: 0, text: '뜨거운 공기', target: null, k: 0.7, px: -0.95, py: 1.35, pz: 0.3 },
    { st: 1, text: '물 관', target: 'tip1Pipe', k: 0.62, px: -1.35, py: 2.46, pz: 0.3 },
    { st: 1, text: '틀', target: 'tipHArmR1', k: 0.62, px: 0.98, py: 2.06, pz: 0.3 },
    { st: 1, text: '물 퍼뜨리는 판', target: 'tipHPlate', k: 0.6, px: -1.35, py: 0.72, pz: 0.3 },
    { st: 1, text: '마개', target: 'tipHCap', k: 0.62, px: -0.85, py: 2.18, pz: 0.3 },
    { st: 1, text: '유리관', target: 'tipHGlass1', k: 0.62, px: -0.92, py: 1.82, pz: 0.3 },
    { st: 1, text: '조임 나사', target: 'tipHScrew', k: 0.6, px: 0.98, py: 1.42, pz: 0.3 },
    { st: 1, text: '뜨거운 공기', target: null, k: 0.6, px: 1.38, py: 0.95, pz: 0.3 },
    { st: 2, text: '마개', target: 'tipHCap', k: 0.42, px: -0.46, py: 2.17, pz: 0.2 },
    { st: 2, text: '유리관', target: 'tipHGlass2', k: 0.42, px: -0.42, py: 1.6, pz: 0.2 },
    { st: 2, text: '빨간 액체', target: 'tipHLiquid', k: 0.42, px: 0.48, py: 1.58, pz: 0.2 },
    { st: 2, text: '작은 공기 방울', target: 'tipHBub', k: 0.42, px: 0.46, py: 1.9, pz: 0.2 },
    { st: 2, text: '조임 나사', target: 'tipHScrew', k: 0.42, px: 0.46, py: 1.36, pz: 0.2 },
    { st: 2, text: '액체가 유리를 미는 힘', target: null, k: 0.38, px: -0.6, py: 1.83, pz: 0.2 },
    { st: 2, text: '물이 마개를 미는 힘', target: null, k: 0.38, px: 0, py: 2.62, pz: 0.2 },
    { st: 2, text: '유리관이 받치는 힘', target: null, k: 0.38, px: 0.38, py: 2.04, pz: 0.2 }
  ];
  const noLeader = named(new THREE.Group(), 'noLeader085');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `label_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target === null ? noLeader : td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(td.px, td.py, td.pz);
    g.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 적용 ─────────────
  let tm = 0;
  let stage = 0;
  const capP: K.CapPose = { home: true, drop: 0, rho: 0, ang: 0, scl: 1 };
  const heatHot = paint(0xf05a28);
  const heatCold = heatPlate.material as THREE.Material;
  const AX = new THREE.Vector3(Math.sin(60 * K.DEG), 0, -Math.cos(60 * K.DEG));
  const qt = new THREE.Quaternion();
  const setCap = (r: HeadRefs): void => {
    r.cap.position.set(capP.rho * 0.5, -0.41 - capP.drop, capP.rho * Math.sin(60 * K.DEG));
    if (capP.ang > 0) {
      qt.setFromAxisAngle(AX, capP.ang);
      r.cap.quaternion.copy(qt);
    } else r.cap.quaternion.identity();
    r.cap.scale.setScalar(Math.max(0.001, capP.scl));
    r.cap.visible = capP.scl > 0.01;
  };
  const apply = (): void => {
    const c = K.mod15(tm);
    const hs = K.headScaleOf(c);
    const on = K.bulbOn(c);
    const bub = K.bubbleR(c);
    room.visible = stage === 0;
    cutSet.visible = stage >= 1;
    heatPlate.material = c > 1 && c < 6.6 ? heatHot : heatCold;
    head.grp.visible = stage >= 1 && hs >= 0.01;
    head.grp.scale.setScalar(Math.max(0.001, hs));
    headA.grp.visible = stage === 0 && hs >= 0.01;
    headA.grp.scale.setScalar(Math.max(0.001, 0.38 * hs));
    headB.grp.visible = stage === 0;
    headB.grp.scale.setScalar(0.38);
    if (head.glass !== null) head.glass.visible = on;
    if (headA.glass !== null) headA.glass.visible = on;
    if (head.liquid !== null) head.liquid.visible = on;
    if (head.bubble !== null) {
      const bs = bub >= 0.004 ? bub : 0;
      head.bubble.visible = stage >= 1 && bs > 0;
      head.bubble.scale.set(bs, bs, 1);
    }
    K.capPose(c, capP);
    setCap(head);
    if (stage === 0) {
      setCap(headA);
    }
    pipeDots.visible = stage >= 1;
    spreadDots.visible = stage >= 1;
    air12Dots.visible = stage >= 1;
    w0Dots.visible = stage === 0;
    air0Dots.visible = stage === 0;
    placeDots(c, stage);
    const lvl = K.levelOf(c);
    waterPanel.visible = stage >= 1 && lvl >= 0.01;
    waterPanel.scale.y = Math.max(0.001, 0.4 * lvl);
    nozWater.visible = stage >= 1 && lvl > 0.5;
    const sh = head.shards;
    if (sh !== null) {
      const shVis = stage >= 1 && c >= 6 && c <= 6.5;
      const u = shVis ? (c - 6) / 0.5 : 0;
      const s = shVis ? 1 - u : 0;
      for (let j = 0; j < 10; j++) {
        const az = (36 * j + 12) * K.DEG;
        const R = 0.1 + 0.28 * u;
        tmpM.makeScale(s, s, s);
        tmpM.setPosition(R * Math.cos(az), 1.62 + 0.04 * j - HEAD_Y - 0.2 * u * u, R * Math.sin(az));
        sh.setMatrixAt(j, tmpM);
      }
      sh.instanceMatrix.needsUpdate = true;
    }
    const forceOn = c < 6 || c >= 14.7;
    arrWater.grp.visible = stage === 2 && forceOn;
    arrBulb.grp.visible = stage === 2 && forceOn;
    setArrow(arrWater, 0, 2.56, 0.16, Math.PI, 0.24);
    setArrow(arrBulb, 0.17, 1.92, 0.16, 0, 0.19);
    const liqLen = 0.08 + 0.18 * K.pressOf(c);
    const liqVis = stage === 2 && c >= 5.2 && c <= 6;
    const liqAt: [number, number][] = [
      [-0.112, 1.72],
      [0.112, 1.72],
      [-0.112, 1.9],
      [0.112, 1.9]
    ];
    for (let i = 0; i < 4; i++) {
      const [lx, ly] = liqAt[i]!;
      arrLiq[i]!.grp.visible = liqVis;
      setArrow(arrLiq[i]!, lx, ly, 0.06, lx < 0 ? Math.PI / 2 : -Math.PI / 2, liqLen);
    }
    const headThere = K.headThere(c);
    const airVis0 = c >= 1.3 && c <= 6.6;
    const airVis1 = c >= 1.3 && c <= 6.3;
    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      const w = wraps[i]!;
      let vis = td.st === stage;
      if (td.text === '뜨거워진 머리') vis = vis && c < 13;
      else if (td.text === '뜨거운 공기') vis = vis && (td.st === 0 ? airVis0 : airVis1);
      else if (td.text === '틀' || td.text === '물 퍼뜨리는 판' || td.text === '조임 나사') vis = vis && headThere;
      else if (td.text === '마개') vis = vis && K.capHome(c);
      else if (td.text === '유리관' || td.text === '빨간 액체') vis = vis && on;
      else if (td.text === '작은 공기 방울') vis = vis && c < 4.8;
      else if (td.text === '액체가 유리를 미는 힘') vis = vis && liqVis;
      else if (td.text === '물이 마개를 미는 힘' || td.text === '유리관이 받치는 힘') vis = vis && forceOn;
      w.visible = vis;
    }
  };
  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };

  const 지금 = (c: number): string =>
    c < 1
      ? '유리관이 마개를 받침'
      : c < 5
        ? '액체가 부풀고 공기 방울이 작아짐'
        : c < 6
          ? '방울이 사라지고 압력이 커짐'
          : c < 6.05
            ? '유리관이 깨짐'
            : c < 6.25
              ? '물이 마개를 밀어냄'
              : c < 11.25
                ? '물이 판에 부딪혀 퍼짐'
                : c < 12.4
                  ? '물을 잠금'
                  : c < 13.1
                    ? '관에 남은 물을 뺌'
                    : c < 14.1
                      ? '쓴 머리를 새것으로 바꿈'
                      : '물을 다시 채움';
  const 온도글 = (c: number): string => (K.bulbOn(c) ? `${Math.round(K.temp1(c))}℃` : c < 13.1 ? '깨짐' : '교체 중');
  const 원리 = [
    '연기를 알아채는 장치가 아니에요. 자기 유리관이 정한 온도 가까이 뜨거워진 머리만 열려요. 옆의 머리가 열렸다고 함께 열리지는 않아요.',
    '물은 마개를 아래로 밀고, 유리관은 마개를 받쳐요. 유리관이 깨지면 물이 마개를 밀어내요. 그다음 물이 판에 부딪혀 넓게 퍼져요.',
    '액체가 부풀면 방울 속 공기가 눌리고 액체에 녹아 방울이 사라져요. 이제 남은 공간이 없어서 더 부푸는 액체의 압력이 크게 높아져요. 그 힘으로 유리관이 깨져요.'
  ];
  const notes = (): MovementNote[] => {
    const c = K.mod15(tm);
    const out: MovementNote[] = [];
    out.push({ label: '지금', value: 지금(c) });
    out.push({ label: stage === 0 ? '왼쪽 유리관의 온도(모형)' : '유리관의 온도(모형)', value: 온도글(c) });
    if (stage === 0) out.push({ label: '오른쪽 유리관의 온도(모형)', value: `${Math.round(K.temp2(c))}℃` });
    out.push({ label: '여는 온도의 예', value: '68℃(빨간 액체)' });
    out.push({ label: '빨간 액체', value: '물이 아니에요. 열을 받으면 잘 부푸는 액체(글리세린이나 알코올 같은 것)에 색을 넣은 것이에요. 뜨거워지면 부풀어 유리관을 안에서 밀어 깨뜨려요.' });
    out.push({ label: '액체의 색', value: '색은 유리관이 깨지는 온도의 표시예요. 주황 57℃, 빨강 68℃, 노랑 79℃, 초록 93℃, 파랑 141℃처럼 정해져 있어요.' });
    if (stage >= 1) out.push({ label: '물', value: c < 6.25 ? '흐르지 않음' : c < 11.25 ? '흐름' : c < 13.1 ? '나머지 물이 떨어짐' : '흐르지 않음' });
    out.push({ label: '원리', value: 원리[stage]! });
    out.push({
      label: '메모',
      value:
        '스프링클러 머리에 옷걸이나 장식 등 어떤 물건도 걸거나 건드리지 마세요. 불이 나면 먼저 안전하게 대피한 다음 119에 신고해요. 승강기는 타지 마세요. 물이 나와도 남아서 불을 끄거나 구경하지 마세요.'
    });
    out.push({
      label: '메모',
      value:
        '관에 늘 물이 차 있는 습식의 한 예예요. 머리 쪽 관에 공기나 가스가 든 방식, 모든 머리에서 한꺼번에 물을 내는 방식도 있어요. 여는 온도와 액체의 색은 제품에 표시된 것을 따라요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '뜨거운 공기는 주황 점으로 나타냈고 불꽃과 연기는 그리지 않았어요. 오른쪽 머리도 충분히 뜨거워지면 열려요.'
          : stage === 1
            ? '유리관과 관의 앞쪽을 잘랐어요. 유리 조각은 작게 줄여 바로 사라지게 했어요. 마개가 나가는 길과 물의 양은 실제와 달라요.'
            : '방울이 약 59℃에서 사라지고 68℃에서 깨지는 것은 화면을 위한 값이에요. 조임 나사도 유리관을 미리 눌러 마개를 막아요. 화살표의 길이는 실제 힘의 크기가 아니에요.'
    });
    out.push({ label: '메모', value: '물을 잠그는 일과 머리를 통째로 바꾸는 일은 짧게 줄였어요. 이런 일은 관리하는 사람에게 맡겨야 해요.' });
    return out;
  };
  apply();
  return {
    group: g,
    stages: [
      {
        id: 'look',
        label: '열리는 머리',
        hint: '왼쪽 아래에서 뜨거운 공기가 올라와요. 두 머리 가운데 어느 쪽만 열리는지 보세요.',
        view: { pos: [0.4, 1.95, 4.95], target: [0, 1.62, 0] }
      },
      {
        id: 'inside',
        label: '물이 나오는 길',
        hint: '유리관이 깨지기 전에는 물이 멈춰 있어요. 유리관, 마개, 물이 움직이는 차례를 보세요.',
        view: { pos: [0.3, 2.05, 5.3], target: [0, 1.7, 0] }
      },
      {
        id: 'bulb',
        label: '유리관 속',
        hint: '흰 공기 방울이 먼저 사라져요. 그다음 노란 화살표가 커지고 유리관이 깨지는지 보세요.',
        view: { pos: [0.15, 1.95, 2.75], target: [0.02, 1.8, 0] }
      }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.4, 1.95, 4.95], target: [0, 1.62, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
