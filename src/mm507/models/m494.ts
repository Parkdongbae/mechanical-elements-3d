// 494 돌 집게 — 두 집게 팔이 가위 핀에서 엇갈리고, 고리 쇠를 당기면 두 링크가 윗팔 끝을
// 서로 모아 발톱이 돌 옆면의 V 홈을 오므려 문다. 줄은 도르래를 지나 감개에 감겨 돌을 든다.
// 감개가 감은 줄 길이 Lh(t) 하나가 시간표(주기 14 s)를 정하고, 나머지는 H(α) 한 줄 식으로 계산.
// 설계표 docs/mm507-sheets/494.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, arcPoints, displayStand, leaderTo, setMM, shaftZ, tag } from '../kit';
import { brass, castIron, chrome, darkSteel, glow, paint, rubber, wood } from '../../models/materials';
import { annularSector, circlePath, circlePts, extrude, lathe, merge, mesh, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const ARM = 0.38; // 윗팔 길이(왼쪽·오른쪽 핀 ↔ 가위 핀 P)
const LINK = 0.37; // 링크 길이(위 핀 T ↔ 왼쪽·오른쪽 핀)
const PHI0 = 42.8 * DEG; // 물린 자세의 윗팔 반각
const TAN_A = 0.67653; // 줄 접점 각 38.762°(도르래·감개 공통, rad)
const DRUM_END = -4.55946; // 감개 감김 끝 각(0.67653 에서 시계로 300°)

/** g(s) = s − sin(2πs)/(2π) — 사인 가감속(설계표 구동 절) */
const ease = (s: number): number => s - Math.sin(2 * Math.PI * s) / (2 * Math.PI);

interface State494 {
  tc: number; Lh: number; alpha: number; F: number;
  phi: number; yT: number; yP: number;
}

/** t → 결정적 상태(설계표 시간표 그대로). 반각 φ = 42.8° + α, H = 0.38cosφ + √(0.37² − (0.38sinφ)²) */
function state494(t: number): State494 {
  const tc = ((t % 14) + 14) % 14;
  let Lh: number;
  if (tc < 3.8) Lh = 0;
  else if (tc < 6.6) Lh = 0.22 * ease((tc - 3.8) / 2.8);
  else if (tc < 7.8) Lh = 0.22;
  else if (tc < 11) Lh = 0.22 * (1 - ease((tc - 7.8) / 3.2));
  else Lh = 0;
  let aDeg: number;
  if (tc < 0.8) aDeg = 10;
  else if (tc < 2.8) aDeg = 10 * (1 - ease((tc - 0.8) / 2));
  else if (tc < 12) aDeg = 0;
  else if (tc < 13.6) aDeg = 10 * ease((tc - 12) / 1.6);
  else aDeg = 10;
  let F: number;
  if (tc >= 2.8 && tc < 3.8) F = ease(tc - 2.8);
  else if (tc >= 3.8 && tc < 11) F = 1;
  else if (tc >= 11 && tc < 12) F = 1 - ease(tc - 11);
  else F = 0;
  const alpha = aDeg * DEG;
  const phi = PHI0 + alpha;
  const s = ARM * Math.sin(phi);
  const H = ARM * Math.cos(phi) + Math.sqrt(LINK * LINK - s * s);
  const yT = 2.1838 + Lh;
  return { tc, Lh, alpha, F, phi, yT, yP: yT - H };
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

/** Z축 원기둥(로컬 z0~z1) */
function cylZ(r: number, z0: number, z1: number, mat: THREE.Material): THREE.Mesh {
  const gg = new THREE.CylinderGeometry(r, r, z1 - z0, 20);
  gg.rotateX(Math.PI / 2);
  gg.translate(0, 0, (z0 + z1) / 2);
  return mesh(gg, mat);
}

/** 집게 팔(원점 = 가위 핀 P, 두께 0.04 한 메시): 윗팔 + 가위 핀 눈 + 휜 집게 + 발톱.
 * back = 뒤 팔 — 모든 점의 x 부호를 바꾸고(다각형은 차례를 뒤집음) 휜 집게는 96°~192° */
function armGeo(back: boolean): THREE.BufferGeometry {
  const s = back ? -1 : 1;
  const upper = stadiumShape(s * -0.0442, 0.0477, s * -0.2582, 0.2788, 0.032);
  upper.holes.push(circlePath(s * -0.2582, 0.2788, 0.017));
  const eye = shapeFrom(circlePts(0.075, 40));
  eye.holes.push(circlePath(0, 0, 0.031));
  const claw = back
    ? annularSector(0.565, 0.635, 96 * DEG, 192 * DEG)
    : annularSector(0.565, 0.635, -12 * DEG, 84 * DEG);
  const clawGeo = extrude(claw, 0.04);
  clawGeo.translate(0, -0.60, 0);
  const TIP: V2[] = [[0.5527, -0.7175], [0.445, -0.775], [0.60, -0.80], [0.6211, -0.7320]];
  const tipPts: V2[] = back ? [...TIP].reverse().map(([x, y]) => [s * x, y] as V2) : TIP;
  return merge([extrude(upper, 0.04), extrude(eye, 0.04), clawGeo, extrude(shapeFrom(tipPts), 0.04)]);
}

/** 곧은 링크(길이 0.37, 양 끝 구멍) */
function linkGeo(): THREE.BufferGeometry {
  const shape = stadiumShape(0, 0, LINK, 0, 0.030);
  shape.holes.push(circlePath(0, 0, 0.019), circlePath(LINK, 0, 0.017));
  return extrude(shape, 0.04);
}

const STONE: V2[] = [
  [-0.475, -1.30], [0.475, -1.30], [0.475, -0.82], [0.443, -0.775], [0.475, -0.70],
  [0.475, -0.36], [0.25, -0.352], [0.05, -0.345], [-0.2, -0.355], [-0.475, -0.36],
  [-0.475, -0.70], [-0.443, -0.775], [-0.475, -0.82],
];

/** 화살표 하나: 막대(축 x, x 0~0.14) + 원뿔(x 0.14~0.22, +x 향함) */
function arrowOne(mat: THREE.Material): THREE.Group {
  const a = new THREE.Group();
  const bar = new THREE.CylinderGeometry(0.014, 0.014, 0.14, 12);
  bar.rotateZ(-Math.PI / 2);
  bar.translate(0.07, 0, 0);
  const head = new THREE.ConeGeometry(0.036, 0.08, 16);
  head.rotateZ(-Math.PI / 2);
  head.translate(0.18, 0, 0);
  a.add(mesh(bar, mat), mesh(head, mat));
  a.traverse((c) => {
    c.layers.set(1);
    c.userData.noAO = true;
    c.castShadow = false;
  });
  return a;
}

export default function buildM494(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  let cur = state494(0);
  g.add(displayStand());

  // 줄 색(밝은 삼베색) — 매듭·감긴 줄·줄 공통
  const ropeMat = rubber().clone();
  ropeMat.color.set(0xeadcb0);

  // ── 받침 나무 둘(한 메시) ──
  const timbers = mesh(
    merge([boxGeo(-0.90, -0.60, 0.18, 0.34, -0.12, 0.28), boxGeo(-0.30, 0.00, 0.18, 0.34, -0.12, 0.28)]),
    wood(0x7a5532)
  );
  timbers.name = 'timbers';
  g.add(timbers);

  // ── 돌(그룹 원점 = 물린 자세의 P, 아래는 그룹 좌표) ──
  const stoneGroup = new THREE.Group();
  stoneGroup.name = 'stoneGroup';
  stoneGroup.position.set(-0.45, 1.64, 0);
  g.add(stoneGroup);
  const stone = mesh(plateZ(STONE, -0.10, 0.26), paint(0xa9a294));
  stone.name = 'stone';
  stoneGroup.add(stone);
  // 앞면 빗금 — 45° 얇은 띠를 한 메시로(가장자리 세 줄)
  const hatchGeos: THREE.BufferGeometry[] = [];
  const strip = (x: number, y: number): void => {
    const gg = new THREE.BoxGeometry(0.08, 0.008, 0.004);
    gg.rotateZ(Math.PI / 4);
    gg.translate(x, y, 0.261);
    hatchGeos.push(gg);
  };
  for (let k = 0; k < 12; k++) {
    strip(0.40, -1.22 + 0.08 * k);
    strip(-0.40, -1.22 + 0.08 * k);
  }
  for (let k = 0; k < 9; k++) {
    strip(-0.32 + 0.08 * k, -1.24);
    strip(-0.32 + 0.08 * k, -0.42);
  }
  const hatch = mesh(merge(hatchGeos), paint(0x6a6357));
  hatch.name = 'hatch';
  stoneGroup.add(hatch);

  // ── 앞 팔(왼쪽 핀 → P → 오른쪽 집게, 파랑, 층 z 0.10~0.14) ──
  const armFrontGroup = new THREE.Group();
  armFrontGroup.name = 'armFrontGroup';
  armFrontGroup.position.set(-0.45, cur.yP, 0.12);
  const armFront = mesh(armGeo(false), paint(0x2f6fb0));
  armFront.name = 'armFront';
  // '집게 윗팔' 지시선이 닿는 자리 — 윗팔 가운데의 같은 색 작은 원판(왼쪽 링크의 핀 자리와 헷갈리지 않게)
  const upperMark = cylZ(0.018, -0.018, 0.0206, paint(0x2f6fb0));
  upperMark.name = 'upperArmMark';
  upperMark.position.set(-0.155, 0.1674, 0);
  armFrontGroup.add(armFront, upperMark);
  g.add(armFrontGroup);

  // ── 뒤 팔(오른쪽 핀 → P → 왼쪽 집게, 주황, 층 z 0.05~0.09) ──
  const armBackGroup = new THREE.Group();
  armBackGroup.name = 'armBackGroup';
  armBackGroup.position.set(-0.45, cur.yP, 0.07);
  const armBack = mesh(armGeo(true), paint(0xe0862a));
  armBack.name = 'armBack';
  armBackGroup.add(armBack);
  g.add(armBackGroup);

  // ── 링크 둘(왼쪽 초록 층 z 0.15~0.19, 오른쪽 보라 층 z 0.00~0.04) ──
  const linkL = new THREE.Group();
  linkL.name = 'linkL';
  linkL.position.set(-0.45, cur.yT, 0.17);
  linkL.add(mesh(linkGeo(), paint(0x2fa36b)));
  g.add(linkL);
  const linkR = new THREE.Group();
  linkR.name = 'linkR';
  linkR.position.set(-0.45, cur.yT, 0.02);
  linkR.add(mesh(linkGeo(), paint(0x8e44ad)));
  g.add(linkR);

  // ── 핀 넷(검사 선언: 원점을 z 0.10 에 둔 빈 그룹 + 핀 메시는 0.10 을 뺀 z 범위) ──
  const chromeMat = chrome();
  const topPin = new THREE.Group();
  topPin.name = 'topPin';
  topPin.add(cylZ(0.018, -0.018, 0.106, chromeMat));
  g.add(topPin);
  const pivotPin = new THREE.Group();
  pivotPin.name = 'pivotPin';
  pivotPin.add(cylZ(0.030, -0.056, 0.046, chromeMat), cylZ(0.055, 0.042, 0.058, chromeMat));
  g.add(pivotPin);
  const pinLMark = new THREE.Group();
  pinLMark.name = 'pinLMark';
  pinLMark.add(cylZ(0.016, -0.006, 0.104, chromeMat));
  g.add(pinLMark);
  const pinRMark = new THREE.Group();
  pinRMark.name = 'pinRMark';
  pinRMark.add(cylZ(0.016, -0.108, -0.004, chromeMat));
  const pinRHead = cylZ(0.022, -0.008, 0, chromeMat);
  pinRHead.name = 'pinRHead';
  pinRMark.add(pinRHead);
  g.add(pinRMark);

  // ── 고리 쇠(막대 + 위 고리 한 메시, 매듭은 줄 색) ──
  const shankGroup = new THREE.Group();
  shankGroup.name = 'shankGroup';
  shankGroup.position.set(-0.45, cur.yT, 0.095);
  const shankShape = stadiumShape(0, 0, 0, 0.26, 0.030);
  shankShape.holes.push(circlePath(0, 0, 0.019));
  const ringGeo = new THREE.TorusGeometry(0.035, 0.012, 12, 36);
  ringGeo.translate(0, 0.320, 0);
  const shank = mesh(merge([extrude(shankShape, 0.086), ringGeo]), castIron());
  shank.name = 'shank';
  const knotGeo = new THREE.SphereGeometry(0.036, 16, 12);
  knotGeo.translate(0, 0.356, 0);
  const knot = mesh(knotGeo, ropeMat);
  knot.name = 'knot';
  shankGroup.add(shank, knot);
  g.add(shankGroup);

  // ── 도르래(보충, 홈 바퀴 — 줄 중심선 반지름 0.14) ──
  const sheave = new THREE.Group();
  sheave.name = 'sheave';
  sheave.position.set(-0.31, 2.93, 0.095);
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
  g.add(shaftZ(-0.31, 2.93, 0.175, 0.027));

  // ── 감개(보충) — 통 + 테 둘 + 감긴 줄 + 크랭크·손잡이 ──
  const drum = new THREE.Group();
  drum.name = 'drum';
  drum.position.set(1.15, 1.15, 0.095);
  const barrelGeo = lathe(tubeProfile(0.031, 0.10, -0.07, 0.07));
  barrelGeo.rotateX(Math.PI / 2);
  drum.add(mesh(barrelGeo, wood(0x9b6b3d)));
  const rimGeo = merge([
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
  drum.add(mesh(rimGeo, darkSteel()));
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
  drum.add(mesh(boxGeo(0.035, 0.28, -0.025, 0.025, 0.20, 0.228), castIron()));
  const handleGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.18, 16);
  handleGeo.rotateX(Math.PI / 2);
  handleGeo.translate(0.255, 0, 0.31);
  const handle = mesh(handleGeo, wood(0xe3c58a));
  handle.name = 'handle';
  drum.add(handle);
  g.add(drum);
  g.add(shaftZ(1.15, 1.15, 0.355, 0.03));

  // ── 줄 — 매 프레임 경로를 다시 계산 ──
  const rope = new Rope(0.016);
  rope.group.name = 'rope';
  g.add(rope.group);

  // ── 무는 힘 화살표 둘 + 돌 무게 화살표(F 로 크기, F ≤ 0.01 이면 숨김) ──
  const biteArrows = new THREE.Group();
  biteArrows.name = 'biteArrows';
  biteArrows.position.set(-0.45, 1.64, 0.30);
  setMM(biteArrows, { kind: 'arrow' });
  const biteMat = glow(0xd8261c, 0.8);
  const biteL = arrowOne(biteMat);
  const biteR = arrowOne(biteMat);
  biteR.rotation.z = Math.PI; // 안쪽을 향함
  biteArrows.add(biteL, biteR);
  g.add(biteArrows);
  const weightArrow = arrowOne(glow(0x2f86e0, 0.8));
  weightArrow.name = 'weightArrow';
  weightArrow.position.set(-0.45, 0.94, 0.30);
  weightArrow.rotation.z = -Math.PI / 2; // 아래로
  setMM(weightArrow, { kind: 'arrow' });
  g.add(weightArrow);

  // ── 이름표 열(이름표 표 그대로, 모두 leaderTo) ──
  g.add(
    leaderTo(tag('고리 쇠', v3(-0.06, 2.42, 0.30)), 'shank'),
    leaderTo(tag('왼쪽 링크', v3(-0.98, 2.58, 0.30)), 'linkL'),
    leaderTo(tag('오른쪽 링크', v3(0.40, 2.12, 0.30)), 'linkR'),
    leaderTo(tag('집게 윗팔', v3(-1.45, 1.92, 0.30)), 'upperArmMark'),
    leaderTo(tag('가위 핀', v3(0.62, 1.74, 0.30)), 'pivotPin'),
    leaderTo(tag('집게 끝', v3(-1.72, 0.92, 0.30)), 'armBack'),
    leaderTo(tag('돌', v3(0.42, 0.62, 0.30)), 'stone'),
    leaderTo(tag('줄', v3(-0.95, 2.88, 0.30)), 'rope'),
    leaderTo(tag('감개', v3(1.55, 0.66, 0.30)), 'drum'),
    leaderTo(tag('도르래', v3(0.48, 3.04, 0.30)), 'sheave')
  );

  /** t 하나에서 모든 부품의 절대 자세를 다시 계산(설계표 동작 절) */
  const apply = (): void => {
    cur = state494(t);
    const { Lh, alpha, F, phi, yT, yP } = cur;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    const XL = -0.45 - ARM * sinP; // 왼쪽 핀
    const XR = -0.45 + ARM * sinP; // 오른쪽 핀
    const YL = yP + ARM * cosP;
    stoneGroup.position.y = 1.64 + Lh;
    armFrontGroup.position.set(-0.45, yP, 0.12);
    armFrontGroup.rotation.z = alpha;
    armBackGroup.position.set(-0.45, yP, 0.07);
    armBackGroup.rotation.z = -alpha;
    linkL.position.set(-0.45, yT, 0.17);
    linkL.rotation.z = Math.atan2(YL - yT, XL + 0.45);
    linkR.position.set(-0.45, yT, 0.02);
    linkR.rotation.z = Math.atan2(YL - yT, XR + 0.45);
    topPin.position.set(-0.45, yT, 0.10);
    pivotPin.position.set(-0.45, yP, 0.10);
    pinLMark.position.set(XL, YL, 0.10);
    pinRMark.position.set(XR, YL, 0.10);
    shankGroup.position.y = yT;
    sheave.rotation.z = -Lh / 0.14;
    drum.rotation.z = -Lh / 0.116;
    biteArrows.position.set(-0.45, 1.64 + Lh, 0.30);
    weightArrow.position.set(-0.45, 0.94 + Lh, 0.30);
    const k = 0.25 + 0.75 * F;
    biteArrows.visible = F > 0.01;
    weightArrow.visible = F > 0.01;
    // 촉 끝은 늘 발톱 바로 바깥(발톱 끝 높이)에 두고, 힘이 커질수록 바깥쪽으로 길어진다
    const kb = 1.3 * k;
    biteL.position.set(-0.64 - 0.22 * kb, -0.775, 0);
    biteR.position.set(0.64 + 0.22 * kb, -0.775, 0);
    biteL.scale.setScalar(kb);
    biteR.scale.setScalar(kb);
    weightArrow.scale.setScalar(1.5 * k);
    rope.setPath([
      v3(-0.45, yT + 0.384, 0.095),
      ...arcPoints([-0.31, 2.93], 0.14, Math.PI, TAN_A, 0.095),
      ...arcPoints([1.15, 1.15], 0.116, TAN_A, DRUM_END, 0.095, 20)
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
          cur.tc < 0.8 ? '손으로 집게를 벌려 둠'
            : cur.tc < 2.8 ? '손을 놓자 집게 무게로 오므라듦'
              : cur.tc < 3.8 ? '줄이 팽팽해지며 돌을 세게 묾'
                : cur.tc < 6.6 ? '돌을 들어 올림'
                  : cur.tc < 7.8 ? '들고 있음'
                    : cur.tc < 11 ? '돌을 내림'
                      : cur.tc < 12 ? '무게가 풀려 무는 힘이 사라짐'
                        : '손으로 집게를 벌림'
      },
      { label: '윗팔 끝 사이', value: (2 * ARM * Math.sin(cur.phi)).toFixed(3) + ' → 좁아질수록 아래 끝도 오므라듦' },
      { label: '한쪽이 무는 힘', value: '돌 무게 × ' + (0.63 * cur.F).toFixed(2) },
      { label: '메모', value: '집게 무게와 마찰을 빼고 힘을 셈하면 한쪽 발톱이 안으로 미는 힘은 늘 돌 무게의 약 0.63 배. 돌이 두 배 무거우면 무는 힘도 두 배' },
      { label: '메모', value: '도르래와 감개, 손으로 벌리는 동작은 보충이다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
    view: { pos: [0.02, 1.75, 5.30], target: [0.02, 1.66, 0.00] }
  };
}
