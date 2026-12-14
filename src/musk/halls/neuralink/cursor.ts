// 체험 「생각으로 커서 움직이기」: 신경 세포 → 신호 기록(스파이크 파형) → 무선 → 해독기 → 커서.
// 전시대 위의 모형(작은 뇌·파형판·해독기·화면)은 걸어 다니는 동안 스스로 시연하고,
// 체험을 열면 학생이 방향 단추로 「그쪽을 생각」해 목표를 맞힌다.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Experience, ExperienceCtx } from '../../types';
import { Beam, FlowDots, glowSprite } from '../../kit/fx';
import { darkMetal, emissive, gloss } from '../../kit/mats';
import { FONT, textSprite } from '../../kit/text';
import { sfx } from '../../kit/audio';
import { buildBrain, mulberry, type BrainModel } from './brain';
import { TEXT } from './data';

/** 생각 방향: 0 쉬기, 1 왼쪽, 2 오른쪽, 3 위, 4 아래 */
export type Thought = 0 | 1 | 2 | 3 | 4;

const CH_COLOR = [0x5fd7ff, 0xffb347, 0x7dff9a, 0xff7ac8];
const CH_CSS = ['#5fd7ff', '#ffb347', '#7dff9a', '#ff7ac8'];
const SW = 640;
const SH = 400;
const SCOPE_W = 1024;
const SCOPE_H = 512;
const WIN = 3; // 파형판에 보이는 시간(초)

interface Spike {
  t: number;
  a: number;
}

export class CursorLab {
  readonly group = new THREE.Group();
  /** 자동 시연 중이면 true(체험 밖) */
  demo = true;
  hits = 0;
  onHit: ((n: number) => void) | null = null;
  onThought: ((d: Thought) => void) | null = null;
  thought: Thought = 0;
  /** 해독기가 읽은 방향(0 쉬기 ~ 4) */
  decoded: Thought = 0;
  /** 해독기 안의 무리별 발화율(회/초) */
  rates = [0, 0, 0, 0];

  private brain: BrainModel;
  private time = 0;
  private spikes: Spike[][] = [[], [], [], []];
  private rnd = mulberry(5);
  private acc = [0, 0, 0, 0];
  private scopeCv = document.createElement('canvas');
  private scopeG: CanvasRenderingContext2D;
  private scopeTex: THREE.CanvasTexture;
  private scrCv = document.createElement('canvas');
  private scrG: CanvasRenderingContext2D;
  private scrTex: THREE.CanvasTexture;
  private paintAcc = 0;
  private neurons: THREE.InstancedMesh;
  private nBright = new Float32Array(40);
  private clusterGlow: THREE.Sprite[] = [];
  private flows: FlowDots[] = [];
  private rings: THREE.Mesh[] = [];
  private leds: THREE.Mesh[] = [];
  private beam: Beam;
  private antenna: THREE.Sprite;
  // 화면
  private cx = SW / 2;
  private cy = SH / 2;
  private tx = 480;
  private ty = 110;
  private trail: [number, number][] = [];
  private burst = 0;
  private hitDwell = 0;
  private vx = 0;
  private vy = 0;
  private demoTimer = 0;
  private noise: Float32Array;

