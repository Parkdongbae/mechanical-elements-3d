// 바퀴와 돛의 관 방 꾸밈(주인): 나무 창고와 나루 — 아래 막돌 벽(높이 1.4 m) + 위 나무 널판 벽, 벽 앞 나무 기둥과 위 도리,
// 천장 나무 지붕틀(평보·왕대공·ㅅ자 보·중도리)과 매단 등불(묶음 'wh:ceiling' — 위에서 내려다볼 때 숨긴다), 천장에 매단 구역 표지,
// 나무 마루 바닥(구역 색 구획)과 가운데 통로 그림(첫째·둘째 구역 바퀴 자국 난 흙길 → 셋째 구역 물결 바다 → 넷째 구역 나침반 그림, 「그래서 → 다음」 화살표),
// 연도 띠 넷, 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 패널 셋(기둥 발명품 여섯 물음 자리 둘·힘의 줄기), 나가는 길 패널,
// 빈자리를 채우는 이름 없는 소품(통나무 더미·큰 돌·짚단·벽에 기댄 수레바퀴·궤짝·밧줄 사리·노 걸이·나무통·지구본 받침).

import * as THREE from 'three';
import { type Ctx, canvasTex, tagSheet, rng, A_COLOR, B_COLOR, C_COLOR, D_COLOR, WH_COLOR, WH_2, LAMP } from './common';
import { TEXT, fill } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, POOL_X, POOL_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { yearBand } from '../../../shared/yearBand';
import { isTransHallOpen } from '../../registry';

const T = TEXT;
/** 벽에 붙이는 패널 가운데와 벽 사이 */
const OFF = 0.1;
/** 막돌 벽 높이(그 위는 나무 널판) */
const STONE_H = 1.4;
const WALL_H = 6.0;
/** 나무 기둥 x(북·남 벽 앞) — 바다 마당 자리는 뺀다 */
const POST_X = [-27, -21, -15, -9, -3, 3, 9, 15, 21, 27];
const POOL: [number, number] = [POOL_X - POOL_W / 2 - 0.4, POOL_X + POOL_W / 2 + 0.4];

/** 구역 x 범위·색 */
const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];
/** 넷째 구역 바닥 나침반 그림 가운데 x */
const ROSE_X = 24.0;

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
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 천장: 나무 지붕틀 + 매단 등불 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'wh:ceiling';
  c.kit.root.add(ceil);
  const wd = c.M.woodDark;
  const yt = 6.15; // 평보 높이
  const yr = 7.35; // 마룻대 높이
  const half = D / 2 - 0.25;
  const rafterLen = Math.hypot(half, yr - yt);
  const pitch = Math.atan2(yr - yt, half);
  for (const x of POST_X) {
    // 평보(남북으로 걸친 큰 보)
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, D - 0.2), wd);
    tie.position.set(x, yt, 0);
    // 왕대공(가운데 선 기둥)
    const king = new THREE.Mesh(new THREE.BoxGeometry(0.2, yr - yt, 0.2), wd);
    king.position.set(x, (yt + yr) / 2, 0);
    ceil.add(tie, king);
    // ㅅ자 보 둘
    for (const s of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, rafterLen), wd);
      r.position.set(x, (yt + yr) / 2 + 0.06, (s * half) / 2);
      r.rotation.x = s * pitch;
      ceil.add(r);
      // 빗대공(평보에서 ㅅ자 보로)
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.12), wd);
      st.position.set(x, yt + 0.42, s * half * 0.5);
      ceil.add(st);
    }
  }
  // 중도리·마룻대(동서로)
  for (const k of [-0.82, -0.45, 0, 0.45, 0.82]) {
    const z = k * half;
    const y = yr - Math.abs(k) * (yr - yt) + 0.2;
    const p = new THREE.Mesh(new THREE.BoxGeometry(W - 0.3, 0.16, 0.14), c.M.wood);
    p.position.set(0, y, z);
    ceil.add(p);
  }
  // 매단 등불(통로 양옆 두 줄, 평보에서 줄로): 줄 + 나무 갓 + 빛 상자
  for (let i = 0; i < POST_X.length - 1; i++) {
    const x = (POST_X[i]! + POST_X[i + 1]!) / 2;
    for (const z of [-4.2, 4.2]) {
      const ly = 4.9;
      const ropeM = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, yt - 0.15 - ly, 4), c.M.rope);
      ropeM.position.set(x, (yt - 0.15 + ly) / 2 + 0.2, z);
      const capM = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 8), c.M.woodDark);
      capM.position.set(x, ly + 0.36, z);
      const lit = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.36, 0.26), c.M.lamp);
      lit.position.set(x, ly + 0.1, z);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.3), c.M.woodDark);
      base.position.set(x, ly - 0.1, z);
      ceil.add(ropeM, capM, lit, base);
    }
  }
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    const add = (k: number, x: number, z = 0): void => {
      const p = new THREE.PointLight(LAMP, k * 0.45, 0, 1.4);
      p.position.set(x, H - 2.4, z);
      c.kit.root.add(p);
    };
    add(220, -28);
    add(300, -20);
    add(300, -10);
    add(320, 0);
    add(300, 9);
    add(300, 18);
    add(280, 26);
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.5);
  }
}

