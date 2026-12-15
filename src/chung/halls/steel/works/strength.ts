// 제철관 — 「강판 세기 눌러 보기」: 같은 두께의 일반 강판과 고장력 강판을 같은 힘으로 누르는 시험대 두 대.
// 힘이 작으면 둘 다 같게 휘었다가 돌아오고(탄성), 일반 강판이 먼저 한계를 넘어 찌그러져 돌아오지 않는다(고장력 강판은 더 큰 힘까지 돌아옴).
// 강판 사이 탄성 휨은 같다 — 세기(항복 힘)만 다르다. 값 T07(1.8 GPa급은 1.5 GPa급보다 인장강도가 20% 높음)은 설명 글에서만 쓴다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { type Ctx, focusFit, boxPlinth, tagSheet, rod, lectern, smooth, clamp01, STEEL_COLOR2 } from '../common';
import { TEXT } from '../data';
import type { Part } from './index';

const CX = -5.9;
const CZ = 3.3;
const BENCH_H = 0.9;
const RIG_DX = 1.15;
const PL = 1.5; // 강판 길이
const SPAN = 0.65; // 받침 반 간격
const FY: [number, number] = [0.4, 0.75]; // 일반·고장력 강판이 돌아오지 못하는 힘(한계)
const SEG = 30;

export interface StrengthApi {
  setForce(f: number): void;
  release(): void;
  fresh(): void;
  setManual(m: boolean): void;
  stats(): { f: number; dN: number; dH: number; plasticN: boolean; plasticH: boolean };
}

interface Rig {
  group: THREE.Group;
  plate: THREE.Mesh;
  pos: THREE.BufferAttribute;
  base: Float32Array;
  ram: THREE.Mesh;
  tip: THREE.Mesh;
  fmax: number;
  label: THREE.Mesh;
  labelKey: string;
  mat: THREE.MeshStandardMaterial;
}