  constructor() {
    const g = this.group;
    // ── 받침 위 작은 뇌(고정, 좌우 방향이 화면과 같다) ──
    this.brain = buildBrain({ scale: 0.52, neurons: 70, pulses: 10, opacity: 0.5, detail: 30 });
    const bc = new THREE.Vector3(-2.0, 0.74, 0.4);
    this.brain.group.position.copy(bc);
    g.add(this.brain.group);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.22, 32), darkMetal());
    stand.position.set(bc.x, 0.11, bc.z);
    g.add(stand);
    const cup = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 10, 40), emissive(0xb87dff, 3));
    cup.rotation.x = Math.PI / 2;
    cup.position.set(bc.x, 0.225, bc.z);
    g.add(cup);

    // 이식 장치(작은 동전)와 무선 송신 불빛
    const implant = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.035, 32), gloss(0xf1f2f6, 0.15));
    implant.position.set(bc.x, bc.y + 0.335, bc.z + 0.02);
    g.add(implant);
    const iRing = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.006, 8, 32), emissive(0xb87dff, 4));
    iRing.rotation.x = Math.PI / 2;
    iRing.position.set(bc.x, bc.y + 0.355, bc.z + 0.02);
    g.add(iRing);
    this.antenna = glowSprite(0xb8f1ff, 0.34, 0.9);
    this.antenna.position.set(bc.x, bc.y + 0.4, bc.z + 0.02);
    g.add(this.antenna);

    // ── 신경 무리 4개: 왼 · 오른 · 위 · 아래 (뇌 안) ──
    const cent: THREE.Vector3[] = [
      new THREE.Vector3(bc.x - 0.19, bc.y + 0.03, bc.z + 0.04),
      new THREE.Vector3(bc.x + 0.19, bc.y + 0.03, bc.z + 0.04),
      new THREE.Vector3(bc.x, bc.y + 0.2, bc.z + 0.04),
      new THREE.Vector3(bc.x, bc.y - 0.12, bc.z + 0.04)
    ];
    const nGeo = new THREE.SphereGeometry(0.02, 8, 6);
    this.neurons = new THREE.InstancedMesh(nGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 40);
    this.neurons.frustumCulled = false;
    const m4 = new THREE.Matrix4();
    const cc = new THREE.Color();
    for (let c = 0; c < 4; c++) {
      for (let k = 0; k < 10; k++) {
        const p = new THREE.Vector3((this.rnd() - 0.5) * 0.13, (this.rnd() - 0.5) * 0.1, (this.rnd() - 0.5) * 0.12).add(cent[c]!);
        m4.makeTranslation(p.x, p.y, p.z);
        this.neurons.setMatrixAt(c * 10 + k, m4);
        this.neurons.setColorAt(c * 10 + k, cc.set(CH_COLOR[c]!).multiplyScalar(0.25));
      }
      const s = glowSprite(CH_COLOR[c]!, 0.34, 0.0);
      s.position.copy(cent[c]!);
      g.add(s);
      this.clusterGlow.push(s);
    }
    this.neurons.renderOrder = 6;
    g.add(this.neurons);

    // ── 파형판 ──
    this.scopeCv.width = SCOPE_W;
    this.scopeCv.height = SCOPE_H;
    this.scopeG = this.scopeCv.getContext('2d')!;
    this.scopeTex = new THREE.CanvasTexture(this.scopeCv);
    this.scopeTex.colorSpace = THREE.SRGBColorSpace;
    this.scopeTex.anisotropy = 4;
    const scope = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85), new THREE.MeshBasicMaterial({ map: this.scopeTex, toneMapped: false }));
    scope.position.set(-0.5, 1.45, -0.55);
    g.add(scope);
    const sFrame = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.95, 0.06, 2, 0.02), darkMetal({ color: 0x14161e }));
    sFrame.position.set(-0.5, 1.45, -0.585);
    g.add(sFrame);
    const sLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.0, 12), darkMetal());
    sLeg.position.set(-0.5, 0.55, -0.6);
    g.add(sLeg);
    const sName = textSprite(TEXT.cursor.scope, 0.15, { size: 54, color: '#e6d6ff', glow: '#9b5cf0' });
    sName.position.set(-0.5, 2.02, -0.55);
    g.add(sName);

    // ── 해독기 ──
    const dec = new THREE.Mesh(new RoundedBoxGeometry(0.78, 0.46, 0.5, 3, 0.05), darkMetal({ color: 0x1d2029 }));
    dec.position.set(0.62, 0.3 + 0.23, 0.3);
    g.add(dec);
    const decTop = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.012, 0.42), emissive(0xb87dff, 1.4, 0x0a0614));
    decTop.position.set(0.62, 0.3 + 0.46, 0.3);
    g.add(decTop);
    for (let c = 0; c < 4; c++) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.012), emissive(CH_COLOR[c]!, 3.5));
      led.geometry.translate(0, 0.15, 0);
      led.position.set(0.62 - 0.27 + c * 0.18, 0.3 + 0.06, 0.3 + 0.256);
      g.add(led);
      this.leds.push(led);
    }
    const decName = textSprite(TEXT.cursor.flowLabels[3]!, 0.17, { size: 56, color: '#fff2d6', glow: '#ffb347' });
    decName.position.set(0.62, 1.12, 0.3);
    g.add(decName);

    // ── 모니터 ──
    const mon = new THREE.Group();
    mon.position.set(1.75, 0, -0.3);
    mon.rotation.y = -0.28;
    g.add(mon);
    this.scrCv.width = SW;
    this.scrCv.height = SH;
    this.scrG = this.scrCv.getContext('2d')!;
    this.scrTex = new THREE.CanvasTexture(this.scrCv);
    this.scrTex.colorSpace = THREE.SRGBColorSpace;
    this.scrTex.anisotropy = 4;
    const bezel = new THREE.Mesh(new RoundedBoxGeometry(2.1, 1.38, 0.08, 3, 0.04), darkMetal({ color: 0x15171d }));
    bezel.position.set(0, 1.5, 0);
    mon.add(bezel);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 1.2), new THREE.MeshBasicMaterial({ map: this.scrTex, toneMapped: false }));
    screen.position.set(0, 1.5, 0.042);
    mon.add(screen);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.5, 14), darkMetal());
    neck.position.set(0, 0.55, -0.02);
    mon.add(neck);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 0.05, 32), darkMetal());
    foot.position.set(0, 0.325, -0.02);
    mon.add(foot);
    const monName = textSprite(TEXT.cursor.flowLabels[4]!, 0.17, { size: 56, color: '#d9fff0', glow: '#4be3a2' });
    monName.position.set(1.75, 2.45, -0.3);
    g.add(monName);

    // ── 라벨: 신경 세포 · 신호 기록 · 무선 ──
    const l0 = textSprite(TEXT.cursor.flowLabels[0]!, 0.17, { size: 56, color: '#efe2ff', glow: '#9b5cf0' });
    l0.position.set(bc.x, 1.62, bc.z);
    g.add(l0);
    const l1 = textSprite(TEXT.cursor.flowLabels[1]!, 0.15, { size: 54, color: '#d8f3ff', glow: '#5fd7ff' });
    l1.position.set(-1.38, 1.98, -0.55);
    g.add(l1);

    // ── 흐름: 신경 세포 → 파형판, 무선(작은 뇌 → 해독기), 해독기 → 화면 ──
    const top = new THREE.Vector3(bc.x, bc.y + 0.4, bc.z + 0.02);
    const toScope = new THREE.CatmullRomCurve3([top, new THREE.Vector3(-1.85, 1.35, 0.1), new THREE.Vector3(-1.45, 1.45, -0.5)]);
    const f1 = new FlowDots(toScope, { count: 16, color: 0xd6b8ff, size: 0.07, speed: 0.9 });
    const wireless = new THREE.CatmullRomCurve3([top, new THREE.Vector3(-1.4, 2.35, 0.3), new THREE.Vector3(-0.2, 2.45, 0.35), new THREE.Vector3(0.62, 1.2, 0.3), new THREE.Vector3(0.62, 0.86, 0.3)]);
    const f2 = new FlowDots(wireless, { count: 26, color: 0x7fe8ff, size: 0.075, speed: 1.4 });
    const toMon = new THREE.CatmullRomCurve3([new THREE.Vector3(0.9, 0.78, 0.3), new THREE.Vector3(1.2, 1.1, 0.15), new THREE.Vector3(1.35, 1.35, -0.2)]);
    const f3 = new FlowDots(toMon, { count: 14, color: 0x8dffc2, size: 0.07, speed: 1.0 });
    this.flows.push(f1, f2, f3);
    for (const f of this.flows) g.add(f);
    const l2 = textSprite(TEXT.cursor.flowLabels[2]!, 0.15, { size: 54, color: '#d8f9ff', glow: '#4fc8ff' });
    l2.position.set(-0.7, 2.68, 0.35);
    g.add(l2);
    this.beam = new Beam(new THREE.Vector3(top.x + 0.12, top.y, top.z), new THREE.Vector3(0.62, 0.86, 0.3), { radius: 0.006, color: 0x7fe8ff, pulse: 1.6, opacity: 0.0 });
    g.add(this.beam);
    // 무선 고리(작은 뇌 위에서 해독기 쪽으로 퍼진다)
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 40), new THREE.MeshBasicMaterial({ color: 0x9fefff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      r.rotation.y = Math.PI / 2;
      r.position.copy(top);
      g.add(r);
      this.rings.push(r);
    }
    this.noise = new Float32Array(SCOPE_W);
    for (let i = 0; i < this.noise.length; i++) this.noise[i] = this.rnd() - 0.5;
    this.newTarget();
    this.paintScreen();
    this.paintScope();
  }

  setThought(d: Thought): void {
    if (d === this.thought) return;
    this.thought = d;
    this.onThought?.(d);
  }

  /** 화면 전체를 처음처럼(체험을 열 때) */
  resetRun(): void {
    this.hits = 0;
    this.cx = SW / 2;
    this.cy = SH / 2;
    this.trail.length = 0;
    this.newTarget();
  }

  private newTarget(): void {
    for (let n = 0; n < 20; n++) {
      const x = 70 + this.rnd() * (SW - 140);
      const y = 70 + this.rnd() * (SH - 140);
      if (Math.hypot(x - this.cx, y - this.cy) > 170) {
        this.tx = x;
        this.ty = y;
        return;
      }
    }
    this.tx = SW - 90;
    this.ty = 90;
  }

  update(dt: number, t: number): void {
    this.time += dt;
    this.brain.update(dt, t);
    // 자동 시연: 목표 쪽을 「생각」
    if (this.demo) {
      this.demoTimer -= dt;
      if (this.demoTimer <= 0) {
        this.demoTimer = 0.35;
        const dx = this.tx - this.cx;
        const dy = this.ty - this.cy;
        const d: Thought = Math.abs(dx) > 26 ? (dx < 0 ? 1 : 2) : Math.abs(dy) > 26 ? (dy < 0 ? 3 : 4) : 0;
        this.setThought(d);
      }
    }
    // 스파이크 만들기(푸아송)
    for (let c = 0; c < 4; c++) {
      let rate = 5;
      if (this.thought === c + 1) rate = 46;
      else if (this.thought !== 0 && (c ^ 1) === this.thought - 1) rate = 1.5; // 반대쪽은 조용
      else if (this.thought !== 0) rate = 6;
      this.acc[c] = this.acc[c]! + rate * dt;
      while (this.acc[c]! >= 1 || (this.acc[c]! > 0 && this.rnd() < this.acc[c]!)) {
        this.acc[c] = Math.max(0, this.acc[c]! - 1);
        this.spikes[c]!.push({ t: this.time - this.rnd() * dt, a: 0.75 + this.rnd() * 0.5 });
        this.nBright[c * 10 + Math.floor(this.rnd() * 10)] = 1;
      }
      // 오래된 것 버리기
      const arr = this.spikes[c]!;
      while (arr.length && this.time - arr[0]!.t > WIN + 0.2) arr.shift();
    }
    // 발화율(최근 0.6 초) → 해독
    for (let c = 0; c < 4; c++) {
      let n = 0;
      const arr = this.spikes[c]!;
      for (let i = arr.length - 1; i >= 0 && this.time - arr[i]!.t < 0.6; i--) n++;
      this.rates[c] = this.rates[c]! + (n / 0.6 - this.rates[c]!) * Math.min(1, dt * 10);
    }
    const [L, R, U, D] = this.rates as [number, number, number, number];
    let vx = (R - L) / 40;
    let vy = (D - U) / 40;
    const mag = Math.hypot(vx, vy);
    if (mag < 0.2) {
      vx = vy = 0;
      this.decoded = 0;
    } else {
      const m = Math.max(1, mag);
      vx /= m;
      vy /= m;
      this.decoded = Math.abs(vx) >= Math.abs(vy) ? (vx < 0 ? 1 : 2) : vy < 0 ? 3 : 4;
    }
    this.vx += (vx - this.vx) * Math.min(1, dt * 8);
    this.vy += (vy - this.vy) * Math.min(1, dt * 8);
    const sp = 230;
    this.cx = Math.max(14, Math.min(SW - 14, this.cx + this.vx * sp * dt));
    this.cy = Math.max(14, Math.min(SH - 14, this.cy + this.vy * sp * dt));
    if (Math.hypot(this.vx, this.vy) > 0.05) {
      const last = this.trail[this.trail.length - 1];
      if (!last || Math.hypot(last[0] - this.cx, last[1] - this.cy) > 9) {
        this.trail.push([this.cx, this.cy]);
        if (this.trail.length > 16) this.trail.shift();
      }
    } else if (this.trail.length) {
      if (this.rnd() < dt * 6) this.trail.shift();
    }
    // 목표 맞힘
    if (Math.hypot(this.cx - this.tx, this.cy - this.ty) < 30) {
      this.hitDwell += dt;
      if (this.hitDwell > 0.12) {
        this.hitDwell = 0;
        this.hits++;
        this.burst = 1;
        this.newTarget();
        this.trail.length = 0;
        if (!this.demo) sfx('ok');
        this.onHit?.(this.hits);
      }
    } else this.hitDwell = 0;
    this.burst = Math.max(0, this.burst - dt * 2.2);

    // 신경 무리 번쩍임
    const cc = new THREE.Color();
    for (let c = 0; c < 4; c++) {
      const act = Math.min(1, this.rates[c]! / 40);
      for (let k = 0; k < 10; k++) {
        const i = c * 10 + k;
        this.nBright[i] = Math.max(0.0, this.nBright[i]! - dt * 3.2);
        const b = 0.22 + this.nBright[i]! * 2.0 + act * 0.5;
        this.neurons.setColorAt(i, cc.set(CH_COLOR[c]!).multiplyScalar(b));
      }
      const g = this.clusterGlow[c]!;
      (g.material as THREE.SpriteMaterial).opacity = Math.min(0.95, act * 1.1);
      g.scale.setScalar(0.22 + act * 0.5 + Math.sin(this.time * 12 + c) * 0.01);
    }
    if (this.neurons.instanceColor) this.neurons.instanceColor.needsUpdate = true;
    // 해독기 막대
    for (let c = 0; c < 4; c++) {
      const k = Math.min(1, this.rates[c]! / 46);
      this.leds[c]!.scale.y = 0.08 + k * 0.92;
    }
    // 흐름·무선 고리
    for (const f of this.flows) f.update(dt);
    const active = this.thought !== 0 ? 1 : 0.35;
    (this.flows[1]!.material as THREE.ShaderMaterial).uniforms.uOpacity!.value = 0.4 + active * 0.6;
    this.rings.forEach((r, i) => {
      const k = (this.time * 0.7 + i / 3) % 1;
      r.position.x = this.antenna.position.x + k * 0.5;
      r.scale.setScalar(0.06 + k * 0.5);
      (r.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.5 * active;
    });
    (this.antenna.material as THREE.SpriteMaterial).opacity = 0.5 + Math.sin(this.time * 7) * 0.25 * active + 0.2;
    this.beam.update(dt, this.time);
    // 캔버스는 30 Hz
    this.paintAcc += dt;
    if (this.paintAcc > 1 / 30) {
      this.paintAcc = 0;
      this.paintScope();
      this.paintScreen();
    }
  }

  private paintScope(): void {
    const g = this.scopeG;
    g.fillStyle = '#0a0b14';
    g.fillRect(0, 0, SCOPE_W, SCOPE_H);
    const rowH = SCOPE_H / 4;
    const lab = TEXT.cursor.scopeCh;
    const pts = 512;
    for (let c = 0; c < 4; c++) {
      const y0 = c * rowH + rowH / 2;
      const on = this.thought === c + 1;
      g.fillStyle = on ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.02)';
      g.fillRect(0, c * rowH + 3, SCOPE_W, rowH - 6);
      g.font = `800 28px ${FONT}`;
      g.fillStyle = CH_CSS[c]!;
      g.globalAlpha = on ? 1 : 0.7;
      g.textBaseline = 'middle';
      g.fillText(lab[c]!, 16, y0 - 22);
      g.globalAlpha = 1;
      // 파형
      const ys = new Float32Array(pts);
      const sampleRate = pts / WIN;
      const cur = Math.floor(this.time * sampleRate);
      for (let i = 0; i < pts; i++) {
        const s = cur - (pts - 1 - i);
        ys[i] = this.noise[((s % SCOPE_W) + SCOPE_W + c * 37) % SCOPE_W]! * 0.14;
      }
      for (const sp of this.spikes[c]!) {
        const idx = (pts - 1) - (this.time - sp.t) * sampleRate;
        for (let j = -4; j <= 10; j++) {
          const i = Math.round(idx) + j;
          if (i < 0 || i >= pts) continue;
          const tau = (i - idx) / sampleRate; // 초
          const w = -Math.exp(-((tau / 0.012) ** 2)) * 1.0 + 0.45 * Math.exp(-(((tau - 0.03) / 0.03) ** 2));
          ys[i] = ys[i]! + w * sp.a * 0.5;
        }
      }
      g.beginPath();
      for (let i = 0; i < pts; i++) {
        const x = 70 + (i / (pts - 1)) * (SCOPE_W - 90);
        const y = y0 - ys[i]! * (rowH * 0.9);
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokeStyle = CH_CSS[c]!;
      g.globalAlpha = on ? 1 : 0.6;
      g.lineWidth = on ? 3 : 2;
      g.shadowColor = CH_CSS[c]!;
      g.shadowBlur = on ? 10 : 0;
      g.stroke();
      g.shadowBlur = 0;
      g.globalAlpha = 1;
    }
  }

  private paintScreen(): void {
    const g = this.scrG;
    const gr = g.createLinearGradient(0, 0, 0, SH);
    gr.addColorStop(0, '#0d1226');
    gr.addColorStop(1, '#171d3c');
    g.fillStyle = gr;
    g.fillRect(0, 0, SW, SH);
    g.strokeStyle = 'rgba(160,180,255,0.07)';
    g.lineWidth = 1;
    for (let x = 0; x <= SW; x += 40) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, SH);
      g.stroke();
    }
    for (let y = 0; y <= SH; y += 40) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(SW, y);
      g.stroke();
    }
    g.font = `700 18px ${FONT}`;
    g.fillStyle = 'rgba(190,200,255,0.5)';
    g.textBaseline = 'top';
    g.fillText(TEXT.cursor.screenTitle, 14, 10);
    // 목표
    const pulse = (this.time * 1.6) % 1;
    g.strokeStyle = '#ffd36e';
    g.shadowColor = '#ffb347';
    g.shadowBlur = 16;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(this.tx, this.ty, 22, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 2;
    g.globalAlpha = 1 - pulse;
    g.beginPath();
    g.arc(this.tx, this.ty, 22 + pulse * 22, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = '#ffd36e';
    g.beginPath();
    g.arc(this.tx, this.ty, 6, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    // 맞힌 순간의 파문
    if (this.burst > 0) {
      g.strokeStyle = `rgba(125,255,154,${this.burst})`;
      g.lineWidth = 5;
      g.beginPath();
      g.arc(this.cx, this.cy, 20 + (1 - this.burst) * 70, 0, Math.PI * 2);
      g.stroke();
    }
    // 자취
    this.trail.forEach(([x, y], i) => {
      g.fillStyle = `rgba(180,140,255,${(i / this.trail.length) * 0.5})`;
      g.beginPath();
      g.arc(x, y, 4 + (i / this.trail.length) * 3, 0, Math.PI * 2);
      g.fill();
    });
    // 커서(화살표)
    g.save();
    g.translate(this.cx, this.cy);
    g.shadowColor = '#b87dff';
    g.shadowBlur = 14;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, 30);
    g.lineTo(8, 23);
    g.lineTo(14, 36);
    g.lineTo(21, 33);
    g.lineTo(15, 21);
    g.lineTo(25, 20);
    g.closePath();
    g.fillStyle = '#ffffff';
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = '#7c4dff';
    g.stroke();
    g.restore();
    this.scrTex.needsUpdate = true;
    this.scopeTex.needsUpdate = true;
  }
}

