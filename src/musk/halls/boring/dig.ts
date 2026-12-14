// 전시대 2: 터널 파기 — 전용 장면(x.isolate)에서 굴착기를 직접 운전한다.
// 커터 헤드 회전·추진을 조절해 땅을 파고, 유압 잭이 끝까지 뻗으면 「벽 조각 끼우기」로 벽 고리를 만든다.
// 너무 빨리 밀면 커터가 멈춘다(부담이 한계를 넘고 오래 지속될 때).

import * as THREE from 'three';
import type { HallKit } from '../../kit/hallkit';
import type { Experience, ExperienceCtx } from '../../types';
import { Drone, sfx } from '../../kit/audio';
import { Particles } from '../../kit/fx';
import { TbmRig, buildCutterHead, RING_IN, RING_OUT } from './tbm';
import { sectorGeometry } from './gfx';
import { TEXT } from './data';
import { mergeStatic } from '../../kit/merge';
import { ORANGE } from './consts';

const GOAL = 6;

/** 전시대 위 작은 모형: 커터 헤드와 벽 고리(천천히 돈다) */
export function buildDigMini(): { object: THREE.Group; tick(dt: number, t: number): void } {
  const g = new THREE.Group();
  const mk = (c: number, r: number, m: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const head = buildCutterHead({
    steel: (c = 0x8791a0, r = 0.38, m = 0.9) => mk(c, r, m),
    graphite: mk(0x3b414a, 0.42, 0.75),
    orange: mk(ORANGE, 0.42, 0.35),
    bright: mk(0xdfe3e8, 0.34, 0.55)
  });
  const S = 0.34;
  const spin = new THREE.Group();
  spin.add(head);
  const holder = new THREE.Group();
  holder.add(spin);
  holder.scale.setScalar(S);
  holder.rotation.y = -Math.PI / 2; // 축 x → +z (보는 사람 쪽)
  holder.position.set(0, 0.78, 0.25);
  g.add(holder);
  // 벽 고리(여섯 조각) 뒤에 세워 둔다
  const ringG = new THREE.Group();
  const geo = sectorGeometry(RING_IN, RING_OUT, 0.7, (58 * Math.PI) / 180);
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.9 });
  for (let k = 0; k < 6; k++) {
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = (k * Math.PI) / 3;
    ringG.add(m);
  }
  ringG.scale.setScalar(S);
  ringG.rotation.y = -Math.PI / 2;
  ringG.position.set(0, 0.78, -0.45);
  g.add(ringG);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.78, 12), new THREE.MeshStandardMaterial({ color: 0x2a2f37, metalness: 0.8, roughness: 0.4 }));
  stand.position.set(0, 0.39, -0.2);
  g.add(stand);
  mergeStatic(g, [holder, ringG]);
  return {
    object: g,
    tick(dt: number): void {
      spin.rotation.x -= dt * 0.9;
    }
  };
}

function windowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#10151c';
  g.fillRect(0, 0, 64, 128);
  let seed = 11;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let y = 6; y < 124; y += 12) {
    for (let x = 6; x < 58; x += 12) {
      g.fillStyle = rnd() < 0.55 ? `rgb(${230 + rnd() * 25},${190 + rnd() * 40},${120 + rnd() * 50})` : '#1a2230';
      g.fillRect(x, y, 7, 7);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class DigExperience implements Experience {
  private x: ExperienceCtx | null = null;
  private world: THREE.Group | null = null;
  private rig: TbmRig | null = null;
  private rpm = 0;
  private push = 0;
  private city = new THREE.Group();
  private saved: { bg: THREE.Color | THREE.Texture | null; fog: THREE.Fog | THREE.FogExp2 | null; floors: number[]; exposure: number } | null = null;
  private drone = new Drone('sawtooth', 0.4);
  private rumble = new Drone('triangle', 0.6);
  private ui: {
    status: HTMLElement;
    torque: ReturnType<ExperienceCtx['panel']['meter']>;
    soil: ReturnType<ExperienceCtx['panel']['meter']>;
    stroke: ReturnType<ExperienceCtx['panel']['meter']>;
    goal: ReturnType<ExperienceCtx['panel']['meter']>;
    ringBtn: HTMLButtonElement;
    restartBtn: HTMLButtonElement;
    rotSl: { set(v: number): void; input: HTMLInputElement };
    pushSl: { set(v: number): void; input: HTMLInputElement };
  } | null = null;
  private lastMsg = '';
  private doneGoal = false;
  private cityBase = 0;

  constructor(private kit: HallKit) {}

  enter(x: ExperienceCtx): void {
    this.x = x;
    const kit = this.kit;
    const scene = kit.scene;
    this.saved = { bg: scene.background as THREE.Color | THREE.Texture | null, fog: scene.fog, floors: kit.floors.map((f) => f.strength), exposure: kit.renderer.toneMappingExposure };
    for (const f of kit.floors) f.strength = 0;
    scene.background = new THREE.Color(0x0a0d12);
    scene.fog = null;
    kit.renderer.toneMappingExposure = 1.15;

    const world = new THREE.Group();
    world.name = 'dig-world';
    this.world = world;
    const cut = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
    const rig = new TbmRig({ cut, earthX: [-70, 40], ringEndX: -64, worldScale: 1, earthTop: 5.5, lowQuality: kit.quality === 'low' });
    this.rig = rig;
    rig.onStall = (): void => sfx('wrong');
    rig.onRing = (): void => {
      sfx('ok');
      if (!this.doneGoal && rig.s.rings >= GOAL) {
        this.doneGoal = true;
        kit.toast(TEXT.dig.goalDone(GOAL), 'ok');
      }
    };
    world.add(rig.group);
    this.buildCity(rig);
    world.add(this.city);
    // 조명
    world.add(new THREE.HemisphereLight(0xdfe6ff, 0x5a4230, 1.9));
    const sun = new THREE.DirectionalLight(0xfff0dd, 2.2);
    sun.position.set(6, 12, 16);
    sun.target.position.set(-3, 0, 0);
    world.add(sun, sun.target);
    for (const [px, py, pz, it] of [
      [1.2, 0.8, 2.4, 34],
      [-2.2, 0.9, 2.2, 34],
      [-6.2, 0.7, 2.0, 26]
    ] as const) {
      const l = new THREE.PointLight(0xffd9a8, it, 9, 2);
      l.position.set(px, py, pz);
      world.add(l);
    }
    x.isolate(world);
    x.focus({ pos: [-3.2, 2.6, 15.4], target: [-4.5, 0.2, 0] }, 0.7);
    x.setOrbitLimits(5, 28);

    const D = TEXT.dig;
    x.panel.title(TEXT.names.dig, TEXT.kicker);
    x.panel.text(D.intro);
    this.ui = {
      status: x.panel.text('', 'mk-exp-note'),
      rotSl: x.panel.slider({ label: D.sliderRot, min: 0, max: 100, step: 1, value: 0, format: D.pct, onInput: (v) => (this.rpm = v / 100) }),
      pushSl: x.panel.slider({ label: D.sliderPush, min: 0, max: 100, step: 1, value: 0, format: D.pct, onInput: (v) => (this.push = v / 100) }),
      torque: x.panel.meter(D.meterTorque),
      soil: x.panel.meter(D.meterSoil),
      stroke: x.panel.meter(D.meterStroke),
      goal: x.panel.meter(D.goal(GOAL)),
      ringBtn: x.panel.button(D.btnRing, () => this.requestRing(), true),
      restartBtn: x.panel.button(D.btnRestart, () => this.restart())
    };
    this.ui.restartBtn.style.display = 'none';
    x.panel.text(D.keys, 'mk-exp-small');
    window.addEventListener('keydown', this.onKey);
    for (const t of D.tips) x.panel.text(t, 'mk-exp-note');
    x.panel.text(D.note, 'mk-exp-note');
    x.panel.text(D.over, 'mk-exp-note');
    this.render(true);
  }

  /** 키보드 조작: ←→ 회전, ↑↓ 추진(10%씩), 스페이스 = 벽 조각 끼우기. 조작 칸의 입력 상자에 초점이 있으면 그쪽에 맡긴다 */
  private onKey = (e: KeyboardEvent): void => {
    const ui = this.ui;
    if (!ui || e.repeat && e.code === 'Space') return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'BUTTON' || tag === 'TEXTAREA') return;
    const step = (cur: number, d: number): number => Math.max(0, Math.min(100, Math.round(cur * 100) + d));
    let used = true;
    switch (e.code) {
      case 'ArrowLeft':
      case 'ArrowRight': {
        const v = step(this.rpm, e.code === 'ArrowRight' ? 10 : -10);
        ui.rotSl.set(v);
        this.rpm = v / 100;
        break;
      }
      case 'ArrowUp':
      case 'ArrowDown': {
        const v = step(this.push, e.code === 'ArrowUp' ? 10 : -10);
        ui.pushSl.set(v);
        this.push = v / 100;
        break;
      }
      case 'Space':
        if (ui.restartBtn.style.display !== 'none') this.restart();
        else this.requestRing();
        break;
      default:
        used = false;
    }
    if (used) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  private requestRing(): void {
    if (this.rig?.requestRing()) sfx('open', 0.8);
  }

  private restart(): void {
    if (!this.rig || !this.ui) return;
    this.push = 0;
    this.ui.pushSl.set(0);
    this.rig.restart();
    sfx('blip');
  }

  private buildCity(rig: TbmRig): void {
    void rig;
    const tex = windowTexture();
    const mat = new THREE.MeshStandardMaterial({ color: 0x4b5260, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.9, map: tex });
    let seed = 3;
    const rnd = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const SPAN = 120;
    const n = 15;
    for (let i = 0; i < n; i++) {
      const w = 1.5 + rnd() * 1.4;
      const h = 2 + rnd() * 5.5;
      const d = 1.0 + rnd() * 1.6;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      b.position.set(-SPAN / 2 + (i / n) * SPAN + rnd() * 2, 5.5 + h / 2, -0.4 - d / 2 - rnd() * 0.5);
      b.userData.base = b.position.x;
      this.city.add(b);
    }
    // 길
    const road = new THREE.Mesh(new THREE.BoxGeometry(SPAN, 0.04, 0.7), new THREE.MeshStandardMaterial({ color: 0x20242b, roughness: 0.9 }));
    road.position.set(0, 5.52, -0.36);
    this.city.add(road);
    this.cityBase = SPAN;
  }

  update(dt: number, t: number): void {
    const rig = this.rig;
    const ui = this.ui;
    if (!rig || !ui) return;
    rig.update(dt, { rpm: this.rpm, push: this.push }, 1.45);
    // 도시는 땅과 함께 뒤로 흘러간다
    const adv = rig.s.advance + rig.s.rings * 0;
    const total = this.advTotal(adv);
    for (const b of this.city.children) {
      if (b.userData.base === undefined) continue;
      let px = (b.userData.base as number) - total;
      px = ((((px + this.cityBase / 2) % this.cityBase) + this.cityBase) % this.cityBase) - this.cityBase / 2;
      b.position.x = px;
    }
    // 소리
    const s = rig.s;
    this.drone.set(s.stalled ? 0 : this.rpm * 0.7 * (1 + s.load * 0.2), 48 + this.rpm * 50 + Math.min(1, s.load) * 24);
    if (s.rate > 0.01) this.rumble.set(0.5 * Math.min(1, s.rate * 2.2), 32 + s.rate * 40);
    this.render(false, t);
  }

  /** 새로 판 거리(한 고리를 끼울 때마다 advance 는 이어서 늘어난다) */
  private advTotal(adv: number): number {
    return adv;
  }

  private render(force: boolean, _t = 0): void {
    const rig = this.rig;
    const ui = this.ui;
    if (!rig || !ui) return;
    const s = rig.s;
    const D = TEXT.dig;
    ui.torque.set(Math.min(1, s.load / 1.25), s.stalled ? D.torque.stall : s.load > 1.05 ? D.torque.veryHigh : s.load > 0.85 ? D.torque.high : D.torque.ok);
    ui.soil.set(Math.min(1, s.rate / 0.33), s.rate > 0.005 ? '' : '');
    ui.stroke.set(s.stroke / 1.5, `${s.stroke.toFixed(1)} ${D.distUnit}`);
    ui.goal.set(Math.min(1, s.rings / GOAL), `${s.rings} / ${GOAL} ${D.ringUnit} · ${(s.advance).toFixed(1)} ${D.distUnit}`);
    ui.ringBtn.disabled = s.phase !== 'full';
    ui.ringBtn.classList.toggle('is-pulse', s.phase === 'full');
    ui.restartBtn.style.display = s.stalled ? '' : 'none';
    let msg: string;
    if (s.stalled) msg = D.states.stall;
    else if (s.phase === 'full') msg = D.states.full;
    else if (s.phase === 'retract') msg = D.states.retract;
    else if (s.phase === 'erect') msg = D.states.erect;
    else if (s.phase === 'extend') msg = D.states.extend;
    else if (s.noSpin) msg = D.states.noSpin;
    else if (s.load > 1.0) msg = D.states.strain;
    else if (s.rate > 0.01) msg = D.states.dig;
    else if (s.rings > 0 && this.rpm === 0 && this.push === 0) msg = D.states.done(s.rings);
    else msg = D.states.idle;
    if (msg !== this.lastMsg || force) {
      this.lastMsg = msg;
      ui.status.textContent = msg;
      ui.status.classList.toggle('is-warn', s.stalled || s.load > 1.0);
    }
    void force;
  }

  exit(): void {
    window.removeEventListener('keydown', this.onKey);
    this.drone.stop();
    this.rumble.stop();
    const x = this.x;
    if (x && this.saved) {
      const kit = this.kit;
      kit.scene.background = this.saved.bg;
      kit.scene.fog = this.saved.fog;
      kit.renderer.toneMappingExposure = this.saved.exposure;
      kit.floors.forEach((f, i) => (f.strength = this.saved!.floors[i] ?? f.strength));
    }
    this.saved = null;
    if (this.world) {
      this.world.removeFromParent();
      this.world.traverse((o) => {
        if (o instanceof Particles) o.dispose();
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (mat) {
          for (const mm of Array.isArray(mat) ? mat : [mat]) {
            for (const v of Object.values(mm)) if (v instanceof THREE.Texture && !v.userData.keep) v.dispose();
            mm.dispose();
          }
        }
      });
    }
    this.rig?.dispose();
    this.rig = null;
    this.world = null;
    this.city = new THREE.Group();
    this.ui = null;
    this.x = null;
    this.rpm = 0;
    this.push = 0;
    this.doneGoal = false;
    this.lastMsg = '';
  }
}