// ───────── 구역 표지(천장에 매단 나무 판, 앞뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const cols = ZONES.map((z) => z.color);
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#2a1d12';
      roundRect(g, 0, y0, 1024, 256, 22);
      g.fill();
      g.strokeStyle = 'rgba(255,230,190,.12)';
      g.lineWidth = 3;
      for (let k = 1; k < 4; k++) {
        g.beginPath();
        g.moveTo(0, y0 + k * 64);
        g.lineTo(1024, y0 + k * 64);
        g.stroke();
      }
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      let fs = 50;
      g.font = `800 ${fs}px ${FONT}`;
      while (fs > 30 && g.measureText(z.k).width > 900) g.font = `800 ${--fs}px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#fbf3e4';
      g.font = `900 72px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'wh:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const sy = 5.35;
  const top = 6.0;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2 + (z.key === 'C' ? -3.2 : 0);
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.0, 1.0);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.04 : sx - 0.04, sy, 0);
      geos.push(geo);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.08, 4.08), c.M.woodDark);
    back.position.set(sx, sy, 0);
    frame.add(back);
    for (const dz of [-1.7, 1.7]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, top - (sy + 0.54), 4), c.M.rope);
      w.position.set(sx, (top + sy + 0.54) / 2, dz);
      frame.add(w);
    }
  });
  grp.add(frame);
  mergeStatic(frame);
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.6 })));
}

