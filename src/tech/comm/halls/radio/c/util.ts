// 전파관 구역 C·D 가 함께 쓰는 작은 도우미(c/ d/ 작업자 몫 — 주인 파일 common.ts 는 건드리지 않는다).
// 한 전시대 = 받침 + 정적 모형(c.statics, 주인이 재질별로 합침) + 움직이는 모형(kit.root) + 체험(Exp).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Board, type Ctx, type View, addNote, focusFit, panelPhotos, subHead } from '../common';
import { TEXT } from '../data';
import type { NoteKey } from '../../../../shared/note';

export interface Part {
  stations: number;
  update(dt: number, t: number): void;
  /** 체험 중에만 쓰는 DOM·장치를 버린다(있으면) */
  dispose?(): void;
}

/** 전시대 위(받침 윗면)에 서는 묶음 두 개 — st(정적, 합쳐짐)·dyn(움직임, kit.root). 둘 다 같은 자리·돌림 */
export function stand(c: Ctx, x: number, y: number, z: number, yaw: number): { st: THREE.Group; dyn: THREE.Group } {
  const st = new THREE.Group();
  const dyn = new THREE.Group();
  for (const g of [st, dyn]) {
    g.position.set(x, y, z);
    g.rotation.y = yaw;
  }
  c.statics.add(st);
  c.kit.root.add(dyn);
  return { st, dyn };
}

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, parent?: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent?.add(m);
  return m;
}

export function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent?: THREE.Object3D): THREE.Mesh {
  return mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
}

export function cyl(rt: number, rb: number, h: number, mat: THREE.Material, x: number, y: number, z: number, parent?: THREE.Object3D, seg = 16): THREE.Mesh {
  return mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, parent);
}

export interface Piece {
  geo: THREE.BufferGeometry;
  p?: [number, number, number];
  r?: [number, number, number];
}

/** 여러 조각을 한 지오메트리로(움직이는 묶음의 그리기 호출을 줄인다) */
export function mergePieces(list: Piece[]): THREE.BufferGeometry {
  const gs = list.map((it) => {
    const g = it.geo;
    if (it.r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...it.r)));
    if (it.p) g.translate(...it.p);
    return g;
  });
  const out = mergeGeometries(gs, false);
  gs.forEach((g) => g.dispose());
  return out ?? new THREE.BufferGeometry();
}

/** 전시물 안 자리(x, y, z)를 세계 좌표로(받침 윗면 [px, py, pz], 돌림 yaw) */
export function loc(px: number, py: number, pz: number, yaw: number, x: number, y: number, z: number): [number, number, number] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [px + x * c + z * s, py + y, pz - x * s + z * c];
}

/** 체험 시점: 모형 앞 d m, 높이 dy. 가로 화면에서는 창에 가리지 않게 모형을 왼쪽으로 shift·d 만큼 비킨다 */
export function panelView(px: number, py: number, pz: number, yaw: number, d: number, dy: number, shift = 0.2): View {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const s = asp >= 1.3 ? -shift * d : 0;
  return { pos: loc(px, py, pz, yaw, s, dy, d), target: loc(px, py, pz, yaw, s, 0, 0) };
}

/** 구역의 정적 이름표 판을 켜고 끈다(떼어 보기 중에는 이름표가 부품을 따라가는 것만 보이게) */
export function tagGate(c: Ctx, name: string): (show: boolean) => void {
  return (show) => {
    const m = c.kit.root.getObjectByName(name);
    if (m) m.visible = show;
  };
}

/** 투명한 배경이 있는 그림판(구멍·글자만 그린 판)으로 바꾼다 */
export function clearBoard(b: Board): void {
  const m = b.mesh.material as THREE.MeshStandardMaterial;
  m.transparent = true;
  m.alphaTest = 0.04;
  m.depthWrite = false;
}

// ───────── 소리(WebAudio) — 공용 kit/audio.ts 에 임의 높이의 소리 함수가 없어 여기서 따로 내되, 소리 끔 설정을 그대로 따른다 ─────────

import { muskSoundOn } from '../../../../../musk/kit/audio';

let actx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;

export function audioCtx(): AudioContext | null {
  if (!muskSoundOn() || typeof window === 'undefined') return null;
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (ua && !ua.hasBeenActive) return null;
  try {
    if (!actx) {
      actx = new AudioContext();
      master = actx.createGain();
      master.gain.value = 0.55;
      const comp = actx.createDynamicsCompressor();
      master.connect(comp).connect(actx.destination);
    }
    if (actx.state === 'suspended') void actx.resume();
    return actx;
  } catch {
    return null;
  }
}

export function audioOut(): GainNode | null {
  return master;
}

export function noiseBuffer(a: AudioContext): AudioBuffer {
  if (noiseBuf) return noiseBuf;
  const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noiseBuf = b;
  return b;
}

/** 소리가 켜져 있는가(막대·물결은 늘 보이고, 소리만 설정을 따른다) */
export function soundOn(): boolean {
  return muskSoundOn();
}

