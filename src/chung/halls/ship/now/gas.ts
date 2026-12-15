// 전시대 gas-slider: 가스 통의 온도를 슬라이더로 낮춘다. 기체 알갱이가 느려지다가 영하 163도 안팎에서 액체로 모이고,
// 같은 크기의 배 칸에는 가스 한 덩이(풍선)가 작아져 훨씬 많이 들어간다. 숫자 비율은 쓰지 않는다(S16).

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { Bag } from './hull';
import { tag, disposeTree } from './common';
import { NOW, KICKER } from './data';

export const GAS_SIZE = 0.95;
export const GAS_H = 0.85;

const N = 80;
const TR = 0.27; // 통 반지름
const TH = 0.8; // 통 높이
const TX = -0.42;
const HX = 0.34;
const HW = 0.66;
const HH = 0.4;
const HD = 0.4;
const MAXB = 120;
const LIQ_H = 0.17;
const T_MAX = 25;
const T_MIN = -175;
const BOIL = -163;

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export class GasModel {
  readonly object = new THREE.Group();
  private mols: THREE.InstancedMesh;
  private liq: THREE.Mesh;
  private balloons: THREE.InstancedMesh;
  private pos: THREE.Vector3[] = [];
  private vel: THREE.Vector3[] = [];
  private u: number[] = [];
  private lt: THREE.Vector3[] = [];
  private seed = 11;
  private m4 = new THREE.Matrix4();
  private c4 = new THREE.Color();
  temp = T_MAX;
  private lastBalloon = -1;
  private phase = 0;

  constructor(lowQuality: boolean) {
    void lowQuality;
    const g = this.object;
    const r = (): number => {
      this.seed = (this.seed * 16807) % 2147483647;
      return this.seed / 2147483647;
    };
    // 통(유리) + 바닥·뚜껑
    const glass = new THREE.MeshStandardMaterial({ color: 0xbfe0ff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.17, depthWrite: false, side: THREE.DoubleSide });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(TR, TR, TH, 36, 1, true), glass);
    tank.position.set(TX, 0.04 + TH / 2, 0);
    tank.renderOrder = 4;
    g.add(tank);
    const caps = new Bag();
    caps.cyl(TR + 0.02, TR + 0.03, 0.04, TX, 0, 0, 0x4b535b, 32);
    caps.cyl(TR + 0.02, TR + 0.02, 0.035, TX, 0.04 + TH, 0, 0x4b535b, 32);
    caps.cyl(0.03, 0.03, 0.07, TX, 0.04 + TH + 0.035, 0, 0x9aa5b0, 12);
    caps.box(HW + 0.04, 0.03, HD + 0.04, HX, 0, 0, 0x4b535b);
    const capMesh = caps.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.5 }))!;
    g.add(capMesh);
    // 배 칸: 유리 상자 + 모서리 선
    const hb = new THREE.BoxGeometry(HW, HH, HD);
    const hbox = new THREE.Mesh(hb, new THREE.MeshStandardMaterial({ color: 0xbfe0ff, roughness: 0.1, transparent: true, opacity: 0.12, depthWrite: false }));
    hbox.position.set(HX, 0.03 + HH / 2, 0);
    hbox.renderOrder = 4;
    g.add(hbox);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(hb), new THREE.LineBasicMaterial({ color: 0x35607f }));
    edges.position.copy(hbox.position);
    g.add(edges);
    // 알갱이(분자)
    for (let i = 0; i < N; i++) {
      const a = r() * Math.PI * 2;
      const rad = Math.sqrt(r()) * (TR - 0.04);
      this.pos.push(new THREE.Vector3(TX + Math.cos(a) * rad, 0.07 + 0.03 + r() * (TH - 0.12), Math.sin(a) * rad));
      this.vel.push(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(0.35 + r() * 0.25));
      this.u.push(r());
      const la = r() * Math.PI * 2;
      const lr = Math.sqrt(r()) * (TR - 0.05);
      this.lt.push(new THREE.Vector3(TX + Math.cos(la) * lr, 0.07 + 0.035 + r() * (LIQ_H - 0.06), Math.sin(la) * lr));
    }
    this.mols = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.1 }), N);
    this.mols.castShadow = false;
    g.add(this.mols);
    // 액체 덩어리
    this.liq = new THREE.Mesh(new THREE.CylinderGeometry(TR - 0.01, TR - 0.01, 1, 32), new THREE.MeshStandardMaterial({ color: 0x58d4ff, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.55, emissive: 0x2a9fd4, emissiveIntensity: 0.3, depthWrite: false }));
    this.liq.visible = false;
    this.liq.renderOrder = 3;
    g.add(this.liq);
    // 풍선(같은 양의 가스 한 덩이)
    this.balloons = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.05 }), MAXB);
    this.balloons.count = 0;
    g.add(this.balloons);
    this.setTemp(T_MAX);
  }

  /** 0(기체) ~ 1(액체) */
  get cond(): number {
    return smooth(0, 1, (BOIL - this.temp) / 6);
  }

  setTemp(t: number): void {
    this.temp = THREE.MathUtils.clamp(t, T_MIN, T_MAX);
    const c = this.cond;
    // 액체 덩어리 높이
    const h = Math.max(0.001, LIQ_H * c);
    this.liq.scale.set(1, h, 1);
    this.liq.position.set(TX, 0.07 + h / 2, 0);
    this.liq.visible = c > 0.02;
    // 풍선: 가스 한 덩이의 크기 — 식으면 줄고, 액체가 되면 크게 줄어든다
    const gasR = 0.2 * Math.cbrt((this.temp + 273) / (T_MAX + 273));
    const rad = gasR * Math.pow(1 - c * 0.985, 1 / 3) * (1 - 0.0 * c);
    this.layBalloons(Math.max(0.045, rad), c);
  }

  private layBalloons(r: number, c: number): void {
    const key = Math.round(r * 1000) * 10 + Math.round(c * 10);
    if (key === this.lastBalloon) return;
    this.lastBalloon = key;
    const nx = Math.max(1, Math.floor(HW / (2 * r)));
    const ny = Math.max(1, Math.floor(HH / (2 * r)));
    const nz = Math.max(1, Math.floor(HD / (2 * r)));
    // 풍선이 칸보다 크면 칸에 맞게 줄여서 한 개만 넣는다
    const rr = Math.min(r, HW / 2, HH / 2, HD / 2) * 0.98;
    let n = 0;
    const col = this.c4.setRGB(1, 0.83, 0.42).lerp(new THREE.Color(0x58d4ff), c);
    for (let k = 0; k < nz && n < MAXB; k++)
      for (let j = 0; j < ny && n < MAXB; j++)
        for (let i = 0; i < nx && n < MAXB; i++) {
          const x = HX + (i - (nx - 1) / 2) * (HW / nx);
          const y = 0.03 + rr + j * (HH / ny) + (HH / ny - 2 * rr) / 2 * 0;
          const z = (k - (nz - 1) / 2) * (HD / nz);
          this.m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(rr * 1.0, rr, rr));
          this.balloons.setMatrixAt(n, this.m4);
          this.balloons.setColorAt(n, col);
          n++;
        }
    this.balloons.count = n;
    this.balloons.instanceMatrix.needsUpdate = true;
    if (this.balloons.instanceColor) this.balloons.instanceColor.needsUpdate = true;
  }

  /** 풍선 개수(체험 글에서 쓰지는 않는다) */
  step(dt: number): void {
    const c = this.cond;
    const k = THREE.MathUtils.clamp((this.temp - T_MIN) / (T_MAX - T_MIN), 0, 1);
    const speed = 0.12 + 0.88 * k;
    this.phase += dt;
    const col = this.c4;
    for (let i = 0; i < N; i++) {
      const p = this.pos[i]!;
      const isLiq = c > this.u[i]!;
      if (isLiq) {
        const tg = this.lt[i]!;
        p.x += (tg.x - p.x) * Math.min(1, dt * 5);
        p.y += (tg.y * (0.35 + 0.65 * c) + 0.0 - p.y) * Math.min(1, dt * 5);
        p.z += (tg.z - p.z) * Math.min(1, dt * 5);
        const j = 0.004 * (0.3 + k);
        p.x += Math.sin(this.phase * 6 + i) * j;
        p.z += Math.cos(this.phase * 5 + i * 1.7) * j;
        col.setRGB(0.55, 0.92, 1);
      } else {
        const v = this.vel[i]!;
        p.addScaledVector(v, dt * speed);
        // 통 벽에서 튕기기
        const dx = p.x - TX;
        const rad = Math.hypot(dx, p.z);
        if (rad > TR - 0.04) {
          const nx = dx / rad;
          const nz = p.z / rad;
          const dot = v.x * nx + v.z * nz;
          v.x -= 2 * dot * nx;
          v.z -= 2 * dot * nz;
          p.x = TX + nx * (TR - 0.041);
          p.z = nz * (TR - 0.041);
        }
        if (p.y < 0.07 + 0.03) {
          p.y = 0.1;
          v.y = Math.abs(v.y);
        }
        if (p.y > 0.04 + TH - 0.04) {
          p.y = 0.04 + TH - 0.041;
          v.y = -Math.abs(v.y);
        }
        const t = 1 - k;
        col.setRGB(1, 0.78 - 0.1 * t, 0.35 + 0.5 * t);
        col.lerp(new THREE.Color(0xffd36b), 1 - t);
      }
      this.m4.makeTranslation(p.x, p.y, p.z);
      this.mols.setMatrixAt(i, this.m4);
      this.mols.setColorAt(i, col);
    }
    this.mols.instanceMatrix.needsUpdate = true;
    if (this.mols.instanceColor) this.mols.instanceColor.needsUpdate = true;
  }
}

