// ★ 전용 장면 — 앞을 잘라 안을 보이는 쇠 부리는 노, 왼쪽 풀무, 오른쪽 숯 통과 앞 오른쪽 모루, 앞 왼쪽 광석 볶는 자리.
// 노 안: 아래부터 숯·광석 층이 쌓이고, 숯이 타고 광석이 바뀐 만큼 내려앉는다. 쇳덩이는 바람이 들어오는 높이 아래에서 알갱이가 엉겨 자란다(녹아 흐르지 않는다).
// 쇠찌꺼기만 녹아 바닥에 고이고, 구멍을 열면 도랑을 따라 낮은 데로 흐른다.

import * as THREE from 'three';
import { type Ctx, D_COLOR, canvasTex, clamp01, ease, lerp, rng, tagSheet } from '../common';
import { X_GAME as X } from '../data';
import { Flame, Flow, Glow } from '../fx';
import type { Moves } from '../kit';
import { COL, box, cylY, hammer, join, lathe, lumps, paint, plate, rock, rodG, type V3 } from '../shape';
import { FURN, bellowsGeo, furnaceGeo, innerAt, pistonGeo } from '../d/furnace';
import { ANVIL_Y, anvilGeo, strike, type Hammering } from '../d/tools';
import { BASE, type Smelt } from './sim';

export const ORIGIN = new THREE.Vector3(0, 0, 90);
/** 노 높이(장면) */
export const H = 1.7;
const FLOOR = FURN.floor * H;
const BLOW = FURN.blow * H;
/** 숯 한 바구니·광석 한 바구니가 쌓이는 두께 */
const TC = 0.145;
const TO = 0.105;
const BX0 = -1.75;
const BX1 = -1.12;
const HB = 0.44;
const COALBIN = new THREE.Vector3(1.1, 0, -0.55);
const ROAST = new THREE.Vector3(-0.92, 0, 0.98);
const ANVIL = new THREE.Vector3(0.98, 0, 1.12);
const AS = 1.7;
const TOPA = ANVIL_Y * AS;

interface Layer {
  g: Glow;
  /** 높이 순서로 놓인 덩이마다의 꼭짓점 수 */
  per: number;
  n: number;
}

export class SmeltScene {
  readonly group = new THREE.Group();
  private flame: Flame;
  private roastFlame: Flame;
  private air: Flow;
  private gas: Flow[];
  private piston: THREE.Mesh;
  private coal: Layer[] = [];
  private ore: Layer[] = [];
  private pool: Glow;
  private runny: Glow;
  private plug: THREE.Mesh;
  private bloom: Glow;
  private lumpM: Glow;
  private bits: THREE.Mesh[];
  private basket: THREE.Mesh;
  private load: { coal: THREE.Mesh; ore: THREE.Mesh };
  private rawPile: Glow;
  private roastPile: Glow;
  readonly ham: Hammering;
  private t = 0;
  private show = 0;
  /** 흘러나온 정도 0~1 */
  run = 0;
  private runHeat = 0;
  /** 볶는 중 0~1 */
  roast = 0;
  roasting = false;
  /** 꺼낸 쇳덩이가 있는 자리(null = 노 안) */
  private beat = 0;

