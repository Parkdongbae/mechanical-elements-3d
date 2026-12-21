// 칩 한 층 만들기 — 전용 장면(클린룸 안, 자기 조명). 가운데 크게 키운 웨이퍼 단면, 그 위에 노광 장치의 빛 길
// (광원 → 마스크 → 렌즈 → 웨이퍼, 렌즈가 무늬를 줄여 찍는다), 왼쪽에 위에서 본 웨이퍼와 「이 자리를 키웠어요」 선.
// 화면 글은 ../data.ts 의 TEXT.fab 에서. 그리기 호출은 이 장면 전체 50 안팎.

import * as THREE from 'three';
import { mergeStatic } from '../../../../musk/kit/merge';
import { darkMetal, emissive } from '../../../../musk/kit/mats';
import { TEXT } from '../data';
import { tagSheet, canvasTex } from '../common';
import { SectionView, SEC_COL, DZ } from './section';
import { SEC_W, SUB_H, FILM_H, RESIST_H, HOLES, HOLE_W, REDUCE, N, colX, type SecState } from './sim';

const T = TEXT.fab;

/** 감광액 윗면 높이(맞는 순서일 때) */
export const RT = FILM_H + RESIST_H;
export const LENS_Y = 4.5;
export const MASK_Y = LENS_Y + (LENS_Y - RT) / REDUCE;
export const LAMP_Y = MASK_Y + 3.4;
const LENS_A = 3.3;
const MASK_W = 20.6;
export const WAFER_POS = new THREE.Vector3(-12.6, 0.6, 0.6);
const WAFER_R = 2.5;
const FLOOR_Y = -3.4;

