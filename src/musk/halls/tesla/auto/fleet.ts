// 「함대 학습 순환」: 둥근 길을 도는 작은 차들 + 가운데 데이터센터 미니어처.
// ① 영상 모으기(차 → 데이터센터 빛 점) ② 골라내기(주황 점만 남음) ③ 학습(신경망 빛) ④ 시뮬레이션·시험(가상 길) ⑤ 무선 배포(퍼지는 고리 → 차가 초록으로).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../types';
import { darkMetal, emissive, glass, hologram } from '../../../kit/mats';
import { FlowDots, glowSprite } from '../../../kit/fx';
import { mergeStatic } from '../../../kit/merge';
import { css, roundRect } from '../../../kit/text';
import { sfx } from '../../../kit/audio';
import { carFleet, type CarFleet } from './carinst';
import { AUTO } from './data';
import { font } from './uikit';

const F = AUTO.fleet;
const RED = 0xe8333a;
const RING = 1.28;
const NCAR = 10;
const CAR_S = 1 / 34;
const STEP_T = 4.2;

function groundTex(): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const C0 = S / 2;
  const k = C0 / 1.85;
  g.fillStyle = '#20262f';
  g.beginPath();
  g.arc(C0, C0, C0, 0, Math.PI * 2);
  g.fill();
  // 둥근 길
  g.strokeStyle = '#3a3e45';
  g.lineWidth = 0.22 * k;
  g.beginPath();
  g.arc(C0, C0, RING * k, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = '#e8e8e2';
  g.lineWidth = 3;
  for (const r of [RING - 0.1, RING + 0.1]) {
    g.beginPath();
    g.arc(C0, C0, r * k, 0, Math.PI * 2);
    g.stroke();
  }
  g.setLineDash([14, 14]);
  g.strokeStyle = '#f2c230';
  g.beginPath();
  g.arc(C0, C0, RING * k, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  // 가운데 마당 격자
  g.strokeStyle = 'rgba(95,215,255,0.18)';
  g.lineWidth = 1.5;
  for (let x = -0.9; x <= 0.9; x += 0.15) {
    g.beginPath();
    g.moveTo(C0 + x * k, C0 - 0.9 * k);
    g.lineTo(C0 + x * k, C0 + 0.9 * k);
    g.stroke();
    g.beginPath();
    g.moveTo(C0 - 0.9 * k, C0 + x * k);
    g.lineTo(C0 + 0.9 * k, C0 + x * k);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 여러 곡선을 이어 하나처럼(빛 점이 갈래 사이를 건너뛴다) */
class MultiArc extends THREE.Curve<THREE.Vector3> {
  constructor(private arcs: THREE.Curve<THREE.Vector3>[]) {
    super();
  }
  override getPoint(t: number, out = new THREE.Vector3()): THREE.Vector3 {
    const n = this.arcs.length;
    const k = Math.min(n - 1, Math.floor(t * n));
    return this.arcs[k]!.getPoint(t * n - k, out);
  }
}

export class FleetModel {
  readonly object = new THREE.Group();
  step = 0;
  auto = true;
  private stepT = 0;
  private cars: CarFleet;
  private carA = 0;
  private up: FlowDots[] = [];
  private hard: FlowDots[] = [];
  private nn: THREE.Group;
  private nnMat: THREE.LineBasicMaterial;
  private sim: THREE.Group;
  private simDot: THREE.Sprite;
  private waves: THREE.Mesh[] = [];
  private funnel: THREE.Mesh;
  private racks: THREE.MeshStandardMaterial;
  private green = 0;
  private boardG: CanvasRenderingContext2D;
  private boardTex: THREE.CanvasTexture;
  private holoMats: THREE.ShaderMaterial[] = [];
  onStep: ((i: number) => void) | null = null;

  constructor() {
    const o = this.object;
    const ground = new THREE.Mesh(new THREE.CircleGeometry(1.8, 96), new THREE.MeshStandardMaterial({ map: groundTex(), roughness: 0.6, metalness: 0.2 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0.004;
    o.add(ground);
    // 데이터센터
    const dc = new THREE.Group();
    const dm = darkMetal({ color: 0x262b33, rough: 0.35 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.34, 0.5), dm);
    body.position.y = 0.17;
    dc.add(body);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.26), glass(0x203040, 0.55));
    (front.material as THREE.Material).side = THREE.FrontSide;
    front.position.set(0, 0.17, 0.252);
    dc.add(front);
    this.racks = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x5fd7ff, emissiveIntensity: 2 });
    for (let i = 0; i < 7; i++) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.004), this.racks);
      r.position.set(-0.3 + i * 0.1, 0.17, 0.258);
      dc.add(r);
    }
    for (const sx of [-0.22, 0, 0.22]) {
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 20), dm);
      fan.position.set(sx, 0.36, -0.05);
      dc.add(fan);
    }
    const roofLine = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.014, 0.014), emissive(RED, 2.5));
    roofLine.position.set(0, 0.345, 0.255);
    dc.add(roofLine);
    mergeStatic(dc);
    o.add(dc);
    // 차들
    this.cars = carFleet('model3', NCAR, 0xffffff, { spin: true });
    const cols = [0xe8333a, 0xf2f3f5, 0x2b2f36, 0x3a6fd8, 0xc9ced4];
    for (let i = 0; i < NCAR; i++) this.cars.setColor(i, cols[i % cols.length]!);
    o.add(this.cars.group);
    // ① 영상 올리기 빛 점(길 네 곳 → 지붕)
    const roof = new THREE.Vector3(0, 0.4, 0);
    const arcs: THREE.Curve<THREE.Vector3>[] = [];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4;
      const p0 = new THREE.Vector3(Math.cos(a) * RING, 0.08, Math.sin(a) * RING);
      const mid = p0.clone().multiplyScalar(0.55).setY(0.95);
      arcs.push(new THREE.CatmullRomCurve3([p0, mid, roof]));
    }
    // 네 갈래를 한 곡선으로(빛 점 메시 하나)
    const multi = new MultiArc(arcs);
    const d = new FlowDots(multi, { count: 72, color: 0x5fd7ff, size: 0.045, speed: 2.4 });
    o.add(d);
    this.up.push(d);
    const h = new FlowDots(multi, { count: 12, color: 0xffa23a, size: 0.09, speed: 2.4 });
    o.add(h);
    this.hard.push(h);
    // ② 골라내기 고리(깔때기)
    this.funnel = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.014, 8, 48), emissive(0xffa23a, 3));
    this.funnel.rotation.x = Math.PI / 2;
    this.funnel.position.y = 0.55;
    o.add(this.funnel);
    // ③ 신경망 빛(점 3층 + 선)
    this.nn = new THREE.Group();
    this.nn.position.y = 0.95;
    const layersN = [4, 6, 4];
    const nodes: THREE.Vector3[][] = layersN.map((n, li) => Array.from({ length: n }, (_, j) => new THREE.Vector3((li - 1) * 0.3, (j - (n - 1) / 2) * 0.09, 0)));
    const lp: number[] = [];
    for (let li = 0; li < 2; li++) for (const a of nodes[li]!) for (const b of nodes[li + 1]!) lp.push(a.x, a.y, a.z, b.x, b.y, b.z);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    this.nnMat = new THREE.LineBasicMaterial({ color: 0xb07bff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
    this.nn.add(new THREE.LineSegments(lg, this.nnMat));
    const nodeG = new THREE.SphereGeometry(0.022, 12, 8);
    const all = nodes.flat();
    const im = new THREE.InstancedMesh(nodeG, emissive(0xd7b8ff, 4), all.length);
    all.forEach((p, i) => im.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)));
    this.nn.add(im);
    o.add(this.nn);
    // ④ 가상 시험 길(홀로그램 고리 + 달리는 점)
    this.sim = new THREE.Group();
    this.sim.position.y = 0.92;
    const hm = hologram(0x6dff8a, 1.3);
    this.holoMats.push(hm);
    const simRing = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 8, 64), hm);
    simRing.rotation.x = Math.PI / 2;
    simRing.scale.set(1.3, 1, 1);
    this.sim.add(simRing);
    this.simDot = glowSprite(0x9dffb0, 0.12, 1);
    this.sim.add(this.simDot);
    o.add(this.sim);
    // ⑤ 무선 배포 고리
    for (let k = 0; k < 3; k++) {
      const w = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 96), new THREE.MeshBasicMaterial({ color: 0x6dff8a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      w.rotation.x = Math.PI / 2;
      w.position.y = 0.25;
      o.add(w);
      this.waves.push(w);
    }
    // 뒤 판(순환 도해)
    const BW = 1.7;
    const BH = 1.2;
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = Math.round((1024 * BH) / BW);
    this.boardG = cv.getContext('2d')!;
    this.boardTex = new THREE.CanvasTexture(cv);
    this.boardTex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Group();
    board.position.set(0, 0.95, -2.12);
    const bb = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.06, BH + 0.06, 0.05), darkMetal({ color: 0x14171c }));
    bb.position.z = -0.03;
    const bf = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshBasicMaterial({ map: this.boardTex, toneMapped: false }));
    board.add(bb, bf);
    for (const sx of [-1, 1]) {
      const h = 0.95 - BH / 2 + 0.6;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.05), bb.material);
      leg.position.set(sx * (BW / 2 - 0.15), -BH / 2 - h / 2, -0.03);
      board.add(leg);
    }
    mergeStatic(board, [bf]);
    o.add(board);
    this.setStep(0);
  }

  private drawBoard(): void {
    const g = this.boardG;
    const W = g.canvas.width;
    const H = g.canvas.height;
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#0a0d13';
    roundRect(g, 0, 0, W, H, 20);
    g.fill();
    g.strokeStyle = css(RED);
    g.lineWidth = 4;
    roundRect(g, 2, 2, W - 4, H - 4, 18);
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = font(900, 46);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillText(F.title, 34, 28);
    const cx = W / 2;
    const cy = H * 0.56;
    const R = H * 0.3;
    const pos = (i: number): [number, number] => {
      const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
      return [cx + Math.cos(a) * R * 1.45, cy + Math.sin(a) * R];
    };
    // 화살표 고리
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(cx, cy, R * 1.45, R, 0, 0, Math.PI * 2);
    g.stroke();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + ((i + 0.5) / 5) * Math.PI * 2;
      const x = cx + Math.cos(a) * R * 1.45;
      const y = cy + Math.sin(a) * R;
      const tx = -Math.sin(a) * R * 1.45;
      const ty = Math.cos(a) * R;
      const l = Math.hypot(tx, ty);
      g.save();
      g.translate(x, y);
      g.rotate(Math.atan2(ty / l, tx / l));
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath();
      g.moveTo(10, 0);
      g.lineTo(-8, -9);
      g.lineTo(-8, 9);
      g.fill();
      g.restore();
    }
    g.fillStyle = '#5fd7ff';
    g.font = font(800, 30);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(F.center, cx, cy);
    F.ring.forEach((s, i) => {
      const [x, y] = pos(i);
      const on = i === this.step;
      g.font = font(on ? 900 : 700, 28);
      const w = g.measureText(s).width + 64;
      g.fillStyle = on ? css(RED) : '#1a2130';
      roundRect(g, x - w / 2, y - 28, w, 56, 28);
      g.fill();
      g.strokeStyle = on ? '#ffffff' : 'rgba(255,255,255,0.2)';
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = on ? '#ffffff' : '#c9d3e2';
      g.fillText(`${i + 1} ${s}`, x, y + 1);
    });
    this.boardTex.needsUpdate = true;
  }

  setStep(i: number): void {
    this.step = i;
    this.stepT = 0;
    this.drawBoard();
    this.onStep?.(i);
  }

  update(dt: number, t: number): void {
    if (this.auto) {
      this.stepT += dt;
      if (this.stepT > STEP_T) this.setStep((this.step + 1) % 5);
    }
    const st = this.step;
    // 차들이 둥근 길을 돈다(오른쪽 차로)
    this.carA += dt * 0.32;
    if (st === 4) this.green = Math.min(1, this.green + dt * 1.2);
    else this.green = Math.max(0, this.green - dt * 0.8);
    for (let i = 0; i < NCAR; i++) {
      const a = this.carA + (i / NCAR) * Math.PI * 2;
      const r = RING - 0.05;
      this.cars.set(i, Math.cos(a) * r, 0.006, -Math.sin(a) * r, a + Math.PI, CAR_S, (this.carA * r) / (this.cars.wheelR * CAR_S));
    }
    if (this.green > 0.01) {
      const c = new THREE.Color();
      const cols = [0xe8333a, 0xf2f3f5, 0x2b2f36, 0x3a6fd8, 0xc9ced4];
      for (let i = 0; i < NCAR; i++) this.cars.setColor(i, c.set(cols[i % cols.length]!).lerp(new THREE.Color(0x6dff8a), this.green * 0.8).getHex());
    }
    this.cars.commit();
    // 단계별 효과
    for (const d of this.up) {
      d.visible = st === 0 || st === 1;
      (d.material as THREE.ShaderMaterial).uniforms.uOpacity!.value = st === 1 ? 0.25 : 1;
      if (d.visible) d.update(dt);
    }
    for (const d of this.hard) {
      d.visible = st === 1;
      if (d.visible) d.update(dt);
    }
    this.funnel.visible = st === 1;
    this.funnel.rotation.z = t * 2;
    this.nn.visible = st === 2;
    this.nn.rotation.y = t * 0.7;
    this.nnMat.opacity = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(t * 6));
    this.racks.emissiveIntensity = st === 2 ? 3.6 + Math.sin(t * 12) * 1.2 : 1.8;
    this.sim.visible = st === 3;
    const sa = t * 2.2;
    this.simDot.position.set(Math.cos(sa) * 0.39, 0.02, Math.sin(sa) * 0.3);
    for (const m of this.holoMats) m.uniforms.uTime!.value = t;
    this.waves.forEach((w, k) => {
      w.visible = st === 4;
      if (!w.visible) return;
      const ph = (this.stepT * 0.6 + k / 3) % 1;
      w.scale.setScalar(0.3 + ph * 1.4);
      (w.material as THREE.MeshBasicMaterial).opacity = (1 - ph) * 0.9;
    });
  }
}

