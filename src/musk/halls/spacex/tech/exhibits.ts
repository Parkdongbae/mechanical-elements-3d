// 기술실 전시(PRD 4-2 C): 엔진 33기 배치, 추진제 탱크 단면, 핫 스테이징, 벨리 플롭과 플랩, 열 차폐 타일, 그리드 핀,
// 메카질라 젓가락 팔, 재사용. 랩터 단면은 raptor.ts.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx } from '../../../types';
import { TEXT } from '../data';
import { buildRocket, bellGeometry, rings, gridFinGeometry, setFlaps, setLegs, type RocketModel } from '../rockets';
import { type Ctx, plinth, light, bakeInstances, smooth } from './common';
import { Flame, FlowDots, lightPool } from '../../../kit/fx';
import { darkMetal, stainless, glass } from '../../../kit/mats';
import { mergeStatic } from '../../../kit/merge';
import { css, radialTexture } from '../../../kit/text';

export interface Exhibit {
  update(dt: number, t: number): void;
}

const LOX = 0x5fb8ff;
const CH4 = 0xffa64d;
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 작은 모형: 재질 수를 줄여(이름 바꿔 모으기) 합친다. keep 은 따로 움직이는 부분 */
function slimMerge(c: Ctx, root: THREE.Object3D, rename: Record<string, string>, keep: THREE.Object3D[] = []): void {
  bakeInstances(root);
  c.P.canon(root, rename);
  mergeStatic(root, keep);
}

const SMALL: Record<string, string> = { 'rk:steelDark': 'rk:steel', 'rk:black': 'rk:engine', 'rk:white': 'rk:white' };

// ───────── 1. 엔진 33기 배치 ─────────

class Engines33Exp implements Experience {
  constructor(private ex: Engines33) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.engines33;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    x.panel.text(T.ringNote, 'mk-exp-note');
    x.panel.choices(T.rings, (i) => (this.ex.mode = i), 3);
    this.ex.mode = 3;
    const [px, pz] = this.ex.pos;
    x.focus({ pos: [px + 0.4, 2.7, pz + 3.2], target: [px, 1.45, pz] });
    x.setOrbitLimits(1.8, 6);
  }
  update(): void {}
  exit(): void {
    this.ex.mode = -1;
  }
}

export class Engines33 implements Exhibit {
  /** -1 = 저절로 돌아가며, 0 안·1 가운데·2 바깥·3 모두 */
  mode = -1;
  private glows: THREE.InstancedMesh;
  private groups: number[] = [];
  private col = new THREE.Color();
  constructor(c: Ctx, readonly pos: [number, number]) {
    const [px, pz] = pos;
    plinth(c, px, pz, 1.6, 0.3);
    const S = 1 / 4;
    const R = 4.5 * S;
    const obj = new THREE.Group();
    // 부스터 아래 토막(1/4) — 바닥이 앞 위를 보게 기울임
    const seg = new THREE.Group();
    const steel = c.P.get('sx:shellSteel', () => {
      const m = stainless({ rough: 0.3 });
      m.side = THREE.DoubleSide;
      return m;
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1.1, 64, 1, true), steel);
    body.position.y = 0.25 + 0.55;
    seg.add(body);
    const shield = new THREE.Mesh(new THREE.CircleGeometry(R - 0.03, 64), c.P.get('sx:shield', () => darkMetal({ color: 0x17191d, rough: 0.7 })));
    shield.rotation.x = Math.PI / 2;
    shield.position.y = 0.26;
    seg.add(shield);
    const top = new THREE.Mesh(new THREE.CircleGeometry(R, 64), c.M.plinth);
    top.rotation.x = -Math.PI / 2;
    top.position.y = 1.35;
    seg.add(top);
    const spots = rings(
      [
        [0.95 * S, 3, Math.PI / 2],
        [2.5 * S, 10, 0],
        [3.85 * S, 20, Math.PI / 20]
      ],
      0
    );
    const bell = bellGeometry(0.65 * S, 3.1 * S, 'raptor');
    const eng = new THREE.InstancedMesh(bell, c.P.get('rk:engine', () => darkMetal({ color: 0x5b5751, rough: 0.5 })), spots.length);
    const glowGeo = new THREE.CircleGeometry(0.45 * S, 20);
    glowGeo.rotateX(Math.PI / 2);
    this.glows = new THREE.InstancedMesh(glowGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), spots.length);
    const m4 = new THREE.Matrix4();
    spots.forEach(([x, , z], i) => {
      m4.makeTranslation(x, 0, z);
      eng.setMatrixAt(i, m4);
      m4.makeTranslation(x, 0.12 * S, z);
      this.glows.setMatrixAt(i, m4);
      this.glows.setColorAt(i, new THREE.Color(0));
      this.groups.push(i < 3 ? 0 : i < 13 ? 1 : 2);
    });
    this.glows.renderOrder = 5;
    seg.add(eng, this.glows);
    // 기울이기: 아래(-y)가 앞(+z) 위를 보게
    seg.rotation.x = -2.094;
    seg.position.set(0, 1.55, -0.35);
    obj.add(seg);
    // 받침 요크(정적)
    const yoke = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.3, 16), c.M.frame);
    post.position.set(0, 0.65, -0.95);
    const cradle = new THREE.Mesh(new THREE.TorusGeometry(R + 0.06, 0.05, 8, 48, Math.PI), c.M.frame);
    cradle.rotation.x = -2.094 + Math.PI / 2;
    cradle.position.set(0, 1.55, -0.35);
    cradle.rotation.z = Math.PI;
    yoke.add(post, cradle);
    yoke.position.set(px, 0.3, pz);
    c.statics.add(yoke);
    obj.position.y = 0.3;
    c.kit.station({ id: 'engine-33', title: TEXT.engines33.title, pos, object: obj, pedestal: 'none', collide: 0, spot: false, reach: 3.2, bubbleY: 2.9, experience: new Engines33Exp(this) });
    light(c, [px + 1.5, 11.5, pz + 4.5], [px, 1.4, pz], { intensity: 420, angle: 0.3 });
  }
  update(_dt: number, t: number): void {
    const m = this.mode >= 0 ? this.mode : Math.floor(t / 1.6) % 4;
    const flick = 0.85 + 0.15 * Math.sin(t * 30);
    for (let i = 0; i < this.groups.length; i++) {
      const on = m === 3 || this.groups[i] === m;
      const k = on ? flick : 0;
      this.col.setRGB(0.3 * k, 0.42 * k, 0.75 * k);
      if (m === 3 && on) this.col.setRGB(0.75 * k, 0.5 * k, 0.32 * k);
      this.glows.setColorAt(i, this.col);
    }
    if (this.glows.instanceColor) this.glows.instanceColor.needsUpdate = true;
  }
}

