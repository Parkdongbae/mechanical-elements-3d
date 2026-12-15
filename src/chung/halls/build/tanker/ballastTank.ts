// 방 안 전시 build-ballast: 투명 수조 속 배 모형. 배 속 탱크에 물을 채우면 무거워져 더 잠기고(흘수↑),
// 물 깊이보다 깊이 잠길 만큼 무거워지면 바닥에 앉는다. 부력 = 밀어낸 물의 무게(잠긴 깊이에 비례, 옆면이 곧은 배로 단순화).
// 화살표: 무게(아래), 부력(위), 바닥이 받치는 힘(위, 앉았을 때만) — 떠 있을 때는 무게 = 부력.
// 좌표: 받침 윗면이 y = 0.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { StationHandle } from '../../../../musk/kit/station';
import { darkMetal, glass } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { ArrowSet } from '../common';
import { FONT, textPlane } from '../../../../musk/kit/text';
import { BALLAST as T, SIMPLE } from './data';
import { hullGeometry, hullTexture } from './hull';

const HX = 0.75;
const HZ = 0.25;
const SAND = 0.02;
const DEPTH = 0.1; // 물 깊이 10 cm
const WTOP = SAND + DEPTH;
const WALL_H = 0.22;
const SL = 1.0; // 배 모형 길이
const SB = 0.2;
const SD = 0.13; // 배 높이(물 깊이보다 높다 — 앉아도 갑판이 물 위)
const D0 = 0.035; // 빈 배 잠긴 깊이
const KFULL = 2.6; // 탱크 가득 = 빈 배 무게의 2.6배 더
const ARROW = 0.046; // 빈 배 무게 1 의 화살표 길이(m)
const BASE_H = 0.07; // 바탕판 높이

export interface BallastRig {
  group: THREE.Group;
  /** 탱크 물(0~1) — 목표. 배는 천천히 따라간다 */
  fill: number;
  idle: boolean;
  /** 지금 상태 */
  info(): { draft: number; w: number; b: number; n: number; grounded: boolean; moving: number };
  update(dt: number, t: number): void;
}

