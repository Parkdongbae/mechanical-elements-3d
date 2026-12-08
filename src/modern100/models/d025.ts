// 025 카메라 조리개 — 얇은 날개 여섯 장이 둥글게 겹쳐 있다. 날개마다 고정 핀(받침 판의 구멍에서 돎)과 움직이는 핀(돌림 고리의 홈에 끼움)이 있고,
// 고리를 돌리면 홈의 벽이 움직이는 핀을 밀어 모든 날개가 고정 핀 둘레로 함께 돌아 구멍이 좁아진다. 설계표 docs/modern100-sheets/025.md · 식은 kit/k025.ts.
// 좌표(core 로컬): 광축이 z, +z 가 찍는 쪽. 날개 한 장의 그룹 순서는 turn_i(60°·i) → tilt_i(z 만 밀어 올리는 전단 행렬) → pivot_i(고정 핀 자리, ψ) → 날개·핀.
// 조작(고리 각)은 모든 단계에서 하고, 자동은 시각만의 닫힌 식(주기 10초)이다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glass, glow, paint } from '../../models/materials';
import { annularSector, circlePts, extrude, lathe, merge, mesh, pathFrom, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k025';

const PI = Math.PI;
const DEG = PI / 180;
const CUT = 0xf2c79b;
const PURPLE = 0x7a4fd0;
const BARREL = 0x44525e;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** z 축 원기둥(뚜껑 있음) z0 ~ z1 */
function cylZ(r: number, z0: number, z1: number, segs = 24): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  g.rotateX(PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 안 반지름 rIn(0 이면 원판) ~ 바깥 rOut 의 판(z0 ~ z1). 원은 2° 로 나눈다. holes 는 구멍 윤곽들 */
function plateGeo(rIn: number, rOut: number, z0: number, z1: number, holes: V2[][] = []): THREE.BufferGeometry {
  const s = shapeFrom(circlePts(rOut, 180));
  if (rIn > 0) s.holes.push(pathFrom(circlePts(rIn, 180)));
  for (const h of holes) s.holes.push(pathFrom(h));
  const g = extrude(s, z1 - z0, 0, 1);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 부채꼴 고리 조각: 각 a0 ~ a1(도), 반지름 r0 ~ r1, z0 ~ z1 */
function sectorGeo(r0: number, r1: number, a0: number, a1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(annularSector(r0, r1, a0 * DEG, a1 * DEG), z1 - z0, 0, Math.max(2, Math.ceil((a1 - a0) / 4)));
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 지시선이 닿는 자리: 부품 면 위의 보이지 않는 작은 삼각형(부품의 자식) */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}
const polar = (r: number, aDeg: number): [number, number] => [r * Math.cos(aDeg * DEG), r * Math.sin(aDeg * DEG)];

export default function buildD025(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.2, 4.2));

  // ───────────── 재질 ─────────────
  const matBarrel = paint(BARREL);
  const matPlate = paint(0xdfe6ec);
  const matCut = paint(CUT, { roughness: 0.6 });
  const matHolder = paint(0x2d3942);
  const matLens = glass(0xcfe8ff, 0.15);
  const matBlue = paint(0x2f7fd8);
  const matRim = paint(0xbfe3ff);
  const matGuide = paint(0x8f9ba6);
  const matRed = paint(0xd8362f);
  const matGreen = paint(0x2fae5a);
  const matSensor = paint(0x5b6b76);

  // 단계별로 켜고 끄는 것
  const byStage: { o: THREE.Object3D; st: number[] }[] = [];
  const reg = <T extends THREE.Object3D>(o: T, st: number[]): T => {
    byStage.push({ o, st });
    return o;
  };
  const noShadow = <T extends THREE.Mesh>(m: T): T => {
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  };

  // ───────────── 받침(통 아래) ─────────────
  g.add(reg(named(mesh(boxGeo(-0.15, 0.15, 0.18, 0.29, 0.4, 0.86), matBarrel), 'post0'), [0]));
  g.add(reg(named(mesh(boxGeo(-0.25, 0.25, 0.18, 0.35, -0.17, 0.02), matBarrel), 'post1'), [1, 2]));

  // ───────────── core: 조리개 묶음 하나를 세 단계가 함께 쓴다 ─────────────
  const core = named(new THREE.Group(), 'core');
  g.add(core);
  const addCore = <T extends THREE.Object3D>(o: T, st: number[] = [0, 1, 2], parent: THREE.Object3D = core): T => {
    parent.add(o);
    reg(o, st);
    return o;
  };

  // 받침 판: 반지름 0.585 ~ 1.302, z −0.175 ~ −0.115, 고정 핀 구멍 여섯(반지름 1.16, 구멍 0.037)
  const pinHoles: V2[][] = [];
  for (let i = 0; i < K.NB; i++) {
    const [cx, cy] = polar(K.PX, 60 * i);
    pinHoles.push(circlePts(0.037, 24, cx, cy));
  }
  const basePlate = addCore(named(mesh(plateGeo(K.R_HOLE, 1.302, -0.175, -0.115, pinHoles), matPlate), 'basePlate'));

  // 통: 뒤쪽(온 둘레) · 가운데(손잡이가 지나는 창 53°~97° 를 뺌) · 잘린 면 · 앞쪽(0단계만)
  addCore(named(mesh(plateGeo(1.3, 1.38, -0.175, 0.031), matBarrel), 'barrelRear'));
  addCore(named(mesh(sectorGeo(1.3, 1.38, 97, 413, 0.03, 0.121), matBarrel), 'barrelMid'));
  noShadow(addCore(named(mesh(sectorGeo(1.3005, 1.3795, 97, 413, 0.12, 0.124), matCut), 'barrelCut'), [1, 2]));
  const barrelFront = addCore(named(mesh(plateGeo(1.3, 1.38, 0.12, 0.62), matBarrel), 'barrelFront'), [0]);

  // 렌즈 테와 앞 렌즈(볼록 렌즈: 반지름 0.752, 가운데 두께 0.10 · 가장자리 0.02)
  const lensHolder = addCore(named(mesh(plateGeo(0.75, 1.302, 0.46, 0.54), matHolder), 'lensHolder'), [0]);
  {
    const sag = 0.04;
    const Rc = (0.752 * 0.752 + sag * sag) / (2 * sag);
    const gz = (r: number): number => Math.sqrt(Rc * Rc - r * r) - (Rc - 0.05);
    const prof: V2[] = [];
    const N = 24;
    for (let k = 0; k <= N; k++) {
      const r = (0.752 * k) / N;
      prof.push([r, -gz(r)]);
    }
    for (let k = N; k >= 0; k--) {
      const r = (0.752 * k) / N;
      prof.push([r, gz(r)]);
    }
    prof.push([0, -gz(0)]);
    const lg = lathe(prof, 72);
    lg.rotateX(PI / 2);
    lg.translate(0, 0, 0.5);
    const lens = addCore(named(mesh(lg, matLens), 'frontLens'), [0]);
    lens.castShadow = false;
  }

  // 돌림 고리: 0.63 ~ 1.09, z 0.05 ~ 0.10, 곧은 홈 여섯(반폭 0.031). 고리 손잡이와 홈 테두리는 고리와 함께 돈다
  const slotHoles: V2[][] = [];
  for (let i = 0; i < K.NB; i++) slotHoles.push(K.slotOutline(0.031, i, 24));
  const turnRing = addCore(named(mesh(plateGeo(0.63, 1.09, 0.05, 0.1, slotHoles), matBlue), 'turnRing'), [0, 1]);
  const slotRims: THREE.Mesh[] = [];
  for (let i = 0; i < K.NB; i++) {
    const s = shapeFrom(K.slotOutline(0.045, i, 24));
    s.holes.push(pathFrom(K.slotOutline(0.031, i, 24)));
    const rg = extrude(s, 0.004, 0, 1);
    rg.translate(0, 0, 0.101);
    const rim = noShadow(named(mesh(rg, matRim), `slotRim${i}`));
    turnRing.add(rim);
    slotRims.push(rim);
  }
  const ringTab = (() => {
    const sec = sectorGeo(1.08, 1.5, 56, 64, 0.05, 0.1);
    const ball = new THREE.SphereGeometry(0.06, 24, 16);
    const [bx, by] = polar(1.5, 60);
    ball.translate(bx, by, 0.075);
    const m = named(mesh(merge([sec, ball]), matBlue), 'ringTab');
    turnRing.add(m);
    return m;
  })();
  // 고리 안내 조각: 각 30°·150°·270° 에서 ±3°
  addCore(
    named(
      mesh(
        merge(
          [30, 150, 270].flatMap((a) => [
            sectorGeo(1.092, 1.302, a - 3, a + 3, 0.038, 0.112),
            sectorGeo(1.055, 1.094, a - 3, a + 3, 0.102, 0.112),
            sectorGeo(1.055, 1.094, a - 3, a + 3, 0.038, 0.048)
          ])
        ),
        matGuide
      ),
      'guideBlocks'
    ),
    [0, 1]
  );

  // 구멍으로 들어오는 빛(받침 판의 빛 구멍 안): 1·2단계에서 날개 사이로 새는지 보는 데도 쓴다
  {
    const m = noShadow(named(mesh(cylZ(0.584, -0.172, -0.168, 64), glow(0xfff2b0, 1)), 'lightDisc'));
    setMM(m, { kind: 'flow' });
    m.userData.noAO = true;
    addCore(m, [1, 2]);
  }

  // 날개: turn_i → tilt_i(전단 행렬) → pivot_i → 날개·핀. 날개 모양은 하나를 여섯 번 쓴다
  const outline = K.bladeOutline();
  const bladeGeo = (() => {
    const s = shapeFrom(outline.map(([x, y]): V2 => [x - K.PX, y]));
    return extrude(s, 0.005, 0, 1);
  })();
  const fixedPinGeo = merge([cylZ(0.035, -0.0822, 0.0328, 24), cylZ(0.05, 0.0025, 0.0225, 24)]);
  const movePinGeo = cylZ(0.03, -0.0025, 0.18, 24);
  const pivots: THREE.Group[] = [];
  const blades: THREE.Mesh[] = [];
  const fixedPins: THREE.Mesh[] = [];
  const movePins: THREE.Mesh[] = [];
  for (let i = 0; i < K.NB; i++) {
    const turn = named(new THREE.Group(), `turn${i}`);
    turn.rotation.z = 60 * i * DEG;
    const tilt = named(new THREE.Group(), `tilt${i}`);
    tilt.matrixAutoUpdate = false;
    tilt.matrix.set(1, 0, 0, 0, 0, 1, 0, 0, K.TILT, 0, 1, 0, 0, 0, 0, 1);
    tilt.matrixWorldNeedsUpdate = true;
    const pivot = named(new THREE.Group(), `pivot${i}`);
    pivot.position.set(K.PX, 0, 0);
    core.add(turn);
    turn.add(tilt);
    tilt.add(pivot);
    const bm = paint(i === 0 ? 0xf08c1e : i % 2 === 0 ? 0x7d8f9c : 0x596b78, { roughness: 0.8 });
    bm.side = THREE.DoubleSide;
    const blade = named(mesh(bladeGeo, bm), `blade${i}`);
    pivot.add(blade);
    reg(blade, [0, 1, 2]);
    const fp = named(mesh(fixedPinGeo, matRed), `fixedPin${i}`);
    blade.add(fp);
    const mp = named(mesh(movePinGeo, matGreen), `movePin${i}`);
    mp.position.set(K.M0[0] - K.PX, K.M0[1], 0);
    blade.add(mp);
    pivots.push(pivot);
    blades.push(blade);
    fixedPins.push(fp);
    movePins.push(mp);
  }

  // ───────────── 지시선이 닿는 자리(눈에 보이는 그 부품의 면 위) ─────────────
  tip(barrelFront, 'tipBarrelFront', ...polar(1.34, 150), 0.6205);
  tip(ringTab, 'tipRingTab', ...polar(1.43, 60), 0.1005);
  tip(lensHolder, 'tipLensHolder', ...polar(0.8, 235), 0.5405);
  // 날개 바깥 가장자리(1.10)와 통 안쪽(1.30) 사이로 드러난 판 위, 두 날개 뿌리(180°·240°) 사이
  tip(basePlate, 'tipBasePlate', ...polar(1.24, 207), -0.1148);
  // 돌림 고리는 지시선 끝을 처음 자리에 고정하므로(leaderStill), 고리가 0~28.6° 도는 동안 세계에서 그 점이 안내 조각(30°·150°·270°)의 앞 턱과
  // 홈 테두리(반지름 1.065 이하) 밑으로 들어가지 않는 자리: 고리 로컬 각 160°(세계 160°~189°), 고리 바깥 가장자리 안쪽 1.0775
  tip(turnRing, 'tipTurnRing', ...polar(1.0775, 160), 0.1005);
  {
    // 3 번 홈(180° 돌린 것) 테두리 띠의 가운데
    const s = 0.28;
    const px = K.Q0[0] + s * K.U[0] - 0.038 * K.U[1];
    const py = K.Q0[1] + s * K.U[1] + 0.038 * K.U[0];
    tip(slotRims[3]!, 'tipSlotRim3', -px, -py, 0.1032);
  }
  tip(blades[0]!, 'tipBlade0', 1.19 - K.PX, -0.06, 0.0027);
  tip(fixedPins[0]!, 'tipFixedPin0', 0, 0.03, 0.0227);
  tip(movePins[0]!, 'tipMovePin0', 0, 0, 0.1802);

  // ───────────── 0단계 세계 좌표: 센서와 빛 ─────────────
  const sensorBoard = reg(named(mesh(merge([boxGeo(-0.62, 0.62, 0.64, 1.56, -0.954, -0.908), boxGeo(-0.1, 0.1, 0.18, 0.642, -0.95, -0.91)]), matSensor), 'sensorBoard'), [0]);
  g.add(sensorBoard);
  tip(sensorBoard, 'tipSensorBoard', 0.3, 1.53, -0.9082);
  const picture = reg(named(new THREE.Group(), 'sensorPicture'), [0]);
  picture.position.set(0, 1.1, -0.906);
  picture.rotation.z = PI; // 렌즈가 맺은 상은 위아래와 좌우가 뒤집힌다
  g.add(picture);
  const picMats: { m: THREE.MeshBasicMaterial; base: THREE.Color }[] = [];
  {
    const mk = (geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, name: string): void => {
      const m = new THREE.MeshBasicMaterial({ color, toneMapped: false });
      const me = noShadow(named(new THREE.Mesh(geo, m), name));
      me.position.set(x, y, z);
      me.userData.noAO = true;
      picture.add(me);
      picMats.push({ m, base: new THREE.Color(color) });
    };
    mk(new THREE.PlaneGeometry(1.12, 0.8), 0x8fd0ff, 0, 0, 0, 'picSky');
    mk(new THREE.PlaneGeometry(1.12, 0.25), 0x5fbf4f, 0, -0.275, 0.001, 'picGrass');
    mk(new THREE.PlaneGeometry(0.06, 0.2), 0x8a5a33, -0.22, -0.1, 0.002, 'picTrunk');
    mk(new THREE.CircleGeometry(0.15, 48), 0x2f8f3f, -0.22, 0.08, 0.003, 'picLeaves');
    mk(new THREE.CircleGeometry(0.07, 32), 0xffd23f, 0.36, 0.25, 0.004, 'picSun');
  }
  const focusPoint = reg(noShadow(named(mesh(new THREE.SphereGeometry(0.018, 16, 12), glow(0xfff2b0, 1)), 'focusPoint')), [0]);
  focusPoint.position.set(0, 1.1, -0.902);
  setMM(focusPoint, { kind: 'flow' });
  focusPoint.userData.noAO = true;
  g.add(focusPoint);

  // 지나가는 빛: 72 개 각 × 네 고리(앞 1.75 · 렌즈 0.80 · 조리개 0.50 · 센서 앞 −0.904)의 옆면. 만들어 둔 버퍼의 자리만 고쳐 쓴다
  const BZ = [1.75, 0.8, 0.5, -0.904];
  const NR = K.NRAY;
  const beamPos = new Float32Array((4 * NR + 1) * 3);
  const beamAttr = new THREE.BufferAttribute(beamPos, 3);
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute('position', beamAttr);
  {
    const idx: number[] = [];
    for (let j = 0; j < 3; j++) {
      for (let k = 0; k < NR; k++) {
        const a = j * NR + k;
        const b = j * NR + ((k + 1) % NR);
        const c = (j + 1) * NR + ((k + 1) % NR);
        const d = (j + 1) * NR + k;
        idx.push(a, b, c, a, c, d);
      }
    }
    for (let k = 0; k < NR; k++) idx.push(4 * NR, k, (k + 1) % NR); // 앞 끝을 부채 모양으로 막는다
    beamGeo.setIndex(idx);
    beamPos[4 * NR * 3 + 1] = 1.1;
    beamPos[4 * NR * 3 + 2] = BZ[0]!;
  }
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd84a, opacity: 0.4, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const beam = reg(noShadow(named(new THREE.Mesh(beamGeo, beamMat), 'beam')), [0]);
  beam.frustumCulled = false;
  beam.userData.noAO = true;
  setMM(beam, { kind: 'flow' });
  g.add(beam);

  // ───────────── 손의 화살표(보라) ─────────────
  const CONE_L = 0.1;
  const arrowMat = glow(PURPLE, 0.9);
  arrowMat.depthTest = false;
  arrowMat.depthWrite = false;
  const handArrow = named(new THREE.Group(), 'handArrow');
  {
    const sg = new THREE.CylinderGeometry(0.022, 0.022, 1, 12);
    sg.rotateZ(-PI / 2);
    sg.translate(0.5, 0, 0);
    const shaft = mesh(sg, arrowMat);
    const hg = new THREE.ConeGeometry(0.055, CONE_L, 16);
    hg.rotateZ(-PI / 2);
    hg.translate(CONE_L / 2, 0, 0);
    const head = mesh(hg, arrowMat);
    shaft.castShadow = head.castShadow = false;
    shaft.receiveShadow = head.receiveShadow = false;
    shaft.renderOrder = head.renderOrder = 20;
    const len = 0.36;
    shaft.scale.x = len - CONE_L;
    head.position.x = len - CONE_L;
    handArrow.add(shaft, head);
    handArrow.traverse((o) => {
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(handArrow, { kind: 'arrow' });
    core.add(handArrow);
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  const CTL0 = { turn: 15.1 };
  const ctl = { turn: CTL0.turn };
  const cur = { th: 0, psi: 0, L: 1, f: 2, rate: 0, mx: K.M0[0], my: K.M0[1], phi: 60 * DEG };
  const rho = new Float64Array(NR);
  const mp = { x: 0, y: 0, s: 0 };
  const colTmp = new THREE.Color();

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    place: (w: THREE.Group) => void;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, still: boolean, place: (w: THREE.Group) => void): void => {
    const w = named(new THREE.Group(), `label${st}_${text}`);
    const t = tag(text, v3(0, 0, 0));
    if (still) t.userData.leaderStill = true;
    w.add(leaderTo(t, target === null ? w : target));
    w.scale.setScalar(k);
    tagRoot.add(w);
    labs.push({ w, stage: st, place });
  };
  const fixedAt = (x: number, y: number, z: number) => (w: THREE.Group): void => {
    w.position.set(x, y, z);
  };
  /** 손잡이 공의 세계 자리 T */
  const ballWorld = (out: THREE.Vector3): THREE.Vector3 => {
    const s = core.scale.x;
    return out.set(core.position.x + s * 1.5 * Math.cos(cur.phi), core.position.y + s * 1.5 * Math.sin(cur.phi), core.position.z + s * 0.075);
  };
  const T = v3(0, 0, 0);
  // 0단계
  addLab(0, '렌즈 통', 0.65, 'tipBarrelFront', false, fixedAt(-1.0, 1.55, 0.9));
  addLab(0, '고리 손잡이', 0.65, 'tipRingTab', false, (w) => w.position.copy(ballWorld(T)).add(v3(-0.1, 0.22, 0)));
  addLab(0, '앞 렌즈', 0.65, 'tipLensHolder', false, fixedAt(-0.72, 0.32, 1.1));
  addLab(0, '지나가는 빛', 0.65, null, false, fixedAt(0.35, 0.42, 1.5));
  addLab(0, '센서에 맺힌 상', 0.65, 'tipSensorBoard', false, fixedAt(0.55, 1.78, -0.9));
  // 1단계
  // 설계표는 T + (0.50, 0, 0.12). 여는 때의 보라 화살표(공에서 오른쪽으로 0.36)와 글자가 겹쳐 0.70 으로 옮겼다
  addLab(1, '고리 손잡이', 0.55, 'tipRingTab', false, (w) => w.position.copy(ballWorld(T)).add(v3(0.7, 0, 0.12)));
  addLab(1, '움직이는 핀', 0.55, 'tipMovePin0', false, (w) => w.position.set(1.62, 1.75 + cur.my, 0.2));
  addLab(1, '고정 핀', 0.55, 'tipFixedPin0', false, fixedAt(1.7, 1.78, 0.2));
  addLab(1, '조리개 날개', 0.55, 'tipBlade0', false, fixedAt(1.62, 1.3, 0.2));
  addLab(1, '돌림 고리', 0.55, 'tipTurnRing', true, fixedAt(-1.5, 2.55, 0.2));
  addLab(1, '고리의 홈', 0.55, 'tipSlotRim3', false, (w) => {
    // 홈은 고리와 함께 도므로 이름표도 고리가 돈 각의 절반만큼 같이 돈다
    const a = 0.5 * cur.th;
    const x = -1.58;
    const y = 1.2 - 1.7;
    w.position.set(x * Math.cos(a) - y * Math.sin(a), 1.7 + x * Math.sin(a) + y * Math.cos(a), 0.2);
  });
  addLab(1, '받침 판', 0.55, 'tipBasePlate', false, fixedAt(-1.4, 0.6, 0.2));
  // 2단계
  addLab(2, '움직이는 핀', 0.55, 'tipMovePin0', false, (w) => w.position.set(1.5, 1.95 + cur.my, 0.2));
  addLab(2, '고정 핀', 0.55, 'tipFixedPin0', false, fixedAt(1.6, 1.78, 0.2));
  addLab(2, '조리개 날개', 0.55, 'tipBlade0', false, fixedAt(1.55, 1.2, 0.2));
  addLab(2, '받침 판', 0.55, 'tipBasePlate', false, fixedAt(-1.35, 0.65, 0.2));

  // ───────────── 그리기 ─────────────
  const arrowAngle = (): number => cur.phi + (cur.rate > 0 ? PI / 2 : -PI / 2);

  const apply = (): void => {
    const thDeg = manual ? ctl.turn : K.autoTheta(tm);
    const th = thDeg * DEG;
    cur.th = th;
    cur.phi = 60 * DEG + th;
    cur.rate = manual ? 0 : K.autoRate(tm);
    cur.psi = K.psiOf(th);
    K.movePin(th, mp);
    cur.mx = mp.x;
    cur.my = mp.y;
    K.rhoRing(cur.psi, rho);
    cur.L = K.lightOf(rho);
    cur.f = K.fOf(cur.L);

    // 단계별 놓는 자리
    if (stage === 0) {
      core.scale.setScalar(0.6);
      core.position.set(0, 1.1, 0.5);
    } else {
      core.scale.setScalar(1);
      core.position.set(0, 1.7, 0);
    }
    for (const b of byStage) b.o.visible = b.st.includes(stage);

    // 고리와 날개
    turnRing.rotation.z = th;
    for (const p of pivots) p.rotation.z = cur.psi;

    // 손의 화살표: 자동으로 움직이는 동안만(조작 중에는 숨김)
    const moving = !manual && Math.abs(cur.rate) > 0.5 && stage <= 1;
    handArrow.visible = moving;
    if (moving) {
      handArrow.position.set(1.5 * Math.cos(cur.phi), 1.5 * Math.sin(cur.phi), 0.16);
      handArrow.rotation.set(0, 0, arrowAngle());
      handArrow.scale.setScalar(stage === 0 ? 1.4 : 1);
    }

    // 센서의 상: 크기는 그대로, 밝기만 B = 0.10 + 0.90√L
    const B = K.brightOf(cur.L);
    for (const p of picMats) p.m.color.copy(colTmp.copy(p.base).multiplyScalar(B));

    // 지나가는 빛
    if (stage === 0) {
      for (let k = 0; k < NR; k++) {
        const r = 0.6 * rho[k]! * 0.99;
        const rl = r * 1.2137;
        const ex = K.RAY_COS[k]!;
        const ey = K.RAY_SIN[k]!;
        const rr = [rl, rl, r, 0];
        for (let j = 0; j < 4; j++) {
          const o = (j * NR + k) * 3;
          beamPos[o] = rr[j]! * ex;
          beamPos[o + 1] = 1.1 + rr[j]! * ey;
          beamPos[o + 2] = BZ[j]!;
        }
      }
      beamAttr.needsUpdate = true;
    }

    for (const l of labs) {
      l.w.visible = l.stage === stage;
      if (l.w.visible) l.place(l.w);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const pct = `${(100 * cur.L).toFixed(0)}%`;
    out.push({ label: '고리를 돌린 각도', value: `${(cur.th / DEG).toFixed(1)}°` });
    out.push({ label: '날개가 돈 각도', value: `${(cur.psi / DEG).toFixed(1)}°` });
    out.push({ label: 'f 값', value: cur.f.toFixed(1) });
    out.push({ label: '구멍의 넓이', value: pct });
    out.push({ label: '센서에 닿는 빛의 세기', value: pct });
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '센서의 각 점에는 구멍 전체를 지난 빛이 모여요. 그래서 구멍을 좁히면 사진이 잘리지 않고 전체가 어두워져요. 구멍의 넓이가 반이면 빛도 반이에요.'
          : stage === 1
            ? '고리의 홈은 비스듬해서, 고리를 돌리면 홈의 벽이 움직이는 핀을 안쪽으로 밀어요. 고정 핀의 자리는 바뀌지 않으니 날개가 그 둘레로 돌아요.'
            : '여섯 날개는 모양과 움직임이 모두 같아요. 저마다 조금씩 기울어 이웃 날개를 돌아가며 덮기 때문에 빛이 샐 틈이 없어요.'
    });
    out.push({ label: '메모', value: '조리개를 크게 확대해 그렸어요. 실제 날개는 아주 얇아서 서로 닿은 채 조금 휘며 겹쳐요. 여기서는 겹침이 보이게 조금 띄웠어요.' });
    out.push({ label: '메모', value: '날개의 수, 홈의 자리와 모양, 손으로 돌리는지 모터로 움직이는지는 제품마다 달라요.' });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '렌즈를 하나로 줄이고 센서까지 가는 빛만 그렸어요. 조리개와 센서 사이의 통과 셔터는 생략했고, 상이 어두워지는 정도도 보기 쉽게 줄였어요.'
          : '통의 앞쪽을 잘라 냈어요. 「고리와 핀」 단계에서는 날개가 다 보이도록 돌림 고리도 숨겼어요. 실제로는 고리가 계속 핀을 밀고 있어요.'
    });
    return out;
  };

  const views = [
    { pos: [3.05, 2.15, 2.75] as [number, number, number], target: [0, 1.05, 0.26] as [number, number, number] },
    { pos: [0.7, 2.15, 4.65] as [number, number, number], target: [0.12, 1.75, 0] as [number, number, number] },
    { pos: [0.3, 1.95, 4.35] as [number, number, number], target: [0.1, 1.7, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '빛과 조리개', hint: '구멍이 작아지면 지나가는 빛이 가늘어져요. 센서의 상은 잘리지 않고 전체가 어두워져요.', view: views[0]! },
      { id: 'ring', label: '고리와 핀', hint: '파란 고리가 돌면 홈의 벽이 초록 핀을 밀어요. 날개는 빨간 고정 핀 둘레로 돌아요.', view: views[1]! },
      { id: 'blades', label: '날개의 겹침', hint: '주황 날개 하나를 따라가 보세요. 여섯 날개가 서로를 덮으면서 가운데 구멍을 좁혀요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'turn', label: '조리개 고리를 돌린 각도', min: 0, max: K.TH_MAX, step: 0.1, value: CTL0.turn, unit: '°' }],
    presets: [
      { label: 'f 2 (활짝)', values: { turn: 0 } },
      { label: 'f 2.8', values: { turn: 8.1 } },
      { label: 'f 4', values: { turn: 15.1 } },
      { label: 'f 5.6', values: { turn: 21.4 } },
      { label: 'f 8 (좁게)', values: { turn: 28.6 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'turn') return;
      manual = true;
      ctl.turn = Math.min(K.TH_MAX, Math.max(0, value));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      ctl.turn = CTL0.turn;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
