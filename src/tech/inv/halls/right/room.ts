// 지식재산의 관 방 꾸밈 — 특허 문서 서고와 출원 창구.
// 천장: 나무 격자 보 + 통로 위 녹색 갓 등(묶음 'ir:ceiling'). 바닥: 옅은 돌 타일 + 구역색 테두리 + 가운데 남보라 깔개와 「그래서 → 다음」 화살표.
// 벽: 나무 굽도리 판 + 서류 상자가 꽂힌 나무 서가(북·남 벽, 사진 액자·벽 패널 자리는 비움). 소품: 서류 수납장·도장 책상·서류 더미(벽 앞 1.2 m 안).
// 패널: 관 입구(들어가는 곳), 구역 입구 셋(남쪽, 서쪽을 봄), 북쪽 벽 「지식재산권의 갈래」, 남쪽 벽 「특허를 받는 차례」, 동쪽 벽 나가는 길.
// 실제 기관 표지·로고는 두지 않는다.

import * as THREE from 'three';
import { type Ctx, canvasTex, tagSheet, rng, A_COLOR, B_COLOR, C_COLOR, RI_COLOR, RI_2, FLAG_COLOR } from './common';
import { TEXT } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_END, AISLE, SLOTS, STAR } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { yearBand } from '../../../shared/yearBand';
import { photoFrame, findPhoto } from '../../../shared/photo';
import { INV_PHOTOS } from '../../photos';

const T = TEXT;
const OFF = 0.1;
/** 서가 깊이·높이 */
const SHELF_D = 0.42;
const SHELF_H = 3.0;
const ZONES: { key: 'A' | 'B' | 'C'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_END, color: C_COLOR }
];

/** 벽에 거는 사진 액자(전시대 뒤 벽): [사진 id, x, 벽(−1 북, 1 남)] */
const PHOTO_WALL: [string, number, number][] = [
  ['right-what-bioskop-patent', SLOTS['right-what'].pos[0], -1],
  ['right-copy-music-manuscript', SLOTS['right-copy'].pos[0], -1],
  ['right-types-bell-patent', SLOTS['right-types'].pos[0], 1],
  ['right-period-dutch-patent', SLOTS['right-period'].pos[0], 1],
  ['right-day-pedestal', SLOTS['right-day'].pos[0], 1]
];
/** 벽 패널 자리(x, 벽) */
const WALL_TREE_X = -10.8;
const WALL_STEPS_X = 1.6;

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  bands(c);
  walls(c);
  shelves(c);
  props(c);
  photos(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 천장: 나무 격자 보 + 녹색 갓 등 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'ir:ceiling';
  c.kit.root.add(ceil);
  const wood = c.M.woodDark;
  const yb = H - 0.32;
  for (let x = -W / 2 + 2.5; x < W / 2; x += 5) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, D - 0.2), wood);
    b.position.set(x, yb, 0);
    ceil.add(b);
  }
  for (const z of [-7.4, -3.6, 0, 3.6, 7.4]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.2, 0.16), wood);
    b.position.set(0, yb - 0.05, z);
    ceil.add(b);
  }
  // 통로 위 녹색 갓 등(두 줄)
  const shade = c.P.get('ir:shade', () => new THREE.MeshStandardMaterial({ color: 0x2f6a4c, metalness: 0.3, roughness: 0.45, side: THREE.DoubleSide }));
  for (let x = -17; x <= 17; x += 4.25) {
    for (const z of [-1.8, 1.8]) {
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, yb - 4.3, 4), c.M.ink);
      wire.position.set(x, (yb + 4.3) / 2, z);
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.18, 16, 1, true), shade);
      hat.position.set(x, 4.25, z);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), c.M.lamp);
      b.position.set(x, 4.17, z);
      ceil.add(wire, hat, b);
    }
  }
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    for (const [k, x] of [
      [200, -17],
      [260, -10],
      [280, -1],
      [260, 8],
      [240, 16]
    ] as [number, number][]) {
      const p = new THREE.PointLight(0xffe6c4, k * 0.13, 0, 1.4);
      p.position.set(x, 4.6, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.55);
  }
}

