// 비행 재연기 — 회차 데이터(Flight)로 구동하는 공통 클래스 하나.
// 발사(불꽃·연기) → 상승 → 단 분리(핫 스테이징은 2차부터) → 부스터의 끝 → 우주선의 끝.
// 결과의 「종류」만 정확히 보여 주는 도해다(경로·고도·시간은 실제와 무관).
// 좌표: 발사대 가운데 = 원점, +x = 비행 방향, 단위 m(모형 축척 0.1).

import * as THREE from 'three';
import { buildRocket } from '../rockets';
import { Flame, Particles, glowSprite } from '../../../kit/fx';
import { backdrop } from '../../../kit/env';
import { darkMetal, emissive } from '../../../kit/mats';
import type { Flight } from './data';

export type ReenactEvent = 'launch' | 'ascent' | 'sep' | 'sepHot' | 'bEnd' | 'sEnd' | 'done';

const S = 0.14;
const D2R = Math.PI / 180;
const PAD_TOP = 0.4;
const SEA_R = 300;
const SEA_APEX_X = 8;
/** 바다 곡면(지구가 둥글다는 느낌을 위해 과장) 높이 */
const gY = (x: number, z = 0): number => -(((x - SEA_APEX_X) ** 2 + z * z) / (2 * SEA_R));

const T_LIFT = 2.2;
const T_SEP = 8.4;
const DB = 11.5;
const DS = 15;
const TOPPLE = 2.4;
const SHIP_SEA_X = 28;

function kf(s: number, k: [number, number][]): number {
  if (s <= k[0]![0]) return k[0]![1];
  for (let i = 1; i < k.length; i++) {
    const a = k[i - 1]!;
    const b = k[i]!;
    if (s <= b[0]) {
      const u = (s - a[0]) / (b[0] - a[0] || 1);
      const e = u * u * (3 - 2 * u);
      return a[1] + (b[1] - a[1]) * e;
    }
  }
  return k[k.length - 1]![1];
}

interface Craft {
  pivot: THREE.Group;
  flame: Flame;
  height: number;
}

interface Ring {
  mesh: THREE.Mesh;
  age: number;
}

export class FlightReenactor {
  readonly group = new THREE.Group();
  time = 0;
  playing = false;
  speed = 1;
  onEvent: (e: ReenactEvent) => void = () => {};

  private f!: Flight;
  private stack = new THREE.Group();
  private booster!: Craft;
  private ship!: Craft;
  private arms = new THREE.Group();
  private armL!: THREE.Mesh;
  private armR!: THREE.Mesh;
  private padSmoke: Particles;
  private plume: Particles;
  private boomGlow: Particles;
  private boomSmoke: Particles;
  private splashFx: Particles;
  private trail: Particles;
  private flash: THREE.Sprite;
  private flashLight: THREE.PointLight;
  private engineLight: THREE.PointLight;
  private heat: THREE.Sprite;
  private rings: Ring[] = [];
  private fired = new Set<string>();
  private sepDone = false;
  private flashAge = 9;
  private shipCurve!: THREE.CatmullRomCurve3;
  private boosterCurve!: THREE.CatmullRomCurve3;
  private sApex = 0.45;
  private sFlip = 0.8;
  private boomAt: { b: number; s: number } = { b: -1, s: -1 };
  private armY = 6;
  private tmp = new THREE.Vector3();

