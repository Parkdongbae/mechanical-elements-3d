// 171 주차 브레이크 손잡이 — 옆에서 본 실물 구조(차 앞쪽이 +x).
// 바닥판 위 고정 톱니판(부채꼴) · 손잡이(강판 두 장 + 둥근 관 + 고무 손잡이) · 끝 단추 → 해제 막대 → 걸쇠 ·
// 아래 팔 → 케이블(겉관 속 속줄) → 뒷바퀴 드럼 브레이크(주차 레버 → 버팀 막대 → 슈 두 짝 + 되돌림 용수철).
// 설계표 171.md · 식 kit/k171.ts. 조작: 손잡이(당긴 만큼) · 해제(단추). 단추를 누르지 않으면 걸쇠 때문에 내려가지 않는다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, castIron, chrome, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, hexPrism, lathe, merge, mesh, roundedRect, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import { mdPluck } from '../sound';
import type { ModernModel } from '../types';
import * as K from '../kit/k171';

const DEG = K.DEG;
const PURPLE = 0x7a4fd0;
const RED = 0xe03a2e;
const CUT = 0xf2c79b;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tipMesh(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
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

/** 모양을 z0 ~ z1 두께의 판으로 */
function plateZ(shape: THREE.Shape, z0: number, z1: number, bevel = 0.004): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, bevel, 32);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 축이 x 인 회전체: 단면 (r, x). half 면 뒤쪽 반(z ≤ 0)만 */
function lathX(profile: V2[], half = false, segs = 40): THREE.BufferGeometry {
  const g = half ? lathe(profile, segs / 2, Math.PI / 2, Math.PI) : lathe(profile, segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 반으로 자른 회전체의 잘린 면(z = 0) */
function cutFaces(profile: V2[]): THREE.BufferGeometry {
  const one = (s: number): THREE.BufferGeometry => new THREE.ShapeGeometry(shapeFrom(profile.map(([r, x]) => [x, s * r] as V2)));
  return merge([one(1), one(-1)]);
}

interface Arrow {
  grp: THREE.Group;
}

/** +x 방향 곧은 화살표(깊이 검사를 끄고 나중에 그린다) */
function makeArrow(name: string, color: number, len: number, r: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.85);
  m.depthTest = false;
  m.depthWrite = false;
  const hl = r * 5;
  const bar = new THREE.CylinderGeometry(r, r, len - hl, 16);
  bar.rotateZ(-Math.PI / 2);
  bar.translate((len - hl) / 2, 0, 0);
  const head = new THREE.ConeGeometry(r * 2.6, hl, 20);
  head.rotateZ(-Math.PI / 2);
  head.translate(len - hl / 2, 0, 0);
  const a = mesh(merge([bar, head]), m);
  a.castShadow = false;
  a.receiveShadow = false;
  a.renderOrder = 8;
  a.layers.set(1);
  a.userData.noAO = true;
  grp.add(a);
  setMM(grp, { kind: 'arrow' });
  return { grp };
}

/** 두 점을 잇는 둥근 막대(길이 1 지오메트리를 늘려 쓴다) */
function link(name: string, r: number, mat: THREE.Material): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r, r, 1, 16);
  g.rotateZ(-Math.PI / 2);
  g.translate(0.5, 0, 0);
  return named(mesh(g, mat), name);
}

function place(m: THREE.Object3D, ax: number, ay: number, bx: number, by: number, z: number): void {
  m.position.set(ax, ay, z);
  m.rotation.z = Math.atan2(by - ay, bx - ax);
  m.scale.x = Math.hypot(bx - ax, by - ay);
}

