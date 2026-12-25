// 첫째·둘째 구역 작업자 공용 도우미(a/·b/ 전시대가 함께 쓴다) — 받침 위 지역 틀(정적·움직이는 묶음), 상자·원기둥, 이름표 자리,
// 그림판 글 맞추기, 창의 카드 고르기 줄·칸 격자, 깜박임, 시범 차례. 공통(common.ts)에 없는 작은 것만 둔다.

import * as THREE from 'three';
import { type Ctx, type TagBag, plinthFor, light, el } from '../common';
import type { Slot } from '../zone';
import { FONT } from '../../../../../musk/kit/text';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const Y = new THREE.Vector3(0, 1, 0);

/** 받침 위 지역 틀: st(정적 — c.statics), dy(움직이는 것 — kit.root). 둘 다 받침 윗면 가운데에 있고 slot.yaw 로 돌아 있다(지역 +z = 앞면) */
export interface Frame {
  s: Slot;
  top: number;
  fx: number;
  fz: number;
  st: THREE.Group;
  dy: THREE.Group;
  /** 지역 좌표 → 방 좌표 */
  w(l: [number, number, number]): [number, number, number];
  /** 이름표(지역 좌표, 앞면을 봄) */
  tag(tags: TagBag, text: string, l: [number, number, number], color: number): void;
}

export function frame(c: Ctx, s: Slot, glow: THREE.Material): Frame {
  const top = plinthFor(c, s, glow);
  const mk = (name: string): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(s.pos[0], top, s.pos[1]);
    g.rotation.y = s.yaw;
    return g;
  };
  const st = mk(`sv:${s.id}:st`);
  c.statics.add(st);
  const dy = mk(`sv:${s.id}`);
  c.kit.root.add(dy);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const w = (l: [number, number, number]): [number, number, number] => {
    const v = new THREE.Vector3(...l).applyAxisAngle(Y, s.yaw);
    return [s.pos[0] + v.x, top + v.y, s.pos[1] + v.z];
  };
  // 체험 조명 하나(앞 위에서 받침 윗면으로)
  light(c, [s.pos[0] + fx * 1.5, 3.8, s.pos[1] + fz * 1.5], [s.pos[0], top + 0.2, s.pos[1]], { angle: 0.4 });
  return {
    s,
    top,
    fx,
    fz,
    st,
    dy,
    w,
    tag: (tags, text, l, color) => tags.add(text, w(l), { yaw: s.yaw, color })
  };
}

export function box(mat: THREE.Material, size: [number, number, number], pos: [number, number, number]): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  m.position.set(...pos);
  return m;
}

export function cyl(mat: THREE.Material, r: number, h: number, pos: [number, number, number], seg = 16): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  m.position.set(...pos);
  return m;
}

/** 그림판 칸 안에 글 맞춰 쓰기(낱말 단위로 maxLines 줄까지 감싸고, 넘치면 글자를 줄인다) */
export function fitText(g: CanvasRenderingContext2D, text: string, cx: number, cy: number, maxW: number, maxH: number, px: number, maxLines = 3, weight = 800): void {
  const words = text.split(' ');
  let size = px;
  let lines: string[] = [];
  for (let k = 0; k < 12; k++) {
    g.font = `${weight} ${size}px ${FONT}`;
    lines = [];
    let cur = '';
    for (const wd of words) {
      const t = cur ? `${cur} ${wd}` : wd;
      if (g.measureText(t).width > maxW && cur) {
        lines.push(cur);
        cur = wd;
      } else cur = t;
    }
    if (cur) lines.push(cur);
    const wide = Math.max(...lines.map((l) => g.measureText(l).width));
    if (lines.length <= maxLines && wide <= maxW && lines.length * size * 1.15 <= maxH) break;
    size *= 0.9;
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const lh = size * 1.15;
  const y0 = cy - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => g.fillText(l, cx, y0 + i * lh));
}

/** 창: 카드 고르기 줄(sv-pick). 누르면 onPick(번호) */
export function pickRow(parent: HTMLElement, labels: string[], onPick: (i: number) => void, cls = 'sv-pick'): HTMLButtonElement[] {
  const d = el('div', cls);
  parent.appendChild(d);
  return labels.map((t, i) => {
    const b = el('button', '', t);
    b.type = 'button';
    b.dataset.i = String(i);
    b.addEventListener('click', () => onPick(i));
    d.appendChild(b);
    return b;
  });
}

/** 창: 칸 격자(sv-slots). 칸마다 작은 머리글·본문·놓인 것(em) */
export function slotGrid(parent: HTMLElement, n: number, cols: '' | 'c2' | 'c4' | 'c6', onPick: (i: number) => void): HTMLButtonElement[] {
  const d = el('div', `sv-slots ${cols}`.trim());
  parent.appendChild(d);
  const out: HTMLButtonElement[] = [];
  for (let i = 0; i < n; i++) {
    const b = el('button');
    b.type = 'button';
    b.dataset.i = String(i);
    b.append(el('small'), el('span'), el('em'));
    b.addEventListener('click', () => onPick(i));
    d.appendChild(b);
    out.push(b);
  }
  return out;
}

export function setSlot(b: HTMLButtonElement, small: string, main: string, em: string): void {
  (b.children[0] as HTMLElement).textContent = small;
  (b.children[1] as HTMLElement).textContent = main;
  (b.children[2] as HTMLElement).textContent = em;
}

/** 잠깐 붉게(bad) 깜박이기 */
export function flash(b: HTMLElement | undefined, cls = 'bad', ms = 1100): void {
  if (!b) return;
  b.classList.add(cls);
  setTimeout(() => b.classList.remove(cls), ms);
}

/** 시범 보기 차례(앞 일이 끝나고 delay 초 뒤 다음 일) */
export class Steps {
  private q: { d: number; f: () => void }[] = [];
  private t = 0;
  get busy(): boolean {
    return this.q.length > 0;
  }
  add(delay: number, f: () => void): this {
    this.q.push({ d: delay, f });
    return this;
  }
  cancel(): void {
    this.q.length = 0;
    this.t = 0;
  }
  update(dt: number): void {
    if (!this.q.length) return;
    this.t += dt;
    while (this.q.length && this.t >= this.q[0]!.d) {
      this.t -= this.q[0]!.d;
      const s = this.q.shift()!;
      s.f();
    }
    if (!this.q.length) this.t = 0;
  }
}

/** InstancedMesh 하나(색은 인스턴스마다). 바운딩 구는 지역 좌표의 고정 구(움직여도 잘리지 않게) */
export function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, n: number, sphere: [number, number, number, number]): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, mat, n);
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < n; i++) im.setColorAt(i, white);
  im.boundingSphere = new THREE.Sphere(new THREE.Vector3(sphere[0], sphere[1], sphere[2]), sphere[3]);
  return im;
}

/** 같은 재질로 그릴 꼴 여럿을 하나로(모두 index 가 있는 기본 꼴) */
export function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(list, false)!;
  list.forEach((x) => x.dispose());
  return g;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
/** 인스턴스 하나 놓기 */
export function setInst(im: THREE.InstancedMesh, i: number, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0], scale: [number, number, number] = [1, 1, 1]): void {
  _q.setFromEuler(_e.set(...rot));
  _m.compose(_p.set(...pos), _q, _s.set(...scale));
  im.setMatrixAt(i, _m);
}
