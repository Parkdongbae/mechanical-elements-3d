// ★ 전용 장면 — 왼쪽: 단마다 연료가 비쳐 보이는 로켓과 발사대, 가운데: 단마다 더해 가는 속도 막대와 목표 눈금, 오른쪽: 지구와 목표 궤도, 엔진이 꺼진 뒤의 길.
// 로켓은 제자리에 있고 발사대와 떼어 낸 단이 아래로 멀어진다(로켓과 함께 올라가며 보는 모습). 통의 높이 = 연료의 양에 비례.

import * as THREE from 'three';
import { type Ctx, canvasTex, clamp01, rng, smooth, tagSheet } from '../common';
import { X_ST as X } from '../data';
import { COL, box, cylY, join, paint } from '../mech';
import { type Flight, placeAt, RE, H0 } from '../orbit';
import { Dots, bell, clear, flame, northGlobe, satG } from '../props';
import { TARGET } from './sim';

export const ORIGIN = new THREE.Vector3(0, 0, 90);
/** 로켓 가운데 x, 발사대 위 바닥 높이 */
export const RX = -1.55;
const FOOT = 0.42;
/** 연료 1 = 통 높이(m) */
const FH = 0.0165;
const BASE = 0.12;
const RAD = [0.2, 0.172, 0.146];
/** 속도 막대: 자리, 1 km/s = m */
export const GX = -0.42;
const GY = 0.42;
const GK = 0.205;
/** 지구 */
export const EX = 1.35;
export const EY = 1.36;
const ER = 0.56;
const EK = ER / RE;
const PER = 150;
const HUE = [0xe8843c, 0x4fb0e0, 0x9a8ef0];

interface StageM {
  g: THREE.Group;
  shell: THREE.Mesh;
  fuel: THREE.Mesh;
  ring: THREE.Mesh;
  fire: THREE.Mesh;
  tag: THREE.Mesh;
  h: number;
}

/** 장면이 그릴 모습(체험이 그릴 때마다 채운다) */
export interface Look {
  fuel: readonly number[];
  /** 단마다 남은 연료 비율 */
  left: readonly number[];
  /** 불을 뿜는 단(-1 없음) */
  fire: number;
  /** 떼어 낸 단마다 뗀 뒤 흐른 시간(초, 음수 = 아직 붙어 있음) */
  off: readonly number[];
  /** 단마다 만든 속도 */
  dv: readonly number[];
  /** 떠오른 정도(0 = 발사대에 서 있음) */
  up: number;
  /** 날아가는 빠르기(별이 흐르는 빠르기) */
  v: number;
  path: Flight | null;
  along: number;
  done: boolean;
}

export class StageScene {
  readonly group = new THREE.Group();
  private stages: StageM[] = [];
  private nose: THREE.Group;
  private pad = new THREE.Group();
  private bars: THREE.Mesh[] = [];
  private dots: Dots;
  private stream: Dots;
  private sat: THREE.Mesh;
  private flow = 0;

