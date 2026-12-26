// 에너지 문제 해결 작업실 방 꾸밈: 하루가 흐르는 작업실 — 서쪽 낮 하늘에서 노을을 지나 동쪽 밤하늘로 이어지는 벽 그림, 벽 아래 나무 판,
// 흰 트러스와 빛 줄 천장(묶음 'lab:ceiling' — 위에서 내려다볼 때 숨긴다), 나무 바닥(구역 구획·여섯 걸음 발판·「그래서 → 다음」 화살표·회로 마당),
// 남쪽 벽 위의 큰 공구 줄, 천장에 매단 구역 표지, 구역 띠 넷(여섯 걸음), 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 판 셋, 나가는 길 패널,
// 그리고 북쪽 벽 위 「낮에는 햇빛으로, 밤에는 바람으로」: 낮에는 태양 전지 → 선풍기, 밤에는 바람으로 돌린 전동기 → 발광 다이오드가 번갈아 일한다(전선은 저마다 두 가닥).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, TagBag, canvasTex, ease, light, rng, tagSheet, A_COLOR, B_COLOR, C_COLOR, D_COLOR, HALL_COLOR, HALL_2 } from './common';
import { NUM, STEPS, TEXT } from './data';
import { FlowDots, LampSet, PROBES, type Pt, boxG, cylG, mergeGeos, rodG } from './kit';
import { ledHeadG, ledLegG, motorG, movePieces, pieces, propG, resistorG, solarG } from './gear';
import type { Zone, ZoneKey } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, YARD_X, YARD_FRONT, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';

const T = TEXT;
const OFF = 0.1;
const HALF = D / 2;
/** 트러스 x */
const TRUSS_X = [-24, -18, -12, -6, 0, 6, 12, 18, 24];
/** 벽 아래 나무 판 높이 */
const BASE = 0.95;

const ZONES: { key: ZoneKey; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];
/** 여섯 걸음 발판 [x, z] — 전시대 앞 통로 */
const STEP_AT: [number, number][] = [[-17.4, -1.45], [-13.0, 1.45], [-8.6, -1.45], [2.0, -1.45], [3.4, 1.45], [12.8, -1.45]];

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  for (const z of ZONES) c.kit.root.add(yearBand({ x: z.x0, length: D - 1.4, width: 1.0, year: T.bands[z.key].year, text: T.bands[z.key].text, color: z.color, bright: c.bright }));
  walls(c);
  tools(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  return { stations: 0, update: dayNight(c), dispose() {} };
}

// ───────── 벽: 하루가 흐르는 하늘 ─────────

