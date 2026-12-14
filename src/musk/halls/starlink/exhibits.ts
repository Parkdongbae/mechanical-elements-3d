// 스타링크 관 전시대 위 모형들과, 방 안에서 그대로 하는 체험(위성 모형·스타십 내보내기·재진입·휴대폰 연결).
// 큰 체험(연결해 보기·높이와 지연·위상 배열)은 exp-*.ts 의 전용 장면에서 한다. 글은 모두 data.ts.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx } from '../../types';
import { Beam, Particles, glowSprite, lightCone, lightPool } from '../../kit/fx';
import { darkMetal, emissive, stainless } from '../../kit/mats';
import { textSprite } from '../../kit/text';
import { sfx } from '../../kit/audio';
import { Earth, type EarthTextures } from './earthtex';
import { Constellation } from './constellation';
import { dishTerminal, flatSat, house, phone, satellite, ship, type PhoneModel, type SatModel, type ShipModel } from './models';
import { TEXT } from './data';

export const CYAN = 0x19c6c0;
export const CYAN2 = 0x8ff5ff;

/** 모형을 받치는 가는 받침대(바닥 → 높이 h). 떠 보이지 않게 모든 모형은 이것 위에 얹는다 */
export function post(h: number, r = 0.025): THREE.Group {
  const g = new THREE.Group();
  const m = darkMetal({ color: 0x2f343b, rough: 0.3 });
  const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.3, h, 16), m);
  p.position.y = h / 2;
  g.add(p);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(r * 5, r * 6, 0.03, 32), m);
  foot.position.y = 0.015;
  g.add(foot);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 5.2, 0.006, 6, 40), emissive(CYAN, 3));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.032;
  g.add(ring);
  return g;
}

/** 글자 표(늘 카메라를 봄) */
export function label(text: string, h = 0.1, color = '#ffffff'): THREE.Sprite {
  const s = textSprite(text, h, { size: 56, weight: 800, color, bg: 'rgba(6,12,20,0.78)', pad: 18, radius: 16 });
  s.renderOrder = 8;
  (s.material as THREE.SpriteMaterial).depthTest = false;
  return s;
}

/** 전시대 좌표(오른쪽, 받침 윗면에서 위, 방 가운데 쪽 앞) → 월드 [x, y, z] */
export type Local = (r: number, u: number, f: number) => [number, number, number];

const ease = (k: number): number => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

// ═════════ 1. 위성 모형 ═════════

export class SatelliteExhibit {
  readonly object = new THREE.Group();
  readonly sat: SatModel;
  private holder = new THREE.Group();
  private tilt = new THREE.Group();
  private k = 1;
  target = 1;
  private labels: THREE.Sprite[] = [];
  spin = true;
  constructor() {
    const p = post(0.95);
    this.object.add(p);
    this.sat = satellite({ L: 0.42, segs: 4 });
    this.holder.position.y = 1.02;
    this.tilt.rotation.x = 0.55; // 전지판 면이 보는 사람 쪽으로 기울게
    this.tilt.position.y = 0.06;
    this.tilt.add(this.sat.group);
    this.holder.add(this.tilt);
    this.sat.group.position.set(-0.3, 0.05, 0); // 받침 집게가 본체 아래를 잡는다
    // 받침 꼭대기 집게
    const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.12, 16), stainless({ rough: 0.3 }));
    clamp.position.y = 0;
    this.holder.add(clamp);
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.12), stainless({ rough: 0.3 }));
    fork.position.y = 0.055;
    this.tilt.add(fork);
    this.object.add(this.holder);
    TEXT.sat.parts.forEach(([t], i) => {
      const l = label(t, 0.075, '#bff8ff');
      const s = this.sat.spots[[3, 2, 0, 1][i]!]!;
      l.position.copy(s).add(new THREE.Vector3(0, s.y < 0 ? -0.12 : 0.14, 0));
      l.visible = false;
      this.sat.group.add(l);
      this.labels.push(l);
    });
  }
  /** 전지판이 보는 사람 앞을 가로지르게 */
  face(): void {
    this.holder.rotation.y = 0;
  }
  private labelsOn = false;
  showLabels(v: boolean): void {
    this.labelsOn = v;
    for (const l of this.labels) l.visible = v;
  }
  update(dt: number, t: number): void {
    this.k += Math.sign(this.target - this.k) * Math.min(Math.abs(this.target - this.k), dt / 3.2);
    this.sat.setDeploy(ease(this.k));
    if (this.labels[0]) this.labels[0].visible = this.labelsOn && this.k > 0.95;
    if (this.spin) this.holder.rotation.y = Math.sin(t * 0.25) * 0.5;
    const pulse = 3 + Math.sin(t * 4) * 1.5;
    for (const l of this.sat.lasers) ((l.material as THREE.MeshStandardMaterial).emissiveIntensity = pulse);
  }
}

