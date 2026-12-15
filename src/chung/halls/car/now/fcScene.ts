// 수소전기차 체험의 전용 장면: 연료전지 한 장(셀)의 단면.
//  왼쪽(수소 쪽) → 막 → 오른쪽(공기 쪽). 수소가 막 앞에서 전자를 내놓고(전자는 바깥 전선을 돌아 모터를 돌린다),
//  수소 이온만 막을 지나 공기 속 산소와 만나 물이 된다. 태우는 것이 아니라 전기화학 반응이다.
// 수소·공기 공급 두 값 중 모자란 쪽이 반응량을 정한다(r = min(수소, 공기)). 공급이 반응보다 많으면 남은 것은 그냥 지나간다.
// 입자는 종류마다 InstancedMesh 한 개(그리기 5회), 나머지 정지 부품은 재질별로 합쳐 둔다.

import * as THREE from 'three';
import { Bag, vcMat } from './bag';
import { NOW } from './data';
import { tag, disposeTree } from './common';

type Kind = 'h2' | 'o2' | 'ion' | 'e' | 'water';
const KINDS: Kind[] = ['h2', 'o2', 'ion', 'e', 'water'];
const MAXN: Record<Kind, number> = { h2: 46, o2: 40, ion: 50, e: 90, water: 40 };
const COLOR: Record<Kind, number> = { h2: 0x9fd4ff, o2: 0xff6a5a, ion: 0xff9a3d, e: 0xfff27a, water: 0x4aa8ff };
const RAD: Record<Kind, number> = { h2: 0.1, o2: 0.14, ion: 0.075, e: 0.055, water: 0.09 };

const PLATE_Y = 1.5; // 판 위·아래 끝 ±
const WIRE: THREE.Vector3[] = [
  [-2.6, 0], [-3.4, 0], [-3.4, 3.9], [-1.0, 3.9], [1.0, 3.9], [3.4, 3.9], [3.4, 0], [2.6, 0]
].map(([x, y]) => new THREE.Vector3(x!, y!, 0));
const MOTOR_Y = 3.9;
const EXH_Y = -2.0;
const EXH_END = 4.2;
const FLOOR_Y = -3.7;

interface Walker {
  kind: Kind;
  pts: THREE.Vector3[];
  seg: number;
  t: number;
  speed: number;
  /** 도착하면 일으킬 일 */
  onEnd?: (w: Walker) => void;
  /** 자유 낙하(물방울) */
  fall?: { vy: number };
  pos: THREE.Vector3;
  alive: boolean;
}

export class CellScene {
  readonly group = new THREE.Group();
  private mats: THREE.Material[] = [];
  private inst = {} as Record<Kind, THREE.InstancedMesh>;
  private walkers: Walker[] = [];
  private rotor = new THREE.Group();
  private rot = 0;
  private acc = { h2: 0, o2: 0 };
  private rnd = (() => {
    let s = 11;
    return (): number => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
  })();
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private one = new THREE.Vector3(1, 1, 1);
  private hl: THREE.Mesh[] = [];
  /** 0~1 공급 */
  h2 = 0;
  air = 0;
  /** 지금 반응량(0~1)을 부드럽게 따라간다 */
  rate = 0;
  readonly tags: THREE.Sprite[] = [];
  private count: Record<Kind, number> = { h2: 0, o2: 0, ion: 0, e: 0, water: 0 };

  constructor() {
    this.build();
  }

