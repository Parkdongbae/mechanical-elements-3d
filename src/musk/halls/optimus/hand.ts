// 「22자유도 손 모형」: 손을 5배로 확대한 모형(손가락 마디가 따로 움직인다)이 틀(기둥·수레·밀고 당기는 팔)에 달려 있다.
// 체험: 달걀·공구(망치)를 골라 「집어 올리기」 — 쥐는 힘 슬라이더가 약하면 미끄러져 떨어지고, 달걀은 너무 세면 깨진다.
// 손 모형의 좌표(G 그룹, 실제 크기 m): 손바닥 법선 +z, 손가락은 옆(+x)으로 뻗고 엄지가 위(+y). 확대 배율 SCALE.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../types';
import { darkMetal, gloss, matte, stainless } from '../../kit/mats';
import { sfx } from '../../kit/audio';
import { HandRig, robotMats, type RobotMats } from './robot';
import { TEXT } from './data';

const T = TEXT.hand;
const SCALE = 5;
/** 모형을 받침 가운데로(기둥 x −1.4 … 물건 x 0 을 가운데 쪽으로) */
export const INNER_X = 0.62;

interface ObjSpec {
  /** 손가락 마디 굽힘 [뿌리, 둘째, 끝](°) — 물체에 닿았을 때 */
  fingers: [number, number, number];
  thumb: [number, number, number, number];
  /** 손목 x(G 좌표) — 물체 가운데에 맞춘다 */
  wristX: number;
  /** 쥐는 힘 %: 이 힘 이상이어야 안 미끄러진다 / 달걀은 이 힘을 넘으면 깨진다 */
  holdMin: number;
  breakAt: number | null;
  /** 물체 가운데 높이(받침대 윗면 기준, G 좌표) */
  y: number;
}

const OBJ: ObjSpec[] = [
  { fingers: [54, 46, 36], thumb: [22, 40, 28, 24], wristX: -0.077, holdMin: 38, breakAt: 72, y: 0.047 },
  { fingers: [62, 53, 42], thumb: [24, 44, 30, 28], wristX: -0.072, holdMin: 58, breakAt: null, y: 0.1 }
];
const OPEN = { fingers: [6, 9, 5] as [number, number, number], thumb: [0, 0, 0, 0] as [number, number, number, number] };
/** 이 힘(%)에서 손가락이 물체에 닿는다 */
const CONTACT = 30;
const LIFT = 0.115;
const REST_X = -0.21;
const GRAV = 1.7;

const eggGeo = (): THREE.LatheGeometry => {
  const pts: THREE.Vector2[] = [];
  const a = 0.029;
  const b = 0.0225;
  for (let i = 0; i <= 28; i++) {
    const t = (i / 28) * Math.PI;
    pts.push(new THREE.Vector2(Math.max(0, b * Math.sin(t) * (1 + 0.14 * Math.cos(t))), -a * Math.cos(t)));
  }
  return new THREE.LatheGeometry(pts, 36);
};

type Phase = 'idle' | 'reach' | 'close' | 'lift' | 'held' | 'fall' | 'rest';

export class HandStation {
  readonly group = new THREE.Group();
  /** 모형 전체를 받침 가운데로 옮겨 두는 안쪽 무리(기둥이 왼쪽, 물건이 오른쪽) */
  private inner = new THREE.Group();
  readonly mats: RobotMats = robotMats();
  readonly hand: HandRig;
  /** G: 실제 크기 좌표 → SCALE 배 */
  private G = new THREE.Group();
  private arm: THREE.Mesh;
  private carriage = new THREE.Group();
  private egg = new THREE.Group();
  private tool = new THREE.Group();
  private eggBroken = new THREE.Group();
  private obj = 0;
  private force = 50;
  private phase: Phase = 'idle';
  private pt = 0; // 단계 경과 시간
  private wristX = REST_X;
  private lift = 0;
  private fingerK = 0; // 0 = 편 손, 1 = 물체에 닿은 손
  private objY = 0; // 물체 가운데 높이(받침대 윗면 기준, G)
  private vy = 0;
  private bounced = false;
  private result = '';
  private active = false;
  private poseMode = false;
  onState: ((msg: string) => void) | null = null;

