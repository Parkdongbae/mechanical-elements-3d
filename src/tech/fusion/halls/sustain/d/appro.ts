// sustain-appro 「적정 기술」 — 두 마을(햇빛 마을·강가 마을)에 기술을 놓아 본다. 조리기는 해 쪽을 보는 포물면 거울이 초점의 냄비를 데우고,
// 발 펌프는 발판이 번갈아 눌릴 때 낮은 강물이 높은 밭으로 올라온다. 까닭(문화·경제·환경)은 무엇을 골라도 인정한다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { ease, el, photoStand } from '../common';
import { APPRO, X_APPRO as X, fill } from '../data';
import { COL, TAU, type V3, ball, box, cylX, cylY, join, lathe, paint, personG, rodG, tubeG, walkerG } from '../geo';
import { Deck, type Frame, Lab, DEV } from '../kit';

const AX = -0.66;
const BX = 0.66;
/** 마을마다 기술을 놓는 자리 */
const SPOT: V3[] = [
  [AX + 0.04, 0.06, 0.22],
  [BX - 0.1, 0.2, 0.14]
];
/** 강가 마을 사람이 서 있는 자리, 펌프 가운데에서 발이 닿는 곳까지(뒤쪽) */
const STAND: V3 = [BX - 0.5, 0.2, 0.36];
const TREAD = 0.03;
/** 해: 뒤쪽 벽 패널을 가리지 않게 낮고 조금 앞쪽(거울은 이 자리를 향해 기울어 안쪽이 보인다) */
const SUN: V3 = [AX - 0.24, 0.74, 0.42];
/** 거울: 초점 거리와 반지름 */
const FOC = 0.17;
const DR = 0.2;

const houseG = (wall: number, roof: number): THREE.BufferGeometry =>
  join([paint(box(0.3, 0.2, 0.24, 0, 0.1, 0), wall), paint(new THREE.ConeGeometry(0.25, 0.15, 4).rotateY(Math.PI / 4).scale(1, 1, 0.85).translate(0, 0.275, 0), roof), paint(box(0.07, 0.13, 0.01, 0.05, 0.065, 0.122), COL.woodDark), paint(box(0.06, 0.05, 0.01, -0.07, 0.12, 0.122), COL.dark)]);
const potG = (): THREE.BufferGeometry[] => [paint(lathe([[0, -0.035], [0.04, -0.035], [0.05, -0.01], [0.05, 0.03], [0.054, 0.034], [0, 0.036]], 28), COL.black), ...[-1, 1].map((s) => paint(new THREE.TorusGeometry(0.014, 0.004, 8, 16).translate(s * 0.06, 0.01, 0), COL.steel)), paint(ball(0.01, 0, 0.044, 0, 12), COL.wood)];

class ApproLab extends Lab {
  private town = 0;
  private fit = [false, false];
  private why = [-1, -1];
  private put = [-1, -1];
  private sets: THREE.Group[] = [];
  private dish = new THREE.Group();
  private rays: THREE.Mesh;
  private steam: THREE.InstancedMesh;
  private man = new THREE.Group();
  private legs: THREE.Mesh[] = [];
  private arms: THREE.Mesh;
  private pads: THREE.Mesh[] = [];
  private rods: THREE.Mesh[] = [];
  private stream: THREE.Mesh;
  private sprout: THREE.Mesh;
  private fire: THREE.Mesh;
  private sunM: THREE.Mesh;
  private grow = 0;
  private t = 0;
  private card: HTMLElement | null = null;
  private townD: Deck | null = null;
  private tech: Deck | null = null;
  private whyD: Deck | null = null;
  private ask: HTMLElement | null = null;

