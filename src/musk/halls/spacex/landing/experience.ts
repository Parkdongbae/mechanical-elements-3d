// 귀환·착륙 체험(전용 장면). 임무 3가지 × 난이도 3가지, 자동 착륙 보기, 실패 원인, 기록.
// 물리는 sim.ts(2차원: 옆 x · 높이 y · 기울기), 그림은 3D(로켓은 z = 0 평면에서 움직인다).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../types';
import type { HallKit } from '../../../kit/hallkit';
import { Drone, sfx } from '../../../kit/audio';
import { Particles, glowSprite } from '../../../kit/fx';
import { backdropTexture, type BackdropName } from '../../../kit/env';
import { css } from '../../../kit/text';
import { LANDING_TEXT as T } from './data';
import {
  MISSIONS, autopilot, engineMult, guideSpeed, heightToGo, initState, newAutopilot, predictX, step, flipHeight, FLIP_SOON,
  type Autopilot, type FailReason, type Input, type Level, type MissionId, type Result, type State
} from './sim';
import { buildBooster, buildDroneShip, buildFalcon, buildShip, buildTower, type BoosterRig, type FalconRig, type RocketRig, type ShipRig, type TowerRig } from './models';
import { dayWorld, oceanWorld, type WorldSet } from './world';
import { LandingHud } from './hud';

type Mode = 'menu' | 'intro' | 'fly' | 'result';
type PilotKind = 'auto' | 'none' | 'full' | null;

const REC_KEY = 'musk-landing-v1';
/** 우주선이 선 자세(착륙 연소·포획)의 플랩 접힘: 많이 접으면 옆에서 볼 때 네 장이 한쪽에 몰려 보여 조금만 접는다 */
const UPRIGHT_FOLD = 0.4;
interface Rec {
  tries: number;
  wins: number;
  best?: { fuel: number; dx: number; v: number };
}

declare global {
  interface Window {
    /** 착륙 체험 검증 훅(체험이 열려 있을 때만) */
    __landing?: {
      state(): unknown;
      start(m: MissionId, lv: Level, auto?: boolean): void;
      skip(): void;
      pilot(k: PilotKind): void;
      speed(k: number): void;
      menu(): void;
      view(yaw: number, pitch: number, zoom: number): void;
    };
  }
}

const clamp = THREE.MathUtils.clamp;
const smooth = (k: number): number => {
  const c = clamp(k, 0, 1);
  return c * c * (3 - 2 * c);
};
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function loadRecs(): Record<string, Rec> {
  try {
    return JSON.parse(localStorage.getItem(REC_KEY) || '{}') as Record<string, Rec>;
  } catch {
    return {};
  }
}
function saveRecs(r: Record<string, Rec>): void {
  try {
    localStorage.setItem(REC_KEY, JSON.stringify(r));
  } catch {
    void 0;
  }
}

/** 부서진 조각 하나 */
interface Debris {
  m: THREE.Mesh;
  v: THREE.Vector3;
  w: THREE.Vector3;
  floor: number;
  sink: boolean;
}

export class LandingExperience implements Experience {
  private x: ExperienceCtx | null = null;
  private world: THREE.Group | null = null;
  private ocean!: WorldSet;
  private day!: WorldSet;
  private active!: WorldSet;
  private falcon!: FalconRig;
  private booster!: BoosterRig;
  private ship!: ShipRig;
  private tower!: TowerRig;
  private droneShip!: THREE.Group;
  private exhaust!: Particles;
  private dust!: Particles;
  private spray!: Particles;
  private fire!: Particles;
  private smoke!: Particles;
  private coldGas!: Particles;
  private plasma!: Particles;
  private flashLight!: THREE.PointLight;
  private fireball!: Particles;
  private fireGlow!: THREE.Sprite;
  private fireT = 99;
  private fireSize = 1;
  private column!: THREE.Mesh;
  private predict!: THREE.Sprite;
  private debris: Debris[] = [];
  private envMaps = new Map<BackdropName, THREE.Texture>();
  private pmrem: THREE.PMREMGenerator | null = null;

  private hud: LandingHud | null = null;
  private mode: Mode = 'menu';
  private mission: MissionId = 'falcon';
  private level: Level = 0;
  private auto = false;
  private pilotKind: PilotKind = null;
  private s: State = initState(MISSIONS.falcon, 0);
  private ap: Autopilot = newAutopilot();
  private introT = 0;
  private resultT = 0;
  private bellyT = 0;
  private result: Result | null = null;
  private resultShown = false;
  private timeScale = 1;
  private keys = { left: false, right: false, thrust: false };
  private lastInput: Input = { tilt: 0, thrust: 0 };
  private catchSlide = 0;
  private armOpen = 1;

  // 카메라
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInit = false;
  private yawOff = 0;
  private pitchOff = 0;
  private zoom = 1;
  private shake = 0;
  private orbitT = 0;
  private drag: { id: number; x: number; y: number } | null = null;

  // 소리
  private engineSnd = new Drone('sawtooth', 0.8);
  private windSnd = new Drone('triangle', 1.0);
  private boomSnd = new Drone('sine', 1.0);
  private boomT = 0;

  // 되돌릴 장면 값
  private saved: {
    bg: THREE.Scene['background'];
    fog: THREE.Scene['fog'];
    env: THREE.Texture | null;
    envI: number;
    envRot: THREE.Euler;
    exposure: number;
    near: number;
    far: number;
    floors: number[];
    shadow: boolean;
  } | null = null;

  private panelTimer = 0;
  private stepIdx = -1;

  constructor(private kit: HallKit) {}

  // ───────── 장면 만들기(처음 한 번) ─────────

