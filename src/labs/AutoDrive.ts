// 탐구 실험 — 자율주행 0~5단계
// 도시 한 구역을 도는 순환 도로에서 단계를 바꿔 가며 「누가 운전대를? 누가 속도를? 누가 지켜보나? 비상시 누가?」를 직접 겪는다.
// 시뮬레이션은 labs/auto/sim.ts, 3D 는 world.ts·car.ts·sensors.ts, 글은 data.ts.

import * as THREE from 'three';
import type { AppMode, ModeContext } from '../modes/types';
import { el, button, readJson, writeJson } from '../modes/dom';
import { LabLabels, localAnchor, type LabelBounds, type LabelSpec } from './common/labels';
import { Sim, type Veh, type Tone } from './auto/sim';
import { World } from './auto/world';
import { CarKit, EgoCar, NpcCar, Person } from './auto/car';
import { Sensors, type SensorId, type Target } from './auto/sensors';
import { LEVELS, NOTES, COMPARE_FOOT, EVENTS, DESTS, TASKS, SENSORS, KEYS, type LevelDef } from './auto/data';
import { INTERSECTIONS, CROSS_X, GEOFENCE, ODD3, TAPER, LANES, WORK_FIXED } from './auto/track';

const NARROW = '(max-width: 1099px)';
const SVG_NS = 'http://www.w3.org/2000/svg';
const TASK_KEY = 'auto-lab-tasks';
type View = 'chase' | 'top' | 'driver';

const VIEWS: Record<View, { cam: [number, number, number]; tgt: [number, number, number] }> = {
  chase: { cam: [-10, 4.5, -1.6], tgt: [0.8, 1.0, 0] },
  top: { cam: [-12, 60, 0], tgt: [8, 0, 0] },
  driver: { cam: [-0.5, 1.21, -0.37], tgt: [30, 0.9, -0.37] }
};

type DriveDir = 'left' | 'right' | 'up' | 'down';
/** 운전 키: e.code 로 찾으므로 대소문자·한글 자판 상태와 상관없다(W·S·A·D 와 방향키가 같은 일) */
const DRIVE_KEYS: Record<string, DriveDir> = {
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right'
};
function driveDir(e: KeyboardEvent): DriveDir | null {
  return DRIVE_KEYS[e.code] ?? DRIVE_KEYS[e.key] ?? null;
}

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

interface Saved {
  fog: { near: number; far: number; color: THREE.Color } | null;
  bg: THREE.Scene['background'];
  near: number;
  far: number;
  minD: number;
  maxD: number;
  maxPolar: number;
  pan: boolean;
  rot: boolean;
  zoom: boolean;
  hidden: THREE.Object3D[];
  key: THREE.DirectionalLight | null;
  keyPos: THREE.Vector3;
  keyTgt: THREE.Vector3;
  keyInt: number;
  shadow: [number, number, number, number, number, number];
  env: THREE.Texture | null;
  envI: number;
}

export class AutoDrive implements AppMode {
  private ctx: ModeContext | null = null;
  private sim: Sim | null = null;
  private world: World | null = null;
  private kit: CarKit | null = null;
  private ego: EgoCar | null = null;
  private npcs = new Map<Veh, NpcCar>();
  private people: Person[] = [];
  private sensors: Sensors | null = null;
  private root3d = new THREE.Group();
  private rain: THREE.LineSegments | null = null;
  private skyTex: THREE.CanvasTexture | null = null;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private saved: Saved | null = null;
  private labels: LabLabels | null = null;
  private bounds: LabelBounds = { x0: 0, y0: 0, x1: 99999, y1: 99999 };
  private audio: AudioContext | null = null;

  // 카메라
  private view: View = 'chase';
  private camLocal = new THREE.Vector3(...VIEWS.chase.cam);
  private tgtLocal = new THREE.Vector3(...VIEWS.chase.tgt);
  private blend: { c0: THREE.Vector3; t0: THREE.Vector3; c1: THREE.Vector3; t1: THREE.Vector3; t: number } | null = null;
  private camYaw = 0;
  private lastX = 0;
  private lastZ = 0;
  private lastYaw = 0;
  private placed = false;
  private viewKey = '';
  private frameT = 0;

  // DOM
  private wrap: HTMLElement | null = null;
  private els: {
    who: HTMLElement;
    whoL: HTMLElement;
    whoS: HTMLElement;
    alert: HTMLElement;
    alertT: HTMLElement;
    alertS: HTMLElement;
    hud: HTMLElement;
    speed: HTMLElement;
    limit: HTMLElement;
    wheelIco: SVGGElement;
    wheelDeg: HTMLElement;
    gap: HTMLElement;
    sec: HTMLElement;
    chipWho: HTMLElement;
    map: SVGSVGElement;
    mapEgo: SVGGElement;
    mapWorks: SVGGElement;
    mapOdd: SVGPathElement;
    mapFence: SVGRectElement;
    mapDest: SVGGElement;
    mapLamps: SVGCircleElement[];
    viewBtns: Map<View, HTMLButtonElement>;
    sensBtn: HTMLButtonElement;
    sensChips: Map<SensorId, HTMLButtonElement>;
    sensChipsBox: HTMLElement;
    side: HTMLElement;
    fold: HTMLButtonElement;
    top: HTMLElement;
    tabBtns: Map<string, HTMLButtonElement>;
    tabNow: HTMLElement;
    tabCmp: HTMLElement;
    tabTask: HTMLElement;
    whoRows: Map<string, HTMLElement>;
    lvCard: HTMLElement;
    logBox: HTMLElement;
    dock: HTMLElement;
    sheet: HTMLElement;
    lvBtns: HTMLButtonElement[];
    act: HTMLElement;
    spaceBtn: HTMLButtonElement;
    phoneBtn: HTMLButtonElement;
    engageBtn: HTMLButtonElement | null;
    l1Btns: Map<'acc' | 'lka', HTMLButtonElement>;
    destSel: HTMLSelectElement | null;
    cmpRows: HTMLElement[];
  } | null = null;
  private tab: 'now' | 'cmp' | 'task' = 'now';
  private sideFolded = false;
  private whoMinY = 0;
  private done = new Set<string>();
  private logSeen = 0;
  private taskSeen = 0;
  private uiT = 0;
  private lastLevelUi = -1;
  private lastAlertKey = '';
  private holdKeys = new Set<string>();
  private holdBtns = new Set<string>();
  private holdEls = new Map<DriveDir, HTMLButtonElement>();

  // ───────────────────────── 들어가기·나가기 ─────────────────────────

