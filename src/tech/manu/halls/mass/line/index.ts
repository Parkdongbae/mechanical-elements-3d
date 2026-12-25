// ★ mass-line-game 「조립 라인 맞추기」(주인) — 셋째 구역 북쪽 조립 작업장.
// 방 안에 칸막이·간판을 두른 작업장을 짓고, 그 안에서 바로 체험한다(전용 장면으로 옮기지 않아 진입 때 셰이더를 새로 엮지 않는다):
//   평벨트 컨베이어(넓은 면이 두 드럼을 감싸고, 폭 방향 = 드럼 축. 동쪽 구동 드럼 축에 전동기, 축 끝은 드럼 면보다 튀어나옴) ·
//   작업대(InstancedMesh, 최대 8) · 일꾼 모형 · 버퍼 받침 · 장난감 차(차대·바퀴·기관·몸체를 부품별 InstancedMesh, 끝낸 작업만 보임) ·
//   뒤 벽 그림판(작업대별 작업 시간 막대·사이클 타임 선·하루 생산·효율·시계).
// 체험 네 단계: 1 작업 나누기 → 2 컨베이어 빠르기 → 3 흔들림과 버퍼 → 4 병목 풀기.
// 차는 컨베이어 띠를 타고 옮겨 가고(띠는 차가 띠 위를 갈 때 돈다), 작업대·버퍼 받침에서는 띠 밖으로 내려 둔다.
// 숫자는 모두 체험용(R-07). 검증 훅 window.__massLine.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, type ResLine, Board, Marker, Timeline, canvasTex, el, ensureCss, resultLine, row, infoInto, setHook, tagSheet, focusFit, C_COLOR, MS_COLOR } from '../common';
import { LINE, STATIONS, UI, fill } from '../data';
import { type Slot, SHOP_X, SHOP_FRONT, SHOP_W } from '../zone';

const TASKS = LINE.tasks;
const SUM = TASKS.reduce((k, t) => k + t.t, 0); // 17
const CYCLE = LINE.dayMin / LINE.dayGoal; // 5
const CYCLE4 = LINE.dayMin / LINE.dayGoal4; // 3.33
const MAX_ST = 8;
const MIN_ST = 3;
/** 시범·기본 줄(차례를 지키고 작업대마다 5분을 넘지 않음) */
const DEFAULT: number[][] = [
  [0, 3],
  [1, 2],
  [4, 5],
  [6, 7]
];

// ───────── 자리(방 좌표) ─────────
const SX0 = SHOP_X - SHOP_W / 2;
const SX1 = SHOP_X + SHOP_W / 2;
const SZ0 = SHOP_FRONT;
const SZ1 = -12.92;
const BX0 = 8.0;
const BX1 = 13.2;
const BZ = -9.7;
const DRUM_Y = 0.8;
const DR = 0.09;
const BW = 0.34;
const BELT_TOP = DRUM_Y + DR + 0.006;
const BENCH_Z = -10.32;
const BENCH_TOP = 0.86;
const BENCH_D = 0.5;
const TRAY_Z = -9.08;
const TRAY_TOP = 0.8;
const WORK_Z = -10.95;
const BOARD_Y = 2.05;
/** 차가 띠를 타고 가는 빠르기(m/s), 띠에서 내리고 올리는 빠르기 */
const V = 2.0;
const LIFT_V = 2.5;
const POOL = 32;
/** 줄 흉내 빠르기(1초에 몇 분): 체험 중 · 체험 밖 */
const RATE_ON = 3;
const RATE_IDLE = 1.5;

const slotX = (i: number, n: number): number => BX0 + 0.35 + ((i + 0.5) * (BX1 - BX0 - 0.7)) / n;
const gapX = (k: number, n: number): number => BX0 + 0.35 + ((k + 1) * (BX1 - BX0 - 0.7)) / n;
const tSum = (s: number[]): number => s.reduce((k, t) => k + TASKS[t]!.t, 0);
const tsTimes = (a: number[][]): number[] => a.map(tSum);
const r1 = (v: number): string => (Math.round(v * 10) / 10).toString();

/** 차례 어김: 앞 작업이 더 뒤 작업대에 놓인 첫 작업대 번호(없으면 −1) */
function orderBad(a: number[][]): number {
  const at = new Map<number, number>();
  a.forEach((s, i) => s.forEach((t) => at.set(t, i)));
  for (let i = 0; i < a.length; i++) for (const t of a[i]!) for (const p of TASKS[t]!.pre) if ((at.get(p) ?? 99) > i) return i;
  return -1;
}

// ───────── 줄 흉내(분 단위) ─────────

interface SimCar {
  id: number;
  /** 끝낸 작업대 수 */
  stage: number;
  bad: boolean;
}

/**
 * pace = 0: 작업대마다 일을 마치면 다음으로 넘긴다(버퍼 B 칸, B = 0 이면 다음 작업대가 비어야 넘김 — 못 넘기면 「막힘」, 일감이 없으면 「기다림」).
 * pace > 0: 컨베이어가 pace 분마다 모든 차를 한 작업대씩 옮긴다(일이 덜 끝난 차는 덜 된 채로 흐른다).
 */
