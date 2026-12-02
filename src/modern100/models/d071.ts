// 071 타워 크레인의 균형 — 긴 팔의 짐과 짧은 팔의 균형추가 만드는 돌림힘을 비교하고(기둥과 기초가 남은 차이를 버틴다),
// 짐 줄을 수레에 지나게 하면 수레가 움직여도 갈고리 높이가 그대로임을 보인다. 설계표 docs/modern100-sheets/071.md · 식은 kit/k071.ts.
// 좌표: 돌림축은 세계 x −1.0, z 0. head 그룹의 로컬 +x 가 긴 팔, y 가 위(y 는 옮기지 않고 rotation.y = φ). 모형 1 단위 = 20 m. 시각 t 만의 닫힌 식(T = 15 초).
// 크기: 어떤 제품의 치수가 아닌 설명 모형. 기둥·줄·바퀴를 굵게 키웠다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, tubeProfile, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k071';

const DEG = K.DEG;
const PI = Math.PI;
const AX = K.AXIS_X;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const Y_AXIS = v3(0, 1, 0);
type P3 = [number, number, number];

/** 부품 면 위의 보이지 않는 작은 삼각형(지시선이 닿는 자리) */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

/** 두 점 사이의 가는 막대(양 끝을 ext 만큼 더 늘려 이어지는 부품에 물린다) */
function barGeo(a: P3, b: P3, r: number, segs = 6, ext = 0.002): THREE.BufferGeometry {
  const d = v3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const L = d.length();
  const g = new THREE.CylinderGeometry(r, r, L + 2 * ext, segs);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y_AXIS, d.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return g;
}

/** 줄 바퀴(축 z, 줄 중심 반지름 rc, 폭 2hw, 홈 바닥 rc−d, 턱 rc+d, 홈 폭 2gw) */
function wheelGeo(rc: number, hw: number, d: number, gw: number): THREE.BufferGeometry {
  const prof: V2[] = [
    [0, -hw],
    [rc + d, -hw],
    [rc + d, -gw],
    [rc - d, -gw],
    [rc - d, gw],
    [rc + d, gw],
    [rc + d, hw],
    [0, hw]
  ];
  const g = lathe(prof, 40);
  g.rotateX(PI / 2);
  return g;
}

/** 점선(세계 x 방향): x0 ~ x1, y, z */
function dashGeo(x0: number, x1: number, y: number, z: number, dash: number, gap: number, w: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let x = x0; x < x1 - 1e-9; x += dash + gap) parts.push(boxGeo(x, Math.min(x + dash, x1), y - w / 2, y + w / 2, z - w / 2, z + w / 2));
  return merge(parts);
}

/** 납작한 둥근 화살표(x–y 면, 중심 반지름 0.22). dir −1 = 시계 방향, +1 = 반시계 방향 */
function curvedArrowGeo(dir: 1 | -1): THREE.BufferGeometry {
  const R = 0.22;
  const hw = 0.016;
  const sweep = 240 * DEG;
  const headSweep = 38 * DEG;
  const a0 = (dir === -1 ? 150 : 30) * DEG;
  const outer: V2[] = [];
  const inner: V2[] = [];
  const n = 24;
  const tail = sweep - headSweep;
  for (let i = 0; i <= n; i++) {
    const a = a0 + dir * tail * (i / n);
    outer.push([(R + hw) * Math.cos(a), (R + hw) * Math.sin(a)]);
    inner.push([(R - hw) * Math.cos(a), (R - hw) * Math.sin(a)]);
  }
  const ab = a0 + dir * tail;
  const ae = a0 + dir * sweep;
  const s = new THREE.Shape();
  s.moveTo(outer[0]![0], outer[0]![1]);
  for (const p of outer) s.lineTo(p[0], p[1]);
  s.lineTo((R + 0.055) * Math.cos(ab), (R + 0.055) * Math.sin(ab));
  s.lineTo(R * Math.cos(ae), R * Math.sin(ae));
  s.lineTo((R - 0.055) * Math.cos(ab), (R - 0.055) * Math.sin(ab));
  for (let i = inner.length - 1; i >= 0; i--) s.lineTo(inner[i]![0], inner[i]![1]);
  s.closePath();
  return extrude(s, 0.02, 0, 12);
}

