// 새 에너지와 저장의 관 방 꾸밈: 산속 물 창고 — 벽에 그린 산의 높이 그림(같은 높이를 이은 띠), 흰 둥근 갈비뼈와 푸른 빛 줄 천장(묶음 'future:ceiling' — 위에서 내려다볼 때 숨긴다),
// 푸른 돌 바닥(구역 구획·물길 무늬 길·「그래서 → 다음」 화살표·마을 마당), 남쪽 벽 위의 큰 물관, 천장에 매단 구역 표지, 구역 띠 넷(에너지 꼴이 바뀌는 길),
// 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 판 셋, 나가는 길 패널,
// 그리고 북쪽 벽 위 「전기가 남을 때 물을 올려 두고, 모자랄 때 내려보내요」: 낮에는 태양 전지 → 전선 → 물 올리기, 저녁에는 물 → 터빈·발전기 → 전선 → 마을이 번갈아 움직인다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, TagBag, canvasTex, clamp01, ease, light, rng, tagSheet, A_COLOR, B_COLOR, C_COLOR, D_COLOR, HALL_COLOR, HALL_2 } from './common';
import { TEXT, fill } from './data';
import { FlowDots, LampSet, PROBES, type Pt, boxG, cylG, houseG, mergeGeos, rodG } from './kit';
import { genG, pvMat, turbineG } from './power';
import type { Zone, ZoneKey } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, YARD_X, YARD_FRONT, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';
import { isEnergyHallOpen } from '../../registry';

const T = TEXT;
const OFF = 0.1;
const HALF = D / 2;
/** 갈비뼈 x */
const RIB_X = [-24, -18, -12, -6, 0, 6, 12, 18, 24];
const NEXT_COLOR = 0x8a58c0;
/** 벽 아래 판 높이 */
const BASE = 0.95;

