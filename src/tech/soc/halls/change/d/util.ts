// 넷째 구역(d/) 작업자 도우미 — 캔버스 글 줄바꿈, 인스턴스 메시 행렬 놓기. 글은 data.ts 에서만 받는다.

import * as THREE from 'three';

/** 캔버스에 글을 maxW 폭으로 줄바꿈해 그린다(띄어쓰기 단위, 긴 낱말은 글자 단위). 마지막 줄 아래 y 를 돌려준다 */
export function wrapText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines = 99): number {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  const push = (): void => {
    if (cur) lines.push(cur);
    cur = '';
  };
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (g.measureText(test).width <= maxW) {
      cur = test;
      continue;
    }
    push();
    if (g.measureText(w).width <= maxW) {
      cur = w;
      continue;
    }
    for (const ch of w) {
      if (g.measureText(cur + ch).width > maxW) push();
      cur += ch;
    }
  }
  push();
  const shown = lines.slice(0, maxLines);
  shown.forEach((l, i) => g.fillText(l, x, y + i * lh));
  return y + shown.length * lh;
}

const tmp = new THREE.Object3D();

/** 인스턴스 메시 i 번째를 위치·크기·y 회전으로 놓는다 */
export function setInst(m: THREE.InstancedMesh, i: number, p: [number, number, number], s: [number, number, number], ry = 0): void {
  tmp.position.set(...p);
  tmp.rotation.set(0, ry, 0);
  tmp.scale.set(Math.max(1e-4, s[0]), Math.max(1e-4, s[1]), Math.max(1e-4, s[2]));
  tmp.updateMatrix();
  m.setMatrixAt(i, tmp.matrix);
  m.instanceMatrix.needsUpdate = true;
}

/** 색 0xRRGGBB → '#rrggbb' */
export function hex(c: number): string {
  return '#' + c.toString(16).padStart(6, '0');
}
