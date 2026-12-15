// 열간 압연 라인 모형(방 안 큰 모형과 전용 장면이 함께 쓴다).
// 좌표: 이 묶음 안에서 판은 +x 로 흐르고, 롤 축은 z, 라인 가운데 z = 0. 판 가운데 높이(통과선) = P.
// 구성: 가열로(문) → 물 뿌리기(스케일 벗기기) → 스탠드 n 대(하우징·작업 롤·받침 롤·초크·압하 스크루·스핀들·피니언·전동기)
//       → 물로 식히기(층류 냉각) → 핀치 롤 → 코일러.
// 롤·초크·스크루·스핀들·테이블 롤러는 종류마다 InstancedMesh 하나(그리기 호출을 아끼고, 간격을 바꾸면 행렬만 다시).

import * as THREE from 'three';
import { addHeat, hotMaterial, type HotMaterial } from './hot';

export const RW = 0.22; // 작업 롤 반지름
export const RB = 0.45; // 받침 롤 반지름
export const RR = 0.11; // 테이블 롤러 반지름
export const HZ = 1.06; // 하우징 z(가운데에서)
export const HOUSING_H = 3.45;
export const STRIP_W = 1.2;

export interface LineSpec {
  /** 통과선 높이(판 가운데) */
  P: number;
  /** 스탠드 x */
  stands: number[];
  /** 스탠드마다 처음 간격(나오는 두께, m) */
  gaps: number[];
  /** 처음 판(슬래브) 두께 */
  h0: number;
  furnace: { x0: number; x1: number };
  descaler: number;
  cooling: { x0: number; x1: number };
  /** 코일 가운데 x, 높이 */
  coiler: { x: number; y: number };
  /** 테이블 롤러 간격 */
  pitch?: number;
  lite?: boolean;
}

export interface Mats {
  housing: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  roll: THREE.MeshStandardMaterial;
  chock: THREE.MeshStandardMaterial;
  motor: THREE.MeshStandardMaterial;
  yellow: THREE.MeshStandardMaterial;
  shell: THREE.MeshStandardMaterial;
  glow: THREE.MeshStandardMaterial;
  water: THREE.MeshBasicMaterial;
  hot: HotMaterial;
}

export function lineMats(bright: boolean): Mats {
  return {
    housing: new THREE.MeshStandardMaterial({ color: 0x41505e, metalness: 0.55, roughness: 0.42 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x24282d, metalness: 0.6, roughness: 0.5 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x8d949c, metalness: 0.8, roughness: 0.35 }),
    roll: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, metalness: 0.9, roughness: 0.22 }),
    chock: new THREE.MeshStandardMaterial({ color: 0x2e353c, metalness: 0.6, roughness: 0.45 }),
    motor: new THREE.MeshStandardMaterial({ color: 0x2b5c86, metalness: 0.45, roughness: 0.45 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xe5ae1d, metalness: 0.2, roughness: 0.55 }),
    shell: new THREE.MeshStandardMaterial({ color: 0x4b4541, metalness: 0.35, roughness: 0.75 }),
    glow: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff8a2a, emissiveIntensity: 3.2, roughness: 1 }),
    water: new THREE.MeshBasicMaterial({
      color: bright ? 0x6fa8d8 : 0x9fd4ff,
      transparent: true,
      opacity: bright ? 0.45 : 0.32,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: bright ? THREE.NormalBlending : THREE.AdditiveBlending
    }),
    hot: hotMaterial({ markEvery: 0.5, glow: bright ? 1.9 : 1 })
  };
}

/** 롤 몸통 + 목(축 z) — 한쪽에 어두운 줄을 넣어 도는 것이 보이게 */
function rollGeo(r: number, body: number, neckR: number, neck: number, seg = 28): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const hb = body / 2;
  const add = (x: number, y: number): number => pts.push(new THREE.Vector2(x, y));
  add(0.001, -hb - neck);
  add(neckR, -hb - neck);
  add(neckR, -hb - 0.04);
  add(r * 0.96, -hb);
  add(r, -hb + 0.03);
  add(r, hb - 0.03);
  add(r * 0.96, hb);
  add(neckR, hb + 0.04);
  add(neckR, hb + neck);
  add(0.001, hb + neck);
  const g = new THREE.LatheGeometry(pts, seg);
  g.rotateX(Math.PI / 2); // 축 y → z
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getY(i), pos.getX(i));
    const stripe = Math.abs(a) < 0.25 ? 0.45 : 1;
    col[i * 3] = 0.78 * stripe;
    col[i * 3 + 1] = 0.8 * stripe;
    col[i * 3 + 2] = 0.83 * stripe;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