// ───────── 2. 추진제 탱크 단면 ─────────

class TankExp implements Experience {
  constructor(private ex: TankCutaway) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.tank;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    x.panel.slider({ label: T.slider, min: 0, max: 100, value: 0, format: (v) => `${v}%`, ends: T.ends as [string, string], onInput: (v) => (this.ex.burn = v / 100) });
    const leg = x.panel.text('', 'mk-exp-small');
    leg.innerHTML = `<span style="color:${css(LOX)}">●</span> ${T.legendLox} &nbsp; <span style="color:${css(CH4)}">●</span> ${T.legendCh4}`;
    x.panel.text(T.note, 'mk-exp-small');
    this.ex.burn = 0;
    this.ex.live = true;
    const [px, pz] = this.ex.pos;
    x.focus({ pos: [px + 1.2, 4.0, pz + 5.2], target: [px, 3.4, pz] });
    x.setOrbitLimits(2, 9);
  }
  update(): void {}
  exit(): void {
    this.ex.live = false;
    this.ex.burn = 0.25;
  }
}

export class TankCutaway implements Exhibit {
  burn = 0.25;
  live = false;
  private ch4: THREE.Group;
  private lox: THREE.Group;
  private dots: FlowDots[] = [];
  private flame: Flame;
  constructor(c: Ctx, readonly pos: [number, number]) {
    const [px, pz] = pos;
    plinth(c, px, pz, 1.0, 0.3);
    const S = 1 / 12;
    const R = 4.5 * S;
    const H = 71 * S;
    const B = 0.9; // 받침대 높이(부스터 엔진 출구)
    const obj = new THREE.Group();
    obj.position.y = 0.3;
    const st = new THREE.Group();
    // 받침대: 고리 탁자 + 다리 6개
    const table = new THREE.Mesh(new THREE.TorusGeometry(R + 0.08, 0.05, 8, 40), c.M.frame);
    table.rotation.x = Math.PI / 2;
    table.position.y = B + 0.05;
    st.add(table);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, B + 0.05, 0.06), c.M.frame);
      leg.position.set(Math.cos(a) * (R + 0.08), (B + 0.05) / 2, Math.sin(a) * (R + 0.08));
      st.add(leg);
    }
    // 겉 껍질(뒤쪽 반) + 잘린 면 띠
    const steel = c.P.get('sx:shellSteel', () => {
      const m = stainless({ rough: 0.3 });
      m.side = THREE.DoubleSide;
      return m;
    });
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H - 0.1, 48, 1, true, Math.PI / 2, Math.PI), steel);
    shell.position.y = B + 0.1 + (H - 0.1) / 2;
    st.add(shell);
    const cut = c.P.get('sx:cut', () => new THREE.MeshStandardMaterial({ color: 0xc8643a, roughness: 0.45, metalness: 0.5, emissive: 0x3a1206, side: THREE.DoubleSide }));
    for (const sx of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.02, H - 0.1, 0.004), cut);
      edge.position.set(sx * (R - 0.01), shell.position.y, 0);
      st.add(edge);
    }
    // 탱크 칸막이(공동 돔 자리)·위아래 덮개
    const y0 = B + 0.35;
    const yMid = B + 2.75;
    const yTop = B + H - 0.45;
    for (const y of [y0, yMid, yTop]) {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.005, R - 0.005, 0.03, 32, 1, false, Math.PI / 2, Math.PI), cut);
      d.position.y = y;
      st.add(d);
    }
    // 1/12 엔진 33기
    const spots = rings(
      [
        [0.95 * S, 3, Math.PI / 2],
        [2.5 * S, 10, 0],
        [3.85 * S, 20, Math.PI / 20]
      ],
      B
    );
    const bell = bellGeometry(0.65 * S, 3.1 * S, 'raptor');
    const engMat = c.P.get('rk:engine', () => darkMetal({ color: 0x5b5751, rough: 0.5 }));
    for (const [x, y, z] of spots) {
      const e = new THREE.Mesh(bell, engMat);
      e.position.set(x, y, z);
      st.add(e);
    }
    st.position.set(px, 0.3, pz);
    c.statics.add(st);

    // 액체(뒤쪽 반 + 앞 자른 면). 아래를 기준으로 늘고 준다
    const liquid = (col: number, y: number, h: number): THREE.Group => {
      const g = new THREE.Group();
      g.position.y = y;
      const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, transparent: true, opacity: 0.62, roughness: 0.25, side: THREE.DoubleSide, depthWrite: false });
      const geo = mergeGeometries([
        new THREE.CylinderGeometry(R - 0.02, R - 0.02, h, 32, 1, true, Math.PI / 2, Math.PI).translate(0, h / 2, 0).toNonIndexed(),
        new THREE.PlaneGeometry((R - 0.02) * 2, h).translate(0, h / 2, 0).toNonIndexed(),
        new THREE.CircleGeometry(R - 0.02, 32, 0, Math.PI).rotateX(-Math.PI / 2).translate(0, h, 0).toNonIndexed()
      ])!;
      g.add(new THREE.Mesh(geo, mat));
      g.userData.h = h;
      obj.add(g);
      return g;
    };
    this.lox = liquid(LOX, y0 + 0.02, yMid - y0 - 0.04);
    this.ch4 = liquid(CH4, yMid + 0.02, yTop - yMid - 0.04);
    // 메탄 내림관(산소 탱크 한가운데를 지나 엔진으로)
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, yMid - B + 0.05, 16, 1, true), c.P.get('sx:glass', () => glass(0xbfd8ee, 0.22)));
    tube.position.set(0, (yMid + B) / 2, 0.05);
    tube.renderOrder = 3;
    obj.add(tube);
    // 흐름: 메탄(위 탱크 → 내림관 → 엔진 → 불꽃), 산소(아래 탱크 → 엔진 → 불꽃)
    const ch4Path = new THREE.CatmullRomCurve3([V(0.12, yMid + 1.4, 0.08), V(0.02, yMid + 0.2, 0.08), V(0, yMid - 0.4, 0.1), V(0, y0 + 0.3, 0.1), V(0, B + 0.05, 0.1), V(0.02, B - 0.6, 0.1)]);
    const loxPaths = [-1, 1].map((sx) => new THREE.CatmullRomCurve3([V(sx * 0.2, y0 + 1.6, 0.08), V(sx * 0.22, y0 + 0.5, 0.08), V(sx * 0.2, y0 - 0.1, 0.08), V(sx * 0.18, B + 0.02, 0.1), V(sx * 0.1, B - 0.6, 0.1)]));
    this.dots.push(new FlowDots(ch4Path, { count: 34, color: CH4, size: 0.08, speed: 0.9 }));
    for (const p of loxPaths) this.dots.push(new FlowDots(p, { count: 26, color: LOX, size: 0.08, speed: 0.9 }));
    for (const d of this.dots) obj.add(d);
    // 묶음 불꽃(체험 중 세게)
    this.flame = new Flame({ length: 0.75, radius: R * 0.92, core: 0xf6f0ff, outer: 0x8a7bff, diamonds: 3 });
    this.flame.position.y = B;
    obj.add(this.flame);
    c.kit.station({ id: 'propellant-tank', title: TEXT.tank.title, pos, object: obj, pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.6, experience: new TankExp(this) });
    light(c, [px + 2, 11.5, pz + 3.5], [px, 3.5, pz], { intensity: 380, angle: 0.34 });
  }
  update(dt: number, t: number): void {
    const b = this.burn;
    this.lox.scale.y = Math.max(0.03, 1 - b * 0.95);
    this.ch4.scale.y = Math.max(0.03, 1 - b * 0.95);
    const run = b < 0.99;
    this.flame.throttle = run ? (this.live ? 0.9 : 0.55) : 0;
    this.flame.update(dt, t);
    for (const d of this.dots) {
      d.visible = run;
      d.update(dt);
    }
    if (!this.live) {
      // 걷는 동안은 천천히 줄었다 다시 채워진다
      this.burn = 0.1 + 0.55 * (0.5 - 0.5 * Math.cos(t * 0.25));
    }
  }
}