  private material<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private build(): void {
    const g = this.group;
    // 배경과 바닥
    const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16), this.material(new THREE.MeshBasicMaterial({ color: 0x0f1c2c, side: THREE.BackSide, fog: false })));
    g.add(sky);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 48), this.material(new THREE.MeshStandardMaterial({ color: 0x14243a, roughness: 0.35, metalness: 0.3 })));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR_Y - 0.02;
    g.add(floor);
    g.add(new THREE.HemisphereLight(0xdfeeff, 0x23405f, 2.0));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-6, 12, 14);
    g.add(sun);

    // 판 둘(수소 쪽·공기 쪽, 반투명)과 막, 촉매층
    const plate = (x0: number, x1: number, color: number): THREE.Mesh => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(x1 - x0, PLATE_Y * 2, 0.7),
        this.material(new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity: 0.2, roughness: 0.2, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide }))
      );
      m.position.set((x0 + x1) / 2, 0, 0);
      m.renderOrder = 1;
      return m;
    };
    g.add(plate(-2.6, -0.32, 0x4aa0ff), plate(0.32, 2.6, 0xff7a5a));
    const frame = new Bag();
    // 판 테두리(진한 선)
    for (const [x0, x1] of [[-2.6, -0.32], [0.32, 2.6]] as const) {
      const w = x1 - x0;
      frame.box(w + 0.06, 0.06, 0.78, (x0 + x1) / 2, PLATE_Y, 0, 0x5b6676);
      frame.box(w + 0.06, 0.06, 0.78, (x0 + x1) / 2, -PLATE_Y - 0.06, 0, 0x5b6676);
    }
    frame.box(0.06, PLATE_Y * 2, 0.78, -2.63, -PLATE_Y, 0, 0x5b6676);
    frame.box(0.06, PLATE_Y * 2, 0.78, 2.63, -PLATE_Y, 0, 0x5b6676);
    // 촉매층(검은 얇은 층)·막(노란 투명)
    frame.box(0.07, PLATE_Y * 2, 0.7, -0.255, -PLATE_Y, 0, 0x20262e);
    frame.box(0.07, PLATE_Y * 2, 0.7, 0.255, -PLATE_Y, 0, 0x20262e);
    const frameMesh = frame.mesh(vcMat(0.5, 0.3))!;
    g.add(frameMesh);
    const mem = new THREE.Mesh(new THREE.BoxGeometry(0.4, PLATE_Y * 2, 0.7), this.material(new THREE.MeshPhysicalMaterial({ color: 0xffd36a, transparent: true, opacity: 0.55, roughness: 0.3 })));
    mem.renderOrder = 1;
    g.add(mem);

    // 수소 탱크·배관·공기 입구·배기 배관
    const pipes = new Bag();
    pipes.cylC(0.75, 2.2, 'x', -5.4, EXH_Y, 0, 0x2c6f9a, 28);
    pipes.sphere(0.75, -6.5, EXH_Y, 0, 0xb8c0cc, 0.4, 1, 1, 18);
    pipes.sphere(0.75, -4.3, EXH_Y, 0, 0xb8c0cc, 0.4, 1, 1, 18);
    const rod = (a: [number, number], b: [number, number], r: number, c: number): void => void pipes.rod(new THREE.Vector3(a[0], a[1], 0), new THREE.Vector3(b[0], b[1], 0), r, c, 10);
    rod([-4.1, EXH_Y], [-1.5, EXH_Y], 0.12, 0x8fd0ff);
    rod([-1.5, EXH_Y], [-1.5, -PLATE_Y], 0.12, 0x8fd0ff);
    rod([1.5, 2.9], [1.5, PLATE_Y], 0.16, 0xe8eef5);
    rod([1.5, -PLATE_Y], [1.5, EXH_Y], 0.16, 0xe8eef5);
    rod([1.5, EXH_Y], [EXH_END, EXH_Y], 0.16, 0xe8eef5);
    pipes.sphere(0.16, EXH_END, EXH_Y, 0, 0xe8eef5);
    pipes.cylC(0.2, 0.3, 'y', 1.5, 3.05, 0, 0xcfd5dc, 14, 0.28);
    // 바깥 전선
    for (let i = 0; i < WIRE.length - 1; i++) pipes.rod(WIRE[i]!, WIRE[i + 1]!, 0.05, 0xff8a3d, 8);
    // 모터 몸통
    pipes.cylC(0.8, 0.5, 'z', 0, MOTOR_Y, 0, 0x4b5563, 32);
    pipes.box(1.4, 0.15, 0.7, 0, MOTOR_Y - 1.0, 0, 0x3a424d);
    const pipeMesh = pipes.mesh(vcMat(0.4, 0.45))!;
    g.add(pipeMesh);
    // 모터 회전자(돌아간다)
    const rb = new Bag();
    rb.cylC(0.12, 0.62, 'z', 0, 0, 0, 0xcfd5dc, 12);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      rb.boxC(0.6, 0.1, 0.56, Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0, i % 2 ? 0xff8a3d : 0x4aa0ff, 0, 0, a);
    }
    const rotorMesh = rb.mesh(vcMat(0.35, 0.5))!;
    this.rotor.add(rotorMesh);
    this.rotor.position.set(0, MOTOR_Y, 0.32);
    g.add(this.rotor);

    // 입자
    for (const k of KINDS) {
      const geo = new THREE.SphereGeometry(RAD[k], 12, 8);
      const mat = this.material(k === 'e' ? new THREE.MeshBasicMaterial({ color: COLOR[k] }) : new THREE.MeshStandardMaterial({ color: COLOR[k], roughness: 0.35, metalness: 0.05, emissive: COLOR[k], emissiveIntensity: 0.25 }));
      const m = new THREE.InstancedMesh(geo, mat, MAXN[k]);
      m.frustumCulled = false;
      m.count = 0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.inst[k] = m;
      g.add(m);
    }

    // 단계 강조 판 3개
    for (const [x, w] of [[-0.95, 1.3], [0, 0.9], [0.95, 1.3]] as const) {
      const h = new THREE.Mesh(new THREE.PlaneGeometry(w, PLATE_Y * 2 + 0.2), this.material(new THREE.MeshBasicMaterial({ color: 0xffe36a, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending })));
      h.position.set(x, 0, 0.42);
      h.visible = false;
      h.renderOrder = 3;
      this.hl.push(h);
      g.add(h);
    }

    // 이름표
    const T = NOW.fc.tags;
    const add = (text: string, x: number, y: number, z = 0.6, h = 0.36): void => {
      const s = tag(text, h);
      s.position.set(x, y, z);
      this.tags.push(s);
      g.add(s);
    };
    add(T.tank, -5.4, EXH_Y + 1.3);
    add(T.anode, -1.5, PLATE_Y + 0.62);
    add(T.cathode, 1.5, PLATE_Y + 0.62);
    add(T.ion, 0, PLATE_Y + 0.62, 0.6, 0.3);
    add(T.h2, -3.0, EXH_Y + 0.55, 0.6, 0.32);
    add(T.o2, 2.9, 3.35);
    add(T.membrane, 0, -PLATE_Y - 0.55, 0.6, 0.34);
    add(T.motor, 0, MOTOR_Y + 1.25);
    add(T.wire + ' · ' + T.e, -3.4, 2.2, 0.6, 0.34);
    add(T.exhaust + ' · ' + T.water, 3.0, EXH_Y - 0.5);
  }

  /** 단계 강조(0~2), 그 밖의 값은 끔 */
  setStep(i: number): void {
    this.hl.forEach((h, k) => (h.visible = k === i));
  }

  private spawn(kind: Kind, pts: THREE.Vector3[], speed: number, onEnd?: (w: Walker) => void): void {
    if (this.count[kind] >= MAXN[kind]) return;
    this.count[kind]++;
    this.walkers.push({ kind, pts, seg: 0, t: 0, speed, onEnd, pos: pts[0]!.clone(), alive: true });
  }

  private reacts(supply: number): boolean {
    return this.rnd() < (supply > 0.001 ? this.rate / supply : 0);
  }

  update(dt: number): void {
    const target = Math.min(this.h2, this.air);
    this.rate += (target - this.rate) * Math.min(1, dt * 2.5);
    const R = this.rnd;
    // 수소 공급: 입구에서 위로. 반응하는 것은 촉매 앞까지, 아닌 것은 위로 지나간다
    this.acc.h2 += dt * this.h2 * 6.5;
    while (this.acc.h2 >= 1) {
      this.acc.h2 -= 1;
      const yc = -1.2 + R() * 2.4;
      const x0 = -1.8 + R() * 0.7;
      if (this.reacts(this.h2)) {
        this.spawn('h2', [v(-1.5, EXH_Y), v(x0, -PLATE_Y + 0.2), v(x0, yc - 0.25), v(-0.42, yc, (R() - 0.5) * 0.3)], 1.9, (w) => this.splitH2(w.pos.y));
      } else {
        this.spawn('h2', [v(-1.5, EXH_Y), v(x0, -PLATE_Y + 0.2), v(x0 - 0.1, PLATE_Y + 0.1)], 1.5);
      }
    }
    // 공기 공급: 위에서 아래로
    this.acc.o2 += dt * this.air * 4.2;
    while (this.acc.o2 >= 1) {
      this.acc.o2 -= 1;
      const yc = -1.2 + R() * 2.4;
      const x0 = 1.2 + R() * 0.8;
      if (this.reacts(this.air)) {
        this.spawn('o2', [v(1.5, 2.9), v(x0, PLATE_Y - 0.15), v(x0, yc + 0.25), v(0.46, yc, (R() - 0.5) * 0.3)], 1.9);
      } else {
        this.spawn('o2', [v(1.5, 2.9), v(x0, PLATE_Y - 0.1), v(x0 + 0.1, -PLATE_Y + 0.1), v(1.5, EXH_Y), v(EXH_END, EXH_Y)], 1.5);
      }
    }
    // 걸음
    for (const w of this.walkers) {
      if (!w.alive) continue;
      if (w.fall) {
        w.fall.vy -= 9 * dt;
        w.pos.y += w.fall.vy * dt;
        if (w.pos.y <= FLOOR_Y) w.alive = false;
        continue;
      }
      let step = w.speed * dt;
      while (step > 0 && w.alive) {
        const a = w.pts[w.seg]!;
        const b = w.pts[w.seg + 1]!;
        const len = a.distanceTo(b);
        const left = len * (1 - w.t);
        if (step < left) {
          w.t += step / Math.max(1e-4, len);
          step = 0;
        } else {
          step -= left;
          w.seg++;
          w.t = 0;
          if (w.seg >= w.pts.length - 1) {
            w.pos.copy(b);
            if (w.onEnd) w.onEnd(w);
            if (w.kind === 'water' && !w.fall && b.x >= EXH_END - 0.01) w.fall = { vy: 0 };
            else w.alive = false;
            if (w.fall) w.alive = true;
            break;
          }
        }
      }
      if (w.alive && !w.fall) w.pos.lerpVectors(w.pts[w.seg]!, w.pts[Math.min(w.seg + 1, w.pts.length - 1)]!, w.t);
    }
    // 정리 + 인스턴스 갱신
    this.walkers = this.walkers.filter((w) => {
      if (!w.alive) this.count[w.kind]--;
      return w.alive;
    });
    const idx: Record<Kind, number> = { h2: 0, o2: 0, ion: 0, e: 0, water: 0 };
    for (const w of this.walkers) {
      const m = this.inst[w.kind];
      const i = idx[w.kind]++;
      this.m4.compose(w.pos, this.q, w.kind === 'water' ? this.sy : this.one);
      m.setMatrixAt(i, this.m4);
    }
    for (const k of KINDS) {
      const m = this.inst[k];
      m.count = idx[k];
      m.instanceMatrix.needsUpdate = true;
    }
    // 모터
    this.rot += dt * this.rate * 9;
    this.rotor.rotation.z = this.rot;
  }
  private sy = new THREE.Vector3(1, 1.35, 1);

  /** 수소가 쪼개졌다: 이온은 막을 지나 공기 쪽 촉매로, 전자는 바깥 전선을 돌아 모터를 지나 공기 쪽으로 */
  private splitH2(y: number): void {
    const R = this.rnd;
    for (let n = 0; n < 2; n++) {
      const yy = y + (n ? 0.18 : -0.18);
      this.spawn('ion', [v(-0.3, yy), v(0.0, yy), v(0.42, yy + (R() - 0.5) * 0.2), v(0.55 + R() * 0.2, yy + (R() - 0.5) * 0.3)], 1.4, (w) => {
        // 물이 생긴다(공기 쪽 촉매 앞에서): 흘러 내려 배기 배관으로
        if (R() < 0.55) this.makeWater(w.pos.y);
      });
      const ys = [v(-0.45, yy), v(-1.4, 0.1 * (n ? 1 : -1))];
      this.spawn('e', [...ys, ...WIRE, v(1.4, 0, 0.1), v(0.55, yy * 0.6 + 0.1)], 4.2);
    }
  }

  private makeWater(y: number): void {
    this.spawn('water', [v(0.65, y), v(0.95, Math.max(-PLATE_Y + 0.2, y - 0.6)), v(1.1, -PLATE_Y + 0.15), v(1.5, EXH_Y), v(EXH_END, EXH_Y)], 1.6);
  }

  dispose(): void {
    disposeTree(this.group);
    this.mats.forEach((m) => m.dispose());
    for (const k of KINDS) this.inst[k].dispose();
    this.walkers = [];
  }
}

function v(x: number, y: number, z = 0): THREE.Vector3 {
  return new THREE.Vector3(x, y, z);
}
