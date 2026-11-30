// 493 루이스(돌 들어 올리는 쐐기) — 아래가 넓은 핀이 올라가며 양쪽 채움 조각을 구멍 벽에 밀어 붙여 돌을 들어 올린다.
// 감개가 감은 줄 길이 L(t) 하나가 시간표(주기 12 s), 나머지는 접촉 식(u=핀 상승, v=돌 상승, e=벌어짐).
// 설계표 docs/mm507-sheets/493.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, arcPoints, displayStand, leaderTo, setMM, shaftZ, tag } from '../kit';
import { brass, castIron, chrome, darkSteel, glow, paint, rubber, wood } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

/** g(s) = s − sin(2πs)/(2π) — 사인 가감속(설계표 구동 절) */
const ease = (s: number): number => s - (Math.sin(2 * Math.PI * s) / (2 * Math.PI));

interface State493 { tc: number; L: number; u: number; v: number; e: number; F: number }

/** t → 결정적 상태(설계표 시간표 그대로) */
function state493(t: number): State493 {
  const tc = ((t % 12) + 12) % 12;
  let L: number;
  if (tc < 1) L = 0;
  else if (tc < 3) L = 0.2 * ease((tc - 1) / 2);
  else if (tc < 4) L = 0.2;
  else if (tc < 7) L = 0.2 + 0.32 * ease((tc - 4) / 3);
  else if (tc < 8) L = 0.52;
  else if (tc < 10.2) L = 0.52 - 0.32 * ease((tc - 8) / 2.2);
  else if (tc < 10.6) L = 0.2;
  else L = 0.2 * (1 - ease((tc - 10.6) / 1.4));
  const u = Math.min(L, 0.2);
  const v = Math.max(0, L - 0.2);
  const e = 0.15 * u;
  let F: number;
  if (tc >= 3 && tc < 4) F = ease(tc - 3);
  else if (tc >= 4 && tc < 10.2) F = 1;
  else if (tc >= 10.2 && tc < 10.6) F = 1 - ease((tc - 10.2) / 0.4);
  else F = 0;
  return { tc, L, u, v, e, F };
}

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** XY 다각형을 z0~z1 로 압출(extrude 는 z 가운데 정렬이라 범위 가운데로 옮긴다) */
function plateZ(pts: V2[], z0: number, z1: number): THREE.BufferGeometry {
  const geo = extrude(shapeFrom(pts), z1 - z0);
  geo.translate(0, 0, (z0 + z1) / 2);
  return geo;
}

/** 모서리 상자(x 범위, y 범위, z 범위) */
function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const gg = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  gg.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return gg;
}

/** 두 점을 잇는 원기둥 지오메트리(고리 쇠 다리) */
function cylBetween(a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.BufferGeometry {
  const len = a.distanceTo(b);
  const gg = new THREE.CylinderGeometry(r, r, len, 16);
  const q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), b.clone().sub(a).normalize());
  gg.applyQuaternion(q);
  gg.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return gg;
}

const STONE: V2[] = [
  [-0.95, -0.3], [0.95, -0.3], [0.95, 1.0], [0.2605, 1.0],
  [0.2605, 0], [-0.2605, 0], [-0.2605, 1.0], [-0.95, 1.0]
];
const PACK_R: V2[] = [[0.22, 0.001], [0.26, 0.001], [0.26, 1.0], [0.07, 1.0]];
const PACK_L: V2[] = [[-0.07, 1.0], [-0.26, 1.0], [-0.26, 0.001], [-0.22, 0.001]]; // x 부호 바꾸고 차례 뒤집음
const PIN: V2[] = [
  [-0.19, 0.001], [0.19, 0.001], [0.04, 1.0], [0.04, 1.05], [0.06, 1.07],
  [0.06, 1.25], [-0.06, 1.25], [-0.06, 1.07], [-0.04, 1.05], [-0.04, 1.0]
];