/** 빛 길(빛 판 묶음): 광원 → 마스크, 마스크 구멍마다 → 렌즈 → 웨이퍼 위 줄어든 무늬 */
export class Beams {
  readonly mesh: THREE.Mesh;
  private pos: Float32Array;
  private mat: THREE.MeshBasicMaterial;
  constructor() {
    // 면(사각형) 수: 비추기 1 + 구멍마다 2(마스크→렌즈, 렌즈→웨이퍼) × 앞뒤 2 + 웨이퍼 위 빛 자리 4
    const quads = (1 + HOLES.length * 2) * 2 + HOLES.length;
    this.pos = new Float32Array(quads * 6 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.MeshBasicMaterial({ color: 0x8c7bff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }
  /** maskOff: 마스크를 민 거리(m). topAt: 웨이퍼 위 맨 윗면 높이 */
  set(maskOff: number, k: number, topAt: (x: number) => number): void {
    this.mesh.visible = k > 0.003;
    this.mat.opacity = 0.22 * k;
    let o = 0;
    const quad = (a: number[], b: number[], c: number[], d: number[]): void => {
      for (const p of [a, b, c, a, c, d]) {
        this.pos[o++] = p[0]!;
        this.pos[o++] = p[1]!;
        this.pos[o++] = p[2]!;
      }
    };
    const zs = [DZ / 2 - 0.05, -DZ / 2 + 0.05];
    const yM = MASK_Y - 0.12;
    for (const z of zs) {
      quad([-MASK_W / 2 + maskOff, LAMP_Y - 0.1, z], [MASK_W / 2 + maskOff, LAMP_Y - 0.1, z], [MASK_W / 2 + maskOff, MASK_Y + 0.1, z], [-MASK_W / 2 + maskOff, MASK_Y + 0.1, z]);
      for (const h of HOLES) {
        const xm = -h / REDUCE + maskOff;
        const hw = HOLE_W / REDUCE / 2;
        quad([xm - hw, yM, z], [xm + hw, yM, z], [LENS_A, LENS_Y + 0.36, z], [-LENS_A, LENS_Y + 0.36, z]);
        const xi = -xm * REDUCE;
        const yT = topAt(xi);
        quad([-LENS_A, LENS_Y - 0.36, z], [LENS_A, LENS_Y - 0.36, z], [xi + HOLE_W / 2, yT, z], [xi - HOLE_W / 2, yT, z]);
      }
    }
    for (const h of HOLES) {
      const xi = h - maskOff * REDUCE;
      const y = topAt(xi) + 0.02;
      quad([xi - HOLE_W / 2, y, DZ / 2], [xi + HOLE_W / 2, y, DZ / 2], [xi + HOLE_W / 2, y, -DZ / 2], [xi - HOLE_W / 2, y, -DZ / 2]);
    }
    (this.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}

/** 떨어지는 점(막 재료 기체·식각 이온·불순물 원자) */
export class Rain {
  readonly points: THREE.Points;
  private n: number;
  private p: Float32Array;
  private v: Float32Array;
  private mat: THREE.PointsMaterial;
  on = false;
  speed = 2;
  constructor(n: number) {
    this.n = n;
    this.p = new Float32Array(n * 3);
    this.v = new Float32Array(n);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.1, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    for (let i = 0; i < n; i++) this.respawn(i, true);
    this.points.visible = false;
  }
  private respawn(i: number, any: boolean): void {
    this.p[i * 3] = (Math.random() - 0.5) * (SEC_W - 0.2);
    this.p[i * 3 + 1] = any ? 0.6 + Math.random() * 4 : 3.6 + Math.random() * 1.4;
    this.p[i * 3 + 2] = (Math.random() - 0.5) * (DZ - 0.2);
    this.v[i] = 0.7 + Math.random() * 0.6;
  }
  style(color: number, size: number, speed: number): void {
    this.mat.color.setHex(color);
    this.mat.size = size;
    this.speed = speed;
  }
  update(dt: number, topAt: (x: number) => number, onHit?: (x: number) => void): void {
    this.points.visible = this.on;
    if (!this.on) return;
    for (let i = 0; i < this.n; i++) {
      const y = this.p[i * 3 + 1]! - this.v[i]! * this.speed * dt;
      const x = this.p[i * 3]!;
      if (y <= topAt(x)) {
        onHit?.(x);
        this.respawn(i, false);
      } else this.p[i * 3 + 1] = y;
    }
    (this.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}

/** 위에서 본 웨이퍼(칩 자리 바둑판) — 지금 맨 윗층 색을 칠한다 */
export class WaferTop {
  readonly group = new THREE.Group();
  readonly disk = new THREE.Group();
  private tex: THREE.CanvasTexture;
  private g: CanvasRenderingContext2D;
  /** 바둑판 한 칸(캔버스 px) */
  private die = 64;
  readonly cut: THREE.Vector3[] = [];
  constructor() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 512;
    this.g = cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    const top = new THREE.Mesh(new THREE.CircleGeometry(WAFER_R, 64), new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.22, metalness: 0.35, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: 0.28 }));
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.04;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(WAFER_R, WAFER_R, 0.08, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x8b93a3, metalness: 0.8, roughness: 0.25 }));
    this.disk.add(top, rim);
    this.group.add(this.disk);
    // 받침(돌림판)
    const dm = darkMetal({ color: 0x2a2e36, rough: 0.35 });
    const chuck = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.15, 0.3, 32), dm);
    chuck.position.y = -0.19;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 3.6, 16), dm);
    post.position.y = -2.1;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 0.24, 32), dm);
    foot.position.y = -3.9 + 0.12;
    this.group.add(chuck, post, foot);
    this.group.position.copy(WAFER_POS);
    this.group.rotation.set(0.42, 0.5, 0);
    this.group.updateMatrixWorld(true);
    // 잘라 본 자리(가운데 칩 한 칸의 가로 줄) 네 모서리 — 세계 좌표
    const s = (this.die / 512) * WAFER_R * 2;
    for (const [dx, dz] of [
      [-0.5, -0.12],
      [0.5, -0.12],
      [0.5, 0.12],
      [-0.5, 0.12]
    ] as const) {
      this.cut.push(new THREE.Vector3(dx * s, 0.05, dz * s).applyMatrix4(this.disk.matrixWorld));
    }
  }
  /** 칠하기: 칩 자리마다 맨 윗층 색 + 구멍 무늬(현상·식각 뒤), 가운데 칸 = 잘라 본 자리 */
  paint(s: SecState | null, spin = 1): void {
    const g = this.g;
    g.clearRect(0, 0, 512, 512);
    g.save();
    g.beginPath();
    g.arc(256, 256, 252 * Math.min(1, spin), 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#9aa3b2';
    g.fillRect(0, 0, 512, 512);
    const D = this.die;
    const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
    // 이 줄의 칸 상태를 그대로 칩마다 되풀이(같은 무늬를 바둑판처럼 찍으니까)
    for (let r = -4; r <= 3; r++) {
      for (let q = -4; q <= 3; q++) {
        const x0 = 256 + q * D;
        const y0 = 256 + r * D;
        const cx = x0 + D / 2 - 256;
        const cy = y0 + D / 2 - 256;
        if (Math.hypot(cx, cy) > 238 - D * 0.35) continue;
        if (!s) {
          g.fillStyle = '#a7b0bf';
          g.fillRect(x0 + 2, y0 + 2, D - 4, D - 4);
          continue;
        }
        for (let i = 0; i < N; i += 2) {
          const u = (colX(i) + SEC_W / 2) / SEC_W;
          const col =
            s.film2[i]! > 0.5 ? SEC_COL.film2 : s.resist[i]! > 0.5 ? (s.exposed[i]! > 0.5 ? SEC_COL.exposed : SEC_COL.resist) : s.film[i]! > 0.5 ? SEC_COL.film : s.doped[i]! > 0.5 ? SEC_COL.dope : SEC_COL.base;
          g.fillStyle = css(col);
          g.fillRect(x0 + 2 + u * (D - 4), y0 + 2, ((D - 4) * 2) / N + 0.6, D - 4);
        }
      }
    }
    g.restore();
    // 가운데 칸 테두리(잘라 본 자리)
    g.strokeStyle = '#ffd23a';
    g.lineWidth = 5;
    g.strokeRect(256 - D / 2 + 1, 256 - D * 0.12, D - 2, D * 0.24);
    // 맞춤 홈(웨이퍼 아래쪽 작은 홈)
    g.fillStyle = '#1a1c20';
    g.beginPath();
    g.arc(256, 509, 9, 0, Math.PI * 2);
    g.fill();
    this.tex.needsUpdate = true;
  }
}

