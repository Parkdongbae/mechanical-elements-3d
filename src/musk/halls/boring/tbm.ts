// 굴착기(TBM) 단면 모형 — 반으로 갈라 안을 보여 주는 하나의 모형을 전시대(축소)와 터널 파기 체험(실물 크기)이 함께 쓴다.
// 기계 좌표: 커터 헤드 앞끝이 x = 0, 뒤쪽이 -x, 축은 y = 0, 보는 쪽(자른 면)은 +z. 1 = 1 m(실물 지름 약 3.6 m).
// 자른 면은 월드 평면(cut) 하나로 모든 기계 재질을 잘라 보여 준다(z 가 평면보다 큰 쪽이 사라짐).
// 흙의 흐름: 깎인 흙(커터 헤드 틈) → 챔버 바닥 → 스크루 → 컨베이어 → 운반 통. 기계는 제자리에 있고 땅이 뒤로 흘러가는 방식(치환)으로 나아간다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Particles, glowSprite } from '../../kit/fx';
import { sectorGeometry, tubeGeometry, discGeometry, helixGeometry, strataTexture, beltTexture, concreteMat } from './gfx';
import { mergeStatic } from '../../kit/merge';
import { ORANGE } from './consts';

export { ORANGE };

// ───── 치수(m) ─────
export const R_SHELL_IN = 1.8;
export const R_SHELL_OUT = 1.84;
export const R_HEAD = 1.9;
export const R_BORE = 1.92;
export const RING_IN = 1.5;
export const RING_OUT = 1.78;
export const RING_LEN = 1.5;
export const STROKE = 1.5;
const FACE_X = -2.9; // 새 벽 고리의 앞면(기계 좌표)
const MOUNT_X = -2.6; // 유압 잭이 붙은 자리
const ERECT_X = -3.65;
const SEG_ANG = (58 * Math.PI) / 180;
const SEG_CENTERS = [(150 * Math.PI) / 180, (90 * Math.PI) / 180, (30 * Math.PI) / 180]; // 끼우는 차례(아래 → 위)
const SEG_RC = (RING_IN + RING_OUT) / 2;

export type TbmPhase = 'dig' | 'full' | 'retract' | 'erect' | 'extend';

export interface TbmOpts {
  /** 월드 평면: 이 평면보다 +z 쪽을 자른다(보통 normal (0,0,-1)) */
  cut: THREE.Plane;
  /** 흙 상자의 x 범위(기계 좌표) */
  earthX: [number, number];
  /** 이 x(기계 좌표)보다 뒤의 벽 고리는 그리지 않는다 */
  ringEndX: number;
  /** 흙 윗면 높이(기본 5.5, 아랫면은 그 반대) */
  earthTop?: number;
  /** 모형이 월드에서 줄어든 비율(입자 크기용) */
  worldScale: number;
  initialRings?: number;
  lowQuality?: boolean;
  /** 기계 부분을 이 레이어로 옮긴다(바닥 반사에서 빼서 그리기 호출을 줄일 때) */
  layer?: number;
}

export interface TbmInput {
  rpm: number; // 0~1 커터 헤드 회전
  push: number; // 0~1 추진
}

export interface TbmView {
  phase: TbmPhase;
  advance: number;
  stroke: number;
  /** 0~1.6 커터 부담(1 이면 한계) */
  load: number;
  stalled: boolean;
  noSpin: boolean;
  rings: number;
  /** 지금 깎는 속도(m/s) */
  rate: number;
  /** 0~1 흙이 흘러가는 정도 */
  flow: number;
  /** 벽 조각을 끼운 횟수(이 고리 안) */
  segDone: number;
}

const smooth = (t: number): number => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const seg01 = (t: number, a: number, b: number): number => smooth((t - a) / (b - a));

interface Chunk {
  u: number;
  on: boolean;
  pts: THREE.Vector3[];
  cum: number[];
  z: number;
  size: number;
  spin: THREE.Vector3;
  phase: number;
}

export interface HeadMats {
  steel: (c?: number, rough?: number, metal?: number) => THREE.MeshStandardMaterial;
  graphite: THREE.Material;
  orange: THREE.Material;
  bright: THREE.Material;
}