export interface GasDisplay {
  object: THREE.Group;
  model: GasModel;
  experience: Experience;
}

export function buildGas(kit: HallKit): GasDisplay {
  const model = new GasModel(kit.quality === 'low');
  return { object: model.object, model, experience: new GasExperience(model) };
}

class GasExperience implements Experience {
  private tags = new THREE.Group();
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private meter: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private lastState = -1;

  constructor(private m: GasModel) {}

  enter(x: ExperienceCtx): void {
    const T = NOW.gas;
    x.panel.title(T.title, KICKER);
    x.panel.text(T.intro);
    this.card = x.panel.card();
    x.panel.slider({
      label: T.slider,
      // 오른쪽으로 밀수록 식는다(왼쪽 끝 = 따뜻함 25도, 오른쪽 끝 = 아주 차가움 영하 175도) — 끝 글자와 방향을 맞춘다
      min: 0,
      max: 200,
      step: 1,
      value: T_MAX - this.m.temp,
      ends: [T.sliderEnds[0]!, T.sliderEnds[1]!],
      format: (v) => T.temp(T_MAX - v),
      onInput: (v) => {
        this.m.setTemp(T_MAX - v);
        this.refresh();
      }
    });
    this.meter = x.panel.meter(T.space);
    x.panel.text(T.holdText);
    x.panel.text(T.principle);
    x.panel.text(T.note, 'mk-exp-note');
    x.kit.root.add(this.tags);
    const o = this.m.object;
    const wp = (lx: number, ly: number, lz: number): THREE.Vector3 => o.localToWorld(new THREE.Vector3(lx, ly, lz));
    const a = tag(T.tankTag, 0.1);
    a.position.copy(wp(TX, 0.04 + TH + 0.16, 0));
    const b = tag(T.holdTag, 0.1);
    b.position.copy(wp(HX, 0.03 + HH + 0.12, 0));
    const c = tag(T.holdTitle, 0.1);
    c.position.copy(wp(HX, 0.03 + HH + 0.3, 0));
    this.tags.add(a, b);
    void c;
    const base = wp(0, 0, 0);
    x.focus({ pos: [base.x + 0.3, base.y + 1.35, base.z + 2.4], target: [base.x - 0.02, base.y + 0.45, base.z] }, 1.0);
    x.setOrbitLimits(1.4, 5);
    this.m.setTemp(25);
    this.lastState = -1;
    this.refresh();
  }

  private refresh(): void {
    const T = NOW.gas;
    const t = this.m.temp;
    const c = this.m.cond;
    const s = c >= 0.999 ? 3 : c > 0.02 ? 2 : t < -60 ? 1 : 0;
    if (s !== this.lastState) {
      this.lastState = s;
      this.card?.set(T.temp(Math.round(t)), T.states[s]!, '');
      if (s >= 2) sfx('blip', 0.5);
    } else {
      const big = this.card?.el.querySelector('strong');
      if (big) big.textContent = T.temp(Math.round(t));
    }
    this.meter?.set(1 - c * 0.86, c > 0.6 ? T.spaceSmall : T.spaceBig);
  }

  update(): void {}

  exit(): void {
    this.m.setTemp(25);
    this.tags.removeFromParent();
    disposeTree(this.tags);
    this.tags.clear();
  }
}
