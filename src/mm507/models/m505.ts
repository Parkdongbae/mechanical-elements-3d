// 505 내접·외접 유성 기어 — 팔 D 가 작은 기어 B 를 싣고 돌며 B 가 가운데 평기어 A 와 안쪽 이 고리 C 에 함께 물린다.
// A 를 고정하면 C 가 1.4 배, C 를 고정하면 A 가 3.5 배. 고정쇠(보라 틀 + 빨간 핀 둘)가 번갈아 어느 쪽이 멈췄는지 보인다.
// 모든 각은 시간 t 만의 닫힌 식(키트 k505 state505). 설계표 docs/mm507-sheets/505.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, spurGear, tag } from '../kit';
import { setMM } from '../kit/mm';
import { pointerShape505, ramp505, ringShape505, state505 } from '../kit/k505';
import { circlePath, extrude, merge, mesh } from '../../models/parts/geom';
import { brass, castIron, darkSteel, paint, steel } from '../../models/materials';

const AX = 1.72; // 축 높이
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function boxG(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** z 축 원기둥(CylinderGeometry — 끝면이 둥근 판) */
function cylZ(r: number, z0: number, z1: number, cx = 0, cy = 0, seg = 40): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(cx, cy, (z0 + z1) / 2);
  return g;
}

/** z 축 고리(안·바깥 반지름, z0~z1) — 원 Shape 에 원 구멍을 뚫어 압출 */
function ringG(rIn: number, rOut: number, z0: number, z1: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, rOut, 0, Math.PI * 2, false);
  s.holes.push(circlePath(0, 0, rIn));
  const g = extrude(s, z1 - z0, 0, 48);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 반지름 방향 상자 r0~r1, 폭 w, z0~z1, 각 ang */
