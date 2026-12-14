// 테슬라 관 「운전 체험」 구역 — 북쪽 벽 앞 [0, −12.5] 승강장(차 한 대) + 벽 패널(주행장 평면도).
// [E] → 전용 장면(x.isolate): 시험 주행장(직선 가속 구간·굽은 길·언덕·충전소·정지선), 3인칭/운전석,
// 차종 3가지(1·2·3모터), 계기판(속도·배터리·순간 소비/회생 막대·동력 흐름), 과제 3개, 모터 소리.
// 나가면 장면 환경(안개·배경·환경광·카메라)·키 입력·소리·DOM 을 모두 원래대로 돌린다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../types';
import type { HallKit } from '../../../kit/hallkit';
import { backdrop, backdropTexture } from '../../../kit/env';
import { Drone, sfx } from '../../../kit/audio';
import { Particles } from '../../../kit/fx';
import { buildCar, mergeByMaterial, type CarModel } from '../cars';
import { DRIVE, type DriveCarId } from './data';
import { Track, buildTrackScene, drawTrackMap, LANE, ROAD_HALF, terrainH, type TrackScene } from './track';
import { CarSim, MAX_ACCEL, SPECS, autopilot, type Controls } from './sim';
import { DriveHud, drawDrivetrain, type MissionView } from './hud';
import { buildCockpit, type Cockpit } from './cockpit';
import { ChargeCable, SkidMarks } from './effects';