// ───────── 3. 핫 스테이징 ─────────

class HotStagingExp implements Experience {
  private note: HTMLElement | null = null;
  private slider: { set(v: number): void } | null = null;
  private play = true;
  constructor(private ex: HotStaging) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.hotStaging;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.note = x.panel.card().el;
    this.slider = x.panel.slider({
      label: T.slider,
      min: 0,
      max: 100,
      value: 0,
      ends: T.ends as [string, string],
      format: (v) => `${v}%`,
      onInput: (v) => {
        this.play = false;
        this.ex.p = v / 100;
      }
    });
    x.panel.button('▶', () => {
      this.play = true;
      this.ex.p = 0;
    }, true);
    this.ex.live = true;
    this.ex.p = 0;
    this.play = true;
    const [px, pz] = this.ex.pos;
    x.focus({ pos: [px + 2.2, 3.1, pz + 6.2], target: [px + 0.7, 2.5, pz] });
    x.setOrbitLimits(1.6, 7);
  }
  update(dt: number): void {
    if (this.play) {
      this.ex.p = Math.min(1, this.ex.p + dt / 9);
      this.slider?.set(Math.round(this.ex.p * 100));
    }
    const ph = this.ex.phase();
    if (this.note) this.note.textContent = TEXT.hotStaging.phases[ph] ?? '';
  }
  exit(): void {
    this.ex.live = false;
    this.ex.p = 0;
  }
}