  constructor(c: Ctx) {
    const g = this.group;
    g.position.copy(ORIGIN);
    g.visible = false;
    g.name = 'mfire:smeltScene';
    this.shell(c);
    const vc = c.M.vc!;
    const mesh = (geo: THREE.BufferGeometry, cast = true): THREE.Mesh => {
      const m = new THREE.Mesh(geo, vc);
      m.castShadow = cast;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };
    const end = -(FURN.rIn + 0.15) * H;
    const hx = (FURN.rOut + 0.02) * H;
    mesh(join([
      furnaceGeo(H),
      bellowsGeo(BX0, BX1, HB, 0.42, end, BLOW),
      // 쇠찌꺼기 구멍(벽을 지나 바깥으로 낮아지는 어두운 길)과 도랑
      paint(plate([[FURN.rIn * H - 0.01, FLOOR - 0.004], [hx, FLOOR - 0.03], [hx, FLOOR + 0.05], [FURN.rIn * H - 0.01, FLOOR + 0.075]], 0.004).translate(0, 0, 0.003), 0x2a201c),
      paint(plate([[hx - 0.03, 0], [hx + 0.62, 0], [hx + 0.62, 0.02], [hx - 0.03, FLOOR - 0.034]], 0.2).translate(0, 0, -0.06), COL.earth),
      // 숯 통
      ...this.bin(COALBIN),
      ...lumps(34, 0.36, 0.3, 0.05, COL.charcoal, 61, 0.08).map((q) => q.translate(COALBIN.x + 0.3, 0.17, COALBIN.z)),
      // 볶는 자리: 장작을 깔고 돌을 둘렀다
      ...[0, 1, 2, 3, 4, 5].map((i) => paint(rodG([-0.24, 0.035 + (i % 2) * 0.045, -0.16 + i * 0.062], [0.24, 0.035 + (i % 2) * 0.045, -0.13 + i * 0.05], 0.026, 8), i % 2 ? COL.woodDark : COL.wood).translate(ROAST.x, 0, ROAST.z)),
      ...Array.from({ length: 11 }, (_, i) => paint(rock(0.06, 0.05, 0.05, 80 + i, 0.12, 1).translate(ROAST.x + Math.cos((i / 11) * 6.283) * 0.36, 0.035, ROAST.z + Math.sin((i / 11) * 6.283) * 0.28), COL.stoneDark)),
      anvilGeo().scale(AS, AS, AS).translate(ANVIL.x, 0, ANVIL.z)
    ]));
    this.piston = mesh(pistonGeo(HB, 0.42, 0.5));
    this.air = new Flow(g, [[BX1 - 0.12, 0.05 + HB * 0.5, 0.14], [BX1 - 0.02, BLOW, 0.08], [BX1 + 0.12, BLOW, 0.03], [end, BLOW, 0.03], [-(FURN.rIn - 0.03) * H, BLOW, 0.04]], 8, 0x4aa3df, 0.026);
    this.gas = [-0.16, 0, 0.16].map((x) => new Flow(g, [[x * 0.6, BLOW + 0.08, 0.05], [x, H * 0.5, 0.06], [x * 0.8, H * 0.98, 0.03], [x * 1.2, H * 1.28, 0]], 9, 0xff8a2a, 0.022));
    this.flame = new Flame(g, 8, 0.4, 0.14, 0.46, 19);
    // 숯 층: 처음 숯(세 바구니) 하나 + 바구니마다 하나
    for (let i = 0; i < 8; i++) this.coal.push(this.layer(i ? TC : TC * BASE, i ? 40 : 110, 0.048, COL.charcoal, 300 + i));
    for (let i = 0; i < 3; i++) this.ore.push(this.layer(TO, 34, 0.04, COL.ore, 400 + i));
    this.pool = new Glow(g, paint(plate(Array.from({ length: 21 }, (_, i): [number, number] => [Math.cos((i / 20) * Math.PI) * 0.4, Math.sin((i / 20) * Math.PI) * 0.4]), 0.05).rotateX(-Math.PI / 2).translate(0, 0.025, 0), COL.slag), false, 0xff5a18);
    this.pool.mesh.position.set(0, FLOOR, 0.004);
    this.runny = new Glow(g, paint(plate([[0, 0], [0.62, -0.05], [0.62, -0.03], [0, 0.022]], 0.09), COL.slag), false, 0xff5a18);
    this.runny.mesh.position.set(hx - 0.02, FLOOR - 0.026, -0.05);
    this.plug = mesh(paint(rock(0.05, 0.05, 0.05, 5, 0.1, 1), 0xc08a5c));
    this.plug.position.set(hx, FLOOR + 0.012, 0.01);
    // 구멍 많은 쇳덩이: 알갱이 여럿이 엉긴 꼴
    const r = rng(9);
    const grains = Array.from({ length: 30 }, (_, i) => {
      const a = r() * 6.283;
      const u = Math.sqrt(r()) * 0.15;
      return paint(rock(0.045, 0.036, 0.042, 500 + i, 0.22, 1).translate(Math.cos(a) * u, 0.045 + r() * 0.1 * (1 - u / 0.2), Math.sin(a) * u * 0.8), i % 4 ? 0x5d5a58 : COL.slag);
    });
    this.bloom = new Glow(g, join(grains), true, 0xff4a10);
    // 두드린 뒤의 쇳덩이(찌꺼기가 빠져 단단히 뭉침)
    this.lumpM = new Glow(g, join([paint(rock(0.15, 0.06, 0.1, 12, 0.05, 2).translate(0, 0.055, 0), 0x74787c)]), true, 0xff4a10);
    this.bits = Array.from({ length: 6 }, (_, i) => mesh(paint(rock(0.016, 0.012, 0.014, 700 + i, 0.2, 0), COL.slag), false));
    // 바구니
    const weave = join([
      paint(lathe([[0.001, 0], [0.1, 0], [0.15, 0.16], [0.14, 0.16], [0.09, 0.012], [0.001, 0.012]], 20), 0xc09a5e),
      ...[0.04, 0.08, 0.12, 0.158].map((y) => paint(new THREE.TorusGeometry(lerp(0.1, 0.15, y / 0.16) + 0.002, 0.006, 6, 24).rotateX(Math.PI / 2).translate(0, y, 0), 0x9a7440))
    ]);
    this.basket = mesh(weave);
    const heap = (color: number, seed: number): THREE.Mesh => {
      const m = new THREE.Mesh(join(lumps(14, 0.2, 0.2, 0.034, color, seed, 0.03).map((q) => q.translate(0, 0.11, 0))), vc);
      this.basket.add(m);
      return m;
    };
    this.load = { coal: heap(COL.charcoal, 71), ore: heap(COL.ore, 72) };
    const pile = (color: number): Glow => {
      const q = new Glow(g, join(lumps(24, 0.36, 0.28, 0.046, color, 90, 0.07)), false, 0xff5a18);
      q.mesh.position.set(ROAST.x, 0.095, ROAST.z);
      return q;
    };
    this.rawPile = pile(COL.oreRaw);
    this.roastPile = pile(COL.ore);
    this.roastFlame = new Flame(g, 8, 0.44, 0.3, 0.2, 23);
    this.roastFlame.mesh.position.set(ROAST.x, 0.04, ROAST.z);
    const hm = mesh(hammer(COL.ironDark, 0.6, 0.055, 0.06));
    this.ham = { mesh: hm, rest: new THREE.Vector3(ANVIL.x - 0.12, 0.06, ANVIL.z + 0.4), rot: new THREE.Euler(0, 0.15, 0) };
    const L = X.labels;
    const tag = (text: string, pos: V3, h = 0.075): void => {
      g.add(tagSheet([{ text, pos, color: D_COLOR }], h));
    };
    tag(L.furnace, [0.92, H * 0.8, 0.1]);
    tag(L.bellows, [(BX0 + BX1) / 2, 0.05 + HB + 0.1, 0.24]);
    tag(L.tuyere, [-0.86, BLOW + 0.17, 0.1]);
    tag(L.coal, [COALBIN.x + 0.3, 0.5, COALBIN.z + 0.1]);
    tag(L.roast, [ROAST.x, 0.06, ROAST.z + 0.42]);
    tag(L.hole, [hx + 0.28, FLOOR + 0.2, 0.05]);
    tag(L.anvil, [ANVIL.x + 0.02, 0.1, ANVIL.z + 0.28]);
    this.rest();
  }