class LineSim {
  st: (SimCar | null)[];
  rem: number[];
  buf: SimCar[][];
  blocked: boolean[];
  starved: boolean[];
  out: { car: SimCar; t: number }[] = [];
  t = 0;
  made = 0;
  madeBad = 0;
  /** 셈 시작 시각(이 뒤에 나온 차만 센다) */
  from = 0;
  private id = 0;
  private next: number;
  constructor(
    readonly times: number[],
    readonly B: number,
    readonly jitter: boolean,
    readonly pace = 0,
    private seed = 7
  ) {
    const n = times.length;
    this.st = new Array(n).fill(null);
    this.rem = new Array(n).fill(0);
    this.buf = Array.from({ length: Math.max(0, n - 1) }, () => []);
    this.blocked = new Array(n).fill(false);
    this.starved = new Array(n).fill(false);
    this.next = pace;
  }
  /** 작업대·차 번호로 정해지는 0~1 수 — 버퍼가 있든 없든 같은 차는 같은 만큼 흔들려 공정하게 견줄 수 있다 */
  private rand(i: number, id: number): number {
    let h = (this.seed * 374761393 + i * 668265263 + id * 2246822519) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  private work(i: number, id: number): number {
    return this.times[i]! * (this.jitter ? 0.8 + 0.4 * this.rand(i, id) : 1);
  }
  private emit(car: SimCar): void {
    if (this.t >= this.from) {
      if (car.bad) this.madeBad++;
      else this.made++;
    }
    this.out.push({ car, t: this.t });
    if (this.out.length > 4) this.out.shift();
  }
  private put(i: number, car: SimCar): void {
    this.st[i] = car;
    this.rem[i] = this.work(i, car.id);
  }
  step(dt: number): void {
    const n = this.times.length;
    this.t += dt;
    if (this.pace > 0) {
      for (let i = 0; i < n; i++) if (this.st[i]) this.rem[i]! -= dt;
      if (this.t + 1e-9 >= this.next) {
        this.next += this.pace;
        for (let i = n - 1; i >= 0; i--) {
          const car = this.st[i];
          if (!car) continue;
          if (this.rem[i]! > 1e-9) car.bad = true;
          else if (!car.bad) car.stage = i + 1;
          this.st[i] = null;
          if (i === n - 1) this.emit(car);
          else this.put(i + 1, car);
        }
        this.put(0, { id: this.id++, stage: 0, bad: false });
      }
      if (this.t < dt * 1.5 && !this.st[0]) this.put(0, { id: this.id++, stage: 0, bad: false });
      for (let i = 0; i < n; i++) {
        this.blocked[i] = false;
        this.starved[i] = !this.st[i];
      }
      return;
    }
    for (let i = n - 1; i >= 0; i--) {
      let car = this.st[i];
      this.blocked[i] = false;
      if (car && this.rem[i]! > 0) {
        this.rem[i]! -= dt;
        if (this.rem[i]! <= 0) car.stage = i + 1;
      }
      if (car && this.rem[i]! <= 0) {
        if (i === n - 1) {
          this.emit(car);
          this.st[i] = null;
        } else if (this.B > 0 && this.buf[i]!.length < this.B) {
          this.buf[i]!.push(car);
          this.st[i] = null;
        } else if (this.B === 0 && !this.st[i + 1]) {
          this.put(i + 1, car);
          this.st[i] = null;
        } else this.blocked[i] = true;
      }
      car = this.st[i];
      if (!car) {
        if (i === 0) this.put(0, { id: this.id++, stage: 0, bad: false });
        else if (this.B > 0 && this.buf[i - 1]!.length) this.put(i, this.buf[i - 1]!.shift()!);
      }
      this.starved[i] = !this.st[i];
    }
  }
  /** 미리 30분 돌려 줄을 채운 뒤 여러 날(하루 60분) 동안 나온 차 수의 하루 평균(소수 첫째 자리) */
  static perDay(times: number[], B: number, jitter: boolean): number {
    const s = new LineSim(times, B, jitter);
    const days = jitter ? 40 : 1;
    s.from = 30;
    const end = 30 + days * LINE.dayMin;
    while (s.t < end - 1e-9) s.step(0.01);
    return Math.round((s.made / days) * 10) / 10;
  }
}

// ───────── 겉모습 ─────────

interface VCar {
  car: SimCar;
  x: number;
  y: number;
  z: number;
}

function beltTexture(): THREE.CanvasTexture {
  const t = canvasTex(64, 16, (g) => {
    g.fillStyle = '#26282b';
    g.fillRect(0, 0, 64, 16);
    g.fillStyle = '#50555b';
    g.fillRect(0, 0, 8, 16);
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** 평벨트: 두 드럼을 감싸는 고리 띠(넓은 면이 드럼 테에 닿고 폭은 z = 드럼 축 방향). u = 고리 길이 / 0.25 */
function beltGeo(): THREE.BufferGeometry {
  const rb = DR + 0.004;
  const L = BX1 - BX0;
  const arc = Math.PI * rb;
  const len = 2 * L + 2 * arc;
  // 윗면(서 → 동) → 동쪽 드럼을 돌아 → 아랫면(동 → 서) → 서쪽 드럼을 돌아 처음으로
  const at = (s: number): [number, number, number, number] => {
    if (s < L) return [BX0 + s, DRUM_Y + rb, 0, 1];
    s -= L;
    if (s < arc) {
      const a = s / rb;
      return [BX1 + rb * Math.sin(a), DRUM_Y + rb * Math.cos(a), Math.sin(a), Math.cos(a)];
    }
    s -= arc;
    if (s < L) return [BX1 - s, DRUM_Y - rb, 0, -1];
    s -= L;
    const a = s / rb;
    return [BX0 - rb * Math.sin(a), DRUM_Y - rb * Math.cos(a), -Math.sin(a), -Math.cos(a)];
  };
  const n = 260;
  const pos: number[] = [];
  const uv: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * len;
    const [x, y, nx, ny] = at(Math.min(s, len - 1e-6));
    pos.push(x, y, BZ - BW / 2, x, y, BZ + BW / 2);
    uv.push(s / 0.25, 0, s / 0.25, 1);
    nor.push(nx, ny, 0, nx, ny, 0);
    if (i < n) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

const merged = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;
const box = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
};

class Shop {
  readonly root: THREE.Object3D;
  readonly benches: THREE.InstancedMesh;
  readonly workers: THREE.InstancedMesh;
  readonly trays: THREE.InstancedMesh;
  readonly chassis: THREE.InstancedMesh;
  readonly wheels: THREE.InstancedMesh;
  readonly engines: THREE.InstancedMesh;
  readonly bodies: THREE.InstancedMesh;
  readonly drums: THREE.Group[] = [];
  readonly beltTex: THREE.CanvasTexture;
  readonly board: Board;
  readonly marker = new Marker(0.16);
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);
  private col = new THREE.Color();
  constructor(
    private c: Ctx,
    draw: (g: CanvasRenderingContext2D, w: number, h: number) => void
  ) {
    const M = c.M;
    const root = c.kit.root;
    this.root = root;
    // 칸막이(옆 둘) + 앞 낮은 벽 + 머리 보 + 바닥
    const shell = new THREE.Group();
    const wallH = 3.5; // 머리 보(간판)가 뒤 벽 그림판을 가리지 않게 높인다
    for (const x of [SX0, SX1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.1, wallH, SZ0 - SZ1), M.sheet);
      w.position.set(x, wallH / 2, (SZ0 + SZ1) / 2);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, SZ0 - SZ1 + 0.04), M.girder);
      cap.position.set(x, wallH + 0.03, (SZ0 + SZ1) / 2);
      shell.add(w, cap);
    }
    const front = new THREE.Mesh(new THREE.BoxGeometry(SX1 - SX0 + 0.1, 0.7, 0.1), M.sheet);
    front.position.set(SHOP_X, 0.35, SZ0);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(SX1 - SX0 + 0.14, 0.05, 0.14), M.yellow);
    rail.position.set(SHOP_X, 0.725, SZ0);
    const header = new THREE.Mesh(new THREE.BoxGeometry(SX1 - SX0 + 0.14, 0.42, 0.12), M.girder);
    header.position.set(SHOP_X, wallH - 0.21, SZ0);
    const floorM = c.P.get('ms:shopFloor', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8fa3b4 : 0x3e4a55, roughness: 0.6 }));
    const fl = new THREE.Mesh(new THREE.BoxGeometry(SX1 - SX0 - 0.1, 0.02, SZ0 - SZ1 - 0.1), floorM);
    fl.position.set(SHOP_X, 0.01, (SZ0 + SZ1) / 2);
    shell.add(front, rail, header, fl);
    // 컨베이어 틀: 옆 틀 둘 + 다리 + 베어링 받침
    for (const s of [-1, 1]) {
      const z = BZ + s * (BW / 2 + 0.05);
      const side = new THREE.Mesh(new THREE.BoxGeometry(BX1 - BX0 + 0.06, 0.07, 0.03), M.steel);
      side.position.set((BX0 + BX1) / 2, DRUM_Y - 0.01, z);
      shell.add(side);
      for (const x of [BX0 + 0.12, (BX0 + BX1) / 2, BX1 - 0.12]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, DRUM_Y - 0.05, 0.04), M.steelDark);
        leg.position.set(x, (DRUM_Y - 0.05) / 2, z);
        shell.add(leg);
      }
      for (const x of [BX0, BX1]) {
        const brg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.04), M.steelDark);
        brg.position.set(x, DRUM_Y, z + s * 0.035);
        shell.add(brg);
      }
    }
    // 전동기(동쪽 구동 드럼 축 뒤 끝에 붙음) + 받침
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.2, 18), M.blue);
    motor.rotation.x = Math.PI / 2;
    motor.position.set(BX1, DRUM_Y, BZ - BW / 2 - 0.27);
    const mfoot = new THREE.Mesh(new THREE.BoxGeometry(0.16, DRUM_Y - 0.08, 0.16), M.steelDark);
    mfoot.position.set(BX1, (DRUM_Y - 0.08) / 2, BZ - BW / 2 - 0.27);
    // 부품 상자(띠 처음) · 다 만든 차 받침(띠 끝)
    const bin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.42), M.yellow);
    bin.position.set(SX0 + 0.27, 0.66, BZ);
    const binLeg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.5, 0.36), M.steelDark);
    binLeg.position.set(SX0 + 0.27, 0.25, BZ);
    const done = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.6), M.steel);
    done.position.set(SX1 - 0.3, BELT_TOP - 0.02, BZ);
    const doneLeg = new THREE.Mesh(new THREE.BoxGeometry(0.06, BELT_TOP - 0.04, 0.06), M.steelDark);
    doneLeg.position.set(SX1 - 0.3, (BELT_TOP - 0.04) / 2, BZ);
    shell.add(motor, mfoot, bin, binLeg, done, doneLeg);
    shell.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
    });
    c.statics.add(shell);
    c.kit.collider.addBox(SHOP_X, (SZ0 + SZ1) / 2, (SX1 - SX0) / 2 + 0.1, (SZ0 - SZ1) / 2 + 0.08);
    // 평벨트(무늬가 고리를 따라 흐른다)
    this.beltTex = beltTexture();
    const bm = new THREE.MeshStandardMaterial({ map: this.beltTex, roughness: 0.8, side: THREE.DoubleSide });
    bm.name = 'ms:shopBelt';
    const belt = new THREE.Mesh(beltGeo(), bm);
    belt.name = 'ms:shopBelt';
    root.add(belt);
    // 드럼 둘(축이 드럼 양 끝 면보다 튀어나오고, 앞 축 끝의 표시 쇠가 돌아 도는 것이 보인다)
    for (const x of [BX0, BX1]) {
      const g = new THREE.Group();
      g.name = 'ms:drum';
      g.position.set(x, DRUM_Y, BZ);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(DR, DR, BW + 0.02, 24), M.steel);
      drum.rotation.x = Math.PI / 2;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, BW + (x === BX1 ? 0.42 : 0.26), 10), M.chrome);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = x === BX1 ? -0.08 : 0;
      const key = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.012), M.red);
      key.position.set(0.02, 0, BW / 2 + 0.115);
      g.add(drum, shaft, key);
      g.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
      });
      collapseKeepAll(g);
      root.add(g);
      this.drums.push(g);
    }
    // 작업대(윗판 + 다리 넷, x 로 늘인다)
    const bg = merged([box(1, 0.04, BENCH_D, 0, BENCH_TOP - 0.02, 0), ...[-0.45, 0.45].flatMap((dx) => [-0.2, 0.2].map((dz) => box(0.04, BENCH_TOP - 0.04, 0.04, dx, (BENCH_TOP - 0.04) / 2, dz)))]);
    const benchMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.2 });
    benchMat.name = 'ms:bench';
    this.benches = this.inst(bg, benchMat, MAX_ST, 'ms:benches');
    // 일꾼 모형(몸 + 머리, 얼굴 없음)
    const body = new THREE.CylinderGeometry(0.11, 0.13, 0.78, 12);
    body.translate(0, 0.39, 0);
    const head = new THREE.SphereGeometry(0.1, 12, 10);
    head.translate(0, 0.92, 0);
    const workerMat = new THREE.MeshStandardMaterial({ color: 0x4a8fc8, roughness: 0.6 });
    workerMat.name = 'ms:worker';
    this.workers = this.inst(merged([body, head]), workerMat, MAX_ST * 2, 'ms:workers');
    // 버퍼 받침(작업대 사이 앞쪽)
    const tg = merged([box(0.36, 0.03, 0.46, 0, TRAY_TOP - 0.015, 0), box(0.05, TRAY_TOP - 0.03, 0.05, 0, (TRAY_TOP - 0.03) / 2, 0)]);
    this.trays = this.inst(tg, M.yellow, MAX_ST - 1, 'ms:trays');
    // 장난감 차(원점 = 바닥 가운데, 길이는 x): 차대(받침 둘 포함) · 바퀴 넷 · 기관 · 몸체
    this.chassis = this.inst(merged([box(0.3, 0.025, 0.15, 0, 0.0425, 0), box(0.03, 0.03, 0.14, -0.1, 0.015, 0), box(0.03, 0.03, 0.14, 0.1, 0.015, 0)]), M.steelDark, POOL, 'ms:carChassis');
    const wl: THREE.BufferGeometry[] = [];
    for (const dx of [-0.1, 0.1])
      for (const dz of [-0.095, 0.095]) {
        const w = new THREE.CylinderGeometry(0.035, 0.035, 0.03, 14);
        w.rotateX(Math.PI / 2);
        w.translate(dx, 0.035, dz);
        wl.push(w);
      }
    this.wheels = this.inst(merged(wl), M.rubber, POOL, 'ms:carWheels');
    this.engines = this.inst(box(0.08, 0.05, 0.1, 0.085, 0.08, 0), M.copper, POOL, 'ms:carEngine');
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.1 });
    bodyMat.name = 'ms:carBody';
    this.bodies = this.inst(merged([box(0.29, 0.08, 0.16, 0, 0.095, 0), box(0.14, 0.06, 0.14, -0.03, 0.165, 0)]), bodyMat, POOL, 'ms:carBodies');
    for (let i = 0; i < POOL; i++) this.bodies.setColorAt(i, this.col.set(0xb9bec4));
    // 뒤 벽 그림판
    this.board = new Board(1400, 470, 5.6, 1.88, draw, 0.9);
    this.board.mesh.position.set(SHOP_X, BOARD_Y, SZ1 + 0.17); // 벽 블록의 갓돌보다 앞에 건다
    this.board.mesh.name = 'ms:lineBoard';
    root.add(this.board.mesh);
    // 이름표
    const tags = tagSheet(
      [
        { text: LINE.labels.belt, pos: [BX0 + 0.75, BELT_TOP + 0.3, BZ + 0.3], yaw: 0, color: C_COLOR },
        { text: LINE.labels.drum, pos: [BX1 - 0.25, DRUM_Y - 0.25, BZ + BW / 2 + 0.2], yaw: 0, color: C_COLOR },
        { text: LINE.labels.motor, pos: [BX1 + 0.12, DRUM_Y + 0.3, BZ - BW / 2 - 0.27], yaw: 0, color: C_COLOR },
        { text: LINE.labels.table, pos: [BX0 + 0.3, BENCH_TOP + 0.42, BENCH_Z - 0.15], yaw: 0, color: C_COLOR }
      ],
      0.085
    );
    tags.name = 'ms:lineTags';
    root.add(tags);
    const sign = tagSheet([{ text: LINE.sign, pos: [SHOP_X, 3.29, SZ0 + 0.07], yaw: 0, color: MS_COLOR }], 0.26);
    sign.name = 'ms:lineSign';
    root.add(sign);
  }
  private inst(geo: THREE.BufferGeometry, mat: THREE.Material, n: number, name: string): THREE.InstancedMesh {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.name = name;
    m.count = 0;
    m.frustumCulled = false;
    this.c.kit.root.add(m);
    return m;
  }
  private set(m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx = 1): void {
    this.q.setFromAxisAngle(this.up, 0);
    this.s.set(sx, 1, 1);
    this.m4.compose(this.v.set(x, y, z), this.q, this.s);
    m.setMatrixAt(i, this.m4);
  }
  /** 작업대·일꾼·버퍼 받침 자리 맞추기. tint: 작업대 색(0 = 보통) */
  layout(n: number, workers: number[], buffers: boolean, tint: number[]): void {
    const w = Math.min(1.0, (BX1 - BX0 - 0.7) / n - 0.08);
    let k = 0;
    for (let i = 0; i < n; i++) {
      const x = slotX(i, n);
      this.set(this.benches, i, x, 0, BENCH_Z, w);
      this.benches.setColorAt(i, this.col.set(tint[i] || (this.c.bright ? 0xa7b4c0 : 0x6d7a86)));
      const ws = workers[i] ?? 1;
      for (let j = 0; j < ws; j++) this.set(this.workers, k++, x + (ws > 1 ? (j - 0.5) * Math.min(0.24, w * 0.5) : 0), 0, WORK_Z);
    }
    this.benches.count = n;
    this.workers.count = k;
    this.trays.count = buffers ? n - 1 : 0;
    if (buffers) for (let i = 0; i < n - 1; i++) this.set(this.trays, i, gapX(i, n), 0, TRAY_Z);
    for (const m of [this.benches, this.workers, this.trays]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  /** 차 부품: 끝낸 작업에 따라 보이기 [바퀴, 기관, 몸체, 칠] */
  cars(list: { x: number; y: number; z: number; parts: [boolean, boolean, boolean, boolean] }[]): void {
    let k = 0;
    const hide = (m: THREE.InstancedMesh, i: number): void => {
      this.m4.makeScale(0, 0, 0);
      m.setMatrixAt(i, this.m4);
    };
    for (const car of list.slice(0, POOL)) {
      this.set(this.chassis, k, car.x, car.y, car.z);
      if (car.parts[0]) this.set(this.wheels, k, car.x, car.y, car.z);
      else hide(this.wheels, k);
      if (car.parts[1]) this.set(this.engines, k, car.x, car.y, car.z);
      else hide(this.engines, k);
      if (car.parts[2]) this.set(this.bodies, k, car.x, car.y, car.z);
      else hide(this.bodies, k);
      this.bodies.setColorAt(k, this.col.set(car.parts[3] ? 0xd2463a : 0xb9bec4));
      k++;
    }
    for (const m of [this.chassis, this.wheels, this.engines, this.bodies]) {
      m.count = k;
      m.instanceMatrix.needsUpdate = true;
    }
    if (this.bodies.instanceColor) this.bodies.instanceColor.needsUpdate = true;
  }
  /** 띠가 speed(m/s)로 돌면 드럼도 ω = v / R 로 돈다(윗면이 동쪽으로 가니 앞에서 보면 시계 방향) */
  spin(dt: number, speed: number): void {
    this.beltTex.offset.x -= (speed * dt) / 0.25;
    for (const d of this.drums) d.rotation.z -= (speed / DR) * dt;
  }
}

/** 드럼 묶음 안 부품을 한 메시로(묶음째 돈다) */
function collapseKeepAll(g: THREE.Group): void {
  const parts = g.children.filter((o) => (o as THREE.Mesh).isMesh) as THREE.Mesh[];
  if (parts.length < 2) return;
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  for (const m of parts) {
    const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
    geos.push(geo);
    mats.push(m.material as THREE.Material);
    g.remove(m);
  }
  const geo = mergeGeometries(geos, true)!;
  g.add(new THREE.Mesh(geo, mats));
}

// ───────── 체험 ─────────

type Stage = 0 | 1 | 2 | 3;
type Kind = 'ok' | 'bad' | 'info' | '';

interface BoardStat {
  cycle: number;
  made: number | null;
  eff: number | null;
  clock: boolean;
  times: number[];
  workers: number[];
  showStatus: boolean;
}

class LineExp implements Experience {
  private x: ExperienceCtx | null = null;
  private tl = new Timeline();
  private res: ResLine | null = null;
  private host: HTMLElement | null = null;
  private help: HTMLElement | null = null;
  private stepsEl: HTMLElement | null = null;
  private resultWrap: HTMLElement | null = null;
  private levelCtl: { set(i: number): void } | null = null;
  stage: Stage = 0;
  easy = true;
  done = [false, false, false, false];
  // 1단계
  n = 4;
  arr1: number[][] = [[], [], [], []];
  sel: number | null = null;
  qCycle = false;
  qCount = false;
  bad1 = -1;
  /** 2~4단계에 쓰는 줄(1단계를 맞추면 그 줄, 아니면 기본 줄) */
  arr: number[][] = DEFAULT.map((s) => [...s]);
  // 2단계
  pace = 3;
  // 3단계
  jitter = false;
  buffer = false;
  // 4단계
  arr4: number[][] = [];
  ws4: number[] = [];
  sel4: number | null = null;
  // 줄 겉모습
  private sim: LineSim;
  private still = false;
  private stationsShown: number[][] = DEFAULT;
  private vcars = new Map<number, VCar>();
  private boardT = 0;
  private blinkT = 0;
  private stat: BoardStat = { cycle: CYCLE, made: null, eff: null, clock: false, times: tsTimes(DEFAULT), workers: [1, 1, 1, 1], showStatus: false };
  private resKind: Kind = '';
  private resText = '';

  constructor(readonly shop: Shop) {
    this.sim = new LineSim(tsTimes(DEFAULT), 0, false);
  }

  // ───── 상태(검증 훅) ─────
  state(): Record<string, unknown> {
    return {
      stage: this.stage,
      easy: this.easy,
      done: [...this.done],
      n: this.n,
      arr1: this.arr1.map((s) => [...s]),
      sums1: this.arr1.map(tSum),
      sel: this.sel,
      qCycle: this.qCycle,
      qCount: this.qCount,
      arr: this.arr.map((s) => [...s]),
      pace: this.pace,
      jitter: this.jitter,
      buffer: this.buffer,
      arr4: this.arr4.map((s) => [...s]),
      ws4: [...this.ws4],
      times4: this.times4().map((v) => +v.toFixed(2)),
      sel4: this.sel4,
      kind: this.resKind,
      text: this.resText,
      marker: this.shop.marker.mesh.visible,
      simT: +this.sim.t.toFixed(1),
      simB: this.sim.B,
      simPace: this.sim.pace,
      cars: this.vcars.size,
      benches: this.shop.benches.count,
      trays: this.shop.trays.count,
      workers: this.shop.workers.count,
      busy: this.tl.busy
    };
  }
  fast(): void {
    for (let i = 0; i < 200 && this.tl.busy; i++) this.tl.update(5);
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    const p = x.panel;
    p.title(LINE.title, LINE.line);
    this.levelCtl = p.choices(LINE.levels, (i) => this.level(i), this.easy ? 0 : 1);
    this.help = el('p', 'mk-exp-note');
    p.body.appendChild(this.help);
    this.stepsEl = el('div', 'ms-steps');
    LINE.stages.forEach((s, i) => {
      const b = el('button', '', s);
      b.type = 'button';
      b.addEventListener('click', () => this.goStage(i as Stage));
      this.stepsEl!.appendChild(b);
    });
    p.body.appendChild(this.stepsEl);
    // 결과 줄을 조작 칸 위에 두어 창을 내리지 않아도 보이게 한다
    this.res = resultLine(p.body);
    this.host = el('div');
    p.body.appendChild(this.host);
    this.resultWrap = el('div');
    p.body.appendChild(this.resultWrap);
    p.text(LINE.desc);
    const notes = el('p', 'mk-exp-note');
    notes.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('faster'));
    p.body.appendChild(notes);
    infoInto(p, STATIONS[LINE.id], C_COLOR);
    this.view();
    this.goStage(this.stage);
    setHook('__massLine', this.hook());
  }

  exit(): void {
    if (!this.x) return;
    this.tl.cancel();
    this.x = null;
    this.host = this.help = this.stepsEl = this.resultWrap = null;
    this.res = null;
    this.levelCtl = null;
    this.shop.marker.hide();
    setHook('__massLine', null);
    this.idle();
  }

  private hook(): Record<string, unknown> {
    return {
      state: () => this.state(),
      fast: () => this.fast(),
      stageTo: (i: number) => this.goStage(i as Stage),
      level: (i: number) => {
        this.levelCtl?.set(i);
        this.level(i);
      },
      answerCycle: (i: number) => this.answer('cycle', i),
      answerCount: (i: number) => this.answer('count', i),
      setN: (n: number) => this.setN(n),
      pick: (t: number) => this.pick(t),
      place: (i: number) => this.place(i),
      fillDefault: () => this.fillArr(DEFAULT),
      fillJson: (s: string) => this.fillArr(JSON.parse(s) as number[][]),
      check: () => this.check(),
      clear: () => this.clearAll(),
      setPace: (v: number) => this.setPace(v),
      run: () => this.runNow(),
      setJitter: (b: number) => this.setJitter(!!b),
      setBuffer: (b: number) => this.setBuffer(!!b),
      select: (i: number) => this.select4(i),
      worker: () => this.worker(),
      split: () => this.split(),
      reset4: () => this.reset4(),
      demo: () => this.demo(),
      count: (s: string) => {
        const [B, j] = s.split(',').map(Number);
        return LineSim.perDay(tsTimes(DEFAULT), B ?? 0, !!j);
      }
    };
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    // 넓은 화면은 창이 오른쪽을 덮으므로 과녁을 오른쪽으로 옮겨 작업장이 왼쪽 빈자리에 오게 한다
    const side = asp >= 1.3 ? 0.65 : 0;
    focusFit(x, { pos: [SHOP_X + side, 2.3, -4.1], target: [SHOP_X + side, 1.45, -10.6] }, 1.0);
    x.setOrbitLimits(2.4, 8);
  }

  private level(i: number): void {
    this.easy = i === 0;
    this.shop.layout(this.sim.times.length, this.stat.workers, this.sim.B > 0, []);
    this.stat.showStatus = this.stage === 2 && this.easy;
    this.render();
  }

  private say(kind: Kind, text: string): void {
    this.resKind = kind;
    this.resText = text;
    this.res?.set(kind, text);
  }

  private goStage(i: Stage): void {
    this.tl.cancel();
    this.stage = i;
    this.shop.marker.hide();
    this.bad1 = -1;
    this.say('', '');
    if (i === 3 && !this.arr4.length) this.reset4(false);
    if (i === 0) this.idleArr(this.arr1.some((s) => s.length) ? this.arr1 : null);
    else if (i === 1) this.start(this.times(), 0, false);
    else if (i === 2) this.start(this.times(), this.buffer ? 2 : 0, this.jitter);
    else this.start(this.times4(), 0, false, 0, this.ws4);
    this.render();
  }

  /** 3단계는 모두 같은 기본 줄(5·5·4·3분)로 견준다 — 병목이 하나뿐인 줄에서는 버퍼를 두어도 대수가 거의 그대로라서 */
  private times(): number[] {
    return tsTimes(this.stage === 2 ? DEFAULT : this.arr);
  }
  private times4(): number[] {
    return this.arr4.map((s, i) => tSum(s) / (this.ws4[i] ?? 1));
  }

  // ───── 화면 칸 ─────

  private render(): void {
    const h = this.host;
    if (!h || !this.help) return;
    h.innerHTML = '';
    this.stepsEl?.querySelectorAll('button').forEach((b, k) => {
      b.classList.toggle('on', k === this.stage);
      b.classList.toggle('done', !!this.done[k]);
    });
    const S = [LINE.s1, LINE.s2, LINE.s3, LINE.s4][this.stage]!;
    this.help.textContent = this.easy ? S.easy : S.normal;
    h.appendChild(el('div', 'ms-tip', S.how));
    if (this.stage === 0) this.render1(h);
    else if (this.stage === 1) this.render2(h);
    else if (this.stage === 2) this.render3(h);
    else this.render4(h);
    this.renderResult();
    this.shop.board.redraw();
  }

  private renderResult(): void {
    const w = this.resultWrap;
    if (!w) return;
    w.innerHTML = '';
    if (!this.done.every(Boolean)) return;
    const d = el('div', 'ms-res ok');
    d.append(el('b', '', LINE.result.title), el('br'), LINE.result.body, el('br'), LINE.result.record);
    w.appendChild(d);
  }

  private render1(h: HTMLElement): void {
    const S = LINE.s1;
    h.appendChild(el('p', 'ms-count', S.goal));
    if (this.easy) {
      h.appendChild(el('p', 'mk-exp-note', S.cycleShown));
      h.appendChild(el('p', 'mk-exp-note', S.countShown));
    } else {
      const q = (ask: string, opts: string[], right: number, done: boolean, kind: 'cycle' | 'count'): void => {
        h.appendChild(el('p', 'ms-sec', ask));
        const d = el('div', 'ms-pick');
        opts.forEach((o, i) => {
          const b = el('button', done && i === right ? 'good' : '', o);
          b.type = 'button';
          b.addEventListener('click', () => this.answer(kind, i));
          d.appendChild(b);
        });
        h.appendChild(d);
      };
      q(S.cycleAsk, S.cycleOpts, 1, this.qCycle, 'cycle');
      q(S.countAsk, S.countOpts, 1, this.qCount, 'count');
    }
    // 작업대 수
    h.appendChild(el('p', 'ms-sec', `${S.stations} ${this.n}`));
    row(h, [
      [S.fewer, () => this.setN(this.n - 1)],
      [S.more, () => this.setN(this.n + 1)]
    ]);
    // 작업 카드(놓은 카드를 다시 누르면 빠진다)
    const placed = new Set<number>();
    this.arr1.forEach((s) => s.forEach((t) => placed.add(t)));
    const cards = el('div', 'ms-cards');
    TASKS.forEach((t, i) => {
      const b = el('button', placed.has(i) ? 'used' : this.sel === i ? 'sel' : '');
      b.type = 'button';
      const pre = t.pre.length ? fill(LINE.pre, { 작업: t.pre.map((k) => TASKS[k]!.name).join(', ') }) : LINE.preNone;
      b.append(`${t.name} · ${fill(LINE.min, { 값: t.t })}`, el('small', '', pre));
      b.addEventListener('click', () => this.pick(i));
      cards.appendChild(b);
    });
    h.appendChild(cards);
    // 작업대 칸
    const slots = el('div', 'ms-slots');
    const selT = this.sel;
    for (let i = 0; i < this.n; i++) {
      const s = this.arr1[i]!;
      let cls = '';
      if (this.bad1 === i) cls = 'bad';
      else if (this.easy && selT !== null && this.canGo(selT, i)) cls = 'good';
      const b = el('button', cls);
      b.type = 'button';
      b.append(el('b', '', fill(LINE.station, { 번: i + 1 })));
      for (const t of s) b.append(el('small', '', TASKS[t]!.name));
      b.append(el('em', '', fill(LINE.stationSum, { 합: tSum(s) })));
      b.addEventListener('click', () => this.place(i));
      slots.appendChild(b);
    }
    h.appendChild(slots);
    row(h, [
      [S.check, () => this.check(), true],
      [S.clear, () => this.clearAll()],
      [UI.demo, () => this.demo()]
    ]);
  }

  private render2(h: HTMLElement): void {
    const S = LINE.s2;
    if (this.easy) h.appendChild(el('p', 'ms-count', fill(S.hint, { 값: r1(Math.max(...this.times())) })));
    const sl = this.x!.panel.slider({ label: S.speed, min: 1, max: 10, step: 1, value: this.pace, format: (v) => fill(S.speedFmt, { 값: v }), onInput: (v) => this.setPace(v, false) });
    h.appendChild(sl.el);
    row(h, [
      [S.run, () => this.runNow(), true],
      [UI.demo, () => this.demo()]
    ]);
  }

  private render3(h: HTMLElement): void {
    const S = LINE.s3;
    const pick = (labels: string[], on: number, f: (i: number) => void): void => {
      const d = el('div', 'ms-pick');
      labels.forEach((l, i) => {
        const b = el('button', i === on ? 'sel' : '', l);
        b.type = 'button';
        b.addEventListener('click', () => f(i));
        d.appendChild(b);
      });
      h.appendChild(d);
    };
    pick(S.jitter, this.jitter ? 1 : 0, (i) => this.setJitter(i === 1));
    pick(S.buffer, this.buffer ? 1 : 0, (i) => this.setBuffer(i === 1));
    row(h, [
      [S.run, () => this.runNow(), true],
      [UI.demo, () => this.demo()]
    ]);
  }

  private render4(h: HTMLElement): void {
    const S = LINE.s4;
    h.appendChild(el('p', 'ms-count', S.goal));
    const t = this.times4();
    const max = Math.max(...t);
    const slots = el('div', 'ms-slots');
    t.forEach((v, i) => {
      const neck = Math.abs(v - max) < 1e-9;
      const b = el('button', [this.sel4 === i ? 'good' : '', this.easy && neck ? 'ms-blink' : ''].join(' ').trim());
      b.type = 'button';
      b.append(el('b', '', fill(LINE.station, { 번: i + 1 })));
      for (const k of this.arr4[i]!) b.append(el('small', '', TASKS[k]!.name));
      b.append(el('em', '', fill(LINE.min, { 값: r1(v) })), el('small', '', fill(S.workers, { 값: this.ws4[i] ?? 1 })));
      b.addEventListener('click', () => this.select4(i));
      slots.appendChild(b);
    });
    h.appendChild(slots);
    h.appendChild(el('p', 'ms-count', this.sel4 === null ? S.pickStation : fill(S.sel, { 번: this.sel4 + 1 })));
    row(h, [
      [S.worker, () => this.worker(), true],
      [S.split, () => this.split(), true]
    ]);
    row(h, [
      [UI.reset, () => this.reset4()],
      [UI.demo, () => this.demo()]
    ]);
  }

  // ───── 1단계: 작업 나누기 ─────

  private answer(kind: 'cycle' | 'count', i: number): void {
    const S = LINE.s1;
    if (kind === 'cycle') {
      if (i === 1) {
        this.qCycle = true;
        this.say('ok', S.cycleOk);
      } else this.say('bad', S.cycleBad);
    } else if (i === 1) {
      this.qCount = true;
      this.say('ok', S.countOk);
    } else this.say('bad', S.countBad);
    this.render();
  }

  private canGo(t: number, i: number): boolean {
    const at = new Map<number, number>();
    this.arr1.forEach((s, k) => s.forEach((u) => at.set(u, k)));
    for (const p of TASKS[t]!.pre) if ((at.get(p) ?? 99) > i) return false;
    return tSum(this.arr1[i]!) + TASKS[t]!.t <= CYCLE + 1e-9;
  }

  private setN(n: number): void {
    if (this.stage !== 0) return;
    n = Math.max(MIN_ST, Math.min(MAX_ST, Math.round(n)));
    if (n === this.n) return;
    // 줄이면 빠지는 작업대의 카드는 다시 손에
    while (this.arr1.length > n) this.arr1.pop();
    while (this.arr1.length < n) this.arr1.push([]);
    this.n = n;
    this.bad1 = -1;
    this.shop.marker.hide();
    this.idleArr(this.arr1);
    this.render();
  }

  private pick(t: number): void {
    if (this.stage !== 0) return;
    if (!this.easy && !(this.qCycle && this.qCount)) {
      this.say('info', LINE.s1.askFirst);
      return;
    }
    const at = this.arr1.findIndex((s) => s.includes(t));
    if (at >= 0) {
      this.arr1[at] = this.arr1[at]!.filter((u) => u !== t);
      this.sel = null;
      this.idleArr(this.arr1);
    } else this.sel = this.sel === t ? null : t;
    this.bad1 = -1;
    this.render();
  }

  private place(i: number): void {
    if (this.stage !== 0) return;
    if (this.sel === null) {
      this.say('info', LINE.s1.pickCard);
      return;
    }
    const s = this.arr1[i];
    if (!s) return;
    s.push(this.sel);
    s.sort((a, b) => a - b);
    this.sel = null;
    this.bad1 = -1;
    this.shop.marker.hide();
    this.idleArr(this.arr1);
    this.render();
  }

  private fillArr(a: number[][]): void {
    this.goStage(0);
    this.n = Math.max(MIN_ST, Math.min(MAX_ST, a.length));
    this.arr1 = Array.from({ length: this.n }, (_, i) => [...(a[i] ?? [])].sort((p, q) => p - q));
    this.sel = null;
    this.qCycle = this.qCount = true;
    this.idleArr(this.arr1);
    this.render();
  }

  private clearAll(): void {
    if (this.stage !== 0) return;
    this.arr1 = Array.from({ length: this.n }, () => []);
    this.sel = null;
    this.bad1 = -1;
    this.shop.marker.hide();
    this.say('', '');
    this.idleArr(null);
    this.render();
  }

  private markBench(i: number, n: number): void {
    this.shop.marker.at(this.shop.root, [slotX(i, n), BENCH_TOP + 0.45, BENCH_Z], 0);
  }

  private check(): void {
    const S = LINE.s1;
    const a = this.arr1;
    this.shop.marker.hide();
    this.bad1 = -1;
    const placed = a.reduce((k, s) => k + s.length, 0);
    if (placed < TASKS.length) {
      this.say('info', S.notAll);
      this.render();
      return;
    }
    const n = a.length;
    const sums = a.map(tSum);
    const max = Math.max(...sums);
    const eff = Math.round((100 * SUM) / (n * CYCLE));
    const ob = orderBad(a);
    if (n <= 3) {
      this.say('bad', S.failFew);
    } else if (ob >= 0) {
      this.bad1 = ob;
      this.markBench(ob, n);
      this.say('bad', S.failOrder);
    } else if (max > CYCLE + 1e-9) {
      this.bad1 = sums.indexOf(max);
      this.markBench(this.bad1, n);
      this.say('bad', this.bad1 === 0 ? S.failOverFirst : S.failOver);
      // 넘친 줄을 그대로 돌려 앞 작업대에 차가 쌓이는 모습을 보인다
      this.start(sums, 2, false, 0, undefined, a);
      this.markBench(this.bad1, n);
    } else if (n >= 6) {
      this.say('bad', fill(S.failMany, { 값: eff }));
      this.start(sums, 0, false, CYCLE, undefined, a);
    } else {
      this.done[0] = true;
      this.arr = a.map((s) => [...s]);
      this.arr4 = [];
      this.say('ok', `${S.ok} ${fill(S.okEff, { 값: eff })}`);
      this.start(sums, 0, false, CYCLE, undefined, a);
    }
    this.render();
  }

  // ───── 2단계: 컨베이어 빠르기 ─────

  private setPace(v: number, rerender = true): void {
    this.pace = Math.max(1, Math.min(10, Math.round(v)));
    if (rerender && this.stage === 1) this.render();
  }

  private runNow(): void {
    this.tl.cancel();
    this.shop.marker.hide();
    if (this.stage === 1) this.run2();
    else if (this.stage === 2) this.run3();
  }

  private run2(): void {
    const S = LINE.s2;
    const t = this.times();
    const b = Math.max(...t);
    const n = t.length;
    const p = this.pace;
    this.shop.marker.hide();
    this.start(t, 0, false, p);
    this.say('info', fill(S.running, { 값: 0 }));
    const made = Math.floor(LINE.dayMin / p + 1e-9);
    const eff = Math.round((100 * SUM) / (n * p));
    this.tl.add(2.6, () => {
      // 일이 덜 된 차는 만든 대수로 세지 않는다
      this.stat.made = p < b - 1e-9 ? null : made;
      if (p < b - 1e-9) {
        this.markBench(t.indexOf(b), n);
        this.say('bad', S.failFast);
      } else if (p > CYCLE + 1e-9) this.say('bad', fill(S.failSlow, { 대: made, 효: eff }));
      else {
        this.done[1] = true;
        this.say('ok', fill(S.ok, { 대: made, 효: eff }));
        this.render();
      }
    });
  }

  // ───── 3단계: 흔들림과 버퍼 ─────

  private setJitter(b: boolean): void {
    this.jitter = b;
    if (this.stage === 2) {
      this.tl.cancel();
      this.say('', '');
      this.start(this.times(), this.buffer ? 2 : 0, this.jitter);
      this.render();
    }
  }
  private setBuffer(b: boolean): void {
    this.buffer = b;
    if (this.stage === 2) {
      this.tl.cancel();
      this.say('', '');
      this.start(this.times(), this.buffer ? 2 : 0, this.jitter);
      this.render();
    }
  }

  private run3(): void {
    const S = LINE.s3;
    const t = this.times();
    const B = this.buffer ? 2 : 0;
    const made = LineSim.perDay(t, B, this.jitter);
    this.start(t, B, this.jitter);
    this.say('info', fill(LINE.s2.running, { 값: 0 }));
    this.tl.add(2.6, () => {
      this.stat.made = made;
      if (!this.jitter) this.say('info', this.buffer ? S.needJitter : fill(S.calm, { 대: made }));
      else if (!this.buffer) this.say('bad', fill(S.fail, { 대: made }));
      else {
        this.done[2] = true;
        this.say('ok', fill(S.ok, { 대: made }));
        this.render();
      }
    });
  }

  // ───── 4단계: 병목 풀기 ─────

  private reset4(rerender = true): void {
    this.arr4 = this.arr.map((s) => [...s]);
    this.ws4 = this.arr4.map(() => 1);
    this.sel4 = null;
    if (rerender && this.stage === 3) {
      this.shop.marker.hide();
      this.say('', '');
      this.start(this.times4(), 0, false, 0, this.ws4);
      this.render();
    }
  }

  private select4(i: number): void {
    if (this.stage !== 3 || i < 0 || i >= this.arr4.length) return;
    this.sel4 = i;
    this.render();
  }

  /** 고른 작업대가 병목인지(똑같이 오래 걸리는 곳이 여럿일 수 있다) */
  private isNeck(i: number): boolean {
    const t = this.times4();
    return Math.abs(t[i]! - Math.max(...t)) < 1e-9;
  }

  /** neck = 손본 작업대가 병목이었나 */
  private after4(before: number, neck: boolean): void {
    const S = LINE.s4;
    const t = this.times4();
    const max = Math.max(...t);
    const made = Math.floor(LINE.dayMin / max + 1e-9);
    this.shop.marker.hide();
    this.start(t, 0, false, 0, this.ws4);
    this.stat.made = made;
    if (max >= before - 1e-9) {
      this.markBench(t.indexOf(max), t.length);
      // 병목을 풀었는데 똑같이 느린 작업대가 하나 더 있을 때는 잘못 고른 것이 아니다
      if (neck) this.say('info', fill(S.tie, { 번: t.indexOf(max) + 1 }));
      else this.say('bad', S.failNot);
    } else if (made >= LINE.dayGoal4) {
      this.done[3] = true;
      this.say('ok', fill(S.ok, { 대: made }));
    } else this.say('info', fill(S.better, { 대: made, 번: t.indexOf(max) + 1 }));
    this.render();
  }

  private worker(): void {
    const S = LINE.s4;
    if (this.stage !== 3) return;
    const i = this.sel4;
    if (i === null) return this.say('info', S.pickStation);
    if ((this.ws4[i] ?? 1) >= 2) return this.say('info', S.full);
    const before = Math.max(...this.times4());
    const neck = this.isNeck(i);
    this.ws4[i] = 2;
    this.after4(before, neck);
  }

  private split(): void {
    const S = LINE.s4;
    if (this.stage !== 3) return;
    const i = this.sel4;
    if (i === null) return this.say('info', S.pickStation);
    const s = this.arr4[i]!;
    if (s.length < 2) return this.say('info', S.single);
    if (this.arr4.length >= MAX_ST) return this.say('info', S.maxStations);
    const before = Math.max(...this.times4());
    const neck = this.isNeck(i);
    // 차례를 지키며(작업 번호 차례) 두 몫 가운데 큰 쪽이 가장 작게 나눈다
    let best = 1;
    let bestMax = Infinity;
    for (let k = 1; k < s.length; k++) {
      const m = Math.max(tSum(s.slice(0, k)), tSum(s.slice(k)));
      if (m < bestMax) {
        bestMax = m;
        best = k;
      }
    }
    this.arr4.splice(i, 1, s.slice(0, best), s.slice(best));
    this.ws4.splice(i, 1, 1, 1);
    this.sel4 = null;
    this.after4(before, neck);
  }

  // ───── 시범 보기 ─────

  private demo(): void {
    this.tl.cancel();
    this.shop.marker.hide();
    if (this.stage === 0) {
      this.n = 4;
      this.arr1 = [[], [], [], []];
      this.sel = null;
      this.qCycle = this.qCount = true;
      this.say('info', LINE.s1.demo);
      this.idleArr(null);
      this.render();
      DEFAULT.forEach((s, i) =>
        s.forEach((t) =>
          this.tl.add(0.45, () => {
            this.arr1[i]!.push(t);
            this.arr1[i]!.sort((a, b) => a - b);
            this.idleArr(this.arr1);
            this.render();
          })
        )
      );
      this.tl.add(0.6, () => this.check());
    } else if (this.stage === 1) {
      this.say('info', LINE.s2.demo);
      for (const v of [3, 5, 8]) {
        this.tl.add(v === 3 ? 0.2 : 3.4, () => {
          this.setPace(v);
          this.run2Demo();
        });
      }
    } else if (this.stage === 2) {
      this.say('info', LINE.s3.demo);
      this.tl.add(0.2, () => {
        this.jitter = true;
        this.buffer = false;
        this.render();
        this.run3Demo();
      });
      this.tl.add(3.4, () => {
        this.buffer = true;
        this.render();
        this.run3Demo();
      });
    } else {
      this.reset4();
      this.say('info', LINE.s4.demo);
      const stepOnce = (): void => {
        const t = this.times4();
        const max = Math.max(...t);
        if (Math.floor(LINE.dayMin / max + 1e-9) >= LINE.dayGoal4) return;
        const i = t.indexOf(max);
        this.select4(i);
        this.tl.add(0.8, () => {
          if (this.arr4[i]!.length >= 2 && this.arr4.length < MAX_ST) this.split();
          else this.worker();
          this.tl.add(0.2, stepOnce);
        });
      };
      this.tl.add(0.5, stepOnce);
    }
  }

  /** 시범용 돌리기: 기다림 없이 바로 결과(시범 줄 하나 안에서 이어지게) */
  private run2Demo(): void {
    const t = this.times();
    const b = Math.max(...t);
    const n = t.length;
    const p = this.pace;
    const S = LINE.s2;
    this.shop.marker.hide();
    this.start(t, 0, false, p);
    const made = Math.floor(LINE.dayMin / p + 1e-9);
    const eff = Math.round((100 * SUM) / (n * p));
    this.stat.made = p < b - 1e-9 ? null : made;
    if (p < b - 1e-9) {
      this.markBench(t.indexOf(b), n);
      this.say('bad', S.failFast);
    } else if (p > CYCLE + 1e-9) this.say('bad', fill(S.failSlow, { 대: made, 효: eff }));
    else {
      this.done[1] = true;
      this.say('ok', fill(S.ok, { 대: made, 효: eff }));
      this.render();
    }
  }
  private run3Demo(): void {
    const S = LINE.s3;
    const t = this.times();
    const B = this.buffer ? 2 : 0;
    const made = LineSim.perDay(t, B, this.jitter);
    this.start(t, B, this.jitter);
    this.stat.made = made;
    if (!this.buffer) this.say('bad', fill(S.fail, { 대: made }));
    else {
      this.done[2] = true;
      this.say('ok', fill(S.ok, { 대: made }));
      this.render();
    }
  }

  // ───── 줄 겉모습 ─────

  /** 1단계에서 카드를 놓는 동안: 작업대만 보이고 차는 서 있는다 */
  private idleArr(a: number[][] | null): void {
    const n = a ? a.length : this.n;
    const t = a ? a.map((s) => tSum(s)) : new Array(n).fill(0);
    this.start(t, 0, false, 0, undefined, a ?? Array.from({ length: n }, () => []), true);
  }

  /** 새 흉내로 줄을 돌린다. still 이면 작업대만 보이고 차를 내보내지 않는다 */
  private start(times: number[], B: number, jitter: boolean, pace = 0, workers?: number[], arr?: number[][], still = false): void {
    this.sim = new LineSim(times, B, jitter, pace, 11);
    this.vcars.clear();
    this.still = still;
    const shown = arr ?? (this.stage === 3 ? this.arr4 : this.stage === 2 ? DEFAULT : this.arr);
    this.stationsShown = times.map((_, i) => shown[i] ?? []);
    const ws = workers ? [...workers] : times.map(() => 1);
    this.stat = {
      cycle: this.stage === 3 ? CYCLE4 : pace > 0 ? pace : CYCLE,
      made: null,
      // 가장 오래 걸리는 작업대보다 빠르게 돌리면 일이 덜 되므로 효율을 적지 않는다(100%가 넘는 값이 나온다)
      eff: pace > 0 && pace >= Math.max(...times) - 1e-9 ? Math.round((100 * SUM) / (times.length * pace)) : null,
      clock: !still && !!this.x,
      times,
      workers: ws,
      showStatus: this.stage === 2 && this.easy
    };
    this.shop.layout(times.length, ws, B > 0, []);
    this.shop.board.redraw();
  }

  /** 체험 밖: 1단계를 맞춘 줄(없으면 기본 줄)이 천천히 돈다 */
  idle(): void {
    this.sim = new LineSim(tsTimes(this.arr), 0, false, 0, 3);
    this.stationsShown = this.arr;
    this.vcars.clear();
    this.still = false;
    this.stat = { cycle: CYCLE, made: null, eff: null, clock: false, times: tsTimes(this.arr), workers: this.arr.map(() => 1), showStatus: false };
    this.shop.layout(this.arr.length, this.stat.workers, false, []);
    this.shop.board.redraw();
  }

  /** 차가 끝낸 작업 → [바퀴, 기관, 몸체, 칠] */
  private parts(stage: number): [boolean, boolean, boolean, boolean] {
    const done = new Set<number>();
    for (let i = 0; i < stage && i < this.stationsShown.length; i++) for (const t of this.stationsShown[i]!) done.add(t);
    return [done.has(2), done.has(3), done.has(5), done.has(6)];
  }

  update(dt: number, t: number): void {
    const d = Math.min(dt, 0.1);
    this.tl.update(d);
    this.shop.marker.update(t);
    const sim = this.sim;
    const n = sim.times.length;
    if (!this.still) {
      const span = (this.x ? RATE_ON : RATE_IDLE) * d;
      const steps = Math.max(1, Math.ceil(span / 0.02));
      for (let k = 0; k < steps; k++) sim.step(span / steps);
      if (!this.x && sim.t > 5000) this.idle();
    }
    // 차가 가야 할 자리: 작업대 위 · 버퍼 받침 위 · 띠 끝 받침
    const want = new Map<number, [number, number, number, SimCar]>();
    for (let i = 0; i < n; i++) {
      const c = sim.st[i];
      if (c) want.set(c.id, [slotX(i, n), BENCH_TOP, BENCH_Z, c]);
    }
    sim.buf.forEach((q, k) => q.forEach((c, j) => want.set(c.id, [gapX(k, n), TRAY_TOP, TRAY_Z + (j - 0.5) * 0.2, c])));
    sim.out.forEach((o, j) => {
      if (sim.t - o.t < 8) want.set(o.car.id, [SX1 - 0.3, BELT_TOP, BZ + ((j % 2) - 0.5) * 0.24, o.car]);
    });
    let moving = false;
    for (const [id, w] of want) {
      let v = this.vcars.get(id);
      if (!v) {
        v = { car: w[3], x: BX0 + 0.02, y: BELT_TOP, z: BZ };
        this.vcars.set(id, v);
      }
      const [tx, ty, tz] = w;
      if (Math.abs(v.x - tx) > 0.004) {
        // 다른 자리로 가려면 먼저 띠 위로 옮긴 뒤 띠를 타고 간다
        if (Math.abs(v.z - BZ) > 0.004 || Math.abs(v.y - BELT_TOP) > 0.004) {
          v.z += Math.sign(BZ - v.z) * Math.min(Math.abs(BZ - v.z), LIFT_V * d);
          v.y += Math.sign(BELT_TOP - v.y) * Math.min(Math.abs(BELT_TOP - v.y), LIFT_V * d);
        } else {
          v.x += Math.sign(tx - v.x) * Math.min(Math.abs(tx - v.x), V * d);
          moving = true;
        }
      } else {
        v.z += Math.sign(tz - v.z) * Math.min(Math.abs(tz - v.z), LIFT_V * d);
        v.y += Math.sign(ty - v.y) * Math.min(Math.abs(ty - v.y), LIFT_V * d);
      }
    }
    for (const id of [...this.vcars.keys()]) if (!want.has(id)) this.vcars.delete(id);
    this.shop.cars([...this.vcars.values()].map((v) => ({ x: v.x, y: v.y, z: v.z, parts: this.parts(v.car.stage) })));
    // 띠는 차가 띠 위를 갈 때 돈다(전동기 → 구동 드럼 → 띠)
    this.shop.spin(d, moving ? V : 0);
    // 작업대 색(쉬움 3단계: 막힘 빨강·기다림 회색, 쉬움 4단계: 병목 노랑 깜박임)
    this.blinkT += d;
    if (this.x && this.easy && (this.stage === 2 || this.stage === 3) && !this.still) {
      const ts = sim.times;
      const max = Math.max(...ts);
      const tint: number[] = [];
      for (let i = 0; i < n; i++) {
        if (this.stage === 2) tint.push(sim.blocked[i] ? 0xd9573e : sim.starved[i] ? 0x59636d : 0);
        else tint.push(Math.abs(ts[i]! - max) < 1e-9 && Math.sin(this.blinkT * 6) > 0 ? 0xe8b923 : 0);
      }
      this.shop.layout(n, this.stat.workers, sim.B > 0, tint);
    }
    // 그림판·시계(1초에 다섯 번)
    this.boardT += d;
    if (this.boardT > 0.2) {
      this.boardT = 0;
      if (this.x && (this.stage === 1 || this.stage === 2) && this.resKind === 'info' && this.tl.busy) this.say('info', fill(LINE.s2.running, { 값: Math.floor(sim.t) }));
      this.shop.board.redraw();
    }
  }

  /** 그림판 그리기 */
  draw(g: CanvasRenderingContext2D, W: number, H: number): void {
    const B = LINE.board;
    const st = this.stat;
    const sim = this.sim;
    g.fillStyle = '#18202a';
    roundRect(g, 0, 0, W, H, 26);
    g.fill();
    g.strokeStyle = '#d9a92a';
    g.lineWidth = 6;
    roundRect(g, 3, 3, W - 6, H - 6, 24);
    g.stroke();
    // 윗줄: 사이클 타임 · 하루 생산 · 효율 · 시계
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = `900 40px ${FONT}`;
    const items = [fill(B.cycle, { 값: r1(st.cycle) })];
    if (st.made !== null) items.push(fill(B.made, { 값: st.made }));
    if (st.eff !== null) items.push(fill(B.eff, { 값: st.eff }));
    if (st.clock) items.push(fill(B.clock, { 값: Math.floor(sim.t) }));
    let x = 40;
    for (const s of items) {
      g.fillStyle = '#f1f5f9';
      g.fillText(s, x, 58);
      x += g.measureText(s).width + 50;
    }
    // 막대: 작업대별 작업 시간(분), 사이클 타임 선
    const ts = st.times.length ? st.times : [0];
    const n = ts.length;
    const x0 = 130;
    const x1 = W - 60;
    const yb = H - 74;
    const top = 168;
    /** 막대·점선 위에서도 읽히게 어두운 테를 두른 글 */
    const label = (s: string, lx: number, ly: number): void => {
      g.strokeStyle = '#18202a';
      g.lineWidth = 8;
      g.lineJoin = 'round';
      g.strokeText(s, lx, ly);
      g.fillText(s, lx, ly);
    };
    const maxV = Math.max(6, ...ts, st.cycle) * 1.08;
    const yOf = (v: number): number => yb - ((yb - top) * v) / maxV;
    g.strokeStyle = 'rgba(255,255,255,.18)';
    g.lineWidth = 2;
    g.font = `700 24px ${FONT}`;
    g.fillStyle = 'rgba(241,245,249,.7)';
    g.textAlign = 'right';
    for (let v = 0; v <= maxV; v += 2) {
      g.beginPath();
      g.moveTo(x0, yOf(v));
      g.lineTo(x1, yOf(v));
      g.stroke();
      g.fillText(fill(LINE.min, { 값: v }), x0 - 12, yOf(v));
    }
    const bw = (x1 - x0) / n;
    const max = Math.max(...ts);
    ts.forEach((v, i) => {
      const bx = x0 + i * bw + bw * 0.18;
      const w = bw * 0.64;
      const over = v > st.cycle + 1e-9; // 사이클 타임을 넘는 작업대는 붉게
      const neck =n > 1 && v > 0 && Math.abs(v - max) < 1e-9;
      g.fillStyle = over ? '#e0553e' : neck ? '#e8b923' : '#4a8fc8';
      g.fillRect(bx, yOf(v), w, yb - yOf(v));
    });
    // 사이클 타임 선
    g.strokeStyle = '#7fe0a0';
    g.lineWidth = 5;
    g.setLineDash([18, 10]);
    g.beginPath();
    g.moveTo(x0, yOf(st.cycle));
    g.lineTo(x1, yOf(st.cycle));
    g.stroke();
    g.setLineDash([]);
    ts.forEach((v, i) => {
      const bx = x0 + i * bw + bw * 0.18;
      const w = bw * 0.64;
      const neck = n > 1 && v > 0 && Math.abs(v - max) < 1e-9;
      g.fillStyle = '#f1f5f9';
      g.textAlign = 'center';
      g.font = `800 26px ${FONT}`;
      label(fill(LINE.min, { 값: r1(v) }), bx + w / 2, yOf(v) - 18);
      g.font = `800 24px ${FONT}`;
      g.fillText(fill(LINE.station, { 번: i + 1 }), bx + w / 2, yb + 26);
      if ((st.workers[i] ?? 1) > 1) {
        g.font = `700 20px ${FONT}`;
        g.fillText(fill(LINE.s4.workers, { 값: st.workers[i]! }), bx + w / 2, yb + 52);
      }
      if (st.showStatus && !this.still) {
        const s = sim.blocked[i] ? LINE.s3.blocked : sim.starved[i] ? LINE.s3.starved : '';
        if (s) {
          g.fillStyle = sim.blocked[i] ? '#ff8a70' : '#b8c2cc';
          g.font = `900 26px ${FONT}`;
          label(s, bx + w / 2, yOf(v) + 24);
        }
      }
      if (neck) {
        g.fillStyle = '#e8b923';
        g.font = `900 22px ${FONT}`;
        g.fillText(B.neck, bx + w / 2, top - 46);
      }
    });
  }
}

export function buildLineShop(c: Ctx, s: Slot, _tags: TagBag): Part {
  let exp: LineExp | null = null;
  const shop = new Shop(c, (g, w, h) => exp?.draw(g, w, h));
  exp = new LineExp(shop);
  exp.idle();
  c.kit.station({
    id: LINE.id,
    title: LINE.title,
    pos: [s.pos[0], s.pos[1]],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 3.2,
    bubbleY: 2.0,
    verb: LINE.verb,
    experience: exp,
    desc: LINE.desc
  });
  return {
    update(dt, t) {
      exp!.update(dt, t);
    },
    dispose() {
      setHook('__massLine', null);
    }
  };
}
