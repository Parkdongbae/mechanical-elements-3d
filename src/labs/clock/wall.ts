// 탐구 실험 — 진자 벽시계 3D 모형. 설계: docs/clock-lab-plan.md 2절·4절·11절.
// 키트 좌표(+z = 기계 쪽 = 시계 뒷면, −z = 문자판 쪽)로 조립하고, 뿌리(root)에서 크기·바닥 높이를 맞춘다.
// 탈진 접촉은 507 키트 k289 의 state289 를 그대로 쓰고, 바퀴열 각은 meshAngle 사슬로 탈진 바퀴 누적 각 Φ 하나에서 구한다.

import * as THREE from 'three';
import type { CameraView } from '../../scene/SceneSetup';
import { brass, castIron, darkSteel, paint, plastic, steel, wood } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, mesh, rodProfile, shapeFrom } from '../../models/parts/geom';
import { meshAngle } from '../../mm507/kit/gear';
import { D2R, K289, anchorFrameOutline, palletOutlines, state289, wheelOutline } from '../../mm507/kit/k289';
import {
  Flipper,
  MOTION_WORK,
  PartRegistry,
  acrylic,
  acrylicRim,
  arborZ,
  clickBody,
  clickLayout,
  clockHand,
  clockPinion,
  clockWheel,
  dialRing,
  disposeTree,
  discZ,
  linkRod,
  makeRatchet,
  roundRectPts,
  slabZ,
  solveClick,
  tubeZ,
  type Link,
  type V2
} from './common';
import type { ClockModel, ClockSide, ClockState, ClockTag, HandSel, PartKey, RestMode, WallPart, WheelRow } from './types';

// ─────────────────────────── 치수·좌표(키트 좌표) ───────────────────────────

const TAU = Math.PI * 2;
/** 키트 → 월드 크기 */
const S = 0.62;
/** 다 풀린 추 바닥 y(키트) */
const W_BOT0 = -2.757;
/** 가장 낮은 점이 바닥에서 얼마나 위(월드) */
const LIFT = 0.35;

const E: V2 = [0, 1.72];
const A: V2 = K289.A_AXIS as unknown as V2;
const T: V2 = [-0.824, 1.1185];
const C: V2 = [0, 0.42];
const G: V2 = [1.2384, -0.295];
const M: V2 = [C[0] + 0.7 * Math.cos(150 * D2R), C[1] + 0.7 * Math.sin(150 * D2R)];

/** 판 윤곽 x −1.85~2.65, y −1.75~3.10 (대륜·3번 바퀴가 판 안에 들어오게 넓힘) */
const PL = { x0: -1.85, x1: 2.65, y0: -1.75, y1: 3.1 };
/** 판 기둥(반지름 0.06) */
const PILLARS: V2[] = [
  [-1.7, 2.95],
  [2.5, 2.95],
  [2.5, -1.6],
  [-1.7, -1.6]
];

// z 층
const Z = {
  backPlate: [0.09, 0.125] as const,
  frontPlate: [-0.66, -0.62] as const,
  wall: [0.5, 0.53] as const
};

/** 시계 전체 x 가운데(판 윤곽의 왼쪽·오른쪽 끝) */
const X_LEFT = PL.x0;
const X_RIGHT = PL.x1;
const XC = (X_LEFT + X_RIGHT) / 2;
/** 시계 z 가운데(바늘 −0.995 ~ 벽판 틀 0.545) */
const ZC = (-0.995 + 0.545) / 2;
/** kit 그룹 y 위치(월드) — 추 바닥이 바닥에서 LIFT 위 */
const KY = LIFT - W_BOT0 * S;

// 래칫·걸쇠
const RAT = makeRatchet(18, 0.365, 0.42, 1);
const CLICK_L = 0.32;
/** 걸쇠 끝 Q 의 극각(대륜 좌표) 기준값 — Opus 값 22.10°. 실제 값은 대륜이 처음 놓인 각에 맞춰 걸쇠가 2번 바퀴 뒤에 가리지 않는 방향(월드 각 CLICK_WORLD)으로 돌려 잡는다 */
const TIP_BASE = 22.1 * D2R;
const CLICK_WORLD = 32 * D2R;
/** 잠금 자리에서 끝점이 이 몸통 뿌리 구석에서 이만큼 등을 타고 오른 곳 — 훑는 간격보다 넓은 창이 필요해 1° */
const LOCK_EPS = 1 * D2R;
const CLICK_W = 0.09;

const FULL = 240 * D2R;
const WIND_RATE = 80 * D2R;
const WIND_OVER = 2 * D2R;
const WIND_BACK = 0.15;
const HANDS_RATE = 1.2;
const REAL_PERIOD = 2;
const PHI_FREE_MAX = 720;
const PHI_FREE_ACCEL = 1.2;

// 처음 시각 10:08
const MIN0 = (8 / 60) * TAU;
const HOUR0 = ((10 + 8 / 60) / 12) * TAU;

const WHEELS: WheelRow[] = [
  { name: '대륜', teeth: 96, pinion: 0, secPerTurn: 43200 },
  { name: '2번 바퀴', teeth: 64, pinion: 8, secPerTurn: 3600 },
  { name: '3번 바퀴', teeth: 60, pinion: 8, secPerTurn: 450 },
  { name: '탈진 바퀴', teeth: 30, pinion: 8, secPerTurn: 60 }
];

// ─────────────────────────── 작은 도구 ───────────────────────────

/** (r, z) 단면을 이어 쌓은 계단 축 — 축 방향 z */
function steppedZ(steps: { r: number; z0: number; z1: number }[], mat: THREE.Material): THREE.Mesh {
  const prof: V2[] = [[0, steps[0]!.z0]];
  for (const s of steps) prof.push([s.r, s.z0], [s.r, s.z1]);
  prof.push([0, steps[steps.length - 1]!.z1]);
  const geo = lathe(prof, 32);
  geo.rotateX(Math.PI / 2);
  return mesh(geo, mat);
}