  private build(): THREE.Group {
    const w = new THREE.Group();
    w.name = 'landing-world';
    this.ocean = oceanWorld();
    this.day = dayWorld();
    w.add(this.ocean.group, this.day.group);
    this.droneShip = buildDroneShip();
    this.ocean.group.add(this.droneShip);
    this.tower = buildTower(MISSIONS.booster.armY);
    this.day.group.add(this.tower.group);
    this.falcon = buildFalcon();
    this.booster = buildBooster();
    this.ship = buildShip();
    w.add(this.falcon.holder, this.booster.holder, this.ship.holder);
    // 연기·먼지·불
    this.exhaust = new Particles({ kind: 'smoke', count: 320, rate: 110, life: [1.0, 2.6], size: [2.5, 16], velocity: [0, -38, 0], spread: 5, gravity: 1.5, drag: 1.4, radius: 0.6, opacity: 0.32, color: 0xd6d0c8 });
    this.dust = new Particles({ kind: 'smoke', count: 360, rate: 160, life: [1.4, 3.4], size: [3, 20], velocity: [0, 3, 0], spread: 24, gravity: 0.8, drag: 1.0, radius: 3, opacity: 0.4, color: 0xc8bfb2 });
    this.spray = new Particles({ kind: 'smoke', count: 300, rate: 150, life: [1.0, 2.6], size: [2, 14], velocity: [0, 9, 0], spread: 16, gravity: -4, drag: 0.8, radius: 4, opacity: 0.55, color: 0xf4f6f8 });
    this.fire = new Particles({ kind: 'glow', count: 260, rate: 110, life: [0.5, 1.8], size: [4, 16], velocity: [0, 9, 0], spread: 16, gravity: 2.5, drag: 1.6, radius: 3, opacity: 0.9, color: 0xff7a2a });
    this.smoke = new Particles({ kind: 'smoke', count: 260, rate: 45, life: [3, 8], size: [8, 36], velocity: [0, 7, 0], spread: 7, gravity: 1.4, drag: 0.5, radius: 4, opacity: 0.55, color: 0x2e2a28 });
    this.coldGas = new Particles({ kind: 'smoke', count: 90, rate: 70, life: [0.3, 0.9], size: [0.6, 4], velocity: [9, 0, 0], spread: 2.5, gravity: 0, drag: 2.5, radius: 0.3, opacity: 0.7, color: 0xffffff });
    this.plasma = new Particles({ kind: 'smoke', count: 260, rate: 140, life: [0.4, 1.2], size: [6, 22], velocity: [0, 45, 0], spread: 8, gravity: 0, drag: 0.6, radius: 22, opacity: 0.45, color: 0xff8a5a });
    this.exhaust.emitting = this.dust.emitting = this.spray.emitting = this.coldGas.emitting = this.plasma.emitting = false;
    this.fire.emitting = this.smoke.emitting = false;
    w.add(this.exhaust, this.dust, this.spray, this.fire, this.smoke, this.coldGas, this.plasma);
    this.flashLight = new THREE.PointLight(0xff8a3a, 0, 400, 1.6);
    w.add(this.flashLight);
    // 폭발 불덩이(가산 구 + 빛 번짐) — 커지며 사라진다
    // 불덩이: 밝은 배경에서도 보이게 보통 혼합(주황 덩어리) + 가산 빛 번짐
    this.fireball = new Particles({ kind: 'smoke', count: 200, rate: 0, life: [0.35, 1.3], size: [7, 26], velocity: [0, 14, 0], spread: 22, gravity: 3, drag: 2.2, radius: 4, opacity: 0.95, color: 0xff6418 });
    this.fireball.emitting = false;
    this.fireGlow = glowSprite(0xff7a2a, 1, 0);
    this.fireGlow.visible = false;
    w.add(this.fireball, this.fireGlow);
    // 목표 빛기둥(높이 있을 때 어디로 가야 하는지)
    this.column = new THREE.Mesh(
      new THREE.CylinderGeometry(6, 6, 1, 32, 1, true),
      new THREE.MeshBasicMaterial({ color: this.kit.color, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
    );
    this.column.renderOrder = 7;
    w.add(this.column);
    this.predict = glowSprite(0xffe08a, 14, 0.9);
    w.add(this.predict);
    for (const r of [this.falcon, this.booster, this.ship]) r.holder.visible = false;
    return w;
  }

  // ───────── 체험 들어가기·나가기 ─────────

  enter(x: ExperienceCtx): void {
    this.x = x;
    if (!this.world) this.world = this.build();
    const w = this.world;
    // isolate 가 지금 보이는 상태를 기억했다가 나갈 때 되돌리므로, 먼저 숨긴 채로 넘긴다
    w.visible = false;
    x.isolate(w);
    w.visible = true;
    const sm = this.kit;
    const scene = sm.scene;
    const cam = sm.camera;
    const rnd = sm.renderer;
    this.saved = {
      bg: scene.background,
      fog: scene.fog,
      env: scene.environment,
      envI: scene.environmentIntensity,
      envRot: scene.environmentRotation.clone(),
      exposure: rnd.toneMappingExposure,
      near: cam.near,
      far: cam.far,
      floors: sm.floors.map((f) => f.strength),
      shadow: rnd.shadowMap.enabled
    };
    for (const f of sm.floors) f.strength = 0;
    rnd.shadowMap.enabled = true;
    cam.near = 0.5;
    cam.far = 40000;
    cam.updateProjectionMatrix();
    this.hud = new LandingHud(x.layer, css(this.kit.color));
    window.addEventListener('keydown', this.onKey, true);
    window.addEventListener('keyup', this.onKeyUp, true);
    window.addEventListener('blur', this.onBlur);
    const cv = rnd.domElement;
    cv.addEventListener('pointerdown', this.onPD);
    window.addEventListener('pointermove', this.onPM);
    window.addEventListener('pointerup', this.onPU);
    cv.addEventListener('wheel', this.onWheel, { passive: true });
    this.installHook();
    this.camInit = false;
    this.toMenu();
  }

  exit(): void {
    const sv = this.saved;
    const sm = this.kit;
    if (sv) {
      sm.scene.background = sv.bg;
      sm.scene.fog = sv.fog;
      sm.scene.environment = sv.env;
      sm.scene.environmentIntensity = sv.envI;
      sm.scene.environmentRotation.copy(sv.envRot);
      sm.renderer.toneMappingExposure = sv.exposure;
      sm.renderer.shadowMap.enabled = sv.shadow;
      sm.camera.near = sv.near;
      sm.camera.far = sv.far;
      sm.camera.updateProjectionMatrix();
      sm.floors.forEach((f, i) => (f.strength = sv.floors[i] ?? f.strength));
    }
    this.saved = null;
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('keyup', this.onKeyUp, true);
    window.removeEventListener('blur', this.onBlur);
    const cv = sm.renderer.domElement;
    cv.removeEventListener('pointerdown', this.onPD);
    window.removeEventListener('pointermove', this.onPM);
    window.removeEventListener('pointerup', this.onPU);
    cv.removeEventListener('wheel', this.onWheel);
    this.engineSnd.stop();
    this.windSnd.stop();
    this.boomSnd.stop();
    this.hud?.dispose();
    this.hud = null;
    if (window.__landing) delete window.__landing;
    this.keys = { left: false, right: false, thrust: false };
    this.pilotKind = null;
    this.timeScale = 1;
    if (this.world) this.world.visible = false;
    for (const d of this.debris) d.m.removeFromParent();
    this.debris = [];
    this.x = null;
  }

  /** 관을 나갈 때(관 dispose) — 환경 지도 렌더 타깃은 kit 밖이라 직접 버린다 */
  dispose(): void {
    for (const t of this.envMaps.values()) t.dispose();
    this.envMaps.clear();
    this.pmrem?.dispose();
    this.pmrem = null;
    this.engineSnd.stop();
    this.windSnd.stop();
    this.boomSnd.stop();
  }

  // ───────── 입력 ─────────

  private onKey = (e: KeyboardEvent): void => {
    const c = e.code;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    let hit = true;
    if (c === 'ArrowLeft' || c === 'KeyA') this.keys.left = true;
    else if (c === 'ArrowRight' || c === 'KeyD') this.keys.right = true;
    else if (c === 'ArrowUp' || c === 'KeyW' || c === 'Space') this.keys.thrust = true;
    else hit = false;
    if (hit && (this.mode === 'fly' || this.mode === 'intro')) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  private onKeyUp = (e: KeyboardEvent): void => {
    const c = e.code;
    if (c === 'ArrowLeft' || c === 'KeyA') this.keys.left = false;
    else if (c === 'ArrowRight' || c === 'KeyD') this.keys.right = false;
    else if (c === 'ArrowUp' || c === 'KeyW' || c === 'Space') this.keys.thrust = false;
  };
  private onBlur = (): void => {
    this.keys = { left: false, right: false, thrust: false };
    this.hud?.releaseAll();
  };
  private onPD = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  private onPM = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const h = Math.max(320, window.innerHeight);
    this.yawOff = clamp(this.yawOff - ((e.clientX - d.x) / h) * 2.4, -0.7, 0.7);
    this.pitchOff = clamp(this.pitchOff + ((e.clientY - d.y) / h) * 1.6, -0.15, 0.7);
    d.x = e.clientX;
    d.y = e.clientY;
  };
  private onPU = (e: PointerEvent): void => {
    if (this.drag?.id === e.pointerId) this.drag = null;
  };
  private onWheel = (e: WheelEvent): void => {
    this.zoom = clamp(this.zoom * (1 + Math.sign(e.deltaY) * 0.1), 0.55, 1.8);
  };

  private readInput(): Input {
    const m = MISSIONS[this.mission];
    if (this.auto || this.pilotKind === 'auto') return autopilot(m, this.s, this.level, this.ap);
    if (this.pilotKind === 'none') return { tilt: 0, thrust: 0 };
    if (this.pilotKind === 'full') return { tilt: 0, thrust: 1 };
    const h = this.hud;
    const l = this.keys.left || !!h?.left;
    const r = this.keys.right || !!h?.right;
    return { tilt: (r ? 1 : 0) - (l ? 1 : 0), thrust: this.keys.thrust || h?.thrust ? 1 : 0 };
  }

  // ───────── 환경(바다/낮) ─────────

  private useWorld(m: MissionId): void {
    const w = m === 'falcon' ? this.ocean : this.day;
    this.active = w;
    this.ocean.group.visible = w === this.ocean;
    this.day.group.visible = w === this.day;
    const sc = this.kit.scene;
    sc.background = new THREE.Color(w.bg);
    sc.fog = new THREE.Fog(w.bg, w.fogNear, w.fogFar);
    sc.environmentIntensity = 0.9;
    this.kit.renderer.toneMappingExposure = w.exposure;
    this.applyEnv();
  }

  /** 배경 그림으로 반사 환경을 만든다(그림을 다 받은 뒤 한 번) */
  private applyEnv(): void {
    const name: BackdropName = this.mission === 'falcon' ? 'ocean' : 'day';
    let env = this.envMaps.get(name);
    if (!env) {
      const tex = backdropTexture(name);
      const img = tex.image as HTMLImageElement | undefined;
      if (img && img.complete && img.naturalWidth > 0) {
        this.pmrem ??= new THREE.PMREMGenerator(this.kit.renderer);
        env = this.pmrem.fromEquirectangular(tex).texture;
        this.envMaps.set(name, env);
      }
    }
    this.kit.scene.environment = env ?? null;
    this.kit.scene.environmentRotation.set(0, name === 'ocean' ? 2.12 - Math.PI / 2 : -Math.PI / 2, 0);
  }

  // ───────── 화면 단계 ─────────

  private rig(): RocketRig {
    return this.mission === 'falcon' ? this.falcon : this.mission === 'booster' ? this.booster : this.ship;
  }

  private resetVisuals(): void {
    for (const r of [this.falcon, this.booster, this.ship]) {
      r.holder.visible = false;
      for (const f of r.flames) f.throttle = 0;
      r.heat.uniforms.uHeat!.value = 0;
      r.flames.forEach((f) => f.scale.setScalar(1));
    }
    this.falcon.upper.visible = false;
    if (this.falcon.upper.parent !== this.falcon.model) this.falcon.model.add(this.falcon.upper);
    this.falcon.upper.position.set(0, 47, 0);
    this.falcon.upper.rotation.set(0, 0, 0);
    this.falcon.upperFlame.throttle = 0;
    this.booster.bigFlame.throttle = 0;
    this.falcon.setLegs(0);
    this.falcon.setFins(0, 0);
    this.ship.setFlaps(0.2, 0.2, 0);
    this.ship.model.position.set(0, -this.ship.cm, 0);
    this.tower.setArms(1);
    this.armOpen = 1;
    this.catchSlide = 0;
    for (const p of [this.exhaust, this.dust, this.spray, this.coldGas, this.plasma]) p.emitting = false;
    this.ocean.foam?.(0, 0, 1, 0);
    for (const d of this.debris) d.m.removeFromParent();
    this.debris = [];
    this.flashLight.intensity = 0;
    this.fireT = 99;
    this.predict.visible = false;
    this.column.visible = false;
    this.hud?.message('', null);
    this.hud?.arrow(null);
  }

  /** 기다리는 장면: 고른 임무의 로켓이 제자리에 서 있다 */
  private toMenu(): void {
    this.mode = 'menu';
    this.auto = false;
    this.pilotKind = null;
    this.resetVisuals();
    this.useWorld(this.mission);
    this.hud?.show(false);
    this.hud?.setAuto(false);
    this.engineSnd.stop();
    const r = this.rig();
    r.holder.visible = true;
    if (this.mission === 'falcon') {
      this.falcon.setLegs(1);
      this.falcon.setFins(1, 0);
      r.pose(0, 0, 0);
    } else if (this.mission === 'booster') {
      this.tower.setArms(0);
      this.armOpen = 0;
      r.pose(0, MISSIONS.booster.targetY, 0);
    } else {
      this.tower.setArms(0);
      this.armOpen = 0;
      this.ship.setFlaps(UPRIGHT_FOLD, UPRIGHT_FOLD, 0);
      r.pose(0, MISSIONS.ship.targetY, 0);
    }
    this.orbitT = 0;
    this.menuPanel();
  }

  private start(auto: boolean): void {
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.auto = auto;
    this.resetVisuals();
    this.useWorld(this.mission);
    const m = MISSIONS[this.mission];
    this.s = initState(m, this.level);
    this.ap = newAutopilot();
    this.result = null;
    this.resultShown = false;
    this.mode = 'intro';
    this.introT = 0;
    this.bellyT = 0;
    this.stepIdx = -1;
    this.keys = { left: false, right: false, thrust: false };
    this.hud?.releaseAll();
    this.hud?.show(false);
    this.hud?.setIntro(true);
    this.hud?.setAuto(auto);
    this.rig().holder.visible = true;
    if (this.mission === 'booster') this.ship.holder.visible = true;
    this.attachExhaust();
    this.introPanel();
    this.camInit = false;
  }

  /** 엔진 연기 뿜개를 지금 로켓의 엔진 끝에 붙인다 */
  private attachExhaust(): void {
    this.exhaust.removeFromParent();
    this.rig().model.add(this.exhaust);
    this.exhaust.position.set(0, this.mission === 'falcon' ? 1.2 : 0.3, 0);
  }

  private beginFly(): void {
    const m = MISSIONS[this.mission];
    this.mode = 'fly';
    this.s = initState(m, this.level);
    this.ap = newAutopilot();
    this.falcon.upper.visible = false;
    this.falcon.upperFlame.throttle = 0;
    this.booster.bigFlame.throttle = 0;
    this.ship.holder.visible = this.mission === 'ship';
    for (const f of this.ship.flames) f.throttle = 0;
    this.ship.model.position.set(0, -this.ship.cm, 0);
    if (this.mission === 'falcon') this.falcon.setFins(1, 0);
    this.hud?.show(true);
    this.hud?.setIntro(false);
    this.hud?.setDone(false);
    this.hud?.setShipMode(this.mission === 'ship');
    this.flyPanel();
    this.camInit = false;
    this.attachExhaust();
  }

  // ───────── 조작 칸(오른쪽) ─────────

  private recKey(): string {
    return `${this.mission}-${this.level}`;
  }

  private menuPanel(): void {
    const x = this.x;
    if (!x) return;
    const p = x.panel;
    p.el.classList.remove('ld-compact');
    p.clear();
    p.text(T.intro);
    p.text([T.pickMission], 'mk-exp-note');
    const ids: MissionId[] = ['falcon', 'booster', 'ship'];
    p.choices(
      ids.map((id) => T.missions[id].name),
      (i) => {
        this.mission = ids[i]!;
        sfx('blip');
        this.toMenu();
      },
      ids.indexOf(this.mission)
    );
    const md = T.missions[this.mission];
    const card = p.card();
    const [kk, ks] = md.kicker.split(' · ');
    card.set(kk ?? '', md.short, ks ?? '');
    p.text(md.desc, 'mk-exp-small');
    p.text([T.pickLevel], 'mk-exp-note');
    const note = p.text([T.levelNotes[this.level] ?? ''], 'mk-exp-small');
    p.choices([...T.levels], (i) => {
      this.level = i as Level;
      sfx('blip');
      note.innerHTML = `<p>${esc(T.levelNotes[this.level] ?? '')}</p>`;
      rec.innerHTML = this.recordHtml();
    }, this.level);
    p.button(T.start, () => this.start(false), true);
    p.button(T.auto, () => this.start(true));
    const rec = p.text([''], 'mk-exp-small');
    rec.innerHTML = this.recordHtml();
    p.text([T.computer, T.simple], 'mk-exp-small');
  }

  private recordHtml(): string {
    const r = loadRecs()[this.recKey()];
    const R = T.result;
    if (!r || !r.best) return `<p>${esc(R.best)} · ${esc(T.levels[this.level])}: ${esc(R.none)}</p>${r ? `<p>${esc(R.tries(r.tries, r.wins))}</p>` : ''}`;
    return `<p>${esc(R.best)} · ${esc(T.levels[this.level])}: ${esc(R.fuel)} ${Math.round(r.best.fuel * 100)}% · ${esc(R.err)} ${r.best.dx.toFixed(1)} m</p><p>${esc(R.tries(r.tries, r.wins))}</p>`;
  }

  private introPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.remove('ld-compact');
    p.clear();
    const md = T.missions[this.mission];
    const card = p.card();
    const [kk, ks] = md.kicker.split(' · ');
    card.set(kk ?? '', md.name, ks ?? '');
    if (this.auto) p.text([T.autoNote], 'mk-exp-small');
    p.button(T.skip, () => this.beginFly(), true);
    p.button(T.menu, () => this.toMenu());
  }

  private flyPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.add('ld-compact');
    p.clear();
    const md = T.missions[this.mission];
    const card = p.card();
    const [kk, ks] = md.kicker.split(' · ');
    card.set(kk ?? '', md.name, `${ks ?? ''} · ${T.levels[this.level]}`);
    p.text([this.auto ? T.autoNote : this.mission === 'ship' ? T.keysShip : T.keys], 'mk-exp-small');
    const row = document.createElement('div');
    row.className = 'mk-exp-row';
    p.body.appendChild(row);
    const b1 = p.button(T.again, () => this.start(this.auto));
    const b2 = p.button(T.menu, () => this.toMenu());
    row.append(b1, b2);
  }

