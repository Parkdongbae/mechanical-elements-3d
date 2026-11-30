// 탐구 실험실 '탈진기 시계' — 회중시계 모형(19세기 열쇠 감기식, 레버 탈진기, 크게 키운 모형). 계획서 docs/clock-lab-plan.md 3·4·11-3절.
// 좌표: 키트 좌표(+z = 기계 쪽 = 시계 뒷면, −z = 문자판 쪽). 구조 = root → Flipper.group(y 회전) → kit(scale 0.6, 원점 = 판 중심 C)
//   → movement(C 둘레로 z 회전) → og(원래 좌표로 쓰기 위해 −C 만큼 옮긴 묶음). 문자판·바늘·테두리는 kit 에 직접(돌린 뒤 좌표).
// 탈진 접촉은 kit/k296 의 state296(밸런스 각만 시간표) 을 그대로 쓰고, 바퀴열은 meshAngle 사슬로 탈진 바퀴 누적 각 Φ 에 묶는다.

import * as THREE from 'three';
import { aluminum, brass, darkSteel, paint, steel, wood } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { annularSector, circlePath, extrude, lathe, mesh, rodProfile, shapeFrom } from '../../models/parts/geom';
import { meshAngle } from '../../mm507/kit/gear';
import { K296, balance296, bankPins296, lever296, state296, wheelOutline296 } from '../../mm507/kit/k296';
import type { CameraView } from '../../scene/SceneSetup';
import {
  D2R,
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
  circlePts2,
  clockWheel,
  dialRing,
  disposeTree,
  discZ,
  linkRod,
  makeRatchet,
  ringZ,
  roundRectPts,
  slabZ,
  solveClick,
  spiralRibbon,
  tubeZ,
  type SpiralRibbon,
  type V2
} from './common';
import type { ClockModel, ClockSide, ClockState, ClockTag, HandSel, PartKey, PocketPart, RestMode, WheelRow } from './types';

const TAU = Math.PI * 2;

// ─────────────────────────── 치수 ───────────────────────────

const W: V2 = K296.W;
const B: V2 = K296.B;
const D: V2 = K296.D;
const pol = (c: V2, r: number, deg: number): V2 => [c[0] + r * Math.cos(deg * D2R), c[1] + r * Math.sin(deg * D2R)];
/** 축 위치(돌리기 전 좌표) — 3-1 표. W 에서 사슬로 정확히 계산 */
const F: V2 = pol(W, 0.85, 275);
const T: V2 = pol(F, 0.85, 210);
const C: V2 = pol(T, 0.9, 100);
const BAR: V2 = pol(C, 1.125, 185);
/** 묶음을 C 둘레로 돌리는 각: F 가 C 바로 아래(−y)로 */
const ALPHA = -Math.PI / 2 - Math.atan2(F[1] - C[1], F[0] - C[0]);
const DF = Math.hypot(F[0] - C[0], F[1] - C[1]);
const COSA = Math.cos(ALPHA);
const SINA = Math.sin(ALPHA);
/** 돌리기 전 점 → 돌린 뒤 kit 좌표(C 원점) */
const rotK = (o: V2): V2 => {
  const x = o[0] - C[0];
  const y = o[1] - C[1];
  return [x * COSA - y * SINA, x * SINA + y * COSA];
};

const M0: V2 = [0, 0.6]; // 분침 바퀴(kit)
const C0: V2 = [0, 0]; // 2번 축(kit)
const F0: V2 = [0, -DF]; // 초침 축(kit)

const KIT_SCALE = 0.6;
const KIT_Y = 0.45 + 2.6 * KIT_SCALE; // 판 아래 끝(C.y − 2.6)이 바닥에서 0.45 위
const RAT_N = 18;
const RAT_PITCH = TAU / RAT_N;
const WMAX = 4 * Math.PI; // 720°
/** 잠금 자리에서 걸쇠 끝을 뿌리 구석에서 이만큼 등 쪽으로 들어 올려 푼다(정확히 구석이면 값이 튄다) */
const LOCK_EPS = 0.5 * D2R;
const WIND_RATE = (150 * Math.PI) / 180;
const HAND_TURN = 3 * Math.PI; // 분침 돌리기: 초당 1.5 바퀴

/** 걸쇠·스프링 기둥의 BAR 기준 위치 */
const STUD_REL: V2 = [-1.9781 - -1.689, 0.1774 - 0.7365];
const POST_REL: V2 = [-2.1008 - -1.689, 0.3001 - 0.7365];

// ─────────────────────────── 작은 도우미 ───────────────────────────

/** 계단 축: [반지름, z0, z1] 목록(z 가 커지는 차례) */
function steppedArbor(steps: [number, number, number][], mat: THREE.Material = steel()): THREE.Mesh {
  const first = steps[0]!;
  const last = steps[steps.length - 1]!;
  const pts: [number, number][] = [[0, first[1]]];
  for (const [r, z0, z1] of steps) pts.push([r, z0], [r, z1]);
  pts.push([0, last[2]]);
  const geo = lathe(pts, 32);
  geo.rotateX(Math.PI / 2);
  return mesh(geo, mat);
}

function at(m: THREE.Object3D, x: number, y: number, z = 0): THREE.Object3D {
  m.position.set(x, y, z);
  return m;
}

/** 원점이 축 위치인 묶음 */
function axisGroup(p: V2): THREE.Group {
  const g = new THREE.Group();
  g.position.set(p[0], p[1], 0);
  return g;
}

function addAll(g: THREE.Object3D, ...objs: THREE.Object3D[]): void {
  for (const o of objs) g.add(o);
}

// ─────────────────────────── 모형 ───────────────────────────