type Kind = 'work' | 'backup' | 'roller' | 'chockW' | 'chockB' | 'screw' | 'spindle';

interface Inst {
  kind: Kind;
  /** 스탠드 번호(-1 = 테이블) */
  stand: number;
  pos: THREE.Vector3;
  /** 도는 각(rad) */
  ang: number;
  /** 도는 롤의 반지름(0 이면 안 돎) */
  r: number;
  /** 늘이기(스크루·스핀들 길이) */
  len: number;
  /** 스핀들 방향 */
  quat?: THREE.Quaternion;
  /** 위(+1)·아래(-1) */
  side: number;
}

/** 압연 라인. group 은 정적(합침) + 인스턴스 + 판·코일(움직임) */
export class MillLine {
  readonly group = new THREE.Group();
  readonly statics = new THREE.Group();
  readonly M: Mats;
  readonly spec: LineSpec;
  gaps: number[];
  /** 롤 자리 정보 */
  private insts: Inst[] = [];
  private meshes = new Map<Kind, THREE.InstancedMesh>();
  private idx = new Map<Inst, number>();
  /** 물 뿌리는 자리·식히는 자리(효과 붙일 곳, 이 묶음 좌표) */
  readonly sprayAt: THREE.Vector3[] = [];
  readonly steamAt: THREE.Vector3[] = [];
  /** 가열로 문 안쪽 빛 자리 */
  readonly furnaceMouth: THREE.Vector3;
  /** 코일 */
  readonly coil: THREE.Mesh;
  readonly coilCap: THREE.Mesh;
  private capMat: THREE.MeshStandardMaterial;
  readonly pinchX: number;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private qz = new THREE.Quaternion();
  private zAxis = new THREE.Vector3(0, 0, 1);

  constructor(spec: LineSpec, M: Mats) {
    this.spec = spec;
    this.M = M;
    this.gaps = [...spec.gaps];
    this.group.add(this.statics);
    this.furnaceMouth = new THREE.Vector3(spec.furnace.x1 - 0.3, spec.P, 0);
    this.pinchX = spec.coiler.x - 1.05;
    this.buildFurnace();
    this.buildDescaler();
    spec.stands.forEach((x, i) => this.buildStand(x, i));
    this.buildTable();
    this.buildCooling();
    this.buildCoiler();
    // 인스턴스 메시
    const geos: Record<Kind, () => THREE.BufferGeometry> = {
      work: () => rollGeo(RW, 1.6, 0.13, 0.42),
      backup: () => rollGeo(RB, 1.5, 0.28, 0.32, 36),
      roller: () => rollGeo(RR, 1.45, 0.05, 0.12, 16),
      chockW: () => new THREE.BoxGeometry(0.56, 0.4, 0.3),
      chockB: () => new THREE.BoxGeometry(0.72, 0.8, 0.32),
      screw: () => new THREE.CylinderGeometry(0.085, 0.085, 1, 14).translate(0, 0.5, 0),
      spindle: () => new THREE.CylinderGeometry(0.085, 0.085, 1, 12).translate(0, 0.5, 0)
    };
    const mats: Record<Kind, THREE.Material> = { work: M.roll, backup: M.roll, roller: M.roll, chockW: M.chock, chockB: M.chock, screw: M.steel, spindle: M.steel };
    for (const k of Object.keys(geos) as Kind[]) {
      const list = this.insts.filter((i) => i.kind === k);
      if (!list.length) continue;
      const im = new THREE.InstancedMesh(geos[k](), mats[k], list.length);
      im.castShadow = k === 'backup' || k === 'chockB';
      im.receiveShadow = true;
      im.frustumCulled = false;
      list.forEach((it, n) => this.idx.set(it, n));
      this.meshes.set(k, im);
      this.group.add(im);
    }
    this.layout();
    // 코일(옆면 = 뜨거운 재질, 끝면 = 나이테 무늬)
    const cg = new THREE.CylinderGeometry(1, 1, STRIP_W, 48, 1, true).rotateX(Math.PI / 2);
    addHeat(cg, () => 0.3);
    this.coil = new THREE.Mesh(cg, hotMaterial({ glow: M.hot.userData.uniforms.uGlow.value }));
    this.coil.position.set(spec.coiler.x, spec.coiler.y, 0);
    this.coil.castShadow = true;
    this.group.add(this.coil);
    this.capMat = new THREE.MeshStandardMaterial({ map: ringTexture(), color: 0x55575a, metalness: 0.6, roughness: 0.5, emissive: 0xffffff, emissiveMap: ringTexture(), emissiveIntensity: 1 });
    const capG = new THREE.CircleGeometry(1, 48);
    const capB = capG.clone().rotateY(Math.PI).translate(0, 0, -STRIP_W / 2 - 0.002);
    capG.translate(0, 0, STRIP_W / 2 + 0.002);
    const caps = mergeTwo(capG, capB);
    this.coilCap = new THREE.Mesh(caps, this.capMat);
    this.coilCap.position.copy(this.coil.position);
    this.group.add(this.coilCap);
    this.setCoil(0.45, 0.3);
  }

