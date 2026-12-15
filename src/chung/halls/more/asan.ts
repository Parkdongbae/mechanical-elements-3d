// 전시대: 재단과 병원 — 두 사실을 나란히만 놓는다(관계 단정 금지, _fixes.md).
// 받침 위 두 개의 세운 판: 왼쪽 「1977 아산사회복지재단이 세워졌어요」, 오른쪽 「1989.6.23 서울아산병원이 문을 열었어요」,
// 둘 사이 바닥에 해마다 눈금(1977~1989)이 있는 자와 「12년 사이」 호. 병원 홍보로 읽히지 않게 그림은 연도 자뿐이다.

import * as THREE from 'three';
import { FONT, roundRect } from '../../../musk/kit/text';
import { type Ctx, PH, canvasTex, addTags, hoist } from './common';
import { TEXT } from './data';

const T = TEXT.asan;
export const ASAN_HW = 2.3;
export const ASAN_HD = 0.65;

/** 띄어쓰기 단위로 줄 바꾸기(한글 낱말이 중간에 끊기지 않게) */
function wordWrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(' ')) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxW && line) {
      out.push(line);
      line = w;
    } else line = test;
  }
  if (line) out.push(line);
  return out;
}

function slab(c: Ctx, year: string, text: string, kicker: string, color: string): THREE.Mesh {
  const tex = canvasTex(640, 1000, (g) => {
    g.fillStyle = '#10141c';
    roundRect(g, 0, 0, 640, 1000, 36);
    g.fill();
    g.fillStyle = color;
    g.fillRect(0, 0, 640, 18);
    g.fillRect(40, 70, 12, 120);
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillStyle = color;
    g.font = `800 40px ${FONT}`;
    g.fillText(kicker, 76, 62);
    g.fillStyle = '#ffffff';
    g.font = `900 ${year.length > 5 ? 112 : 168}px ${FONT}`;
    g.fillText(year, 76, 118);
    g.fillStyle = '#d9e3ee';
    g.font = `700 52px ${FONT}`;
    let y = 400;
    for (const l of wordWrap(g, text, 500)) {
      g.fillText(l, 76, y);
      y += 74;
    }
    g.fillStyle = color;
    g.fillRect(76, 900, 140, 8);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.8), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: c.bright ? 0.5 : 0.8, roughness: 0.4 }));
  return m;
}

export function buildAsan(c: Ctx, pos: [number, number]): void {
  const kit = c.kit;
  const h = PH.asan;
  const g = new THREE.Group();
  g.name = 'asan-stage';
  g.position.set(pos[0], 0, pos[1]);
  kit.root.add(g);
  const st = new THREE.Group();
  g.add(st);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    st.add(m);
    return m;
  };
  // 받침
  add(new THREE.BoxGeometry(ASAN_HW * 2, h - 0.1, ASAN_HD * 2), c.M.plinth, 0, 0.08 + (h - 0.1) / 2, 0);
  add(new THREE.BoxGeometry(ASAN_HW * 2 - 0.1, 0.08, ASAN_HD * 2 - 0.1), c.M.frame, 0, 0.04, 0);
  add(new THREE.BoxGeometry(ASAN_HW * 2 + 0.02, 0.03, ASAN_HD * 2 + 0.02), c.M.plinthTop, 0, h - 0.015, 0);
  for (const [w, d, ox, oz] of [
    [ASAN_HW * 2 - 0.1, 0.02, 0, ASAN_HD - 0.05],
    [ASAN_HW * 2 - 0.1, 0.02, 0, -ASAN_HD + 0.05],
    [0.02, ASAN_HD * 2 - 0.1, ASAN_HW - 0.05, 0],
    [0.02, ASAN_HD * 2 - 0.1, -ASAN_HW + 0.05, 0]
  ] as const)
    add(new THREE.BoxGeometry(w, 0.02, d), c.M.glow, ox, 0.07, oz);
  kit.collider.addBox(pos[0], pos[1], ASAN_HW + 0.1, ASAN_HD + 0.1);
  // 연도 자(1977 ~ 1989: 열세 칸)
  const x0 = -1.0;
  const x1 = 1.0;
  const dark = c.M.dark;
  add(new THREE.BoxGeometry(x1 - x0 + 0.2, 0.025, 0.1), dark, 0, h + 0.0125, 0.25);
  for (let i = 0; i <= 12; i++) {
    const x = x0 + ((x1 - x0) * i) / 12;
    const big = i === 0 || i === 12;
    add(new THREE.BoxGeometry(0.014, 0.012 + (big ? 0.06 : 0.02), 0.014), big ? c.M.glowAmber : c.M.glow, x, h + 0.025 + (big ? 0.036 : 0.016), 0.25);
  }
  // 두 판을 세우는 받침 기둥
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(1.25, 0.06, 0.2), dark, sx * 1.55, h + 0.03, -0.15);
    add(new THREE.BoxGeometry(0.08, 0.2, 0.08), dark, sx * 1.55, h + 0.1, -0.2);
  }
  // 두 판
  const left = slab(c, T.left.y, T.left.t, T.kicker, '#14b8a6');
  left.position.set(-1.55, h + 0.06 + 0.9, -0.1);
  const right = slab(c, T.right.y, T.right.t, T.kicker, '#ffb347');
  right.position.set(1.55, h + 0.06 + 0.9, -0.1);
  g.add(left, right);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(1.25, 1.9, 0.05), dark, s * 1.55, h + 0.06 + 0.9, -0.15);
  // 자 위 안내 호(12년 사이)
  const arc = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.012, 6, 48, Math.PI), c.M.glowAmber);
  arc.scale.set(1, 0.32, 1);
  arc.position.set(0, h + 0.1, 0.25);
  g.add(arc);
  addTags(c, g, [{ text: T.span, pos: [0, h + 0.5, 0.25] }], 0.085);
  hoist(c, g, [left, right]);
}