export class HotStaging implements Exhibit {
  p = 0;
  live = false;
  private m: RocketModel;
  private bFlame: Flame;
  private sFlame: Flame;
  private ringMat: THREE.MeshStandardMaterial | null = null;
  private shipY0: number;
  private vent: THREE.Mesh;
  constructor(c: Ctx, readonly pos: [number, number]) {
    const [px, pz] = pos;
    plinth(c, px, pz, 1.1, 0.3);
    const S = 1 / 30;
    const obj = new THREE.Group();
    obj.position.y = 0.3;
    const B = 0.55;
    // 발사대 탁자
    const st = new THREE.Group();
    const table = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 32), c.M.frame);
    table.rotation.x = Math.PI / 2;
    table.position.y = B;
    st.add(table);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, B, 0.04), c.M.frame);
      leg.position.set(Math.cos(a) * 0.2, B / 2, Math.sin(a) * 0.2);
      st.add(leg);
    }
    st.position.set(px, 0.3, pz);
    c.statics.add(st);
    this.m = buildRocket('starship2', S);
    this.m.group.position.y = B;
    obj.add(this.m.group);
    const ship = this.m.parts.ship!;
    const booster = this.m.parts.booster!;
    this.shipY0 = ship.position.y;
    // 링 재질만 따로(달아오름)
    booster.traverse((o) => {
      const mm = o as THREE.Mesh;
      if (mm.isMesh && (mm.material as THREE.Material).name === 'rk:ring') {
        const mat = (mm.material as THREE.MeshStandardMaterial).clone();
        mat.name = 'hs:ring';
        mm.material = mat;
        this.ringMat = mat;
      }
    });
    slimMerge(c, booster, SMALL, [ship]);
    slimMerge(c, ship, SMALL);
    // 불꽃(group 안 좌표 = 실물 m, 함께 1/30 로 줄어든다)
    this.bFlame = new Flame({ length: 15, radius: 4.2, core: 0xf6f0ff, outer: 0x8a7bff, diamonds: 4 });
    booster.add(this.bFlame);
    this.sFlame = new Flame({ length: 9, radius: 2.6, core: 0xfff2e0, outer: 0xff8a3a, diamonds: 0 });
    this.sFlame.position.y = 0;
    ship.add(this.sFlame);
    // 링 구멍으로 빠지는 불빛
    this.vent = new THREE.Mesh(
      new THREE.CylinderGeometry(4.9, 5.6, 1.4, 32, 1, true),
      new THREE.MeshBasicMaterial({ map: radialTexture(), color: 0xff7a2a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    this.vent.position.y = 71 - 0.9;
    booster.add(this.vent);
    this.update(0, 0);
    c.kit.station({ id: 'hot-staging', title: TEXT.hotStaging.title, pos, object: obj, pedestal: 'none', collide: 0, spot: false, reach: 2.9, bubbleY: 2.6, experience: new HotStagingExp(this) });
    light(c, [px + 2, 11.5, pz + 3.5], [px, 2.6, pz], { intensity: 420, angle: 0.3 });
  }
  phase(): number {
    const p = this.p;
    return p < 0.25 ? 0 : p < 0.45 ? 1 : p < 0.72 ? 2 : 3;
  }
  update(dt: number, t: number): void {
    const p = this.live ? this.p : 0;
    const ship = this.m.parts.ship!;
    // 부스터: 0~0.4 전력 → 0.5 까지 줄며 꺼짐
    this.bFlame.throttle = this.live ? (p < 0.3 ? 1 : 1 - smooth(0.3, 0.5, p)) : 0;
    // 우주선: 0.25 점화 → 끝까지
    const ign = this.live ? smooth(0.25, 0.32, p) : 0;
    this.sFlame.throttle = ign;
    const sep = smooth(0.4, 1, p);
    ship.position.y = this.shipY0 + sep * sep * 32; // 실물 m(×1/30)
    if (this.ringMat) this.ringMat.emissiveIntensity = ign * (1 - smooth(0.55, 0.75, p)) * 3.2;
    (this.vent.material as THREE.MeshBasicMaterial).opacity = ign * (1 - smooth(0.5, 0.7, p)) * 0.9;
    this.bFlame.update(dt, t);
    this.sFlame.update(dt, t);
  }
}

// ───────── 4. 벨리 플롭과 플랩 ─────────

class BellyExp implements Experience {
  private slider: { set(v: number): void } | null = null;
  private play = true;
  constructor(private ex: BellyFlop) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.bellyFlop;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.slider = x.panel.slider({
      label: T.slider,
      min: 0,
      max: 100,
      value: 0,
      ends: T.ends as [string, string],
      format: (v) => `${v}%`,
      onInput: (v) => {
        this.play = false;
        this.ex.p = v / 100;
      }
    });
    x.panel.button('▶', () => {
      this.play = true;
      this.ex.p = 0;
    }, true);
    x.panel.text(T.flapNote, 'mk-exp-small');
    this.ex.live = true;
    this.ex.p = 0;
    this.play = true;
    const [px, pz] = this.ex.pos;
    x.focus({ pos: [px + 0.6, 2.4, pz + 3.0], target: [px, 1.75, pz] });
    x.setOrbitLimits(1.4, 6);
  }
  update(dt: number): void {
    if (this.play) {
      this.ex.p = Math.min(1, this.ex.p + dt / 10);
      this.slider?.set(Math.round(this.ex.p * 100));
    }
  }
  exit(): void {
    this.ex.live = false;
  }
}