  /** 정적 부분 합치기 — 바깥에서 부른다(mergeStatic) */

  private box(mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, shadow = false): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    this.statics.add(m);
    return m;
  }
  private cyl(mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 14): THREE.Mesh {
    const d = new THREE.Vector3().subVectors(b, a);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), seg), mat);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    m.receiveShadow = true;
    this.statics.add(m);
    return m;
  }

  private buildFurnace(): void {
    const { x0, x1 } = this.spec.furnace;
    const P = this.spec.P;
    const M = this.M;
    const L = x1 - x0;
    const H = 3.3;
    const D = 4.4;
    const ox0 = P - 0.42;
    const ox1 = P + 0.42;
    const ow = 0.95;
    // 몸통(문 쪽 1 m 는 입구 둘레 조각으로 — 안쪽이 비어 빛나는 굴이 보인다)
    const CD = 1.0;
    this.box(M.shell, x0 + (L - CD) / 2, H / 2 + 0.06, 0, L - CD, H, D, true);
    const fx = x1 - CD / 2;
    this.box(M.shell, fx, (ox0 + 0.06) / 2, 0, CD, ox0 - 0.06, D);
    this.box(M.shell, fx, (ox1 + H + 0.06) / 2, 0, CD, H + 0.06 - ox1, D);
    this.box(M.shell, fx, P, -(ow + D / 2) / 2, CD, ox1 - ox0, D / 2 - ow);
    this.box(M.shell, fx, P, (ow + D / 2) / 2, CD, ox1 - ox0, D / 2 - ow);
    // 굴 안쪽 빛(벽면에서 1 cm 띄움)
    const back = new THREE.Mesh(new THREE.PlaneGeometry(ow * 2, ox1 - ox0), M.glow);
    back.rotation.y = Math.PI / 2;
    back.position.set(x1 - CD + 0.01, P, 0);
    this.statics.add(back);
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(CD - 0.03, ox1 - ox0), M.glow);
      side.position.set(x1 - CD / 2 - 0.01, P, s * (ow - 0.01));
      side.rotation.y = s > 0 ? Math.PI : 0;
      this.statics.add(side);
      const tb = new THREE.Mesh(new THREE.PlaneGeometry(CD - 0.03, ow * 2 - 0.02), M.glow);
      tb.rotation.x = s > 0 ? Math.PI / 2 : -Math.PI / 2;
      tb.position.set(x1 - CD / 2 - 0.01, s > 0 ? ox1 - 0.01 : ox0 + 0.01, 0);
      this.statics.add(tb);
    }
    // 들어 올린 문 판과 문 길잡이
    this.box(M.dark, x1 + 0.08, ox1 + 0.62, 0, 0.1, 1.0, ow * 2 + 0.3, true);
    for (const s of [-1, 1]) this.box(M.yellow, x1 + 0.08, (ox0 + H + 0.5) / 2, s * (ow + 0.24), 0.14, H + 0.5 - ox0, 0.12);
    // 버팀 기둥(벅스테이) — 앞뒤 면
    for (let x = x0 + 0.25; x < x1 - 0.2; x += 0.62) {
      for (const s of [-1, 1]) this.box(M.dark, x, H / 2 + 0.06, s * (D / 2 + 0.07), 0.16, H + 0.12, 0.14);
    }
    // 지붕 버너 관
    for (let z = -1.5; z <= 1.51; z += 1.0) this.cyl(M.steel, new THREE.Vector3(x0 + 0.2, H + 0.25, z), new THREE.Vector3(x1 - 0.4, H + 0.25, z), 0.07);
    for (let x = x0 + 0.5; x < x1 - 0.3; x += 0.8) this.box(M.dark, x, H + 0.15, 0, 0.12, 0.2, D - 0.4);
  }

  private buildDescaler(): void {
    const x = this.spec.descaler;
    const P = this.spec.P;
    const M = this.M;
    for (const s of [-1, 1]) this.box(M.yellow, x, (P + 0.95) / 2, s * 1.0, 0.16, P + 0.95, 0.16);
    this.box(M.yellow, x, P + 0.95, 0, 0.18, 0.16, 2.16);
    for (const dy of [0.48, -0.42]) {
      this.cyl(M.steel, new THREE.Vector3(x, P + dy, -0.95), new THREE.Vector3(x, P + dy, 0.95), 0.07);
      for (let z = -0.5; z <= 0.51; z += 0.25) this.sprayAt.push(new THREE.Vector3(x, P + dy - Math.sign(dy) * 0.08, z));
    }
    // 물 받이 통
    this.box(M.dark, x, 0.25, 0, 0.9, 0.5, 1.7);
  }

  private standInst: { work: Inst[]; backup: Inst[]; chockW: Inst[]; chockB: Inst[]; screw: Inst[]; spindle: Inst[] }[] = [];

  private buildStand(x0: number, i: number): void {
    const M = this.M;
    const P = this.spec.P;
    const H = HOUSING_H;
    // 받침(바닥 판)
    this.box(M.dark, x0, 0.06, 0, 1.7, 0.12, 2.9);
    for (const s of [-1, 1]) {
      const z = s * HZ;
      // 하우징 창 틀: 기둥 둘 + 위아래 보
      this.box(M.housing, x0 - 0.52, H / 2 + 0.12, z, 0.3, H - 0.0, 0.34, true);
      this.box(M.housing, x0 + 0.52, H / 2 + 0.12, z, 0.3, H, 0.34, true);
      this.box(M.housing, x0, H - 0.14 + 0.12, z, 1.34, 0.28, 0.36, true);
      this.box(M.housing, x0, 0.12 + 0.18, z, 1.34, 0.36, 0.36);
      // 압하 스크루 머리(위 보 위)
      this.cyl(M.dark, new THREE.Vector3(x0, H + 0.12, z), new THREE.Vector3(x0, H + 0.42, z), 0.2, 18);
    }
    // 위 기어 상자 + 압하 전동기
    this.box(M.housing, x0, H + 0.62, 0, 0.62, 0.4, 2.5, true);
    this.cyl(M.motor, new THREE.Vector3(x0, H + 0.62, -1.25), new THREE.Vector3(x0, H + 0.62, -1.95), 0.3, 20);
    // 피니언 스탠드 + 주 전동기(북쪽)
    this.box(M.housing, x0, P, -3.25, 0.78, 1.25, 0.55, true);
    this.box(M.dark, x0, (P - 0.62) / 2, -3.25, 0.9, P - 0.62, 0.7);
    this.box(M.dark, x0, 0.5, -4.25, 0.95, 1.0, 1.5);
    this.cyl(M.motor, new THREE.Vector3(x0, P, -3.55), new THREE.Vector3(x0, P, -4.95), 0.48, 28);
    this.cyl(M.dark, new THREE.Vector3(x0, P, -4.95), new THREE.Vector3(x0, P, -5.05), 0.3, 18);
    // 인스턴스(간격에 따라 움직임)
    const mk = (kind: Kind, side: number, r = 0): Inst => {
      const it: Inst = { kind, stand: i, pos: new THREE.Vector3(x0, 0, 0), ang: 0, r, len: 1, side };
      this.insts.push(it);
      return it;
    };
    const st = {
      work: [mk('work', 1, RW), mk('work', -1, RW)],
      backup: [mk('backup', 1, RB), mk('backup', -1, RB)],
      chockW: [mk('chockW', 1), mk('chockW', -1), mk('chockW', 1), mk('chockW', -1)],
      chockB: [mk('chockB', 1), mk('chockB', -1), mk('chockB', 1), mk('chockB', -1)],
      screw: [mk('screw', 1), mk('screw', 1)],
      spindle: [mk('spindle', 1), mk('spindle', -1)]
    };
    this.standInst[i] = st;
  }

  private rollerInst: Inst[] = [];

  private buildTable(): void {
    const sp = this.spec;
    const pitch = sp.pitch ?? 0.42;
    const from = sp.furnace.x1 + 0.3;
    const to = this.pinchX - 0.35;
    const xs: number[] = [];
    for (let x = from; x <= to; x += pitch) {
      if (sp.stands.some((s) => Math.abs(x - s) < 0.62)) continue;
      if (Math.abs(x - sp.descaler) < 0.25) continue;
      xs.push(x);
    }
    for (const x of xs) {
      const it: Inst = { kind: 'roller', stand: -1, pos: new THREE.Vector3(x, 0, 0), ang: 0, r: RR, len: 1, side: -1 };
      this.insts.push(it);
      this.rollerInst.push(it);
    }
    // 핀치 롤(위아래)
    for (const side of [1, -1]) {
      const it: Inst = { kind: 'roller', stand: -2, pos: new THREE.Vector3(this.pinchX, 0, 0), ang: 0, r: RR, len: 1, side };
      this.insts.push(it);
      this.rollerInst.push(it);
    }
    // 테이블 틀(스탠드 사이 토막마다) — 롤러 아래 긴 들보 둘
    const cuts = [sp.furnace.x1 + 0.1, ...sp.stands.flatMap((s) => [s - 0.7, s + 0.7]), this.pinchX - 0.25];
    for (let k = 0; k + 1 < cuts.length; k += 2) {
      const a = cuts[k]!;
      const b = cuts[k + 1]!;
      if (b - a < 0.2) continue;
      for (const s of [-1, 1]) this.box(this.M.dark, (a + b) / 2, 0.55, s * 0.82, b - a, 0.9, 0.14);
      this.box(this.M.dark, (a + b) / 2, 0.14, 0, b - a, 0.16, 1.8);
    }
  }

  private buildCooling(): void {
    const { x0, x1 } = this.spec.cooling;
    const P = this.spec.P;
    const M = this.M;
    const top = P + 1.05;
    for (const s of [-1, 1]) {
      this.box(M.steel, (x0 + x1) / 2, top, s * 0.38, x1 - x0 + 0.2, 0.22, 0.2);
      for (const x of [x0, x1]) this.box(M.yellow, x, (top + 0.2) / 2, s * 1.0, 0.14, top + 0.2, 0.14);
    }
    this.box(M.yellow, x0, top + 0.12, 0, 0.16, 0.14, 2.14);
    this.box(M.yellow, x1, top + 0.12, 0, 0.16, 0.14, 2.14);
    const curtains: THREE.BufferGeometry[] = [];
    for (let x = x0 + 0.15; x < x1 - 0.1; x += 0.34) {
      this.cyl(M.steel, new THREE.Vector3(x, top - 0.12, -0.65), new THREE.Vector3(x, top - 0.12, 0.65), 0.04, 8);
      const g = new THREE.PlaneGeometry(1.25, top - 0.15 - P, 1, 1);
      g.rotateY(Math.PI / 2);
      g.translate(x, (top - 0.15 + P) / 2, 0);
      curtains.push(g);
      this.steamAt.push(new THREE.Vector3(x, P + 0.1, 0));
    }
    const merged = mergeList(curtains);
    const water = new THREE.Mesh(merged, M.water);
    water.renderOrder = 4;
    water.userData.noReflect = true;
    this.group.add(water);
  }

  private buildCoiler(): void {
    const { x, y } = this.spec.coiler;
    const P = this.spec.P;
    const M = this.M;
    // 코일러 몸체(북쪽) + 굴대 축
    this.box(M.housing, x, y, -1.15, 1.9, 2.0, 0.5, true);
    this.box(M.dark, x, 0.2, -1.15, 2.2, 0.4, 0.9);
    this.cyl(M.steel, new THREE.Vector3(x, y, -0.9), new THREE.Vector3(x, y, 0.7), 0.16, 18);
    // 핀치 롤 틀
    for (const s of [-1, 1]) this.box(M.housing, this.pinchX, (P + 0.5) / 2, s * 0.98, 0.5, P + 0.5, 0.22, true);
    this.box(M.housing, this.pinchX, P + 0.55, 0, 0.5, 0.18, 2.2);
    // 길잡이 판(핀치 롤에서 코일 쪽으로)
    const guide = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 1.4), M.steel);
    guide.position.set(this.pinchX + 0.5, P - 0.35, 0);
    guide.rotation.z = -0.5;
    this.statics.add(guide);
  }

  /** 간격에 따른 롤 자리 다시 */
  layout(): void {
    const P = this.spec.P;
    const H = HOUSING_H;
    this.standInst.forEach((st, i) => {
      const g = this.gaps[i]!;
      const x0 = this.spec.stands[i]!;
      const yWt = P + g / 2 + RW;
      const yWb = P - g / 2 - RW;
      const yBt = yWt + RW + RB;
      const yBb = yWb - RW - RB;
      st.work[0]!.pos.set(x0, yWt, 0);
      st.work[1]!.pos.set(x0, yWb, 0);
      st.backup[0]!.pos.set(x0, yBt, 0);
      st.backup[1]!.pos.set(x0, yBb, 0);
      st.chockW[0]!.pos.set(x0, yWt, HZ);
      st.chockW[1]!.pos.set(x0, yWb, HZ);
      st.chockW[2]!.pos.set(x0, yWt, -HZ);
      st.chockW[3]!.pos.set(x0, yWb, -HZ);
      st.chockB[0]!.pos.set(x0, yBt, HZ);
      st.chockB[1]!.pos.set(x0, yBb, HZ);
      st.chockB[2]!.pos.set(x0, yBt, -HZ);
      st.chockB[3]!.pos.set(x0, yBb, -HZ);
      for (const [k, s] of st.screw.entries()) {
        const z = k ? -HZ : HZ;
        const y0 = yBt + 0.4;
        s.pos.set(x0, y0, z);
        s.len = H + 0.3 - y0;
      }
      // 스핀들: 작업 롤 북쪽 끝 → 피니언
      for (const [k, s] of st.spindle.entries()) {
        const a = new THREE.Vector3(x0, k ? yWb : yWt, -1.2);
        const b = new THREE.Vector3(x0, P + (k ? -0.28 : 0.28), -2.98);
        const d = new THREE.Vector3().subVectors(b, a);
        s.pos.copy(a);
        s.len = d.length();
        s.quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      }
    });
    for (const r of this.rollerInst) {
      if (r.stand === -2) {
        const h = this.gaps[this.gaps.length - 1]!;
        r.pos.y = P + r.side * (h / 2 + RR);
      } else r.pos.y = P - this.thicknessAt(r.pos.x) / 2 - RR;
    }
    this.writeAll();
  }

  /** x 자리의 판 두께(설정된 간격 기준) */
  thicknessAt(x: number): number {
    let h = this.spec.h0;
    this.spec.stands.forEach((s, i) => {
      if (x > s) h = this.gaps[i]!;
    });
    return h;
  }

  private writeAll(): void {
    for (const it of this.insts) this.write(it);
    for (const im of this.meshes.values()) im.instanceMatrix.needsUpdate = true;
  }

  private write(it: Inst): void {
    const im = this.meshes.get(it.kind);
    const n = this.idx.get(it);
    if (!im || n === undefined) return;
    if (it.kind === 'spindle' && it.quat) {
      this.s.set(1, it.len, 1);
      this.m4.compose(it.pos, it.quat, this.s);
    } else if (it.kind === 'screw') {
      this.s.set(1, it.len, 1);
      this.q.identity();
      this.m4.compose(it.pos, this.q, this.s);
    } else {
      this.qz.setFromAxisAngle(this.zAxis, it.ang);
      this.s.set(1, 1, 1);
      this.m4.compose(it.pos, this.qz, this.s);
    }
    im.setMatrixAt(n, this.m4);
  }

  /**
   * 롤 돌리기. speedAt(x) = 그 자리의 판 빠르기(m/s). 0 이면 멈춤.
   * 위 롤은 시계 반대, 아래 롤은 시계 방향(판을 +x 로 보냄).
   */
  spin(dt: number, speedAt: (x: number) => number): void {
    for (const it of this.insts) {
      if (!it.r) continue;
      const v = speedAt(it.pos.x);
      if (!v) continue;
      // 받침 롤은 작업 롤과 맞물려 반대로
      const dir = it.kind === 'backup' ? -it.side : it.side;
      it.ang += (dir * -v * dt) / it.r;
      this.write(it);
    }
    for (const k of ['work', 'backup', 'roller'] as Kind[]) {
      const im = this.meshes.get(k);
      if (im) im.instanceMatrix.needsUpdate = true;
    }
  }

  /** 코일 크기·온도 */
  setCoil(r: number, k: number): void {
    this.coil.scale.set(r, r, 1);
    this.coilCap.scale.set(r, r, 1);
    const a = this.coil.geometry.getAttribute('aTemp') as THREE.BufferAttribute;
    if (Math.abs((a.array as Float32Array)[0]! - k) > 1e-3) {
      (a.array as Float32Array).fill(k);
      a.needsUpdate = true;
    }
    const c = new THREE.Color();
    const hc = heatColorQuick(k, c);
    this.capMat.emissive.copy(hc);
    this.capMat.emissiveIntensity = 0.6 + 2.6 * k * k;
  }
}

