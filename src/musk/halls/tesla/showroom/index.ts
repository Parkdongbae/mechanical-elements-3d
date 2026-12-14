// 테슬라 관 A. 차종 전시장(x −9…9, z −13…10): 회전 받침 위 7종 + 로드스터 가림막.
// 차마다 체험 = 차종 카드 + 「겉을 벗겨 보기」(차체 투명 → 바닥 배터리·모터·감속기) + 팰컨 윙 문·짐칸 덮개.
// 가운데 통로(x −3.6…3.6)는 비워 두어 입구에서 북쪽 운전 체험 승강장까지 곧게 걸어갈 수 있다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../types';
import type { HallKit } from '../../../kit/hallkit';
import type { Zone } from '../zone';
import { buildCar, mergeByMaterial, type CarId, type CarModel } from '../cars';
import { CARS, TEXT, AS_OF } from '../data';
import { darkMetal, emissive } from '../../../kit/mats';
import { mergeStatic } from '../../../kit/merge';
import { FONT, css, panelMesh } from '../../../kit/text';
import { lightPool } from '../../../kit/fx';
import { sfx } from '../../../kit/audio';
import { buildXray, type Xray } from './xray';
import { spotsMerged } from '../lights';
import { mergeAlike } from '../tech/common';

const TT_H = 0.16; // 회전 받침 높이
const COL_X = 6.3;

interface Slot {
  id: CarId | 'roadster';
  x: number;
  z: number;
  r: number;
}

const SLOTS: Slot[] = [
  { id: 'model3', x: -COL_X, z: 7.7, r: 2.55 },
  { id: 'modelS', x: -COL_X, z: 2.4, r: 2.55 },
  { id: 'modelX', x: -COL_X, z: -2.9, r: 2.55 },
  { id: 'roadster', x: -COL_X, z: -9.3, r: 2.55 },
  { id: 'modelY', x: COL_X, z: 7.7, r: 2.55 },
  { id: 'cybercab', x: COL_X, z: 2.4, r: 2.55 },
  { id: 'cybertruck', x: COL_X, z: -2.9, r: 2.55 },
  { id: 'semi', x: COL_X, z: -9.3, r: 3.0 }
];

/** 기본 모터 수(겉을 벗겨 보기 첫 화면) */
const MOTORS: Record<CarId, 1 | 2 | 3> = { model3: 1, modelY: 2, modelS: 2, modelX: 2, cybertruck: 3, semi: 3, cybercab: 1 };