  private resultPanel(r: Result): void {
    const p = this.x?.panel;
    if (!p) return;
    p.el.classList.remove('ld-compact');
    p.clear();
    const md = T.missions[this.mission];
    const R = T.result;
    const card = p.card();
    if (r.ok) card.set(this.mission === 'falcon' ? R.okLand : R.okCatch, md.name, md.okNote);
    else {
      const [t1, t2] = R.reasons[r.reason as FailReason];
      card.set(R.fail, `${R.why}: ${t1}`, t2);
    }
    p.text(
      [
        `${R.speed} ${r.v.toFixed(1)} m/s · ${R.tilt} ${r.tilt.toFixed(0)}°`,
        `${R.err} ${r.dx.toFixed(1)} m · ${R.fuel} ${Math.round(r.fuel * 100)}%`
      ],
      'mk-exp-small'
    );
    if (r.ok && !this.auto && this.isNewBest) p.text([R.newBest], 'mk-exp-note');
    const rec = p.text([''], 'mk-exp-small');
    rec.innerHTML = this.recordHtml();
    p.button(T.again, () => this.start(false), true);
    p.button(T.auto, () => this.start(true));
    p.button(T.menu, () => this.toMenu());
    if (this.auto) p.text([T.computer], 'mk-exp-small');
  }

