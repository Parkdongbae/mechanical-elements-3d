// 전시대 spot: 「밀어 보기 받침」 위 실물 크기 네 발 로봇 + 체험(걸음 순서 / 밀어 보기 / 순찰 과제).
// 밀어 보기 물리(단순화): 몸의 무게중심 c 는 선형 역진자 — 가속 = g/h × (c − 누름점 p), p 는 받침(디딘 발 볼록 껍질) 안에서만 고를 수 있다.
// 로봇은 c 를 제자리로 되돌리는 쪽으로 p 를 고른다. 「멈출 점」(c + 속도/ω)이 받침 밖이면 대각선 두 발씩 그쪽으로 옮겨 받침을 다시 만든다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { emissive } from '../../../../musk/kit/mats';
import { FONT, css } from '../../../../musk/kit/text';
import type { Ctx } from '../common';
import { canvasTex, light, clamp, ROBOT_INK } from '../common';
import { TEXT } from '../data';
import { Quad, SPOT_STYLE, quadMats, HX, HZ, OFF, STAND_H } from './quad';
import { SupportViz } from './viz';
import { hull, supportQuery, type P2 } from './poly';
import type { Arena } from './arena';

const T = TEXT.spot;
export const PAD: [number, number] = [-5.0, -4.3];
const PAD_R = 1.5;
const PAD_H = 0.06;
const H = STAND_H;
const W = Math.sqrt(9.81 / 0.5);

type Mode = 'idle' | 'gait' | 'push';

/** 받침 위 로봇 */
class PadRobot {
  readonly quad: Quad;
  readonly viz = new SupportViz({ feet: true });
  mode: Mode = 'idle';
  slow = true;
  private feet: THREE.Vector3[] = [];
  private on = [true, true, true, true];
  private from: THREE.Vector3[] = [];
  private to: THREE.Vector3[] = [];
  private swingT = [0, 0, 0, 0];
  private c = new THREE.Vector2(); // x, z
  private cv = new THREE.Vector2();
  private clock = 0;
  private quiet = 0;
  private nextPair = 0;
  /** 마지막 상태 글(체험이 읽는다) */
  status: 'inside' | 'edge' | 'back' | 'ready' = 'ready';
  private home: THREE.Vector2;
  private y0: number;
  private pushArrow: THREE.Group;
  private arrowT = -1;
  private q = new THREE.Quaternion();