// ───────── 바닥: 나무 마루 + 구역 색 구획 · 가운데 통로(흙길 → 바다 → 나침반) ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(17);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 마루 널 이음매(동서로 긴 널, 폭 0.3 m, 길이 2.4 m 엇갈림)
    g.globalAlpha = b ? 0.16 : 0.12;
    g.strokeStyle = b ? '#6b4a2c' : '#c8a27a';
    g.lineWidth = 2;
    for (let z = 0; z <= D; z += 0.3) {
      g.beginPath();
      g.moveTo(0, z * PX);
      g.lineTo(W * PX, z * PX);
      g.stroke();
      const off = (Math.round(z / 0.3) % 3) * 0.8;
      for (let x = off; x < W; x += 2.4) {
        g.beginPath();
        g.moveTo(x * PX, z * PX);
        g.lineTo(x * PX, (z + 0.3) * PX);
        g.stroke();
      }
    }
    // 들어가는 곳(삼베색)
    g.fillStyle = css(WH_2);
    g.globalAlpha = b ? 0.3 : 0.06;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.12 : 0.07;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 36);
      g.fill();
      g.globalAlpha = b ? 0.6 : 0.45;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 30);
      g.stroke();
    }
    const z0 = toZ(-AISLE);
    const z1 = toZ(AISLE);
    // 첫째·둘째 구역: 흙길(바퀴 자국 두 줄 + 자갈 점)
    {
      const x0 = toX(X_A + 0.8);
      const x1 = toX(X_C - 0.8);
      g.globalAlpha = b ? 0.55 : 0.7;
      g.fillStyle = b ? '#b08a5e' : '#4a3522';
      g.fillRect(x0, z0, x1 - x0, z1 - z0);
      g.globalAlpha = b ? 0.35 : 0.4;
      g.fillStyle = b ? '#7a5a38' : '#2c1f13';
      for (const zz of [-0.75, 0.75]) g.fillRect(x0, toZ(zz) - 8, x1 - x0, 16);
      g.fillStyle = b ? '#d8c3a2' : '#6e5a42';
      for (let i = 0; i < 900; i++) {
        const x = x0 + r() * (x1 - x0);
        const zz = z0 + r() * (z1 - z0);
        g.fillRect(x, zz, 3 + r() * 4, 3 + r() * 3);
      }
    }
    // 셋째 구역: 물결 그린 바다
    {
      const x0 = toX(X_C + 0.8);
      const x1 = toX(X_D - 0.8);
      g.globalAlpha = b ? 0.55 : 0.75;
      const grd = g.createLinearGradient(0, z0, 0, z1);
      grd.addColorStop(0, b ? '#5c9ccc' : '#123a58');
      grd.addColorStop(0.5, b ? '#3f7fb4' : '#0e2e48');
      grd.addColorStop(1, b ? '#5c9ccc' : '#123a58');
      g.fillStyle = grd;
      g.fillRect(x0, z0, x1 - x0, z1 - z0);
      g.globalAlpha = b ? 0.55 : 0.4;
      g.strokeStyle = '#e8f6ff';
      g.lineWidth = 3;
      for (let zz = -AISLE + 0.4; zz < AISLE - 0.2; zz += 0.55) {
        for (let x = x0 + 20; x < x1 - 60; x += 90) {
          const ox = ((zz * 7) % 1) * 40;
          g.beginPath();
          g.arc(x + ox, toZ(zz), 18, Math.PI * 1.1, Math.PI * 1.9);
          g.stroke();
        }
      }
    }
    // 넷째 구역: 나침반 그림(가운데) + 옅은 위도·경도 줄
    {
      const x0 = toX(X_D + 0.8);
      const x1 = toX(X_END - 2.2);
      g.globalAlpha = b ? 0.45 : 0.6;
      g.fillStyle = b ? '#d9ccb0' : '#211a2e';
      g.fillRect(x0, z0, x1 - x0, z1 - z0);
      g.globalAlpha = b ? 0.35 : 0.3;
      g.strokeStyle = b ? '#6c5a8c' : '#a89ad8';
      g.lineWidth = 2;
      for (let x = x0; x < x1; x += 1.2 * PX) {
        g.beginPath();
        g.moveTo(x, z0);
        g.lineTo(x, z1);
        g.stroke();
      }
      for (let zz = z0; zz < z1; zz += 1.2 * PX) {
        g.beginPath();
        g.moveTo(x0, zz);
        g.lineTo(x1, zz);
        g.stroke();
      }
      const cx = toX(ROSE_X);
      const cz = toZ(0);
      const R = 1.9 * PX;
      g.globalAlpha = b ? 0.85 : 0.75;
      g.strokeStyle = css(D_COLOR);
      g.lineWidth = 6;
      g.beginPath();
      g.arc(cx, cz, R, 0, Math.PI * 2);
      g.stroke();
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const big = k % 2 === 0;
        const L = big ? R * 0.95 : R * 0.6;
        const w = big ? 0.16 * PX : 0.1 * PX;
        g.fillStyle = k === 6 ? '#d8573a' : css(D_COLOR);
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * L, cz + Math.sin(a) * L);
        g.lineTo(cx + Math.cos(a + Math.PI / 2) * w, cz + Math.sin(a + Math.PI / 2) * w);
        g.lineTo(cx - Math.cos(a) * w * 0.5, cz - Math.sin(a) * w * 0.5);
        g.lineTo(cx + Math.cos(a - Math.PI / 2) * w, cz + Math.sin(a - Math.PI / 2) * w);
        g.closePath();
        g.fill();
      }
      // 북쪽(−z) 머리 글자
      g.save();
      g.translate(cx, cz - R - 0.3 * PX);
      g.rotate(Math.PI / 2);
      g.fillStyle = '#d8573a';
      g.font = `900 ${Math.round(0.34 * PX)}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('북', 0, 0);
      g.restore();
    }
    // 「그래서 → 다음」 화살표(통로 가운데, 서 → 동)
    const arrows: [number, boolean][] = [];
    for (let x = X_A + 1.8; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.3)) continue;
      if (Math.abs(x - ROSE_X) < 2.6) continue;
      arrows.push([x, ZONES.some((z) => x > z.x0 && x - z.x0 < 3.4)]);
    }
    g.globalAlpha = b ? 0.9 : 0.75;
    for (const [x, label] of arrows) {
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = '#fbf3e4';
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
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - L / 2, cz + w * 0.75);
      }
    }
    // 통로 이름(시작점, 동쪽을 보는 사람이 읽게)
    const name = (x: number, s: string): void => {
      g.save();
      g.translate(toX(x), toZ(0));
      g.rotate(Math.PI / 2);
      g.fillStyle = '#fbf3e4';
      g.font = `900 ${Math.round(0.34 * PX)}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(s, 0, 0);
      g.restore();
    };
    name(X_A + 1.0, T.roadTag);
    name(X_C + 1.0, T.seaTag);
    // 바다 마당 앞 들어가는 자리(옅은 물결 띠)
    g.globalAlpha = b ? 0.5 : 0.45;
    g.fillStyle = css(C_COLOR);
    g.fillRect(toX(POOL_X - POOL_W / 2), toZ(-8.0), POOL_W * PX, 0.3 * PX);
    g.globalAlpha = 1;
  });
  tint.anisotropy = 8;
  const tmesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  tmesh.rotation.x = -Math.PI / 2;
  tmesh.position.y = 0.006;
  tmesh.renderOrder = -1;
  tmesh.name = 'wh:floorTint';
  c.kit.root.add(tmesh);
}