/** 커터 헤드(축 = x, 앞면이 x = 0 쪽). 살 8개 + 날 + 디스크 커터 + 링 기어 */
export function buildCutterHead(m: HeadMats, seg = 56, low = false): THREE.Group {
  const head = new THREE.Group();
  const tm = new THREE.Matrix4();
  const tq = new THREE.Quaternion();
  const tv = new THREE.Vector3();
  const ts = new THREE.Vector3(1, 1, 1);
  const te = new THREE.Euler();
  head.add(new THREE.Mesh(tubeGeometry(R_HEAD - 0.08, R_HEAD, -0.55, 0, seg), m.graphite));
  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(R_HEAD - 0.02, 0.08, 10, seg), m.orange);
  rimRing.rotation.y = Math.PI / 2;
  head.add(rimRing);
  // 살(petal) 8개: 바깥으로 갈수록 넓다
  const half = (r: number): number => 0.11 + r * 0.2;
  const sh = new THREE.Shape();
  sh.moveTo(-half(0.3), 0.3);
  sh.lineTo(half(0.3), 0.3);
  sh.lineTo(half(R_HEAD - 0.08), R_HEAD - 0.08);
  sh.lineTo(-half(R_HEAD - 0.08), R_HEAD - 0.08);
  sh.closePath();
  const spokeGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
  spokeGeo.translate(0, 0, -0.3);
  spokeGeo.rotateY(Math.PI / 2);
  const spokes: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 8; k++) {
    const g = spokeGeo.clone();
    g.rotateX((k * Math.PI) / 4);
    spokes.push(g);
  }
  head.add(new THREE.Mesh(mergeGeometries(spokes)!, m.steel(0x8c97a4, 0.42, 0.72)));
  // 살 가운데 주황 띠(살 앞면 x 0.03 보다 4 cm 솟게, 뒷면은 살 속에 묻는다)
  const stripe: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 8; k++) {
    const g = new THREE.BoxGeometry(0.05, R_HEAD - 0.9, 0.07);
    g.translate(0.045, 0.62 + (R_HEAD - 0.9) / 2, 0);
    g.rotateX((k * Math.PI) / 4);
    stripe.push(g);
  }
  head.add(new THREE.Mesh(mergeGeometries(stripe)!, m.orange));
  // 고리 모양 보강대
  for (const [r, tr] of [
    [0.95, 0.05],
    [1.45, 0.055]
  ] as const) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, tr, 8, seg), m.steel(0x909ba8, 0.35, 0.95));
    t.rotation.y = Math.PI / 2;
    t.position.x = 0.01;
    head.add(t);
  }
  // 허브: 살 앞면(x 0.03)보다 12 cm 솟은 둥근 받침(살들이 겹치는 가운데 r 0.58 까지 덮는다).
  // 그 위에 낮은 원뿔 중심부(뚜껑 없는 회전체, 밑단은 허브 속에 묻어 같은 평면에 면이 둘 생기지 않게).
  head.add(new THREE.Mesh(discGeometry(0.58, -0.6, 0.15, 40), m.graphite));
  const coneProfile = [
    new THREE.Vector2(0.44, 0.12),
    new THREE.Vector2(0.44, 0.22),
    new THREE.Vector2(0.36, 0.27),
    new THREE.Vector2(0.14, 0.4),
    new THREE.Vector2(0.0, 0.42)
  ];
  const coneGeo = new THREE.LatheGeometry(coneProfile, 40);
  coneGeo.rotateZ(-Math.PI / 2); // 축 y → x
  head.add(new THREE.Mesh(coneGeo, m.orange));
  // 날(커팅 비트): 살 가장자리 두 줄
  const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.1, 0.12), m.bright, 8 * 2 * 6);
  let bi = 0;
  for (let k = 0; k < 8; k++) {
    for (const side of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const r = 0.7 + j * 0.2;
        te.set((k * Math.PI) / 4, 0, 0);
        tq.setFromEuler(te);
        tv.set(0.07, r, side * (half(r) - 0.05)).applyQuaternion(tq);
        tm.compose(tv, tq, ts);
        bits.setMatrixAt(bi++, tm);
      }
    }
  }
  head.add(bits);
  // 디스크 커터: 살 가운데
  const dGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.07, 22);
  dGeo.rotateZ(Math.PI / 2);
  const discs = new THREE.InstancedMesh(dGeo, m.steel(0xd4dae1, 0.3, 0.6), 8 * 4 + 4);
  let di = 0;
  for (let k = 0; k < 8; k++) {
    for (const r of [0.85, 1.15, 1.5, 1.78]) {
      te.set((k * Math.PI) / 4, 0, 0);
      tq.setFromEuler(te);
      // 살 앞면(x 0.03)에 반쯤 묻혀 얹힌다(뜨지 않게)
      tv.set(0.06, r, 0).applyQuaternion(tq);
      tm.compose(tv, tq, ts);
      discs.setMatrixAt(di++, tm);
    }
  }
  // 중심 커터 4개: 원뿔 비탈(반지름 0.2~0.3)에 비스듬히 박힌다
  const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.55); // 원뿔 비탈에 맞춰 바깥으로 기울임
  const small = new THREE.Vector3(0.8, 0.8, 0.8);
  for (let k = 0; k < 4; k++) {
    te.set((k * Math.PI) / 2 + Math.PI / 4, 0, 0);
    tq.setFromEuler(te);
    tv.set(0.33, 0.24, 0).applyQuaternion(tq);
    tm.compose(tv, tq.clone().multiply(tilt), small);
    discs.setMatrixAt(di++, tm);
  }
  head.add(discs);
  // 구동 통(뒤)과 링 기어
  head.add(new THREE.Mesh(tubeGeometry(0.78, 0.86, -1.05, -0.5, seg), m.graphite));
  head.add(new THREE.Mesh(tubeGeometry(0.86, 1.3, -1.06, -0.94, seg), m.steel(0x59626d, 0.4, 0.9)));
  const gearTeeth = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.035, 6, low ? 40 : 96), m.orange);
  gearTeeth.rotation.y = Math.PI / 2;
  gearTeeth.position.x = -1.0;
  head.add(gearTeeth);
  mergeStatic(head);
  return head;
}

export class TbmRig {
  readonly group = new THREE.Group();
  readonly earth = new THREE.Group();
  readonly anchors: Record<string, THREE.Vector3> = {
    cutter: new THREE.Vector3(0.25, 1.3, 0),
    screw: new THREE.Vector3(-2.9, -0.55, 0),
    belt: new THREE.Vector3(-7.4, 0.55, 0),
    bin: new THREE.Vector3(-10.7, 0.15, 0),
    erector: new THREE.Vector3(-3.65, 1.1, 0),
    jack: new THREE.Vector3(-2.7, 1.5, 0),
    segment: new THREE.Vector3(-5.6, 0.9, 0)
  };
  readonly s: TbmView = { phase: 'dig', advance: 0, stroke: 0, load: 0, stalled: false, noSpin: false, rings: 0, rate: 0, flow: 0, segDone: 0 };
  /** 지금 끼우는 중인 벽 조각을 모두 끼우면 불린다(상태 안내용) */
  onRing: (() => void) | null = null;
  onStall: (() => void) | null = null;