  constructor(
    c0: Ctx,
    cx: number,
    cz: number
  ) {
    this.quad = new Quad(SPOT_STYLE, quadMats(), 'pad-quad', c0.kit.quality === 'low');
    this.home = new THREE.Vector2(cx, cz);
    this.y0 = PAD_H;
    this.c.copy(this.home);
    for (let i = 0; i < 4; i++) {
      const f = this.nominal(i, this.home);
      this.feet.push(f.clone());
      this.from.push(f.clone());
      this.to.push(f.clone());
    }
    this.viz.group.visible = false;
    // 미는 화살표(관람객 쪽 +z 에서 -z 로)
    this.pushArrow = new THREE.Group();
    const am = emissive(0xffb020, 2.4);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 12), am);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.3;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 16), am);
    head.rotation.x = -Math.PI / 2;
    head.position.z = -0.08;
    this.pushArrow.add(shaft, head);
    this.pushArrow.visible = false;
    this.place();
  }

  /** 다리 i 의 제자리(몸 가운데 b 기준, 로봇은 +x 를 본다) */
  private nominal(i: number, b: THREE.Vector2): THREE.Vector3 {
    const fx = i < 2 ? HX : -HX;
    const sz = i % 2 === 0 ? -1 : 1;
    return new THREE.Vector3(b.x + fx, this.y0 ?? PAD_H, b.y + sz * (HZ + OFF));
  }

  get group(): THREE.Group {
    return this.quad.group;
  }
  get arrow(): THREE.Group {
    return this.pushArrow;
  }

  push(strong: boolean): void {
    if (this.mode !== 'push') this.setMode('push');
    this.cv.y -= strong ? 1.35 : 0.28;
    this.quiet = 0;
    this.arrowT = 0;
    this.pushArrow.visible = true;
    sfx('whoosh', 0.6);
  }

  setMode(m: Mode): void {
    this.mode = m;
    this.clock = 0;
    // 들린 발은 그 자리에 내린다
    for (let i = 0; i < 4; i++) {
      if (!this.on[i]) {
        this.feet[i]!.y = this.y0;
        this.on[i] = true;
      }
    }
    if (m !== 'push') {
      this.cv.set(0, 0);
    }
  }

  private stance(): P2[] {
    const st: P2[] = [];
    this.feet.forEach((f, i) => {
      if (this.on[i]) st.push({ x: f.x, y: f.z });
    });
    return hull(st);
  }

  private centroid(): THREE.Vector2 {
    const v = new THREE.Vector2();
    for (const f of this.feet) v.add(new THREE.Vector2(f.x, f.z));
    return v.multiplyScalar(0.25);
  }

  private startSwing(i: number, target: THREE.Vector3, dur: number): void {
    this.on[i] = false;
    this.from[i]!.copy(this.feet[i]!);
    this.to[i]!.copy(target);
    this.swingT[i] = 0;
    this.swingDur = dur;
  }
  private swingDur = 0.28;

  update(dt: number): void {
    this.clock += dt;
    // 발 옮기기(공통)
    for (let i = 0; i < 4; i++) {
      if (this.on[i]) continue;
      this.swingT[i]! += dt / this.swingDur;
      const k = Math.min(1, this.swingT[i]!);
      const e = k * k * (3 - 2 * k);
      this.feet[i]!.lerpVectors(this.from[i]!, this.to[i]!, e);
      this.feet[i]!.y = this.y0 + Math.sin(Math.PI * k) * 0.1;
      if (k >= 1) {
        this.feet[i]!.copy(this.to[i]!);
        this.feet[i]!.y = this.y0;
        this.on[i] = true;
        sfx('step', 0.25);
      }
    }
    const allOn = this.on.every(Boolean);
    if (this.mode === 'gait') {
      // 제자리에서 대각선 두 발씩(느리게 보기면 한 주기 2.4 초)
      const Tg = this.slow ? 2.4 : 0.8;
      const ph = (this.clock % Tg) / Tg;
      const pair = ph < 0.5 ? [0, 3] : [1, 2];
      const inSwing = (ph % 0.5) < 0.42;
      if (allOn && inSwing && (ph % 0.5) < 0.1) {
        for (const i of pair) this.startSwing(i, this.nominal(i, this.home), Tg * 0.42);
      }
      // 몸은 제자리, 살짝 흔들림
      const cen = this.centroid();
      this.c.lerp(cen, 1 - Math.exp(-dt * 4));
    } else if (this.mode === 'push') {
      this.stepPush(dt);
    } else {
      const cen = this.centroid();
      this.c.lerp(cen, 1 - Math.exp(-dt * 3));
    }
    this.arrowUpdate(dt);
    this.place();
  }

  private stepPush(dt: number): void {
    const dtq = dt;
    const sub = 4;
    for (let s = 0; s < sub; s++) {
      const h = dt / sub;
      const hl = this.stance();
      const ref = this.centroid();
      const want = { x: this.c.x + 1.0 * (this.c.x - ref.x) + (1.6 / W) * this.cv.x, y: this.c.y + 1.0 * (this.c.y - ref.y) + (1.6 / W) * this.cv.y };
      const q = supportQuery(hl, want, 0.03);
      this.cv.x += W * W * (this.c.x - q.p.x) * h;
      this.cv.y += W * W * (this.c.y - q.p.y) * h;
      this.cv.multiplyScalar(1 - 0.5 * h);
      this.c.x += this.cv.x * h;
      this.c.y += this.cv.y * h;
    }
    const allOn = this.on.every(Boolean);
    const xi = { x: this.c.x + this.cv.x / W, y: this.c.y + this.cv.y / W };
    const hl = this.stance();
    const out = supportQuery(hl, xi, 0.03).out;
    if (allOn) {
      if (out > -0.02) {
        // 멈출 점 쪽으로 대각선 두 발을 옮긴다
        const pair = this.nextPair ? [1, 2] : [0, 3];
        this.nextPair = 1 - this.nextPair;
        const center = new THREE.Vector2(xi.x, xi.y);
        for (const i of pair) this.startSwing(i, this.nominal(i, center), 0.26);
        this.status = 'edge';
        this.quiet = 0;
      } else {
        this.quiet += dtq;
        const ref = this.centroid();
        const away = ref.distanceTo(this.home);
        if (this.cv.length() < 0.03 && this.quiet > 1.4 && away > 0.04) {
          // 자리로 돌아가기: 한 번에 0.16 m 씩
          const dir = this.home.clone().sub(ref);
          const stepLen = Math.min(0.16, dir.length());
          const center = ref.clone().add(dir.normalize().multiplyScalar(stepLen));
          const pair = this.nextPair ? [1, 2] : [0, 3];
          this.nextPair = 1 - this.nextPair;
          for (const i of pair) this.startSwing(i, this.nominal(i, center), 0.34);
          this.status = 'back';
          this.quiet = 1.0;
        } else if (this.status !== 'back' || away <= 0.04) {
          if (this.cv.length() > 0.02) this.status = 'inside';
          else if (away <= 0.04) this.status = 'ready';
        }
      }
    }
  }

  private arrowUpdate(dt: number): void {
    if (this.arrowT < 0) return;
    this.arrowT += dt;
    const k = this.arrowT / 0.6;
    this.pushArrow.position.set(this.c.x, this.y0 + H, this.c.y + 0.75 - Math.min(1, k * 3) * 0.3);
    if (k > 1) {
      this.pushArrow.visible = false;
      this.arrowT = -1;
    }
  }

  private place(): void {
    // 몸 = 무게중심, 무게중심이 누름점에서 벗어난 쪽으로 몸을 살짝 기울인다
    const cen = this.centroid();
    const lean = new THREE.Vector2(this.c.x - cen.x, this.c.y - cen.y);
    const roll = clamp(lean.y * 0.9, -0.25, 0.25);
    const pitch = clamp(-lean.x * 0.6, -0.2, 0.2);
    const bob = this.mode === 'idle' ? Math.sin(this.clock * 1.6) * 0.004 : 0;
    this.q.setFromEuler(new THREE.Euler(roll, 0, pitch, 'YXZ'));
    this.quad.pose(new THREE.Vector3(this.c.x, this.y0 + H - 0.02 + bob, this.c.y), this.q, this.feet);
    if (this.viz.group.visible) this.viz.update(this.feet, this.on, new THREE.Vector3(this.c.x, this.y0 + H, this.c.y), this.y0, 0.03);
  }

  liftedNames(): string {
    const n: string[] = [];
    this.on.forEach((o, i) => {
      if (!o) n.push(TEXT.teach.legs[i]!);
    });
    return n.join(' · ');
  }

  dispose(): void {
    this.quad.dispose();
  }
}

