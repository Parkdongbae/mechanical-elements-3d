// 큰 배양 통(배양기) — 사람 키를 훌쩍 넘는 스테인리스 통을 실물 비례로. 앞쪽(남쪽, +z)을 부채꼴로 잘라 속이 보이게 한다.
// 속: 가운데 축과 젓는 날개 두 단(돈다), 흐름을 흩는 판, 바닥의 공기 넣는 고리와 떠오르는 공기 방울(인스턴스), 떠다니는 세포(인스턴스),
// 배양액(옅은 색 투명 덩어리, 같은 자리에서 잘린 면). 겉: 온도를 맞추는 겉통, 다리, 위쪽 모터, 온도·산소 재는 막대, 뒤쪽 작업 발판과 사다리.
// 움직이지 않는 것은 c.statics, 날개·방울·세포는 kit.root 아래(변하는 것).

import * as THREE from 'three';
import type { Ctx } from '../common';
import { addStatic, mat, sbox, scyl, srod } from './util';

/** 통 치수(m) — 지름 2.6 m, 곧은 몸통 3.4 m(사람 키의 두 배쯤) */
export const R_OUT = 1.3;
const HD = 0.38; // 위아래 둥근 머리 깊이
const T = 0.04; // 벽 두께(보이게 조금 두껍게)
export const Y_BOT = 1.25; // 곧은 몸통 아래
export const Y_TOP = 4.65; // 곧은 몸통 위
export const Y_LIQ = 3.85; // 배양액 높이
const CUT = 0.9; // 잘라 낸 부채꼴 반각(rad)
const SPARGER_Y = Y_BOT - 0.12;
const SPARGER_R = 0.36;

type V2 = THREE.Vector2;

/** 통 옆모습 선(반지름 r, 높이 y): 아래 머리 꼭짓점 → 곧은 몸통 → 위 머리 꼭짓점 */
function profile(R: number, hd: number, yBot: number, yTop: number, n = 12): V2[] {
  const p: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2);
    p.push(new THREE.Vector2(R * Math.sin(a), yBot - hd * Math.cos(a)));
  }
  for (let i = 1; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2);
    p.push(new THREE.Vector2(R * Math.cos(a), yTop + hd * Math.sin(a)));
  }
  return p;
}

/** (r, y) 평면의 꼴을 φ 방향의 세로 면으로(φ = 0 이면 +z) */
function cutFace(pts: V2[], phi: number): THREE.BufferGeometry {
  const s = new THREE.Shape(pts);
  const g = new THREE.ShapeGeometry(s, 1);
  g.rotateY(phi - Math.PI / 2);
  return g;
}

export interface ReactorParts {
  /** 날개 묶음(돈다) */
  impeller: THREE.Group;
  bubbles: THREE.InstancedMesh;
  cells: THREE.InstancedMesh;
  cellMat: THREE.MeshStandardMaterial;
  liquidMat: THREE.MeshStandardMaterial;
  /** 이름표 자리(월드 좌표) */
  spots: Record<'impeller' | 'sparger' | 'bubbles' | 'jacket' | 'probeT' | 'probeO' | 'feed' | 'motor' | 'top' | 'cut', [number, number, number]>;
}