/** 왼쪽 끝 낮 → 가운데 노을 → 오른쪽 끝 밤. 글자 없음 */
function skyTex(bright: boolean): THREE.CanvasTexture {
  const CW = 2048;
  const CH = 272;
  return canvasTex(CW, CH, (g) => {
    const stops: [number, string, string][] = bright
      ? [[0, '#8fcaf2', '#e6f4fc'], [0.36, '#a9d4f0', '#fbeede'], [0.55, '#c9a9d8', '#ffc9a0'], [0.7, '#8d7fc4', '#e8a7b4'], [0.84, '#56569e', '#9a88c4'], [1, '#3a3f82', '#6a68ac']]
      : [[0, '#1d4668', '#386686'], [0.36, '#26486c', '#665866'], [0.55, '#40335e', '#80493c'], [0.7, '#28244e', '#4c3354'], [0.84, '#141739', '#2a2750'], [1, '#0c1030', '#1e1f46']];
    // 가로로 흐르는 색 × 세로 바림: 위 색을 깔고 아래 색을 비쳐 겹친다
    const hor = (k: 1 | 2): CanvasGradient => {
      const q = g.createLinearGradient(0, 0, CW, 0);
      for (const s of stops) q.addColorStop(s[0], s[k]);
      return q;
    };
    g.fillStyle = hor(2);
    g.fillRect(0, 0, CW, CH);
    const cv = document.createElement('canvas');
    cv.width = CW;
    cv.height = CH;
    const o = cv.getContext('2d')!;
    o.fillStyle = hor(1);
    o.fillRect(0, 0, CW, CH);
    o.globalCompositeOperation = 'destination-in';
    const v = o.createLinearGradient(0, 0, 0, CH);
    v.addColorStop(0, 'rgba(0,0,0,1)');
    v.addColorStop(1, 'rgba(0,0,0,0)');
    o.fillStyle = v;
    o.fillRect(0, 0, CW, CH);
    g.drawImage(cv, 0, 0);
    const r = rng(17);
    // 낮 구름
    g.fillStyle = bright ? 'rgba(255,255,255,.85)' : 'rgba(170,200,225,.16)';
    for (let i = 0; i < 7; i++) {
      const x = 50 + i * 118 + r() * 40;
      const y = 60 + r() * 90;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.ellipse(x + (k - 1.5) * 19, y - (k % 2) * 8, 21, 12, 0, 0, 7);
        g.fill();
      }
    }
    // 별
    for (let i = 0; i < 210; i++) {
      const x = CW * (0.66 + 0.34 * Math.sqrt(r()));
      g.globalAlpha = 0.45 + r() * 0.5;
      g.fillStyle = '#fff';
      const q = 1 + r() * 1.8;
      g.fillRect(x, r() * CH * 0.72, q, q);
    }
    g.globalAlpha = 1;
    // 먼 언덕 두 겹
    for (const [y0, amp, k, day, ngt] of [
      [CH * 0.8, 13, 0.011, bright ? '#a9cbb4' : '#24473f', bright ? '#54508e' : '#15173a'],
      [CH * 0.89, 9, 0.019, bright ? '#86b48e' : '#1b382f', bright ? '#3f3c78' : '#0e1030']
    ] as const) {
      const q = g.createLinearGradient(0, 0, CW, 0);
      q.addColorStop(0, day);
      q.addColorStop(0.35, day);
      q.addColorStop(0.8, ngt);
      g.fillStyle = q;
      g.beginPath();
      g.moveTo(0, CH);
      for (let x = 0; x <= CW; x += 6) g.lineTo(x, y0 + Math.sin(x * k) * amp + Math.sin(x * k * 2.7 + 1) * amp * 0.5);
      g.lineTo(CW, CH);
      g.closePath();
      g.fill();
    }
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
  const cap: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    put(W - 0.1, h, s > 0 ? Math.PI : 0, 0, BASE, s * (HALF - 0.045), s > 0 ? 1 : 0, s > 0 ? 0 : 1, 0);
    base.push(boxG(W - 0.1, BASE, 0.08, 0, BASE / 2, s * (HALF - 0.04)));
    cap.push(boxG(W - 0.1, 0.14, 0.12, 0, 0.07, s * (HALF - 0.06)), boxG(W - 0.1, 0.05, 0.14, 0, BASE - 0.02, s * (HALF - 0.07)));
    for (let x = -24; x <= 24; x += 2) cap.push(boxG(0.05, BASE - 0.1, 0.1, x, BASE / 2, s * (HALF - 0.05)));
    glow.push(boxG(W - 0.2, 0.03, 0.03, 0, BASE + 0.025, s * (HALF - 0.075)));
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
      base.push(boxG(0.08, BASE, len, sx * (W / 2 - 0.04), BASE / 2, zc));
      cap.push(boxG(0.12, 0.14, len, sx * (W / 2 - 0.06), 0.07, zc), boxG(0.14, 0.05, len, sx * (W / 2 - 0.07), BASE - 0.02, zc));
      glow.push(boxG(0.03, 0.03, len, sx * (W / 2 - 0.075), BASE + 0.025, zc));
    }
    put(4.4, top - 4.0, rot, xw, 4.0, 0, sx < 0 ? 0.02 : 0.9, sx < 0 ? 0.02 + 4.4 / W : 0.9 + 4.4 / W, (4.0 - BASE) / h);
  }
  const wall = new THREE.Mesh(mergeGeos(gs), new THREE.MeshBasicMaterial({ map: skyTex(c.bright), toneMapped: false }));
  wall.name = 'lab:sky';
  c.kit.root.add(wall);
  c.statics.add(new THREE.Mesh(mergeGeos(base), c.M.wood), new THREE.Mesh(mergeGeos(cap), c.M.woodDark), new THREE.Mesh(mergeGeos(glow), c.M.glow));
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -5.0], yaw: Math.PI / 2, color: HALL_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 6.6], yaw: Math.PI / 2, color: HALL_COLOR }
    ],
    0.16
  );
  t.name = 'lab:entryTags';
  c.kit.root.add(t);
}

