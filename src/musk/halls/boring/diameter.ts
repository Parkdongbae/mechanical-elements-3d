// 전시대 4: 터널 지름과 비용 — 지름 슬라이더 → 단면 넓이(원의 넓이 공식으로 계산) → 1 km 파낼 흙의 부피·벽 둘레.
// 전시대 위에는 터널 단면(파낼 흙 원판 + 벽 고리 + 사람 인형)이 있고, 점선 고리는 프루프록 지름(약 3.6 m).

import * as THREE from 'three';
import type { HallKit } from '../../kit/hallkit';
import type { Experience, ExperienceCtx } from '../../types';
import { emissive } from '../../kit/mats';
import { sfx } from '../../kit/audio';
import { person } from './props';
import { concreteMat } from './gfx';
import { TEXT } from './data';
import { mergeStatic } from '../../kit/merge';
import { ORANGE } from './consts';

const K = 0.2; // 모형 비율(실물 1 m → 0.2 m)
const REF_D = 3.6;
const D_MIN = 1.8;
const D_MAX = 7.2;

const area = (d: number): number => Math.PI * (d / 2) * (d / 2);

export interface DiameterModel {
  object: THREE.Group;
  /** 지름(m)을 바꾼다 */
  setDiameter(d: number): void;
  tick(dt: number, t: number): void;
  /** 모형의 중심(월드 변환 전 자기 좌표) */
  center: THREE.Vector3;
}

export function buildDiameterModel(): DiameterModel {
  const g = new THREE.Group();
  const holder = new THREE.Group(); // 가운데 높이(터널 가운데) = 반지름만큼 올라가 있어야 바닥에 닿는다
  g.add(holder);
  const R0 = 1.8 * K;
  // 파낼 흙 원판(길이 1 m 만큼)
  const soilGeo = new THREE.CylinderGeometry(1, 1, 1, 48);
  soilGeo.rotateX(Math.PI / 2); // 축 z
  const soil = new THREE.Mesh(soilGeo, new THREE.MeshStandardMaterial({ color: 0x8a6a47, roughness: 1, flatShading: false, emissive: 0x2a1a0c, emissiveIntensity: 0.4 }));
  holder.add(soil);
  // 벽 고리
  const wallGeo = new THREE.TorusGeometry(1, 0.05, 10, 64);
  const wall = new THREE.Mesh(wallGeo, concreteMat(0x9aa0a8));
  holder.add(wall);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 64), emissive(ORANGE, 4));
  rim.position.z = 0.0;
  holder.add(rim);
  // 점선 기준 고리(프루프록 지름)
  const refG = new THREE.Group();
  const dashes: THREE.BufferGeometry[] = [];
  const nd = 36;
  for (let i = 0; i < nd; i++) {
    const a = (i / nd) * Math.PI * 2;
    const b = new THREE.BoxGeometry(0.03, 0.012, 0.012);
    b.translate(0, 0, 0);
    b.rotateZ(a + Math.PI / 2);
    b.translate(Math.cos(a), Math.sin(a), 0);
    dashes.push(b);
  }
  const dm = new THREE.Mesh(mergeSimple(dashes), emissive(0xffffff, 3));
  dm.scale.setScalar((REF_D / 2) * K);
  dm.position.z = 0.6 * K;
  refG.add(dm);
  holder.add(refG);
  // 사람(키 1.66 m)
  const ps = person(1.66 * K, 0xf08a24);
  const pr = new THREE.Group();
  pr.add(ps);
  g.add(pr);
  // 받침에 선 사람 위치는 지름에 따라 바뀌지 않는다(바닥 위)
  const stand = new THREE.Mesh(new THREE.BoxGeometry(2 * D_MAX * K + 0.2, 0.02, 0.5), new THREE.MeshStandardMaterial({ color: 0x20242b, roughness: 0.6 }));
  stand.position.y = 0.0;
  g.add(stand);
  mergeStatic(g, [holder, pr]);
  let spin = 0;
  const model: DiameterModel = {
    object: g,
    center: new THREE.Vector3(0, 0.9, 0),
    setDiameter(nd2: number): void {
      const r = (nd2 / 2) * K;
      soil.scale.set(r * 0.995, r * 0.995, 1 * K * 2);
      wall.scale.setScalar(r);
      wall.scale.z = 1;
      rim.scale.setScalar(r * 0.99);
      holder.position.y = r + 0.04;
      pr.position.set(0, 0.02, 0.5 * K * 2 + 0.0);
      pr.position.x = -r * 0.45;
    },
    tick(dt: number): void {
      spin += dt;
      refG.rotation.z = spin * 0.15;
    }
  };
  void R0;
  model.setDiameter(REF_D);
  return model;
}

function mergeSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // 작은 상자 여러 개를 하나로(그리기 호출 1개)
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  let base = 0;
  for (const g of geos) {
    const p = g.attributes.position!;
    const n = g.attributes.normal!;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    const ix = g.index!;
    for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base);
    base += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}

export class DiameterExperience implements Experience {
  private d = REF_D;
  private slider: { set(v: number): void } | null = null;
  private stats: HTMLElement | null = null;
  private soil: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private wall: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private tip: HTMLElement | null = null;
  private seg: { set(i: number): void } | null = null;

  constructor(
    private kit: HallKit,
    private model: DiameterModel,
    private world: THREE.Object3D
  ) {}