  constructor() {
    const { shell, dark } = this.mats;
    this.hand = new HandRig(1, this.mats);
    this.hand.group.rotation.z = Math.PI / 2; // 손가락 +x, 엄지 위
    this.G.scale.setScalar(SCALE);
    this.group.add(this.inner);
    this.inner.position.x = INNER_X;
    this.inner.add(this.G);
    this.G.add(this.hand.group);
    // 달걀 받침(작은 컵)과 공구 받침
    const cup = new THREE.Mesh(
      new THREE.LatheGeometry(
        [[0, 0], [0.026, 0], [0.026, 0.006], [0.02, 0.022], [0.016, 0.022], [0.0, 0.012]].map(([r, y]) => new THREE.Vector2(r!, y!)),
        32
      ),
      darkMetal({ color: 0x232830, rough: 0.3 })
    );
    cup.position.set(0, 0, 0.04);
    this.G.add(cup);
    // 달걀
    const eggMesh = new THREE.Mesh(eggGeo(), gloss(0xf4e8d2, 0.42));
    this.egg.add(eggMesh);
    this.egg.position.set(0, 0.047, 0.04);
    this.G.add(this.egg);
    this.buildBroken();
    // 공구(망치): 손잡이 + 머리
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0175, 0.2, 24), matte(0xe0731c, 0.55));
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0172, 0.0172, 0.075, 24), matte(0x14161a, 0.8));
    grip.position.y = -0.045;
    const headM = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.032, 0.032), stainless({ rough: 0.22 }));
    headM.position.y = 0.118;
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.012, 20), stainless({ rough: 0.18 }));
    face.rotation.z = Math.PI / 2;
    face.position.set(0.0485, 0.118, 0);
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.04, 14), stainless({ rough: 0.25 }));
    claw.rotation.z = Math.PI / 2;
    claw.position.set(-0.062, 0.118, 0);
    this.tool.add(handle, grip, headM, face, claw);
    this.tool.position.set(0, 0.1, 0.04);
    this.tool.visible = false;
    this.G.add(this.tool);

    // 틀: 기둥 + 수레 + 팔(밀고 당긴다)
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 2.15, 28), darkMetal({ color: 0x20242b, rough: 0.3 }));
    col.position.set(-1.4, 1.075, -0.2);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.07, 36), darkMetal({ color: 0x15181d }));
    base.position.set(-1.4, 0.035, -0.2);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.9, 0.02), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x9fd4ff, emissiveIntensity: 2.2 }));
    slot.position.set(-1.4, 1.1, -0.2 + 0.088);
    this.inner.add(col, base, slot);
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.34), dark);
    this.carriage.add(block);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.3, 28), shell);
    sleeve.rotation.z = Math.PI / 2;
    sleeve.position.x = 0.22;
    this.carriage.add(sleeve);
    this.carriage.position.set(-1.4, 0.24 + 0.5, -0.2);
    this.inner.add(this.carriage);
    this.arm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1, 28), shell);
    this.arm.geometry.rotateZ(Math.PI / 2);
    this.arm.geometry.translate(0.5, 0, 0);
    this.inner.add(this.arm);
    this.setPose(0);
    this.layout();
  }

  /** 깨진 달걀(껍데기 두 조각 + 노른자 + 흰자) */
  private buildBroken(): void {
    const half = (up: boolean): THREE.Mesh => {
      const pts: THREE.Vector2[] = [];
      const a = 0.029;
      const b = 0.0225;
      const t0 = up ? Math.PI * 0.5 : 0;
      const t1 = up ? Math.PI : Math.PI * 0.5;
      for (let i = 0; i <= 14; i++) {
        const t = t0 + ((t1 - t0) * i) / 14;
        pts.push(new THREE.Vector2(Math.max(0, b * Math.sin(t) * (1 + 0.14 * Math.cos(t))), -a * Math.cos(t)));
      }
      const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), new THREE.MeshPhysicalMaterial({ color: 0xf4e8d2, roughness: 0.45, side: THREE.DoubleSide }));
      return m;
    };
    const lo = half(false);
    const hi = half(true);
    lo.position.y = -0.0;
    hi.position.set(0.03, 0.0, 0.012);
    hi.rotation.set(0.5, 0, -0.9);
    const white = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.0016, 28), new THREE.MeshPhysicalMaterial({ color: 0xf6f3ea, transparent: true, opacity: 0.8, roughness: 0.1, clearcoat: 1 }));
    white.position.y = -0.028;
    const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.014, 20, 14), new THREE.MeshPhysicalMaterial({ color: 0xffb21a, roughness: 0.2, clearcoat: 1 }));
    yolk.scale.y = 0.65;
    yolk.position.set(0.006, -0.022, 0.004);
    this.eggBroken.add(lo, hi, white, yolk);
    this.eggBroken.visible = false;
    this.G.add(this.eggBroken);
  }

  // ───────── 위치·자세 ─────────

  private get spec(): ObjSpec {
    return OBJ[this.obj]!;
  }

  /** 틀·팔·손 위치를 현재 값에 맞춘다 */
  private layout(): void {
    const y = this.spec.y + this.lift;
    this.hand.group.position.set(this.wristX, y, 0);
    this.G.position.set(0, 0, -0.2);
    const wx = this.wristX * SCALE; // 군 좌표(SCALE 배)
    const wy = y * SCALE;
    this.carriage.position.y = wy;
    const x0 = -1.05;
    const len = Math.max(0.02, wx - x0);
    this.arm.position.set(x0, wy, -0.2);
    this.arm.scale.x = len;
    // 물체
    const o = this.obj === 0 ? this.egg : this.tool;
    o.position.y = this.objY;
    // 달걀을 쥐고 있으면 손에 붙어서 올라간다
  }

  /** 편 손 ↔ 물체를 감싼 손 사이를 k(0~1)로, 힘이 더 세면 조금 더 오므린다 */
  private setPose(k: number): void {
    const s = this.spec;
    const sq = Math.max(0, (this.force - CONTACT) / (100 - CONTACT)) * 9 * (k > 0.99 ? 1 : 0);
    const f = OPEN.fingers.map((o, i) => o + (s.fingers[i]! - o) * k + sq) as [number, number, number];
    const th = OPEN.thumb.map((o, i) => o + (s.thumb[i]! - o) * k + sq * 0.5) as [number, number, number, number];
    const h = this.hand;
    for (let i = 0; i < 4; i++) {
      const kk = i === 0 ? 0.96 : i === 3 ? 1.04 : 1;
      h.dof[4 * i] = f[0] * kk;
      h.dof[4 * i + 1] = 0;
      h.dof[4 * i + 2] = f[1] * kk;
      h.dof[4 * i + 3] = f[2] * kk;
    }
    h.dof[16] = th[0];
    h.dof[17] = th[1];
    h.dof[18] = th[2];
    h.dof[19] = th[3];
    h.dof[20] = 0;
    h.dof[21] = 0;
    h.apply();
  }

  // ───────── 체험 제어 ─────────

  setObject(i: number): void {
    this.obj = i;
    this.reset();
  }

  setForce(f: number): void {
    this.force = f;
  }

  getForce(): number {
    return this.force;
  }

  getObject(): number {
    return this.obj;
  }

  setActive(on: boolean): void {
    this.active = on;
    if (!on) this.reset();
  }

  setPoseMode(on: boolean): void {
    this.poseMode = on;
    this.reset();
    if (on) {
      this.wristX = -0.1;
      this.lift = 0.04;
      this.layout();
    }
    this.egg.visible = !on && this.obj === 0;
    this.tool.visible = !on && this.obj === 1;
  }

  /** 처음 모습으로 */
  reset(): void {
    this.phase = 'idle';
    this.pt = 0;
    this.wristX = REST_X;
    this.lift = 0;
    this.fingerK = 0;
    this.vy = 0;
    this.bounced = false;
    this.result = '';
    this.objY = this.spec.y;
    this.egg.visible = this.obj === 0 && !this.poseMode;
    this.tool.visible = this.obj === 1 && !this.poseMode;
    this.egg.rotation.set(0, 0, 0);
    this.tool.rotation.set(0, 0, 0);
    this.eggBroken.visible = false;
    this.egg.position.x = 0;
    this.tool.position.x = 0;
    this.setPose(0);
    this.layout();
    this.onState?.(T.state.ready);
  }

  grab(): void {
    if (this.phase !== 'idle') return;
    this.phase = 'reach';
    this.pt = 0;
    sfx('whoosh', 0.5);
    this.onState?.(T.state.gripping);
  }

  get running(): boolean {
    return this.phase !== 'idle' && this.phase !== 'rest';
  }

  get phaseName(): string {
    return this.phase;
  }

  /** 지금 힘으로 쥔 물체가 버틸 수 있나 */
  private holds(): boolean {
    return this.force >= this.spec.holdMin;
  }

  private breakEgg(msg: string): void {
    this.egg.visible = false;
    this.eggBroken.visible = true;
    this.eggBroken.position.set(this.egg.position.x, this.spec.y * 0 + 0.026, this.egg.position.z);
    this.eggBroken.position.y = 0.032;
    this.result = msg;
    this.phase = 'rest';
    sfx('wrong', 0.8);
    this.onState?.(msg);
  }

  /** 매 프레임 */
  update(dt: number, t: number): void {
    const s = this.spec;
    if (!this.active && !this.poseMode) {
      // 전시 중: 손가락이 숨 쉬듯 조금씩 움직인다
      const w = 0.5 + 0.5 * Math.sin(t * 0.8);
      this.hand.setGrip(0.16 + 0.1 * w, { spread: 4 });
      this.wristX = REST_X;
      this.layout();
      return;
    }
    if (this.poseMode) {
      this.layout();
      return;
    }
    this.pt += dt;
    switch (this.phase) {
      case 'idle':
      case 'rest':
        break;
      case 'reach': {
        const k = Math.min(1, this.pt / 0.8);
        const e = k * k * (3 - 2 * k);
        this.wristX = REST_X + (s.wristX - REST_X) * e;
        this.fingerK = 0;
        this.setPose(0);
        if (k >= 1) {
          this.phase = 'close';
          this.pt = 0;
        }
        break;
      }
      case 'close': {
        const target = Math.min(1, this.force / CONTACT);
        const k = Math.min(1, this.pt / 0.7);
        const e = k * k * (3 - 2 * k);
        this.fingerK = target * e;
        this.setPose(this.fingerK);
        if (this.obj === 0 && this.force > (s.breakAt ?? 999) && this.fingerK >= 0.98) {
          this.breakEgg(T.state.brokenEgg);
          break;
        }
        if (k >= 1) {
          this.phase = 'lift';
          this.pt = 0;
        }
        break;
      }
      case 'lift': {
        const k = Math.min(1, this.pt / 1.0);
        const e = k * k * (3 - 2 * k);
        this.lift = LIFT * e;
        this.fingerK = Math.min(1, this.force / CONTACT);
        this.setPose(this.fingerK);
        this.checkGrip();
        if (this.phase !== 'lift') break;
        const o = this.obj === 0 ? this.egg : this.tool;
        this.objY = s.y + this.lift;
        o.position.y = this.objY;
        if (k >= 1) {
          this.phase = 'held';
          this.pt = 0;
          this.onState?.(T.state.held);
          sfx('ok', 0.5);
        }
        break;
      }
      case 'held': {
        this.fingerK = Math.min(1, this.force / CONTACT);
        this.setPose(this.fingerK);
        this.checkGrip();
        break;
      }
      case 'fall': {
        this.vy -= GRAV * dt;
        this.objY += this.vy * dt;
        const rest = s.y;
        const o = this.obj === 0 ? this.egg : this.tool;
        if (this.objY <= rest) {
          this.objY = rest;
          if (this.obj === 0) {
            this.breakEgg(this.result || T.state.dropEgg);
            return;
          }
          if (!this.bounced && Math.abs(this.vy) > 0.2) {
            this.bounced = true;
            this.vy = -this.vy * 0.3;
            sfx('blip', 0.7);
          } else {
            this.phase = 'rest';
            this.onState?.(this.result);
          }
        }
        o.position.y = this.objY;
        // 손은 편다
        this.fingerK = Math.max(0, this.fingerK - dt * 1.5);
        this.setPose(this.fingerK);
        o.rotation.z = Math.min(0.35, (s.y + this.lift - this.objY) * 1.2) * (this.obj === 1 ? 1 : 0);
        break;
      }
    }
    this.layout();
  }

  /** 쥔 채로(올리는 중·든 채로) 힘이 알맞은지 계속 본다 */
  private checkGrip(): void {
    const s = this.spec;
    if (this.obj === 0 && s.breakAt !== null && this.force > s.breakAt) {
      this.breakEgg(T.state.brokenEgg);
      return;
    }
    if (!this.holds() && (this.phase === 'held' || this.lift > 0.03)) {
      this.phase = 'fall';
      this.vy = 0;
        this.result = this.obj === 0 ? T.state.dropEgg : T.state.slip;
      sfx('whoosh', 0.4);
      this.onState?.(this.result);
    }
  }

  dispose(): void {
    this.hand.group.removeFromParent();
  }
}