export class PocketWatch implements ClockModel {
  readonly kind = 'pocket' as const;
  readonly root = new THREE.Group();
  readonly realPeriod = 0.4;
  readonly hasSecondHand = true;
  readonly wheels: WheelRow[] = [
    { name: '태엽통(대륜)', teeth: 80, pinion: 0, secPerTurn: 28800 },
    { name: '2번 바퀴', teeth: 64, pinion: 10, secPerTurn: 3600 },
    { name: '3번 바퀴', teeth: 60, pinion: 8, secPerTurn: 450 },
    { name: '4번 바퀴', teeth: 60, pinion: 8, secPerTurn: 60 },
    { name: '탈진 바퀴', teeth: 20, pinion: 8, secPerTurn: 8 }
  ];

  private readonly flipper = new Flipper();
  private readonly reg = new PartRegistry<PocketPart>();
  private readonly kit = new THREE.Group();
  private readonly og = new THREE.Group(); // 돌리기 전 좌표 묶음(원점 = 기존 좌표 원점)
  private readonly ribbons: SpiralRibbon[] = [];
  private readonly keyG = new THREE.Group();

  // 움직이는 묶음
  private readonly escG: THREE.Group;
  private readonly fourG: THREE.Group;
  private readonly threeG: THREE.Group;
  private readonly twoG: THREE.Group;
  private readonly barG: THREE.Group;
  private readonly arborG: THREE.Group;
  private readonly hookHolder: THREE.Group;
  private readonly leverG: THREE.Group;
  private readonly balG: THREE.Group;
  private readonly clickG: THREE.Group;
  private readonly minTubeG: THREE.Group;
  private readonly minWheelG: THREE.Group;
  private readonly hourWheelG: THREE.Group;
  private readonly secHand: THREE.Mesh;
  private readonly hourHand: THREE.Mesh;
  private readonly minHand: THREE.Mesh;
  private readonly spring: SpiralRibbon;
  private readonly hair: SpiralRibbon;
  private readonly springRod: ReturnType<typeof linkRod>;
  private readonly matE: THREE.MeshPhysicalMaterial;
  private readonly matX: THREE.MeshPhysicalMaterial;
  private readonly matPin: THREE.MeshStandardMaterial;
  private readonly matEsc: THREE.MeshStandardMaterial;

  // 걸쇠 풀이
  private readonly ratchet = makeRatchet(RAT_N, 0.365, 0.42, -1);
  private readonly clickP: V2;
  private readonly clickL: number;
  private readonly clickW = 0.12;
  private readonly clickKIn: number;
  private readonly clickKOut: number;
  private readonly rho0: number;
  /** 걸쇠가 이끝을 넘어 '딸깍' 떨어지는 때 잠금 자리에서 더 감아야 하는 각(rad) */
  private readonly delta: number;

  // 시간·상태
  private tau = 0;
  private phiFree = 0;
  private freeVel = 0;
  private engaged = true;
  private reengaging = false;
  private ticking = false;
  private st = state296(0);
  private w = 0;
  private lastSpringW = -1;
  private thB = 0;
  private thBRef = 0;
  private arborAngle = 0;
  private arborRef = 0;
  private windPhase: 'idle' | 'go' | 'back' = 'idle';
  private windTarget = 0;
  private windFrom = 0;
  private windT = 0;
  private handsRate = 0;
  private setOffset = 0;
  private hourOff = 0;
  private th4k0 = 0;
  private thHour = 0;
  private thMin = 0;
  private th4k = 0;
  private phiRad = 0;

  private readonly tagList: ClockTag[] = [];

