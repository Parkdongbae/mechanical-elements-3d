// 지금 구역 도우미 — 한글 낱말 줄바꿈 패널, 재질·메시 짧은 길, 선 그리기, 색 바꾸기.
// (정주영 박물관 로보틱스관 common.ts 의 wordWrap/wordPanel 과 같은 방식 — 키트 wrapText 는 한글을 글자마다 자른다)

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FONT } from '../../../../musk/kit/text';
import { addStatic, type Ctx } from '../common';

/** 이 구역 범위(x 18~28, z −16~16) */
export const X0 = 18;
export const X1 = 28;
export const WALL_E = 27.94;
export const WALL_N = -15.94;
export const WALL_S = 15.94;

export function wordWrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    const words = para.split(/ +/).filter((w) => w.length);
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (g.measureText(test).width <= maxW || !line) {
        line = test;
      } else {
        out.push(line);
        line = w;
      }
      while (g.measureText(line).width > maxW && line.length > 1) {
        let k = line.length - 1;
        while (k > 1 && g.measureText(line.slice(0, k)).width > maxW) k--;
        out.push(line.slice(0, k));
        line = line.slice(k);
      }
    }
    out.push(line);
  }
  return out;
}

let measureCv: CanvasRenderingContext2D | null = null;
/** kit.panel 에 넘기기 전에 제목·본문을 띄어쓰기 단위로 나눠 줄바꿈(\n)을 넣고, 본문이 잘리지 않게 세로 비를 늘린다 */
export function wordPanel<T extends { title: string; body?: string; kicker?: string; draw?: unknown; drawAt?: 'right' | 'bottom'; ratio?: number }>(spec: T, drawH = 140): T {
  measureCv ??= document.createElement('canvas').getContext('2d')!;
  const g = measureCv;
  const right = !!spec.draw && (spec.drawAt ?? 'right') === 'right';
  const textW = (right ? 1024 * 0.5 : 1024 - 140) - 4;
  g.font = `900 64px ${FONT}`;
  const tl = wordWrap(g, spec.title, textW);
  let body = spec.body;
  let bl: string[] = [];
  if (body) {
    g.font = `500 34px ${FONT}`;
    bl = wordWrap(g, body, textW);
    body = bl.join('\n');
  }
  const y0 = 52 + (spec.kicker ? 44 : 10) + tl.length * 76 + 18;
  const need = bl.length ? y0 + (bl.length - 1) * 50 + 60 + (spec.draw && !right ? 50 + drawH : 0) : 0;
  const ratio0 = spec.ratio ?? 0.62;
  const ratio = Math.max(ratio0, need / 1024);
  return { ...spec, title: tl.join('\n'), body, ratio };
}

/** 재질(이름으로 하나만) */
export function mat<T extends THREE.Material>(c: Ctx, name: string, make: () => T): T {
  return c.P.get(name, make);
}

/** 정적 상자(중심 좌표) */
export function sbox(c: Ctx, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0): THREE.Mesh {
  return addStatic(c, new THREE.BoxGeometry(w, h, d), m, x, y, z, 0, ry, 0);
}
/** 정적 원기둥(축 y) */
export function scyl(c: Ctx, m: THREE.Material, r: number, h: number, x: number, y: number, z: number, seg = 24, r2 = r): THREE.Mesh {
  return addStatic(c, new THREE.CylinderGeometry(r2, r, h, seg), m, x, y, z);
}

/** 두 점 사이 얇은 막대 지오메트리(모아서 합칠 때 쓴다) */
export function rodGeo(a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 6): THREE.BufferGeometry {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  return g;
}

export function mergeList(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const m = mergeGeometries(list, false)!;
  list.forEach((g) => g.dispose());
  return m;
}

/** 캔버스 글자 한 줄(기준선 지정) */
export function txt(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', weight = 700): void {
  g.textBaseline = 'alphabetic';
  g.textAlign = align;
  g.font = `${weight} ${size}px ${FONT}`;
  g.fillStyle = color;
  g.fillText(s, x, y);
  g.textAlign = 'left';
}

export function arrow(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, w = 8): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const hl = w * 2.6;
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1 - Math.cos(a) * hl * 0.6, y1 - Math.sin(a) * hl * 0.6);
  g.stroke();
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - Math.cos(a - 0.45) * hl, y1 - Math.sin(a - 0.45) * hl);
  g.lineTo(x1 - Math.cos(a + 0.45) * hl, y1 - Math.sin(a + 0.45) * hl);
  g.closePath();
  g.fill();
}

/** 파장(nm) → 빛 색(눈에 보이는 범위는 스펙트럼 색, 그 밖은 보이게 칠한 보라 계열) */
export function wavelengthColor(nm: number): THREE.Color {
  if (nm < 380) return new THREE.Color().setHSL(0.76, 1, 0.58);
  let r = 0;
  let g = 0;
  let b = 0;
  if (nm < 440) {
    r = -(nm - 440) / 60;
    b = 1;
  } else if (nm < 490) {
    g = (nm - 440) / 50;
    b = 1;
  } else if (nm < 510) {
    g = 1;
    b = -(nm - 510) / 20;
  } else if (nm < 580) {
    r = (nm - 510) / 70;
    g = 1;
  } else if (nm < 645) {
    r = 1;
    g = -(nm - 645) / 65;
  } else r = 1;
  return new THREE.Color(r, g, b).multiplyScalar(0.95).addScalar(0.05);
}
