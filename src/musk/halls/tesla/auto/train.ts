// 「신경망 가르치기」(이 구역의 주인공): 학생이 운전해 데이터를 모으고 → 브라우저에서 작은 신경망을 실제로 학습 →
// 신경망이 굽은 길 시험장을 한 바퀴 돈다. 곧은 길 데이터만 있으면 굽은 길에서 벗어나는 것이 눈에 보인다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../types';
import type { HallKit } from '../../../kit/hallkit';
import { backdrop } from '../../../kit/env';
import { darkMetal, emissive, matte } from '../../../kit/mats';
import { lightPool } from '../../../kit/fx';
import { sfx } from '../../../kit/audio';
import { css } from '../../../kit/text';
import { buildCar, type CarModel } from '../cars';
import { AUTO } from './data';
import { Track, loopSegs } from './track';
import { TinyNet, type Sample } from './nn';
import { LANE_OUT, MAX_STEER, ROAD_OUT, SPEED, expert, features, newCar, observe, placeCar, stepCar, type Car, type Obs } from './sim';
import { canvas, font, heading, holdButton, row } from './uikit';
import { carFleet, type CarFleet } from './carinst';
import { mergeStatic } from '../../../kit/merge';

const T = AUTO.train;
const RED = 0xe8333a;
const ROAD_W = 6;
/** 사람 반응 시간만큼 뒤의 운전대 각을 그 장면의 정답으로 쓴다 */
const LAG = 0.25;
const MAX_SAMPLES = 6000;
const EPOCHS = 300;

// ───────── 도로 그림 ─────────

function roadTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3a3d42';
  g.fillRect(0, 0, W, H);
  // 아스팔트 알갱이
  for (let i = 0; i < 9000; i++) {
    const v = 40 + Math.random() * 40;
    g.fillStyle = `rgba(${v},${v},${v + 4},0.5)`;
    g.fillRect(Math.random() * W, Math.random() * H, 1.5, 1.5);
  }
  // 갓길(가장자리 어둡게)
  const sh = g.createLinearGradient(0, 0, W, 0);
  sh.addColorStop(0, 'rgba(0,0,0,0.45)');
  sh.addColorStop(0.12, 'rgba(0,0,0,0.1)');
  sh.addColorStop(0.5, 'rgba(0,0,0,0)');
  sh.addColorStop(0.88, 'rgba(0,0,0,0.1)');
  sh.addColorStop(1, 'rgba(0,0,0,0.45)');
  g.fillStyle = sh;
  g.fillRect(0, 0, W, H);
  // 바퀴 자국(가운데 두 줄이 살짝 밝다)
  g.fillStyle = 'rgba(255,255,255,0.035)';
  g.fillRect(W * 0.36, 0, W * 0.06, H);
  g.fillRect(W * 0.58, 0, W * 0.06, H);
  // 차로 선(흰 실선) — 폭 6 m 중 가운데 3.6 m 가 차로
  const lw = (0.15 / ROAD_W) * W;
  g.fillStyle = '#f4f4f0';
  for (const u of [0.2, 0.8]) g.fillRect(u * W - lw / 2, 0, lw, H);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function grassTexture(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#5d7a3a';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 5000; i++) {
    const r = 70 + Math.random() * 50;
    const gg = 100 + Math.random() * 60;
    g.fillStyle = `rgba(${r},${gg},${40 + Math.random() * 30},0.35)`;
    g.fillRect(Math.random() * S, Math.random() * S, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(120, 120);
  t.anisotropy = 8;
  return t;
}

/** 중심선을 따라 띠(도로) 메시. scale 은 모형 탁자용 */
export function roadMesh(track: Track, mat: THREE.Material, width = ROAD_W, y = 0.02): THREE.Mesh {
  const n = track.count + (track.closed ? 1 : 0);
  const pos = new Float32Array(n * 2 * 3);
  const uv = new Float32Array(n * 2 * 2);
  for (let j = 0; j < n; j++) {
    const p = track.pt(j);
    const lx = Math.cos(p.th);
    const lz = -Math.sin(p.th);
    const s = track.closed && j === n - 1 ? track.length : p.s;
    for (let k = 0; k < 2; k++) {
      const side = k === 0 ? 1 : -1; // 왼쪽(u=0) / 오른쪽(u=1)
      const o = (j * 2 + k) * 3;
      pos[o] = p.x + lx * side * (width / 2);
      pos[o + 1] = y;
      pos[o + 2] = p.z + lz * side * (width / 2);
      uv[(j * 2 + k) * 2] = k;
      uv[(j * 2 + k) * 2 + 1] = s / 8;
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < n - 1; j++) {
    const a = j * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); // 위(+y)를 보게
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}

export function makeTracks(): { loop: Track; straight: Track } {
  const loop = new Track(loopSegs(), { x: 0, z: 0, th: Math.PI / 2 }, true);
  let minZ = Infinity;
  for (const p of loop.pts) minZ = Math.min(minZ, p.z);
  // 곧은 길 연습장: 시험장 북쪽에 나란히(+x 방향 150 m)
  const straight = new Track([[150, 0]], { x: -30, z: minZ - 34, th: Math.PI / 2 }, false, 0.25, 0);
  return { loop, straight };
}

// ───────── 신경망 그림 ─────────

export function drawNet(g: CanvasRenderingContext2D, net: TinyNet, x0: number, y0: number, w: number, h: number, o: { inputs?: readonly number[]; labels?: boolean; dark?: boolean } = {}): void {
  const nH = net.nH;
  const lx = x0 + (o.labels ? w * 0.3 : w * 0.12);
  const hx = x0 + w * (o.labels ? 0.6 : 0.5);
  const ox = x0 + w * (o.labels ? 0.86 : 0.88);
  const iy = (i: number): number => y0 + h * (0.22 + i * 0.28);
  const hy = (j: number): number => y0 + h * (0.08 + (j * 0.84) / (nH - 1));
  const oy = y0 + h * 0.5;
  let act: number[] | null = null;
  let out = 0;
  if (o.inputs) {
    out = net.forward(o.inputs);
    act = net.hAct.slice();
  }
  const line = (ax: number, ay: number, bx: number, by: number, wgt: number, live: number): void => {
    const a = Math.min(1, Math.abs(wgt) / 1.6);
    g.strokeStyle = wgt >= 0 ? `rgba(95,190,255,${0.15 + a * 0.75 + live * 0.2})` : `rgba(255,140,70,${0.15 + a * 0.75 + live * 0.2})`;
    g.lineWidth = 0.4 + a * 4.2;
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(bx, by);
    g.stroke();
  };
  for (let j = 0; j < nH; j++) for (let i = 0; i < 3; i++) line(lx, iy(i), hx, hy(j), net.w1[j]![i]!, act ? Math.abs(act[j]!) : 0);
  for (let j = 0; j < nH; j++) line(hx, hy(j), ox, oy, net.w2[j]!, act ? Math.abs(act[j]!) : 0);
  const node = (x: number, y: number, r: number, v: number): void => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    const k = Math.min(1, Math.abs(v));
    g.fillStyle = v >= 0 ? `rgba(${40 + k * 55},${60 + k * 130},${90 + k * 165},1)` : `rgba(${90 + k * 165},${60 + k * 80},${40 + k * 30},1)`;
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.stroke();
  };
  for (let i = 0; i < 3; i++) node(lx, iy(i), h * 0.055 + 2, o.inputs ? o.inputs[i]! : 0.2);
  for (let j = 0; j < nH; j++) node(hx, hy(j), h * 0.04 + 1.5, act ? act[j]! : 0.15);
  node(ox, oy, h * 0.07 + 2, o.inputs ? out : 0.2);
  if (o.labels) {
    g.fillStyle = o.dark ? '#222' : '#cfd8e6';
    g.font = font(700, 10.5);
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    T.inputs.forEach((s, i) => g.fillText(s, lx - h * 0.08 - 4, iy(i)));
    g.textAlign = 'left';
    g.fillText(T.output, ox - 8, oy + h * 0.15);
  }
}

// ───────── 체험 ─────────

type Mode = 'idle' | 'drive' | 'demo' | 'train' | 'test';
interface Rec extends Sample {
  kap: number;
  curve: boolean;
}

export class TrainExperience implements Experience {
  private x: ExperienceCtx | null = null;
  private world: THREE.Group | null = null;
  private sky: THREE.Mesh | null = null;
  private sun: THREE.DirectionalLight | null = null;
  private car: CarModel | null = null;
  private wheelR = 0.34;
  private trail: THREE.Line | null = null;
  private trailN = 0;
  private marks: THREE.InstancedMesh | null = null;
  private markN = 0;
  private tracks = makeTracks();
  private road: 'straight' | 'loop' = 'loop';
  private sim: Car = newCar(this.tracks.loop, 0);
  private obs: Obs | null = null;
  private mode: Mode = 'idle';
  private data: Rec[] = [];
  private pend: { r: Rec; due: number }[] = [];
  private net = new TinyNet(8, 7);
  private trained = false;
  private losses: number[] = [];
  private keyL = false;
  private keyR = false;
  private btnL = false;
  private btnR = false;
  private simT = 0;
  private recAcc = 0;
  private speedMul = 1;
  private view = 0;
  private camPos = new THREE.Vector3();
  private camTgt = new THREE.Vector3();
  private camInit = false;
  private camHold = 0;
  private wasOut = false;
  private outs = 0;
  private off = 0;
  private sumE = 0;
  private nE = 0;
  private flash = 0;
  private savedFog: THREE.Fog | THREE.FogExp2 | null = null;
  // DOM
  private ui: {
    card: { set(a: string, b: string, c?: string): void };
    hist: ReturnType<typeof canvas>;
    loss: ReturnType<typeof canvas>;
    netc: ReturnType<typeof canvas>;
    epoch: HTMLElement;
    result: { el: HTMLElement; set(a: string, b: string, c?: string): void };
    hint: HTMLElement;
    driveBtn: HTMLButtonElement;
    demoBtn: HTMLButtonElement;
    learnBtn: HTMLButtonElement;
    runBtn: HTMLButtonElement;
    roadSeg: { set(i: number): void };
    hud: HTMLElement;
    tag: HTMLElement;
    gauge: { el: HTMLCanvasElement; g: CanvasRenderingContext2D };
    map: { el: HTMLCanvasElement; g: CanvasRenderingContext2D };
    holds: HTMLElement;
  } | null = null;

  constructor(private kit: HallKit) {}

  // ── 전용 장면 ──
  private buildWorld(): THREE.Group {
    const w = new THREE.Group();
    w.name = 'auto:train-world';
    w.visible = false;
    const hemi = new THREE.HemisphereLight(0xdcebff, 0x55663f, 1.25);
    w.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
    sun.position.set(30, 60, 20);
    if (this.kit.quality === 'high') {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      const sc = sun.shadow.camera;
      sc.left = sc.bottom = -14;
      sc.right = sc.top = 14;
      sc.near = 10;
      sc.far = 120;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.04;
    }
    w.add(sun, sun.target);
    this.sun = sun;
    const sky = backdrop('day', { radius: 190 });
    w.add(sky);
    this.sky = sky;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 0.95, metalness: 0 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    w.add(ground);
    const roadMat = new THREE.MeshStandardMaterial({ map: roadTexture(), roughness: 0.82, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1 });
    w.add(roadMesh(this.tracks.loop, roadMat), roadMesh(this.tracks.straight, roadMat));
    // 출발선(바둑판 띠)
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 16;
    const cg = cv.getContext('2d')!;
    for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) {
      cg.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f4';
      cg.fillRect(i * 8, j * 8, 8, 8);
    }
    const ct = new THREE.CanvasTexture(cv);
    ct.colorSpace = THREE.SRGBColorSpace;
    for (const tr of [this.tracks.loop, this.tracks.straight]) {
      const p = tr.pt(0);
      const line = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W * 0.62, 0.8), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }));
      line.rotation.set(-Math.PI / 2, 0, p.th + Math.PI / 2);
      line.position.set(p.x, 0.03, p.z);
      w.add(line);
    }
    // 곧은 길 끝 표지(빨간 띠)
    {
      const e = this.tracks.straight.pt(this.tracks.straight.count - 1);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W, 0.9, 0.3), new THREE.MeshStandardMaterial({ color: RED, roughness: 0.5 }));
      bar.position.set(e.x + 4, 0.45, e.z);
      bar.rotation.y = e.th;
      w.add(bar);
    }
    // 나무(도로에서 떨어진 곳만)
    const pts = [...this.tracks.loop.pts.filter((_, i) => i % 8 === 0), ...this.tracks.straight.pts.filter((_, i) => i % 8 === 0)];
    const far = (x: number, z: number, d: number): boolean => pts.every((p) => (p.x - x) ** 2 + (p.z - z) ** 2 > d * d);
    const spots: [number, number, number][] = [];
    let seed = 11;
    const rnd = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let k = 0; k < 900 && spots.length < 160; k++) {
      const x = -110 + rnd() * 240;
      const z = -110 + rnd() * 200;
      if (far(x, z, 9)) spots.push([x, z, 0.7 + rnd() * 0.7]);
    }
    const trunkG = new THREE.CylinderGeometry(0.18, 0.26, 2.2, 7);
    trunkG.translate(0, 1.1, 0);
    const crownG = new THREE.IcosahedronGeometry(1.9, 1);
    crownG.scale(1, 1.35, 1);
    crownG.translate(0, 3.6, 0);
    const trunks = new THREE.InstancedMesh(trunkG, matte(0x5a4030), spots.length);
    const crowns = new THREE.InstancedMesh(crownG, new THREE.MeshStandardMaterial({ color: 0x3f6b2c, roughness: 0.9, flatShading: true }), spots.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    spots.forEach(([x, z, s], i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6);
      m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s));
      trunks.setMatrixAt(i, m4);
      crowns.setMatrixAt(i, m4);
      crowns.setColorAt(i, new THREE.Color().setHSL(0.26 + rnd() * 0.06, 0.45, 0.25 + rnd() * 0.1));
    });
    trunks.castShadow = crowns.castShadow = true;
    w.add(trunks, crowns);
    // 차
    const car = buildCar('model3', { color: RED });
    this.car = car;
    car.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.castShadow = true;
    });
    for (const f of car.frontWheels) f.rotation.order = 'YXZ';
    const wb = new THREE.Box3().setFromObject(car.wheels[0] ?? car.group);
    this.wheelR = Math.max(0.2, (wb.max.y - wb.min.y) / 2);
    w.add(car.group);
    // 자국(오차 색)
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6000 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(6000 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    tg.setDrawRange(0, 0);
    this.trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95 }));
    this.trail.frustumCulled = false;
    w.add(this.trail);
    // 벗어난 곳 표시(빨간 고리)
    const ring = new THREE.TorusGeometry(1.4, 0.16, 8, 32);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, 0.1, 0);
    this.marks = new THREE.InstancedMesh(ring, emissive(0xff3030, 3), 60);
    this.marks.count = 0;
    this.marks.frustumCulled = false;
    w.add(this.marks);
    this.kit.root.add(w);
    return w;
  }

  // ── 조작 칸 ──
  enter(x: ExperienceCtx): void {
    this.x = x;
    if (!this.world) this.world = this.buildWorld();
    x.isolate(this.world);
    const sc = this.kit.scene;
    this.savedFog = sc.fog;
    sc.fog = new THREE.Fog(0xc9dbea, 70, 185);
    const p = x.panel;
    p.title(T.title, AUTO.zone);
    p.text(T.intro);
    heading(p, T.step1);
    this.ui = null;
    const roadSeg = p.choices(T.roads, (i) => this.setRoad(i === 0 ? 'straight' : 'loop'), this.road === 'straight' ? 0 : 1);
    const driveBtn = p.button(T.drive, () => this.toggleDrive(), true);
    const demoBtn = p.button(T.demo, () => this.toggleDemo());
    row(p, driveBtn, demoBtn);
    const card = p.card();
    const hist = canvas(p, 78);
    const clear = p.button(T.clear, () => {
      this.data = [];
      this.pend = [];
      this.trained = false;
      this.losses = [];
      this.net.reset();
      sfx('close', 0.6);
      this.refresh();
    });
    clear.style.alignSelf = 'flex-start';
    heading(p, T.step2);
    const learnBtn = p.button(T.learn, () => this.startTrain(), true);
    const epoch = p.text('', 'mk-exp-small');
    const loss = canvas(p, 96);
    const netc = canvas(p, 150);
    heading(p, T.step3);
    const runBtn = p.button(T.run, () => this.toggleTest(), true);
    const resultCard = p.card();
    resultCard.el.style.display = 'none';
    const hint = p.text('', 'mk-exp-note');
    p.choices(T.views, (i) => (this.view = i), this.view);
    p.choices(T.speeds, (i) => (this.speedMul = i === 0 ? 1 : 3), this.speedMul === 1 ? 0 : 1);
    p.text([T.principle, T.outro], 'mk-exp-small');

    // 화면 위 계기(차로 중심 오차·운전대·작은 지도)와 터치 운전대
    const narrow = window.innerWidth <= 760;
    const hud = document.createElement('div');
    hud.style.cssText = `position:absolute;left:12px;${narrow ? 'top:64px' : 'bottom:12px'};width:232px;padding:10px;border-radius:16px;background:rgba(10,14,22,0.78);border:1px solid rgba(255,255,255,0.12);backdrop-filter:blur(10px);pointer-events:none;color:#fff;`;
    const tag = document.createElement('div');
    tag.style.cssText = 'font-size:13px;font-weight:900;margin-bottom:6px;min-height:16px;';
    hud.appendChild(tag);
    const mk = (h: number): { el: HTMLCanvasElement; g: CanvasRenderingContext2D } => {
      const c = document.createElement('canvas');
      c.width = 424;
      c.height = h * 2;
      c.style.cssText = `width:212px;height:${h}px;display:block;`;
      hud.appendChild(c);
      const g = c.getContext('2d')!;
      g.scale(2, 2);
      return { el: c, g };
    };
    const gauge = mk(64);
    const map = mk(narrow ? 0 : 118);
    if (narrow) map.el.style.display = 'none';
    x.layer.appendChild(hud);
    const holds = document.createElement('div');
    holds.style.cssText = `position:absolute;${narrow ? 'top:64px;right:12px;flex-direction:column' : 'bottom:12px;left:262px'};display:none;gap:10px;pointer-events:none;`;
    holds.append(
      holdButton(T.left, (d) => (this.btnL = d)),
      holdButton(T.right, (d) => (this.btnR = d))
    );
    x.layer.appendChild(holds);
    this.ui = { card, hist, loss, netc, epoch, result: resultCard, hint, driveBtn, demoBtn, learnBtn, runBtn, roadSeg, hud, tag, gauge, map, holds };
    window.addEventListener('keydown', this.kd);
    window.addEventListener('keyup', this.ku);
    x.setOrbitLimits(4, 60);
    this.setMode('idle');
    this.placeAtStart();
    this.camInit = false;
    this.refresh();
  }

  private kd = (e: KeyboardEvent): void => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keyL = true;
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keyR = true;
  };
  private ku = (e: KeyboardEvent): void => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keyL = false;
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keyR = false;
  };

  private get track(): Track {
    return this.road === 'loop' ? this.tracks.loop : this.tracks.straight;
  }

  private setRoad(r: 'straight' | 'loop'): void {
    if (this.mode === 'test' || this.mode === 'train') {
      this.ui?.roadSeg.set(this.road === 'straight' ? 0 : 1);
      return;
    }
    this.road = r;
    if (this.mode === 'drive' || this.mode === 'demo') this.setMode('idle');
    this.placeAtStart();
    this.camInit = false;
    sfx('blip', 0.6);
  }

  private placeAtStart(): void {
    placeCar(this.sim, this.track, 0);
    this.sim.dist = 0;
    this.obs = observe(this.sim, this.track);
    this.clearTrail();
  }

  private clearTrail(): void {
    this.trailN = 0;
    this.trail?.geometry.setDrawRange(0, 0);
  }

  private setMode(m: Mode): void {
    this.mode = m;
    const u = this.ui;
    if (!u) return;
    u.driveBtn.textContent = m === 'drive' ? T.stop : T.drive;
    u.demoBtn.textContent = m === 'demo' ? T.stop : T.demo;
    u.runBtn.textContent = m === 'test' ? T.stopRun : T.run;
    u.learnBtn.textContent = m === 'train' ? T.learning : T.learn;
    u.learnBtn.disabled = m === 'train';
    u.holds.style.display = m === 'drive' ? 'flex' : 'none';
    u.tag.textContent = m === 'drive' ? T.rec : m === 'demo' ? T.demoTag : m === 'test' ? T.aiTag : '';
    u.tag.style.color = m === 'test' ? '#5fd7ff' : '#ff6b6b';
  }

  private toggleDrive(): void {
    if (this.mode === 'drive') {
      this.setMode('idle');
      sfx('close', 0.6);
      return;
    }
    if (this.mode === 'test' || this.mode === 'train') return;
    this.setMode('drive');
    this.placeAtStart();
    this.pend = [];
    sfx('ok', 0.6);
  }

  private toggleDemo(): void {
    if (this.mode === 'demo') {
      this.setMode('idle');
      return;
    }
    if (this.mode === 'test' || this.mode === 'train') return;
    this.setMode('demo');
    this.placeAtStart();
    this.simT = 0;
    sfx('ok', 0.6);
  }

  private startTrain(): void {
    if (!this.data.length) {
      this.showHint(T.noData);
      sfx('wrong', 0.6);
      return;
    }
    if (this.mode === 'drive' || this.mode === 'demo' || this.mode === 'test') this.setMode('idle');
    this.net.reset(7);
    this.losses = [];
    this.trained = false;
    this.setMode('train');
    sfx('whoosh', 0.5);
  }

  private toggleTest(): void {
    if (this.mode === 'test') {
      this.setMode('idle');
      return;
    }
    if (!this.trained) {
      this.showHint(this.data.length ? T.notTrained : T.noData);
      sfx('wrong', 0.6);
      return;
    }
    if (this.mode === 'train') return;
    this.road = 'loop';
    this.ui?.roadSeg.set(1);
    this.placeAtStart();
    this.outs = this.off = this.sumE = this.nE = 0;
    this.wasOut = false;
    this.markN = 0;
    if (this.marks) this.marks.count = 0;
    this.camInit = false;
    if (this.ui) this.ui.result.el.style.display = 'none';
    this.setMode('test');
    sfx('ok', 0.7);
  }

  private showHint(s: string): void {
    if (this.ui) this.ui.hint.innerHTML = `<p>${s}</p>`;
  }

  // ── 한 걸음 ──
  private steerCmd(dt: number): number {
    const c = this.sim;
    const o = this.obs!;
    if (this.mode === 'drive') {
      const l = this.keyL || this.btnL;
      const r = this.keyR || this.btnR;
      if (l && !r) return c.steer + 0.7 * dt;
      if (r && !l) return c.steer - 0.7 * dt;
      return c.steer - Math.sign(c.steer) * Math.min(Math.abs(c.steer), 0.25 * dt);
    }
    if (this.mode === 'demo') {
      const t = this.simT;
      return expert(o) + 0.12 * Math.sin(0.8 * t) + 0.07 * Math.sin(2.3 * t + 1);
    }
    if (this.mode === 'test') return this.net.forward(features(o)) * MAX_STEER;
    return 0;
  }

  private step(dt: number): void {
    const tr = this.track;
    const c = this.sim;
    if (this.mode === 'idle' || this.mode === 'train') return;
    const cmd = this.steerCmd(dt);
    stepCar(c, cmd, dt);
    this.simT += dt;
    const o = observe(c, tr);
    this.obs = o;
    const ae = Math.abs(o.e);
    // 기록(운전·모범 운전)
    if (this.mode === 'drive' || this.mode === 'demo') {
      this.recAcc += dt;
      if (this.recAcc >= 0.1) {
        this.recAcc = 0;
        if (ae < 2 && this.data.length < MAX_SAMPLES) {
          const r: Rec = { x: features(o), y: 0, kap: o.kap, curve: Math.abs(o.kap) > 0.02 };
          if (this.mode === 'demo') {
            r.y = clampY(expert(o) / MAX_STEER);
            this.data.push(r);
          } else this.pend.push({ r, due: this.simT + LAG });
        }
      }
      while (this.pend.length && this.pend[0]!.due <= this.simT) {
        const q = this.pend.shift()!;
        q.r.y = clampY(c.steer / MAX_STEER);
        if (this.data.length < MAX_SAMPLES) this.data.push(q.r);
      }
    }
    if (this.mode === 'test') {
      this.sumE += ae;
      this.nE++;
      if (ae > LANE_OUT && !this.wasOut) {
        this.outs++;
        this.wasOut = true;
        this.flash = 1;
      }
      if (ae < LANE_OUT * 0.7) this.wasOut = false;
    }
    // 도로 밖 → 표시하고 도로로 되돌린다
    if (ae > ROAD_OUT) {
      if (this.mode === 'test') {
        this.off++;
        this.addMark(c.x, c.z);
      }
      sfx('wrong', 0.6);
      this.flash = 1.5;
      placeCar(c, tr, o.i + 16);
      this.obs = observe(c, tr);
      this.pend = [];
    }
    // 곧은 길 끝 → 처음으로
    if (!tr.closed && o.i >= tr.count - 24) {
      placeCar(c, tr, 0);
      this.obs = observe(c, tr);
      this.pend = [];
      this.clearTrail();
      if (this.mode === 'demo') this.finishDemo();
    }
    if (tr.closed && c.dist >= tr.length) {
      if (this.mode === 'test') this.finishTest();
      else if (this.mode === 'demo') this.finishDemo();
      else {
        c.dist = 0;
        this.clearTrail();
      }
    }
  }

  private finishDemo(): void {
    this.setMode('idle');
    sfx('ok', 0.7);
    this.refresh();
  }

  private finishTest(): void {
    this.setMode('idle');
    const mean = Math.round((this.sumE / Math.max(1, this.nE)) * 100);
    const [a, b, c] = T.resultCard(this.outs, this.off, mean);
    if (this.ui) {
      this.ui.result.el.style.display = '';
      this.ui.result.set(a, b, c);
    }
    const bad = this.off > 0 || this.outs > 2;
    this.showHint(bad ? T.afterFail : T.afterOk);
    sfx(bad ? 'wrong' : 'badge', 0.8);
  }

  private addMark(x: number, z: number): void {
    const m = this.marks;
    if (!m || this.markN >= 60) return;
    m.setMatrixAt(this.markN++, new THREE.Matrix4().makeTranslation(x, 0, z));
    m.count = this.markN;
    m.instanceMatrix.needsUpdate = true;
  }

  private pushTrail(): void {
    const t = this.trail;
    if (!t || !this.obs) return;
    if (this.trailN >= 6000) this.trailN = 0;
    const pos = t.geometry.getAttribute('position') as THREE.BufferAttribute;
    const col = t.geometry.getAttribute('color') as THREE.BufferAttribute;
    const ae = Math.abs(this.obs.e);
    const c = ae < 0.45 ? [0.25, 1, 0.45] : ae < LANE_OUT ? [1, 0.85, 0.2] : [1, 0.2, 0.2];
    pos.setXYZ(this.trailN, this.sim.x, 0.06, this.sim.z);
    col.setXYZ(this.trailN, c[0]!, c[1]!, c[2]!);
    this.trailN++;
    pos.needsUpdate = col.needsUpdate = true;
    t.geometry.setDrawRange(0, this.trailN);
  }

  update(dt: number, _t: number): void {
    if (!this.x || !this.world) return;
    const h = Math.min(dt, 0.05);
    // 학습: 한 장면에 몇 번씩(오차 그래프가 자라는 모습이 보이게)
    if (this.mode === 'train') {
      for (let k = 0; k < 5 && this.net.epochs < EPOCHS; k++) this.losses.push(this.net.epoch(this.data, 0.03));
      if (this.net.epochs >= EPOCHS) {
        this.trained = true;
        this.setMode('idle');
        sfx('ok', 0.8);
      }
      this.drawTrain();
    } else {
      const sub = this.mode === 'idle' ? 0 : this.speedMul * 2;
      let trailTick = false;
      for (let k = 0; k < sub; k++) {
        this.step(h / 2);
        trailTick = true;
      }
      if (trailTick && (this.mode === 'test' || this.mode === 'drive' || this.mode === 'demo')) this.pushTrail();
      if (sub && (this.mode === 'drive' || this.mode === 'demo') && Math.round(this.simT * 10) % 5 === 0) this.refresh();
      if (this.mode === 'test') this.drawNetLive();
    }
    this.flash = Math.max(0, this.flash - h * 1.5);
    this.placeCarModel(h);
    this.updateCamera(h);
    this.drawHud();
  }

  private placeCarModel(dt: number): void {
    const car = this.car;
    if (!car) return;
    const c = this.sim;
    car.group.position.set(c.x, 0, c.z);
    car.group.rotation.y = c.yaw;
    const moving = this.mode === 'drive' || this.mode === 'demo' || this.mode === 'test';
    const spin = moving ? ((SPEED * this.speedMul) / this.wheelR) * dt : 0;
    for (const w of car.wheels) w.rotation.x += spin;
    for (const f of car.frontWheels) f.rotation.y = c.steer;
    if (this.sun) {
      this.sun.position.set(c.x + 30, 60, c.z + 20);
      this.sun.target.position.set(c.x, 0, c.z);
    }
    this.sky?.position.set(c.x, 0, c.z);
  }

  private updateCamera(dt: number): void {
    const x = this.x!;
    const c = this.sim;
    const fx = Math.sin(c.yaw);
    const fz = Math.cos(c.yaw);
    const want = new THREE.Vector3();
    const tgt = new THREE.Vector3();
    if (this.view === 0) {
      want.set(c.x - fx * 10.5, 4.6, c.z - fz * 10.5);
      tgt.set(c.x + fx * 7, 0.9, c.z + fz * 7);
    } else {
      want.set(c.x - fx * 10, 42, c.z - fz * 10);
      tgt.set(c.x + fx * 6, 0, c.z + fz * 6);
    }
    if (!this.camInit) {
      this.camPos.copy(want);
      this.camTgt.copy(tgt);
      this.camInit = true;
      this.camHold = 0.9;
      x.focus({ pos: want.toArray() as [number, number, number], target: tgt.toArray() as [number, number, number] }, 0.9);
      return;
    }
    if (this.camHold > 0) {
      this.camHold -= dt;
      this.camPos.copy(want);
      this.camTgt.copy(tgt);
      if (this.camHold > 0) return;
    }
    const k = 1 - Math.exp(-dt * 3.5);
    this.camPos.lerp(want, k);
    this.camTgt.lerp(tgt, 1 - Math.exp(-dt * 6));
    x.focus({ pos: this.camPos.toArray() as [number, number, number], target: this.camTgt.toArray() as [number, number, number] }, 0.01);
  }

  // ── 그림 ──
  private refresh(): void {
    const u = this.ui;
    if (!u) return;
    const s = this.data.filter((d) => !d.curve).length;
    const c = this.data.length - s;
    const [a, b, n] = T.dataCard(s, c);
    u.card.set(a, b, n);
    // 굽음 막대그래프(오른쪽 굽음 … 곧음 … 왼쪽 굽음)
    const { g, w, h } = u.hist;
    g.clearRect(0, 0, w, h);
    const bins = new Array<number>(9).fill(0);
    for (const d of this.data) bins[Math.max(0, Math.min(8, Math.round(d.kap * 50) + 4))]!++;
    const mx = Math.max(1, ...bins);
    const bw = (w - 24) / 9;
    bins.forEach((v, i) => {
      const bh = (v / mx) * (h - 34);
      g.fillStyle = i === 4 ? '#8fa3bf' : '#ff6b6b';
      g.fillRect(12 + i * bw + 3, h - 18 - bh, bw - 6, Math.max(1, bh));
    });
    g.fillStyle = '#9fb0c8';
    g.font = font(700, 10);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillText(T.histEnds[0]!, 10, h - 14);
    g.textAlign = 'center';
    g.fillText(T.histEnds[1]!, w / 2, h - 14);
    g.textAlign = 'right';
    g.fillText(T.histEnds[2]!, w - 10, h - 14);
    g.textAlign = 'left';
    g.fillStyle = '#cfd8e6';
    g.fillText(T.histTitle, 10, 4);
    // 도움말
    if (this.mode !== 'test') {
      if (!this.data.length) this.showHint(T.noData);
      else if (c < 40) this.showHint(T.hintNoCurve);
      else if (this.data.length < 250) this.showHint(T.hintFew);
      else this.showHint(T.hintGood);
    }
    this.drawTrain();
  }

  private drawTrain(): void {
    const u = this.ui;
    if (!u) return;
    // 오차 그래프
    const { g, w, h } = u.loss;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#cfd8e6';
    g.font = font(700, 10);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillText(T.lossTitle, 10, 6);
    const L = this.losses;
    if (L.length > 1) {
      const top = Math.max(...L.slice(0, 5));
      g.strokeStyle = '#ff6b6b';
      g.lineWidth = 2;
      g.beginPath();
      L.forEach((v, i) => {
        const px = 10 + (i / (EPOCHS - 1)) * (w - 20);
        const py = h - 8 - (Math.sqrt(v / top) || 0) * (h - 30);
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      });
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.15)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(10, h - 8);
    g.lineTo(w - 10, h - 8);
    g.stroke();
    u.epoch.innerHTML = `<p>${L.length ? T.epoch(this.net.epochs, L[L.length - 1]!) : ''}</p>`;
    this.drawNetPanel();
  }

  private drawNetPanel(inputs?: readonly number[]): void {
    const u = this.ui;
    if (!u) return;
    const { g, w, h } = u.netc;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#cfd8e6';
    g.font = font(700, 10);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillText(T.netTitle, 10, 6);
    drawNet(g, this.net, 6, 22, w - 12, h - 28, { inputs, labels: true });
  }

  private liveTick = 0;
  private drawNetLive(): void {
    if (++this.liveTick % 3 || !this.obs) return;
    this.drawNetPanel(features(this.obs));
  }

  private drawHud(): void {
    const u = this.ui;
    if (!u || !this.obs) return;
    const o = this.obs;
    // 오차 계기
    {
      const { g } = u.gauge;
      const W = 212;
      const H = 64;
      g.clearRect(0, 0, W, H);
      const cx = W / 2 - 22;
      const sc = (W - 70) / 2 / 3; // ±3 m
      const ae = Math.abs(o.e);
      g.fillStyle = '#9fb0c8';
      g.font = font(700, 10);
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(T.gauge, 2, 0);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(cx - 3 * sc, 18, 6 * sc, 22);
      g.fillStyle = 'rgba(95,215,120,0.25)';
      g.fillRect(cx - LANE_OUT * sc, 18, 2 * LANE_OUT * sc, 22);
      g.fillStyle = '#f4f4f0';
      g.fillRect(cx - 1.8 * sc - 1, 16, 2, 26);
      g.fillRect(cx + 1.8 * sc - 1, 16, 2, 26);
      // 왼쪽 = +e → 화면 왼쪽
      const nx = cx - Math.max(-3, Math.min(3, o.e)) * sc;
      g.fillStyle = ae < 0.45 ? '#5fe07a' : ae < LANE_OUT ? '#ffd23f' : '#ff4040';
      g.beginPath();
      g.moveTo(nx, 14);
      g.lineTo(nx - 6, 6);
      g.lineTo(nx + 6, 6);
      g.fill();
      g.fillRect(nx - 2, 14, 4, 30);
      g.textAlign = 'center';
      g.font = font(800, 11);
      g.fillStyle = this.flash > 0 ? `rgba(255,80,80,${Math.min(1, this.flash)})` : '#cfd8e6';
      g.fillText(this.flash > 0 ? (this.flash > 1 ? T.roadOut : T.laneOut) : `${(ae * 100).toFixed(0)} cm`, cx, 46);
      // 운전대
      const wx = W - 26;
      const wy = 34;
      g.save();
      g.translate(wx, wy);
      g.rotate(-this.sim.steer * 6);
      g.strokeStyle = '#e8edf5';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, 0, 17, 0, Math.PI * 2);
      g.stroke();
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-16, 2);
      g.lineTo(16, 2);
      g.moveTo(0, 2);
      g.lineTo(0, 16);
      g.stroke();
      g.fillStyle = '#ff6b6b';
      g.fillRect(-2, -19, 4, 6);
      g.restore();
      g.fillStyle = '#9fb0c8';
      g.font = font(700, 9);
      g.fillText(T.wheel, wx, 54);
    }
    // 작은 지도
    if (u.map.el.style.display !== 'none') {
      const { g } = u.map;
      const W = 212;
      const H = 118;
      g.clearRect(0, 0, W, H);
      let x0 = Infinity;
      let x1 = -Infinity;
      let z0 = Infinity;
      let z1 = -Infinity;
      for (const tr of [this.tracks.loop, this.tracks.straight])
        for (const p of tr.pts) {
          x0 = Math.min(x0, p.x);
          x1 = Math.max(x1, p.x);
          z0 = Math.min(z0, p.z);
          z1 = Math.max(z1, p.z);
        }
      const sc = Math.min((W - 16) / (x1 - x0), (H - 16) / (z1 - z0));
      const ox = (W - (x1 - x0) * sc) / 2;
      const oz = (H - (z1 - z0) * sc) / 2;
      // 위에서 본 모습: +x → 화면 오른쪽, +z → 화면 아래
      const P = (x: number, z: number): [number, number] => [ox + (x - x0) * sc, oz + (z - z0) * sc];
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (const tr of [this.tracks.loop, this.tracks.straight]) {
        const on = tr === this.track;
        g.strokeStyle = on ? 'rgba(220,228,240,0.9)' : 'rgba(220,228,240,0.35)';
        g.lineWidth = 5;
        g.beginPath();
        tr.pts.forEach((p, i) => {
          if (i % 6) return;
          const [a, b] = P(p.x, p.z);
          if (i === 0) g.moveTo(a, b);
          else g.lineTo(a, b);
        });
        if (tr.closed) g.closePath();
        g.stroke();
      }
      // 벗어난 곳
      if (this.marks) {
        const m4 = new THREE.Matrix4();
        const v = new THREE.Vector3();
        g.fillStyle = '#ff4040';
        for (let i = 0; i < this.markN; i++) {
          this.marks.getMatrixAt(i, m4);
          v.setFromMatrixPosition(m4);
          const [a, b] = P(v.x, v.z);
          g.beginPath();
          g.arc(a, b, 4, 0, Math.PI * 2);
          g.fill();
        }
      }
      const [cx, cz] = P(this.sim.x, this.sim.z);
      g.fillStyle = css(RED);
      g.strokeStyle = '#fff';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cz, 5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  }

  exit(): void {
    window.removeEventListener('keydown', this.kd);
    window.removeEventListener('keyup', this.ku);
    this.keyL = this.keyR = this.btnL = this.btnR = false;
    if (this.mode !== 'idle') this.setMode('idle');
    this.kit.scene.fog = this.savedFog;
    this.savedFog = null;
    if (this.world) this.world.visible = false;
    this.ui = null;
    this.x = null;
  }
}

