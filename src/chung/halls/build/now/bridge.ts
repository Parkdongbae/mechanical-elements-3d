// 다리 모형(사장교 · 현수교 · 사장+현수 합친 다리 · 비대칭 사장교) — 차를 올리면 케이블이 당기는 힘(파란 화살표)과 탑이 누르는 힘(빨간 화살표)이 바뀐다.
// 힘은 원리를 보이는 단순한 모형으로 구한다: 바닥판 무게와 차 무게를 가장 가까운 두 받침(케이블·수직 줄)에 나누고(비율 배분),
// 케이블 힘 = 받침이 맡은 무게 ÷ 케이블 기울기의 사인값. 탑이 누르는 힘 = 케이블들이 맡은 무게의 합. 숫자는 보이지 않고 화살표 길이·색으로만 보인다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ArrowSet, clamp01, smooth, speckle } from '../common';
import { colorGeo } from '../road/vehicles';

export type BridgeKind = 'stayed' | 'suspension' | 'hybrid' | 'asym';

const DECK_Y = 0.26;
const HALF = 1.6; // 바닥판 반 길이
const DECK_W = 0.2;
const SEG = 64;
const CABLE_Z = 0.1;
const WATER_Y = 0.045;
const ANCHOR_X = 1.72;
const SPEC_TIER: Record<BridgeKind, number> = { stayed: 0.016, suspension: 0.03, hybrid: 0.022, asym: 0.02 };

interface Support {
  x: number;
  kind: 'stay' | 'hanger';
  /** 위쪽 끝(좌표). 수직 줄은 케이블 높이에서 갱신 */
  top: THREE.Vector3;
  side: 1 | -1;
  /** 끊긴 케이블(true 면 힘을 받지 않는다) */
  cut: boolean;
  R: number;
  T: number;
  sin: number;
  tower: number;
}

interface TowerSpec {
  x: number;
  h: number;
  lean: number;
}

function towerGeo(t: TowerSpec): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const shear = new THREE.Matrix4().makeShear(t.lean, 0, 0, 0, 0, 0);
  const col = 0xd8dbe0;
  for (const s of [-1, 1]) {
    // 위로 갈수록 가늘어지는 다리(아래 0.05 폭 → 위 0.03)
    const g = new THREE.CylinderGeometry(0.018, 0.03, t.h, 4);
    g.rotateY(Math.PI / 4);
    g.translate(0, t.h / 2, 0);
    g.applyMatrix4(shear);
    g.translate(t.x, 0.05, s * 0.11);
    parts.push(colorGeo(g, col));
  }
  for (const f of [0.55, 0.96]) {
    // 가로보 끝은 다리 기둥 속에 묻힌다(기둥 바깥면과 같은 면이 되지 않게)
    const g = new THREE.BoxGeometry(0.03, 0.03, 0.235);
    g.translate(0, t.h * f, 0);
    g.applyMatrix4(shear);
    g.translate(t.x, 0.05, 0);
    parts.push(colorGeo(g, col));
  }
  // 받침(교각): 물속에서 올라오는 네모 기둥
  const pier = new THREE.BoxGeometry(0.14, 0.2, 0.3);
  pier.translate(t.x, 0.1 + 0.005, 0);
  parts.push(colorGeo(pier, 0xb9bec5));
  const out = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return out;
}

function carGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const bx = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number): THREE.BufferGeometry => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    return colorGeo(g, hex);
  };
  parts.push(bx(0.15, 0.03, 0.075, 0, 0.032, 0, 0xffffff));
  parts.push(bx(0.08, 0.03, 0.066, -0.005, 0.062, 0, 0xe6eef7));
  parts.push(bx(0.082, 0.014, 0.067, -0.005, 0.066, 0, 0x2f4a66));
  for (const x of [-0.05, 0.05]) for (const z of [-0.036, 0.036]) {
    const g = new THREE.CylinderGeometry(0.017, 0.017, 0.012, 12);
    g.rotateX(Math.PI / 2);
    g.translate(x, 0.017, z);
    parts.push(colorGeo(g, 0x202226));
  }
  const out = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return out;
}