/** 구멍·단면 윤곽(r, z)을 z 축 회전체로 */
function profileZ(prof: V2[], mat: THREE.Material, segs = 64): THREE.Mesh {
  const geo = lathe(prof, segs);
  geo.rotateX(Math.PI / 2);
  return mesh(geo, mat);
}

function at(g: THREE.Object3D, p: V2, z = 0): THREE.Object3D {
  g.position.set(p[0], p[1], z);
  return g;
}

const smooth = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

// ─────────────────────────── 모형 ───────────────────────────

export class WallClock implements ClockModel {
  readonly kind = 'wall' as const;
  readonly root = new THREE.Group();
  readonly realPeriod = REAL_PERIOD;
  readonly wheels = WHEELS;
  readonly hasSecondHand = false;

  private readonly flip = new Flipper();
  private layout!: ReturnType<typeof clickLayout>;
  private pivot: V2 = [0, 0];
  private post: V2 = [0, 0];
  private readonly kit = new THREE.Group();
  private readonly stand = new THREE.Group();
  private readonly reg = new PartRegistry<WallPart>();

  // 움직이는 묶음
  private readonly grpE = new THREE.Group();
  private readonly grpT = new THREE.Group();
  private readonly grpC = new THREE.Group();
  private readonly grpG = new THREE.Group(); // 대륜 + 걸쇠
  private readonly grpB = new THREE.Group(); // 통 + 통 축 + 래칫 + 크랭크
  private readonly grpCanon = new THREE.Group();
  private readonly grpM = new THREE.Group();
  private readonly grpHour = new THREE.Group();
  private readonly grpA = new THREE.Group(); // 닻 + 진자
  private handHour!: THREE.Mesh;
  private handMin!: THREE.Mesh;
  private click!: THREE.Mesh;
  private spring!: Link;
  private cord!: Link;
  private weight!: THREE.Mesh;
  private hook!: THREE.Mesh;
  private matK!: THREE.MeshStandardMaterial;
  private matH!: THREE.MeshStandardMaterial;
  private palletK!: THREE.Mesh;
  private palletH!: THREE.Mesh;
  private bob!: THREE.Mesh;
  private ratchetMesh!: THREE.Mesh;
  private barrelMesh!: THREE.Mesh;
  private canonPinion!: THREE.Mesh;

  // 상태
  private tau = 0;
  private phiFree = 0;
  private engaged = true;
  private lockPending = false;
  private freeRate = 0;
  private rho = 0;
  private thG0 = 0;
  private thC0 = 0;
  private thH0 = 0;
  private setOffset = 0;
  private handsRate = 0;
  private playing = false;
  private H = 0;
  private thG = 0;
  private winding: 'idle' | 'up' | 'back' = 'idle';
  private rhoPeak = 0;
  private rhoEnd = 0;
  private hPeak = 0;
  private rhoBack = 0;
  private backT = 0;
  private snap = {
    psi: 0,
    phiDeg: 0,
    holder: '' as '' | 'K' | 'H',
    justDropped: false,
    hand: { min: MIN0, hour: HOUR0 }
  };
  private worldDirty = true;
  private lastHolder = '';

  constructor() {
    // 대륜의 처음 각 → 걸쇠 배치(걸쇠를 월드 각 CLICK_WORLD 쪽에 둔다. 대륜은 거의 안 돌아 그 자리에 머문다)
    const ch0 = this.chain(state289(0).phi * D2R);
    const base = clickLayout(RAT, TIP_BASE, CLICK_L, 38);
    const baseAng = Math.atan2(base.P[1], base.P[0]);
    const tip = TIP_BASE + (CLICK_WORLD - ch0.thG - baseAng);
    this.layout = clickLayout(RAT, tip, CLICK_L, 38);
    this.pivot = this.layout.P;
    const rot = tip - TIP_BASE;
    const off: V2 = [0.5768 - base.P[0], 0.1654 - base.P[1]];
    this.post = [
      this.pivot[0] + off[0] * Math.cos(rot) - off[1] * Math.sin(rot),
      this.pivot[1] + off[0] * Math.sin(rot) + off[1] * Math.cos(rot)
    ];
    this.buildStand();
    this.buildPlates();
    this.buildEscapement();
    this.buildTrain();
    this.buildWinding();
    this.buildDial();

    this.kit.scale.setScalar(S);
    this.kit.position.set(-S * XC, KY, -S * ZC);
    this.stand.scale.setScalar(S);
    this.stand.position.copy(this.kit.position);
    this.flip.group.add(this.stand, this.kit);
    this.root.add(this.flip.group);
    this.root.name = 'wallClock';

    // 처음: 다 풀린 채 멈춤, 시각 10:08
    const ch = ch0;
    this.thG0 = ch.thG;
    this.thG = ch.thG;
    this.thC0 = ch.thCanon;
    this.thH0 = ch.thHour;
    this.refreshHolderLight('');
    this.apply();
  }

  // ───────────────────────── 조립 ─────────────────────────

  private add(key: WallPart, parent: THREE.Object3D, ...objs: THREE.Object3D[]): void {
    for (const o of objs) parent.add(o);
    this.reg.add(key, ...objs);
  }