  private bin(p: THREE.Vector3): THREE.BufferGeometry[] {
    const x = p.x + 0.3;
    return [
      paint(box(0.46, 0.03, 0.4, x, 0.015, p.z), COL.woodDark),
      paint(box(0.46, 0.2, 0.025, x, 0.11, p.z + 0.19), COL.wood),
      paint(box(0.46, 0.2, 0.025, x, 0.11, p.z - 0.19), COL.wood),
      paint(box(0.025, 0.2, 0.36, x + 0.22, 0.11, p.z), COL.wood),
      paint(box(0.025, 0.2, 0.36, x - 0.22, 0.11, p.z), COL.wood),
      paint(box(0.42, 0.12, 0.36, x, 0.08, p.z), COL.charcoal)
    ];
  }

  /** 반원 층 하나: 덩이를 높이 순서로 놓아 위에서부터 줄일 수 있게 한다 */
  private layer(t: number, n: number, size: number, color: number, seed: number): Layer {
    const r = rng(seed);
    const R = innerAt(0.45) * H * 0.93;
    const list = Array.from({ length: n }, (_, i) => {
      const x = (r() * 2 - 1) * R;
      const deep = Math.sqrt(Math.max(0, R * R - x * x));
      return paint(rock(size * (0.8 + r() * 0.5), size * (0.65 + r() * 0.35), size * (0.8 + r() * 0.4), seed * 3 + i, 0.2, 0).rotateY(r() * 6).translate(x, (i / n) * t + size * 0.6, -deep * r() * r()), color);
    });
    const per = list[0]!.attributes.position!.count;
    const g = new Glow(this.group, join(list), false, 0xff4a10);
    g.mesh.castShadow = false;
    return { g, per, n };
  }