  constructor() {
    const g = this.group;
    // 빛
    g.add(new THREE.AmbientLight(0x4c5c92, 1.1));
    const moon = new THREE.DirectionalLight(0xb8c6ff, 2.6);
    moon.position.set(-18, 30, 24);
    const front = new THREE.DirectionalLight(0xffffff, 2.2);
    front.position.set(22, 14, 50);
    g.add(moon, front);
    const flood = new THREE.PointLight(0xffe2b8, 260, 0, 2);
    flood.position.set(-2.5, 6, 7);
    g.add(flood);
    this.engineLight = new THREE.PointLight(0xffa860, 0, 0, 2);
    this.flashLight = new THREE.PointLight(0xffd8a8, 0, 0, 2);
    g.add(this.engineLight, this.flashLight);

    // 하늘(별)과 바다 곡면
    const sky = backdrop('space', { radius: 78 });
    sky.position.set(14, 0, 0);
    g.add(sky);
    const theta = Math.asin(76 / SEA_R);
    const sea = new THREE.Mesh(
      new THREE.SphereGeometry(SEA_R, 96, 28, 0, Math.PI * 2, 0, theta),
      new THREE.MeshStandardMaterial({ color: 0x0b2c58, roughness: 0.3, metalness: 0.35, emissive: 0x04122a, emissiveIntensity: 0.8 })
    );
    sea.position.set(SEA_APEX_X, -SEA_R, 0);
    g.add(sea);
    const limb = new THREE.Mesh(
      new THREE.RingGeometry(70, 84, 96),
      new THREE.MeshBasicMaterial({ color: 0x3f8cff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
    );
    limb.rotation.x = -Math.PI / 2;
    limb.position.set(SEA_APEX_X, gY(SEA_APEX_X + 76) + 0.2, 0);
    limb.userData.noAO = true;
    g.add(limb);

    // 발사장
    const slab = new THREE.Mesh(new THREE.BoxGeometry(18, 0.3, 12), darkMetal({ color: 0x3a3f46, rough: 0.8 }));
    slab.position.set(-3, -0.05, 0);
    g.add(slab);
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, PAD_TOP - 0.1, 24), darkMetal({ color: 0x23272d }));
    mount.position.set(0, 0.1 + (PAD_TOP - 0.1) / 2, 0);
    g.add(mount);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.8, 13, 0.8), darkMetal({ color: 0x4a515b, rough: 0.5 }));
    tower.position.set(-4.2, 6.5, 0);
    g.add(tower);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), emissive(0xff3a3a, 5));
    beacon.position.set(-4.2, 13.2, 0);
    g.add(beacon);
    const armMat = darkMetal({ color: 0x8a929d, rough: 0.4 });
    const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 2.5), armMat);
    carriage.position.set(-3.6, 0, 0);
    this.armL = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.34, 0.3), armMat);
    this.armR = this.armL.clone();
    this.armL.position.set(-1.75, 0, 1.4);
    this.armR.position.set(-1.75, 0, -1.4);
    this.arms.add(carriage, this.armL, this.armR);
    g.add(this.arms);

    // 로켓
    g.add(this.stack);
    const bm = buildRocket('superHeavy', S);
    const sm = buildRocket('ship', S);
    this.booster = this.makeCraft(bm.group, bm.height, 0.5, 3.8, 6);
    this.ship = this.makeCraft(sm.group, sm.height, 0.3, 2.3, 4);

    // 입자·빛
    this.padSmoke = new Particles({ count: 260, rate: 110, life: [2.2, 4.4], size: [0.9, 4.6], velocity: [0, 0.6, 0], spread: 2.6, gravity: 0, drag: 0.7, radius: 1.2, opacity: 0.42, color: 0xb9bec8 });
    this.padSmoke.position.set(0, 0.5, 0);
    this.plume = new Particles({ count: 180, rate: 70, life: [1.4, 2.8], size: [0.5, 2.6], velocity: [0, -1, 0], spread: 0.9, gravity: 0, drag: 0.8, radius: 0.35, opacity: 0.34, color: 0xc9ccd2 });
    this.boomGlow = new Particles({ kind: 'glow', count: 160, rate: 0, life: [0.5, 1.3], size: [0.5, 1.3], velocity: [0, 0, 0], spread: 9, gravity: -2, drag: 1.6, radius: 0.4, opacity: 0.9, color: 0xff9a3a });
    this.boomSmoke = new Particles({ count: 120, rate: 0, life: [2, 4], size: [1, 5], velocity: [0, 0, 0], spread: 4.5, gravity: -0.6, drag: 1.1, radius: 0.6, opacity: 0.5, color: 0x7b7f87 });
    this.splashFx = new Particles({ count: 160, rate: 0, life: [1.2, 2.6], size: [0.5, 2.2], velocity: [0, 5, 0], spread: 3.2, gravity: -7, drag: 0.5, radius: 0.5, opacity: 0.6, color: 0xdbeaff });
    this.trail = new Particles({ kind: 'glow', count: 140, rate: 60, life: [0.6, 1.3], size: [0.3, 0.9], velocity: [0, 0, 0], spread: 0.5, gravity: 0, drag: 1.2, radius: 0.25, opacity: 0.7, color: 0xff7a2a });
    this.trail.emitting = false;
    this.plume.emitting = false;
    this.padSmoke.emitting = false;
    g.add(this.padSmoke, this.plume, this.boomGlow, this.boomSmoke, this.splashFx, this.trail);
    this.flash = glowSprite(0xffc27a, 1, 0.95);
    this.flash.visible = false;
    this.heat = glowSprite(0xff6a2a, 3.4, 0.85);
    this.heat.visible = false;
    g.add(this.flash);
    this.ship.pivot.add(this.heat);
    this.heat.position.set(0, this.ship.height * 0.5, 0);
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1, 48),
        new THREE.MeshBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      g.add(m);
      this.rings.push({ mesh: m, age: 9 });
    }
  }

  private makeCraft(model: THREE.Group, height: number, fr: number, fl: number, diamonds: number): Craft {
    const pivot = new THREE.Group();
    pivot.add(model);
    const flame = new Flame({ length: fl, radius: fr, diamonds });
    flame.throttle = 0;
    pivot.add(flame);
    return { pivot, flame, height };
  }

  /** 회차 데이터 불러오기(처음 상태로) */
  load(f: Flight): void {
    this.f = f;
    this.restart();
  }

  private buildPaths(): void {
    const f = this.f;
    const hB = this.booster.height;
    // 분리 지점(적층 로켓 밑동 위치와 기울기)
    const sp = this.stackAt((T_SEP - T_LIFT) / (T_SEP - T_LIFT));
    const sepBase = sp.pos.clone();
    const shipStart = sepBase.clone().add(new THREE.Vector3(Math.sin(sp.phi), Math.cos(sp.phi), 0).multiplyScalar(hB));

    // 부스터가 돌아오는 길
    const bEndPt = f.bEnd === 'catch' ? new THREE.Vector3(0, PAD_TOP, 0) : new THREE.Vector3(14, gY(14) + 0.2, 0);
    const bPts =
      f.bEnd === 'catch'
        ? [sepBase, [17, 27], [15, 30], [6, 20], [1.6, 10], [0.2, 3.4], bEndPt]
        : [sepBase, [17, 27], [19, 29], [20, 20], [17, 10], [15, 3.6], bEndPt];
    this.boosterCurve = new THREE.CatmullRomCurve3(bPts.map((p) => (p instanceof THREE.Vector3 ? p.clone() : new THREE.Vector3(p[0], p[1], 0))), false, 'centripetal');

    // 우주선이 가는 길(올라갔다가, 착수/포획이면 돌아옴)
    const up: [number, number][] = [[15, 29], [22, 36], [28, 38]];
    let down: [number, number][];
    let end: THREE.Vector3;
    if (f.sEnd === 'catch') {
      down = [[24, 33], [15, 24], [8, 12], [2, 5.6]];
      this.armY = 0.7 + this.ship.height * 0.58;
      end = new THREE.Vector3(0, 0.7, 0);
    } else {
      // 착수 자리는 조작 칸에 가리지 않게 x 28 안쪽(부스터 착수 x 14 와 떨어지게)
      down = [[31, 34], [31, 22], [29.5, 10], [28, 3.6]];
      end = new THREE.Vector3(SHIP_SEA_X, gY(SHIP_SEA_X) + 0.3, 0);
    }
    if (f.bEnd === 'catch') this.armY = PAD_TOP + this.booster.height * 0.78;
    const sPts = [shipStart, ...up.map((p) => new THREE.Vector3(p[0], p[1], 0)), ...down.map((p) => new THREE.Vector3(p[0], p[1], 0)), end];
    this.shipCurve = new THREE.CatmullRomCurve3(sPts, false, 'centripetal');
    // 꼭대기·뒤집기 시작 위치(곡선 매개변수)
    let best = 0;
    let by = -1;
    for (let i = 0; i <= 200; i++) {
      const y = this.shipCurve.getPointAt(i / 200).y;
      if (y > by) {
        by = y;
        best = i / 200;
      }
    }
    this.sApex = best;
    this.sFlip = 0.85;
    for (let i = Math.round(best * 200); i <= 200; i++) {
      if (this.shipCurve.getPointAt(i / 200).y < 11) {
        this.sFlip = i / 200;
        break;
      }
    }
    // 잃는 순간
    this.boomAt.b = f.bEnd === 'explode' ? 0.36 : -1;
    this.boomAt.s = f.sEnd === 'break' ? 0.14 : f.sEnd === 'lost' ? this.sApex * 0.6 : f.sEnd === 'reentry' ? this.sApex + (this.sFlip - this.sApex) * 0.55 : -1;
  }

  /** 적층 로켓 경로: u 0 = 이륙, 1 = 분리 지점 */
  private stackAt(u: number): { pos: THREE.Vector3; phi: number } {
    const e = u * u;
    const fx = (k: number): number => 10 * Math.pow(k, 1.7);
    const fy = (k: number): number => PAD_TOP + 21 * k;
    const dx = fx(e + 0.002) - fx(Math.max(0, e - 0.002));
    const dy = fy(e + 0.002) - fy(Math.max(0, e - 0.002));
    return { pos: new THREE.Vector3(fx(e), fy(e), 0), phi: Math.atan2(dx, dy) };
  }

  restart(): void {
    this.time = 0;
    this.fired.clear();
    this.sepDone = false;
    this.flashAge = 9;
    this.buildPaths();
    const st = this.stack;
    st.position.set(0, PAD_TOP, 0);
    st.rotation.set(0, 0, 0);
    st.attach(this.booster.pivot);
    st.attach(this.ship.pivot);
    this.booster.pivot.position.set(0, 0, 0);
    this.booster.pivot.rotation.set(0, 0, 0);
    this.booster.pivot.visible = true;
    this.ship.pivot.position.set(0, this.booster.height, 0);
    this.ship.pivot.rotation.set(0, 0, 0);
    this.ship.pivot.visible = true;
    this.booster.flame.throttle = 0;
    this.ship.flame.throttle = 0;
    this.heat.visible = false;
    this.flash.visible = false;
    this.flashLight.intensity = 0;
    this.padSmoke.emitting = false;
    this.plume.emitting = false;
    this.trail.emitting = false;
    for (const r of this.rings) {
      r.age = 9;
      r.mesh.visible = false;
    }
    this.armL.position.z = 1.4;
    this.armR.position.z = -1.4;
    this.arms.position.set(0, this.armY, 0);
    this.arms.visible = this.f.bEnd === 'catch' || this.f.sEnd === 'catch';
    this.apply(0, 0);
    this.fired.clear();
  }

  play(): void {
    if (this.time >= this.totalTime()) this.restart();
    this.playing = true;
  }
  pause(): void {
    this.playing = false;
  }

  totalTime(): number {
    return T_SEP + DS + 3;
  }

  private emit(e: ReenactEvent): void {
    if (this.fired.has(e)) return;
    this.fired.add(e);
    this.onEvent(e);
  }

  update(dt: number, t: number): void {
    const step = this.playing ? dt * this.speed : 0;
    if (this.playing) {
      this.time += step;
      this.apply(this.time, step);
      if (this.time >= this.totalTime()) {
        this.playing = false;
        this.emit('done');
      }
    }
    this.booster.flame.update(step, t);
    this.ship.flame.update(step, t);
    for (const p of [this.padSmoke, this.plume, this.boomGlow, this.boomSmoke, this.splashFx, this.trail]) p.update(step);
    // 불꽃 색 빛
    const base = this.booster.pivot.visible ? this.booster.flame.throttle : 0;
    this.booster.pivot.getWorldPosition(this.tmp);
    this.engineLight.position.copy(this.tmp).add(new THREE.Vector3(0, -0.4, 0.6));
    this.engineLight.intensity = base * 900;
    // 터짐 빛·고리
    this.flashAge += step;
    const fa = this.flashAge;
    this.flash.visible = fa < 1.3;
    if (this.flash.visible) {
      this.flash.scale.setScalar(2 + fa * 9);
      (this.flash.material as THREE.SpriteMaterial).opacity = Math.max(0, 0.95 * (1 - fa / 1.3));
    }
    this.flashLight.intensity = Math.max(0, 5000 * (1 - fa / 0.9));
    for (const r of this.rings) {
      r.age += step;
      r.mesh.visible = r.age < 2.2;
      if (r.mesh.visible) {
        r.mesh.scale.setScalar(0.5 + r.age * 3.2);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - r.age / 2.2);
      }
    }
  }

  private boom(p: THREE.Vector3): void {
    for (const e of [this.boomGlow, this.boomSmoke]) {
      e.position.copy(p);
      e.update(0);
    }
    this.boomGlow.burst(120, 1);
    this.boomSmoke.burst(70, 1);
    this.flash.position.copy(p);
    this.flashLight.position.copy(p);
    this.flashAge = 0;
  }

  private splash(p: THREE.Vector3, ringIdx: number): void {
    this.splashFx.position.set(p.x, p.y, p.z);
    this.splashFx.update(0);
    this.splashFx.burst(110, 1);
    const r = this.rings[ringIdx]!;
    r.age = 0;
    r.mesh.position.set(p.x, p.y + 0.06, p.z);
  }

  /** 시각 t 의 모습을 정한다(dt 는 입자·소리용) */
  private apply(t: number, _dt: number): void {
    const f = this.f;
    const st = this.stack;
    const hasSep = f.n !== 1;

    // ── 발사·상승 ──
    if (t < T_LIFT) {
      this.emit('launch');
      st.position.set(0, PAD_TOP, 0);
      st.rotation.z = 0;
      const k = Math.min(1, t / 1.5);
      this.booster.flame.throttle = k;
      this.padSmoke.emitting = t > 0.3;
      this.padSmoke.rate = Math.min(1, t / 1.6);
    } else {
      this.emit('ascent');
    }
    if (!this.sepDone && t >= T_LIFT) {
      const u = (t - T_LIFT) / (T_SEP - T_LIFT);
      const s = this.stackAt(Math.min(u, hasSep ? 1 : 1.25));
      st.position.copy(s.pos);
      st.rotation.z = -s.phi;
      this.booster.flame.throttle = 1;
      const rate = Math.max(0, 1 - (t - T_LIFT) / 5);
      this.padSmoke.rate = rate;
      this.padSmoke.emitting = rate > 0.02;
      this.plume.emitting = rate > 0.02;
      this.plume.rate = rate;
      st.getWorldPosition(this.plume.position);
    }
    if (t >= T_LIFT && t < T_LIFT + 0.5) this.booster.flame.throttle = 1;

    // ── 1차: 분리 없이 조종을 잃고 파괴 ──
    if (!hasSep) {
      this.applyFlight1(t);
      return;
    }

    // ── 핫 스테이징 불빛 ──
    const hot = f.n >= 2;
    if (hot && t > T_SEP - 0.9 && t < T_SEP + 1.2) {
      this.ship.flame.throttle = Math.min(1, (t - (T_SEP - 0.9)) / 0.6);
    }

    // ── 단 분리 ──
    if (t >= T_SEP && !this.sepDone) {
      this.sepDone = true;
      this.group.attach(this.booster.pivot);
      this.group.attach(this.ship.pivot);
      this.emit(hot ? 'sepHot' : 'sep');
      if (hot) {
        this.flash.position.copy(this.ship.pivot.position);
        this.flashAge = 0.4;
        this.flashLight.position.copy(this.ship.pivot.position);
      }
    }
    if (!this.sepDone) return;

    // ── 부스터 ──
    this.applyBooster(t);
    // ── 우주선 ──
    this.applyShip(t);
  }

  private applyFlight1(t: number): void {
    const st = this.stack;
    const TUMBLE = 7.2;
    const BOOM = 9.8;
    if (t >= TUMBLE && t < BOOM) {
      this.emit('bEnd');
      const k = t - TUMBLE;
      st.rotation.x = k * 0.9;
      st.rotation.z = -this.stackAt(1).phi - k * 0.55;
      this.booster.flame.throttle = Math.max(0.35, 1 - k * 0.2);
    }
    if (t >= BOOM && !this.fired.has('boom1')) {
      this.fired.add('boom1');
      this.emit('bEnd');
      this.emit('sEnd');
      st.getWorldPosition(this.tmp);
      this.tmp.y += this.booster.height * 0.5;
      this.boom(this.tmp);
      this.booster.pivot.visible = false;
      this.ship.pivot.visible = false;
      this.booster.flame.throttle = 0;
      this.plume.emitting = false;
    }
  }

  private applyBooster(t: number): void {
    const f = this.f;
    const b = this.booster;
    if (!b.pivot.visible) return;
    const s = Math.min(1, (t - T_SEP) / DB);
    const catching = f.bEnd === 'catch';
    const touch = f.bEnd !== 'explode' && s >= 1;
    this.boosterCurve.getPointAt(Math.min(1, s), this.tmp);
    b.pivot.position.copy(this.tmp);
    const phi = kf(s, [[0, 39], [0.14, 100], [0.26, 150], [0.45, 120], [0.62, 55], [0.8, 14], [0.92, 3], [1, 0]]);
    b.pivot.rotation.set(0, 0, -phi * D2R);
    // 엔진: 분리 직후 → 되돌아가기 연소 → 착륙 연소
    let th = 0;
    if (s < 0.05) th = 1 - s / 0.05;
    else if (s > 0.12 && s < 0.3) th = 0.8;
    else if (s > 0.78 && f.bEnd !== 'explode') th = 0.5 + 0.5 * Math.min(1, (s - 0.78) / 0.15);
    b.flame.throttle = th;

    if (f.bEnd === 'explode' && s >= this.boomAt.b) {
      this.emit('bEnd');
      this.boom(b.pivot.position);
      b.pivot.visible = false;
      b.flame.throttle = 0;
      return;
    }
    if (touch) {
      b.flame.throttle = 0;
      if (catching) {
        this.emit('bEnd');
        const k = Math.min(1, (t - T_SEP - DB) / 0.9);
        this.armL.position.z = 1.4 - k * 0.62;
        this.armR.position.z = -1.4 + k * 0.62;
        if (!this.fired.has('bc')) {
          this.fired.add('bc');
          this.boomGlow.position.set(0, this.armY, 0);
          this.boomGlow.update(0);
          this.boomGlow.burst(40, 0.35);
          this.splash(new THREE.Vector3(0, PAD_TOP, 0), 0);
        }
      } else {
        const k = Math.min(1, (t - T_SEP - DB) / TOPPLE);
        this.emit('bEnd');
        b.pivot.position.y = gY(14) + 0.2 - k * 2.4;
        b.pivot.rotation.z = -k * 70 * D2R;
        if (!this.fired.has('bs')) {
          this.fired.add('bs');
          this.splash(b.pivot.position, 0);
        }
      }
    } else if (catching && s > 0.9) {
      // 포획 직전 팔을 닫기 시작
      const k = Math.max(0, (s - 0.94) / 0.06);
      this.armL.position.z = 1.4 - k * 0.15;
      this.armR.position.z = -1.4 + k * 0.15;
    }
    // 착륙 직전 먼지
    if (s > 0.86 && !touch && f.bEnd !== 'explode') {
      this.padSmoke.emitting = catching;
      this.padSmoke.rate = 0.6;
    } else if (touch && catching) this.padSmoke.emitting = false;
  }

  private applyShip(t: number): void {
    const f = this.f;
    const sh = this.ship;
    if (!sh.pivot.visible) return;
    const s = Math.min(1, (t - T_SEP) / DS);
    this.shipCurve.getPointAt(s, this.tmp);
    sh.pivot.position.copy(this.tmp);
    const ret = f.sEnd === 'splash' || f.sEnd === 'catch' || f.sEnd === 'reentry';
    const sa = this.sApex;
    const sf = this.sFlip;
    const phi = ret
      ? kf(s, [[0, 39], [sa * 0.5, 62], [sa, 86], [Math.max(sa + 0.02, sf - 0.04), 88], [Math.min(0.97, sf + 0.1), 6], [1, 0]])
      : kf(s, [[0, 39], [sa * 0.5, 62], [sa, 86], [1, 86]]);
    sh.pivot.rotation.set(0, 0, -phi * D2R);
    // 엔진: 핫 스테이징 → 끄기 → (돌아올 때) 착륙 연소
    let th = 0;
    if (s < sa * 0.55) th = 1;
    else if (s < sa * 0.7) th = 1 - (s - sa * 0.55) / (sa * 0.15);
    if (ret && s > sf + 0.02) th = 0.5 + 0.5 * Math.min(1, (s - sf) / 0.08);
    sh.flame.throttle = f.sEnd === 'break' || f.sEnd === 'lost' ? (s < this.boomAt.s ? 1 : 0) : th;
    // 재진입 열(내려올 때 달아오름)
    const heating = ret && s > sa + 0.02 && s < sf + 0.04;
    this.heat.visible = heating;
    this.trail.emitting = heating;
    if (heating) {
      const k = Math.min(1, (s - sa) / 0.1);
      (this.heat.material as THREE.SpriteMaterial).opacity = 0.35 + 0.45 * k * (0.8 + 0.2 * Math.sin(t * 30));
      sh.pivot.getWorldPosition(this.trail.position);
    }
    if (f.sEnd === 'break' || f.sEnd === 'lost' || f.sEnd === 'reentry') {
      if (s >= this.boomAt.s) {
        this.emit('sEnd');
        this.boom(sh.pivot.position);
        sh.pivot.visible = false;
        sh.flame.throttle = 0;
        this.heat.visible = false;
        this.trail.emitting = false;
      }
      return;
    }
    if (s >= 1) {
      this.emit('sEnd');
      sh.flame.throttle = 0;
      this.heat.visible = false;
      if (f.sEnd === 'catch') {
        const k = Math.min(1, (t - T_SEP - DS) / 0.9);
        this.armL.position.z = 1.4 - k * 0.62;
        this.armR.position.z = -1.4 + k * 0.62;
        if (!this.fired.has('sc')) {
          this.fired.add('sc');
          this.splash(new THREE.Vector3(0, 0.5, 0), 1);
        }
      } else {
        const k = Math.min(1, (t - T_SEP - DS) / TOPPLE);
        sh.pivot.position.y = gY(SHIP_SEA_X) + 0.3 - k * 1.6;
        sh.pivot.rotation.z = -k * 75 * D2R;
        if (!this.fired.has('ss')) {
          this.fired.add('ss');
          this.splash(sh.pivot.position, 1);
        }
      }
    } else if (f.sEnd === 'catch' && s > 0.9) {
      const k = Math.max(0, (s - 0.94) / 0.06);
      this.armL.position.z = 1.4 - k * 0.15;
      this.armR.position.z = -1.4 + k * 0.15;
    }
  }

  dispose(): void {
    this.group.traverse((o) => {
      if (o instanceof Particles) o.dispose();
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (mat) {
        for (const mm of Array.isArray(mat) ? mat : [mat]) {
          const tex = (mm as THREE.MeshBasicMaterial).map;
          if (tex && !tex.userData.keep) tex.dispose();
          mm.dispose();
        }
      }
    });
    this.group.removeFromParent();
  }
}