  constructor() {
    const kit = this.kit;
    const og = this.og;
    const movement = new THREE.Group();
    movement.rotation.z = ALPHA;
    og.position.set(-C[0], -C[1], 0);
    movement.add(og);
    kit.add(movement);
    kit.scale.setScalar(KIT_SCALE);
    kit.position.set(0, KIT_Y, 0);
    this.flipper.group.add(kit);
    this.root.add(this.flipper.group);

    // ── 판 ──
    const mainPlate = discZ(2.5, -0.88, -0.82, aluminum(), 128);
    const topPlate = discZ(2.5, -0.35, -0.3, acrylic(0.05), 128);
    topPlate.castShadow = false;
    const topRim = acrylicRim(circlePts2(2.5, 128), circlePts2(2.48, 128), -0.35, -0.3);
    kit.add(mainPlate, topPlate, topRim);
    const pillars = new THREE.Group();
    for (const p of [[0.7186, 1.9145], [-2.3697, 1.8746], [-0.2141, -1.1744]] as V2[]) {
      pillars.add(at(discZ(0.06, -0.822, -0.348, brass(), 24), p[0], p[1]));
    }
    og.add(pillars);

    // ── 탈진 바퀴(윤곽 k296, 창 3개·허브 칼라·빨간 표시 — 태엽통·노란 막대 없음) ──
    this.escG = axisGroup(W);
    {
      const shape = shapeFrom(wheelOutline296());
      for (let j = 0; j < 3; j++) shape.holes.push(annularSector(0.18, 0.6, (120 * j + 20) * D2R, (120 * j + 100) * D2R));
      shape.holes.push(circlePath(0, 0, 0.042));
      const geo = extrude(shape, 0.06, 0, 8);
      geo.translate(0, 0, 0.03);
      this.matEsc = brass({ color: 0xe0b040 });
      const wheel = mesh(geo, this.matEsc);
      wheel.name = 'wheel';
      const colGeo = lathe(
        [[0.042, 0.058], [0.08, 0.058], [0.08, 0.09], [0.042, 0.09], [0.042, 0.058]],
        40
      );
      colGeo.rotateX(Math.PI / 2);
      const collar = mesh(colGeo, darkSteel());
      const red = mesh(new THREE.BoxGeometry(0.1, 0.03, 0.004), paint(0xd03020));
      red.position.set(0, 0.66, 0.06);
      red.name = 'mark';
      const pinion = clockPinion(8, 0.025, -0.79, -0.71, 0.03);
      const arbor = steppedArbor([
        [0.03, -0.86, -0.02],
        [0.042, -0.02, 0.09],
        [0.03, 0.09, 0.12],
        [0.052, 0.12, 0.135]
      ]);
      addAll(this.escG, wheel, collar, red, pinion, arbor);
    }
    og.add(this.escG);

    // ── 레버 + 축 + 보스, 멈춤 핀 ──
    this.leverG = lever296();
    this.leverG.position.set(B[0], B[1], 0);
    this.leverG.add(arborZ(0.035, -0.32, 0.12, steel()));
    this.matE = this.leverG.userData.matEntry as THREE.MeshPhysicalMaterial;
    this.matX = this.leverG.userData.matExit as THREE.MeshPhysicalMaterial;
    const leverBoss = at(discZ(0.06, -0.302, -0.24, darkSteel(), 32), B[0], B[1]);
    const bank = bankPins296();
    bank.position.z = -0.002; // 윗판 속에 0.002 박음
    og.add(this.leverG, leverBoss, bank);

    // ── 밸런스 + 전용 보스, 헤어스프링 + 스터드 ──
    this.balG = balance296();
    this.balG.position.set(D[0], D[1], 0);
    this.matPin = this.balG.userData.pinMat as THREE.MeshStandardMaterial;
    const balBoss = at(discZ(0.07, -0.302, -0.23, darkSteel(), 32), D[0], D[1]);
    og.add(this.balG, balBoss);

    const STUD: V2 = [-1.14, 2.1211];
    const hairMat = paint(0x3563c8, { metalness: 0.5, roughness: 0.35 });
    this.hair = spiralRibbon(160, 0.008, -0.21, -0.19, hairMat);
    this.ribbons.push(this.hair);
    const hairG = axisGroup(D);
    hairG.add(this.hair.mesh);
    const hairStud = at(discZ(0.025, -0.302, -0.188, steel(), 24), STUD[0], STUD[1]);
    og.add(hairG, hairStud);
    this.studAngle = Math.atan2(STUD[1] - D[1], STUD[0] - D[0]);

    // ── 바퀴열 ──
    this.fourG = axisGroup(F);
    addAll(
      this.fourG,
      clockWheel(60, 0.025, { z0: -0.775, z1: -0.725, bore: 0.03 }),
      clockPinion(8, 0.025, -0.68, -0.6, 0.03),
      arborZ(0.03, -1.103, -0.32)
    );
    this.threeG = axisGroup(T);
    addAll(
      this.threeG,
      clockWheel(60, 0.025, { z0: -0.665, z1: -0.615, bore: 0.03 }),
      clockPinion(8, 0.025, -0.57, -0.49, 0.03),
      arborZ(0.03, -0.86, -0.32)
    );
    this.twoG = axisGroup(C);
    addAll(
      this.twoG,
      clockWheel(64, 0.025, { z0: -0.555, z1: -0.505, bore: 0.035 }),
      clockPinion(10, 0.025, -0.49, -0.4, 0.035),
      arborZ(0.035, -1.163, -0.32)
    );
    og.add(this.fourG, this.threeG, this.twoG);

    // ── 태엽통(대륜): 이 80 고리 + 바닥 + 벽 + 걸이 ──
    this.barG = axisGroup(BAR);
    {
      const teeth = slabZ(involuteOutline(80, 1.025, 0.96875, Math.PI / 80), -0.468, -0.42, brass(), [{ x: 0, y: 0, r: 0.93 }]);
      const wall = tubeZ(0.9, 0.94, -0.47, -0.37, brass(), 0.002);
      const floor = ringZ(0.05, 0.9, -0.47, -0.455, brass(), 128);
      const mark = mesh(new THREE.BoxGeometry(0.05, 0.03, 0.004), paint(0xd03020));
      mark.position.set(0.92, 0, -0.37);
      mark.name = 'mark';
      this.hookHolder = new THREE.Group();
      const hook = arborZ(0.018, -0.45, -0.38, steel());
      hook.position.set(0.9, 0, 0);
      this.hookHolder.add(hook);
      addAll(this.barG, teeth, wall, floor, mark, this.hookHolder);
    }
    og.add(this.barG);

    // ── 감기부: 태엽 축·허브·래칫·사각 축·열쇠·태엽 ──
    this.arborG = axisGroup(BAR);
    const keyG = this.keyG;
    {
      const shaft = arborZ(0.05, -0.86, -0.25);
      const hub = discZ(0.14, -0.45, -0.375, steel(), 48);
      const ratMesh = slabZ(
        this.ratchet.outline,
        -0.29,
        -0.25,
        steel({ color: 0xd8dde4 }),
        [
          { x: 0, y: 0, r: 0.05 },
          ...[0, 1, 2, 3, 4, 5].map((i) => ({ x: 0.245 * Math.cos((i * Math.PI) / 3), y: 0.245 * Math.sin((i * Math.PI) / 3), r: 0.088 }))
        ]
      );
      ratMesh.name = 'ratchetWheel';
      const shank = mesh(new THREE.BoxGeometry(0.08, 0.08, 0.25), steel());
      shank.position.z = -0.125;
      // 열쇠: 사각 축에 낀 관 + 납작한 손잡이(눈 두 개)
      const tube = arborZ(0.07, -0.16, 0.108, brass());
      const bow = slabZ(roundRectPts(-0.26, -0.07, 0.26, 0.07, 0.07, 10), 0.0, 0.1, brass(), [
        { x: -0.15, y: 0, r: 0.032 },
        { x: 0.15, y: 0, r: 0.032 }
      ]);
      keyG.add(tube, bow);
      // 감지 않은 처음 각에서 손잡이 긴 쪽이 걸쇠 반대쪽(스터드 방향의 반대)을 향하게 — 래칫의 걸쇠 쪽을 가리지 않는다
      keyG.rotation.z = Math.atan2(-STUD_REL[1], -STUD_REL[0]);
      this.arborG.add(shaft, hub, ratMesh, shank, keyG);
      this.ratMesh = ratMesh;
    }
    og.add(this.arborG);

    // 태엽(축 묶음의 자식 — 축과 함께 돈다)
    this.spring = spiralRibbon(300, 0.024, -0.447, -0.378, paint(0x1646c8, { metalness: 0.65, roughness: 0.3 }));
    this.ribbons.push(this.spring);
    this.arborG.add(this.spring.mesh);

    // ── 걸쇠 ──
    {
      const rr = this.ratchet.rRoot;
      const lift = 38 * D2R;
      const s2 = STUD_REL[0] * STUD_REL[0] + STUD_REL[1] * STUD_REL[1];
      // |P| = |STUD_REL| 가 되도록 걸쇠 길이를 푼다(P = 끝점 + L·(접선·cos + 반지름·sin))
      const L = -rr * Math.sin(lift) + Math.sqrt(s2 - rr * rr * Math.cos(lift) ** 2);
      const off = Math.atan2(L * Math.cos(lift), rr + L * Math.sin(lift)); // P 는 끝점 각보다 이만큼 +θ 쪽
      const tipAngle = Math.atan2(STUD_REL[1], STUD_REL[0]) - off;
      const lay = clickLayout(this.ratchet, tipAngle, L, 38);
      this.clickP = lay.P;
      this.clickL = L;
      this.clickKIn = lay.kIn;
      this.clickKOut = lay.kOut;
      this.rho0 = lay.rho0;
    }
    this.ratMesh.rotation.z = this.rho0; // solveClick 의 rho 에 rho0 를 더하므로 그림도 그만큼 돌려 둔다
    this.clickG = new THREE.Group();
    this.clickG.position.set(BAR[0] + this.clickP[0], BAR[1] + this.clickP[1], 0);
    this.clickG.add(clickBody(this.clickL, this.clickW, -0.29, -0.25, 0.028, -1, brass()));
    const studPos: V2 = [BAR[0] + this.clickP[0], BAR[1] + this.clickP[1]];
    const clickStud = new THREE.Group();
    clickStud.position.set(studPos[0], studPos[1], 0);
    clickStud.add(arborZ(0.028, -0.302, -0.24, steel()), discZ(0.05, -0.245, -0.238, steel(), 32));
    const postPos: V2 = [BAR[0] + POST_REL[0], BAR[1] + POST_REL[1]];
    const clickPost = at(arborZ(0.02, -0.302, -0.22, steel()), postPos[0], postPos[1]);
    this.springRod = linkRod(0.009, steel());
    og.add(this.clickG, clickStud, clickPost, this.springRod.mesh);
    this.postPos = postPos;

    // 처음 기준 값(처음은 w = 0, 풀림·멈춤)
    this.st = state296(0);
    this.phiRad = this.st.phi * D2R;
    this.thB = this.chain().thB;
    this.thBRef = this.thB;
    this.arborRef = this.arborAngle;
    this.delta = this.calcDelta();

    // ── 문자판 쪽(kit 직속, 돌린 뒤 좌표) ──
    this.minTubeG = new THREE.Group();
    addAll(
      this.minTubeG,
      clockPinion(MOTION_WORK.canon, 0.03, -0.955, -0.905, 0.06),
      tubeZ(0.036, 0.06, -1.16, -0.905, brass(), 0.002)
    );
    this.minWheelG = axisGroup(M0);
    addAll(
      this.minWheelG,
      clockWheel(MOTION_WORK.minWheel, 0.03, { z0: -0.955, z1: -0.905, bore: 0.03 }),
      clockPinion(MOTION_WORK.minPinion, 0.03, -1.025, -0.975, 0.03)
    );
    const minStud = at(arborZ(0.03, -1.034, -0.878, steel()), M0[0], M0[1]);
    const minStudHead = at(discZ(0.045, -1.04, -1.03, steel(), 24), M0[0], M0[1]);
    this.hourWheelG = new THREE.Group();
    addAll(
      this.hourWheelG,
      clockWheel(MOTION_WORK.hourWheel, 0.03, { z0: -1.025, z1: -0.975, bore: 0.085 }),
      tubeZ(0.065, 0.085, -1.125, -0.975, brass(), 0.002)
    );
    kit.add(this.minTubeG, this.minWheelG, minStud, minStudHead, this.hourWheelG);

    const dialG = dialRing(1.5, 2.4, -1.08, -1.06, { x: F0[0], y: F0[1], rIn: 0.3, rOut: 0.45 });
    const dialPosts = new THREE.Group();
    for (const a of [100, 220, 340]) {
      const p = pol(C0, 1.8, a);
      dialPosts.add(at(discZ(0.04, -1.062, -0.882, brass(), 20), p[0], p[1]));
    }
    dialPosts.add(at(discZ(0.03, -1.062, -0.882, brass(), 20), F0[0], F0[1] - 0.375));
    kit.add(dialG, dialPosts);

    this.secHand = clockHand(0.38, 0.12, 0.045, -1.1, -1.09, 0.03, 'plain');
    this.secHand.position.set(F0[0], F0[1], 0);
    this.hourHand = clockHand(1.35, 0.25, 0.2, -1.125, -1.115, 0.085, 'spade');
    this.minHand = clockHand(2.2, 0.35, 0.11, -1.16, -1.15, 0.06, 'plain');
    kit.add(this.secHand, this.hourHand, this.minHand);

    // ── 테두리·받침 ──
    {
      const ring = ringZ(2.498, 2.62, -1.09, -0.8, brass(), 160);
      const neck = mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.32, 24), brass());
      neck.position.set(0, 2.76, -0.945);
      const bow = mesh(new THREE.TorusGeometry(0.3, 0.05, 14, 40), brass());
      bow.position.set(0, 3.14, -0.945);
      kit.add(ring, neck, bow);
      // 받침(Flipper 안 — 함께 돈다): 둥근 나무 받침 + 테두리를 받치는 두 갈래 놋쇠 받침
      const baseGeo = lathe(rodProfile(1.5, 0, 0.12, 0.025, 0.04), 64);
      const base = mesh(baseGeo, wood());
      const stand = new THREE.Group();
      stand.add(base);
      const R = 2.62 * KIT_SCALE - 0.012;
      const zc = -0.945 * KIT_SCALE;
      for (const sx of [-1, 1]) {
        const phi = 38 * D2R;
        const cx = sx * R * Math.sin(phi);
        const cy = KIT_Y - R * Math.cos(phi);
        const rod = linkRod(0.04, brass());
        rod.set(new THREE.Vector3(cx, 0.1, zc), new THREE.Vector3(cx, cy, zc));
        const ball = mesh(new THREE.SphereGeometry(0.052, 18, 12), brass());
        ball.position.set(cx, cy, zc);
        stand.add(rod.mesh, ball);
      }
      this.flipper.group.add(stand);
      this.reg.add('case', ring, neck, bow, stand);
    }

    // ── 등록(키 순서 주의: 자식 메시가 먼저 쓰이는 키부터) ──
    const reg = this.reg;
    reg.add('spring', this.spring.mesh);
    reg.add('key', keyG);
    reg.add('ratchet', this.arborG);
    reg.add('barrel', this.barG);
    reg.add('click', this.clickG, clickStud, clickPost, this.springRod.mesh);
    reg.add('centre', this.twoG);
    reg.add('third', this.threeG);
    reg.add('fourth', this.fourG);
    reg.add('escWheel', this.escG);
    reg.route(['min', 'hour'], 'min', this.twoG);
    reg.route(['min', 'hour'], null, this.threeG);
    reg.route(['sec', 'min', 'hour'], 'sec', this.fourG);
    reg.route(['sec', 'min', 'hour'], null, this.escG);
    reg.add('lever', this.leverG, leverBoss);
    reg.add('bankPins', bank);
    reg.add('balance', this.balG, balBoss);
    reg.add('hairspring', hairG, hairStud);
    reg.add('canon', this.minTubeG);
    reg.add('minWheel', this.minWheelG, minStud, minStudHead);
    reg.add('hourWheel', this.hourWheelG);
    reg.add('handHour', this.hourHand);
    reg.add('handMin', this.minHand);
    reg.add('handSec', this.secHand);
    reg.route(['min', 'hour'], 'min', this.minTubeG);
    reg.route(['hour'], 'hour', this.minWheelG, minStud, minStudHead);
    reg.route(['hour'], 'hour', this.hourWheelG);
    reg.route(['hour'], 'hour', this.hourHand);
    reg.route(['min'], 'min', this.minHand);
    reg.route(['sec'], 'sec', this.secHand);
    reg.add('dial', dialG, dialPosts);
    reg.add('mainPlate', mainPlate);
    reg.add('topPlate', topPlate, topRim);
    reg.add('pillars', pillars);

    // 문자판 쪽 처음 각: 10:08:00
    this.thMin0();
    this.pose();
    this.buildTags();
    this.root.updateMatrixWorld(true);
  }

  // 생성자에서 쓰는 보조 값
  private readonly studAngle: number;
  private readonly postPos: V2;
  private readonly ratMesh: THREE.Mesh;

  /** 분침 통·시침 바퀴·초침 처음 각을 10:08:00 에 맞춘다 */
  private thMin0(): void {
    const ch = this.chain();
    const th2k = ch.th2 + ALPHA;
    this.setOffset = (8 * 6 * Math.PI) / 180 + 1e-5 - th2k; // 1e-5: 부동소수점 때문에 7분 59초로 읽히지 않게
    const thm = (8 * 6 * Math.PI) / 180;
    const thM = meshAngle(C0, MOTION_WORK.canon, thm, M0, MOTION_WORK.minWheel);
    const thH = meshAngle(M0, MOTION_WORK.minPinion, thM, C0, MOTION_WORK.hourWheel);
    this.hourOff = (((10 + 8 / 60) / 12) * TAU) - thH;
    this.th4k0 = ch.th4 + ALPHA;
  }

  private chain(): { th4: number; th3: number; th2: number; thB: number } {
    const th4 = meshAngle(W, 8, this.phiRad, F, 60);
    const th3 = meshAngle(F, 8, th4, T, 60);
    const th2 = meshAngle(T, 8, th3, C, 64);
    const thB = meshAngle(C, 10, th2, BAR, 80);
    return { th4, th3, th2, thB };
  }

  /** 지금 상태(tau·phiFree·arborAngle·setOffset)로 모든 묶음의 각·모양을 놓는다 */
  private pose(): void {
    const st = state296(this.tau);
    this.st = st;
    const phi = st.phi + this.phiFree;
    this.phiRad = phi * D2R;
    const { th4, th3, th2, thB } = this.chain();
    this.thB = thB;
    this.w = Math.max(0, thB - this.thBRef - (this.arborAngle - this.arborRef));

    this.balG.rotation.z = st.beta * D2R;
    this.leverG.rotation.z = st.lam * D2R;
    this.escG.rotation.z = this.phiRad;
    this.fourG.rotation.z = th4;
    this.threeG.rotation.z = th3;
    this.twoG.rotation.z = th2;
    this.barG.rotation.z = thB;
    this.arborG.rotation.z = this.arborAngle;

    // 태엽 걸이: 바깥 끝 각 = 통 각 + 상수
    const outer = this.arborAngle + 3.5 * TAU + this.w;
    this.hookHolder.rotation.z = outer - thB;

    // 태엽 모양(w 가 0.002 rad 이상 바뀔 때만)
    if (Math.abs(this.w - this.lastSpringW) > 0.002) {
      this.lastSpringW = this.w;
      const lam = Math.min(1, this.w / WMAX);
      const Th = 3.5 * TAU + this.w;
      // 다 감기면(λ=1) u 0~0.9 가 반지름 0.14~0.42 에 촘촘히, 마지막 10% 만 통 벽 걸이(0.88)로 뻗고,
      // 다 풀리면(λ=0) u 0.1~1 이 0.60~0.88 에 몰리고 첫 10% 만 축 허브로 이어진다. 두 모양을 섞어도 r(u) 는 늘 단조 증가.
      this.spring.set((u) => {
        const rW = u <= 0.9 ? 0.14 + 0.28 * (u / 0.9) : 0.42 + 0.46 * ((u - 0.9) / 0.1);
        const rU = u <= 0.1 ? 0.14 + 0.46 * (u / 0.1) : 0.6 + 0.28 * ((u - 0.1) / 0.9);
        return [(1 - lam) * rU + lam * rW, Th * u];
      });
    }

    // 헤어스프링: 바깥 끝 각 = 스터드 방향, 안 끝이 밸런스와 함께 돈다(총 각 2π·5 − β)
    {
      const Th = 5 * TAU - st.beta * D2R;
      const a1 = this.studAngle;
      this.hair.set((u) => [0.05 + 0.275 * u, a1 - Th * (1 - u)]);
    }

    // 걸쇠
    const rho = this.arborAngle + this.rho0 - LOCK_EPS;
    const kappa = solveClick(this.ratchet, this.clickP, this.clickL, rho, this.clickKIn, this.clickKOut);
    this.clickG.rotation.z = kappa;
    {
      const ca = Math.cos(kappa);
      const sa = Math.sin(kappa);
      const lx = 0.45 * this.clickL;
      const ly = 0.27 * this.clickW;
      const ax = BAR[0] + this.clickP[0] + lx * ca - ly * sa;
      const ay = BAR[1] + this.clickP[1] + lx * sa + ly * ca;
      this.springRod.set(new THREE.Vector3(this.postPos[0], this.postPos[1], -0.27), new THREE.Vector3(ax, ay, -0.27));
    }

    // 팔레트·충격 핀 강조
    this.matE.emissive.setHex(this.engaged && st.holder === 'entry' ? 0x661010 : 0x000000);
    this.matX.emissive.setHex(this.engaged && st.holder === 'exit' ? 0x661010 : 0x000000);
    this.matPin.emissive.setHex(this.engaged && st.engaged ? 0x664400 : 0x000000);
    this.matEsc.emissive.setHex(this.engaged && st.justDropped && this.ticking ? 0x553300 : 0x000000);

    // 문자판 쪽(돌린 뒤 kit 좌표 각으로 통일)
    this.th4k = th4 + ALPHA;
    const th2k = th2 + ALPHA;
    this.thMin = th2k + this.setOffset;
    const thM = meshAngle(C0, MOTION_WORK.canon, this.thMin, M0, MOTION_WORK.minWheel);
    const thH = meshAngle(M0, MOTION_WORK.minPinion, thM, C0, MOTION_WORK.hourWheel);
    this.thHour = thH + this.hourOff;
    this.minTubeG.rotation.z = this.thMin;
    this.minWheelG.rotation.z = thM;
    this.hourWheelG.rotation.z = thH;
    this.secHand.rotation.z = this.th4k - this.th4k0;
    this.hourHand.rotation.z = this.thHour;
    this.minHand.rotation.z = this.thMin;
  }

  /** 감기 끝에서 걸쇠가 이끝을 넘어 떨어지는 지점(잠금 자리 + δ)을 수치로 구한다 */
  private calcDelta(): number {
    const dx = 0.02 * D2R;
    const base = this.rho0 - LOCK_EPS;
    let prev = solveClick(this.ratchet, this.clickP, this.clickL, base, this.clickKIn, this.clickKOut);
    for (let x = dx; x < 2.2 * RAT_PITCH; x += dx) {
      const k = solveClick(this.ratchet, this.clickP, this.clickL, base - x, this.clickKIn, this.clickKOut);
      if (Math.abs(k - prev) > 1.5 * D2R) {
        const d = x - RAT_PITCH;
        return Math.min(Math.max(d, 0), 15 * D2R);
      }
      prev = k;
    }
    return 4.9 * D2R;
  }

  // ───────────────────────── 조작 ─────────────────────────

  /** 지금 걸쇠가 앉은 잠금 자리 번호(0 = 기준) */
  private lockIndex(): number {
    return Math.round((this.arborRef - this.arborAngle) / RAT_PITCH);
  }

  /** w 가 720° 를 넘지 않는 가장 많이 감긴 잠금 자리 번호 */
  private fullIndex(): number {
    return Math.floor((WMAX - (this.thB - this.thBRef)) / RAT_PITCH + 1e-9);
  }

  startWinding(): void {
    if (this.windPhase !== 'idle') return;
    const jt = this.fullIndex();
    if (jt <= this.lockIndex()) return;
    this.windTarget = this.arborRef - jt * RAT_PITCH;
    this.windPhase = 'go';
  }

  private stepWinding(dt: number): void {
    if (this.windPhase === 'go') {
      this.arborAngle -= WIND_RATE * dt;
      const limit = this.windTarget - (this.delta + 0.5 * D2R);
      if (this.arborAngle <= limit) {
        this.arborAngle = limit;
        this.windFrom = limit;
        this.windT = 0;
        this.windPhase = 'back';
      }
    } else if (this.windPhase === 'back') {
      this.windT = Math.min(1, this.windT + dt / 0.15);
      const e = 1 - (1 - this.windT) ** 3;
      this.arborAngle = this.windFrom + (this.windTarget - this.windFrom) * e;
      if (this.windT >= 1) {
        this.arborAngle = this.windTarget;
        this.windPhase = 'idle';
      }
    }
  }

  unwind(): void {
    this.windPhase = 'idle';
    this.arborAngle = this.arborRef - this.lockIndex() * RAT_PITCH;
    this.thBRef = this.thB;
    this.arborRef = this.arborAngle;
    this.pose();
  }

  windFull(): void {
    this.windPhase = 'idle';
    this.arborAngle = this.arborRef - this.fullIndex() * RAT_PITCH;
    this.pose();
  }

  setEngaged(on: boolean): void {
    if (on) {
      if (this.engaged || this.reengaging) return;
      this.reengaging = true;
    } else {
      this.reengaging = false;
      if (!this.engaged) return;
      this.engaged = false;
      this.freeVel = 0;
      this.reg.setForcedHidden('lever', true);
      this.reg.setForcedHidden('balance', true);
      this.reg.setForcedHidden('hairspring', true);
    }
  }

  private lockEngaged(): void {
    this.engaged = true;
    this.reengaging = false;
    this.freeVel = 0;
    this.reg.setForcedHidden('lever', false);
    this.reg.setForcedHidden('balance', false);
    this.reg.setForcedHidden('hairspring', false);
  }

  /** 탈진기를 뺀 동안 바퀴열이 − 방향으로 헛돈다(가속 1.2초, 최대 720°/s) */
  private stepFree(dt: number, run: boolean): void {
    const MAX = 720;
    const P = 18;
    if (!this.reengaging) {
      if (!run) return;
      this.freeVel = Math.min(MAX, this.freeVel + (MAX / 1.2) * dt);
      this.phiFree -= this.freeVel * dt;
      return;
    }
    const target = Math.floor(this.phiFree / P + 1e-9) * P;
    if (!run || this.phiFree - target < 1e-7) {
      this.phiFree = target;
      this.lockEngaged();
      return;
    }
    this.freeVel = Math.max(120, this.freeVel - 700 * dt);
    const step = this.freeVel * dt;
    if (this.phiFree - step <= target) {
      this.phiFree = target;
      this.lockEngaged();
    } else {
      this.phiFree -= step;
    }
  }

  setHandsTurn(rate: number): void {
    this.handsRate = Math.max(-4, Math.min(4, rate));
  }

  setSide(side: ClockSide, immediate = false): void {
    this.flipper.setSide(side, immediate);
  }

  setFocus(focus: readonly PartKey[] | null, rest: RestMode): void {
    this.reg.setFocus(focus as readonly PocketPart[] | null, rest);
  }

  setHandView(sel: HandSel): void {
    this.reg.setHand(sel === 'all' ? null : sel);
  }

  partVisible(part: PartKey): boolean {
    return this.reg.isVisible(part as PocketPart);
  }

  update(dt: number, speed: number, playing: boolean): void {
    this.flipper.update(dt);
    this.stepWinding(dt);
    if (this.handsRate !== 0) this.setOffset += this.handsRate * HAND_TURN * dt;
    const powered = this.w > 0;
    if (playing && powered && this.engaged) {
      this.tau += dt * speed * (2 / this.realPeriod);
    } else if (!this.engaged) {
      this.stepFree(dt, playing && powered);
    }
    this.pose();
    this.ticking = playing && this.w > 0 && this.engaged;
    this.root.updateMatrixWorld(true);
  }

  state(): ClockState {
    const st = this.st;
    const phi = Math.abs(st.phi + this.phiFree);
    const norm = (x: number, m: number): number => ((x % m) + m) % m;
    return {
      wind: Math.min(1, this.w / WMAX),
      winding: this.windPhase !== 'idle',
      ticking: this.ticking,
      engaged: this.engaged,
      holder: this.engaged ? st.holder : '',
      justDropped: this.engaged && this.ticking && st.justDropped,
      beats: Math.floor(phi / 18),
      swing: st.beta,
      escAngle: phi,
      hour: (norm(this.thHour, TAU) / TAU) * 12,
      minute: (norm(this.thMin, TAU) / TAU) * 60,
      second: (norm(this.th4k - this.th4k0, TAU) / TAU) * 60,
      side: this.flipper.facing()
    };
  }

  // ───────────────────────── 이름표 ─────────────────────────

  private buildTags(): void {
    const kit = this.kit;
    /** kit 좌표 고정점(돌린 뒤 좌표 — movement 는 고정 회전이라 kit 점이 곧 부품 위 점) */
    const kp = (x: number, y: number, z: number) => (out: THREE.Vector3): boolean => {
      out.set(x, y, z);
      kit.localToWorld(out);
      return true;
    };
    const rim = (o: V2, r: number, kitDeg: number, z: number) => {
      const c = rotK(o);
      return kp(c[0] + r * Math.cos(kitDeg * D2R), c[1] + r * Math.sin(kitDeg * D2R), z);
    };
    const on = (obj: THREE.Object3D, x: number, y: number, z: number) => (out: THREE.Vector3): boolean => {
      out.set(x, y, z);
      obj.localToWorld(out);
      return true;
    };
    const kPoint = (o: V2, z: number) => {
      const k = rotK(o);
      return kp(k[0], k[1], z);
    };
    const faceE = K296.FACE_E;
    const faceX = K296.FACE_X;
    const cen = (f: V2[]): V2 => [(f[0]![0] + f[1]![0] + f[2]![0]) / 3 - B[0], (f[0]![1] + f[1]![1] + f[2]![1]) / 3 - B[1]];
    const ce = cen(faceE);
    const cx = cen(faceX);
    const pinLocal: V2 = [K296.PIN_R * Math.cos(K296.PIN_A * D2R), K296.PIN_R * Math.sin(K296.PIN_A * D2R)];
    const tag = (
      key: string,
      label: string,
      part: PocketPart,
      face: 'movement' | 'dial',
      priority: 1 | 2 | 3,
      atFn: (out: THREE.Vector3) => boolean,
      side?: 'above' | 'below' | 'left' | 'right'
    ): void => {
      const t: ClockTag = { key, label, part, face, priority, at: atFn };
      if (side) t.side = side;
      this.tagList.push(t);
    };

    // 우선순위: 전체 보기에서 꼭 보일 것만 1. 단계 핵심(태엽·래칫·걸쇠·팔레트·충격 핀·바늘 …)은 2(자리가 모자랄 때만 접힘), 판류만 3
    // 겹치던 점은 서로 떨어뜨림: 헤어스프링 = 코일 바깥 바퀴, 밸런스 바퀴 = 테 왼쪽 아래, 충격 핀 = 핀 위
    const hairA = this.studAngle + Math.PI / 2;
    const hairPt: V2 = [D[0] + 0.311 * Math.cos(hairA), D[1] + 0.311 * Math.sin(hairA)];

    tag('spring', '태엽', 'spring', 'movement', 2, rim(BAR, 0.5, 30, -0.4), 'right');
    tag('barrel', '태엽통 · 이 80', 'barrel', 'movement', 1, rim(BAR, 0.92, 150, -0.37), 'left');
    tag('ratchet', '래칫 바퀴', 'ratchet', 'movement', 2, rim(BAR, 0.4, 90, -0.25), 'above');
    tag('click', '걸쇠', 'click', 'movement', 2, on(this.clickG, 0.2 * this.clickL, 0, -0.25), 'below');
    tag('key', '열쇠', 'key', 'movement', 2, on(this.keyG, 0.2, 0, 0.1), 'right');
    tag('centre', '2번 바퀴 · 이 64', 'centre', 'movement', 1, rim(C, 0.74, 40, -0.505), 'right');
    tag('third', '3번 바퀴 · 이 60', 'third', 'movement', 1, rim(T, 0.7, 200, -0.615), 'left');
    tag('fourth', '4번 바퀴 · 이 60', 'fourth', 'movement', 1, rim(F, 0.72, -60, -0.725), 'below');
    tag('esc', '탈진 바퀴 · 이 20', 'escWheel', 'movement', 1, rim(W, 0.66, -110, 0.06), 'below');
    tag('lever', '레버', 'lever', 'movement', 1, on(this.leverG, 0.9, -0.05, 0.05), 'right');
    tag('entry', '입구 팔레트', 'lever', 'movement', 2, on(this.leverG, ce[0], ce[1], 0.06), 'above');
    tag('exit', '출구 팔레트', 'lever', 'movement', 2, on(this.leverG, cx[0], cx[1], 0.06), 'right');
    tag('bank', '멈춤 핀', 'bankPins', 'movement', 2, kPoint([0.967, 2.3644], 0.06), 'right');
    tag('balance', '밸런스 바퀴', 'balance', 'movement', 1, rim(D, 0.38, 235, -0.13), 'left');
    tag('impulse', '충격 핀', 'balance', 'movement', 2, on(this.balG, pinLocal[0], pinLocal[1], 0.06), 'right');
    tag('hair', '헤어스프링', 'hairspring', 'movement', 1, kPoint(hairPt, -0.19), 'above');
    tag('mintube', '분침 통', 'canon', 'dial', 2, kp(0.15 * Math.cos(200 * D2R), 0.15 * Math.sin(200 * D2R), -0.955), 'left');
    tag('minwheel', '분침 바퀴', 'minWheel', 'dial', 2, kp(M0[0] + 0.42 * Math.cos(20 * D2R), M0[1] + 0.42 * Math.sin(20 * D2R), -0.955), 'right');
    tag('hourwheel', '시침 바퀴', 'hourWheel', 'dial', 2, kp(0.46 * Math.cos(-50 * D2R), 0.46 * Math.sin(-50 * D2R), -1.025), 'right');
    tag('hour', '시침', 'handHour', 'dial', 2, on(this.hourHand, 0, 1.15, -1.125), 'left');
    tag('minute', '분침', 'handMin', 'dial', 2, on(this.minHand, 0, 1.9, -1.16), 'right');
    tag('second', '초침', 'handSec', 'dial', 2, on(this.secHand, 0, 0.3, -1.1), 'below');
    // 문자판: 숫자 바깥 가장자리(−z 에서 볼 때 VII~VIII 사이, 키트 각 −45°) — 분침과 떨어진 곳
    tag('dial', '문자판', 'dial', 'dial', 2, rim(C, 2.37, -45, -1.08), 'below');
    tag('main', '지판', 'mainPlate', 'dial', 3, rim(C, 1.25, -35, -0.88), 'right');
    tag('top', '윗판(투명)', 'topPlate', 'movement', 3, rim(C, 2.35, 65, -0.3), 'right');
  }

  tags(): ClockTag[] {
    return this.tagList;
  }

  // ───────────────────────── 카메라 ─────────────────────────

  view(stage: number, portrait: boolean): CameraView {
    const k = (o: V2): V2 => rotK(o);
    const bar = k(BAR);
    const wk = k(W);
    const bk = k(B);
    const dk = k(D);
    type Spec = { c: [number, number, number]; h: number; az: number; el: number; dial?: boolean };
    const specs: Spec[] = [
      { c: [bar[0], bar[1], -0.3], h: 2.5, az: -14, el: 10 },
      { c: [-0.45, 0.55, -0.5], h: 3.3, az: 14, el: 10 },
      { c: [-0.05, 0.1, -0.4], h: 4.3, az: -14, el: 10 },
      { c: [(wk[0] + bk[0]) / 2 + 0.1, (wk[1] + bk[1]) / 2 - 0.1, 0], h: 2.8, az: 14, el: 10 },
      { c: [(dk[0] + bk[0]) / 2 + 0.1, (dk[1] + bk[1]) / 2 + 0.2, -0.1], h: 2.7, az: -14, el: 10 },
      { c: [0, 0, -1.1], h: 5.4, az: 12, el: 9, dial: true },
      { c: [0, 0.07, -0.3], h: 7.3, az: -14, el: 10 }
    ];
    const s = specs[Math.min(specs.length - 1, Math.max(0, stage))]!;
    const sg = s.dial ? -1 : 1;
    const target: [number, number, number] = [sg * s.c[0] * KIT_SCALE, KIT_Y + s.c[1] * KIT_SCALE, sg * s.c[2] * KIT_SCALE];
    // 화면 높이(fov 40°)의 약 60% 를 대상이 차지하게
    const d = (s.h / 0.728) * (portrait ? 1.3 : 1);
    const az = s.az * D2R;
    const el = s.el * D2R;
    const pos: [number, number, number] = [
      target[0] + d * Math.sin(az) * Math.cos(el),
      target[1] + d * Math.sin(el),
      target[2] + d * Math.cos(az) * Math.cos(el)
    ];
    return { pos, target };
  }

  dispose(): void {
    for (const r of this.ribbons) r.dispose();
    this.reg.dispose();
    disposeTree(this.root);
  }
}