const ZONES: { key: ZoneKey; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  for (const z of ZONES) c.kit.root.add(yearBand({ x: z.x0, length: D - 1.4, width: 1.0, year: T.bands[z.key].year, text: T.bands[z.key].text, color: z.color, bright: c.bright }));
  walls(c);
  pipes(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  return { stations: 0, update: waterRoad(c), dispose() {} };
}

// ───────── 벽: 산의 높이 그림 ─────────

/** 같은 높이를 이은 띠(지도의 산 그림). 글자 없음 */
function contourTex(bright: boolean): THREE.CanvasTexture {
  const CW = 2048;
  const CH = 272;
  const cols = (bright ? ['#e8f0f8', '#d6e5f3', '#c1d8ec', '#a9c8e3', '#8fb6d8', '#77a4cc', '#6293bf'] : ['#0d1a2b', '#112439', '#152e49', '#1a3959', '#20456a', '#27517b', '#2f5e8c']).map((h) => new THREE.Color(h).convertLinearToSRGB());
  const line = new THREE.Color(bright ? '#ffffff' : '#5d9fd4').convertLinearToSRGB();
  return canvasTex(CW, CH, (g) => {
    const im = g.createImageData(CW, CH);
    const N = cols.length;
    const level = (x: number, y: number): number => {
      const u = (x / CW) * 26;
      const v = (y / CH) * 3.4;
      const f = 0.5 + 0.2 * Math.sin(u * 0.9 + Math.sin(v * 1.3) * 1.1) + 0.16 * Math.sin(v * 1.9 - u * 0.42 + 1.4) + 0.12 * Math.sin(u * 1.9 + v * 1.5) + (v - 1.7) * 0.13;
      return clamp01(f) * (N - 0.01);
    };
    const mix = new THREE.Color();
    for (let y = 0; y < CH; y++)
      for (let x = 0; x < CW; x++) {
        const q = level(x, y);
        // 가까운 띠 경계까지의 거리를 점(픽셀) 수로 재어 선 가장자리를 부드럽게 섞는다(가까이서 계단처럼 보이지 않게)
        const n = Math.round(q);
        const slope = Math.max(1e-4, Math.hypot(level(x + 1, y) - q, level(x, y + 1) - q));
        const d = (q - n) / slope;
        mix.copy(cols[Math.min(N - 1, Math.floor(q))]!);
        if (n > 0 && n < N) mix.lerp(line, clamp01(1.5 - Math.abs(d)));
        const o = (y * CW + x) * 4;
        im.data[o] = mix.r * 255;
        im.data[o + 1] = mix.g * 255;
        im.data[o + 2] = mix.b * 255;
        im.data[o + 3] = 255;
      }
    g.putImageData(im, 0, 0);
  });
}

function walls(c: Ctx): void {
  const top = H - 0.02;
  const h = top - BASE;
  const gs: THREE.BufferGeometry[] = [];
  const put = (len: number, hh: number, rot: number, x: number, y0: number, z: number, u0: number, u1: number, v0: number): void => {
    const geo = new THREE.PlaneGeometry(len, hh);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), v0 + uv.getY(k) * (hh / h));
    geo.rotateY(rot);
    geo.translate(x, y0 + hh / 2, z);
    gs.push(geo);
  };
  const base: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    put(W - 0.1, h, s > 0 ? Math.PI : 0, 0, BASE, s * (HALF - 0.045), s > 0 ? 1 : 0, s > 0 ? 0 : 1, 0);
    base.push(boxG(W - 0.1, BASE, 0.08, 0, BASE / 2, s * (HALF - 0.04)), boxG(W - 0.1, 0.14, 0.12, 0, 0.07, s * (HALF - 0.06)));
    glow.push(boxG(W - 0.2, 0.035, 0.03, 0, BASE + 0.02, s * (HALF - 0.075)));
  }
  const len = HALF - 2.2;
  const du = len / W;
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const xw = sx * (W / 2 - 0.045);
    for (const s of [-1, 1]) {
      const zc = s * (2.2 + len / 2);
      const e = sx < 0 ? 0.005 : 1 - 0.005 - du;
      put(len, h, rot, xw, BASE, zc, s > 0 ? e : e + du, s > 0 ? e + du : e, 0);
      base.push(boxG(0.08, BASE, len, sx * (W / 2 - 0.04), BASE / 2, zc), boxG(0.12, 0.14, len, sx * (W / 2 - 0.06), 0.07, zc));
      glow.push(boxG(0.03, 0.035, len, sx * (W / 2 - 0.075), BASE + 0.02, zc));
    }
    put(4.4, top - 4.0, rot, xw, 4.0, 0, sx < 0 ? 0.02 : 0.9, sx < 0 ? 0.02 + 4.4 / W : 0.9 + 4.4 / W, (4.0 - BASE) / h);
  }
  const wall = new THREE.Mesh(mergeGeos(gs), new THREE.MeshBasicMaterial({ map: contourTex(c.bright), toneMapped: false }));
  wall.name = 'future:contour';
  c.kit.root.add(wall);
  const navy = c.P.get('nw:navy', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x35567f : 0x16263c, roughness: 0.55, metalness: 0.15 }));
  c.statics.add(new THREE.Mesh(mergeGeos(base), navy), new THREE.Mesh(mergeGeos(glow), c.M.glow));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -5.0], yaw: Math.PI / 2, color: HALL_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 6.6], yaw: Math.PI / 2, color: HALL_COLOR }
    ],
    0.16
  );
  t.name = 'future:entryTags';
  c.kit.root.add(t);
}