  private isNewBest = false;

  private record(r: Result): void {
    this.isNewBest = false;
    if (this.auto || this.pilotKind) return;
    const all = loadRecs();
    const k = this.recKey();
    const rec: Rec = all[k] ?? { tries: 0, wins: 0 };
    rec.tries++;
    if (r.ok) {
      rec.wins++;
      if (!rec.best || r.fuel > rec.best.fuel + 1e-3 || (Math.abs(r.fuel - rec.best.fuel) < 1e-3 && r.dx < rec.best.dx)) {
        rec.best = { fuel: +r.fuel.toFixed(3), dx: +r.dx.toFixed(2), v: +r.v.toFixed(2) };
        this.isNewBest = true;
      }
    }
    all[k] = rec;
    saveRecs(all);
  }

  // ───────── 매 프레임 ─────────

  update(rawDt: number, t: number): void {
    if (!this.x || !this.world) return;
    const dt = Math.min(0.05, rawDt) * this.timeScale;
    if (!this.kit.scene.environment) this.applyEnv();
    if (this.mode === 'intro') this.updateIntro(dt, t);
    else if (this.mode === 'fly') this.updateFly(dt);
    else if (this.mode === 'result') this.updateResult(dt);
    else this.updateMenu(dt);
    this.updateFx(dt, t);
    this.updateCamera(rawDt);
    // 화면 밖 목표 화살표는 카메라를 옮긴 뒤에 계산한다(관의 카메라 장치가 먼저 카메라를 움직이므로)
    if (this.mode === 'fly') {
      const mm = MISSIONS[this.mission];
      this.targetArrow(new THREE.Vector3(0, mm.pinOffset > 0 ? mm.armY : 0, 0));
    }
    this.active.update(this.kit.camera.position, t);
    // 그림자 상자가 로켓을 따라가게
    const c = this.rig().holder.position;
    const sun = this.active.sun;
    sun.target.position.set(c.x, Math.max(0, c.y - 20), 0);
    sun.position.copy(sun.target.position).addScaledVector(this.active.sunDir, 300);
    if (this.hud) {
      this.panelTimer -= rawDt;
      if (this.panelTimer <= 0 && this.x) {
        this.panelTimer = 0.5;
        this.hud.setPanelHeight(this.x.panel.el.offsetHeight);
      }
    }
  }

  private updateMenu(dt: number): void {
    this.orbitT += dt;
    const r = this.rig();
    r.update(dt, this.orbitT);
  }

