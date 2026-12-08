// 078 컨테이너 잠금쇠 — 길쭉한 머리를 구멍과 나란히 넣고 90° 돌려 건다.
// 설계표 docs/modern100-sheets/078.md · 식은 kit/k078.ts. 좌표는 움직임이 0일 때의 세계 좌표.
// 1·2단계: 앞쪽(z>0)을 자른 모서리 쇠 1개 + 틀. 0단계: 컨테이너 전체와 크레인.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { extrude, merge, mesh, shapeFrom, stadiumShape } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k078';

const CUT = 0xf2c79b; // 잘린 면 살구색
const TEAL = 0x4d929d; // 모서리 쇠 청록
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d051 addTip 과 같은 방법) */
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

/** 알약(z 방향 긴) 윤곽 64점. alongX 면 x·z 를 바꿔 긴 쪽이 x */
function stadiumPts(halfLen: number, halfWid: number, alongX = false): [number, number][] {
  const cc = halfLen - halfWid;
  const pts: [number, number][] = [];
  for (let i = 0; i < 32; i++) {
    const a = (Math.PI * i) / 32;
    pts.push([Math.cos(a) * halfWid, cc + Math.sin(a) * halfWid]);
  }
  for (let i = 0; i < 32; i++) {
    const a = Math.PI + (Math.PI * i) / 32;
    pts.push([Math.cos(a) * halfWid, -cc + Math.sin(a) * halfWid]);
  }
  return alongX ? pts.map(([x, z]) => [z, x]) : pts;
}

/** 알약 단면을 여러 층으로 잇는 머리: 옆면(이어진 법선) + 위·아래 뚜껑(평면). layers 는 위(y 큰)부터 아래로 */
function loftPill(
  name: string,
  halfLen: number,
  halfWid: number,
  layers: { y: number; s: number }[],
  mat: THREE.Material,
  alongX = false
): THREE.Group {
  const pts = stadiumPts(halfLen, halfWid, alongX);
  // 옆면: 층별로 꼭짓점을 나눠 쓰는 인덱스 지오메트리(평평한 면 번갈아 보이는 띠 무늬를 없앤다)
  const vp: number[] = [];
  for (const L of layers) {
    for (const p of pts) vp.push(p[0] * L.s, L.y, p[1] * L.s);
  }
  const idx: number[] = [];
  const n = pts.length;
  for (let L = 0; L + 1 < layers.length; L++) {
    for (let i = 0; i < n; i++) {
      const a = L * n + i;
      const b = L * n + ((i + 1) % n);
      const c = (L + 1) * n + i;
      const d = (L + 1) * n + ((i + 1) % n);
      idx.push(a, b, d, a, d, c);
    }
  }
  const side = new THREE.BufferGeometry();
  side.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3));
  side.setIndex(idx);
  side.computeVertexNormals();
  // 뚜껑: 윤곽을 삼각분할해 위(법선 +y)·아래(법선 −y)로 깐다. 꼭짓점을 나눠 쓰지 않아 평면 법선이 유지된다
  const poly = pts.map(([x, z]) => new THREE.Vector2(x, z));
  const faces = THREE.ShapeUtils.triangulateShape(poly, []);
  const cp: number[] = [];
  const cap = (y: number, s: number, up: boolean): void => {
    for (const f of faces) {
      const order = up ? [f[2]!, f[1]!, f[0]!] : [f[0]!, f[1]!, f[2]!];
      for (const i of order) {
        const p = pts[i]!;
        cp.push(p[0] * s, y, p[1] * s);
      }
    }
  };
  const top = layers[0]!;
  const bot = layers[layers.length - 1]!;
  cap(top.y, top.s, true);
  cap(bot.y, bot.s, false);
  const caps = new THREE.BufferGeometry();
  caps.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
  caps.computeVertexNormals();
  const grp = named(new THREE.Group(), name);
  const m1 = mesh(side, mat);
  const m2 = mesh(caps, mat);
  m1.castShadow = m1.receiveShadow = false;
  m2.castShadow = m2.receiveShadow = false;
  grp.add(m1, m2);
  return grp;
}

/** 위에서 본 (x,z) 윤곽을 두께 t 의 가로 판으로(y y0~y1). rotX(+90°): shape(x,y) → 세계(x,·,y) */
function flatPlate(name: string, outline: [number, number][], t: number, y0: number, mat: THREE.Material): THREE.Mesh {
  const geo = extrude(shapeFrom(outline), t);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, y0 + t / 2, 0);
  return named(mesh(geo, mat), name);
}