export function buildReactor(c: Ctx, ox: number, oz: number): ReactorParts {
  const bright = c.bright;
  const steel = mat(c, 'steel', () => new THREE.MeshStandardMaterial({ color: 0xc6cdd4, metalness: 0.9, roughness: 0.24 }));
  const steelIn = mat(c, 'steelIn', () => new THREE.MeshStandardMaterial({ color: 0xe3e7eb, metalness: 0.75, roughness: 0.32, side: THREE.BackSide }));
  const cutMat = mat(c, 'cut', () => new THREE.MeshStandardMaterial({ color: 0xe0793a, metalness: 0.2, roughness: 0.55, side: THREE.DoubleSide }));
  const dark = mat(c, 'dark', () => new THREE.MeshStandardMaterial({ color: 0x3a4049, metalness: 0.6, roughness: 0.4 }));
  const motorMat = mat(c, 'motor', () => new THREE.MeshStandardMaterial({ color: 0x2f5d8a, metalness: 0.4, roughness: 0.45 }));
  const grate = mat(c, 'grate', () => new THREE.MeshStandardMaterial({ color: bright ? 0x8a949e : 0x5b646e, metalness: 0.7, roughness: 0.45 }));
  const rail = mat(c, 'rail', () => new THREE.MeshStandardMaterial({ color: 0xe8b23a, metalness: 0.3, roughness: 0.5 }));

  const phiStart = CUT;
  const phiLen = Math.PI * 2 - CUT * 2;
  // ── 겉 벽 · 안 벽 · 잘린 면 ──
  const outer = profile(R_OUT, HD, Y_BOT, Y_TOP);
  const inner = profile(R_OUT - T, HD - T, Y_BOT, Y_TOP);
  addStatic(c, new THREE.LatheGeometry(outer, 72, phiStart, phiLen), steel, ox, 0, oz);
  addStatic(c, new THREE.LatheGeometry(inner, 72, phiStart, phiLen), steelIn, ox, 0, oz);
  const band = [...outer, ...inner.slice().reverse()];
  addStatic(c, cutFace(band, CUT), cutMat, ox, 0, oz);
  addStatic(c, cutFace(band, -CUT), cutMat, ox, 0, oz);

  // ── 온도를 맞추는 겉통(곧은 몸통 둘레, 같은 자리에서 잘림) ──
  const JY0 = Y_BOT + 0.3;
  const JY1 = Y_TOP - 0.35;
  const JR = R_OUT + 0.07;
  const jprof = [new THREE.Vector2(R_OUT - 0.001, JY0), new THREE.Vector2(JR, JY0 + 0.04), new THREE.Vector2(JR, JY1 - 0.04), new THREE.Vector2(R_OUT - 0.001, JY1)];
  addStatic(c, new THREE.LatheGeometry(jprof, 72, phiStart, phiLen), steel, ox, 0, oz);
  const jface = [new THREE.Vector2(R_OUT, JY0), new THREE.Vector2(JR, JY0 + 0.04), new THREE.Vector2(JR, JY1 - 0.04), new THREE.Vector2(R_OUT, JY1)];
  addStatic(c, cutFace(jface, CUT), cutMat, ox, 0, oz);
  addStatic(c, cutFace(jface, -CUT), cutMat, ox, 0, oz);
  // 겉통 이음 띠 셋
  for (const y of [JY0 + 0.5, (JY0 + JY1) / 2, JY1 - 0.5]) {
    addStatic(c, new THREE.CylinderGeometry(JR + 0.012, JR + 0.012, 0.05, 72, 1, true, phiStart, phiLen), steel, ox, y, oz);
  }

  // ── 다리 셋(앞쪽 잘린 곳은 비움) · 발판 ──
  for (const a of [Math.PI * 0.42, Math.PI, Math.PI * 1.58]) {
    const lx = ox + Math.sin(a) * (R_OUT + 0.08);
    const lz = oz + Math.cos(a) * (R_OUT + 0.08);
    srod(c, steel, [lx, 0.04, lz], [lx, Y_BOT + 0.5, lz], 0.07, 12);
    sbox(c, steel, 0.34, 0.04, 0.34, lx, 0.02, lz);
    sbox(c, steel, 0.06, 0.5, 0.2, lx - Math.sin(a) * 0.05, Y_BOT + 0.3, lz - Math.cos(a) * 0.05, a);
  }
  // 바닥 배출구(아래 꼭짓점 → 밸브)
  scyl(c, steel, 0.07, 0.4, ox, Y_BOT - HD - 0.2, oz, 14);
  scyl(c, dark, 0.11, 0.12, ox, Y_BOT - HD - 0.42, oz, 14);

  // ── 위: 모터·감속기·축 덮개, 노즐들 ──
  const yApex = Y_TOP + HD;
  scyl(c, steel, 0.2, 0.18, ox, yApex + 0.06, oz, 20);
  scyl(c, dark, 0.17, 0.22, ox, yApex + 0.26, oz, 20);
  scyl(c, motorMat, 0.2, 0.5, ox, yApex + 0.62, oz, 24);
  scyl(c, dark, 0.22, 0.04, ox, yApex + 0.88, oz, 24);
  for (const [a, r, h] of [[0.6, 0.75, 0.22], [2.2, 0.8, 0.18], [3.6, 0.7, 0.26], [4.7, 0.78, 0.2]] as const) {
    const nx = ox + Math.sin(a) * r;
    const nz = oz + Math.cos(a) * r;
    const yy = Y_TOP + HD * Math.sqrt(Math.max(0, 1 - (r / R_OUT) ** 2));
    scyl(c, steel, 0.06, h, nx, yy + h / 2 - 0.02, nz, 12);
    scyl(c, steel, 0.09, 0.03, nx, yy + h, nz, 12);
  }

  // ── 속: 축, 흐름을 흩는 판(앞쪽 판은 잘려 나감), 공기 넣는 고리 ──
  srod(c, steel, [ox, Y_BOT - 0.15, oz], [ox, yApex + 0.1, oz], 0.045, 12);
  for (const a of [Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const r = R_OUT - T - 0.12;
    addStatic(c, new THREE.BoxGeometry(0.02, Y_TOP - Y_BOT - 0.2, 0.2), steelIn.side === THREE.BackSide ? steel : steelIn, ox + Math.sin(a) * r, (Y_BOT + Y_TOP) / 2, oz + Math.cos(a) * r, 0, a, 0);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(SPARGER_R, 0.03, 8, 40), steel);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(ox, SPARGER_Y, oz);
  c.statics.add(ring);
  // 고리로 가는 공기 관(통 밑으로 나감)
  srod(c, steel, [ox + SPARGER_R, SPARGER_Y, oz], [ox + 0.75, Y_BOT - 0.28, oz], 0.025);
  srod(c, steel, [ox + 0.75, Y_BOT - 0.28, oz], [ox + 0.75, 0.3, oz], 0.03);

  // ── 온도·산소 재는 막대(오른쪽 잘린 가장자리 옆, 벽을 뚫고 들어감) ──
  const pa = CUT + 0.32;
  const probe = (y: number, col: number): [number, number, number] => {
    const pm = mat(c, `probe${col}`, () => new THREE.MeshStandardMaterial({ color: col, metalness: 0.3, roughness: 0.5 }));
    const out: [number, number, number] = [ox + Math.sin(pa) * (R_OUT + 0.35), y, oz + Math.cos(pa) * (R_OUT + 0.35)];
    const inn: [number, number, number] = [ox + Math.sin(pa) * (R_OUT - 0.5), y - 0.12, oz + Math.cos(pa) * (R_OUT - 0.5)];
    srod(c, steel, out, inn, 0.022);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 12), pm);
    cap.position.set(...out);
    cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(out[0] - inn[0], out[1] - inn[1], out[2] - inn[2]).normalize());
    c.statics.add(cap);
    return out;
  };
  const pT = probe(2.05, 0xd94c3a);
  const pO = probe(2.55, 0x3a8fd9);

  // ── 양분 넣는 관(위 노즐 → 바깥으로 내려감) ──
  const fa = -CUT - 0.5;
  const fx0 = ox + Math.sin(fa) * 0.75;
  const fz0 = oz + Math.cos(fa) * 0.75;
  const fx1 = ox + Math.sin(fa) * (R_OUT + 0.3);
  const fz1 = oz + Math.cos(fa) * (R_OUT + 0.3);
  srod(c, steel, [fx0, Y_TOP + 0.3, fz0], [fx0, Y_TOP + 0.55, fz0], 0.035);
  srod(c, steel, [fx0, Y_TOP + 0.55, fz0], [fx1, Y_TOP + 0.55, fz1], 0.035);
  srod(c, steel, [fx1, Y_TOP + 0.55, fz1], [fx1, 0.3, fz1], 0.035);

  // ── 뒤쪽(북쪽) 작업 발판·난간·사다리 ──
  const PY = 3.25;
  const r0 = R_OUT + 0.15;
  const r1 = R_OUT + 0.95;
  const a0 = Math.PI - 1.25;
  const a1 = Math.PI + 1.25;
  const segN = 12;
  for (let i = 0; i < segN; i++) {
    const a = a0 + ((i + 0.5) / segN) * (a1 - a0);
    const rm = (r0 + r1) / 2;
    const w = ((a1 - a0) / segN) * r1 + 0.02;
    addStatic(c, new THREE.BoxGeometry(w, 0.05, r1 - r0), grate, ox + Math.sin(a) * rm, PY, oz + Math.cos(a) * rm, 0, a, 0);
  }
  for (let i = 0; i <= segN; i++) {
    const a = a0 + (i / segN) * (a1 - a0);
    const px = ox + Math.sin(a) * (r1 - 0.03);
    const pz = oz + Math.cos(a) * (r1 - 0.03);
    srod(c, rail, [px, PY, pz], [px, PY + 1.05, pz], 0.022, 8);
    if (i % 3 === 0) srod(c, grate, [px, 0, pz], [px, PY, pz], 0.045, 8);
    if (i < segN) {
      const b = a0 + ((i + 1) / segN) * (a1 - a0);
      const qx = ox + Math.sin(b) * (r1 - 0.03);
      const qz = oz + Math.cos(b) * (r1 - 0.03);
      srod(c, rail, [px, PY + 1.05, pz], [qx, PY + 1.05, qz], 0.022, 8);
      srod(c, rail, [px, PY + 0.55, pz], [qx, PY + 0.55, qz], 0.016, 6);
    }
  }
  // 사다리(발판 서쪽 끝)
  const la = a1 + 0.08;
  const lxm = ox + Math.sin(la) * (r1 - 0.25);
  const lzm = oz + Math.cos(la) * (r1 - 0.25);
  const tx = Math.cos(la) * 0.22;
  const tz = -Math.sin(la) * 0.22;
  srod(c, rail, [lxm - tx, 0, lzm - tz], [lxm - tx, PY + 1.0, lzm - tz], 0.022);
  srod(c, rail, [lxm + tx, 0, lzm + tz], [lxm + tx, PY + 1.0, lzm + tz], 0.022);
  for (let y = 0.3; y < PY; y += 0.3) srod(c, rail, [lxm - tx, y, lzm - tz], [lxm + tx, y, lzm + tz], 0.014, 6);

  // ── 배양액(투명 덩어리, 같은 자리에서 잘림) — 색이 바뀌므로 정적 묶음 밖 ──
  const liquidMat = new THREE.MeshStandardMaterial({ color: 0xf2b08c, transparent: true, opacity: bright ? 0.34 : 0.26, roughness: 0.15, metalness: 0, depthWrite: false, side: THREE.DoubleSide });
  const lin = profile(R_OUT - T - 0.005, HD - T - 0.005, Y_BOT, Y_TOP).filter((p) => p.y < Y_LIQ);
  const lprof = [...lin, new THREE.Vector2(R_OUT - T - 0.005, Y_LIQ), new THREE.Vector2(0, Y_LIQ)];
  const liquid = new THREE.Group();
  liquid.add(new THREE.Mesh(new THREE.LatheGeometry(lprof, 64, phiStart, phiLen), liquidMat));
  // 잘린 면은 벽의 잘린 띠와 같은 평면에 놓이지 않게 아주 조금 안쪽으로
  liquid.add(new THREE.Mesh(cutFace(lprof, CUT + 0.004), liquidMat));
  liquid.add(new THREE.Mesh(cutFace(lprof, -CUT - 0.004), liquidMat));
  liquid.position.set(ox, 0, oz);
  liquid.children.forEach((m) => (m.renderOrder = 2));
  c.kit.root.add(liquid);

  // ── 젓는 날개 두 단(기울어진 날개 넷) ──
  const impeller = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xd5dbe0, metalness: 0.85, roughness: 0.25 });
  for (const y of [Y_BOT + 0.45, Y_BOT + 1.75]) {
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 14), bladeMat);
    hub.position.y = y;
    impeller.add(hub);
    for (let k = 0; k < 4; k++) {
      const arm = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.16), bladeMat);
      blade.position.x = 0.28;
      blade.rotation.x = Math.PI / 4;
      arm.add(blade);
      arm.rotation.y = (k * Math.PI) / 2;
      arm.position.y = y;
      impeller.add(arm);
    }
  }
  impeller.position.set(ox, 0, oz);
  c.kit.root.add(impeller);

  // ── 공기 방울 · 세포(인스턴스) ──
  const bubbles = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.032, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.75, roughness: 0.05, metalness: 0.1, depthWrite: false }),
    48
  );
  bubbles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bubbles.frustumCulled = false;
  bubbles.renderOrder = 3;
  c.kit.root.add(bubbles);
  const cellMat = new THREE.MeshStandardMaterial({ color: 0x5fcf7a, roughness: 0.45, metalness: 0, emissive: 0x1d5a2c, emissiveIntensity: bright ? 0.2 : 0.5 });
  const cells = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 1), cellMat, 60);
  cells.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cells.frustumCulled = false;
  c.kit.root.add(cells);

  c.kit.collider.addCircle(ox, oz, R_OUT + 0.25);
  c.kit.collider.addCircle(ox, oz - 1.0, R_OUT + 0.4);

  return {
    impeller,
    bubbles,
    cells,
    cellMat,
    liquidMat,
    spots: {
      impeller: [ox + 0.35, Y_BOT + 1.75, oz + 0.3],
      sparger: [ox - SPARGER_R * 0.7, SPARGER_Y, oz + SPARGER_R * 0.7],
      bubbles: [ox - 0.2, Y_BOT + 1.1, oz + 0.25],
      jacket: [ox + Math.sin(-CUT - 0.3) * (JR + 0.01), 3.6, oz + Math.cos(-CUT - 0.3) * (JR + 0.01)],
      probeT: pT,
      probeO: pO,
      feed: [fx1, 3.2, fz1],
      motor: [ox, yApex + 0.62, oz + 0.2],
      top: [ox, yApex, oz],
      cut: [ox, Y_BOT + 0.2, oz + R_OUT * Math.cos(CUT)]
    }
  };
}