export class SatelliteExp implements Experience {
  constructor(private ex: SatelliteExhibit, private at: Local) {}
  enter(x: ExperienceCtx): void {
    x.panel.text(TEXT.sat.desc);
    const row = document.createElement('div');
    row.className = 'mk-exp-row';
    x.panel.body.appendChild(row);
    row.append(
      x.panel.button(TEXT.sat.close, () => {
        this.ex.target = 0;
        sfx('whoosh', 0.5);
      }),
      x.panel.button(
        TEXT.sat.open,
        () => {
          this.ex.target = 1;
          sfx('whoosh', 0.5);
        },
        true
      )
    );
    const list = x.panel.text(TEXT.sat.parts.map(([a, b]) => `${a} — ${b}`), 'mk-exp-small');
    void list;
    this.ex.spin = false;
    this.ex.face();
    this.ex.showLabels(true);
    x.focus({ pos: this.at(0.85, 1.5, 2.9), target: this.at(0.75, 1.05, 0) });
    x.setOrbitLimits(1.6, 5.5);
  }
  update(): void {}
  exit(): void {
    this.ex.spin = true;
    this.ex.target = 1;
    this.ex.showLabels(false);
  }
}

// ═════════ 2. 스타십 위성 내보내기 ═════════

interface Flying {
  obj: THREE.Group;
  t: number;
  v: THREE.Vector3;
  spin: THREE.Vector3;
}