/** 체험 */
export class HandExp implements Experience {
  private x: ExperienceCtx | null = null;
  private msg: HTMLElement | null = null;
  private meter: { el: HTMLElement; set(k: number, text?: string): void } | null = null;
  private mode = 0;
  private part = 1;
  private partBox: HTMLElement | null = null;
  private glow: THREE.Sprite | null = null;
  private forceBlock: HTMLElement[] = [];

  constructor(private st: HandStation, private center: THREE.Vector3) {}

  enter(x: ExperienceCtx): void {
    this.x = x;
    const p = x.panel;
    const st = this.st;
    p.text(T.intro);
    p.choices(T.modes, (i) => this.setMode(i), this.mode);
    p.text(T.pick, 'mk-exp-small');
    const seg = p.choices(T.items, (i) => {
      st.setObject(i);
      this.refreshMeter();
    }, st.getObject());
    const sl = p.slider({
      label: T.force,
      min: 0,
      max: 100,
      step: 1,
      value: st.getForce(),
      format: T.forceFmt,
      ends: T.forceEnds,
      onInput: (v) => {
        st.setForce(v);
        this.refreshMeter();
      }
    });
    this.meter = p.meter(T.meterForce);
    const b1 = p.button(T.grab, () => st.grab(), true);
    const b2 = p.button(T.again, () => st.reset());
    this.msg = p.text(T.state.ready, 'mk-exp-note');
    p.text(T.note, 'mk-exp-small');
    this.forceBlock = [seg.el, sl.el, this.meter.el, b1, b2, this.msg];
    // 마디 모드 칸
    this.partBox = document.createElement('div');
    p.body.appendChild(this.partBox);
    p.text(T.model, 'mk-exp-small');
    st.onState = (m) => {
      if (this.msg) this.msg.textContent = m;
    };
    st.setActive(true);
    this.refreshMeter();
    this.setMode(0);
    x.setOrbitLimits(1.6, 7);
    const c = this.center;
    x.focus({ pos: [c.x - 0.2 + INNER_X, c.y + 1.45, c.z + 4.0], target: [c.x - 0.35 + INNER_X, c.y + 0.8, c.z] }, 1.0);
  }