export function buildStrength(c: Ctx): Part {
  const kit = c.kit;
  const T = TEXT.str;
  const M = c.M;
  const S = c.statics;
  boxPlinth(c, CX, CZ, 2.35, 0.85, BENCH_H);

  const rigs: Rig[] = [];
  const mk = (i: 0 | 1): Rig => {
    const x0 = CX + (i === 0 ? -RIG_DX : RIG_DX);
    const group = new THREE.Group();
    group.position.set(x0, BENCH_H, CZ);
    kit.root.add(group);
    // 틀: 기둥 둘 + 윗보
    const colMat = M.paintOrange;
    // (정적 부품은 월드 좌표로 statics 에 넣는다)
    for (const dx of [-0.95, 0.95]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.75, 0.12), colMat);
      col.position.set(x0 + dx, BENCH_H + 0.875, CZ - 0.25);
      S.add(col);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 0.2), colMat);
    beam.position.set(x0, BENCH_H + 1.75, CZ - 0.25);
    S.add(beam);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.35, 14), M.steel);
    cyl.position.set(x0, BENCH_H + 1.95, CZ - 0.25);
    S.add(cyl);
    // 받침 두 개(롤러)
    for (const dx of [-SPAN, SPAN]) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.62), M.steelDark);
      stand.position.set(x0 + dx, BENCH_H + 0.06, CZ);
      S.add(stand);
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 12), M.steel);
      roll.rotation.x = Math.PI / 2;
      roll.position.set(x0 + dx, BENCH_H + 0.17, CZ);
      S.add(roll);
    }
    // 강판(휘는 판)
    const geo = new THREE.BoxGeometry(PL, 0.045, 0.55, SEG, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: i === 0 ? 0xa6afba : 0x3f5f86, metalness: 0.8, roughness: 0.35 });
    const plate = new THREE.Mesh(geo, mat);
    plate.position.set(0, 0.17 + 0.0225 + 0.05, 0);
    group.add(plate);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const base = new Float32Array(pos.array as Float32Array);
    // 누르는 막대
    const ram = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 10), M.steel);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 8), M.steelDark);
    group.add(ram, tip);
    // 상태 글자 판
    const cv = document.createElement('canvas');
    cv.width = 768;
    cv.height = 160;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.375), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    // 상태 글자 판: 받침 앞면(판·누르개를 가리지 않게), 가운데 안내대에 가리지 않게 바깥으로 조금
    label.position.set(i === 0 ? -0.12 : 0.12, -BENCH_H / 2, 0.865);
    label.renderOrder = 3;
    group.add(label);
    return { group, plate, pos, base, ram, tip, fmax: 0, label, labelKey: '', mat };
  };
  rigs.push(mk(0), mk(1));
  // 이름표
  kit.root.add(
    tagSheet(
      [
        { text: T.normal, pos: [CX - RIG_DX, BENCH_H + 1.75, CZ - 0.12], color: 0xa6afba },
        { text: T.high, pos: [CX + RIG_DX, BENCH_H + 1.75, CZ - 0.12], color: 0x4a78b5 },
        { text: T.same, pos: [CX, BENCH_H + 2.45, CZ - 0.25], color: STEEL_COLOR2 }
      ],
      0.18
    )
  );
  // 누르는 힘 표시 기둥(빛 막대): 가운데 위
  const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1, 0.1), new THREE.MeshBasicMaterial({ color: 0xff8a2a, toneMapped: false }));
  gauge.position.set(CX, BENCH_H + 0.5, CZ + 0.78);
  kit.root.add(gauge);
  const gaugeBack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.2, 0.04), M.ink);
  gaugeBack.position.set(CX, BENCH_H + 0.62, CZ + 0.74);
  S.add(gaugeBack);

  let F = 0;
  let manual = false;
  let tAmb = 0;
  // 휨 = 탄성 휨(두 강판이 같다: 힘에 비례) + 한계를 넘은 만큼 남는 휨. 판이 받침 사이로 빠지지 않게(받침 높이 0.17 m) 작게
  const dOf = (f: number, fmax: number, fy: number): number => 0.05 * f + 0.1 * clamp01((fmax - fy) / 0.5);
  const paintLabel = (r: Rig, text: string, col: string): void => {
    if (r.labelKey === text) return;
    r.labelKey = text;
    const cv = (r.label.material as THREE.MeshBasicMaterial).map!.image as HTMLCanvasElement;
    const g = cv.getContext('2d')!;
    g.clearRect(0, 0, cv.width, cv.height);
    g.fillStyle = 'rgba(12,15,20,0.92)';
    roundRect(g, 0, 0, cv.width, cv.height, 22);
    g.fill();
    g.fillStyle = col;
    g.fillRect(0, 18, 10, cv.height - 36);
    g.fillStyle = '#ffffff';
    g.font = `800 44px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(text, 36, cv.height / 2 + 2);
    ((r.label.material as THREE.MeshBasicMaterial).map as THREE.CanvasTexture).needsUpdate = true;
  };

  function deform(r: Rig, d: number): void {
    const arr = r.pos.array as Float32Array;
    for (let i = 0; i < r.pos.count; i++) {
      const x = r.base[i * 3]!;
      const ax = Math.abs(x);
      let dy: number;
      if (ax <= SPAN) dy = -d * (1 - (x / SPAN) * (x / SPAN));
      else dy = ((2 * d) / SPAN) * (ax - SPAN);
      arr[i * 3 + 1] = r.base[i * 3 + 1]! + dy;
    }
    r.pos.needsUpdate = true;
    r.plate.geometry.computeVertexNormals();
  }

  let lastF = -1;
  let lastMax: [number, number] = [-1, -1];
  function update(dt: number): void {
    dt = Math.min(dt, 0.05);
    if (!manual) {
      tAmb += dt;
      const p = (tAmb % 16) / 16;
      // 저절로 보이기: 두 한계 사이(일반 강판만 찌그러짐)까지 눌렀다가 뺀다
      F = p < 0.55 ? smooth(0.05, 0.5, p) * 0.62 : 0.62 * (1 - smooth(0.6, 0.8, p));
      if (p < 0.02) for (const r of rigs) r.fmax = 0;
    }
    rigs.forEach((r, i) => {
      r.fmax = Math.max(r.fmax, F);
      if (F === lastF && r.fmax === lastMax[i]) return;
      const d = dOf(F, r.fmax, FY[i]!);
      deform(r, d);
      const plateTop = 0.17 + 0.0225 + 0.05 + 0.0225;
      const tipY = plateTop - d + 0.1 * (1 - smooth(0, 0.08, F)) + (F < 0.001 ? 0.12 : 0);
      r.tip.position.set(0, tipY + 0.1, 0);
      const topY = 1.67;
      r.ram.scale.set(1, topY - tipY - 0.1, 1);
      r.ram.position.set(0, (topY + tipY + 0.1) / 2, 0);
      const plastic = r.fmax > FY[i]!;
      const txt = F < 0.01 && !plastic ? T.flat : plastic ? T.dent : T.elastic;
      paintLabel(r, txt, plastic ? '#ff7a3c' : '#7ad0ff');
    });
    lastF = F;
    lastMax = [rigs[0]!.fmax, rigs[1]!.fmax];
    gauge.scale.y = Math.max(0.02, F * 1.1);
    gauge.position.y = BENCH_H + 0.04 + (F * 1.1) / 2;
  }
  // 첫 그림
  rigs.forEach((r) => paintLabel(r, T.flat, '#7ad0ff'));
  update(0.016);

  const api: StrengthApi = {
    setForce(f) {
      F = clamp01(f);
    },
    release() {
      F = 0;
    },
    fresh() {
      F = 0;
      for (const r of rigs) r.fmax = 0;
      lastF = -1;
    },
    setManual(m) {
      manual = m;
      tAmb = 0;
      // 들어올 때·나갈 때 모두 새 강판, 힘 0 으로(슬라이더 0 과 맞춘다)
      F = 0;
      for (const r of rigs) r.fmax = 0;
      lastF = -1;
    },
    stats: () => ({ f: F, dN: dOf(F, rigs[0]!.fmax, FY[0]), dH: dOf(F, rigs[1]!.fmax, FY[1]), plasticN: rigs[0]!.fmax > FY[0], plasticH: rigs[1]!.fmax > FY[1] })
  };

  const lx = CX;
  const lz = CZ + 1.65;
  lectern(c, lx, lz, 0);
  kit.station({
    id: T.id,
    title: T.title,
    pos: [lx, lz],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 3.2,
    bubbleY: 1.8,
    verb: T.verb,
    desc: T.desc,
    experience: new StrengthExperience(api),
    view: { pos: [CX, 3.9, CZ + 4.9], target: [CX, 1.3, CZ] }
  });
  // 전시 조명은 옆 「형강」 전시대와 하나를 함께 쓴다(frame.ts)
  void rod;
  return { stations: 1, update };
}

class StrengthExperience implements Experience {
  private mN: { set(k: number, t?: string): void } | null = null;
  private mH: { set(k: number, t?: string): void } | null = null;
  private slider: { set(v: number): void; input: HTMLInputElement } | null = null;
  private noteN: HTMLElement | null = null;
  private noteH: HTMLElement | null = null;
  private lastN = '';
  private lastH = '';
  constructor(private api: StrengthApi) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.str;
    this.api.setManual(true);
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.slider = x.panel.slider({
      label: T.force,
      min: 0,
      max: 100,
      value: 0,
      ends: T.forceEnds,
      format: (v) => `${v}%`,
      onInput: (v) => this.api.setForce(v / 100)
    });
    this.noteN = x.panel.text(`${T.normal}: ${T.flat}`);
    this.noteH = x.panel.text(`${T.high}: ${T.flat}`);
    this.mN = x.panel.meter(T.metN);
    this.mH = x.panel.meter(T.metH);
    x.panel.button(T.reset, () => {
      this.api.release();
      this.slider?.set(0);
      sfx('blip');
    });
    x.panel.button(T.fresh, () => {
      this.api.fresh();
      this.slider?.set(0);
      sfx('open');
    });
    x.panel.text([T.principle, T.company, T.know, TEXT.simple], 'mk-exp-note');
    focusFit(x, { pos: [CX, 3.9, CZ + 4.9], target: [CX, 1.3, CZ] }, 1.0);
    x.setOrbitLimits(2.5, 16);
  }
  update(): void {
    const T = TEXT.str;
    const s = this.api.stats();
    this.mN?.set(s.dN / 0.15, s.plasticN ? T.noBack : `${Math.round((s.dN / 0.15) * 100)}%`);
    this.mH?.set(s.dH / 0.15, s.plasticH ? T.noBack : `${Math.round((s.dH / 0.15) * 100)}%`);
    const n = `${T.normal}: ${s.f < 0.01 && !s.plasticN ? T.flat : s.plasticN ? T.dent : T.elastic}`;
    const h = `${T.high}: ${s.f < 0.01 && !s.plasticH ? T.flat : s.plasticH ? T.dent : T.elastic}`;
    if (n !== this.lastN && this.noteN) {
      this.lastN = n;
      this.noteN.textContent = n;
    }
    if (h !== this.lastH && this.noteH) {
      this.lastH = h;
      this.noteH.textContent = h;
    }
  }
  exit(): void {
    this.api.setManual(false);
  }
}