export class DeployExhibit {
  readonly object = new THREE.Group();
  readonly ship: ShipModel;
  private holder = new THREE.Group();
  private sats: Flying[] = [];
  private clock = 0;
  private playing = false;
  private door = 0;
  auto = true;
  private glow: THREE.Sprite;
  constructor() {
    this.object.add(post(0.85, 0.03));
    // 우주선을 눕혀(코 = +x) 받침 위에. 문은 +z(앞)
    this.ship = ship(0.3);
    this.ship.group.rotation.z = -Math.PI / 2;
    this.ship.group.position.set(-0.95, 0, 0);
    this.holder.add(this.ship.group);
    const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 10, 32, Math.PI), darkMetal({ color: 0x3a3f46 }));
    cradle.rotation.y = Math.PI / 2;
    cradle.rotation.z = Math.PI;
    cradle.position.set(0, 0, 0);
    this.holder.add(cradle);
    this.holder.position.y = 1.0;
    this.holder.rotation.x = 0.12;
    this.object.add(this.holder);
    for (let i = 0; i < 8; i++) {
      const s = flatSat(0.22);
      s.visible = false;
      this.holder.add(s);
      this.sats.push({ obj: s, t: -1, v: new THREE.Vector3(), spin: new THREE.Vector3() });
    }
    this.glow = glowSprite(0xbfe8ff, 0.5, 0);
    this.holder.add(this.glow);
  }
  /** 문 열고 한 기씩 내보내기 */
  play(): void {
    this.playing = true;
    this.clock = 0;
    for (const s of this.sats) {
      s.t = -1;
      s.obj.visible = false;
    }
  }
  private doorWorld(out: THREE.Vector3): THREE.Vector3 {
    // 우주선 좌표의 문 자리 → holder 좌표
    out.copy(this.ship.doorPos).applyEuler(this.ship.group.rotation).add(this.ship.group.position);
    return out;
  }
  update(dt: number): void {
    if (this.auto && !this.playing) {
      this.clock += dt;
      if (this.clock > 3) this.play();
    }
    if (!this.playing) {
      this.door = Math.max(0, this.door - dt * 0.8);
      this.ship.setDoor(ease(this.door));
      return;
    }
    this.clock += dt;
    this.door = Math.min(1, this.door + dt * 0.8);
    this.ship.setDoor(ease(this.door));
    const d0 = this.doorWorld(new THREE.Vector3());
    this.glow.position.copy(d0);
    (this.glow.material as THREE.SpriteMaterial).opacity = this.door * 0.35;
    let alive = 0;
    this.sats.forEach((s, i) => {
      const start = 1.3 + i * 0.9;
      if (s.t < 0 && this.clock > start) {
        s.t = 0;
        s.obj.visible = true;
        s.obj.position.copy(d0);
        s.obj.rotation.set(Math.PI / 2 - 0.3, 0, 0); // 전지판 면이 앞(보는 쪽)을 보게
        // 문 앞에 겹쳐 보이지 않게: 보는 사람 쪽(+z)만이 아니라 위·꼬리 쪽으로도 밀려 나가 한 기씩 줄지어 흩어진다
        s.v.set(-0.16 - Math.random() * 0.05, 0.17 + Math.random() * 0.05, 0.12 + Math.random() * 0.04);
        s.spin.set((Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.2);
      }
      if (s.t >= 0) {
        s.t += dt;
        s.obj.position.addScaledVector(s.v, dt);
        s.obj.rotation.x += s.spin.x * dt;
        s.obj.rotation.y += s.spin.y * dt;
        s.obj.rotation.z += s.spin.z * dt;
        const fade = 1 - Math.max(0, (s.t - 3.4) / 1.0);
        s.obj.scale.setScalar(Math.max(0.001, fade));
        if (fade <= 0) s.obj.visible = false;
        else alive++;
      }
    });
    if (this.clock > 1.3 + this.sats.length * 0.9 + 4.6 && alive === 0) {
      this.playing = false;
      this.clock = 0;
    }
  }
}

export class DeployExp implements Experience {
  constructor(private ex: DeployExhibit, private at: Local) {}
  enter(x: ExperienceCtx): void {
    x.panel.text(TEXT.deploy.desc);
    const c1 = x.panel.card();
    c1.set(...TEXT.deploy.cards[0]!);
    const c2 = x.panel.card();
    c2.set(...TEXT.deploy.cards[1]!);
    x.panel.button(
      TEXT.deploy.go,
      () => {
        this.ex.play();
        sfx('whoosh', 0.6);
      },
      true
    );
    x.panel.text(TEXT.deploy.note, 'mk-exp-note');
    x.panel.text(TEXT.deploy.scale, 'mk-exp-small');
    this.ex.auto = false;
    this.ex.play();
    x.focus({ pos: this.at(0.7, 1.45, 2.7), target: this.at(0, 1.0, 0.35) });
    x.setOrbitLimits(1.4, 5);
  }
  update(): void {}
  exit(): void {
    this.ex.auto = true;
  }
}

// ═════════ 3. 다 쓴 위성의 재진입 ═════════