export class BellyFlop implements Exhibit {
  p = 0;
  live = false;
  private m: RocketModel;
  private pitch = new THREE.Group();
  private flame: Flame;
  private air: FlowDots[] = [];
  constructor(c: Ctx, readonly pos: [number, number]) {
    const [px, pz] = pos;
    plinth(c, px, pz, 1.1, 0.3);
    const S = 1 / 40;
    const obj = new THREE.Group();
    obj.position.y = 0.3;
    const PY = 1.45; // 받침 막대 끝(축 가운데)
    // 받침 막대(정적)
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.05, PY - 0.13, 12), c.M.frame);
    rod.position.set(px, 0.3 + (PY - 0.13) / 2, pz);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.05, 24), c.M.frame);
    foot.position.set(px, 0.325, pz);
    c.statics.add(rod, foot);
    this.m = buildRocket('ship', S);
    const yaw = new THREE.Group();
    yaw.rotation.y = 0.55;
    yaw.position.y = PY;
    const roll = new THREE.Group();
    roll.rotation.y = Math.PI / 2;
    this.m.group.position.y = -26 * S;
    roll.add(this.m.group);
    this.pitch.add(roll);
    yaw.add(this.pitch);
    obj.add(yaw);
    const flaps = this.m.parts.flaps!;
    for (const holder of flaps.children) {
      const hinge = holder.children[0]!;
      c.P.canon(hinge, { 'rk:steelDark': 'rk:tile' });
      mergeStatic(hinge);
    }
    slimMerge(c, this.m.group, SMALL, [flaps]);
    this.flame = new Flame({ length: 16, radius: 3.2, core: 0xf6f0ff, outer: 0x8a7bff, diamonds: 3 });
    this.m.parts.ship!.add(this.flame);
    // 배 아래에서 올라오는 공기(상대 바람) — 몸 둘레로 갈라진다
    for (const [k, sz] of [
      [-0.42, 1],
      [0, -1],
      [0.42, 1]
    ] as const) {
      const cv = new THREE.CatmullRomCurve3([V(k, PY - 0.95, 0), V(k, PY - 0.4, 0), V(k, PY - 0.2, sz * 0.05), V(k * 1.1, PY - 0.1, sz * 0.24), V(k * 1.2, PY + 0.2, sz * 0.4)]);
      const d = new FlowDots(cv, { count: 18, color: 0xbfe4ff, size: 0.05, speed: 0.9, opacity: 0.8 });
      d.rotation.y = 0.55;
      d.position.y = 0;
      this.air.push(d);
      obj.add(d);
    }
    c.kit.station({ id: 'belly-flop', title: TEXT.bellyFlop.title, pos, object: obj, pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.4, experience: new BellyExp(this) });
    light(c, [px + 1.5, 11.5, pz + 3.5], [px, 1.6, pz], { intensity: 380, angle: 0.24 });
  }
  update(dt: number, t: number): void {
    if (!this.live) this.p = (t / 12) % 1;
    const p = this.p;
    // 0~0.65 벨리 플롭(수평, 플랩이 자세를 잡으며 움직임) → 0.65~0.85 플립 → 서서 엔진
    const flip = smooth(0.65, 0.85, p);
    const wob = (1 - flip) * Math.sin(t * 1.7) * 0.06;
    this.pitch.rotation.z = -Math.PI / 2 * (1 - flip) + wob;
    const fwd = (1 - flip) * (0.25 + 0.2 * Math.sin(t * 1.7 + 0.8)) + flip * 1.2;
    const aft = (1 - flip) * (0.25 - 0.2 * Math.sin(t * 1.7 + 0.8)) + flip * 0.1;
    setFlaps(this.m, fwd, aft);
    this.flame.throttle = smooth(0.66, 0.74, p) * (1 - smooth(0.96, 1, p));
    this.flame.update(dt, t);
    for (const d of this.air) {
      d.visible = flip < 0.3;
      d.update(dt);
    }
  }
}

// ───────── 5. 열 차폐 타일 ─────────

class TilesExp implements Experience {
  constructor(private ex: HeatTiles) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.heatTiles;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    x.panel.slider({ label: T.slider, min: 0, max: 100, value: 0, ends: T.ends as [string, string], format: (v) => `${v}%`, onInput: (v) => (this.ex.heat = v / 100) });
    x.panel.text(T.note, 'mk-exp-small');
    this.ex.live = true;
    this.ex.heat = 0;
    const [px, pz] = this.ex.pos;
    x.focus({ pos: [px + 0.5, 1.9, pz + 2.6], target: [px, 1.55, pz] });
    x.setOrbitLimits(1.2, 5);
  }
  update(): void {}
  exit(): void {
    this.ex.live = false;
    this.ex.heat = 0;
  }
}