function padTexture(): THREE.CanvasTexture {
  const S = 1024;
  return canvasTex(S, S, (g) => {
    const r = S / 2;
    g.fillStyle = '#20262e';
    g.beginPath();
    g.arc(r, r, r, 0, Math.PI * 2);
    g.fill();
    // 동심원·방사선 눈금(10 cm)
    g.strokeStyle = 'rgba(160,200,240,0.28)';
    g.lineWidth = 2;
    for (let k = 1; k <= 15; k++) {
      g.beginPath();
      g.arc(r, r, (k / 15) * (r - 20), 0, Math.PI * 2);
      g.stroke();
    }
    for (let a = 0; a < 24; a++) {
      const t = (a / 24) * Math.PI * 2;
      g.beginPath();
      g.moveTo(r, r);
      g.lineTo(r + Math.cos(t) * (r - 20), r + Math.sin(t) * (r - 20));
      g.stroke();
    }
    g.strokeStyle = css(ROBOT_INK);
    g.lineWidth = 14;
    g.beginPath();
    g.arc(r, r, r - 10, 0, Math.PI * 2);
    g.stroke();
    // 테두리 글
    g.fillStyle = '#cfe4ff';
    g.font = `800 44px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const txt = T.pad;
    const chars = [...txt];
    const span = 0.06;
    chars.forEach((ch, i) => {
      const a = Math.PI / 2 + (i - (chars.length - 1) / 2) * -span;
      g.save();
      g.translate(r + Math.cos(a) * (r - 60), r + Math.sin(a) * (r - 60));
      g.rotate(a - Math.PI / 2);
      g.fillText(ch, 0, 0);
      g.restore();
    });
  });
}

export class SpotExp implements Experience {
  private x: ExperienceCtx | null = null;
  private note: HTMLElement | null = null;
  private patrolEl: HTMLElement | null = null;
  private tab = 0;
  constructor(
    private robot: PadRobot,
    private arena: Arena
  ) {}
  enter(x: ExperienceCtx): void {
    this.x = x;
    const p = x.panel;
    p.text(T.intro);
    const card = p.card();
    card.set(T.fact.big, T.fact.title, T.fact.note);
    p.choices(T.modes, (i) => this.setTab(i), 0);
    const box = document.createElement('div');
    p.body.appendChild(box);
    this.note = box;
    p.text([T.specTitle, ...T.specs], 'mk-exp-small');
    p.text([T.know, TEXT.simple], 'mk-exp-small');
    this.robot.viz.group.visible = true;
    this.setTab(0);
  }
  private setTab(i: number): void {
    this.tab = i;
    const x = this.x!;
    const box = this.note!;
    box.innerHTML = '';
    this.arena.showSensor(false);
    const mk = (cls: string, html: string): HTMLElement => {
      const d = document.createElement('div');
      d.className = cls;
      d.innerHTML = html;
      box.appendChild(d);
      return d;
    };
    const btn = (label: string, fn: () => void, primary = false): HTMLButtonElement => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = primary ? 'mk-btn mk-btn-primary' : 'mk-btn';
      b.textContent = label;
      b.addEventListener('click', fn);
      box.appendChild(b);
      return b;
    };
    const esc = (s: string): string => s.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]!);
    if (i === 0) {
      this.robot.setMode('gait');
      mk('mk-exp-text', `<p><b>${esc(T.gait.head)}</b></p><p>${esc(T.gait.text)}</p>`);
      btn(T.gait.slow, () => (this.robot.slow = true), true);
      btn(T.gait.normal, () => (this.robot.slow = false));
      this.patrolEl = mk('mk-exp-text mk-exp-note', '<p></p>');
      x.focus({ pos: [PAD[0] + 1.6, 1.5, PAD[1] + 2.6], target: [PAD[0], 0.35, PAD[1]] }, 1.0);
      x.setOrbitLimits(1.8, 7);
    } else if (i === 1) {
      this.robot.setMode('push');
      mk('mk-exp-text', `<p><b>${esc(T.push.head)}</b></p><p>${esc(T.push.text)}</p>`);
      btn(T.push.soft, () => this.robot.push(false));
      btn(T.push.hard, () => this.robot.push(true), true);
      this.patrolEl = mk('mk-exp-text mk-exp-note', '<p></p>');
      x.focus({ pos: [PAD[0] + 0.6, 2.4, PAD[1] + 3.0], target: [PAD[0], 0.3, PAD[1] - 0.2] }, 1.0);
      x.setOrbitLimits(1.8, 7);
    } else {
      this.robot.setMode('idle');
      this.arena.showSensor(true);
      this.arena.resetPatrol();
      mk('mk-exp-text', `<p><b>${esc(T.patrol.head)}</b></p><p>${esc(T.patrol.text)}</p>`);
      this.patrolEl = mk('mk-exp-card', `<strong>0 / 3</strong><b>${esc(T.patrol.count)}</b><p></p>`);
      this.arena.onCheck = (n) => {
        if (this.patrolEl && this.tab === 2) {
          this.patrolEl.querySelector('strong')!.textContent = `${n} / 3`;
          this.patrolEl.querySelector('p')!.textContent = T.patrol.checked;
          sfx('ok', 0.5);
        }
      };
      x.focus({ pos: [-7.4, 5.0, 0.6], target: [-14.2, 0.0, -8.2] }, 1.2);
      x.setOrbitLimits(5, 14);
    }
  }
  update(): void {
    if (!this.patrolEl) return;
    if (this.tab === 0) {
      const n = this.robot.liftedNames();
      this.patrolEl.innerHTML = `<p>${TEXT.spot.gait.legend[0]}: ${n || '—'}</p>`;
    } else if (this.tab === 1) {
      const s = this.robot.status;
      const t = s === 'edge' ? T.push.edge : s === 'inside' ? T.push.inside : s === 'back' ? T.push.back : T.push.ready;
      this.patrolEl.innerHTML = `<p>${t}</p>`;
    }
  }
  exit(): void {
    this.robot.setMode('idle');
    this.robot.viz.group.visible = false;
    this.arena.showSensor(false);
    this.arena.onCheck = null;
    this.note = null;
    this.patrolEl = null;
    this.x = null;
  }
}

export interface SpotPad {
  robot: PadRobot;
  update(dt: number): void;
  dispose(): void;
}

export function buildSpotPad(c: Ctx): SpotPad {
  const kit = c.kit;
  const [px, pz] = PAD;
  // 받침(낮은 원판 + 눈금 그림 윗면)
  const side = c.P.get('sp:padSide', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xc8d0da : 0x2a3038, metalness: 0.5, roughness: 0.4 }));
  const body = new THREE.Mesh(new THREE.CylinderGeometry(PAD_R, PAD_R + 0.04, PAD_H - 0.004, 64), side);
  body.position.set(px, (PAD_H - 0.004) / 2, pz);
  body.receiveShadow = true;
  c.statics.add(body);
  const topG = new THREE.CircleGeometry(PAD_R - 0.01, 64);
  topG.rotateX(-Math.PI / 2);
  const top = new THREE.Mesh(topG, new THREE.MeshStandardMaterial({ map: padTexture(), roughness: 0.55, metalness: 0.1 }));
  top.position.set(px, PAD_H, pz);
  top.receiveShadow = true;
  kit.root.add(top);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(PAD_R + 0.02, 0.014, 6, 96), c.M.glow);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(px, PAD_H - 0.01, pz);
  c.statics.add(ring);
  const robot = new PadRobot(c, px, pz);
  kit.root.add(robot.group, robot.viz.group, robot.arrow);
  kit.collider.addCircle(px, pz, PAD_R + 0.1);
  light(c, [px + 1.2, kit.ceiling - 0.25, pz + 2.4], [px, 0.4, pz], { intensity: 520, angle: 0.42, shadow: true, far: 12 });
  return {
    robot,
    update: (dt) => robot.update(dt),
    dispose: () => robot.dispose()
  };
}