  // ── 소개 장면(①②… 단계, 키 입력 없음) ──
  private updateIntro(dt: number, _t: number): void {
    this.introT += dt;
    this.introSmoke();
    const k = this.introT;
    const m = MISSIONS[this.mission];
    const s0 = initState(m, this.level);
    const md = T.missions[this.mission];
    if (this.mission === 'falcon') {
      const f = this.falcon;
      const bx = s0.x - 260;
      const by = s0.y + 1700;
      const x = bx + 30 * k;
      const y = by + (k < 2.6 ? 70 * k + 12 * k * k : 70 * 2.6 + 12 * 6.76 + 120 * (k - 2.6) - 9 * (k - 2.6) * (k - 2.6));
      let th = 0.18;
      f.upper.visible = k < 7;
      // ① 상승: 엔진 9기
      const asc = k < 2.6 ? 1 : 0;
      for (const fl of f.flames) {
        fl.throttle = asc;
        fl.scale.setScalar(1.9);
      }
      // ② 단 분리: 2단이 떨어져 나가(장면에 따로) 2단 엔진 점화
      if (k >= 2.9) {
        if (f.upper.parent !== this.world) this.world!.attach(f.upper);
        const sp = 40 + 30 * (k - 2.9);
        f.upper.position.x += Math.sin(0.18) * sp * dt;
        f.upper.position.y += Math.cos(0.18) * (sp + 150) * dt;
        f.upperFlame.throttle = k > 3.4 ? 1 : 0;
        f.upperFlame.scale.setScalar(1.6);
      } else f.upperFlame.throttle = 0;
      f.upperFlame.update(dt, this.introT);
      // ③ 뒤집기(질소 분사)
      if (k >= 3.8) th = 0.18 + (-Math.PI / 2 - 0.18) * smooth((k - 3.8) / 2.2);
      this.coldGas.emitting = k > 3.8 && k < 6;
      this.coldGas.rate = 1;
      // ④ 되돌아가기 연소(3기)
      const boost = k > 6.1 && k < 7.6 ? 1 : 0;
      if (boost) for (const i of f.engineSets.entry) f.flames[i]!.throttle = 1;
      if (k > 6.1) f.flames.forEach((fl) => fl.scale.setScalar(1.4));
      // ⑤ 엔진을 아래로 돌리며 그리드 핀 펼침
      if (k >= 7.6) th = -Math.PI / 2 + (Math.PI / 2) * smooth((k - 7.6) / 1.4);
      f.setFins(smooth((k - 7.8) / 1.0), Math.sin(k * 3) * 0.3 * smooth((k - 8.4) / 0.5));
      f.pose(x, y, th);
      f.update(dt, this.introT);
      this.coldGasAt(f, th);
      const st = k < 2.6 ? 0 : k < 3.8 ? 1 : k < 6.1 ? 2 : k < 7.6 ? 3 : 4;
      this.setStep(md.steps[st]!, st);
      if (k > 9.4) this.endIntro();
    } else if (this.mission === 'booster') {
      const b = this.booster;
      const sh = this.ship;
      const bx = s0.x + 240;
      const by = s0.y + 1500;
      const y = by + (k < 2.4 ? 60 * k + 10 * k * k : 60 * 2.4 + 57.6 + 100 * (k - 2.4) - 8 * (k - 2.4) * (k - 2.4));
      const x = bx - 20 * k;
      let th = -0.12;
      b.bigFlame.throttle = k < 2.4 ? 1 : 0;
      b.bigFlame.scale.setScalar(1.3);
      // ② 핫 스테이징: 부스터 엔진을 줄이고 우주선 엔진 점화, 우주선이 떨어져 나감
      const hot = k >= 2.4 && k < 3.4;
      b.flames.forEach((fl, i) => (fl.throttle = hot && i < 3 ? 0.6 : 0));
      sh.holder.visible = k < 6;
      const sep = k > 2.9 ? (k - 2.9) * 6 + 14 * (k - 2.9) * (k - 2.9) : 0;
      sh.flames.forEach((fl) => {
        fl.throttle = k > 2.5 ? 1 : 0;
        fl.scale.setScalar(1.5);
      });
      // ③ 뒤집어 돌아오기 + 되돌아가기 연소
      if (k >= 3.4) th = -0.12 + (Math.PI / 2 + 0.12) * smooth((k - 3.4) / 2.0);
      const boost = k > 5.4 && k < 6.8;
      if (boost) b.flames.forEach((fl) => (fl.throttle = 1));
      if (k >= 6.8) th = Math.PI / 2 - (Math.PI / 2) * smooth((k - 6.8) / 1.4);
      b.setFins(Math.sin(k * 2.5) * smooth((k - 6.8) / 0.6));
      b.pose(x, y, th);
      // 우주선은 부스터 꼭대기에서 축을 따라 위로(분리 전에는 같은 기울기, 분리 뒤에는 따로)
      const ax = Math.sin(-0.12);
      const ay = Math.cos(-0.12);
      const along = 71 + sep + sh.cm - b.cm;
      sh.holder.position.set(x + ax * along, y + b.cm + ay * along, 0);
      sh.holder.rotation.set(0, 0, 0.12);
      b.update(dt, this.introT);
      sh.update(dt, this.introT);
      const st = k < 2.4 ? 0 : k < 3.4 ? 1 : k < 6.8 ? 2 : 3;
      this.setStep(md.steps[st]!, st);
      if (k > 8.4) this.endIntro();
    } else {
      // 우주선: 재진입(달아오름) → 벨리 플롭으로 이어서 바로 조종(장면 끊김 없음)
      const sh = this.ship;
      const D = 5.5;
      const back = D - k;
      const x = s0.x - s0.vx * back * 1.6;
      const y = s0.y - s0.vy * back * 2.2;
      sh.pose(x, y, Math.PI / 2 + Math.sin(k * 1.7) * 0.03);
      sh.heat.uniforms.uHeat!.value = 1 - 0.55 * smooth(k / D);
      sh.setFlaps(0.15 + Math.sin(k * 2.1) * 0.08, 0.15 - Math.sin(k * 2.1) * 0.08, 0);
      sh.update(dt, this.introT);
      this.plasma.emitting = true;
      this.plasma.rate = 1 - 0.5 * smooth(k / D);
      this.plasma.position.set(x, y + sh.cm - 5, 0);
      const st = k < 3 ? 0 : 1;
      this.setStep(md.steps[st]!, st);
      if (k > D) {
        this.mode = 'fly';
        this.beginFly();
        this.plasma.emitting = false;
      }
    }
  }

  private introSmoke(): void {
    const r = this.rig();
    const on = r.flames.some((f) => f.throttle > 0.1) || (this.mission === 'booster' && this.booster.bigFlame.throttle > 0.1);
    this.exhaust.emitting = on;
    this.exhaust.rate = this.mission === 'booster' && this.booster.bigFlame.throttle > 0.1 ? 2.5 : 1.4;
  }

  private endIntro(): void {
    this.coldGas.emitting = false;
    // 소개 → 조종: 흰 번쩍임 대신 짙은 남색으로 잠깐 어두워졌다 밝아지는 장면 넘김(눈부심·끊김 줄이기)
    this.hud?.flash(0.92, 0.9, '#05080f');
    sfx('whoosh');
    this.beginFly();
  }

  /** 질소 분사기 위치(꼭대기 옆)로 옮기고 몸통 옆으로 뿜게 */
  private coldGasAt(f: FalconRig, th: number): void {
    const top = f.thrusterY - f.cm;
    const hx = f.holder.position.x + Math.sin(th) * top;
    const hy = f.holder.position.y + Math.cos(th) * top;
    this.coldGas.position.set(hx, hy, 0);
    this.coldGas.rotation.set(0, 0, -th + Math.PI);
  }

  private setStep(text: string, idx: number): void {
    if (idx !== this.stepIdx) {
      this.stepIdx = idx;
      if (this.mode !== 'menu') sfx('blip', 0.5);
    }
    this.hud?.show(true);
    this.hud?.setStep(text);
    if (this.mode === 'intro') this.hud?.setCue('', '');
  }

  // ── 조종 ──
  private updateFly(dt: number): void {
    const m = MISSIONS[this.mission];
    const s = this.s;
    const sub = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / sub;
    for (let i = 0; i < sub && !s.result; i++) {
      // 자동 조종은 잘게 나눈 걸음마다 다시 판단한다(빨리 감기에서도 같은 결과)
      const inp = this.readInput();
      this.lastInput = inp;
      step(m, s, inp, this.level, h);
      for (const ev of s.events) this.onEvent(ev);
    }
    this.applyPose(dt);
    if (s.result) {
      this.toResult(s.result);
      return;
    }
    this.updateHud();
  }

  private onEvent(ev: string): void {
    switch (ev) {
      case 'flip':
        sfx('whoosh', 1.2);
        break;
      case 'flipped':
        sfx('blip');
        break;
      case 'legs':
        sfx('door', 0.6);
        break;
      case 'engines+':
      case 'engines-':
        sfx('blip', 0.6);
        break;
      case 'empty':
        sfx('wrong');
        break;
    }
  }