export interface Zone {
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

const CAR_IDS: DriveCarId[] = ['model3', 'modelY', 'cybertruck'];
const EYES_LIMIT = 6;
const HH = DRIVE.hud;

let sharedTrack: Track | null = null;
function getTrack(): Track {
  return (sharedTrack ??= new Track());
}

export function buildDrive(kit: HallKit): Zone {
  const track = getTrack();
  // 승강장 위 차(북쪽 벽과 나란히, 앞이 동쪽)
  // 받침(0.2 m)·조명은 관 주인 쪽 묶음(index.ts)이 그린다 — 여기서는 차만 받침 높이에
  const obj = new THREE.Group();
  obj.position.y = 0.2;
  const show = buildCar('model3');
  show.group.rotation.y = Math.PI / 2;
  // 서 있는 전시 차: 바퀴까지 재질별로 한 덩어리(그리기 호출 절약)
  mergeByMaterial(show.group, [show.interior]);
  obj.add(show.group);
  const exp = new DriveExperience(track);
  kit.station({
    id: 'drive-test',
    title: DRIVE.station.title,
    pos: [0, -12.5],
    object: obj,
    pedestal: 'none',
    size: 2.4,
    collide: 0,
    spot: false,
    verb: DRIVE.station.verb,
    experience: exp,
    view: { pos: [0, 2.4, -7.2], target: [0, 0.9, -12.5] }
  });
  kit.panel({
    title: DRIVE.wall.title,
    kicker: DRIVE.wall.kicker,
    body: DRIVE.wall.body,
    color: kit.color,
    pos: [0, -14.93],
    rotY: 0,
    y: 3.85,
    width: 3.6,
    ratio: 0.62,
    drawAt: 'bottom',
    draw: (g, x, y, w, h) => drawTrackMap(track, g, x, y, w, h)
  });
  return {
    stations: 1,
    update() {},
    dispose() {
      exp.dispose();
    }
  };
}

interface Saved {
  fog: THREE.Fog | THREE.FogExp2 | null;
  bg: THREE.Scene['background'];
  env: THREE.Texture | null;
  envI: number;
  exposure: number;
  fov: number;
  near: number;
  far: number;
  floors: number[];
}

interface WheelInfo {
  obj: THREE.Object3D;
  baseX: number;
  front: boolean;
  left: boolean;
  /** 차 기준 닿는 점(바닥) */
  local: THREE.Vector3;
}

interface MissionState {
  phase: 'go' | 'coast' | 'run' | 'done';
  stillT: number;
  e0: number;
  heat0: number;
  regen0: number;
  braked: boolean;
  progress: number;
  lastS: number;
  eyes: number;
  result: MissionView | null;
}

class DriveExperience implements Experience {
  private x: ExperienceCtx | null = null;
  private saved: Saved | null = null;
  private world: THREE.Group | null = null;
  private ts: TrackScene | null = null;
  private sky: THREE.Mesh | null = null;
  private sun: THREE.DirectionalLight | null = null;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private carRoot = new THREE.Group();
  private body = new THREE.Group();
  private model: CarModel | null = null;
  private carId: DriveCarId = 'model3';
  private dims = { w: 1.85, h: 1.44, l: 4.72 };
  private wheels: WheelInfo[] = [];
  private frontPivots: { obj: THREE.Object3D; baseY: number }[] = [];
  private rings: THREE.MeshBasicMaterial[] = [];
  private ringMeshes: THREE.Mesh[] = [];
  private cockpit: Cockpit | null = null;
  private sim: CarSim | null = null;
  private skid: SkidMarks | null = null;
  private dust: Particles | null = null;
  private smoke: Particles | null = null;
  private cable: ChargeCable | null = null;
  private hud: DriveHud | null = null;
  private keys = new Set<string>();
  private touch = { go: false, br: false, l: false, r: false };
  private pedal = 0;
  private steerIn = 0;
  private view: 0 | 1 = 0;
  private viewSet: ((i: number) => void) | null = null;
  private carSet: ((i: number) => void) | null = null;
  private carNote: HTMLElement | null = null;
  private accelMeter: { set(k: number, t?: string): void } | null = null;
  private missionBtns: HTMLButtonElement[] = [];
  private apBtn: HTMLButtonElement | null = null;
  private done = [false, false, false];
  private mission = 0;
  private ms: MissionState = this.freshState();
  private ap = false;
  private eyesNext = 8;
  private eyesOpen = false;
  private eyesT = 0;
  private eyesBeep = 0;
  private cam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), yaw: 0, fov: 60, impulse: 0, init: false };
  private t = 0;
  private screenT = 0;
  private lastPct = 0;
  private risingT = 0;
  private motor = new Drone('sawtooth', 0.04);
  private road = new Drone('triangle', 1.4);
  private squeal = new Drone('square', 0.2);
  private hitCool = 0;
  /** 과제 1: (예상 정지 자리 − 정지선) m, 검증 훅용 */
  private m1gap = 0;
  private boundCool = 0;
  private padHintT = 0;
  private tmp = new THREE.Vector3();
  private tmp2 = new THREE.Vector3();
  private diagTmp: HTMLCanvasElement | null = null;

  constructor(private track: Track) {}

  private freshState(): MissionState {
    return { phase: 'go', stillT: 0, e0: 0, heat0: 0, regen0: 0, braked: false, progress: 0, lastS: 0, eyes: 0, result: null };
  }

  // ───────── 들어가기 ─────────

  enter(x: ExperienceCtx): void {
    this.x = x;
    const kit = x.kit;
    const scene = kit.scene;
    const cam = kit.camera;
    const r = kit.renderer;
    this.saved = {
      fog: scene.fog,
      bg: scene.background,
      env: scene.environment,
      envI: scene.environmentIntensity,
      exposure: r.toneMappingExposure,
      fov: cam.fov,
      near: cam.near,
      far: cam.far,
      floors: kit.floors.map((f) => f.strength)
    };
    for (const f of kit.floors) f.strength = 0; // 숨긴 방 바닥이 반사 렌더를 하지 않게

    const world = new THREE.Group();
    world.name = 'drive-world';
    this.world = world;
    const ts = buildTrackScene(this.track, kit.quality);
    this.ts = ts;
    world.add(ts.group);
    this.sky = backdrop('day', { radius: 1900 });
    // 파노라마 그림 좌우 끝이 이어지지 않아 하늘에 세로 줄이 보인다 → 거울 반복(두 번)으로 이음매 없게
    const skyMap = (this.sky.material as THREE.MeshBasicMaterial).map;
    if (skyMap) {
      skyMap.wrapS = THREE.MirroredRepeatWrapping;
      skyMap.repeat.x = 2;
      skyMap.needsUpdate = true;
    }
    world.add(this.sky);
    const hemi = new THREE.HemisphereLight(0xd6e8ff, 0x7a7a4c, 0.9);
    world.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.8);
    sun.castShadow = true;
    const ss = kit.quality === 'high' ? 2048 : 1024;
    sun.shadow.mapSize.set(ss, ss);
    const sc = sun.shadow.camera;
    sc.left = -28;
    sc.right = 28;
    sc.top = 28;
    sc.bottom = -28;
    sc.near = 1;
    sc.far = 260;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.05;
    world.add(sun, sun.target);
    this.sun = sun;

    this.carRoot = new THREE.Group();
    this.carRoot.name = 'drive-car';
    this.carRoot.rotation.order = 'YXZ';
    this.body = new THREE.Group();
    this.carRoot.add(this.body);
    world.add(this.carRoot);
    this.skid = new SkidMarks(kit.quality === 'high' ? 900 : 500);
    world.add(this.skid.mesh);
    this.dust = new Particles({ kind: 'smoke', color: 0xb9a37c, count: 220, rate: 70, life: [0.9, 2.2], size: [0.5, 3.2], velocity: [0, 0.9, -1.6], spread: 1.1, gravity: 0.15, drag: 1.1, radius: 0.6, opacity: 0.38 });
    this.dust.emitting = false;
    this.carRoot.add(this.dust);
    this.smoke = new Particles({ kind: 'smoke', color: 0xe9eaec, count: 160, rate: 60, life: [0.7, 1.6], size: [0.4, 2.4], velocity: [0, 0.6, -0.8], spread: 0.7, gravity: 0.25, drag: 1.4, radius: 0.35, opacity: 0.3 });
    this.smoke.emitting = false;
    this.carRoot.add(this.smoke);
    this.cable = new ChargeCable(ts.cableMat);
    world.add(this.cable.group);

    x.isolate(world);

    scene.fog = new THREE.Fog(0xc3ccb4, 260, 1700);
    scene.background = new THREE.Color(0x8fc0ee);
    scene.environmentIntensity = 0.85;
    r.toneMappingExposure = 1.0;
    cam.near = 0.12;
    cam.far = 4200;
    cam.updateProjectionMatrix();
    this.tryEnv();

    // 계기판·조작 칸
    this.hud = new DriveHud(x.layer, x.panel.el, {
      pedal: (d) => (this.touch.go = d),
      brake: (d) => (this.touch.br = d),
      steer: (dir, d) => {
        if (dir > 0) this.touch.l = d;
        else this.touch.r = d;
      },
      eyes: () => this.confirmEyes(),
      retry: () => this.startMission(this.mission)
    });
    this.buildPanel(x);
    window.addEventListener('keydown', this.kd);
    window.addEventListener('keyup', this.ku);
    window.addEventListener('blur', this.blur);

    this.view = 0;
    this.selectCar(this.carId);
    this.startMission(0);
    this.cam.init = false;
    this.installHook();
    void r.compileAsync(scene, cam).catch(() => undefined);
  }

  /** 낮 하늘 그림으로 환경 반사(차 도장에 하늘·땅이 비치게) — 그림을 받은 뒤 한 번 */
  private tryEnv(): void {
    if (this.envRT || !this.x) return;
    const tex = backdropTexture('day');
    const img = tex.image as HTMLImageElement | undefined;
    if (!img || !img.complete || !img.width) return;
    const pm = new THREE.PMREMGenerator(this.x.kit.renderer);
    this.envRT = pm.fromEquirectangular(tex);
    pm.dispose();
    this.x.kit.scene.environment = this.envRT.texture;
  }

  private buildPanel(x: ExperienceCtx): void {
    const P = x.panel;
    P.el.addEventListener('click', () => window.setTimeout(() => (document.activeElement as HTMLElement | null)?.blur?.(), 0));
    P.text(DRIVE.intro);
    P.text(DRIVE.carLabel, 'mk-exp-small');
    const cs = P.choices(
      CAR_IDS.map((id) => DRIVE.cars[id].short),
      (i) => {
        this.selectCar(CAR_IDS[i]!);
        if (this.mission) this.startMission(this.mission);
      },
      CAR_IDS.indexOf(this.carId)
    );
    this.carSet = cs.set;
    this.carNote = P.text('', 'mk-exp-note');
    this.accelMeter = P.meter(DRIVE.accelMeter);
    P.text(DRIVE.viewLabel, 'mk-exp-small');
    const vs = P.choices(DRIVE.views, (i) => this.setView(i as 0 | 1), 0);
    this.viewSet = vs.set;
    P.text(DRIVE.missionLabel, 'mk-exp-small');
    this.missionBtns = DRIVE.missions.map((m, i) => P.button(`${i + 1}. ${m.title}`, () => this.startMission(i + 1), false));
    this.missionBtns.push(P.button(DRIVE.free, () => this.startMission(0)));
    this.apBtn = P.button(`${DRIVE.autopilot.on} (${DRIVE.autopilot.key})`, () => this.toggleAP(), true);
    P.button(DRIVE.reset, () => this.startMission(this.mission));
    P.text(DRIVE.keysTitle, 'mk-exp-small');
    P.text(DRIVE.keys, 'mk-exp-small');
    P.text(DRIVE.why, 'mk-exp-note');
    P.text(DRIVE.chargeNote, 'mk-exp-small');
    this.refreshPanel();
  }

  private refreshPanel(): void {
    this.missionBtns.forEach((b, i) => {
      if (i < 3) {
        b.textContent = `${i + 1}. ${DRIVE.missions[i]!.title}${this.done[i] ? ` ${DRIVE.done}` : ''}`;
        b.classList.toggle('mk-btn-primary', this.mission === i + 1);
      } else b.classList.toggle('mk-btn-primary', this.mission === 0);
    });
    if (this.apBtn) this.apBtn.textContent = `${this.ap ? DRIVE.autopilot.off : DRIVE.autopilot.on} (${DRIVE.autopilot.key})`;
    const c = DRIVE.cars[this.carId];
    if (this.carNote) this.carNote.innerHTML = `<p><b>${c.name} · ${c.drive}</b> — ${c.note}</p>`;
    this.accelMeter?.set(SPECS[this.carId].accel / MAX_ACCEL, '');
  }

  // ───────── 차 ─────────

  private disposeObj(o: THREE.Object3D): void {
    o.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material;
      if (mat)
        (Array.isArray(mat) ? mat : [mat]).forEach((mm) => {
          for (const v of Object.values(mm)) if (v instanceof THREE.Texture && !v.userData.keep) v.dispose();
          mm.dispose();
        });
    });
  }

  private selectCar(id: DriveCarId): void {
    const prev = this.sim;
    this.carId = id;
    if (this.model) {
      this.body.remove(this.model.group);
      this.disposeObj(this.model.group);
      this.model = null;
    }
    if (this.cockpit) {
      this.carRoot.remove(this.cockpit.group);
      this.disposeObj(this.cockpit.group);
      this.cockpit.screenTex.dispose();
      this.cockpit = null;
    }
    this.ringMeshes = [];
    this.rings = [];
    const model = buildCar(id);
    this.model = model;
    this.body.add(model.group);
    model.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        const mt = m.material as THREE.Material;
        if (!mt.transparent) m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    // 크기·바퀴 자리(차 기준)
    this.carRoot.position.set(0, 0, 0);
    this.carRoot.rotation.set(0, 0, 0);
    this.body.rotation.set(0, 0, 0);
    this.carRoot.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model.group);
    const size = box.getSize(new THREE.Vector3());
    this.dims = { w: size.x || 1.9, h: size.y || 1.5, l: model.length || size.z || 4.7 };
    const spec = SPECS[id];
    this.wheels = [];
    let wheelR = 0.35;
    let zf = -Infinity;
    let zr = Infinity;
    for (const w of model.wheels) {
      const p = w.getWorldPosition(new THREE.Vector3());
      this.carRoot.worldToLocal(p);
      const wb = new THREE.Box3().setFromObject(w);
      if (isFinite(wb.max.y)) wheelR = Math.max(0.25, (wb.max.y - wb.min.y) / 2);
      const front = p.z > 0;
      this.wheels.push({ obj: w, baseX: w.rotation.x, front, left: p.x > 0, local: new THREE.Vector3(p.x, 0, p.z) });
      zf = Math.max(zf, p.z);
      zr = Math.min(zr, p.z);
    }
    this.frontPivots = model.frontWheels.map((o) => ({ obj: o, baseY: o.rotation.y }));
    const wheelbase = isFinite(zf - zr) && zf - zr > 1.5 ? zf - zr : this.dims.l * 0.6;
    // 굴리는 바퀴에 빛 고리(소비 주황, 회생 초록)
    for (const wi of this.wheels) {
      const driven = !wi.front || spec.driven !== 'rear';
      if (!driven || !wi.obj.parent) continue;
      const mat = new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(wheelR * 0.68, 0.028, 8, 40), mat);
      ring.rotation.y = Math.PI / 2;
      ring.position.copy(wi.obj.position);
      // 타이어 바깥 옆면 바로 바깥(차종마다 타이어 폭이 다르다 — 사이버트럭은 0.33 m)
      ring.position.x += (wi.left ? 1 : -1) * (model.dims.tw / 2 + 0.03);
      ring.renderOrder = 5;
      wi.obj.parent.add(ring);
      this.rings.push(mat);
      this.ringMeshes.push(ring);
    }
    // 운전석
    const paint = (model.body[0] as THREE.MeshStandardMaterial | undefined)?.color ?? new THREE.Color(0xc8102e);
    this.cockpit = buildCockpit(this.dims, paint.clone(), id === 'cybertruck');
    this.carRoot.add(this.cockpit.group);
    this.dust!.position.set(0, 0.3, -this.dims.l / 2 + 0.4);
    this.smoke!.position.set(0, 0.25, -wheelbase / 2);
    // 물리
    const sim = new CarSim(spec, { wheelbase, width: this.dims.w, wheelR }, prev ? prev.pct / 100 : 0.64);
    if (prev) {
      sim.x = prev.x;
      sim.z = prev.z;
      sim.yaw = prev.yaw;
      sim.y = prev.y;
      sim.near = prev.near;
    } else sim.place(this.track, this.track.marks.start - 20, LANE);
    this.sim = sim;
    this.carSet?.(CAR_IDS.indexOf(id));
    this.setView(this.view);
    this.refreshPanel();
  }

  private setView(v: 0 | 1): void {
    this.view = v;
    this.viewSet?.(v);
    if (this.model) this.model.group.visible = v === 0;
    if (this.cockpit) this.cockpit.group.visible = v === 1;
    this.cam.init = false;
  }

  // ───────── 입력 ─────────

  private kd = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    const c = e.code;
    if (/^(Arrow(Up|Down|Left|Right)|Key[WASD]|Space)$/.test(c)) {
      this.keys.add(c);
      e.preventDefault();
      if (this.ap && (c === 'KeyA' || c === 'KeyD' || c === 'ArrowLeft' || c === 'ArrowRight')) this.disengage(DRIVE.m3.steer);
      if (this.ap && (c === 'KeyS' || c === 'ArrowDown' || c === 'Space')) this.disengage(DRIVE.m3.brake);
      return;
    }
    if (e.repeat) return;
    if (c === 'KeyC') this.setView(this.view === 0 ? 1 : 0);
    else if (c === 'KeyF') this.confirmEyes();
    else if (c === 'KeyQ') this.toggleAP();
  };
  private ku = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };
  private blur = (): void => {
    this.keys.clear();
    this.touch = { go: false, br: false, l: false, r: false };
  };

  private has(...codes: string[]): boolean {
    return codes.some((c) => this.keys.has(c));
  }

  // ───────── 자동 운전(감독형) ─────────

  private toggleAP(): void {
    if (this.ap) {
      this.disengage(DRIVE.m3.off);
      return;
    }
    const s = this.sim;
    if (!s) return;
    if (Math.abs(s.near.d) > ROAD_HALF + 1 || s.gear === 'R' || s.charging) {
      this.hud?.flash(HH.apNeedRoad);
      sfx('wrong', 0.5);
      return;
    }
    this.ap = true;
    this.eyesOpen = false;
    this.eyesNext = 6 + Math.random() * 3;
    this.hud?.autopilot(true);
    this.hud?.flash(HH.apOn);
    sfx('ok', 0.5);
    this.refreshPanel();
  }

  private disengage(reason: string): void {
    if (!this.ap) return;
    this.ap = false;
    this.eyesOpen = false;
    this.hud?.autopilot(false);
    this.hud?.eyesPrompt(false);
    this.hud?.flash(reason, 3);
    sfx(reason === DRIVE.m3.off ? 'close' : 'wrong', 0.6);
    if (this.mission === 3 && this.ms.phase === 'run') this.finish(false, reason);
    this.refreshPanel();
  }

  private confirmEyes(): void {
    if (!this.ap || !this.eyesOpen) return;
    this.eyesOpen = false;
    this.eyesNext = 8 + Math.random() * 5;
    this.ms.eyes++;
    this.hud?.eyesPrompt(false);
    sfx('blip', 0.6);
  }

  // ───────── 과제 ─────────

  private startMission(n: number): void {
    const s = this.sim;
    if (!s) return;
    if (this.ap) {
      this.ap = false;
      this.hud?.autopilot(false);
      this.hud?.eyesPrompt(false);
    }
    this.mission = n;
    this.ms = this.freshState();
    this.skid?.clear();
    this.cable?.hide();
    s.charging = false;
    this.pedal = 0;
    this.steerIn = 0;
    const m = this.track.marks;
    if (n === 1) s.place(this.track, m.start - 10, LANE);
    else if (n === 2) {
      s.place(this.track, m.crest + 4, LANE, 32 / 3.6);
      this.ms.phase = 'run';
    } else if (n === 3) {
      s.place(this.track, m.start + 2, LANE);
      this.ms.phase = 'run';
    } else s.place(this.track, m.start - 20, LANE);
    this.ms.e0 = s.energy;
    this.ms.heat0 = s.heatSum;
    this.ms.regen0 = s.regenSum;
    this.ms.lastS = s.near.s;
    this.cam.init = false;
    if (n === 3) this.toggleAP();
    sfx('whoosh', 0.6);
    this.refreshPanel();
  }

  private finish(ok: boolean, msg: string, note?: string): void {
    const i = this.mission - 1;
    this.ms.phase = 'done';
    this.ms.result = {
      title: DRIVE.missions[i]!.title,
      lines: note ? [msg, note] : [msg],
      big: ok ? DRIVE.done : '✕',
      cls: ok ? 'ok' : 'bad',
      retry: true
    };
    if (ok) {
      this.done[i] = true;
      sfx('ok');
    } else sfx('wrong');
    this.refreshPanel();
  }

  /** 지금 발을 떼면 회생 제동만으로 설 거리(평지 가정) */
  private stopDistance(): number {
    const s = this.sim!;
    const sp = s.spec;
    let v = Math.max(0, s.v);
    // 발을 떼도 페달이 0 이 될 때까지(초당 6) 잠깐 더 달린다
    let d = v * (this.pedal / 6) * 0.6;
    const dt = 0.05;
    for (let k = 0; k < 600 && v > 0.05; k++) {
      const taper = v < 2 ? 0.45 + 0.55 * (v / 2) : 1;
      const a = Math.min(sp.regenA, sp.regenP / (sp.mass * v)) * taper + 0.12 + ((0.6 * sp.cda) / sp.mass) * v * v;
      const v2 = Math.max(0, v - a * dt);
      d += ((v + v2) / 2) * dt;
      v = v2;
    }
    return d;
  }

  private updateMission(dt: number, raw: { go: boolean; br: boolean }): MissionView | null {
    const s = this.sim!;
    const tr = this.track;
    const ms = this.ms;
    const ts = this.ts!;
    ts.predict.visible = false;
    if (this.mission === 0) {
      if (s.surface === 'pad' && !s.charging && Math.abs(s.v) < 4) this.padHintT = 2;
      this.padHintT -= dt;
      if (s.charging) return { title: DRIVE.signs.charge, lines: [HH.charging], big: `${s.pct.toFixed(1)}%`, cls: 'ok', meter: s.pct / 100 };
      if (this.padHintT > 0) return { title: DRIVE.signs.charge, lines: [HH.chargeHint] };
      return null;
    }
    if (ms.phase === 'done') return ms.result;
    const md = DRIVE.missions[this.mission - 1]!;
    const front = s.near.s + this.dims.l / 2;
    if (this.mission === 1) {
      const gateS = tr.marks.gate * tr.ds;
      const lineS = tr.marks.stop * tr.ds;
      // 초록 막대(지금 발을 떼면 설 자리): 문 앞에서도 보여야 언제 발을 뗄지 정할 수 있다(문을 지난 뒤에 떼면 이미 늦다)
      const showPredict = (): void => {
        const sd = this.stopDistance();
        this.m1gap = tr.ahead(lineS, front + sd);
        const at = tr.wrap(Math.round((front + sd) / tr.ds));
        const p = tr.point(at, 0, this.tmp);
        ts.predict.position.set(p.x, p.y + 0.03, p.z);
        ts.predict.rotation.set(-Math.PI / 2, tr.yawAt(at), 0);
        ts.predict.visible = true;
      };
      if (ms.phase === 'go') {
        if (s.v * 3.6 > 40 && tr.ahead(front, lineS) > 0) showPredict();
        const dg = tr.ahead(front, gateS);
        if (dg < 0) {
          if (s.v * 3.6 < 50) {
            this.finish(false, DRIVE.m1.slow);
            return ms.result;
          }
          ms.phase = 'coast';
        }
        return { title: md.title, lines: [DRIVE.m1.req, md.hint], big: `${HH.toGate} ${Math.max(0, dg).toFixed(0)} ${HH.m}` };
      }
      // 문을 지난 뒤
      if (raw.br) ms.braked = true;
      if (ms.braked) {
        this.finish(false, DRIVE.m1.braked);
        return ms.result;
      }
      const dl = tr.ahead(front, lineS);
      if (s.v > 0.8) showPredict();
      if (dl < -1.0) {
        this.finish(false, DRIVE.m1.passed);
        return ms.result;
      }
      if (Math.abs(s.v) < 0.05) {
        ms.stillT += dt;
        if (ms.stillT > 0.7) {
          if (dl <= 6) this.finish(true, DRIVE.m1.ok, DRIVE.m1.okNote);
          else this.finish(false, DRIVE.m1.early2(Math.round(dl)), DRIVE.m1.early);
          return ms.result;
        }
      } else ms.stillT = 0;
      return { title: md.title, lines: [md.goal, md.hint], big: `${HH.toLine} ${Math.max(0, dl).toFixed(1)} ${HH.m}` };
    }
    if (this.mission === 2) {
      if (raw.go) {
        this.finish(false, DRIVE.m2.pressed);
        return ms.result;
      }
      const endS = tr.marks.hillEnd * tr.ds;
      const gained = s.energy - ms.e0;
      const pot = (s.spec.mass * 9.81 * 15 * 0.85) / 3.6e6;
      const meter = (s.regenSum - ms.regen0) / pot;
      const low = s.y < tr.Y[tr.marks.hillEnd]! + 1.2 && s.near.s > tr.marks.crest * tr.ds;
      if (tr.ahead(s.near.s, endS) < 0 || low) {
        const braked = s.heatSum - ms.heat0 > pot * 0.03;
        if (gained > 0) this.finish(true, DRIVE.m2.ok, braked ? DRIVE.m2.brakeNote : DRIVE.m2.okNote);
        else this.finish(false, DRIVE.m2.stopped);
        return ms.result;
      }
      if (Math.abs(s.v) < 0.1) {
        ms.stillT += dt;
        if (ms.stillT > 2) {
          this.finish(false, DRIVE.m2.stopped);
          return ms.result;
        }
      } else ms.stillT = 0;
      return { title: md.title, lines: [md.goal, `${HH.gained}`], big: `${HH.battery} ${s.pct.toFixed(2)}% ${gained > 0 ? '▲' : ''}`, cls: gained > 0 ? 'ok' : '', meter };
    }
    // 3: 자동 운전 한 바퀴
    ms.progress += tr.ahead(ms.lastS, s.near.s);
    ms.lastS = s.near.s;
    if (ms.progress >= tr.length - 3) {
      if (this.ap) {
        this.ap = false;
        this.hud?.autopilot(false);
        this.hud?.eyesPrompt(false);
      }
      this.finish(true, DRIVE.m3.ok, DRIVE.m3.okNote);
      return ms.result;
    }
    const k = Math.max(0, ms.progress / tr.length);
    return { title: md.title, lines: [md.goal, DRIVE.m3.count(ms.eyes)], big: `${HH.lap} ${Math.floor(k * 100)}%`, meter: k };
  }

  // ───────── 매 프레임 ─────────

  update(dtRaw: number): void {
    const x = this.x;
    const s = this.sim;
    if (!x || !s || !this.world || !this.ts || !this.hud) return;
    const dt = Math.min(0.05, Math.max(0, dtRaw));
    this.t += dt;
    if (!this.envRT) this.tryEnv();
    const tr = this.track;

    // 입력
    const go = this.has('KeyW', 'ArrowUp') || this.touch.go;
    const br = this.has('KeyS', 'ArrowDown', 'Space') || this.touch.br;
    const left = this.has('KeyA', 'ArrowLeft') || this.touch.l;
    const right = this.has('KeyD', 'ArrowRight') || this.touch.r;
    if (this.ap && (this.touch.l || this.touch.r)) this.disengage(DRIVE.m3.steer);
    if (this.ap && this.touch.br) this.disengage(DRIVE.m3.brake);
    this.hud.pressed('go', go);
    this.hud.pressed('br', br);
    this.hud.pressed('l', left);
    this.hud.pressed('r', right);
    const st = (left ? 1 : 0) - (right ? 1 : 0);
    const rate = st === 0 ? 4 : Math.sign(st) !== Math.sign(this.steerIn) ? 5 : 2.6;
    this.steerIn += Math.max(-rate * dt, Math.min(rate * dt, st - this.steerIn));
    const pt = go ? 1 : 0;
    this.pedal += Math.max(-6 * dt, Math.min(2.6 * dt, pt - this.pedal));
    const locked = this.ms.phase === 'done';
    let ctrl: Controls = { pedal: locked ? 0 : this.pedal, brake: br || locked ? 1 : 0, steer: this.steerIn, reverseHold: br && !locked };
    if (this.ap) {
      const a = autopilot(s, tr, LANE);
      ctrl = { pedal: Math.max(a.pedal, this.pedal), brake: a.brake, steer: 0, delta: a.delta, reverseHold: false };
      // 감독: 「앞 보기」
      if (!this.eyesOpen) {
        this.eyesNext -= dt;
        if (this.eyesNext <= 0) {
          this.eyesOpen = true;
          this.eyesT = 0;
          this.eyesBeep = 0;
          sfx('blip', 0.8);
        }
      } else {
        this.eyesT += dt;
        const warn = this.eyesT > EYES_LIMIT * 0.55;
        if (warn) {
          this.eyesBeep -= dt;
          if (this.eyesBeep <= 0) {
            sfx('blip', 1);
            this.eyesBeep = 0.45;
          }
        }
        this.hud.eyesPrompt(true, 1 - this.eyesT / EYES_LIMIT, warn);
        if (this.eyesT > EYES_LIMIT) this.disengage(DRIVE.m3.eyes);
      }
      if (!this.eyesOpen) this.hud.eyesPrompt(false);
    }

    // 충전: 충전소 판 위에서 멈추고 충전구가 기둥 가까이
    const port = this.tmp2.set(this.dims.w / 2 - 0.05, 0.85, -this.dims.l / 2 + 0.55);
    this.carRoot.localToWorld(port);
    let post: THREE.Vector3 | null = null;
    if (s.surface === 'pad' && Math.abs(s.v) < 0.05 && this.pedal < 0.05) {
      for (const p of tr.marks.posts) if (Math.hypot(p.x - port.x, p.z - port.z) < 3.6) post = p;
    }
    const wantCharge = !!post && s.pct < 99.95;
    if (wantCharge && !s.charging) {
      s.charging = true;
      this.cable!.show(new THREE.Vector3(post!.x + 0.12, 1.05, post!.z - 0.14), port.clone());
      sfx('ok', 0.5);
    } else if (!wantCharge && s.charging) {
      s.charging = false;
      this.cable!.hide();
      if (s.pct >= 99.95) this.hud.flash(HH.full);
    }
    this.ts.postGlow.forEach((m, i) => m.emissive.setHex(s.charging && post === tr.marks.posts[i] ? 0x3fdc86 : 0xff3b3b));
    this.cable!.update(dt);

    // 물리(반 걸음 두 번)
    for (let k = 0; k < 2; k++) {
      s.step(dt / 2, ctrl, tr);
      if (s.event === 'rail' && this.hitCool <= 0) {
        this.hitCool = 0.8;
        this.cam.impulse = 0.25;
        sfx('wrong', 0.5);
        this.hud.flash(HH.rail, 1.6);
      } else if (s.event === 'bound' && this.boundCool <= 0) {
        this.boundCool = 2;
        this.cam.impulse = 0.12;
        this.hud.flash(HH.offTrack, 1.6);
      }
    }
    this.hitCool -= dt;
    this.boundCool -= dt;

    // 과제
    this.hud.mission(this.updateMission(dt, { go, br }));

    // 차 그리기
    const cr = this.carRoot;
    cr.position.set(s.x, s.y, s.z);
    cr.rotation.set(-s.slopePitch, s.yaw, s.slopeRoll);
    cr.updateMatrixWorld(true);
    const squat = THREE.MathUtils.clamp(-s.lonAcc * 0.0045, -0.03, 0.03);
    const lean = THREE.MathUtils.clamp(-s.latAcc * 0.0035, -0.035, 0.035);
    this.body.rotation.x += (squat - this.body.rotation.x) * Math.min(1, dt * 6);
    this.body.rotation.z += (lean - this.body.rotation.z) * Math.min(1, dt * 6);
    for (const w of this.wheels) w.obj.rotation.x = w.baseX + s.spin;
    for (const f of this.frontPivots) f.obj.rotation.y = f.baseY + s.delta;
    const pw = s.powerKW;
    const flowK = s.charging ? 0 : pw > 2 ? Math.min(1, pw / (s.spec.power / 2000)) : pw < -1 ? -Math.min(1, -pw / (s.spec.regenP / 1500)) : 0;
    for (const m of this.rings) {
      m.color.setHex(flowK >= 0 ? 0xff9a3c : 0x3fdc86);
      m.opacity = 0.25 + 0.75 * Math.abs(flowK);
    }
    if (this.cockpit) this.cockpit.wheel.rotation.z = -s.delta * 9;

    // 자국·먼지
    const skidLevel = Math.max(0, (Math.abs(s.latAcc) - 6.2) / 2.3, s.v > 6 && ctrl.brake > 0.5 ? 1 : 0);
    const grassy = s.surface === 'grass' || s.surface === 'rough';
    for (let k = 0; k < this.wheels.length; k++) {
      const w = this.wheels[k]!;
      const p = this.tmp.copy(w.local);
      cr.localToWorld(p);
      p.y = terrainH(p.x, p.z) + (grassy ? 0.03 : 0.065);
      const on = (skidLevel > 0.15 && (!w.front || ctrl.brake > 0.5)) || (grassy && Math.abs(s.v) > 3);
      this.skid!.add(k, p, on, grassy ? 0.3 : 0.24);
    }
    this.dust!.emitting = grassy && Math.abs(s.v) > 2;
    this.dust!.rate = Math.min(1, Math.abs(s.v) / 14);
    this.smoke!.emitting = skidLevel > 0.4 && !grassy;
    this.smoke!.rate = Math.min(1, skidLevel);
    this.dust!.update(dt);
    this.smoke!.update(dt);

    // 카메라
    this.updateCamera(dt, s);
    // 하늘 구는 늘 카메라 둘레, 해는 차를 따라(그림자 상자)
    this.sky!.position.copy(x.kit.camera.position);
    const sun = this.sun!;
    sun.position.set(s.x - 70, s.y + 110, s.z + 55);
    sun.target.position.set(s.x, s.y, s.z);

    // 계기판
    const kmh = Math.abs(s.v) * 3.6;
    const pct = s.pct;
    if (pct > this.lastPct + 1e-6) this.risingT = 0.5;
    this.risingT -= dt;
    this.lastPct = pct;
    const flowTxt = s.charging ? HH.flowCharge : pw < -1 ? HH.flowRegen : pw > 3 ? HH.flowUse : '';
    const gear = s.gear === 'R' ? 'R' : Math.abs(s.v) < 0.05 && this.pedal < 0.05 && !this.ap ? 'P' : 'D';
    this.hud.dash({ kmh, gear, powerKW: s.charging ? -s.spec.cap * 0.012 * 3600 : pw, scaleKW: 400, pct, decimals: this.mission === 2 ? 2 : 1, rising: this.risingT > 0, flow: flowTxt, driven: DRIVE.drivenLabel[s.spec.driven] });
    drawDrivetrain(this.hud.diagCanvas, s.spec.driven, s.charging ? 0 : flowK, this.t);
    this.screenT -= dt;
    if (this.cockpit && this.view === 1 && this.screenT <= 0) {
      this.screenT = 0.12;
      this.drawScreen(kmh, pct, flowK);
    }

    // 소리
    const avs = Math.abs(s.v);
    const load = Math.min(1, Math.abs(pw) / (s.spec.power / 1000) * 3);
    if (avs > 0.2 || this.pedal > 0.05) this.motor.set(0.18 + 0.7 * load + Math.min(0.3, avs / 60), 70 + avs * 23 + (pw < -1 ? -15 : 0));
    if (avs > 0.5) this.road.set(Math.min(1, avs / 28) * 0.55 + (grassy ? 0.45 : 0), 45 + avs * 2.5);
    if (skidLevel > 0.2) this.squeal.set(Math.min(0.8, skidLevel * 0.6), 820 + Math.sin(this.t * 31) * 40);
  }

  private drawScreen(kmh: number, pct: number, flowK: number): void {
    const ck = this.cockpit!;
    const c = ck.screen;
    const g = c.getContext('2d')!;
    g.fillStyle = '#0c0f14';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#ffffff';
    g.font = `900 64px sans-serif`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(String(Math.round(kmh)), 18, 18);
    g.font = `700 20px sans-serif`;
    g.fillStyle = '#9aa4b2';
    g.fillText(HH.kmh, 22, 88);
    g.fillStyle = '#3fdc86';
    g.fillRect(18, 128, (pct / 100) * 150, 14);
    g.strokeStyle = '#9aa4b2';
    g.strokeRect(18, 128, 150, 14);
    g.fillStyle = '#ffffff';
    g.fillText(`${pct.toFixed(1)}%`, 18, 150);
    // 전력 막대
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(18, 196, 160, 12);
    const w = Math.min(80, Math.sqrt(Math.abs(flowK)) * 80);
    g.fillStyle = flowK >= 0 ? '#ff9a3c' : '#3fdc86';
    if (flowK >= 0) g.fillRect(98, 196, w, 12);
    else g.fillRect(98 - w, 196, w, 12);
    const tmp = (this.diagTmp ??= Object.assign(document.createElement('canvas'), { width: 120, height: 168 }));
    drawDrivetrain(tmp, this.sim!.spec.driven, flowK, this.t);
    g.drawImage(tmp, 240, 30, 120, 168);
    ck.screenTex.needsUpdate = true;
  }

  private updateCamera(dt: number, s: CarSim): void {
    const cam = this.x!.kit.camera;
    const c = this.cam;
    const v = Math.abs(s.v);
    const vk = Math.min(1, v / 45);
    let pos: THREE.Vector3;
    let look: THREE.Vector3;
    if (this.view === 0) {
      const back = s.v < -0.5 ? Math.PI : 0;
      let dy = s.yaw + back - c.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      c.yaw += c.init ? dy * Math.min(1, dt * 3.2) : dy;
      const dist = this.dims.l * 1.18 + 1.6 + vk * 2.2;
      const hgt = 1.72 + this.dims.h * 0.45 - vk * 0.25;
      pos = new THREE.Vector3(s.x - Math.sin(c.yaw) * dist, s.y + hgt, s.z - Math.cos(c.yaw) * dist);
      pos.y = Math.max(pos.y, terrainH(pos.x, pos.z) + 0.7);
      look = new THREE.Vector3(s.x + Math.sin(c.yaw) * 3.5, s.y + 1.0, s.z + Math.cos(c.yaw) * 3.5);
      if (!c.init) {
        c.pos.copy(pos);
        c.look.copy(look);
      } else {
        c.pos.lerp(pos, 1 - Math.exp(-dt * 7));
        c.look.lerp(look, 1 - Math.exp(-dt * 12));
      }
    } else {
      const e = this.cockpit!.eye;
      pos = this.carRoot.localToWorld(this.tmp.copy(e));
      look = this.carRoot.localToWorld(this.tmp2.set(e.x, e.y - 0.55, e.z + 10));
      c.pos.copy(pos);
      c.look.copy(look);
    }
    c.init = true;
    // 흔들림(속도·풀밭·부딪힘)
    const grassy = s.surface === 'grass' || s.surface === 'rough';
    c.impulse *= Math.exp(-dt * 5);
    const amp = (this.view === 0 ? 1 : 0.5) * (0.004 + 0.022 * vk * vk + (grassy ? 0.035 * Math.min(1, v / 8) : 0) + (s.surface === 'curb' ? 0.02 : 0) + c.impulse);
    const t = this.t;
    const nx = Math.sin(t * 23.1) * 0.5 + Math.sin(t * 37.7 + 1.3) * 0.3 + Math.sin(t * 61.3 + 2.1) * 0.2;
    const ny = Math.sin(t * 19.7 + 0.4) * 0.5 + Math.sin(t * 43.1 + 2.2) * 0.3 + Math.sin(t * 71.9) * 0.2;
    cam.position.set(c.pos.x + nx * amp * Math.cos(c.yaw), c.pos.y + ny * amp, c.pos.z - nx * amp * Math.sin(c.yaw));
    cam.lookAt(c.look);
    // 폰(세로 화면): 박물관이 조작 칸 자리만큼 그림을 위로 비켜 올리므로(화면 높이의 20%) 그만큼 고개를 들어 차가 계기판 바로 위에 오게
    if (window.innerWidth <= 760) cam.rotateX(Math.atan(0.4 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) * (this.view === 0 ? 1 : 0.6));
    cam.updateMatrixWorld();
    if (this.view === 0) this.fadeOccluders(dt, s);
    // 속도감: 화각이 넓어진다
    const base = this.saved!.fov + (this.view === 0 ? 6 : 10);
    const want = base + (this.view === 0 ? 15 : 8) * Math.pow(vk, 1.2);
    c.fov += (want - c.fov) * Math.min(1, dt * 3);
    if (Math.abs(cam.fov - c.fov) > 0.01) {
      cam.fov = c.fov;
      cam.updateProjectionMatrix();
    }
  }

  /** 충전소 기둥이 3인칭 카메라와 차 사이에 오면 기둥들을 반투명하게 */
  private occl = 1;
  private fadeOccluders(dt: number, s: CarSim): void {
    const ts = this.ts;
    if (!ts) return;
    const cp = this.x!.kit.camera.position;
    const ax = cp.x;
    const az = cp.z;
    const bx = s.x - ax;
    const bz = s.z - az;
    const bl = bx * bx + bz * bz || 1;
    let hit = false;
    for (const [ox, oz, r] of ts.chargerSolids) {
      const t = THREE.MathUtils.clamp(((ox - ax) * bx + (oz - az) * bz) / bl, 0, 1);
      if (t <= 0 || t >= 1) continue;
      if (Math.hypot(ax + bx * t - ox, az + bz * t - oz) < r + 0.55) {
        hit = true;
        break;
      }
    }
    const want = hit ? 0.22 : 1;
    if (Math.abs(this.occl - want) < 0.005 && (want === 1 ? !ts.chargerMats[0]!.transparent : true)) return;
    this.occl += (want - this.occl) * Math.min(1, dt * 8);
    if (Math.abs(this.occl - want) < 0.01) this.occl = want;
    const solid = this.occl >= 0.999;
    for (const m of ts.chargerMats) {
      if (m.transparent !== !solid) {
        m.transparent = !solid;
        m.needsUpdate = true;
      }
      m.opacity = solid ? 1 : this.occl;
      m.depthWrite = solid;
    }
  }

  // ───────── 나가기 ─────────

  exit(): void {
    const x = this.x;
    window.removeEventListener('keydown', this.kd);
    window.removeEventListener('keyup', this.ku);
    window.removeEventListener('blur', this.blur);
    this.keys.clear();
    this.touch = { go: false, br: false, l: false, r: false };
    this.motor.stop();
    this.road.stop();
    this.squeal.stop();
    this.ap = false;
    this.eyesOpen = false;
    this.hud?.dispose();
    this.hud = null;
    if (x && this.saved) {
      const kit = x.kit;
      const sv = this.saved;
      kit.scene.fog = sv.fog;
      kit.scene.background = sv.bg;
      kit.scene.environment = sv.env;
      kit.scene.environmentIntensity = sv.envI;
      kit.renderer.toneMappingExposure = sv.exposure;
      kit.camera.fov = sv.fov;
      kit.camera.near = sv.near;
      kit.camera.far = sv.far;
      kit.camera.updateProjectionMatrix();
      kit.floors.forEach((f, i) => (f.strength = sv.floors[i] ?? f.strength));
      // 화면 크기에 맞춘 화각을 장면 관리자가 다시 정하게
      window.dispatchEvent(new Event('resize'));
    }
    this.saved = null;
    this.cable?.hide();
    this.cable = null;
    if (this.world) {
      this.world.removeFromParent();
      this.world.traverse((o) => {
        if (o instanceof Particles) o.dispose();
      });
      this.disposeObj(this.world);
      this.world = null;
    }
    this.envRT?.dispose();
    this.envRT = null;
    this.ts = null;
    this.occl = 1;
    this.sky = null;
    this.sun = null;
    this.model = null;
    this.cockpit = null;
    this.sim = null;
    this.skid = null;
    this.dust = null;
    this.smoke = null;
    this.wheels = [];
    this.frontPivots = [];
    this.rings = [];
    this.ringMeshes = [];
    this.missionBtns = [];
    this.apBtn = null;
    this.carNote = null;
    this.accelMeter = null;
    this.carSet = null;
    this.viewSet = null;
    const w = window as unknown as Record<string, unknown>;
    delete w.__muskDrive;
    this.x = null;
  }

  /** 관을 나갈 때(체험이 열려 있으면 Museum 이 먼저 exit 를 부른다) */
  dispose(): void {
    if (this.x) this.exit();
  }

  // ───────── 검증 훅(촬영 스크립트용) ─────────

  private installHook(): void {
    const self = this;
    (window as unknown as Record<string, unknown>).__muskDrive = {
      state() {
        const s = self.sim;
        if (!s) return null;
        return {
          car: self.carId,
          x: +s.x.toFixed(2),
          z: +s.z.toFixed(2),
          y: +s.y.toFixed(2),
          yaw: +s.yaw.toFixed(3),
          kmh: +(s.v * 3.6).toFixed(1),
          gear: s.gear,
          pct: +s.pct.toFixed(3),
          powerKW: +s.powerKW.toFixed(1),
          surface: s.surface,
          d: +s.near.d.toFixed(2),
          s: +s.near.s.toFixed(1),
          mission: self.mission,
          phase: self.ms.phase,
          result: self.ms.result?.lines[0] ?? null,
          m1gap: +self.m1gap.toFixed(1),
          ap: self.ap,
          eyesOpen: self.eyesOpen,
          charging: s.charging,
          view: self.view,
          trackLen: +self.track.length.toFixed(1)
        };
      },
      mission(n: number) {
        self.startMission(n);
      },
      car(id: DriveCarId) {
        self.selectCar(id);
      },
      view(v: 0 | 1) {
        self.setView(v);
      },
      ap() {
        self.toggleAP();
      },
      eyes() {
        self.confirmEyes();
      },
      place(where: 'start' | 'gate' | 'stop' | 'crest' | 'hillEnd' | number, off = LANE, kmh = 0) {
        const s = self.sim;
        if (!s) return;
        const m = self.track.marks;
        const i = typeof where === 'number' ? where : m[where];
        s.place(self.track, i, off, kmh / 3.6);
        self.cam.init = false;
      },
      pad() {
        const s = self.sim;
        if (!s) return;
        const p = self.track.marks.posts[2]!;
        // 뒤로 대어 충전구(뒤 왼쪽)가 기둥 앞에 오게
        s.x = p.x + self.dims.w / 2 - 0.3;
        s.z = p.z - self.dims.l / 2 - 0.5;
        s.yaw = Math.PI;
        s.v = 0;
        s.near = self.track.nearestGlobal(s.x, s.z);
        s.y = terrainH(s.x, s.z) + 0.04;
        self.cam.init = false;
      }
    };
  }
}