  enter(ctx: ModeContext): void {
    this.ctx = ctx;
    const sm = ctx.sceneMgr;
    const scene = sm.scene;
    // 장면 관리자 값 저장
    const fog = scene.fog instanceof THREE.Fog ? scene.fog : null;
    let key: THREE.DirectionalLight | null = null;
    const hidden: THREE.Object3D[] = [];
    for (const o of scene.children) {
      if (o instanceof THREE.DirectionalLight && o.castShadow && !key) key = o;
      if (o instanceof THREE.GridHelper && o.visible) hidden.push(o);
      if (o instanceof THREE.Mesh && o.geometry instanceof THREE.CircleGeometry && o.visible && o.geometry.parameters.radius >= 30) hidden.push(o);
    }
    this.saved = {
      fog: fog ? { near: fog.near, far: fog.far, color: fog.color.clone() } : null,
      bg: scene.background,
      near: sm.camera.near,
      far: sm.camera.far,
      minD: sm.controls.minDistance,
      maxD: sm.controls.maxDistance,
      maxPolar: sm.controls.maxPolarAngle,
      pan: sm.controls.enablePan,
      rot: sm.controls.enableRotate,
      zoom: sm.controls.enableZoom,
      hidden,
      key,
      keyPos: key ? key.position.clone() : new THREE.Vector3(),
      keyTgt: key ? key.target.position.clone() : new THREE.Vector3(),
      keyInt: key ? key.intensity : 0,
      shadow: key ? [key.shadow.camera.left, key.shadow.camera.right, key.shadow.camera.top, key.shadow.camera.bottom, key.shadow.camera.near, key.shadow.camera.far] : [0, 0, 0, 0, 0, 0],
      env: scene.environment,
      envI: scene.environmentIntensity
    };
    for (const o of hidden) o.visible = false;
    sm.camera.near = 0.06;
    sm.camera.far = 1500;
    sm.camera.updateProjectionMatrix();
    sm.controls.minDistance = 2.5;
    sm.controls.maxDistance = 170;
    sm.controls.maxPolarAngle = Math.PI * 0.48;
    sm.controls.enablePan = false;
    if (fog) {
      fog.near = 160;
      fog.far = 760;
      fog.color.set(0xdbe5ee);
    }
    // 하늘(구름 있는 360° 그림) — 배경과 반사(차 도장·유리)에 같이 쓴다
    this.skyTex = skyTexture();
    scene.background = this.skyTex;
    const pm = new THREE.PMREMGenerator(sm.renderer);
    this.envRT = pm.fromEquirectangular(this.skyTex);
    pm.dispose();
    scene.environment = this.envRT.texture;
    scene.environmentIntensity = 0.75;
    if (key) {
      const c = key.shadow.camera;
      c.left = -42;
      c.right = 42;
      c.top = 42;
      c.bottom = -42;
      c.near = 1;
      c.far = 220;
      c.updateProjectionMatrix();
    }

    // 3D
    const sim = new Sim();
    this.sim = sim;
    this.world = new World(sim.track);
    this.kit = new CarKit();
    this.ego = new EgoCar(this.kit);
    this.sensors = new Sensors();
    this.ego.group.add(this.sensors.car);
    this.root3d = new THREE.Group();
    this.root3d.name = 'auto-lab';
    this.root3d.add(this.world.group, this.ego.group, this.sensors.world, this.kit.group);
    for (const v of sim.vehs) {
      const n = this.kit.makeNpc(v.color, v.shape);
      this.npcs.set(v, n);
      this.root3d.add(n.group);
    }
    this.kit?.flush();
    sim.peds.forEach((p, i) => {
      const person = new Person(this.kit!, p.shirt, p.pants, i);
      this.people.push(person);
      this.root3d.add(person.group);
    });
    this.rain = makeRain();
    this.root3d.add(this.rain);
    sm.add(this.root3d);

    this.done = new Set(readJson<string[]>(TASK_KEY, []));
    this.view = 'chase';
    this.camLocal.set(...VIEWS.chase.cam);
    this.tgtLocal.set(...VIEWS.chase.tgt);
    this.blend = null;
    this.placed = false;
    this.tab = 'now';
    this.logSeen = 0;
    this.taskSeen = 0;
    this.lastLevelUi = -1;
    this.lastAlertKey = '';
    this.buildDom(ctx.root);
    sim.setLevel(0);
    this.world.setLevelZones(0);
    this.ego.setNoWheel(false);
    this.renderLevel();
    this.updateCamera(0);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    (window as unknown as Record<string, unknown>).__auto = this.debugApi();
  }

  exit(): void {
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    delete (window as unknown as Record<string, unknown>).__auto;
    const ctx = this.ctx;
    const sv = this.saved;
    if (ctx) {
      const sm = ctx.sceneMgr;
      sm.remove(this.root3d);
      sm.camera.clearViewOffset();
      if (sv) {
        const fog = sm.scene.fog instanceof THREE.Fog ? sm.scene.fog : null;
        if (fog && sv.fog) {
          fog.near = sv.fog.near;
          fog.far = sv.fog.far;
          fog.color.copy(sv.fog.color);
        }
        sm.scene.background = sv.bg;
        sm.scene.environment = sv.env;
        sm.scene.environmentIntensity = sv.envI;
        sm.camera.near = sv.near;
        sm.camera.far = sv.far;
        sm.camera.updateProjectionMatrix();
        sm.controls.minDistance = sv.minD;
        sm.controls.maxDistance = sv.maxD;
        sm.controls.maxPolarAngle = sv.maxPolar;
        sm.controls.enablePan = sv.pan;
        sm.controls.enableRotate = sv.rot;
        sm.controls.enableZoom = sv.zoom;
        for (const o of sv.hidden) o.visible = true;
        if (sv.key) {
          sv.key.position.copy(sv.keyPos);
          sv.key.target.position.copy(sv.keyTgt);
          sv.key.target.updateMatrixWorld();
          sv.key.intensity = sv.keyInt;
          const c = sv.key.shadow.camera;
          [c.left, c.right, c.top, c.bottom, c.near, c.far] = sv.shadow;
          c.updateProjectionMatrix();
        }
      }
    }
    this.skyTex?.dispose();
    this.skyTex = null;
    this.envRT?.dispose();
    this.envRT = null;
    for (const n of this.npcs.values()) n.dispose();
    this.npcs.clear();
    for (const p of this.people) p.dispose();
    this.people = [];
    this.ego?.dispose();
    this.kit?.dispose();
    this.world?.dispose();
    this.sensors?.dispose();
    if (this.rain) {
      this.rain.geometry.dispose();
      (this.rain.material as THREE.Material).dispose();
    }
    this.rain = null;
    this.ego = null;
    this.kit = null;
    this.world = null;
    this.sensors = null;
    this.sim = null;
    this.labels?.dispose();
    this.labels = null;
    this.wrap?.remove();
    this.wrap = null;
    this.els = null;
    this.audio?.close().catch(() => {});
    this.audio = null;
    this.holdKeys.clear();
    this.holdBtns.clear();
    this.saved = null;
    this.ctx = null;
  }

  // ───────────────────────── 입력 ─────────────────────────

  private onKey = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    const sim = this.sim;
    if (!sim) return;
    const dir = driveDir(e);
    if (dir) {
      // Ctrl·Alt·Cmd 와 함께 누른 W·S 등(저장·창 닫기 같은 단축키)은 건드리지 않는다
      if (!e.key.startsWith('Arrow') && (e.ctrlKey || e.altKey || e.metaKey)) return;
      this.holdKeys.add(e.code || e.key);
      this.syncInput();
      e.preventDefault();
      return;
    }
    if (/^[0-5]$/.test(e.key)) {
      this.setLevel(Number(e.key));
      e.preventDefault();
      return;
    }
    if (e.key === ' ' || e.code === 'Space') {
      if (!e.repeat) sim.space();
      this.unlockAudio();
      e.preventDefault();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (driveDir(e)) {
      this.holdKeys.delete(e.code || e.key);
      this.syncInput();
    }
    if (e.key === ' ' || e.code === 'Space') e.preventDefault();
  };

  private onBlur = (): void => {
    this.holdKeys.clear();
    this.holdBtns.clear();
    this.syncInput();
  };

  private syncInput(): void {
    const s = this.sim;
    if (!s) return;
    const k = this.holdKeys;
    const b = this.holdBtns;
    const held = { left: false, right: false, up: false, down: false };
    for (const c of k) {
      const d = DRIVE_KEYS[c];
      if (d) held[d] = true;
    }
    s.input.left = held.left || b.has('left');
    s.input.right = held.right || b.has('right');
    s.input.up = held.up || b.has('up');
    s.input.down = held.down || b.has('down');
    // 키로 눌러도 화면 단추가 눌린 것처럼 보이게
    for (const [name, btn] of this.holdEls) btn.classList.toggle('is-on', s.input[name]);
    this.unlockAudio();
  }

  private holdButton(name: DriveDir, label: string, sub: string, cls: string): HTMLButtonElement {
    const b = el('button', `ad-hold ${cls}`);
    this.holdEls.set(name, b);
    b.type = 'button';
    b.append(el('span', 'ad-hold-l', label), el('span', 'ad-hold-s', sub));
    const on = (e: PointerEvent): void => {
      e.preventDefault();
      b.setPointerCapture?.(e.pointerId);
      this.holdBtns.add(name);
      b.classList.add('is-on');
      this.syncInput();
    };
    const off = (): void => {
      this.holdBtns.delete(name);
      b.classList.remove('is-on');
      this.syncInput();
    };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('lostpointercapture', off);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    return b;
  }

  // ───────────────────────── 소리 ─────────────────────────

  private unlockAudio(): void {
    if (this.audio || !this.ctx?.settings.sound) return;
    try {
      this.audio = new AudioContext();
    } catch {
      this.audio = null;
    }
  }

  private beep(kind: 'soft' | 'warn' | 'alarm'): void {
    if (!this.ctx?.settings.sound) return;
    this.unlockAudio();
    const a = this.audio;
    if (!a) return;
    const n = kind === 'alarm' ? 3 : kind === 'warn' ? 2 : 1;
    const f = kind === 'alarm' ? 1320 : kind === 'warn' ? 990 : 660;
    for (let i = 0; i < n; i++) {
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = 'square';
      o.frequency.value = f;
      const t0 = a.currentTime + i * 0.16;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.06, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
      o.connect(g).connect(a.destination);
      o.start(t0);
      o.stop(t0 + 0.12);
    }
  }

  // ───────────────────────── 단계 ─────────────────────────