  /** 상태 → 로켓 모양·불꽃·움직이는 부분 */
  private applyPose(dt: number): void {
    const s = this.s;
    const m = MISSIONS[this.mission];
    const r = this.rig();
    const thr = s.throttle;
    const alt = Math.max(0, s.y);
    const plume = 1 + clamp(alt / 2500, 0, 1) * 0.9;
    const u = this.lastInput.tilt;
    if (this.mission === 'falcon') {
      const f = this.falcon;
      const on = s.mult > 1 ? f.engineSets.entry : f.engineSets.landing;
      f.flames.forEach((fl, i) => {
        fl.throttle = on.includes(i) ? thr : 0;
        fl.scale.setScalar(plume);
      });
      f.setLegs(s.legs);
      f.setFins(1, clamp(u * 0.8 + s.om * 2, -1, 1));
    } else if (this.mission === 'booster') {
      const b = this.booster;
      b.flames.forEach((fl, i) => {
        fl.throttle = i < 3 ? thr : 0;
        fl.scale.setScalar(plume);
      });
      b.setFins(clamp(u * 0.8 + s.om * 2, -1, 1));
    } else {
      const sh = this.ship;
      sh.flames.forEach((fl) => {
        fl.throttle = thr;
        fl.scale.setScalar(plume);
      });
      if (s.phase === 'belly') {
        this.bellyT += dt;
        sh.setFlaps(0.15, 0.15, clamp(u + s.om, -1, 1));
      } else if (s.phase === 'flip') {
        const f = 0.15 + (UPRIGHT_FOLD - 0.15) * clamp(s.flipT / 2.5, 0, 1);
        sh.setFlaps(f, f, 0);
      } else sh.setFlaps(UPRIGHT_FOLD, UPRIGHT_FOLD, 0);
    }
    // 재진입 빛: 빠르고 높을 때(엔진을 켜면 불꽃이 앞을 막아 덜 달아오름)
    const spd = Math.hypot(s.vx, s.vy);
    let heat = clamp((spd - (this.mission === 'ship' ? 45 : 85)) / 50, 0, 1) * clamp((s.y - 400) / 900, 0, 1);
    if (this.mission === 'ship') heat = Math.max(heat, 0.45 * clamp((s.y - 900) / 900, 0, 1) * (s.phase === 'belly' ? 1 : 0));
    if (s.throttle > 0.3 && s.mult > 1) heat *= 0.35;
    r.heat.uniforms.uHeat!.value = heat;
    // 포획: 팔 사이로 들어오면 팔이 오므라든다
    if (m.pinOffset > 0) {
      const pinH = s.y + m.pinOffset - m.armY;
      const want = Math.abs(s.x) < 9 && pinH < 30 ? clamp(0.15 + (pinH / 30) * 0.85, 0.15, 1) : 1;
      this.armOpen += (want - this.armOpen) * Math.min(1, dt * 2.5);
      this.tower.setArms(this.armOpen);
    }
    r.pose(s.x, s.y, s.th);
    r.update(dt, performance.now() / 1000);
    // 엔진 연기(기체를 따라 붙어 있고, 뿜은 연기는 하늘에 남는다)
    this.exhaust.emitting = thr > 0.05;
    this.exhaust.rate = thr * (s.mult > 1 ? 1.6 : 1);
    // 땅·갑판·바다에 닿는 불꽃 → 먼지·김·물보라
    this.groundFx(thr, s);
  }

  private groundFx(thr: number, s: State): void {
    const surf = this.surfaceAt(s.x);
    const hb = s.y - surf.y;
    const k = thr > 0.05 && hb < 110 && Math.abs(s.th) < 0.9 ? thr * clamp(1 - hb / 110, 0, 1) : 0;
    const over = surf.kind === 'sea';
    this.dust.emitting = k > 0.02 && !over;
    this.dust.rate = k * 1.3;
    this.dust.position.set(s.x, surf.y + 0.5, 0);
    this.spray.emitting = k > 0.02 && over;
    this.spray.rate = k * 1.4;
    this.spray.position.set(s.x, surf.y + 0.3, 0);
    if (this.mission === 'falcon') {
      if (over && k > 0.02) this.ocean.foam?.(s.x, 0, 22 + 30 * k, k * 1.2);
      else this.ocean.foam?.(0, 0, 58, 0.22);
    }
  }

  /** 그 옆 자리에서 불꽃이 닿는 면 */
  private surfaceAt(x: number): { y: number; kind: 'deck' | 'sea' | 'ground' | 'mount' } {
    if (this.mission === 'falcon') return Math.abs(x) <= 45 ? { y: 0, kind: 'deck' } : { y: -5, kind: 'sea' };
    if (Math.abs(x) < 10) return { y: 24, kind: 'mount' };
    return { y: 0, kind: 'ground' };
  }

  private updateHud(): void {
    const hud = this.hud;
    if (!hud) return;
    const m = MISSIONS[this.mission];
    const s = this.s;
    const h = heightToGo(m, s);
    const gd = guideSpeed(m, s, this.level);
    const tol = m.tol[this.level];
    const base = s.phase === 'belly' ? Math.PI / 2 : 0;
    hud.update({ alt: h, catchMode: m.pinOffset > 0, vs: s.vy, vRef: gd.vRef, hs: s.vx, tilt: s.th - base, fuel: s.fuel, thrust: s.throttle, ok: { v: tol.v, tilt: tol.tilt } });
    hud.setShipMode(s.phase === 'belly');
    // 단계 안내
    const md = T.missions[this.mission];
    let st = 0;
    if (this.mission === 'falcon') st = s.y > (m.entry?.bottom ?? 0) ? 5 : 6;
    else if (this.mission === 'booster') st = h > 450 ? 3 : 4;
    else st = s.phase === 'belly' ? (this.bellyT < 4 ? 1 : 2) : s.phase === 'flip' ? 3 : 4;
    this.setStep(md.steps[st]!, st);
    // 지금 할 일(신호)
    const C = T.cue;
    const tiltD = Math.abs(((s.th - base) * 180) / Math.PI);
    if (s.fuel <= 0) hud.setCue(C.empty, 'warn');
    else if (s.phase === 'belly') {
      const need = flipHeight(m, s);
      if (h < need) hud.setCue(C.flip, 'flip');
      else if (h < need + FLIP_SOON) hud.setCue(C.flipSoon, 'warn');
      else hud.setCue('', '');
    } else if (s.phase === 'flip') hud.setCue('', '');
    else if (tiltD > 22) hud.setCue(C.straight, 'warn');
    else if (engineMult(m, s) > 1 && s.vy < -62) hud.setCue(C.entry, 'burn');
    else if (s.vy < gd.vRef - 3) hud.setCue(C.burn, 'burn');
    else if (this.level <= 1 && h < 120) hud.setCue(C.hold, 'good');
    else if (s.vy > gd.vRef + 4 && s.throttle > 0.5) hud.setCue(C.slow, 'warn');
    else if (m.pinOffset > 0 && h < 70 && Math.abs(s.x) > tol.dx) hud.setCue(C.align, 'warn');
    else if (h < 90 && tiltD > tol.tilt * 0.7) hud.setCue(C.straight, 'warn');
    else if (h < 500 && s.throttle > 0.1) hud.setCue(C.good, 'good');
    else hud.setCue('', '');
    // 목표 화살표(화면 밖일 때) + 예상 착지점
    const showPredict = this.level < 2 && s.phase !== 'flip' && h > 60;
    this.predict.visible = showPredict;
    if (showPredict) {
      const px = predictX(m, s);
      const sy = this.surfaceAt(px).y;
      this.predict.position.set(px, (m.pinOffset > 0 ? m.armY : sy) + 1.5, 0);
      this.predict.scale.setScalar(10 + h * 0.02);
    }
    // 목표 빛기둥: 높이 있을 때만 보이게
    this.column.visible = h > 120;
    const top = Math.max(300, Math.min(2400, s.y + 200));
    const y0 = m.pinOffset > 0 ? m.armY : 0;
    this.column.scale.set(1, top - y0, 1);
    this.column.position.set(0, y0 + (top - y0) / 2, 0);
    (this.column.material as THREE.MeshBasicMaterial).opacity = 0.06 * clamp((h - 120) / 300, 0, 1);
  }