// ───────── 천장: 흰 트러스 + 빛 줄 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'lab:ceiling';
  c.kit.root.add(ceil);
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, D - 0.1), new THREE.MeshBasicMaterial({ color: c.bright ? 0xe6deef : 0x1a1526, side: THREE.DoubleSide, toneMapped: false }));
  slab.rotation.x = Math.PI / 2;
  slab.position.y = H - 0.02;
  const geos: THREE.BufferGeometry[] = [];
  const y1 = H - 0.2;
  const y0 = H - 0.92;
  const zw = HALF - 0.2;
  const n = 12;
  for (const x of TRUSS_X) {
    for (const y of [y0, y1]) geos.push(boxG(0.1, 0.1, zw * 2, x, y, 0));
    for (let i = 0; i <= n; i++) {
      const z = -zw + (i / n) * zw * 2;
      geos.push(rodG([x, y0, z], [x, y1, z], 0.03, 8));
      if (i < n) geos.push(rodG([x, i % 2 ? y1 : y0, z], [x, i % 2 ? y0 : y1, z + (zw * 2) / n], 0.028, 8));
    }
    for (const s of [-1, 1]) {
      geos.push(boxG(0.16, H - 0.1, 0.16, x, (H - 0.1) / 2, s * (HALF - 0.16)));
      c.kit.collider.addBox(x, s * (HALF - 0.16), 0.14, 0.14);
    }
  }
  for (const z of [-7.4, 7.4]) geos.push(cylG(0.045, W - 0.3, 'x', 0, y0 - 0.02, z, 10));
  ceil.add(new THREE.Mesh(mergeGeos(geos), c.M.white));
  mergeStatic(ceil);
  collapseStatics(ceil);
  ceil.add(slab);
  const lampG: THREE.BufferGeometry[] = [];
  for (const z of [-4.8, 0, 4.8]) for (let x = -21; x <= 21; x += 6) lampG.push(boxG(4.6, 0.05, z ? 0.2 : 0.34, x, H - 0.09, z));
  const lamps = new THREE.Mesh(mergeGeos(lampG), c.P.get('lw:strip', () => new THREE.MeshBasicMaterial({ color: c.bright ? 0xffffff : 0xfff0d2, toneMapped: false })));
  lamps.name = 'lab:lamps';
  ceil.add(lamps);
  if (!c.bright) {
    for (const x of [-20, -14.5, -8.5, -2.5, 4, 10, 16, 21.5]) {
      const p = new THREE.PointLight(0xfff0dc, 92, 0, 1.4);
      p.position.set(x, 6.0, 0);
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
      g.fillStyle = '#241a38';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(zz.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f7f2ff';
      let fs = 78;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'lab:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const back: THREE.BufferGeometry[] = [];
  const sy = 5.2;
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
    // 나무 널
    const ph = 0.3 * PX;
    g.globalAlpha = b ? 0.86 : 0.6;
    g.fillStyle = b ? '#a67c48' : '#241b14';
    g.fillRect(0, 0, W * PX, D * PX);
    for (let j = 0; j * ph < D * PX; j++) {
      let x = -r() * 120;
      while (x < W * PX) {
        const w = 110 + r() * 130;
        g.globalAlpha = b ? 0.86 : 0.6;
        g.fillStyle = b ? ['#cfa871', '#c49b62', '#d8b480', '#ba9058'][Math.floor(r() * 4)]! : ['#3a2c22', '#33261d', '#403127', '#2e231b'][Math.floor(r() * 4)]!;
        g.fillRect(x, j * ph, w - 1.5, ph - 1.5);
        x += w;
      }
    }
    g.fillStyle = css(HALL_2);
    g.globalAlpha = b ? 0.45 : 0.06;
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
    // 구역 띠 자리는 비운다(나무 칠이 띠의 글을 덮지 않게)
    for (const z of ZONES) g.clearRect(toX(z.x0 - 0.5), toZ(-(D - 1.4) / 2), 1.0 * PX, (D - 1.4) * PX);
    // 가운데 길
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.2);
    const az0 = toZ(-AISLE);
    const az1 = toZ(AISLE);
    g.globalAlpha = b ? 0.72 : 0.5;
    g.fillStyle = b ? '#efe6f8' : '#2a2140';
    g.fillRect(ax0, az0, ax1 - ax0, az1 - az0);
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
      g.fillStyle = b ? '#4a3270' : '#f2eafc';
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
    // 여섯 걸음 발판(동쪽으로 걷는 사람이 읽는 쪽)
    STEP_AT.forEach(([x, z], i) => {
      const col = css(ZONES.find((q) => x > q.x0 && x < q.x1)!.color);
      g.globalAlpha = 1;
      g.font = `900 ${Math.round(0.34 * PX)}px ${FONT}`;
      const tw = g.measureText(`${NUM[i]} ${STEPS[i]}`).width;
      g.fillStyle = col;
      roundRect(g, toX(x) - tw / 2 - 14, toZ(z) - 13, tw + 28, 26, 13);
      g.fill();
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`${NUM[i]} ${STEPS[i]}`, toX(x), toZ(z) + 1);
    });
    // 회로 마당 바닥
    const yx0 = toX(YARD_X - YARD_W / 2);
    const yx1 = toX(YARD_X + YARD_W / 2);
    g.globalAlpha = b ? 0.25 : 0.16;
    g.fillStyle = css(B_COLOR);
    g.fillRect(yx0, toZ(-11.7), yx1 - yx0, toZ(YARD_FRONT) - toZ(-11.7));
    g.globalAlpha = b ? 0.9 : 0.75;
    g.strokeStyle = css(B_COLOR);
    g.lineWidth = 8;
    g.strokeRect(yx0, toZ(-11.7), yx1 - yx0, toZ(YARD_FRONT) - toZ(-11.7));
    g.globalAlpha = 1;
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  // 비치는 것 가운데 가장 먼저 그린다 — 나중에 그리면 구역 띠의 글과 바닥에 깔린 빛을 덮어 흐리게 만든다
  m.renderOrder = -1;
  m.name = 'lab:floorTint';
  c.kit.root.add(m);
}

