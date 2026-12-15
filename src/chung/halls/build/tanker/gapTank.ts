// 방 안 전시 build-seosan-gap: 방조제를 양쪽에서 쌓아 와 가운데 틈이 좁아지는 수조 모형.
// 흐름 점은 「흐름선」마다 같은 양이 흐르게 움직인다 — 흐름선 사이 폭이 좁아지면 그만큼 빨라진다(틈 너비 × 빠르기 = 일정).
// 좌표: 받침 윗면이 y = 0. 물은 -z(바다) → +z(안쪽, 관람객 쪽)로 흐른다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { StationHandle } from '../../../../musk/kit/station';
import { darkMetal, glass } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { textPlane, FONT } from '../../../../musk/kit/text';
import { GAP as T, SIMPLE } from './data';
import { dikeGeometry, dikeSection, rockTexture } from './hull';

const HX = 1.2; // 수조 안 반 길이(x)
const HZ = 0.7; // 수조 안 반 깊이(z)
const SAND = 0.02;
const WATER = 0.17;
const WALL_H = 0.3;
const DIKE_C = 0.035; // 마루 반폭
const DIKE_TOP = 0.215;
const DIKE_K = 0.42; // 비탈
const DIKE_BASE = DIKE_C + (DIKE_TOP - SAND) * DIKE_K; // 바닥 반폭
const G0 = 1.0; // 처음 틈 반폭(슬라이더 100%)
const GMIN = 0.15;
const V0 = 0.09; // 넓은 곳의 흐름 빠르기(m/s, 보이기용)
const BASE_H = 0.08; // 바탕판 높이

export interface GapRig {
  group: THREE.Group;
  /** 틈 너비 비(0.15~1) */
  set(k: number): void;
  /** 틈의 물살 상대값(처음 = 1) */
  ratio(): number;
  update(dt: number, t: number): void;
  idle: boolean;
}

/** 흐름선의 반폭(z 자리에서) */
function channel(z: number, g: number): number {
  const a = Math.abs(z);
  if (a <= DIKE_BASE) return g;
  const k = THREE.MathUtils.smoothstep(a, DIKE_BASE, 0.55);
  return g + (HX - 0.02 - g) * k;
}

