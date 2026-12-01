// 044 냉각수 온도 조절 밸브 — 차가우면 물이 작은 길로 돌고, 왁스가 녹아 고정 막대를 밀면 왁스 통·밸브 판·작은 길 원판이 함께 내려가 방열기 쪽이 열린다.
// 설계표 docs/modern100-sheets/044.md · 식·revHalf·물의 점 길은 kit/k044.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 14 초, 조작 없음).
// 0단계는 물이 도는 작은 회로, 1·2단계는 밸브를 크게 키운 절반 단면(앞 z = 0 에서 잘랐고 용수철의 앞쪽 절반을 뺐다).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, rubber, steel } from '../../models/materials';
import { extrude, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k044';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const BLUE = 0x2f7fd8;
const RED = 0xe03a2e;
const CUT = 0xf2c79b;
const WAX_SOLID = 0xf8ecc4;
const WAX_MELT = 0xf08c1e;
const cl01 = (x: number): number => Math.max(0, Math.min(1, x));

/** +y 방향 힘 화살표(밑변 0, 끝 len). down 이면 −y. 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number, len: number, down = false): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const sl = Math.max(0.01, len - 0.09);
  const sg = new THREE.CylinderGeometry(0.015, 0.015, sl, 12);
  sg.translate(0, sl / 2, 0);
  const hg = new THREE.ConeGeometry(0.045, 0.09, 16);
  hg.translate(0, len - 0.045, 0);
  for (const geo of [sg, hg]) {
    const me = mesh(geo, m);
    me.castShadow = false;
    me.receiveShadow = false;
    me.renderOrder = 8;
    grp.add(me);
  }
  if (down) grp.rotation.z = Math.PI;
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 의 drivePostTip 과 같은 방법) */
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

/** 반원 구멍이 뚫린 벽(위에서 변 모양을 압출). 축(x 0) 중심 반원이 윗면·아랫면을 뚫고 지나 벽을 둘로 나눈다 */
function notchedWall(x0: number, x1: number, y0: number, y1: number, r: number, depth: number): THREE.BufferGeometry {
  const A = Math.asin((y1 - y0) / r);
  const cx = r * Math.cos(A);
  const n = 10;
  const arc = (a0: number, a1: number): V2[] => {
    const out: V2[] = [];
    for (let i = 1; i < n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      out.push([r * Math.cos(a), y1 + r * Math.sin(a)]);
    }
    return out;
  };
  const left: V2[] = [[x0, y0], [-cx, y0], ...arc(Math.PI + A, Math.PI), [x0, y1]];
  const right: V2[] = [[cx, y0], [x1, y0], [x1, y1], [r, y1], ...arc(0, -A)];
  const geo = extrude([shapeFrom(left), shapeFrom(right)], depth);
  geo.translate(0, 0, -depth);
  return geo;
}

/** revHalf 의 몸통·잘린 면에 재질을 얹는다(색이 변하는 부분·조금 밝은 잘린 면용) */
function dressRev(grp: THREE.Group, bodyMat: THREE.Material, cutMat: THREE.Material): void {
  const body = grp.getObjectByName(`${grp.name}Body`);
  if (body) (body as THREE.Mesh).material = bodyMat;
  for (const sg of ['A', 'B']) {
    const c = grp.getObjectByName(`${grp.name}Cut${sg}`);
    if (c) (c as THREE.Mesh).material = cutMat;
  }
}

export default function buildD044(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.4));

  // ───────────── 재질 ─────────────
  const matBody = paint(0x7890a2);
  const matCut = paint(CUT, { roughness: 0.6 });
  const matBack = paint(0x40566a);
  const matSeat = paint(0x5b6f7f);
  const matBridge = paint(0x3f5366);
  const matBridgeCut = paint(0x5d7183, { roughness: 0.6 });
  const matRod = steel({ color: 0xcfd8df });
  const matRodCut = paint(0xe2e9ee, { roughness: 0.6 });
  const matPlug = rubber({ color: 0xc84f45 });
  const matPlugCut = paint(0xd97167, { roughness: 0.6 });
  const matPlate = paint(BLUE);
  const matPlateCut = paint(0x5b9ce6, { roughness: 0.6 });
  const matCase = paint(0xc97b48);
  const matCaseCut = paint(0xd89a68, { roughness: 0.6 });
  const matDisc = paint(0xf08c1e);
  const matDiscCut = paint(0xf4a95c, { roughness: 0.6 });
  const matWax = paint(WAX_SOLID);
  const matWaxCut = paint(0xfbf2da, { roughness: 0.6 });
  const matThermo = paint(0xf4f7f9);
  const matHot = paint(BLUE);
  const matRad = paint(BLUE);
  const matPipe = paint(0x8ea2b2);
  const matEngine = paint(0x9aa8b3);
  const matRadiator = paint(0x5d7fa3);
  const matValveBox = paint(0x27446b);
  const matPump = paint(0x2f8a52);
  const matFoot = paint(0x2fae5a);

  // 색 바꾸기용 상수(매 프레임 새로 만들지 않는다)
  const WAX_A = new THREE.Color(WAX_SOLID);
  const WAX_B = new THREE.Color(WAX_MELT);
  const BLUE_C = new THREE.Color(BLUE);
  const RED_C = new THREE.Color(RED);
  const WHITE_C = new THREE.Color(0xffffff);
  const cHot = new THREE.Color();
  const cRad = new THREE.Color();

  // ═════════════ 1·2단계: 밸브를 자른 그림 cut ═════════════
  const cutG = named(new THREE.Group(), 'cut');
  g.add(cutG);

  // ── 고정된 물통과 관(몸 0x7890a2 · 앞면 살구색 판). 상자는 모두 z −0.75~0 ──
  const housingWalls = named(
    mesh(
      merge([
        boxGeo(-1.17, -1.05, 0.62, 1.2, -0.75, 0),
        boxGeo(-1.17, -1.05, 1.6, 2.98, -0.75, 0),
        boxGeo(1.05, 1.17, 0.62, 2.7, -0.75, 0),
        boxGeo(-1.17, 2.0, 2.98, 3.1, -0.75, 0),
        boxGeo(-2.0, -1.17, 1.6, 1.72, -0.75, 0),
        boxGeo(-2.0, -1.17, 1.08, 1.2, -0.75, 0),
        boxGeo(1.17, 2.0, 2.58, 2.7, -0.75, 0),
        boxGeo(-2.0, 0.3, 0.18, 0.3, -0.75, 0),
        boxGeo(-2.0, -1.17, 0.5, 0.62, -0.75, 0),
        boxGeo(0.3, 0.42, 0.18, 0.5, -0.75, 0),
        boxGeo(0.95, 1.17, 0.18, 0.5, -0.75, 0),
        notchedWall(-1.17, 1.17, 0.5, 0.62, 0.26, 0.75)
      ]),
      matBody
    ),
    'housingWalls'
  );
  cutG.add(housingWalls);

  const housingCut = named(
    mesh(
      merge([
        boxGeo(-1.17, -1.05, 0.62, 1.2, 0, 0.004),
        boxGeo(-1.17, -1.05, 1.6, 2.98, 0, 0.004),
        boxGeo(1.05, 1.17, 0.62, 2.7, 0, 0.004),
        boxGeo(-1.17, 2.0, 2.98, 3.1, 0, 0.004),
        boxGeo(-2.0, -1.17, 1.6, 1.72, 0, 0.004),
        boxGeo(-2.0, -1.17, 1.08, 1.2, 0, 0.004),
        boxGeo(1.17, 2.0, 2.58, 2.7, 0, 0.004),
        boxGeo(-2.0, 0.3, 0.18, 0.3, 0, 0.004),
        boxGeo(-2.0, -1.17, 0.5, 0.62, 0, 0.004),
        boxGeo(0.3, 0.42, 0.18, 0.5, 0, 0.004),
        boxGeo(0.95, 1.17, 0.18, 0.5, 0, 0.004),
        boxGeo(0.26, 1.17, 0.5, 0.62, 0, 0.004),
        boxGeo(-1.17, -0.26, 0.5, 0.62, 0, 0.004)
      ]),
      matCut
    ),
    'housingCut'
  );
  housingCut.castShadow = false;
  cutG.add(housingCut);

  // 뒤벽(짙은 0x40566a, z −0.87~−0.75)
  cutG.add(
    named(
      mesh(
        merge([
          boxGeo(-1.17, 1.17, 0.18, 3.1, -0.87, -0.75),
          boxGeo(-2.0, -1.17, 1.08, 1.72, -0.87, -0.75),
          boxGeo(-2.0, -1.17, 0.18, 0.62, -0.87, -0.75),
          boxGeo(1.17, 2.0, 2.58, 3.1, -0.87, -0.75)
        ]),
        matBack
      ),
      'housingBack'
    )
  );

  // 물의 색을 보이는 얇은 판(z −0.748~−0.742, kind flow)
  const hotWater = named(
    mesh(
      merge([
        boxGeo(-1.05, 1.05, 0.62, 2.06, -0.748, -0.742),
        boxGeo(-2.0, -1.05, 1.2, 1.6, -0.748, -0.742),
        boxGeo(-2.0, 0.3, 0.3, 0.5, -0.748, -0.742)
      ]),
      matHot
    ),
    'hotWater'
  );
  const radWater = named(
    mesh(merge([boxGeo(-1.05, 1.05, 2.16, 2.98, -0.748, -0.742), boxGeo(1.05, 2.0, 2.7, 2.98, -0.748, -0.742)]), matRad),
    'radWater'
  );
  for (const m of [hotWater, radWater]) {
    m.castShadow = false;
    m.receiveShadow = false;
    setMM(m, { kind: 'flow' });
    m.userData.noAO = true;
    cutG.add(m);
  }

  // ── 자리 판(짙은 0x5b6f7f, 반지름 0.50 반원 구멍) ──
  cutG.add(named(mesh(notchedWall(-1.05, 1.05, 2.06, 2.16, 0.5, 0.75), matSeat), 'seatPlate'));
  cutG.add(
    named(mesh(merge([boxGeo(0.5, 1.05, 2.06, 2.16, 0, 0.004), boxGeo(-1.05, -0.5, 2.06, 2.16, 0, 0.004)]), matCut), 'seatCut')
  );

  // ── 윗다리(고정): 팔 + 뒤 기둥 ──
  cutG.add(
    named(mesh(merge([boxGeo(-0.1, 0.1, 2.62, 2.74, -0.66, 0), boxGeo(-0.1, 0.1, 2.16, 2.74, -0.74, -0.66)]), matBridge), 'topBridge')
  );

  // ── 고정 막대(steel)와 고무 마개(세계에 고정) ──
  const fixedRod = K.revHalf([[0, 1.68], [0.1, 1.68], [0.1, 2.62], [0, 2.62]], 0, 0, 'fixedRod');
  dressRev(fixedRod, matRod, matRodCut);
  cutG.add(fixedRod);
  const rubberPlug = K.revHalf([[0, 1.56], [0.1, 1.56], [0.1, 1.68], [0, 1.68]], 0, 0, 'rubberPlug');
  dressRev(rubberPlug, matPlug, matPlugCut);
  cutG.add(rubberPlug);

  // ── 아래 받침 springRing(고정): 사각 단면 + 뒤 팔 + 뒤 기둥 ──
  const springRing = K.revHalf([[0.31, 1.12], [0.46, 1.12], [0.46, 1.2], [0.31, 1.2]], 0, 0, 'springRing');
  dressRev(springRing, matBridge, matBridgeCut);
  springRing.add(named(mesh(merge([boxGeo(-0.09, 0.09, 1.12, 1.2, -0.66, -0.45), boxGeo(-0.09, 0.09, 1.12, 2.06, -0.74, -0.66)]), matBridge), 'springRingArm'));
  cutG.add(springRing);

  // ── 용수철: 공용 coilSpring, 앞쪽 절반을 인덱스로 뺀다(한 번만) ──
  const spring = coilSpring('valveSpring', 6, 0.37, 0.026, 0x2fae5a);
  const coil = spring.group.getObjectByName('valveSpring') as THREE.Mesh;
  const idx = coil.geometry.getIndex()!;
  const keep: number[] = [];
  for (let i = 0; i < 120; i++) {
    if (Math.sin(((i + 0.5) * 2 * Math.PI) / 20) < 0) {
      for (let j = 0; j < 48; j++) keep.push(idx.getX(i * 48 + j));
    }
  }
  coil.geometry.setIndex(keep);
  (coil.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  spring.group.getObjectByName('valveSpringEnd')!.visible = false;
  spring.group.name = 'valveSpringG';
  spring.group.position.set(0, 1.2, 0);
  spring.group.rotation.z = Math.PI / 2;
  cutG.add(spring.group);
  // 앞쪽 절반을 뺀 자리를 잇는 뒤쪽 반 고리(높이 y 1.226). 실제 용수철은 앞쪽까지 이어져 있다
  const footGeo = new THREE.TorusGeometry(0.37, 0.026, 8, 28, Math.PI);
  footGeo.rotateZ(Math.PI);
  footGeo.rotateX(Math.PI / 2);
  footGeo.translate(0, 1.226, 0);
  cutG.add(named(mesh(footGeo, matFoot), 'springFoot'));

  // ═════════════ mover(position.y = −x, 좌표는 닫혔을 때) ═════════════
  const mover = named(new THREE.Group(), 'mover');
  cutG.add(mover);
  const valvePlate = K.revHalf([[0.1, 1.99], [0.58, 1.99], [0.58, 2.06], [0.1, 2.06]], 0, 0, 'valvePlate');
  dressRev(valvePlate, matPlate, matPlateCut);
  mover.add(valvePlate);
  const waxCase = K.revHalf([[0, 1.06], [0.28, 1.06], [0.28, 1.99], [0.1, 1.99], [0.1, 1.56], [0.22, 1.56], [0.22, 1.147], [0, 1.147]], 0, 0, 'waxCase');
  dressRev(waxCase, matCase, matCaseCut);
  mover.add(waxCase);
  const waxCore = K.revHalf([[0, 1.147], [0.22, 1.147], [0.22, 1.56], [0, 1.56]], 0, 0, 'waxCore', 'paint', matWax);
  dressRev(waxCore, matWax, matWaxCut);
  mover.add(waxCore);
  const waxCol = K.revHalf([[0, 0], [0.1, 0], [0.1, 1], [0, 1]], 0, 0, 'waxColumn', 'paint', matWax);
  dressRev(waxCol, matWax, matWaxCut);
  waxCol.position.y = 1.56;
  mover.add(waxCol);
  const bypassPlate = K.revHalf([[0, 0.92], [0.32, 0.92], [0.32, 0.98], [0.05, 0.98], [0.05, 1.06], [0, 1.06]], 0, 0, 'bypassPlate');
  dressRev(bypassPlate, matDisc, matDiscCut);
  mover.add(bypassPlate);

  // ── 온도 표시 ──
  cutG.add(named(mesh(boxGeo(1.35, 1.85, 0.18, 2.35, -0.3, -0.22), matThermo), 'thermoBoard'));
  const thermoBar = named(mesh(boxGeo(1.56, 1.64, 0, 1, -0.22, -0.16), matHot), 'thermoBar');
  thermoBar.position.y = 0.4;
  cutG.add(thermoBar);
  cutG.add(
    named(mesh(boxGeo(1.48, 1.72, 1.341, 1.359, -0.155, -0.148), paint(0x2fae5a)), 'thermoTick82'),
    named(mesh(boxGeo(1.48, 1.72, 1.991, 2.009, -0.155, -0.148), paint(RED)), 'thermoTick95')
  );

  // ── 2단계 힘 화살표(z 0.06) ──
  const waxPush = makeArrow('waxPushArrow', 0xf06a1e, 0.32);
  const rodBack = makeArrow('rodBackArrow', 0x12958f, 0.32, true);
  const springPush = makeArrow('springPushArrow', 0x2fae5a, 0.24);
  cutG.add(waxPush, rodBack, springPush);

  // ───────────── 지시선 끝(tip) — 늘 보이는 면 위의 보이지 않는 삼각형 ─────────────
  addTip('tipRodA', cutG, 0.06, 2.35, 0.003);
  addTip('tipRodB', cutG, -0.06, 2.3, 0.003);
  addTip('tipPlug', cutG, 0.06, 1.62, 0.003);
  addTip('tipPlate', mover, -0.5, 2.025, 0.003);
  addTip('tipCase', mover, 0.25, 1.4, 0.003);
  addTip('tipWax', mover, -0.14, 1.35, 0.003);
  addTip('tipDisc', mover, 0.28, 0.95, 0.003);
  addTip('tipSpringA', cutG, 0.37, 1.226, 0.003);
  addTip('tipSpringB', cutG, -0.37, 1.226, 0.003);
  addTip('tipTemp', cutG, 1.7, 1.35, -0.145);

  // ═════════════ 0단계: 물이 도는 길 circuit ═════════════
  const cirG = named(new THREE.Group(), 'circuit');
  g.add(cirG);

  // 길마다 뒤판(z −0.24~−0.20)
  cirG.add(
    named(
      mesh(
        merge([
          boxGeo(-1.6, 1.6, 0.52, 0.72, -0.24, -0.2),
          boxGeo(-1.6, 1.6, 2.45, 2.65, -0.24, -0.2),
          boxGeo(-1.6, -1.4, 0.72, 2.45, -0.24, -0.2),
          boxGeo(-0.45, -0.25, 0.72, 2.45, -0.24, -0.2),
          boxGeo(1.4, 1.6, 0.72, 2.45, -0.24, -0.2)
        ]),
        matBack
      ),
      'pathBack'
    )
  );

  // 관의 벽(0x8ea2b2, z −0.20~0, 앞을 튼 관) + 안쪽 테
  cirG.add(
    named(
      mesh(
        merge([
          boxGeo(-1.64, 1.64, 2.65, 2.69, -0.2, 0),
          boxGeo(-1.64, 1.64, 0.48, 0.52, -0.2, 0),
          boxGeo(-1.64, -1.6, 0.52, 2.65, -0.2, 0),
          boxGeo(1.6, 1.64, 0.52, 2.65, -0.2, 0),
          boxGeo(-1.4, -0.45, 0.72, 0.76, -0.2, 0),
          boxGeo(-1.4, -0.45, 2.41, 2.45, -0.2, 0),
          boxGeo(-1.4, -1.36, 0.72, 2.45, -0.2, 0),
          boxGeo(-0.49, -0.45, 0.72, 2.45, -0.2, 0),
          boxGeo(-0.25, 1.4, 0.72, 0.76, -0.2, 0),
          boxGeo(-0.25, 1.4, 2.41, 2.45, -0.2, 0),
          boxGeo(-0.25, -0.21, 0.72, 2.45, -0.2, 0),
          boxGeo(1.36, 1.4, 0.72, 2.45, -0.2, 0)
        ]),
        matPipe
      ),
      'pipeWalls'
    )
  );

  // 엔진 블록 + 열 표시판
  cirG.add(
    named(mesh(boxGeo(-2.0, -1.0, 0.18, 2.9, -0.85, -0.24), matEngine), 'engineBlock'),
    named(mesh(boxGeo(-1.96, -1.7, 1.0, 1.5, -0.24, -0.2), paint(0xf08c1e)), 'engineHeat')
  );

  // 방열기: 몸 + 오른쪽 틀 + 가로 날개 12장 둘 + 다리
  {
    const parts = [
      boxGeo(1.1, 1.84, 0.3, 2.87, -0.5, -0.24),
      boxGeo(1.84, 1.9, 0.3, 2.87, -0.5, -0.04),
      boxGeo(1.15, 1.3, 0.18, 0.3, -0.48, -0.26),
      boxGeo(1.65, 1.8, 0.18, 0.3, -0.48, -0.26)
    ];
    for (let k = 0; k < 12; k++) {
      const y = 0.82 + 0.14 * k;
      parts.push(boxGeo(1.16, 1.36, y - 0.015, y + 0.015, -0.24, -0.06));
      parts.push(boxGeo(1.64, 1.84, y - 0.015, y + 0.015, -0.24, -0.06));
    }
    cirG.add(named(mesh(merge(parts), matRadiator), 'radiator'));
  }

  // 온도 조절 밸브 겉상자 + 노란 네모
  cirG.add(
    named(mesh(boxGeo(-0.62, -0.08, 2.3, 2.8, 0, 0.12), matValveBox), 'valveBox'),
    named(mesh(boxGeo(-0.43, -0.27, 2.48, 2.62, 0.12, 0.126), paint(0xf2b619)), 'valveBoxMark')
  );

  // 냉각수 펌프(중심 (−0.95, 0.62), 도는 원판 + 흰 날개 표시)
  const pumpG = named(new THREE.Group(), 'pump');
  pumpG.position.set(-0.95, 0.62, 0);
  pumpG.add(named(mesh(cylGeo('z', 0.22, 0, 0.08, 0, 0, 32), matPump), 'pumpDisc'));
  {
    const blades: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 5; k++) {
      const bg = boxGeo(-0.18, -0.06, -0.0175, 0.0175, 0.08, 0.086);
      bg.rotateZ((k * 2 * Math.PI) / 5);
      blades.push(bg);
    }
    pumpG.add(named(mesh(merge(blades), paint(0xffffff)), 'pumpBlades'));
  }
  cirG.add(pumpG);

  // 0단계 지시선 끝
  addTip('tipEngine', cirG, -1.85, 1.8, -0.239);
  addTip('tipRadiator', cirG, 1.87, 2.2, -0.039);
  addTip('tipValveBox', cirG, -0.35, 2.74, 0.121);
  addTip('tipPump', cirG, -0.95, 0.46, 0.087);
  addTip('tipBypassPath', cirG, -0.23, 1.6, 0.001);
  addTip('tipRadPipe', cirG, 0.7, 2.43, 0.001);
  addTip('tipRetPipe', cirG, 0.7, 0.74, 0.001);

  // ───────────── 물의 점(1·2단계: z 0.03 · 깊이 검사 끔 / 0단계: z −0.08 · 깊이 검사 켬) ─────────────
  const fr02 = (d: number): number => ((d % 0.12) + 0.12) % 0.12;
  const taper = (s: number, len: number): number => Math.min(cl01(s / 0.08), cl01((len - s) / 0.08));
  const dotMatCut = paint(0xffffff, { grain: false });
  dotMatCut.depthTest = false;
  dotMatCut.depthWrite = false;
  const dotsCut = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 10, 8), dotMatCut, K.dotCount(K.CUT_LEN.A) + K.dotCount(K.CUT_LEN.R) + K.dotCount(K.CUT_LEN.B));
  const dotsCir = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 10, 8), paint(0xffffff, { grain: false }), K.dotCount(K.CIR_LEN.A) + K.dotCount(K.CIR_LEN.R) + K.dotCount(K.CIR_LEN.B));
  for (const [d, nm] of [[dotsCut, 'waterDots'], [dotsCir, 'waterDots0']] as const) {
    d.name = nm;
    d.castShadow = false;
    d.frustumCulled = false;
    d.renderOrder = 5;
    setMM(d, { kind: 'flow' });
    d.userData.noAO = true;
    const white = new THREE.Color(0xffffff);
    for (let i = 0; i < d.count; i++) d.setColorAt(i, white);
    g.add(d);
  }

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: 0 | 1 | 2;
    text: string;
    target: string | null;
    k: number;
    px: number;
    py: number;
    pz: number;
    /** 1 = py − x, 2 = py − x/2 */
    follow?: 1 | 2;
    /** moving = 화살표와 함께 (x > 0.003 에만) */
    vis?: 'moving';
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '엔진', target: 'tipEngine', k: 0.65, px: -1.83, py: 2.2, pz: 0 },
    { stage: 0, text: '방열기', target: 'tipRadiator', k: 0.65, px: 1.5, py: 3.02, pz: 0 },
    { stage: 0, text: '온도 조절 밸브', target: 'tipValveBox', k: 0.65, px: -0.35, py: 2.99, pz: 0.1 },
    { stage: 0, text: '냉각수 펌프', target: 'tipPump', k: 0.6, px: -0.95, py: 0.3, pz: 0.1 },
    { stage: 0, text: '작은 길', target: 'tipBypassPath', k: 0.65, px: 0.1, py: 1.6, pz: 0 },
    { stage: 0, text: '방열기로 가는 관', target: 'tipRadPipe', k: 0.6, px: 0.7, py: 2.25, pz: 0 },
    { stage: 0, text: '돌아오는 관', target: 'tipRetPipe', k: 0.6, px: 0.7, py: 0.92, pz: 0 },
    { stage: 1, text: '엔진에서 오는 물', target: null, k: 0.6, px: -1.58, py: 1.88, pz: 0 },
    { stage: 1, text: '작은 길로 가는 물', target: null, k: 0.6, px: -1.5, py: 0.8, pz: 0 },
    { stage: 1, text: '방열기로 가는 물', target: null, k: 0.6, px: 1.5, py: 2.44, pz: 0 },
    { stage: 1, text: '고정 막대', target: 'tipRodA', k: 0.6, px: 0.72, py: 2.42, pz: 0 },
    { stage: 1, text: '밸브 판', target: 'tipPlate', k: 0.6, px: -1.62, py: 2.36, pz: 0 },
    { stage: 1, text: '왁스 통', target: 'tipCase', k: 0.6, px: 0.76, py: 1.62, pz: 0, follow: 1 },
    { stage: 1, text: '용수철', target: 'tipSpringA', k: 0.6, px: 0.78, py: 1.12, pz: 0 },
    { stage: 1, text: '작은 길 원판', target: 'tipDisc', k: 0.6, px: 0.76, py: 0.8, pz: 0 },
    { stage: 1, text: '여는 온도(예: 82℃)', target: 'tipTemp', k: 0.5, px: 1.52, py: 2.12, pz: 0 },
    { stage: 2, text: '고정 막대', target: 'tipRodB', k: 0.42, px: -0.48, py: 2.42, pz: 0 },
    { stage: 2, text: '고무 마개', target: 'tipPlug', k: 0.42, px: 0.84, py: 1.44, pz: 0 },
    { stage: 2, text: '밸브 판', target: 'tipPlate', k: 0.42, px: -0.82, py: 1.86, pz: 0, follow: 2 },
    { stage: 2, text: '왁스', target: 'tipWax', k: 0.42, px: -0.7, py: 1.36, pz: 0, follow: 1 },
    { stage: 2, text: '왁스 통', target: 'tipCase', k: 0.42, px: 0.72, py: 1.16, pz: 0, follow: 2 },
    { stage: 2, text: '용수철', target: 'tipSpringB', k: 0.42, px: -0.7, py: 1.56, pz: 0, follow: 2 },
    { stage: 2, text: '왁스가 막대를 미는 힘', target: null, k: 0.4, px: -0.3, py: 2.14, pz: 0.06, vis: 'moving' },
    { stage: 2, text: '막대가 되미는 힘', target: null, k: 0.4, px: 0.27, py: 1.4, pz: 0.06, vis: 'moving' },
    { stage: 2, text: '용수철이 미는 힘', target: null, k: 0.4, px: 0.61, py: 1.91, pz: 0.06, follow: 1 }
  ];
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `label_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target === null ? noLeader : td.target));
    w.scale.set(td.k, td.k, 1);
    (td.stage === 0 ? cirG : cutG).add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const drv = K.newDrive();
  const tmpM = new THREE.Matrix4();
  const pt: [number, number] = [0, 0];
  const cMixA = new THREE.Color(); // M 다음의 섞인 물
  const cRadBlue = new THREE.Color(); // 방열기에서 돌아온 물
  const cSeg = new THREE.Color(); // 구간 안의 점 색

  /** 점 하나를 기록(크기가 거의 0 이면 숨긴다) */
  const putDot = (d: THREE.InstancedMesh, i: number, px: number, py: number, sc: number, col: THREE.Color, z: number): void => {
    const s = sc > 0.002 ? sc : 0;
    tmpM.makeScale(s, s, s);
    tmpM.setPosition(px, py, z);
    d.setMatrixAt(i, tmpM);
    d.setColorAt(i, col);
  };

  const placeCutDots = (): void => {
    const { A, R, B, x, w } = drv;
    cHot.copy(BLUE_C).lerp(RED_C, (drv.Te - 69) / 26);
    cRad.copy(BLUE_C).lerp(cHot, Math.min(1, 4 * w));
    let i = 0;
    for (let k = 0; k < K.dotCount(K.CUT_LEN.A); k++) {
      const s = 0.12 * k + fr02(A);
      K.cutDotAt('A', s, x, pt);
      putDot(dotsCut, i++, pt[0], pt[1], taper(s, K.CUT_LEN.A), cHot, 0.03);
    }
    const rg = 0.85 - x / 2;
    for (let k = 0; k < K.dotCount(K.CUT_LEN.R); k++) {
      const s = 0.12 * k + fr02(R);
      K.cutDotAt('R', s, x, pt);
      const sc = taper(s, K.CUT_LEN.R) * K.cutDotScale('R', s, x);
      putDot(dotsCut, i++, pt[0], pt[1], sc, s < rg ? cHot : cRad, 0.03);
    }
    for (let k = 0; k < K.dotCount(K.CUT_LEN.B); k++) {
      const s = 0.12 * k + fr02(B);
      K.cutDotAt('B', s, x, pt);
      const sc = taper(s, K.CUT_LEN.B) * K.cutDotScale('B', s, x);
      putDot(dotsCut, i++, pt[0], pt[1], sc, cHot, 0.03);
    }
    dotsCut.instanceMatrix.needsUpdate = true;
    if (dotsCut.instanceColor) dotsCut.instanceColor.needsUpdate = true;
  };

  const placeCirDots = (): void => {
    const { A, R, B, w } = drv;
    cHot.copy(BLUE_C).lerp(RED_C, (drv.Te - 69) / 26);
    cRad.copy(BLUE_C).lerp(cHot, Math.min(1, 4 * w));
    cMixA.copy(cHot).lerp(BLUE_C, 0.6 * w);
    cRadBlue.copy(cRad).lerp(BLUE_C, 0.6);
    let i = 0;
    for (let k = 0; k < K.dotCount(K.CIR_LEN.A); k++) {
      const s = 0.12 * k + fr02(A);
      K.cirDotAt('A', s, pt);
      let col = cHot;
      if (s < K.CIR_SEG.A[0]) col = cMixA;
      else if (s < K.CIR_SEG.A[1]) col = cSeg.copy(cMixA).lerp(cHot, (pt[1] - 0.62) / 1.93);
      putDot(dotsCir, i++, pt[0], pt[1], taper(s, K.CIR_LEN.A), col, -0.08);
    }
    for (let k = 0; k < K.dotCount(K.CIR_LEN.R); k++) {
      const s = 0.12 * k + fr02(R);
      K.cirDotAt('R', s, pt);
      let col = cRad;
      if (s >= K.CIR_SEG.R[0] && s < K.CIR_SEG.R[1]) col = cSeg.copy(cRad).lerp(BLUE_C, (0.6 * (2.55 - pt[1])) / 1.93);
      else if (s >= K.CIR_SEG.R[1]) col = cRadBlue;
      putDot(dotsCir, i++, pt[0], pt[1], taper(s, K.CIR_LEN.R), col, -0.08);
    }
    for (let k = 0; k < K.dotCount(K.CIR_LEN.B); k++) {
      const s = 0.12 * k + fr02(B);
      K.cirDotAt('B', s, pt);
      putDot(dotsCir, i++, pt[0], pt[1], taper(s, K.CIR_LEN.B), cHot, -0.08);
    }
    dotsCir.instanceMatrix.needsUpdate = true;
    if (dotsCir.instanceColor) dotsCir.instanceColor.needsUpdate = true;
  };

  const apply = (): void => {
    K.drive(tm, drv);
    const { Te, w, x } = drv;
    mover.position.y = -x;
    spring.set(0.79 - x);
    waxCol.scale.y = Math.max(0.0005, x);
    matWax.color.copy(WAX_A).lerp(WAX_B, w);
    matWaxCut.color.copy(matWax.color).lerp(WHITE_C, 0.25);
    matHot.color.copy(BLUE_C).lerp(RED_C, (Te - 69) / 26);
    matRad.color.copy(BLUE_C).lerp(matHot.color, Math.min(1, 4 * w));
    thermoBar.scale.y = 0.3 + 1.3 * ((Te - 69) / 26);
    pumpG.rotation.z = -(2 * Math.PI * 7 * tm) / 14;

    if (stage === 0) placeCirDots();
    else placeCutDots();

    waxPush.visible = stage === 2 && x > 0.003;
    waxPush.position.set(-0.05, 1.68, 0.06);
    rodBack.visible = stage === 2 && x > 0.003;
    rodBack.position.set(0.05, 1.68, 0.06);
    springPush.visible = stage === 2;
    springPush.position.set(0.37, 1.75 - x, 0.06);

    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      const wp = wraps[i]!;
      let v = td.stage === stage;
      if (v && td.vis === 'moving') v = x > 0.003;
      wp.visible = v;
      const dy = td.follow === 1 ? -x : td.follow === 2 ? -x / 2 : 0;
      wp.position.set(td.px, td.py + dy, td.pz);
    }
  };
  apply();

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    cirG.visible = stage === 0;
    cutG.visible = stage >= 1;
    dotsCir.visible = stage === 0;
    dotsCut.visible = stage >= 1;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const 원리 = [
    '차가우면 물이 방열기를 거치지 않고 작은 길로 돌아 엔진이 빨리 따뜻해져요. 뜨거우면 물이 방열기로 가서 식어요.',
    '밸브 판이 열리면 방열기 쪽 길이 열리고, 함께 내려온 주황색 원판은 작은 길을 닫아요. 밸브는 온도에 따라 조금만 열릴 수도 있어요.',
    '녹은 왁스가 고정된 막대를 밀면, 막대가 되밀어 왁스 통과 밸브 판이 내려가요. 식으면 왁스가 줄고 용수철이 판을 다시 위로 밀어요.'
  ];
  const notes = (): MovementNote[] => {
    const { p, Te, w } = drv;
    const out: MovementNote[] = [];
    out.push({ label: '물의 온도(모형)', value: `${Math.round(Te)}℃` });
    if (stage >= 1) out.push({ label: '밸브가 열린 정도', value: `${Math.round(100 * w)}%` });
    if (stage < 2) {
      out.push({ label: '물이 가는 길', value: w === 0 ? '작은 길로만' : w < 1 ? '두 길로 나뉨' : '방열기로만' });
    } else {
      out.push({ label: '왁스의 부피(굳었을 때 = 100%)', value: `${(100 + 15 * w).toFixed(1)}%` });
      out.push({ label: '왁스', value: w === 0 ? '대부분 굳어 있음' : w < 1 ? '녹거나 굳는 중' : '녹음' });
    }
    const now = p < 1 ? '차가운 물이 작은 길로 도는 중' : p < 3.6 ? '물이 데워지는 중' : p < 6.2 ? '밸브가 열리는 중' : p < 8.4 ? '방열기로 물이 가는 중' : p < 11 ? '밸브가 닫히는 중' : '방열기 쪽이 닫혔음';
    out.push({ label: '지금', value: now });
    out.push({ label: '원리', value: 원리[stage]! });
    out.push({ label: '메모', value: '엔진이 뜨거울 때 냉각수의 뚜껑을 열면 위험해요. 뜨거운 물이 튀어나와 크게 델 수 있어요. 충분히 식힌 뒤 어른이나 정비하는 분의 도움을 받으세요.' });
    out.push({ label: '메모', value: '82℃에서 열리기 시작해 95℃에서 다 열리는 예예요. 실제 온도는 제품마다 달라요. 데워지고 식는 시간을 줄였고, 엔진을 쓰는 정도도 달라진다고 보았어요.' });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '물이 도는 길을 단순하게 펼쳤고, 히터로 가는 길과 냉각 팬은 뺐어요. 밸브의 자리와 작은 길은 자동차마다 달라요.'
          : '밸브와 움직이는 거리를 크게 그리고, 앞쪽과 용수철의 앞쪽 절반을 뺐어요. 실제 용수철은 앞쪽까지 이어져 있어요. 왁스를 막는 고무 막이나 자루는 고무 마개로 바꿨고, 왁스의 부피가 15% 늘어난다고 정했어요.'
    });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'circuit', label: '물이 도는 길', hint: '차가울 때는 물이 어느 길로 돌까요? 뜨거워지면 물길이 어떻게 바뀌는지 보세요.', view: { pos: [0.15, 1.9, 4.75], target: [0, 1.53, -0.2] } },
      { id: 'inside', label: '밸브 속', hint: '밸브 판과 주황색 원판은 함께 내려가요. 위쪽 길과 작은 길 가운데 어느 쪽이 열리는지 보세요.', view: { pos: [0.2, 1.95, 5.0], target: [0, 1.62, -0.1] } },
      { id: 'wax', label: '왁스의 힘', hint: '막대와 고무 마개는 그대로예요. 왁스가 늘어난 만큼 왁스 통이 아래로 내려가요.', view: { pos: [0.1, 1.92, 2.95], target: [0, 1.72, -0.05] } }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.15, 1.9, 4.75], target: [0, 1.53, -0.2] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