let shadowTex: THREE.CanvasTexture | null = null;
function softShadow(): THREE.CanvasTexture {
  if (shadowTex) return shadowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  gr.addColorStop(0, 'rgba(0,0,0,0.85)');
  gr.addColorStop(0.45, 'rgba(0,0,0,0.6)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  shadowTex = new THREE.CanvasTexture(c);
  shadowTex.userData.keep = true;
  return shadowTex;
}

/** 이름판 8개를 한 장의 그림(아틀라스)에 — 한 번의 그리기로 */
function plateAtlas(names: { name: string; sub: string }[], color: number): THREE.CanvasTexture {
  const W = 1024;
  const RH = 160;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = RH * names.length;
  const g = c.getContext('2d')!;
  names.forEach((n, i) => {
    const y = i * RH;
    const gr = g.createLinearGradient(0, y, W, y);
    gr.addColorStop(0, '#11151c');
    gr.addColorStop(1, '#0a0c10');
    g.fillStyle = gr;
    g.fillRect(0, y, W, RH);
    g.fillStyle = css(color);
    g.fillRect(0, y, 14, RH);
    g.fillStyle = '#ffffff';
    g.font = `800 72px ${FONT}`;
    g.textBaseline = 'middle';
    g.fillText(n.name, 48, y + RH * 0.4);
    g.fillStyle = '#9fb0c6';
    g.font = `600 34px ${FONT}`;
    g.fillText(n.sub, 50, y + RH * 0.8);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 회전 받침(낮은 원판) */
function turntable(r: number, ring: THREE.Material, base: THREE.Material, top: THREE.Material, shadow: THREE.Material, carLen: number, carW: number): THREE.Group {
  const g = new THREE.Group();
  const prof = [
    [0, 0],
    [r - 0.05, 0],
    [r, 0.04],
    [r, TT_H - 0.03],
    [r - 0.03, TT_H],
    [0, TT_H]
  ].map(([x, y]) => new THREE.Vector2(x!, y!));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 72), base));
  const t = new THREE.Mesh(new THREE.CircleGeometry(r - 0.04, 72), top);
  t.rotation.x = -Math.PI / 2;
  t.position.y = TT_H + 0.002;
  g.add(t);
  for (const [rr, y] of [
    [r - 0.012, 0.05],
    [r * 0.72, TT_H + 0.004]
  ] as const) {
    const ri = new THREE.Mesh(new THREE.TorusGeometry(rr, y > 0.1 ? 0.008 : 0.014, 6, 96), ring);
    ri.rotation.x = Math.PI / 2;
    ri.position.y = y;
    g.add(ri);
  }
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(carW * 1.5, carW * 1.5), shadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = TT_H + 0.006;
  sh.scale.set(1, Math.max(1, carLen / carW) * 0.92, 1);
  sh.renderOrder = 1;
  g.add(sh);
  return g;
}

/** 로드스터(신형) 가림막: 뒤에서 빛나는 막 + 낮은 스포츠카 실루엣 */
function roadsterScreen(color: number): THREE.Group {
  const g = new THREE.Group();
  const W = 5.0;
  const H = 2.1;
  const frameM = darkMetal({ color: 0x15181d });
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, H + 0.2, 0.08), frameM);
    post.position.set((sx * W) / 2, (H + 0.2) / 2, 0);
    g.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, 0.08, 0.08), frameM);
  beam.position.y = H + 0.2;
  g.add(beam);
  // 빛 막(뒤에서 비추는 천)
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 430;
  const x = c.getContext('2d')!;
  const gr = x.createRadialGradient(512, 300, 40, 512, 250, 560);
  gr.addColorStop(0, '#fff3ee');
  gr.addColorStop(0.5, css(color));
  gr.addColorStop(1, '#3a0a0e');
  x.fillStyle = gr;
  x.fillRect(0, 0, 1024, 430);
  // 차 실루엣(낮고 긴 2도어 스포츠카 옆모습)
  x.fillStyle = 'rgba(8,6,8,0.92)';
  x.beginPath();
  const base = 360;
  x.moveTo(120, base);
  x.bezierCurveTo(118, 320, 140, 300, 200, 292);
  x.lineTo(380, 276);
  x.bezierCurveTo(450, 214, 540, 196, 610, 204);
  x.bezierCurveTo(700, 214, 790, 250, 860, 282);
  x.bezierCurveTo(905, 300, 915, 330, 912, base);
  x.closePath();
  x.fill();
  for (const wx of [262, 776]) {
    x.beginPath();
    x.arc(wx, base, 52, 0, Math.PI * 2);
    x.fill();
  }
  // 천 주름
  x.globalAlpha = 0.12;
  for (let i = 0; i < 18; i++) {
    x.fillStyle = i % 2 ? '#000' : '#fff';
    x.fillRect(i * 57, 0, 22, 430);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  cloth.position.y = H / 2 + 0.12;
  g.add(cloth);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), frameM);
  back.position.set(0, H / 2 + 0.12, -0.01);
  back.rotation.y = Math.PI;
  g.add(back);
  const glow = lightPool(2.8, color, 0.45);
  glow.position.set(0, 0.012, 0.9);
  g.add(glow);
  return g;
}

interface Exhibit {
  slot: Slot;
  wrap: THREE.Group;
  car: CarModel | null;
  side: number;
  /** 모델 X: 닫힌 문 사본(걸을 때 보임) */
  doorsStatic?: THREE.Group;
}

class CarExperience implements Experience {
  private xray: Xray | null = null;
  private saved: { m: THREE.Material; t: boolean; o: number; d: boolean }[] = [];
  private doorK = 0;
  private doorTo = 0;
  private lidK = 0;
  private lidTo = 0;
  private motorRow: HTMLElement | null = null;
  constructor(
    private ex: Exhibit,
    private room: Showroom
  ) {}