  private setLevel(n: number): void {
    const sim = this.sim;
    if (!sim || n < 0 || n > 5) return;
    sim.setLevel(n);
    this.world?.setLevelZones(n);
    this.ego?.setNoWheel(n === 5);
    if (n === 5 && this.view === 'driver') this.ego?.setHeadVisible(false);
    this.renderLevel();
  }

  // ───────────────────────── DOM ─────────────────────────

  private buildDom(root: HTMLElement): void {
    const wrap = el('div', 'ad-wrap');
    this.wrap = wrap;
    const ctx = this.ctx!;
    this.labels = new LabLabels(ctx, wrap, { bounds: () => this.bounds });

    // 차 위 표시
    const who = el('div', 'ad-who');
    const whoL = el('span', 'ad-who-l');
    const whoS = el('span', 'ad-who-s');
    who.append(el('span', 'ad-who-k', '운전 주체'), whoL, whoS);
    // 알림
    const alert = el('div', 'ad-alert');
    alert.setAttribute('role', 'status');
    alert.setAttribute('aria-live', 'polite');
    const alertT = el('strong', 'ad-alert-t');
    const alertS = el('span', 'ad-alert-s');
    alert.append(alertT, alertS);

    // ── 왼쪽: 계기 + 지도 + 시점 + 센서 ──
    const hud = el('section', 'ad-panel ad-hud');
    hud.setAttribute('aria-label', '계기와 지도');
    const gauges = el('div', 'ad-gauges');
    const spBox = el('div', 'ad-speed-box');
    const speed = el('span', 'ad-speed', '0');
    const limit = el('span', 'ad-limit', '80');
    spBox.append(speed, el('span', 'ad-unit', 'km/h'), limit);
    const small = el('div', 'ad-small');
    const wheelBox = el('div', 'ad-stat');
    const wsvg = svgEl('svg', { viewBox: '-12 -12 24 24', width: 26, height: 26, class: 'ad-wheel-ico', 'aria-hidden': 'true' });
    const wg = svgEl('g', {});
    wg.append(svgEl('circle', { r: 9, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.4 }), svgEl('path', { d: 'M-9 0 H-3 M3 0 H9 M0 3 V9', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round' }), svgEl('circle', { r: 3, fill: 'currentColor' }), svgEl('rect', { x: -1, y: -10.5, width: 2, height: 3, fill: '#f0a020' }));
    wsvg.append(wg);
    const wheelDeg = el('span', 'ad-stat-v', '0°');
    wheelBox.append(wsvg, el('span', 'ad-stat-k', '운전대'), wheelDeg);
    const gapBox = el('div', 'ad-stat');
    const gap = el('span', 'ad-stat-v', '—');
    gapBox.append(el('span', 'ad-stat-ico', '↔'), el('span', 'ad-stat-k', '앞차 거리'), gap);
    small.append(wheelBox, gapBox);
    const secRow = el('div', 'ad-sec-row');
    const sec = el('span', 'ad-sec');
    const chipWho = el('span', 'ad-chip-who');
    secRow.append(sec, chipWho);
    gauges.append(spBox, small, secRow);
    // 지도
    const map = this.buildMap();
    // 시점
    const views = el('div', 'ad-views');
    views.setAttribute('role', 'group');
    views.setAttribute('aria-label', '카메라 시점');
    const viewBtns = new Map<View, HTMLButtonElement>();
    for (const [id, name] of [
      ['chase', '뒤에서'],
      ['top', '위에서'],
      ['driver', '운전석']
    ] as const) {
      const b = button('ad-seg', name, () => this.setView(id));
      viewBtns.set(id, b);
      views.append(b);
    }
    // 센서(켜면 네 가지를 하나씩 끄고 켤 수 있다)
    const sens = el('div', 'ad-sens');
    const sensBtn = button('ad-sens-btn', '센서 시야', () => {
      const s = this.sensors;
      if (!s) return;
      s.setVisible(!s.visible);
      this.paintSensors();
    });
    sensBtn.title = '센서 구성은 회사마다 달라요(카메라만 쓰는 회사도, 라이다를 함께 쓰는 회사도 있어요).';
    const chips = el('div', 'ad-sens-chips');
    const sensChips = new Map<SensorId, HTMLButtonElement>();
    for (const s of SENSORS) {
      const b = button('ad-sens-chip', '', () => {
        this.sensors?.toggle(s.id);
        this.paintSensors();
      });
      b.style.setProperty('--c', s.color);
      b.title = s.note;
      b.append(el('span', 'ad-dot'), el('span', undefined, s.name));
      sensChips.set(s.id, b);
      chips.append(b);
    }
    sens.append(chips);
    const tools = el('div', 'ad-tools');
    tools.append(views, this.labels.button, sensBtn);
    // 지도(접을 수 있음)
    const mapBox = el('details', 'ad-mapbox');
    mapBox.open = !window.matchMedia(NARROW).matches;
    mapBox.append(el('summary', 'ad-mapbox-s', '지도'), map.svg);
    hud.append(gauges, tools, sens, mapBox);

    // ── 오른쪽: 탭 ──
    const side = el('section', 'ad-panel ad-side');
    const tabs = el('div', 'ad-tabs');
    tabs.setAttribute('role', 'tablist');
    const tabBtns = new Map<string, HTMLButtonElement>();
    for (const [id, name] of [
      ['now', '지금 단계'],
      ['cmp', '한눈에 비교'],
      ['task', '도전 과제']
    ] as const) {
      const b = button('ad-tab', name, () => {
        this.tab = id;
        if (this.sideFolded) this.setSideFolded(false);
        this.paintTabs();
      });
      b.setAttribute('role', 'tab');
      tabBtns.set(id, b);
      tabs.append(b);
    }
    const fold = button('ad-fold', '접기', () => this.setSideFolded(!this.sideFolded));
    fold.setAttribute('aria-expanded', 'true');
    fold.title = '오른쪽 설명 칸 접기/펼치기';
    tabs.append(fold);
    const tabNow = el('div', 'ad-tabc ad-now');
    const whoTable = el('div', 'ad-whot');
    whoTable.append(el('h3', 'ad-h3', '누가 하나요?'));
    const whoRows = new Map<string, HTMLElement>();
    for (const [k, name] of [
      ['steer', '조향(운전대)'],
      ['speed', '가감속(속도)'],
      ['monitor', '주변 감시'],
      ['fallback', '비상 대응'],
      ['odd', '작동 구역']
    ] as const) {
      const row = el('div', 'ad-whot-row');
      row.append(el('span', 'ad-whot-k', name), el('span', 'ad-whot-v'));
      whoRows.set(k, row);
      whoTable.append(row);
    }
    const legend = el('div', 'ad-legend');
    legend.append(el('span', 'ad-pill is-human', '사람'), el('span', 'ad-pill is-system', '시스템'));
    whoTable.append(legend);
    const lvCard = el('div', 'ad-lv');
    const logWrap = el('div', 'ad-logw');
    logWrap.append(el('h3', 'ad-h3', '방금 일어난 일'));
    const logBox = el('ol', 'ad-log');
    logWrap.append(logBox);
    const notes = el('details', 'ad-notes');
    notes.open = true;
    const sum = el('summary', 'ad-h3', '알아두기');
    const ul = el('ul', 'ad-notes-l');
    for (const n of NOTES) ul.append(el('li', undefined, n));
    notes.append(sum, ul);
    tabNow.append(whoTable, lvCard, logWrap, notes);

    const tabCmp = el('div', 'ad-tabc ad-cmp');
    const tw = el('div', 'ad-cmp-scroll');
    const table = el('table', 'ad-cmp-t');
    const thead = el('thead');
    const hr = el('tr');
    for (const h of ['단계', '이름', '조향·가감속', '주변 감시', '비상 대응', '작동 구역', '대표 예']) hr.append(el('th', undefined, h));
    thead.append(hr);
    const tbody = el('tbody');
    const cmpRows: HTMLElement[] = [];
    for (const L of LEVELS) {
      const tr = el('tr');
      tr.tabIndex = 0;
      tr.addEventListener('click', () => this.setLevel(L.n));
      tr.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') this.setLevel(L.n);
      });
      const nm = el('td');
      nm.append(el('strong', undefined, L.ko), el('span', 'ad-en', L.en));
      tr.append(el('td', 'ad-cmp-n', String(L.n)), nm, cell(L.drive), cell(L.monitor), cell(L.fallback), el('td', undefined, L.odd), el('td', undefined, L.example));
      tbody.append(tr);
      cmpRows.push(tr);
    }
    table.append(thead, tbody);
    tw.append(table);
    tabCmp.append(tw, el('p', 'ad-note', `${COMPARE_FOOT} · 줄을 누르면 그 단계로 바뀌어요.`));

    const tabTask = el('div', 'ad-tabc ad-task');
    side.append(tabs, tabNow, tabCmp, tabTask);

    // ── 위: 단계 고르기 + 그 단계의 단추 ──
    const top = el('section', 'ad-panel ad-top');
    top.setAttribute('aria-label', '단계 고르기');
    // ── 아래: 돌발 상황 + 운전 조작 ──
    const dock = el('section', 'ad-panel ad-dock');
    const lvRow = el('div', 'ad-levels');
    lvRow.setAttribute('role', 'radiogroup');
    lvRow.setAttribute('aria-label', '자율주행 단계');
    const lvBtns: HTMLButtonElement[] = [];
    for (const L of LEVELS) {
      const b = el('button', 'ad-lvb');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.append(el('span', 'ad-lvb-n', String(L.n)), el('span', 'ad-lvb-t', L.ko));
      b.addEventListener('click', () => this.setLevel(L.n));
      lvBtns.push(b);
      lvRow.append(b);
    }
    const ctrl = el('div', 'ad-ctrl');
    const evG = el('div', 'ad-grp ad-events');
    evG.append(el('span', 'ad-grp-t', '돌발 상황'));
    const evBtns = el('div', 'ad-evb');
    for (const ev of EVENTS) {
      const b = button('ad-ev', ev.name, () => {
        this.sim?.trigger(ev.id);
        this.unlockAudio();
      });
      b.dataset.ev = ev.id;
      evBtns.append(b);
    }
    evG.append(evBtns);
    const drG = el('div', 'ad-grp ad-drive');
    drG.append(el('span', 'ad-grp-t', '운전'));
    const pad = el('div', 'ad-pad');
    this.holdEls.clear();
    pad.append(this.holdButton('left', '◀', KEYS.btn.left, 'ad-h-left'), this.holdButton('up', '가속', KEYS.btn.up, 'ad-h-up'), this.holdButton('down', '브레이크', KEYS.btn.down, 'ad-h-down'), this.holdButton('right', '▶', KEYS.btn.right, 'ad-h-right'));
    const keyHint = el('div', 'ad-keyhint');
    keyHint.append(el('span', 'ad-keyhint-m', KEYS.guide), el('span', 'ad-keyhint-s', KEYS.guideSub));
    drG.append(pad, keyHint);
    const act = el('div', 'ad-grp ad-act');
    const spaceBtn = button('ad-space', '앞 보기 · 운전대 잡기', () => {
      this.sim?.space();
      this.unlockAudio();
    });
    spaceBtn.append(el('kbd', 'ad-kbd', 'Space'));
    const phoneBtn = button('ad-phone', '휴대폰 보기', () => {
      const s = this.sim;
      if (!s) return;
      s.setPhone(!s.phone);
      this.unlockAudio();
    });
    act.append(el('span', 'ad-grp-t', '운전자'));
    const actRow = el('div', 'ad-act-row');
    actRow.append(spaceBtn, phoneBtn);
    act.append(actRow);
    const actLv = el('div', 'ad-act-lv');
    top.append(lvRow, actLv);
    ctrl.append(evG, drG, act);
    dock.append(ctrl);

    const sheet = el('div', 'ad-sheet');
    sheet.append(top, dock, side);
    wrap.append(who, alert, hud, sheet);
    root.append(wrap);

    this.els = {
      who,
      whoL,
      whoS,
      alert,
      alertT,
      alertS,
      hud,
      speed,
      limit,
      wheelIco: wg,
      wheelDeg,
      gap,
      sec,
      chipWho,
      map: map.svg,
      mapEgo: map.ego,
      mapWorks: map.works,
      mapOdd: map.odd,
      mapFence: map.fence,
      mapDest: map.dest,
      mapLamps: map.lamps,
      viewBtns,
      sensBtn,
      sensChips,
      sensChipsBox: chips,
      side,
      fold,
      top,
      tabBtns,
      tabNow,
      tabCmp,
      tabTask,
      whoRows,
      lvCard,
      logBox,
      dock,
      sheet,
      lvBtns,
      act: actLv,
      spaceBtn,
      phoneBtn,
      engageBtn: null,
      l1Btns: new Map(),
      destSel: null,
      cmpRows
    };
    this.paintTabs();
    this.paintSensors();
    this.paintViews();
    this.renderTasks();
  }

  private buildMap(): { svg: SVGSVGElement; ego: SVGGElement; works: SVGGElement; odd: SVGPathElement; fence: SVGRectElement; dest: SVGGElement; lamps: SVGCircleElement[] } {
    const sim = this.sim!;
    const T = sim.track;
    const svg = svgEl('svg', { viewBox: '-330 -262 670 330', class: 'ad-map', role: 'img', 'aria-label': '지도: 순환 도로와 작동 구역' });
    svg.append(svgEl('rect', { x: -330, y: -262, width: 670, height: 330, class: 'ad-map-bg' }));
    const fence = svgEl('rect', { x: GEOFENCE.x0, y: GEOFENCE.z0, width: GEOFENCE.x1 - GEOFENCE.x0, height: GEOFENCE.z1 - GEOFENCE.z0, class: 'ad-map-fence', rx: 8 });
    svg.append(fence);
    for (const x of CROSS_X) svg.append(svgEl('path', { d: `M${x} -262 V-108`, class: 'ad-map-road' }));
    let d = '';
    const P = { x: 0, z: 0, h: 0 };
    for (let s = 0; s <= T.L; s += 8) {
      T.pose(Math.min(s, T.L - 0.01), 0, P);
      d += `${s === 0 ? 'M' : 'L'}${P.x.toFixed(1)} ${P.z.toFixed(1)} `;
    }
    svg.append(svgEl('path', { d: d + 'Z', class: 'ad-map-road' }));
    svg.append(svgEl('path', { d: d + 'Z', class: 'ad-map-line' }));
    let od = '';
    for (let s = ODD3[0]; s <= ODD3[1]; s += 8) {
      T.pose(s, 6, P);
      od += `${s === ODD3[0] ? 'M' : 'L'}${P.x.toFixed(1)} ${P.z.toFixed(1)} `;
    }
    const odd = svgEl('path', { d: od, class: 'ad-map-odd' });
    svg.append(odd);
    const works = svgEl('g', { class: 'ad-map-works' });
    svg.append(works);
    const lamps: SVGCircleElement[] = [];
    INTERSECTIONS.forEach((si) => {
      T.pose(si - 13, 11, P);
      const c = svgEl('circle', { cx: P.x.toFixed(1), cy: P.z.toFixed(1), r: 6, class: 'ad-map-lamp' });
      lamps.push(c);
      svg.append(c);
    });
    const dest = svgEl('g', { class: 'ad-map-dest' });
    for (const ds of DESTS) {
      let x = ds.x;
      let z = ds.z;
      if (ds.s !== undefined) {
        T.pose(ds.s, 16, P);
        x = P.x;
        z = P.z;
      } else {
        z = -246;
      }
      const g = svgEl('g', { class: ds.inside ? 'is-in' : 'is-out' });
      g.append(svgEl('circle', { cx: x.toFixed(1), cy: z.toFixed(1), r: 7 }));
      const tx = svgEl('text', { x: (x + 11).toFixed(1), y: (z + 5).toFixed(1) });
      tx.textContent = ds.name;
      g.append(tx);
      dest.append(g);
    }
    svg.append(dest);
    const lbl = svgEl('text', { x: GEOFENCE.x0 + 8, y: GEOFENCE.z1 - 8, class: 'ad-map-fence-t' });
    lbl.textContent = '허가 구역(4단계)';
    svg.append(lbl);
    const ego = svgEl('g', { class: 'ad-map-ego' });
    ego.append(svgEl('path', { d: 'M12 0 L-8 -8 L-4 0 L-8 8 Z' }));
    svg.append(ego);
    return { svg, ego, works, odd, fence, dest, lamps };
  }

  private setSideFolded(f: boolean): void {
    const e = this.els;
    if (!e || !this.wrap) return;
    this.sideFolded = f;
    this.wrap.classList.toggle('side-folded', f);
    e.side.classList.toggle('is-folded', f);
    e.fold.textContent = f ? '펼치기' : '접기';
    e.fold.setAttribute('aria-expanded', String(!f));
    this.viewKey = '';
    this.updateFrame();
  }

  private paintTabs(): void {
    const e = this.els;
    if (!e) return;
    for (const [id, b] of e.tabBtns) {
      const on = id === this.tab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', String(on));
    }
    e.tabNow.hidden = this.tab !== 'now';
    e.tabCmp.hidden = this.tab !== 'cmp';
    e.tabTask.hidden = this.tab !== 'task';
  }

  private paintSensors(): void {
    const e = this.els;
    const s = this.sensors;
    if (!e || !s) return;
    e.sensBtn.classList.toggle('is-on', s.visible);
    e.sensChipsBox.hidden = !s.visible;
    e.sensBtn.setAttribute('aria-pressed', String(s.visible));
    for (const [id, b] of e.sensChips) {
      b.classList.toggle('is-on', s.visible && s.on[id]);
      b.disabled = !s.visible;
      b.setAttribute('aria-pressed', String(s.on[id]));
    }
  }

  private paintViews(): void {
    const e = this.els;
    if (!e) return;
    for (const [id, b] of e.viewBtns) {
      b.classList.toggle('is-on', id === this.view);
      b.setAttribute('aria-pressed', String(id === this.view));
    }
  }

  /** 단계가 바뀔 때만 다시 그리는 부분 */
  private renderLevel(): void {
    const e = this.els;
    const sim = this.sim;
    if (!e || !sim) return;
    const L = LEVELS[sim.level]!;
    this.lastLevelUi = sim.level;
    this.wrap!.dataset.level = String(sim.level);
    e.lvBtns.forEach((b, i) => {
      b.classList.toggle('is-on', i === sim.level);
      b.setAttribute('aria-checked', String(i === sim.level));
    });
    e.cmpRows.forEach((r, i) => r.classList.toggle('is-on', i === sim.level));
    // 단계 설명
    e.lvCard.replaceChildren();
    const head = el('div', 'ad-lv-head');
    head.append(el('span', 'ad-lv-badge', String(L.n)));
    const ht = el('div', 'ad-lv-ht');
    ht.append(el('span', 'ad-lv-en', `Level ${L.n} · ${L.en}`), el('h2', 'ad-lv-title', `${L.n}단계 ${L.ko}`));
    head.append(ht);
    e.lvCard.append(head);
    if (L.n === 5) e.lvCard.append(el('p', 'ad-lv-flag', '아직 실제 차는 없음 — 상상 속의 차예요'));
    e.lvCard.append(el('p', 'ad-lv-body', L.body));
    const ex = el('p', 'ad-lv-ex');
    ex.append(el('span', 'ad-lv-ex-k', '대표 예'), el('span', undefined, L.example));
    e.lvCard.append(ex);
    e.lvCard.append(el('p', 'ad-lv-try', L.tryIt));
    // 단계별 조작
    e.act.replaceChildren();
    e.engageBtn = null;
    e.l1Btns.clear();
    e.destSel = null;
    if (L.n === 1) {
      for (const [id, name, sub] of [
        ['acc', '간격 유지', '속도'],
        ['lka', '차로 유지', '조향']
      ] as const) {
        const b = button('ad-feat', '', () => {
          this.sim?.setL1(id);
          this.renderLive();
        });
        b.append(el('strong', undefined, name), el('small', undefined, `${sub}만 시스템`));
        e.l1Btns.set(id, b);
        e.act.append(b);
      }
      e.act.append(el('span', 'ad-act-note', '둘 중 하나만 켤 수 있어요'));
    } else if (L.n === 2 || L.n === 3) {
      const b = button('ad-engage', L.n === 2 ? '주행 보조 켜기' : '자율주행 켜기', () => this.sim?.engage());
      e.engageBtn = b;
      e.act.append(b);
    } else if (L.n >= 4) {
      const lab = el('label', 'ad-dest');
      lab.append(el('span', undefined, '목적지'));
      const sel = el('select', 'ad-select');
      sel.append(new Option('고르기…', ''));
      for (const d of DESTS) sel.append(new Option(d.name, d.id));
      sel.addEventListener('change', () => {
        if (sel.value) this.sim?.setDest(sel.value);
        sel.value = '';
      });
      lab.append(sel);
      e.destSel = sel;
      e.act.append(lab);
    }
    e.act.append(button('ad-reset', '처음 위치로', () => this.sim?.resetPos()));
    // 지도
    e.mapOdd.classList.toggle('is-on', L.n === 3);
    e.mapFence.classList.toggle('is-on', L.n === 4);
    e.mapDest.classList.toggle('is-on', L.n >= 4);
    this.setLabelSpecs();
    this.renderLive();
  }

  /** 자주 바뀌는 것(5 Hz) */
  private renderLive(): void {
    const e = this.els;
    const sim = this.sim;
    if (!e || !sim) return;
    const L: LevelDef = LEVELS[sim.level]!;
    // 누가 하나요(단계 정의 + 1단계는 고른 기능)
    const who = { ...L.who };
    if (L.n === 1) {
      who.steer = sim.l1 === 'lka' ? 'system' : 'human';
      who.speed = sim.l1 === 'acc' ? 'system' : 'human';
    }
    // 2·3단계에서 기능이 꺼져 있으면(켜기 전, 공사 구간, 넘겨받은 뒤) 모두 사람이 한다
    const off = (L.n === 2 || L.n === 3) && !sim.engaged && !sim.mrm && !sim.tor;
    if (off) {
      who.steer = 'human';
      who.speed = 'human';
      who.monitor = 'human';
      who.fallback = 'human';
    }
    const set = (k: 'steer' | 'speed' | 'monitor' | 'fallback', note?: string): void => {
      const row = e.whoRows.get(k);
      if (!row) return;
      const v = row.querySelector('.ad-whot-v')!;
      const w = who[k];
      v.replaceChildren(el('span', `ad-pill ${w === 'human' ? 'is-human' : 'is-system'}`, w === 'human' ? '사람' : '시스템'));
      if (note) v.append(el('small', 'ad-whot-n', note));
      row.dataset.who = w;
    };
    const offNote = L.n === 2 ? '주행 보조 꺼짐' : '자율주행 꺼짐';
    set('steer', L.n === 1 ? (sim.l1 === 'lka' ? '차로 유지 켬' : '') : off ? offNote : undefined);
    set('speed', L.n === 1 ? (sim.l1 === 'acc' ? '간격 유지 켬' : '') : off ? offNote : undefined);
    set('monitor', L.n === 2 ? '눈은 늘 도로에' : undefined);
    set('fallback', off ? undefined : (L.whoNote.fallback ?? (L.n === 0 ? '긴급 자동 제동은 잠깐만' : undefined)));
    const oddRow = e.whoRows.get('odd');
    if (oddRow) oddRow.querySelector('.ad-whot-v')!.replaceChildren(el('span', 'ad-odd', L.oddShort));
    // 단계별 단추 상태
    for (const [id, b] of e.l1Btns) {
      const on = sim.l1 === id;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    }
    if (e.engageBtn) {
      const can = sim.canEngage();
      e.engageBtn.disabled = !can;
      e.engageBtn.classList.toggle('is-ready', can);
      e.engageBtn.textContent = sim.engaged ? (sim.level === 2 ? '주행 보조 켜짐' : '자율주행 중') : sim.level === 2 ? '주행 보조 켜기' : '자율주행 켜기';
      e.engageBtn.classList.toggle('is-on', sim.engaged);
    }
    e.phoneBtn.classList.toggle('is-on', sim.phone);
    e.phoneBtn.setAttribute('aria-pressed', String(sim.phone));
    e.phoneBtn.textContent = sim.phone ? '휴대폰 보는 중' : '휴대폰 보기';
    const torNow = !!sim.tor || (sim.level === 3 && sim.mrm === 'inlane');
    e.spaceBtn.classList.toggle('is-urgent', torNow || (sim.level === 2 && sim.attentionStage >= 1) || (sim.level === 2 && sim.lockout));
    e.spaceBtn.firstChild!.textContent = torNow ? '운전대 잡기' : sim.phone ? '앞 보기' : '앞 보기 · 운전대 잡기';
    e.dock.classList.toggle('no-drive', sim.level >= 4);
    // 로그
    if (sim.log.length !== this.logSeen) {
      this.logSeen = sim.log.length;
      e.logBox.replaceChildren();
      for (const it of sim.log.slice(-4).reverse()) {
        const li = el('li', `ad-log-i is-${it.tone}`);
        li.append(el('span', 'ad-log-lv', `${it.level}단계`), el('span', undefined, it.text));
        e.logBox.append(li);
      }
      if (!sim.log.length) e.logBox.append(el('li', 'ad-log-empty', '아래 「돌발 상황」 단추를 눌러 보세요.'));
    }
    if (!sim.log.length && !e.logBox.childElementCount) e.logBox.append(el('li', 'ad-log-empty', '아래 「돌발 상황」 단추를 눌러 보세요.'));
    // 과제
    if (sim.tasks.length !== this.taskSeen) {
      for (const id of sim.tasks.slice(this.taskSeen)) {
        if (this.done.has(id)) continue;
        this.done.add(id);
        const t = TASKS.find((x) => x.id === id);
        this.ctx?.playSound('ok');
        this.ctx?.toast(`도전 과제 통과! ${t ? t.title : ''}`, 'ok', 3800);
      }
      this.taskSeen = sim.tasks.length;
      writeJson(TASK_KEY, [...this.done]);
      this.renderTasks();
    }
    // 지도: 공사 구간
    this.paintMapWorks();
  }

  private paintMapWorks(): void {
    const e = this.els;
    const sim = this.sim;
    if (!e || !sim) return;
    const key = String(sim.worksVersion);
    if (e.mapWorks.dataset.v === key) return;
    e.mapWorks.dataset.v = key;
    e.mapWorks.replaceChildren();
    const P = { x: 0, z: 0, h: 0 };
    for (const w of sim.works) {
      let d = '';
      for (let s = w.s0 - TAPER; s <= w.s1; s += 6) {
        sim.track.pose(s, 6, P);
        d += `${d ? 'L' : 'M'}${P.x.toFixed(1)} ${P.z.toFixed(1)} `;
      }
      e.mapWorks.append(svgEl('path', { d }));
    }
  }

  private renderTasks(): void {
    const e = this.els;
    if (!e) return;
    const box = e.tabTask;
    box.replaceChildren();
    const n = TASKS.filter((t) => this.done.has(t.id)).length;
    const head = el('div', 'ad-task-head');
    head.append(el('h3', 'ad-h3', '도전 과제'), el('span', 'ad-task-n', `${n} / ${TASKS.length}`));
    box.append(head);
    const ol = el('ol', 'ad-task-l');
    for (const t of TASKS) {
      const ok = this.done.has(t.id);
      const li = el('li', `ad-task-i${ok ? ' is-done' : ''}`);
      li.append(el('span', 'ad-task-ck', ok ? '✓' : ''), el('div', 'ad-task-b'));
      const b = li.lastChild as HTMLElement;
      b.append(el('strong', undefined, t.title), el('p', undefined, t.text));
      ol.append(li);
    }
    box.append(ol);
    if (n > 0)
      box.append(
        button('ad-reset', '과제 기록 지우기', () => {
          this.done.clear();
          writeJson(TASK_KEY, []);
          this.renderTasks();
        })
      );
  }

  // ───────────────────────── 이름표 ─────────────────────────

  private setLabelSpecs(): void {
    const lb = this.labels;
    const ego = this.ego;
    const sim = this.sim;
    const world = this.world;
    if (!lb || !ego || !sim || !world) return;
    const a = ego.anchors;
    const sensOn = (id: SensorId) => (out: THREE.Vector3): boolean => {
      if (this.view === 'driver') return false;
      const s = this.sensors;
      if (s && s.visible && !s.on[id]) return false;
      const p = a[id === 'sonar' ? 'sonar' : id];
      return localAnchor(ego.group, p.x, p.y, p.z)(out);
    };
    const specs: LabelSpec[] = [
      { key: 'lidar', text: '라이다', at: sensOn('lidar'), side: 'above', priority: 1, tone: 'control' },
      { key: 'cam', text: '카메라', at: sensOn('cam'), side: 'left', priority: 2, tone: 'shaft' },
      { key: 'radar', text: '레이더', at: sensOn('radar'), side: 'right', priority: 2, tone: 'control' },
      { key: 'sonar', text: '초음파 센서', at: sensOn('sonar'), side: 'below', priority: 3, tone: 'warn' }
    ];
    if (sim.level < 5) {
      specs.push({
        key: 'wheel',
        text: '운전대',
        at: (out) => (this.view === 'driver' ? false : localAnchor(ego.group, a.wheel.x, a.wheel.y + 0.05, a.wheel.z)(out)),
        side: 'left',
        priority: 2
      });
    }
    specs.push({
      key: 'driver',
      text: sim.level >= 4 ? '승객(운전석)' : '운전자',
      at: (out) => (this.view === 'driver' ? false : localAnchor(ego.group, a.head.x, a.head.y + 0.1, a.head.z)(out)),
      side: 'left',
      priority: 2,
      tone: 'ok'
    });
    if (sim.level === 3) specs.push({ key: 'zone', text: '작동 구역 끝', at: (out) => (out.copy(world.oddAnchor), true), side: 'above', priority: 2, tone: 'ok' });
    if (sim.level === 4) specs.push({ key: 'zone', text: '허가 구역 경계', at: (out) => (out.copy(world.fenceAnchor), true), side: 'above', priority: 2, tone: 'ok' });
    lb.set(specs);
  }

  // ───────────────────────── 카메라 ─────────────────────────

  private setView(v: View): void {
    if (!this.ctx) return;
    const prev = this.view;
    this.view = v;
    const c = this.ctx.sceneMgr.controls;
    c.enableRotate = v !== 'driver';
    c.enableZoom = v !== 'driver';
    this.blend = {
      c0: this.camLocal.clone(),
      t0: this.tgtLocal.clone(),
      c1: new THREE.Vector3(...VIEWS[v].cam),
      t1: new THREE.Vector3(...VIEWS[v].tgt),
      t: prev === v ? 0.6 : 0
    };
    this.paintViews();
    this.ego?.setHeadVisible(v !== 'driver');
  }

  private updateCamera(dt: number): void {
    const ctx = this.ctx;
    const sim = this.sim;
    if (!ctx || !sim) return;
    const cam = ctx.sceneMgr.camera;
    const tgt = ctx.sceneMgr.controls.target;
    const e = sim.ego;
    // 사용자가 돌려 본 만큼 되읽기
    if (this.placed && !this.blend && this.view !== 'driver') {
      const c = Math.cos(this.lastYaw);
      const s = Math.sin(this.lastYaw);
      const inv = (wx: number, wy: number, wz: number, out: THREE.Vector3): void => {
        const dx = wx - this.lastX;
        const dz = wz - this.lastZ;
        out.set(dx * c - dz * s, wy, dx * s + dz * c);
      };
      inv(cam.position.x, cam.position.y, cam.position.z, this.camLocal);
      inv(tgt.x, tgt.y, tgt.z, this.tgtLocal);
    }
    if (this.blend) {
      const b = this.blend;
      b.t = Math.min(1, b.t + dt / 0.85);
      const k = 1 - Math.pow(1 - b.t, 3);
      this.camLocal.lerpVectors(b.c0, b.c1, k);
      this.tgtLocal.lerpVectors(b.t0, b.t1, k);
      if (b.t >= 1) this.blend = null;
    }
    // 카메라 방향은 차 방향을 조금 늦게 따라간다(굽은 길에서 옆모습이 보이게)
    if (!this.placed) this.camYaw = e.h;
    let dy = e.h - this.camYaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.camYaw += dy * (this.view === 'driver' ? 1 : Math.min(1, dt * 2.2));
    const yaw = this.camYaw;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const fw = (l: THREE.Vector3, out: THREE.Vector3): void => {
      out.set(e.x + l.x * c + l.z * s, l.y, e.z - l.x * s + l.z * c);
    };
    fw(this.camLocal, cam.position);
    fw(this.tgtLocal, tgt);
    if (this.view === 'driver') {
      // 운전석: 차에 딱 붙인다
      const ce = Math.cos(e.h);
      const se = Math.sin(e.h);
      const l = this.camLocal;
      cam.position.set(e.x + l.x * ce + l.z * se, l.y, e.z - l.x * se + l.z * ce);
      const t = this.tgtLocal;
      tgt.set(e.x + t.x * ce + t.z * se, t.y, e.z - t.x * se + t.z * ce);
    }
    cam.lookAt(tgt);
    this.lastX = e.x;
    this.lastZ = e.z;
    this.lastYaw = yaw;
    this.placed = true;
    // 그림자 카메라가 차를 따라간다
    const key = this.saved?.key;
    if (key) {
      const dir = new THREE.Vector3(5.5, 10, 5).normalize();
      const snap = 2;
      const cx = Math.round(e.x / snap) * snap;
      const cz = Math.round(e.z / snap) * snap;
      key.position.set(cx + dir.x * 90, dir.y * 90, cz + dir.z * 90);
      key.target.position.set(cx, 0, cz);
      key.target.updateMatrixWorld();
    }
  }

  /** 패널이 가리지 않는 영역의 가운데가 화면 중심이 되도록 투영을 옮긴다 */
  private updateFrame(): void {
    const ctx = this.ctx;
    const e = this.els;
    if (!ctx || !e || !this.wrap) return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    let x0 = 0;
    let x1 = W;
    let y0 = 0;
    let y1 = H;
    if (window.matchMedia(NARROW).matches) {
      y0 = e.hud.getBoundingClientRect().bottom;
      this.wrap.style.setProperty('--ad-alert-top', `${Math.round(y0 + 6)}px`);
      this.whoMinY = y0 + 64;
      y1 = e.sheet.getBoundingClientRect().top;
    } else {
      x0 = e.hud.getBoundingClientRect().right;
      const sr = e.side.getBoundingClientRect();
      // 접힌 오른쪽 칸은 위쪽 머리만 남으므로 3D 를 가리지 않는다고 본다
      x1 = this.sideFolded ? W : sr.left;
      y1 = e.dock.getBoundingClientRect().top;
      const tb = e.top.getBoundingClientRect().bottom;
      this.wrap.style.setProperty('--ad-alert-top', `${Math.round(tb + 8)}px`);
      this.whoMinY = tb + 84;
    }
    this.bounds = { x0: x0 + 4, y0: y0 + 4, x1: x1 - 4, y1: y1 - 4 };
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const key = `${W}x${H}:${Math.round(cx)},${Math.round(cy)}`;
    if (key === this.viewKey) return;
    this.viewKey = key;
    ctx.sceneMgr.camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
  }

  // ───────────────────────── 프레임 ─────────────────────────

  update(dt: number, t: number): void {
    const sim = this.sim;
    const ego = this.ego;
    const ctx = this.ctx;
    if (!sim || !ego || !ctx || !this.els) return;
    // 시뮬레이션은 잘게 나눠 돌린다
    const n = Math.max(1, Math.ceil(dt / 0.02));
    for (let i = 0; i < n; i++) sim.update(dt / n);
    for (const b of sim.takeBeeps()) this.beep(b);
    if (sim.level !== this.lastLevelUi) this.renderLevel();

    // 내 차
    const e = sim.ego;
    ego.setPose(e.x, e.z, e.h, e.spin, e.delta);
    ego.setLights(e.brake, e.blink, e.hazard || !!sim.tor, t);
    ego.updateDriver(dt, e.wheelDeg, sim.hands, t);
    // 다른 차
    const T = sim.track;
    for (const [v, car] of this.npcs) {
      car.group.visible = v.active;
      if (!v.active) {
        car.hideWheels();
        continue;
      }
      const steer = v.route === 'loop' ? v.dir * Math.atan(3.08 * T.curvature(v.s)) - (v.v > 0.5 ? v.dd / v.v : 0) * v.dir * 2 : 0;
      car.setPose(v.x, v.z, v.h, v.spin, steer);
      car.setLights(v.brake, v.blink, v.hazard, t + v.id * 0.13);
    }
    this.kit?.flush();
    sim.peds.forEach((p, i) => {
      const person = this.people[i];
      if (!person) return;
      person.group.visible = p.active && p.mode !== 'idle';
      if (person.group.visible) person.pose(p.x, p.z, p.h, p.phase, p.walking);
    });
    // 세상
    const world = this.world!;
    world.setLamps(sim);
    world.syncWorks(sim);
    world.update(t);
    world.setWet(sim.weather);
    this.weatherFx(dt, sim.weather);
    // 센서
    if (this.sensors) {
      const targets: Target[] = [];
      for (const v of sim.vehs) {
        if (!v.active) continue;
        const dx = v.x - e.x;
        const dz = v.z - e.z;
        if (dx * dx + dz * dz > 160 * 160) continue;
        targets.push({ x: v.x, z: v.z, h: v.h, len: v.len, wid: v.wid, hgt: 1.5, kind: 'car' });
      }
      for (const p of sim.peds) {
        if (!p.active || p.mode === 'idle') continue;
        const dx = p.x - e.x;
        const dz = p.z - e.z;
        if (dx * dx + dz * dz > 60 * 60) continue;
        targets.push({ x: p.x, z: p.z, h: p.h, len: 0.55, wid: 0.6, hgt: 1.75, kind: 'ped' });
      }
      const P = { x: 0, z: 0, h: 0 };
      for (const w of sim.works) {
        T.pose(w.s0 + 4, 5.6, P);
        const dx = P.x - e.x;
        const dz = P.z - e.z;
        if (dx * dx + dz * dz < 160 * 160) targets.push({ x: P.x, z: P.z, h: P.h, len: 2.6, wid: 1.8, hgt: 3.2, kind: 'work' });
      }
      this.sensors.update(dt, e.x, e.z, e.h, sim.weather, targets, ego.lidarSpin);
    }
    this.updateCamera(dt);
    this.frameT += dt;
    if (this.frameT > 0.25) {
      this.frameT = 0;
      this.updateFrame();
    }
    this.updateHud(t);
    this.uiT += dt;
    if (this.uiT > 0.2) {
      this.uiT = 0;
      this.renderLive();
    }
    this.labels?.update();
  }

  private weatherFx(dt: number, w: number): void {
    const ctx = this.ctx!;
    const fog = ctx.sceneMgr.scene.fog;
    if (fog instanceof THREE.Fog) {
      fog.near = 160 - w * 150;
      fog.far = 760 - w * 640;
      fog.color.setRGB(0.86 - w * 0.2, 0.9 - w * 0.2, 0.93 - w * 0.18);
    }
    const key = this.saved?.key;
    if (key && this.saved) key.intensity = this.saved.keyInt * (1 - w * 0.55);
    const rain = this.rain;
    if (!rain) return;
    rain.visible = w > 0.02;
    if (!rain.visible) return;
    (rain.material as THREE.LineBasicMaterial).opacity = 0.5 * w;
    const cam = ctx.sceneMgr.camera.position;
    const pos = rain.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const fall = 24 * dt;
    for (let i = 0; i < arr.length; i += 6) {
      let y = arr[i + 1]! - fall;
      let x = arr[i]!;
      let z = arr[i + 2]!;
      if (y < 0 || Math.abs(x - cam.x) > 35 || Math.abs(z - cam.z) > 35) {
        x = cam.x + (Math.random() - 0.5) * 70;
        z = cam.z + (Math.random() - 0.5) * 70;
        y = y < 0 ? 22 + Math.random() * 4 : Math.random() * 26;
      }
      arr[i] = x;
      arr[i + 1] = y;
      arr[i + 2] = z;
      arr[i + 3] = x - 0.08;
      arr[i + 4] = y + 0.9;
      arr[i + 5] = z;
    }
    pos.needsUpdate = true;
  }

  private updateHud(t: number): void {
    const e = this.els!;
    const sim = this.sim!;
    const ego = sim.ego;
    const kmh = Math.round(ego.v * 3.6);
    e.speed.textContent = String(kmh);
    const lim = sim.ego.s < 440 ? 80 : sim.ego.s < 675.6 ? 50 : sim.ego.s < 1115.6 ? 40 : 30;
    e.limit.textContent = String(lim);
    e.limit.classList.toggle('is-over', kmh > lim + 3);
    e.wheelIco.setAttribute('transform', `rotate(${(-ego.wheelDeg).toFixed(1)})`);
    e.wheelDeg.textContent = `${ego.wheelDeg > 0.5 ? '왼쪽 ' : ego.wheelDeg < -0.5 ? '오른쪽 ' : ''}${Math.abs(Math.round(ego.wheelDeg))}°`;
    e.gap.textContent = sim.leadGap === null || sim.leadGap > 150 ? '—' : `${Math.round(sim.leadGap)} m`;
    e.sec.textContent = sim.sectionName();
    const who = sim.who();
    e.chipWho.textContent = `운전: ${who.kind === 'tor' ? '넘겨받기!' : who.label}`;
    e.chipWho.dataset.kind = who.kind;
    // 지도 위 내 차·신호
    e.mapEgo.setAttribute('transform', `translate(${ego.x.toFixed(1)} ${ego.z.toFixed(1)}) rotate(${((-ego.h * 180) / Math.PI).toFixed(1)})`);
    e.mapLamps.forEach((c, i) => c.setAttribute('data-l', sim.mainLamp(i)));
    // 차 위 표시
    const ctx = this.ctx!;
    const cam = ctx.sceneMgr.camera;
    const W = this.wrap!.clientWidth;
    const H = this.wrap!.clientHeight;
    const p = new THREE.Vector3(ego.x, 2.55, ego.z).project(cam);
    const show = this.view !== 'driver' && p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1;
    e.who.hidden = !show;
    if (show) {
      // 위쪽 패널·알림과 겹치지 않게 아래로만 밀어 둔다
      const py = Math.max(this.whoMinY, (-p.y * 0.5 + 0.5) * H);
      e.who.style.transform = `translate(${((p.x * 0.5 + 0.5) * W).toFixed(1)}px, ${py.toFixed(1)}px)`;
    }
    e.who.dataset.kind = who.kind;
    if (e.whoL.textContent !== who.label) e.whoL.textContent = who.label;
    if (e.whoS.textContent !== who.sub) e.whoS.textContent = who.sub;
    e.who.classList.toggle('is-blink', who.kind === 'tor' && Math.floor(t * 3) % 2 === 0);
    // 알림
    const al = sim.alert();
    const key = al ? `${al.key}|${al.text}|${al.sub ?? ''}` : '';
    if (key !== this.lastAlertKey) {
      this.lastAlertKey = key;
      e.alert.hidden = !al;
      if (al) {
        e.alert.dataset.tone = al.tone as Tone;
        e.alertT.textContent = al.text;
        e.alertS.textContent = al.sub ?? '';
        e.alertS.hidden = !al.sub;
      }
    }
    // 시험 스크립트용 상태
    const w = this.wrap!;
    w.dataset.who = who.kind;
    w.dataset.hands = sim.hands;
    w.dataset.speed = String(kmh);
    w.dataset.tor = sim.tor ? sim.tor.t.toFixed(1) : '';
    w.dataset.mrm = sim.mrm ?? '';
    w.dataset.engaged = String(sim.engaged);
    w.dataset.aeb = String(sim.aeb);
    w.dataset.view = this.view;
  }

  // ───────────────────────── 검사 훅 ─────────────────────────

  private debugApi(): Record<string, unknown> {
    return {
      level: (n: number) => this.setLevel(n),
      event: (id: string) => this.sim?.trigger(id as never),
      view: (v: View) => this.setView(v),
      space: () => this.sim?.space(),
      phone: (on: boolean) => this.sim?.setPhone(on),
      engage: () => this.sim?.engage(),
      l1: (f: 'acc' | 'lka') => this.sim?.setL1(f),
      dest: (id: string) => this.sim?.setDest(id),
      sensors: (on: boolean) => {
        this.sensors?.setVisible(on);
        this.paintSensors();
      },
      tab: (id: 'now' | 'cmp' | 'task') => {
        this.tab = id;
        this.paintTabs();
      },
      place: (s: number, d: number, kmh: number) => {
        const sim = this.sim;
        if (!sim) return;
        sim.teleport(s, d ?? LANES[1], kmh / 3.6);
        this.placed = false;
      },
      cam: (c: number[], tg: number[]) => {
        this.camLocal.set(c[0]!, c[1]!, c[2]!);
        this.tgtLocal.set(tg[0]!, tg[1]!, tg[2]!);
        this.blend = null;
        this.placed = false;
      },
      state: () => {
        const s = this.sim;
        if (!s) return null;
        const e = s.ego;
        return {
          level: s.level,
          s: +e.s.toFixed(1),
          d: +e.d.toFixed(2),
          kmh: +(e.v * 3.6).toFixed(1),
          wheel: +e.wheelDeg.toFixed(1),
          steerBy: s.steerBy,
          speedBy: s.speedBy,
          hands: s.hands,
          phone: s.phone,
          engaged: s.engaged,
          tor: s.tor ? +s.tor.t.toFixed(1) : null,
          mrm: s.mrm,
          aeb: s.aeb,
          gap: s.leadGap === null ? null : +s.leadGap.toFixed(1),
          weather: +s.weather.toFixed(2),
          log: s.log.slice(-3).map((x) => x.text),
          tasks: [...this.done]
        };
      },
      work: () => WORK_FIXED,
      /** 한 번 그릴 때의 그리기 호출·삼각형 수(그림자 패스 포함) */
      info: () => {
        const sm = this.ctx?.sceneMgr;
        if (!sm) return null;
        const r = sm.renderer;
        r.info.autoReset = false;
        r.info.reset();
        r.render(sm.scene, sm.camera);
        const by: Record<string, number> = {};
        const countIn = (root: THREE.Object3D, name: string): void => {
          let n = 0;
          root.traverseVisible((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh || (o as THREE.Line).isLine) n += Array.isArray(m.material) ? Math.max(1, m.geometry.groups.length) : 1;
          });
          by[name] = (by[name] ?? 0) + n;
        };
        if (this.world) this.world.group.children.forEach((c, i) => countIn(c, `w${i}:${c.name || c.type}`));
        if (this.ego) countIn(this.ego.group, 'ego');
        for (const n of this.npcs.values()) countIn(n.group, 'npc');
        for (const p of this.people) countIn(p.group, 'ped');
        if (this.sensors) countIn(this.sensors.world, 'sensW');
        const out = { calls: r.info.render.calls, tris: r.info.render.triangles, geos: r.info.memory.geometries, tex: r.info.memory.textures, quality: sm.getQuality(), by };
        r.info.autoReset = true;
        return out;
      }
    };
  }
}

