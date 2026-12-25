// 발명 이야기의 관 방(주인) — 발명 이야기를 따라 걷는 책 속 전시실.
// 벽: 아래는 책등이 줄지어 꽂힌 책장 무늬, 위는 크림빛 종이 벽과 「이야기 띠」(쪽 번호처럼 이어지는 가는 줄). 천장: 나무 보 + 매단 전구 꼴 등.
// 바닥: 밝은 나무 + 구역색 테두리, 가운데 통로에 굽이치는 「이야기 길」(점선 발자국)과 「그래서 → 다음」 화살표.
// 그 밖: 천장 구역 표지 넷, 바닥 연도 띠 넷(yearBand), 구역 입구 판(책 꼴 받침), 들어가는 글, 벽 패널 둘(여섯 물음 읽는 법 · 이어 보기),
//   나가는 길 패널, 벽 사진 액자(사진 표 INV_PHOTOS 의 이 관 전시대 사진 — photoFrame), 책장·책 더미 소품.

import * as THREE from 'three';
import { type Ctx, canvasTex, tagSheet, A_COLOR, B_COLOR, C_COLOR, D_COLOR, SR_COLOR, SR_2, rng } from './common';
import { TEXT, fill } from './data';
import type { Zone, ZoneKey } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { yearBand } from '../../../shared/yearBand';
import { photoFrame, findPhoto } from '../../../shared/photo';
import { INV_PHOTOS } from '../../photos';
import { isInvHallOpen } from '../../registry';

const T = TEXT;
/** 벽 패널을 벽에서 띄우는 거리 */
const OFF = 0.1;
/** 책장 무늬 높이(벽 아래) */
const SHELF_H = 1.25;

/** 구역 x 범위·색 */
const ZONES: { key: ZoneKey; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

/** 벽 사진 액자(사진 id, 가운데 x, 벽 n/s) — 전시대 뒤 벽. 표에 없는 사진은 걸리지 않는다 */
const PHOTOS: [string, number, 'n' | 's'][] = [
  ['story-type-jikji-book', -21.5, 'n'],
  ['story-type-metal-blocks', -19.7, 'n'],
  ['story-rain-gongju', -18.1, 's'],
  ['story-rain-museum', -16.2, 's'],
  ['story-small-safetypin-hunt', -10.8, 'n'],
  ['story-zipper-sundback-patent', -7.2, 's'],
  ['story-can-warner-patent', -3.4, 'n'],
  ['story-bulb-edison-carbon', 0.0, 's'],
  ['story-velcro-hooks-loops', 9.0, 's'],
  ['story-life-hangul-typewriter-type', 22.6, 's']
];

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  bands(c);
  walls(c);
  props(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  photos(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 천장: 나무 보 + 매단 전구 꼴 등 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'sr:ceiling';
  c.kit.root.add(ceil);
  const yb = H - 0.35;
  for (let x = -24; x <= 24; x += 6) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, D - 0.2), c.M.woodDark);
    b.position.set(x, yb, 0);
    ceil.add(b);
  }
  for (const z of [-6.6, 0, 6.6]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.16, 0.14), c.M.woodDark);
    b.position.set(0, yb - 0.22, z);
    ceil.add(b);
  }
  // 매단 전구 꼴 등(통로 위 두 줄): 줄 + 놋쇠 꼭지 + 유리 전구(빛나는 알)
  const glass = c.P.get('sr:lampGlass', () => new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffe2a0, emissiveIntensity: c.bright ? 1.1 : 2.2, roughness: 0.2, metalness: 0 }));
  for (let x = -24; x <= 24; x += 4) {
    for (const z of [-2.0, 2.0]) {
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, yb - 4.4, 4), c.M.dark);
      wire.position.set(x, (yb + 4.4) / 2, z);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 10), c.M.brass);
      cap.position.set(x, 4.36, z);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), glass);
      bulb.scale.set(1, 1.2, 1);
      bulb.position.set(x, 4.13, z);
      ceil.add(wire, cap, bulb);
    }
  }
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    const add = (k: number, x: number): void => {
      const p = new THREE.PointLight(0xffe2b8, k * 0.45, 0, 1.4);
      p.position.set(x, 3.9, 0);
      c.kit.root.add(p);
    };
    add(220, -24);
    add(300, -16);
    add(300, -6);
    add(300, 4);
    add(300, 14);
    add(280, 23);
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.55);
  }
}