// ───────── 연도 띠 넷(공용 yearBand) ─────────

function bands(c: Ctx): void {
  const list: [number, { year?: string; text: string }, number][] = [
    [X_A, T.bands.A, A_COLOR],
    [X_B, T.bands.B, B_COLOR],
    [X_C, T.bands.C, C_COLOR],
    [X_D, T.bands.D, D_COLOR]
  ];
  for (const [x, bb, color] of list) c.kit.root.add(yearBand({ x, length: D - 1.4, width: 1.0, year: bb.year, text: bb.text, color, bright: c.bright }));
}

// ───────── 벽: 막돌(아래) + 나무 널판(위) + 나무 기둥 ─────────

function stoneTexture(bright: boolean): THREE.CanvasTexture {
  const t = canvasTex(512, 256, (g) => {
    g.fillStyle = bright ? '#8e8577' : '#2e2a25';
    g.fillRect(0, 0, 512, 256);
    const r = rng(9);
    let y = 0;
    while (y < 256) {
      const h = 40 + r() * 30;
      let x = -r() * 40;
      while (x < 512) {
        const w = 50 + r() * 70;
        const v = 0.85 + r() * 0.25;
        const base = bright ? [196, 186, 170] : [92, 85, 76];
        g.fillStyle = `rgb(${Math.round(base[0]! * v)},${Math.round(base[1]! * v)},${Math.round(base[2]! * v)})`;
        roundRect(g, x + 3, y + 3, w - 6, h - 6, 12);
        g.fill();
        x += w;
      }
      y += h;
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

function plankTexture(bright: boolean): THREE.CanvasTexture {
  const t = canvasTex(256, 256, (g) => {
    const r = rng(3);
    for (let i = 0; i < 4; i++) {
      const v = 0.9 + r() * 0.16;
      const base = bright ? [196, 156, 110] : [88, 62, 40];
      g.fillStyle = `rgb(${Math.round(base[0]! * v)},${Math.round(base[1]! * v)},${Math.round(base[2]! * v)})`;
      g.fillRect(i * 64, 0, 64, 256);
      g.fillStyle = bright ? 'rgba(80,50,25,.55)' : 'rgba(0,0,0,.55)';
      g.fillRect(i * 64, 0, 3, 256);
      g.strokeStyle = bright ? 'rgba(110,70,35,.25)' : 'rgba(0,0,0,.25)';
      g.lineWidth = 2;
      for (let k = 0; k < 4; k++) {
        const x = i * 64 + 10 + r() * 44;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x + 6, 80, x - 6, 170, x + 3, 256);
        g.stroke();
      }
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** 판 하나(가로 len, 높이 h, 앞면 +z) — 텍스처 한 장이 가로 ux m × 세로 uy m 가 되게 UV 를 늘린다 */
function wallPlane(len: number, h: number, ux: number, uy: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(len, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / ux), uv.getY(k) * (h / uy));
  return geo;
}

function walls(c: Ctx): void {
  const stone = c.P.get('wh:stoneWall', () => new THREE.MeshStandardMaterial({ map: stoneTexture(c.bright), roughness: 0.92, metalness: 0 }));
  const plank = c.P.get('wh:plankWall', () => new THREE.MeshStandardMaterial({ map: plankTexture(c.bright), roughness: 0.75, metalness: 0 }));
  const sg: THREE.BufferGeometry[] = [];
  const pg: THREE.BufferGeometry[] = [];
  const hp = WALL_H - STONE_H;
  const put = (list: THREE.BufferGeometry[], len: number, h: number, ux: number, uy: number, rot: number, x: number, y: number, z: number): void => {
    const geo = wallPlane(len, h, ux, uy);
    geo.rotateY(rot);
    geo.translate(x, y, z);
    list.push(geo);
  };
  // 북·남 벽
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    const z = s * (D / 2 - 0.045);
    put(sg, W - 0.1, STONE_H, 2.4, STONE_H, rot, 0, STONE_H / 2, z);
    put(pg, W - 0.1, hp, 1.2, hp, rot, 0, STONE_H + hp / 2, z);
  }
  // 서·동 벽(문 자리 |z| < 2.2 는 비움)
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
      put(sg, len, STONE_H, 2.4, STONE_H, rot, sx * (W / 2 - 0.045), STONE_H / 2, s * (2.2 + len / 2));
      put(pg, len, hp, 1.2, hp, rot, sx * (W / 2 - 0.045), STONE_H + hp / 2, s * (2.2 + len / 2));
    }
  }
  const sm = new THREE.Mesh(mergeGeometries(sg, false)!, stone);
  sm.name = 'wh:stone';
  const pm = new THREE.Mesh(mergeGeometries(pg, false)!, plank);
  pm.name = 'wh:plank';
  c.statics.add(sm, pm);
  const g = new THREE.Group();
  // 막돌 위 나무 턱(북·남·서·동)
  for (const s of [-1, 1]) {
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.1, 0.16), c.M.woodDark);
    ledge.position.set(0, STONE_H + 0.05, s * (D / 2 - 0.07));
    g.add(ledge);
  }
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, len), c.M.woodDark);
      ledge.position.set(sx * (W / 2 - 0.07), STONE_H + 0.05, s * (2.2 + len / 2));
      g.add(ledge);
    }
  }
  // 나무 기둥(북·남 벽 앞) + 주춧돌 + 위 도리
  const top = WALL_H + 0.2;
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.3);
    const xs = POST_X.filter((x) => !(s < 0 && x > POOL[0] && x < POOL[1]));
    for (const x of xs) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, top, 0.3), c.M.wood);
      post.position.set(x, top / 2, z);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.18, 8), c.M.stoneDark);
      foot.position.set(x, 0.09, z);
      // 받침 까치발(도리 아래)
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.18), c.M.woodDark);
      brace.position.set(x, top - 0.45, z);
      g.add(post, foot, brace);
      c.kit.collider.addBox(x, z, 0.24, 0.24);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.28, 0.26), c.M.woodDark);
    beam.position.set(0, top + 0.05, z);
    g.add(beam);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
  // 들어가는 곳 양옆 벽(서쪽 벽, 동쪽을 본다): 관 이름 판
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -4.4], yaw: Math.PI / 2, color: WH_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 6.6], yaw: Math.PI / 2, color: WH_COLOR }
    ],
    0.17
  );
  t.name = 'wh:entryTags';
  c.kit.root.add(t);
}