// ───────── 체험 ─────────

export class CursorExperience implements Experience {
  private btns: HTMLButtonElement[] = [];
  private meters: { set(k: number, text?: string): void }[] = [];
  private card: { set(big: string, title: string, note?: string): void } | null = null;
  private now: HTMLElement | null = null;
  private dec: HTMLElement | null = null;
  private keyFn: ((e: KeyboardEvent) => void) | null = null;

  constructor(private lab: CursorLab) {}

  enter(x: ExperienceCtx): void {

    const T = TEXT.cursor;
    const lab = this.lab;
    lab.demo = false;
    lab.resetRun();
    lab.thought = 0;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    // 방향 단추(십자)
    const pad = document.createElement('div');
    pad.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:8px 0;';
    const mk = (label: string, d: Thought, col: number, row: number): void => {
      const b = x.panel.button(label, () => this.set(d));
      b.style.gridColumn = String(col);
      b.style.gridRow = String(row);
      b.style.padding = '10px 4px';
      b.style.fontSize = '0.82rem';
      if (d > 0) b.style.borderColor = ['#5fd7ff', '#ffb347', '#7dff9a', '#ff7ac8'][d - 1]!;
      pad.appendChild(b);
      this.btns[d] = b;
    };
    x.panel.body.appendChild(pad);
    mk(T.thinkUp, 3, 2, 1);
    mk(T.thinkLeft, 1, 1, 2);
    mk(T.rest, 0, 2, 2);
    mk(T.thinkRight, 2, 3, 2);
    mk(T.thinkDown, 4, 2, 3);
    this.now = x.panel.text('', 'mk-exp-note');
    this.dec = x.panel.text('', 'mk-exp-note');
    // 무리별 발화율 막대: 두 줄 두 칸으로 촘촘하게(조작 칸을 내리지 않고 보이게)
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:2px 12px;';
    x.panel.body.appendChild(grid);
    for (let c = 0; c < 4; c++) {
      const m = x.panel.meter(T.meterLabels[c]!);
      (m.el.querySelector('b') as HTMLElement).style.background = ['#5fd7ff', '#ffb347', '#7dff9a', '#ff7ac8'][c]!;
      m.el.style.margin = '0';
      grid.appendChild(m.el);
      this.meters.push(m);
    }
    this.card = x.panel.card();
    this.card.set('0', T.hits, T.restHint);
    x.panel.text(T.keys, 'mk-exp-note');
    x.panel.text(T.note, 'mk-exp-note');
    lab.onHit = (n): void => {
      this.card?.set(String(n), T.hits, T.restHint);
      if (n === 5) x.kit.toast(T.winToast, 'ok');
    };
    lab.onThought = (): void => this.sync();
    this.keyFn = (e: KeyboardEvent): void => {
      const map: Record<string, Thought> = { ArrowLeft: 1, ArrowRight: 2, ArrowUp: 3, ArrowDown: 4, ' ': 0 };
      const d = map[e.key];
      if (d === undefined) return;
      e.preventDefault();
      e.stopPropagation();
      this.set(d);
    };
    window.addEventListener('keydown', this.keyFn, true);
    x.focus({ pos: [0.4, 2.3, -6.4 + 6.3], target: [0.4, 1.5, -6.4] }, 1.1);
    x.setOrbitLimits(3.5, 10);
    this.sync();
  }

  private set(d: Thought): void {
    sfx('blip', 0.7);
    this.lab.setThought(d);
  }

  private sync(): void {
    const T = TEXT.cursor;
    this.btns.forEach((b, i) => b?.classList.toggle('mk-btn-primary', i === this.lab.thought));
    if (this.now) this.now.textContent = `${T.thinkingNow}: ${T.thinkNames[this.lab.thought]}`;
  }

  update(): void {
    const T = TEXT.cursor;
    const lab = this.lab;
    this.meters.forEach((m, i) => m.set(lab.rates[i]! / 46, `${Math.round(lab.rates[i]!)}`));
    if (this.dec) this.dec.textContent = `${T.decoded}: ${T.thinkNames[lab.decoded]}`;
  }

  exit(): void {
    if (this.keyFn) window.removeEventListener('keydown', this.keyFn, true);
    this.keyFn = null;
    this.lab.onHit = null;
    this.lab.onThought = null;
    this.lab.demo = true;
    this.lab.thought = 0;
    this.lab.resetRun();
    this.btns = [];
    this.meters = [];
  }
}