export class HeatTiles implements Exhibit {
  heat = 0;
  live = false;
  private mat: THREE.MeshStandardMaterial;
  private plasma: THREE.Mesh;
  private c1 = new THREE.Color(0x5a0c02);
  private c2 = new THREE.Color(0xff5a14);
  private c3 = new THREE.Color(0xffd9a0);
  constructor(c: Ctx, readonly pos: [number, number]) {
    const [px, pz] = pos;
    plinth(c, px, pz, 1.2, 0.3);
    const obj = new THREE.Group();
    obj.position.y = 0.3;
    const R = 4.5;
    const W = 2.2;
    const H = 2.0;
    const Y0 = 0.55;
    const half = W / 2 / R;
    // 스테인리스 몸체 판(곡면) — 앞면이 +z
    const steel = c.P.get('sx:shellSteel', () => {
      const m = stainless({ rough: 0.3 });
      m.side = THREE.DoubleSide;
      return m;
    });
    const st = new THREE.Group();
    const skin = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 24, 1, true, -half, half * 2), steel);
    skin.position.set(0, Y0 + H / 2, -R);
    st.add(skin);
    // 뒤 받침 기둥 둘
    for (const sx of [-0.6, 0.6]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, Y0 + H * 0.6, 0.08), c.M.frame);
      leg.position.set(sx, (Y0 + H * 0.6) / 2, -0.25);
      st.add(leg);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.22), c.M.frame);
      arm.position.set(sx, Y0 + 0.3, -0.13);
      st.add(arm);
    }
    st.position.set(px, 0.3, pz);
    c.statics.add(st);
    // 육각 타일(InstancedMesh)
    const r = 0.145;
    const geo = new THREE.CylinderGeometry(r, r, 0.045, 6);
    geo.rotateX(Math.PI / 2);
    this.mat = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.78, metalness: 0.05, emissive: 0x000000 });
    const list: THREE.Matrix4[] = [];
    const colStep = 0.152 * 1.5;
    const rowStep = 0.152 * Math.sqrt(3);
    const q = new THREE.Quaternion();
    for (let ci = -Math.floor(W / 2 / colStep); ci <= Math.floor(W / 2 / colStep); ci++) {
      const arc = ci * colStep;
      const phi = arc / R;
      for (let ri = 0; ri * rowStep < H - 0.12; ri++) {
        const y = Y0 + 0.1 + ri * rowStep + (Math.abs(ci) % 2 ? rowStep / 2 : 0);
        if (y > Y0 + H - 0.1) continue;
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), phi);
        const pos3 = new THREE.Vector3(Math.sin(phi) * (R + 0.024), y, Math.cos(phi) * (R + 0.024) - R);
        const m = new THREE.Matrix4().compose(pos3, q, new THREE.Vector3(1, 1, 1));
        // 첫 줄 육각을 눕혀 평평한 면이 위·아래로
        m.multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 6));
        list.push(m);
      }
    }
    const tiles = new THREE.InstancedMesh(geo, this.mat, list.length);
    list.forEach((m, i) => tiles.setMatrixAt(i, m));
    tiles.castShadow = true;
    obj.add(tiles);
    // 재진입 플라스마 빛
    this.plasma = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 1.6, H * 1.5),
      new THREE.MeshBasicMaterial({ map: radialTexture(), color: 0xff7a5a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.plasma.position.set(0, Y0 + H / 2, 0.35);
    obj.add(this.plasma);
    c.kit.station({ id: 'heat-tiles', title: TEXT.heatTiles.title, pos, object: obj, pedestal: 'none', collide: 0, spot: false, reach: 2.9, bubbleY: 2.95, experience: new TilesExp(this) });
    light(c, [px + 1.2, 11.5, pz + 4.5], [px, 1.5, pz], { intensity: 380, angle: 0.22 });
  }
  update(_dt: number, t: number): void {
    const h = this.live ? this.heat : 0.12 + 0.1 * Math.sin(t * 0.6);
    const col = new THREE.Color(0);
    if (h > 0.05) {
      const k = (h - 0.05) / 0.95;
      if (k < 0.5) col.copy(this.c1).lerp(this.c2, k * 2);
      else col.copy(this.c2).lerp(this.c3, (k - 0.5) * 2);
      col.multiplyScalar(Math.min(1, k * 3));
    }
    this.mat.emissive.copy(col);
    this.mat.emissiveIntensity = 1.6 + h * 1.6 + Math.sin(t * 13) * 0.08 * h;
    (this.plasma.material as THREE.MeshBasicMaterial).opacity = this.live ? smooth(0.3, 1, h) * 0.75 : 0;
  }
}

// ───────── 6. 그리드 핀(실물 크기) ─────────

class GridExp implements Experience {
  constructor(private ex: GridFinExhibit) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.gridFin;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.ex.live = true;
    x.panel.slider({ label: T.deploy, min: 0, max: 100, value: Math.round(this.ex.deploy * 100), format: (v) => `${v}%`, onInput: (v) => (this.ex.deploy = v / 100) });
    x.panel.slider({ label: T.twist, min: -30, max: 30, value: 0, format: (v) => `${v}°`, onInput: (v) => (this.ex.twist = (v * Math.PI) / 180) });
    x.panel.text(T.note, 'mk-exp-small');
    const [px, pz] = this.ex.pos;
    x.focus({ pos: [px + 1.8, 2.6, pz + 2.6], target: [px, 1.9, pz + 0.5] });
    x.setOrbitLimits(1.5, 6);
  }
  update(): void {}
  exit(): void {
    this.ex.live = false;
    this.ex.deploy = 1;
    this.ex.twist = 0;
  }
}