export class FleetExperience implements Experience {
  private seg: { set(i: number): void } | null = null;
  private card: { set(a: string, b: string, c?: string): void } | null = null;
  private autoBtn: HTMLButtonElement | null = null;
  constructor(private model: FleetModel, private center: () => THREE.Vector3) {}

  enter(x: ExperienceCtx): void {
    const m = this.model;
    m.auto = false;
    const p = x.panel;
    p.title(F.title, AUTO.zone);
    p.text(F.intro);
    this.card = p.card();
    this.seg = p.choices(
      F.steps.map((s) => s.name),
      (i) => {
        m.auto = false;
        this.paintAuto();
        m.setStep(i);
        sfx('blip', 0.6);
      },
      m.step
    );
    this.autoBtn = p.button(F.auto, () => {
      m.auto = !m.auto;
      this.paintAuto();
    });
    p.text(F.principle, 'mk-exp-note');
    p.text(F.outro, 'mk-exp-small');
    m.onStep = (i) => {
      this.seg?.set(i);
      const s = F.steps[i]!;
      this.card?.set(`${i + 1} / 5`, s.name, s.note);
    };
    m.setStep(m.step);
    this.paintAuto();
    const c = this.center();
    x.focus({ pos: [c.x + 0.6, 2.9, c.z + 3.6], target: [c.x, 1.05, c.z - 0.2] }, 1);
    x.setOrbitLimits(2.2, 7);
  }

  private paintAuto(): void {
    if (!this.autoBtn) return;
    this.autoBtn.className = this.model.auto ? 'mk-btn mk-btn-primary' : 'mk-btn';
  }

  update(): void {}

  exit(): void {
    this.model.onStep = null;
    this.model.auto = true; // 걸어 다닐 때는 늘 저절로 돈다
    this.seg = null;
    this.card = null;
    this.autoBtn = null;
  }
}