function cell(text: string): HTMLTableCellElement {
  const td = el('td');
  const human = text.startsWith('사람');
  const sys = text.startsWith('시스템');
  if (human || sys) td.append(el('span', `ad-pill ${human ? 'is-human' : 'is-system'}`, human ? '사람' : '시스템'), el('span', 'ad-cmp-sub', text.replace(/^(사람|시스템)/, '')));
  else td.textContent = text;
  return td;
}

/** 360° 하늘: 위는 파랑 → 지평선 쪽 옅은 하늘, 지평선 위에 뭉게구름, 아래는 흐린 땅 색 */
function skyTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#3d78c0');
  gr.addColorStop(0.25, '#6a9ed6');
  gr.addColorStop(0.42, '#a9cbe8');
  gr.addColorStop(0.495, '#e4edf3');
  gr.addColorStop(0.505, '#b9c2bf');
  gr.addColorStop(0.56, '#7d8a78');
  gr.addColorStop(1, '#4f5a4c');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  // 구름: 부드러운 흰 덩어리를 여러 겹(가로로 이어지게 양 끝도 그림)
  let seed = 7;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const blob = (x: number, y: number, rx: number, ry: number, a: number): void => {
    for (const dx of [0, -W, W]) {
      const rg = g.createRadialGradient(x + dx, y, 0, x + dx, y, rx);
      rg.addColorStop(0, `rgba(255,255,255,${a})`);
      rg.addColorStop(0.55, `rgba(250,252,255,${a * 0.55})`);
      rg.addColorStop(1, 'rgba(250,252,255,0)');
      g.save();
      g.translate(x + dx, y);
      g.scale(1, ry / rx);
      g.translate(-(x + dx), -y);
      g.fillStyle = rg;
      g.beginPath();
      g.arc(x + dx, y, rx, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  };
  for (let k = 0; k < 26; k++) {
    const cx = rnd() * W;
    const cy = H * (0.3 + rnd() * 0.15);
    const n = 5 + Math.floor(rnd() * 6);
    const sz = 40 + rnd() * 70;
    for (let i = 0; i < n; i++) blob(cx + (rnd() - 0.5) * sz * 3, cy + (rnd() - 0.5) * sz * 0.35, sz * (0.6 + rnd() * 0.7), sz * (0.32 + rnd() * 0.2), 0.5 + rnd() * 0.35);
    // 구름 밑면은 살짝 회색
    blob(cx, cy + sz * 0.22, sz * 1.6, sz * 0.18, 0.12);
  }
  // 높은 새털구름
  for (let k = 0; k < 14; k++) blob(rnd() * W, H * (0.12 + rnd() * 0.14), 120 + rnd() * 160, 10 + rnd() * 10, 0.25);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

function makeRain(): THREE.LineSegments {
  const N = 2200;
  const pos = new Float32Array(N * 6);
  for (let i = 0; i < N; i++) {
    const x = (Math.random() - 0.5) * 70;
    const y = Math.random() * 26;
    const z = (Math.random() - 0.5) * 70;
    pos.set([x, y, z, x - 0.08, y + 0.9, z], i * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.LineBasicMaterial({ color: 0xc4d0dc, transparent: true, opacity: 0, depthWrite: false });
  const l = new THREE.LineSegments(g, m);
  l.frustumCulled = false;
  l.visible = false;
  l.userData.noAO = true;
  return l;
}