export function buildBallastTank(_kit: HallKit): BallastRig {
  const outer = new THREE.Group();
  // 받침 윗면 위에 짙은 쇠 바탕판(높이 BASE)을 두고 수조는 그 위에
  const g = new THREE.Group();
  g.position.y = BASE_H;
  outer.add(g);
  const stat = new THREE.Group();
  g.add(stat);
  const sand = new THREE.Mesh(new THREE.BoxGeometry(HX * 2, SAND, HZ * 2), new THREE.MeshStandardMaterial({ color: 0xb9a27a, roughness: 1 }));
  sand.position.y = SAND / 2;
  stat.add(sand);
  const fm = darkMetal({ color: 0x343940 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(HX * 2 + 0.1, BASE_H - 0.001, HZ * 2 + 0.1), fm);
  base.position.y = -BASE_H / 2 + 0.0005;
  stat.add(base);
  const glassG = new THREE.Group();
  const gm = glass(0xcfe6f2, 0.16);
  gm.depthWrite = false;
  const T_ = 0.01;
  for (const [x, z, w, d] of [
    [0, -HZ - T_ / 2, HX * 2 + T_ * 2, T_],
    [0, HZ + T_ / 2, HX * 2 + T_ * 2, T_],
    [-HX - T_ / 2, 0, T_, HZ * 2],
    [HX + T_ / 2, 0, T_, HZ * 2]
  ] as [number, number, number, number][]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, WALL_H, d), gm);
    m.position.set(x, WALL_H / 2, z);
    m.renderOrder = 3;
    glassG.add(m);
  }
  g.add(glassG);
  mergeStatic(glassG);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.022, WALL_H + 0.01, 0.022), fm);
      post.position.set(sx * (HX + T_ / 2), WALL_H / 2, sz * (HZ + T_ / 2));
      stat.add(post);
    }
  }
  const water = new THREE.Mesh(
    new THREE.BoxGeometry(HX * 2 - 0.008, DEPTH - 0.002, HZ * 2 - 0.008),
    new THREE.MeshStandardMaterial({ color: 0x2f8db8, transparent: true, opacity: 0.38, roughness: 0.08, metalness: 0.1, depthWrite: false })
  );
  water.position.y = SAND + DEPTH / 2;
  water.renderOrder = 2;
  g.add(water);
  // 흘수 자(앞 유리 바깥에 붙인 cm 눈금, 숫자 0~10)
  const rc = document.createElement('canvas');
  rc.width = 128;
  rc.height = 512;
  const r2 = rc.getContext('2d')!;
  r2.fillStyle = 'rgba(10,14,22,0.78)';
  r2.fillRect(0, 0, 128, 512);
  r2.fillStyle = '#ffffff';
  r2.font = `800 34px ${FONT}`;
  r2.textBaseline = 'middle';
  r2.textAlign = 'right';
  const pad = 40;
  const span = 512 - pad * 2;
  r2.textAlign = 'left';
  r2.textBaseline = 'top';
  r2.font = `800 26px ${FONT}`;
  r2.fillText(T.unit, 8, 4);
  r2.textAlign = 'right';
  r2.textBaseline = 'middle';
  r2.font = `800 34px ${FONT}`;
  for (let cm = 0; cm <= 10; cm++) {
    // 위가 0 cm(물 표면), 아래로 갈수록 깊다
    const y = pad + (cm / 10) * span;
    r2.fillRect(84, y - 2, cm % 5 === 0 ? 44 : 26, 4);
    if (cm % 2 === 0) r2.fillText(String(cm), 78, y);
  }
  const rt = new THREE.CanvasTexture(rc);
  rt.colorSpace = THREE.SRGBColorSpace;
  const rulerH = DEPTH * (512 / span);
  const ruler = new THREE.Mesh(new THREE.PlaneGeometry(rulerH / 4, rulerH), new THREE.MeshBasicMaterial({ map: rt, transparent: true }));
  ruler.position.set(HX - 0.07, WTOP - DEPTH / 2, HZ + T_ + 0.004);
  stat.add(ruler);
  // 받침 앞 테(높이 0.07 m)에는 제목만 크게 — 축척·「단순한 모형」 글은 조작 칸에 둔다
  const sign = textPlane(T.title, 0.05, { color: '#eef2f8', weight: 800, size: 64 });
  sign.position.set(0, -BASE_H / 2, HZ + 0.05 + 0.004);
  stat.add(sign);
  mergeStatic(stat);

  // 배 모형: 선체 곡면 + 투명 갑판(속 탱크 물이 보이게) + 작은 선실
  const ship = new THREE.Group();
  const hg = hullGeometry(SL, SB, SD, { seg: 48, sternRise: 0.3, bowRise: 0.3 });
  const hm = new THREE.MeshStandardMaterial({ map: hullTexture({ top: '#3a4046', bottom: '#8a3424', boot: '#1c1d1e', rust: 0.15, line: 0.27, marks: true }, 1024, 256), roughness: 0.6, metalness: 0.2 });
  ship.add(new THREE.Mesh(hg.shell, hm), new THREE.Mesh(hg.transom, hm));
  const deckG = new THREE.Mesh(hg.deck, new THREE.MeshPhysicalMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false }));
  deckG.renderOrder = 4;
  ship.add(deckG);
  const house = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, SB * 0.7), new THREE.MeshStandardMaterial({ color: 0xd8d0bf, roughness: 0.7 }));
  house.position.set(-SL * 0.42, SD + 0.025, 0);
  ship.add(house);
  // 속 탱크 물(높이는 채운 양)
  const inner = new THREE.Mesh(new THREE.BoxGeometry(SL * 0.62, 1, SB * 0.78), new THREE.MeshStandardMaterial({ color: 0x3aa6e0, transparent: true, opacity: 0.85, roughness: 0.1 }));
  inner.position.x = 0.02;
  inner.renderOrder = 3;
  ship.add(inner);
  g.add(ship);
  mergeStatic(ship, [inner]);
  // 흘수 막대(물 표면 → 배 밑, 노란색)와 글
  const draftBar = new THREE.Mesh(new THREE.BoxGeometry(0.008, 1, 0.008), new THREE.MeshBasicMaterial({ color: 0xffd23a, depthTest: false, transparent: true }));
  draftBar.renderOrder = 8;
  draftBar.position.set(SL / 2 + 0.035, 0, HZ - 0.03);
  g.add(draftBar);
  const tc = document.createElement('canvas');
  tc.width = 256;
  tc.height = 96;
  const tt = new THREE.CanvasTexture(tc);
  tt.colorSpace = THREE.SRGBColorSpace;
  const draftLabel = new THREE.Sprite(new THREE.SpriteMaterial({ map: tt, transparent: true, depthTest: false }));
  draftLabel.scale.set(0.2, 0.075, 1);
  draftLabel.renderOrder = 9;
  g.add(draftLabel);
  let shownD = '';
  const drawD = (cm: number): void => {
    const s = T.draftFmt(cm);
    if (s === shownD) return;
    shownD = s;
    const c = tc.getContext('2d')!;
    c.clearRect(0, 0, 256, 96);
    c.fillStyle = 'rgba(10,14,22,0.82)';
    c.beginPath();
    c.roundRect(4, 8, 248, 80, 20);
    c.fill();
    c.fillStyle = '#ffd23a';
    c.font = `900 44px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(s, 128, 50);
    tt.needsUpdate = true;
  };
  // 힘 화살표 셋
  // 세 화살표를 한 묶음(그리기 2번)으로: 0 무게(아래로) · 1 부력(위로) · 2 바닥이 받치는 힘(위로). 물·유리에 가리지 않게 깊이 검사 끔
  const arrows = new ArrowSet(3);
  arrows.traverse((o) => {
    const mm = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
    if (mm) {
      mm.depthTest = false;
      mm.transparent = true;
    }
    o.renderOrder = 8;
  });
  g.add(arrows);
  const DOWN = new THREE.Vector3(0, -1, 0);
  const UP = new THREE.Vector3(0, 1, 0);
  const tmpA = new THREE.Vector3();
  // 화살표 이름표(한 장): 색 막대 + 이름
  const kc = document.createElement('canvas');
  kc.width = 512;
  kc.height = 96;
  const kg = kc.getContext('2d')!;
  kg.fillStyle = 'rgba(10,14,22,0.8)';
  kg.beginPath();
  kg.roundRect(2, 2, 508, 92, 22);
  kg.fill();
  kg.font = `900 40px ${FONT}`;
  kg.textBaseline = 'middle';
  kg.textAlign = 'left';
  ([['#ff5a4a', T.arrows.w], ['#3aa0ff', T.arrows.b], ['#4ad08a', T.arrows.n]] as [string, string][]).forEach(([c, t], i) => {
    const x = 24 + i * 164;
    kg.fillStyle = c;
    kg.fillRect(x, 30, 14, 36);
    kg.fillStyle = '#ffffff';
    kg.fillText(t, x + 24, 50);
  });
  const kt = new THREE.CanvasTexture(kc);
  kt.colorSpace = THREE.SRGBColorSpace;
  const key = new THREE.Sprite(new THREE.SpriteMaterial({ map: kt, transparent: true, depthTest: false }));
  key.scale.set(0.32, 0.06, 1);
  key.position.set(-HX + 0.24, WALL_H + 0.09, -HZ + 0.02);
  key.renderOrder = 9;
  g.add(key);

  let draft = D0;
  let vel = 0;
  let prevFill = 0;
  let cur = 0;
  const info = { draft: D0, w: 1, b: 1, n: 0, grounded: false, moving: 0 };
  const rig: BallastRig = {
    group: outer,
    fill: 0,
    idle: true,
    info: () => info,
    update(dt, t) {
      if (rig.idle) rig.fill = 0.5 - 0.5 * Math.cos(t * 0.32);
      // 탱크 물은 펌프 빠르기로 따라간다
      cur += THREE.MathUtils.clamp(rig.fill - cur, -dt * 0.35, dt * 0.35);
      const W = 1 + KFULL * cur;
      const free = D0 * W;
      const target = Math.min(free, DEPTH);
      // 배는 물속에서 천천히 따라간다(가벼운 출렁임)
      const acc = (target - draft) * 18 - vel * 6;
      vel += acc * dt;
      draft += vel * dt;
      if (draft > DEPTH) {
        draft = DEPTH;
        vel = Math.min(0, vel);
      }
      const B = draft / D0;
      const grounded = free >= DEPTH - 0.0005 && draft >= DEPTH - 0.0008;
      info.draft = draft;
      info.w = W;
      info.b = Math.min(B, W);
      info.n = grounded ? Math.max(0, W - B) : 0;
      info.grounded = grounded;
      info.moving = Math.sign(cur - prevFill);
      prevFill = cur;
      // 앉았을 때 배 밑이 모래 윗면과 같은 평면에 놓이지 않게 1.5 mm 띄운다
      const keel = Math.max(SAND + 0.0015, WTOP - draft);
      ship.position.set(0, keel + (grounded ? 0 : Math.sin(t * 1.3) * 0.0012), 0);
      const fillH = Math.max(0.001, cur * (SD - 0.03));
      inner.scale.y = fillH;
      inner.position.y = 0.012 + fillH / 2;
      inner.visible = cur > 0.005;
      draftBar.scale.y = draft;
      draftBar.position.y = WTOP - draft / 2;
      draftLabel.position.set(SL / 2 + 0.035, WTOP + 0.06, HZ - 0.03);
      drawD(draft * 100);
      // 화살표: 무게는 배 가운데에서 아래로, 부력은 배 밑에서 위로, 바닥 힘은 모래에서 위로
      const zf = SB / 2 + 0.03;
      arrows.set(0, tmpA.set(-0.1, keel + SD * 0.75, zf), DOWN, W * ARROW, 0xff5a4a, 0.0055);
      arrows.set(1, tmpA.set(0.03, keel, zf), UP, info.b * ARROW, 0x3aa0ff, 0.0055);
      arrows.set(2, tmpA.set(0.16, SAND, zf), UP, info.n * ARROW, 0x4ad08a, 0.0055);
    }
  };
  return rig;
}

/** [E] 체험: 물 채우기·빼기 단추 + 슬라이더 + 계기 */
export class BallastExp implements Experience {
  handle: StationHandle | null = null;
  private pump = 0;
  private ui: {
    slider: { set(v: number): void };
    draft: { set(k: number, t?: string): void };
    w: { set(k: number, t?: string): void };
    b: { set(k: number, t?: string): void };
    n: { set(k: number, t?: string): void };
    state: HTMLElement;
  } | null = null;
  constructor(private rig: BallastRig) {}
  enter(x: ExperienceCtx): void {
    const [px, pz] = x.station.pos;
    const top = this.handle?.top ?? 0;
    this.rig.idle = false;
    this.rig.fill = 0;
    this.pump = 0;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    const state = x.panel.text('', 'mk-exp-note');
    const slider = x.panel.slider({ label: T.slider, min: 0, max: 100, step: 1, value: 0, format: T.sliderFmt, ends: T.sliderEnds, onInput: (v) => {
      this.pump = 0;
      this.rig.fill = v / 100;
    } });
    x.panel.button(T.fill, () => (this.pump = 1), true);
    x.panel.button(T.drain, () => (this.pump = -1));
    x.panel.button(T.stop, () => (this.pump = 0));
    const draft = x.panel.meter(T.draftMeter);
    const w = x.panel.meter(T.weightMeter);
    const b = x.panel.meter(T.buoyMeter);
    const n = x.panel.meter(T.bottomMeter);
    x.panel.text(T.principle);
    x.panel.text(T.note, 'mk-exp-note');
    x.panel.text(`${T.scale} · ${SIMPLE}`, 'mk-exp-note');
    this.ui = { slider, draft, w, b, n, state };
    x.focus({ pos: [px + 0.1, top + 0.78, pz + 1.85], target: [px - 0.05, top + 0.1, pz] });
    x.setOrbitLimits(0.7, 2.6);
  }
  update(dt: number): void {
    const ui = this.ui;
    if (!ui) return;
    if (this.pump) {
      this.rig.fill = THREE.MathUtils.clamp(this.rig.fill + this.pump * dt * 0.12, 0, 1);
      ui.slider.set(Math.round(this.rig.fill * 100));
      if (this.rig.fill <= 0 || this.rig.fill >= 1) this.pump = 0;
    }
    const i = this.rig.info();
    const max = 1 + KFULL;
    ui.draft.set(i.draft / DEPTH, T.draftFmt(i.draft * 100));
    ui.w.set(i.w / max, i.w.toFixed(2));
    ui.b.set(i.b / max, i.b.toFixed(2));
    ui.n.set(i.n / max, i.n.toFixed(2));
    ui.state.textContent = i.grounded ? T.state.ground : i.moving > 0 ? T.state.sink : i.moving < 0 ? T.state.rise : T.state.float;
  }
  exit(): void {
    this.rig.idle = true;
    this.ui = null;
    this.pump = 0;
  }
}