  constructor(f: Frame) {
    super(f, APPRO, X);
    const M = f.c.M;
    // ── 땅 ──
    f.S(box(1.24, 0.06, 1.4, AX, 0.03, 0), f.c.P.get('sustain:sand', () => new THREE.MeshStandardMaterial({ color: 0xe0bf82, roughness: 0.95 })));
    f.S(box(1.24, 0.03, 1.4, BX, 0.015, 0), M.woodDark);
    f.S(box(0.74, 0.17, 1.4, BX - 0.25, 0.115, 0), M.leaf);
    f.S(box(0.47, 0.03, 1.38, BX + 0.38, 0.042, 0), M.water);
    const soil = f.c.P.get('sustain:soil', () => new THREE.MeshStandardMaterial({ color: COL.soil, roughness: 0.95 }));
    f.S(box(0.6, 0.02, 0.5, BX - 0.26, 0.205, -0.38), soil);
    // ── 마을 ──
    f.solid(houseG(0xf0dcb0, COL.orange), AX + 0.36, 0.06, -0.42);
    f.solid(houseG(0xe8cf9e, COL.red), AX - 0.05, 0.06, -0.5);
    f.solid(personG(0.3, COL.teal), AX + 0.38, 0.06, 0.24).rotation.y = -0.6;
    // 강가 마을 사람: 발 펌프를 놓으면 발판에 올라가 번갈아 밟는다(다리 둘은 따로 움직인다)
    this.man.position.set(...STAND);
    this.man.rotation.y = 0.8;
    f.g.add(this.man);
    const [body, legs] = walkerG(0.3, COL.plum);
    f.solid(body, 0, 0, 0, this.man);
    this.legs = legs.map((g) => f.solid(g, 0, 0, 0, this.man));
    this.arms = f.solid(join([-1, 1].map((s) => paint(rodG([s * 0.036, 0.2, 0.0], [s * 0.05, 0.252, 0.078], 0.011, 10), COL.plum))), 0, 0, 0, this.man);
    // 멀리 떨어진 땔감
    f.solid(join([...[0, 1, 2].map((i) => paint(cylX(0.02, 0.16, 0, 0.02, i * 0.04 - 0.04, 12), COL.wood)), ...[0, 1].map((i) => paint(cylX(0.02, 0.16, 0, 0.055, i * 0.04 - 0.02, 12), COL.woodLight))]), AX - 0.5, 0.06, -0.58);
    this.sunM = new THREE.Mesh(ball(0.085, 0, 0, 0, 26), f.c.P.get('sustain:sun', () => new THREE.MeshBasicMaterial({ color: 0xffc63a, toneMapped: false })));
    this.sunM.position.set(...SUN);
    f.g.add(this.sunM);
    f.S(rodG([SUN[0], 0.06, SUN[2] - 0.1], [SUN[0], SUN[1] - 0.06, SUN[2] - 0.02], 0.006, 8), M.steel);
    // ── 기술 넷(놓은 마을로 옮겨 다닌다) ──
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      g.visible = false;
      f.g.add(g);
      this.sets.push(g);
    }
    // 0 햇빛 조리기: 거울의 축이 해를 향하고, 냄비는 초점에
    const c0 = this.sets[0]!;
    const hub: V3 = [0, 0.12, 0];
    this.dish.position.set(...hub);
    const dir = new THREE.Vector3(SUN[0] - SPOT[0]![0], SUN[1] - SPOT[0]![1] - hub[1], SUN[2] - SPOT[0]![2]).normalize();
    this.dish.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    c0.add(this.dish);
    const para = new THREE.LatheGeometry(Array.from({ length: 13 }, (_, i) => new THREE.Vector2(Math.max(0.0001, (DR * i) / 12), ((DR * i) / 12) ** 2 / (4 * FOC))), 44);
    this.dish.add(new THREE.Mesh(para, f.c.P.get('sustain:mirror', () => new THREE.MeshStandardMaterial({ color: 0xdfe8ee, metalness: 0.65, roughness: 0.22, side: THREE.DoubleSide }))));
    f.solid(paint(new THREE.TorusGeometry(DR, 0.006, 8, 48).rotateX(Math.PI / 2), COL.steel), 0, (DR * DR) / (4 * FOC), 0, this.dish);
    const focus = new THREE.Vector3(0, FOC, 0).applyQuaternion(this.dish.quaternion).add(new THREE.Vector3(...hub));
    f.solid(join(potG()), focus.x, focus.y, focus.z, c0);
    // 받침대: 거울을 받치는 다리와 냄비를 거는 팔(거울 옆으로 돌아 올라감)
    const pz = focus.z + 0.23;
    f.solid(
      join([
        ...[0, 1, 2].map((i) => paint(rodG([0, 0.11, 0], [0.13 * Math.cos((i / 3) * TAU + 0.5), 0, 0.13 * Math.sin((i / 3) * TAU + 0.5)], 0.008, 8), COL.dark)),
        paint(rodG([focus.x, 0, pz], [focus.x, focus.y + 0.01, pz], 0.007, 8), COL.steel),
        paint(rodG([focus.x, focus.y + 0.01, pz], [focus.x, focus.y + 0.01, focus.z + 0.05], 0.006, 8), COL.steel)
      ]),
      0,
      0,
      0,
      c0
    );
    // 햇살: 축과 나란히 들어와 거울에 닿고, 초점으로 모인다
    const rays: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      const p: V3 = [0.17 * Math.cos(a), 0.17 ** 2 / (4 * FOC) + 0.002, 0.17 * Math.sin(a)];
      rays.push(rodG([p[0], 0.54, p[2]], p, 0.0028, 6), rodG(p, [p[0] * 0.24, FOC + (p[1] - FOC) * 0.24, p[2] * 0.24], 0.0028, 6));
    }
    this.rays = new THREE.Mesh(join(rays.map((g) => g.toNonIndexed())), f.c.P.get('sustain:ray', () => new THREE.MeshBasicMaterial({ color: 0xffb62e, transparent: true, opacity: 0.9 })));
    this.dish.add(this.rays);
    this.steam = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 12, 8), f.c.P.get('sustain:steam', () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false })), 5);
    this.steam.position.copy(focus);
    this.steam.frustumCulled = false;
    c0.add(this.steam);
    // 1 발로 밟는 펌프: 통 둘 위 발판 둘
    const c1 = this.sets[1]!;
    const base = [paint(box(0.3, 0.025, 0.34, 0, 0.0125, 0), COL.woodDark), ...[-1, 1].map((s) => paint(cylY(0.032, 0.11, s * 0.055, 0.08, -0.08, 22), COL.steel)), paint(box(0.2, 0.03, 0.05, 0, 0.04, -0.08), COL.dark)];
    for (const s of [-1, 1]) base.push(paint(rodG([s * 0.13, 0.02, 0.05], [s * 0.13, 0.42, 0.05], 0.009, 8), COL.wood));
    base.push(paint(rodG([-0.13, 0.42, 0.05], [0.13, 0.42, 0.05], 0.009, 8), COL.wood), paint(cylX(0.009, 0.24, 0, 0.16, 0.15, 12), COL.steel), ...[-1, 1].map((s) => paint(box(0.012, 0.16, 0.03, s * 0.115, 0.085, 0.15), COL.wood)));
    f.solid(join(base), 0, 0, 0, c1);
    this.pads = [-1, 1].map((s) => f.solid(paint(box(0.06, 0.014, 0.34, 0, 0, -0.15), COL.woodLight), s * 0.055, 0.16, 0.15, c1));
    this.rods = [-1, 1].map((s) => f.solid(paint(cylY(0.007, 0.1, 0, 0, 0, 12), COL.dark), s * 0.055, 0.15, -0.08, c1));
    // 빨아올리는 관(강물 속까지)과 내보내는 관(밭)
    f.solid(join([paint(tubeG([[0.08, 0.04, -0.08], [0.3, 0.05, -0.08], [0.42, 0.0, -0.08], [0.46, -0.15, -0.08]], 0.014, 40, 10), COL.steel), paint(tubeG([[-0.08, 0.04, -0.08], [-0.16, 0.06, -0.12], [-0.17, 0.07, -0.24]], 0.014, 30, 10), COL.steel)]), 0, 0, 0, c1);
    this.stream = new THREE.Mesh(tubeG([[-0.17, 0.066, -0.24], [-0.172, 0.055, -0.29], [-0.173, 0.012, -0.32]], 0.009, 20, 8), M.water);
    c1.add(this.stream);
    // 2 전기 펌프: 전선 두 가닥이 전봇대로
    f.solid(
      join([
        paint(box(0.22, 0.03, 0.18, 0, 0.015, 0), COL.dark),
        paint(cylX(0.065, 0.17, 0, 0.1, 0, 26), COL.blue),
        ...[-2, -1, 0, 1, 2].map((i) => paint(cylX(0.07, 0.008, i * 0.03, 0.1, 0, 26), COL.navy)),
        paint(cylX(0.05, 0.06, 0.11, 0.09, 0, 24), COL.steel),
        // 빨아들이는 관(강물 속까지)과 내보내는 관(밭)
        paint(tubeG([[0.13, 0.09, 0], [0.3, 0.08, 0], [0.42, 0.0, 0], [0.46, -0.15, 0]], 0.014, 40, 10), COL.steel),
        paint(tubeG([[0.115, 0.12, -0.03], [0.1, 0.09, -0.13], [-0.02, 0.05, -0.2], [-0.17, 0.05, -0.27]], 0.014, 40, 10), COL.steel),
        paint(cylY(0.014, 0.4, -0.18, 0.2, -0.12, 10), COL.woodDark),
        paint(box(0.1, 0.014, 0.014, -0.18, 0.38, -0.12), COL.woodDark),
        ...[-1, 1].map((s) => paint(tubeG([[-0.18 + s * 0.035, 0.375, -0.12], [-0.15 + s * 0.03, 0.25, -0.08], [-0.05 + s * 0.012, 0.18, -0.02], [-0.03 + s * 0.012, 0.16, 0]], 0.004, 30, 6), s > 0 ? COL.red : COL.black)),
        paint(ball(0.016, 0, 0.18, 0.02, 12), 0x55504a)
      ]),
      0,
      0,
      0,
      this.sets[2]!
    );
    // 3 화덕
    const c3 = this.sets[3]!;
    f.solid(join([paint(lathe([[0, 0], [0.13, 0], [0.12, 0.13], [0.06, 0.15], [0, 0.15]], 30), 0xb9754a), paint(new THREE.SphereGeometry(0.06, 18, 12).scale(1, 0.9, 0.4).translate(0, 0.055, 0.115), COL.black), ...[-1, 0, 1].map((s) => paint(rodG([s * 0.02, 0.02, 0.09], [s * 0.045, 0.02, 0.24], 0.012, 10), COL.wood)), ...potG().map((g) => g.translate(0, 0.185, 0))]), 0, 0, 0, c3);
    this.fire = new THREE.Mesh(join([paint(new THREE.ConeGeometry(0.03, 0.07, 14).translate(0, 0.05, 0.138), COL.orange), paint(new THREE.ConeGeometry(0.016, 0.045, 12).translate(0.012, 0.04, 0.152), COL.gold)]), M.vc);
    c3.add(this.fire);
    // 밭의 싹(물이 오르면 자란다)
    this.sprout = f.solid(join(Array.from({ length: 15 }, (_, i) => paint(new THREE.SphereGeometry(0.026, 10, 8).scale(0.7, 1.2, 0.7).translate(((i % 5) - 2) * 0.11, 0.02, (Math.floor(i / 3 / 1.7) - 1) * 0.15), i % 2 ? COL.leaf : 0x8fc25a))), BX - 0.26, 0.215, -0.38);
    const B = X.labels;
    f.label(X.towns[0]!.name, AX, 0.04, 0.72);
    f.label(X.towns[1]!.name, BX, 0.04, 0.72);
    f.label(B.sun, SUN[0], SUN[1] + 0.13, SUN[2]);
    f.label(B.river, BX + 0.38, 0.1, 0.55);
    f.label(B.field, BX - 0.26, 0.33, -0.58);
    photoStand(f.c, f.slot, 0, { lx: -2.0, lz: -0.5, y: 1.4, width: 1.1, index: 1 });
    photoStand(f.c, f.slot, 0, { lx: 2.0, lz: -0.5, y: 1.4, width: 1.1, index: 0 });
    DEV.report[APPRO.id] = () => ({ 마을: this.town, 놓음: this.put, 맞음: this.fit.map(Number), 까닭: this.why, 발판: this.pads.map((p) => p.rotation.x), 막대: this.rods.map((p) => p.position.y), err: Math.max(...this.pads.map((p, i) => Math.abs(p.position.y + Math.sin(p.rotation.x) * 0.23 - 0.007 - (this.rods[i]!.position.y + 0.05)))) });
    this.reset();
    this.mount({ dist: 2.75, h: 1.2, look: 0.48, notes: [X.note, 'simple'] });
  }
  protected build(p: ExpPanel): void {
    this.townD = new Deck(p.body, 'town', 2, this.act((i: number) => this.toTown(i)), 'two');
    this.card = el('p', 'ssn-tip');
    p.body.appendChild(this.card);
    this.tech = new Deck(p.body, 'tech', 4, this.act((i: number) => this.pick(i)), 'two');
    this.ask = el('p', 'ssn-sec', X.ask);
    p.body.appendChild(this.ask);
    this.whyD = new Deck(p.body, 'why', 3, this.act((i: number) => this.reason(i)));
  }
  protected closed(): void {
    this.townD = this.tech = this.whyD = null;
    this.card = this.ask = null;
  }
  protected reset(): void {
    this.town = 0;
    this.fit = [false, false];
    this.why = [-1, -1];
    // 닫혀 있을 때는 두 마을에 맞는 기술이 놓여 돌아간다
    this.put = this.open ? [-1, -1] : [0, 1];
    this.grow = 0;
    this.paint();
  }
  private paint(): void {
    const t = this.town;
    const q = X.towns[t]!;
    X.towns.forEach((w, i) => this.townD?.set(i, { text: w.name, cls: i === t ? 'sel' : this.why[i]! >= 0 ? 'good' : '', blink: this.easy && this.why[t]! >= 0 && this.why[i]! < 0 }));
    if (this.card) this.card.textContent = this.easy ? `${q.text} ${q.hint}` : q.text;
    X.techs.forEach((w, i) => this.tech?.set(i, { text: w, cls: this.put[t] === i ? (this.fit[t] ? 'good' : 'sel') : '' }));
    if (this.ask) this.ask.style.display = this.fit[t] ? '' : 'none';
    this.whyD?.show(this.fit[t]!);
    X.whys.forEach((w, i) => this.whyD?.set(i, { text: w, cls: this.why[t] === i ? 'sel' : '' }));
  }
  private toTown(i: number): void {
    this.town = i;
    this.res?.set('', '');
    this.paint();
  }
  private pick(i: number): void {
    const t = this.town;
    const o = 1 - t;
    // 모형은 하나뿐이라 한 마을에만 놓인다. 다른 마을에서 이미 맞힌 기술이면 그대로 두고(풀어 둔 것이 지워지지 않게) 까닭만 알려 준다
    const held = this.put[o] === i && this.fit[o]!;
    if (this.put[o] === i && !held) this.put[o] = -1;
    this.put[t] = held ? -1 : i;
    const bad = X.bad[t]![i]!;
    this.fit[t] = !bad;
    if (bad) this.why[t] = -1;
    this.res?.set(bad ? 'bad' : 'info', bad || X.fits[t]!);
    this.paint();
  }
  private reason(i: number): void {
    const t = this.town;
    if (!this.fit[t]) return;
    this.why[t] = i;
    const say = X.whySay[i]!;
    if (this.why.every((v) => v >= 0)) this.res?.set('ok', fill(X.ok, { 말: say }));
    else this.res?.set('info', fill(X.whyDone, { 말: say, 다음: fill(X.nextTown, { 마을: X.towns[1 - t]!.name }) }));
    this.paint();
  }
  protected demoSteps(): [number, () => void][] {
    return [
      [1, () => this.pick(3)],
      [5, () => this.pick(0)],
      [9, () => this.reason(2)],
      [12, () => this.toTown(1)],
      [13.2, () => this.pick(2)],
      [17.5, () => this.pick(1)],
      [21.5, () => this.reason(1)]
    ];
  }
  tick(dt: number): void {
    this.t += dt;
    const t = this.t;
    this.sets.forEach((g, i) => {
      const w = this.put.indexOf(i);
      g.visible = w >= 0;
      if (w >= 0) g.position.set(...SPOT[w]!);
    });
    // 조리기는 햇빛 마을에서만 햇살을 모은다
    const cook = this.put[0] === 0;
    this.rays.visible = cook;
    this.sunM.scale.setScalar(1 + 0.05 * Math.sin(t * 2));
    this.steam.visible = cook;
    const m4 = new THREE.Matrix4();
    if (cook) {
      for (let i = 0; i < 5; i++) {
        const u = (t * 0.45 + i / 5) % 1;
        const s = 0.4 + u;
        this.steam.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(0.02 * Math.sin(t * 2 + i * 2), 0.06 + u * 0.18, 0));
      }
      this.steam.instanceMatrix.needsUpdate = true;
    }
    this.fire.scale.set(1, 0.85 + 0.2 * Math.sin(t * 11), 1);
    // 발판: 한쪽이 내려가면 다른 쪽이 올라온다. 막대는 발판에 매달려 함께 오르내린다
    const pump = this.put[1] === 1;
    const a = pump && this.arms.visible ? Math.sin(t * 2.6) * 0.17 : 0;
    this.pads.forEach((p, i) => {
      p.rotation.x = i ? -a : a;
      this.rods[i]!.position.y = p.position.y + Math.sin(p.rotation.x) * 0.23 - 0.007 - 0.05;
    });
    // 밟는 사람: 발은 발판 윗면을 따라 오르내리고, 손은 가로대를 잡는다
    const to: V3 = pump ? [SPOT[1]![0], SPOT[1]![1] + 0.167, SPOT[1]![2] - TREAD] : STAND;
    this.man.position.set(ease(this.man.position.x, to[0], dt, 5), ease(this.man.position.y, to[1], dt, 5), ease(this.man.position.z, to[2], dt, 5));
    this.man.rotation.y = ease(this.man.rotation.y, pump ? 0 : 0.8, dt, 5);
    const on = pump && Math.abs(this.man.position.x - to[0]) < 0.02;
    this.arms.visible = on;
    this.legs.forEach((l, i) => l.position.set(on ? (i ? 0.018 : -0.018) : 0, on ? Math.sin(this.pads[i]!.rotation.x) * (0.15 + TREAD) : 0, 0));
    this.stream.visible = on;
    this.grow = ease(this.grow, on ? 1 : 0, dt, 0.7);
    const s = 0.6 + this.grow * 0.75;
    this.sprout.scale.set(1, s, 1);
  }
}

export const buildAppro = (f: Frame): Lab => new ApproLab(f);