// ───────── 천장: 흰 갈비뼈 + 푸른 빛 줄 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'future:ceiling';
  c.kit.root.add(ceil);
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, D - 0.1), new THREE.MeshBasicMaterial({ color: c.bright ? 0xcfdff0 : 0x0f1c2e, side: THREE.DoubleSide, toneMapped: false }));
  slab.rotation.x = Math.PI / 2;
  slab.position.y = H - 0.02;
  // 갈비뼈: 벽에서 곧게 올라가다 둥글게 넘어간다
  const zw = HALF - 0.24;
  const pts: THREE.Vector3[] = [];
  const top = H - 0.2;
  const y1 = 4.7;
  pts.push(new THREE.Vector3(0, 0, -zw), new THREE.Vector3(0, 2.4, -zw));
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    pts.push(new THREE.Vector3(0, y1 + Math.sin(a) * (top - y1), -zw + (1 - Math.cos(a)) * 3.4));
  }
  const all = [...pts, ...[...pts].reverse().map((p) => new THREE.Vector3(0, p.y, -p.z))];
  const geos: THREE.BufferGeometry[] = [];
  for (const x of RIB_X) {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(all, false, 'catmullrom', 0.2), 84, 0.13, 10, false);
    g.translate(x, 0, 0);
    geos.push(g);
    for (const s of [-1, 1]) c.kit.collider.addBox(x, s * zw, 0.2, 0.2);
  }
  for (const z of [-7.4, 7.4]) geos.push(cylG(0.06, W - 0.3, 'x', 0, H - 0.3, z, 10));
  ceil.add(new THREE.Mesh(mergeGeos(geos), c.M.white));
  mergeStatic(ceil);
  collapseStatics(ceil);
  ceil.add(slab);
  // 빛 줄: 길게 셋
  const lampG: THREE.BufferGeometry[] = [];
  for (const z of [-4.8, 0, 4.8]) for (let x = -21; x <= 21; x += 6) lampG.push(boxG(4.6, 0.05, z ? 0.2 : 0.34, x, H - 0.09, z));
  const lamps = new THREE.Mesh(mergeGeos(lampG), c.P.get('nw:strip', () => new THREE.MeshBasicMaterial({ color: c.bright ? 0xffffff : 0x9ed0ff, toneMapped: false })));
  lamps.name = 'future:lamps';
  ceil.add(lamps);
  if (!c.bright) {
    for (const x of [-20, -14.5, -8.5, -2.5, 4, 10, 16, 21.5]) {
      const p = new THREE.PointLight(0xdcebff, 92, 0, 1.4);
      p.position.set(x, 6.2, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.78);
  }
  light(c, [YARD_X, 5.7, YARD_FRONT + 2.6], [YARD_X, 0.8, -9.6], { intensity: 80, angle: 0.6 });
}

// ───────── 구역 표지 ─────────

