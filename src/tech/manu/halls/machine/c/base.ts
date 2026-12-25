// 셋째 구역(c/) 공통 도우미(작업자) — 전시대 틀(받침 + 모형 묶음 + 이름표 + 조명), 톱니바퀴 꼴, 무늬 판, 육각 꼴.
// 모형 묶음 g 는 받침 윗면 가운데가 원점이고 앞면이 +z(slot.yaw 로 돌린다). 막대·원기둥·단추 줄·시간표는 a/base.ts 것을 그대로 쓴다.

import * as THREE from 'three';
import { type Ctx, type TagBag, plinthFor, light, canvasTex, C_COLOR } from '../common';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Slot } from '../zone';

export { box, cyl, row, Timeline, frontView, world } from '../a/base';

export interface Frame {
  /** 받침 윗면 높이 */
  top: number;
  fx: number;
  fz: number;
  /** 모형 묶음(받침 윗면 가운데, 앞 +z) */
  g: THREE.Group;
}

/** 받침 + 모형 묶음 + 제목(·기둥 발명품 표시) 이름표 + 전시 조명(그림자 없음) */
export function frameC(c: Ctx, s: Slot, tags: TagBag, title: string, part: string | undefined, tagY = 1.3): Frame {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowC);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  tags.add(title, [x + fx * 0.02, top + tagY, z + fz * 0.02], { yaw: s.yaw, color: C_COLOR });
  if (part) tags.add(part, [x + fx * 0.02, top + tagY - 0.13, z + fz * 0.02], { yaw: s.yaw, color: C_COLOR });
  light(c, [x + fx * 2.2, 5.0, z + fz * 2.2], [x, top + 0.45, z], { intensity: 170, angle: 0.42 });
  return { top, fx, fz, g };
}

/**
 * 톱니바퀴(축 = z, 가운데 z = 0). r 바깥 반지름, teeth 톱니 수, 구멍 반지름 bore(0 이면 구멍 없음).
 * 톱니 높이는 반지름에 비례(r × 0.14). 맞물릴 두 바퀴는 teeth 가 반지름에 비례하면 톱니 크기가 같다.
 */
export function gearGeo(r: number, teeth: number, thick: number, bore = 0): THREE.BufferGeometry {
  const h = r * 0.14;
  const r0 = r - h;
  const s = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const pts: [number, number][] = [
      [r0, a],
      [r, a + step * 0.18],
      [r, a + step * 0.45],
      [r0, a + step * 0.63]
    ];
    pts.forEach(([q, ang], k) => {
      const x = Math.cos(ang) * q;
      const y = Math.sin(ang) * q;
      if (i === 0 && k === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    });
  }
  s.closePath();
  if (bore > 0) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, bore, 0, Math.PI * 2, true);
    s.holes.push(hole);
  }
  const geo = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 12 });
  geo.translate(0, 0, -thick / 2);
  return geo;
}

/** 비스듬한 줄무늬(나사 줄처럼 보임). 원기둥에 씌워 축 둘레로 돌리면 줄이 흘러간다 */
export function diagTex(base: string, ink: string, rep: number, lines = 8): THREE.CanvasTexture {
  const t = canvasTex(64, 64, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = ink;
    g.lineWidth = 9;
    const d = 64 / lines;
    for (let k = -lines; k < lines * 2; k++) {
      g.beginPath();
      g.moveTo(k * d, 0);
      g.lineTo(k * d + 64, 64);
      g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, rep);
  return t;
}

/** 육각 막대(축 = y) 반지름 r, 높이 h */
export function hexGeo(r: number, h: number): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r, r, h, 6);
}

/** 눈금 띠 그림(가로 길이 len 칸, 칸마다 짧은 금, 5칸마다 긴 금) */
export function tickTex(w: number, h: number, bg: string, ink: string, ticks: number, long = 5): THREE.CanvasTexture {
  const t = canvasTex(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = ink;
    g.lineWidth = 2;
    for (let k = 0; k <= ticks; k++) {
      const x = 2 + (k * (w - 4)) / ticks;
      const l = k % long === 0 ? h * 0.62 : h * 0.34;
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x, h - l);
      g.stroke();
    }
  });
  t.anisotropy = 4;
  return t;
}

/** 모양이 같은 메시 여럿을 한 덩이로(재질 하나, 위치·돌림을 구워 넣는다) — 그리기 호출을 줄인다 */
export function fuse(mat: THREE.Material, list: THREE.Mesh[]): THREE.Mesh {
  const geos = list.map((m) => {
    m.updateMatrix();
    const g = m.geometry.clone().applyMatrix4(m.matrix);
    m.geometry.dispose();
    return g;
  });
  return new THREE.Mesh(mergeGeometries(geos, false)!, mat);
}

/** 고르기 단추 한 줄(mc-pick). 고른 번호는 setSel 로 붙인다 */
export function pickRow(parent: HTMLElement, labels: string[], onPick: (i: number) => void): { btns: HTMLButtonElement[]; setSel(i: number): void } {
  const d = document.createElement('div');
  d.className = 'mc-pick';
  const btns = labels.map((t, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = t;
    b.addEventListener('click', () => onPick(i));
    d.appendChild(b);
    return b;
  });
  parent.appendChild(d);
  return { btns, setSel: (i) => btns.forEach((b, k) => b.classList.toggle('sel', k === i)) };
}

/** 작은 제목 줄(mc-sec) */
export function sec(parent: HTMLElement, text: string): HTMLElement {
  const e = document.createElement('div');
  e.className = 'mc-sec';
  e.textContent = text;
  parent.appendChild(e);
  return e;
}

/**
 * 메시 여럿을 꼭짓점 색으로 합쳐 그리기 호출을 줄인다. 재질의 색을 꼭짓점에 구워 넣고, 쇠(metalness > 0.4)와 그 밖으로 나눠 최대 둘로 합친다.
 * 합친 뒤 원래 메시의 위치·돌림이 모양에 들어가므로 움직이는 부품은 부품마다 따로 합쳐 묶음에 넣는다.
 */
export function fuseAuto(c: Ctx, list: THREE.Mesh[]): THREE.Mesh[] {
  const groups: Record<'metal' | 'matte', THREE.BufferGeometry[]> = { metal: [], matte: [] };
  for (const m of list) {
    m.updateMatrix();
    const mat = m.material as THREE.MeshStandardMaterial;
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
    const n = g.attributes.position!.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      col[i * 3] = mat.color.r;
      col[i * 3 + 1] = mat.color.g;
      col[i * 3 + 2] = mat.color.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    groups[mat.metalness > 0.4 ? 'metal' : 'matte'].push(g);
    m.geometry.dispose();
  }
  const out: THREE.Mesh[] = [];
  for (const k of ['matte', 'metal'] as const) {
    if (!groups[k].length) continue;
    const mat = c.P.get(`mc:vc-${k}`, () => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: k === 'metal' ? 0.75 : 0.05, roughness: k === 'metal' ? 0.4 : 0.62 }));
    const merged = mergeGeometries(groups[k], false)!;
    groups[k].forEach((g) => g.dispose());
    out.push(new THREE.Mesh(merged, mat));
  }
  return out;
}