// ───────── 나루·창고 소품(이름표 없음, 움직이지 않음) ─────────

function props(c: Ctx): void {
  const g = new THREE.Group();
  const M = c.M;
  const add = (m: THREE.Mesh, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh => {
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  const col = c.kit.collider;
  const r = rng(41);
  // 통나무 더미(첫째 구역 남쪽 벽 앞)
  {
    const [x, z] = [-16.6, 11.4];
    const logs: [number, number][] = [
      [-0.5, 0.17],
      [0, 0.17],
      [0.5, 0.17],
      [-0.25, 0.47],
      [0.25, 0.47],
      [0, 0.77]
    ];
    for (const [dz, y] of logs) {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 2.2, 10), M.wood), x, y, z + dz, 0, 0, Math.PI / 2);
      add(new THREE.Mesh(new THREE.CircleGeometry(0.15, 10), M.woodLight), x + 1.105, y, z + dz, 0, Math.PI / 2);
    }
    col.addBox(x, z, 1.2, 0.75);
  }
  // 큰 돌 하나와 밧줄(첫째 구역 북쪽 벽 앞)
  {
    const [x, z] = [-18.9, -11.5];
    add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), M.stone), x, 0.42, z, 0.3, 0.5, 0.1);
    add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 6, 18), M.rope), x + 0.85, 0.05, z + 0.2, Math.PI / 2);
    add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 6, 18), M.rope), x + 0.85, 0.12, z + 0.2, Math.PI / 2);
    col.addCircle(x + 0.2, z, 0.9);
  }
  // 짚단 셋(둘째 구역 북쪽)
  for (const [x, z, y, ry] of [
    [-6.9, -11.3, 0.3, 0.1],
    [-5.8, -11.4, 0.3, -0.1],
    [-6.35, -11.35, 0.86, 0.05]
  ] as const) {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 12), c.P.get('wh:straw', () => new THREE.MeshStandardMaterial({ color: 0xd9b866, roughness: 0.95 }))), x, y, z, 0, ry, Math.PI / 2);
  }
  col.addBox(-6.35, -11.35, 1.1, 0.4);
  // 벽에 기댄 수레바퀴(둘째 구역 북쪽 벽)
  {
    const [x, z] = [-3.4, -12.45];
    const rim = add(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 6, 28), M.woodDark), x, 0.66, z, -0.12);
    void rim;
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 10), M.wood), x, 0.66, z, Math.PI / 2 - 0.12);
    for (let k = 0; k < 6; k++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 0.04), M.wood);
      sp.position.set(x, 0.66, z);
      sp.rotation.set(-0.12, 0, (k * Math.PI) / 6);
      g.add(sp);
    }
    col.addBox(x, z, 0.7, 0.3);
  }
  // 궤짝 둘(둘째 구역 남쪽 끝)
  for (const [x, z, s] of [
    [-2.5, 11.5, 0.7],
    [-2.3, 11.4, 0.5]
  ] as const) {
    add(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), M.woodLight), x, s === 0.7 ? 0.35 : 0.95, z, 0, r() * 0.4);
  }
  col.addBox(-2.4, 11.45, 0.45, 0.45);
  // 밧줄 사리와 노 걸이(셋째 구역 남쪽 벽)
  {
    const [x, z] = [6.9, 11.5];
    for (let k = 0; k < 4; k++) add(new THREE.Mesh(new THREE.TorusGeometry(0.36 - k * 0.02, 0.05, 6, 20), M.rope), x, 0.05 + k * 0.08, z, Math.PI / 2);
    // 노 걸이: 벽에 기댄 노 셋
    for (let k = 0; k < 3; k++) {
      const ox = x + 0.9 + k * 0.35;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), M.wood), ox, 1.15, 12.55, 0.12);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.03), M.wood), ox, 0.3, 12.45, 0.12);
    }
    col.addBox(x + 0.6, z, 1.1, 0.5);
  }
  // 나무통 셋(셋째 구역 남쪽)
  for (const [x, z] of [
    [14.4, 11.3],
    [15.1, 11.6],
    [14.75, 10.8]
  ] as const) {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.8, 14), M.wood), x, 0.4, z);
    for (const y of [0.15, 0.65]) add(new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.015, 4, 20), M.ironDark), x, y, z, Math.PI / 2);
  }
  col.addCircle(14.75, 11.2, 0.95);
  // 지구본 받침(넷째 구역 북쪽 벽 앞)
  {
    const [x, z] = [27.4, -11.4];
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.32, 0.08, 14), M.woodDark), x, 0.04, z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.8, 8), M.woodDark), x, 0.45, z);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14), c.P.get('wh:globe', () => new THREE.MeshStandardMaterial({ color: 0x6f8fb0, roughness: 0.6 }))), x, 1.18, z);
    add(new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.015, 6, 28), M.brass), x, 1.18, z, 0, 0.4, 0.41);
    col.addCircle(x, z, 0.45);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
}

