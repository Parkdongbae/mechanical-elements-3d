// 디엔에이 글자와 그림 — 이 관의 모든 디엔에이는 여기의 PAIR 한 표에서만 짝을 셈한다(A–T, G–C). 손으로 적은 짝은 없다.
// Ladder: 납작하게 편 두 가닥(글자 동그라미 + 화살표 꼴 뼈대). 뼈대 화살표는 그 가닥의 방향이고, 언제나 글자의 왼편(방향 + 90도)에 있다
//   → 마주 보는 두 가닥은 저절로 화살표가 서로 반대가 된다. 곧은 띠와 고리를 같은 코드로 그린다.

import * as THREE from 'three';
import { canvasTex, txt } from './common';
import { boxG } from './kit';

export const BASES = ['A', 'T', 'G', 'C'] as const;
export const PAIR: Record<string, string> = { A: 'T', T: 'A', G: 'C', C: 'G' };
/** 짝이 맞는가 */
export const paired = (a: string, b: string): boolean => PAIR[a] === b;
/** 글자마다의 짝(왼쪽에서 오른쪽으로 적은 그대로 — 짝 가닥의 방향은 반대) */
export const comp = (s: string): string => [...s].map((b) => PAIR[b]!).join('');
/** 짝 가닥을 그 가닥의 방향으로 읽은 것 */
export const revComp = (s: string): string => [...comp(s)].reverse().join('');
export const LETTER_COL = [0x2f8a55, 0xc8503a, 0x7a55b8, 0x1c7f96];
export const colOf = (b: string): number => LETTER_COL[BASES.indexOf(b as 'A')]!;

/** 글자 동그라미 재질 다섯(넷은 글자, 마지막은 아직 고르지 않은 자리 「?」) */
export function letterMats(): THREE.MeshBasicMaterial[] {
  return [...BASES, '?'].map(
    (b, i) =>
      new THREE.MeshBasicMaterial({
        map: canvasTex(96, 96, (q) => {
          q.fillStyle = `#${(LETTER_COL[i] ?? 0x707a88).toString(16).padStart(6, '0')}`;
          q.fillRect(0, 0, 96, 96);
          txt(q, b, 48, 51, 74, '#ffffff', 'center', 900);
        }),
        toneMapped: false
      })
  );
}

const M4 = new THREE.Matrix4();
const P3 = new THREE.Vector3();
const S3 = new THREE.Vector3();
const Q4 = new THREE.Quaternion();
const Z = new THREE.Vector3(0, 0, 1);
const COL = new THREE.Color();