// ───────── 천장 구역 표지(통로 위, 앞뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const cols = ZONES.map((z) => z.color);
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#f6efdf';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 20, 256);
      g.fillRect(1004, y0, 20, 256);
      g.font = `800 52px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 34);
      g.fillStyle = '#2a2318';
      let fs = 72;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 900) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 118);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'sr:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const sy = 4.55;
  const top = H - 0.5;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2 + (z.key === 'C' ? -2.6 : 0);
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.0, 1.0);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.06, 4.06), c.M.woodDark);
    back.position.set(sx, sy, 0);
    frame.add(back);
    for (const dz of [-1.7, 1.7]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (sy + 0.53), 4), c.M.dark);
      w.position.set(sx, (top + sy + 0.53) / 2, dz);
      frame.add(w);
    }
  });
  grp.add(frame);
  mergeStatic(frame);
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.6 })));
}

// ───────── 바닥: 밝은 나무 + 구역색 테두리 + 굽이치는 이야기 길 + 화살표 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(23);
  const tex = canvasTex(W * PX, D * PX, (g) => {
    // 널빤지(동서로 길게, 폭 0.24 m)
    const pw = 0.24 * PX;
    for (let row = 0; row * pw < D * PX; row++) {
      let x = -r() * 3 * PX;
      while (x < W * PX) {
        const len = (1.8 + r() * 2.2) * PX;
        const v = 0.9 + r() * 0.16;
        const base = b ? [214, 184, 142] : [96, 76, 54];
        g.fillStyle = `rgb(${Math.round(base[0]! * v)},${Math.round(base[1]! * v)},${Math.round(base[2]! * v)})`;
        g.fillRect(x, row * pw, len, pw);
        g.fillStyle = b ? 'rgba(90,60,30,.35)' : 'rgba(0,0,0,.45)';
        g.fillRect(x + len - 1, row * pw, 2, pw);
        x += len;
      }
      g.fillStyle = b ? 'rgba(90,60,30,.28)' : 'rgba(0,0,0,.4)';
      g.fillRect(0, row * pw + pw - 1, W * PX, 1.5);
    }
    // 들어가는 곳(옅은 청록 판)
    g.fillStyle = css(SR_2);
    g.globalAlpha = b ? 0.3 : 0.07;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    // 구역 색 테두리(전시대 두 줄)
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      for (const [za, zb] of [
        [-10.9, -AISLE - 0.25],
        [AISLE + 0.25, 10.9]
      ] as const) {
        g.globalAlpha = b ? 0.12 : 0.08;
        g.fillStyle = css(z.color);
        roundRect(g, x0, toZ(za), x1 - x0, toZ(zb) - toZ(za), 30);
        g.fill();
        g.globalAlpha = b ? 0.7 : 0.5;
        g.strokeStyle = css(z.color);
        g.lineWidth = 5;
        roundRect(g, x0 + 8, toZ(za) + 8, x1 - x0 - 16, toZ(zb) - toZ(za) - 16, 26);
        g.stroke();
      }
    }
    // 굽이치는 이야기 길(통로 안, 북·남 전시대 쪽으로 번갈아 굽음) — 넓은 옅은 띠 + 가운데 점선 발자국
    const ax0 = X_A + 0.6;
    const ax1 = X_END - 2.0;
    const zAt = (x: number): number => Math.sin(((x - ax0) / 3.5) * Math.PI) * (AISLE - 0.9);
    g.lineCap = 'round';
    g.globalAlpha = b ? 0.35 : 0.22;
    g.strokeStyle = b ? '#fff4dc' : '#c9b48a';
    g.lineWidth = 0.9 * PX;
    g.beginPath();
    for (let x = ax0; x <= ax1; x += 0.1) {
      if (x === ax0) g.moveTo(toX(x), toZ(zAt(x)));
      else g.lineTo(toX(x), toZ(zAt(x)));
    }
    g.stroke();
    g.globalAlpha = b ? 0.8 : 0.6;
    g.fillStyle = css(SR_COLOR);
    for (let x = ax0; x <= ax1; x += 0.45) {
      g.beginPath();
      g.ellipse(toX(x), toZ(zAt(x)), 0.09 * PX, 0.06 * PX, 0, 0, Math.PI * 2);
      g.fill();
    }
    // 「그래서 → 다음」 화살표(구역마다 하나, 서 → 동)
    g.globalAlpha = b ? 0.9 : 0.75;
    for (const z of ZONES) {
      const x = z.x0 + 2.6;
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = b ? '#1f6e64' : '#7fd6c8';
      g.beginPath();
      g.moveTo(cx - L / 2, cz - w * 0.22);
      g.lineTo(cx + L / 2 - w * 1.3, cz - w * 0.22);
      g.lineTo(cx + L / 2 - w * 1.3, cz - w * 0.55);
      g.lineTo(cx + L / 2, cz);
      g.lineTo(cx + L / 2 - w * 1.3, cz + w * 0.55);
      g.lineTo(cx + L / 2 - w * 1.3, cz + w * 0.22);
      g.lineTo(cx - L / 2, cz + w * 0.22);
      g.closePath();
      g.fill();
      g.font = `800 ${Math.round(0.26 * PX)}px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText(T.arrowNext, cx - L / 2, cz + w * 0.75);
    }
    g.globalAlpha = 1;
  });
  tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: tex, roughness: b ? 0.75 : 0.7, metalness: 0 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.005;
  m.receiveShadow = true;
  m.name = 'sr:floorPlanks';
  c.kit.root.add(m);
}