  private o: TbmOpts;
  private head = new THREE.Group();
  private screwG = new THREE.Group();
  private beltMat: THREE.MeshStandardMaterial;
  private beltTex: THREE.CanvasTexture;
  private jackBody!: THREE.InstancedMesh;
  private jackRod!: THREE.InstancedMesh;
  private jackPad!: THREE.InstancedMesh;
  private jackAngles: number[] = [];
  private erectorRing = new THREE.Group();
  private arm = new THREE.Group();
  private armBar!: THREE.Mesh;
  private armPlate!: THREE.Mesh;
  private ringMesh!: THREE.InstancedMesh;
  private maxRings = 40;
  private ringFaces: number[] = [];
  private flyers: THREE.Mesh[] = [];
  private chunkMesh!: THREE.InstancedMesh;
  private chunks: Chunk[] = [];
  private spawnAcc = 0;
  private chunkHidden = false;
  private dust: Particles;
  private dustBelt: Particles;
  private heap!: THREE.Mesh;
  private bin = new THREE.Group();
  private binFill = 0;
  private binSlide = 0;
  private segStack!: THREE.Group;
  private earthBoxes: { tex: THREE.CanvasTexture; x0: number }[] = [];
  private lamps: THREE.Sprite[] = [];
  private t = 0;
  private timer = 0;
  private overT = 0;
  private spin = 0;
  private spinSpeed = 0;
  private flowV = 0;
  private armAngle = Math.PI;
  private tmpM = new THREE.Matrix4();
  private tmpQ = new THREE.Quaternion();
  private tmpV = new THREE.Vector3();
  private tmpS = new THREE.Vector3(1, 1, 1);
  private tmpE = new THREE.Euler();
  private readyDelay = 0;
  private dirty = true;

  constructor(o: TbmOpts) {
    this.o = o;
    const cut = o.cut;
    const low = !!o.lowQuality;
    const seg = low ? 32 : 56;

    const cache = new Map<string, THREE.MeshStandardMaterial>();
    const steel = (c = 0x8791a0, rough = 0.38, metal = 0.9): THREE.MeshStandardMaterial => {
      const key = `${c}|${rough}|${metal}`;
      let m = cache.get(key);
      if (!m) {
        m = this.mat(new THREE.MeshStandardMaterial({ color: c, metalness: metal, roughness: rough, envMapIntensity: 1.5 }));
        cache.set(key, m);
      }
      return m;
    };
    const dark = steel(0x454c57, 0.5, 0.8);
    const graphite = steel(0x5a626e, 0.42, 0.75);
    const orange = this.mat(new THREE.MeshStandardMaterial({ color: ORANGE, metalness: 0.35, roughness: 0.42 }));
    const bright = steel(0xdfe3e8, 0.34, 0.55);
    const concrete = this.mat(concreteMat());

    this.group.add(this.earth);

    // ───────── 커터 헤드(돈다) ─────────
    const head = this.head;
    head.add(buildCutterHead({ steel, graphite, orange, bright }, seg, low));
    this.group.add(head);

    // ───────── 앞 방패·꼬리 방패 ─────────
    this.group.add(new THREE.Mesh(tubeGeometry(R_SHELL_IN, R_SHELL_OUT, -2.6, -0.5, seg), graphite));
    this.group.add(new THREE.Mesh(tubeGeometry(R_SHELL_IN, R_SHELL_OUT, -4.4, -2.6, seg), graphite));
    for (const x of [-0.62, -1.9, -4.3]) {
      const band = new THREE.Mesh(tubeGeometry(R_SHELL_OUT - 0.01, R_SHELL_OUT + 0.025, x - 0.07, x + 0.07, seg), orange);
      this.group.add(band);
    }
    // 이음 고리 뒤 끝(-2.67)은 안쪽 받침 고리 끝면(-2.66)보다 1 cm 뒤 — 같은 평면이면 단면에서 두 끝면이 깜박인다
    const joint = new THREE.Mesh(tubeGeometry(R_SHELL_IN - 0.03, R_SHELL_OUT + 0.02, -2.67, -2.54, seg), dark);
    this.group.add(joint);
    // 칸막이 벽(격벽)과 안쪽 받침 고리
    // 격벽 테두리를 방패 벽 속(안 반지름 + 2 cm)까지 넣는다 — 반지름이 같으면 테두리 면과 방패 안쪽 면이 겹쳐 단면에서 깜박인다
    this.group.add(new THREE.Mesh(discGeometry(R_SHELL_IN + 0.02, -1.16, -1.04, seg), dark));
    this.group.add(new THREE.Mesh(tubeGeometry(1.25, R_SHELL_IN, -2.66, -2.5, seg), graphite));
    // 구동 모터
    const motors: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 + Math.PI / 8;
      const m = new THREE.CylinderGeometry(0.17, 0.17, 0.62, 16);
      m.rotateZ(Math.PI / 2);
      m.translate(-1.55, 1.12, 0);
      const gb = new THREE.BoxGeometry(0.3, 0.3, 0.3);
      gb.translate(-1.22, 1.12, 0);
      const mm = mergeGeometries([m, gb])!;
      mm.rotateX(a);
      motors.push(mm);
    }
    this.group.add(new THREE.Mesh(mergeGeometries(motors)!, orange));

