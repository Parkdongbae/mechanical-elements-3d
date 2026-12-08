// 126 열차 자동 연결기 — 오른쪽 차가 다가와 왼쪽의 열린 주먹 걸쇠를 밀어 닫으면, 비켜난 꼬리 자리에 잠금쇠가 무게로 떨어져 잠근다.
// 풀림 손잡이로 잠금쇠를 들어야만 차가 떨어지며 걸쇠가 다시 열린다.
// 설계표 docs/modern100-sheets/126.md · 식은 kit/k126.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 12 초).
// 조작은 차례에 따라 결과가 다르다(실물도 그렇다): 재생 중에는 손잡이·차가 빠르기를 가지고 목표로 가며 걸쇠·잠금쇠가 규칙대로 따라가고,
// 정지 중(마지막 update 뒤 250ms)에는 같은 규칙을 잘게 나눠 바로 끝 자세에 놓는다. 「자동으로 보기」는 조작 자세와 가장 비슷한 자동 시각부터 잇는다.
// 좌표: 연결기 그룹 A 는 (−0.205, 0, 0), 로컬 u = x, w = z. B 는 A 와 같은 꼴을 rotation.y = π 로 돌린 것(거울 아님).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k126';
import { mdPluck } from '../sound';

const DEG = K.DEG;
const GRAY = 0x4d5a64;
const ORANGE = 0xf08c1e;
const YELLOW = 0xf2b619;
const LEVER = 0xb8c5ce;
const CUT = 0xf2c79b;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 평면 모양(u, w)을 y0 ~ y1 높이의 수평 입체로 */
function prism(shape: THREE.Shape, y0: number, y1: number, segs = 32): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, segs);
  g.rotateX(Math.PI / 2); // 모양 (x, y) → 세계 (x, ·, z = y)
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}
const prismPts = (pts: V2[], y0: number, y1: number): THREE.BufferGeometry => prism(shapeFrom(pts), y0, y1, 4);
const rectPts = (u0: number, u1: number, w0: number, w1: number): V2[] => [
  [u0, w0],
  [u1, w0],
  [u1, w1],
  [u0, w1]
];
function circleShape(cx: number, cy: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(cx, cy, r, 0, Math.PI * 2, false);
  return s;
}
function rectPath(x0: number, x1: number, y0: number, y1: number): THREE.Path {
  const p = new THREE.Path();
  p.moveTo(x0, y0);
  p.lineTo(x0, y1);
  p.lineTo(x1, y1);
  p.lineTo(x1, y0);
  p.closePath();
  return p;
}

interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}
/** +x 방향 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number, len: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.013, 0.013, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.038, 0.085, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.0425, 0, 0);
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
  const l = Math.max(0.01, len - 0.085);
  bar.scale.x = l;
  head.position.x = l;
  return { grp, bar, head };
}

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
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

interface Coupler {
  grp: THREE.Group;
  headTop: THREE.Mesh;
  knG: THREE.Group;
  lockG: THREE.Group;
  leverG: THREE.Group;
  linkG: THREE.Group;
  wheelG: THREE.Group;
  tipKnNose: THREE.Mesh;
  tipKnArm: THREE.Mesh;
  tipKnNoseC: THREE.Mesh;
  tipTail: THREE.Mesh;
  tipLockStem: THREE.Mesh;
  tipLockTop: THREE.Mesh;
  tipHeadTop: THREE.Mesh;
  tipHeadSide: THREE.Mesh;
  tipPin: THREE.Mesh;
  tipGrip: THREE.Mesh;
  tipLink: THREE.Mesh;
  tipCar: THREE.Mesh;
}

/** 연결기 하나 + 손잡이·긴 고리 + 차 끝 + 바퀴 한 벌(로컬 u = x, w = z, y 세계) */
function buildCoupler(side: 'A' | 'B'): Coupler {
  const grp = named(new THREE.Group(), `coupler${side}`);
  const matGray = paint(GRAY);
  // B 의 걸쇠는 같은 꼴이지만 파랑으로 칠해 두 코가 맞물린 모습을 구별한다(설계표는 둘 다 주황)
  const matKn = paint(side === 'A' ? ORANGE : 0x2f7fd8);
  const matLock = paint(YELLOW);
  const matLever = paint(LEVER);
  const matGrip = paint(0xd8503f);
  const matSteel = steel();
  const matCar = paint(side === 'A' ? 0x3d5a73 : 0x3f6b4f);
  const matCut = paint(CUT, { roughness: 0.6 });
  const [pu, pw] = [K.PIN_U, K.PIN_W];

  // ── 자루·머리 ──
  grp.add(named(mesh(boxGeo(-0.71, -0.4, 0.76, 0.96, -0.1, 0.1), matGray), 'shank'));
  // 핀 받침 모양: 상자 u −0.12~0.06 · w 0.14~0.34 + 핀 둘레 r .10 반원, 핀 구멍 r .03
  const lugShape = (): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(-0.12, pw - 0.1);
    s.lineTo(pu, pw - 0.1);
    s.absarc(pu, pw, 0.1, -Math.PI / 2, Math.PI / 2, false);
    s.lineTo(-0.12, pw + 0.1);
    s.closePath();
    s.holes.push(circlePath(pu, pw, 0.032)); // 핀 r .03 보다 조금 크게(나눈 다각형이 핀과 겹치지 않게)
    return s;
  };
  grp.add(named(mesh(merge([boxGeo(-0.4, 0, 0.7, 0.73, -0.32, 0.29), prism(lugShape(), 0.7, 0.74)]), matGray), 'headBottom'));
  const topShape = shapeFrom(rectPts(-0.4, 0, -0.32, 0.29));
  topShape.holes.push(rectPath(-0.155, -0.03, -0.105, 0.07));
  const headTop = named(mesh(merge([prism(topShape, 0.99, 1.02, 4), prism(lugShape(), 0.98, 1.02)]), matGray), 'headTop');
  grp.add(headTop);
  // 벽(밑판·윗판 사이 y 0.73~0.99). 앞벽의 w −0.12~0 부분은 y 0.845 위에만(꼬리가 밑으로 지나감)
  grp.add(
    named(
      mesh(
        merge([
          boxGeo(-0.4, -0.37, 0.73, 0.99, -0.32, 0.32),
          boxGeo(-0.37, 0, 0.73, 0.99, -0.32, -0.29),
          boxGeo(-0.37, -0.12, 0.73, 0.99, 0.29, 0.32),
          boxGeo(-0.03, 0, 0.73, 0.99, -0.29, -0.12),
          boxGeo(-0.03, 0, 0.845, 0.99, -0.12, 0)
        ]),
        matGray
      ),
      'headWalls'
    )
  );
  grp.add(named(mesh(boxGeo(-0.15, -0.035, 0.73, 0.99, -0.14, -0.105), matGray), 'lockGuide'));
  grp.add(named(mesh(cylGeo('y', 0.03, 0.695, 1.025, pu, pw, 24), matSteel), 'knucklePin'));

  // ── 주먹 걸쇠(핀 둘레 φ) ──
  const knG = named(new THREE.Group(), 'knuckleG');
  knG.position.set(pu, 0, pw);
  grp.add(knG);
  {
    const ring = circleShape(0, 0, 0.08);
    ring.holes.push(circlePath(0, 0, 0.032));
    const nose: V2[] = [
      [0.15, -0.32],
      [0.3, -0.32],
      [0.34, -0.28],
      [0.34, -0.04],
      [0.15, -0.04]
    ];
    knG.add(named(mesh(merge([prism(ring, 0.745, 0.975, 40), boxGeo(-0.1, 0.15, 0.745, 0.975, -0.16, -0.04), prismPts(nose, 0.745, 0.975)]), matKn), 'knuckle'));
    knG.add(named(mesh(boxGeo(-0.3, -0.1, 0.745, 0.84, -0.17, -0.06), matKn), 'knuckleTail'));
  }

  // ── 잠금쇠(position.y = hb) ──
  const lockG = named(new THREE.Group(), 'lockG');
  grp.add(lockG);
  lockG.add(
    named(
      mesh(
        merge([
          boxGeo(-0.15, -0.035, 0.86, 1.11, -0.1, 0.065),
          boxGeo(-0.1125, -0.0725, 1.11, K.PIN_Y0 + 0.012, -0.0375, 0.0025),
          cylGeo('z', 0.012, -0.0575, 0.0225, -0.0925, K.PIN_Y0, 20)
        ]),
        matLock
      ),
      'lock'
    )
  );

  // ── 풀림 손잡이(축 z, rotation.z = ψ) ──
  const leverG = named(new THREE.Group(), 'leverG');
  leverG.position.set(K.LEVER_U, K.LEVER_Y, 0);
  grp.add(leverG);
  leverG.add(named(mesh(merge([cylGeo('z', 0.02, -0.06, 0.9, 0, 0, 20), boxGeo(0, K.HANDLE, -0.02, 0.02, 0.88, 0.92)]), matLever), 'leverRod'));
  {
    // 들개 팔: 양 끝이 둥근 판(축 구멍 r .02, 끝 핀 구멍 r .012), w −0.0375~0.0025
    const s = new THREE.Shape();
    s.absarc(K.ARM, 0, 0.025, -Math.PI / 2, Math.PI / 2, false);
    s.absarc(0, 0, 0.032, Math.PI / 2, Math.PI * 1.5, false);
    s.closePath();
    s.holes.push(circlePath(0, 0, 0.02), circlePath(K.ARM, 0, 0.0135));
    const g = extrude(s, 0.04, 0, 20);
    g.translate(0, 0, -0.0175);
    leverG.add(named(mesh(g, matLever), 'leverArm'));
  }
  leverG.add(named(mesh(cylGeo('z', 0.012, -0.0575, 0.0225, K.ARM, 0, 16), matSteel), 'armPin'));
  leverG.add(named(mesh(cylGeo('z', 0.03, 0.92, 1.04, K.HANDLE, 0, 20), matGrip), 'leverGrip'));
  // 받침 고리 둘(차 끝벽에 붙은 짧은 받침)
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const w of [0.3, 0.7]) {
      const r = new THREE.Shape();
      r.absarc(0, 0, 0.04, 0, Math.PI * 2, false);
      r.holes.push(circlePath(0, 0, 0.0225)); // 막대 r .02 가 도는 구멍
      const g = extrude(r, 0.04, 0, 24);
      g.translate(K.LEVER_U, K.LEVER_Y, w);
      parts.push(g);
      parts.push(boxGeo(-0.705, -0.685, K.LEVER_Y - 0.015, K.LEVER_Y + 0.015, w - 0.02, w + 0.02));
    }
    grp.add(named(mesh(merge(parts), matLever), 'leverBracket'));
  }

  // ── 긴 고리(팔 끝 핀에 늘 세로로 매달림). 판 둘이 줄기와 팔을 사이에 끼운다 ──
  const linkG = named(new THREE.Group(), 'liftLinkG');
  grp.add(linkG);
  {
    const yb = -(K.LINK + 0.012 + 0.01);
    const s = shapeFrom([
      [-0.04, yb],
      [0.04, yb],
      [0.04, 0.025],
      [-0.04, 0.025]
    ]);
    s.holes.push(rectPath(-0.02, 0.02, -(K.LINK + 0.012), -(K.LINK + 0.012) + 0.182), circlePath(0, 0, 0.0135));
    const plates: THREE.BufferGeometry[] = [];
    for (const zc of [-0.047, 0.012]) {
      const g = extrude(s, 0.015, 0, 16);
      g.translate(0, 0, zc);
      plates.push(g);
    }
    linkG.add(named(mesh(merge(plates), paint(0x9aa3ad, { metalness: 0.5, roughness: 0.35 })), 'liftLink'));
  }

  // ── 차 끝·바퀴 한 벌 ──
  grp.add(named(mesh(boxGeo(-1.15, -0.7, 0.66, 1.06, -0.75, 0.75), matCar), 'carEndBeam'));
  grp.add(named(mesh(boxGeo(-1.15, -0.7, 1.06, 1.85, -0.75, 0.75), matCar), 'carEndWall'));
  {
    // 차는 끝부분만 그렸다 — 잘린 뒷면(살구색)
    const pl = new THREE.PlaneGeometry(1.5, 1.19);
    pl.rotateY(-Math.PI / 2);
    pl.translate(-1.1505, 1.255, 0);
    const cut = named(mesh(pl, matCut), 'carCutFace');
    cut.castShadow = false;
    grp.add(cut);
  }
  const wheelG = named(new THREE.Group(), 'wheelsetG');
  wheelG.position.set(-0.925, 0.5, 0);
  grp.add(wheelG);
  {
    // 바퀴 판에 가볍게 하는 둥근 구멍 여섯(실제 바퀴에도 있는 모양) — 구멍이 돌아 바퀴가 구르는 것이 보인다
    const parts = [cylGeo('z', 0.05, -0.56, 0.56, 0, 0, 20)];
    for (const zc of [0.5, -0.5]) {
      const disc = circleShape(0, 0, 0.22);
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        disc.holes.push(circlePath(0.135 * Math.cos(a), 0.135 * Math.sin(a), 0.042));
      }
      const dg = extrude(disc, 0.06, 0, 48);
      dg.translate(0, 0, zc);
      parts.push(dg);
    }
    wheelG.add(named(mesh(merge(parts), matGray), 'wheels'));
  }
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const s of [1, -1]) {
      parts.push(cylGeo('z', 0.06, s > 0 ? 0.56 : -0.64, s > 0 ? 0.64 : -0.56, -0.925, 0.5, 24));
      parts.push(boxGeo(-1.025, -0.825, 0.56, 0.66, s > 0 ? 0.56 : -0.64, s > 0 ? 0.64 : -0.56));
    }
    grp.add(named(mesh(merge(parts), matGray), 'axleBoxes'));
  }

  // ── 지시선 자리 ──
  const tipKnNose = tipMesh(`tipKnNose${side}`, knG, 0.25, 0.975, -0.1);
  const tipKnArm = tipMesh(`tipKnArm${side}`, knG, 0.05, 0.975, -0.1);
  const tipKnNoseC = tipMesh(`tipKnNoseC${side}`, knG, 0.245, 0.975, -0.18);
  // 꼬리 윗면의 −w′ 모서리 쪽: 걸쇠가 열려 꼬리가 잠금쇠 밑에 들어가도 이 자리는 잠금쇠·걸쇠 고리 밖에 남아 보인다
  const tipTail = tipMesh(`tipTail${side}`, knG, -0.16, 0.84, -0.165);
  const tipLockStem = tipMesh(`tipLockStem${side}`, lockG, -0.0925, K.PIN_Y0 + 0.012, -0.0175);
  const tipLockTop = tipMesh(`tipLockTop${side}`, lockG, -0.125, 1.11, 0.035);
  const tipHeadTop = tipMesh(`tipHeadTop${side}`, grp, -0.25, 1.02, -0.2);
  const tipHeadSide = tipMesh(`tipHeadSide${side}`, grp, -0.27, 0.86, 0.321); // +w 옆벽 바깥면(앞에서 보임)
  const tipPin = tipMesh(`tipPin${side}`, grp, pu, 1.025, pw);
  const tipGrip = tipMesh(`tipGrip${side}`, leverG, K.HANDLE, 0.03, 0.98);
  const tipLink = tipMesh(`tipLink${side}`, linkG, 0.03, -0.1, 0.0196);
  const tipCar = tipMesh(`tipCar${side}`, grp, -0.75, 1.85, 0.5); // 끝벽 윗면의 앞 모서리 쪽(겉모습 구도에서 차 뒤쪽은 화면 밖)

  return { grp, headTop, knG, lockG, leverG, linkG, wheelG, tipKnNose, tipKnArm, tipKnNoseC, tipTail, tipLockStem, tipLockTop, tipHeadTop, tipHeadSide, tipPin, tipGrip, tipLink, tipCar };
}