// ───────── 연도 띠 넷(공용 yearBand) ─────────

function bands(c: Ctx): void {
  const list: [number, { year: string; text: string }, number][] = [
    [X_A, T.bands.A, A_COLOR],
    [X_B, T.bands.B, B_COLOR],
    [X_C, T.bands.C, C_COLOR],
    [X_D, T.bands.D, D_COLOR]
  ];
  for (const [x, bb, color] of list) c.kit.root.add(yearBand({ x, length: D - 1.4, width: 1.0, year: bb.year, text: bb.text, color, bright: c.bright }));
}

// ───────── 벽: 책장 무늬(아래) + 종이 벽(위) + 이야기 띠 ─────────

function shelfTexture(bright: boolean): THREE.CanvasTexture {
  const t = canvasTex(1024, 256, (g) => {
    g.fillStyle = bright ? '#6b4426' : '#3a2616';
    g.fillRect(0, 0, 1024, 256);
    const r = rng(5);
    const cols = ['#a34a3a', '#2f5f9a', '#3f8a5a', '#c99a2e', '#6d4c8c', '#2f9e8f', '#e0d4b8', '#8a5a32', '#c8463a', '#44607a'];
    // 선반 두 칸(책 높이가 조금씩 다름)
    for (const [y0, y1] of [
      [10, 122],
      [134, 246]
    ] as const) {
      let x = 4;
      while (x < 1020) {
        const w = 14 + Math.floor(r() * 22);
        const h = (y1 - y0) * (0.72 + r() * 0.26);
        const col = cols[Math.floor(r() * cols.length)]!;
        g.fillStyle = col;
        g.globalAlpha = bright ? 1 : 0.7;
        g.fillRect(x, y1 - h, w - 2, h);
        g.fillStyle = 'rgba(255,240,200,.55)';
        g.fillRect(x + 2, y1 - h + h * 0.18, w - 6, 3);
        g.fillRect(x + 2, y1 - h * 0.25, w - 6, 2);
        g.globalAlpha = 1;
        x += w;
        if (r() < 0.06) x += 18;
      }
      g.fillStyle = bright ? '#4e3019' : '#24170c';
      g.fillRect(0, y1, 1024, 10);
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

function wallPlane(len: number, h: number, ux: number, uy: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(len, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / ux), uv.getY(k) * (h / uy));
  return geo;
}

function walls(c: Ctx): void {
  const shelf = c.P.get('sr:shelfWall', () => new THREE.MeshStandardMaterial({ map: shelfTexture(c.bright), roughness: 0.85, metalness: 0 }));
  const paper = c.P.get('sr:paperWall', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xf3ead6 : 0x6f685a, roughness: 0.95 }));
  const sg: THREE.BufferGeometry[] = [];
  const pg: THREE.BufferGeometry[] = [];
  const base = 0.15;
  const hs = SHELF_H - base;
  const hp = H - SHELF_H;
  const put = (list: THREE.BufferGeometry[], len: number, h: number, ux: number, uy: number, rot: number, x: number, y: number, z: number): void => {
    const geo = wallPlane(len, h, ux, uy);
    geo.rotateY(rot);
    geo.translate(x, y, z);
    list.push(geo);
  };
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    const z = s * (D / 2 - 0.045);
    put(sg, W - 0.1, hs, 4.0, hs, rot, 0, base + hs / 2, z);
    put(pg, W - 0.1, hp, 1, 1, rot, 0, SHELF_H + hp / 2, z);
  }
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
      put(sg, len, hs, 4.0, hs, rot, sx * (W / 2 - 0.045), base + hs / 2, s * (2.2 + len / 2));
      put(pg, len, hp, 1, 1, rot, sx * (W / 2 - 0.045), SHELF_H + hp / 2, s * (2.2 + len / 2));
    }
  }
  const sm = new THREE.Mesh(mergeGeometries(sg, false)!, shelf);
  sm.name = 'sr:shelfWall';
  const pm = new THREE.Mesh(mergeGeometries(pg, false)!, paper);
  pm.name = 'sr:paperWall';
  c.statics.add(sm, pm);
  // 걸레받이 · 책장 위 갓(나무) · 이야기 띠(청록 가는 줄 둘)
  const g = new THREE.Group();
  const band = c.P.get('sr:storyBand', () => new THREE.MeshStandardMaterial({ color: SR_COLOR, roughness: 0.6 }));
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.06);
    const sk = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, base, 0.1), c.M.woodDark);
    sk.position.set(0, base / 2, z);
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.06, 0.24), c.M.wood);
    ledge.position.set(0, SHELF_H + 0.03, z - s * 0.06);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.05, 0.02), band);
    b1.position.set(0, 3.7, z - s * 0.01);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.02, 0.02), band);
    b2.position.set(0, 3.8, z - s * 0.01);
    g.add(sk, ledge, b1, b2);
  }
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      const zc = s * (2.2 + len / 2);
      const x = sx * (W / 2 - 0.06);
      const sk = new THREE.Mesh(new THREE.BoxGeometry(0.1, base, len), c.M.woodDark);
      sk.position.set(x, base / 2, zc);
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, len), c.M.wood);
      ledge.position.set(x - sx * 0.06, SHELF_H + 0.03, zc);
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, len), band);
      b1.position.set(x - sx * 0.01, 3.7, zc);
      g.add(sk, ledge, b1);
    }
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
  // 들어가는 곳 양옆 벽(서쪽 벽, 동쪽을 본다): 관 이름 판
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.0, -5.6], yaw: Math.PI / 2, color: SR_COLOR },
      { text: T.entrySide, pos: [-W / 2 + 0.08, 3.0, 5.6], yaw: Math.PI / 2, color: SR_COLOR }
    ],
    0.2
  );
  t.name = 'sr:entryTags';
  c.kit.root.add(t);
}