const CAR_COLORS = [0xf0852a, 0x2f7de1, 0xd83a3a, 0xf4f4f2, 0xf2c230, 0x3fae6a];

export interface BridgeState {
  /** 케이블 중 가장 팽팽한 정도 0~1 */
  tension: number;
  /** 탑이 누르는 힘 0~1 */
  compress: number;
  /** 고정 장치가 당기는 힘 0~1(없으면 0) */
  anchor: number;
  /** 바닥판 기울기(롤) 0~1 */
  tilt: number;
}

export class BridgeModel {
  readonly group = new THREE.Group();
  readonly state: BridgeState = { tension: 0, compress: 0, anchor: 0, tilt: 0 };
  /** 차 위치(−1.3~1.3) */
  carX = 0;
  cars = 2;
  released = false;
  /** 비대칭 사장교에서 끊을 케이블(앞쪽 줄) */
  cutOn = false;
  private deck: THREE.Mesh;
  private deckGeo: THREE.BoxGeometry;
  private towers: THREE.Mesh[] = [];
  private towerSpecs: TowerSpec[] = [];
  private supports: Support[] = [];
  private cableMesh: THREE.InstancedMesh;
  private mainMesh: THREE.Mesh | null = null;
  private anchorBlocks: THREE.Mesh | null = null;
  private carMesh: THREE.InstancedMesh;
  private arrows: ArrowSet;
  private sagE = 0;
  private sagTarget = 0;
  private anchorSlide = 0;
  private tmpM = new THREE.Matrix4();
  private tmpQ = new THREE.Quaternion();
  private tmpC = new THREE.Color();
  private dispF = new Float32Array(SEG + 1);
  private dispB = new Float32Array(SEG + 1);
  private lean = 0;
  private cutIndex = -1;
  private dirty = true;
  private bright: boolean;
  private yAxis = new THREE.Vector3(0, 1, 0);
  private mainTop = 0.8;
  private mainSag = 0.46;
  private mainXt = 0.85;
  private hasMain: boolean;
  private backAnchors = false;

