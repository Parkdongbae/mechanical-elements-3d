// 「하루 전기 맞추기」 마을 미니어처(4.8 m 네모 받침 위): 집·지붕 태양광·파워월, 태양광 발전소, 메가팩 줄,
// 해·달, 전기 흐름 점(전지판 → 배터리 → 집), 정전·버림 표시. 글자 없음.
import * as THREE from 'three';
import { darkMetal, emissive } from '../../kit/mats';
import { FlowDots, Particles, glowSprite } from '../../kit/fx';
import { mergeStatic } from '../../kit/merge';
import { makeHouse, makeMats, makeMegapack, makeSolarField, makeTree, polyline, type Mats, type Megapack } from './parts';
import { SIM, simulate, sampleAt, type DayResult, type Sample } from './sim';

export const Y0 = 0.1;
/** 받침 반 너비 */
export const TABLE_HALF = 2.4;

const PACK_SLOTS: [number, number, number][] = [
  [0.31, 1.3, 0],
  [-0.31, 1.3, 0],
  [0.31, 1.9, Math.PI],
  [-0.31, 1.9, Math.PI],
  [0.93, 1.3, 0],
  [-0.93, 1.3, 0],
  [0.93, 1.9, Math.PI],
  [-0.93, 1.9, Math.PI]
];

interface PackView {
  mp: Megapack;
  root: THREE.Group;
  ghost: THREE.LineSegments;
  vis: number;
}

export class DayTable {
  readonly object = new THREE.Group();
  packs = 3;
  /** 시작(6시)부터 지난 시간 0~24 */
  t = 0;
  playing = true;
  /** 초당 흐르는 시간(시간/초) */
  speed = 0.72;
  result: DayResult;
  private m: Mats;
  private sun: THREE.Mesh;
  private sunGlow: THREE.Sprite;
  private sunLight: THREE.PointLight;
  private moon: THREE.Mesh;
  private moonGlow: THREE.Sprite;
  private moonLight: THREE.PointLight;
  private packViews: PackView[] = [];
  private hubLamp: THREE.Mesh;
  private hubMat: THREE.MeshStandardMaterial;
  private hubGlow: THREE.Sprite;
  private blackout: THREE.Sprite;
  private fieldDots: FlowDots;
  private townDots: FlowDots[];
  private chargeDots: FlowDots[];
  private sparks: Particles;
  private winK = 0;
  private dayK = 0;
  private cur: Sample;
  private nightCol = new THREE.Color(0x16241c);
  private dayCol = new THREE.Color(0x3d7249);