export function buildGapTank(kit: HallKit): GapRig {
  const outer = new THREE.Group();
  // 받침 윗면 위에 짙은 쇠 바탕판(높이 BASE)을 두고 수조는 그 위에
  const g = new THREE.Group();
  g.position.y = BASE_H;
  outer.add(g);
  const stat = new THREE.Group();
  g.add(stat);
  // 바닥 모래판과 받침 테
  // 모래판 윗면 그림: 바다·안쪽 글(흐름 방향)
  const sc = document.createElement('canvas');
  sc.width = 1024;
  sc.height = 600;
  const sg = sc.getContext('2d')!;
  sg.fillStyle = '#c7b18a';
  sg.fillRect(0, 0, 1024, 600);
  for (let i = 0; i < 900; i++) {
    sg.fillStyle = `rgba(${90 + Math.random() * 60},${80 + Math.random() * 50},${50 + Math.random() * 40},0.25)`;
    sg.fillRect(Math.random() * 1024, Math.random() * 600, 2, 2);
  }
  sg.fillStyle = '#5a4a30';
  sg.font = `900 64px ${FONT}`;
  sg.textAlign = 'left';
  sg.textBaseline = 'top';
  sg.fillText(T.sea, 34, 24);
  sg.textBaseline = 'bottom';
  sg.fillText(T.inner, 34, 576);
  const st = new THREE.CanvasTexture(sc);
  st.colorSpace = THREE.SRGBColorSpace;
  // 옆면(2 cm)에도 같은 그림이 눌려 들어가지만 유리·바탕판에 가려 거의 보이지 않는다 — 재질 하나로 그리기 호출 1
  const sand = new THREE.Mesh(new THREE.BoxGeometry(HX * 2, SAND, HZ * 2), new THREE.MeshStandardMaterial({ map: st, roughness: 1 }));
  sand.position.y = SAND / 2;
  stat.add(sand);
  const fm = darkMetal({ color: 0x343940 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(HX * 2 + 0.12, BASE_H - 0.001, HZ * 2 + 0.12), fm);
  base.position.y = -BASE_H / 2 + 0.0005;
  stat.add(base);
  // 유리 벽(바깥 모서리 틀은 짙은 쇠)
  const gm = glass(0xcfe6f2, 0.18);
  gm.depthWrite = false;
  const T_ = 0.012;
  const walls: [number, number, number, number][] = [
    [0, -HZ - T_ / 2, HX * 2 + T_ * 2, T_],
    [0, HZ + T_ / 2, HX * 2 + T_ * 2, T_],
    [-HX - T_ / 2, 0, T_, HZ * 2],
    [HX + T_ / 2, 0, T_, HZ * 2]
  ];
  const glassG = new THREE.Group();
  for (const [x, z, w, d] of walls) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, WALL_H, d), gm);
    m.position.set(x, WALL_H / 2, z);
    m.renderOrder = 3;
    glassG.add(m);
  }
  g.add(glassG);
  mergeStatic(glassG);
  const bar = 0.026;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(bar, WALL_H + 0.01, bar), fm);
      post.position.set(sx * (HX + T_ / 2), WALL_H / 2, sz * (HZ + T_ / 2));
      stat.add(post);
    }
  }
  for (const sz of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(HX * 2 + T_ * 2 + bar, bar, bar), fm);
    rail.position.set(0, WALL_H + 0.005, sz * (HZ + T_ / 2));
    stat.add(rail);
  }
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(bar, bar, HZ * 2 + T_ * 2 - bar), fm);
    rail.position.set(sx * (HX + T_ / 2), WALL_H + 0.005, 0);
    stat.add(rail);
  }
  // 물(유리 안쪽 면에서 조금 떨어지게)
  const water = new THREE.Mesh(
    new THREE.BoxGeometry(HX * 2 - 0.008, WATER - SAND - 0.002, HZ * 2 - 0.008),
    new THREE.MeshStandardMaterial({ color: 0x2f8db8, transparent: true, opacity: 0.42, roughness: 0.08, metalness: 0.1, depthWrite: false })
  );
  water.position.y = SAND + (WATER - SAND) / 2 + 0.001;
  water.renderOrder = 2;
  g.add(water);
  // 방조제 두 팔(길이 1 을 늘린다)
  const sec = dikeSection(DIKE_C, DIKE_TOP, SAND + 0.001, DIKE_K);
  const dg = dikeGeometry(sec, 1, 6);
  const rock = new THREE.MeshStandardMaterial({ map: rockTexture(0), roughness: 0.95 });
  const armL = new THREE.Mesh(dg, rock);
  const armR = new THREE.Mesh(dg, rock);
  g.add(armL, armR);
  // 표지: 바다·안쪽·틈 글(모래판 위에 눕히지 않고 수조 앞 테에 붙인다)
  // 받침 앞 테(높이 0.08 m)에는 한 줄 요점만 크게 — 「단순한 모형」 글은 조작 칸에 둔다
  const sign = textPlane(T.sign, 0.058, { color: '#eef2f8', weight: 800, size: 64 });
  sign.position.set(0, -BASE_H / 2, HZ + 0.06 + 0.004);
  stat.add(sign);
  // 화살표(물 위): 넓은 곳 하나, 틈 하나
  const ash = new THREE.Shape();
  ash.moveTo(-0.025, 0);
  ash.lineTo(0.025, 0);
  ash.lineTo(0.025, 0.6);
  ash.lineTo(0.06, 0.6);
  ash.lineTo(0, 1);
  ash.lineTo(-0.06, 0.6);
  ash.lineTo(-0.025, 0.6);
  ash.closePath();
  const ag = new THREE.ShapeGeometry(ash);
  ag.rotateX(Math.PI / 2);
  const am = new THREE.MeshBasicMaterial({ color: 0xffc928, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
  const arrowFar = new THREE.Mesh(ag, am);
  arrowFar.position.set(0, WATER + 0.006, -0.62);
  arrowFar.scale.set(1, 1, 0.16);
  const arrowGap = new THREE.Mesh(ag, am);
  arrowGap.position.set(0, WATER + 0.008, -0.08);
  arrowFar.renderOrder = arrowGap.renderOrder = 4;
  g.add(arrowFar, arrowGap);
  // 배수 표지(틈 위 숫자)
  const lc = document.createElement('canvas');
  lc.width = 256;
  lc.height = 128;
  const lt = new THREE.CanvasTexture(lc);
  lt.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: lt, transparent: true, depthWrite: false }));
  label.scale.set(0.36, 0.18, 1);
  label.position.set(0, WALL_H + 0.2, 0);
  label.renderOrder = 6;
  g.add(label);
  let shown = '';
  const drawLabel = (r: number): void => {
    const s = T.big(r);
    if (s === shown) return;
    shown = s;
    const c = lc.getContext('2d')!;
    c.clearRect(0, 0, 256, 128);
    c.fillStyle = 'rgba(10,14,22,0.82)';
    c.beginPath();
    c.roundRect(8, 14, 240, 100, 26);
    c.fill();
    c.fillStyle = '#ffd23a';
    c.font = `900 64px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(s, 128, 66);
    lt.needsUpdate = true;
  };
  // 흐름 점
  const N = 240;
  const pos = new Float32Array(N * 3);
  const line = new Float32Array(N);
  const zz = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    line[i] = (Math.random() * 2 - 1) * 0.97;
    zz[i] = -HZ + Math.random() * HZ * 2;
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const dots = new THREE.Points(pg, new THREE.PointsMaterial({ color: kit.bright ? 0x0b4f7a : 0xbff0ff, size: 0.022, sizeAttenuation: true, transparent: true, opacity: 0.95, depthWrite: false }));
  dots.frustumCulled = false;
  dots.renderOrder = 5;
  g.add(dots);

  mergeStatic(stat);

  let gap = G0;
  const rig: GapRig = {
    group: outer,
    idle: true,
    set(k: number) {
      gap = THREE.MathUtils.clamp(k, GMIN, 1) * G0;
      armL.position.x = -HX + 0.004;
      armL.scale.x = HX - 0.004 - gap;
      armR.position.x = gap;
      armR.scale.x = HX - 0.004 - gap;
      arrowGap.scale.set(1, 1, 0.16 * (G0 / gap));
      drawLabel(G0 / gap);
    },
    ratio: () => G0 / gap,
    update(dt: number, t: number) {
      if (rig.idle) rig.set(0.575 + 0.425 * Math.cos(t * 0.35));
      const Q = V0 * (HX - 0.02);
      for (let i = 0; i < N; i++) {
        const z = zz[i]!;
        const hw = channel(z, gap);
        let nz = z + (Q / hw) * dt;
        if (nz > HZ - 0.01) {
          nz = -HZ + 0.01;
          line[i] = (Math.random() * 2 - 1) * 0.97;
        }
        zz[i] = nz;
        pos[i * 3] = line[i]! * channel(nz, gap);
        pos[i * 3 + 1] = WATER + 0.004;
        pos[i * 3 + 2] = nz;
      }
      (pg.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      // 화살표가 물 위를 흘러가듯 살짝 움직인다
      arrowGap.position.z = -0.1 + ((t * 0.05 * (G0 / gap)) % 0.04);
    }
  };
  rig.set(1);
  return rig;
}

/** [E] 체험: 틈 너비 슬라이더 ↔ 물살 상대값 */
export class GapExp implements Experience {
  handle: StationHandle | null = null;
  private card: { set(big: string, title: string, note?: string): void } | null = null;
  private meter: { set(k: number, text?: string): void } | null = null;
  constructor(private rig: GapRig) {}
  enter(x: ExperienceCtx): void {
    const [px, pz] = x.station.pos;
    const top = this.handle?.top ?? 0;
    this.rig.idle = false;
    this.rig.set(1);
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.card = x.panel.card();
    x.panel.slider({ label: T.slider, min: 15, max: 100, step: 1, value: 100, format: (v) => T.widthFmt(v / 100), ends: T.sliderEnds, onInput: (v) => this.apply(v / 100) });
    this.meter = x.panel.meter(T.meter);
    x.panel.text(T.principle);
    x.panel.text(T.note, 'mk-exp-note');
    x.panel.text(SIMPLE, 'mk-exp-note');
    this.apply(1);
    x.focus({ pos: [px + 0.2, top + 1.55, pz + 2.25], target: [px, top + 0.12, pz] });
    x.setOrbitLimits(1.2, 4.2);
  }
  private apply(k: number): void {
    this.rig.set(k);
    const r = this.rig.ratio();
    this.card?.set(T.big(r), T.bigTitle, T.bigNote);
    this.meter?.set(r / (1 / 0.15), T.meterFmt(r));
  }
  update(): void {}
  exit(): void {
    this.rig.idle = true;
    this.card = null;
    this.meter = null;
  }
}