// ───────── 천장에 매단 구역 표지(셋, 양면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const cols = ZONES.map((z) => z.color);
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#1d1f33';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 54px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f4f2fb';
      g.font = `900 72px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'ir:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const fr = new THREE.Group();
  const sy = 4.75;
  const top = H - 0.4;
  ZONES.forEach((z, i) => {
    const sx = z.x0 + 2.2;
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
    fr.add(back);
    for (const dz of [-1.7, 1.7]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (sy + 0.53), 4), c.M.ink);
      w.position.set(sx, (top + sy + 0.53) / 2, dz);
      fr.add(w);
    }
  });
  grp.add(fr);
  mergeStatic(fr);
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.5 })));
}

// ───────── 바닥: 돌 타일 + 구역색 테두리 + 남보라 깔개·화살표 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(23);
  const tex = canvasTex(W * PX, D * PX, (g) => {
    // 돌 타일(0.8 m)
    const tp = 0.8 * PX;
    for (let i = 0; i * tp < W * PX; i++) {
      for (let j = 0; j * tp < D * PX; j++) {
        const v = 0.92 + r() * 0.1;
        const base = b ? [214, 208, 196] : [70, 68, 74];
        g.fillStyle = `rgb(${Math.round(base[0]! * v)},${Math.round(base[1]! * v)},${Math.round(base[2]! * v)})`;
        g.fillRect(i * tp, j * tp, tp, tp);
        g.fillStyle = b ? 'rgba(90,80,70,.35)' : 'rgba(0,0,0,.45)';
        g.fillRect(i * tp, j * tp, tp, 1.5);
        g.fillRect(i * tp, j * tp, 1.5, tp);
      }
    }
    // 들어가는 곳(옅은 남보라 판)
    g.fillStyle = css(RI_2);
    g.globalAlpha = b ? 0.35 : 0.08;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    // 구역 색 테두리(전시대 두 줄)
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'C' ? 8 : 30);
      for (const [za, zb] of [
        [-9.8, -AISLE - 0.25],
        [AISLE + 0.25, 9.8]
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
    // 가운데 깔개(남보라 + 황금 테)
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 1.6);
    g.globalAlpha = b ? 0.55 : 0.6;
    g.fillStyle = b ? '#5d6bb8' : '#2a2f5c';
    g.fillRect(ax0, toZ(-AISLE + 0.3), ax1 - ax0, toZ(AISLE - 0.3) - toZ(-AISLE + 0.3));
    g.globalAlpha = 0.85;
    g.fillStyle = '#c9a24a';
    for (const zz of [-AISLE + 0.36, AISLE - 0.36]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    // ★ 출원 창구 앞 자리(북쪽)
    g.globalAlpha = b ? 0.25 : 0.14;
    g.fillStyle = css(B_COLOR);
    roundRect(g, toX(STAR.box[0]), toZ(STAR.box[2]), toX(STAR.box[1]) - toX(STAR.box[0]), toZ(STAR.box[3] + 1.0) - toZ(STAR.box[2]), 36);
    g.fill();
    // 「그래서 → 다음」 화살표
    g.globalAlpha = b ? 0.9 : 0.8;
    for (let x = X_A + 1.8; x < X_END - 2.4; x += 3.2) {
      if ([X_A, X_B, X_C].some((bx) => Math.abs(x - bx) < 1.2)) continue;
      const label = ZONES.some((z) => x > z.x0 && x - z.x0 < 3.2);
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.5 * PX;
      const w = 0.34 * PX;
      g.fillStyle = '#e6c46a';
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
      if (label) {
        g.font = `800 ${Math.round(0.26 * PX)}px ${FONT}`;
        // 동쪽으로 걷는 사람이 바로 읽게 글자 위쪽을 +x 로
        g.textAlign = 'center';
        g.textBaseline = 'top';
        g.save();
        g.translate(cx - L / 2 - 4, cz);
        g.rotate(Math.PI / 2);
        g.fillText(T.arrowNext, 0, 0);
        g.restore();
      }
    }
    g.globalAlpha = 1;
  });
  tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: tex, roughness: b ? 0.72 : 0.6, metalness: 0 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.005;
  m.receiveShadow = true;
  m.name = 'ir:floor';
  c.kit.root.add(m);
}

function bands(c: Ctx): void {
  const list: [number, { year: string; text: string }, number][] = [
    [X_A, T.bands.A, A_COLOR],
    [X_B, T.bands.B, B_COLOR],
    [X_C, T.bands.C, C_COLOR]
  ];
  for (const [x, bb, color] of list) c.kit.root.add(yearBand({ x, length: D - 3.0, width: 1.0, year: bb.year || undefined, text: bb.text, color, bright: c.bright }));
}

// ───────── 벽: 굽도리 판 + 관 이름 ─────────

function walls(c: Ctx): void {
  const g = new THREE.Group();
  const base = 1.0;
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.05);
    const sk = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, base, 0.06), c.M.wood);
    sk.position.set(0, base / 2, z);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.06, 0.1), c.M.woodDark);
    rail.position.set(0, base + 0.03, z);
    g.add(sk, rail);
  }
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      const sk = new THREE.Mesh(new THREE.BoxGeometry(0.06, base, len), c.M.wood);
      sk.position.set(sx * (W / 2 - 0.05), base / 2, s * (2.2 + len / 2));
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, len), c.M.woodDark);
      rail.position.set(sx * (W / 2 - 0.05), base + 0.03, s * (2.2 + len / 2));
      g.add(sk, rail);
    }
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.1, -4.6], yaw: Math.PI / 2, color: RI_COLOR },
      { text: T.zones[0]!.t + ' · ' + T.zones[1]!.t + ' · ' + T.zones[2]!.t, pos: [-W / 2 + 0.08, 3.1, 5.4], yaw: Math.PI / 2, color: RI_COLOR }
    ],
    0.2
  );
  t.name = 'ir:entryTags';
  c.kit.root.add(t);
}

// ───────── 서가: 나무 틀 + 서류 상자(북·남 벽) ─────────

function shelves(c: Ctx): void {
  const r = rng(77);
  const frameG: THREE.BufferGeometry[] = [];
  const boxG: THREE.BufferGeometry[][] = [[], [], [], []];
  const labelG: THREE.BufferGeometry[] = [];
  const UNIT = 1.7;
  // 비울 x 구간(사진 액자·벽 패널·문 쪽 끝)
  const skip: Record<number, [number, number][]> = { [-1]: [], [1]: [] };
  for (const [, x, s] of PHOTO_WALL) skip[s]!.push([x - 0.95, x + 0.95]);
  skip[-1]!.push([WALL_TREE_X - 1.6, WALL_TREE_X + 1.6]);
  skip[1]!.push([WALL_STEPS_X - 1.6, WALL_STEPS_X + 1.6]);
  for (const s of [-1, 1]) {
    const zw = s * (D / 2 - 0.05 - SHELF_D / 2);
    for (let x0 = -W / 2 + 0.6; x0 + UNIT <= W / 2 - 0.6; x0 += UNIT + 0.04) {
      const x1 = x0 + UNIT;
      if (skip[s]!.some(([a, b]) => x1 > a && x0 < b)) continue;
      const cx = (x0 + x1) / 2;
      // 틀: 옆판 둘 + 뒤판 + 선반 여섯 + 위 판
      const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number): void => {
        geo.translate(x, y, z);
        frameG.push(geo);
      };
      for (const dx of [-UNIT / 2 + 0.02, UNIT / 2 - 0.02]) add(new THREE.BoxGeometry(0.04, SHELF_H, SHELF_D), cx + dx, SHELF_H / 2, zw);
      add(new THREE.BoxGeometry(UNIT, SHELF_H, 0.02), cx, SHELF_H / 2, zw + s * (SHELF_D / 2 - 0.01));
      const rows = 6;
      for (let k = 0; k <= rows; k++) add(new THREE.BoxGeometry(UNIT, 0.035, SHELF_D), cx, 0.06 + (k * (SHELF_H - 0.12)) / rows, zw);
      // 서류 상자(칸마다)
      for (let k = 0; k < rows; k++) {
        const y0 = 0.08 + (k * (SHELF_H - 0.12)) / rows;
        const hh = (SHELF_H - 0.12) / rows - 0.05;
        let x = x0 + 0.06;
        while (x < x1 - 0.12) {
          const bw = 0.07 + r() * 0.1;
          if (x + bw > x1 - 0.06) break;
          const bh = hh * (0.72 + r() * 0.26);
          const kind = Math.floor(r() * 4);
          const geo = new THREE.BoxGeometry(bw - 0.008, bh, SHELF_D * 0.82);
          const tilt = r() < 0.08 ? (r() - 0.5) * 0.25 : 0;
          if (tilt) geo.rotateZ(tilt);
          geo.translate(x + bw / 2, y0 + bh / 2, zw - s * 0.01);
          boxG[kind]!.push(geo);
          // 등에 붙인 흰 쪽지(서류 상자 칸 이름 자리 — 글자 없음)
          if (r() < 0.6) {
            const lab = new THREE.BoxGeometry(bw * 0.6, bh * 0.16, 0.004);
            lab.translate(x + bw / 2, y0 + bh * 0.7, zw - s * (SHELF_D * 0.41 + 0.002));
            labelG.push(lab);
          }
          x += bw;
        }
      }
      c.kit.collider.addBox(cx, zw, UNIT / 2, SHELF_D / 2 + 0.05);
    }
  }
  const M = c.M;
  const mats = [M.folderBlue, M.folderRed, M.folderGreen, M.paper];
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(mergeGeometries(frameG, false)!, M.wood));
  boxG.forEach((list, i) => {
    if (list.length) grp.add(new THREE.Mesh(mergeGeometries(list, false)!, mats[i]!));
  });
  if (labelG.length) grp.add(new THREE.Mesh(mergeGeometries(labelG, false)!, M.white));
  grp.name = 'ir:shelves';
  c.statics.add(grp);
}

// ───────── 소품(이름표 없음): 서류 수납장·도장 책상·서류 더미 ─────────

function props(c: Ctx): void {
  const g = new THREE.Group();
  const M = c.M;
  const col = c.kit.collider;
  const add = (m: THREE.Mesh, x: number, y: number, z: number, ry = 0): void => {
    m.position.set(x, y, z);
    m.rotation.y = ry;
    g.add(m);
  };
  // 서류 수납장(서랍 넷) — 들어가는 곳 북쪽·남쪽 구석
  const cabinet = (x: number, z: number): void => {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.4, 0.6), M.gray), x, 0.7, z);
    for (let k = 0; k < 4; k++) {
      add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.3, 0.02), M.steel), x, 0.2 + k * 0.33, z + Math.sign(-z) * 0.31);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.03), M.brass), x, 0.28 + k * 0.33, z + Math.sign(-z) * 0.33);
    }
    col.addBox(x, z, 0.4, 0.35);
  };
  cabinet(-18.9, -9.6);
  cabinet(-18.1, -9.6);
  cabinet(-18.9, 9.6);
  // 도장 책상(들어가는 곳 남쪽): 책상 + 도장 + 인주 + 서류
  {
    const [x, z] = [-18.0, 9.5];
    add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.6), M.woodDark), x + 0.2, 0.76, z);
    for (const dx of [-0.35, 0.75]) for (const dz of [-0.25, 0.25]) add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.74, 0.05), M.woodDark), x + dx, 0.37, z + dz);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.01, 0.3), M.paper), x, 0.79, z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16), M.red), x + 0.45, 0.8, z - 0.1);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.1, 10), M.woodLight), x + 0.6, 0.84, z + 0.05);
    col.addBox(x + 0.2, z, 0.7, 0.4);
  }
  // 서류 더미(셋째 구역 남쪽 끝·첫째 구역 북쪽)
  const pile = (x: number, z: number, n: number): void => {
    for (let k = 0; k < n; k++) add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.32), k % 3 === 2 ? M.folderBlue : M.paper), x + (k % 2) * 0.02, 0.03 + k * 0.06, z, (k % 3) * 0.06);
    col.addCircle(x, z, 0.35);
  };
  pile(19.0, 9.4, 7);
  pile(18.4, 9.6, 4);
  pile(19.1, -9.5, 6);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
}

// ───────── 사진 액자(전시대 뒤 벽) ─────────

function photos(c: Ctx): void {
  for (const [id, x, s] of PHOTO_WALL) {
    const fr = photoFrame('inv', findPhoto(INV_PHOTOS, id), { width: 0.95, bright: c.bright, creditH: 0.05 });
    if (!fr) continue;
    fr.position.set(x, 1.9, s * (D / 2 - 0.08));
    fr.rotation.y = s < 0 ? 0 : Math.PI;
    c.kit.root.add(fr);
  }
}

// ───────── 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.7, 0.09), c.M.woodDark);
    post.position.set(x, 1.35, z + (s * w) / 2);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.12), c.M.ink);
    foot.position.set(x, 0.025, z + (s * w) / 2);
    c.statics.add(post, foot);
  }
  c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
}

function gates(c: Ctx): void {
  const gz = 8.95;
  for (const z of ZONES) {
    const x = z.x0 + 0.85;
    const g = T.gates[z.key];
    stand(c, x, gz, 2.4);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x - 0.07, gz], rotY: -Math.PI / 2, width: 2.3, y: 1.7, ratio: 0.62 });
  }
}

function entrance(c: Ctx): void {
  // 통로(z ±2.2) 밖 남쪽. 북쪽에 두면 첫 전시대(right-what) 앞에 선 사람과 전시대를 가린다
  const x = -16.0;
  const z = 3.9;
  stand(c, x, z, 2.7);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: RI_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.6, y: 1.62, ratio: 0.72 });
}

function wallPanels(c: Ctx): void {
  const k = c.kit;
  const nz = -D / 2 + OFF;
  const sz = D / 2 - OFF;
  const tr = T.wallTree;
  k.panel({
    title: tr.title,
    kicker: tr.kicker,
    color: A_COLOR,
    pos: [WALL_TREE_X, nz],
    rotY: 0,
    width: 3.0,
    y: 2.2,
    ratio: 0.66,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const rh = Math.min(84, gh / tr.rows.length);
      const cols = [FLAG_COLOR.patent!, FLAG_COLOR.copy!, C_COLOR];
      tr.rows.forEach(([a, bb], i) => {
        const y = gy + i * rh;
        g.fillStyle = 'rgba(255,255,255,0.07)';
        roundRect(g, gx, y + 4, gw, rh - 8, 12);
        g.fill();
        g.fillStyle = css(cols[i]!);
        roundRect(g, gx, y + 4, 12, rh - 8, 6);
        g.fill();
        g.font = `900 30px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.fillText(a, gx + 26, y + rh / 2);
        g.fillStyle = '#f4f2fb';
        let fs = 26;
        g.font = `700 ${fs}px ${FONT}`;
        while (fs > 15 && g.measureText(bb).width > gw * 0.66 - 10) g.font = `700 ${--fs}px ${FONT}`;
        g.fillText(bb, gx + gw * 0.32, y + rh / 2);
      });
    }
  });
  const st = T.wallSteps;
  k.panel({
    title: st.title,
    kicker: st.kicker,
    color: B_COLOR,
    pos: [WALL_STEPS_X, sz],
    rotY: Math.PI,
    width: 3.0,
    y: 2.25,
    ratio: 0.58,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const n = st.steps.length;
      const bw = (gw - (n - 1) * 28) / n;
      st.steps.forEach((s, i) => {
        const x = gx + i * (bw + 28);
        const last = i === n - 1;
        g.fillStyle = last ? css(B_COLOR) : 'rgba(255,255,255,0.1)';
        roundRect(g, x, gy + 34, bw, gh - 44, 14);
        g.fill();
        g.fillStyle = '#f8f6fb';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `800 28px ${FONT}`;
        g.fillText(s, x + bw / 2, gy + 34 + (gh - 44) / 2);
        if (last) {
          g.fillStyle = css(0xe6c46a);
          g.font = `900 22px ${FONT}`;
          g.fillText(st.here, x + bw / 2, gy + 14);
        }
        if (i < n - 1) {
          g.fillStyle = '#d8e2f6';
          g.font = `900 30px ${FONT}`;
          g.fillText('→', x + bw + 14, gy + 34 + (gh - 44) / 2);
        }
      });
    }
  });
}

function exitPanel(c: Ctx): void {
  const E = T.exit;
  c.kit.panel({ title: E.title, body: E.body, kicker: E.kicker, color: RI_COLOR, pos: [W / 2 - OFF, -5.2], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.72 });
}