  constructor(_quality: 'high' | 'low') {
    const g = this.object;
    const m = (this.m = makeMats());
    this.result = simulate(this.packs);
    this.cur = this.result.samples[0]!;

    // ───── 고정 풍경(재질별로 합쳐 그리기 호출을 줄인다) ─────
    const fixed = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(TABLE_HALF * 2 - 0.06, Y0, TABLE_HALF * 2 - 0.06), m.ground);
    base.position.y = Y0 / 2;
    fixed.add(base);
    const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material): void => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      b.position.set(x, y, z);
      fixed.add(b);
    };
    addBox(1.95, 0.012, 1.95, 1.4, Y0 + 0.006, -1.3, m.pad); // 발전소 터
    addBox(2.5, 0.012, 1.25, 0, Y0 + 0.006, 1.6, m.pad); // 배터리 터
    addBox(0.34, 0.012, 0.3, 0, Y0 + 0.006, 0.35, m.pad);
    addBox(2.1, 0.008, 0.26, -1.25, Y0 + 0.004, -0.25, m.road); // 앞 길
    addBox(2.1, 0.008, 0.26, -1.25, Y0 + 0.004, -1.22, m.road); // 뒷 길
    // 집 6채
    const walls = [m.wallA, m.wallB, m.wallC];
    let wi = 0;
    for (const z of [-0.75, -1.75]) {
      for (const x of [-1.95, -1.25, -0.55]) {
        const h = makeHouse(m, walls[wi++ % 3]!);
        h.position.set(x, Y0, z);
        fixed.add(h);
      }
    }
    // 나무
    for (const [x, z, s] of [
      [-2.15, -2.2, 1],
      [-1.5, -2.25, 0.9],
      [-0.8, -2.2, 1.1],
      [-0.35, -0.35, 0.8],
      [-2.2, 0.35, 1.1],
      [-1.6, 0.8, 0.9],
      [-2.05, 1.5, 1],
      [2.15, 0.35, 1],
      [2.1, 1.2, 0.85]
    ] as const) {
      const t = makeTree(m, s);
      t.position.set(x, Y0, z);
      fixed.add(t);
    }
    // 발전소: 전지판 3열 × 4줄
    const field = makeSolarField(m, 3, 4, 0.62, 0.5);
    field.group.position.set(1.4, Y0, -1.3);
    fixed.add(field.group);
    // 변전함(허브)
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.2), darkMetal({ color: 0x2d333b }));
    hub.position.set(0, Y0 + 0.08, 0.35);
    fixed.add(hub);
    const hubTop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.22), m.frame);
    hubTop.position.set(0, Y0 + 0.17, 0.35);
    fixed.add(hubTop);
    // 전선 길(어두운 홈)
    const wire = darkMetal({ color: 0x15181d });
    const wireSeg = (ax: number, az: number, bx: number, bz: number): void => {
      const len = Math.hypot(bx - ax, bz - az);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.012, len + 0.028), wire);
      b.position.set((ax + bx) / 2, Y0 + 0.016, (az + bz) / 2);
      b.rotation.y = Math.atan2(bx - ax, bz - az);
      fixed.add(b);
    };
    wireSeg(1.4, -0.4, 1.4, 0.35);
    wireSeg(1.4, 0.35, 0.14, 0.35);
    wireSeg(-0.14, 0.35, -0.14, -1.22);
    wireSeg(-0.14, -0.25, -2.2, -0.25);
    wireSeg(-0.14, -1.22, -2.2, -1.22);
    wireSeg(0, 0.48, 0, 1.6);
    wireSeg(-1.15, 1.6, 1.15, 1.6);
    mergeStatic(fixed, [field.group.children[1]!]);
    g.add(fixed);

    // 허브 위 상태 램프
    this.hubMat = emissive(0x3fe07a, 4);
    this.hubLamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), this.hubMat);
    this.hubLamp.position.set(0, Y0 + 0.21, 0.35);
    g.add(this.hubLamp);
    this.hubGlow = glowSprite(0x3fe07a, 0.5, 0.6);
    this.hubGlow.position.copy(this.hubLamp.position);
    g.add(this.hubGlow);

    // ───── 메가팩 슬롯 8개 ─────
    for (const [x, z, ry] of PACK_SLOTS) {
      const root = new THREE.Group();
      root.position.set(x, Y0, z);
      root.rotation.y = ry;
      const mp = makeMegapack(m, 1);
      mp.group.position.y = 0.012;
      root.add(mp.group);
      const ghost = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(0.46, 0.2, 0.22)),
        new THREE.LineBasicMaterial({ color: 0x3fcf6a, transparent: true, opacity: 0.4 })
      );
      ghost.position.set(x, Y0 + 0.11, z);
      ghost.rotation.y = ry;
      g.add(ghost);
      g.add(root);
      root.scale.setScalar(0.001);
      this.packViews.push({ mp, root, ghost, vis: 0 });
    }

    // ───── 해와 달 ─────
    this.sun = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff1b8 }));
    this.sunGlow = glowSprite(0xffc95a, 1.3, 0.6);
    this.sunLight = new THREE.PointLight(0xfff0d0, 0, 0, 2);
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), new THREE.MeshBasicMaterial({ color: 0xdfe8ff }));
    this.moonGlow = glowSprite(0x9bbcff, 1.0, 0.5);
    this.moonLight = new THREE.PointLight(0x8fb4ff, 0, 0, 2);
    g.add(this.sun, this.sunGlow, this.sunLight, this.moon, this.moonGlow, this.moonLight);

    // ───── 전기 흐름 점 ─────
    const y = Y0 + 0.045;
    const dot = (pts: [number, number, number][], color: number, count: number): FlowDots => {
      const d = new FlowDots(polyline(pts), { count, color, size: 0.07, speed: 0.9 });
      g.add(d);
      return d;
    };
    this.fieldDots = dot(
      [
        [1.4, y, -0.4],
        [1.4, y, 0.35],
        [0.14, y, 0.35]
      ],
      0xffd34a,
      16
    );
    this.townDots = [
      dot(
        [
          [-0.14, y, 0.35],
          [-0.14, y, -0.25],
          [-2.2, y, -0.25]
        ],
        0xfff0a0,
        22
      ),
      dot(
        [
          [-0.14, y, -0.25],
          [-0.14, y, -1.22],
          [-2.2, y, -1.22]
        ],
        0xfff0a0,
        22
      )
    ];
    this.chargeDots = [
      dot(
        [
          [0, y, 0.48],
          [0, y, 1.6],
          [-1.15, y, 1.6]
        ],
        0x7dffa0,
        18
      ),
      dot(
        [
          [0, y, 0.48],
          [0, y, 1.6],
          [1.15, y, 1.6]
        ],
        0x7dffa0,
        18
      )
    ];

    // 버리는 전기: 발전소 위로 흩어지는 불티
    this.sparks = new Particles({ kind: 'glow', color: 0xff9a3a, count: 60, rate: 26, life: [0.6, 1.2], size: [0.09, 0.01], velocity: [0, 0.7, 0], spread: 0.25, gravity: -0.2, drag: 0.5, radius: 0.5 });
    this.sparks.position.set(1.4, Y0 + 0.5, -1.3);
    this.sparks.emitting = false;
    g.add(this.sparks);

    // 정전 표시(마을 위 붉은 빛)
    this.blackout = glowSprite(0xff3b3b, 1.5, 0);
    this.blackout.position.set(-1.25, Y0 + 0.5, -1.25);
    g.add(this.blackout);

    this.applyState(this.cur, 0);
  }

  setPacks(n: number): void {
    this.packs = Math.max(0, Math.min(SIM.maxPacks, Math.round(n)));
    this.result = simulate(this.packs);
  }

  restart(): void {
    this.t = 0;
  }

  /** 시계(0~24 시간 중 하루 시각) */
  get clock(): number {
    return (SIM.startHour + this.t) % 24;
  }

  current(): Sample {
    return this.cur;
  }

  tick(dt: number, time: number): void {
    if (this.playing) {
      this.t += dt * this.speed;
      if (this.t >= 24) this.t -= 24;
    }
    this.cur = sampleAt(this.result, this.t);
    this.applyState(this.cur, dt, time);
  }

  private applyState(s: Sample, dt: number, time = 0): void {
    const clock = s.hour;
    const day = clock >= 6 && clock <= 18;
    // 해·달 자리
    const phiS = Math.PI * (clock - 6) / 12;
    const phiM = Math.PI * (((clock - 18 + 24) % 24)) / 12;
    const sunUp = day ? Math.sin(phiS) : 0;
    this.sun.visible = this.sunGlow.visible = day && sunUp > 0.02;
    this.sun.position.set(2.9 * Math.cos(phiS), 0.25 + 2.75 * Math.sin(Math.max(0, phiS)), -0.4);
    this.sunGlow.position.copy(this.sun.position);
    this.sunLight.position.copy(this.sun.position);
    this.sunLight.intensity = 55 * Math.pow(sunUp, 0.7);
    (this.sunGlow.material as THREE.SpriteMaterial).opacity = 0.25 + 0.35 * sunUp;
    const night = !day;
    const mUp = night ? Math.sin(phiM) : 0;
    this.moon.visible = this.moonGlow.visible = night && mUp > 0.02;
    this.moon.position.set(2.9 * Math.cos(phiM), 0.25 + 2.4 * Math.sin(Math.max(0, phiM)), -0.4);
    this.moonGlow.position.copy(this.moon.position);
    this.moonLight.position.copy(this.moon.position);
    this.moonLight.intensity = 14 * mUp;

    // 땅 빛깔(낮 밝은 초록 ↔ 밤 어두운 초록)
    const k = THREE.MathUtils.lerp(this.dayK, Math.min(1, sunUp * 1.5), Math.min(1, dt * 6 + (dt === 0 ? 1 : 0)));
    this.dayK = k;
    this.m.ground.color.lerpColors(this.nightCol, this.dayCol, k);

    // 창문: 전기를 받으면 켜지고, 정전이면 꺼진다(낮에는 은은하게)
    const powered = s.short < 0.01;
    const winTarget = powered ? (day ? 0.5 + 2.2 * (1 - sunUp) : 3.4) : 0;
    this.winK += (winTarget - this.winK) * Math.min(1, dt * 8 + (dt === 0 ? 1 : 0));
    this.m.window.emissiveIntensity = this.winK;
    (this.blackout.material as THREE.SpriteMaterial).opacity = powered ? 0 : 0.35 + 0.25 * (0.5 + 0.5 * Math.sin(time * 6));

    // 흐름 점
    const gen = s.gen;
    const fieldOn = gen > 0.05;
    this.fieldDots.visible = fieldOn;
    this.fieldDots.speed = 0.5 + 1.4 * (gen / SIM.peak);
    this.fieldDots.update(dt);
    const servedK = Math.min(1, s.served / 4.5);
    const showTown = s.served > 0.05;
    for (const d of this.townDots) {
      d.visible = showTown;
      d.speed = 0.4 + 1.2 * servedK;
      d.update(dt);
    }
    const bat = s.charge > 0.03 || s.discharge > 0.03;
    for (const d of this.chargeDots) {
      d.visible = bat && this.packs > 0;
      d.speed = (s.charge > s.discharge ? 1 : -1) * (0.4 + 1.0 * Math.min(1, Math.max(s.charge, s.discharge) / (SIM.packMW * Math.max(1, this.packs))));
      d.update(dt);
    }

    // 허브 램프 색
    let lamp = 0x3fe07a;
    if (s.short > 0.01) lamp = 0xff3b3b;
    else if (s.waste > 0.05) lamp = 0xff9a3a;
    else if (s.discharge > 0.03) lamp = 0x5fd7ff;
    else if (s.charge > 0.03) lamp = 0x7dffa0;
    this.hubMat.emissive.setHex(lamp);
    (this.hubGlow.material as THREE.SpriteMaterial).color.setHex(lamp);
    this.hubGlow.scale.setScalar(0.45 + 0.1 * Math.sin(time * 5));

    // 불티(버림)
    this.sparks.emitting = s.waste > 0.05;
    this.sparks.rate = Math.min(1, s.waste / 3);
    this.sparks.update(dt);

    // 메가팩: 개수만큼 나타나고, 저장량만큼 눈금이 찬다
    const soc = this.result.cap > 0 ? s.soc / this.result.cap : 0;
    this.packViews.forEach((pv, i) => {
      const want = i < this.packs ? 1 : 0;
      pv.vis += (want - pv.vis) * Math.min(1, dt * 9 + (dt === 0 ? 1 : 0));
      const sc = Math.max(0.001, pv.vis);
      pv.root.scale.setScalar(sc);
      pv.root.visible = pv.vis > 0.02;
      pv.ghost.visible = pv.vis < 0.5;
      pv.mp.bar.scale.x = Math.max(0.0001, 0.46 * 0.8 * soc);
      pv.mp.barMat.emissive.setHex(soc < 0.15 ? 0xff7a3a : soc < 0.45 ? 0xf5d63d : 0x3fe07a);
    });
  }

  dispose(): void {
    // kit.root 아래 자원은 키트가 치운다
  }
}