export default function buildD171(): ModernModel {
  const g = new THREE.Group();
  const stand = floorStand(2.85, 1.1); // 브레이크와 받침판이 놓이는 만큼만
  stand.position.x = -0.42;
  g.add(stand);

  // ───────────── 재질 ─────────────
  const matFloor = paint(0x6d7884, { roughness: 0.55, metalness: 0.35 });
  const matSector = steel();
  const matLever = paint(0x2e3a48, { roughness: 0.35, metalness: 0.3 });
  const matPawl = paint(0xf08c1e, { roughness: 0.38, metalness: 0.2 });
  const matRod = chrome();
  const matTube = steel({ color: 0x98a4b0 });
  matTube.side = THREE.DoubleSide;
  const matGrip = rubber({ color: 0x23272d });
  matGrip.side = THREE.DoubleSide;
  const matButton = aluminum({ color: 0xe4e8ec });
  const matCut = paint(CUT, { roughness: 0.7, metalness: 0 });
  const matBolt = darkSteel();
  const matSheath = plastic(0x1f2328);
  const matWire = steel({ color: 0xe0e6ec });
  const matBack = paint(0x8c99a6, { roughness: 0.55, metalness: 0.3 });
  const matDrum = castIron({ color: 0x4b535c });
  const matWeb = aluminum();
  const matLining = paint(0x9a5b34, { roughness: 0.85, metalness: 0 });

  const P = K.PIV;
  const Q = K.PAWL_PIN;

  // ───────────── 바닥 받침판·볼트·고정 톱니판·케이블 받이 ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  g.add(fixedG);
  {
    const base = plateZ(roundedRect(-0.62, -0.2, 0.74, 0.2, 0.08), -0.025, 0.025, 0.008);
    base.rotateX(-Math.PI / 2);
    base.translate(0, 0.205, 0);
    fixedG.add(named(mesh(base, matFloor), 'base'));
    const bolts: THREE.BufferGeometry[] = [];
    for (const [x, z] of [[-0.42, 0.13], [-0.42, -0.13], [0.66, 0.11], [0.66, -0.11]] as const) {
      bolts.push(cylGeo('y', 0.045, 0.23, 0.238, x, z, 24));
      const h = hexPrism(0.062, 0.035, false, true);
      h.translate(x, 0.255, z);
      bolts.push(h);
    }
    fixedG.add(named(mesh(merge(bolts), matBolt), 'bolts'));
    const sec = plateZ(shapeFrom(K.SECTOR), -0.022, 0.022, 0.003);
    sec.translate(P[0], P[1], 0);
    fixedG.add(named(mesh(sec, matSector), 'sector'));
    fixedG.add(named(mesh(boxGeo(P[0] + 0.17, P[0] + 0.6, 0.23, 0.262, -0.075, 0.075), matSector), 'sectorFoot'));
    // 케이블 겉관 받이(세운 귀)
    const ear = plateZ(roundedRect(-0.06, 0.2, 0.06, 0.475, 0.035), -0.018, 0.018);
    ear.rotateY(Math.PI / 2);
    ear.translate(K.STOP[0] - 0.018, 0, 0);
    fixedG.add(named(mesh(ear, matSector), 'cableStop'));
    // 손잡이 축 핀(톱니판을 꿰뚫고 손잡이 강판 두 장을 받친다)
    fixedG.add(
      named(
        mesh(merge([cylGeo('z', 0.032, -0.09, 0.09, P[0], P[1], 24), cylGeo('z', 0.055, 0.08, 0.098, P[0], P[1], 6), cylGeo('z', 0.05, -0.098, -0.08, P[0], P[1], 24)]), matRod),
        'pivotPin'
      )
    );
  }

  // ───────────── 손잡이(축 P 둘레로 도는 묶음) ─────────────
  const leverG = named(new THREE.Group(), 'leverG');
  leverG.position.set(P[0], P[1], 0);
  setMM(leverG, { kind: 'lever' });
  g.add(leverG);
  const leverShape = (): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.095);
    s.lineTo(0.55, 0.175);
    s.lineTo(0.9, 0.175);
    s.lineTo(0.9, 0.045);
    s.lineTo(0.76, 0.0);
    s.quadraticCurveTo(0.68, -0.045, 0.6, -0.05);
    s.lineTo(0.18, -0.055);
    s.quadraticCurveTo(0.08, -0.065, 0.03, -0.11);
    s.lineTo(-0.105, -0.27);
    s.quadraticCurveTo(-0.15, -0.3, -0.175, -0.255);
    s.quadraticCurveTo(-0.185, -0.23, -0.17, -0.19);
    s.lineTo(-0.095, -0.02);
    s.quadraticCurveTo(-0.11, 0.08, 0, 0.095);
    s.holes.push(circlePath(0, 0, 0.033));
    return s;
  };
  const plateBack = named(mesh(plateZ(leverShape(), -0.066, -0.042), matLever), 'leverBack');
  const plateFront = named(mesh(plateZ(leverShape(), 0.042, 0.066), matLever), 'leverFront');
  leverG.add(plateBack, plateFront);
  // 걸쇠 핀 머리(앞뒤)와 케이블 걸이 핀
  leverG.add(named(mesh(cylGeo('z', 0.02, -0.078, 0.078, Q[0], Q[1], 20), matRod), 'pawlPin'));
  leverG.add(named(mesh(cylGeo('z', 0.026, -0.078, 0.078, K.CABLE_PT[0], K.CABLE_PT[1], 20), matRod), 'clevisPin'));

  // 관과 고무 손잡이 — 겉모습 단계는 통째, 다른 단계는 앞쪽 반을 잘라 속을 보인다
  const TY = K.ROD_Y;
  const tubeProf = tubeProfile(0.055, 0.074, 0.86, 1.7, 0.004);
  const gripProf: V2[] = [[0.074, 1.02], [0.1, 1.02], [0.105, 1.045], [0.094, 1.07]];
  for (let i = 0; i < 6; i++) {
    const x = 1.14 + i * 0.075;
    gripProf.push([0.094, x], [0.084, x + 0.014], [0.084, x + 0.026], [0.094, x + 0.04]);
  }
  gripProf.push([0.094, 1.62], [0.104, 1.645], [0.098, 1.67], [0.074, 1.67], [0.074, 1.02]);
  const whole = named(new THREE.Group(), 'gripWhole');
  const cut = named(new THREE.Group(), 'gripCut');
  leverG.add(whole, cut);
  whole.add(named(mesh(lathX(tubeProf).translate(0, TY, 0), matTube), 'tube'));
  whole.add(named(mesh(lathX(gripProf).translate(0, TY, 0), matGrip), 'grip'));
  cut.add(named(mesh(lathX(tubeProf, true).translate(0, TY, 0), matTube), 'tubeHalf'));
  cut.add(named(mesh(lathX(gripProf, true).translate(0, TY, 0), matGrip), 'gripHalf'));
  cut.add(named(mesh(merge([cutFaces(tubeProf), cutFaces(gripProf)]).translate(0, TY, 0.001), matCut), 'gripCutFace'));
  // 단추 용수철이 기대는 고정 받침 고리
  leverG.add(named(mesh(lathX(tubeProfile(0.02, 0.056, 1.17, 1.2)).translate(0, TY, 0), matBolt), 'springSeat'));
  const btnSpring = coilSpring('btnSpring', 9, 0.036, 0.008, 0x2f7fd8);
  btnSpring.group.position.set(1.2, TY, 0);
  leverG.add(btnSpring.group);

  // 단추 + 해제 막대 + 용수철 받이 + 걸쇠 꼬리를 미는 핀(함께 x 로 움직인다)
  const rodG = named(new THREE.Group(), 'rodG');
  leverG.add(rodG);
  rodG.add(named(mesh(cylGeo('x', 0.016, Q[0], 1.73, TY, 0, 16), matRod), 'rod'));
  rodG.add(named(mesh(merge([cylGeo('z', 0.0072, -0.031, 0.031, Q[0], TY, 16), cylGeo('z', 0.016, 0.022, 0.031, Q[0], TY, 20), cylGeo('z', 0.016, -0.031, -0.022, Q[0], TY, 20)]), matRod), 'rodPin'));
  rodG.add(named(mesh(cylGeo('x', 0.047, 1.5, 1.53, TY, 0, 24), matRod), 'rodCollar'));
  const button = named(
    mesh(lathX([[0, 1.69], [0.048, 1.69], [0.048, 1.735], [0.056, 1.74], [0.056, 1.785], [0.046, 1.81], [0.02, 1.822], [0, 1.824]]).translate(0, TY, 0), matButton),
    'button'
  );
  rodG.add(button);

  // 걸쇠(핀 둘레로 돈다). 꼬리의 긴 구멍에 해제 막대의 핀이 걸려 있다
  const pawlG = named(new THREE.Group(), 'pawlG');
  pawlG.position.set(Q[0], Q[1], 0);
  leverG.add(pawlG);
  {
    const s = shapeFrom(K.PAWL_OUTLINE);
    s.holes.push(circlePath(0, 0, 0.0205));
    const slot = new THREE.Path();
    slot.moveTo(-0.0075, 0.078);
    slot.lineTo(-0.0075, 0.108);
    slot.absarc(0, 0.108, 0.0075, Math.PI, 0, true);
    slot.lineTo(0.0075, 0.078);
    slot.absarc(0, 0.078, 0.0075, 0, Math.PI, true);
    s.holes.push(slot);
    pawlG.add(named(mesh(plateZ(s, -0.02, 0.02, 0.0025), matPawl), 'pawl'));
  }

  // 손의 힘(보라) — 당길 때는 손잡이 밑에서 위로, 단추는 끝에서 안쪽으로
  const pullArrow = makeArrow('handPull', PURPLE, 0.3, 0.019);
  pullArrow.grp.position.set(1.36, TY - 0.41, 0.05);
  pullArrow.grp.rotation.z = Math.PI / 2;
  const pushArrow = makeArrow('handPush', PURPLE, 0.19, 0.017);
  pushArrow.grp.rotation.z = Math.PI;
  leverG.add(pullArrow.grp, pushArrow.grp);

  // ───────────── 케이블: 속줄(팔 끝 → 받이) · 겉관(받이 → 드럼) ─────────────
  const wire = link('wire', 0.011, matWire);
  setMM(wire, { kind: 'lever' });
  g.add(wire);
  const [CX, CY] = K.DRUM;
  {
    const curve = new THREE.CatmullRomCurve3(
      [v3(K.STOP[0] - 0.03, K.STOP[1], 0), v3(-0.66, 0.42, -0.03), v3(-0.74, 0.44, -0.17), v3(-0.84, 0.49, -0.19), v3(-0.94, 0.53, -0.12), v3(-0.99, CY - 0.15, -0.042), v3(CX + 0.2, CY - 0.15, -0.012)],
      false,
      'centripetal'
    );
    fixedG.add(named(mesh(new THREE.TubeGeometry(curve, 80, 0.024, 16), matSheath), 'sheath'));
    fixedG.add(
      named(
        mesh(merge([cylGeo('x', 0.034, K.STOP[0] - 0.085, K.STOP[0] + 0.012, K.STOP[1], 0, 24), cylGeo('x', 0.028, CX + 0.2, CX + 0.245, CY - 0.15, -0.014, 24)]), matRod),
        'ferrules'
      )
    );
  }

  // ───────────── 뒷바퀴 드럼 브레이크(앞면을 잘라 냄) ─────────────
  {
    const back = new THREE.Shape();
    back.absarc(CX, CY, 0.51, 0, Math.PI * 2, false);
    back.holes.push(circlePath(CX + 0.31, CY - 0.16, 0.045));
    fixedG.add(named(mesh(plateZ(back, -0.12, -0.09), matBack), 'backPlate'));
    const hub = lathe([[0, 0], [0.11, 0], [0.11, 0.04], [0.095, 0.055], [0.055, 0.06], [0.05, 0.1], [0, 0.1]], 40);
    hub.rotateX(Math.PI / 2);
    hub.translate(CX, CY, -0.09);
    fixedG.add(named(mesh(hub, matBolt), 'hub'));
    const ring = annularSector(0.445, 0.5, 0, Math.PI * 1.9999);
    fixedG.add(named(mesh(plateZ(ring, -0.09, 0.07).translate(CX, CY, 0), matDrum), 'drum'));
    const face = new THREE.RingGeometry(0.447, 0.497, 72);
    face.translate(CX, CY, 0.0712);
    fixedG.add(named(mesh(face, matCut), 'drumCutFace'));
    // 슈 아래 받침(판에 고정)
    fixedG.add(named(mesh(boxGeo(CX - 0.08, CX + 0.08, CY - 0.385, CY - 0.3, -0.09, -0.001), matBolt), 'anchor'));
  }
  const AY = CY - K.ANCHOR_H;
  const shoe = (name: string, a0: number, a1: number, l0: number, l1: number): THREE.Group => {
    const gr = named(new THREE.Group(), name);
    gr.position.set(CX, AY, 0);
    const webShape = annularSector(0.3, 0.392, a0 * DEG, a1 * DEG);
    // 왼쪽 슈에는 주차 레버 핀이 지나는 구멍
    if (name === 'shoeL') webShape.holes.push(circlePath(K.PARK_X, K.PARK_PIV, 0.0195));
    const web = plateZ(webShape, 0.0, 0.05);
    web.translate(0, K.ANCHOR_H, 0);
    gr.add(named(mesh(web, matWeb), `${name}Web`));
    const lin = plateZ(annularSector(0.392, 0.433, l0 * DEG, l1 * DEG), -0.002, 0.07);
    lin.translate(0, K.ANCHOR_H, 0);
    gr.add(named(mesh(lin, matLining), `${name}Lining`));
    const sx = name === 'shoeL' ? -1 : 1;
    gr.add(
      named(
        mesh(merge([cylGeo('z', 0.0155, 0.05, 0.092, sx * 0.215, K.ANCHOR_H + 0.235, 16), cylGeo('z', 0.0155, 0.05, 0.092, sx * 0.25, K.ANCHOR_H - 0.2, 16), cylGeo('z', 0.022, -0.0008, 0.058, sx * 0.045, 0, 20)]), matBolt),
        `${name}Pins`
      )
    );
    setMM(gr, { kind: 'lever' });
    g.add(gr);
    return gr;
  };
  const shoeL = shoe('shoeL', 100, 262, 115, 235);
  const shoeR = shoe('shoeR', -82, 80, -55, 65);
  // 오른쪽 슈에서 버팀 막대를 받는 턱
  shoeR.add(named(mesh(boxGeo(0.25, 0.32, K.ANCHOR_H + 0.14, K.ANCHOR_H + 0.2, -0.045, 0.004), matBolt), 'strutTab'));

  const parkG = named(new THREE.Group(), 'parkLever');
  setMM(parkG, { kind: 'lever' });
  g.add(parkG);
  {
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.034, 0, Math.PI, false);
    s.lineTo(-0.028, -K.PARK_LEN);
    s.absarc(0, -K.PARK_LEN, 0.028, Math.PI, Math.PI * 2, false);
    s.closePath();
    parkG.add(named(mesh(plateZ(s, -0.05, -0.024), matPawl), 'parkArm'));
    parkG.add(
      named(mesh(merge([cylGeo('z', 0.018, -0.056, 0.056, 0, 0, 20), cylGeo('z', 0.0135, -0.06, -0.0015, 0, -K.PARK_STRUT, 16), cylGeo('z', 0.018, -0.056, -0.002, 0, -K.PARK_LEN, 16)]), matRod), 'parkPins')
    );
  }
  // 버팀 막대: 왼쪽 끝은 레버 핀이 꿰는 눈, 오른쪽 끝은 오른쪽 슈의 턱에 맞닿는다(길이 0.45 일정)
  const strutShape = new THREE.Shape();
  strutShape.moveTo(0, -0.022);
  strutShape.lineTo(0.4495, -0.022);
  strutShape.lineTo(0.4495, 0.022);
  strutShape.lineTo(0, 0.022);
  strutShape.absarc(0, 0, 0.022, Math.PI / 2, Math.PI * 1.5, false);
  strutShape.holes.push(circlePath(0, 0, 0.0142));
  const strut = named(mesh(plateZ(strutShape, -0.0105, 0.0105, 0.002), matRod), 'strut');
  setMM(strut, { kind: 'lever' });
  g.add(strut);
  const drumWire = link('drumWire', 0.01, matWire);
  setMM(drumWire, { kind: 'lever' });
  g.add(drumWire);
  const springTop = coilSpring('springTop', 16, 0.022, 0.006, 0x2f7fd8);
  const springLow = coilSpring('springLow', 18, 0.022, 0.006, 0x2f7fd8);
  g.add(springTop.group, springLow.group);
  // 양 끝 고리가 슈의 핀(z 축)을 감도록 고리를 눕혀 두고, 오른쪽 끝에도 고리를 단다
  const hookEnds: THREE.Mesh[] = [];
  for (const spr of [springTop, springLow]) {
    const end = spr.group.children[1] as THREE.Mesh;
    end.geometry.translate(-0.006, 0, 0);
    end.geometry.rotateY(Math.PI / 2);
    const other = named(mesh(end.geometry.clone(), end.material as THREE.Material), `${end.name}2`);
    spr.group.add(other);
    hookEnds.push(other);
  }
  // 누르는 힘(빨강) — 라이닝이 드럼에 닿았을 때만
  const pressL = makeArrow('pressL', RED, 0.2, 0.017);
  pressL.grp.position.set(CX - 0.19, CY, 0.11);
  pressL.grp.rotation.z = Math.PI;
  const pressR = makeArrow('pressR', RED, 0.2, 0.017);
  pressR.grp.position.set(CX + 0.19, CY, 0.11);
  g.add(pressL.grp, pressR.grp);

  // ───────────── 지시선 자리 ─────────────
  const tGrip = tipMesh('tipGrip', leverG, 1.25, TY + 0.094, 0);
  const tButton = tipMesh('tipButton', rodG, 1.78, TY + 0.054, 0);
  const tSector = tipMesh('tipSector', g, P[0] + 0.48, P[1] - 0.37, 0.025);
  const tSheath = tipMesh('tipSheath', g, -0.66, 0.444, -0.03);
  const tDrum = tipMesh('tipDrum', g, CX, CY + 0.5, 0.07);
  const tTooth = tipMesh('tipTooth', g, 0, 0, 0.025);
  const tPawl = tipMesh('tipPawl', pawlG, -0.05, -0.08, 0.022);
  const tRod = tipMesh('tipRod', rodG, 0.84, TY + 0.016, 0);
  const tSpring = tipMesh('tipBtnSpring', leverG, 1.35, TY + 0.044, 0);
  const tWire = tipMesh('tipWire', g, 0, 0, 0.012);
  const tShoe = tipMesh('tipShoe', g, CX + 0.41, CY + 0.06, 0.072);
  const tDrum2 = tipMesh('tipDrum2', g, CX - 0.34, CY + 0.34, 0.072);
  const tRet = tipMesh('tipReturn', g, CX + 0.06, CY + 0.257, 0.075);

  // ───────────── 이름표 ─────────────
  let th = 0;
  let relAmt = 0;
  const onLever = (x: number, y: number, dx: number, dy: number): [number, number, number] => {
    const r = K.rot([x, y], (K.TH0 + th) * DEG);
    return [P[0] + r[0] + dx, P[1] + r[1] + dy, 0.2];
  };
  interface TagDef {
    st: number;
    text: string;
    k: number;
    tip: THREE.Object3D;
    pos: () => [number, number, number];
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '손잡이', k: 0.62, tip: tGrip, pos: () => onLever(1.2, TY, -0.3, 0.32) },
    { st: 0, text: '해제 단추', k: 0.62, tip: tButton, pos: () => onLever(1.75, TY, -0.05, 0.38) },
    { st: 0, text: '톱니판', k: 0.6, tip: tSector, pos: () => [1.05, 0.36, 0.3] },
    { st: 0, text: '케이블', k: 0.6, tip: tSheath, pos: () => [-0.55, 0.12, 0.45] },
    { st: 0, text: '뒷바퀴 브레이크', k: 0.6, tip: tDrum, pos: () => [CX - 0.05, 1.45, 0.1] },
    { st: 1, text: '톱니', k: 0.45, tip: tTooth, pos: () => [0.98, 0.42, 0.2] },
    { st: 1, text: '걸쇠', k: 0.45, tip: tPawl, pos: () => onLever(0.66, 0, 0.36, -0.12) },
    { st: 1, text: '해제 막대', k: 0.45, tip: tRod, pos: () => onLever(0.82, TY, -0.2, 0.24) },
    { st: 1, text: '단추 용수철', k: 0.45, tip: tSpring, pos: () => onLever(1.34, TY, -0.1, 0.27) },
    { st: 1, text: '해제 단추', k: 0.45, tip: tButton, pos: () => onLever(1.78, TY, -0.02, 0.21) },
    { st: 2, text: '케이블', k: 0.45, tip: tWire, pos: () => [-0.34, 0.11, 0.35] },
    { st: 2, text: '브레이크 슈', k: 0.45, tip: tShoe, pos: () => [-0.55, 1.12, 0.2] },
    { st: 2, text: '브레이크 드럼', k: 0.45, tip: tDrum2, pos: () => [-1.82, 1.27, 0.2] },
    { st: 2, text: '되돌림 용수철', k: 0.45, tip: tRet, pos: () => [-1.05, 1.34, 0.2] }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps = TAGS.map((def) => {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.st}_${def.text}`;
    w.add(leaderTo(tag(def.text, v3(0, 0, 0)), def.tip));
    w.scale.set(def.k, def.k, 1);
    tagRoot.add(w);
    return { w, def };
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let brakeV = 0; // 0~100 손이 손잡이를 당긴 자리
  let relV = 0; // 0 또는 1 해제 단추
  let lastSpeed = 0;
  let lastUpd = -1e9;
  let hand = false;
  let phase = '쉼';
  let touch = false;
  let alNow = 0;
  let curTeeth = 0;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let blend: { th: number; rel: number; t: number } | null = null;

  /** 손으로 바꾸는 동안의 물리: 단추를 끝까지 눌러야 내려가고, 아니면 걸쇠가 지금 칸에서 막는다 */
  const stepManual = (dt: number): void => {
    const want = (brakeV / 100) * K.MAXA;
    const snap = dt < 0;
    relAmt = snap ? relV : relAmt + K.clamp(relV - relAmt, -dt / 0.3, dt / 0.3);
    const free = relAmt > 0.999;
    const tgt = free ? want : Math.max(want, K.latch(th));
    const before = th;
    th = snap ? tgt : th + K.clamp(tgt - th, -30 * dt, 30 * dt);
    hand = th > before + 1e-4;
    phase = !free && want < th - 0.5 ? '걸쇠가 막는 중' : '조작 중';
  };

  const apply = (dt: number): void => {
    if (manual) {
      stepManual(dt);
    } else {
      const a = K.autoState(tm);
      if (blend !== null) {
        const u = (tm - blend.t) / 1.0;
        if (u >= 1 || u < 0) blend = null;
      }
      if (blend === null) {
        th = a.th;
        relAmt = a.rel;
        hand = a.hand;
        phase = a.phase;
      } else {
        // 자동으로 돌아갈 때도 단추를 먼저 누른 뒤에 손잡이를 옮긴다
        const u = (tm - blend.t) / 1.0;
        const up = K.smooth(u / 0.25);
        const back = K.smooth((u - 0.8) / 0.2);
        relAmt = u < 0.25 ? blend.rel + (1 - blend.rel) * up : 1 + (a.rel - 1) * back;
        th = blend.th + (a.th - blend.th) * K.smooth((u - 0.25) / 0.55);
        hand = false;
        phase = '놓는 중';
      }
    }

    // 손잡이·걸쇠·단추
    leverG.rotation.z = (K.TH0 + th) * DEG;
    alNow = Math.max(K.contactLift(th), relAmt * K.LIFT);
    pawlG.rotation.z = alNow;
    const d = K.ROD_R * Math.tan(alNow);
    rodG.position.x = -d;
    btnSpring.set(0.3 - d);
    pushArrow.grp.visible = relAmt > 0.05;
    pushArrow.grp.position.set(2.04 - d, TY, 0);
    pullArrow.grp.visible = hand;

    // 케이블과 브레이크
    const e = K.cableEnd(th);
    place(wire, e[0], e[1], K.STOP[0], K.STOP[1], 0);
    const b = K.brakeOf(th);
    touch = b.touch;
    shoeL.rotation.z = b.eps;
    shoeR.rotation.z = -b.eps;
    const pl = K.rot([K.PARK_X, K.PARK_PIV + K.ANCHOR_H], b.eps);
    const px = CX + pl[0];
    const py = AY + pl[1];
    parkG.position.set(px, py, 0);
    parkG.rotation.z = b.beta;
    const sp = K.rot([0, -K.PARK_STRUT], b.beta);
    const tab = K.rot([0.25, K.PARK_PIV - K.PARK_STRUT + K.ANCHOR_H], -b.eps);
    strut.position.set(px + sp[0], py + sp[1], -0.012);
    strut.rotation.z = Math.atan2(AY + tab[1] - py - sp[1], CX + tab[0] - px - sp[0]);
    const bt = K.rot([0, -K.PARK_LEN], b.beta);
    place(drumWire, px + bt[0], py + bt[1], CX + 0.2, CY - 0.15, -0.012);
    [[springTop, 0.215, 0.235] as const, [springLow, 0.25, -0.2] as const].forEach(([spr, x, h], i) => {
      const a0 = K.rot([-x, h + K.ANCHOR_H], b.eps);
      const a1 = K.rot([x, h + K.ANCHOR_H], -b.eps);
      const ang = Math.atan2(a1[1] - a0[1], a1[0] - a0[0]);
      const len = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]);
      // 코일은 두 고리 사이에만(고리 바깥지름만큼 안쪽)
      spr.group.position.set(CX + a0[0] + 0.022 * Math.cos(ang), AY + a0[1] + 0.022 * Math.sin(ang), 0.075);
      spr.group.rotation.z = ang;
      spr.set(len - 0.044);
      (spr.group.children[1] as THREE.Mesh).position.x = -0.022;
      hookEnds[i]!.position.x = len - 0.022;
    });
    pressL.grp.visible = touch;
    pressR.grp.visible = touch;

    // 지시선 끝(움직이는 곳)
    const n = K.teeth(th);
    const tooth = K.rot(K.tipAt(0), (K.TH0 + (n >= 3 ? n - 2 : n + 3) * K.STEP) * DEG);
    tTooth.position.set(P[0] + tooth[0] * 1.015, P[1] + tooth[1] * 1.015, 0.025);
    tWire.position.set((e[0] + K.STOP[0]) / 2, (e[1] + K.STOP[1]) / 2, 0.012);

    cut.visible = stage !== 0;
    whole.visible = stage === 0;
    plateFront.visible = stage === 0;
    for (const { w, def } of wraps) {
      const vis = def.st === stage;
      w.visible = vis;
      if (vis) {
        const p = def.pos();
        w.position.set(p[0], p[1], p[2]);
      }
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply(stopped() ? -1 : 0);
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const principle = [
    '손잡이를 당기면 톱니가 걸쇠에 걸려 그 자리에 멈춰요.',
    '걸쇠가 톱니를 받쳐 손을 떼도 손잡이가 내려오지 않아요.',
    '해제 단추를 누르면 걸쇠가 비켜 용수철이 손잡이를 되돌려요.'
  ];
  const notes = (): MovementNote[] => [
    { label: '당김 각', value: `${th.toFixed(1)}°` },
    { label: '물림 톱니', value: `${K.teeth(th)}/${K.NT}` },
    { label: '뒷바퀴 브레이크', value: touch ? '잡음' : '풀림' },
    { label: '단계', value: phase },
    { label: '원리', value: principle[stage]! },
    { label: '메모', value: '내릴 때는 살짝 더 당겨 걸쇠의 힘을 뺀 뒤 단추를 눌러요.' },
    { label: '메모', value: '보라 화살표는 손의 힘, 빨간 화살표는 브레이크 슈가 드럼을 누르는 힘이에요.' },
    {
      label: '메모',
      value:
        stage === 0
          ? '속을 보려고 브레이크 드럼의 앞면을 잘라 냈어요. 살구색이 잘린 면이에요.'
          : '속을 보려고 손잡이와 드럼의 앞쪽을 잘라 냈어요. 살구색이 잘린 면이에요.'
    },
    { label: '메모', value: '톱니 8칸과 한 칸 4°는 보기 쉽게 크게 그렸어요.' },
    { label: '메모', value: '케이블은 실제로 차 뒤까지 길게 가요. 여기서는 짧게 줄였어요.' }
  ];

  const VIEW0 = { pos: [0.3, 1.52, 3.12] as [number, number, number], target: [0.05, 0.95, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 당기면 톱니가 걸쇠에 걸려 그 자리에 멈춰요.', view: VIEW0 },
      { id: 'teeth', label: '톱니', hint: '걸쇠가 톱니를 받쳐 손을 떼도 손잡이가 내려오지 않아요.', view: { pos: [0.96, 1.52, 3.1], target: [0.84, 1.1, 0] } },
      { id: 'cable', label: '케이블', hint: '해제 단추를 누르면 걸쇠가 비켜 용수철이 손잡이를 되돌려요.', view: { pos: [-0.5, 1.15, 3.15], target: [-0.6, 0.76, 0] } }
    ],
    setStage,
    hasSound: true,
    controls: [
      { id: 'brake', label: '손잡이', min: 0, max: 100, step: 5, value: 0, unit: '%' },
      { id: 'rel', label: '해제', min: 0, max: 100, step: 100, value: 0, unit: '' }
    ],
    presets: [
      { label: '당김', values: { brake: 100, rel: 0 } },
      { label: '해제', values: { brake: 0, rel: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id === 'brake') brakeV = K.clamp(v, 0, 100);
      else if (id === 'rel') relV = v >= 50 ? 1 : 0;
      else return;
      manual = true;
      blend = null;
      apply(stopped() ? -1 : 0);
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      blend = stopped() ? null : { th, rel: relAmt, t: tm };
      brakeV = 0;
      relV = 0;
      apply(0);
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply(Math.abs(dt * speed));
      const n = K.teeth(th);
      const quiet = speed <= 0 || speed >= 3;
      if (n > curTeeth && !quiet) mdPluck(300 + 40 * n, 0.15);
      else if (n === 0 && curTeeth > 0 && !quiet) mdPluck(180, 0.2);
      curTeeth = n;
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