function zoneSigns(c: Ctx): void {
  const n = ZONES.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    ZONES.forEach((zz, i) => {
      const z = T.zones[zz.key];
      const y0 = i * 256;
      g.fillStyle = '#14233a';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(zz.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f2f7ff';
      let fs = 78;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'future:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const back: THREE.BufferGeometry[] = [];
  const sy = 5.3;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2;
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.0, 1.0);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    back.push(boxG(0.04, 1.06, 4.06, sx, sy, 0));
    for (const dz of [-1.7, 1.7]) back.push(rodG([sx, sy + 0.5, dz], [sx, H - 0.05, dz], 0.012, 4));
  });
  grp.add(new THREE.Mesh(mergeGeos(back), c.M.steelDark));
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })));
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(29);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    g.globalAlpha = b ? 0.35 : 0.3;
    g.fillStyle = b ? '#b9cce2' : '#12233a';
    g.fillRect(0, 0, W * PX, D * PX);
    // 돌 알갱이
    for (let i = 0; i < 5200; i++) {
      g.globalAlpha = b ? 0.1 + r() * 0.18 : 0.05 + r() * 0.1;
      g.fillStyle = r() > 0.5 ? '#ffffff' : '#5d7da3';
      const q = 1 + r() * 3.4;
      g.fillRect(r() * W * PX, r() * D * PX, q, q);
    }
    g.fillStyle = css(HALL_2);
    g.globalAlpha = b ? 0.4 : 0.06;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.12 : 0.07;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 36);
      g.fill();
      g.globalAlpha = b ? 0.65 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 30);
      g.stroke();
    }
    // 가운데 길: 물길 무늬(잔잔한 물결 줄)
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.2);
    const az0 = toZ(-AISLE);
    const az1 = toZ(AISLE);
    g.globalAlpha = b ? 0.7 : 0.45;
    g.fillStyle = b ? '#cfe3f6' : '#173353';
    g.fillRect(ax0, az0, ax1 - ax0, az1 - az0);
    g.save();
    g.beginPath();
    g.rect(ax0, az0, ax1 - ax0, az1 - az0);
    g.clip();
    g.strokeStyle = b ? '#8db8e0' : '#3f7ab2';
    g.lineWidth = 2.5;
    g.globalAlpha = b ? 0.55 : 0.4;
    for (const q of [-1.8, -1.4, 1.4, 1.8]) {
      g.beginPath();
      for (let x = ax0; x <= ax1; x += 8) {
        const y = toZ(q) + Math.sin(x * 0.022 + q * 3) * 6;
        if (x === ax0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.restore();
    g.globalAlpha = b ? 0.85 : 0.65;
    g.fillStyle = css(HALL_COLOR);
    for (const q of [az0 + 2, az1 - 2]) g.fillRect(ax0, q - 3, ax1 - ax0, 6);
    // 「그래서 → 다음」 화살표
    g.globalAlpha = b ? 0.95 : 0.8;
    for (let x = X_A + 1.9; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.4)) continue;
      const cx = toX(x);
      const cz = toZ(0);
      const Lw = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = b ? '#23476f' : '#e8f1fb';
      g.beginPath();
      g.moveTo(cx - Lw / 2, cz - w * 0.22);
      g.lineTo(cx + Lw / 2 - w * 1.3, cz - w * 0.22);
      g.lineTo(cx + Lw / 2 - w * 1.3, cz - w * 0.55);
      g.lineTo(cx + Lw / 2, cz);
      g.lineTo(cx + Lw / 2 - w * 1.3, cz + w * 0.55);
      g.lineTo(cx + Lw / 2 - w * 1.3, cz + w * 0.22);
      g.lineTo(cx - Lw / 2, cz + w * 0.22);
      g.closePath();
      g.fill();
      if (ZONES.some((z) => x > z.x0 && x - z.x0 < 3.5)) {
        g.font = `800 ${Math.round(0.26 * PX)}px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - Lw / 2, cz + w * 0.75);
      }
    }
    // 마을 마당 바닥
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yx1 = toX(YARD_X + YARD_W / 2);
    g.globalAlpha = b ? 0.25 : 0.16;
    g.fillStyle = css(C_COLOR);
    g.fillRect(yx0, toZ(-11.7), yx1 - yx0, toZ(YARD_FRONT) - toZ(-11.7));
    g.globalAlpha = b ? 0.9 : 0.75;
    g.strokeStyle = css(C_COLOR);
    g.lineWidth = 8;
    g.strokeRect(yx0, toZ(-11.7), yx1 - yx0, toZ(YARD_FRONT) - toZ(-11.7));
    g.globalAlpha = 1;
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  m.renderOrder = -1;
  m.name = 'future:floorTint';
  c.kit.root.add(m);
}

// ───────── 남쪽 벽 위 큰 물관 ─────────

function pipes(c: Ctx): void {
  const blue: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const red: THREE.BufferGeometry[] = [];
  const z = HALF - 0.62;
  for (const [y, r] of [
    [5.0, 0.26],
    [4.2, 0.17]
  ] as const) {
    blue.push(cylG(r, W - 0.4, 'x', 0, y, z, 24));
    for (let x = -21; x <= 21; x += 6) steel.push(cylG(r + 0.06, 0.09, 'x', x - 0.05, y, z, 24), cylG(r + 0.06, 0.09, 'x', x + 0.05, y, z, 24), boxG(0.1, 0.08, 0.5, x + 0.5, y - r - 0.04, HALF - 0.4));
  }
  // 두 관을 잇는 토막과 둥근 손잡이
  for (const x of [-15, -3, 9, 21]) {
    blue.push(cylG(0.12, 0.8, 'y', x, 4.6, z, 18));
    steel.push(cylG(0.17, 0.05, 'y', x, 4.42, z, 18), cylG(0.17, 0.05, 'y', x, 4.7, z, 18), cylG(0.03, 0.26, 'z', x, 4.56, z - 0.2, 10));
    const wheel = new THREE.TorusGeometry(0.17, 0.025, 8, 26);
    wheel.translate(x, 4.56, z - 0.33);
    red.push(wheel, boxG(0.32, 0.03, 0.03, x, 4.56, z - 0.33), boxG(0.03, 0.32, 0.03, x, 4.56, z - 0.33));
  }
  const m = c.P.get('nw:pipe', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x4f8fd0 : 0x2a5c92, metalness: 0.35, roughness: 0.35 }));
  c.statics.add(new THREE.Mesh(mergeGeos(blue), m), new THREE.Mesh(mergeGeos(steel), c.M.steel), new THREE.Mesh(mergeGeos(red), c.M.brass));
}

// ───────── 북쪽 벽 위 「남을 때 올리고 모자랄 때 내려요」 ─────────

function waterRoad(c: Ctx): (dt: number, t: number) => void {
  const M = c.M;
  const root = c.kit.root;
  const Z = -HALF + 1.05;
  const Y0 = 3.95; // 선반 윗면
  const PVX = -17.4;
  const MX = -8.6; // 물 올리고 전기 만드는 곳
  const TX = -1.0; // 마을
  const UPX = -10.6;
  const UY = 5.55; // 윗 못 바닥
  const wireY = 4.9;
  const GAP = 0.08;
  const iron: THREE.BufferGeometry[] = [];
  const copper: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const white: THREE.BufferGeometry[] = [];
  const shelf = (x: number, w: number, y = Y0): void => {
    white.push(boxG(w, 0.08, 1.0, x, y - 0.04, -HALF + 0.62));
    for (const s of [-1, 1]) iron.push(rodG([x + s * w * 0.42, y - 0.5, -HALF + 0.12], [x + s * w * 0.42, y - 0.08, Z + 0.1], 0.025));
  };
  // ① 태양 전지(낮의 남는 전기)
  shelf(PVX, 2.2);
  const pv = boxG(1.5, 0.04, 0.8, 0, 0, 0);
  pv.rotateX(0.85);
  pv.translate(PVX, Y0 + 0.36, Z);
  c.statics.add(new THREE.Mesh(pv, pvMat(c)));
  const rim = boxG(1.56, 0.03, 0.86, 0, -0.03, 0);
  rim.rotateX(0.85);
  rim.translate(PVX, Y0 + 0.36, Z);
  steel.push(rim, rodG([PVX - 0.5, Y0, Z - 0.1], [PVX - 0.5, Y0 + 0.4, Z - 0.1], 0.025), rodG([PVX + 0.5, Y0, Z - 0.1], [PVX + 0.5, Y0 + 0.4, Z - 0.1], 0.025));
  // ② 윗 못·물관·터빈·발전기·아랫 못
  shelf(UPX, 2.3, UY);
  shelf(-8.9, 5.8);
  const trough = (x: number, y: number, w: number, h: number): void => {
    glass.push(boxG(w, h, 0.02, x, y + h / 2, Z + 0.36));
    white.push(boxG(w, h, 0.03, x, y + h / 2, Z - 0.38), boxG(0.03, h, 0.76, x - w / 2, y + h / 2, Z), boxG(0.03, h, 0.76, x + w / 2, y + h / 2, Z), boxG(w, 0.03, 0.76, x, y + 0.015, Z));
  };
  trough(UPX, UY, 2.0, 0.55);
  trough(-10.8, Y0, 1.7, 0.42);
  const ty = Y0 + 0.36;
  // 물관: 윗 못 바닥 → 터빈 → 아랫 못
  const path: Pt[] = [[-9.72, UY + 0.1, Z], [-9.2, UY - 0.1, Z], [-9.2, ty + 0.5, Z], [-9.2, ty, Z], [-9.7, Y0 + 0.16, Z], [-10.4, Y0 + 0.2, Z]];
  for (let i = 1; i < path.length; i++) glass.push(rodG(path[i - 1]!, path[i]!, 0.085, 16));
  glass.push(cylG(0.31, 0.5, 'x', -9.2, ty, Z, 30));
  for (const s of [-1, 1]) steel.push(cylG(0.32, 0.03, 'x', -9.2 + s * 0.25, ty, Z, 30));
  const gen = genG(MX + 0.35, ty, Z, 0.24, Y0);
  iron.push(...gen.iron);
  copper.push(...gen.copper);
  // ③ 마을
  shelf(TX, 3.6);
  const hs = [-1.35, -0.7, 0, 0.7, 1.35].map((dx, i) => houseG(0.46, 0.4 + (i % 2) * 0.1, 0.46, TX + dx, Y0, Z - 0.05));
  c.statics.add(new THREE.Mesh(mergeGeos(hs.map((q) => q.wall)), M.wall), new THREE.Mesh(mergeGeos(hs.map((q) => q.roof)), M.roof));
  const win = new LampSet([-1.35, -0.7, 0, 0.7, 1.35].flatMap((dx) => [[TX + dx - 0.11, Y0 + 0.22, Z + 0.185] as Pt, [TX + dx + 0.11, Y0 + 0.22, Z + 0.185] as Pt]), new THREE.BoxGeometry(0.12, 0.14, 0.012), 0x3a3f46, 0xffae1a);
  // 전선 두 가닥: 태양 전지 → 물 올리는 곳, 발전기 → 마을(벽 팔에 얹힌다)
  const wa: Pt[] = [[PVX + 0.82, Y0 + 0.36, Z], [PVX + 0.82, wireY, Z], [MX + 0.25, wireY, Z], [MX + 0.25, ty + 0.24, Z]];
  const wb: Pt[] = [[MX + 0.5, ty + 0.24, Z], [MX + 0.5, wireY, Z], [TX - 1.75, wireY, Z], [TX - 1.75, Y0 + 0.5, Z], [TX - 1.5, Y0 + 0.3, Z]];
  // 두 길이 겹치지 않게 앞뒤로 나눈다(태양 쪽 = 뒤, 마을 쪽 = 앞)
  const pair = (pts: Pt[], z0: number): Pt[][] => [-1, 1].map((k) => pts.map(([x, y, z]) => [x + k * 0.04, y, z + z0 + k * GAP * 0.6] as Pt));
  const pa = pair(wa, -0.12);
  const pb = pair(wb, 0.12);
  for (const q of [...pa, ...pb]) for (let i = 1; i < q.length; i++) copper.push(rodG(q[i - 1]!, q[i]!, 0.014));
  copper.push(rodG([PVX + 0.7, Y0 + 0.36, Z - 0.1], [PVX + 0.84, Y0 + 0.36, Z - 0.12], 0.014));
  // 집들을 잇는 가닥
  for (const k of [-1, 1]) copper.push(rodG([TX - 1.5 + k * 0.04, Y0 + 0.3, Z + 0.12 + k * 0.05], [TX + 1.45, Y0 + 0.3 + k * 0.03, Z + 0.21], 0.011));
  for (const x of [-15.2, -13.4, -11.9, -6.2, -4.2]) iron.push(rodG([x, wireY - 0.06, -HALF + 0.08], [x, wireY - 0.06, Z + 0.22], 0.02));
  c.statics.add(new THREE.Mesh(mergeGeos(iron), M.iron), new THREE.Mesh(mergeGeos(copper), M.copper), new THREE.Mesh(mergeGeos(steel), M.steel), new THREE.Mesh(mergeGeos(white), M.white), new THREE.Mesh(mergeGeos(glass), M.glass));

  const spin = new THREE.Mesh(turbineG(2.6, 1.0, 0.35), M.steel);
  spin.position.set(-9.2, ty, Z);
  const wU = new THREE.Mesh(boxG(1.94, 1, 0.7, 0, 0.5, 0), M.water);
  wU.position.set(UPX, UY + 0.03, Z);
  const wD = new THREE.Mesh(boxG(1.64, 1, 0.7, 0, 0.5, 0), M.water);
  wD.position.set(-10.8, Y0 + 0.03, Z);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), c.P.get('nw:sun', () => new THREE.MeshBasicMaterial({ color: 0xffc93a, toneMapped: false })));
  const dropM = M.drop;
  const upD = new FlowDots([...path].reverse(), 20, 0.04, dropM);
  const dnD = new FlowDots(path, 20, 0.04, dropM);
  const ea = new FlowDots(pa[1]!, 26, 0.036, M.elec);
  const eb = new FlowDots(pb[1]!, 22, 0.036, M.elec);
  // 한 묶음에 담는다: 점들은 매 장면 스스로 보임을 켜므로, 뿌리에 바로 두면 ★ 전용 장면(isolate)에서도 그려진다
  const grp = new THREE.Group();
  grp.add(spin, wU, wD, sun, upD.mesh, dnD.mesh, ea.mesh, eb.mesh, win.mesh);
  root.add(grp);
  const bag = new TagBag(0.13);
  const R = T.road;
  bag.add(R.title, [-9.2, 6.62, Z + 0.1], { color: HALL_COLOR });
  bag.add(R.solar, [PVX, Y0 - 0.24, Z + 0.5], { color: A_COLOR });
  bag.add(R.up, [UPX, UY - 0.2, Z + 0.52], { color: C_COLOR });
  bag.add(R.down, [-11.2, Y0 - 0.24, Z + 0.52], { color: C_COLOR });
  bag.add(R.pump, [-7.9, Y0 - 0.24, Z + 0.52], { color: C_COLOR });
  bag.add(R.town, [TX, Y0 - 0.24, Z + 0.52], { color: D_COLOR });
  bag.flush(root, 'future:roadTags');

  let t0 = 0;
  let up = 0.35;
  let w = 0;
  let mode = 0; // 1 올림 · −1 내림 · 0 쉼
  PROBES.list.push({ name: 'road-up', live: () => mode === 1, dots: [upD, ea] }, { name: 'road-down', live: () => mode === -1, dots: [dnD, eb], lamps: () => win.lit(0) });
  return (dt) => {
    const d = Math.min(dt, 0.1);
    t0 = (t0 + d) % 22;
    // 0~9 낮(올림) · 9~11 쉼 · 11~20 저녁(내림) · 20~22 쉼
    mode = t0 < 9 ? 1 : t0 < 11 ? 0 : t0 < 20 ? -1 : 0;
    up = clamp01(up + (mode * d) / 9.5);
    w = ease(w, mode * 5, d, 3);
    spin.rotation.x += w * d;
    wU.scale.y = 0.06 + up * 0.38;
    wD.scale.y = 0.06 + (1 - up) * 0.26;
    const day = t0 < 10;
    const a = Math.PI * (0.15 + 0.7 * (t0 / 10));
    sun.visible = day;
    sun.position.set(PVX - Math.cos(a) * 0.9, Y0 + 0.75 + Math.sin(a) * 0.7, Z - 0.25);
    upD.update(d, mode === 1 ? 0.8 : 0);
    ea.update(d, mode === 1 ? 1.5 : 0);
    dnD.update(d, mode === -1 ? 0.95 : 0);
    eb.update(d, mode === -1 ? 1.5 : 0);
    for (let i = 0; i < 10; i++) win.set(i, mode === -1 ? 1 : 0);
  };
}

// ───────── 구역 입구 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const pz = z + (s * w) / 2;
    c.statics.add(new THREE.Mesh(cylG(0.045, 2.7, 'y', x, 1.35, pz, 14), c.M.white), new THREE.Mesh(cylG(0.2, 0.05, 'y', x, 0.025, pz, 24), c.M.steelDark));
  }
  c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
}

function gates(c: Ctx): void {
  const gz = 10.0;
  for (const z of ZONES) {
    const x = z.x0 + 1.0;
    const g = T.gates[z.key];
    stand(c, x, gz, 2.8);
    // 앞면(서쪽을 봄)과 뒷면(동쪽에서 돌아오는 사람)
    for (const s of [-1, 1]) c.kit.panel({ title: g.title, body: g.body, kicker: `${T.zones[z.key].k} — ${T.zones[z.key].t}`, color: z.color, pos: [x + s * 0.06, gz], rotY: (s * Math.PI) / 2, width: 2.7, y: 1.75, ratio: 0.62 });
  }
}

// ───────── 들어가는 글 + 관람 순서 지도 ─────────

function entrance(c: Ctx): void {
  const k = c.kit;
  const x = -19.7;
  const z = 3.95;
  stand(c, x, z, 2.7);
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: HALL_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.6, y: 1.75, ratio: 0.68 });
  k.panel({
    title: T.walk,
    color: HALL_COLOR,
    pos: [x + 0.07, z],
    rotY: Math.PI / 2,
    width: 2.6,
    y: 1.75,
    ratio: 0.62,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const xs = [X_A, X_B, X_C, X_D, X_END];
      const toX = (v: number): number => gx + ((v - X_A) / (X_END - X_A)) * gw;
      ZONES.forEach((zz, i) => {
        g.fillStyle = css(zz.color);
        g.globalAlpha = 0.9;
        roundRect(g, toX(xs[i]!) + 3, gy + 10, toX(xs[i + 1]!) - toX(xs[i]!) - 6, gh - 20, 14);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#0b1420';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const cx = (toX(xs[i]!) + toX(xs[i + 1]!)) / 2;
        const colW = toX(xs[i + 1]!) - toX(xs[i]!) - 18;
        const words = T.zones[zz.key].t.split(' ');
        const half = Math.ceil(words.length / 2);
        const lines = [words.slice(0, half).join(' '), words.slice(half).join(' ')].filter(Boolean);
        let fs = 26;
        g.font = `800 ${fs}px ${FONT}`;
        while (fs > 14 && Math.max(...lines.map((l) => g.measureText(l).width)) > colW) g.font = `800 ${--fs}px ${FONT}`;
        lines.forEach((l, j) => g.fillText(l, cx, gy + gh / 2 - 18 + (j - (lines.length - 1) / 2) * (fs + 4)));
        g.font = `700 ${Math.min(18, fs)}px ${FONT}`;
        g.fillText(T.zones[zz.key].k, cx, gy + gh / 2 + 38);
      });
    }
  });
}

// ───────── 벽 판 ─────────

function rowsDraw(rows: [string, string][], color: number, split: number) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(74, gh / rows.length);
    rows.forEach(([a, bb], i) => {
      const y = gy + i * rh;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.fillStyle = css(color);
      let fa = 28;
      g.font = `800 ${fa}px ${FONT}`;
      while (fa > 16 && g.measureText(a).width > gw * split - 26) g.font = `800 ${--fa}px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(a, gx + 18, y + rh / 2);
      g.fillStyle = '#f1f5fb';
      let fs = 28;
      g.font = `700 ${fs}px ${FONT}`;
      while (fs > 15 && g.measureText(bb).width > gw * (1 - split) - 14) g.font = `700 ${--fs}px ${FONT}`;
      g.fillText(bb, gx + gw * split, y + rh / 2);
    });
  };
}