function radialG(r0: number, r1: number, w: number, z0: number, z1: number, ang: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(r1 - r0, w, z1 - z0);
  g.translate((r0 + r1) / 2, 0, (z0 + z1) / 2);
  g.rotateZ(ang);
  return g;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

export default function buildM505(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  const BLUE = 0x2f6fb0;
  const WHITE = 0xffffff;

  // ── 고정: 축 보스 ──
  const boss = named(mesh(ringG(0.051, 0.12, -0.3, -0.187), darkSteel()), 'boss');
  boss.position.set(0, AX, 0);
  g.add(boss);

  // ── A 묶음 ──
  const wheelA = new THREE.Group();
  wheelA.name = 'wheelA';
  wheelA.position.set(0, AX, 0);
  setMM(wheelA, { axis: 'z' });
  g.add(wheelA);
  wheelA.add(named(mesh(cylZ(0.05, -0.285, 0.268), steel()), 'shaftA'));
  const gearA = spurGear(16, 0.04, { width: 0.1, spokes: 0 });
  gearA.name = 'gearA';
  gearA.position.set(0, 0, 0.07);
  (gearA.children[0] as THREE.Mesh).material = paint(BLUE);
  gearA.children[1]!.visible = false;
  wheelA.add(gearA);
  wheelA.add(mesh(ringG(0.048, 0.07, -0.028, 0.022), darkSteel()));
  wheelA.add(named(mesh(radialG(0.145, 0.345, 0.022, 0.118, 0.126, Math.PI / 16), paint(WHITE)), 'markA'));
  wheelA.add(mesh(radialG(0.145, 0.262, 0.046, 0.118, 0.1245, Math.PI / 16), paint(WHITE))); // 이뿌리 안쪽은 굵게
  const barMat = paint(0x7fb2e5);
  const barGeo = extrude(pointerShape505(), 0.04, 0);
  barGeo.translate(0, 0, -0.16);
  wheelA.add(named(mesh(barGeo, barMat), 'pointerBar'));
  wheelA.add(mesh(ringG(0.048, 0.11, -0.185, -0.122), barMat));
  wheelA.add(mesh(boxG(0.94, 1.02, -0.018, 0.018, -0.142, -0.134), paint(WHITE)));
  wheelA.add(named(mesh(cylZ(0.075, 0.237, 0.27), paint(BLUE)), 'capA'));
  wheelA.add(mesh(boxG(0.005, 0.068, -0.01, 0.01, 0.268, 0.275), paint(WHITE)));

  // ── C 묶음 (로컬 z = 세계 z − 0.07) ──
  const ZC = 0.07;
  const ringC = new THREE.Group();
  ringC.name = 'ringC';
  ringC.position.set(0, AX, ZC);
  setMM(ringC, { kind: 'gear', fn: 'internalGear', teeth: 40, module: 0.04, internal: true, rp: 0.8, ra: 0.754, rf: 0.844, rOut: 0.93, width: 0.1, axis: 'z' });
  g.add(ringC);
  const green = paint(0x2fa36b);
  const bodyGeo = extrude(ringShape505(), 0.1, 0, 24);
  ringC.add(named(mesh(bodyGeo, green), 'ringBody'));
  ringC.add(mesh(ringG(0.852, 0.88, -0.1 - ZC, 0.022 - ZC), green));
  const spokes: THREE.BufferGeometry[] = [];
  for (let j = 0; j < 5; j++) spokes.push(radialG(0.105, 0.862, 0.05, -0.095 - ZC, -0.055 - ZC, (72 * j * Math.PI) / 180));
  ringC.add(mesh(merge(spokes), green));
  ringC.add(mesh(ringG(0.052, 0.12, -0.12 - ZC, -0.03 - ZC), green));
  ringC.add(named(mesh(radialG(0.77, 0.865, 0.022, 0.118 - ZC, 0.126 - ZC, (4.5 * Math.PI) / 180), paint(WHITE)), 'markC'));
  ringC.add(mesh(radialG(0.848, 0.926, 0.056, 0.118 - ZC, 0.1245 - ZC, (4.5 * Math.PI) / 180), paint(WHITE))); // 테에서는 굵게

  // ── 팔 D ──
  const armD = new THREE.Group();
  armD.name = 'armD';
  armD.position.set(0, AX, 0);
  setMM(armD, { axis: 'z' });
  g.add(armD);
  const armShape = new THREE.Shape();
  armShape.moveTo(0.1, -0.055);
  armShape.lineTo(1.335, -0.055);
  armShape.absarc(1.335, 0, 0.055, -Math.PI / 2, Math.PI / 2, false);
  armShape.lineTo(0.1, 0.055);
  armShape.closePath();
  const armGeo = extrude(armShape, 0.04, 0, 24);
  armGeo.translate(0, 0, 0.185);
  armD.add(named(mesh(armGeo, paint(0xf2b619)), 'armBar'));
  armD.add(named(mesh(ringG(0.052, 0.14, 0.122, 0.235), darkSteel()), 'armHub'));
  armD.add(named(mesh(cylZ(0.075, 0.124, 0.222, 0.56, 0), darkSteel()), 'bossB'));
  const pinB = new THREE.Group();
  pinB.name = 'pinB';
  pinB.position.set(0.56, 0, ZC);
  pinB.add(mesh(cylZ(0.032, -0.01 - ZC, 0.24 - ZC), steel()));
  pinB.add(mesh(cylZ(0.055, -0.014 - ZC, 0.017 - ZC), darkSteel()));
  armD.add(pinB);
  const gearB = spurGear(12, 0.04, { width: 0.1, spokes: 0 });
  gearB.name = 'gearB';
  gearB.position.set(0.56, 0, ZC);
  (gearB.children[0] as THREE.Mesh).material = paint(0xd8472b);
  gearB.children[1]!.visible = false;
  gearB.add(named(mesh(radialG(0.085, 0.265, 0.022, 0.048, 0.053, Math.PI / 12), paint(WHITE)), 'markB'));
  gearB.add(mesh(radialG(0.085, 0.182, 0.044, 0.048, 0.0518, Math.PI / 12), paint(WHITE)));
  armD.add(gearB);

  // ── 바닥판 · 고정쇠 · 안내틀 ──
  g.add(named(mesh(boxG(-1.32, 1.32, 0.178, 0.278, -0.2, 0.12), castIron()), 'basePlate'));
  const selector = new THREE.Group();
  selector.name = 'selector';
  g.add(selector);
  const frameGeo = merge([
    boxG(-1.27, 1.5, 0.28, 0.36, -0.06, 0.04),
    boxG(-1.268, -1.192, 0.35, 1.7, -0.058, 0.038),
    boxG(1.192, 1.268, 0.35, 1.7, -0.058, 0.038),
    boxG(-1.272, -1.188, 1.66, 1.78, -0.062, 0.102),
    boxG(1.188, 1.272, 1.66, 1.78, -0.182, 0.042),
  ]);
  selector.add(named(mesh(frameGeo, paint(0x5b3f8c)), 'selectorFrame'));
  const red = paint(0xd8261c);
  selector.add(named(mesh(boxG(-1.2, -0.923, 1.7, 1.74, 0.04, 0.098), red), 'pinC'));
  selector.add(named(mesh(boxG(1.073, 1.2, 1.7, 1.74, -0.178, -0.142), red), 'pinA'));
  const knobGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.09, 24);
  knobGeo.rotateZ(Math.PI / 2);
  knobGeo.translate(1.54, 0.32, -0.01);
  selector.add(named(mesh(knobGeo, brass()), 'selectorKnob'));
  const guide = (x0: number, x1: number, nm: string): void => {
    const geo = merge([
      boxG(x0, x1, 0.276, 0.395, 0.042, 0.08),
      boxG(x0, x1, 0.276, 0.395, -0.1, -0.062),
      boxG(x0, x1, 0.362, 0.393, -0.098, 0.078),
    ]);
    g.add(named(mesh(geo, castIron()), nm));
  };
  guide(-0.8, -0.65, 'guideL');
  guide(0.65, 0.8, 'guideR');

  // ── 화살표 ──
  const arrArm = rotArrow(0.22, true);
  arrArm.position.set(0, AX, 0.32);
  const arrC = rotArrow(0.62, true);
  arrC.position.set(0, AX, 0.15);
  const arrA = rotArrow(0.42, true);
  arrA.position.set(0, AX, 0.15);
  g.add(arrArm, arrC, arrA);

  // ── 이름표 아홉 ──
  g.add(
    leaderTo(tag('A 가운데 기어', v3(-1.77, 2.25, 0.3)), 'gearA'),
    leaderTo(tag('B 작은 기어', v3(0.98, 3.1, 0.3)), 'gearB'),
    leaderTo(tag('C 고리 바퀴', v3(-1.5, 2.75, 0.3)), 'ringBody'),
    leaderTo(tag('D 팔(입력)', v3(1.63, 2.63, 0.3)), 'armBar'),
    leaderTo(tag('B 축', v3(1.66, 2.15, 0.3)), 'pinB'),
    leaderTo(tag('A 고정 핀', v3(1.74, 1.57, 0.3)), 'pinA'),
    leaderTo(tag('A 표시 막대', v3(1.65, 1.12, 0.3)), 'pointerBar'),
    leaderTo(tag('C 고정 핀', v3(-1.78, 1.48, 0.3)), 'pinC'),
    leaderTo(tag('고정쇠 막대', v3(-1.69, 0.58, 0.3)), 'selectorFrame')
  );

  // ── 자세: 시간 t 하나에서 매번 다시 계산(결정적) ──
  const apply = (): void => {
    const st = state505(t);
    wheelA.rotation.z = st.alpha;
    ringC.rotation.z = st.gamma;
    armD.rotation.z = st.phi;
    gearB.rotation.z = (3 * Math.PI) / 4 + (4 / 3) * (st.phi - st.alpha);
    selector.position.x = st.s;
    arrC.visible = st.q < 9;
    arrA.visible = st.q >= 11 && st.q < 20;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.3, 1.9, 4.9], target: [0, 1.67, 0] },
    notes: () => {
      const { q } = state505(t);
      const turned = q < 11 ? ramp505(q / 9) : ramp505((q - 11) / 9);
      return [
        { label: '고정된 바퀴', value: q < 9 ? '가운데 기어 A' : q >= 11 && q < 20 ? '고리 바퀴 C' : '바꾸는 중(팔 멈춤)' },
        { label: '이번에 팔이 돈 바퀴', value: turned.toFixed(2) },
        { label: '이번에 따라 돈 바퀴', value: q < 11 ? 'C 고리: ' + (1.4 * ramp505(q / 9)).toFixed(2) : 'A 기어: ' + (3.5 * ramp505((q - 11) / 9)).toFixed(2) },
        { label: '빠르기', value: 'A 고정이면 팔 : C = 1 : 1.4, C 고정이면 팔 : A = 1 : 3.5' },
        { label: '메모', value: '판화의 이를 세면 14·11·35 이나 C = A + 2B 에 맞지 않아, C 와 A 의 비 2.5 를 지키는 16·12·40 으로 만듦. 고정쇠와 표시 막대는 보충' },
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
  };
}