  enter(x: ExperienceCtx): void {
    const T = TEXT.diameter;
    x.panel.title(TEXT.names.diameter, TEXT.kicker);
    x.panel.text(T.intro);
    x.panel.text(T.principle);
    const f = x.panel.text(T.formula, 'mk-exp-note');
    f.style.fontWeight = '800';
    this.slider = x.panel.slider({ label: T.slider, min: D_MIN, max: D_MAX, step: 0.1, value: this.d, format: T.dia, ends: [T.dia(D_MIN), T.dia(D_MAX)], onInput: (v) => this.set(v) });
    this.seg = x.panel.choices(T.presets, (i) => {
      const v = [D_MIN, REF_D, D_MAX][i]!;
      this.slider?.set(v);
      this.set(v);
    }, 1);
    this.stats = x.panel.text('', 'mk-exp-stats');
    this.stats.style.cssText = 'display:grid;gap:4px;font-weight:700';
    this.soil = x.panel.meter(T.meterSoil);
    this.wall = x.panel.meter(T.meterWall);
    const c = document.createElement('canvas');
    c.width = 560;
    c.height = 250;
    c.style.cssText = 'width:100%;border-radius:10px;background:rgba(255,255,255,0.04);margin-top:6px';
    x.panel.body.appendChild(c);
    this.canvas = c;
    this.tip = x.panel.text('', 'mk-exp-note');
    x.panel.text(T.note, 'mk-exp-note');
    // 카메라: 모형 앞
    const w = new THREE.Vector3();
    this.world.getWorldPosition(w);
    const cy = w.y + 0.5;
    x.focus({ pos: [w.x + 0.12, cy + 0.28, w.z + 2.7], target: [w.x, cy - 0.02, w.z] }, 1.0);
    x.setOrbitLimits(1.6, 5);
    this.d = REF_D;
    this.set(REF_D, true);
  }

  private set(v: number, first = false): void {
    this.d = v;
    this.model.setDiameter(v);
    const T = TEXT.diameter;
    const a = area(v);
    const aRef = area(REF_D);
    if (!first) sfx('blip', 0.35);
    if (this.stats) {
      this.stats.innerHTML = [
        [T.cardTitle(v), ''],
        [T.area, T.areaVal(a)],
        [T.perKm, T.perKmVal(a)],
        [T.perimeter, T.perimeterVal(Math.PI * v)],
        [T.vsRef, T.ratio(a / aRef)]
      ]
        .map(([k, val]) => `<div style="display:flex;justify-content:space-between;gap:8px"><span style="opacity:.78;font-weight:600">${k}</span><span>${val}</span></div>`)
        .join('');
    }
    this.soil?.set(Math.min(1, a / area(D_MAX)), T.ratio(a / aRef));
    this.wall?.set(Math.min(1, (Math.PI * v) / (Math.PI * D_MAX)), T.perimeterVal(Math.PI * v));
    if (this.tip) this.tip.textContent = v <= D_MIN + 0.05 ? T.half : v >= D_MAX - 0.05 ? T.double : '';
    this.drawChart();
    this.seg?.set(Math.abs(v - D_MIN) < 0.05 ? 0 : Math.abs(v - REF_D) < 0.05 ? 1 : Math.abs(v - D_MAX) < 0.05 ? 2 : -1);
  }

  /** 지름 ↔ 넓이 곡선(포물선)과 지금 점 */
  private drawChart(): void {
    const c = this.canvas;
    if (!c) return;
    const g = c.getContext('2d')!;
    const W = c.width;
    const H = c.height;
    const T = TEXT.diameter;
    g.clearRect(0, 0, W, H);
    const L = 44;
    const B = 34;
    const px = (v: number): number => L + ((v - D_MIN) / (D_MAX - D_MIN)) * (W - L - 16);
    const aMax = area(D_MAX);
    const py = (a: number): number => H - B - (a / aMax) * (H - B - 18);
    g.strokeStyle = 'rgba(255,255,255,0.3)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(L, 10);
    g.lineTo(L, H - B);
    g.lineTo(W - 10, H - B);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.font = '600 15px sans-serif';
    g.textAlign = 'center';
    g.fillText(T.chartX, (L + W) / 2, H - 8);
    g.save();
    g.translate(14, (H - B) / 2);
    g.rotate(-Math.PI / 2);
    g.fillText(T.chartY, 0, 0);
    g.restore();
    for (const v of [D_MIN, REF_D, D_MAX]) {
      g.fillText(`${v.toFixed(1)}`, px(v), H - B + 18);
      g.strokeStyle = 'rgba(255,255,255,0.12)';
      g.beginPath();
      g.moveTo(px(v), 12);
      g.lineTo(px(v), H - B);
      g.stroke();
    }
    g.strokeStyle = '#f08a24';
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const v = D_MIN + ((D_MAX - D_MIN) * i) / 60;
      if (i === 0) g.moveTo(px(v), py(area(v)));
      else g.lineTo(px(v), py(area(v)));
    }
    g.stroke();
    // 기준점(3.6 m)
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(px(REF_D), py(area(REF_D)), 5, 0, Math.PI * 2);
    g.fill();
    // 지금 점
    g.fillStyle = '#ffd08a';
    g.strokeStyle = '#f08a24';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(px(this.d), py(area(this.d)), 8, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#ffd08a';
    g.textAlign = this.d > 5.5 ? 'right' : 'left';
    g.fillText(T.areaVal(area(this.d)), px(this.d) + (this.d > 5.5 ? -14 : 14), py(area(this.d)) - 8);
  }

  update(): void {}

  exit(): void {
    this.model.setDiameter(REF_D);
    this.canvas = null;
    this.stats = null;
    void this.kit;
  }
}