interface TagDef {
  stages: number[];
  text: string;
  k: number;
  /** 부모 좌표의 자리. null 이면 숨김 */
  pos: () => [number, number, number] | null;
  tip: THREE.Object3D | null;
  parent: THREE.Object3D;
}

export default function buildD126(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.2));

  // ───────────── 레일·침목 ─────────────
  {
    const rails = [boxGeo(-2.15, 2.15, 0.22, 0.28, 0.465, 0.535), boxGeo(-2.15, 2.15, 0.22, 0.28, -0.535, -0.465)];
    g.add(named(mesh(merge(rails), paint(0x9aa3ad, { metalness: 0.5, roughness: 0.35 })), 'rails'));
    const ties: THREE.BufferGeometry[] = [];
    for (let k = 0; k <= 8; k++) {
      const x = -2 + 0.5 * k;
      ties.push(boxGeo(x - 0.07, x + 0.07, 0.18, 0.22, -0.7, 0.7));
    }
    g.add(named(mesh(merge(ties), paint(0x8a6a4a, { roughness: 0.8 })), 'ties'));
  }

  // A(고정)는 부품을 g 에 바로 옮겨 둔다(차·손잡이까지 담은 큰 묶음 상자가 이름표를 가린다고 잘못 잡히지 않게). 로컬 u 에 AX 를 더한다
  const A = buildCoupler('A');
  for (const ch of [...A.grp.children]) {
    ch.position.x += K.AX;
    g.add(ch);
  }
  const B = buildCoupler('B');
  B.grp.rotation.y = Math.PI;
  g.add(B.grp);
  // B 는 늘 닫혀 잠긴 채
  B.knG.rotation.y = 0;
  B.lockG.position.y = K.HB_DROP;
  B.leverG.rotation.z = K.PSI_DOWN;
  {
    const [u, y] = K.armEnd(K.PSI_DOWN);
    B.linkG.position.set(u, y, 0);
  }

  // B 와 함께 옮기되 돌리지 않는 그룹(화살표·이름표)
  const bFollow = named(new THREE.Group(), 'bFollow');
  g.add(bFollow);
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);

  // ───────────── 화살표 ─────────────
  // 기관차의 힘: 짙은 초록 차·짙은 회색 머리 위에서 잘 보이게 흰색(설계표의 짙은 회색은 차 위에서 대비가 약했다)
  const DARK = 0xffffff;
  const pushArrow = makeArrow('locoPush', DARK, 0.29);
  // 차 옆면(앞에서 보이는 면) 바로 앞, 차 몸 한가운데 높이에 그린다(차 끝벽 뒤쪽은 겉모습 구도에서 화면 끝에 걸렸다)
  pushArrow.grp.position.set(1.0, 1.45, 0.77);
  pushArrow.grp.rotation.y = Math.PI;
  const pullArrow = makeArrow('locoPull', DARK, 0.29);
  pullArrow.grp.position.set(0.71, 1.45, 0.77);
  // 두 코의 물림 단계는 가까이 보므로 끄는 힘을 B 자루 위에 한 번 더 그린다
  const pullArrow2 = makeArrow('locoPullNear', DARK, 0.25);
  pullArrow2.grp.position.set(0.43, 1.06, 0);
  bFollow.add(pushArrow.grp, pullArrow.grp, pullArrow2.grp);
  const handArrow = makeArrow('handLift', 0x7a4fd0, 0.25);
  handArrow.grp.rotation.z = Math.PI / 2;
  g.add(handArrow.grp);
  const blockArrow = makeArrow('lockBlocksTail', 0xe03a2e, 0.12);
  blockArrow.grp.position.set(K.AX - 0.09, 0.79, 0.065);
  blockArrow.grp.rotation.y = -Math.PI / 2; // +w 쪽(잠금쇠가 꼬리를 되미는 쪽)
  g.add(blockArrow.grp);
  const weightArrow = makeArrow('lockWeight', 0x8a96a0, 0.16);
  weightArrow.grp.position.set(-0.0925, 1.08, 0.075); // 잠금쇠의 +w 옆면(앞에서 보이는 면) 바로 앞, 윗면 아래에서 아래로
  weightArrow.grp.rotation.z = -Math.PI / 2;
  A.lockG.add(weightArrow.grp);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1;
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 시각으로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let manual = false;
  const ctl = { approach: 0, lift: 0 };
  const man: K.Man = { G: K.G_FAR, phi: K.PHI_OPEN, psi: K.PSI_DOWN, hb: K.HB_REST, vG: 0, vPsi: 0, vHb: 0 };
  interface Leg {
    id: string;
    g: number;
    psi: number;
  }
  let legs: Leg[] = [];
  let goal = { g: K.G_FAR, psi: K.PSI_DOWN };
  // 자동으로 돌아갈 때: 조작 자세에서 가장 비슷한 자동 시각의 자세로 BLEND 초 동안 잇는다
  const BLEND = 0.5;
  let blend: { p: K.Pose; t0: number } | null = null;
  let pendTouch = false;
  let pendLand = false;

  interface Cur extends K.Pose {
    push: boolean;
    pull: boolean;
    hand: boolean;
    blocked: boolean;
    /** 조작에서 잠겨 끌어도 떨어지지 않는 중 */
    stuck: boolean;
  }
  const cur: Cur = { ...K.autoAt(0), stuck: false };

  const compute = (): void => {
    if (manual) {
      const locked = K.isLocked(man);
      const stuck = locked && goal.g > man.G + 1e-6 && man.G >= K.G_CLOSE - 1e-6;
      cur.G = man.G;
      cur.phi = man.phi;
      cur.psi = man.psi;
      cur.hb = man.hb;
      cur.push = man.vG < -0.01;
      cur.pull = (man.vG > 0.01 && man.phi < K.PHI_OUT) || stuck;
      cur.hand = ctl.lift >= 0.5 || man.psi > K.PSI_DOWN + 0.3 * DEG;
      cur.blocked = stuck;
      cur.stuck = stuck;
      return;
    }
    const a = K.autoAt(tm);
    Object.assign(cur, a, { stuck: false });
    if (blend !== null) {
      const e = K.S((tm - blend.t0) / BLEND);
      if (e >= 1 || tm < blend.t0) blend = null;
      else {
        cur.G = blend.p.G + (a.G - blend.p.G) * e;
        cur.phi = blend.p.phi + (a.phi - blend.p.phi) * e;
        cur.psi = blend.p.psi + (a.psi - blend.p.psi) * e;
        cur.hb = blend.p.hb + (a.hb - blend.p.hb) * e;
      }
    }
  };

  // ───────────── 이름표 ─────────────
  const gripPos = (): [number, number] => [K.LEVER_U + K.HANDLE * Math.cos(cur.psi), K.LEVER_Y + K.HANDLE * Math.sin(cur.psi)];
  const TAGS: TagDef[] = [
    { stages: [0], text: '주먹 걸쇠', k: 0.62, pos: () => [-0.3, 1.22, 0.9], tip: A.tipKnNose, parent: tagRoot },
    { stages: [0], text: '연결기 머리', k: 0.62, pos: () => [0.08, 0.55, 1.1], tip: A.tipHeadSide, parent: tagRoot },
    { stages: [0], text: '풀림 손잡이', k: 0.62, pos: () => [-0.5, 0.6, 1.25], tip: A.tipGrip, parent: tagRoot },
    { stages: [0], text: '잠금쇠', k: 0.6, pos: () => [-0.3, 1.78, 0.15], tip: A.tipLockStem, parent: tagRoot },
    { stages: [0], text: '다가오는 차', k: 0.62, pos: () => [0.32, 2.3, 0.8], tip: B.tipCar, parent: bFollow },
    { stages: [0], text: '고정된 차', k: 0.62, pos: () => [-0.48, 2.2, 0.35], tip: A.tipCar, parent: tagRoot },
    { stages: [0], text: '기관차가 미는 힘', k: 0.52, pos: () => (cur.push ? [0.66, 1.68, 0.77] : null), tip: null, parent: bFollow },
    { stages: [0, 2], text: '끄는 힘', k: 0.52, pos: () => (cur.pull ? (stage === 0 ? [0.66, 1.68, 0.77] : [0.56, 1.12, 0.2]) : null), tip: null, parent: bFollow },
    {
      stages: [0],
      text: '손으로 올리는 힘',
      k: 0.52,
      pos: () => {
        if (!cur.hand) return null;
        const [u, y] = gripPos();
        return [u + K.AX + 0.22, y + 0.2, 0.98];
      },
      tip: null,
      parent: tagRoot
    },
    { stages: [1], text: '주먹 걸쇠', k: 0.55, pos: () => [0.4, 1.2, 0.5], tip: A.tipKnArm, parent: tagRoot },
    { stages: [1, 2], text: '걸쇠 꼬리', k: 0.52, pos: () => (stage === 1 ? [-0.55, 1.1, 0.55] : [-0.4, 1.15, 0.45]), tip: A.tipTail, parent: tagRoot },
    { stages: [1, 2], text: '잠금쇠', k: 0.52, pos: () => (stage === 1 ? [-0.45, 1.4, -0.35] : [-0.45, 1.2, -0.3]), tip: A.tipLockTop, parent: tagRoot },
    { stages: [1], text: '걸쇠 핀', k: 0.5, pos: () => [0.2, 0.62, 0.62], tip: A.tipPin, parent: tagRoot },
    { stages: [1], text: '들어 올리는 긴 고리', k: 0.5, pos: () => [-0.75, 1.55, -0.3], tip: A.tipLink, parent: tagRoot },
    { stages: [1], text: '무게', k: 0.46, pos: () => [K.AX - 0.0925 - 0.16, 1.11 + cur.hb - 0.1, 0.12], tip: null, parent: tagRoot },
    { stages: [2], text: '왼쪽 걸쇠의 코', k: 0.48, pos: () => [0.3, 1.2, 0.45], tip: A.tipKnNoseC, parent: tagRoot },
    { stages: [2], text: '오른쪽 걸쇠의 코', k: 0.48, pos: () => [-0.1, 1.2, -0.45], tip: B.tipKnNoseC, parent: tagRoot },
    { stages: [2], text: '잠금쇠가 꼬리를 막음', k: 0.44, pos: () => (cur.blocked ? [K.AX - 0.5, 0.95, 0.1] : null), tip: null, parent: tagRoot }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stages.join('')}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    w.add(def.tip === null ? leaderTo(t, w) : leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    def.parent.add(w);
    wraps.push({ w, def });
  }

  const apply = (): void => {
    compute();
    const { G, phi, psi, hb } = cur;
    A.knG.rotation.y = -phi;
    A.lockG.position.y = hb;
    A.leverG.rotation.z = psi;
    const [eu, ey] = K.armEnd(psi);
    A.linkG.position.set(eu + K.AX, ey, 0);
    const bx = K.AX + G;
    B.grp.position.set(bx, 0, 0);
    bFollow.position.set(bx, 0, 0);
    // 구름: 세계에서 rotation.z = −(G − 1.20)/0.22. B 는 y 둘레로 π 돌렸으므로 로컬 z 가 세계 −z 라 부호를 바꾼다
    B.wheelG.rotation.z = (G - K.G_FAR) / 0.22;

    // 이 단계에서는 두 머리의 윗판·위 받침을 숨겨 속을 보인다
    A.headTop.visible = stage === 0;
    B.headTop.visible = stage === 0;

    pushArrow.grp.visible = stage === 0 && cur.push;
    pullArrow.grp.visible = stage === 0 && cur.pull;
    pullArrow2.grp.visible = stage === 2 && cur.pull;
    handArrow.grp.visible = stage === 0 && cur.hand;
    if (handArrow.grp.visible) {
      const [u, y] = gripPos();
      handArrow.grp.position.set(u + K.AX, y + 0.04, 0.98);
    }
    blockArrow.grp.visible = stage === 2 && cur.blocked;
    weightArrow.grp.visible = stage === 1;

    for (const { w, def } of wraps) {
      let vis = def.stages.includes(stage);
      if (vis) {
        const pp = def.pos();
        if (pp === null) vis = false;
        else w.position.set(pp[0], pp[1], pp[2]);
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
  const enterManual = (): void => {
    if (manual) return;
    compute();
    const a1 = K.autoAt(tm + 0.01);
    const moving = !stopped() && blend === null;
    man.G = cur.G;
    man.phi = cur.phi;
    man.psi = cur.psi;
    man.hb = cur.hb;
    man.vG = moving ? (a1.G - cur.G) / 0.01 : 0;
    man.vPsi = moving ? (a1.psi - cur.psi) / 0.01 : 0;
    man.vHb = 0;
    manual = true;
    blend = null;
    legs = [];
  };
  const settleAll = (): void => {
    for (const l of legs) K.settleMan(man, l.g, l.psi);
    legs = [];
    K.settleMan(man, goal.g, goal.psi);
  };

  const setControl = (id: string, v: number): void => {
    if (id === 'approach') ctl.approach = K.clamp(v, 0, 100);
    else if (id === 'lift') ctl.lift = v >= 0.5 ? 1 : 0;
    else return;
    enterManual();
    goal = { g: K.gOfApproach(ctl.approach), psi: K.psiOfLift(ctl.lift) };
    if (stopped()) {
      pendTouch = false;
      pendLand = false;
      settleAll();
    } else {
      const last = legs[legs.length - 1];
      if (last !== undefined && last.id === id) {
        last.g = goal.g;
        last.psi = goal.psi;
      } else legs.push({ id, g: goal.g, psi: goal.psi });
    }
    apply();
  };

  const resetControls = (): void => {
    if (!manual) return;
    const p: K.Pose = { G: man.G, phi: man.phi, psi: man.psi, hb: man.hb };
    const t = K.matchAuto(p);
    tm = Math.floor(tm / K.PERIOD) * K.PERIOD + t;
    manual = false;
    legs = [];
    ctl.approach = 0;
    ctl.lift = 0;
    pendTouch = false;
    pendLand = false;
    blend = stopped() ? null : { p, t0: tm };
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '두 머리 앞면 사이', value: `${cur.G.toFixed(2)}(모형 단위)` });
    const deg = Math.round(cur.phi / DEG);
    out.push({ label: '주먹 걸쇠', value: deg === 0 ? '닫힘' : `${deg}° 열림` });
    const hl = K.hbLever(cur.psi);
    let lockTxt = '꼬리 위에 얹힘';
    if (hl > K.HB_DROP + 0.005 && hl >= cur.hb - 1e-4) lockTxt = '손잡이가 들어 올림';
    else if (cur.hb < K.HB_BLOCK) lockTxt = cur.hb > K.HB_DROP + 0.002 ? '떨어지는 중' : '떨어져 꼬리를 막음(잠김)';
    out.push({ label: '잠금쇠', value: lockTxt });
    // 중간 각에서는 「움직이는 중」(손잡이가 반쯤 올라 잠금쇠를 이미 들고 있는데 「내림」으로 보이지 않게)
    const lev = cur.psi >= K.PSI_UP - 0.2 * DEG ? '올림' : cur.psi <= K.PSI_DOWN + 0.2 * DEG ? '내림' : '움직이는 중';
    out.push({ label: '풀림 손잡이', value: lev });
    if (cur.blocked) out.push({ label: '차', value: '잠겨서 떨어지지 않아요' });
    const principle = [
      '상대 연결기가 열린 걸쇠를 밀어 닫아요. 닫히면 잠금쇠가 떨어져 다시 열리지 않아요.',
      '걸쇠가 열려 있을 때는 꼬리가 잠금쇠를 받쳐요. 다 닫히면 꼬리가 비켜나 잠금쇠가 무게로 떨어지고, 꼬리 옆을 막아요.',
      '끌면 두 코의 안쪽 면이 서로 당겨요. 잠금쇠가 꼬리를 막아 걸쇠가 돌지 못하므로 빠지지 않아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    const arrows = [
      '흰 화살표 = 기관차가 오른쪽 차를 미는 힘·끄는 힘, 보라 = 손이 손잡이를 올리는 힘. 주황 = 왼쪽(고정된 차) 주먹 걸쇠, 파랑 = 오른쪽 차의 주먹 걸쇠(같은 꼴, 구별하려고 색만 다르게), 노랑 = 잠금쇠',
      '회색 화살표 = 잠금쇠의 무게. 주황 = 왼쪽 주먹 걸쇠와 꼬리, 파랑 = 오른쪽 주먹 걸쇠, 노랑 = 잠금쇠',
      '빨강 화살표 = 끌 때 잠금쇠가 꼬리를 되미는 힘(걸쇠가 열리지 못함), 흰 화살표 = 끄는 힘. 주황 = 왼쪽 걸쇠, 파랑 = 오른쪽 걸쇠(같은 꼴, 색만 다르게)'
    ];
    out.push({ label: '화살표와 색', value: arrows[stage]! });
    out.push({ label: '메모', value: '차는 끝부분·바퀴 한 벌만 그렸고 연결기를 차보다 약 3배 크게 그렸어요. 완충 장치·공기 호스·연결기 받침은 뺐어요. 다가가는 빠르기는 아주 느리게, 틈(헐거움)은 보이게 크게 그렸어요.' });
    out.push({
      label: '메모',
      value: '오른쪽 연결기는 닫혀 잠긴 채로 두었어요. 실제로는 어느 쪽 걸쇠든 열 수 있어요. 손잡이를 끝까지 들면 걸쇠를 열어 주는 부품(걸쇠 던짐쇠)은 그리지 않았어요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '겉에서는 잠금쇠의 윗부분만 보여요. 꼬리와 잠금쇠는 「꼬리와 잠금쇠」 단계에서 보세요. 실제 철도에서 차 사이에 들어가면 안 돼요.'
          : '속이 보이게 두 연결기 머리의 윗판과 위 받침을 치웠어요(「다가가서 잠김」 단계에는 있어요). 걸쇠가 열려 있을 때는 꼬리 대부분이 잠금쇠 바로 밑에 들어가 가려져요. 실제 철도에서 차 사이에 들어가면 안 돼요.'
    });
    return out;
  };

  const snd = (t0: number, t1: number, d: number): void => {
    if (pendTouch) mdPluck(140, 0.5);
    if (pendLand) mdPluck(520, 0.35);
    pendTouch = false;
    pendLand = false;
    if (manual || blend !== null || d <= 0 || d >= 0.5) return;
    const a = K.wrapT(t0);
    const b = K.wrapT(t1);
    const crossed = (x: number): boolean => (a <= b ? a < x && x <= b : a < x || x <= b);
    if (crossed(K.T_TOUCH)) mdPluck(140, 0.5);
    if (crossed(K.T_LAND)) mdPluck(520, 0.35);
  };

  return {
    group: g,
    stages: [
      {
        id: 'look',
        label: '다가가서 잠김',
        hint: '오른쪽 차가 다가오면 왼쪽의 열린 걸쇠가 밀려 닫혀요. 손잡이를 올려야 떨어져요.',
        view: { pos: [0.52, 2.75, 3.2], target: [0.52, 1.0, 0.05] }
      },
      {
        id: 'inside',
        label: '꼬리와 잠금쇠',
        hint: '걸쇠가 닫히면 꼬리가 비켜나고, 노란 잠금쇠가 무게로 떨어져 꼬리를 막아요.',
        view: { pos: [0.5, 2.85, 2.25], target: [-0.1, 0.9, 0.0] }
      },
      {
        id: 'hook',
        label: '두 코의 물림',
        hint: '두 걸쇠의 코가 서로 뒤에 걸려요. 끌면 코의 안쪽 면끼리 힘을 주고받아요.',
        view: { pos: [0.05, 3.05, 0.55], target: [0, 0.86, 0.02] }
      }
    ],
    setStage,
    hasSound: true,
    controls: [
      { id: 'approach', label: '다가가기 (오른쪽 차)', min: 0, max: 100, step: 5, value: 0, unit: '%' },
      { id: 'lift', label: '손잡이 올리기 (잠금쇠를 듦)', min: 0, max: 1, step: 1, value: 0 }
    ],
    presets: [
      { label: '떨어짐', values: { approach: 0, lift: 0 } },
      { label: '맞닿음', values: { approach: 100, lift: 0 } },
      { label: '손잡이 올림', values: { approach: 100, lift: 1 } }
    ],
    setControl,
    resetControls,
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      const t0 = tm;
      tm += d;
      if (manual && d > 0) {
        const leg = legs[0];
        const tg = leg ?? { g: goal.g, psi: goal.psi };
        const ev = K.stepMan(man, tg.g, tg.psi, d);
        if (ev.touch) pendTouch = true;
        if (ev.land) pendLand = true;
        if (leg !== undefined && K.reached(man, leg.g, leg.psi)) legs.shift();
      }
      apply();
      snd(t0, tm, d);
    },
    view: { pos: [0.52, 2.75, 3.2], target: [0.52, 1.0, 0.05] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
