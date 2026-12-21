// 탐구 실험 — 에어로켓 설계·발사(#/lab/rocket)
// 화면·통합: 계산(rocket/physics) → 3D(rocket/model 로켓·작업대, rocket/field 운동장·발사대) → 패널(rocket/panel)·그래프(rocket/graph)·공용 이름표.
// 탭: 만들기(작업대) / 설계(작업대, 받침 위 로켓) / 바람 시험(풍동, rocket/tunnel) / 발사·기록(운동장).
// 쿼리(캡처·검사용): rkt rkstage rkpreset rkfin rkclay rkspan rknose rkangle rkwind rkpress rkfire rkpause rkswing rksweep rkslow rkfit rklabel
//   바람 시험: rkalpha rktpreset rktwind rkrelease rkmarks(쉼표로 예 이름 — 차례로 자리 남기기)
// window.__rk 는 검사용.

import * as THREE from 'three';
import type { AppMode, ModeContext } from '../modes/types';
import type { CameraView, EnvSnapshot } from '../scene/SceneSetup';
import { readJson, writeJson } from '../modes/dom';
import { LabLabels, worldAnchor, type LabelSpec } from './common/labels';
import {
  DEFAULT_DESIGN, DEFAULT_LAUNCH, DIAG_TEXT, FIN_MAT_NAME, K, FIN_SHAPE_NAME, FIT_NAME, FIT_TEST, NOSE_NAME, NOSE_RANGE,
  PART_NAME, PRESETS, PRESSURE_NAME, STAGES, TASK_LIGHT_G, TASK_LIGHT_M, TASK_M85, TASKS, type Preset
} from './rocket/data';
import { aeroGeo, aeroParts, angleSweep, diagnose, fixDesign, pinned, simulate, statics, verdictLabel, whirl, type AeroGeo, type AeroKey, type AeroResult } from './rocket/physics';
import { ForceViz, Tunnel, TS, type ForcePartView } from './rocket/tunnel';
import { Bench, RocketModel, STAND_H, type RocketPart } from './rocket/model';
import { Field, Launcher, PIVOT_H, TUBE_L } from './rocket/field';
import { RocketPanel, TUNNEL_PRESETS, type LogRow, type TabKey, type TunnelPreset, type WindLevel } from './rocket/panel';
import { SweepGraph } from './rocket/graph';
import type { Design, Fit, FlightResult, Launch, Statics, TrajPoint } from './rocket/types';

const D2R = Math.PI / 180;
const K_R = K.d / 2; // 몸통 반지름 cm
const DS = 0.06; // 작업대에서 로켓 크기(1 cm → 0.06)
const FS = 0.01; // 운동장에서 로켓 크기(실제 크기, m)
const TABLE_Y = 0.8;
const AXIS_Y = TABLE_Y + STAND_H * DS; // 설계 화면 로켓 축 높이
const SKY = 0xcfe3f5;
const TASK_KEY = 'rk-tasks';
// 만들기 단계 번호: 1 준비물 · 2 몸통 감기 · 3 테이프 · 4 머리 · 5 뽁 시험 · 6 날개 · 7 무게중심 · 8 발사
const ST_POP = 5;
const ST_FINS = 6;
const ST_CG = 7;
const ST_LAUNCH = 8;
const POP_ANGLE = 82; // 뽁 시험: 발사관을 거의 세워 둔다(사진처럼)
const WHIRL_T = 6;
const WHIRL_R = 2.4;
const TAXIS = 2.1; // 풍동에서 로켓 축(무게중심 핀) 높이
const WIND_V: Record<WindLevel, number> = { low: 5, mid: 8, high: 11 }; // 놓아 보기 계산에 쓰는 바람 m/s
const WIND_K: Record<WindLevel, number> = { low: 0.45, mid: 1, high: 1.7 }; // 화살표 길이·흐름 속도 배수(힘 ∝ 바람²)
const RELEASE_T = 3; // 놓아 보기 계산 시간(초)
const RELEASE_SLOW = 0.2; // 놓아 보기를 느리게 보여 준다(실제는 아주 빨리 움직인다)
const T_PRESET: Record<TunnelPreset, Partial<Design>> = {
  nofin: { finN: 0 },
  fin3: { finN: 3 },
  fin6: { finN: 6 },
  front: { finN: 3, finPos: 12 },
  big: { finN: 4, finSpan: 7, finRoot: 9 }
};

interface LogEntry {
  design: Design;
  launch: Launch;
  mass: number;
  margin: number;
  result: FlightResult;
  change: string;
  x0: number;
}

type Scene = 'bench' | 'field' | 'tunnel';

export class AirRocket implements AppMode {
  private ctx: ModeContext | null = null;
  private rocket: RocketModel | null = null;
  private bench: Bench | null = null;
  private benchLauncher: Launcher | null = null;
  private field: Field | null = null;
  private panel: RocketPanel | null = null;
  private graph: SweepGraph | null = null;
  private labels: LabLabels | null = null;
  private offs: (() => void)[] = [];
  private snap: EnvSnapshot | null = null;
  private fieldFog: THREE.Fog | null = null;
  private skyColor = new THREE.Color(SKY);
  private stringLine: THREE.Line | null = null;
  private stringMat: THREE.LineBasicMaterial | null = null;
  private orbit: THREE.LineLoop | null = null;
  // 바람 시험
  private tunnel: Tunnel | null = null;
  private forces: ForceViz | null = null;
  private geo: AeroGeo | null = null;
  private refSt: Statics = statics(DEFAULT_DESIGN);
  private refGeo: AeroGeo = aeroGeo(DEFAULT_DESIGN, statics(DEFAULT_DESIGN));
  private tAlpha = 10;
  private tWind: WindLevel = 'mid';
  private release: { a: number[]; t: number; pause: number } | null = null;
  private marks: { x: number; name: string }[] = [];
  private disp: { parts: Record<AeroKey, { cn: number; x: number }>; cp: number; init: boolean } = {
    parts: { nose: { cn: 0, x: 0 }, body: { cn: 0, x: 0 }, fins: { cn: 0, x: 0 } },
    cp: 0,
    init: false
  };
  private tUiT = 0;
  private tViewT = 0;
  private tunnelViewKey = '';
  private aeroNow: AeroResult | null = null;
  private orbitMat: THREE.LineDashedMaterial | null = null;

  private design: Design = { ...DEFAULT_DESIGN };
  private launch: Launch = { ...DEFAULT_LAUNCH };
  private st: Statics = statics(DEFAULT_DESIGN);
  private tab: TabKey = 'design';
  private stage = 0;
  private sceneKind: Scene = 'bench';
  private slow = false;
  private stageT = 0;
  private frameT = 0;
  private bounds = { x0: 0, y0: 0, x1: 1, y1: 1 };
  private frameKey = '';

  // 비행 재생
  private flight: FlightResult | null = null;
  private flightDesign: Design | null = null;
  private flightLaunch: Launch | null = null;
  private playT = 0;
  private flying = false;
  private paused = false;
  private stuckT = -1;
  private startX = 0;
  private startY = 0;
  private camCur = new THREE.Vector3();

  // 줄 돌리기
  private whirlA: number[] | null = null;
  private whirlT = 0;
  private whirlPause = -1;

  // 뽑아 보기
  private fitAnim: { fit: Fit; t: number } | null = null; // 뽁 시험: 펌프를 살짝 밟은 뒤
  private pressT = -1; // 발사: 펌프를 힘껏 밟는 움직임 시간
  private puffs: THREE.Group | null = null;
  private puffMat: THREE.MeshBasicMaterial | null = null;
  private popBase = new THREE.Vector3();

  // 기록·과제
  private log: LogEntry[] = [];
  private loaded = -1;
  private done = new Set<string>();
  private sawUnstable = false;
  private sweepBest: { angle: number; wind: number; pressure: Launch['pressure']; key: string } | null = null;

  private readonly tmpV = new THREE.Vector3();

  // ───────────────────────── 생명주기 ─────────────────────────