    // ───────── 스크루 컨베이어(비스듬히 올라간다) ─────────
    const A = new THREE.Vector3(-0.8, -1.38, 0);
    const B = new THREE.Vector3(-4.9, 0.58, 0);
    const axis = new THREE.Vector3().subVectors(B, A);
    const L = axis.length();
    const dir = axis.clone().normalize();
    const screw = this.screwG;
    screw.position.copy(A);
    screw.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const casing = new THREE.Mesh(
      new THREE.LatheGeometry([new THREE.Vector2(0.31, 0), new THREE.Vector2(0.345, 0), new THREE.Vector2(0.345, L), new THREE.Vector2(0.31, L), new THREE.Vector2(0.31, 0)], 32),
      steel(0x8a97a5, 0.35, 0.9)
    );
    screw.add(casing);
    const flightHolder = new THREE.Group();
    flightHolder.add(new THREE.Mesh(helixGeometry(0.08, 0.3, L - 0.1, L / 0.42, 16), steel(0xc7ccd2, 0.28, 1)));
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, L, 16), dark);
    shaft.position.y = L / 2;
    flightHolder.add(shaft);
    this.flight = flightHolder;
    screw.add(flightHolder);
    const sMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 20), orange);
    sMotor.position.y = L + 0.25;
    screw.add(sMotor);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.33, 0.4, 24, 1, true), dark);
    funnel.position.y = -0.1;
    screw.add(funnel);
    this.group.add(screw);

    // ───────── 컨베이어 띠 ─────────
    const beltLen = 5.0;
    this.beltTex = beltTexture();
    this.beltTex.repeat.set(1, beltLen / 0.9);
    this.beltMat = this.mat(new THREE.MeshStandardMaterial({ map: this.beltTex, roughness: 0.75, metalness: 0.1 }));
    const beltMesh = new THREE.Mesh(new THREE.BoxGeometry(beltLen, 0.05, 0.62), this.beltMat);
    // 윗면 무늬 방향이 x 방향이 되게 uv 를 돌린다
    {
      const uv = beltMesh.geometry.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i);
        const v = uv.getY(i);
        uv.setXY(i, v, u);
      }
    }
    beltMesh.position.set(-5.05 - beltLen / 2, 0.4, 0);
    this.group.add(beltMesh);
    const frameBits: THREE.BufferGeometry[] = [];
    for (const z of [-0.34, 0.34]) {
      const b = new THREE.BoxGeometry(beltLen + 0.1, 0.1, 0.05);
      b.translate(-5.05 - beltLen / 2, 0.34, z);
      frameBits.push(b);
    }
    for (const x of [-5.4, -7.1, -8.8]) {
      for (const z of [-0.34, 0.34]) {
        const p = new THREE.BoxGeometry(0.07, 1.74, 0.07);
        p.translate(x, -0.55, z);
        frameBits.push(p);
      }
      const cross = new THREE.BoxGeometry(0.07, 0.07, 0.7);
      cross.translate(x, 0.2, 0);
      frameBits.push(cross);
    }
    this.group.add(new THREE.Mesh(mergeGeometries(frameBits)!, steel(0xe7a93a, 0.5, 0.5)));
    // 롤러(굴러가는 막대)
    const rollGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.6, 10);
    rollGeo.rotateX(Math.PI / 2);
    const rollers = new THREE.InstancedMesh(rollGeo, dark, 7);
    for (let i = 0; i < 7; i++) {
      this.tmpM.makeTranslation(-5.3 - i * 0.7, 0.33, 0);
      rollers.setMatrixAt(i, this.tmpM);
    }
    this.group.add(rollers);

    // ───────── 레일·운반 통·벽 조각 수레 ─────────
    const rails: THREE.BufferGeometry[] = [];
    // 레일·침목은 흙 상자 왼끝(earthX[0]) 안에서 끝낸다(모형 밖 허공으로 삐져나오지 않게)
    const railX0 = Math.max(-13.2, o.earthX[0] + 0.15);
    for (const z of [-0.5, 0.5]) {
      const r = new THREE.BoxGeometry(-4.0 - railX0, 0.06, 0.07);
      r.translate((railX0 - 4.0) / 2, -1.42, z);
      rails.push(r);
    }
    for (let i = 0; i < 19; i++) {
      const sx = -4.2 - i * 0.48;
      if (sx - 0.06 < railX0) break;
      const s = new THREE.BoxGeometry(0.12, 0.05, 1.2);
      s.translate(sx, -1.46, 0);
      rails.push(s);
    }
    this.group.add(new THREE.Mesh(mergeGeometries(rails)!, dark));

    // 운반 통
    const binParts: THREE.BufferGeometry[] = [];
    const bw = 1.7;
    const bd = 1.0;
    const bh = 0.62;
    const floor = new THREE.BoxGeometry(bw, 0.06, bd);
    floor.translate(0, 0.35, 0);
    binParts.push(floor);
    for (const sx of [-1, 1]) {
      const w = new THREE.BoxGeometry(0.05, bh, bd);
      w.translate(sx * (bw / 2), 0.35 + bh / 2, 0);
      binParts.push(w);
    }
    for (const sz of [-1, 1]) {
      const w = new THREE.BoxGeometry(bw, bh, 0.05);
      w.translate(0, 0.35 + bh / 2, sz * (bd / 2));
      binParts.push(w);
    }
    this.bin.add(new THREE.Mesh(mergeGeometries(binParts)!, steel(0x6d7783, 0.5, 0.8)));
    for (const sx of [-0.55, 0.55]) {
      for (const sz of [-0.38, 0.38]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 18), dark);
        w.rotation.x = Math.PI / 2;
        w.position.set(sx, 0.19, sz * 1.3);
        this.bin.add(w);
      }
    }
    this.heap = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), this.mat(new THREE.MeshStandardMaterial({ color: 0x7e6140, roughness: 1, flatShading: true })));
    this.heap.position.y = 0.38;
    this.heap.scale.set(1.5, 0.01, 0.85);
    this.bin.add(this.heap);
    this.bin.position.set(-10.55, -1.4 + 0.0, 0);
    this.bin.position.y = -0.35 - 0.7;
    this.group.add(this.bin);

    // 벽 조각 수레(조각이 쌓여 있다)
    this.segStack = new THREE.Group();
    const car = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 1.0), dark);
    car.position.y = 0.1;
    this.segStack.add(car);
    for (let i = 0; i < 4; i++) {
      const sl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.84), concrete);
      sl.position.y = 0.22 + i * 0.13;
      this.segStack.add(sl);
    }
    this.segStack.position.set(-6.4, -1.5 + 0.02, 0);
    this.group.add(this.segStack);

    // ───────── 유압 잭 ─────────
    const nJ = 12;
    const jb = new THREE.CylinderGeometry(0.1, 0.1, 0.95, 16);
    jb.rotateZ(Math.PI / 2);
    this.jackBody = new THREE.InstancedMesh(jb, orange, nJ);
    const jr = new THREE.CylinderGeometry(0.058, 0.058, 1, 12);
    jr.rotateZ(Math.PI / 2);
    this.jackRod = new THREE.InstancedMesh(jr, bright, nJ);
    this.jackPad = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.2, 0.26), dark, nJ);
    for (let k = 0; k < nJ; k++) this.jackAngles.push((k * Math.PI * 2) / nJ + Math.PI / nJ);
    this.group.add(this.jackBody, this.jackRod, this.jackPad);

    // ───────── 벽 조각 끼우는 팔(이렉터) ─────────
    const ringG = this.erectorRing;
    const rb = new THREE.Mesh(tubeGeometry(1.02, 1.2, ERECT_X - 0.2, ERECT_X + 0.2, seg), steel(0x5c6671, 0.4, 0.9));
    ringG.add(rb);
    const lugs: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 6; k++) {
      const g = new THREE.BoxGeometry(0.34, 0.12, 0.2);
      g.translate(ERECT_X, 1.2, 0);
      g.rotateX((k * Math.PI) / 3);
      lugs.push(g);
    }
    ringG.add(new THREE.Mesh(mergeGeometries(lugs)!, orange));
    const gearT = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.03, 6, low ? 40 : 96), bright);
    gearT.rotation.y = Math.PI / 2;
    gearT.position.x = ERECT_X + 0.2;
    ringG.add(gearT);
    this.group.add(ringG);
    // 받침 두 개(고정)
    for (const sx of [-0.15, 0.15]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.14), dark);
      post.position.set(ERECT_X + sx * 2.2, -1.15, 0);
      this.group.add(post);
    }
    // 팔(별도: 각도·길이를 직접 정한다)
    this.armBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1, 0.16), steel(0xe7a93a, 0.4, 0.6));
    this.arm.add(this.armBar);
    this.armPlate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 0.42), dark);
    this.arm.add(this.armPlate);
    this.arm.position.x = ERECT_X;
    this.group.add(this.arm);

    // ───────── 벽 고리 ─────────
    const segGeo = sectorGeometry(RING_IN, RING_OUT, RING_LEN - 0.02, SEG_ANG);
    this.segGeo = segGeo;
    this.concrete = concrete;
    this.ringMesh = new THREE.InstancedMesh(segGeo, concrete, this.maxRings * 3);
    this.ringMesh.frustumCulled = false;
    this.group.add(this.ringMesh);
    this.initRings();

    // ───────── 흙 덩어리·먼지 ─────────
    const chunkGeo = new THREE.IcosahedronGeometry(0.5, 0);
    const chunkMat = this.mat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }));
    const nCh = low ? 50 : 90;
    this.chunkMesh = new THREE.InstancedMesh(chunkGeo, chunkMat, nCh);
    this.chunkMesh.frustumCulled = false;
    const col = new THREE.Color();
    for (let i = 0; i < nCh; i++) {
      col.setHSL(0.075 + Math.random() * 0.03, 0.35 + Math.random() * 0.2, 0.2 + Math.random() * 0.14);
      this.chunkMesh.setColorAt(i, col);
      this.chunks.push({ u: 0, on: false, pts: [], cum: [], z: 0, size: 0.1, spin: new THREE.Vector3(), phase: Math.random() * 6 });
      this.tmpM.makeScale(0, 0, 0);
      this.chunkMesh.setMatrixAt(i, this.tmpM);
    }
    this.group.add(this.chunkMesh);
    const ws = o.worldScale;
    this.dust = new Particles({ kind: 'smoke', color: 0x9b7c56, count: 90, rate: 40, life: [0.7, 1.4], size: [0.1 * ws * 2.2, 0.45 * ws * 2.2], velocity: [0.6 * ws, 0.5 * ws, 0.5 * ws], spread: 0.45 * ws, gravity: -0.15 * ws, drag: 1.1, radius: 0.35 * ws, opacity: 0.4 });
    this.dust.position.set(0.5, -0.2, 0.0);
    this.group.add(this.dust);
    this.dustBelt = new Particles({ kind: 'smoke', color: 0x9b7c56, count: 40, rate: 18, life: [0.5, 0.9], size: [0.06 * ws * 2.2, 0.22 * ws * 2.2], velocity: [-0.15 * ws, 0.15 * ws, 0.0], spread: 0.2 * ws, gravity: -0.05 * ws, drag: 1.4, radius: 0.18 * ws, opacity: 0.32 });
    this.dustBelt.position.set(-9.95, -0.3, 0);
    this.group.add(this.dustBelt);

    // 작업등
    for (const p of [
      [-1.8, 1.4],
      [-3.2, 1.4],
      [-5.6, 1.0]
    ] as const) {
      const l = glowSprite(0xffd9a0, 0.5, 0.7);
      l.position.set(p[0], p[1], 0.2);
      this.group.add(l);
      this.lamps.push(l);
    }

    // ───────── 땅(상자) ─────────
    const tex = strataTexture();
    const [ex0, ex1] = o.earthX;
    const mkEarth = (x0: number, x1: number, y0: number, y1: number, z0 = -3, z1 = 0): THREE.Mesh => {
      const t = tex.clone();
      t.userData.keep = false;
      t.needsUpdate = true;
      t.repeat.set((x1 - x0) / 8, (y1 - y0) / 12);
      t.offset.set(0, (y0 + 6) / 12);
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.MeshStandardMaterial({ map: t, color: 0xb9ab9c, roughness: 1, metalness: 0 }));
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      this.earth.add(m);
      this.earthBoxes.push({ tex: t, x0 });
      return m;
    };
    const et = o.earthTop ?? 5.5;
    mkEarth(ex0, ex1, R_BORE, et);
    mkEarth(ex0, ex1, -et, -R_BORE);
    mkEarth(0.3, ex1, -R_BORE, R_BORE);
    // 터널 벽 뒤 틈을 메우는 시멘트 띠(꼬리 방패 끝 뒤쪽)
    const groutMat = new THREE.MeshStandardMaterial({ color: 0x8c8a84, roughness: 0.95 });
    const gLen = -4.4 - ex0;
    for (const sy of [-1, 1]) {
      const gm = new THREE.Mesh(new THREE.BoxGeometry(gLen, R_BORE - RING_OUT, 3), groutMat);
      gm.position.set(ex0 + gLen / 2, sy * (RING_OUT + (R_BORE - RING_OUT) / 2), -1.5);
      this.group.add(gm);
    }

    this.group.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = false;
        mesh.receiveShadow = false;
      }
    });
    this.group.userData.cut = cut;
    mergeStatic(this.bin, [this.heap]);
    mergeStatic(this.erectorRing);
    this.moving = [this.head, this.flight, this.erectorRing, this.arm, this.bin, this.segStack, this.earth, this.dust, this.dustBelt];
    mergeStatic(this.group, this.moving);
    this.setLayer(o.layer);
    this.apply();
  }

  private flight!: THREE.Group;
  private moving: THREE.Object3D[] = [];
  private segGeo!: THREE.BufferGeometry;
  private concrete!: THREE.Material;

  /** 재질에 자르는 평면을 단다 */
  private mat<T extends THREE.MeshStandardMaterial>(m: T): T {
    m.clippingPlanes = [this.o.cut];
    m.side = THREE.DoubleSide;
    return m;
  }

  // ───────────────────────── 조작 ─────────────────────────

  /** 벽 조각 끼우기 시작(잭이 끝까지 뻗었을 때만) */
  requestRing(): boolean {
    if (this.s.phase !== 'full') return false;
    this.s.phase = 'retract';
    this.timer = 0;
    this.s.segDone = 0;
    return true;
  }

  /** 멈춘 커터를 다시 돌릴 수 있게(추진은 0 으로 내린 뒤) */
  restart(): void {
    this.s.stalled = false;
    this.overT = 0;
  }

  private initRings(): void {
    this.ringFaces.length = 0;
    const n0 = this.o.initialRings ?? 6;
    for (let i = n0 - 1; i >= 0; i--) this.ringFaces.push(FACE_X - RING_LEN * i);
    this.ringFaces.sort((a, b) => a - b);
  }

  /** 처음 상태로 */
  reset(): void {
    const s = this.s;
    s.phase = 'dig';
    s.advance = 0;
    s.stroke = 0;
    s.load = 0;
    s.stalled = false;
    s.rings = 0;
    s.segDone = 0;
    s.rate = 0;
    this.overT = 0;
    this.timer = 0;
    this.binFill = 0;
    this.initRings();
    this.chunks.forEach((c, i) => {
      c.on = false;
      this.hideChunk(i);
    });
    this.chunkHidden = true;
    for (const f of this.flyers) f.visible = false;
    this.dirty = true;
  }

  /** 한 번 밀기를 끝낸 것으로 하고 벽 조각 끼울 차례로 건너뛴다(설명용) */
  skipToFull(): void {
    const s = this.s;
    if (s.phase !== 'dig') return;
    s.advance += STROKE - s.stroke;
    s.stroke = STROKE;
    s.phase = 'full';
    this.dirty = true;
  }

  /** 자동 운전(전시대 모형): 알맞은 회전·추진으로 판 뒤 알아서 벽 조각을 끼운다 */
  autoInput(dt: number): TbmInput {
    if (this.s.phase === 'full') {
      this.readyDelay += dt;
      if (this.readyDelay > 0.7) {
        this.readyDelay = 0;
        this.requestRing();
      }
    }
    return { rpm: 0.8, push: 0.5 };
  }

  // ───────────────────────── 매 프레임 ─────────────────────────

  update(dt: number, inp: TbmInput, erectSpeed = 1): void {
    const s = this.s;
    this.t += dt;
    const rpm = Math.max(0, Math.min(1, inp.rpm));
    const push = Math.max(0, Math.min(1, inp.push));

    // ── 깎기 계산 ──
    const vPush = push * 0.6;
    const vCap = rpm * 0.55;
    s.noSpin = push > 0.03 && rpm < 0.06;
    let load = vPush < 0.01 ? 0 : vPush / Math.max(0.03, vCap);
    if (s.phase !== 'dig') load = 0;
    s.load = Math.min(1.6, load);
    if (s.phase === 'dig' && !s.stalled) {
      if (load > 1.25) this.overT += dt;
      else this.overT = Math.max(0, this.overT - dt * 0.8);
      if (this.overT > 0.75) {
        s.stalled = true;
        this.onStall?.();
      }
    }
    let v = 0;
    if (s.phase === 'dig' && !s.stalled) v = Math.min(vPush, vCap);
    s.rate = v;
    if (v > 0) {
      s.stroke += v * dt;
      s.advance += v * dt;
      this.dirty = true;
      if (s.stroke >= STROKE) {
        s.advance -= s.stroke - STROKE;
        s.stroke = STROKE;
        s.phase = 'full';
      }
    }

    // 머리 회전
    const wantSpin = s.stalled ? 0 : rpm * 1.25;
    this.spinSpeed += (wantSpin - this.spinSpeed) * Math.min(1, dt * (s.stalled ? 7 : 2.5));
    this.spin += this.spinSpeed * dt;
    this.head.rotation.x = -this.spin;
    const strain = s.phase === 'dig' && !s.stalled ? Math.max(0, load - 0.9) : 0;
    this.head.position.y = Math.sin(this.t * 61) * 0.012 * strain;
    this.head.position.z = Math.cos(this.t * 53) * 0.012 * strain;

    // 흙 흐름 속도(스크루가 도는 만큼)
    const wantFlow = s.stalled ? 0 : rpm > 0.04 ? 0.35 + 0.65 * rpm : 0;
    this.flowV += (wantFlow - this.flowV) * Math.min(1, dt * 3);
    s.flow = this.flowV;
    this.screwSpinStep(dt);

    // ── 흙 덩어리 ──
    this.spawnAcc += dt * v * 85;
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1;
      this.spawnChunk();
    }
    this.updateChunks(dt);

    // 먼지(앞)
    this.dust.rate = v > 0.01 ? Math.min(1, 0.35 + v * 2.2) : 0;
    this.dust.emitting = v > 0.01;
    this.dust.update(dt);
    this.dustBelt.update(dt);

    // ── 단계(잭·벽 조각) ──
    this.stepPhases(dt, erectSpeed);

    if (this.dirty) {
      this.apply();
      this.dirty = false;
    }
    this.applyJacks();
    this.applyEarth();
    this.beltTex.offset.y = (this.beltTex.offset.y + dt * this.flowV * 1.45 * 0.9) % 1000;

    // 운반 통(꽉 차면 뒤로 빠짐)
    this.stepBin(dt);
    for (const [i, l] of this.lamps.entries()) {
      (l.material as THREE.SpriteMaterial).opacity = 0.55 + 0.12 * Math.sin(this.t * 2 + i);
    }
  }

  private screwSpinStep(dt: number): void {
    this.flight.rotation.y += this.flowV * 5.2 * dt;
  }

  private stepBin(dt: number): void {
    if (this.binFill >= 1 && this.binSlide === 0) this.binSlide = 0.0001;
    if (this.binSlide > 0) {
      this.binSlide += dt * 0.55;
      const k = smooth(this.binSlide);
      this.bin.position.x = -10.55 - k * 6;
      if (this.binSlide >= 1) {
        this.binSlide = 0;
        this.binFill = 0;
        this.bin.position.x = -10.55;
      }
    }
    const f = Math.min(1, this.binFill);
    this.heap.scale.set(1.5, Math.max(0.01, f * 0.75), 0.85);
    this.heap.visible = f > 0.02 || this.binSlide > 0;
  }

  // ───────── 흙 덩어리 ─────────

  private spawnChunk(): void {
    const c = this.chunks.find((q) => !q.on);
    if (!c) return;
    c.on = true;
    c.u = 0;
    c.z = -0.05 - Math.random() * 0.62;
    c.size = 0.09 + Math.random() * 0.11;
    c.spin.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    const z = c.z;
    const start = new THREE.Vector3(-0.45 - Math.random() * 0.4, -0.3 + Math.random() * 1.5, z);
    const inlet = new THREE.Vector3(-0.86, -1.2 + Math.random() * 0.04, z * 0.3);
    const outlet = new THREE.Vector3(-4.78, 0.66, z * 0.3);
    const belt0 = new THREE.Vector3(-5.1, 0.5 + c.size * 0.4, z * 0.3);
    const belt1 = new THREE.Vector3(-9.8, 0.5 + c.size * 0.4, z * 0.3);
    const drop = new THREE.Vector3(-10.5 - Math.random() * 0.3, -0.35 + Math.random() * 0.1, z * 0.3);
    c.pts = [start, inlet, outlet, belt0, belt1, drop];
    c.cum = [0];
    for (let i = 1; i < c.pts.length; i++) c.cum.push(c.cum[i - 1]! + c.pts[i]!.distanceTo(c.pts[i - 1]!));
  }

  private hideChunk(i: number): void {
    this.tmpM.makeScale(0, 0, 0);
    this.chunkMesh.setMatrixAt(i, this.tmpM);
  }

  private updateChunks(dt: number): void {
    const vS = 1.45 * this.flowV;
    let any = false;
    for (let i = 0; i < this.chunks.length; i++) {
      const c = this.chunks[i]!;
      if (!c.on) continue;
      any = true;
      const fall = c.u < c.cum[1]!;
      c.u += (fall ? 2.6 : vS) * dt;
      const total = c.cum[c.cum.length - 1]!;
      if (c.u >= total) {
        c.on = false;
        this.hideChunk(i);
        this.binFill += 0.05;
        this.dustBelt.rate = 1;
        continue;
      }
      let k = 1;
      while (k < c.cum.length - 1 && c.cum[k]! <= c.u) k++;
      const a = c.pts[k - 1]!;
      const b = c.pts[k]!;
      const t = (c.u - c.cum[k - 1]!) / Math.max(1e-6, c.cum[k]! - c.cum[k - 1]!);
      this.tmpV.lerpVectors(a, b, t);
      if (k === 2) this.tmpV.y += Math.sin(c.u * 7 + c.phase) * 0.025; // 스크루 안에서 굴러간다
      this.tmpE.set(c.spin.x * c.u, c.spin.y * c.u, c.spin.z * c.u);
      this.tmpQ.setFromEuler(this.tmpE);
      this.tmpS.setScalar(c.size);
      this.tmpM.compose(this.tmpV, this.tmpQ, this.tmpS);
      this.chunkMesh.setMatrixAt(i, this.tmpM);
    }
    this.tmpS.set(1, 1, 1);
    if (any || this.chunkHidden) this.chunkMesh.instanceMatrix.needsUpdate = true;
    this.chunkHidden = any;
  }

  // ───────── 잭·벽 조각 단계 ─────────

  private jackExt(): number {
    const s = this.s;
    if (s.phase === 'dig' || s.phase === 'full') return 0.3 + s.stroke;
    if (s.phase === 'retract') return lerp(0.3 + STROKE, 0.0, seg01(this.timer, 0, 0.9));
    if (s.phase === 'erect') return 0.0;
    return lerp(0.0, 0.3, seg01(this.timer, 0, 0.7)); // extend
  }

  private stepPhases(dt: number, speed: number): void {
    const s = this.s;
    if (s.phase === 'retract') {
      this.timer += dt * speed;
      if (this.timer >= 0.9) {
        s.phase = 'erect';
        this.timer = 0;
        s.segDone = 0;
      }
    } else if (s.phase === 'erect') {
      this.timer += dt * speed;
      const T = 2.9;
      const idx = Math.floor(this.timer / T);
      if (idx >= 3) {
        // 한 고리를 다 끼웠다
        for (const f of this.flyers) f.visible = false;
        this.ringFaces.push(FACE_X + s.advance);
        s.rings++;
        s.phase = 'extend';
        this.timer = 0;
        this.dirty = true;
        this.onRing?.();
      } else s.segDone = idx;
    } else if (s.phase === 'extend') {
      this.timer += dt * speed;
      if (this.timer >= 0.7) {
        s.phase = 'dig';
        s.stroke = 0;
        this.timer = 0;
        this.dirty = true;
      }
    }
    this.applyErector();
  }

  private setLayer(layer?: number): void {
    if (layer === undefined) return;
    for (const c of this.group.children) if (c !== this.earth) c.traverse((o) => o.layers.set(layer));
  }

  private ensureFlyers(): void {
    if (this.flyers.length) return;
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(this.segGeo, this.concrete);
      m.visible = false;
      m.frustumCulled = false;
      if (this.o.layer !== undefined) m.layers.set(this.o.layer);
      this.group.add(m);
      this.flyers.push(m);
    }
  }

  /** 팔·조각의 위치(erect 단계의 시간으로 정한다) */
  private applyErector(): void {
    this.ensureFlyers();
    const s = this.s;
    const T = 2.9;
    let armAng = this.armAngle;
    let tipR = 1.12;
    const placed = (j: number): void => {
      // j 번째 조각은 끼워졌다: 벽 고리 위치에 둔다
      const f = this.flyers[j]!;
      f.visible = true;
      f.rotation.set(-SEG_CENTERS[j]!, 0, 0);
      f.position.set(FACE_X - RING_LEN + 0.01, 0, 0);
      f.position.y += Math.cos(SEG_CENTERS[j]!) * 0;
    };
    for (const f of this.flyers) f.visible = false;
    if (s.phase === 'erect') {
      const idx = Math.min(2, Math.floor(this.timer / T));
      const t = this.timer - idx * T;
      for (let j = 0; j < idx; j++) placed(j);
      const f = this.flyers[idx]!;
      const target = SEG_CENTERS[idx]!;
      const prev = idx === 0 ? Math.PI : SEG_CENTERS[idx - 1]!;
      let ang: number;
      let rc: number;
      let x: number;
      if (t < 0.7) {
        // 조각이 수레에서 밀려 나오고, 팔은 아래로 돈다
        const k = seg01(t, 0, 0.7);
        x = lerp(-6.5, ERECT_X, k);
        ang = lerp(prev, Math.PI, k);
        rc = 1.35;
        armAng = ang;
        tipR = 1.12;
      } else if (t < 1.1) {
        x = ERECT_X;
        ang = Math.PI;
        rc = 1.35;
        armAng = Math.PI;
        tipR = lerp(1.12, rc - 0.17, seg01(t, 0.7, 1.1));
      } else if (t < 2.0) {
        const k = seg01(t, 1.1, 2.0);
        x = ERECT_X;
        ang = lerp(Math.PI, target, k);
        rc = 1.35;
        armAng = ang;
        tipR = rc - 0.17;
      } else if (t < 2.5) {
        const k = seg01(t, 2.0, 2.5);
        x = ERECT_X;
        ang = target;
        rc = lerp(1.35, SEG_RC, k);
        armAng = ang;
        tipR = rc - 0.17;
      } else {
        const k = seg01(t, 2.5, 2.9);
        x = ERECT_X;
        ang = target;
        rc = SEG_RC;
        armAng = ang;
        tipR = lerp(rc - 0.17, 1.12, k);
      }
      f.visible = true;
      f.rotation.set(-ang, 0, 0);
      const d = rc - SEG_RC;
      f.position.set(x - (RING_LEN - 0.02) / 2, Math.cos(ang) * d, -Math.sin(ang) * d);
      // 압출한 조각은 x 가 0 ~ len 이므로 가운데를 맞춘다
      if (idx === 0 && t < 0.7) f.position.x = x - (RING_LEN - 0.02) / 2;
      this.armAngle = armAng;
    }
    // 팔 그리기
    const bar = this.armBar;
    const len = Math.max(0.05, tipR - 1.2);
    this.arm.rotation.x = -armAng;
    bar.scale.y = len;
    bar.position.y = 1.2 + len / 2;
    this.armPlate.position.y = tipR;
    this.armPlate.visible = true;
    // 이렉터 고리는 팔과 같이 돈다
    this.erectorRing.rotation.x = -armAng;
    // 수레 위 조각 더미: 하나씩 줄어든다
    const taken = s.phase === 'erect' ? Math.min(3, Math.floor(this.timer / T) + (this.timer % T > 0.7 ? 1 : 0)) : 0;
    this.segStack.children.forEach((c, i) => {
      if (i > 0) c.visible = i - 1 < 4 - taken;
    });
  }

  private applyJacks(): void {
    const ext = this.jackExt();
    const faceX = MOUNT_X - ext;
    let n = 0;
    for (const a of this.jackAngles) {
      const y = Math.cos(a) * 1.64;
      const z = -Math.sin(a) * 1.64;
      // 몸통
      this.tmpM.makeTranslation(MOUNT_X + 0.475, y, z);
      this.jackBody.setMatrixAt(n, this.tmpM);
      // 막대
      this.tmpM.makeScale(Math.max(0.02, ext + 0.05), 1, 1);
      this.tmpM.setPosition(MOUNT_X - ext / 2 + 0.02, y, z);
      this.jackRod.setMatrixAt(n, this.tmpM);
      // 받침판
      this.tmpQ.setFromEuler(this.tmpE.set(-a, 0, 0));
      this.tmpM.compose(this.tmpV.set(faceX, y, z), this.tmpQ, this.tmpS.set(1, 1, 1));
      this.jackPad.setMatrixAt(n, this.tmpM);
      n++;
    }
    this.jackBody.instanceMatrix.needsUpdate = true;
    this.jackRod.instanceMatrix.needsUpdate = true;
    this.jackPad.instanceMatrix.needsUpdate = true;
  }

  private applyEarth(): void {
    const adv = this.s.advance;
    for (const b of this.earthBoxes) b.tex.offset.x = (b.x0 + adv) / 8;
  }

  /** 벽 고리 위치를 다시 계산 */
  private apply(): void {
    const adv = this.s.advance;
    let n = 0;
    const endX = this.o.ringEndX;
    const first = Math.max(0, this.ringFaces.length - this.maxRings);
    for (let i = first; i < this.ringFaces.length; i++) {
      const face = this.ringFaces[i]! - adv;
      const x0 = face - RING_LEN;
      if (x0 < endX) continue;
      for (const c of SEG_CENTERS) {
        this.tmpQ.setFromEuler(this.tmpE.set(-c, 0, 0));
        this.tmpM.compose(this.tmpV.set(x0 + 0.01, 0, 0), this.tmpQ, this.tmpS.set(1, 1, 1));
        this.ringMesh.setMatrixAt(n++, this.tmpM);
      }
    }
    this.ringMesh.count = n;
    this.ringMesh.instanceMatrix.needsUpdate = true;
  }

  // ───────────────────────── 보조 ─────────────────────────

  /** 한 단계의 이름(안내 글용): 지금 기계가 하는 일 */
  doing(): 'cut' | 'carry' | 'erect' | 'push' {
    return this.s.phase === 'erect' || this.s.phase === 'retract' ? 'erect' : 'cut';
  }

  dispose(): void {
    this.dust.dispose();
    this.dustBelt.dispose();
  }
}