export default function buildD078(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.6, 2.8));

  // ───────────── 재질 ─────────────
  const matTeal = paint(TEAL);
  const matCut = paint(CUT, { roughness: 0.6 });
  const matStub = paint(0x46798a);
  const matPlate = paint(0x6c7a83);
  const matYellow = paint(0xe6ae36);
  const matNeck = paint(0xc8d2d8, { roughness: 0.35, metalness: 0.5 });
  const matSteel = paint(0x9fb0ba, { roughness: 0.4, metalness: 0.6 });
  const matHead = paint(0xf08c1e);
  const matFrame = paint(0x65798a);
  const matCable = paint(0x4a545c, { grain: false });
  const matWhite = paint(0xe8eef2);
  const matBlack = paint(0x24282c);
  const matLampOn = glow(0x2fae5a, 0.7);
  const matLampOff = glow(0xf08c1e, 0.7);
  const matRim = paint(0xf2c230, { grain: false });

  const st1only: THREE.Object3D[] = []; // 2단계에서 숨길 부품(footPlate·살구색 면·beam·turnArm·flange·lamp·crane)
  const one = <T extends THREE.Object3D>(o: T, _st = 1): T => {
    st1only.push(o);
    return o;
  };

  // ───────────── 1·2단계: 모서리 쇠(containerCorner y=C) ─────────────
  const containerCorner = named(new THREE.Group(), 'containerCorner');
  g.add(containerCorner);
  containerCorner.add(named(mesh(boxGeo(-0.91, 0.91, 0.30, 0.50, -1.0, 0), matTeal), 'cornerBottom'));
  containerCorner.add(
    named(
      mesh(
        merge([
          boxGeo(-0.91, -0.72, 0.50, 1.31, -1.0, 0),
          boxGeo(0.72, 0.91, 0.50, 1.31, -1.0, 0),
          boxGeo(-0.72, 0.72, 0.50, 1.31, -1.0, -0.8)
        ]),
        matTeal
      ),
      'cornerSides'
    )
  );
  // 윗판: 구멍(알약 z ±0.7·x ±0.357)의 앞쪽이 잘린 남은 윤곽 하나
  const holeR = 0.357;
  const topOutline: [number, number][] = [
    [-0.91, -1],
    [0.91, -1],
    [0.91, 0],
    [holeR, 0],
    [holeR, -0.343]
  ];
  for (let i = 1; i < 24; i++) {
    const a = (Math.PI * i) / 24;
    topOutline.push([Math.cos(a) * holeR, -0.343 - Math.sin(a) * holeR]);
  }
  topOutline.push([-holeR, -0.343], [-holeR, 0], [-0.91, 0]);
  containerCorner.add(flatPlate('cornerTop', topOutline, 0.32, 1.31, matTeal));
  // 잘린 면(살구색): 윗판 구멍 사이는 판을 만들지 않는다
  containerCorner.add(
    named(
      mesh(
        merge([
          boxGeo(-0.91, 0.91, 0.30, 0.50, 0, 0.004),
          boxGeo(-0.91, -0.72, 0.50, 1.31, 0, 0.004),
          boxGeo(0.72, 0.91, 0.50, 1.31, 0, 0.004),
          boxGeo(-0.91, -holeR, 1.31, 1.63, 0, 0.004),
          boxGeo(holeR, 0.91, 1.31, 1.63, 0, 0.004)
        ]),
        matCut
      ),
      'cornerCutFaces'
    )
  );
  containerCorner.add(named(mesh(boxGeo(-0.8, 0.8, 0.18, 0.30, -0.8, 0), matStub), 'cornerStub'));
  addTip('tipHole1', containerCorner, -0.36, 1.47, 0.005);
  addTip('tipCorner1', containerCorner, -0.82, 0.9, 0.005);
  addTip('tipTop2', containerCorner, -0.7, 1.634, -0.6);
  addTip('tipRim2', containerCorner, -0.252, 1.636, 0.595);

  // ───────────── 1·2단계: 들어 올리는 틀(spreader y=F) ─────────────
  const spreader = named(new THREE.Group(), 'spreader');
  g.add(spreader);
  const lockSpin = named(new THREE.Group(), 'lockSpin');
  spreader.add(lockSpin);
  // 발판: 앞쪽 절반. 목을 감싸는 반쪽 구멍 r 0.25(중심 0,0)
  const fpOutline: [number, number][] = [[-0.91, -1], [0.91, -1], [0.91, 0], [0.25, 0]];
  for (let i = 1; i < 24; i++) {
    const a = (Math.PI * i) / 24;
    fpOutline.push([Math.cos(a) * 0.25, -Math.sin(a) * 0.25]);
  }
  fpOutline.push([-0.25, 0], [-0.91, 0]);
  spreader.add(one(flatPlate('footPlate', fpOutline, 0.14, 1.63, matPlate), 1));
  spreader.add(
    one(
      named(mesh(merge([boxGeo(-0.91, -0.25, 1.63, 1.77, 0, 0.004), boxGeo(0.25, 0.91, 1.63, 1.77, 0, 0.004)]), matCut), 'footCutFaces'),
      1
    )
  );
  spreader.add(one(named(mesh(boxGeo(-0.91, 0.91, 1.77, 1.97, -1.0, -0.62), matYellow), 'spreaderBeam'), 1));
  // 잠금쇠: 목(r 0.24)은 발판 구멍을 지나고, r 0.36 플랜지가 발판 윗면에 걸린다
  lockSpin.add(named(mesh(cylGeo('y', 0.24, 1.25, 1.77, 0, 0, 32), matNeck), 'lockNeck'));
  spreader.add(one(named(mesh(cylGeo('y', 0.36, 1.77, 1.85, 0, 0, 32), matSteel), 'lockFlange'), 1));
  lockSpin.add(loftPill('lockHead', 0.585, 0.314, [{ y: 1.25, s: 1 }, { y: 1.07, s: 1 }, { y: 0.83, s: 0.45 }], matHead));
  // 2단계용: 목 위쪽 끝의 잘린 면
  const neckCut = named(mesh(cylGeo('y', 0.238, 1.77, 1.774, 0, 0, 32), matCut), 'neckCut');
  neckCut.visible = false;
  lockSpin.add(neckCut);
  const turnArm = named(new THREE.Group(), 'turnArm');
  turnArm.add(mesh(boxGeo(-0.07, 0.07, 1.85, 1.93, 0, 0.75), matWhite));
  turnArm.add(mesh(cylGeo('y', 0.06, 1.93, 1.96, 0, 0.65, 20), matBlack));
  lockSpin.add(one(turnArm, 1)); // 머리와 함께 돈다
  const lockLamp = named(new THREE.Group(), 'lockLamp');
  const lampOn = named(mesh(cylGeo('y', 0.09, 1.97, 2.09, -0.55, -0.78, 24), matLampOn), 'lampOn');
  const lampOff = named(mesh(cylGeo('y', 0.09, 1.97, 2.09, -0.55, -0.78, 24), matLampOff), 'lampOff');
  lampOn.visible = false;
  lockLamp.add(lampOn, lampOff);
  spreader.add(one(lockLamp, 1));
  addTip('tipFrame1', spreader, -0.8, 1.87, -0.618);
  addTip('tipNeck2', spreader, 0.15, 1.776, -0.12);
  addTip('tipArm1', lockSpin, 0, 1.962, 0.65);
  addTip('tipHead1', lockSpin, -0.158, 1.17, 0.544);
  addTip('tipHead2', lockSpin, -0.1, 1.253, 0.5);
  // 2단계: 잘려 없어진 앞쪽까지 온전한 구멍 테두리(노란 선)
  const rimShape = stadiumShape(0, -0.7, 0, 0.7, 0.357);
  rimShape.holes.push(stadiumShape(0, -0.686, 0, 0.686, 0.343));
  const rimGeo = new THREE.ShapeGeometry(rimShape);
  rimGeo.rotateX(Math.PI / 2);
  const holeRim = named(mesh(rimGeo, matRim), 'holeRim');
  holeRim.position.y = 1.634;
  holeRim.castShadow = holeRim.receiveShadow = false;
  (holeRim.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  setMM(holeRim, { kind: 'flow' });
  holeRim.userData.noAO = true;
  holeRim.visible = false;
  containerCorner.add(holeRim);
  // 크레인 받침틀과 쇠줄(1단계만)
  const craneFrame = named(
    mesh(
      merge([
        boxGeo(-1.22, -1.1, 0.18, 3.1, -0.92, -0.68),
        boxGeo(1.1, 1.22, 0.18, 3.1, -0.92, -0.68),
        boxGeo(-1.22, 1.22, 3.1, 3.22, -0.92, -0.68)
      ]),
      matFrame
    ),
    'craneFrame'
  );
  g.add(one(craneFrame, 1));
  const craneCables = named(new THREE.Group(), 'craneCables');
  for (const sx of [-1, 1]) {
    const c = named(mesh(cylGeo('y', 0.018, 0, 1, 0, 0, 10), matCable), `cable${sx > 0 ? 'R' : 'L'}`);
    c.position.set(0.7 * sx, 1.97, -0.8);
    craneCables.add(c);
  }
  g.add(one(craneCables, 1));

  // ───────────── 0단계: 컨테이너와 크레인(lookContainer y=C, lookSpreader y=F) ─────────────
  const lookScene = named(new THREE.Group(), 'lookScene');
  g.add(lookScene);
  const lookContainer = named(new THREE.Group(), 'lookContainer');
  lookScene.add(lookContainer);
  const RED = 0xc94f43;
  const matRed = paint(RED);
  const matDarkRed = paint(0xa83c34);
  const matLookTeal = paint(TEAL);
  lookContainer.add(
    named(
      mesh(
        merge([
          boxGeo(-1.33, 1.33, 0.2, 1.17, -0.6, 0.6),
          boxGeo(-1.53, -1.33, 0.2, 1.17, -0.43, 0.43),
          boxGeo(1.33, 1.53, 0.2, 1.17, -0.43, 0.43)
        ]),
        matRed
      ),
      'containerBody'
    )
  );
  const postParts: THREE.BufferGeometry[] = [];
  const castTopParts: THREE.BufferGeometry[] = [];
  const castBotParts: THREE.BufferGeometry[] = [];
  // 위 모서리 쇠: 윗판(구멍 뚫림) + 네 벽 + 바닥. 구멍의 긴 쪽은 x
  const holeShape = stadiumShape(-0.03775, 0, 0.03775, 0, 0.03925);
  const lookTop = shapeFrom([[-0.11, -0.1], [0.11, -0.1], [0.11, 0.1], [-0.11, 0.1]]);
  lookTop.holes.push(holeShape);
  const lookTopGeo = extrude(lookTop, 0.0352);
  lookTopGeo.rotateX(Math.PI / 2); // shape(x,y) → (x,·,y): 구멍의 긴 쪽이 x
  lookTopGeo.translate(0, 1.1624, 0); // y 1.1448~1.18
  for (const [px, pz] of [[-1.44, -0.53], [-1.44, 0.53], [1.44, -0.53], [1.44, 0.53]] as [number, number][]) {
    const post = boxGeo(px - 0.09, px + 0.09, 0.326, 1.034, pz - 0.08, pz + 0.08);
    postParts.push(post);
    const wall: THREE.BufferGeometry[] = [
      boxGeo(px - 0.11, px + 0.11, 1.0692, 1.1448, pz - 0.1, pz - 0.08),
      boxGeo(px - 0.11, px + 0.11, 1.0692, 1.1448, pz + 0.08, pz + 0.1),
      boxGeo(px - 0.11, px - 0.09, 1.0692, 1.1448, pz - 0.08, pz + 0.08),
      boxGeo(px + 0.09, px + 0.11, 1.0692, 1.1448, pz - 0.08, pz + 0.08),
      boxGeo(px - 0.11, px + 0.11, 1.034, 1.0692, pz - 0.1, pz + 0.1)
    ];
    postParts.push(post);
    for (const w of wall) castTopParts.push(w);
    castTopParts.push(lookTopGeo.clone().translate(px, 0, pz));
    castBotParts.push(boxGeo(px - 0.11, px + 0.11, 0.18, 0.326, pz - 0.1, pz + 0.1));
  }
  lookContainer.add(named(mesh(merge(postParts), matDarkRed), 'cornerPosts'));
  lookContainer.add(named(mesh(merge(castTopParts), matLookTeal), 'cornerCastTop'));
  lookContainer.add(named(mesh(merge(castBotParts), matLookTeal), 'cornerCastBot'));
  addTip('tipCont0', lookContainer, 0, 0.6, 0.602);
  addTip('tipCorner0', lookContainer, 1.44, 1.11, 0.632);
  const lookSpreader = named(new THREE.Group(), 'lookSpreader');
  lookScene.add(lookSpreader);
  const beamParts: THREE.BufferGeometry[] = [
    boxGeo(-1.5, 1.5, 1.24, 1.36, 0.47, 0.59),
    boxGeo(-1.5, 1.5, 1.24, 1.36, -0.59, -0.47),
    boxGeo(-0.96, -0.84, 1.24, 1.36, -0.47, 0.47),
    boxGeo(0.84, 0.96, 1.24, 1.36, -0.47, 0.47)
  ];
  lookSpreader.add(named(mesh(merge(beamParts), matYellow), 'frameBeams'));
  const footParts: THREE.BufferGeometry[] = [];
  for (const [px, pz] of [[-1.44, -0.53], [-1.44, 0.53], [1.44, -0.53], [1.44, 0.53]] as [number, number][]) {
    footParts.push(boxGeo(px - 0.11, px + 0.11, 1.18, 1.24, pz - 0.1, pz + 0.1));
  }
  lookSpreader.add(named(mesh(merge(footParts), matPlate), 'frameFeet'));
  // 작은 잠금쇠 넷(0.11배): A=0°에서 머리의 긴 쪽은 x
  const smallLocks: THREE.Group[] = [];
  for (const [px, pz] of [[-1.44, -0.53], [-1.44, 0.53], [1.44, -0.53], [1.44, 0.53]] as [number, number][]) {
    const sl = named(new THREE.Group(), 'smallLock');
    sl.position.set(px, 0, pz);
    sl.add(named(mesh(cylGeo('y', 0.0264, 1.1382, 1.18, 0, 0, 16), matNeck), 'smallNeck'));
    sl.add(loftPill('smallHead', 0.06435, 0.03455, [{ y: 1.1382, s: 1 }, { y: 1.1184, s: 1 }, { y: 1.092, s: 0.45 }], matHead, true));
    lookSpreader.add(sl);
    smallLocks.push(sl);
  }
  const smallGreen: THREE.BufferGeometry[] = [];
  const smallOrange: THREE.BufferGeometry[] = [];
  for (const [px, pz] of [[-1.44, -0.53], [-1.44, 0.53], [1.44, -0.53], [1.44, 0.53]] as [number, number][]) {
    smallGreen.push(cylGeo('y', 0.05, 1.36, 1.46, px, pz, 20));
    smallOrange.push(cylGeo('y', 0.05, 1.36, 1.46, px, pz, 20));
  }
  const smallLampOn = named(mesh(merge(smallGreen), matLampOn), 'smallLampOn');
  const smallLampOff = named(mesh(merge(smallOrange), matLampOff), 'smallLampOff');
  smallLampOn.visible = false;
  lookSpreader.add(smallLampOn, smallLampOff);
  addTip('tipFrame0', lookSpreader, -0.7, 1.3, 0.592);
  addTip('tipLamp0', lookSpreader, 1.44, 1.41, 0.582);
  const lookGantry = named(
    mesh(
      merge([
        boxGeo(-2.02, -1.9, 0.18, 3.06, -0.85, -0.73),
        boxGeo(-2.02, -1.9, 0.18, 3.06, 0.73, 0.85),
        boxGeo(1.9, 2.02, 0.18, 3.06, -0.85, -0.73),
        boxGeo(1.9, 2.02, 0.18, 3.06, 0.73, 0.85),
        boxGeo(-2.02, -1.9, 3.06, 3.2, -0.85, 0.85),
        boxGeo(1.9, 2.02, 3.06, 3.2, -0.85, 0.85),
        boxGeo(-1.9, 1.9, 3.06, 3.2, 0.47, 0.59),
        boxGeo(-1.9, 1.9, 3.06, 3.2, -0.59, -0.47)
      ]),
      matFrame
    ),
    'lookGantry'
  );
  lookScene.add(lookGantry);
  addTip('tipGantry0', lookGantry, -1.96, 2.75, 0.852);
  const lookCables = named(new THREE.Group(), 'lookCables');
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const c = named(mesh(cylGeo('y', 0.013, 0, 1, 0, 0, 8), matCable), 'lookCable');
      c.position.set(0.9 * sx, 1.36, 0.53 * sz);
      lookCables.add(c);
    }
  }
  lookScene.add(lookCables);
  addTip('tipCable0', lookCables, 0.9, 2.9, 0.544);

  // ───────────── 힘 화살표(깊이 검사 끔, 나중에 그린다) ─────────────
  function makeArrow(name: string, color: number): { grp: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh } {
    const grp = named(new THREE.Group(), name);
    const m = glow(color, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    const sg = new THREE.CylinderGeometry(0.018, 0.018, 1, 12);
    sg.translate(0, 0.5, 0);
    const shaft = mesh(sg, m);
    const head = mesh(new THREE.ConeGeometry(0.05, 0.1, 16), m);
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
  const forceL = makeArrow('headForceL', 0xe03a2e);
  const forceR = makeArrow('headForceR', 0xe03a2e);
  g.add(forceL.grp, forceR.grp);
  // 굽은 화살표: 목의 축 둘레 r 0.84 인 세운 띠와 세모 촉(앞에서 세모가 보인다). 각은 +z(0°)에서 +x(90°) 방향
  const arcGeo = (aTail: number, aTip: number): THREE.BufferGeometry => {
    const dir = aTip > aTail ? 1 : -1;
    const aH = aTip - dir * 11;
    const pos: number[] = [];
    const at = (deg: number, y: number): [number, number, number] => [0.84 * Math.sin(deg * K.DEG), y, 0.84 * Math.cos(deg * K.DEG)];
    const n = 12;
    for (let i = 0; i < n; i++) {
      const p = aTail + ((aH - aTail) * i) / n;
      const q = aTail + ((aH - aTail) * (i + 1)) / n;
      pos.push(...at(p, -0.022), ...at(q, -0.022), ...at(q, 0.022), ...at(p, -0.022), ...at(q, 0.022), ...at(p, 0.022));
    }
    pos.push(...at(aH, -0.075), ...at(aTip, 0), ...at(aH, 0.075));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    return geo;
  };
  const matTurn = glow(0x12958f, 0.9);
  matTurn.depthTest = false;
  matTurn.depthWrite = false;
  matTurn.side = THREE.DoubleSide;
  const turnLock = named(mesh(arcGeo(25, 65), matTurn), 'turnLock'); // +z → +x (잠금)
  const turnUnlock = named(mesh(arcGeo(65, 25), matTurn), 'turnUnlock'); // +x → +z (풀림)
  for (const t of [turnLock, turnUnlock]) {
    t.position.y = 2.09;
    t.castShadow = t.receiveShadow = false;
    t.renderOrder = 8;
    t.layers.set(1);
    t.userData.noAO = true;
    t.visible = false;
    setMM(t, { kind: 'arrow' });
    spreader.add(t);
  }
  turnUnlock.visible = false;

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    tip: string | null;
    k: number;
    x: number;
    y: number;
    z: number;
    tr: 'F' | 'C' | null;
    cond?: 'turn' | 'push';
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '들어 올리는 틀', tip: 'tipFrame0', k: 0.75, x: -1.02, y: 1.62, z: 0.5, tr: 'F' },
    { st: 0, text: '컨테이너', tip: 'tipCont0', k: 0.75, x: 0, y: 0.72, z: 0.9, tr: 'C' },
    { st: 0, text: '모서리 쇠', tip: 'tipCorner0', k: 0.75, x: 1.1, y: 1.02, z: 0.95, tr: 'C' },
    { st: 0, text: '잠금 표시', tip: 'tipLamp0', k: 0.75, x: 0.62, y: 1.8, z: 0.6, tr: 'F' },
    { st: 0, text: '크레인 받침틀', tip: 'tipGantry0', k: 0.75, x: -1.52, y: 3.12, z: 0.9, tr: null },
    { st: 0, text: '쇠줄', tip: 'tipCable0', k: 0.75, x: 1.18, y: 2.85, z: 0.3, tr: null },
    { st: 1, text: '들어 올리는 틀', tip: 'tipFrame1', k: 0.62, x: -1.35, y: 1.72, z: 0.2, tr: 'F' },
    { st: 1, text: '돌림 막대', tip: 'tipArm1', k: 0.62, x: 1.22, y: 2.12, z: 0.2, tr: 'F' },
    { st: 1, text: '길쭉한 구멍', tip: 'tipHole1', k: 0.62, x: -1.4, y: 1.4, z: 0.2, tr: 'C' },
    { st: 1, text: '모서리 쇠', tip: 'tipCorner1', k: 0.62, x: -1.4, y: 0.62, z: 0.2, tr: 'C' },
    { st: 1, text: '잠금쇠 머리', tip: 'tipHead1', k: 0.62, x: 1.42, y: 0.92, z: 0.3, tr: 'F' },
    { st: 1, text: '돌리는 힘', tip: null, k: 0.55, x: 0.7, y: 2.26, z: 0.3, tr: 'F', cond: 'turn' },
    { st: 1, text: '머리가 미는 힘', tip: null, k: 0.55, x: 0.9, y: 1.5, z: 0.2, tr: 'C', cond: 'push' },
    { st: 2, text: '모서리 쇠의 윗면', tip: 'tipTop2', k: 0.58, x: -1.12, y: 1.75, z: -0.86, tr: 'C' },
    { st: 2, text: '구멍의 테두리', tip: 'tipRim2', k: 0.58, x: -1.1, y: 1.75, z: 0.62, tr: 'C' },
    { st: 2, text: '잠금쇠의 목', tip: 'tipNeck2', k: 0.58, x: 1.12, y: 1.85, z: -0.8, tr: 'C' },
    { st: 2, text: '잠금쇠 머리', tip: 'tipHead2', k: 0.58, x: 1.12, y: 1.35, z: 0.62, tr: 'C' }
  ];
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const tipOf = (nm: string | null): THREE.Object3D => (nm === null ? noLeader : (g.getObjectByName(nm) as THREE.Object3D));
  const wraps: { w: THREE.Group; td: TagDef }[] = [];
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `label_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), tipOf(td.tip)));
    w.scale.set(td.k, td.k, 1);
    w.visible = false;
    g.add(w);
    wraps.push({ w, td });
  }

  // ───────────── 상태와 자동 움직임 ─────────────
  let tm = 0;
  let stage = 0;
  const PRM = [
    { U: K.U0, H: K.H0, g: K.G0 },
    { U: K.U12, H: K.H12, g: K.G12 },
    { U: K.U12, H: K.H12, g: K.G12 }
  ];
  const cur = { F: 0, C: 0, A: 0, c: 0 };
  // 조작: 머리를 돌린 각(turn, 0~90°)과 틀의 높이(height, 0~100 %). 자동 움직임과 같은 부품·같은 g 를 쓴다(식은 kit/k078.ts).
  let manual = false;
  let ret = false; // 자동으로 돌아가는 중: 내려놓고 → 풀고 → 틀을 올려 c = 0 의 자세에서 이어 붙인다
  const man: K.Man = { F: 0, C: 0, A: 0 };
  const req = { turn: 0, height: 0 };
  let turnDir = 0;
  let turnT = 0;
  let blk: K.ManBlock = { turn: 0, frame: false };
  const hand = (): boolean => manual || ret;
  const apply = (): void => {
    const p = PRM[stage]!;
    if (hand()) {
      cur.c = -1;
      cur.F = man.F;
      cur.C = man.C;
      cur.A = man.A;
    } else {
      cur.c = K.mod15(tm);
      cur.F = K.frameY(cur.c, p.U, p.H, p.g);
      cur.C = K.contY(cur.c, p.H);
      cur.A = K.headDeg(cur.c);
    }
    containerCorner.position.y = cur.C;
    spreader.position.y = cur.F;
    lockSpin.rotation.y = cur.A * K.DEG;
    lookContainer.position.y = cur.C;
    lookSpreader.position.y = cur.F;
    for (const sl of smallLocks) sl.rotation.y = cur.A * K.DEG;
    for (const cb of craneCables.children) {
      cb.scale.y = Math.max(0.001, 1.13 - cur.F);
      cb.position.y = 1.97 + cur.F;
    }
    for (const cb of lookCables.children) {
      cb.scale.y = Math.max(0.001, 1.7 - cur.F);
      cb.position.y = 1.36 + cur.F;
    }
    const locked = cur.A >= 89.9;
    lampOn.visible = locked;
    lampOff.visible = !locked;
    smallLampOn.visible = locked;
    smallLampOff.visible = !locked;
    const pushOn = hand() ? stage === 1 && cur.C > 1e-4 : stage === 1 && cur.c >= 5.6 && cur.c <= 10.0;
    for (const [f, sx] of [[forceL, -1], [forceR, 1]] as [typeof forceL, number][]) {
      f.grp.visible = pushOn;
      f.grp.position.set(0.47 * sx, 1.31 + cur.C, 0.02);
      f.shaft.scale.y = 0.18;
      f.head.position.y = 0.23;
    }
    const turning = stage === 1 && cur.A > 1 && cur.A < 89 && (!hand() || turnT > 0);
    turnLock.visible = turning && (hand() ? turnDir > 0 : cur.c < 6);
    turnUnlock.visible = turning && (hand() ? turnDir < 0 : cur.c > 6);
    for (const { w, td } of wraps) {
      const mine = td.st === stage;
      let vis = mine;
      if (mine && td.cond === 'turn') vis = turning;
      if (mine && td.cond === 'push') vis = pushOn;
      w.visible = vis;
      if (mine) w.position.set(td.x, td.y + (td.tr === 'F' ? cur.F : td.tr === 'C' ? cur.C : 0), td.z);
    }
  };
  apply();

  const setStage = (i: number): void => {
    const prevCfg = K.manCfg(stage);
    stage = Math.max(0, Math.min(2, Math.round(i)));
    if (hand()) K.manRescale(man, prevCfg, K.manCfg(stage));
    lookScene.visible = stage === 0;
    containerCorner.visible = stage >= 1;
    spreader.visible = stage >= 1;
    for (const o of st1only) o.visible = stage === 1;
    neckCut.visible = stage === 2;
    holeRim.visible = stage === 2;
    apply();
  };
  setStage(0);

  /** 조작 한 걸음. slack 은 막대를 끄는 한 칸만큼은 바로 따라가게 하는 여유(정지 중에도 그림이 바뀐다) */
  const stepMan = (dt: number, slack: boolean): void => {
    const cfg = K.manCfg(stage);
    const tF = (req.height / 100) * cfg.Fmax;
    const oldA = man.A;
    K.manMove(man, cfg, tF, req.turn, cfg.Fmax * 0.55 * dt + (slack ? cfg.Fmax * 0.2 : 0), 100 * dt + (slack ? 30 : 0));
    if (Math.abs(man.A - oldA) > 1e-6) {
      turnDir = man.A > oldA ? 1 : -1;
      turnT = 0.35;
    } else turnT = Math.max(0, turnT - dt);
    blk = K.manBlocks(man, cfg, tF, req.turn);
  };

  /** 자동으로 돌아가는 한 걸음: 엇갈린 머리가 속에 있거나 컨테이너가 들렸으면 틀을 내려 힘을 빼고, 구멍 위에서는 머리를 먼저 나란히 한 뒤, 나란하면 틀을 올린다 */
  const stepRet = (dt: number): void => {
    const cfg = K.manCfg(stage);
    const carry = man.C > 1e-7;
    const above = !carry && man.F >= cfg.Rf - 1e-7;
    const turned = man.A > K.ALIGN;
    const tF = turned ? (above ? man.F : 0) : cfg.U;
    const oldA = man.A;
    K.manMove(man, cfg, tF, 0, cfg.Fmax * 0.55 * dt, 100 * dt);
    if (Math.abs(man.A - oldA) > 1e-6) {
      turnDir = man.A > oldA ? 1 : -1;
      turnT = 0.35;
    } else turnT = Math.max(0, turnT - dt);
    blk = { turn: 0, frame: false };
    if (Math.abs(man.F - cfg.U) < 1e-4 && man.A < 1e-3) {
      ret = false;
      tm = 0; // c = 0 의 자세: 틀 U, 컨테이너 0, 머리 0°
    }
  };

  const 지금M = (): string => {
    const cfg = K.manCfg(stage);
    const e = 1e-6;
    if (man.C > e) return '컨테이너를 들고 있음: 풀지 않음';
    const above = man.F >= cfg.Rf - e;
    if (man.A > K.ALIGN && above) return blk.frame ? '엇갈린 머리가 구멍 위에서 멈춤' : '엇갈린 머리가 구멍 위에 있음';
    if (above) return '나란한 머리가 구멍 위에 있음';
    if (man.F >= cfg.g - e) return man.A > K.ALIGN ? '어깨가 윗판에 닿음: 아직 들지 않음' : '머리가 구멍을 지나는 중';
    if (man.A < 0.1) return '머리를 넣어 앉힘: 나란함';
    if (man.A > 89.9) return '네 귀가 잠김: 아직 들지 않음';
    return turnT > 0 ? '머리가 도는 중' : '머리가 중간 각도에 멈춤';
  };

  const 어깨M = (): string => {
    const cfg = K.manCfg(stage);
    if (man.C > 1e-6) return '닿아 무게를 받음';
    if (man.A > K.ALIGN) return man.F >= cfg.g - 1e-6 ? '닿았지만 아직 무게를 받지 않음' : '틈이 있어 무게를 받지 않음';
    return '걸려 있지 않음';
  };

  const 지금 = (c: number): string =>
    c < 0.8
      ? '위에서 기다림'
      : c < 2.8
        ? '틀을 내림'
        : c < 3.2
          ? '틀이 모서리 쇠에 닿음'
          : c < 4.4
            ? '네 머리를 함께 돌림'
            : c < 5.2
              ? '네 귀가 모두 잠겼는지 확인'
              : c < 5.6
                ? '어깨가 닿을 때까지 틀을 올림'
                : c < 7.4
                  ? '컨테이너를 들어 올림'
                  : c < 8.2
                    ? '들고 있음: 풀지 않음'
                    : c < 10.0
                      ? '컨테이너를 내림'
                      : c < 10.4
                        ? '틀을 조금 더 내려 힘을 뺌'
                        : c < 10.8
                          ? '힘이 빠졌는지 확인'
                          : c < 12.0
                            ? '네 머리를 되돌림'
                            : c < 12.3
                              ? '네 귀가 모두 풀렸는지 확인'
                              : c < 14.3
                                ? '틀을 올림'
                                : '다음 작업을 기다림';

  const 어깨 = (c: number): string =>
    c >= 5.6 && c < 10.0 ? '닿아 무게를 받음' : (c >= 4.4 && c < 5.6) || (c >= 10.0 && c < 10.8) ? '틈이 있어 무게를 받지 않음' : '걸려 있지 않음';

  const 맞춤 = (A: number): string => (A < 0.1 ? '나란함: 지나갈 수 있음' : A > 89.9 ? '엇갈림: 빠지지 않음' : '도는 중: 틀을 올리지 않음');

  const 원리 = [
    '네 머리가 모두 걸려야 컨테이너를 들 수 있어요. 바닥에 내려놓고 틀을 조금 더 내리면 머리에 걸린 힘이 없어져요. 그다음에만 머리를 풀어요.',
    '머리는 들어간 다음에 목을 중심으로 돌아요. 틀을 조금 올리면 머리 양쪽의 어깨가 윗판의 안쪽 면에 닿아요. 어깨가 윗판을 위로 밀어 컨테이너를 들어요.',
    '나란한 머리는 구멍의 긴 쪽과 좁은 쪽보다 모두 작아서 지나가요. 90° 돌리면 머리의 긴 쪽이 구멍의 좁은 쪽보다 길어서 걸려요. 목은 구멍보다 좁아서 자유롭게 돌 수 있어요.'
  ];

  const memoStage = [
    '쌓을 때는 위아래에 머리가 있는 다른 잠금쇠를 사이에 끼우기도 해요. 이 모형은 크레인 틀에 붙은 잠금쇠만 보여요. 컨테이너와 크레인을 줄이고 모서리 쇠를 크게 그렸어요. 쇠줄을 감는 장치는 뺐어요.',
    '모서리 쇠와 틀의 앞쪽 절반을 잘랐어요. 모양과 두께를 단순하게 바꾸고 옆 구멍을 뺐어요. 어깨의 틈과 움직인 거리를 크게 했어요. 힘은 걸린 면 전체에 나뉘어 작용해요. 돌림 막대와 청록 화살표는 기름 장치가 머리를 돌리는 것을 나타내요.',
    '앞쪽 윗판과 위의 틀을 떼었어요. 노란 선의 앞쪽에는 실제로도 윗판이 있어요. 머리는 틀에 매달려 움직여요.'
  ];

  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '지금', value: hand() ? 지금M() : 지금(cur.c) });
    if (stage === 0) out.push({ label: '잠긴 곳', value: `${cur.A >= 89.9 ? 4 : 0}곳 / 4곳` });
    if (stage === 1) {
      out.push({ label: '머리가 돈 각', value: `${Math.round(cur.A)}°` });
      out.push({ label: '어깨와 윗판의 안쪽 면', value: hand() ? 어깨M() : 어깨(cur.c) });
    }
    if (stage === 2) out.push({ label: '머리와 구멍', value: 맞춤(cur.A) });
    if (manual) {
      if (blk.turn === 1)
        out.push({ label: '머리 잠김', value: '컨테이너가 들려 무게가 걸려 있어요. 바닥에 내려놓고 틀을 더 내려 힘이 빠진 뒤에만 머리를 돌려요.' });
      if (blk.turn === 2)
        out.push({
          label: '머리 잠김',
          value: '머리가 구멍 속에 있거나 어깨가 윗판에 닿아 있어요. 틀을 끝까지 내려 틈이 생긴 뒤에만 머리를 돌려요.'
        });
      if (man.C > 1e-6 && man.A < 89.9)
        out.push({ label: '잠금 부족', value: '머리가 끝까지 돌지 않아 표시가 초록이 아니에요. 이렇게 들면 안 돼요. 네 귀가 모두 잠긴 뒤에 들어요.' });
      if (blk.frame) out.push({ label: '틀 멈춤', value: '머리가 엇갈려 있어 구멍에 들어가지 못해요. 머리를 나란히 돌린 뒤에 내려요.' });
      out.push({ label: '순서', value: '머리를 나란히 넣고, 틀을 내려 앉히고, 90° 돌려 잠근 뒤에 올려요. 내려놓아 힘이 빠진 뒤에만 풀어요.' });
    }
    out.push({ label: '원리', value: 원리[stage]! });
    out.push({
      label: '메모',
      value: '들어 올린 컨테이너 아래에 들어가지 마세요. 작업하는 곳에도 들어가지 마세요. 컨테이너나 잠금쇠가 떨어지면 크게 다칠 수 있어요.'
    });
    out.push({
      label: '메모',
      value: '무게가 걸려 있을 때는 머리가 돌지 않게 막는 장치가 있는 틀도 있어요. 틀이 컨테이너에 닿고 머리가 다 들어갔는지 핀이나 감지 장치로 확인하기도 해요. 이 모형에서는 이 장치를 빼고 안전한 순서만 보여요. 실제 장치를 손으로 풀지 마세요.'
    });
    out.push({ label: '메모', value: memoStage[stage]! });
    return out;
  };

  return {
    group: g,
    stages: [
      {
        id: 'lift',
        label: '컨테이너 들기',
        hint: '네 표시가 모두 초록이 된 다음에만 컨테이너를 들어요. 바닥에 닿은 뒤에는 순서를 거꾸로 해요.',
        view: { pos: [1.15, 2.35, 5.65], target: [0, 1.66, 0] }
      },
      {
        id: 'inside',
        label: '구멍 속 잠금쇠',
        hint: '머리가 돈 다음 어깨가 윗판의 안쪽 면에 닿는 것을 보세요. 그때부터 컨테이너가 올라가요.',
        view: { pos: [1.05, 2.5, 4.95], target: [0.02, 1.62, 0] }
      },
      {
        id: 'fit',
        label: '나란히와 엇갈림',
        hint: '노란 선은 원래 구멍의 테두리예요. 나란한 머리는 선 안에 들어가고, 돌린 머리는 밖으로 나와요.',
        view: { pos: [0, 5.15, 0.75], target: [0, 1.4, 0.06] }
      }
    ],
    setStage,
    controls: [
      { id: 'turn', label: '돌림 머리의 각', min: 0, max: 90, step: 1, value: 0, unit: '°' },
      { id: 'height', label: '들어 올리는 틀의 높이', min: 0, max: 100, step: 1, value: 0, unit: '%' }
    ],
    presets: [
      { label: '넣기', values: { height: 0, turn: 0 } },
      { label: '잠그기', values: { height: 0, turn: 90 } },
      { label: '들기', values: { height: 60, turn: 90 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'turn' && id !== 'height') return;
      if (!hand()) {
        // 자동 움직임의 지금 자세에서 이어 받는다. 막대는 처음 값(돌림 0, 높이 0)에서 시작한다
        const p = PRM[stage]!;
        const c = K.mod15(tm);
        man.F = K.frameY(c, p.U, p.H, p.g);
        man.C = K.contY(c, p.H);
        man.A = K.headDeg(c);
        req.turn = 0;
        req.height = 0;
        turnDir = 0;
        turnT = 0;
      }
      manual = true;
      ret = false;
      if (id === 'turn') req.turn = Math.max(0, Math.min(90, v));
      else req.height = Math.max(0, Math.min(100, v));
      stepMan(0, true);
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      ret = true;
      req.turn = 0;
      req.height = 0;
      blk = { turn: 0, frame: false };
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      const d = dt * speed;
      if (ret) stepRet(d);
      else if (manual) stepMan(d, false);
      else tm += d;
      apply();
    },
    view: { pos: [1.15, 2.35, 5.65], target: [0, 1.66, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