/** 합친 벽 판 앞면을 빛을 받지 않는 재질로(어두울 때 등불이 비쳐 글을 하얗게 가리던 것). mergeKitPanels 뒤에 부른다 */
export function matteFaces(root: THREE.Object3D, name: string): void {
  root.getObjectByName(name)?.traverse((o) => {
    const face = o as THREE.Mesh;
    const m = face.material;
    if (!face.isMesh || !(m instanceof THREE.MeshStandardMaterial) || !m.map || m.emissiveMap !== m.map) return;
    face.material = new THREE.MeshBasicMaterial({ map: m.map });
    m.dispose();
  });
}

function wallPanels(c: Ctx): void {
  const nz = -D / 2 + OFF + 0.05;
  const sz = D / 2 - OFF - 0.05;
  const put = (p: { title: string; kicker: string; rows: [string, string][] }, color: number, x: number, z: number, split: number): void => {
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, z], rotY: z < 0 ? 0 : Math.PI, width: 3.0, y: 2.15, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  put(T.years, A_COLOR, -14.0, nz, 0.25);
  put(T.ways, B_COLOR, -2.6, sz, 0.36);
  put(T.store, C_COLOR, 7.5, sz, 0.26);
}

// ───────── 나가는 길(동쪽 벽, 문 남쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isEnergyHallOpen('lab');
  c.kit.panel({ title: open ? E.title : E.titleLobby, body: fill(E.body, { 문: open ? E.go : E.goLobby }), kicker: E.kicker, color: open ? NEXT_COLOR : HALL_COLOR, pos: [W / 2 - OFF - 0.05, 5.0], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.56 });
}