  enter(x: ExperienceCtx): void {
    const car = this.ex.car!;
    const id = this.ex.slot.id as CarId;
    const info = CARS[id];
    this.room.paused = true;
    x.panel.card().set(info.name, `${TEXT.car.bodyLabel} ${info.body} · ${TEXT.car.motorLabel} ${info.motors}`, info.memo);
    if (id === 'modelX') {
      this.swapDoors(true);
      x.panel.text(TEXT.car.falconNote, 'mk-exp-small');
      const b = x.panel.button(TEXT.car.falconOpen, () => {
        this.doorTo = this.doorTo > 0.5 ? 0 : 1;
        b.textContent = this.doorTo > 0.5 ? TEXT.car.falconClose : TEXT.car.falconOpen;
        sfx(this.doorTo > 0.5 ? 'open' : 'close', 0.7);
      }, true);
    }
    if (id === 'cybertruck') {
      x.panel.text(TEXT.car.tonneauNote, 'mk-exp-small');
      const b = x.panel.button(TEXT.car.tonneauOpen, () => {
        this.lidTo = this.lidTo > 0.5 ? 0 : 1;
        b.textContent = this.lidTo > 0.5 ? TEXT.car.tonneauClose : TEXT.car.tonneauOpen;
        sfx('whoosh', 0.5);
      }, true);
    }
    if (id === 'cybercab') x.panel.text(TEXT.car.cabNote, 'mk-exp-small');
    // 겉을 벗겨 보기
    x.panel.title(info.name, `${TEXT.peel.title} · ${AS_OF}`);
    x.panel.text(TEXT.peel.intro);
    this.saved = car.body.map((m) => ({ m, t: m.transparent, o: m.opacity, d: m.depthWrite }));
    car.interior.visible = true;
    x.panel.slider({
      label: TEXT.peel.slider,
      min: 0,
      max: 100,
      value: 0,
      format: (v) => `${v}%`,
      onInput: (v) => this.peel(v / 100)
    });
    if (id !== 'semi' && id !== 'cybercab') {
      this.motorRow = x.panel.choices(TEXT.peel.motorChoices, (i) => {
        this.ensureXray().setMotors((i + 1) as 1 | 2 | 3);
        sfx('blip', 0.6);
      }, MOTORS[id] - 1).el;
      this.motorRow.style.display = 'none';
    }
    x.panel.text(TEXT.peel.note, 'mk-exp-small');
    // 카메라: 통로 쪽 남쪽 대각선에서(차가 어느 쪽을 보든 방 안에 머물게)
    // 폰(세로 화면)은 가로 화각이 좁아 차 전체가 들어오게 더 멀리서
    const big = (id === 'semi' ? 1.45 : 1) * (window.innerWidth < 760 ? 1.75 : 1);
    const sx = this.ex.slot.x;
    const sz = this.ex.slot.z;
    x.focus({ pos: [sx + this.ex.side * 4.6 * big, 2.2 * big, sz + 3.0 * big], target: [sx, 0.8 * big, sz] }, 1.0);
    x.setOrbitLimits(3.2 * big, 9 * big);
  }

  /** 진짜 경첩 문(체험) ↔ 닫힌 문 사본(걸을 때) */
  private swapDoors(live: boolean): void {
    const st = this.ex.doorsStatic;
    if (!st) return;
    st.visible = !live;
    for (const d of this.ex.car!.group.userData.moving as THREE.Object3D[]) d.visible = live;
  }

  private ensureXray(): Xray {
    if (!this.xray) {
      const id = this.ex.slot.id as CarId;
      const car = this.ex.car!;
      this.xray = buildXray(car.dims, id === 'semi');
      this.xray.setMotors(MOTORS[id]);
      car.group.add(this.xray.group);
    }
    return this.xray;
  }