  private refreshMeter(): void {
    const st = this.st;
    const f = st.getForce();
    const o = st.getObject();
    const name = T.items[o]!;
    const spec = OBJ[o]!;
    this.meter?.set(f / 100, T.meterNeed(name, spec.holdMin, spec.breakAt));
  }

  private setMode(i: number): void {
    this.mode = i;
    const st = this.st;
    const pose = i === 1;
    st.setPoseMode(pose);
    for (const e of this.forceBlock) e.style.display = pose ? 'none' : '';
    if (this.partBox) {
      this.partBox.style.display = pose ? '' : 'none';
      if (pose) this.buildPartPanel();
    }
    if (!pose) st.setObject(st.getObject());
  }

  private buildPartPanel(): void {
    const x = this.x;
    const box = this.partBox;
    if (!x || !box) return;
    box.innerHTML = '';
    const hold = document.createElement('div');
    box.appendChild(hold);
    const p = x.panel;
    const t = p.text(T.poseHint, 'mk-exp-small');
    hold.appendChild(t);
    const seg = p.choices(T.parts, (k) => {
      this.part = k;
      this.buildSliders(sliders);
    }, this.part);
    hold.appendChild(seg.el);
    const card = p.card();
    hold.appendChild(card.el);
    const sliders = document.createElement('div');
    box.appendChild(sliders);
    this.cardRef = card;
    this.buildSliders(sliders);
  }

