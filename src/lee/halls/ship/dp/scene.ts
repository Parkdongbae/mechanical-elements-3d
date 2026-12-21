// ★ 시추선 자리 지키기 체험(전용 장면, x.isolate): 바다 한가운데 구멍 위 과녁 원 안에 시추선 모형이 떠 있다.
//  ① 구멍 확인 → ② 힘 읽기(바람·파도·해류 화살표와 합력) → ③ 추진기 맞추기(추진기 4개 화살표 끝 손잡이를 끌어 돌리고 늘임)
//  → ④ 날씨 바뀜(보통: 바람 방향이 돌아감) → ⑤ 머물기(「머문 시간」 막대가 차면 성공, 한계 밖으로 나가면 아쉬움).
// 틀렸을 때는 그 자리에서 까닭 글과 화살표 색(같은 쪽 · 모자람 · 넘침 · 바람 바뀜)으로 보여 준다. 시범 보기: 화살표 나옴 → 합력 → 추진기가 반대로 힘을 내 멈춤.
// 흐름: 바다의 합력 ↔ 추진기 합력 → 남는 힘 → 속도 → 위치 → 과녁/관이 휘는 정도. 숫자는 모두 모형 값(sim.ts).

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { textSprite } from '../../../../musk/kit/text';
import { type Ctx, canvasTex, clamp01, F_WIND, F_WAVE, F_CURR, F_SUM, F_THR, SEA_DEEP } from '../common';
import { WEST } from '../data';
import { makeArrow, type Arrow } from './arrows';
import { buildDrillship } from './ship';
import { HOLD_T, LIMIT_R, THR_MAX, TARGET_R, TOL, WIND_DT, WIND_T0, judge, seaAt, stepShip, vecOf, type Level, type Ship, type V2, type WhyKind } from './sim';

const T = WEST.dp;
const SHIP_L = 24;
/** 힘 1 눈금 = 2.2 m */
const S = 2.2;
// 화살표 높이: 갑판 바로 위(배 갑판 ≈ 0.9 m). 높이 띄우면 비스듬한 카메라에서 화살표가 배에서 떨어져 보여 추진기 자리와 어긋나 보인다 → 낮게 두고 깊이 검사를 끈다
const AY = 1.7;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const rad = (d: number): number => (d * Math.PI) / 180;

export class DpExperience implements Experience {
  private x: ExperienceCtx | null = null;
  private world: THREE.Group | null = null;
  private saved: { bg: THREE.Scene['background']; fog: THREE.Scene['fog']; env: THREE.Texture | null; exposure: number; near: number; far: number; floors: number[] } | null = null;
  private kit: HallKit;
  constructor(private c: Ctx) {
    this.kit = c.kit;
  }

  // 장면 부품
  private shipG!: THREE.Group;
  private dims!: ReturnType<typeof buildDrillship>['dims'];
  private ring!: THREE.Mesh;
  private ringMat!: THREE.MeshBasicMaterial;
  private riser!: THREE.Mesh;
  private riserMat!: THREE.MeshStandardMaterial;
  private waveTex!: THREE.CanvasTexture;
  private currTex!: THREE.CanvasTexture;
  private arrows!: { wind: Arrow; wave: Arrow; curr: Arrow; sea: Arrow; thr: Arrow[]; jet: Arrow[]; thrSum: Arrow; res: Arrow };
  private handles: THREE.Mesh[] = [];
  private labels: Record<string, THREE.Sprite> = {};

  // 상태
  private level: Level = 0;
  private step = 0;
  private running = false;
  private tRun = 0;
  private ship: Ship = { x: 0, z: 0, vx: 0, vz: 0 };
  private thr: V2[] = [0, 1, 2, 3].map(() => ({ x: 0, z: 0 }));
  private heading = 90;
  private stay = 0;
  private done = false;
  private showSum = true;
  private whyKind: WhyKind = null;
  private whyT = 0;
  private windFresh = 0;
  private time = 0;
  // 시범
  private demoOn = false;
  private demoT = 0;
  private demoShow = { wind: true, wave: true, curr: true, sum: true };
  private autoThr = { x: 0, z: 0 };

  // 조작 칸
  private ui: {
    lvl?: { set(i: number): void };
    stepEl?: HTMLElement;
    whyEl?: HTMLElement;
    mThr?: { set(k: number, t?: string): void };
    mSea?: { set(k: number, t?: string): void };
    mRes?: { set(k: number, t?: string): void };
    mStay?: { set(k: number, t?: string): void };
    next?: HTMLButtonElement;
    prev?: HTMLButtonElement;
    go?: HTMLButtonElement;
    back?: HTMLButtonElement;
    head?: { el: HTMLElement; set(v: number): void };
    sumBtn?: HTMLButtonElement;
    pop?: HTMLElement;
  } = {};