/** 되풀이해 채우는 InstancedMesh 하나 */
export class Pool {
  readonly mesh: THREE.InstancedMesh;
  n = 0;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, private max: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.count = 1; // 0 이면 미리 짓기 때 그려지지 않아 처음 들어갈 때 멈춘다
    this.mesh.visible = false;
    parent.add(this.mesh);
  }
  /** 칸마다 색을 쓸 무리라고 미리 알린다 — 색 자리가 나중에 생기면 그림 프로그램을 다시 엮어야 해서 화면이 멈춘다 */
  tint(): this {
    this.mesh.setColorAt(0, COL.set(0xffffff));
    return this;
  }
  begin(): void {
    this.n = 0;
  }
  put(x: number, y: number, z: number, rz: number, sx: number, sy = sx, sz = sx, hex?: number): void {
    if (this.n >= this.max) return;
    this.mesh.setMatrixAt(this.n, M4.compose(P3.set(x, y, z), Q4.setFromAxisAngle(Z, rz), S3.set(sx, sy, sz)));
    if (hex !== undefined) this.mesh.setColorAt(this.n, COL.set(hex));
    this.n++;
  }
  end(): void {
    this.mesh.count = Math.max(1, this.n);
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// ───────── 이중 나선 ─────────

type P3D = [number, number, number];
/** 한 바퀴에 드는 짝의 수(약 10) */
export const PER_TURN = 10;
/** 감겼을 때 두 가닥 사이의 각(라디안) — 180도가 아니라서 큰 홈과 작은 홈이 번갈아 생긴다 */
export const PHASE = (130 * Math.PI) / 180;
/**
 * 나선 위 한 점: i 번째 짝, strand 0·1. w = 감긴 정도(1 = 오른쪽으로 다 감김, 0 = 편 사다리, −1 = 왼쪽).
 * 축은 y(위로), 각이 커질 때 x = cos, z = −sin 이라 위로 갈수록 앞(+z)을 왼쪽 아래에서 오른쪽 위로 지난다 = 오른쪽 감김.
 */
export function helixPoint(i: number, n: number, strand: 0 | 1, w: number, R: number, dy: number, spin = 0): P3D {
  const a = ((i - (n - 1) / 2) / PER_TURN) * Math.PI * 2 * w + spin + (strand ? Math.PI + (PHASE - Math.PI) * Math.min(1, Math.abs(w)) * (w < 0 ? -1 : 1) : 0);
  return [R * Math.cos(a), i * dy, -R * Math.sin(a)];
}

const A3 = new THREE.Vector3();
const B3 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
/** 두 점을 잇는 막대 무리(그리기 호출 1). geo 는 길이 1, 축 y, 가운데가 원점 */
export class Sticks {
  readonly mesh: THREE.InstancedMesh;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, n: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
    for (let i = 0; i < n; i++) this.set(i, [0, 0, 0], [0, 0, 0], 0);
  }
  /** a → b 를 굵기 r 로(r = 0 이면 숨긴다). 막대의 +y 쪽이 b */
  set(i: number, a: P3D, b: P3D, r: number): void {
    A3.set(...a);
    B3.set(...b).sub(A3);
    const len = Math.max(1e-5, B3.length());
    if (r > 0) Q4.setFromUnitVectors(UP, B3.clone().normalize());
    else Q4.identity();
    const q = Math.max(1e-5, r);
    this.mesh.setMatrixAt(i, M4.compose(P3.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), Q4, S3.set(q, r > 0 ? len : 1e-5, q)));
  }
  color(i: number, hex: number): void {
    this.mesh.setColorAt(i, COL.set(hex));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  flush(): void {
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** 화살표 꼴 뼈대 한 도막(길이 1, 오른쪽을 가리킴) */
function arrowG(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.5, -0.17);
  s.lineTo(0.08, -0.17);
  s.lineTo(0.08, -0.34);
  s.lineTo(0.5, 0);
  s.lineTo(0.08, 0.34);
  s.lineTo(0.08, 0.17);
  s.lineTo(-0.5, 0.17);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false });
}

/** 두 가닥 그림: begin → base(글자마다)·link(짝마다) → end */
export class Ladder {
  private letters: Pool[];
  private back: Pool;
  private bond: Pool;
  /** 짝끼리 이은 막대 수·틀린 짝 수(검증용) */
  links = 0;
  wrong = 0;
  constructor(parent: THREE.Object3D, max: number, back: THREE.Material) {
    const disc = new THREE.CircleGeometry(0.5, 22);
    this.letters = letterMats().map((m) => new Pool(parent, disc, m, max));
    this.back = new Pool(parent, arrowG(), back, max).tint();
    this.bond = new Pool(parent, boxG(1, 1, 0.4), new THREE.MeshBasicMaterial({ color: 0x8d97a6, toneMapped: false }), max);
  }
  begin(): void {
    this.letters.forEach((p) => p.begin());
    this.back.begin();
    this.bond.begin();
    this.links = this.wrong = 0;
  }
  /** 글자 하나. dir = 그 가닥이 가는 방향(라디안), size = 한 칸 길이 */
  base(b: string, x: number, y: number, z: number, dir: number, size: number, hex: number): void {
    const i = b === '?' ? 4 : BASES.indexOf(b as 'A');
    if (i >= 0) this.letters[i]!.put(x, y, z + 0.012, 0, size * 0.84);
    const a = dir + Math.PI / 2;
    this.back.put(x + Math.cos(a) * size * 0.66, y + Math.sin(a) * size * 0.66, z, dir, size * 0.96, size * 0.96, size, hex);
  }
  /** 마주 본 두 글자를 잇는 짧은 막대 — 짝이 맞을 때만 그린다 */
  link(a: string, b: string, x0: number, y0: number, x1: number, y1: number, z: number, size: number): void {
    if (!paired(a, b)) {
      this.wrong++;
      return;
    }
    this.links++;
    this.bond.put((x0 + x1) / 2, (y0 + y1) / 2, z, Math.atan2(y1 - y0, x1 - x0), Math.hypot(x1 - x0, y1 - y0), size * 0.22, size * 0.2);
  }
  end(): void {
    this.letters.forEach((p) => p.end());
    this.back.end();
    this.bond.end();
  }
}