export class GridFinExhibit implements Exhibit {
  deploy = 1;
  twist = 0;
  live = false;
  private hinge = new THREE.Group();
  private air: FlowDots[] = [];
  constructor(c: Ctx, readonly pos: [number, number]) {
    const [px, pz] = pos;
    plinth(c, px, pz, 1.2, 0.3);
    const obj = new THREE.Group();
    obj.position.y = 0.3;
    const HY = 1.95;
    const Rb = 1.85;
    // 단간부 곡면 토막(검정) — 핀이 앞(+z)으로 나온다
    const black = c.P.get('rk:black', () => new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.55 }));
    const st = new THREE.Group();
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(Rb, Rb, 2.4, 24, 1, true, -0.42, 0.84), black);
    seg.material = black;
    seg.position.set(0, 1.25, -Rb - 0.35);
    st.add(seg);
    const segBack = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, 0.05), c.M.frame);
    segBack.position.set(0, 1.25, -0.85);
    st.add(segBack);
    // 경첩 덩어리
    const root = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.5), c.M.frame);
    root.position.set(0, HY, -0.15);
    st.add(root);
    st.position.set(px, 0.3, pz);
    c.statics.add(st);
    // 핀(1.45 × 1.2 × 0.25 m 격자) — 바깥(+x 지역축)이 +z 를 보게
    const yawG = new THREE.Group();
    yawG.rotation.y = -Math.PI / 2;
    yawG.position.set(0, HY, -0.05);
    const ti = c.P.get('sx:titanium', () => darkMetal({ color: 0x6a6e76, rough: 0.32 }));
    const fin = new THREE.Mesh(gridFinGeometry(1.45, 1.2, 0.25, 0.16, 0.022), ti);
    fin.castShadow = true;
    this.hinge.add(fin);
    yawG.add(this.hinge);
    obj.add(yawG);
    // 공기 흐름(아래 → 위, 격자 사이로)
    for (const [dz, dx] of [
      [0.45, -0.25],
      [0.95, 0.25]
    ] as const) {
      const cv = new THREE.LineCurve3(V(dx, HY - 1.3, dz), V(dx, HY + 1.4, dz));
      const d = new FlowDots(cv, { count: 16, color: 0xbfe4ff, size: 0.07, speed: 1.2 });
      this.air.push(d);
      obj.add(d);
    }
    c.kit.station({ id: 'grid-fin', title: TEXT.gridFin.title, pos, object: obj, pedestal: 'none', collide: 0, spot: false, reach: 3, bubbleY: 3.0, experience: new GridExp(this) });
    light(c, [px + 2.2, 11.5, pz + 3.5], [px, 1.8, pz + 0.4], { intensity: 900, angle: 0.24 });
    // 검은 격자 날개가 어둠에 묻혀 앞에서 낮게 채우는 빛(검증에서 추가)
    light(c, [px - 3, 11.5, pz + 8], [px, 2.0, pz], { intensity: 700, angle: 0.2, color: 0xdfe8ff });
  }
  update(dt: number, t: number): void {
    const tw = this.live ? this.twist : Math.sin(t * 0.7) * 0.25;
    this.hinge.rotation.z = (Math.PI / 2) * (1 - this.deploy);
    this.hinge.rotation.x = tw * this.deploy;
    for (const d of this.air) {
      d.visible = this.deploy > 0.6;
      d.update(dt);
    }
  }
}

// ───────── 7. 메카질라 ─────────

class MechaExp implements Experience {
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  constructor(private ex: Mechazilla) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.mechazilla;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.card = x.panel.card();
    x.panel.button(T.replay, () => (this.ex.p = 0), true);
    this.ex.live = true;
    this.ex.p = 0;
    const [px, pz] = this.ex.pos;
    x.focus({ pos: [px + 3.6, 2.8, pz + 5.6], target: [px + 0.2, 2.2, pz] });
    x.setOrbitLimits(2, 9);
  }
  update(dt: number): void {
    this.ex.p = Math.min(1, this.ex.p + dt / 9);
    const p = this.ex.p;
    const st = p < 0.45 ? 0 : p < 0.7 ? 1 : p < 0.88 ? 2 : 3;
    this.card?.set(`${st + 1} / 4`, TEXT.mechazilla.stages[st] ?? '');
  }
  exit(): void {
    this.ex.live = false;
    this.ex.p = 1;
  }
}