  /** 탑 위 빨간 화살표 길이 배율(큰 모형은 천장에 닿지 않게 줄인다) */
  private towerArrowK: number;
  constructor(
    readonly kind: BridgeKind,
    bright: boolean,
    o: { towerArrowK?: number; texRep?: number } = {}
  ) {
    this.bright = bright;
    this.towerArrowK = o.towerArrowK ?? 1;
    // 물과 양끝 땅
    const water = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 0.62), new THREE.MeshStandardMaterial({ color: 0x2f8fd0, roughness: 0.12, transparent: true, opacity: 0.75 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, WATER_Y, 0);
    this.group.add(water);
    const land = new THREE.MeshStandardMaterial({ map: speckle('#8a8174', '#5a5347', '#b5ab9a', { n: 900, blob: [2, 8], rep: [o.texRep ?? 1, o.texRep ?? 1] }), roughness: 1 });
    const lg = [new THREE.BoxGeometry(0.52, 0.2, 0.62), new THREE.BoxGeometry(0.52, 0.2, 0.62)];
    lg[0]!.translate(-1.64, 0.1, 0);
    lg[1]!.translate(1.64, 0.1, 0);
    // 땅 윗면 높이 0.2 보다 바닥판(DECK_Y 0.26)이 위 — 땅 위에 바닥판 끝이 걸치게
    const lands = new THREE.Mesh(mergeGeometries(lg.map((g) => g.toNonIndexed()), false)!, land);
    this.group.add(lands);
    // 바닥판(길이 방향으로 잘게 나눈 상자 — 정점 높이를 매 프레임 바꾼다)
    this.deckGeo = new THREE.BoxGeometry(HALF * 2, 0.026, DECK_W, SEG, 1, 1);
    const dc = document.createElement('canvas');
    dc.width = 512;
    dc.height = 64;
    const dg = dc.getContext('2d')!;
    dg.fillStyle = '#34373d';
    dg.fillRect(0, 0, 512, 64);
    dg.fillStyle = '#e8e8e0';
    for (let x = 6; x < 512; x += 64) dg.fillRect(x, 30, 34, 4);
    dg.fillStyle = '#f2c230';
    dg.fillRect(0, 4, 512, 3);
    dg.fillRect(0, 57, 512, 3);
    const dtex = new THREE.CanvasTexture(dc);
    dtex.colorSpace = THREE.SRGBColorSpace;
    dtex.wrapS = THREE.RepeatWrapping;
    dtex.repeat.set(2, 1);
    const sideM = new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: 0.6, metalness: 0.2 });
    const topM = new THREE.MeshStandardMaterial({ map: dtex, roughness: 0.85 });
    // BoxGeometry 면 순서: +x, −x, +y, −y, +z, −z → 윗면만 도로 무늬. 그리기 호출을 줄이려고 묶음을 셋으로 합친다(옆 · 위 · 옆)
    {
      const gs = this.deckGeo.groups;
      const s0 = gs[0]!.start;
      const e1 = gs[1]!.start + gs[1]!.count;
      const top = gs[2]!;
      const rest0 = gs[3]!.start;
      const restEnd = gs[5]!.start + gs[5]!.count;
      this.deckGeo.clearGroups();
      this.deckGeo.addGroup(s0, e1 - s0, 0);
      this.deckGeo.addGroup(top.start, top.count, 1);
      this.deckGeo.addGroup(rest0, restEnd - rest0, 0);
    }
    this.deck = new THREE.Mesh(this.deckGeo, [sideM, topM]);
    this.deck.position.y = DECK_Y;
    this.group.add(this.deck);

    // 형식별 구성
    const sup: Support[] = [];
    const add = (x: number, kind: 'stay' | 'hanger', tx: number, ty: number, tower: number): void => {
      for (const side of [1, -1] as const) sup.push({ x, kind, top: new THREE.Vector3(tx, ty, side * 0.11), side, cut: false, R: 0, T: 0, sin: 1, tower });
    };
    this.hasMain = kind === 'suspension' || kind === 'hybrid';
    if (kind === 'stayed') {
      this.towerSpecs = [{ x: 0, h: 0.98, lean: 0 }];
      [0.34, 0.6, 0.86, 1.12, 1.38].forEach((a, i) => {
        add(a, 'stay', 0, 0.62 + 0.065 * i, 0);
        add(-a, 'stay', 0, 0.62 + 0.065 * i, 0);
      });
    } else if (kind === 'suspension') {
      this.towerSpecs = [{ x: -0.85, h: 0.82, lean: 0 }, { x: 0.85, h: 0.82, lean: 0 }];
      this.mainTop = 0.8;
      this.mainSag = 0.46;
      this.mainXt = 0.85;
      for (let k = -8; k <= 8; k++) if (k !== 0 || true) add(k * 0.1, 'hanger', k * 0.1, this.cableY(k * 0.1), 0);
    } else if (kind === 'hybrid') {
      this.towerSpecs = [{ x: -0.8, h: 0.88, lean: 0 }, { x: 0.8, h: 0.88, lean: 0 }];
      this.mainTop = 0.86;
      this.mainSag = 0.5;
      this.mainXt = 0.8;
      for (let k = -3; k <= 3; k++) add(k * 0.1, 'hanger', k * 0.1, this.cableY(k * 0.1), 0);
      [0.46, 0.62].forEach((a, i) => {
        add(a, 'stay', 0.8, 0.62 + 0.07 * i, 1);
        add(-a, 'stay', -0.8, 0.62 + 0.07 * i, 0);
      });
      [1.02, 1.2, 1.38].forEach((a, i) => {
        add(a, 'stay', 0.8, 0.7 + 0.06 * i, 1);
        add(-a, 'stay', -0.8, 0.7 + 0.06 * i, 0);
      });
    } else {
      // 비대칭: 탑 하나가 왼쪽에 서서 뒤(왼쪽)로 기울고, 오른쪽 긴 구간에 케이블이 부채꼴로 뻗는다
      this.lean = -0.16;
      this.towerSpecs = [{ x: -0.5, h: 1.06, lean: this.lean }];
      const tx = (y: number): number => -0.5 + this.lean * (y - 0.05);
      [0.1, 0.36, 0.62, 0.88, 1.14, 1.4].forEach((a, i) => add(a, 'stay', tx(0.66 + 0.06 * i), 0.66 + 0.06 * i, 0));
      [-0.82, -1.05, -1.28].forEach((a, i) => add(a, 'stay', tx(0.78 + 0.07 * i), 0.78 + 0.07 * i, 0));
      this.backAnchors = true;
    }
    this.supports = sup;
    // 탑(하나 또는 둘)을 한 메시로 — 움직이지 않으므로 합쳐 그리기 호출을 줄인다
    {
      const tg = this.towerSpecs.map((t) => towerGeo(t));
      const m = new THREE.Mesh(tg.length > 1 ? mergeGeometries(tg, false)! : tg[0]!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 }));
      if (tg.length > 1) tg.forEach((g) => g.dispose());
      this.towers.push(m);
      this.group.add(m);
    }
    // 케이블·수직 줄(한 번에 그리는 길쭉한 원기둥)
    const cg = new THREE.CylinderGeometry(1, 1, 1, 6);
    cg.translate(0, 0.5, 0);
    const nCable = sup.length + (this.backAnchors ? 4 : 0);
    this.cableMesh = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.3 }), nCable);
    this.cableMesh.frustumCulled = false;
    this.cableMesh.setColorAt(0, this.tmpC.set(0xffffff));
    this.group.add(this.cableMesh);
    // 주케이블(현수교·합친 다리): 매번 다시 만든다
    if (this.hasMain) {
      this.mainMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x8a9099, roughness: 0.35, metalness: 0.6 }));
      this.mainMesh.frustumCulled = false;
      this.group.add(this.mainMesh);
      const ab: THREE.BufferGeometry[] = [];
      for (const s of [-1, 1]) {
        const g = new THREE.BoxGeometry(0.34, 0.18, 0.34);
        g.translate(s * ANCHOR_X, 0.2 + 0.09 - 0.1, 0);
        ab.push(colorGeo(g, 0xaeb4bb));
      }
      this.anchorBlocks = new THREE.Mesh(mergeGeometries(ab, false)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
      this.group.add(this.anchorBlocks);
    }
    if (this.backAnchors) {
      const g = new THREE.BoxGeometry(0.3, 0.16, 0.34);
      g.translate(-1.64, 0.28, 0);
      this.group.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xaeb4bb, roughness: 0.8 })));
    }
    // 차
    this.carMesh = new THREE.InstancedMesh(carGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3 }), 6);
    this.carMesh.frustumCulled = false;
    for (let i = 0; i < 6; i++) this.carMesh.setColorAt(i, this.tmpC.set(CAR_COLORS[i]!));
    this.group.add(this.carMesh);
    this.arrows = new ArrowSet(18);
    this.group.add(this.arrows);
    this.update(0);
  }

  private cableY(x: number): number {
    return this.mainTop - (this.mainSag + this.sagE) * (1 - Math.min(1, (x / this.mainXt) ** 2));
  }

  setCars(n: number): void {
    this.cars = Math.max(1, Math.min(6, Math.round(n)));
    this.dirty = true;
  }
  setCarX(x: number): void {
    this.carX = Math.max(-1.3, Math.min(1.3, x));
    this.dirty = true;
  }
  setReleased(v: boolean): void {
    this.released = v;
    this.sagTarget = v ? 0.18 : 0;
    this.dirty = true;
  }
  /** 비대칭 사장교: 앞쪽 줄의 가운데 케이블 하나를 끊거나 잇는다 */
  setCut(on: boolean): void {
    this.cutOn = on;
    for (const s of this.supports) s.cut = false;
    if (on) {
      // 오른쪽 구간 앞쪽(z+) 케이블 가운데(x ≈ 0.62)
      const list = this.supports.filter((s) => s.side === 1 && s.kind === 'stay' && s.x > 0);
      const mid = list[Math.floor(list.length / 2) - 0] ?? null;
      if (mid) {
        mid.cut = true;
        this.cutIndex = this.supports.indexOf(mid);
      }
    } else this.cutIndex = -1;
    this.dirty = true;
  }

  /** 하중을 받침에 나눈다(받침 R) */
  private solve(): void {
    for (const s of this.supports) {
      s.R = 0;
    }
    const D = 2.0; // 바닥판 무게(한 쪽 줄)
    const points: { x: number; w: number }[] = [];
    const n = 32;
    for (let i = 0; i < n; i++) points.push({ x: -HALF + ((i + 0.5) * 2 * HALF) / n, w: D / n });
    for (let k = 0; k < this.cars; k++) {
      const x = this.carXs()[k]!;
      points.push({ x, w: 0.5 });
    }
    for (const side of [1, -1] as const) {
      const list = this.supports.filter((s) => s.side === side && !s.cut).sort((a, b) => a.x - b.x);
      if (!list.length) continue;
      for (const p of points) {
        if (p.x <= list[0]!.x) list[0]!.R += p.w;
        else if (p.x >= list[list.length - 1]!.x) list[list.length - 1]!.R += p.w;
        else {
          let i = 0;
          while (i < list.length - 2 && list[i + 1]!.x < p.x) i++;
          const a = list[i]!;
          const b = list[i + 1]!;
          const t = (p.x - a.x) / (b.x - a.x);
          a.R += p.w * (1 - t);
          b.R += p.w * t;
        }
      }
    }
    // 수직 줄은 주케이블 높이에서 바닥판까지, 사장 케이블은 탑 연결점에서 바닥판 앵커까지
    const dy = DECK_Y;
    // 고정 장치를 풀면 큰 케이블이 끝을 잡아 줄 곳이 없어 헐거워진다 → 수직 줄도 힘을 거의 못 받는다(바닥판이 처짐)
    const loose = this.looseK();
    for (const s of this.supports) {
      const top = s.kind === 'hanger' ? new THREE.Vector3(s.x, this.cableY(s.x), s.top.z) : s.top;
      const dx = top.x - s.x;
      const dh = top.y - dy;
      const len = Math.hypot(dx, dh);
      s.sin = Math.max(0.2, dh / Math.max(1e-4, len));
      s.T = s.cut ? 0 : (s.R / s.sin) * (s.kind === 'hanger' ? loose : 1);
    }
  }

  /** 주케이블이 힘을 전하는 정도(고정 장치를 풀면 1 → 0.12) */
  private looseK(): number {
    return this.hasMain ? 1 - 0.88 * this.anchorSlide : 1;
  }

  private carXs(): number[] {
    const out: number[] = [];
    for (let k = 0; k < this.cars; k++) out.push(Math.max(-HALF + 0.12, Math.min(HALF - 0.12, this.carX + (k - (this.cars - 1) / 2) * 0.17)));
    return out;
  }

  private fillDisp(): void {
    const tier = SPEC_TIER[this.kind];
    const xs = this.carXs();
    const e = this.sagE;
    for (let i = 0; i <= SEG; i++) {
      const x = -HALF + (i * 2 * HALF) / SEG;
      let live = 0;
      for (const cx of xs) live += Math.exp(-(((x - cx) / 0.32) ** 2));
      const base = this.hasMain ? -e * (1 - Math.min(1, (x / this.mainXt) ** 2)) * (Math.abs(x) <= this.mainXt ? 1 : 0) : 0;
      const dip = -tier * live * 0.55;
      this.dispF[i] = base + dip;
      this.dispB[i] = base + dip;
    }
    // 끊어진 케이블 쪽(앞쪽 줄)이 처진다: 양옆 받침 사이가 벌어진 만큼
    let tilt = 0;
    if (this.cutIndex >= 0) {
      const list = this.supports.filter((s) => s.side === 1 && s.kind === 'stay' && !s.cut).sort((a, b) => a.x - b.x);
      const cx = this.supports[this.cutIndex]!.x;
      let a = list[0]!;
      let b = list[list.length - 1]!;
      for (let i = 0; i < list.length - 1; i++) if (list[i]!.x < cx && list[i + 1]!.x > cx) {
        a = list[i]!;
        b = list[i + 1]!;
      }
      for (let i = 0; i <= SEG; i++) {
        const x = -HALF + (i * 2 * HALF) / SEG;
        if (x > a.x && x < b.x) {
          const u = (x - a.x) / (b.x - a.x);
          const d = 0.07 * (1 - (2 * u - 1) ** 2);
          this.dispF[i]! -= d;
          tilt = Math.max(tilt, d / 0.07);
        }
      }
    }
    this.state.tilt = tilt;
  }

  private writeDeck(): void {
    const pos = this.deckGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const f = clamp01((x + HALF) / (2 * HALF)) * SEG;
      const i0 = Math.min(SEG - 1, Math.floor(f));
      const k = f - i0;
      const arr = z > 0 ? this.dispF : this.dispB;
      const d = arr[i0]! * (1 - k) + arr[i0 + 1]! * k;
      // 원래 높이(±0.013)에 처짐을 더한다
      const base = pos.getY(i) > 0 ? 0.013 : -0.013;
      pos.setY(i, base + d);
    }
    pos.needsUpdate = true;
    this.deckGeo.computeVertexNormals();
  }

  private deckYAt(x: number, side: number): number {
    const f = clamp01((x + HALF) / (2 * HALF)) * SEG;
    const i0 = Math.min(SEG - 1, Math.floor(f));
    const k = f - i0;
    const arr = side > 0 ? this.dispF : this.dispB;
    return DECK_Y + arr[i0]! * (1 - k) + arr[i0 + 1]! * k;
  }

  private writeMain(): void {
    if (!this.mainMesh) return;
    const t = this.towerSpecs;
    const xt0 = t[0]!.x;
    const xt1 = t[1]!.x;
    const released = this.anchorSlide;
    const geos: THREE.BufferGeometry[] = [];
    for (const side of [1, -1]) {
      const z = side * CABLE_Z;
      const pts: THREE.Vector3[] = [];
      // 왼쪽 뒤 구간: 고정 장치(바닥) → 왼 탑 꼭대기. 풀리면 고정 장치가 안으로 끌려와 늘어진다
      const ax = -ANCHOR_X + released * 0.4;
      const ay = 0.2 - 0.0 - released * 0.04;
      const topL = new THREE.Vector3(xt0, this.mainTop - 0.005, z);
      const topR = new THREE.Vector3(xt1, this.mainTop - 0.005, z);
      const sagBack = released * 0.16;
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        pts.push(new THREE.Vector3(ax + (topL.x - ax) * u, ay + (topL.y - ay) * u - sagBack * 4 * u * (1 - u), z));
      }
      for (let i = 1; i < 28; i++) {
        const x = xt0 + ((xt1 - xt0) * i) / 28;
        pts.push(new THREE.Vector3(x, this.cableY(x), z));
      }
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        const bx = -ax;
        pts.push(new THREE.Vector3(topR.x + (bx - topR.x) * u, topR.y + (ay - topR.y) * u - sagBack * 4 * u * (1 - u), z));
      }
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      geos.push(new THREE.TubeGeometry(curve, 90, 0.007, 6, false));
    }
    const g = mergeGeometries(geos, false)!;
    geos.forEach((p) => p.dispose());
    this.mainMesh.geometry.dispose();
    this.mainMesh.geometry = g;
    if (this.anchorBlocks) {
      this.anchorBlocks.position.x = 0;
      // 풀리면 고정 장치 블록이 안쪽으로 끌려온다
      this.anchorBlocks.children.length = 0;
    }
  }

  update(dt: number): void {
    // 주케이블 처짐 보간(고정 장치를 풀면 처진다)
    if (Math.abs(this.sagTarget - this.sagE) > 1e-4) {
      this.sagE += (this.sagTarget - this.sagE) * Math.min(1, dt * 2.4);
      this.anchorSlide = clamp01(this.sagE / 0.18);
      this.dirty = true;
    }
    if (!this.dirty && dt > 0) return;
    this.dirty = false;
    this.solve();
    this.fillDisp();
    this.writeDeck();
    this.writeMain();
    if (this.anchorBlocks) {
      this.anchorBlocks.position.x = 0;
    }
    // 케이블(굵기 일정, 색으로 팽팽함)
    const col = new THREE.Color();
    const slack = new THREE.Color(this.bright ? 0x9aa8b8 : 0xaab6c4);
    const taut = new THREE.Color(this.bright ? 0x1560ff : 0x4fb3ff);
    let maxT = 0;
    let ci = 0;
    const towerC: number[] = this.towerSpecs.map(() => 0);
    let hangerR = 0;
    for (const s of this.supports) {
      const a = s.kind === 'hanger' ? new THREE.Vector3(s.x, this.cableY(s.x), s.top.z) : s.top.clone();
      const deckZ = s.side * CABLE_Z;
      const b = new THREE.Vector3(s.x, this.deckYAt(s.x, s.side) + 0.013, deckZ);
      const d = a.clone().sub(b);
      const len = d.length();
      d.divideScalar(Math.max(1e-6, len));
      this.tmpQ.setFromUnitVectors(this.yAxis, d);
      const thick = s.kind === 'hanger' ? 0.0035 : 0.0055;
      this.tmpM.compose(b, this.tmpQ, new THREE.Vector3(thick, len, thick));
      if (s.cut) {
        // 끊긴 케이블: 위쪽 절반만 남아 늘어짐
        this.tmpM.compose(b.clone().lerp(a, 0.55), this.tmpQ, new THREE.Vector3(thick, len * 0.45, thick));
      }
      this.cableMesh.setMatrixAt(ci, this.tmpM);
      const t = clamp01(s.T / 2.0);
      col.copy(slack).lerp(taut, s.cut ? 0 : t);
      this.cableMesh.setColorAt(ci, col);
      ci++;
      if (!s.cut) maxT = Math.max(maxT, s.T);
      if (s.kind === 'stay') towerC[Math.min(this.towerSpecs.length - 1, s.tower)]! += s.R;
      else hangerR += s.R * this.looseK();
    }
    // 비대칭: 뒤쪽 큰 케이블(탑 위 ↔ 땅 고정 장치) 두 줄 × 양옆
    let backT = 0;
    if (this.backAnchors) {
      let H = 0;
      for (const s of this.supports) if (s.side === 1 && s.x > 0 && s.kind === 'stay') {
        const hx = s.top.x - s.x;
        const dh = s.top.y - DECK_Y;
        H += (s.T * Math.abs(hx)) / Math.max(1e-4, Math.hypot(hx, dh));
      }
      backT = H * 1.1;
      const top = this.towerTop(0);
      for (const side of [1, -1]) for (const k of [0, 1]) {
        const a = new THREE.Vector3(top.x - 0.02 * k, top.y - 0.04 * k, side * 0.11);
        const b = new THREE.Vector3(-1.64 + 0.05 * k, 0.36, side * 0.12);
        const d = a.clone().sub(b);
        const len = d.length();
        d.divideScalar(len);
        this.tmpQ.setFromUnitVectors(this.yAxis, d);
        this.tmpM.compose(b, this.tmpQ, new THREE.Vector3(0.007, len, 0.007));
        this.cableMesh.setMatrixAt(ci, this.tmpM);
        col.copy(slack).lerp(taut, clamp01(backT / 6));
        this.cableMesh.setColorAt(ci, col);
        ci++;
      }
    }
    this.cableMesh.count = ci;
    this.cableMesh.instanceMatrix.needsUpdate = true;
    if (this.cableMesh.instanceColor) this.cableMesh.instanceColor.needsUpdate = true;
    // 차
    const xs = this.carXs();
    for (let i = 0; i < 6; i++) {
      if (i < this.cars) {
        const x = xs[i]!;
        const y = this.deckYAt(x, 1) * 0.5 + this.deckYAt(x, -1) * 0.5 + 0.013;
        this.tmpM.compose(new THREE.Vector3(x, y, 0.0), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
      } else this.tmpM.makeScale(0, 0, 0);
      this.carMesh.setMatrixAt(i, this.tmpM);
    }
    this.carMesh.instanceMatrix.needsUpdate = true;
    // 화살표
    const blue = this.bright ? 0x1560ff : 0x5ab8ff;
    const red = 0xff3a2a;
    let ai = 0;
    const front = this.supports.filter((q) => q.side === 1);
    const stride = Math.max(1, Math.ceil(front.length / 12));
    for (const [qi, s] of front.entries()) {
      if (qi % stride !== 0) continue;
      const a = s.kind === 'hanger' ? new THREE.Vector3(s.x, this.cableY(s.x), s.top.z) : s.top.clone();
      const b = new THREE.Vector3(s.x, this.deckYAt(s.x, s.side) + 0.013, s.side * CABLE_Z + 0.03);
      const d = a.clone().sub(b).normalize();
      if (s.cut || ai >= 12) continue;
      this.arrows.set(ai++, b, d, 0.03 + 0.2 * clamp01(s.T / 2.2), blue, 0.006);
    }
    while (ai < 12) this.arrows.hide(ai++);
    // 탑이 누르는 힘(빨간 화살표, 탑마다)
    const tc = this.towerSpecs.map((_t, i) => towerC[i]! + (this.hasMain ? hangerR * (0.5 / this.towerSpecs.length) * 2 * 0.5 : 0));
    this.towerSpecs.forEach((t, i) => {
      const top = this.towerTop(i);
      const len = (0.08 + 0.42 * clamp01(tc[i]! / (this.kind === 'stayed' ? 9 : 6))) * this.towerArrowK;
      this.arrows.set(12 + i, new THREE.Vector3(top.x, top.y + len + 0.06, 0), new THREE.Vector3(0, -1, 0), len, red, 0.014);
      void t;
    });
    for (let i = this.towerSpecs.length; i < 2; i++) this.arrows.hide(12 + i);
    // 고정 장치가 당기는 힘(주케이블 끝, 파란 화살표)
    let anchorF = 0;
    if (this.hasMain) {
      anchorF = this.released ? 0 : clamp01((hangerR * 0.9) / 7);
      for (const [i, s] of [[0, -1], [1, 1]] as const) {
        const top = this.towerTop(i);
        const from = new THREE.Vector3(s * (ANCHOR_X - 0.12), 0.34, 0);
        const dir = new THREE.Vector3(top.x - from.x, top.y - from.y, 0).normalize();
        if (anchorF < 0.02) this.arrows.hide(14 + i);
        else this.arrows.set(14 + i, from, dir, 0.06 + 0.3 * anchorF, blue, 0.012);
      }
    } else if (this.backAnchors) {
      anchorF = clamp01(backT / 6);
      const top = this.towerTop(0);
      const from = new THREE.Vector3(-1.5, 0.37, 0.16);
      const dir = new THREE.Vector3(top.x - from.x, top.y - from.y, 0).normalize();
      this.arrows.set(14, from, dir, 0.06 + 0.32 * anchorF, blue, 0.012);
      this.arrows.hide(15);
    } else {
      this.arrows.hide(14);
      this.arrows.hide(15);
    }
    // 현수교는 수직 줄 하나가 받는 힘이 사장 케이블보다 작아 눈금을 따로 맞춘다(풀면 거의 0)
    this.state.tension = clamp01(maxT / (this.kind === 'suspension' ? 1.1 : 2.2));
    this.state.compress = clamp01(Math.max(...tc) / (this.kind === 'stayed' ? 9 : 6));
    this.state.anchor = anchorF;
    // 탑 기울기(사장교: 차가 있는 쪽으로 아주 조금)
    void smooth;
  }

  private towerTop(i: number): THREE.Vector3 {
    const t = this.towerSpecs[i]!;
    return new THREE.Vector3(t.x + t.lean * (t.h - 0.0), 0.05 + t.h, 0);
  }

  set visible(v: boolean) {
    this.group.visible = v;
  }
}