  private peel(k: number): void {
    for (const s of this.saved) {
      const on = k > 0.001;
      s.m.transparent = on || s.t;
      s.m.opacity = on ? s.o * (1 - 0.9 * k) : s.o;
      s.m.depthWrite = on ? false : s.d;
      s.m.needsUpdate = true;
    }
    if (k > 0.05) this.ensureXray().group.visible = true;
    else if (this.xray) this.xray.group.visible = false;
    if (this.motorRow) this.motorRow.style.display = k > 0.05 ? '' : 'none';
  }

  update(dt: number, t: number): void {
    const car = this.ex.car;
    if (!car) return;
    if (car.falcon && Math.abs(this.doorK - this.doorTo) > 0.001) {
      this.doorK += Math.sign(this.doorTo - this.doorK) * Math.min(Math.abs(this.doorTo - this.doorK), dt * 0.55);
      car.falcon(this.doorK);
    }
    if (car.tonneau && Math.abs(this.lidK - this.lidTo) > 0.001) {
      this.lidK += Math.sign(this.lidTo - this.lidK) * Math.min(Math.abs(this.lidTo - this.lidK), dt * 0.5);
      car.tonneau(this.lidK);
    }
    this.xray?.update(dt, t);
  }

  exit(): void {
    const car = this.ex.car!;
    for (const s of this.saved) {
      s.m.transparent = s.t;
      s.m.opacity = s.o;
      s.m.depthWrite = s.d;
      s.m.needsUpdate = true;
    }
    this.saved = [];
    car.interior.visible = false;
    this.xray?.dispose();
    this.xray = null;
    this.doorK = this.doorTo = 0;
    this.lidK = this.lidTo = 0;
    car.falcon?.(0);
    car.tonneau?.(0);
    this.swapDoors(false);
    this.motorRow = null;
    this.room.paused = false;
  }
}

class Showroom implements Zone {
  stations = 0;
  paused = false;
  private ang = 0.6;
  private exhibits: Exhibit[] = [];