  private shell(c: Ctx): void {
    const g = this.group;
    const tint = c.bright ? 0xffffff : 0x9a9a98;
    const r = rng(31);
    const wall = canvasTex(256, 256, (q) => {
      q.fillStyle = '#e6d6bf';
      q.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 130; i++) {
        q.fillStyle = r() > 0.5 ? 'rgba(205,184,156,.5)' : 'rgba(244,232,214,.6)';
        q.fillRect(r() * 236, r() * 252, 8 + r() * 14, 2);
      }
    });
    const soil = canvasTex(256, 256, (q) => {
      q.fillStyle = '#a58f74';
      q.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 260; i++) {
        q.fillStyle = r() > 0.5 ? 'rgba(130,108,84,.55)' : 'rgba(190,168,138,.55)';
        q.beginPath();
        q.arc(r() * 256, r() * 256, 1 + r() * 4, 0, 7);
        q.fill();
      }
    });
    for (const t of [wall, soil]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const wm = new THREE.MeshStandardMaterial({ map: wall, color: tint, roughness: 0.95 });
    const fm = new THREE.MeshStandardMaterial({ map: soil, color: tint, roughness: 0.98 });
    const plane = (m: THREE.Material, w: number, h: number, u: number, x: number, y: number, z: number, rx: number, ry: number): void => {
      const geo = new THREE.PlaneGeometry(w, h);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * w) / u, (uv.getY(k) * h) / u);
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.set(rx, ry, 0);
      o.receiveShadow = true;
      g.add(o);
    };
    plane(wm, 18, 7, 2.2, 0, 3.5, -2.6, 0, 0);
    plane(wm, 14, 7, 2.2, -9, 3.5, 4.4, 0, Math.PI / 2);
    plane(wm, 14, 7, 2.2, 9, 3.5, 4.4, 0, -Math.PI / 2);
    plane(fm, 18, 14, 1.6, 0, 0, 4.4, -Math.PI / 2, 0);
    // 뒤쪽 나무 기둥과 보
    const posts = [-5.4, -2.7, 0, 2.7, 5.4].map((x) => paint(box(0.2, 5, 0.2, x, 2.5, -2.48), COL.woodDark));
    posts.push(paint(box(18, 0.22, 0.2, 0, 3.4, -2.44), COL.woodDark));
    const pm = new THREE.Mesh(join(posts), c.M.vc);
    g.add(pm);
    g.add(new THREE.HemisphereLight(0xfff4e4, 0x6a5a48, c.bright ? 2.3 : 1.4));
    const key = new THREE.SpotLight(0xfff0dc, c.bright ? 210 : 150, 0, 0.75, 0.6, 2);
    key.position.set(-1.6, 4.8, 4.2);
    key.target.position.set(0, 0.6, 0.2);
    if (c.kit.quality === 'high') {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
    }
    g.add(key, key.target);
  }

  /** 처음 자리 */
  rest(): void {
    this.basket.visible = false;
    this.run = this.runHeat = 0;
    this.roast = 0;
    this.roasting = false;
    this.beat = 0;
    this.lumpM.mesh.visible = false;
    this.bloom.mesh.visible = false;
    this.bloom.mesh.position.set(0, FLOOR + 0.03, 0.03);
    this.bloom.mesh.scale.setScalar(0.001);
    this.bits.forEach((b, i) => {
      b.visible = false;
      b.position.set(ANVIL.x, TOPA, ANVIL.z);
      b.userData.a = (i / 6) * 6.283 + 0.4;
    });
    this.ham.mesh.position.copy(this.ham.rest);
    this.ham.mesh.rotation.copy(this.ham.rot);
  }

  /** 바구니를 노 위로 옮겨 붓는다. onIn = 쏟는 순간 */
  feed(mv: Moves, kind: 'coal' | 'ore', onIn: () => void): void {
    const a = kind === 'coal' ? new THREE.Vector3(COALBIN.x + 0.3, 0.3, COALBIN.z) : new THREE.Vector3(ROAST.x, 0.25, ROAST.z);
    const s = kind === 'coal' ? 1 : -1;
    const b = new THREE.Vector3(s * 0.24, H + 0.16, 0.12);
    const q = this.basket;
    mv.add(0.75, (k) => {
      q.visible = true;
      this.load.coal.visible = kind === 'coal';
      this.load.ore.visible = kind === 'ore';
      q.rotation.z = 0;
      q.position.lerpVectors(a, b, k);
      q.position.x += s * Math.sin(k * Math.PI) * 0.55;
      q.position.z += Math.sin(k * Math.PI) * 0.2;
    });
    mv.add(0.35, (k) => (q.rotation.z = s * 2.1 * k), () => {
      this.load.coal.visible = this.load.ore.visible = false;
      onIn();
    });
    mv.add(0.5, (k) => {
      q.rotation.z = s * 2.1 * (1 - k);
      q.position.lerpVectors(b, a, k);
      q.position.x += s * Math.sin(k * Math.PI) * 0.55;
      if (k >= 1) q.visible = false;
    });
  }
  /** 쇳덩이를 노 앞으로 꺼내 모루 위로 */
  take(mv: Moves, then: () => void): void {
    const m = this.bloom.mesh;
    const a = m.position.clone();
    const mid = new THREE.Vector3(0.35, 0.75, 0.75);
    const b = new THREE.Vector3(ANVIL.x, TOPA - 0.01, ANVIL.z);
    mv.add(0.7, (k) => m.position.lerpVectors(a, mid, k));
    mv.add(0.8, (k) => m.position.lerpVectors(mid, b, k), then);
  }
  /** n 번째 두드리기(0~2) */
  hit(mv: Moves, n: number, then: () => void): void {
    strike(mv, this.ham, new THREE.Vector3(ANVIL.x + 0.02, TOPA + 0.15 - n * 0.02, ANVIL.z), 0.06, 2, (i, k) => {
      this.beat = Math.max(this.beat, (n + (i + k) / 2) / 3);
      this.bits.forEach((b, q) => {
        if (q % 3 !== n) return;
        b.visible = true;
        const a = b.userData.a as number;
        const u = clamp01((i + k) / 2);
        b.position.set(ANVIL.x + Math.cos(a) * (0.12 + u * 0.2), lerp(TOPA + 0.05, 0.012, u * u) + Math.sin(u * Math.PI) * 0.1, ANVIL.z + Math.sin(a) * (0.1 + u * 0.24));
      });
    });
    mv.add(0.05, () => undefined, then);
  }

  update(dt: number, s: Smelt, out: boolean, heatOut: number): void {
    this.t += dt;
    const hot = clamp01((s.T - 250) / 1000);
    // 층 쌓기: 숯은 탄 만큼 위에서부터 줄고, 광석은 바뀐 만큼 줄며 어두운 쇠빛이 된다
    let y = FLOOR + (s.iron > 0.05 && !s.out ? 0.05 : 0);
    let ci = 0;
    let oi = 0;
    for (const l of [...this.coal, ...this.ore]) l.g.mesh.visible = false;
    for (const q of s.charges) {
      const coal = q.kind === 'coal';
      const l = coal ? this.coal[ci++] : this.ore[oi++];
      if (!l) continue;
      const left = coal ? q.left : 0.15 + 0.85 * q.left;
      const seen = s.out && !coal ? 0 : left;
      const n = Math.ceil(l.n * seen);
      l.g.mesh.visible = n > 0;
      l.g.mesh.geometry.setDrawRange(0, n * l.per);
      l.g.mesh.position.y = ease(l.g.mesh.position.y || y, y, dt, l.g.mesh.userData.on ? 3 : 1000);
      l.g.mesh.userData.on = true;
      l.g.set(coal ? hot * (0.75 + 0.12 * Math.sin(this.t * 3 + ci)) : hot * 0.1);
      y += (coal ? TC * q.size : TO) * seen;
    }
    for (const l of [...this.coal.slice(ci), ...this.ore.slice(oi)]) l.g.mesh.userData.on = false;
    this.flame.mesh.position.set(0, Math.min(H * 0.97, y - 0.02), -0.12);
    this.flame.set(s.lit && !s.out && s.coal > 0.12 ? 0.25 + hot * 0.75 : 0);
    this.flame.update(dt);
    // 풀무: 바람 세기만큼 빠르게 드나든다(미는 동안만 바람이 간다)
    const w = s.wind;
    this.show += dt * (w ? 1.6 + w * 1.5 : 0);
    const ph = Math.sin(this.show);
    this.piston.position.set(BX1 - 0.24 - 0.13 * (1 + ph) * 0.5, 0.05 + HB / 2, 0);
    this.air.on = w > 0 && Math.cos(this.show) < 0;
    this.air.update(dt, 0.5 + w * 0.28);
    for (const f of this.gas) {
      f.on = s.gas;
      f.update(dt, 0.25 + w * 0.12);
    }
    // 쇠찌꺼기
    const p = clamp01(s.pool / 1.6);
    this.pool.mesh.visible = p > 0.03;
    this.pool.mesh.scale.set(0.45 + 0.55 * Math.sqrt(p), Math.max(0.05, p), 0.45 + 0.55 * Math.sqrt(p));
    this.pool.set(0.35 + hot * 0.4);
    this.runny.mesh.visible = this.run > 0.01;
    this.runny.mesh.scale.x = Math.max(0.01, this.run);
    this.runHeat = ease(this.runHeat, 0, dt, 0.25);
    this.runny.set(this.runHeat);
    this.plug.visible = this.run < 0.01;
    // 볶기
    this.roastFlame.set(this.roasting ? 1 : 0);
    this.roastFlame.update(dt);
    this.rawPile.mesh.visible = this.roast < 0.5;
    this.roastPile.mesh.visible = this.roast >= 0.5;
    const rh = this.roasting ? Math.sin(Math.min(1, this.roast) * Math.PI) * 0.4 : 0;
    this.rawPile.set(rh);
    this.roastPile.set(rh);
    // 쇳덩이
    const big = clamp01(s.iron / 3);
    const done = this.beat > 0.66;
    if (!out) {
      this.bloom.mesh.visible = s.iron > 0.05;
      this.bloom.mesh.scale.setScalar(Math.max(0.001, 0.35 + 0.75 * Math.cbrt(big)));
      this.bloom.set(hot * 0.55);
    } else {
      this.bloom.mesh.visible = !done && s.oreN > 0;
      const u = 0.35 + 0.75 * Math.cbrt(big);
      this.bloom.mesh.scale.set(u * (1 + this.beat * 0.1), u * (1 - this.beat * 0.4), u * (1 + this.beat * 0.1));
      this.bloom.set(heatOut * 0.7);
      this.lumpM.mesh.visible = done;
      this.lumpM.mesh.position.set(ANVIL.x, TOPA - 0.008, ANVIL.z);
      this.lumpM.mesh.scale.setScalar(0.6 + 0.5 * Math.cbrt(big));
      this.lumpM.set(heatOut * 0.6);
    }
  }
  /** 흘려 빼기: 도랑을 따라 낮은 데로 */
  pour(mv: Moves, then: () => void): void {
    mv.add(1.6, (k) => {
      this.run = Math.max(this.run, k);
      this.runHeat = 0.9;
    }, then);
  }
  bringRoast(mv: Moves, then: () => void): void {
    this.roasting = true;
    mv.add(2.6, (k) => (this.roast = k), () => {
      this.roasting = false;
      this.roast = 1;
      then();
    });
  }
}

/** 관 마당에 세운 큰 단면 모형: 되살린 노의 안지름·높이에 맞춘 크기(높이 2.4 m) */
export function yardFurnace(): THREE.BufferGeometry {
  return join([furnaceGeo(2.4), paint(cylY(1.05, 0.02, 0, 0.0, 0, 48), COL.earthDark)]);
}