export interface FabWorld {
  group: THREE.Group;
  bg: number;
  sec: SectionView;
  beams: Beams;
  mask: THREE.Group;
  lampGlow: THREE.Mesh;
  lampLight: THREE.PointLight;
  wafer: WaferTop;
  rain: Rain;
  bath: THREE.Mesh;
  nozzle: THREE.Group;
  stream: THREE.Mesh;
  marks: THREE.Mesh;
}

/** 바닥 무늬(구멍 뚫린 올린 바닥) */
function floorTex(): THREE.CanvasTexture {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = '#3b3a35';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#4a4943';
    g.fillRect(4, 4, 248, 248);
    g.fillStyle = '#2a2925';
    for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) {
      g.beginPath();
      g.arc(24 + x * 23, 24 + y * 23, 5, 0, Math.PI * 2);
      g.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(30, 30);
  return t;
}

/** 천장 거름 장치 판(노란 빛) */
function ceilTex(): THREE.CanvasTexture {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = '#fff1b8';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#b9a15a';
    g.lineWidth = 10;
    g.strokeRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(150,130,70,0.35)';
    g.lineWidth = 2;
    for (let i = 16; i < 256; i += 16) {
      g.beginPath();
      g.moveTo(i, 6);
      g.lineTo(i, 250);
      g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(12, 6);
  return t;
}

export function buildWorld(lite: boolean): FabWorld {
  const group = new THREE.Group();
  group.name = 'fab-play';
  const statics = new THREE.Group();
  group.add(statics);
  const bg = 0x1c1a12;

  // ── 방(클린룸 안) ──
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshStandardMaterial({ map: floorTex(), roughness: 0.6, metalness: 0.3 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR_Y;
  group.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(96, 48), new THREE.MeshBasicMaterial({ map: ceilTex(), color: 0xd8c27a }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, 24, -6);
  group.add(ceil);
  const wallM = new THREE.MeshStandardMaterial({ color: 0xcfc7a8, roughness: 0.8 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(96, 28), wallM);
  back.position.set(0, FLOOR_Y + 14, -26);
  statics.add(back);
  // 뒤쪽 장비 줄(흰 몸통 + 노란 창)
  const bodyM = new THREE.MeshStandardMaterial({ color: 0xe8e4d6, roughness: 0.55 });
  const winM = emissive(0xffd76a, 1.6);
  for (const [x, w, h] of [
    [-30, 9, 6],
    [-19, 7, 5],
    [19, 7, 5],
    [30, 9, 6.5]
  ] as const) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 4), bodyM);
    b.position.set(x, FLOOR_Y + h / 2, -20);
    statics.add(b);
    const wv = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.5, 0.06), winM);
    wv.position.set(x, FLOOR_Y + h * 0.7, -17.96);
    statics.add(wv);
  }

  // ── 단면 받침 ──
  const dm = darkMetal({ color: 0x23262d, rough: 0.32 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(SEC_W + 1.2, -SUB_H - FLOOR_Y - 0.002, DZ + 0.8), dm);
  plinth.position.set(0, (FLOOR_Y + (-SUB_H - 0.002)) / 2, 0);
  statics.add(plinth);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(SEC_W + 1.0, 0.05, 0.04), emissive(0xf5cf3a, 2.6));
  trim.position.set(0, -SUB_H - 0.25, DZ / 2 + 0.42);
  statics.add(trim);

  const sec = new SectionView();
  group.add(sec.group);

  // ── 노광 장치(광원 → 마스크 → 렌즈) ──
  const frameM = darkMetal({ color: 0x3a3f48, rough: 0.35 });
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.4, DZ + 0.6), frameM);
  lamp.position.set(0, LAMP_Y + 0.7, 0);
  statics.add(lamp);
  const lampGlow = new THREE.Mesh(new THREE.PlaneGeometry(5.0, DZ + 0.2), new THREE.MeshBasicMaterial({ color: 0x5a4f88 }));
  lampGlow.rotation.x = Math.PI / 2;
  lampGlow.position.set(0, LAMP_Y - 0.006, 0);
  group.add(lampGlow);
  // 마스크 받침 레일(가만히) + 마스크(민다)
  for (const z of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(MASK_W + 6, 0.24, 0.3), frameM);
    rail.position.set(0, MASK_Y - 0.2, z * (DZ / 2 + 0.55));
    statics.add(rail);
  }
  const mask = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(MASK_W, 0.16, DZ + 0.9), new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.1, depthWrite: false }));
  plate.position.y = MASK_Y;
  plate.renderOrder = 2;
  mask.add(plate);
  // 크롬 무늬(빛을 막는 곳) — 구멍 자리만 비운다
  const holesM = HOLES.map((h) => -h / REDUCE).sort((a, b) => a - b);
  const hw = HOLE_W / REDUCE / 2;
  const chromeGeos: THREE.BufferGeometry[] = [];
  let x0 = -MASK_W / 2;
  for (const xm of [...holesM, MASK_W / 2 + hw]) {
    const x1 = Math.min(MASK_W / 2, xm - hw);
    if (x1 - x0 > 0.01) {
      const gg = new THREE.BoxGeometry(x1 - x0, 0.05, DZ + 0.9);
      gg.translate((x0 + x1) / 2, MASK_Y - 0.08 - 0.03, 0);
      chromeGeos.push(gg);
    }
    x0 = xm + hw;
  }
  const chromeM = new THREE.MeshStandardMaterial({ color: 0x2c3038, metalness: 0.9, roughness: 0.3 });
  for (const gg of chromeGeos) mask.add(new THREE.Mesh(gg, chromeM));
  mergeStatic(mask, [plate]);
  group.add(mask);
  // 렌즈(볼록) + 테
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI - Math.PI / 2;
    prof.push(new THREE.Vector2(Math.cos(a) * (LENS_A + 0.2), Math.sin(a) * 0.36));
  }
  const lens = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), new THREE.MeshStandardMaterial({ color: 0xbfe4ff, transparent: true, opacity: 0.38, roughness: 0.04, metalness: 0.05, depthWrite: false }));
  lens.scale.z = (DZ / 2 + 0.3) / (LENS_A + 0.2);
  lens.position.y = LENS_Y;
  lens.renderOrder = 2;
  group.add(lens);
  const ringGeo = new THREE.TorusGeometry(LENS_A + 0.3, 0.16, 8, 48);
  ringGeo.rotateX(Math.PI / 2);
  ringGeo.scale(1, 1, (DZ / 2 + 0.4) / (LENS_A + 0.3));
  const ring = new THREE.Mesh(ringGeo, frameM);
  ring.position.y = LENS_Y;
  statics.add(ring);
  // 기둥(장치 틀)
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.28, LAMP_Y + 1.4 - FLOOR_Y, 0.28), frameM);
    p.position.set(sx * (MASK_W / 2 + 3.4), (LAMP_Y + 1.4 + FLOOR_Y) / 2, -(DZ / 2 + 0.55));
    statics.add(p);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(MASK_W / 2 + 3.4 - LENS_A - 0.4, 0.2, 0.3), frameM);
    arm.position.set(sx * ((MASK_W / 2 + 3.4 + LENS_A + 0.4) / 2), LENS_Y, 0);
    statics.add(arm);
    const lampArm = new THREE.Mesh(new THREE.BoxGeometry(MASK_W / 2 + 3.4 - 2.7, 0.3, 0.3), frameM);
    lampArm.position.set(sx * ((MASK_W / 2 + 3.4 + 2.7) / 2), LAMP_Y + 1.0, 0);
    statics.add(lampArm);
  }
  const beams = new Beams();
  group.add(beams.mesh);
  const lampLight = new THREE.PointLight(0x9a8cff, 0, 14, 1.4);
  lampLight.position.set(0, 2.2, 3);
  group.add(lampLight);

  // ── 위에서 본 웨이퍼 + 「이 자리를 키웠어요」 선 ──
  const wafer = new WaferTop();
  group.add(wafer.group);
  const ends = [new THREE.Vector3(-SEC_W / 2, RT + 0.3, -DZ / 2), new THREE.Vector3(-SEC_W / 2, RT + 0.3, DZ / 2), new THREE.Vector3(-SEC_W / 2, -SUB_H, DZ / 2), new THREE.Vector3(-SEC_W / 2, -SUB_H, -DZ / 2)];
  const lp: number[] = [];
  wafer.cut.forEach((a, i) => {
    const b = ends[i]!;
    lp.push(a.x, a.y, a.z, b.x, b.y, b.z);
  });
  const zl = new THREE.BufferGeometry();
  zl.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  const zoomLines = new THREE.LineSegments(zl, new THREE.LineBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.55 }));
  group.add(zoomLines);

  // ── 효과 ──
  const rain = new Rain(lite ? 260 : 520);
  group.add(rain.points);
  const bath = new THREE.Mesh(new THREE.BoxGeometry(SEC_W + 0.16, 1.7, DZ + 0.12), new THREE.MeshBasicMaterial({ color: 0x4fb3ff, transparent: true, opacity: 0.3, depthWrite: false }));
  bath.position.y = 1.7 / 2 - 0.05;
  bath.visible = false;
  bath.renderOrder = 6;
  group.add(bath);
  const nozzle = new THREE.Group();
  const nz = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.08, 0.8, 16), new THREE.MeshStandardMaterial({ color: 0xd9dde3, metalness: 0.6, roughness: 0.3 }));
  nz.position.y = 3.4;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 0.14), new THREE.MeshStandardMaterial({ color: 0xd9dde3, metalness: 0.6, roughness: 0.3 }));
  arm.position.set(2.2, 3.82, 0);
  nozzle.add(nz, arm);
  nozzle.visible = false;
  group.add(nozzle);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8), new THREE.MeshStandardMaterial({ color: SEC_COL.resist, roughness: 0.3 }));
  stream.visible = false;
  group.add(stream);
  // 맞춤 표시(아래층 무늬 가운데 표시, 보통 단계의 노광 맞추기): 앞면 아래 작은 세모
  const markGeo = new THREE.BufferGeometry();
  const mp: number[] = [];
  for (const h of HOLES) mp.push(h - 0.16, -SUB_H - 0.12, DZ / 2 + 0.41, h + 0.16, -SUB_H - 0.12, DZ / 2 + 0.41, h, -SUB_H + 0.12, DZ / 2 + 0.41);
  markGeo.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3));
  const marks = new THREE.Mesh(markGeo, new THREE.MeshBasicMaterial({ color: SEC_COL.well }));
  marks.visible = false;
  group.add(marks);

  // ── 이름표(한 판) ──
  const tags = tagSheet(
    [
      { text: T.play.tags.lamp, pos: [-4.6, LAMP_Y + 0.7, DZ / 2 + 0.35] },
      { text: T.play.tags.mask, pos: [-MASK_W / 2 - 1.7, MASK_Y + 0.5, DZ / 2 + 0.75] },
      { text: T.play.tags.lens, pos: [-LENS_A - 2.2, LENS_Y + 0.5, 0.3] },
      { text: T.play.tags.section, pos: [SEC_W / 2 - 1.6, -SUB_H - 0.62, DZ / 2 + 0.42] },
      { text: TEXT.scaleBig, pos: [-SEC_W / 2 + 2.9, -SUB_H - 0.62, DZ / 2 + 0.42] },
      { text: T.play.tags.top, pos: [WAFER_POS.x, WAFER_POS.y + 2.9, WAFER_POS.z + 0.6] },
      { text: T.play.tags.cut, pos: [WAFER_POS.x + 0.4, WAFER_POS.y - 2.4, WAFER_POS.z + 2.4] }
    ],
    0.5
  );
  group.add(tags);

  // ── 빛 ──
  const hemi = new THREE.HemisphereLight(0xfff0c4, 0x2a2416, 1.25);
  const key = new THREE.DirectionalLight(0xfff6e4, 1.6);
  key.position.set(8, 18, 16);
  const fill = new THREE.DirectionalLight(0xc8d6ff, 0.45);
  fill.position.set(-14, 6, 10);
  group.add(hemi, key, fill);

  mergeStatic(statics);
  return { group, bg, sec, beams, mask, lampGlow, lampLight, wafer, rain, bath, nozzle, stream, marks };
}