  private targetArrow(target: THREE.Vector3): void {
    const hud = this.hud;
    if (!hud) return;
    const cam = this.kit.camera;
    const v = target.clone().project(cam);
    const behind = v.z > 1;
    const inside = !behind && Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.88;
    if (inside) {
      hud.arrow(null);
      return;
    }
    let dx = v.x;
    let dy = v.y;
    if (behind) {
      dx = -dx;
      dy = -dy;
    }
    const ang = Math.atan2(dx, dy);
    const w = window.innerWidth;
    const hh = window.innerHeight;
    const k = 0.84 / Math.max(Math.abs(dx), Math.abs(dy), 1e-3);
    hud.arrow({ x: ((dx * k + 1) / 2) * w, y: ((1 - dy * k) / 2) * hh, ang });
  }

  // ── 결과 ──
  private toResult(r: Result): void {
    this.mode = 'result';
    this.result = r;
    this.resultT = 0;
    this.resultShown = false;
    this.record(r);
    const hud = this.hud;
    const R = T.result;
    this.exhaust.emitting = false;
    this.dust.emitting = false;
    this.spray.emitting = false;
    this.predict.visible = false;
    this.column.visible = false;
    hud?.arrow(null);
    hud?.setCue('', '');
    hud?.setDone(true);
    const md = T.missions[this.mission];
    if (r.ok) {
      hud?.message(this.mission === 'falcon' ? R.okLand : R.okCatch, true);
      hud?.setStep(md.steps[md.steps.length - 1]!);
      sfx('badge');
      for (const f of this.rig().flames) f.throttle = 0;
      // 엔진 끄며 남은 김
      this.burstAt(this.dust, new THREE.Vector3(this.s.x, this.surfaceAt(this.s.x).y + 0.5, 0), 40, 0.6);
      this.shake = Math.max(this.shake, 0.4);
    } else {
      hud?.message(R.reasons[r.reason as FailReason][0], false);
      this.explode(r);
    }
  }