export class ReentryExhibit {
  readonly object = new THREE.Group();
  readonly earth: Earth;
  private sat: THREE.Group;
  private plasma: THREE.Sprite;
  private sparks: Particles;
  private trail: THREE.Line;
  private trailPts: THREE.Vector3[] = [];
  private t = 0;
  stage = 0;
  playing = false;
  auto = true;
  onStage: ((i: number) => void) | null = null;
  private center = new THREE.Vector3(0, -1.25, 0);
  private readonly RE = 1.6;
  constructor(tex: EarthTextures, sun: THREE.Vector3) {
    // 받침 위로 솟은 지구 일부(구 모자) — 꼭대기에 유럽·북아프리카가 보이게
    this.earth = new Earth(this.RE, tex, { seg: 96, cap: Math.acos(1.25 / this.RE) - 0.01, night: 1.3, center: [12, 42] });
    this.earth.group.position.copy(this.center);
    this.earth.setSun(sun);
    this.object.add(this.earth.group);
    const s = satellite({ L: 0.16, segs: 4, simple: true });
    this.sat = s.group;
    this.object.add(this.sat);
    this.plasma = glowSprite(0xffa040, 0.5, 0);
    // 큰 불빛 판이 지구 표면을 뚫고 지나가며 잘린 경계(날카로운 선)가 보이지 않게 깊이 검사를 끈다
    (this.plasma.material as THREE.SpriteMaterial).depthTest = false;
    this.object.add(this.plasma);
    this.sparks = new Particles({ kind: 'glow', count: 160, color: 0xffb060, life: [0.4, 1.1], size: [0.05, 0.01], rate: 220, velocity: [0, 0, 0], spread: 0.25, gravity: -0.05, drag: 1.2, radius: 0.02, opacity: 1 });
    this.sparks.emitting = false;
    this.object.add(this.sparks);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(40 * 3), 3));
    this.trail = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.trail.frustumCulled = false;
    this.object.add(this.trail);
    this.place(0);
  }
  /** s = 지구 중심에서 떨어진 거리(1 = 지표면 반지름) */
  private pos(phi: number, s: number, out: THREE.Vector3): THREE.Vector3 {
    const e = 1.12; // 중심에서 올려다보는 각(rad) — 받침 위 둥근 지구 윗부분을 돈다(가장자리 0.9 보다 안쪽)
    return out.set(Math.cos(e) * Math.cos(phi) * s, Math.sin(e) * s, Math.cos(e) * Math.sin(phi) * s).add(this.center);
  }
  play(): void {
    this.playing = true;
    this.t = 0;
    this.trailPts = [];
    this.setStage(1);
  }
  private setStage(i: number): void {
    if (i !== this.stage) {
      this.stage = i;
      this.onStage?.(i);
    }
  }
  private place(t: number): number {
    // 0~2.5초: 궤도 그대로, 2.5~8초: 낮아짐, 8초 넘어 대기 진입
    const RE = this.RE;
    const s0 = RE * 1.42;
    let s = s0;
    if (this.playing) {
      const k = Math.min(1, Math.max(0, (t - 2) / 7.5));
      s = s0 - (s0 - RE * 1.0) * (k * k * (3 - 2 * k));
    }
    const phi = 4.0 + t * 0.55; // 타는 때(약 7~8초)에 보는 사람 쪽(앞)을 지나게
    const p = this.pos(phi, s, new THREE.Vector3());
    const ahead = this.pos(phi + 0.05, s, new THREE.Vector3());
    this.sat.position.copy(p);
    this.sat.lookAt(ahead);
    this.sat.rotateY(Math.PI / 2);
    return s / RE;
  }
  update(dt: number, t: number): void {
    this.earth.tickClouds(dt);
    if (!this.playing) {
      this.t += dt;
      this.place(this.t);
      this.sat.visible = true;
      this.sat.scale.setScalar(1);
      (this.plasma.material as THREE.SpriteMaterial).opacity = 0;
      this.sparks.emitting = false;
      this.sparks.update(dt);
      (this.trail.material as THREE.Material).opacity = 0;
      if (this.auto && this.t > 4) this.play();
      return;
    }
    this.t += dt;
    const h = this.place(this.t); // 지구 반지름 배율
    if (this.t > 2) this.setStage(2);
    // 대기에 들어오면 불덩이(약 2초 동안 점점 밝아지며 타는 모습이 보이게)
    const heat = Math.min(1, Math.max(0, (1.14 - h) / 0.07));
    if (heat > 0.05) this.setStage(3);
    (this.plasma.material as THREE.SpriteMaterial).opacity = heat * (0.85 + Math.sin(t * 40) * 0.15);
    this.plasma.position.copy(this.sat.position);
    this.plasma.scale.setScalar(0.25 + heat * 0.75);
    this.sparks.position.copy(this.sat.position);
    this.sparks.emitting = heat > 0.2;
    this.sparks.rate = heat;
    this.sparks.update(dt);
    const melt = Math.min(1, Math.max(0, (1.08 - h) / 0.05)); // 땅에 닿기 전(대기 높은 곳)에 다 타 없어진다
    this.sat.scale.setScalar(Math.max(0.001, 1 - melt));
    // 꼬리
    if (heat > 0.05) {
      this.trailPts.push(this.sat.position.clone());
      if (this.trailPts.length > 40) this.trailPts.shift();
    }
    const pa = (this.trail.geometry as THREE.BufferGeometry).attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 40; i++) {
      const q = this.trailPts[Math.max(0, Math.min(this.trailPts.length - 1, i))] ?? this.sat.position;
      pa.setXYZ(i, q.x, q.y, q.z);
    }
    pa.needsUpdate = true;
    (this.trail.material as THREE.LineBasicMaterial).opacity = heat > 0.05 ? 0.85 : Math.max(0, (this.trail.material as THREE.LineBasicMaterial).opacity - dt);
    if (melt >= 1) {
      this.setStage(4);
      this.sat.visible = false;
      (this.plasma.material as THREE.SpriteMaterial).opacity = 0;
    }
    if (this.t > 14.5) {
      this.playing = false;
      this.t = 0;
      this.trailPts = [];
      this.sat.visible = true;
      this.setStage(0);
    }
  }
}