// ───────── 체험 창(제목 → 조작 → 설명 → 전해 오는 말 → 함께 알아 둘 것 → 꼬리표 → 더 보기 → 사진) ─────────

export interface Exp3Spec {
  id: string;
  title: string;
  line: string;
  desc: string[];
  /** 전해 오는 말 카드 */
  cards?: string[];
  also?: string;
  more?: string;
  notes?: (NoteKey | string)[];
  view: View;
  viewPhone?: View;
  build(x: ExperienceCtx, p: ExpPanel): void;
  update?(dt: number, t: number): void;
  exit?(): void;
  orbit?: [number, number];
}

export const CARDS_HEAD = TEXT.hertz.cardHead;

export class Exp3 implements Experience {
  private on = false;
  constructor(private s: Exp3Spec) {}
  enter(x: ExperienceCtx): void {
    const s = this.s;
    this.on = true;
    x.panel.title(s.title, s.line);
    s.build(x, x.panel);
    x.panel.text(s.desc);
    if (s.cards?.length) {
      subHead(x.panel, CARDS_HEAD);
      x.panel.text(s.cards);
    }
    if (s.also) {
      subHead(x.panel, TEXT.ui.also);
      x.panel.text(s.also);
    }
    for (const n of s.notes ?? []) addNote(x.panel, n);
    if (s.more) x.panel.text(s.more, 'mk-exp-note');
    panelPhotos(x.panel, s.id);
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    if (asp < 0.7 && s.viewPhone) x.focus(s.viewPhone);
    else focusFit(x, s.view);
    if (s.orbit) x.setOrbitLimits(s.orbit[0], s.orbit[1]);
  }
  update(dt: number, t: number): void {
    if (this.on) this.s.update?.(dt, t);
  }
  exit(): void {
    this.on = false;
    this.s.exit?.();
  }
}

/** 단위 길이 원기둥 메시(높이 1)를 두 점 사이에 맞춘다 */
export function setRod(m: THREE.Mesh, a: [number, number, number], b: [number, number, number]): void {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const len = d.length();
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.scale.set(1, Math.max(1e-4, len), 1);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
}

/** 눈금 띠(창 안 그림판): 값 범위 [min,max]에 눈금을 긋고 바늘·반짝이는 표시를 그린다 */
export function dialStrip(
  p: ExpPanel,
  o: { min: number; max: number; major: number; label?: (v: number) => string; height?: number }
): { el: HTMLCanvasElement; draw(value: number, marks?: number[], blink?: boolean, dim?: boolean): void } {
  const cv = document.createElement('canvas');
  const W = 640;
  const H = o.height ?? 76;
  cv.width = W;
  cv.height = H;
  Object.assign(cv.style, { width: '100%', maxWidth: '420px', height: 'auto', display: 'block', margin: '4px 0', borderRadius: '8px', background: 'rgba(127,127,127,0.12)' });
  p.body.appendChild(cv);
  const g = cv.getContext('2d')!;
  const xOf = (v: number): number => 24 + ((v - o.min) / (o.max - o.min)) * (W - 48);
  const dark = document.documentElement.dataset.theme === 'dark' || window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  void dark;
  return {
    el: cv,
    draw(value: number, marks: number[] = [], blink = false, dim = false): void {
      g.clearRect(0, 0, W, H);
      g.fillStyle = 'rgba(127,127,127,0.18)';
      g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(127,127,127,0.85)';
      g.fillStyle = 'rgba(127,127,127,0.95)';
      g.font = '700 22px sans-serif';
      g.textAlign = 'center';
      g.lineWidth = 2;
      const minorStep = o.major / 5;
      for (let v = o.min; v <= o.max + 1e-6; v += minorStep) {
        const x = xOf(v);
        const isMajor = Math.abs(v / o.major - Math.round(v / o.major)) < 1e-6 || Math.abs(v - o.min) < 1e-6;
        g.beginPath();
        g.moveTo(x, H - 8);
        g.lineTo(x, H - (isMajor ? 26 : 16));
        g.stroke();
      }
      for (let v = Math.ceil(o.min / o.major) * o.major; v <= o.max + 1e-6; v += o.major) g.fillText(o.label ? o.label(v) : String(v), xOf(v), H - 32);
      if (!dim) {
        for (const m of marks) {
          const x = xOf(m);
          g.fillStyle = blink ? '#ffcf5a' : 'rgba(255,207,90,0.35)';
          g.beginPath();
          g.arc(x, 18, blink ? 11 : 8, 0, Math.PI * 2);
          g.fill();
        }
      }
      const x = xOf(value);
      g.fillStyle = '#e0574a';
      g.fillRect(x - 3, 4, 6, H - 8);
    }
  };
}

/** 창 안 칸(상자) 하나 */
export function box2(p: ExpPanel, css = ''): HTMLDivElement {
  const d = document.createElement('div');
  d.style.cssText = css;
  p.body.appendChild(d);
  return d;
}