/** 방울·세포 움직임 상태 */
export class ReactorAnim {
  private bub: { a: number; r: number; y: number; v: number; w: number }[] = [];
  private cel: { a: number; r: number; ph: number; w: number; amp: number; s: number }[] = [];
  private d = new THREE.Object3D();
  /** 0~1: 보이는 방울 몫 */
  air = 0.6;
  /** 0~1: 보이는 세포 몫 */
  cellK = 1;
  /** 날개 빠르기(rad/s) */
  spin = 2.2;
  constructor(
    private p: ReactorParts,
    private ox: number,
    private oz: number
  ) {
    for (let i = 0; i < p.bubbles.count; i++) {
      this.bub.push({ a: Math.random() * Math.PI * 2, r: SPARGER_R + (Math.random() - 0.5) * 0.08, y: SPARGER_Y + Math.random() * (Y_LIQ - SPARGER_Y), v: 0.5 + Math.random() * 0.35, w: Math.random() * 6 });
    }
    for (let i = 0; i < p.cells.count; i++) {
      this.cel.push({ a: Math.random() * Math.PI * 2, r: 0.25 + Math.random() * 0.85, ph: Math.random() * Math.PI * 2, w: 0.25 + Math.random() * 0.35, amp: 0.6 + Math.random() * 0.7, s: 0.8 + Math.random() * 0.5 });
    }
  }
  update(dt: number, t: number): void {
    const p = this.p;
    p.impeller.rotation.y += dt * this.spin;
    const nb = Math.round(p.bubbles.count * this.air);
    for (let i = 0; i < this.bub.length; i++) {
      const b = this.bub[i]!;
      b.y += b.v * dt * (0.6 + this.air * 0.8);
      b.a += dt * this.spin * 0.08;
      if (b.y > Y_LIQ - 0.03) {
        b.y = SPARGER_Y + 0.02;
        b.a = Math.random() * Math.PI * 2;
        b.r = SPARGER_R + (Math.random() - 0.5) * 0.08;
      }
      const spread = (b.y - SPARGER_Y) * 0.22;
      const rr = b.r + spread * Math.sin(b.w + b.y * 3);
      this.d.position.set(this.ox + Math.sin(b.a) * rr, b.y, this.oz + Math.cos(b.a) * rr);
      this.d.scale.setScalar(i < nb ? 0.7 + (b.y - SPARGER_Y) * 0.15 : 0.0001);
      this.d.updateMatrix();
      p.bubbles.setMatrixAt(i, this.d.matrix);
    }
    p.bubbles.instanceMatrix.needsUpdate = true;
    const nc = Math.round(p.cells.count * this.cellK);
    const mid = (Y_BOT + Y_LIQ) / 2 - 0.1;
    for (let i = 0; i < this.cel.length; i++) {
      const q = this.cel[i]!;
      q.a += dt * q.w * (0.5 + this.spin * 0.25);
      q.ph += dt * q.w * 0.7;
      const y = mid + Math.sin(q.ph) * q.amp;
      const r = q.r * (0.75 + 0.25 * Math.cos(q.ph));
      this.d.position.set(this.ox + Math.sin(q.a) * r, Math.min(Y_LIQ - 0.08, Math.max(Y_BOT - 0.2, y)), this.oz + Math.cos(q.a) * r);
      this.d.rotation.set(t * 0.3 + i, t * 0.2, 0);
      this.d.scale.setScalar(i < nc ? q.s : 0.0001);
      this.d.updateMatrix();
      p.cells.setMatrixAt(i, this.d.matrix);
    }
    this.d.rotation.set(0, 0, 0);
    p.cells.instanceMatrix.needsUpdate = true;
  }
}