  /** 돌림 받침 + 벽판(투명 아크릴 + 나무 테두리) + 판 뒤 받침 기둥 */
  private buildStand(): void {
    const floorY = W_BOT0 - LIFT / S;
    const baseTop = floorY + 0.2 / S;
    const discR = 2.75;
    const base = mesh(lathe(rodProfile(discR, floorY, baseTop, 0.04, 0.05), 96), wood(0x8a5a32));
    base.position.set(XC, 0, ZC);
    // 윗면에 얇은 놋쇠 돌림 고리(받침 윗면에 0.002 박음)
    const ring = mesh(lathe(rodProfile(discR * 0.5, baseTop - 0.002, baseTop + 0.03, 0.01, 0.01), 64), brass());
    ring.position.set(XC, 0, ZC);
    this.add('wall', this.stand, base, ring);

    const half = 2.45; // 벽판(투명)이 두 판(x −1.85~2.65)보다 늘 넓게
    const x0 = XC - half;
    const x1 = XC + half;
    const y0 = baseTop;
    const y1 = 3.55;
    const zc = (Z.wall[0] + Z.wall[1]) / 2;
    const glassPlate = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, Z.wall[1] - Z.wall[0]), acrylic(0.04));
    glassPlate.position.set((x0 + x1) / 2, (y0 + y1) / 2, zc);
    glassPlate.castShadow = false;
    const wm = wood(0xa8703c);
    const bar = (bx0: number, bx1: number, by0: number, by1: number): THREE.Mesh => {
      const m = mesh(new THREE.BoxGeometry(bx1 - bx0, by1 - by0, 0.06), wm);
      m.position.set((bx0 + bx1) / 2, (by0 + by1) / 2, zc);
      return m;
    };
    const fw = 0.1;
    this.add(
      'wall',
      this.stand,
      glassPlate,
      bar(x0 - fw, x1 + fw, y0 - 0.12, y0 + fw), // 아래(받침에 꽂힘)
      bar(x0 - fw, x1 + fw, y1 - 0.02, y1 + fw), // 위
      bar(x0 - fw, x0 + 0.02, y0, y1), // 왼쪽
      bar(x1 - 0.02, x1 + fw, y0, y1) // 오른쪽
    );
    // 벽판 받침 기둥: 뒷판 네 귀 ↔ 벽판(양끝 0.002 박음)
    for (const p of PILLARS) {
      const post = arborZ(0.06, Z.backPlate[1] - 0.002, Z.wall[0] + 0.002, brass());
      post.position.set(p[0], p[1], 0);
      this.add('wall', this.kit, post);
    }
  }

  private buildPlates(): void {
    const outline = roundRectPts(PL.x0, PL.y0, PL.x1, PL.y1, 0.15, 8);
    const inset = roundRectPts(PL.x0 + 0.02, PL.y0 + 0.02, PL.x1 - 0.02, PL.y1 - 0.02, 0.13, 8);
    const back = slabZ(outline, Z.backPlate[0], Z.backPlate[1], acrylic(0.04), [{ x: A[0], y: A[1], r: 0.06 }]);
    back.castShadow = false;
    this.add('backPlate', this.kit, back, acrylicRim(outline, inset, Z.backPlate[0], Z.backPlate[1]));
    // 앞판도 아크릴: 문자판 쪽에서 바퀴열·피니언이 보이게
    const front = slabZ(outline, Z.frontPlate[0], Z.frontPlate[1], acrylic(0.04));
    front.castShadow = false;
    this.add('frontPlate', this.kit, front, acrylicRim(outline, inset, Z.frontPlate[0], Z.frontPlate[1]));
    for (const p of PILLARS) {
      const post = arborZ(0.06, Z.frontPlate[1] - 0.002, Z.backPlate[0] + 0.002, brass());
      post.position.set(p[0], p[1], 0);
      this.add('pillars', this.kit, post);
    }
  }

  /** 탈진 바퀴 + 피니언 + 계단 축, 닻 묶음, 진자 */
  private buildEscapement(): void {
    // ── 탈진 묶음(원점 E, 그룹 각 = Φ) ──
    const g = this.grpE;
    g.position.set(E[0], E[1], 0);
    const outline = wheelOutline();
    const shape = shapeFrom(outline);
    for (let j = 0; j < 4; j++) shape.holes.push(annularSector(0.18, 0.6, (90 * j + 12) * D2R, (90 * j + 78) * D2R));
    shape.holes.push(circlePath(0, 0, 0.042));
    const geo = extrude(shape, 0.06, 0, 8);
    geo.translate(0, 0, 0.03);
    const wheel = mesh(geo, brass());
    wheel.name = 'wheel';
    const collar = tubeZ(0.042, 0.08, 0.058, 0.092, darkSteel(), 0.002);
    const mark = mesh(new THREE.BoxGeometry(0.12, 0.03, 0.004), paint(0xd03020));
    mark.position.set(0, 0.66, 0.061);
    mark.castShadow = false;
    const pinion = clockPinion(8, 0.03, -0.19, -0.09, 0.03);
    const arbor = steppedZ(
      [
        { r: 0.03, z0: -0.64, z1: -0.02 },
        { r: 0.042, z0: -0.02, z1: 0.09 },
        { r: 0.03, z0: 0.09, z1: 0.11 }
      ],
      steel()
    );
    g.add(wheel, collar, mark, pinion, arbor);
    this.reg.add('escWheel', wheel, collar, mark, pinion, arbor);
    this.reg.route(['sec', 'min', 'hour'], null, wheel, collar, mark, pinion, arbor);
    this.kit.add(g);

    // ── 닻 묶음(원점 A) ──
    const a = this.grpA;
    a.position.set(A[0], A[1], 0);
    const frame = slabZ(anchorFrameOutline(), -0.01, 0.07, darkSteel({ color: 0x8993a0 }), [{ x: 0, y: 0, r: 0.042 }]);
    const boss = tubeZ(0.042, 0.06, 0.068, 0.2, darkSteel({ color: 0x8993a0 }), 0.002);
    const po = palletOutlines(false);
    this.matK = steel();
    this.matH = steel();
    this.palletK = slabZ(po.K, -0.02, 0.08, this.matK);
    this.palletH = slabZ(po.H, -0.02, 0.08, this.matH);
    const shaft = steppedZ(
      [
        { r: 0.04, z0: -0.64, z1: -0.02 },
        { r: 0.042, z0: -0.02, z1: 0.2 },
        { r: 0.04, z0: 0.2, z1: 0.237 }
      ],
      steel()
    );
    a.add(frame, boss, this.palletK, this.palletH, shaft);
    this.reg.add('anchor', frame, boss, this.palletK, this.palletH, shaft);

    // 진자: 막대 y −0.05 → −4.4(보스에 박힘), z 0.15~0.18 / 추 놋쇠 원판 반지름 0.2, z 0.135~0.195
    const rod = mesh(new THREE.BoxGeometry(0.03, 4.35, 0.03), steel());
    rod.position.set(0, -0.05 - 4.35 / 2, 0.165);
    this.bob = discZ(0.2, 0.135, 0.195, brass(), 64);
    this.bob.position.set(0, -4.4, 0);
    a.add(rod, this.bob);
    this.reg.add('pendulum', rod, this.bob);
    this.kit.add(a);
  }

  /** 3번·2번·대륜 + 분침 통·분침 바퀴·시침 바퀴 */
  private buildTrain(): void {
    // ── 3번(T): 바퀴 60 m0.03 @Q1, 피니언 8 @Q2, 축 ──
    {
      const g = this.grpT;
      g.position.set(T[0], T[1], 0);
      const wheel = clockWheel(60, 0.03, { z0: -0.165, z1: -0.115, bore: 0.03 });
      const pinion = clockPinion(8, 0.03, -0.35, -0.25, 0.03);
      const arbor = arborZ(0.03, -0.64, 0.11);
      g.add(wheel, pinion, arbor);
      this.reg.add('third', wheel, pinion, arbor);
      this.reg.route(['min', 'hour'], null, wheel, pinion, arbor);
      this.kit.add(g);
    }
    // ── 2번(C): 바퀴 64 m0.03 @Q2, 피니언 8 m0.0275 @Q3, 축 0.035(분침 끝까지) ──
    {
      const g = this.grpC;
      g.position.set(C[0], C[1], 0);
      const wheel = clockWheel(64, 0.03, { z0: -0.325, z1: -0.275, bore: 0.035 });
      const pinion = clockPinion(8, 0.0275, -0.51, -0.41, 0.035);
      const arbor = arborZ(0.035, -0.995, 0.11);
      g.add(wheel, pinion, arbor);
      this.reg.add('centre', wheel, pinion, arbor);
      this.reg.route(['min', 'hour'], 'min', wheel, pinion, arbor);
      this.kit.add(g);
    }
    // ── 대륜(G): 96 m0.0275 @Q3, webR 0.70, 구멍 = 통 축 0.045 — 통 축 위에서 헛돈다 ──
    {
      const g = this.grpG;
      g.position.set(G[0], G[1], 0);
      const wheel = clockWheel(96, 0.0275, { z0: -0.485, z1: -0.435, bore: 0.045, webR: 0.7, spokes: 6 });
      g.add(wheel);
      this.reg.add('great', wheel);

      // 걸쇠: 스터드 P(대륜 +z 면에 0.002 박음) + 몸통(z −0.43~−0.39) + 스프링 기둥 + 누름 스프링
      const stud = arborZ(0.025, -0.437, -0.378, steel());
      stud.position.set(this.pivot[0], this.pivot[1], 0);
      this.click = clickBody(CLICK_L, CLICK_W, -0.43, -0.39, 0.025, 1, steel());
      this.click.position.set(this.pivot[0], this.pivot[1], 0);
      const post = arborZ(0.02, -0.437, -0.388, steel());
      post.position.set(this.post[0], this.post[1], 0);
      this.spring = linkRod(0.008, steel({ color: 0xe9d9a8 }));
      g.add(stud, this.click, post, this.spring.mesh);
      this.reg.add('click', stud, this.click, post, this.spring.mesh);
      this.kit.add(g);
    }

    // ── 문자판 쪽 분침 통·분침 바퀴·시침 바퀴 ──
    {
      // 분침 통(피니언 10 m0.035 @R1 + 관 0.035~0.06, z −0.695~−0.995) — 2번 축 위에서 미끄럼
      const g = this.grpCanon;
      g.position.set(C[0], C[1], 0);
      this.canonPinion = clockPinion(MOTION_WORK.canon, 0.035, -0.745, -0.695, 0.035);
      const tube = tubeZ(0.035, 0.06, -0.995, -0.693, steel(), 0.002);
      g.add(this.canonPinion, tube);
      this.reg.add('canon', this.canonPinion, tube);
      this.reg.route(['min', 'hour'], 'min', this.canonPinion, tube);
      this.kit.add(g);
    }
    {
      // 분침 바퀴: 바퀴 30 @R1 + 피니언 8 @R2 + 사이 허브, 앞판에 박힌 스터드 축 0.03
      const g = this.grpM;
      g.position.set(M[0], M[1], 0);
      const wheel = clockWheel(MOTION_WORK.minWheel, 0.035, { z0: -0.745, z1: -0.695, bore: 0.03 });
      const pin = clockPinion(MOTION_WORK.minPinion, 0.035, -0.825, -0.775, 0.03);
      const hub = tubeZ(0.03, 0.05, -0.777, -0.743, brass(), 0.002);
      g.add(wheel, pin, hub);
      const stud = arborZ(0.03, -0.833, -0.64, steel());
      stud.position.set(M[0], M[1], 0);
      this.reg.add('minWheel', wheel, pin, hub, stud);
      this.reg.route(['hour'], 'hour', wheel, pin, hub, stud);
      this.kit.add(g, stud);
    }
    {
      // 시침 바퀴: 32 @R2 + 관 0.06~0.085(z −0.777~−0.955)
      const g = this.grpHour;
      g.position.set(C[0], C[1], 0);
      const wheel = clockWheel(MOTION_WORK.hourWheel, 0.035, { z0: -0.825, z1: -0.775, bore: 0.06 });
      const tube = tubeZ(0.06, 0.085, -0.955, -0.777, brass(), 0.002);
      g.add(wheel, tube);
      this.reg.add('hourWheel', wheel, tube);
      this.reg.route(['hour'], 'hour', wheel, tube);
      this.kit.add(g);
    }
  }

  /** 통 축·통·래칫·크랭크, 추와 줄 */
  private buildWinding(): void {
    const g = this.grpB;
    g.position.set(G[0], G[1], 0);
    // 통 축: 앞판 안 z −0.64 ~ 크랭크 끝 0.30
    const arbor = arborZ(0.045, -0.64, 0.3, steel());
    // 통: 몸통 반지름 0.30, 양끝 턱 0.36, z −0.38~−0.02 (구멍 = 축 반지름)
    const barrelProf: V2[] = [
      [0.045, -0.38],
      [0.36, -0.38],
      [0.36, -0.35],
      [0.3, -0.35],
      [0.3, -0.05],
      [0.36, -0.05],
      [0.36, -0.02],
      [0.045, -0.02],
      [0.045, -0.38]
    ];
    this.barrelMesh = profileZ(barrelProf, brass({ color: 0xc9a14a }), 72);
    // 줄이 감긴 모양: 가는 고리를 몸통에 0.004 박아 두른다
    const rope = plastic(0xc9b184, { roughness: 0.8 });
    const rings: THREE.Mesh[] = [];
    for (let z = -0.335; z <= -0.065 + 1e-6; z += 0.018) rings.push(tubeZ(0.296, 0.312, z - 0.007, z + 0.007, rope, 0.002));
    // 래칫: z −0.425~−0.38(통 턱 속에 0.002 박음)
    this.ratchetMesh = slabZ(RAT.outline, -0.425, -0.378, steel({ color: 0xdfe6ee }), [{ x: 0, y: 0, r: 0.045 }]);
    // 크랭크: 팔(z 0.26~0.30, 길이 0.30) + 축 끝 너트 + 손잡이(~0.42)
    const arm = slabZ(roundRectPts(-0.075, -0.04, 0.34, 0.04, 0.04, 6), 0.26, 0.3, darkSteel({ color: 0x77828f }), [{ x: 0, y: 0, r: 0.045 }]);
    const nut = discZ(0.07, 0.298, 0.318, darkSteel({ color: 0x77828f }), 32);
    const handle = arborZ(0.03, 0.298, 0.42, wood(0x9a6a3a));
    handle.position.set(0.3, 0, 0);
    g.add(arbor, this.barrelMesh, ...rings, this.ratchetMesh, arm, nut, handle);
    this.reg.add('barrel', arbor, this.barrelMesh, ...rings);
    this.reg.add('ratchet', this.ratchetMesh);
    this.reg.add('crank', arm, nut, handle);
    this.kit.add(g);

    // 추: 납색 원통 반지름 0.20 높이 0.55 + 위 고리, x = G.x + 0.31, z −0.19
    const wx = G[0] + 0.31;
    this.weight = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.55, 48), castIron());
    this.hook = mesh(new THREE.TorusGeometry(0.04, 0.01, 8, 24), steel());
    this.cord = linkRod(0.012, plastic(0xe7d6a6, { roughness: 0.7 }));
    this.weight.position.set(wx, 0, -0.19);
    this.hook.position.set(wx, 0, -0.19);
    this.add('weight', this.kit, this.weight, this.hook, this.cord.mesh);
  }

  /** 문자판 고리 + 기둥 4개 + 시침·분침 */
  private buildDial(): void {
    const ring = dialRing(1.28, 1.75, -0.91, -0.89);
    ring.position.set(C[0], C[1], 0);
    this.add('dial', this.kit, ring);
    const pm = brass();
    for (const deg of [45, 135, 225, 315]) {
      const px = C[0] + 1.5 * Math.cos(deg * D2R);
      const py = C[1] + 1.5 * Math.sin(deg * D2R);
      const post = arborZ(0.04, -0.892, -0.658, pm);
      post.position.set(px, py, 0);
      this.add('dial', this.kit, post);
    }
    this.handHour = clockHand(1.0, 0.25, 0.14, -0.955, -0.94, 0.085, 'spade');
    this.handMin = clockHand(1.5, 0.3, 0.09, -0.995, -0.98, 0.06, 'plain');
    at(this.handHour, C);
    at(this.handMin, C);
    this.add('handHour', this.kit, this.handHour);
    this.add('handMin', this.kit, this.handMin);
    this.reg.route(['hour'], 'hour', this.handHour);
    this.reg.route(['min'], 'min', this.handMin);
  }

  // ───────────────────────── 계산 ─────────────────────────

  /** 탈진 바퀴 누적 각 Φ(rad)에서 바퀴열 각 사슬 */
  private chain(phi: number): { th3: number; th2: number; thG: number; thCanon: number; thMin: number; thHour: number } {
    const th3 = meshAngle(E, 8, phi, T, 60);
    const th2 = meshAngle(T, 8, th3, C, 64);
    const thG = meshAngle(C, 8, th2, G, 96);
    const thCanon = th2 + this.setOffset;
    const thMin = meshAngle(C, MOTION_WORK.canon, thCanon, M, MOTION_WORK.minWheel);
    const thHour = meshAngle(M, MOTION_WORK.minPinion, thMin, C, MOTION_WORK.hourWheel);
    return { th3, th2, thG, thCanon, thMin, thHour };
  }

  private get pitch(): number {
    return RAT.pitch;
  }

  /** 걸쇠 풀이에 넘길 래칫 상대 각(잠금 자리가 정확한 경계에 걸리지 않게 LOCK_EPS 를 더한다) */
  private rhoSolve(): number {
    return this.rho + this.layout.rho0 + LOCK_EPS;
  }

  update(dt: number, speed: number, playing: boolean): void {
    this.flip.update(dt);
    this.playing = playing;
    this.setOffset += this.handsRate * HANDS_RATE * dt;

    // ── 똑딱임 / 헛돎 ──
    const movable = playing && this.H > 0;
    if (this.engaged) {
      if (movable) this.tau += dt * speed * (2 / REAL_PERIOD);
    } else if (this.lockPending) {
      const target = Math.ceil(this.phiFree / 12 - 1e-9) * 12;
      if (movable) {
        this.freeRate = Math.min(PHI_FREE_MAX, this.freeRate + (PHI_FREE_MAX / PHI_FREE_ACCEL) * dt);
        this.phiFree = Math.min(target, this.phiFree + this.freeRate * dt);
      } else {
        this.phiFree = target;
      }
      if (this.phiFree >= target - 1e-9) this.relock(target);
    } else if (movable) {
      this.freeRate = Math.min(PHI_FREE_MAX, this.freeRate + (PHI_FREE_MAX / PHI_FREE_ACCEL) * dt);
      this.phiFree += this.freeRate * dt;
    } else {
      this.freeRate = 0;
    }

    // ── 각 계산 ──
    const st = state289(this.tau);
    const phiDeg = st.phi + this.phiFree;
    const ch = this.chain(phiDeg * D2R);
    this.thG = ch.thG;

    // ── 감기 ──
    this.stepWinding(dt);

    // 줄 감긴 양 H = (대륜 각 변화) + ρ — 0 아래로는 내려가지 않는다(다 풀리면 멈춤)
    let H = ch.thG - this.thG0 + this.rho;
    if (H < 0) {
      this.thG0 = ch.thG + this.rho;
      H = 0;
    }
    this.H = H;

    this.snap.psi = st.psi;
    this.snap.phiDeg = phiDeg;
    this.snap.holder = this.engaged ? st.holder : '';
    this.snap.justDropped = this.engaged && playing && H > 0 && st.justDropped;
    this.snap.hand.min = ch.thCanon - this.thC0 + MIN0;
    this.snap.hand.hour = ch.thHour - this.thH0 + HOUR0;
    this.apply(ch, st.psi, st.holder);
  }

  private relock(target: number): void {
    this.phiFree = target;
    this.lockPending = false;
    this.engaged = true;
    this.freeRate = 0;
    this.reg.setForcedHidden('anchor', false);
    this.reg.setForcedHidden('pendulum', false);
  }

  /** 감기 진행(80°/s). 목표 + 약간까지 감았다가 0.15초에 잠금 자리로 되돌린다 */
  private stepWinding(dt: number): void {
    const p = this.pitch;
    if (this.winding === 'up') {
      this.rho = Math.min(this.rhoPeak, this.rho + WIND_RATE * dt);
      if (this.rho >= this.rhoPeak - 1e-12) {
        this.rhoEnd = Math.floor((this.rhoPeak + LOCK_EPS) / p + 1e-9) * p;
        this.rhoBack = this.rhoPeak;
        this.hPeak = this.thG - this.thG0 + this.rho;
        this.backT = 0;
        this.winding = 'back';
      }
    } else if (this.winding === 'back') {
      this.backT = Math.min(1, this.backT + dt / WIND_BACK);
      const e = smooth(this.backT);
      this.rho = this.rhoBack + (this.rhoEnd - this.rhoBack) * e;
      const h = this.hPeak + (FULL - this.hPeak) * e;
      this.thG0 = this.thG + this.rho - h;
      if (this.backT >= 1) this.winding = 'idle';
    }
  }

  /** 모든 묶음의 각·위치를 놓는다 */
  private apply(ch?: ReturnType<WallClock['chain']>, psiDeg?: number, holder?: string): void {
    const c = ch ?? this.chain(0);
    const psi = psiDeg ?? 0;
    this.grpE.rotation.z = this.snap.phiDeg * D2R;
    this.grpT.rotation.z = c.th3;
    this.grpC.rotation.z = c.th2;
    this.grpG.rotation.z = c.thG;
    this.grpB.rotation.z = c.thG + this.rhoSolve();
    this.grpCanon.rotation.z = c.thCanon;
    this.grpM.rotation.z = c.thMin;
    this.grpHour.rotation.z = c.thHour;
    this.grpA.rotation.z = psi * D2R;
    this.handHour.rotation.z = this.snap.hand.hour;
    this.handMin.rotation.z = this.snap.hand.min;

    // 잡은 팔레트 표시
    const h = this.engaged ? (holder ?? '') : '';
    if (h !== this.lastHolder) this.refreshHolderLight(h);

    // 걸쇠: 끝점이 래칫 윤곽 위에 앉는 각
    const k = solveClick(RAT, this.pivot, CLICK_L, this.rhoSolve(), this.layout.kIn, this.layout.kOut);
    this.click.rotation.z = k;
    // 누름 스프링: 기둥 ↔ 걸쇠 몸통 가장자리(기둥 쪽 변) 35% 자리
    const cs = Math.cos(k);
    const sn = Math.sin(k);
    const dx = this.post[0] - this.pivot[0];
    const dy = this.post[1] - this.pivot[1];
    const yl = -sn * dx + cs * dy; // 기둥의 걸쇠 로컬 y
    const L = CLICK_L;
    const w = CLICK_W;
    const lx = 0.35 * L;
    const ly = yl >= 0 ? 0.34 * w - 0.004 : -0.325 * w + 0.004;
    const pa = new THREE.Vector3(this.post[0], this.post[1], -0.41);
    const pb = new THREE.Vector3(this.pivot[0] + cs * lx - sn * ly, this.pivot[1] + sn * lx + cs * ly, -0.41);
    this.spring.set(pa, pb);

    // 추와 줄
    const bottom = W_BOT0 + 0.3 * this.H;
    const wx = G[0] + 0.31;
    this.weight.position.set(wx, bottom + 0.275, -0.19);
    const topY = bottom + 0.55;
    this.hook.position.set(wx, topY + 0.04, -0.19);
    this.cord.set(new THREE.Vector3(wx, G[1], -0.19), new THREE.Vector3(wx, topY + 0.075, -0.19));

    this.worldDirty = true;
  }

  private refreshHolderLight(h: string): void {
    this.lastHolder = h;
    this.matK.emissive.setHex(h === 'K' ? 0xb36b00 : 0x000000);
    this.matH.emissive.setHex(h === 'H' ? 0xb36b00 : 0x000000);
    this.matK.emissiveIntensity = h === 'K' ? 1 : 0;
    this.matH.emissiveIntensity = h === 'H' ? 1 : 0;
  }

  // ───────────────────────── 조작 ─────────────────────────

  startWinding(): void {
    if (this.winding !== 'idle') return;
    if (this.H >= FULL - 0.05 * D2R) return;
    this.rhoPeak = this.rho + (FULL - this.H) + WIND_OVER;
    this.winding = 'up';
  }

  unwind(): void {
    this.settleWinding();
    const p = this.pitch;
    const H = Math.max(0, this.thG - this.thG0 + this.rho);
    const n = Math.floor(H / p + 1e-9);
    const rem = H - n * p;
    this.rho -= n * p;
    this.thG0 += rem;
    this.H = 0;
    this.apply(this.chainNow(), this.currentPsi(), this.snap.holder);
  }

  windFull(): void {
    this.settleWinding();
    const H = Math.max(0, this.thG - this.thG0 + this.rho);
    const target = this.rho + (FULL - H);
    this.rho = Math.max(this.rho, Math.floor(target / this.pitch + 1e-9) * this.pitch);
    this.thG0 = this.thG + this.rho - FULL;
    this.H = FULL;
    this.apply(this.chainNow(), this.currentPsi(), this.snap.holder);
  }

  /** 감는 중이면 그 자리에서 잠금 자리로 정리 */
  private settleWinding(): void {
    if (this.winding === 'idle') return;
    this.rho = Math.floor((this.rho + LOCK_EPS) / this.pitch + 1e-9) * this.pitch;
    this.winding = 'idle';
  }

  private chainNow(): ReturnType<WallClock['chain']> {
    const st = state289(this.tau);
    return this.chain((st.phi + this.phiFree) * D2R);
  }

  private currentPsi(): number {
    return state289(this.tau).psi;
  }

  setEngaged(on: boolean): void {
    if (on) {
      if (this.engaged || this.lockPending) return;
      this.lockPending = true;
      return;
    }
    if (!this.engaged && !this.lockPending) return;
    this.engaged = false;
    this.lockPending = false;
    this.freeRate = 0;
    this.reg.setForcedHidden('anchor', true);
    this.reg.setForcedHidden('pendulum', true);
  }

  setHandsTurn(rate: number): void {
    this.handsRate = Math.max(-4, Math.min(4, rate));
  }

  setSide(side: ClockSide, immediate = false): void {
    this.flip.setSide(side, immediate);
    this.worldDirty = true;
  }

  setFocus(focus: readonly PartKey[] | null, rest: RestMode): void {
    this.reg.setFocus(focus as readonly WallPart[] | null, rest);
  }

  setHandView(sel: HandSel): void {
    this.reg.setHand(sel === 'all' ? null : sel);
  }

  partVisible(part: PartKey): boolean {
    return this.reg.isVisible(part as WallPart);
  }

  state(): ClockState {
    const phi = this.snap.phiDeg;
    const ticking = this.playing && this.H > 0 && this.engaged;
    const minute = ((((this.snap.hand.min / TAU) % 1) + 1) % 1) * 60;
    const hour = ((((this.snap.hand.hour / TAU) % 1) + 1) % 1) * 12;
    const second = ((((phi / 6) % 60) + 60) % 60);
    return {
      wind: Math.max(0, Math.min(1, this.H / FULL)),
      winding: this.winding !== 'idle',
      ticking,
      engaged: this.engaged,
      holder: this.engaged ? this.snap.holder : '',
      justDropped: this.snap.justDropped,
      beats: Math.max(0, Math.floor(phi / 12)),
      swing: this.engaged ? this.snap.psi : 0,
      escAngle: Math.abs(phi),
      hour,
      minute,
      second,
      side: this.flip.facing()
    };
  }

  // ───────────────────────── 이름표 ─────────────────────────

  private syncWorld(): void {
    if (!this.worldDirty) return;
    this.root.updateMatrixWorld(true);
    this.worldDirty = false;
  }

  /** 묶음 g 의 로컬 점을 월드로 */
  private on(g: THREE.Object3D, x: number, y: number, z: number): (out: THREE.Vector3) => boolean {
    return (out) => {
      this.syncWorld();
      out.set(x, y, z).applyMatrix4(g.matrixWorld);
      return true;
    };
  }

  /** 키트 좌표 점을 월드로 */
  private kp(x: number, y: number, z: number): (out: THREE.Vector3) => boolean {
    return this.on(this.kit, x, y, z);
  }

  tags(): ClockTag[] {
    const rim = (c: V2, r: number, deg: number): [number, number] => [c[0] + r * Math.cos(deg * D2R), c[1] + r * Math.sin(deg * D2R)];
    const gp = rim(G, 1.2, 205);
    const cp = rim(C, 0.86, 215);
    const tp = rim(T, 0.8, 160);
    const bp = rim(M, 0.46, 60);
    const hp = rim(C, 0.48, 30);
    // 문자판: 문자판 쪽에서 볼 때 VII~VIII 사이 눈금 바깥 가장자리(−z 에서 볼 때 12 = +y, 시계 방향 → 키트 각 −52° 쪽)
    const dp = rim(C, 1.71, -52);
    const kpal = (deg: number, r: number): V2 => [r * Math.cos(deg * D2R), r * Math.sin(deg * D2R)];
    const pk = kpal(-40, 0.85);
    const ph = kpal(-140, 0.85);
    // 줄 감는 통 몸통(왼쪽 아래), 래칫 테(왼쪽) — 걸쇠(오른쪽 위)·손잡이와 떨어뜨린다
    const bar = rim(G, 0.29, 240);
    const rat = rim(G, 0.385, 165);
    const tag = (
      key: string,
      label: string,
      part: WallPart,
      face: ClockTag['face'],
      side: ClockTag['side'],
      priority: 1 | 2 | 3,
      atFn: (out: THREE.Vector3) => boolean
    ): ClockTag => ({ key, label, part, face, side, priority, at: atFn });

    // 우선순위: 전체 보기에서 꼭 보일 것만 1. 단계 핵심(걸쇠·래칫·팔레트 등)은 2(자리가 모자랄 때만 접힘), 판·기둥류만 3
    return [
      tag('weight', '추', 'weight', 'both', 'right', 1, (out) => {
        this.syncWorld();
        out.setFromMatrixPosition(this.weight.matrixWorld);
        return true;
      }),
      tag('barrel', '줄 감는 통', 'barrel', 'both', 'below', 2, this.kp(bar[0], bar[1], -0.2)),
      tag('ratchet', '래칫', 'ratchet', 'both', 'left', 2, this.kp(rat[0], rat[1], -0.4)),
      tag('click', '걸쇠', 'click', 'both', 'above', 2, (out) => {
        this.syncWorld();
        out.set(0.45 * CLICK_L, 0, -0.41).applyMatrix4(this.click.matrixWorld);
        return true;
      }),
      tag('crank', '감는 손잡이', 'crank', 'movement', 'right', 2, this.on(this.grpB, 0.3, 0, 0.42)),
      tag('great', '대륜 · 이 96', 'great', 'both', 'below', 1, this.kp(gp[0], gp[1], -0.46)),
      tag('centre', '2번 바퀴 · 이 64', 'centre', 'both', 'left', 1, this.kp(cp[0], cp[1], -0.3)),
      tag('third', '3번 바퀴 · 이 60', 'third', 'both', 'left', 1, this.kp(tp[0], tp[1], -0.14)),
      tag('esc', '탈진 바퀴 · 이 30', 'escWheel', 'both', 'right', 1, this.on(this.grpE, 0, 0.66, 0.06)),
      tag('anchor', '닻', 'anchor', 'movement', 'above', 1, this.on(this.grpA, 0, 0, 0.2)),
      tag('palK', '오른쪽 팔레트', 'anchor', 'movement', 'right', 2, this.on(this.grpA, pk[0], pk[1], 0.08)),
      tag('palH', '왼쪽 팔레트', 'anchor', 'movement', 'left', 2, this.on(this.grpA, ph[0], ph[1], 0.08)),
      tag('pend', '진자', 'pendulum', 'both', 'left', 1, this.on(this.grpA, 0, -4.4, 0.195)),
      tag('canon', '분침 통', 'canon', 'dial', 'left', 2, this.on(this.grpCanon, 0.15, 0, -0.745)),
      tag('minW', '분침 바퀴', 'minWheel', 'dial', 'right', 2, this.on(this.grpM, bp[0] - M[0], bp[1] - M[1], -0.745)),
      tag('hourW', '시침 바퀴', 'hourWheel', 'dial', 'below', 2, this.on(this.grpHour, hp[0] - C[0], hp[1] - C[1], -0.825)),
      tag('hourH', '시침', 'handHour', 'dial', 'above', 2, this.on(this.handHour, 0, 0.7, -0.955)),
      tag('minH', '분침', 'handMin', 'dial', 'right', 2, this.on(this.handMin, 0, 1.15, -0.995)),
      tag('dial', '문자판', 'dial', 'dial', 'below', 2, this.kp(dp[0], dp[1], -0.91)),
      tag('front', '앞판(투명)', 'frontPlate', 'dial', 'left', 3, this.kp(-1.6, 2.55, -0.66)),
      tag('back', '뒷판(투명)', 'backPlate', 'movement', 'left', 3, this.kp(-1.6, 2.5, 0.125))
    ];
  }

  // ───────────────────────── 카메라 ─────────────────────────

  /** 키트 점 → 월드(돌린 뒤인지 반영) */
  private world(x: number, y: number, z: number, flipped: boolean): [number, number, number] {
    const lx = (x - XC) * S;
    const lz = (z - ZC) * S;
    const wy = y * S + KY;
    return flipped ? [-lx, wy, -lz] : [lx, wy, lz];
  }

  /** 가운데 centre(키트)·보이게 할 높이 h(키트)를 화면 높이의 약 60% 로 보는 시점 — 카메라는 늘 +z 쪽 */
  private fit(cx: number, cy: number, cz: number, h: number, portrait: boolean, flipped = false, az = 20, el = 10): CameraView {
    const t = this.world(cx, cy, cz, flipped);
    const visible = (h * S) / 0.6;
    let d = visible / 2 / Math.tan((20 * Math.PI) / 180);
    if (portrait) d *= 1.3;
    const a = az * D2R;
    const e = el * D2R;
    const pos: [number, number, number] = [t[0] + d * Math.sin(a) * Math.cos(e), t[1] + d * Math.sin(e), t[2] + d * Math.cos(a) * Math.cos(e)];
    return { pos, target: [t[0], t[1], t[2]] };
  }

  view(stage: number, portrait: boolean): CameraView {
    switch (stage) {
      case 0:
        return this.fit(1.3, -0.95, -0.2, 4.1, portrait, false, 22, 9);
      case 1:
        // 문자판 쪽에서: 대륜 + 2번 피니언 맞물림이 가운데, 통과 추도 보이게
        return this.fit(0.85, -0.4, -0.4, 3.8, portrait, true, 16, 9);
      case 2:
        // 문자판 쪽에서: 대륜·2번·3번·탈진 바퀴 전체
        return this.fit(0.42, 0.5, -0.4, 4.8, portrait, true, 16, 9);
      case 3:
        return this.fit(0, 2.3, 0.0, 2.3, portrait, false, 18, 9);
      case 4:
        return this.fit(0, 0.6, 0.1, 5.5, portrait, false, 18, 9);
      case 5:
        return this.fit(C[0], C[1], -0.9, 3.7, portrait, true, 16, 8);
      default:
        return this.fit(XC, 0.35, ZC, 7.6, portrait, false, 20, 10);
    }
  }

  // ───────────────────────── 정리 ─────────────────────────

  dispose(): void {
    this.reg.dispose();
    disposeTree(this.root);
  }
}

