// 컴퓨터·인터넷관 첫째·셋째 구역 작업자가 함께 쓰는 작은 도우미(주인 파일 common.ts 는 고치지 않는다).
// 한 전시대 = 받침 + 정적 모형(c.statics, 주인이 재질별로 합침) + 움직이는 모형(kit.root) + 체험(Exp).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../../musk/types';
import { photoFigure, photosFor } from '../../../../shared/photo';
import { COMM_PHOTOS } from '../../../photos';
import type { Board, Ctx, View } from '../common';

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

/** 전시대 창에 사진 칸(표에 있을 때만) */
export function addPhoto(x: ExperienceCtx, id: string): void {
  const p = photosFor(COMM_PHOTOS, id)[0];
  const f = photoFigure('comm', p);
  if (f) x.panel.body.appendChild(f);
}

/** 전시물 안 자리(x, y, z)를 세계 좌표로(받침 윗면 [px, py, pz], 돌림 yaw) */
export function loc(px: number, py: number, pz: number, yaw: number, x: number, y: number, z: number): [number, number, number] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [px + x * c + z * s, py + y, pz - x * s + z * c];
}

/** 체험 시점: 모형 앞 d m, 높이 dy. 가로 화면에서는 오른쪽 창에 가리지 않게 모형을 왼쪽으로 shift·d 만큼 비킨다 */
export function panelView(px: number, py: number, pz: number, yaw: number, d: number, dy: number, shift = 0.2): View {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const s = asp >= 1.3 ? -shift * d : 0;
  return { pos: loc(px, py, pz, yaw, s, dy, d), target: loc(px, py, pz, yaw, s, 0, 0) };
}

/** 구역의 정적 이름표 판(TagBag.flush 가 붙인 이름의 메시)을 켜고 끈다 — 떼어 보기 중에는 이름표가 부품을 따라가는 것만 보이게 */
export function tagGate(c: Ctx, name: string): (show: boolean) => void {
  return (show) => {
    const m = c.kit.root.getObjectByName(name);
    if (m) m.visible = show;
  };
}

/** 투명한 배경이 있는 그림판(글자·도형만 그린 판)으로 바꾼다 */
export function clearBoard(b: Board): void {
  const m = b.mesh.material as THREE.MeshStandardMaterial;
  m.transparent = true;
  m.alphaTest = 0.04;
  m.depthWrite = false;
}

/** 작은 DOM 도우미: 요소 만들기 */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, style: Partial<CSSStyleDeclaration> = {}, text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  Object.assign(e.style, style);
  if (text) e.textContent = text;
  return e;
}

/** 소리 끔 설정(muskSoundOn)을 따르는 짧은 소리 재생(WebAudio). 소리를 못 내면 false */
let actx: AudioContext | null = null;
let amaster: GainNode | null = null;
let alive: AudioBufferSourceNode[] = [];

export function audioReady(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (ua && !ua.hasBeenActive) return null;
  try {
    if (!actx) {
      actx = new AudioContext();
      amaster = actx.createGain();
      amaster.gain.value = 0.6;
      const comp = actx.createDynamicsCompressor();
      amaster.connect(comp).connect(actx.destination);
    }
    if (actx.state === 'suspended') void actx.resume();
    return actx;
  } catch {
    return null;
  }
}

/** 표본 배열(재생 표본율 sr)을 한 번 들려 준다. on 이 false 면(소리 끔) 아무것도 하지 않고 false */
export function playSamples(on: boolean, data: Float32Array, sr: number): boolean {
  if (!on) return false;
  const c = audioReady();
  if (!c || !amaster) return false;
  stopSamples();
  const buf = c.createBuffer(1, data.length, sr);
  buf.getChannelData(0).set(data);
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  const t = c.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(1, t + 0.02);
  g.gain.setValueAtTime(1, t + buf.duration - 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + buf.duration);
  src.connect(g).connect(amaster);
  src.start();
  alive.push(src);
  src.onended = (): void => {
    alive = alive.filter((s) => s !== src);
  };
  return true;
}

export function stopSamples(): void {
  for (const s of alive) {
    try {
      s.stop();
    } catch {
      /* 이미 끝남 */
    }
  }
  alive = [];
}

/** 글을 칸 너비에 맞춰 줄바꿈해 그린다(빈칸에서 먼저, 없으면 글자 사이). 마지막 줄 다음 y 를 돌려준다 */
export function wrapText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines = 99): number {
  let line = '';
  let yy = y;
  let n = 0;
  const flush = (): void => {
    g.fillText(line, x, yy);
    yy += lh;
    n++;
  };
  for (const ch of text) {
    const t = line + ch;
    if (g.measureText(t).width > maxW && line) {
      const sp = line.lastIndexOf(' ');
      if (sp > line.length * 0.4 && ch !== ' ') {
        const head = line.slice(0, sp);
        const tail = line.slice(sp + 1);
        const keep = line;
        line = head;
        flush();
        line = tail + ch;
        void keep;
      } else {
        flush();
        line = ch === ' ' ? '' : ch;
      }
      if (n >= maxLines) return yy;
    } else line = t;
  }
  if (line && n < maxLines) flush();
  return yy;
}