function heatColorQuick(k: number, c: THREE.Color): THREE.Color {
  // hot.ts 의 heatColor 와 같은 색(여기서 import 하면 순환 없음 — 그대로 씀)
  const stops: [number, number, number, number][] = [
    [0.0, 0, 0, 0],
    [0.18, 0.18, 0.012, 0.0],
    [0.38, 0.62, 0.06, 0.01],
    [0.58, 0.98, 0.28, 0.03],
    [0.78, 1.0, 0.6, 0.1],
    [1.0, 1.0, 0.88, 0.5]
  ];
  const x = Math.min(1, Math.max(0, k));
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1]!;
    const b = stops[i]!;
    if (x <= b[0]) {
      const t = (x - a[0]) / (b[0] - a[0]);
      return c.setRGB(a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t);
    }
  }
  return c.setRGB(1, 0.95, 0.72);
}

let ringTex: THREE.CanvasTexture | null = null;
/** 코일 끝면 나이테(감긴 판의 겹) */
export function ringTexture(): THREE.CanvasTexture {
  if (ringTex) return ringTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 256);
  for (let r = 40; r < 128; r += 3.2) {
    g.strokeStyle = `rgba(255,255,255,${0.55 + 0.35 * Math.random()})`;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(128, 128, r, 0, Math.PI * 2);
    g.stroke();
  }
  // 가운데 빈 구멍(굴대 자리)
  g.fillStyle = '#000';
  g.beginPath();
  g.arc(128, 128, 38, 0, Math.PI * 2);
  g.fill();
  ringTex = new THREE.CanvasTexture(c);
  ringTex.colorSpace = THREE.SRGBColorSpace;
  ringTex.userData.keep = true;
  return ringTex;
}

function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  return mergeList([a, b]);
}

/** 같은 속성(position·normal·uv)의 지오메트리 합치기 */
export function mergeList(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of parts) n += g.getAttribute('position').count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of parts) {
    const c = g.getAttribute('position').count;
    pos.set(g.getAttribute('position').array as Float32Array, o * 3);
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    nor.set(g.getAttribute('normal').array as Float32Array, o * 3);
    const u = g.getAttribute('uv');
    if (u) uv.set(u.array as Float32Array, o * 2);
    o += c;
  }
  for (const g of list) g.dispose();
  for (const g of parts) g.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