export default function buildM493(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  let cur = state493(0);
  g.add(displayStand());

  // ── 받침 나무 둘(한 메시) ──
  const timbers = mesh(
    merge([boxGeo(-1.4, -1.1, 0.18, 0.34, -0.21, 0.15), boxGeo(0.0, 0.3, 0.18, 0.34, -0.21, 0.15)]),
    wood(0x7a5532)
  );
  timbers.name = 'timbers';
  g.add(timbers);

  // ── 돌 묶음(그룹 위치 (−0.55, 0.64+v, 0) — 원점 = 구멍 바닥 가운데) ──
  const stoneGroup = new THREE.Group();
  stoneGroup.name = 'stoneGroup';
  stoneGroup.position.set(-0.55, 0.64, 0);
  g.add(stoneGroup);
  const stone = mesh(plateZ(STONE, -0.05, 0.16), paint(0xb9b2a4));
  stone.name = 'stone';
  // 구멍 뒷벽이 되는 뒤 돌 — 구멍 속·핀 아래 빈 곳이 짙게 보임
  const holeBack = mesh(boxGeo(-0.949, 0.949, -0.299, 0.998, -0.22, -0.05), paint(0x4d4740));
  holeBack.name = 'holeBack';
  // 핀 아래 빈 곳(판화의 검은 부분): 뒷벽 판('빈 바닥' 지시선이 닿는 몸)과 바닥 판
  const emptyMat = paint(0x1d1a17);
  const emptyBack = mesh(boxGeo(-0.1, 0.1, 0.02, 0.2, -0.0502, -0.0458), emptyMat);
  emptyBack.name = 'emptyBack';
  const emptyFloor = mesh(
    merge([
      boxGeo(-0.259, 0.259, -0.002, 0.0006, -0.0502, 0.158),
      boxGeo(-0.259, 0.259, 0, 0.997, -0.0502, -0.0464) // 구멍 뒷벽 전체(구멍 속이 한 가지 짙은 색으로 보이게)
    ]),
    emptyMat
  );
  emptyFloor.name = 'emptyFloor';
  stoneGroup.add(stone, holeBack, emptyBack, emptyFloor);

  // 자른 면 빗금 — 45° 얇은 띠 82개를 한 메시로
  const hatchGeos: THREE.BufferGeometry[] = [];
  const strip = (x: number, y: number): void => {
    const gg = new THREE.BoxGeometry(0.08, 0.008, 0.004);
    gg.rotateZ(Math.PI / 4);
    gg.translate(x, y, 0.161);
    hatchGeos.push(gg);
  };
  for (let k = 0; k < 12; k++) strip(-0.33, 0.05 + 0.08 * k);
  for (let k = 0; k < 12; k++) strip(0.33, 0.05 + 0.08 * k);
  for (let k = 0; k < 7; k++) strip(-0.24 + 0.08 * k, -0.07);
  for (let k = 0; k < 23; k++) strip(-0.88 + 0.08 * k, -0.24);
  for (let k = 0; k < 14; k++) {
    strip(-0.89, -0.14 + 0.08 * k);
    strip(0.89, -0.14 + 0.08 * k);
  }
  const hatch = mesh(merge(hatchGeos), paint(0x6f675a));
  hatch.name = 'hatch';
  stoneGroup.add(hatch);

  // 채움 조각 둘 — e 만큼 벌어진다
  const packR = mesh(plateZ(PACK_R, -0.045, 0.14), paint(0x2f86c8));
  packR.name = 'packR';
  const packL = mesh(plateZ(PACK_L, -0.045, 0.14), paint(0x2fa36b));
  packL.name = 'packL';
  stoneGroup.add(packR, packL);

  // 누르는 힘 화살표 넷 — 막대(축 x) + 원뿔, F 로 크기
  const arrowMat = glow(0xd8261c, 0.8);
  const forceArrows = new THREE.Group();
  forceArrows.name = 'forceArrows';
  const arrows: THREE.Group[] = [];
  const mkArrow = (x: number, y: number, flip: boolean): void => {
    const a = new THREE.Group();
    const bar = new THREE.CylinderGeometry(0.012, 0.012, 0.13, 12);
    bar.rotateZ(-Math.PI / 2);
    bar.translate(0.065, 0, 0);
    const head = new THREE.ConeGeometry(0.032, 0.07, 16);
    head.rotateZ(-Math.PI / 2);
    head.translate(0.165, 0, 0);
    a.add(mesh(bar, arrowMat), mesh(head, arrowMat));
    a.position.set(x, y, 0.2);
    if (flip) a.rotation.z = Math.PI; // 왼쪽을 향함
    a.traverse((c) => {
      c.layers.set(1);
      c.userData.noAO = true;
      c.castShadow = false;
    });
    setMM(a, { kind: 'arrow' });
    arrows.push(a);
    forceArrows.add(a);
  };
  mkArrow(0.3, 0.35, false);
  mkArrow(0.3, 0.78, false);
  mkArrow(-0.3, 0.35, true);
  mkArrow(-0.3, 0.78, true);
  stoneGroup.add(forceArrows);

  // ── 핀 묶음(그룹 위치 (−0.55, 0.64+L, 0) — 원점 = 핀 아래 끝 가운데) ──
  const pinGroup = new THREE.Group();
  pinGroup.name = 'pinGroup';
  pinGroup.position.set(-0.55, 0.64, 0);
  g.add(pinGroup);
  const taperPin = mesh(plateZ(PIN, -0.043, 0.137), paint(0xe0862a));
  taperPin.name = 'taperPin';
  // 고리 쇠 핀(목에 꿰임): 몸통 x −0.15~0.15 + 양 끝 머리
  const pinBody = new THREE.CylinderGeometry(0.022, 0.022, 0.3, 16);
  pinBody.rotateZ(Math.PI / 2);
  pinBody.translate(0, 1.16, 0.06);
  const pinHead = (sx: number): THREE.BufferGeometry => {
    const gg = new THREE.CylinderGeometry(0.034, 0.034, 0.025, 16);
    gg.rotateZ(Math.PI / 2);
    gg.translate(0.1475 * sx, 1.16, 0.06);
    return gg;
  };
  const shacklePin = mesh(merge([pinBody, pinHead(1), pinHead(-1)]), darkSteel());
  shacklePin.name = 'shacklePin';
  // 고리 쇠(한 메시): 활 230° + 다리 둘 + 다리 끝 눈 둘
  const bow = new THREE.TorusGeometry(0.11, 0.02, 14, 40, 4.0143);
  bow.rotateZ(-0.4363);
  bow.translate(0, 1.29, 0.06);
  const legGeo = (sx: number): THREE.BufferGeometry =>
    cylBetween(v3(0.0997 * sx, 1.2435, 0.06), v3(0.097 * sx, 1.17, 0.06), 0.02);
  const eyeGeo = (sx: number): THREE.BufferGeometry => {
    const gg = new THREE.CylinderGeometry(0.038, 0.038, 0.062, 16);
    gg.rotateZ(Math.PI / 2);
    gg.translate(0.097 * sx, 1.16, 0.06);
    return gg;
  };
  const shackle = mesh(merge([bow, legGeo(1), legGeo(-1), eyeGeo(1), eyeGeo(-1)]), chrome());
  shackle.name = 'shackle';
  // 매듭(줄 색) — 고리 꼭대기를 감쌈
  const ropeMat = rubber().clone();
  ropeMat.color.set(0xeadcb0);
  const knotGeo = new THREE.SphereGeometry(0.042, 16, 12);
  knotGeo.translate(0, 1.41, 0.06);
  const knot = mesh(knotGeo, ropeMat);
  knot.name = 'knot';
  pinGroup.add(taperPin, shacklePin, shackle, knot);

  // ── 도르래(보충) — 홈 바퀴, 줄 중심선 반지름 0.14 ──
  const sheave = new THREE.Group();
  sheave.name = 'sheave';
  sheave.position.set(-0.41, 2.93, 0.06);
  const wheelGeo = lathe([
    [0.028, -0.035], [0.16, -0.035], [0.16, -0.028], [0.124, -0.018], [0.124, 0.018],
    [0.16, 0.028], [0.16, 0.035], [0.028, 0.035], [0.028, -0.035]
  ]);
  wheelGeo.rotateX(Math.PI / 2);
  sheave.add(mesh(wheelGeo, brass()));
  const mark = mesh(new THREE.BoxGeometry(0.06, 0.016, 0.006), paint(0xd8261c));
  mark.position.set(0.08, 0, 0.0365);
  sheave.add(mark);
  setMM(sheave, { kind: 'wheel', axis: 'z', r: 0.16, width: 0.07, span: [-0.035, 0.035], rim: 'groove', bottom: 0.124, outer: 0.16 });
  g.add(sheave);
  g.add(shaftZ(-0.41, 2.93, 0.14, 0.027));

  // ── 감개(보충) — 통 + 테 둘 + 감긴 줄 + 크랭크·손잡이 ──
  const drum = new THREE.Group();
  drum.name = 'drum';
  drum.position.set(1.45, 1.15, 0.06);
  const barrelGeo = lathe(tubeProfile(0.031, 0.1, -0.07, 0.07));
  barrelGeo.rotateX(Math.PI / 2);
  drum.add(mesh(barrelGeo, wood(0x9b6b3d)));
  const rims = merge([
    (() => {
      const gg = lathe(tubeProfile(0.031, 0.18, -0.09, -0.07));
      gg.rotateX(Math.PI / 2);
      return gg;
    })(),
    (() => {
      const gg = lathe(tubeProfile(0.031, 0.18, 0.07, 0.09));
      gg.rotateX(Math.PI / 2);
      return gg;
    })()
  ]);
  drum.add(mesh(rims, darkSteel()));
  const coilGeos: THREE.BufferGeometry[] = [];
  for (const z of [-0.053, -0.033, 0.033, 0.053]) {
    const gg = new THREE.TorusGeometry(0.116, 0.016, 10, 48);
    gg.translate(0, 0, z);
    coilGeos.push(gg);
  }
  const drumCoils = mesh(merge(coilGeos), ropeMat);
  drumCoils.name = 'drumCoils';
  drum.add(drumCoils);
  const hubGeo = lathe(tubeProfile(0.031, 0.05, 0.088, 0.23));
  hubGeo.rotateX(Math.PI / 2);
  drum.add(mesh(hubGeo, castIron()));
  drum.add(mesh(boxGeo(0.035, 0.28, -0.025, 0.025, 0.2, 0.228), castIron()));
  const handleGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.18, 16);
  handleGeo.rotateX(Math.PI / 2);
  handleGeo.translate(0.255, 0, 0.31);
  const handle = mesh(handleGeo, wood(0xe3c58a));
  handle.name = 'handle';
  drum.add(handle);
  g.add(drum);
  g.add(shaftZ(1.45, 1.15, 0.32, 0.03));

  // ── 줄 — 매 프레임 경로를 다시 계산 ──
  const rope = new Rope(0.016);
  rope.group.name = 'rope';
  g.add(rope.group);

  // ── 이름표 아홉(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('쐐기 핀', v3(-1.4, 1.98, 0.3)), 'taperPin'),
    leaderTo(tag('왼쪽 조각', v3(-1.45, 1.22, 0.3)), 'packL'),
    leaderTo(tag('오른쪽 조각', v3(0.46, 1.36, 0.3)), 'packR'),
    leaderTo(tag('돌', v3(0.8, 0.6, 0.3)), 'stone'),
    leaderTo(tag('빈 바닥', v3(-1.72, 0.72, 0.3)), 'emptyBack'),
    leaderTo(tag('고리 쇠', v3(0.22, 2.2, 0.3)), 'shackle'),
    leaderTo(tag('줄', v3(-1.02, 2.6, 0.3)), 'rope'),
    leaderTo(tag('감개', v3(1.72, 0.64, 0.3)), 'drum'),
    leaderTo(tag('도르래', v3(0.36, 3.04, 0.3)), 'sheave')
  );

  /** t 하나에서 모든 부품의 절대 자세를 다시 계산(설계표 동작 절) */
  const apply = (): void => {
    cur = state493(t);
    stoneGroup.position.y = 0.64 + cur.v;
    pinGroup.position.y = 0.64 + cur.L;
    packR.position.x = -0.03 + cur.e;
    packL.position.x = 0.03 - cur.e;
    sheave.rotation.z = -cur.L / 0.14;
    drum.rotation.z = -cur.L / 0.116;
    forceArrows.visible = cur.F > 0.01;
    const k = 1.3 * (0.3 + 0.7 * cur.F);
    for (const a of arrows) a.scale.setScalar(k);
    rope.setPath([
      v3(-0.55, 2.08 + cur.L, 0.06),
      ...arcPoints([-0.41, 2.93], 0.14, Math.PI, 0.79805, 0.06),
      ...arcPoints([1.45, 1.15], 0.116, 0.79805, -4.43794, 0.06, 20)
    ]);
  };
  apply();
  // 줄 색을 밝은 삼베색으로(키트 기본색 대신 설계표 색)
  const strand = rope.group.children[0];
  if (strand instanceof THREE.Mesh) (strand.material as THREE.MeshStandardMaterial).color.set(0xeadcb0);

  return {
    group: g,
    notes: () => [
      {
        label: '지금',
        value:
          cur.tc < 1 ? '세 조각을 구멍에 넣어 둠(헐거움)'
            : cur.tc < 3 ? '핀이 올라가며 양쪽 조각을 벌림'
              : cur.tc < 4 ? '벽에 꽉 끼임 — 누르는 힘이 커짐'
                : cur.tc < 7 ? '돌이 함께 올라감'
                  : cur.tc < 8 ? '들고 있음'
                    : cur.tc < 10.2 ? '돌을 내림'
                      : '핀이 내려가 다시 헐거워짐'
      },
      { label: '핀이 올라간 높이', value: cur.u.toFixed(2) },
      { label: '한쪽이 벌어진 거리', value: cur.e.toFixed(3) + ' (벽까지 0.030)' },
      { label: '메모', value: '핀과 조각 사이가 아주 매끄럽다면, 빗면 기울기가 0.15 라서 한쪽 벽을 누르는 힘은 돌 무게의 약 3.3 배이다. 무거운 돌일수록 더 세게 물린다' },
      { label: '메모', value: '빗면은 판화보다 크게 그렸고, 도르래와 감개는 보충이다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
    view: { pos: [-0.05, 1.75, 5.3], target: [-0.05, 1.66, 0.0] }
  };
}