  private cardRef: ReturnType<ExperienceCtx['panel']['card']> | null = null;

  private buildSliders(box: HTMLElement): void {
    const x = this.x;
    if (!x) return;
    box.innerHTML = '';
    const hand = this.st.hand;
    const k = this.part;
    const names = T.dofNames[k]!;
    const base = k < 4 ? 4 * k : k === 4 ? 16 : 20;
    this.cardRef?.set(`${names.length}`, T.parts[k]!, T.dofCount(names.length));
    for (let a = 0; a < names.length; a++) {
      const idx = base + a;
      const lim = idx >= 20 ? [-60, 70] : a === 1 && idx < 16 ? [-15, 20] : [0, a === 0 ? 90 : 100];
      const s = x.panel.slider({
        label: names[a]!,
        min: lim[0]!,
        max: lim[1]!,
        step: 1,
        value: hand.dof[idx]!,
        format: (v) => `${v}°`,
        onInput: (v) => {
          hand.dof[idx] = v;
          hand.apply();
        }
      });
      box.appendChild(s.el);
    }
    // 고른 부분에 빛 점
    this.glow?.removeFromParent();
    const node = k < 4 ? hand.fingers[k]!.mcp : k === 4 ? hand.thumb.cmc : hand.wrist;
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.scale.setScalar(0.05);
    node.add(g);
    this.glow = g;
  }

  update(_dt: number, t: number): void {
    if (this.glow) (this.glow.material as THREE.SpriteMaterial).opacity = 0.6 + 0.4 * Math.sin(t * 6);
  }

  exit(): void {
    this.glow?.removeFromParent();
    this.glow = null;
    this.st.onState = null;
    this.st.setPoseMode(false);
    this.st.setActive(false);
    this.x = null;
  }
}