// ───────── 구역 입구 패널(남쪽, 서쪽을 본다) ─────────

function stand(c: Ctx, x: number, z: number, axis: 'x' | 'z', w: number): void {
  for (const s of [-1, 1]) {
    const px = axis === 'x' ? x : x + (s * w) / 2;
    const pz = axis === 'x' ? z + (s * w) / 2 : z;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.7, 0.1), c.M.woodDark);
    post.position.set(px, 1.35, pz);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? 0.6 : 0.14, 0.06, axis === 'x' ? 0.14 : 0.6), c.M.woodDark);
    foot.position.set(px, 0.03, pz);
    c.statics.add(post, foot);
  }
  if (axis === 'x') c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
  else c.kit.collider.addBox(x, z, w / 2 + 0.1, 0.18);
}

function gates(c: Ctx): void {
  const gz = 10.4;
  for (const z of ZONES) {
    const x = z.x0 + 0.85;
    const g = T.gates[z.key];
    stand(c, x, gz, 'x', 2.8);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x - 0.07, gz], rotY: -Math.PI / 2, width: 2.7, y: 1.6, ratio: 0.7 });
  }
}

// ───────── 들어가는 글 + 관람 순서 지도 ─────────

function entrance(c: Ctx): void {
  const k = c.kit;
  const x = -24.2;
  stand(c, x, 0, 'x', 2.7);
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: WH_COLOR, pos: [x - 0.07, 0], rotY: -Math.PI / 2, width: 2.6, y: 1.62, ratio: 0.98 });
  // 뒷면(동쪽에서 돌아오는 사람): 관람 순서 지도
  k.panel({
    title: T.walk,
    color: WH_COLOR,
    pos: [x + 0.07, 0],
    rotY: Math.PI / 2,
    width: 2.6,
    y: 1.62,
    ratio: 0.62,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const xs = [X_A, X_B, X_C, X_D, X_END];
      const toX = (v: number): number => gx + ((v - X_A) / (X_END - X_A)) * gw;
      for (let i = 0; i < 4; i++) {
        g.fillStyle = css(ZONES[i]!.color);
        g.globalAlpha = 0.9;
        roundRect(g, toX(xs[i]!) + 3, gy + 10, toX(xs[i + 1]!) - toX(xs[i]!) - 6, gh - 20, 14);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#141010';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const cx = (toX(xs[i]!) + toX(xs[i + 1]!)) / 2;
        const colW = toX(xs[i + 1]!) - toX(xs[i]!) - 16;
        const words = T.zones[i]!.t.split(' ');
        let fs = 26;
        const fit = (s: string): void => {
          g.font = `800 ${fs}px ${FONT}`;
          while (fs > 14 && g.measureText(s).width > colW) g.font = `800 ${--fs}px ${FONT}`;
        };
        const half = Math.ceil(words.length / 2);
        const lines = colW < 190 && words.length > 1 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [T.zones[i]!.t];
        lines.forEach((l) => fit(l));
        lines.forEach((l, j) => g.fillText(l, cx, gy + gh / 2 - 22 + (j - (lines.length - 1) / 2) * (fs + 4)));
        const yr = T.zones[i]!.k.split(' · ')[1] ?? '';
        let ys = Math.min(20, fs);
        g.font = `700 ${ys}px ${FONT}`;
        while (ys > 12 && g.measureText(yr).width > colW) g.font = `700 ${--ys}px ${FONT}`;
        g.fillText(yr, cx, gy + gh / 2 + 34);
      }
    }
  });
}