  enter(ctx: ModeContext): void {
    this.ctx = ctx;
    const sm = ctx.sceneMgr;
    const q = new URLSearchParams(location.search);
    this.snap = sm.captureEnvironment();
    this.design = { ...DEFAULT_DESIGN };
    this.launch = { ...DEFAULT_LAUNCH };
    this.tab = 'design';
    this.stage = 0;
    this.slow = false;
    this.flight = null;
    this.flying = false;
    this.paused = false;
    this.whirlA = null;
    this.fitAnim = null;
    this.log = [];
    this.loaded = -1;
    this.sweepBest = null;
    this.sawUnstable = false;
    this.frameKey = '';
    this.done = new Set(readJson<string[]>(TASK_KEY, []).filter((x) => TASKS.some((t) => t.id === x)));

    this.bench = new Bench();
    sm.add(this.bench.root);
    // 작업대 위 발사대(0.06 배 로켓과 같은 비율). 호스는 짧게 작업대 위로
    this.benchLauncher = new Launcher({ hose: 0.3, dir: [-1, -0.25] });
    this.benchLauncher.root.scale.setScalar(DS * 100);
    this.benchLauncher.root.position.set(0.9, TABLE_Y, 0);
    this.bench.root.add(this.benchLauncher.root);
    // 뽁 시험: 느슨할 때 몸통과 발사관 틈으로 새는 바람 자국(작은 흰 고리 셋)
    this.puffMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0, depthWrite: false, depthTest: false });
    this.puffs = new THREE.Group();
    const pg = new THREE.TorusGeometry(K_R * 0.06 * 1.25, 0.012, 6, 24); // 몸통보다 조금 큰 고리
    for (let i = 0; i < 3; i++) {
      const pm = new THREE.Mesh(pg, this.puffMat);
      this.puffs.add(pm);
    }
    this.puffs.visible = false;
    this.bench.root.add(this.puffs);
    this.pressT = -1;
    this.field = new Field();
    this.field.root.visible = false;
    sm.add(this.field.root);
    this.rocket = new RocketModel();
    sm.add(this.rocket.root);
    this.tunnel = new Tunnel(TAXIS);
    this.tunnel.root.visible = false;
    sm.add(this.tunnel.root);
    this.forces = new ForceViz();
    this.forces.g.visible = false;
    this.rocket.root.add(this.forces.g);
    this.tAlpha = 10;
    this.tWind = 'mid';
    this.release = null;
    this.marks = [];
    this.disp.init = false;
    this.fieldFog = new THREE.Fog(SKY, 90, 420);
    this.stringMat = new THREE.LineBasicMaterial({ color: 0x334155 });
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
    this.stringLine = new THREE.Line(sg, this.stringMat);
    this.stringLine.visible = false;
    this.stringLine.frustumCulled = false;
    sm.add(this.stringLine);
    // 줄 돌리기 궤도(점선 원)
    const op: number[] = [];
    for (let i = 0; i < 96; i++) {
      const t = (i / 96) * Math.PI * 2;
      op.push(WHIRL_R * Math.sin(t), AXIS_Y + 0.5, WHIRL_R * Math.cos(t));
    }
    const og = new THREE.BufferGeometry();
    og.setAttribute('position', new THREE.Float32BufferAttribute(op, 3));
    this.orbitMat = new THREE.LineDashedMaterial({ color: 0x64748b, dashSize: 0.12, gapSize: 0.08, transparent: true, opacity: 0.7 });
    this.orbit = new THREE.LineLoop(og, this.orbitMat);
    this.orbit.computeLineDistances();
    this.orbit.visible = false;
    sm.add(this.orbit);

    sm.controls.minDistance = 0.4;
    sm.controls.maxDistance = 260;

    this.graph = new SweepGraph();
    const panel = new RocketPanel(
      {
        tab: (k) => this.setTab(k),
        stage: (i) => this.go(i),
        fitTest: (f) => this.fitTest(f),
        stomp: () => this.stomp(),
        preset: (k) => this.applyPreset(k),
        design: (p) => this.setDesign(p),
        whirl: () => this.toggleWhirl(),
        launch: (p) => this.setLaunch(p),
        fire: () => this.fire(),
        slow: (on) => this.setSlow(on),
        sweep: () => this.runSweep(),
        loadLog: (i) => this.loadLog(i),
        clearLog: () => this.clearLog(),
        tunnelWind: (w) => this.setTunnelWind(w),
        tunnelAlpha: (deg) => this.setTunnelAlpha(deg),
        tunnelPreset: (k) => this.applyTunnelPreset(k),
        markSave: () => this.saveMark(),
        markClear: () => this.clearMarks(),
        release: () => this.toggleRelease()
      },
      this.graph
    );
    this.panel = panel;
    ctx.root.append(panel.wrap);
    this.labels = new LabLabels(ctx, panel.wrap, { bounds: () => this.bounds });
    panel.setLabelButton(this.labels.button);

    this.on(window, 'resize', this.onResize);
    this.on(window, 'keydown', this.onKey as EventListener);

    this.rebuild();
    panel.setLaunch(this.launch);
    panel.renderTasks(this.done);
    panel.renderLog([], -1, -1);
    panel.setTunnel(this.tAlpha, this.tWind, false);
    panel.setMarks([]);
    this.tunnel!.windK = WIND_K[this.tWind];
    this.applyQuery(q);
    if (this.tab === 'design' && this.sceneKind === 'bench') this.useScene('bench', true);
    this.updateFrame(true);
    this.flyCurrent(true);
    this.install();
  }

  exit(): void {
    for (const off of this.offs) off();
    this.offs = [];
    const ctx = this.ctx;
    if (ctx) {
      const sm = ctx.sceneMgr;
      sm.camera.clearViewOffset();
      // 운동장 하늘·안개를 썼다면 원래 것으로(테마가 그사이 바꾼 것은 건드리지 않는다)
      if (this.snap) {
        const cur = this.snap;
        if (sm.scene.background === this.skyColor) sm.scene.background = cur.background;
        if (sm.scene.fog === this.fieldFog) sm.scene.fog = cur.fog;
        sm.camera.near = cur.near;
        sm.camera.far = cur.far;
        sm.camera.updateProjectionMatrix();
        sm.setStageVisible(cur.stage);
        const c = sm.controls;
        Object.assign(c, cur.controls);
      }
    }
    this.labels?.dispose();
    this.labels = null;
    this.panel?.dispose();
    this.panel = null;
    this.graph?.dispose();
    this.graph = null;
    this.rocket?.dispose();
    this.rocket = null;
    this.benchLauncher?.dispose();
    this.benchLauncher = null;
    if (this.puffs) {
      (this.puffs.children[0] as THREE.Mesh | undefined)?.geometry.dispose();
      this.puffs.removeFromParent();
    }
    this.puffs = null;
    this.puffMat?.dispose();
    this.puffMat = null;
    this.bench?.dispose();
    this.bench = null;
    this.field?.dispose();
    this.forces?.dispose();
    this.forces = null;
    this.tunnel?.dispose();
    this.tunnel = null;
    this.release = null;
    this.field = null;
    if (this.stringLine) {
      this.stringLine.geometry.dispose();
      this.stringLine.removeFromParent();
    }
    this.stringLine = null;
    this.stringMat?.dispose();
    this.stringMat = null;
    if (this.orbit) {
      this.orbit.geometry.dispose();
      this.orbit.removeFromParent();
    }
    this.orbit = null;
    this.orbitMat?.dispose();
    this.orbitMat = null;
    this.fieldFog = null;
    this.snap = null;
    const w = window as unknown as Record<string, unknown>;
    delete w.__rk;
    this.ctx = null;
  }

  private on(target: EventTarget, type: string, fn: EventListener, opts?: AddEventListenerOptions): void {
    target.addEventListener(type, fn, opts);
    this.offs.push(() => target.removeEventListener(type, fn, opts));
  }

  // ───────────────────────── 쿼리 ─────────────────────────

  private applyQuery(q: URLSearchParams): void {
    const num = (k: string): number | null => {
      const v = q.get(k);
      if (v === null || v === '') return null;
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    };
    const pre = q.get('rkpreset');
    if (pre && PRESETS.some((p) => p.key === pre)) this.applyPreset(pre as Preset['key']);
    const patch: Partial<Design> = {};
    const fin = num('rkfin');
    if (fin !== null) patch.finN = fin;
    const clay = num('rkclay');
    if (clay !== null) patch.clay = clay;
    const span = num('rkspan');
    if (span !== null) patch.finSpan = span;
    const cant = num('rkcant');
    if (cant !== null) patch.finCant = cant;
    const nose = q.get('rknose');
    if (nose && nose in NOSE_NAME) patch.nose = nose as Design['nose'];
    const fit = q.get('rkfitd');
    if (fit === 'tight' || fit === 'good' || fit === 'loose') patch.fit = fit;
    const body = num('rkbody');
    if (body !== null) patch.bodyLen = body;
    if (Object.keys(patch).length) this.setDesign(patch);
    const lp: Partial<Launch> = {};
    const ang = num('rkangle');
    if (ang !== null) lp.angle = ang;
    const wind = num('rkwind');
    if (wind !== null) lp.wind = wind;
    const pr = q.get('rkpress');
    if (pr === 'low' || pr === 'mid' || pr === 'high') lp.pressure = pr;
    if (Object.keys(lp).length) this.setLaunch(lp);
    if (q.get('rkslow') === '1') this.setSlow(true);
    const lab = q.get('rklabel');
    if (lab === '0' || lab === '1') this.labels!.setVisible(lab === '1');

    const tab = q.get('rkt');
    const stage = num('rkstage');
    if (stage !== null && stage >= 1 && stage <= STAGES.length) {
      this.setTab('build', true);
      this.go(Math.round(stage));
      const ft = q.get('rkfit'); // 뽁 시험: 조임 고르고 바로 밟기
      if (ft === 'tight' || ft === 'good' || ft === 'loose') this.fitTest(ft);
    } else if (tab === 'build' || tab === 'design' || tab === 'tunnel' || tab === 'launch' || tab === 'log') {
      this.setTab(tab, true);
    }
    const tw = q.get('rktwind');
    if (tw === 'low' || tw === 'mid' || tw === 'high') this.setTunnelWind(tw);
    const al = num('rkalpha');
    if (al !== null) this.setTunnelAlpha(al);
    const mk = q.get('rkmarks');
    if (mk) {
      if (this.tab !== 'tunnel') this.setTab('tunnel', true);
      for (const k of mk.split(',')) {
        if (!(k in T_PRESET)) continue;
        this.applyTunnelPreset(k as TunnelPreset);
        this.saveMark();
      }
    }
    const tp = q.get('rktpreset');
    if (tp && tp in T_PRESET) {
      if (this.tab !== 'tunnel') this.setTab('tunnel', true);
      this.applyTunnelPreset(tp as TunnelPreset);
    }
    if (q.get('rkrelease') === '1') {
      if (this.tab !== 'tunnel') this.setTab('tunnel', true);
      this.toggleRelease();
      const pz = num('rkpause');
      if (pz !== null && this.release) {
        this.release.pause = Math.max(0, pz);
        this.release.t = this.release.pause;
      }
    }
    if (q.get('rksweep') === '1') {
      if (this.tab !== 'launch') this.setTab('launch', true);
      this.runSweep();
    }
    const pause = num('rkpause');
    if (q.get('rkswing') === '1') {
      this.setTab('design', true);
      this.toggleWhirl();
      if (pause !== null) {
        this.whirlPause = Math.max(0, pause);
        this.whirlT = this.whirlPause;
      }
    }
    if (q.get('rkfire') === '1') {
      if (this.tab !== 'launch') this.setTab('launch', true);
      this.fire();
      if (pause !== null && this.flight && !this.flight.fail) {
        this.paused = true;
        this.playT = Math.min(Math.max(0, pause), this.flight.time + 0.01);
        this.stepFlight(0);
      }
    }
  }

  // ───────────────────────── 설계·발사 조작 ─────────────────────────

  private setDesign(p: Partial<Design>): void {
    let d = { ...this.design, ...p };
    if (p.nose && p.nose !== this.design.nose) {
      const [n0, n1] = NOSE_RANGE[p.nose];
      if (p.noseLen === undefined) d.noseLen = Math.min(Math.max(this.design.noseLen, n0), n1);
    }
    d = fixDesign(d);
    this.design = d;
    this.loaded = -1;
    this.rebuild();
  }

  private applyPreset(k: Preset['key']): void {
    const p = PRESETS.find((x) => x.key === k);
    if (!p) return;
    this.design = fixDesign({ ...DEFAULT_DESIGN, ...p.d });
    this.loaded = -1;
    this.rebuild();
    this.panel?.note(`${p.name}: ${p.note}`);
  }

  private setLaunch(p: Partial<Launch>): void {
    const l = { ...this.launch, ...p };
    l.angle = Math.round(Math.min(85, Math.max(10, l.angle)));
    l.wind = Math.round(Math.min(5, Math.max(-5, l.wind)) * 2) / 2;
    this.launch = l;
    this.field?.setWind(l.wind);
    this.panel?.setLaunch(l);
    this.cancelFlight();
    this.placeRocket();
  }

  /** 설계가 바뀌면: 계산 → 도형 → 패널 → 이름표 */
  private rebuild(): void {
    this.st = statics(this.design);
    if (this.st.verdict === 'unstable') this.sawUnstable = true;
    this.stopWhirl(false);
    this.cancelFlight();
    this.rocket?.build(this.design, this.st);
    this.geo = aeroGeo(this.design, this.st);
    this.forces?.setDesign(this.st.cg, this.st.total);
    this.forces?.setMarks(this.marks.map((m) => m.x));
    if (this.release) this.stopRelease();
    // 풍동 크기: 로켓이 핀 둘레로 돌 수 있는 원보다 조금 크게
    const rho = Math.max(this.st.cg, this.st.total - this.st.cg) * TS;
    this.tunnel?.setSize(rho + 0.28, rho + 0.22);
    this.tunnelViewKey = '';
    if (this.sceneKind === 'tunnel') this.flyCurrent(false);
    this.panel?.setDesign(this.design);
    this.panel?.setStatics(this.st, verdictLabel(this.design, this.st));
    this.graph?.clear();
    this.applyStage();
    this.placeRocket();
    this.buildLabels();
  }

  private setSlow(on: boolean): void {
    this.slow = on;
    this.panel?.setSlow(on);
  }

  // ───────────────────────── 탭·장면 ─────────────────────────

  private setTab(k: TabKey, immediate = false): void {
    if (this.flying && k !== 'launch') this.finishFlight(false);
    this.stopWhirl(false);
    this.tab = k;
    this.panel?.setTab(k);
    if (k === 'build' && this.stage === 0) this.go(1, true);
    if (k !== 'tunnel') this.stopRelease();
    this.useScene(k === 'launch' || k === 'log' ? 'field' : k === 'tunnel' ? 'tunnel' : 'bench', immediate);
    this.applyStage();
    this.placeRocket();
    this.buildLabels();
    this.updateFrame(true);
    this.flyCurrent(immediate);
  }

  private useScene(kind: Scene, force = false): void {
    const ctx = this.ctx;
    if (!ctx || !this.snap) return;
    if (kind === this.sceneKind && !force) return;
    this.sceneKind = kind;
    const sm = ctx.sceneMgr;
    const field = kind === 'field';
    const tun = kind === 'tunnel';
    this.field!.root.visible = field;
    this.bench!.root.visible = kind === 'bench' && !this.whirlA;
    this.tunnel!.root.visible = tun;
    this.forces!.g.visible = tun;
    this.disp.init = false;
    sm.setStageVisible(field ? false : this.snap.stage);
    if (field) {
      if (sm.scene.background !== this.skyColor) sm.scene.background = this.skyColor;
      sm.scene.fog = this.fieldFog;
      sm.camera.near = 0.05;
      sm.camera.far = 700;
    } else {
      if (sm.scene.background === this.skyColor) sm.scene.background = this.snap.background;
      if (sm.scene.fog === this.fieldFog) sm.scene.fog = this.snap.fog;
      sm.camera.near = 0.05;
      sm.camera.far = this.snap.far;
    }
    sm.camera.updateProjectionMatrix();
    this.rocket!.root.scale.setScalar(field ? FS : tun ? TS : DS);
    this.applyStage();
  }

  /** 만들기 단계 이동 */
  private go(i: number, quiet = false): void {
    this.stage = Math.max(1, Math.min(STAGES.length, i));
    this.stageT = 0;
    this.fitAnim = null;
    this.panel?.setStage(this.stage);
    if (this.stage === ST_POP) this.panel?.markFit(this.design.fit, true);
    if (!quiet && this.tab !== 'build') {
      this.setTab('build');
      return;
    }
    this.applyStage();
    this.placeRocket();
    this.buildLabels();
    this.flyCurrent(false);
  }

  /** 지금 탭·단계에 맞게 부품 보이기·강조 */
  private applyStage(): void {
    const r = this.rocket;
    const b = this.bench;
    if (!r || !b) return;
    const all = { nose: true, body: true, tape: true, fins: true, clay: true, markers: true };
    let focus: RocketPart[] | null = null;
    b.supplies.visible = false;
    b.tube.visible = false;
    b.sector.visible = false;
    b.finger.visible = false;
    b.block.visible = false;
    this.benchLauncher!.root.visible = false;
    r.root.visible = true;
    r.setWrap(2);
    if (this.tab === 'build') {
      const s = this.stage;
      const vis = { ...all, markers: false };
      if (s === 1) {
        b.supplies.visible = true;
        r.root.visible = false;
      } else if (s === 2) {
        Object.assign(vis, { nose: false, tape: false, fins: false, clay: false });
        b.tube.visible = true;
        focus = ['body'];
      } else if (s === 3) {
        Object.assign(vis, { nose: false, fins: false, clay: false });
        b.tube.visible = true;
        focus = ['tape'];
      } else if (s === 4) {
        Object.assign(vis, { fins: false });
        b.sector.visible = true;
        b.tube.visible = true;
        focus = ['nose'];
      } else if (s === ST_POP) {
        // 머리까지 붙인 로켓(날개 없음)을 발사대에 끼운다
        Object.assign(vis, { fins: false });
        this.benchLauncher!.root.visible = true;
      } else if (s === ST_FINS) {
        focus = ['fins'];
        b.tube.visible = true;
      } else if (s === ST_CG) {
        b.finger.visible = true;
        vis.markers = true;
      } else {
        this.benchLauncher!.root.visible = true;
      }
      if (this.puffs) this.puffs.visible = false;
      b.block.visible = b.tube.visible;
      r.setParts(vis);
      r.setStandVisible(false);
    } else {
      // 바람 시험은 자기 표지(움직이는 공력중심)를 쓰므로 설계 탭 표지는 숨긴다
      r.setParts({ ...all, markers: this.sceneKind === 'bench' });
      r.setStandVisible(this.sceneKind === 'bench' && !this.whirlA);
    }
    r.setFocus(focus);
  }

  /** 로켓을 지금 탭·단계의 자리에 놓는다(비행·돌리기 중이 아닐 때) */
  private placeRocket(): void {
    const r = this.rocket;
    if (!r || this.flying || this.whirlA) return;
    const root = r.root;
    root.rotation.set(0, 0, 0);
    const s = this.st;
    if (this.sceneKind === 'tunnel') {
      root.position.set(0, TAXIS, 0);
      root.rotation.z = this.currentAlpha();
      return;
    }
    if (this.sceneKind === 'field') {
      const f = this.field!;
      f.launcher.setAngle(this.launch.angle);
      const a = this.launch.angle * D2R;
      // 머리 밑면이 발사관 끝에 닿는다 → 무게중심은 그보다 (cg − 머리 길이) 만큼 뒤
      f.launcher.tipLocal(this.tmpV);
      const back = (s.cg - s.noseLen) / 100;
      root.position.set(this.tmpV.x - Math.cos(a) * back, this.tmpV.y - Math.sin(a) * back, 0);
      root.rotation.z = a;
      this.startX = root.position.x;
      this.startY = root.position.y;
      return;
    }
    if (this.tab === 'build' && (this.stage === ST_LAUNCH || this.stage === ST_POP)) {
      const L = this.benchLauncher!;
      const deg = this.stage === ST_POP ? POP_ANGLE : 35;
      L.setAngle(deg);
      L.press(0);
      const a = deg * D2R;
      L.tipLocal(this.tmpV);
      const back = (s.cg - s.noseLen) / 100;
      const lx = this.tmpV.x - Math.cos(a) * back;
      const ly = this.tmpV.y - Math.sin(a) * back;
      const sc = DS * 100;
      root.position.set(L.root.position.x + lx * sc, L.root.position.y + ly * sc, 0);
      root.rotation.z = a;
      this.popBase.copy(root.position);
      return;
    }
    // 작업대 위: 무게중심이 받침 위(원점 근처)
    root.position.set(0, AXIS_Y, 0);
    if (this.tab === 'build' && ((this.stage >= 2 && this.stage <= 4) || this.stage === ST_FINS)) {
      // 발사관(40 cm)에 몸통을 끼운 모습: 발사관 앞 끝이 머리 밑면에 닿고, 뒤 끝은 나무 받침이 문다
      const b = this.bench!;
      const front = r.stationX(s.noseLen) * DS;
      const half = 1.2;
      b.tube.position.set(front - half, AXIS_Y, 0);
      b.block.position.set(front - 2 * half + 0.1, TABLE_Y, 0);
      b.block.scale.y = AXIS_Y - TABLE_Y - 0.06;
    }
  }

  // ───────────────────────── 만들기 단계 동작 ─────────────────────────

  /** 뽁 시험: 몸통 조임 고르기(설계 탭 「몸통 조임」과 같은 값) */
  private fitTest(f: Fit): void {
    if (this.tab !== 'build' || this.stage !== ST_POP) return;
    this.fitAnim = null;
    if (f !== this.design.fit) this.setDesign({ fit: f });
    this.panel?.markFit(f, true);
  }

  /** 뽁 시험: 발로 펌프를 살짝 밟는다 */
  private stomp(): void {
    if (this.tab !== 'build' || this.stage !== ST_POP) return;
    this.fitAnim = { fit: this.design.fit, t: 0 };
    this.placeRocket();
  }

  private animateBuild(dt: number): void {
    const r = this.rocket;
    if (!r || this.tab !== 'build') return;
    this.stageT += dt;
    const t = this.stageT;
    const root = r.root;
    if (this.stage === 2) {
      // 이면지가 먼저 감기고(1.4 초) 그 위에 필름이 감긴다(1.4 초) → 잠깐 멈춤
      const k = (t % 4) / 1.4;
      r.setWrap(Math.min(2, k));
    } else if (this.stage === ST_POP && this.fitAnim) {
      // 발로 펌프를 살짝 밟는다 → 공기가 발사관으로 → 조임에 따라 뽁 / 픽 / 안 빠짐
      const fa = this.fitAnim;
      const t0 = fa.t;
      fa.t += dt;
      const L = this.benchLauncher!;
      const pk = fa.t < 0.12 ? fa.t / 0.12 : fa.t < 0.4 ? 1 : Math.max(0, 1 - (fa.t - 0.4) / 0.25);
      L.press(pk);
      const a = POP_ANGLE * D2R;
      const ax = Math.cos(a);
      const ay = Math.sin(a);
      const tau = Math.max(0, fa.t - 0.12);
      let d = 0; // 발사관 방향으로 나온 거리(장면 단위)
      let shake = 0;
      if (fa.fit === 'good') {
        const v = Math.sqrt(2 * 9 * 0.55);
        d = Math.max(0, v * tau - 0.5 * 9 * tau * tau);
      } else if (fa.fit === 'loose') {
        d = 0.05 * Math.sin(Math.PI * Math.min(1, tau / 0.7));
      } else if (tau < 0.7) {
        shake = Math.sin(tau * 60) * 0.008 * (1 - tau / 0.7);
      }
      root.position.set(this.popBase.x + ax * d - ay * shake, this.popBase.y + ay * d + ax * shake, 0);
      root.rotation.z = a;
      // 결과 글·소리 글은 공기가 닿는 순간에
      if (t0 < 0.14 && fa.t >= 0.14) {
        this.panel?.showFitTest(fa.fit);
        this.panel?.note(FIT_TEST[fa.fit].sound, 1500);
      }
      // 느슨: 몸통 꼬리와 발사관 사이 틈에서 새는 바람 자국
      const pf = this.puffs;
      if (pf && this.puffMat) {
        const on = fa.fit === 'loose' && tau > 0 && tau < 1.1;
        pf.visible = on;
        if (on) {
          const back = (this.st.total - this.st.cg) * DS; // 무게중심 → 꼬리
          const tx = root.position.x - ax * back - this.bench!.root.position.x;
          const ty = root.position.y - ay * back - this.bench!.root.position.y;
          pf.children.forEach((c, i) => {
            const k = Math.min(1, Math.max(0, (tau - i * 0.12) / 0.6));
            c.position.set(tx - ax * 0.05 * (1 + k), ty - ay * 0.05 * (1 + k), 0);
            c.rotation.set(0, 0, a - Math.PI / 2);
            c.rotation.x = Math.PI / 2;
            c.rotation.order = 'ZXY';
            c.scale.setScalar(0.5 + 1.6 * k);
          });
          this.puffMat.opacity = 0.75 * (1 - Math.min(1, tau / 1.1));
        }
      }
      if (fa.t > 1.8) {
        this.fitAnim = null;
        L.press(0);
        if (pf) pf.visible = false;
        this.placeRocket();
      }
    } else if (this.stage === ST_CG) {
      // 받침이 뒤쪽에 있으면 머리 쪽이 내려가고, 무게중심 밑으로 옮기면 수평이 된다
      const cyc = t % 6;
      const wrongX = r.stationX(this.st.cg + this.design.bodyLen * 0.28) * DS; // 무게중심보다 뒤
      const finger = this.bench!.finger;
      let fx: number;
      let tilt: number;
      if (cyc < 2.2) {
        fx = wrongX;
        tilt = -Math.min(1, cyc / 0.6) * 14 * D2R;
      } else if (cyc < 3.6) {
        const k = (cyc - 2.2) / 1.4;
        const e = k * k * (3 - 2 * k);
        fx = wrongX * (1 - e);
        tilt = -14 * D2R * (1 - e);
      } else {
        fx = 0;
        tilt = Math.sin((cyc - 3.6) * 6) * Math.exp(-(cyc - 3.6) * 2.5) * 2 * D2R;
      }
      // 받침 끝(몸통 밑)을 축으로 기울인다
      const pivotY = AXIS_Y - (K_R + 0.02) * DS;
      finger.position.set(fx, TABLE_Y, 0);
      finger.scale.y = (pivotY - TABLE_Y) / 0.5;
      const c = Math.cos(tilt);
      const s = Math.sin(tilt);
      // 로켓 원점(무게중심)은 받침 끝에서 (−fx, R) 만큼 떨어져 있다
      const dx = -fx;
      const dy = AXIS_Y - pivotY;
      root.position.set(fx + dx * c - dy * s, pivotY + dx * s + dy * c, 0);
      root.rotation.z = tilt;
    }
  }

  // ───────────────────────── 줄 돌리기 시험 ─────────────────────────

  private toggleWhirl(): void {
    if (this.whirlA) {
      this.stopWhirl(true);
      return;
    }
    if (this.tab !== 'design') this.setTab('design');
    this.whirlA = whirl(this.design, { T: WHIRL_T });
    this.whirlT = 0;
    this.whirlPause = -1;
    this.rocket?.setStandVisible(false);
    this.rocket?.setParts({ markers: true });
    if (this.stringLine) this.stringLine.visible = true;
    if (this.orbit) this.orbit.visible = true;
    // 줄 돌리기는 빈 곳에서 한다(작업대를 치운다)
    if (this.bench) this.bench.root.visible = false;
    this.panel?.setWhirl(true, '줄을 잡고 빙글 돌리는 중…');
    this.buildLabels();
    this.flyCurrent(false);
  }

  private stopWhirl(showResult: boolean): void {
    if (!this.whirlA) return;
    const a = this.whirlA;
    this.whirlA = null;
    if (this.stringLine) this.stringLine.visible = false;
    if (this.orbit) this.orbit.visible = false;
    if (this.bench) this.bench.root.visible = this.sceneKind === 'bench';
    let text: string | undefined;
    if (showResult) text = this.whirlVerdict(a);
    this.panel?.setWhirl(false, text);
    this.applyStage();
    this.placeRocket();
    this.buildLabels();
    this.flyCurrent(false);
  }

  private whirlVerdict(a: number[]): string {
    const tail = a.slice(Math.floor(a.length * 0.7));
    const wrap = (x: number): number => Math.abs(Math.atan2(Math.sin(x), Math.cos(x))) / D2R;
    const end = tail.reduce((m, x) => Math.max(m, wrap(x)), 0);
    const maxAll = a.reduce((m, x) => Math.max(m, Math.abs(x)), 0) / D2R;
    if (end < 15 && maxAll < 120) return '머리가 앞을 보고 곧게 돌았어요 → 안정한 로켓이에요.';
    if (end > 150) return '머리가 뒤를 보고 돌았어요(뒤집힘) → 불안정한 로켓이에요. 무게중심을 앞으로 옮기거나 날개를 키워 보세요.';
    return '로켓이 옆으로 눕거나 흔들리며 돌았어요 → 불안정해요. 무게중심을 앞으로 옮기거나 날개를 키워 보세요.';
  }

  private animateWhirl(dt: number): void {
    const a = this.whirlA;
    const r = this.rocket;
    if (!a || !r) return;
    if (this.whirlPause < 0) this.whirlT += dt;
    const t = this.whirlT;
    if (t >= WHIRL_T && this.whirlPause < 0) {
      this.stopWhirl(true);
      return;
    }
    const idx = Math.min(a.length - 1, (t / WHIRL_T) * (a.length - 1));
    const i0 = Math.floor(idx);
    const i1 = Math.min(a.length - 1, i0 + 1);
    const al = a[i0]! + (a[i1]! - a[i0]!) * (idx - i0);
    const ramp = Math.min(1, t / 0.8);
    const psi = 2.4 * t * ramp - (ramp < 1 ? 0 : 0);
    const y = AXIS_Y + 0.5;
    const root = r.root;
    root.position.set(WHIRL_R * Math.sin(psi), y, WHIRL_R * Math.cos(psi));
    // 지나가는 방향(접선) = 로켓 +x 가 향할 방향, 거기에 받음각만큼 비튼다
    root.rotation.set(0, psi + al, 0);
    const sl = this.stringLine;
    if (sl) {
      const p = sl.geometry.attributes.position as THREE.BufferAttribute;
      p.setXYZ(0, 0, y + 0.9, 0);
      p.setXYZ(1, root.position.x, y + K_R * DS, root.position.z);
      p.needsUpdate = true;
    }
  }

  // ───────────────────────── 발사 ─────────────────────────

  private fire(): void {
    if (this.flying) return;
    if (this.tab !== 'launch') this.setTab('launch');
    this.cancelFlight();
    this.placeRocket();
    const s = this.st;
    // 출발 높이 = 발사관 위 무게중심 높이(발사대 모양에서)
    const r = simulate(this.design, this.launch, { y0: this.startY });
    this.flight = r;
    this.flightDesign = { ...this.design };
    this.flightLaunch = { ...this.launch };
    this.playT = 0;
    this.paused = false;
    this.flying = true;
    this.stuckT = r.fail ? 0 : -1;
    this.pressT = 0;
    this.panel?.setFlying(true);
    this.panel?.clearResult();
    this.field?.clearTrail();
    this.camCur.copy(this.ctx!.sceneMgr.controls.target);
    if (r.fail) {
      this.panel?.note('발사관에서 빠지지 않아요!', 2200);
      this.ctx?.playSound('wrong');
    } else if (this.design.fit === 'loose') this.panel?.note('픽… 공기가 새요', 1800);
    else if (this.design.fit === 'tight') this.panel?.note('끼익… 마찰이 커요', 1800);
    void s;
  }

  private cancelFlight(): void {
    if (!this.flying) return;
    this.flying = false;
    this.paused = false;
    this.stuckT = -1;
    this.panel?.setFlying(false);
  }

  /** 재생 한 걸음(dt 초 진행) */
  private stepFlight(dt: number): void {
    const r = this.flight;
    const rk = this.rocket;
    if (!r || !rk) return;
    if (r.fail) {
      this.stuckT += dt;
      // 빠지지 않음: 발사관 위에서 부르르 떨기만 한다
      this.placeRocketStatic();
      const a = this.launch.angle * D2R;
      const sh = Math.sin(this.stuckT * 50) * 0.004 * Math.max(0, 1 - this.stuckT);
      rk.root.position.x += Math.cos(a) * sh;
      rk.root.position.y += Math.sin(a) * sh;
      if (this.stuckT > 1.2) this.finishFlight(true);
      return;
    }
    if (!this.paused) this.playT += dt * (this.slow ? 0.25 : 1);
    const t = Math.min(this.playT, r.time);
    const p = this.poseAt(r.pts, t);
    rk.root.position.set(this.startX + p.x, Math.max(p.y, 0.01), p.z);
    rk.root.rotation.set(0, 0, p.th);
    // 날아간 길
    let n = 0;
    while (n < r.pts.length && r.pts[n]!.t <= t) n++;
    this.field?.setTrail(r.pts.slice(0, n).concat([{ ...p, x: p.x, y: Math.max(p.y, 0.02) }]), n + 1, this.startX);
    // 카메라: 로켓을 옆에서 따라간다
    const ctx = this.ctx!;
    const tgt = this.tmpV.set(this.startX + p.x, Math.max(p.y, 0.3), p.z);
    const k = this.paused ? 1 : 1 - Math.exp(-dt * 6);
    this.camCur.lerp(tgt, k);
    const dist = 1.5 + Math.min(2.5, p.y * 0.04 + r.v0 * 0.02);
    const v: CameraView = { pos: [this.camCur.x - dist * 0.45, this.camCur.y + dist * 0.25, this.camCur.z + dist], target: [this.camCur.x, this.camCur.y, this.camCur.z] };
    ctx.sceneMgr.flyTo(v, true);
    if (!this.paused && this.playT >= r.time) this.finishFlight(true);
  }

  /** 비행 중이 아닐 때 발사대 위 자리(빠지지 않음 떨기용) */
  private placeRocketStatic(): void {
    const was = this.flying;
    this.flying = false;
    this.placeRocket();
    this.flying = was;
  }

  private poseAt(pts: TrajPoint[], t: number): TrajPoint {
    if (!pts.length) return { t: 0, x: 0, y: 0, z: 0, th: 0, a: 0 };
    let lo = 0;
    let hi = pts.length - 1;
    if (t <= pts[0]!.t) return pts[0]!;
    if (t >= pts[hi]!.t) return pts[hi]!;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid]!.t <= t) lo = mid;
      else hi = mid;
    }
    const a = pts[lo]!;
    const b = pts[hi]!;
    const k = (t - a.t) / Math.max(b.t - a.t, 1e-9);
    return { t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, th: a.th + (b.th - a.th) * k, a: a.a + (b.a - a.a) * k };
  }

  /** 비행이 끝남 — 결과·진단·기록·과제·카메라 물러나기 */
  private finishFlight(showCamera: boolean): void {
    const r = this.flight;
    const d = this.flightDesign;
    const l = this.flightLaunch;
    this.flying = false;
    this.paused = false;
    this.panel?.setFlying(false);
    if (!r || !d || !l) return;
    if (!r.fail && this.rocket) {
      const p = r.pts[r.pts.length - 1]!;
      this.rocket.root.position.set(this.startX + p.x, 0.012, p.z);
      // 땅에 눕힌다(옆으로 쓰러진 모습)
      this.rocket.root.rotation.set(0, 0, Math.abs(Math.sin(p.th)) < 0.5 ? p.th : Math.sign(Math.cos(p.th)) >= 0 ? -0.06 : Math.PI + 0.06);
      this.field?.setTrail(r.pts, r.pts.length, this.startX);
    }
    const diags = diagnose(d, l, r).map((k) => DIAG_TEXT[k] ?? '');
    this.panel?.setResult(r, diags);
    this.panel?.showResult();
    const s = statics(d);
    this.addLog({ design: d, launch: l, mass: s.mass, margin: s.margin, result: r, change: this.changeText(d, l), x0: this.startX });
    this.checkTasks(d, l, s, r);
    this.flightDesign = null;
    if (showCamera) this.flyOverview(r);
  }

  private flyOverview(r: FlightResult): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (r.fail) {
      this.flyCurrent(false);
      return;
    }
    ctx.sceneMgr.flyTo(this.overview(r), false);
  }

  private runSweep(): void {
    const data = angleSweep(this.design, this.launch);
    const w = this.launch.wind;
    const windText = w === 0 ? '바람 없음' : w < 0 ? `맞바람 ${(-w).toFixed(1)} m/s` : `뒷바람 ${w.toFixed(1)} m/s`;
    const best = this.graph?.render(data, windText) ?? null;
    this.graph?.root.scrollIntoView({ block: 'nearest' });
    if (best && best.range > 0) this.sweepBest = { angle: best.angle, wind: w, pressure: this.launch.pressure, key: this.designKey(this.design) };
    this.panel?.note(best && best.range > 0 ? `가장 멀리 가는 각도: ${best.angle}°` : '발사관에서 빠지지 않아요', 2400);
  }

  private designKey(d: Design): string {
    return JSON.stringify(fixDesign(d));
  }

  // ───────────────────────── 기록·과제 ─────────────────────────

  private changeText(d: Design, l: Launch): string {
    const prev = this.log[this.log.length - 1];
    if (!prev) return '처음 발사';
    const a = prev.design;
    const b = prev.launch;
    const out: string[] = [];
    const n1 = (x: number): string => (Number.isInteger(x) ? String(x) : x.toFixed(1));
    if (a.bodyLen !== d.bodyLen) out.push(`몸통 ${n1(d.bodyLen)} cm`);
    if (a.fit !== d.fit) out.push(`조임 ${FIT_NAME[d.fit]}`);
    if (a.nose !== d.nose) out.push(`머리 ${NOSE_NAME[d.nose]}`);
    else if (a.noseLen !== d.noseLen) out.push(`머리 길이 ${n1(d.noseLen)} cm`);
    if (a.clay !== d.clay) out.push(`추 ${n1(d.clay)} g`);
    if (a.finN !== d.finN) out.push(`날개 ${d.finN}개`);
    if (a.finShape !== d.finShape) out.push(`날개 ${FIN_SHAPE_NAME[d.finShape]}`);
    if (a.finSpan !== d.finSpan) out.push(`너비 ${n1(d.finSpan)} cm`);
    if (a.finRoot !== d.finRoot) out.push(`날개 길이 ${n1(d.finRoot)} cm`);
    if (a.finPos !== d.finPos) out.push(`날개 위치 ${n1(d.finPos)} cm`);
    if (a.finMat !== d.finMat) out.push(FIN_MAT_NAME[d.finMat]);
    if (a.finCant !== d.finCant) out.push(`비뚤 ${d.finCant}°`);
    if (b.angle !== l.angle) out.push(`각도 ${l.angle}°`);
    if (b.pressure !== l.pressure) out.push(`밟기 ${PRESSURE_NAME[l.pressure]}`);
    if (b.wind !== l.wind) out.push(l.wind === 0 ? '바람 없음' : l.wind < 0 ? `맞바람 ${n1(-l.wind)}` : `뒷바람 ${n1(l.wind)}`);
    if (!out.length) return '같은 설계 다시';
    return out.length > 3 ? `${out.slice(0, 3).join(', ')} 외 ${out.length - 3}` : out.join(', ');
  }

  private addLog(e: LogEntry): void {
    this.log.push(e);
    if (this.log.length > 8) this.log.shift();
    this.loaded = this.log.length - 1;
    this.refreshLog();
  }

  private bestIdx(): number {
    let bi = -1;
    let br = -1;
    this.log.forEach((e, i) => {
      const r = e.result.fail ? -1 : e.result.range;
      if (r > br) {
        br = r;
        bi = i;
      }
    });
    return br > 0 ? bi : -1;
  }

  private refreshLog(): void {
    const rows: LogRow[] = this.log.map((e, i) => ({ no: i + 1, change: e.change, mass: e.mass, margin: e.margin, range: e.result.fail ? null : e.result.range }));
    const best = this.bestIdx();
    this.panel?.renderLog(rows, best, this.loaded);
    // 지난 길(마지막 발사는 지금 길로 그려지므로 뺀다)
    const ghosts = this.log.slice(0, -1).map((e) => ({ pts: e.result.pts, x0: e.x0 }));
    this.field?.setGhosts(ghosts, best >= 0 && best < this.log.length - 1 ? best : -1);
  }

  private loadLog(i: number): void {
    const e = this.log[i];
    if (!e) return;
    this.design = { ...e.design };
    this.launch = { ...e.launch };
    this.panel?.setLaunch(this.launch);
    this.field?.setWind(this.launch.wind);
    this.rebuild();
    this.loaded = i;
    this.refreshLog();
    this.panel?.note(`${i + 1}번 설계를 불러왔어요`);
  }

  private clearLog(): void {
    this.log = [];
    this.loaded = -1;
    this.refreshLog();
    this.field?.clearTrail();
  }

  private checkTasks(d: Design, l: Launch, s: Statics, r: FlightResult): void {
    const pass: string[] = [];
    if (s.verdict === 'good' && this.sawUnstable) pass.push('stable');
    // 거리 과제는 보통 세기(계산은 중 압력)·바람 없음일 때만(세게 밟기·뒷바람으로 쉽게 넘기지 않게)
    const fair = l.pressure === 'mid' && l.wind === 0;
    if (!r.fail && fair && r.range > TASK_M85) pass.push('m85');
    if (!r.fail && fair && Math.round(s.mass * 10) / 10 <= TASK_LIGHT_G && r.range > TASK_LIGHT_M) pass.push('light90');
    const sb = this.sweepBest;
    if (!r.fail && Math.abs(l.wind + 4) < 0.01 && sb && Math.abs(sb.wind + 4) < 0.01 && sb.key === this.designKey(d) && sb.angle === l.angle && sb.pressure === l.pressure) pass.push('wind4');
    let changed = false;
    for (const id of pass) {
      if (this.done.has(id)) continue;
      this.done.add(id);
      changed = true;
      const t = TASKS.find((x) => x.id === id);
      this.ctx?.playSound('ok');
      this.ctx?.toast(`도전 과제 통과! ${t ? t.title : ''}`, 'ok', 3800);
    }
    if (changed) {
      writeJson(TASK_KEY, [...this.done]);
      this.panel?.renderTasks(this.done);
    }
  }

  // ───────────────────────── 키보드·창 ─────────────────────────

  private onKey = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.tagName === 'BUTTON')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'l' || e.key === 'L') this.labels?.setVisible(!this.labels.visible);
    else if (e.key === 's' || e.key === 'S') this.setSlow(!this.slow);
    else if (e.key === 'Enter' && this.tab === 'launch') this.fire();
    else return;
    e.preventDefault();
  };

  private onResize = (): void => {
    this.updateFrame(true);
    if (!this.flying) this.flyCurrent(true);
  };

  // ───────────────────────── 카메라·이름표 ─────────────────────────

  private updateFrame(force = false): void {
    const ctx = this.ctx;
    const p = this.panel;
    if (!ctx || !p) return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    let x1 = W;
    let y0 = 0;
    let y1 = H;
    if (W >= 820) {
      x1 = p.side.getBoundingClientRect().left - 8;
    } else {
      y0 = 56;
      y1 = p.dock.getBoundingClientRect().top - 4;
    }
    y1 = Math.max(y1, y0 + 80);
    this.bounds = { x0: 0, y0, x1, y1 };
    this.field?.setCompact(W < 820);
    const cx = x1 / 2;
    const cy = (y0 + y1) / 2;
    const key = `${W}x${H}:${Math.round(cx)},${Math.round(cy)}`;
    if (key === this.frameKey && !force) return;
    this.frameKey = key;
    ctx.sceneMgr.camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
  }

  /** 상자(가운데·반 너비·반 높이)가 보이는 영역에 꼭 들어오게 dir 쪽에서 본다 */
  private fit(center: [number, number, number], halfW: number, halfH: number, dir: [number, number, number]): CameraView {
    const ctx = this.ctx!;
    const H = window.innerHeight;
    const bw = Math.max(this.bounds.x1 - this.bounds.x0, 80);
    const bh = Math.max(this.bounds.y1 - this.bounds.y0, 80);
    const tan = Math.tan((ctx.sceneMgr.camera.fov * D2R) / 2);
    // 화면 높이 H 가 2·d·tan 에 해당하고, 보이는 영역은 그중 bw·bh 픽셀
    const d = Math.max((halfW * H) / (bw * tan), (halfH * H) / (bh * tan)) * 1.08;
    const n = new THREE.Vector3(...dir).normalize();
    return { pos: [center[0] + n.x * d, center[1] + n.y * d, center[2] + n.z * d], target: center };
  }

  /** 지금 탭·단계에 알맞은 카메라 */
  private flyCurrent(immediate: boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = this.st;
    const rocketCx = (s.cg - s.total / 2) * DS;
    const rocketHalf = (s.total / 2) * DS + 0.12;
    let v: CameraView;
    if (this.sceneKind === 'tunnel') {
      v = this.tunnelView();
    } else if (this.sceneKind === 'field') {
      // 발사대 + 호스 + 발 펌프까지
      v = this.fit([-0.38, 0.17, -0.22], 0.85, 0.3, [-0.15, 0.32, 1]);
      if (this.tab === 'log' && !this.flying) {
        // 기록 탭: 남은 길이 모두 보이게
        let range = 0;
        let apex = 0;
        for (const e of this.log) {
          if (e.result.fail) continue;
          range = Math.max(range, e.result.range);
          apex = Math.max(apex, e.result.apex);
        }
        if (range > 0) v = this.overview({ range, apex, side: 0 } as FlightResult);
      }
    } else if (this.whirlA) {
      v = this.fit([0, AXIS_Y + 0.35, 0], WHIRL_R + 1.3, 1.1, [0, 0.62, 1]);
    } else if (this.tab === 'build') {
      const st = this.stage;
      if (st === 1) v = this.fit([0.15, TABLE_Y, 0.1], 1.75, 0.75, [0, 0.95, 1]);
      else if (st === ST_LAUNCH) v = this.fit([0.1, TABLE_Y + 0.95, -0.2], 2.4, 1.2, [0.05, 0.3, 1]);
      else if (st === ST_POP) v = this.fit([-0.4, TABLE_Y + 1.55, -0.2], 2.25, 1.7, [0.08, 0.22, 1]);
      else if ((st >= 2 && st <= 4) || st === ST_FINS) {
        const left = Math.min(rocketCx - rocketHalf, this.bench!.block.position.x - 0.12);
        const right = st === 4 ? Math.max(rocketCx + rocketHalf, 1.4) : rocketCx + rocketHalf;
        v = this.fit([(left + right) / 2, AXIS_Y - 0.2, 0.05], (right - left) / 2, 0.55, [0.05, 0.35, 1]);
      } else v = this.fit([rocketCx, AXIS_Y - 0.2, 0], rocketHalf, 0.6, [0.05, 0.3, 1]);
    } else {
      v = this.fit([rocketCx, AXIS_Y - 0.22, 0], rocketHalf, 0.62, [0.05, 0.28, 1]);
    }
    ctx.sceneMgr.flyTo(v, immediate);
  }

  /**
   * 풍동 카메라: 가로는 송풍기~바람 나오는 곳까지 늘 보이게.
   * 세로는 고정 상태면 지금 기울기의 로켓·화살표·자만 꼭 맞게(크게), 놓아 보기 중이면 돌 수 있는 원 전체.
   */
  private tunnelView(): CameraView {
    const t = this.tunnel!;
    const s = this.st;
    let x0 = -t.half - 0.6;
    const x1 = t.half + 0.1;
    let y0: number;
    let y1: number;
    if (this.release) {
      y0 = TAXIS - t.halfH - 0.05;
      y1 = TAXIS + t.halfH + 0.05;
    } else {
      const a = this.tAlpha * D2R;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // 로켓 축 위 점과 축에 수직(화살표 쪽 +, 자 쪽 −) 여유
      const pts: [number, number][] = [];
      for (const st of [0, s.total]) {
        const along = (s.cg - st) * TS;
        for (const off of [0.95, -0.42]) pts.push([along * ca - off * sa, TAXIS + along * sa + off * ca]);
      }
      y0 = Math.min(...pts.map((p) => p[1])) - 0.05;
      y1 = Math.max(...pts.map((p) => p[1])) + 0.08;
      // 바닥·핀 받침이 조금은 보이게
      y0 = Math.min(y0, TAXIS - 0.75);
      // 좁은 화면: 로켓이 작아지지 않게 가로는 로켓(+바람 나오는 곳)만 담는다. 송풍기는 놓아 보기 때 물러나면 보인다
      if (window.innerWidth < 820) x0 = Math.min(...pts.map((p) => p[0])) - 0.2;
    }
    return this.fit([(x0 + x1) / 2, (y0 + y1) / 2, 0], (x1 - x0) / 2, (y1 - y0) / 2, [0, 0.08, 1]);
  }

  private overview(r: FlightResult): CameraView {
    const cx = this.startX + r.range / 2;
    const cy = Math.max(r.apex / 2, 0.5);
    return this.fit([cx, cy, r.side / 2], Math.max(r.range / 2 + 2, 4), Math.max(r.apex / 2 + 1.5, 2), [-0.1, 0.22, 1]);
  }

  private buildLabels(): void {
    const labels = this.labels;
    const r = this.rocket;
    if (!labels || !r) return;
    const specs: LabelSpec[] = [];
    const rk = (key: 'nose' | 'body' | 'fins' | 'cg' | 'cp' | 'rule' | 'clay') => (out: THREE.Vector3): boolean => r.root.visible && r.anchor(key, out);
    if (this.sceneKind === 'tunnel') {
      const fz = this.forces!;
      const loc = (fn: (out: THREE.Vector3) => THREE.Vector3) => (out: THREE.Vector3): boolean => {
        fn(out);
        r.root.updateWorldMatrix(true, false);
        out.applyMatrix4(r.root.matrixWorld);
        return true;
      };
      specs.push(
        { key: 'cp', text: PART_NAME.cp, at: loc((o) => fz.anchorLocal('cp', this.disp.cp, o)), side: 'above', priority: 1, tone: 'warn' },
        { key: 'cg', text: '무게중심(핀)', at: loc((o) => fz.anchorLocal('cg', 0, o)), side: 'below', priority: 1, tone: 'accent' },
        { key: 'inlet', text: '바람이 나오는 곳', at: (o) => { this.tunnel!.inletPoint(o); return true; }, side: 'left', kind: 'info', priority: 2, tone: 'shaft' },
        { key: 'fan', text: '송풍기', at: (o) => { this.tunnel!.fanPoint(o); return true; }, side: 'right', kind: 'info', priority: 2, tone: 'shaft' }
      );
      this.marks.forEach((m, i) => {
        specs.push({ key: `mark-${i}`, text: m.name, at: loc((o) => fz.markLocal(m.x, o)), side: 'below', kind: 'info', priority: 2, tone: 'power' });
      });
      labels.set(specs);
      return;
    }
    if (this.sceneKind === 'bench') {
      if (this.tab === 'build' && this.stage === 1) {
        const y = TABLE_Y + 0.02;
        specs.push(
          { key: 'sup-tube', text: '발사관(PVC 파이프)', at: worldAnchor(-0.4, y + 0.06, 0.55), side: 'below', priority: 1, tone: 'accent' },
          { key: 'sup-paper', text: '이면지', at: worldAnchor(-0.9, y, -0.25), side: 'above', priority: 1, tone: 'accent' },
          { key: 'sup-film', text: 'OHP 필름', at: worldAnchor(0.45, y, -0.3), side: 'above', priority: 1, tone: 'accent' },
          { key: 'sup-tape', text: '전기테이프', at: worldAnchor(1.25, y + 0.08, 0.45), side: 'right', priority: 1, tone: 'accent' },
          { key: 'sup-scissor', text: '가위', at: worldAnchor(0.62, y, 0.55), side: 'below', priority: 1, tone: 'accent' }
        );
      } else {
        const st = this.tab === 'build' ? this.stage : 0;
        specs.push({ key: 'nose', text: PART_NAME.nose, at: rk('nose'), side: 'above', priority: st === 4 ? 1 : 2, tone: 'power' });
        specs.push({ key: 'body', text: PART_NAME.body, at: rk('body'), side: 'above', priority: st === 2 || st === 3 ? 1 : 2, tone: 'shaft' });
        specs.push({ key: 'fins', text: PART_NAME.fins, at: rk('fins'), side: 'above', priority: st === ST_FINS ? 1 : 2, tone: 'control' });
        if (this.design.clay > 0) specs.push({ key: 'clay', text: PART_NAME.clay, at: rk('clay'), side: 'below', priority: 3, tone: 'power' });
        if (this.tab === 'design' || st === ST_CG) {
          specs.push({ key: 'cg', text: PART_NAME.cg, at: rk('cg'), side: 'below', priority: 1, tone: 'accent' });
          specs.push({ key: 'cp', text: PART_NAME.cp, at: rk('cp'), side: 'below', priority: 1, tone: 'warn' });
          if (this.tab === 'design' && !this.whirlA) specs.push({ key: 'rule', text: `여유: 지름의 ${this.st.margin.toFixed(1)} 배`, at: rk('rule'), side: 'below', kind: 'info', priority: 2, tone: this.st.margin < 0 ? 'warn' : 'ok' });
        }
        if (this.tab === 'build' && st === 4) {
          const sec = this.bench!.sector;
          specs.push({ key: 'sector', text: '부채꼴로 자른 필름', at: (out) => { out.set(sec.position.x + 0.15, sec.position.y, sec.position.z + 0.1); return sec.visible; }, side: 'below', priority: 1, tone: 'accent' });
        }
        if (this.tab === 'build' && (st === 2 || st === 3)) {
          const tube = this.bench!.tube;
          specs.push({
            key: 'tube',
            text: PART_NAME.tube,
            at: (out) => {
              out.set(tube.position.x - 1.15, tube.position.y, tube.position.z);
              return tube.visible;
            },
            side: 'below',
            priority: 1,
            tone: 'accent'
          });
        }
        if (this.tab === 'build' && (st === ST_LAUNCH || st === ST_POP)) {
          const L = this.benchLauncher!;
          specs.push({ key: 'tube', text: PART_NAME.tube, at: (out) => { out.set(0.0, PIVOT_H, 0.03); L.root.localToWorld(out); return L.root.visible; }, side: 'right', priority: 1, tone: 'accent' });
          specs.push({ key: 'pump', text: '발 펌프(밟는 곳)', at: (out) => { L.pumpLocal(out); L.root.localToWorld(out); return L.root.visible; }, side: 'above', priority: 1, tone: 'power' });
        }
      }
    } else {
      const L = this.field!.launcher;
      specs.push({
        key: 'tube',
        text: PART_NAME.tube,
        at: (out) => {
          const a = this.launch.angle * D2R;
          out.set(Math.cos(a) * TUBE_L * 0.25, PIVOT_H + Math.sin(a) * TUBE_L * 0.25, 0);
          L.root.localToWorld(out);
          return !this.flying || this.playT < 0.3;
        },
        side: 'below',
        priority: 1,
        tone: 'accent'
      });
      specs.push({ key: 'pump', text: '발 펌프', at: (out) => { L.pumpLocal(out); L.root.localToWorld(out); return true; }, side: 'above', priority: 2, tone: 'power' });
    }
    labels.set(specs);
  }

  // ───────────────────────── 프레임 ─────────────────────────

  update(dt: number, t: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    void t;
    const sdt = Math.min(dt, 1 / 20);
    this.field?.update(t);
    if (this.pressT >= 0 && this.field) {
      this.pressT += sdt;
      const p = this.pressT;
      this.field.launcher.press(p < 0.1 ? p / 0.1 : p < 0.35 ? 1 : Math.max(0, 1 - (p - 0.35) / 0.3));
      if (p > 0.7) this.pressT = -1;
    }
    if (this.flying) this.stepFlight(sdt);
    if (this.whirlA) this.animateWhirl(sdt);
    else this.animateBuild(sdt);
    if (this.sceneKind === 'tunnel') this.animateTunnel(sdt);
    this.labels?.update();
    this.frameT += dt;
    if (this.frameT > 0.2) {
      this.frameT = 0;
      this.updateFrame();
    }
  }

  // ───────────────────────── 바람 시험 ─────────────────────────

  private currentAlpha(): number {
    const r = this.release;
    if (r) {
      const a = r.a;
      const idx = Math.min(a.length - 1, r.t * 60);
      const i0 = Math.floor(idx);
      const i1 = Math.min(a.length - 1, i0 + 1);
      return a[i0]! + (a[i1]! - a[i0]!) * (idx - i0);
    }
    return this.tAlpha * D2R;
  }

  private setTunnelWind(w: WindLevel): void {
    this.tWind = w;
    if (this.tunnel) this.tunnel.windK = WIND_K[w];
    if (this.release) this.stopRelease();
    this.panel?.setTunnel(this.tAlpha, w, false);
  }

  private setTunnelAlpha(deg: number): void {
    this.tAlpha = Math.round(Math.min(90, Math.max(0, deg)));
    if (this.release) this.stopRelease();
    this.panel?.setTunnel(this.tAlpha, this.tWind, false);
    this.placeRocket();
  }

  private applyTunnelPreset(k: TunnelPreset): void {
    this.design = fixDesign({ ...DEFAULT_DESIGN, ...T_PRESET[k] });
    this.loaded = -1;
    this.rebuild();
    const name = TUNNEL_PRESETS.find((p) => p[0] === k)?.[1] ?? '';
    this.panel?.note(`${name}: 공력중심이 어디로 가는지 보세요`, 2000);
  }

  /** 지금 모양을 짧게 부르는 이름(자리 남기기 이름표) */
  private shapeName(): string {
    const d = this.design;
    for (const [k, name] of TUNNEL_PRESETS) {
      const p = fixDesign({ ...DEFAULT_DESIGN, ...T_PRESET[k] });
      if (JSON.stringify(p) === JSON.stringify(d)) return name;
    }
    const out: string[] = [d.finN === 0 ? '날개 없음' : `날개 ${d.finN}개`];
    if (d.finN > 0 && d.finSpan !== DEFAULT_DESIGN.finSpan) out.push(`너비 ${d.finSpan}`);
    if (d.finN > 0 && d.finPos > 0) out.push(`앞 ${d.finPos}`);
    if (d.nose !== DEFAULT_DESIGN.nose) out.push(NOSE_NAME[d.nose]);
    if (d.bodyLen !== DEFAULT_DESIGN.bodyLen) out.push(`몸통 ${d.bodyLen}`);
    return out.slice(0, 2).join('·');
  }

  private saveMark(): void {
    const a = this.aeroNow ?? aeroParts(this.st, this.geo ?? aeroGeo(this.design, this.st), this.currentAlpha());
    const zero = Math.abs(a.cn) < 1e-6;
    const x = zero ? this.st.cp : a.cp;
    this.marks.push({ x, name: `${this.shapeName()} ${x.toFixed(1)}` });
    if (this.marks.length > 5) this.marks.shift();
    this.forces?.setMarks(this.marks.map((m) => m.x));
    this.panel?.setMarks(this.marks.map((m) => m.name));
    this.buildLabels();
  }

  private clearMarks(): void {
    this.marks = [];
    this.forces?.setMarks([]);
    this.panel?.setMarks([]);
    this.buildLabels();
  }

  private toggleRelease(): void {
    if (this.release) {
      this.stopRelease();
      return;
    }
    if (this.tab !== 'tunnel') this.setTab('tunnel');
    // 지금 기울기에서 핀을 풀면 무게중심 둘레로 자유롭게 돈다(바람 세기에 맞는 계산)
    this.release = { a: pinned(this.design, { V: WIND_V[this.tWind], a0: this.tAlpha, T: RELEASE_T }), t: 0, pause: -1 };
    this.panel?.setTunnel(this.tAlpha, this.tWind, true);
    this.panel?.note('핀을 풀었어요 — 실제보다 5배 느리게 보여 줘요', 2400);
    this.tunnelViewKey = 'x';
    this.ctx?.sceneMgr.flyTo(this.tunnelView(), false);
  }

  private stopRelease(): void {
    if (!this.release) return;
    this.release = null;
    this.tunnelViewKey = 'x';
    if (this.sceneKind === 'tunnel') this.ctx?.sceneMgr.flyTo(this.tunnelView(), false);
    this.panel?.setTunnel(this.tAlpha, this.tWind, false);
    this.placeRocket();
  }

  /** 풀이 한마디 */
  private tunnelText(a: AeroResult, alphaDeg: number): string {
    if (Math.abs(a.cn) < 1e-6) return '로켓이 바람과 나란하면 옆으로 미는 힘이 없어요. 기울기를 조금 주어 보세요.';
    const tot = Math.abs(a.parts.reduce((m, p) => m + Math.abs(p.cn), 0)) || 1;
    const sh = (k: AeroKey): number => Math.abs(a.parts.find((p) => p.key === k)?.cn ?? 0) / tot;
    const d = this.design;
    const out: string[] = [];
    if (d.finN === 0) {
      if (sh('body') < 0.2) out.push('날개가 없어 머리만 힘을 받아요. 공력중심이 머리에 있어요.');
      else out.push('날개가 없어 머리와 몸통 옆면만 힘을 받아요. 크게 기울수록 몸통 옆면 힘이 커져 공력중심이 옆넓이 가운데 쪽으로 옮겨 가요.');
    }
    else if (sh('fins') > 0.6) out.push('날개가 뒤에서 큰 힘을 받아 공력중심이 뒤로 갔어요.');
    else if (sh('body') < 0.35) out.push('머리와 날개가 힘을 나눠 받아요.');
    if (d.finN > 0 && sh('body') >= 0.35) out.push('크게 기울어 몸통 옆면도 바람을 받아요. 공력중심이 옆넓이 가운데 쪽으로 옮겨 가요.');
    // 로켓이 바람 쪽을 볼 때(|α|<90°) 공력중심이 뒤면 되돌린다. 뒤를 볼 때는 반대
    const back = a.cp > this.st.cg;
    const facing = Math.cos(alphaDeg * D2R) > 0;
    if (Math.abs(a.cp - this.st.cg) < 0.3) out.push('공력중심이 무게중심과 거의 같은 자리라 바람이 로켓을 돌리지 못해요.');
    else if (back === facing) out.push('공력중심이 무게중심보다 뒤라 바람이 로켓을 바람 쪽으로 되돌려요(풍향계처럼).');
    else out.push('공력중심이 무게중심보다 앞이라 바람이 로켓을 더 넘어뜨려요.');
    return out.join(' ');
  }

  private animateTunnel(dt: number): void {
    const r = this.rocket;
    const t = this.tunnel;
    const fz = this.forces;
    if (!r || !t || !fz || !this.geo) return;
    if (this.release && this.release.pause < 0) this.release.t = Math.min(this.release.t + dt * RELEASE_SLOW, RELEASE_T);
    const alpha = this.currentAlpha();
    r.root.position.set(0, TAXIS, 0);
    r.root.rotation.set(0, 0, alpha);
    const a = aeroParts(this.st, this.geo, alpha);
    this.aeroNow = a;
    const zero = Math.abs(a.cn) < 1e-6;
    // 0.4 초쯤에 걸쳐 부드럽게 옮겨 간다(놓아 보기 중에는 바로)
    const k = this.release || !this.disp.init ? 1 : 1 - Math.exp(-dt / 0.12);
    for (const key of ['nose', 'body', 'fins'] as const) {
      const p = a.parts.find((x) => x.key === key);
      const dp = this.disp.parts[key];
      const tx = p ? p.x : dp.x;
      dp.cn += ((p ? p.cn : 0) - dp.cn) * k;
      dp.x = this.disp.init ? dp.x + (tx - dp.x) * k : tx;
    }
    const cpT = zero ? this.st.cp : a.cp;
    this.disp.cp = this.disp.init ? this.disp.cp + (cpT - this.disp.cp) * k : cpT;
    this.disp.init = true;
    // 화살표 길이: 기본 로켓의 같은 기울기 합친 힘이 약 14 cm(중 바람)가 되게 — 모양끼리는 같은 잣대로 비교된다
    const ref = Math.abs(aeroParts(this.refSt, this.refGeo, alpha).cn);
    const scale = Math.min(3.7, 14 / Math.max(ref, 1e-3)) * WIND_K[this.tWind];
    const views: ForcePartView[] = (['nose', 'body', 'fins'] as const).map((key) => ({ key, cn: this.disp.parts[key].cn, x: this.disp.parts[key].x }));
    fz.update(views, this.disp.cp, scale, zero);
    // 흐름선
    const ca = Math.cos(alpha);
    const sa = Math.sin(alpha);
    const tip = new THREE.Vector2(ca * this.st.cg * TS, TAXIS + sa * this.st.cg * TS);
    const tail = new THREE.Vector2(-ca * (this.st.total - this.st.cg) * TS, TAXIS - sa * (this.st.total - this.st.cg) * TS);
    t.update(dt, tip, tail, (K_R + 0.15 + (this.design.finN > 0 ? this.design.finSpan * 0.35 : 0)) * TS);
    // 기울기·놓아 보기에 따라 카메라를 부드럽게 다시 잡는다(조금 바뀔 때는 그대로)
    this.tViewT += dt;
    if (this.tViewT > 0.25) {
      this.tViewT = 0;
      const v = this.tunnelView();
      const key = v.pos.map((x) => Math.round(x * 6)).join(',');
      if (key !== this.tunnelViewKey) {
        const first = this.tunnelViewKey === '';
        this.tunnelViewKey = key;
        if (!first) this.ctx?.sceneMgr.flyTo(v, false);
      }
    }
    this.tUiT += dt;
    if (this.tUiT > 0.1) {
      this.tUiT = 0;
      const tot = a.parts.reduce((m, p) => m + Math.abs(p.cn), 0) || 1;
      const sh = (key: AeroKey): number => (zero ? 0 : Math.abs(a.parts.find((p) => p.key === key)?.cn ?? 0) / tot);
      this.panel?.setTunnelView({ cp: cpT, cg: this.st.cg, d: this.st.d, share: { nose: sh('nose'), body: sh('body'), fins: sh('fins') }, text: this.tunnelText(a, alpha / D2R), zero });
      if (this.release) this.panel?.setTunnel(Math.atan2(Math.sin(alpha), Math.cos(alpha)) / D2R, this.tWind, true); // −180~180° 로 보여 준다
    }
  }

  // ───────────────────────── 검사용 ─────────────────────────

  private install(): void {
    const w = window as unknown as Record<string, unknown>;
    w.__rk = {
      state: () => {
        const r = this.flight;
        const rk = this.rocket;
        const tags = this.labels
          ? [...this.labels.layer.querySelectorAll<HTMLElement>('.lab-tag')].filter((e) => e.style.display !== 'none' && e.dataset.collapsed !== 'true').map((e) => e.dataset.key)
          : [];
        const info = this.ctx?.sceneMgr.renderer.info;
        return {
          tab: this.tab,
          stage: this.stage,
          scene: this.sceneKind,
          design: this.design,
          launch: this.launch,
          statics: { mass: this.st.mass, cg: this.st.cg, cp: this.st.cp, margin: this.st.margin, verdict: this.st.verdict, cd0: this.st.cd0 },
          flight: r ? { fail: r.fail, range: r.range, apex: r.apex, time: r.time, v0: r.v0, flips: r.flips, maxAlpha: r.maxAlpha, side: r.side } : null,
          flying: this.flying,
          playT: this.playT,
          rocket: rk ? { x: rk.root.position.x, y: rk.root.position.y, z: rk.root.position.z, rz: rk.root.rotation.z, ry: rk.root.rotation.y } : null,
          whirl: !!this.whirlA,
          tunnel: this.aeroNow ? { alpha: this.currentAlpha() / D2R, cp: this.aeroNow.cp, cpShown: this.disp.cp, cn: this.aeroNow.cn, parts: this.aeroNow.parts, released: !!this.release, marks: this.marks } : null,
          log: this.log.length,
          tasks: [...this.done],
          labels: tags,
          calls: info ? info.render.calls : -1
        };
      },
      /** 화면 좌표(px)로 바꾼 무게중심·공력중심 표지 자리 — 표지 검사용 */
      markers: () => {
        const ctx = this.ctx;
        const r = this.rocket;
        if (!ctx || !r) return null;
        const proj = (k: 'cg' | 'cp' | 'nose'): { x: number; y: number } | null => {
          const v = new THREE.Vector3();
          if (!r.anchor(k, v)) return null;
          v.project(ctx.sceneMgr.camera);
          return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
        };
        return { cg: proj('cg'), cp: proj('cp'), nose: proj('nose') };
      },
      fire: () => this.fire(),
      /** 한 프레임 동안의 그리기 호출 수(후처리 패스 포함) */
      drawCalls: async (): Promise<number> => {
        const ctx = this.ctx;
        if (!ctx) return -1;
        const info = ctx.sceneMgr.renderer.info;
        const raf = (): Promise<void> => new Promise((res) => requestAnimationFrame(() => res()));
        await raf();
        info.autoReset = false;
        info.reset();
        await raf();
        const n = info.render.calls;
        info.autoReset = true;
        return n;
      },
      selfLeak: (): number => {
        const ctx = this.ctx;
        if (!ctx) return -1;
        const mem = ctx.sceneMgr.renderer.info.memory;
        return mem.geometries + mem.textures + ctx.root.querySelectorAll('*').length + this.offs.length;
      }
    };
  }
}