export class ReentryExp implements Experience {
  private cards: HTMLElement[] = [];
  constructor(private ex: ReentryExhibit, private at: Local) {}
  enter(x: ExperienceCtx): void {
    x.panel.text(TEXT.reentry.desc);
    const wrap = document.createElement('ol');
    wrap.className = 'mk-exp-text mk-exp-small';
    wrap.style.paddingLeft = '1.2em';
    this.cards = TEXT.reentry.stages.map((s) => {
      const li = document.createElement('li');
      li.textContent = s;
      li.style.opacity = '0.45';
      li.style.transition = 'opacity .3s, color .3s';
      wrap.appendChild(li);
      return li;
    });
    x.panel.body.appendChild(wrap);
    x.panel.button(
      TEXT.reentry.go,
      () => {
        this.ex.play();
        sfx('whoosh', 0.6);
      },
      true
    );
    x.panel.text(TEXT.reentry.why, 'mk-exp-note');
    x.panel.text(TEXT.reentry.note, 'mk-exp-small');
    this.ex.auto = false;
    this.ex.onStage = (i) => this.mark(i);
    this.ex.play();
    this.mark(this.ex.stage);
    x.focus({ pos: this.at(1.3, 1.55, 2.7), target: this.at(0, 0.35, 0) });
    x.setOrbitLimits(1.4, 5);
  }
  private mark(i: number): void {
    this.cards.forEach((c, k) => {
      c.style.opacity = k + 1 === i ? '1' : k + 1 < i ? '0.75' : '0.45';
      c.style.color = k + 1 === i ? '#ffd08a' : '';
    });
  }
  update(): void {}
  exit(): void {
    this.ex.auto = true;
    this.ex.onStage = null;
    this.cards = [];
  }
}