  constructor(c: Ctx) {
    const g = this.group;
    g.position.copy(ORIGIN);
    g.visible = false;
    g.name = 'space:stageScene';
    const sky = canvasTex(1024, 512, (q) => {
      const s = q.createLinearGradient(0, 0, 0, 512);
      s.addColorStop(0, '#121836');
      s.addColorStop(0.75, '#26336b');
      s.addColorStop(1, '#4b5a9c');
      q.fillStyle = s;
      q.fillRect(0, 0, 1024, 512);
      const r = rng(41);
      for (let i = 0; i < 260; i++) {
        q.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`;
        q.beginPath();
        q.arc(r() * 1024, r() * 420, 0.6 + r() * 1.3, 0, 7);
        q.fill();
      }
    });
    const sm = new THREE.MeshBasicMaterial({ map: sky, toneMapped: false });
    const wall = (w: number, x: number, z: number, ry: number): void => {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, 8), sm);
      o.position.set(x, 4, z);
      o.rotation.y = ry;
      g.add(o);
    };
    wall(18, 0, -3, 0);
    wall(14, -9, 4, Math.PI / 2);
    wall(14, 9, 4, -Math.PI / 2);
    const fm = new THREE.MeshStandardMaterial({ color: c.bright ? 0x6d76a4 : 0x444b70, roughness: 0.95 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 14).rotateX(-Math.PI / 2), fm);
    floor.position.set(0, 0, 4);
    floor.receiveShadow = true;
    g.add(floor);
    g.add(new THREE.HemisphereLight(0xf4f4ff, 0x5a5e80, c.bright ? 2.6 : 1.6));
    const key = new THREE.SpotLight(0xfff4e6, c.bright ? 190 : 140, 0, 0.75, 0.6, 2);
    key.position.set(-0.6, 4.8, 4.2);
    key.target.position.set(-0.4, 1.1, 0);
    if (c.kit.quality === 'high') {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
    }
    g.add(key, key.target);

    const V = (list: THREE.BufferGeometry[], parent: THREE.Object3D = g): THREE.Mesh => {
      const m = new THREE.Mesh(join(list), c.M.vc);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    // 발사대: 판·다리·탑(왼쪽)
    const p: THREE.BufferGeometry[] = [paint(box(0.86, 0.06, 0.7, 0, FOOT - 0.12, 0), COL.steel), paint(box(0.9, 0.05, 0.74, 0, 0.025, 0), COL.dark)];
    for (const x of [-0.34, 0.34]) for (const z of [-0.26, 0.26]) p.push(paint(box(0.07, FOOT - 0.18, 0.07, x, (FOOT - 0.1) / 2, z), COL.dark));
    for (const a of [0.8, 2.35, 3.95, 5.5]) p.push(paint(box(0.035, 0.09, 0.035, Math.cos(a) * 0.17, FOOT - 0.05, Math.sin(a) * 0.17), COL.gold));
    for (const x of [-0.42, -0.3]) for (const z of [-0.3, -0.18]) p.push(paint(box(0.022, 1.9, 0.022, x, FOOT + 0.86, z), COL.red));
    for (let i = 0; i < 7; i++) p.push(paint(box(0.142, 0.018, 0.142, -0.36, FOOT + 0.06 + i * 0.29, -0.24), COL.red));
    this.pad.position.x = RX;
    V(p, this.pad);
    g.add(this.pad);

    // 로켓 단 셋: 아래(엔진과 테, 바닥이 원점) + 비치는 통 + 연료 + 위 테
    for (let i = 0; i < 3; i++) {
      const r = RAD[i]!;
      const s = new THREE.Group();
      const n = i === 0 ? 4 : 1;
      const base = [paint(cylY(r, BASE - 0.02, 0, BASE / 2, 0, 36), COL.white), paint(cylY(r * 1.015, 0.022, 0, BASE - 0.012, 0, 36), HUE[i]!)];
      const er = n > 1 ? r * 0.34 : r * 0.5;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + Math.PI / 4;
        const d = n > 1 ? r * 0.52 : 0;
        base.push(paint(bell(er, 0.075, Math.cos(a) * d, Math.sin(a) * d), COL.dark));
      }
      V(base, s);
      const shell = new THREE.Mesh(cylY(r, 1, 0, 0.5, 0, 36), clear(c));
      shell.renderOrder = 2;
      const fuel = V([paint(cylY(r * 0.9, 1, 0, 0.5, 0, 32), COL.fuel)], s);
      const ring = V([paint(cylY(r * 1.015, 0.03, 0, 0.015, 0, 36), HUE[i]!), paint(cylY(r, 0.03, 0, 0.04, 0, 36), COL.white)], s);
      s.add(shell);
      const fire = flame(c, s, n > 1 ? r * 0.72 : r * 0.42, 0.5);
      fire.position.y = -0.07;
      const tag = tagSheet([{ text: X.labels.s[i]!, pos: [0, 0, 0], color: HUE[i]! }], 0.085);
      s.add(tag);
      s.position.x = RX;
      g.add(s);
      this.stages.push({ g: s, shell, fuel, ring, fire, tag, h: 0 });
    }
    this.nose = new THREE.Group();
    V([paint(cylY(0.13, 0.06, 0, 0.03, 0, 32), COL.white), paint(new THREE.LatheGeometry([[0.13, 0], [0.122, 0.07], [0.092, 0.15], [0.045, 0.215], [0.0001, 0.24]].map(([a, b]) => new THREE.Vector2(a, b)), 32).translate(0, 0.06, 0), COL.white), paint(cylY(0.132, 0.014, 0, 0.055, 0, 32), COL.gold)], this.nose);
    this.nose.add(tagSheet([{ text: X.labels.pay, pos: [0.32, 0.12, 0.06], color: COL.gold }], 0.075));
    this.nose.position.x = RX;
    g.add(this.nose);

    // 속도 막대
    const top = 9 * GK;
    const b: THREE.BufferGeometry[] = [paint(box(0.3, top + 0.06, 0.03, GX, GY + top / 2, -0.06), 0x1a2148), paint(box(0.5, 0.05, 0.3, GX, 0.025, -0.02), COL.dark), paint(box(0.05, GY, 0.05, GX, GY / 2, -0.06), COL.steel)];
    for (let i = 0; i <= 9; i++) b.push(paint(box(i % 3 ? 0.05 : 0.09, 0.007, 0.012, GX - 0.15 + (i % 3 ? 0.025 : 0.045), GY + i * GK, -0.035), 0xcfd6f5));
    b.push(paint(box(0.42, 0.018, 0.09, GX + 0.02, GY + TARGET * GK, 0.0), 0x4fe08a));
    V(b);
    this.bars = HUE.map((col) => {
      const m = new THREE.Mesh(paint(box(0.13, 1, 0.07, 0, 0.5, 0), col), c.M.vc);
      m.position.set(GX + 0.03, GY, 0);
      g.add(m);
      return m;
    });
    const tag = (text: string, x: number, y: number, z: number, color: number, h = 0.075): THREE.Mesh => {
      const m = tagSheet([{ text, pos: [x, y, z], color }], h);
      g.add(m);
      return m;
    };
    tag(X.labels.goal, GX + 0.02, GY + TARGET * GK + 0.12, 0.08, 0x2f9a5c);
    tag(X.labels.bar, GX, GY + top + 0.14, 0.05, COL.violet);

    // 지구와 목표 궤도
    const e = northGlobe(c, ER, 72);
    e.root.position.set(EX, EY, -0.2);
    e.spin.rotation.y = 0.6;
    g.add(e.root);
    V([paint(cylY(0.26, 0.04, EX, 0.02, -0.3, 40), COL.dark), paint(cylY(0.032, EY - ER + 0.05, EX, (EY - ER + 0.05) / 2, -0.3, 18), COL.steel)]);
    tag(X.labels.orbit, EX, EY + (RE + H0) * EK + 0.13, 0, 0x2f9a5c);
    this.dots = new Dots(g, PER + 90, 0.0075, 0xffffff);
    this.stream = new Dots(g, 46, 0.011, 0xe6ebff, 0.8);
    this.sat = new THREE.Mesh(join(satG(0.034)), c.M.vc);
    g.add(this.sat);
  }

  draw(L: Look, dt: number, time: number): void {
    const n = L.fuel.length;
    const lift = smooth(0, 1, L.up);
    this.pad.position.y = -2.6 * lift;
    this.pad.visible = L.up < 0.98;
    let y = FOOT + 0.16 * lift;
    // 떼어 낸 단이 있던 자리는 비워 둔다(남은 로켓은 제자리)
    this.stages.forEach((s, i) => {
      const on = i < n;
      const f = L.fuel[i] ?? 0;
      const h = f * FH;
      const t = L.off[i] ?? -1;
      s.g.visible = on && t < 1.6;
      if (!on) return;
      const y0 = y;
      y += BASE + h + 0.055;
      s.shell.position.y = BASE;
      s.shell.scale.y = Math.max(0.001, h);
      const left = clamp01(L.left[i] ?? 1);
      s.fuel.position.y = BASE + 0.004;
      s.fuel.scale.y = Math.max(0.001, (h - 0.008) * left);
      s.fuel.visible = left > 0.01;
      s.ring.position.y = BASE + h;
      // 불은 붙어 있는 맨 아래 단에서 나온다(떼지 않으면 빈 1단을 달고 가므로 그 아래에서)
      s.fire.visible = L.fire >= 0 && i === L.off.findIndex((o) => o < 0);
      s.fire.scale.set(1, 0.85 + 0.25 * Math.sin(time * 39 + i), 1);
      s.tag.position.set(-RAD[i]! - 0.17, BASE + h / 2, 0.06);
      if (t >= 0) {
        s.g.position.set(RX - 0.35 * t, y0 - 0.25 * t - 0.75 * t * t, -0.1 * t);
        s.g.rotation.z = 0.35 * t;
      } else {
        s.g.position.set(RX, y0, 0);
        s.g.rotation.z = 0;
      }
    });
    this.nose.position.y = y;
    // 속도 막대
    let v = 0;
    this.bars.forEach((m, i) => {
      const d = L.dv[i] ?? 0;
      m.visible = d > 0.005;
      m.position.y = GY + v * GK;
      m.scale.y = Math.max(0.001, d * GK);
      v += d;
    });
    // 흘러 내려가는 빛점(위로 빨라지는 느낌)
    this.flow += dt * (0.2 + L.v * 0.42);
    let k = 0;
    if (L.up > 0.05 && !L.path)
      for (let i = 0; i < 46; i++) {
        const sx = RX + (((i * 0.618) % 1) - 0.5) * 1.7;
        const sy = 3.3 - ((i * 0.377 + this.flow) % 1) * 3.1;
        if (Math.abs(sx - RX) < 0.26) continue;
        this.stream.put(k++, sx, sy, -0.5 - (i % 5) * 0.12, L.up);
      }
    this.stream.show(k);
    // 목표 궤도 점선과 엔진이 꺼진 뒤의 길
    let m = 0;
    const orb = (RE + H0) * EK;
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * Math.PI * 2;
      this.dots.put(m++, EX + Math.cos(a) * orb, EY + Math.sin(a) * orb, -0.2, 0.62, 0x4fe08a);
    }
    if (L.path) {
      for (let i = 0; i < PER; i++) {
        const t = (i / (PER - 1)) * L.path.time;
        if (!L.done && t > L.along) break;
        const [px, py] = placeAt(L.path, t);
        this.dots.put(m++, EX + px * EK, EY + py * EK, -0.18, 1, 0xffb03a);
      }
      const [px, py] = placeAt(L.path, L.along);
      this.sat.position.set(EX + px * EK, EY + py * EK, -0.16);
      this.sat.rotation.z = Math.atan2(-px, py);
    } else {
      this.sat.position.set(EX, EY + orb, -0.16);
      this.sat.rotation.z = 0;
    }
    this.sat.visible = !!L.path;
    this.dots.show(m);
  }
}