// ───────── 남쪽 벽 위 큰 공구 줄 ─────────

/** 큰 공구 다섯 가지(망치·드라이버·자·스패너·테이프 뭉치)를 되풀이해 나무 대에 건다 */
function tools(c: Ctx): void {
  const z = HALF - 0.34;
  const y = 4.55;
  const wood: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const red: THREE.BufferGeometry[] = [];
  const blue: THREE.BufferGeometry[] = [];
  const tape: THREE.BufferGeometry[] = [];
  const rail: THREE.BufferGeometry[] = [];
  const yellow: THREE.BufferGeometry[] = [];
  const pose = (g: THREE.BufferGeometry, x: number, a: number): THREE.BufferGeometry => g.rotateZ(a).translate(x, y, z);
  for (let x = -21; x <= 21; x += 6) rail.push(boxG(5.2, 0.12, 0.08, x, y + 0.72, HALF - 0.14));
  let i = 0;
  for (let x = -23; x <= 23.1; x += 2) {
    // 트러스 기둥이 선 자리는 비운다
    const k = i++ % 5;
    const px = TRUSS_X.some((t) => Math.abs(t - x) < 0.5) ? x + 0.6 : x;
    rail.push(cylG(0.025, 0.3, 'z', px, y + 0.66, HALF - 0.24, 10));
    if (k === 0) {
      wood.push(pose(cylG(0.05, 1.1, 'y', 0, -0.1, 0, 16), px, 0.12));
      steel.push(pose(boxG(0.5, 0.18, 0.18, 0.04, 0.52, 0), px, 0.12), pose(cylG(0.11, 0.12, 'x', 0.33, 0.52, 0, 20), px, 0.12));
    } else if (k === 1) {
      red.push(pose(cylG(0.085, 0.42, 'y', 0, 0.42, 0, 18), px, 0));
      steel.push(pose(cylG(0.03, 0.72, 'y', 0, -0.12, 0, 12), px, 0), pose(boxG(0.09, 0.12, 0.025, 0, -0.5, 0), px, 0));
    } else if (k === 2) {
      yellow.push(pose(boxG(0.16, 1.24, 0.03, 0, 0, 0), px, 0));
      for (let q = 0; q < 12; q++) rail.push(pose(boxG(q % 4 ? 0.05 : 0.09, 0.012, 0.036, -0.08 + (q % 4 ? 0.025 : 0.045), -0.55 + q * 0.1, 0), px, 0));
    } else if (k === 3) {
      blue.push(pose(boxG(0.13, 0.8, 0.05, 0, 0, 0), px, 0));
      for (const s of [-1, 1]) {
        const sh = new THREE.Shape();
        sh.absarc(0, 0, 0.17, s > 0 ? Math.PI * 0.66 : -Math.PI * 0.34, s > 0 ? Math.PI * 2.34 : Math.PI * 1.34, false);
        sh.lineTo(0.075, s * 0.02);
        sh.lineTo(-0.075, s * 0.02);
        sh.closePath();
        blue.push(pose(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false, curveSegments: 20 }).translate(0, s * 0.48, -0.025), px, 0));
      }
    } else {
      tape.push(new THREE.TorusGeometry(0.24, 0.1, 14, 40).translate(px, y + 0.32, z + 0.02));
    }
  }
  const mk = (l: THREE.BufferGeometry[], m: THREE.Material): void => void c.statics.add(new THREE.Mesh(mergeGeos(l), m));
  mk(wood, c.M.wood);
  mk(steel, c.M.steel);
  mk(red, c.M.plus);
  mk(blue, c.M.minus);
  mk(tape, c.M.tape);
  mk(rail, c.M.woodDark);
  mk(yellow, c.M.elec);
}