function clampY(v: number): number {
  return Math.max(-0.95, Math.min(0.95, v));
}

// ───────── 걸어 다닐 때 보이는 모형 탁자 ─────────

/** 탁자 위 축소 시험장 + 저절로 도는 작은 차 + 뒤 화면(신경망 그림). 탁자 윗면 높이 TABLE_H */
export const TABLE_H = 0.82;
export class TrainTable {
  readonly group = new THREE.Group();
  private tiny: CarFleet;
  private sim: Car;
  private track: Track;
  private screenTex: THREE.CanvasTexture;
  private screenG: CanvasRenderingContext2D;
  private net = new TinyNet(8, 3);
  private tick = 0;
  readonly halfW: number;
  readonly halfD: number;

  constructor() {
    const { loop } = makeTracks();
    this.track = loop;
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const p of loop.pts) {
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      z0 = Math.min(z0, p.z);
      z1 = Math.max(z1, p.z);
    }
    const S = 1 / 22;
    const tw = (x1 - x0 + 14) * S;
    const td = (z1 - z0 + 14) * S;
    this.halfW = tw / 2;
    this.halfD = td / 2;
    const g = this.group;
    // 탁자
    const dm = darkMetal({ color: 0x181c22, rough: 0.34 });
    const em = emissive(RED, 2.6);
    const top = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.16, 0.08, td + 0.16), dm);
    top.position.y = TABLE_H - 0.04;
    g.add(top);
    const body = new THREE.Mesh(new THREE.BoxGeometry(tw - 0.2, TABLE_H - 0.12, td - 0.2), dm);
    body.position.y = (TABLE_H - 0.12) / 2 + 0.04;
    g.add(body);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.18, 0.02, td + 0.18), em);
    edge.position.y = TABLE_H - 0.085;
    g.add(edge);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(tw - 0.1, 0.04, td - 0.1), em);
    foot.position.y = 0.02;
    g.add(foot);
    // 잔디판 + 도로
    const turf = new THREE.Mesh(new THREE.PlaneGeometry(tw, td), new THREE.MeshStandardMaterial({ color: 0x3d5a2a, roughness: 0.9 }));
    turf.rotation.x = -Math.PI / 2;
    turf.position.y = TABLE_H + 0.002;
    g.add(turf);
    const board = new THREE.Group();
    board.scale.setScalar(S);
    board.position.set(-((x0 + x1) / 2) * S, TABLE_H + 0.004, -((z0 + z1) / 2) * S);
    const rm = roadMesh(loop, new THREE.MeshStandardMaterial({ map: roadTexture(), roughness: 0.7 }), ROAD_W, 0.02);
    board.add(rm);
    // 작은 차(축소 모형)
    this.tiny = carFleet('model3', 1, RED, { spin: true });
    board.add(this.tiny.group);
    g.add(board);
    // 작은 나무 몇 그루
    const tg = new THREE.ConeGeometry(1.6, 4.5, 7);
    tg.translate(0, 2.25, 0);
    const trees = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0x2f5a26, roughness: 0.9, flatShading: true }), 14);
    const far = (x: number, z: number): boolean => loop.pts.every((p, i) => i % 10 || (p.x - x) ** 2 + (p.z - z) ** 2 > 36);
    let n = 0;
    let seed = 5;
    for (let k = 0; k < 400 && n < 14; k++) {
      seed = (seed * 16807) % 2147483647;
      const x = x0 - 4 + (seed / 2147483647) * (x1 - x0 + 8);
      seed = (seed * 16807) % 2147483647;
      const z = z0 - 4 + (seed / 2147483647) * (z1 - z0 + 8);
      if (!far(x, z)) continue;
      trees.setMatrixAt(n++, new THREE.Matrix4().makeTranslation(x, 0, z));
    }
    trees.count = n;
    board.add(trees);
    this.sim = newCar(loop, 0);
    // 뒤 화면(신경망) — 탁자 북쪽에 세운다
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 576;
    this.screenG = cv.getContext('2d')!;
    this.screenTex = new THREE.CanvasTexture(cv);
    this.screenTex.colorSpace = THREE.SRGBColorSpace;
    const sw = 3.0;
    const sh = sw * (576 / 1024);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false }));
    const frame = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.14, sh + 0.14, 0.08), dm);
    const sy = TABLE_H + 0.5 + sh / 2 + 0.4;
    frame.position.set(0, sy, -this.halfD - 0.35);
    scr.position.set(0, sy, -this.halfD - 0.35 + 0.045);
    g.add(frame, scr);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, sy - sh / 2, 0.08), dm);
      leg.position.set(sx * (sw / 2 - 0.3), (sy - sh / 2) / 2, -this.halfD - 0.35);
      g.add(leg);
    }
    // 탁자 위 신경망은 모범 운전 데이터로 미리 배워 둔다(보여 주기용)
    const data: Sample[] = [];
    const c = newCar(loop, 0);
    let tt = 0;
    while (c.dist < loop.length) {
      const o = observe(c, loop);
      stepCar(c, expert(o) + 0.1 * Math.sin(0.8 * tt), 0.05);
      tt += 0.05;
      const o2 = observe(c, loop);
      data.push({ x: features(o2), y: clampY(expert(o2) / MAX_STEER) });
    }
    for (let e = 0; e < 200; e++) this.net.epoch(data, 0.03);
    const pool = lightPool(Math.max(this.halfW, this.halfD) + 0.8, RED, 0.18);
    pool.scale.set(1, this.halfD / this.halfW + 0.3, 1);
    g.add(pool);
    mergeStatic(g, [board, scr, pool, turf]);
    this.drawScreen();
  }

  private drawScreen(): void {
    const g = this.screenG;
    const W = 1024;
    const H = 576;
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0d1420');
    bg.addColorStop(1, '#06090f');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = css(RED);
    g.lineWidth = 6;
    g.strokeRect(3, 3, W - 6, H - 6);
    g.fillStyle = '#ffffff';
    g.font = font(900, 54);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillText(T.tableTitle, 48, 36);
    g.fillStyle = '#9fb0c8';
    g.font = font(600, 28);
    g.fillText(T.principle, 48, 104);
    const o = observe(this.sim, this.track);
    drawNet(g, this.net, 210, 150, 680, 400, { inputs: features(o) });
    g.fillStyle = '#cfd8e6';
    g.font = font(700, 26);
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    // 입력 점(가운데 x ≈ 292, 반지름 24)의 왼쪽에 띄워 쓴다(글이 점에 가리지 않게)
    T.inputs.forEach((s, i) => g.fillText(s, 252, 150 + 400 * (0.22 + i * 0.28)));
    g.textAlign = 'left';
    g.fillText(T.output, 820, 150 + 400 * 0.5 + 60);
    this.screenTex.needsUpdate = true;
  }

  update(dt: number, near = true): void {
    const h = Math.min(dt, 0.05);
    const o = observe(this.sim, this.track);
    stepCar(this.sim, this.net.forward(features(o)) * MAX_STEER, h);
    if (this.sim.dist > this.track.length) this.sim.dist = 0;
    this.tiny.set(0, this.sim.x, 0.02, this.sim.z, this.sim.yaw, 1, this.sim.dist / this.tiny.wheelR);
    this.tiny.commit();
    if (near && (this.tick += dt) > 0.25) {
      this.tick = 0;
      this.drawScreen();
    }
  }
}