  // 카메라
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInit = false;
  private zoom = 1;
  private drag: { id: number; idx: number } | null = null;
  private ray = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -AY);

  // ───────── 장면 만들기(처음 한 번) ─────────

  private build(): void {
    const c = this.c;
    const w = new THREE.Group();
    w.name = 'ship:dpScene';
    w.visible = false;
    this.kit.root.add(w);
    this.world = w;
    // 빛
    w.add(new THREE.HemisphereLight(0xdff0ff, 0x1d3b4f, 1.35));
    const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
    sun.position.set(-30, 60, 25);
    w.add(sun);
    // 바다 바닥(물을 통해 어렴풋이 보임) + 물 + 파도 · 해류 무늬
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: 0x1e4a5e, roughness: 1 }));
    bed.rotation.x = -Math.PI / 2;
    bed.position.y = -14;
    w.add(bed);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: 0x1f78a8, transparent: true, opacity: 0.8, roughness: 0.25, metalness: 0.05, depthWrite: false }));
    water.rotation.x = -Math.PI / 2;
    w.add(water);
    this.waveTex = canvasTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256);
      g.fillStyle = 'rgba(255,255,255,0.32)';
      for (let k = 0; k < 2; k++) g.fillRect(k * 128 + 54, 0, 20, 256);
    });
    this.waveTex.wrapS = this.waveTex.wrapT = THREE.RepeatWrapping;
    this.waveTex.repeat.set(30, 1);
    this.currTex = canvasTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256);
      g.fillStyle = 'rgba(190,150,255,0.7)';
      for (const [px, py] of [
        [20, 30],
        [150, 70],
        [70, 130],
        [200, 190],
        [110, 230]
      ] as const) {
        g.fillRect(px, py, 56, 5);
        g.beginPath();
        g.moveTo(px + 56, py - 6);
        g.lineTo(px + 72, py + 2.5);
        g.lineTo(px + 56, py + 11);
        g.fill();
      }
    });
    this.currTex.wrapS = this.currTex.wrapT = THREE.RepeatWrapping;
    this.currTex.repeat.set(9, 9);
    const overlay = (tex: THREE.Texture, bearing: number, y: number): THREE.Group => {
      const g = new THREE.Group();
      const m = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.y = y;
      g.add(m);
      g.rotation.y = Math.PI / 2 - rad(bearing);
      w.add(g);
      return g;
    };
    overlay(this.waveTex, 20, 0.08);
    overlay(this.currTex, 90, 0.1);
    // 과녁 원 + 가운데 구멍 표시
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0x5be07a, transparent: true, opacity: 0.95, depthWrite: false });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(TARGET_R - 0.35, TARGET_R, 96), this.ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.2;
    w.add(this.ring);
    const lim = new THREE.Mesh(new THREE.RingGeometry(LIMIT_R - 0.12, LIMIT_R, 96), new THREE.MeshBasicMaterial({ color: 0xff7a5a, transparent: true, opacity: 0.35, depthWrite: false }));
    lim.rotation.x = -Math.PI / 2;
    lim.position.y = 0.2;
    w.add(lim);
    const mk = new THREE.MeshBasicMaterial({ color: 0xffc23a });
    for (const [rw, rd] of [
      [4, 0.35],
      [0.35, 4]
    ] as const) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.1, rd), mk);
      b.position.y = 0.25;
      w.add(b);
    }
    const buoy = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 1.4, 14), new THREE.MeshStandardMaterial({ color: 0xe8641f, roughness: 0.5 }));
    buoy.position.set(0, 0.5, 0);
    w.add(buoy);
    // 관(구멍에서 배까지)
    this.riserMat = new THREE.MeshStandardMaterial({ color: 0x5be07a, roughness: 0.4, metalness: 0.4 });
    this.riser = new THREE.Mesh(new THREE.BufferGeometry(), this.riserMat);
    w.add(this.riser);
    // 시추선
    const sh = buildDrillship(c.P, c.bright, SHIP_L);
    this.dims = sh.dims;
    this.shipG = new THREE.Group();
    this.shipG.add(sh.group);
    sh.group.position.y = -sh.dims.draft;
    w.add(this.shipG);
    // 화살표
    const mkA = (col: number, u = 0.5): Arrow => makeArrow(col, u);
    this.arrows = { wind: mkA(F_WIND), wave: mkA(F_WAVE), curr: mkA(F_CURR), sea: mkA(F_SUM, 0.8), thr: [0, 1, 2, 3].map(() => mkA(F_THR, 0.55)), jet: [0, 1, 2, 3].map(() => makeArrow(0xe8f7ff, 0.35, 0.75)), thrSum: mkA(0x1f9d4a, 0.8), res: mkA(0xff3b3b, 0.8) };
    const a = this.arrows;
    w.add(a.wind.group, a.wave.group, a.curr.group, a.sea.group, a.thrSum.group, a.res.group, ...a.thr.map((t) => t.group), ...a.jet.map((t) => t.group));
    // 배·기중기에 가리지 않게 늘 위에 그린다(남는 힘이 맨 위)
    const onTop = (ar: Arrow, order: number): void => {
      // 깊이 검사를 끄면 깊이도 쓰지 않아 뒤에 그리는 반투명 물이 화살표를 덮는다 → 검사는 켜 두고 늘 통과하게
      ar.mat.depthFunc = THREE.AlwaysDepth;
      ar.group.traverse((o) => (o.renderOrder = order));
    };
    a.thr.forEach((t) => onTop(t, 6));
    [a.wind, a.wave, a.curr].forEach((t) => onTop(t, 7));
    onTop(a.sea, 8);
    onTop(a.thrSum, 8);
    onTop(a.res, 9);
    for (let i = 0; i < 4; i++) {
      const h = new THREE.Mesh(new THREE.SphereGeometry(1.0, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthTest: false }));
      h.renderOrder = 10;
      h.position.y = AY;
      w.add(h);
      this.handles.push(h);
    }
    // 이름 글자
    const lab = (id: string, text: string, bg: string): void => {
      const sp = textSprite(text, 2.1, { size: 56, color: '#ffffff', bg, pad: 14, radius: 14 });
      sp.material.depthTest = false;
      sp.renderOrder = 11;
      sp.visible = false;
      w.add(sp);
      this.labels[id] = sp;
    };
    lab('wind', T.tagWind, 'rgba(40,120,180,0.92)');
    lab('wave', T.tagWave, 'rgba(20,130,120,0.92)');
    lab('curr', T.tagCurr, 'rgba(110,70,190,0.92)');
    lab('sum', T.tagSum, 'rgba(200,100,20,0.95)');
    lab('thr', T.tagThr, 'rgba(30,140,70,0.95)');
    lab('jet', T.tagJet, 'rgba(60,110,140,0.92)');
    lab('left', T.tagLeft, 'rgba(190,40,40,0.95)');
    lab('target', T.tagTarget, 'rgba(20,100,50,0.92)');
    lab('well', T.tagWell, 'rgba(180,90,10,0.95)');
    lab('north', T.tagNorth, 'rgba(10,30,60,0.9)');
    lab('bend', T.tagBend, 'rgba(190,40,40,0.95)');
    lab('scale', T.tagScale, 'rgba(10,30,60,0.88)');
  }

  // ───────── 들어가기·나가기 ─────────

  enter(x: ExperienceCtx): void {
    this.x = x;
    if (!this.world) this.build();
    const w = this.world!;
    w.visible = false;
    x.isolate(w);
    w.visible = true;
    const k = this.kit;
    const cam = k.camera;
    this.saved = { bg: k.scene.background, fog: k.scene.fog, env: k.scene.environment, exposure: k.renderer.toneMappingExposure, near: cam.near, far: cam.far, floors: k.floors.map((f) => f.strength) };
    for (const f of k.floors) f.strength = 0;
    k.scene.environment = null;
    k.scene.background = new THREE.Color(0xa9cde0);
    k.scene.fog = new THREE.Fog(0xa9cde0, 160, 520);
    k.renderer.toneMappingExposure = 1.0;
    cam.near = 0.5;
    cam.far = 1500;
    cam.updateProjectionMatrix();
    const cv = k.renderer.domElement;
    cv.addEventListener('pointerdown', this.onPD);
    window.addEventListener('pointermove', this.onPM);
    window.addEventListener('pointerup', this.onPU);
    cv.addEventListener('wheel', this.onWheel, { passive: true });
    this.camInit = false;
    this.zoom = 1;
    this.buildUi(x);
    this.level = 0;
    this.hardReset();
    // 검증용 훅은 개발 서버에서만(빌드에는 남기지 않는다)
    if (import.meta.env.DEV) this.installHook();
  }

  exit(): void {
    const sv = this.saved;
    const k = this.kit;
    if (sv) {
      k.scene.background = sv.bg;
      k.scene.fog = sv.fog;
      k.scene.environment = sv.env;
      k.renderer.toneMappingExposure = sv.exposure;
      k.camera.near = sv.near;
      k.camera.far = sv.far;
      k.camera.updateProjectionMatrix();
      k.floors.forEach((f, i) => (f.strength = sv.floors[i] ?? f.strength));
    }
    this.saved = null;
    const cv = k.renderer.domElement;
    cv.removeEventListener('pointerdown', this.onPD);
    window.removeEventListener('pointermove', this.onPM);
    window.removeEventListener('pointerup', this.onPU);
    cv.removeEventListener('wheel', this.onWheel);
    this.ui.pop?.remove();
    this.ui = {};
    delete (window as unknown as { __dp?: unknown }).__dp;
    if (this.world) this.world.visible = false;
    this.running = false;
    this.demoOn = false;
    this.x = null;
  }

  dispose(): void {}

  /** 검증용 훅(개발 중 확인) */
  private installHook(): void {
    (window as unknown as { __dp?: unknown }).__dp = {
      state: () => ({ level: this.level, step: this.step, running: this.running, tRun: this.tRun, ship: { ...this.ship }, thr: this.thr.map((t) => ({ ...t })), stay: this.stay, done: this.done, why: this.whyKind }),
      setThr: (i: number, x: number, z: number) => this.setThr(i, x, z),
      next: () => this.goStep(this.step + 1),
      go: () => this.start(),
      level: (l: Level) => this.setLevel(l),
      heading: (h: number) => this.setHeading(h),
      sea: () => seaAt(this.level, this.tRun, this.heading),
      balance: () => this.balance()
    };
  }

  // ───────── 조작 칸 ─────────

  private buildUi(x: ExperienceCtx): void {
    const p = x.panel;
    p.title(x.station.title, '조선관 · 자리 지키기');
    p.text([T.lead], 'mk-exp-lead');
    p.text([T.desc[0]!]);
    p.text([T.how], 'mk-exp-note');
    this.ui.lvl = p.choices(T.levels, (i) => this.setLevel(i as Level), 0);
    this.ui.stepEl = p.text(['']);
    this.ui.stepEl.classList.add('mk-exp-lead');
    this.ui.prev = p.button(WEST.common.back, () => this.goStep(this.step - 1));
    this.ui.next = p.button(WEST.common.next, () => this.goStep(this.step + 1), true);
    this.ui.sumBtn = p.button(T.showSum, () => ((this.showSum = true), (this.ui.sumBtn!.style.display = 'none')));
    this.ui.go = p.button(T.start, () => this.start(), true);
    this.ui.head = p.slider({ label: T.headSlider, min: 0, max: 345, step: 15, value: this.heading, format: (v) => `${v}°`, onInput: (v) => this.setHeading(v) });
    this.ui.back = p.button(T.pause, () => this.recenter());
    p.button(WEST.common.demo, () => this.startDemo());
    p.button(WEST.common.reset, () => this.hardReset());
    this.ui.mSea = p.meter(T.meterSea);
    this.ui.mThr = p.meter(T.meterThr);
    this.ui.mRes = p.meter(T.meterLeft);
    this.ui.mStay = p.meter(T.meterStay);
    this.ui.whyEl = p.text(['']);
    this.ui.whyEl.classList.add('mk-exp-note');
    p.text([T.desc[1]!]);
    p.text([T.desc[2]!], 'mk-exp-note');
    // 결과 창
    const pop = document.createElement('div');
    pop.className = 'sd-pop';
    pop.style.cssText = 'position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);max-width:min(440px,86vw);padding:18px 20px;border-radius:16px;background:rgba(10,22,36,.94);color:#fff;font:600 15px/1.55 inherit;z-index:30;display:none;box-shadow:0 8px 30px rgba(0,0,0,.45);border:2px solid #5be07a';
    x.layer.appendChild(pop);
    this.ui.pop = pop;
  }

  private setLevel(l: Level): void {
    this.level = l;
    this.ui.lvl?.set(l);
    this.hardReset();
  }

  private setHeading(h: number): void {
    this.heading = h;
    this.ui.head?.set(h);
  }

  private hardReset(): void {
    this.running = false;
    this.demoOn = false;
    this.done = false;
    this.tRun = 0;
    this.stay = 0;
    this.ship = { x: 0, z: 0, vx: 0, vz: 0 };
    this.thr.forEach((t) => ((t.x = 0), (t.z = 0)));
    this.heading = 90;
    this.ui.head?.set(90);
    this.showSum = this.level === 0;
    this.whyKind = null;
    this.windFresh = 0;
    if (this.ui.pop) this.ui.pop.style.display = 'none';
    this.goStep(0);
  }

  private recenter(): void {
    this.ship = { x: 0, z: 0, vx: 0, vz: 0 };
    this.stay = 0;
    this.done = false;
    if (this.ui.pop) this.ui.pop.style.display = 'none';
  }

  private goStep(s: number): void {
    if (this.demoOn) return;
    this.step = clamp(s, 0, 4);
    if (this.step < 4) {
      this.running = false;
      if (this.step <= 2) {
        this.ship = { x: 0, z: 0, vx: 0, vz: 0 };
        this.tRun = 0;
        this.stay = 0;
      }
    }
    this.done = false;
    if (this.ui.pop) this.ui.pop.style.display = 'none';
    this.refreshUi();
  }

  private start(): void {
    if (this.demoOn) return;
    this.recenter();
    this.tRun = 0;
    this.windFresh = 0;
    this.running = true;
    this.step = 4;
    sfx('blip', 0.6);
    this.refreshUi();
  }

  private refreshUi(): void {
    const u = this.ui;
    if (!u.stepEl) return;
    const s = this.step;
    u.stepEl.textContent = `${s + 1}/5 ${T.steps[s]} — ${T.stepHint[s]}`;
    const show = (el: HTMLElement | undefined, on: boolean): void => {
      if (el) el.style.display = on ? '' : 'none';
    };
    show(u.prev, s > 0 && s < 4);
    show(u.next, s < 2);
    show(u.go, s === 2 || (s === 4 && !this.running));
    show(u.back, s === 4);
    show(u.head?.el, this.level === 1 && s >= 2);
    show(u.sumBtn, this.level === 1 && s === 1 && !this.showSum);
    if (u.go) u.go.textContent = T.start;
  }

  // ───────── 입력 ─────────

  private pointer(e: PointerEvent): THREE.Vector3 | null {
    const r = this.kit.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.kit.camera);
    const p = new THREE.Vector3();
    return this.ray.ray.intersectPlane(this.plane, p) ? p : null;
  }

  private canDrag(): boolean {
    return !this.demoOn && !this.done && this.step >= 2;
  }

  private onPD = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!this.canDrag()) return;
    const p = this.pointer(e);
    if (!p) return;
    const pickR = Math.max(2.4, this.kit.camera.position.length() * 0.035);
    let best = -1;
    let bd = pickR;
    const tails = this.thrTails();
    for (let i = 0; i < 4; i++) {
      const tip = { x: tails[i]!.x + this.thr[i]!.x * S, z: tails[i]!.z + this.thr[i]!.z * S };
      const d = Math.hypot(tip.x - p.x, tip.z - p.z);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    if (best >= 0) {
      this.drag = { id: e.pointerId, idx: best };
      e.preventDefault();
    }
  };
  private onPM = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const p = this.pointer(e);
    if (!p) return;
    const t = this.thrTails()[d.idx]!;
    this.setThr(d.idx, (p.x - t.x) / S, (p.z - t.z) / S);
  };
  private onPU = (e: PointerEvent): void => {
    if (this.drag && this.drag.id === e.pointerId) this.drag = null;
  };
  private onWheel = (e: WheelEvent): void => {
    this.zoom = clamp(this.zoom * (1 + Math.sign(e.deltaY) * 0.08), 0.6, 1.3);
  };

  /** 추진기 i 의 힘 벡터를 정한다(크기 ≤ THR_MAX). 쉬움: 넷이 한꺼번에 */
  private setThr(i: number, vx: number, vz: number): void {
    const l = Math.hypot(vx, vz);
    const k = l > THR_MAX ? THR_MAX / l : 1;
    const v = { x: vx * k, z: vz * k };
    if (this.level === 0) this.thr.forEach((t) => ((t.x = v.x), (t.z = v.z)));
    else {
      this.thr[i]!.x = v.x;
      this.thr[i]!.z = v.z;
    }
  }

  private thrTails(): V2[] {
    const th = Math.PI / 2 - rad(this.heading);
    const c = Math.cos(th);
    const s = Math.sin(th);
    return this.dims.thr.map(([lx, lz]) => ({ x: this.ship.x + lx * c + lz * s, z: this.ship.z - lx * s + lz * c }));
  }

  private thrSum(): V2 {
    const s = { x: 0, z: 0 };
    const src = this.demoOn ? [this.autoThr, this.autoThr, this.autoThr, this.autoThr] : this.thr;
    for (const t of src) (s.x += t.x), (s.z += t.z);
    return s;
  }

  private balance(): { sea: V2; thr: V2; res: V2 } {
    const sea = seaAt(this.level, this.tRun, this.heading).sum;
    const thr = this.thrSum();
    return { sea, thr, res: { x: sea.x + thr.x, z: sea.z + thr.z } };
  }

  // ───────── 시범 ─────────

  private startDemo(): void {
    this.hardReset();
    this.level = 0;
    this.ui.lvl?.set(0);
    this.demoOn = true;
    this.demoT = 0;
    this.demoShow = { wind: false, wave: false, curr: false, sum: false };
    this.autoThr = { x: 0, z: 0 };
    this.step = 0;
    this.refreshUi();
    this.say(T.demoNarr[0]!);
  }

  private say(text: string, bad = false): void {
    if (this.ui.whyEl) {
      this.ui.whyEl.textContent = text;
      this.ui.whyEl.style.color = bad ? '#ff8a7a' : '';
    }
  }

  private updateDemo(dt: number): void {
    this.demoT += dt;
    const t = this.demoT;
    const sea = seaAt(0, 0, 90).sum;
    const stepAt = (s: number, line: number): void => {
      if (this.step !== s) {
        this.step = s;
        this.refreshUi();
      }
      void line;
    };
    if (t < 1.5) stepAt(0, 0);
    else if (t < 7) stepAt(1, 1);
    else stepAt(2, 4);
    if (t >= 1.5 && !this.demoShow.wind) ((this.demoShow.wind = true), this.say(T.demoNarr[1]!));
    if (t >= 2.8 && !this.demoShow.wave) ((this.demoShow.wave = true), this.say(T.demoNarr[2]!));
    if (t >= 4.1 && !this.demoShow.curr) ((this.demoShow.curr = true), this.say(T.demoNarr[3]!));
    if (t >= 5.6 && !this.demoShow.sum) this.demoShow.sum = true;
    if (t >= 7) {
      if (!this.running) {
        this.running = true;
        this.tRun = 0;
        this.say(T.demoNarr[4]!);
      }
      const k = clamp01((t - 7) / 3);
      this.autoThr = { x: (-sea.x * k) / 4, z: (-sea.z * k) / 4 };
    }
    if (t >= 14 && this.running) {
      this.say(T.demoNarr[5]!);
    }
    if (t >= 16.5) {
      this.demoOn = false;
      this.running = false;
      this.say(T.demoDone);
      this.hardReset();
      this.say(T.demoDone);
    }
  }

  // ───────── 한 걸음 ─────────

  update(dt: number, t: number): void {
    if (!this.x || !this.world) return;
    this.time = t;
    const sea = seaAt(this.level, this.demoOn ? this.tRun : this.tRun, this.heading);
    if (this.demoOn) this.updateDemo(dt);
    if (this.running && !this.done) {
      this.tRun += dt;
      const thr = this.thrSum();
      const sNow = seaAt(this.level, this.tRun, this.heading);
      // 바람이 바뀌는 중이면 「방금 바뀜」 표시
      // (프레임 빠르기와 상관없이) 바람이 도는 동안과 그 뒤 3.5초는 「바람이 바뀜」 까닭을 먼저 보여 준다
      if (this.level === 1 && this.tRun >= WIND_T0 && this.tRun <= WIND_T0 + WIND_DT) this.windFresh = 3.5;
      stepShip(this.ship, dt, sNow.sum.x + thr.x, sNow.sum.z + thr.z);
      const d = Math.hypot(this.ship.x, this.ship.z);
      if (this.level === 1 && this.tRun > WIND_T0 - 0.2 && this.tRun < WIND_T0 + WIND_DT + 3 && this.step === 4) {
        this.ui.stepEl!.textContent = `4/5 ${T.steps[3]} — ${T.stepHint[3]}`;
      } else if (this.running && this.step === 4 && this.ui.stepEl) this.ui.stepEl.textContent = `5/5 ${T.steps[4]} — ${T.stepHint[4]}`;
      if (d <= TARGET_R) this.stay += dt;
      else {
        if (this.stay > 1) this.say(T.why.out, true);
        this.stay = 0;
      }
      if (!this.demoOn) {
        if (this.stay >= HOLD_T) this.finish(true);
        else if (d > LIMIT_R) this.finish(false);
      }
    }
    if (this.windFresh > 0) this.windFresh -= dt;
    this.evaluateWhy(dt);
    this.draw(dt, sea);
    this.updateCam(dt);
  }

  private evaluateWhy(dt: number): void {
    if (this.demoOn || this.step < 2) return;
    this.whyT -= dt;
    if (this.whyT > 0) return;
    this.whyT = 0.5;
    const { sea, thr } = this.balance();
    if (Math.hypot(thr.x, thr.z) < 0.05 && !this.running) {
      this.say('');
      this.whyKind = null;
      return;
    }
    const k = judge(thr, sea, this.windFresh > 0);
    this.whyKind = k;
    if (k === 'good') this.say(T.why.good);
    else if (k) this.say(T.why[k], true);
  }

  private finish(ok: boolean): void {
    this.done = true;
    this.running = false;
    const pop = this.ui.pop;
    if (!pop) return;
    const R = T.result;
    pop.style.borderColor = ok ? '#5be07a' : '#ff9a3a';
    pop.innerHTML = `<b style="font-size:18px;display:block;margin-bottom:6px">${ok ? R.okTitle : R.noTitle}</b><div>${ok ? R.ok : R.no}</div><div style="margin-top:8px;opacity:.85;font-weight:500">${R.common}</div>`;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;margin-top:12px;flex-wrap:wrap';
    const mkb = (label: string, fn: () => void, primary = false): void => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.className = primary ? 'mk-btn mk-btn-primary' : 'mk-btn';
      b.addEventListener('click', fn);
      row.appendChild(b);
    };
    mkb(WEST.common.retry, () => this.hardReset(), true);
    mkb('돌아가기', () => this.x?.close());
    pop.appendChild(row);
    pop.style.display = 'block';
    sfx(ok ? 'ok' : 'wrong', 0.7);
  }

  // ───────── 그리기 ─────────

  private draw(dt: number, sea: ReturnType<typeof seaAt>): void {
    const A = this.arrows;
    const L = this.labels;
    const sh = this.ship;
    // 배
    const th = Math.PI / 2 - rad(this.heading);
    this.shipG.position.set(sh.x, Math.sin(this.time * 1.3) * 0.12, sh.z);
    this.shipG.rotation.y = th;
    this.shipG.rotation.z = Math.sin(this.time * 0.9) * 0.012;
    // 과녁 원 색
    const d = Math.hypot(sh.x, sh.z);
    this.ringMat.color.setHex(d <= TARGET_R ? 0x5be07a : 0xff7a5a);
    // 바다 무늬 움직임
    this.waveTex.offset.x -= dt * 0.012;
    this.currTex.offset.x -= dt * 0.02;
    // 관: 구멍(0,0) → 배
    const k = clamp01(d / TARGET_R);
    const bot = new THREE.Vector3(0, -13, 0);
    const mid = new THREE.Vector3(sh.x * 0.12, -7, sh.z * 0.12);
    const topP = new THREE.Vector3(sh.x, -2.0, sh.z);
    const mid2 = new THREE.Vector3(sh.x * 0.55, -4, sh.z * 0.55);
    this.riser.geometry.dispose();
    this.riser.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([bot, mid, mid2, topP]), 24, 0.32, 6, false);
    this.riserMat.color.setRGB(0.36 + 0.64 * k, 0.88 - 0.6 * k, 0.48 - 0.3 * k);
    // 힘 화살표
    const hide = (a: Arrow): void => a.show(false);
    const demoStep = this.demoOn ? this.step : -1;
    const seaShown = this.step >= 1 || this.running;
    const parts = this.step === 1 || (this.step === 0 && this.demoOn && demoStep >= 0 && this.demoShow.wind);
    const partsShow = this.demoOn ? { w: this.demoShow.wind, v: this.demoShow.wave, c: this.demoShow.curr, s: this.demoShow.sum } : { w: this.step === 1, v: this.step === 1, c: this.step === 1, s: this.step >= 1 && this.showSum };
    void parts;
    void seaShown;
    const cx = sh.x;
    const cz = sh.z;
    const w = sea.wind;
    const v = sea.wave;
    const cu = sea.curr;
    if (partsShow.w) A.wind.set(cx, cz, w.x * S, w.z * S, AY + 0.0);
    else hide(A.wind);
    if (partsShow.v) A.wave.set(cx + w.x * S, cz + w.z * S, v.x * S, v.z * S, AY + 0.05);
    else hide(A.wave);
    if (partsShow.c) A.curr.set(cx + (w.x + v.x) * S, cz + (w.z + v.z) * S, cu.x * S, cu.z * S, AY + 0.1);
    else hide(A.curr);
    const showSeaSum = partsShow.s || (this.step >= 2 && this.showSum) || this.running;
    if (showSeaSum) A.sea.set(cx, cz, sea.sum.x * S, sea.sum.z * S, AY + 0.3);
    else hide(A.sea);
    // 추진기
    const tails = this.thrTails();
    const useAuto = this.demoOn;
    const thrOn = this.step >= 2 || useAuto;
    for (let i = 0; i < 4; i++) {
      const tv = useAuto ? this.autoThr : this.thr[i]!;
      const tl = tails[i]!;
      if (thrOn && Math.hypot(tv.x, tv.z) > 0.03) A.thr[i]!.set(tl.x, tl.z, tv.x * S, tv.z * S, AY - 0.2);
      else hide(A.thr[i]!);
      // 추진기가 물을 밀어내는 쪽(배가 받는 힘의 반대) — 물 높이에 옅은 화살표
      if (thrOn && Math.hypot(tv.x, tv.z) > 0.03) A.jet[i]!.set(tl.x, tl.z, -tv.x * S * 0.9, -tv.z * S * 0.9, 0.35);
      else hide(A.jet[i]!);
      const hm = this.handles[i]!;
      hm.visible = !useAuto && this.step >= 2 && !this.done;
      hm.position.set(tl.x + tv.x * S, AY, tl.z + tv.z * S);
      hm.scale.setScalar(Math.max(1, this.kit.camera.position.length() * 0.012));
      (hm.material as THREE.MeshBasicMaterial).color.setHex(this.drag?.idx === i ? 0xfff27a : 0xffffff);
    }
    const bal = this.balance();
    if (thrOn) {
      A.thrSum.set(cx, cz, bal.thr.x * S, bal.thr.z * S, AY + 0.35);
      const rl = Math.hypot(bal.res.x, bal.res.z);
      const col = rl <= TOL ? 0x5be07a : this.whyKind === 'same' ? 0xff7a2a : 0xff3b3b;
      A.res.setColor(col);
      A.res.set(cx + 0, cz + 0, bal.res.x * S, bal.res.z * S, AY + 0.4);
    } else {
      hide(A.thrSum);
      hide(A.res);
    }
    // 글자
    const place = (id: string, x: number, z: number, on: boolean, y = AY + 2.4): void => {
      const sp = L[id]!;
      sp.visible = on;
      if (on) sp.position.set(x, y, z);
    };
    place('wind', cx + w.x * S * 0.5, cz + w.z * S * 0.5 - 1.6, partsShow.w && Math.hypot(w.x, w.z) > 0.2);
    place('wave', cx + (w.x + v.x * 0.5) * S, cz + (w.z + v.z * 0.5) * S - 1.6, partsShow.v);
    place('curr', cx + (w.x + v.x + cu.x * 0.5) * S, cz + (w.z + v.z + cu.z * 0.5) * S - 1.6, partsShow.c);
    // 합력 이름은 화살표 왼쪽 옆, 남는 힘 이름은 화살표 머리 오른쪽 옆(둘이 겹치지 않게)
    const perp = (vx: number, vz: number): [number, number] => {
      const l = Math.hypot(vx, vz) || 1;
      return [-vz / l, vx / l];
    };
    const [spx, spz] = perp(sea.sum.x, sea.sum.z);
    place('sum', cx + sea.sum.x * S * 0.5 + spx * 2.6, cz + sea.sum.z * S * 0.5 + spz * 2.6, showSeaSum, AY + 2.6);
    {
      // 추진기 하나(배꼬리 쪽을 먼저 — 가운데의 합력·남는 힘 이름과 떨어지게)의 두 이름: 배를 미는 힘은 화살표 머리 너머, 밀어낸 물은 반대쪽 너머
      let ti = 2;
      for (const k of [2, 3, 0, 1]) if (Math.hypot(this.thr[k]!.x, this.thr[k]!.z) > Math.hypot(this.thr[ti]!.x, this.thr[ti]!.z) + 0.05) ti = k;
      const tv0 = useAuto ? this.autoThr : this.thr[ti]!;
      const l0 = Math.hypot(tv0.x, tv0.z);
      const ux = l0 > 0 ? tv0.x / l0 : 0;
      const uz = l0 > 0 ? tv0.z / l0 : 0;
      const on0 = thrOn && l0 > 0.5 && !useAuto;
      const tt = tails[ti]!;
      place('thr', tt.x + ux * (l0 * S + 3.2), tt.z + uz * (l0 * S + 3.2), on0, 2.2);
      place('jet', tt.x - ux * (l0 * S * 0.9 + 3.2), tt.z - uz * (l0 * S * 0.9 + 3.2), on0, 1.4);
    }
    const [rpx, rpz] = perp(bal.res.x, bal.res.z);
    const rl0 = Math.hypot(bal.res.x, bal.res.z) || 1;
    place('left', cx + bal.res.x * S - rpx * 2.8 + (bal.res.x / rl0) * 1.4, cz + bal.res.z * S - rpz * 2.8 + (bal.res.z / rl0) * 1.4, thrOn && rl0 > TOL + 0.2, AY + 2.8);
    place('target', TARGET_R * 0.74, TARGET_R * 0.74 + 1.2, true, 1.8);
    place('well', -2.4, 2.8, true, 2.6);
    place('north', 0, -LIMIT_R - 3.6, true, 1.2);
    place('bend', sh.x * 0.5, sh.z * 0.5 + 3.0, d > TARGET_R, 3.0);
    place('scale', 0, LIMIT_R + 4.4, true, 1.2);
    // 계기
    const U = T.unit;
    const sl = Math.hypot(sea.sum.x, sea.sum.z);
    const tl2 = Math.hypot(bal.thr.x, bal.thr.z);
    const rl2 = Math.hypot(bal.res.x, bal.res.z);
    this.ui.mSea?.set(sl / (THR_MAX * 2), `${sl.toFixed(1)} ${U}`);
    this.ui.mThr?.set(tl2 / (THR_MAX * 2), `${tl2.toFixed(1)} ${U}`);
    this.ui.mRes?.set(rl2 / 3, `${rl2.toFixed(1)} ${U}`);
    this.ui.mStay?.set(this.stay / HOLD_T, `${Math.min(HOLD_T, this.stay).toFixed(0)} / ${HOLD_T} ${T.stayFmt}`);
  }

  // ───────── 카메라 ─────────

  private viewDist(): number {
    const cam = this.kit.camera;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const phone = W <= 760;
    const fw = phone ? 1 : Math.max(320, W - 400) / W;
    const fh = phone ? 0.5 : 0.9;
    const tv = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    const th = tv * (W / H);
    const needW = 30;
    const needH = 23;
    const d = Math.max(needW / (th * fw), needH / (tv * fh));
    return d * this.zoom;
  }

  private updateCam(dt: number): void {
    const cam = this.kit.camera;
    const dist = this.viewDist();
    const pitch = 1.22;
    const phone = window.innerWidth <= 760;
    const look = new THREE.Vector3(phone ? 0 : -3, 0, phone ? 3 : 1);
    const want = new THREE.Vector3(look.x, Math.sin(pitch) * dist, look.z + Math.cos(pitch) * dist);
    if (!this.camInit) {
      this.camPos.copy(want);
      this.camLook.copy(look);
      this.camInit = true;
    } else {
      this.camPos.lerp(want, 1 - Math.exp(-dt * 3));
      this.camLook.lerp(look, 1 - Math.exp(-dt * 4));
    }
    cam.position.copy(this.camPos);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.camLook);
    cam.updateMatrixWorld();
  }
}

void SEA_DEEP;
void vecOf;