// ───────── 북쪽 벽 위 「낮에는 햇빛으로, 밤에는 바람으로」 ─────────

function dayNight(c: Ctx): (dt: number, t: number) => void {
  const M = c.M;
  const Z = -HALF + 0.95;
  const Y = 3.95;
  const X1 = -19.4; // 태양 전지
  const X2 = -14.6; // 선풍기
  const X3 = -9.6; // 바람 전동기
  const X4 = -4.8; // 발광 다이오드
  const white: THREE.BufferGeometry[] = [];
  const iron: THREE.BufferGeometry[] = [];
  for (const x of [X1, X2, X3, X4]) {
    white.push(boxG(1.7, 0.08, 1.0, x, Y - 0.04, -HALF + 0.62));
    for (const s of [-1, 1]) iron.push(rodG([x + s * 0.7, Y - 0.5, -HALF + 0.12], [x + s * 0.7, Y - 0.08, Z + 0.1], 0.025));
  }
  for (const m of pieces([...movePieces(solarG(c, 1.35), X1, Y, Z), ...movePieces(motorG(c, 0.17, 0.72), X2, Y, Z - 0.18), ...movePieces(motorG(c, 0.17, 0.72), X3, Y, Z - 0.18), ...movePieces(ledLegG(c, 0.2, 0.72), X4, Y, Z), ...movePieces(resistorG(c, 0.2), X4 - 1.25, Y + 0.24, Z + 0.24)])) c.statics.add(m); // 저항은 발광 다이오드로 가는 + 줄에
  c.statics.add(new THREE.Mesh(mergeGeos(white), M.white), new THREE.Mesh(mergeGeos(iron), M.iron));
  // 전선 두 가닥(+ 붉은 줄, − 푸른 줄): 전기를 만드는 쪽 오른쪽 가장자리 → 쓰는 쪽 왼쪽
  const pair = (a: number, bPlus: Pt, bMinus: Pt): { out: Pt[]; back: Pt[] } => {
    const x0 = a + 0.62;
    return {
      out: [[a + 0.3, Y + 0.05, Z + 0.24], [x0 + 0.4, Y + 0.05, Z + 0.24], [x0 + 0.4, Y + 0.24, Z + 0.24], [bPlus[0] - 0.42, Y + 0.24, Z + 0.24], [bPlus[0] - 0.42, bPlus[1], Z + 0.24], bPlus],
      back: [bMinus, [bMinus[0] - 0.54, bMinus[1], Z + 0.36], [bMinus[0] - 0.54, Y + 0.12, Z + 0.36], [x0 + 0.52, Y + 0.12, Z + 0.36], [x0 + 0.52, Y + 0.05, Z + 0.36], [a + 0.3, Y + 0.05, Z + 0.36]]
    };
  };
  const day = pair(X1, [X2 - 0.12, Y + 0.05, Z + 0.24], [X2 - 0.12, Y + 0.05, Z + 0.36]);
  // 발광 다이오드: 왼쪽 긴 다리가 +, 오른쪽 짧은 다리가 −
  const night = pair(X3, [X4 - 0.3, Y + 0.05, Z + 0.24], [X4 + 0.1, Y + 0.05, Z + 0.36]);
  const run = (p: Pt[]): THREE.BufferGeometry[] => p.slice(1).map((q, i) => rodG(p[i]!, q, 0.018, 8));
  c.statics.add(new THREE.Mesh(mergeGeos([...run(day.out), ...run(night.out)]), M.plus), new THREE.Mesh(mergeGeos([...run(day.back), ...run(night.back)]), M.minus));
  // 전선 끝을 부품까지
  const cu: THREE.BufferGeometry[] = [];
  for (const [x, y, z, tx, ty, tz] of [
    [X1 + 0.3, Y + 0.05, Z + 0.24, X1 + 0.3, Y + 0.42, Z + 0.2],
    [X1 + 0.3, Y + 0.05, Z + 0.36, X1 + 0.45, Y + 0.36, Z + 0.3],
    [X2 - 0.12, Y + 0.05, Z + 0.24, X2 - 0.06, Y + 0.6, Z - 0.3],
    [X2 - 0.12, Y + 0.05, Z + 0.36, X2 + 0.06, Y + 0.6, Z - 0.3],
    [X3 + 0.3, Y + 0.05, Z + 0.24, X3 + 0.06, Y + 0.6, Z - 0.3],
    [X3 + 0.3, Y + 0.05, Z + 0.36, X3 - 0.06, Y + 0.6, Z - 0.3],
    [X4 - 0.3, Y + 0.05, Z + 0.24, X4 - 0.3, Y + 0.05, Z],
    [X4 + 0.1, Y + 0.05, Z + 0.36, X4 + 0.1, Y + 0.05, Z]
  ] as const) cu.push(rodG([x, y, z], [tx, ty, tz], 0.013, 8));
  c.statics.add(new THREE.Mesh(mergeGeos(cu), M.copper));

  const fan = new THREE.Mesh(propG(0.56, 4, 1, 1.5), c.P.get('lw:fanBlade', () => new THREE.MeshStandardMaterial({ color: 0x3fa7d6, roughness: 0.45 })));
  fan.position.set(X2, Y + 0.72, Z - 0.18 + 0.17 * 2.25);
  const prop = new THREE.Mesh(propG(0.56, 3, -1, 0.9), M.white);
  prop.position.set(X3, Y + 0.72, Z - 0.18 + 0.17 * 2.25);
  const led = new LampSet([[X4, Y + 0.72, Z]], ledHeadG(0.2), c.bright ? 0x9b5a55 : 0x7a3a36, 0xff2f1c);
  const sun = new LampSet([[X1, Y + 1.75, Z - 0.1]], new THREE.SphereGeometry(0.24, 26, 18), 0x8f97a3, 0xffc93a);
  // 점은 쓰는 부품 속(전동기 뒤 · 발광 다이오드의 긴 다리 → 머리 → 짧은 다리)을 지나 되돌아온다
  const dayIn: Pt[] = [[X2 - 0.06, Y + 0.6, Z - 0.3], [X2 + 0.06, Y + 0.6, Z - 0.3]];
  const nightIn: Pt[] = [[X4 - 0.3, Y + 0.05, Z], [X4 - 0.3, Y + 0.216, Z], [X4 - 0.1, Y + 0.324, Z], [X4 - 0.1, Y + 0.78, Z], [X4 + 0.1, Y + 0.78, Z], [X4 + 0.1, Y + 0.05, Z]];
  const dd = new FlowDots([...day.out, ...dayIn, ...day.back], 50, 0.042, M.elec);
  const nd = new FlowDots([...night.out, ...nightIn, ...night.back], 54, 0.042, M.elec);
  // 한 묶음에 담는다: 점들은 매 틀 스스로 보임을 켜므로, 뿌리에 바로 두면 ★ 전용 장면(isolate)에서도 그려진다
  const grp = new THREE.Group();
  grp.add(fan, prop, led.mesh, sun.mesh, dd.mesh, nd.mesh);
  c.kit.root.add(grp);
  const bag = new TagBag(0.13);
  const R = T.road;
  bag.add(R.title, [(X1 + X4) / 2, 6.12, Z], { color: HALL_COLOR });
  bag.add(R.solar, [X1, Y - 0.24, Z + 0.3], { color: A_COLOR });
  bag.add(R.fan, [X2, Y - 0.24, Z + 0.3], { color: A_COLOR });
  bag.add(R.wind, [X3, Y - 0.24, Z + 0.3], { color: D_COLOR });
  bag.add(R.led, [X4, Y - 0.24, Z + 0.3], { color: D_COLOR });
  bag.flush(c.kit.root, 'lab:roadTags');

  let u = 0;
  let wf = 0;
  let ww = 0;
  const mode = (): 0 | 1 | 2 => (u < 8 ? 1 : u > 9 && u < 17 ? 2 : 0);
  PROBES.list.push({ name: 'road-day', live: () => mode() === 1, dots: [dd] }, { name: 'road-night', live: () => mode() === 2, dots: [nd], lamps: () => led.lit(0) });
  return (dt) => {
    const d = Math.min(dt, 0.1);
    u = (u + d) % 18;
    const m = mode();
    dd.update(d, m === 1 ? 1.5 : 0);
    nd.update(d, m === 2 ? 1.5 : 0);
    led.set(0, m === 2 ? 1 : 0);
    sun.set(0, m === 1 ? 1 : 0);
    wf = ease(wf, m === 1 ? 11 : 0, d, 3);
    ww = ease(ww, m === 2 ? 9 : 0, d, 3);
    fan.rotation.z += wf * d;
    prop.rotation.z += ww * d;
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
        g.fillStyle = '#120b1e';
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
  put(T.ways, A_COLOR, -13.0, nz, 0.52);
  put(T.polar, B_COLOR, -0.6, sz, 0.36);
  put(T.five, C_COLOR, 16.0, nz, 0.26);
}

// ───────── 나가는 길(동쪽 벽, 문 남쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  c.kit.panel({ title: E.title, body: E.body, kicker: E.kicker, color: HALL_COLOR, pos: [W / 2 - OFF - 0.05, 5.0], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.56 });
}