// ═════════ 4. 휴대폰 직접 연결 ═════════

export class PhoneExhibit {
  readonly object = new THREE.Group();
  private ph: PhoneModel;
  private beamPhone: Beam;
  private beamDish: Beam;
  private wifi: THREE.Mesh;
  private satPos = new THREE.Vector3(0, 2.05, -0.15);
  mode = 0;
  auto = true;
  private clock = 0;
  private coneP: THREE.Mesh;
  private coneD: THREE.Mesh;
  private sat: SatModel;
  constructor() {
    // 위성(높은 받침 위 작은 모형)
    const tall = post(1.9, 0.018);
    tall.position.set(0, 0, -0.15);
    this.object.add(tall);
    this.sat = satellite({ L: 0.34, segs: 4, simple: true });
    this.sat.group.position.copy(this.satPos).add(new THREE.Vector3(-0.22, 0.05, 0));
    this.object.add(this.sat.group);
    // 휴대폰(받침에 세움)
    this.ph = phone(0.42);
    this.ph.group.position.set(0.42, 0.33, 0.35);
    this.ph.group.rotation.set(-0.12, -0.35, 0);
    this.object.add(this.ph.group);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.12), darkMetal({ color: 0x2c3138 }));
    stand.position.set(0.42, 0.05, 0.38);
    stand.rotation.y = -0.35;
    this.object.add(stand);
    // 집(지붕 위 접시)
    const hs = house(0.6);
    hs.group.position.set(-0.45, 0, 0.25);
    hs.group.rotation.y = 0.4;
    this.object.add(hs.group);
    const dishTop = hs.dishTop.clone().applyEuler(hs.group.rotation).add(hs.group.position);
    const phoneTop = new THREE.Vector3(0.42, 0.56, 0.35);
    this.beamPhone = new Beam(this.satPos, phoneTop, { radius: 0.012, color: 0x7fe8ff, pulse: 1.6 });
    this.beamDish = new Beam(this.satPos, dishTop, { radius: 0.012, color: 0x7fe8ff, pulse: 1.6 });
    this.object.add(this.beamPhone, this.beamDish);
    // 위성 전파가 땅에 퍼지는 원뿔
    const mk = (to: THREE.Vector3): THREE.Mesh => {
      const d = new THREE.Vector3().subVectors(to, this.satPos);
      const c = lightCone(d.length(), 0.22, 0x7fe8ff, 0.18, 0.02);
      c.position.copy(this.satPos);
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize());
      this.object.add(c);
      return c;
    };
    this.coneP = mk(phoneTop);
    this.coneD = mk(dishTop);
    // 집 안 와이파이 고리(접시 모드)
    const wm = emissive(0x7fe8ff, 3);
    wm.transparent = true;
    this.wifi = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.006, 6, 40), wm);
    this.wifi.position.copy(hs.group.position).add(new THREE.Vector3(0, 0.2, 0.3));
    this.object.add(this.wifi);
    const pool = lightPool(0.5, 0x7fe8ff, 0.25);
    pool.position.set(0.42, 0.01, 0.35);
    this.object.add(pool);
    this.setMode(0);
  }
  setMode(m: number): void {
    this.mode = m;
    this.beamPhone.visible = this.coneP.visible = m === 1;
    this.beamDish.visible = this.coneD.visible = this.wifi.visible = m === 0;
    this.ph.setScreen(m === 1 ? TEXT.phone.screen : [], m === 1, m === 1 ? 4 : 0);
  }
  update(dt: number, t: number): void {
    if (this.auto) {
      this.clock += dt;
      if (this.clock > 5) {
        this.clock = 0;
        this.setMode(1 - this.mode);
      }
    }
    this.beamPhone.update(dt, t);
    this.beamDish.update(dt, t);
    this.wifi.scale.setScalar(1 + ((t * 0.8) % 1) * 1.5);
    (this.wifi.material as THREE.MeshStandardMaterial).opacity = 1 - ((t * 0.8) % 1);
    for (const l of this.sat.lasers) ((l.material as THREE.MeshStandardMaterial).emissiveIntensity = 3 + Math.sin(t * 5) * 1.5);
  }
}