export class Mechazilla implements Exhibit {
  p = 1;
  live = false;
  private booster: THREE.Group;
  private arms: THREE.Group[] = [];
  private flame: Flame;
  private catchY: number;
  constructor(c: Ctx, readonly pos: [number, number]) {
    const [px, pz] = pos;
    plinth(c, px, pz, 1.7, 0.3);
    const S = 1 / 40;
    const obj = new THREE.Group();
    obj.position.y = 0.3;
    const st = new THREE.Group();
    const towerMat = c.M.frame;
    // 탑: 네모 격자(0.46 m 폭, 3.7 m 높이)
    const TX = -0.75;
    const TW = 0.46;
    const TH = 3.7;
    const bay = 0.31;
    const member = (a: THREE.Vector3, b: THREE.Vector3, th: number): void => {
      const d = b.clone().sub(a);
      const m = new THREE.Mesh(new THREE.BoxGeometry(th, d.length(), th), towerMat);
      m.position.copy(a).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      st.add(m);
    };
    const cx = [TX - TW / 2, TX + TW / 2];
    const cz = [-TW / 2, TW / 2];
    for (const x of cx) for (const z of cz) member(V(x, 0, z), V(x, TH, z), 0.035);
    for (let y = 0; y <= TH + 0.001; y += bay) {
      member(V(cx[0]!, y, cz[0]!), V(cx[1]!, y, cz[0]!), 0.018);
      member(V(cx[0]!, y, cz[1]!), V(cx[1]!, y, cz[1]!), 0.018);
      member(V(cx[0]!, y, cz[0]!), V(cx[0]!, y, cz[1]!), 0.018);
      member(V(cx[1]!, y, cz[0]!), V(cx[1]!, y, cz[1]!), 0.018);
      if (y + bay <= TH + 0.001) {
        const y2 = y + bay;
        member(V(cx[0]!, y, cz[1]!), V(cx[1]!, y2, cz[1]!), 0.012);
        member(V(cx[1]!, y, cz[0]!), V(cx[0]!, y2, cz[0]!), 0.012);
        member(V(cx[0]!, y, cz[0]!), V(cx[0]!, y2, cz[1]!), 0.012);
        member(V(cx[1]!, y, cz[1]!), V(cx[1]!, y2, cz[0]!), 0.012);
      }
    }
    // 탑 꼭대기 기중기 팔
    member(V(TX, TH, 0), V(TX + 0.55, TH + 0.25, 0), 0.03);
    // 발사대(고리 탁자 + 다리)
    const B = 0.55;
    const table = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 32), towerMat);
    table.rotation.x = Math.PI / 2;
    table.position.set(0.15, B, 0);
    st.add(table);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      member(V(0.15 + Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17), V(0.15 + Math.cos(a) * 0.17, B, Math.sin(a) * 0.17), 0.03);
    }
    // 팔 받침 수레(탑 앞면에 붙음)
    const AY = B + 0.05 + 71 * S - 0.12; // 붙잡힌 부스터 걸이 높이
    this.catchY = B + 0.05;
    const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, TW + 0.1), c.M.frame);
    carriage.position.set(TX + TW / 2 + 0.07, AY, 0);
    st.add(carriage);
    st.position.set(px, 0.3, pz);
    c.statics.add(st);
    // 젓가락 팔 둘(경첩: 수레 앞 모서리)
    const armMat = c.P.get('sx:arm', () => darkMetal({ color: 0x8c939c, rough: 0.35 }));
    for (const sz of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(TX + TW / 2 + 0.14, AY, sz * 0.16);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.05), armMat);
      arm.position.x = 0.475;
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.06), armMat);
      pad.position.set(0.85, 0.065, -sz * 0.01);
      pivot.add(arm, pad);
      pivot.userData.side = sz;
      obj.add(pivot);
      this.arms.push(pivot);
    }
    // 부스터(1/40)
    const m = buildRocket('superHeavy', S);
    slimMerge(c, m.group, { ...SMALL, 'rk:ring': 'rk:steel' });
    this.booster = new THREE.Group();
    this.booster.add(m.group);
    // 걸이 핀(꼭대기 양옆)
    for (const sz of [-1, 1]) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.06), armMat);
      pin.position.set(0, 71 * S - 0.12 + 0.07, sz * (4.5 * S + 0.03));
      this.booster.add(pin);
    }
    this.flame = new Flame({ length: 0.5, radius: 0.08, core: 0xf6f0ff, outer: 0x8a7bff, diamonds: 3 });
    this.booster.add(this.flame);
    this.booster.position.set(0.15, this.catchY, 0);
    obj.add(this.booster);
    c.kit.station({ id: 'mechazilla', title: TEXT.mechazilla.title, pos, object: obj, pedestal: 'none', collide: 0, spot: false, reach: 3.2, bubbleY: 4.4, experience: new MechaExp(this) });
    light(c, [px + 2.5, 11.5, pz + 3.5], [px - 0.3, 2.2, pz], { intensity: 1000, angle: 0.34 });
    // 탑·팔이 짙은 강철이라 어둡다 → 앞에서 낮게 채우는 빛(검증에서 추가)
    light(c, [px - 3, 11.5, pz + 8], [px, 2.6, pz], { intensity: 800, angle: 0.24, color: 0xdfe8ff });
    this.update(0, 0);
  }
  update(dt: number, t: number): void {
    const p = this.p;
    // 내려옴(0~0.7, 끝에 느려짐) → 팔 닫힘(0.6~0.88) → 붙잡힘
    const fall = smooth(0, 0.72, p);
    const y = this.catchY + (1 - fall) * 2.2 + 0.02 * (1 - smooth(0.72, 0.8, p));
    this.booster.position.y = y;
    this.booster.position.x = 0.15 + (1 - fall) * 0.25;
    const close = smooth(0.58, 0.86, p);
    for (const a of this.arms) a.rotation.y = -(a.userData.side as number) * (0.55 * (1 - close));
    this.flame.throttle = this.live ? smooth(0.2, 0.3, p) * (1 - smooth(0.72, 0.8, p)) : 0;
    this.flame.update(dt, t);
  }
}

// ───────── 8. 재사용(착륙한 팰컨 9 1단) ─────────

export class Reuse implements Exhibit {
  constructor(c: Ctx, readonly pos: [number, number]) {
    const [px, pz] = pos;
    plinth(c, px, pz, 1.4, 0.3);
    const S = 1 / 12;
    const m = buildRocket('falcon9Booster', S);
    setLegs(m, 1);
    const footY = (m.parts.legs!.userData.footY as number) ?? -1.6;
    m.group.position.set(px, 0.3 - footY * S + 0.02, pz);
    m.group.rotation.y = 0.3;
    bakeInstances(m.group);
    c.P.canon(m.group, { 'rk:white': 'sx:usedWhite' });
    // 한 번 날아온 1단: 살짝 그을린 흰색
    m.group.traverse((o) => {
      const mm = o as THREE.Mesh;
      if (mm.isMesh && (mm.material as THREE.Material).name === 'sx:usedWhite') (mm.material as THREE.MeshPhysicalMaterial).color.set(0xcac6bd);
    });
    c.statics.add(m.group);
    // 착륙장 표시(바닥 원 + 십자)
    const paint = c.M.glowWhite;
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.12, 64), paint);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(px, 0.305, pz);
    c.statics.add(ring);
    for (const r of [0, Math.PI / 2]) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.06), paint);
      bar.rotation.x = -Math.PI / 2;
      bar.rotation.z = r;
      bar.position.set(px, 0.306, pz);
      c.statics.add(bar);
    }
    const T = TEXT.reuse;
    c.kit.station({
      id: 'reuse-why',
      title: T.title,
      pos,
      object: new THREE.Group(),
      pedestal: 'none',
      collide: 0,
      spot: false,
      reach: 3,
      bubbleY: 4.8,
      desc: T.desc,
      view: { pos: [px + 2.2, 3.2, pz + 4.2], target: [px, 2.0, pz] }
    });
    const pool = lightPool(1.3, 0xffffff, 0.12);
    pool.position.set(px, 0.31, pz);
    c.kit.root.add(pool);
    light(c, [px + 2, 11.5, pz + 3], [px, 2.2, pz], { intensity: 420, angle: 0.24 });
  }
  update(): void {}
}