  constructor(kit: HallKit) {
    const color = kit.color;
    const statics = new THREE.Group();
    statics.name = 'showroom-static';
    const ringM = emissive(color, 3.2);
    const baseM = darkMetal({ color: 0x1a1d23, rough: 0.26 });
    const topM = new THREE.MeshPhysicalMaterial({ color: 0x0c0e12, metalness: 0.5, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 });
    const shadowM = new THREE.MeshBasicMaterial({ map: softShadow(), transparent: true, depthWrite: false, opacity: 0.8 });
    const names: { name: string; sub: string }[] = [];
    for (const s of SLOTS) {
      if (s.id === 'roadster') names.push({ name: TEXT.roadster.title, sub: TEXT.roadster.plate });
      else names.push({ name: CARS[s.id].name, sub: `${CARS[s.id].body} · ${TEXT.car.motorLabel} ${CARS[s.id].motors}` });
    }
    const atlas = plateAtlas(names, color);
    const plateM = new THREE.MeshStandardMaterial({ map: atlas, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 0.55, roughness: 0.4, metalness: 0.2 });
    const standM = darkMetal({ color: 0x14171c });

    SLOTS.forEach((s, i) => {
      const toAisle = -Math.sign(s.x); // 통로 쪽(+x 또는 −x)
      // 이름판(받침 통로 쪽 가장자리)
      const pg = new THREE.PlaneGeometry(1.25, 0.195);
      const uv = pg.getAttribute('uv') as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (SLOTS.length - 1 - i + uv.getY(k)) / SLOTS.length);
      const plate = new THREE.Mesh(pg, plateM);
      const px = s.x + toAisle * (s.r + 0.32);
      plate.position.set(px, 0.62, s.z);
      plate.rotation.set(0, (toAisle * Math.PI) / 2, 0);
      plate.rotateX(-0.5);
      statics.add(plate);
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.05), standM);
      stand.position.set(px - toAisle * 0.05, 0.3, s.z);
      statics.add(stand);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.3), standM);
      foot.position.set(px - toAisle * 0.05, 0.01, s.z);
      statics.add(foot);
      kit.collider.addCircle(px, s.z, 0.25);

      const wrap = new THREE.Group();
      const ex: Exhibit = { slot: s, wrap, car: null, side: toAisle };
      if (s.id === 'roadster') {
        const scr = roadsterScreen(color);
        scr.rotation.y = (toAisle * Math.PI) / 2;
        mergeAlike(scr);
        kit.station({ id: 'roadster', title: TEXT.roadster.title, pos: [s.x, s.z], object: scr, pedestal: 'none', size: 2.4, collide: 0, reach: 4.2, spot: false, desc: TEXT.roadster.desc, verb: TEXT.roadster.verb, bubbleY: 2.7 });
        kit.collider.addBox(s.x, s.z, 0.25, 2.6);
        this.stations++;
        return;
      }
      const car = buildCar(s.id);
      ex.car = car;
      const t = turntable(s.r, ringM, baseM, topM, shadowM, car.dims.L, car.dims.W);
      t.position.set(s.x, 0, s.z);
      statics.add(t);
      car.group.position.y = TT_H;
      const moving = car.group.userData.moving as THREE.Object3D[];
      // 팰컨 윙 문: 걸어 다닐 때는 닫힌 문을 한 덩어리 사본으로 그린다(경첩마다 따로 그리면 그리기 호출이 많다). 체험에서만 진짜 문
      if (car.falcon && moving.length) {
        const st = new THREE.Group();
        st.name = 'doors-static';
        for (const d of moving) {
          const c = d.clone(true);
          c.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh) m.geometry = m.geometry.clone();
          });
          st.add(c);
        }
        car.group.add(st);
        mergeByMaterial(st);
        for (const d of moving) d.visible = false;
        ex.doorsStatic = st;
      }
      mergeByMaterial(car.group, [...moving, car.interior, ...(ex.doorsStatic ? [ex.doorsStatic] : [])]);
      wrap.add(car.group);
      this.exhibits.push(ex);
      kit.station({
        id: `car-${s.id}`,
        title: CARS[s.id].name,
        pos: [s.x, s.z],
        object: wrap,
        pedestal: 'none',
        size: s.r,
        collide: s.r + 0.08,
        reach: s.r + 1.5,
        spot: false,
        verb: TEXT.car.verb,
        bubbleY: car.dims.H + 0.75,
        experience: new CarExperience(ex, this)
      });
      this.stations++;
    });
    kit.root.add(statics);
    mergeStatic(statics);

    // 조명: 차마다 위에서 하나(그림자는 쓰지 않음 — 받침 위 부드러운 그림자 판으로 대신)
    spotsMerged(
      kit,
      SLOTS.map((s) => {
        const big = s.id === 'semi' ? 1.25 : 1;
        return { target: [s.x, 0.6, s.z], from: [s.x * 0.82, kit.ceiling - 0.25, s.z + 1.2], angle: 0.55 * big, intensity: s.id === 'roadster' ? 40 : 420 * big, cone: s.id === 'semi' || s.id === 'model3', coneOpacity: 0.05 };
      })
    );

    // 입구 안내판(왼쪽)
    const kiosk = new THREE.Group();
    const board = panelMesh({ title: TEXT.intro.title, kicker: TEXT.intro.kicker, body: TEXT.intro.body, color, width: 2.0, ratio: 0.62 });
    board.position.y = 1.5;
    kiosk.add(board);
    for (const sx of [-0.72, 0.72]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.88, 0.06), darkMetal());
      leg.position.set(sx, 0.44, -0.03);
      kiosk.add(leg);
    }
    kiosk.position.set(-4.4, 0, 12.4);
    kiosk.rotation.y = 0.35;
    kit.root.add(kiosk);
    kit.collider.addBox(-4.4, 12.4, 1.05, 0.15, 0.35);
    this.place();
  }

  private place(): void {
    for (const e of this.exhibits) e.wrap.rotation.y = e.side > 0 ? this.ang : Math.PI - this.ang;
  }

  update(dt: number): void {
    if (!this.paused) {
      this.ang += dt * 0.12;
      this.place();
    }
  }

  dispose(): void {
    this.exhibits = [];
  }
}

export function buildShowroom(kit: HallKit): Zone {
  return new Showroom(kit);
}