export class PhoneExp implements Experience {
  constructor(private ex: PhoneExhibit, private at: Local) {}
  enter(x: ExperienceCtx): void {
    x.panel.text(TEXT.phone.desc);
    const note = x.panel.text(TEXT.phone.dishNote, 'mk-exp-note');
    x.panel.choices(
      TEXT.phone.modes,
      (i) => {
        this.ex.setMode(i);
        note.querySelector('p')!.textContent = i === 1 ? TEXT.phone.phoneNote : TEXT.phone.dishNote;
        sfx('blip', 0.6);
      },
      1
    );
    this.ex.auto = false;
    this.ex.setMode(1);
    note.querySelector('p')!.textContent = TEXT.phone.phoneNote;
    x.focus({ pos: this.at(0.7, 1.35, 3.0), target: this.at(0, 0.95, 0) });
    x.setOrbitLimits(1.4, 4.5);
  }
  update(): void {}
  exit(): void {
    this.ex.auto = true;
  }
}

// ═════════ 5. 전시대 위 작은 모형(큰 체험으로 들어가는 전시대) ═════════

/** 연결해 보기: 홀로그램 지구 + 위성 껍질 */
export class ConnectModel {
  readonly object = new THREE.Group();
  readonly earth: Earth;
  readonly sats: Constellation;
  constructor(tex: EarthTextures, sun: THREE.Vector3) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.16, 40), darkMetal({ color: 0x1d2128, rough: 0.25 }));
    base.position.y = 0.08;
    this.object.add(base);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.19, 40), emissive(CYAN2, 3));
    lens.rotation.x = -Math.PI / 2;
    lens.position.y = 0.161;
    this.object.add(lens);
    const up = lightCone(0.5, 0.42, CYAN2, 0.25, 0.19);
    up.rotation.x = Math.PI;
    up.position.y = 0.165;
    this.object.add(up);
    this.earth = new Earth(0.45, tex, { seg: 64, night: 1.4 });
    this.earth.group.position.y = 1.05;
    this.earth.group.rotation.z = 0.41;
    this.earth.setSun(sun);
    this.object.add(this.earth.group);
    this.sats = new Constellation(0.45, { shells: [0, 3], density: 0.45, size: 0.012, minPx: 1.6, maxPx: 4, period: 18 });
    this.sats.setSun(sun);
    this.earth.group.add(this.sats.group);
  }
  update(dt: number, t: number, r: THREE.WebGLRenderer): void {
    this.earth.setSpin(t * 0.05, dt);
    this.sats.update(dt, r);
  }
}