// ───────── 소품(이름표 없음, 움직이지 않음): 서 있는 책장 · 책 더미 · 읽는 의자 ─────────

function props(c: Ctx): void {
  const g = new THREE.Group();
  const M = c.M;
  const col = c.kit.collider;
  const r = rng(31);
  const add = (m: THREE.Mesh, x: number, y: number, z: number, ry = 0): void => {
    m.position.set(x, y, z);
    m.rotation.y = ry;
    g.add(m);
  };
  const bookCols = [M.red, M.blue, M.green, M.paperDark, M.woodLight, M.clothBlue];
  /** 책 더미(바닥 x,z, 권수 n) */
  const pile = (x: number, z: number, n: number): void => {
    let y = 0;
    for (let i = 0; i < n; i++) {
      const h = 0.06 + r() * 0.04;
      add(new THREE.Mesh(new THREE.BoxGeometry(0.42 + r() * 0.12, h, 0.3 + r() * 0.06), bookCols[i % bookCols.length]!), x + (r() - 0.5) * 0.06, y + h / 2, z + (r() - 0.5) * 0.06, (r() - 0.5) * 0.5);
      y += h;
    }
    col.addCircle(x, z, 0.4);
  };
  /** 서 있는 낮은 책장(벽 앞, 앞면 face: +1 남쪽을 봄 / −1 북쪽을 봄) */
  const case_ = (x: number, z: number, face: 1 | -1, w: number): void => {
    for (const dx of [-w / 2, w / 2]) add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.1, 0.34), M.woodDark), x + dx, 0.55, z);
    for (const y of [0.04, 0.55, 1.08]) add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, 0.34), M.wood), x, y, z);
    for (const y0 of [0.06, 0.57]) {
      let bx = x - w / 2 + 0.06;
      while (bx < x + w / 2 - 0.08) {
        const bw = 0.04 + r() * 0.04;
        const bh = 0.3 + r() * 0.14;
        add(new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.24), bookCols[Math.floor(r() * bookCols.length)]!), bx + bw / 2, y0 + bh / 2, z + face * 0.02);
        bx += bw + 0.006;
      }
    }
    col.addBox(x, z, w / 2 + 0.08, 0.24);
  };
  // 들어가는 곳 네 구석
  case_(-25.6, -10.9, 1, 2.2);
  case_(-25.6, 10.9, -1, 2.2);
  pile(-23.0, 10.6, 6);
  // 둘째 구역 남쪽 벽 앞 · 셋째 구역 남쪽 벽 앞 · 넷째 구역 북쪽
  case_(-12.4, 10.9, -1, 1.6);
  pile(4.4, -10.6, 5);
  case_(18.0, 10.9, -1, 1.8);
  case_(21.2, -10.9, 1, 1.8);
  pile(26.6, 10.4, 7);
  // 읽는 의자(넷째 구역 남쪽, 김치냉장고 칸 옆이 아님 — 벽 앞)
  {
    const [x, z] = [26.4, -10.4];
    add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.6), M.wood), x, 0.45, z);
    for (const dx of [-0.38, 0.38]) for (const dz of [-0.24, 0.24]) add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.45, 0.05), M.woodDark), x + dx, 0.225, z + dz);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.05), M.wood), x, 0.75, z - 0.28);
    col.addBox(x, z, 0.5, 0.35);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
}