// ───────── 벽 패널: 기둥 발명품 여섯 물음 자리 둘(북쪽 벽) · 힘의 줄기(남쪽 벽) ─────────

function rowsDraw(rows: [string, string][], color: number, split = 0.46) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(64, gh / rows.length);
    rows.forEach(([a, bb], i) => {
      const y = gy + i * rh;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.fillStyle = css(color);
      g.font = `800 26px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(a, gx + 18, y + rh / 2);
      g.fillStyle = '#f4f0ee';
      let fs = 28;
      g.font = `700 ${fs}px ${FONT}`;
      while (fs > 16 && g.measureText(bb).width > gw * (1 - split) - 14) g.font = `700 ${--fs}px ${FONT}`;
      g.fillText(bb, gx + gw * split, y + rh / 2);
    });
  };
}

function wallPanels(c: Ctx): void {
  const k = c.kit;
  const nz = -D / 2 + OFF;
  const sz = D / 2 - OFF;
  k.panel({ title: T.wallA.title, kicker: T.wallA.kicker, color: A_COLOR, pos: [-19.0, nz], rotY: 0, width: 2.9, y: 2.45, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.wallA.rows, A_COLOR, 0.36) });
  k.panel({ title: T.wallB.title, kicker: T.wallB.kicker, color: C_COLOR, pos: [3.0, nz], rotY: 0, width: 2.9, y: 2.45, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.wallB.rows, C_COLOR, 0.36) });
  const P = T.power;
  k.panel({
    title: P.title,
    kicker: P.kicker,
    color: WH_COLOR,
    pos: [15.8, sz],
    rotY: Math.PI,
    width: 2.9,
    y: 2.45,
    ratio: 0.6,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const n = P.steps.length;
      const bw = (gw - (n - 1) * 30) / n;
      P.steps.forEach((s, i) => {
        const x = gx + i * (bw + 30);
        const here = i < n - 1;
        g.fillStyle = here ? css(WH_COLOR) : 'rgba(255,255,255,0.1)';
        roundRect(g, x, gy + 30, bw, gh - 40, 14);
        g.fill();
        g.fillStyle = '#f8f4f2';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        let fs = 28;
        const words = s.split(' ');
        const lines: string[] = [];
        let cur = '';
        g.font = `800 ${fs}px ${FONT}`;
        for (const w of words) {
          const t = cur ? `${cur} ${w}` : w;
          if (g.measureText(t).width > bw - 20 && cur) {
            lines.push(cur);
            cur = w;
          } else cur = t;
        }
        if (cur) lines.push(cur);
        while (fs > 16 && lines.length * (fs + 6) > gh - 60) fs--;
        g.font = `800 ${fs}px ${FONT}`;
        lines.forEach((l, j) => g.fillText(l, x + bw / 2, gy + 30 + (gh - 40) / 2 + (j - (lines.length - 1) / 2) * (fs + 6)));
        g.fillStyle = here ? css(WH_COLOR) : '#cfc6bd';
        g.font = `900 24px ${FONT}`;
        g.fillText(here ? P.here : P.next, x + bw / 2, gy + 12);
        if (i < n - 1) {
          g.fillStyle = '#f0e2cf';
          g.font = `900 30px ${FONT}`;
          g.fillText('→', x + bw + 15, gy + 30 + (gh - 40) / 2);
        }
      });
    }
  });
}

// ───────── 나가는 길(동쪽 벽, 문 북쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isTransHallOpen('steam');
  const body = fill(E.body, { 문: open ? E.go : E.goLobby });
  c.kit.panel({ title: E.title, body, kicker: E.kicker, color: 0x2f7d4f, pos: [W / 2 - OFF, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.78 });
}