export default function buildD071(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 4.0));

  // ───────────── 재질 ─────────────
  const mFound = paint(0x92a1a8, { roughness: 0.6, metalness: 0 });
  const mMast = paint(0xe0a727);
  const mRingLow = steel();
  const mBlue = paint(0x4f7893);
  const mSlew = paint(0x647987);
  const mJib = paint(0xe6b132);
  const mCounter = paint(0xd49c2c);
  const mWeight = paint(0x687783, { roughness: 0.8, metalness: 0 });
  const mTie = paint(0x3d4349);
  const mCab = paint(0xeaf0f1);
  const mWindow = paint(0x4aa3df, { roughness: 0.2 });
  const mWinch = paint(0x397da4);
  const mTrolley = paint(0x285b85);
  const mWheel = paint(0x8c9ba5, { metalness: 0.3 });
  const mMark = paint(0xf6f6f6, { roughness: 0.5, metalness: 0 });
  const mSteel = steel();
  const mRope = paint(0xb58a38, { roughness: 0.7, metalness: 0 });
  const mDrive = paint(0x14b8b0, { roughness: 0.6, metalness: 0 });
  const mBox = paint(0x4f7893, { roughness: 0.6, metalness: 0 });
  const mSling = paint(0xe6b132, { roughness: 0.6, metalness: 0 });
  const mPad = paint(0xd8c690, { roughness: 0.8, metalness: 0 });
  const mBoardWhite = paint(0xf2f5f6, { roughness: 0.8, metalness: 0 });
  const mPost = paint(0x5a6770, { roughness: 0.7, metalness: 0 });
  const mBack = paint(0x2f7fd8, { roughness: 0.6, metalness: 0 });
  const mFront = paint(0xf08c1e, { roughness: 0.6, metalness: 0 });
  const mHold = paint(0x2fae5a, { roughness: 0.6, metalness: 0 });
  const mFill = paint(0xc8ead1, { roughness: 0.9, metalness: 0 });
  const mCurve = paint(0x2fae5a, { roughness: 0.6, metalness: 0 });
  const mAxis = paint(0x3d4a52, { roughness: 0.7, metalness: 0 });
  const mReach = paint(0xf08c1e, { roughness: 0.6, metalness: 0 });
  const mDot = new THREE.MeshStandardMaterial({ color: 0xf08c1e, emissive: 0xf08c1e, emissiveIntensity: 0.5, roughness: 0.4, metalness: 0 });
  const mLamp = new THREE.MeshStandardMaterial({ color: 0x2fae5a, emissive: 0x2fae5a, emissiveIntensity: 0.6, roughness: 0.4, metalness: 0 });
  const mLine = glow(0x57c7ff, 0.8);

  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };

  // ───────────── 고정 부분(기초·기둥·아래 고리) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  fixedG.position.set(AX, 0, 0);
  g.add(fixedG);
  const foundation = add(fixedG, boxGeo(-0.42, 0.42, 0.18, 0.34, -0.42, 0.42), mFound, 'foundation');
  // 기둥: 다리 넷 + 층 높이의 네모 가로대 + 엇갈린 빗대
  const ys: number[] = [];
  for (let k = 0; k <= 6; k++) ys.push(0.34 + 0.31 * k);
  const mastParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mastParts.push(cylGeo('y', 0.018, 0.338, 2.195, sx * 0.13, sz * 0.13, 12));
  for (let k = 0; k < 6; k++) {
    const y = ys[k]!;
    for (const s of [-1, 1]) {
      mastParts.push(boxGeo(-0.13, 0.13, y - 0.01, y + 0.01, s * 0.13 - 0.01, s * 0.13 + 0.01));
      mastParts.push(boxGeo(s * 0.13 - 0.01, s * 0.13 + 0.01, y - 0.01, y + 0.01, -0.13, 0.13));
    }
  }
  for (let k = 0; k < 6; k++) {
    const y0 = ys[k]!;
    const y1 = ys[k + 1]!;
    for (let f = 0; f < 4; f++) {
      const up = (k + f) % 2 === 0;
      const a0 = up ? -0.13 : 0.13;
      const a1 = -a0;
      if (f < 2) {
        const z = f === 0 ? 0.13 : -0.13;
        mastParts.push(barGeo([a0, y0, z], [a1, y1, z], 0.01));
      } else {
        const x = f === 2 ? 0.13 : -0.13;
        mastParts.push(barGeo([x, y0, a0], [x, y1, a1], 0.01));
      }
    }
  }
  const mast = add(fixedG, merge(mastParts), mMast, 'mast');
  // 고정 아래 고리와 기둥을 잇는 작은 네모판
  const lowerRingGeo = merge([lathe(tubeProfile(0.09, 0.2, 2.2, 2.25, 0.003), 72), boxGeo(-0.15, 0.15, 2.19, 2.2, -0.15, 0.15)]);
  const lowerRing = add(fixedG, lowerRingGeo, mRingLow, 'lowerSlewRing');

  // ───────────── 머리(도는 부분) ─────────────
  const head = named(new THREE.Group(), 'head');
  head.position.set(AX, 0, 0);
  g.add(head);
  add(head, lathe(tubeProfile(0.09, 0.2, 2.25, 2.3, 0.003), 72), mBlue, 'upperSlewRing');
  add(head, boxGeo(-0.17, 0.17, 2.3, 2.42, -0.17, 0.17), mBlue, 'headBase');
  // 돌림 모터와 구동 바퀴(고정 아래 고리의 바깥에 닿는다)
  add(head, merge([cylGeo('y', 0.045, 2.3, 2.43, -0.23, 0, 28), boxGeo(-0.28, -0.15, 2.36, 2.42, -0.06, 0.06)]), mSlew, 'slewMotor');
  const slewWheel = named(new THREE.Group(), 'slewWheel');
  slewWheel.position.set(-0.23, 0, 0);
  head.add(slewWheel);
  {
    const parts: THREE.BufferGeometry[] = [cylGeo('y', 0.03, 2.2, 2.25, 0, 0, 24), cylGeo('y', 0.01, 2.249, 2.301, 0, 0, 10)];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 2 * PI;
      const rib = boxGeo(0.028, 0.034, 2.2, 2.25, -0.004, 0.004);
      rib.rotateY(a);
      parts.push(rib);
    }
    add(slewWheel, merge(parts), mSlew, 'slewDriveWheel');
  }

  // 긴 팔
  const jibParts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    jibParts.push(boxGeo(0.166, 2.9, 2.34, 2.38, s > 0 ? 0.095 : -0.125, s > 0 ? 0.125 : -0.095));
    jibParts.push(boxGeo(0.28, 2.9, 2.34, 2.355, s > 0 ? 0.123 : -0.165, s > 0 ? 0.165 : -0.123));
  }
  jibParts.push(boxGeo(0.166, 0.19, 2.34, 2.38, -0.125, 0.125), boxGeo(2.876, 2.9, 2.34, 2.38, -0.125, 0.125));
  jibParts.push(cylGeo('x', 0.016, 0.5, 2.9, 2.58, 0, 12));
  {
    const topX = [0.5, 1.1, 1.7, 2.3, 2.9];
    const lowX = [0.8, 1.4, 2.0, 2.6];
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        jibParts.push(barGeo([topX[k]!, 2.58, 0], [lowX[k]!, 2.36, s * 0.11], 0.01));
        jibParts.push(barGeo([lowX[k]!, 2.36, s * 0.11], [topX[k + 1]!, 2.58, 0], 0.01));
      }
    }
  }
  const longJib = add(head, merge(jibParts), mJib, 'longJib');
  // 짐 줄의 고정 끝 E: 긴 팔 끝의 걸이판과 핀
  const hanger = add(
    head,
    merge([boxGeo(2.775, 2.845, 2.34, 2.38, -0.125, 0.125), boxGeo(2.775, 2.845, 2.25, 2.342, -0.022, 0.022), cylGeo('z', 0.012, -0.03, 0.03, K.XE, K.YE, 16)]),
    mJib,
    'ropeAnchor'
  );

  // 짧은 팔(균형추가 걸림)
  const cjParts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) cjParts.push(boxGeo(-0.95, -0.166, 2.34, 2.4, s > 0 ? 0.11 : -0.14, s > 0 ? 0.14 : -0.11));
  cjParts.push(boxGeo(-0.95, -0.93, 2.34, 2.4, -0.14, 0.14), boxGeo(-0.49, -0.47, 2.34, 2.4, -0.14, 0.14));
  cjParts.push(barGeo([-0.94, 2.404, -0.125], [-0.48, 2.404, 0.125], 0.006, 5), barGeo([-0.94, 2.404, 0.125], [-0.48, 2.404, -0.125], 0.006, 5));
  add(head, merge(cjParts), mCounter, 'counterJib');
  // 균형추 둘과 걸이 네 개
  const cwBodies: THREE.BufferGeometry[] = [boxGeo(-0.94, -0.81, 2.02, 2.3, -0.122, 0.122), boxGeo(-0.79, -0.66, 2.02, 2.3, -0.122, 0.122)];
  for (const cx of [-0.875, -0.725]) for (const s of [-1, 1]) cwBodies.push(cylGeo('y', 0.012, 2.299, 2.342, cx, s * 0.116, 10));
  const counterweights = add(head, merge(cwBodies), mWeight, 'counterweights');

  // 머리 위 탑과 팔 버팀줄
  const towerParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) towerParts.push(barGeo([sx * 0.15, 2.42, sz * 0.12], [0, 3.05, sz * 0.03], 0.015, 8));
  towerParts.push(cylGeo('z', 0.022, -0.052, 0.052, 0, 3.05, 12));
  add(head, merge(towerParts), mMast, 'headTower');
  const tieParts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    tieParts.push(barGeo([0, 3.04, s * 0.03], [1.3, 2.58, 0], 0.008, 6, 0.004));
    tieParts.push(barGeo([0, 3.04, s * 0.03], [2.3, 2.58, 0], 0.008, 6, 0.004));
    tieParts.push(barGeo([0, 3.04, s * 0.03], [-0.85, 2.4, s * 0.12], 0.008, 6, 0.004));
  }
  add(head, merge(tieParts), mTie, 'jibTies');

  // 운전실(머리 밑판에 붙음)
  add(head, boxGeo(-0.05, 0.22, 2.3, 2.56, 0.166, 0.4), mCab, 'operatorCab');
  add(head, merge([boxGeo(-0.02, 0.19, 2.4, 2.52, 0.4, 0.404), boxGeo(0.22, 0.224, 2.4, 2.52, 0.21, 0.37), boxGeo(-0.054, -0.05, 2.4, 2.52, 0.21, 0.37)]), mWindow, 'cabWindows');

  // 줄 감는 통(짧은 팔에 두 옆 고리판으로 받침)
  const ringShape = (): THREE.Shape => {
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.1, 0, 2 * PI, false);
    s.holes.push(circlePath(0, 0, 0.072));
    return s;
  };
  const winchFrame = merge([
    boxGeo(-0.54, -0.36, 2.398, 2.43, -0.125, 0.125),
    extrude(ringShape(), 0.023, 0, 32).translate(K.WINCH[0], K.WINCH[1], 0.0915),
    extrude(ringShape(), 0.023, 0, 32).translate(K.WINCH[0], K.WINCH[1], -0.0915)
  ]);
  const winchFrameMesh = add(head, winchFrame, mTrolley, 'winchFrame');
  const winch = named(new THREE.Group(), 'hoistWinch');
  winch.position.set(K.WINCH[0], K.WINCH[1], 0);
  head.add(winch);
  add(winch, merge([cylGeo('z', K.WINCH_R, -0.08, 0.08, 0, 0, 40), cylGeo('z', 0.015, -0.105, 0.105, 0, 0, 14)]), mWinch, 'winchDrum');
  {
    const st = named(mesh(boxGeo(0.02, 0.066, -0.005, 0.005, 0.0795, 0.0815), mMark), 'winchMark');
    st.castShadow = false;
    winch.add(st);
  }

  // ───────────── 줄 바퀴(고정 둘: Ha 위, Hb 아래) ─────────────
  const makeWheel = (name: string, rc: number, hw: number, d: number, gw: number, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Group => {
    const grp = named(new THREE.Group(), name);
    grp.position.set(x, y, z);
    add(grp, wheelGeo(rc, hw, d, gw), mWheel, `${name}Body`);
    const st = named(mesh(boxGeo(rc * 0.25, rc - d - 0.003, -rc * 0.07, rc * 0.07, hw - 0.0005, hw + 0.0015), mMark), `${name}Mark`);
    st.castShadow = false;
    grp.add(st);
    parent.add(grp);
    return grp;
  };
  const wHa = makeWheel('rootWheelHa', 0.06, 0.015, 0.008, 0.009, K.HA[0], K.HA[1], 0, head);
  const wHb = makeWheel('rootWheelHb', 0.06, 0.015, 0.008, 0.009, K.HB[0], K.HB[1], 0, head);
  add(
    head,
    merge([
      boxGeo(0.26, 0.34, 2.34, 2.38, -0.125, 0.125),
      boxGeo(0.288, 0.312, 2.378, 2.51, 0.025, 0.035),
      boxGeo(0.288, 0.312, 2.378, 2.51, -0.035, -0.025),
      cylGeo('z', 0.012, -0.032, 0.032, K.HA[0], K.HA[1], 14),
      cylGeo('z', 0.012, -0.1, 0.1, K.HB[0], K.HB[1], 14)
    ]),
    mSteel,
    'rootWheelSupports'
  );

  // ───────────── 수레 끄는 줄(청록)과 구동 바퀴 ─────────────
  {
    const zD = 0.205;
    const parts: THREE.BufferGeometry[] = [
      cylGeo('x', 0.006, 0.3, 2.84, 2.43, zD, 8),
      cylGeo('x', 0.006, 0.3, 2.84, 2.37, zD, 8)
    ];
    const l = new THREE.TorusGeometry(0.03, 0.006, 8, 16, PI);
    l.rotateZ(PI / 2);
    l.translate(0.3, 2.4, zD);
    const r = new THREE.TorusGeometry(0.03, 0.006, 8, 16, PI);
    r.rotateZ(-PI / 2);
    r.translate(2.84, 2.4, zD);
    parts.push(l, r);
    add(head, merge(parts), mDrive, 'trolleyDriveRope');
  }
  const driveWheels = [0.3, 2.84].map((x, i) => makeWheel(i === 0 ? 'driveWheelL' : 'driveWheelR', 0.03, 0.01, 0.006, 0.0065, x, 2.4, 0.205, head));
  add(
    head,
    merge([
      boxGeo(0.24, 0.36, 2.34, 2.46, 0.163, 0.195),
      boxGeo(2.78, 2.9, 2.34, 2.46, 0.163, 0.195),
      cylGeo('z', 0.008, 0.17, 0.22, 0.3, 2.4, 10),
      cylGeo('z', 0.008, 0.17, 0.213, 2.84, 2.4, 10)
    ]),
    mSlew,
    'driveWheelSupports'
  );
  add(head, boxGeo(0.24, 0.36, 2.32, 2.46, 0.215, 0.28), mSlew, 'trolleyMotor');

  // ───────────── 수레 ─────────────
  const trolley = named(new THREE.Group(), 'trolley');
  head.add(trolley);
  {
    const plateShape = new THREE.Shape();
    plateShape.moveTo(-0.21, 2.11);
    plateShape.lineTo(0.21, 2.11);
    plateShape.lineTo(0.21, 2.44);
    plateShape.lineTo(-0.21, 2.44);
    plateShape.closePath();
    for (const s of [-1, 1]) {
      plateShape.holes.push(circlePath(s * 0.11, 2.22, 0.082));
      plateShape.holes.push(circlePath(s * 0.12, 2.385, 0.045));
    }
    const frame: THREE.BufferGeometry[] = [extrude(plateShape, 0.01, 0, 24).translate(0, 0, 0.175), extrude(plateShape, 0.01, 0, 24).translate(0, 0, -0.175)];
    for (const sz of [-1, 1]) {
      const z0 = sz > 0 ? 0.168 : -0.178;
      const z1 = sz > 0 ? 0.178 : -0.168;
      for (const s of [-1, 1]) {
        frame.push(boxGeo(s * 0.11 - 0.012, s * 0.11 + 0.012, 2.136, 2.22, z0, z1));
        frame.push(boxGeo(s * 0.12 - 0.01, s * 0.12 + 0.01, 2.338, 2.385, z0, z1));
      }
    }
    frame.push(boxGeo(-0.04, 0.04, 2.36, 2.4, 0.178, 0.21));
    add(trolley, merge(frame), mTrolley, 'trolleyFrame');
    const bars: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      bars.push(cylGeo('z', 0.012, -0.172, 0.172, s * 0.11, 2.22, 14));
      bars.push(cylGeo('z', 0.012, -0.172, 0.172, s * 0.11, 2.125, 12));
      for (const sz of [-1, 1]) bars.push(cylGeo('z', 0.012, sz > 0 ? 0.13 : -0.172, sz > 0 ? 0.172 : -0.13, s * 0.12, 2.385, 12));
    }
    add(trolley, merge(bars), mSteel, 'trolleyAxles');
  }
  const rollWheels: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const grp = named(new THREE.Group(), `rollWheel${sx > 0 ? 'R' : 'L'}${sz > 0 ? 'F' : 'B'}`);
      grp.position.set(sx * 0.12, 2.385, sz * 0.145);
      add(grp, cylGeo('z', 0.03, -0.013, 0.013, 0, 0, 24), mWheel, `${grp.name}Body`);
      const st = named(mesh(boxGeo(0.006, 0.026, -0.004, 0.004, 0.0125, 0.0145), mMark), `${grp.name}Mark`);
      st.castShadow = false;
      grp.add(st);
      trolley.add(grp);
      rollWheels.push(grp);
    }
  }
  const wA = makeWheel('trolleyWheelA', 0.06, 0.013, 0.008, 0.009, -0.11, 2.22, 0, trolley);
  const wB = makeWheel('trolleyWheelB', 0.06, 0.013, 0.008, 0.009, 0.11, 2.22, 0, trolley);

  // ───────────── 갈고리 블록과 짐 ─────────────
  const hookG = named(new THREE.Group(), 'hookBlock');
  head.add(hookG);
  const wHook = makeWheel('hookWheel', 0.05, 0.012, 0.008, 0.009, 0, 0, 0, hookG);
  {
    const pl = (): THREE.Shape => {
      const s = new THREE.Shape();
      s.moveTo(-0.014, 0);
      s.lineTo(-0.014, -0.1);
      s.absarc(0, -0.1, 0.014, PI, 2 * PI, true);
      s.lineTo(0.014, 0);
      s.closePath();
      return s;
    };
    const parts: THREE.BufferGeometry[] = [extrude(pl(), 0.008, 0, 12).translate(0, 0, 0.022), extrude(pl(), 0.008, 0, 12).translate(0, 0, -0.022)];
    parts.push(cylGeo('z', 0.01, -0.026, 0.026, 0, 0, 14), cylGeo('z', 0.012, -0.026, 0.026, 0, -0.095, 14));
    add(hookG, merge(parts), mSteel, 'hookPlates');
    // 열린 갈고리: 어깨(shank)에서 아래로 내려와 둥글게 감긴다. 걸리는 점은 y −0.22
    const pts: THREE.Vector3[] = [v3(0, -0.095, 0), v3(0, -0.15, 0)];
    for (let i = 1; i <= 24; i++) {
      const a = (90 + (280 * i) / 24) * DEG;
      pts.push(v3(0.035 * Math.cos(a), -0.185 + 0.035 * Math.sin(a), 0));
    }
    const hookGeom = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.01, 8, false);
    add(hookG, hookGeom, mSteel, 'hook');
  }
  const loadG = named(new THREE.Group(), 'loadGroup');
  hookG.add(loadG);
  add(loadG, boxGeo(-0.18, 0.18, -0.64, -0.36, -0.18, 0.18), mBox, 'loadBox');
  {
    const sl: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) sl.push(barGeo([sx * 0.18, -0.36, sz * 0.18], [0, -0.22, 0], 0.008, 6, 0));
    add(loadG, merge(sl), mSling, 'loadSlings');
  }
  // 0 단계의 바닥 놓는 판 둘(세계 고정)
  const padG = named(new THREE.Group(), 'loadPads');
  g.add(padG);
  add(padG, merge([cylGeo('y', 0.3, 0.18, 0.24, -0.13989, 0.602255, 48), cylGeo('y', 0.3, 0.18, 0.24, 0.556389, -1.089795, 48)]), mPad, 'loadPad');

  // ───────────── 짐 줄(미리 만든 가는 원기둥과 고정한 호) ─────────────
  const ropeG = named(new THREE.Group(), 'loadRope');
  head.add(ropeG);
  const ropeUnit = new THREE.CylinderGeometry(0.008, 0.008, 1, 8);
  const mkPiece = (name: string): THREE.Mesh => {
    const m = named(new THREE.Mesh(ropeUnit, mRope), name);
    m.castShadow = false;
    ropeG.add(m);
    return m;
  };
  const pc0 = mkPiece('ropeToBraceB');
  const pc2 = mkPiece('ropeDownRight');
  const pc4 = mkPiece('ropeUpLeft');
  const pc6 = mkPiece('ropeToRoot');
  const arcMesh = (name: string, radius: number, arc: number, rot: number, segs: number): THREE.Mesh => {
    const tg = new THREE.TorusGeometry(radius, 0.008, 8, segs, arc);
    tg.rotateZ(rot);
    const m = named(new THREE.Mesh(tg, mRope), name);
    m.castShadow = false;
    ropeG.add(m);
    return m;
  };
  const arcB = arcMesh('ropeArcB', K.R_S, PI / 2, PI / 2, 10);
  const arcHook = arcMesh('ropeArcHook', K.R_H, PI, -PI, 20);
  const arcA = arcMesh('ropeArcA', K.R_S, PI / 2, 0, 10);
  const arcHb = arcMesh('ropeArcHb', K.R_S, PI / 2, -PI, 10);
  arcHb.position.set(K.HB[0], K.HB[1], 0);
  const arcHa = arcMesh('ropeArcHa', K.R_S, PI / 2, 0, 10);
  arcHa.position.set(K.HA[0], K.HA[1], 0);
  add(ropeG, merge([cylGeo('y', 0.008, K.HB[1], K.HA[1], 0.36, 0, 8), cylGeo('x', 0.008, K.WINCH[0], K.HA[0], 2.57, 0, 8)]), mRope, 'ropeRootRun').castShadow = false;

  // 1 단계: 줄을 따라 0.18 간격으로 놓은 주황 공(최대 34 개)
  const NMARK = 34;
  const marks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 12, 10), paint(0xd45d16, { roughness: 0.5, metalness: 0 }), NMARK);
  marks.name = 'ropeMarks';
  marks.castShadow = false;
  marks.receiveShadow = false;
  marks.frustumCulled = false;
  marks.userData.noAO = true;
  setMM(marks, { kind: 'flow' });
  head.add(marks);
  const hookLine = named(mesh(dashGeo(-1.72, 1.8, 1.45, -0.15, 0.05, 0.04, 0.01), mLine), 'hookHeightLine');
  hookLine.castShadow = false;
  g.add(hookLine);

  // ───────────── 2 단계: 돌림힘 판·허용 무게 판·화살표 ─────────────
  const stage2G = named(new THREE.Group(), 'stage2Boards');
  g.add(stage2G);
  const MB_X0 = -2.08;
  const MB_SCALE = 0.0032;
  add(stage2G, merge([boxGeo(-2.12, -1.24, 0.45, 1.95, -0.34, -0.3), boxGeo(-2.08, -2.04, 0.18, 0.45, -0.34, -0.3), boxGeo(-1.52, -1.48, 0.18, 0.45, -0.34, -0.3)]), mBoardWhite, 'momentBoard');
  const mkBar = (name: string, mat: THREE.Material, y: number): THREE.Mesh => {
    const m = named(mesh(boxGeo(0, 1, -0.05, 0.05, -0.302, -0.282), mat), name);
    m.castShadow = false;
    m.position.set(MB_X0, y, 0);
    stage2G.add(m);
    return m;
  };
  const backBar = mkBar('backMoment', mBack, 1.67);
  const frontBar = mkBar('frontMoment', mFront, 1.21);
  const holdBar = mkBar('holdingMoment', mHold, 0.75);
  // 허용 무게 판
  add(stage2G, merge([boxGeo(-0.45, 1.85, 0.98, 2.02, -0.54, -0.5), boxGeo(-0.17, -0.13, 0.18, 0.98, -0.54, -0.5), boxGeo(1.63, 1.67, 0.18, 0.98, -0.54, -0.5)]), mBoardWhite, 'capacityBoard');
  {
    const rs: number[] = [];
    for (let k = 0; k < 70; k++) rs.push(15 + (35 * k) / 69);
    const xOf = (r: number): number => -1 + r / 20;
    const yOf = (r: number): number => 1.12 + 0.09 * K.cap(r);
    const fillS = new THREE.Shape();
    fillS.moveTo(xOf(15), 1.12);
    for (const r of rs) fillS.lineTo(xOf(r), yOf(r));
    fillS.lineTo(xOf(50), 1.12);
    fillS.closePath();
    add(stage2G, extrude(fillS, 0.004, 0, 4).translate(0, 0, -0.498), mFill, 'capacityFill');
    // 초록 곡선 띠(폭 0.022)
    const up: V2[] = [];
    const dn: V2[] = [];
    for (let i = 0; i < rs.length; i++) {
      const a = rs[Math.max(0, i - 1)]!;
      const b = rs[Math.min(rs.length - 1, i + 1)]!;
      const tx = xOf(b) - xOf(a);
      const ty = yOf(b) - yOf(a);
      const l = Math.hypot(tx, ty);
      const nx = -ty / l;
      const ny = tx / l;
      up.push([xOf(rs[i]!) + nx * 0.011, yOf(rs[i]!) + ny * 0.011]);
      dn.push([xOf(rs[i]!) - nx * 0.011, yOf(rs[i]!) - ny * 0.011]);
    }
    const bandS = new THREE.Shape();
    bandS.moveTo(up[0]![0], up[0]![1]);
    for (const p of up) bandS.lineTo(p[0], p[1]);
    for (let i = dn.length - 1; i >= 0; i--) bandS.lineTo(dn[i]![0], dn[i]![1]);
    bandS.closePath();
    add(stage2G, extrude(bandS, 0.004, 0, 4).translate(0, 0, -0.49), mCurve, 'capacityCurve');
    // x 축과 5 m 마다의 눈금
    const ax: THREE.BufferGeometry[] = [boxGeo(xOf(15) - 0.05, xOf(50) + 0.05, 1.116, 1.124, -0.496, -0.492)];
    for (let r = 15; r <= 50; r += 5) ax.push(boxGeo(xOf(r) - 0.004, xOf(r) + 0.004, 1.085, 1.12, -0.496, -0.492));
    add(stage2G, merge(ax), mAxis, 'capacityAxis');
  }
  // 기둥에서부터 잰 거리(주황 띠)와 받침 막대
  const reachBar = named(mesh(boxGeo(0, 1, 1.111, 1.129, -0.488, -0.47), mReach), 'reachBar');
  reachBar.castShadow = false;
  reachBar.position.set(AX, 0, 0);
  stage2G.add(reachBar);
  add(stage2G, boxGeo(AX - 0.006, AX + 0.006, 0.18, 1.12, -0.488, -0.47), mPost, 'axisPost');
  const dotM = named(new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), mDot), 'currentLoadDot');
  dotM.castShadow = false;
  stage2G.add(dotM);
  const lampM = named(new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), mLamp), 'limitLamp');
  lampM.castShadow = false;
  lampM.position.set(1.73, 1.93, -0.49);
  stage2G.add(lampM);

  // 화살표(방향만 나타냄): 미리 만든 두 방향의 모양만 켠다
  const finishArrow = (grp: THREE.Group): void => {
    grp.traverse((o) => {
      o.layers.set(1);
      o.userData.noAO = true;
      const m = o as THREE.Mesh;
      if (m.isMesh === true) {
        m.castShadow = false;
        m.receiveShadow = false;
        m.renderOrder = 8;
      }
    });
    setMM(grp, { kind: 'arrow' });
  };
  const mkCurved = (name: string, color: number, dir: 1 | -1, y: number): THREE.Group => {
    const grp = named(new THREE.Group(), name);
    const mat = glow(color, 0.9);
    mat.depthTest = false;
    mat.depthWrite = false;
    grp.add(mesh(curvedArrowGeo(dir), mat));
    grp.position.set(AX, y, 0.2);
    finishArrow(grp);
    grp.visible = false;
    g.add(grp);
    return grp;
  };
  const tipCw = mkCurved('tippingArrowCw', 0xe03a2e, -1, 1.75);
  const tipCcw = mkCurved('tippingArrowCcw', 0xe03a2e, 1, 1.75);
  const grCw = mkCurved('groundReactionCw', 0x2fae5a, -1, 0.62);
  const grCcw = mkCurved('groundReactionCcw', 0x2fae5a, 1, 0.62);
  // 든 무게(주황 아래 화살표)
  const wMat = glow(0xf08c1e, 0.9);
  wMat.depthTest = false;
  wMat.depthWrite = false;
  const wArrow = named(new THREE.Group(), 'loadWeight');
  const wShaftGeo = new THREE.CylinderGeometry(0.014, 0.014, 1, 12);
  wShaftGeo.translate(0, -0.5, 0);
  const wHeadGeo = new THREE.ConeGeometry(0.04, 1, 16);
  wHeadGeo.rotateX(PI);
  wHeadGeo.translate(0, -0.5, 0);
  const wShaft = mesh(wShaftGeo, wMat);
  const wHead = mesh(wHeadGeo, wMat);
  wArrow.add(wShaft, wHead);
  finishArrow(wArrow);
  wArrow.visible = false;
  g.add(wArrow);

  // ───────────── 지시선이 닿는 자리(보이지 않는 작은 삼각형) ─────────────
  const T = {
    jib0: tip(longJib, 'tipLongJib', 1.6, 2.59, 0),
    weight: tip(counterweights, 'tipWeight', -0.87, 2.15, 0.122),
    ring0: tip(lowerRing, 'tipLowerRing', 0, 2.225, 0.201),
    mast0: tip(mast, 'tipMast', -0.13, 1.2, 0.149),
    found0: tip(foundation, 'tipFoundation', 0, 0.26, 0.422),
    trolley: tip(trolley, 'tipTrolley', -0.05, 2.31, 0.18),
    load: tip(loadG, 'tipLoad', -0.1, -0.358, 0.15),
    winch: tip(winchFrameMesh, 'tipWinch', -0.4, 2.56, 0.103),
    anchor: tip(hanger, 'tipAnchor', 2.81, 2.28, 0.022),
    hookWheel: tip(hookG, 'tipHookWheel', 0.04, 0, 0.0125),
    hook: tip(hookG, 'tipHook', 0.04, -0.18, 0.0083),
    drive: tip(head, 'tipDriveRope', 0.6, 2.37, 0.211),
    hookLine: tip(hookLine, 'tipHookLine', -1.7, 1.45, -0.145)
  };

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  const CTL0 = { trolley: 15, load: 4 };
  const ctl = { trolley: CTL0.trolley, load: CTL0.load };
  // 조작을 놓고 자동으로 돌아가는 동안 쓰는 마지막 조작 값
  const hold = { trolley: CTL0.trolley, load: CTL0.load };
  const P = K.newPose();
  const PA = K.newPose();
  const PM = K.newPose();
  // 자동↔조작 이음(실제 시계 0.5초, smoothstep). 정지 중(update 가 안 불림)이면 바로 바꾼다
  const nowS = (): number => performance.now() / 1000;
  let lastUpd = -10;
  interface Ease {
    now: () => number;
    to: (x: number) => void;
  }
  const mkEase = (): Ease => {
    let f = 0;
    let t = 0;
    let t0 = -10;
    const now = (): number => {
      const u = Math.min(1, Math.max(0, (nowS() - t0) / 0.5));
      return f + (t - f) * u * u * (3 - 2 * u);
    };
    return {
      now,
      to(x: number): void {
        if (x === t) return;
        f = now();
        t = x;
        t0 = nowS() - lastUpd > 0.15 ? -10 : nowS();
      }
    };
  };
  const eMix = mkEase();
  const eOver = mkEase();
  let loadVis = true;
  const ang = { ha: 0, hb: 0, wa: 0, wb: 0, hook: 0, winch: 0, roll: 0, drive: 0 };
  const lens: number[] = new Array<number>(11).fill(0);
  const pt = [0, 0];
  const cur = { r: 20, Wsel: 0, Wlift: 0, diff: 0, cap: 8, u: 0, over: false, over0: false, lamp: false };
  const mtx = new THREE.Matrix4();
  const mq = new THREE.Quaternion();
  const mp = new THREE.Vector3();
  const ms = new THREE.Vector3();

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  interface Lab {
    w: THREE.Group;
    stage: number;
    place: (w: THREE.Group) => void;
    show: () => boolean;
  }
  const labs: Lab[] = [];
  const always = (): boolean => true;
  const addLab = (st: number, text: string, k: number, target: THREE.Object3D | null, place: (w: THREE.Group) => void, show: () => boolean = always): void => {
    const w = named(new THREE.Group(), `label${st}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? noLeader : target));
    w.scale.setScalar(k);
    tagRoot.add(w);
    labs.push({ w, stage: st, place, show });
  };
  const tv = new THREE.Vector3();
  /** 머리 로컬 점(x, 세계 높이 y, z)을 세계로 */
  const H = (fx: () => number, y: () => number, z: number) => (w: THREE.Group): void => {
    head.localToWorld(tv.set(fx(), y(), z));
    w.position.copy(tv);
  };
  const fixed = (x: number, y: number, z: number) => (w: THREE.Group): void => {
    w.position.set(x, y, z);
  };
  const xtp = (d: number) => (): number => P.xt + d;
  const cst = (v: number) => (): number => v;
  // 0 단계
  addLab(0, '긴 팔', 0.8, T.jib0, H(cst(1.75), cst(2.86), 0));
  addLab(0, '균형추', 0.8, T.weight, H(cst(-0.8), cst(1.82), 0));
  addLab(0, '돌림 받침', 0.8, T.ring0, fixed(-0.5, 1.62, 0.3));
  addLab(0, '기둥', 0.8, T.mast0, fixed(-1.45, 0.95, 0.2));
  addLab(0, '기초', 0.8, T.found0, fixed(-1.35, 0.1, 0.75));
  addLab(0, '움직이는 수레', 0.7, T.trolley, H(xtp(0.28), cst(1.98), 0));
  addLab(0, '짐', 0.8, T.load, H(xtp(0.42), () => P.yh - 0.45, 0), () => loadVis);
  // 1 단계
  addLab(1, '줄 감는 통', 0.6, T.winch, fixed(-1.5, 2.82, 0.1));
  addLab(1, '줄의 고정 끝', 0.6, T.anchor, fixed(1.72, 1.98, 0.2));
  addLab(1, '움직이는 수레', 0.6, T.trolley, H(xtp(0.42), cst(2.8), 0.2));
  addLab(1, '갈고리 바퀴', 0.6, T.hookWheel, H(xtp(0.5), () => P.yh + 0.02, 0.1));
  addLab(1, '갈고리', 0.6, T.hook, H(xtp(0.36), () => P.yh - 0.28, 0.1));
  addLab(1, '수레를 끄는 줄', 0.6, T.drive, fixed(-0.4, 2.04, 0.3));
  addLab(1, '처음 갈고리 높이', 0.6, T.hookLine, fixed(-1.62, 1.57, 0));
  // 2 단계
  addLab(2, '뒤쪽 돌림힘', 0.6, null, fixed(-1.68, 1.84, -0.2));
  addLab(2, '앞쪽 돌림힘', 0.6, null, fixed(-1.68, 1.38, -0.2));
  addLab(2, '두 돌림힘의 차이', 0.6, null, fixed(-1.68, 0.92, -0.2));
  addLab(2, '들 수 있는 무게', 0.6, null, fixed(0.8, 1.93, -0.4));
  addLab(2, '균형추', 0.65, T.weight, fixed(-1.62, 2.66, 0.2));
  addLab(2, '수레', 0.65, T.trolley, H(xtp(0.28), cst(2.72), 0.2));
  addLab(2, '짐 무게', 0.6, null, H(xtp(0.42), () => P.yh - 0.5, 0.3), () => cur.Wlift > 1.7);
  addLab(2, '넘어뜨리는 쪽', 0.5, null, fixed(-0.48, 1.9, 0.3), () => Math.abs(cur.diff) > 4);
  addLab(2, '기초가 버티는 쪽', 0.5, null, fixed(-0.58, 0.2, 0.6), () => Math.abs(cur.diff) > 4);

  // ───────────── 그리기 ─────────────
  const setPiece = (m: THREE.Mesh, x0: number, y0: number, x1: number, y1: number): void => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const L = Math.hypot(dx, dy);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
    m.rotation.z = Math.atan2(dy, dx) - PI / 2;
    m.scale.set(1, Math.max(L, 1e-6), 1);
  };
  const apply = (): void => {
    const s = stage;
    cur.u = 0;
    // 자동 자세(시각만의 식)
    let autoR = 0;
    let autoWsel = 0;
    if (s === 0) {
      cur.u = K.pose0(tm, PA);
      autoR = 20 * PA.xt;
      autoWsel = PA.W;
    } else if (s === 1) {
      K.pose1(tm, PA);
      autoR = 20 * PA.xt;
      autoWsel = 0;
    } else {
      autoR = K.pose2(tm, PA);
      autoWsel = PA.W;
    }
    // 조작 값은 세 단계 모두에서 쓴다. 자동과는 0.5초 동안 섞어 잇는다(bm 0 = 자동, 1 = 조작)
    const bm = eMix.now();
    if (bm > 1e-6) {
      const cc = manual ? ctl : hold;
      let manR = cc.trolley;
      let manWsel = cc.load;
      if (s === 2) {
        K.manualPose(cc.trolley, cc.load, PM);
      } else {
        // 0·1 단계: 수레 자리는 조작 값, 돌림과 갈고리 높이는 자동과 같은 시각의 식으로 이어서 쓴다
        PM.ph = PA.ph;
        PM.xt = cc.trolley / 20;
        PM.yh = PA.yh;
        PM.W = PA.W;
        if (s === 1) {
          manWsel = 0;
        } else {
          // 0 단계: 고른 무게가 이 거리의 허용 무게보다 크면 들지 못하고 처음 짐 자리에 둔다(돌리지도 않음)
          const over = cc.load > K.cap(cc.trolley) + 1e-9;
          eOver.to(over ? 1 : 0);
          const k = eOver.now();
          const lift = (PA.yh - 0.88) / 0.62;
          const le = lift * (1 - k);
          PM.ph = PA.ph + (-35 * DEG - PA.ph) * k;
          // 짐을 땅에 둘 때의 높이(판 위 0.24, 기초 위 0.345, 맨 바닥 0.18 — 겹치기 직전에 이어서 오름)에서 들어 올린 높이 1.5 로
          const yg = K.groundYh(PM.xt, PM.ph);
          PM.yh = yg + (1.5 - yg) * le;
          PM.W = cc.load > 0 && !over ? cc.load : 0;
        }
      }
      P.ph = PA.ph + (PM.ph - PA.ph) * bm;
      P.xt = PA.xt + (PM.xt - PA.xt) * bm;
      P.yh = PA.yh + (PM.yh - PA.yh) * bm;
      P.W = PA.W + (PM.W - PA.W) * bm;
      cur.r = autoR + (manR - autoR) * bm;
      cur.Wsel = autoWsel + (manWsel - autoWsel) * bm;
    } else {
      P.ph = PA.ph;
      P.xt = PA.xt;
      P.yh = PA.yh;
      P.W = PA.W;
      cur.r = autoR;
      cur.Wsel = autoWsel;
    }
    cur.Wlift = s === 2 ? P.W : s === 0 ? 3 : 0;
    cur.cap = K.cap(cur.r);
    cur.diff = K.diffMoment(s === 2 ? P.W : 0, cur.r);
    const ovl = manual && ctl.load > K.cap(ctl.trolley) + 1e-9;
    cur.over = s === 2 && ovl;
    cur.over0 = s === 0 && ovl;
    cur.lamp = cur.over || K.nearLimit(cur.Wsel, cur.r);
    loadVis = !manual || ctl.load > 0;

    const xt = P.xt;
    const yh = P.yh;
    head.rotation.y = P.ph;
    K.wheelAngles(xt, yh, ang);
    slewWheel.rotation.y = (P.ph * 0.2) / 0.03;
    trolley.position.x = xt;
    for (const w of rollWheels) w.rotation.z = ang.roll;
    wA.rotation.z = ang.wa;
    wB.rotation.z = ang.wb;
    wHa.rotation.z = ang.ha;
    wHb.rotation.z = ang.hb;
    wHook.rotation.z = ang.hook;
    winch.rotation.z = ang.winch;
    for (const w of driveWheels) w.rotation.z = ang.drive;
    hookG.position.set(xt, yh, 0);

    // 짐 줄의 움직이는 조각
    const xA = xt - 0.11;
    const xB = xt + 0.11;
    setPiece(pc0, K.XE, K.YT, xB, K.YT);
    arcB.position.set(xB, K.Y_WHEEL, 0);
    setPiece(pc2, xB - K.R_S, K.Y_WHEEL, xB - K.R_S, yh);
    arcHook.position.set(xt, yh, 0);
    setPiece(pc4, xt - K.R_H, yh, xt - K.R_H, K.Y_WHEEL);
    arcA.position.set(xA, K.Y_WHEEL, 0);
    setPiece(pc6, xA, K.YT, 0.42, K.YT);

    // 보이기
    padG.visible = s === 0;
    hookLine.visible = s === 1;
    marks.visible = s === 1;
    stage2G.visible = s === 2;
    loadG.visible = (s === 0 || s === 2) && loadVis;
    if (s === 1) {
      for (let i = 0; i < NMARK; i++) {
        const on = K.ropeAt((i + 1) * 0.18, xt, yh, lens, pt);
        mp.set(pt[0]!, pt[1]!, 0);
        mtx.compose(mp, mq.identity(), ms.setScalar(on ? 1 : 0));
        marks.setMatrixAt(i, mtx);
      }
      marks.instanceMatrix.needsUpdate = true;
    }
    if (s === 2) {
      const front = K.frontMoment(cur.Wlift, cur.r);
      const vals = [K.BACK_M, front, Math.abs(cur.diff)];
      [backBar, frontBar, holdBar].forEach((b, i) => {
        b.scale.x = Math.max(1e-4, vals[i]! * MB_SCALE);
        b.visible = vals[i]! > 0.5;
      });
      reachBar.scale.x = xt;
      dotM.position.set(AX + xt, 1.12 + 0.09 * cur.Wsel, -0.455);
      const red = cur.lamp;
      mDot.color.setHex(red ? 0xe03a2e : 0xf08c1e);
      mDot.emissive.setHex(red ? 0xe03a2e : 0xf08c1e);
      mLamp.color.setHex(red ? 0xe03a2e : 0x2fae5a);
      mLamp.emissive.setHex(red ? 0xe03a2e : 0x2fae5a);
      const fwd = cur.diff > 4;
      const back = cur.diff < -4;
      tipCw.visible = fwd;
      tipCcw.visible = back;
      grCw.visible = back;
      grCcw.visible = fwd;
      const L = 0.03 * cur.Wlift;
      wArrow.visible = L > 0.05;
      if (L > 0.05) {
        const hl = Math.min(0.07, 0.5 * L);
        wArrow.position.set(AX + xt, yh - 0.48, 0.2);
        wShaft.scale.set(1, L - hl, 1);
        wHead.position.set(0, -(L - hl), 0);
        wHead.scale.set(1, hl, 1);
      }
    } else {
      tipCw.visible = tipCcw.visible = grCw.visible = grCcw.visible = false;
      wArrow.visible = false;
    }

    g.updateMatrixWorld(true);
    for (const l of labs) {
      l.w.visible = l.stage === s && l.show();
      if (l.w.visible) l.place(l.w);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh === true && (m as THREE.InstancedMesh).isInstancedMesh !== true && m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage === 0) {
      const u = cur.u;
      const st = u < 0.6 ? '들 준비' : u < 2.1 ? '들어 올림' : u < 5.25 ? '돌리면서 옮김' : u < 6.7 ? '내림' : '놓은 자리';
      out.push({ label: '지금', value: cur.over0 ? '과부하: 짐을 들지 않음' : st });
      out.push({
        label: '매단 짐',
        value: !manual ? '3톤(정한 값)' : ctl.load <= 0 ? '없음(빈 갈고리)' : cur.over0 ? `${ctl.load}톤(이 거리에서는 들지 못함)` : `${ctl.load}톤(조작)`
      });
      out.push({ label: '수레가 기둥에서 떨어진 거리', value: `${Math.round(20 * P.xt)} m` });
    } else if (stage === 1) {
      out.push({ label: '감는 통', value: '갈고리가 오르내릴 때만 돎' });
      out.push({ label: '갈고리 높이', value: `${Math.round(P.yh * 20)} m(정한 크기)` });
      out.push({ label: '수레가 기둥에서 떨어진 거리', value: `${Math.round(P.xt * 20)} m` });
      if (manual) out.push({ label: '짐 무게', value: '이 단계는 빈 갈고리라 쓰지 않아요' });
    } else {
      if (manual && cur.over) out.push({ label: '지금', value: '과부하: 짐을 들지 않음' });
      else if (!manual && cur.r > 39.9) out.push({ label: '지금', value: '한계에 닿아 바깥으로 가는 수레를 멈춤' });
      out.push({ label: '현재 거리', value: `${cur.r.toFixed(0)} m` });
      out.push({ label: '들어 올린 짐 무게', value: `${cur.Wlift.toFixed(1)}톤` });
      out.push({ label: '이 거리에서 들 수 있는 무게', value: `${cur.cap.toFixed(1)}톤` });
      out.push({
        label: '남은 돌림힘',
        value: cur.diff < -0.5 ? `뒤로 ${Math.round(-cur.diff)}톤·m` : cur.diff > 0.5 ? `앞으로 ${Math.round(cur.diff)}톤·m` : '거의 0'
      });
    }
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '균형추는 빈 때도 팔에 있어요. 짐을 들거나 옮기면 앞뒤로 남는 돌림힘이 달라져요. 기둥과 기초가 그 차이를 버텨요.'
          : stage === 1
            ? '수레가 오른쪽으로 가면 고정 끝까지의 줄은 짧아지고, 감는 통까지의 줄은 같은 길이만큼 길어져요. 갈고리 두 가닥의 길이는 그대로예요. 그래서 감는 통이 멈추면 갈고리 높이가 같아요.'
            : '뒤쪽 돌림힘은 균형추와 짧은 팔, 앞쪽은 긴 팔과 짐이 만들어요. 짐이 멀어질수록 앞쪽 돌림힘이 커져요. 어느 쪽이 더 커도 기둥과 기초가 남은 차이를 버텨요.'
    });
    out.push({ label: '메모', value: '공사장의 짐 아래나 크레인이 움직이는 곳에 들어가지 마세요. 짐이 떨어지거나 흔들릴 수 있어요.' });
    out.push({
      label: '메모',
      value:
        stage === 2
          ? '막대와 무게는 정한 값이에요. 실제 허용 무게는 바람, 줄의 수, 설치 방법에 따라 달라요. 수레와 갈고리 자체의 이동 변화와 바람은 뺐어요. 이 그림을 실제 작업에 사용하지 마세요.'
          : '천천히 움직여 짐의 흔들림을 빼고, 팔의 톱니와 줄을 고르게 감는 장치를 생략했어요. 작은 움직임을 잘 보이게 부품의 굵기를 키웠어요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '되풀이를 위해 옮긴 짐을 다시 처음 자리로 가져와요. 짐을 걸고 푸는 과정은 생략했어요. 작업이 끝나면 바람을 따라 팔이 돌 수 있게 돌림 브레이크를 푸는 절차가 필요해요. 바람이 세면 먼저 작업을 멈춰요.'
          : stage === 1
            ? '앞쪽의 청록 줄은 수레를 끄는 줄이에요. 노란 짐 줄과 달라요. 주황 점으로 줄이 이동한 길이를 보여요.'
            : '과부하 때는 짐에 걸리는 힘을 0으로 단순하게 그렸어요. 실제 장치는 힘과 거리를 재어 위험해지는 쪽의 움직임을 멈춰요. 멈추는 방법은 제품마다 달라요.'
    });
    return out;
  };

  const views = [
    { pos: [1.35, 3.0, 5.35] as [number, number, number], target: [0.05, 1.55, -0.05] as [number, number, number] },
    { pos: [0.15, 2.0, 4.85] as [number, number, number], target: [0, 1.92, 0] as [number, number, number] },
    { pos: [0.05, 1.95, 5.45] as [number, number, number], target: [-0.02, 1.62, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '짐 옮기기', hint: '기둥은 멈춘 채, 돌림 받침 위의 팔과 짐이 함께 돌아요. 수레도 긴 팔을 따라 움직여요.', view: views[0]! },
      { id: 'rope', label: '줄과 수레', hint: '감는 통이 멈춘 동안 수레를 보세요. 줄은 바퀴를 지나가지만 갈고리의 높이는 바뀌지 않아요.', view: views[1]! },
      { id: 'balance', label: '남는 돌림힘', hint: '앞뒤 막대의 차이를 보세요. 빈 때는 뒤로, 먼 짐을 들면 앞으로 돌려는 힘을 기초가 버텨요.', view: views[2]! }
    ],
    setStage,
    controls: [
      { id: 'trolley', label: '수레 자리(기둥에서)', min: K.R_MIN, max: K.R_MAX, step: 5, value: CTL0.trolley, unit: 'm' },
      { id: 'load', label: '짐 무게', min: 0, max: 8, step: 0.5, value: CTL0.load, unit: '톤' }
    ],
    presets: [
      { label: '빈 갈고리', values: { trolley: 15, load: 0 } },
      { label: '균형이 맞는 때', values: { trolley: 20, load: 4 } },
      { label: '먼 짐', values: { trolley: 40, load: 4 } },
      { label: '과부하', values: { trolley: 50, load: 4 } }
    ],
    setControl(id: string, value: number): void {
      if (id === 'trolley') ctl.trolley = Math.max(K.R_MIN, Math.min(K.R_MAX, value));
      else if (id === 'load') ctl.load = Math.max(0, Math.min(8, value));
      else return;
      manual = true;
      eMix.to(1);
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      hold.trolley = ctl.trolley;
      hold.load = ctl.load;
      ctl.trolley = CTL0.trolley;
      ctl.load = CTL0.load;
      eMix.to(0);
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastUpd = nowS();
      tm += dt * speed;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      tagRoot.traverse((o) => {
        const sp = o as THREE.Sprite;
        if (sp.isSprite === true) sp.material.map?.dispose();
      });
    }
  };
}