/** 높이와 지연: 실제 비례 막대(지구 반지름 0.28 m → 정지궤도 1.58 m 위) */
export function latencyModel(tex: EarthTextures, sun: THREE.Vector3): { object: THREE.Group; earth: Earth; tick(t: number, dt: number): void } {
  const g = new THREE.Group();
  const r = 0.28;
  const e = new Earth(r, tex, { seg: 48, night: 1.4 });
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.14, 24), darkMetal({ color: 0x23272d }));
  stand.position.y = 0.07;
  g.add(stand);
  e.group.position.y = 0.14 + r;
  e.setSun(sun);
  g.add(e.group);
  const geoH = (36000 / 6371) * r;
  const top = 0.14 + r * 2 + geoH - r;
  // 눈금 기둥(지구 꼭대기 → 정지궤도 높이)
  const y0 = 0.14 + 2 * r;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, top - y0 + r, 8), emissive(CYAN2, 1.6));
  rod.position.set(0, y0 + (top - y0 + r) / 2, 0);
  g.add(rod);
  // 눈금(한 메시로 합침)
  const tkGeo: THREE.BufferGeometry[] = [];
  for (let i = 1; i <= 6; i++) tkGeo.push(new THREE.BoxGeometry(0.06, 0.004, 0.004).translate(0, y0 + ((top + r - y0) * i) / 6, 0));
  const ticks = new THREE.Mesh(mergeGeometries(tkGeo), emissive(CYAN2, 1.2));
  tkGeo.forEach((q) => q.dispose());
  g.add(ticks);
  const leo = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), emissive(0xdff8ff, 5));
  leo.position.set(0, 0.14 + r + r * (1 + 550 / 6371), 0);
  g.add(leo);
  const geo = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), emissive(0xffd36a, 5));
  geo.position.set(0, 0.14 + r + r * (1 + 36000 / 6371), 0);
  g.add(geo);
  const l1 = label(TEXT.latency.leo, 0.07, '#bff8ff');
  l1.position.set(0.2, leo.position.y + 0.04, 0);
  g.add(l1);
  const l2 = label(TEXT.latency.geo, 0.07, '#ffe7a8');
  l2.position.set(0.24, geo.position.y, 0);
  g.add(l2);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * (1 + 550 / 6371), 0.003, 6, 64), emissive(0xdff8ff, 2));
  ring.rotation.x = Math.PI / 2 - 0.3;
  ring.position.copy(e.group.position);
  g.add(ring);
  return {
    object: g,
    earth: e,
    tick(t: number, dt: number) {
      e.setSpin(t * 0.08, dt);
      ring.rotation.z = t * 0.6;
    }
  };
}

/** 위상 배열: 접시 안테나 + 위성을 따라 꺾이는 빔 + 지나가는 위성(아치 받침 위) */
export class PhasedModel {
  readonly object = new THREE.Group();
  private beam: THREE.Mesh;
  private satDot: THREE.Group;
  private origin: THREE.Vector3;
  private readonly arcR = 1.05;
  constructor() {
    const d = dishTerminal(0.6, 0);
    this.object.add(d.group);
    this.origin = new THREE.Vector3(0, 0.6 * 0.62 + 0.03, 0);
    // 아치(위성이 지나가는 길을 보여 주는 가는 금속 띠)
    const arch = new THREE.Mesh(new THREE.TorusGeometry(this.arcR, 0.008, 6, 64, Math.PI * 0.72), stainless({ rough: 0.3 }));
    arch.rotation.z = Math.PI * 0.14;
    arch.position.copy(this.origin);
    this.object.add(arch);
    for (const s of [-1, 1]) {
      const a = Math.PI / 2 + s * Math.PI * 0.36;
      const foot = new THREE.Vector3(Math.cos(a) * this.arcR, Math.sin(a) * this.arcR, 0).add(this.origin);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, foot.y, 8), darkMetal());
      leg.position.set(foot.x, foot.y / 2, 0);
      this.object.add(leg);
    }
    this.satDot = new THREE.Group();
    const s = satellite({ L: 0.16, segs: 3, simple: true });
    this.satDot.add(s.group);
    this.satDot.add(glowSprite(0xdff8ff, 0.18, 0.6));
    this.object.add(this.satDot);
    this.beam = lightCone(this.arcR * 0.96, 0.1, 0x7fe8ff, 0.5, 0.05);
    this.beam.position.copy(this.origin);
    this.object.add(this.beam);
  }
  update(_dt: number, t: number): void {
    const a = Math.PI / 2 + Math.sin(t * 0.45) * Math.PI * 0.3;
    const p = new THREE.Vector3(Math.cos(a) * this.arcR, Math.sin(a) * this.arcR, 0).add(this.origin);
    this.satDot.position.copy(p);
    this.satDot.position.z = 0.03;
    const dir = p.clone().sub(this.origin).normalize();
    this.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  }
}