// ───────── 구역 입구 판(남쪽, 서쪽을 본다) — 책 꼴 받침 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  // 나무 기둥 둘 + 아래 펼친 책 꼴 받침
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.6, 0.09), c.M.woodDark);
    post.position.set(x, 1.3, z + (s * w) / 2);
    c.statics.add(post);
    const page = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, w / 2), c.M.paper);
    page.position.set(x, 0.05, z + (s * w) / 4);
    page.rotation.x = s * 0.08;
    c.statics.add(page);
  }
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.08), c.M.paperDark);
  spine.position.set(x, 0.03, z);
  c.statics.add(spine);
  c.kit.collider.addBox(x, z, 0.3, w / 2 + 0.1);
}

function gates(c: Ctx): void {
  const gz = 10.1;
  for (const z of ZONES) {
    const x = z.x0 + 0.85;
    const g = T.gates[z.key];
    stand(c, x, gz, 2.7);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x - 0.07, gz], rotY: -Math.PI / 2, width: 2.6, y: 1.6, ratio: 0.74 });
  }
}

// ───────── 들어가는 글 ─────────

function entrance(c: Ctx): void {
  // 통로(|z| < 2.4)를 막지 않게 북쪽으로 비켜 세운다 — 문으로 들어서면 왼쪽 앞에 보인다
  const x = -24.9;
  const z = -4.3;
  stand(c, x, z, 2.7);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: SR_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.6, y: 1.62, ratio: 0.98 });
}

// ───────── 벽 패널: 여섯 물음 읽는 법(북쪽 벽) · 이어 보기(남쪽 벽) ─────────