  private explode(r: Result): void {
    const s = this.s;
    const m = MISSIONS[this.mission];
    const rig = this.rig();
    // 터지는 자리
    let p = new THREE.Vector3(s.x, s.y + rig.cm * 0.4, 0);
    if (r.where === 'arms' || r.where === 'mount') p = new THREE.Vector3(s.x, m.armY - 4, 0);
    if (r.where === 'sea' || r.where === 'ground' || r.where === 'deck') p.y = Math.max(this.surfaceAt(s.x).y + 3, Math.min(p.y, this.surfaceAt(s.x).y + 12));
    rig.holder.visible = false;
    for (const f of rig.flames) f.throttle = 0;
    const big = rig.radius > 3 ? 1.6 : 1;
    this.burstAt(this.fire, p, 200, 1.2 * big);
    this.burstAt(this.smoke, p, 120, big);
    this.fire.emitting = true;
    this.fire.rate = 0.6;
    this.smoke.emitting = true;
    this.smoke.rate = 0.5;
    if (r.where === 'sea') {
      this.burstAt(this.spray, new THREE.Vector3(p.x, -4.8, 0), 200, 2.2);
      this.ocean.foam?.(p.x, 0, 40, 1);
    }
    this.burstAt(this.fireball, p, 170, 1.3 * big);
    this.fireGlow.position.copy(p);
    this.fireT = 0;
    this.fireSize = big;
    this.flashLight.position.copy(p).add(new THREE.Vector3(0, 10, 20));
    this.flashLight.intensity = 2e5;
    this.hud?.flash(0.55, 0.5);
    this.shake = 2.6;
    sfx('whoosh', 1.6);
    sfx('wrong');
    this.boomT = 1.4;
    // 조각
    const mats: THREE.Material[] = [];
    rig.model.traverse((o) => {
      const mm = o as THREE.Mesh;
      if (mm.isMesh && !(mm as unknown as THREE.InstancedMesh).isInstancedMesh && !(mm.material as THREE.Material).transparent && mats.length < 4) mats.push(mm.material as THREE.Material);
    });
    const floor = this.surfaceAt(p.x).y;
    for (let i = 0; i < 10; i++) {
      const sz = rig.radius * (0.3 + Math.random() * 0.6);
      const geo = i % 2 ? new THREE.BoxGeometry(sz, sz * (1 + Math.random() * 2), sz * 0.4) : new THREE.CylinderGeometry(sz * 0.5, sz * 0.5, sz * 2, 10, 1, true);
      const mesh = new THREE.Mesh(geo, mats[i % Math.max(1, mats.length)] ?? new THREE.MeshStandardMaterial({ color: 0x777777 }));
      (mesh.material as THREE.Material).side = THREE.DoubleSide;
      mesh.castShadow = true;
      mesh.position.copy(p).add(new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 6, (Math.random() - 0.5) * 6));
      this.world!.add(mesh);
      this.debris.push({
        m: mesh,
        v: new THREE.Vector3((Math.random() - 0.5) * 50, 15 + Math.random() * 35, (Math.random() - 0.5) * 40),
        w: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        floor: r.where === 'sea' ? -5 : Math.abs(mesh.position.x) <= 45 && this.mission === 'falcon' ? 0 : floor === 24 ? 0 : floor,
        sink: r.where === 'sea'
      });
    }
  }

  private updateResult(dt: number): void {
    this.resultT += dt;
    const r = this.result!;
    const rig = this.rig();
    const m = MISSIONS[this.mission];
    if (r.ok) {
      // 성공: 다리 눌림·팔 닫힘·부스터를 팔 가운데로
      if (m.pinOffset > 0) {
        this.armOpen += (0 - this.armOpen) * Math.min(1, dt * 6);
        this.tower.setArms(this.armOpen);
        this.catchSlide = Math.min(1, this.catchSlide + dt * 1.5);
        const sway = Math.sin(this.resultT * 3) * Math.exp(-this.resultT * 1.2) * 0.012;
        rig.pose(this.s.x * (1 - smooth(this.catchSlide)), m.armY - m.pinOffset, sway);
      } else {
        rig.pose(this.s.x, 0, this.s.th * Math.exp(-this.resultT * 3));
      }
      rig.update(dt, performance.now() / 1000);
    }
    // 조각들
    for (const d of this.debris) {
      if (d.v.lengthSq() === 0 && !d.sink) continue;
      d.v.y -= 9.8 * dt;
      d.v.multiplyScalar(Math.exp(-0.3 * dt));
      d.m.position.addScaledVector(d.v, dt);
      d.m.rotation.x += d.w.x * dt;
      d.m.rotation.y += d.w.y * dt;
      d.m.rotation.z += d.w.z * dt;
      if (!d.sink) d.floor = this.debrisFloor(d.m.position.x, d.m.position.z);
      if (d.m.position.y <= d.floor + 0.3) {
        if (d.sink || d.floor <= -5) {
          d.sink = true;
          d.v.set(0, -1.5, 0);
          d.w.multiplyScalar(0.95);
          if (d.m.position.y < -14) d.m.visible = false;
        } else {
          d.m.position.y = d.floor + 0.3;
          d.v.set(0, 0, 0);
          d.w.set(0, 0, 0);
        }
      }
    }
    this.fire.rate = Math.max(0, 0.6 - this.resultT * 0.25);
    this.smoke.rate = Math.max(0, 0.5 - this.resultT * 0.08);
    if (this.resultT > 1.6 && !this.resultShown) {
      this.resultShown = true;
      this.resultPanel(r);
    }
    if (this.resultT > 3.5) this.hud?.message('', null);
  }

  /** 뿜개를 옮기고 그 자리에서 한꺼번에 뿜기(뿜개는 지난 update 의 자리를 쓰므로 먼저 새로 읽힌다) */
  private burstAt(p: Particles, at: THREE.Vector3, n: number, speed: number): void {
    p.position.copy(at);
    p.updateMatrixWorld(true);
    p.update(0);
    p.burst(n, speed);
  }

  /** 조각이 멈출 바닥 높이(갑판·발사대 탁자·땅) */
  private debrisFloor(x: number, z: number): number {
    if (this.mission === 'falcon') return Math.abs(x) <= 45 && Math.abs(z) <= 25 ? 0 : -5;
    const r = Math.hypot(x, z);
    return r < 10 && r > 5.2 ? 24 : 0;
  }

  // ── 효과·소리 ──
  private updateFx(dt: number, t: number): void {
    for (const p of [this.exhaust, this.dust, this.spray, this.fire, this.smoke, this.coldGas, this.plasma]) p.update(dt);
    this.flashLight.intensity *= Math.exp(-dt * 6);
    this.fireT += dt;
    const fk = this.fireT / 1.4;
    const fon = fk < 1;
    this.fireGlow.visible = fon;
    this.fireball.update(dt);
    if (fon) {
      const r = (6 + 26 * Math.sqrt(fk)) * this.fireSize;
      this.fireGlow.scale.setScalar(r * 4);
      (this.fireGlow.material as THREE.SpriteMaterial).opacity = 0.9 * (1 - fk);
    }
    // 소리
    const s = this.s;
    const flying = this.mode === 'fly' || this.mode === 'intro';
    let thr = 0;
    if (this.mode === 'fly') thr = s.throttle * (0.65 + 0.35 * (s.mult > 1 ? 1 : 0));
    else if (this.mode === 'intro') thr = this.rig().flames.some((f) => f.throttle > 0.1) || this.booster.bigFlame.throttle > 0 ? 0.9 : 0;
    if (flying && thr > 0.02) this.engineSnd.set(thr, 38 + thr * 26 + Math.sin(t * 31) * 2);
    else this.engineSnd.set(0.0001, 40);
    const spd = this.mode === 'fly' ? Math.hypot(s.vx, s.vy) : this.mode === 'intro' ? 80 : 0;
    this.windSnd.set(flying ? clamp(spd / 110, 0, 1) * 0.3 : 0.0001, 120 + spd * 1.5);
    if (this.boomT > 0) {
      this.boomT -= dt;
      this.boomSnd.set(clamp(this.boomT / 1.4, 0, 1) * 1.6, 34 + this.boomT * 18);
    } else this.boomSnd.set(0.0001, 30);
    // 흔들림
    const want = this.mode === 'fly' ? s.throttle * 0.35 + this.rig().heat.uniforms.uHeat!.value * 0.3 : this.mode === 'intro' ? 0.25 : 0;
    this.shake = Math.max(want, this.shake - dt * 1.4);
  }

  // ── 카메라 ──
  private updateCamera(dt: number): void {
    const cam = this.kit.camera;
    const m = MISSIONS[this.mission];
    const rig = this.rig();
    const focus = rig.holder.position.clone();
    let dist: number;
    let pitch: number;
    let look: THREE.Vector3;
    let yaw = this.yawOff;
    if (this.mode === 'fly') {
      const h = Math.max(0, heightToGo(m, this.s));
      dist = (this.mission === 'ship' ? clamp(100 + h * 0.12, 100, 300) : clamp(95 + h * 0.17, 95, 420)) * this.zoom;
      pitch = 0.08 + 0.12 * clamp(h / 1500, 0, 1) + this.pitchOff;
      look = focus.clone();
      look.y -= Math.min(h * 0.42, dist * 0.3);
      // 폰: 위쪽을 계기가 덮으므로 로켓을 화면 가운데 쪽으로
      if (window.innerWidth < 760) look.y += dist * 0.2;
    } else if (this.mode === 'intro') {
      const big = this.mission === 'ship' ? 150 : 170;
      dist = big * this.zoom;
      // 높은 하늘: 아래에서 올려다봐 땅 사진이 가까이 보이지 않게(우주선은 내려오는 장면이라 거의 수평)
      pitch = (this.mission === 'booster' ? -0.28 : this.mission === 'falcon' ? -0.12 : -0.04) + this.pitchOff;
      yaw += 0.35 * Math.sin(this.introT * 0.25);
      look = focus.clone();
    } else if (this.mode === 'result') {
      this.orbitT += dt;
      dist = (this.result?.ok ? 110 : 150) * this.zoom;
      pitch = 0.18 + this.pitchOff;
      yaw += Math.sin(this.orbitT * 0.25) * 0.5;
      look = this.result?.ok ? focus.clone() : this.fire.position.clone();
      if (!this.result?.ok) focus.copy(look);
    } else {
      dist = (this.mission === 'falcon' ? 115 : 200) * this.zoom;
      pitch = 0.12 + this.pitchOff;
      yaw += Math.sin(this.orbitT * 0.18) * 0.55;
      look = focus.clone();
      look.y = this.mission === 'falcon' ? 16 : 62;
      focus.copy(look);
    }
    const cp = Math.cos(pitch);
    const want = new THREE.Vector3(focus.x + Math.sin(yaw) * cp * dist, focus.y + Math.sin(pitch) * dist, Math.cos(yaw) * cp * dist);
    const floor = (this.active?.surfaceY ?? 0) + 4;
    want.y = Math.max(floor, want.y);
    if (!this.camInit) {
      this.camPos.copy(want);
      this.camLook.copy(look);
      this.camInit = true;
    } else {
      const k = 1 - Math.exp(-dt * (this.mode === 'fly' ? 4 : 2.5));
      this.camPos.lerp(want, k);
      this.camLook.lerp(look, 1 - Math.exp(-dt * 6));
    }
    cam.position.copy(this.camPos);
    if (this.shake > 0.01) {
      const a = this.shake * (0.15 + dist * 0.004);
      cam.position.x += (Math.random() - 0.5) * a;
      cam.position.y += (Math.random() - 0.5) * a;
    }
    cam.lookAt(this.camLook);
    cam.updateMatrixWorld();
  }

  // ───────── 검증 훅 ─────────

  private installHook(): void {
    window.__landing = {
      state: () => ({
        mode: this.mode,
        mission: this.mission,
        level: this.level,
        auto: this.auto,
        pilot: this.pilotKind,
        s: { t: +this.s.t.toFixed(2), x: +this.s.x.toFixed(2), y: +this.s.y.toFixed(1), vx: +this.s.vx.toFixed(2), vy: +this.s.vy.toFixed(2), th: +this.s.th.toFixed(3), fuel: +this.s.fuel.toFixed(3), phase: this.s.phase, throttle: +this.s.throttle.toFixed(2) },
        result: this.result,
        h: +heightToGo(MISSIONS[this.mission], this.s).toFixed(1),
        vRef: +guideSpeed(MISSIONS[this.mission], this.s, this.level).vRef.toFixed(2),
        calls: this.kit.renderer.info.render.calls
      }),
      start: (m, lv, auto = false) => {
        this.mission = m;
        this.level = lv;
        this.start(auto);
      },
      skip: () => {
        if (this.mode === 'intro') this.beginFly();
      },
      pilot: (k) => {
        this.pilotKind = k;
      },
      speed: (k) => {
        this.timeScale = clamp(k, 0.1, 8);
      },
      menu: () => this.toMenu(),
      view: (yaw, pitch, zoom) => {
        this.yawOff = yaw;
        this.pitchOff = pitch;
        this.zoom = zoom;
      }
    };
  }
}