function wallPanels(c: Ctx): void {
  const k = c.kit;
  const nz = -D / 2 + OFF;
  const sz = D / 2 - OFF;
  const S6 = T.wallSix;
  k.panel({
    title: S6.title,
    kicker: S6.kicker,
    color: SR_COLOR,
    pos: [-7.0, nz],
    rotY: 0,
    width: 2.9,
    y: 2.4,
    ratio: 0.78,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const rows = S6.rows;
      const rh = Math.min(58, (gh - 40) / rows.length);
      rows.forEach(([a, bb], i) => {
        const y = gy + i * rh;
        g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
        roundRect(g, gx, y + 3, gw, rh - 6, 10);
        g.fill();
        g.fillStyle = css(SR_COLOR);
        g.font = `800 26px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.fillText(a, gx + 18, y + rh / 2);
        g.fillStyle = '#f4f0ee';
        let fs = 27;
        g.font = `700 ${fs}px ${FONT}`;
        while (fs > 15 && g.measureText(bb).width > gw * 0.62 - 14) g.font = `700 ${--fs}px ${FONT}`;
        g.fillText(bb, gx + gw * 0.36, y + rh / 2);
      });
      g.fillStyle = '#ffd9a8';
      g.font = `700 22px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(S6.foot, gx + 10, gy + rows.length * rh + 18);
    }
  });
  const CH = T.wallChain;
  k.panel({
    title: CH.title,
    kicker: CH.kicker,
    color: C_COLOR,
    pos: [15.0, sz],
    rotY: Math.PI,
    width: 2.9,
    y: 2.4,
    ratio: 0.66,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const n = CH.steps.length;
      const bh = gh - 70;
      const bw = (gw - (n - 1) * 30) / n;
      CH.steps.forEach((s, i) => {
        const x = gx + i * (bw + 30);
        g.fillStyle = i === n - 1 ? css(C_COLOR) : 'rgba(255,255,255,0.1)';
        roundRect(g, x, gy + 6, bw, bh, 14);
        g.fill();
        g.fillStyle = '#f8f4f2';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const fs = 24;
        g.font = `800 ${fs}px ${FONT}`;
        const words = s.split(' ');
        const lines: string[] = [];
        let cur = '';
        for (const w of words) {
          const t = cur ? `${cur} ${w}` : w;
          if (g.measureText(t).width > bw - 20 && cur) {
            lines.push(cur);
            cur = w;
          } else cur = t;
        }
        if (cur) lines.push(cur);
        lines.forEach((l, j) => g.fillText(l, x + bw / 2, gy + 6 + bh / 2 + (j - (lines.length - 1) / 2) * (fs + 6)));
        if (i < n - 1) {
          g.fillStyle = '#ffd9a8';
          g.font = `900 30px ${FONT}`;
          g.fillText('→', x + bw + 15, gy + 6 + bh / 2);
        }
      });
      g.fillStyle = '#ffd9a8';
      g.font = `700 19px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      const words = CH.foot.split(' ');
      let line = '';
      let yy = gy + bh + 28;
      for (const w of words) {
        const t = line ? `${line} ${w}` : w;
        if (g.measureText(t).width > gw - 10 && line) {
          g.fillText(line, gx + 4, yy);
          yy += 24;
          line = w;
        } else line = t;
      }
      if (line) g.fillText(line, gx + 4, yy);
    }
  });
}

// ───────── 나가는 길(동쪽 벽, 문 북쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isInvHallOpen('right');
  const body = fill(E.body, { 문: open ? E.go : E.goLobby });
  c.kit.panel({ title: open ? E.title : E.titleLobby, body, kicker: E.kicker, color: 0x5b6fd6, pos: [W / 2 - OFF, -5.4], rotY: -Math.PI / 2, width: 2.8, y: 1.95, ratio: 0.72 });
}

// ───────── 벽 사진 액자(사진 표에서 이 관 전시대 사진) ─────────

function photos(c: Ctx): void {
  const grp = new THREE.Group();
  grp.name = 'sr:photos';
  c.kit.root.add(grp);
  for (const [id, x, wall] of PHOTOS) {
    const p = findPhoto(INV_PHOTOS, id);
    if (!p) continue;
    const asp = p.w && p.h ? p.w / p.h : 4 / 3;
    // 높이 1.25 m 를 넘지 않게(긴 세로 도면도 책장 무늬 위에 들어가게)
    const width = Math.min(1.45, 1.25 * asp);
    const fr = photoFrame('inv', p, { width, bright: c.bright, frameColor: 0x8a5a32 });
    if (!fr) continue;
    const z = wall === 'n' ? -D / 2 + 0.07 : D / 2 - 0.07;
    fr.position.set(x, 2.45, z);
    fr.rotation.y = wall === 'n' ? 0 : Math.PI;
    grp.add(fr);
  }
}
