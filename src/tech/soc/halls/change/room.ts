// 기술과 사회의 관 방 꾸밈(주인): 서쪽에서 동쪽으로 시간이 흐르는 긴 전시실. 구역마다 벽·바닥·천장이 시대를 따라 바뀐다 —
// A 흙벽과 막돌·통나무 서까래, B 붉은 벽돌과 나무 들보, C 회벽과 나무 징두리·매단 전구, D 흰 판과 푸른 빛줄.
// 묶음 'cg:ceiling'(서까래·들보·전구·빛줄)은 위에서 내려다볼 때 숨긴다. 벽 그림(시대 풍경, 글 없음)은 한 장짜리 아틀라스로 그리기 호출 하나.
// 바닥: 한 장짜리 그림(구역 바닥 + 가운데 「시간의 길」 + 화살표), 길 위 글 한 장, 연도 띠 넷(공용 yearBand).
// 글판: 들어가는 글(통로 남쪽,들어서는 사람 쪽으로 비스듬히), 구역 입구 판 넷(남쪽), 나가는 길(동쪽 벽). 통로 z −2.4~2.4 와 문 정면에는 아무것도 두지 않는다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, canvasTex, tagSheet, rng, A_COLOR, B_COLOR, C_COLOR, D_COLOR, CG_COLOR, CG_2 } from './common';
import { TEXT as T, fill } from './data';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, type Zone, type ZoneKey } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { yearBand } from '../../../shared/yearBand';
import { isSocHallOpen } from '../../registry';

const ZONES: { key: ZoneKey; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];
/** 벽 겉이 바뀌는 x 범위(들어가는 곳은 A 와 같은 흙벽) */
const SKIN: Record<ZoneKey, [number, number]> = { A: [X_START, X_B], B: [X_B, X_C], C: [X_C, X_D], D: [X_D, X_END] };
/** 밝은 전시장의 연도 띠 글 색(구역 색을 짙게 — 흰 바닥 빛에 옅어지지 않게) */
const BAND_INK: Record<ZoneKey, number> = { A: 0x6a3a10, B: 0x7a2412, C: 0x7a5200, D: 0x123f86 };
/** 벽 겉판과 벽 사이 */
const OFF = 0.045;

export function buildRoom(c: Ctx): Zone {
  floor(c);
  walls(c);
  ceiling(c);
  zoneSigns(c);
  for (const z of ZONES) {
    const b = T.bands[z.key];
    c.kit.root.add(yearBand({ x: z.x0, length: D - 2, width: 1.0, year: b.year, text: b.text, color: c.bright ? BAND_INK[z.key] : z.color, bright: c.bright }));
  }
  props(c);
  panels(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 바닥 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(23);
  const rgb = (base: number[], v: number): string => `rgb(${base.map((k) => Math.round(Math.min(255, k * v))).join(',')})`;
  const tex = canvasTex(W * PX, D * PX, (g) => {
    const HH = D * PX;
    // A: 다진 흙 + 잔돌
    const [a0, a1] = [toX(X_START), toX(X_B)];
    g.fillStyle = b ? '#c9a57c' : '#5c4630';
    g.fillRect(a0, 0, a1 - a0, HH);
    for (let i = 0; i < 900; i++) {
      g.globalAlpha = 0.1 + r() * 0.12;
      g.fillStyle = r() > 0.5 ? '#7a5532' : b ? '#ecd2ac' : '#8a6a48';
      g.beginPath();
      g.ellipse(a0 + r() * (a1 - a0), r() * HH, 6 + r() * 26, 3 + r() * 11, r() * 3, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 420; i++) {
      const v = 0.8 + r() * 0.35;
      g.fillStyle = rgb(b ? [158, 146, 128] : [84, 78, 68], v);
      g.beginPath();
      g.ellipse(a0 + r() * (a1 - a0), r() * HH, 2 + r() * 5, 2 + r() * 3.5, r() * 3, 0, 7);
      g.fill();
    }
    // B: 나무 널빤지(동서로 길게)
    const [b0, b1] = [toX(X_B), toX(X_C)];
    const pw = 0.25 * PX;
    g.save();
    g.beginPath();
    g.rect(b0, 0, b1 - b0, HH);
    g.clip();
    for (let k = 0; k * pw < HH; k++) {
      let x = b0 - r() * 100;
      while (x < b1) {
        const len = (2 + r() * 2.4) * PX;
        g.fillStyle = rgb(b ? [186, 138, 94] : [88, 62, 42], 0.86 + r() * 0.2);
        g.fillRect(x, k * pw, len, pw);
        g.fillStyle = b ? 'rgba(60,35,15,.4)' : 'rgba(0,0,0,.5)';
        g.fillRect(x + len - 1, k * pw, 2, pw);
        x += len;
      }
      g.fillRect(b0, k * pw + pw - 1, b1 - b0, 1.5);
    }
    g.restore();
    // C: 두 색 타일
    const tl = 1.0 * PX;
    for (let x = toX(X_C), i = 0; x < toX(X_D); x += tl, i++) {
      for (let y = 0, j = 0; y < HH; y += tl, j++) {
        g.fillStyle = (i + j) % 2 ? (b ? '#e6dcc6' : '#5f584a') : b ? '#c2b08c' : '#474033';
        g.fillRect(x, y, tl, tl);
        g.strokeStyle = b ? 'rgba(90,75,45,.25)' : 'rgba(0,0,0,.35)';
        g.lineWidth = 1.5;
        g.strokeRect(x, y, tl, tl);
      }
    }
    // D: 매끈한 밝은 판 + 푸른 줄
    const [d0, d1] = [toX(X_D), toX(X_END)];
    g.fillStyle = b ? '#dfe6ee' : '#2c343e';
    g.fillRect(d0, 0, d1 - d0, HH);
    g.strokeStyle = b ? 'rgba(61,127,208,.35)' : 'rgba(110,170,240,.4)';
    g.lineWidth = 2;
    for (let x = d0; x < d1; x += 2 * PX) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, HH);
      g.stroke();
    }
    for (let y = 0; y < HH; y += 2 * PX) {
      g.beginPath();
      g.moveTo(d0, y);
      g.lineTo(d1, y);
      g.stroke();
    }
    // 전시대 줄 테두리(구역 색)
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 32;
      const x1 = toX(z.x1) - (z.key === 'D' ? 12 : 32);
      for (const [za, zb] of [
        [-10.2, -AISLE - 0.3],
        [AISLE + 0.3, 10.2]
      ] as const) {
        g.globalAlpha = b ? 0.75 : 0.6;
        g.strokeStyle = css(z.color);
        g.lineWidth = 5;
        roundRect(g, x0, toZ(za), x1 - x0, toZ(zb) - toZ(za), 26);
        g.stroke();
      }
    }
    // 가운데 「시간의 길」: 옅은 길 + 가장자리 줄
    const ax0 = toX(X_START + 0.6);
    const ax1 = toX(X_END - 0.6);
    g.globalAlpha = b ? 0.5 : 0.3;
    g.fillStyle = css(CG_2);
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = 0.9;
    g.fillStyle = css(CG_COLOR);
    for (const zz of [-AISLE, AISLE]) g.fillRect(ax0, toZ(zz) - 4, ax1 - ax0, 8);
    // 화살표(서 → 동)
    const ink = b ? '#1f6a5a' : '#8fe0cc';
    for (let x = X_A + 2.4; x < X_END - 2.4; x += 3.6) {
      if (ZONES.some((z) => x > z.x0 - 1.5 && x < z.x0 + (z.key === 'A' ? 3.8 : 2.4))) continue;
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.7 * PX;
      const w = 0.5 * PX;
      g.globalAlpha = 0.9;
      g.fillStyle = ink;
      g.beginPath();
      g.moveTo(cx - L / 2, cz - w * 0.2);
      g.lineTo(cx + L / 2 - w * 1.1, cz - w * 0.2);
      g.lineTo(cx + L / 2 - w * 1.1, cz - w * 0.55);
      g.lineTo(cx + L / 2, cz);
      g.lineTo(cx + L / 2 - w * 1.1, cz + w * 0.55);
      g.lineTo(cx + L / 2 - w * 1.1, cz + w * 0.2);
      g.lineTo(cx - L / 2, cz + w * 0.2);
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;
  });
  tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.005;
  m.receiveShadow = true;
  m.name = 'cg:floor';
  c.kit.root.add(m);
  // 길 위의 글(동쪽을 보며 걸을 때 바로 읽힘): 들어서는 곳의 「시간의 길」, 구역마다 「그래서 → 다음」
  const items: { text: string; x: number; len: number; h: number }[] = [{ text: T.timeRoad, x: -25.3, len: 8.6, h: 0.45 }, ...ZONES.map((z) => ({ text: T.arrowNext, x: z.x0 + 1.15, len: 2.6, h: 0.42 }))];
  const rowPx = 96;
  const cw = 2048;
  const tt = canvasTex(cw, 256, (g) => {
    items.slice(0, 2).forEach((it, i) => {
      g.fillStyle = b ? '#174f43' : '#c8f4e8';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      let fs = 68;
      g.font = `900 ${fs}px ${FONT}`;
      const maxW = Math.min(cw, (it.len / it.h) * rowPx) - 10;
      while (fs > 30 && g.measureText(it.text).width > maxW) g.font = `900 ${--fs}px ${FONT}`;
      const px = i === 0 ? cw / 2 : 400;
      const py = i * rowPx + rowPx / 2;
      if (!b) {
        // 어두운 전시장: 등불 아래 밝은 바닥에서도 읽히게 짙은 테두리
        g.strokeStyle = 'rgba(8,16,14,.9)';
        g.lineWidth = 12;
        g.lineJoin = 'round';
        g.strokeText(it.text, px, py);
      }
      g.fillText(it.text, px, py);
    });
  });
  const geos = items.map((it, i) => {
    const row = i === 0 ? 0 : 1;
    const wpx = Math.min(cw, (it.len / it.h) * rowPx);
    const mid = i === 0 ? cw / 2 : 400;
    const geo = new THREE.PlaneGeometry((it.h * wpx) / rowPx, it.h);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (mid - wpx / 2 + uv.getX(k) * wpx) / cw, 1 - (row * rowPx + (1 - uv.getY(k)) * rowPx) / 256);
    geo.rotateZ(-Math.PI / 2);
    geo.rotateX(-Math.PI / 2);
    geo.translate(it.x, 0.014, 0);
    return geo;
  });
  const tm = new THREE.Mesh(mergeGeometries(geos)!, new THREE.MeshBasicMaterial({ map: tt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false }));
  tm.name = 'cg:roadText';
  tm.userData.noAO = true;
  c.kit.root.add(tm);
  if (!c.bright) {
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.6);
  }
}

// ───────── 벽 ─────────

function repeatTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const t = canvasTex(w, h, draw);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function skinTex(key: ZoneKey, bright: boolean): THREE.CanvasTexture {
  const r = rng(31 + key.charCodeAt(0));
  const mul = bright ? 1 : 0.52;
  const col = (R: number, G: number, B: number, v = 1): string => `rgb(${[R, G, B].map((k) => Math.round(Math.min(255, k * v * mul))).join(',')})`;
  if (key === 'A')
    // 흙벽(짚이 섞인 결) + 아래 막돌 — 가로 4 m, 세로 벽 전체 7 m
    return repeatTex(512, 896, (g) => {
      g.fillStyle = col(205, 170, 126);
      g.fillRect(0, 0, 512, 896);
      for (let i = 0; i < 260; i++) {
        g.globalAlpha = 0.12;
        g.fillStyle = r() > 0.5 ? col(150, 112, 72) : col(236, 208, 166);
        g.beginPath();
        g.ellipse(r() * 512, r() * 896, 14 + r() * 46, 6 + r() * 20, r() * 3, 0, 7);
        g.fill();
      }
      g.globalAlpha = 0.35;
      g.lineWidth = 1.5;
      for (let i = 0; i < 260; i++) {
        g.strokeStyle = r() > 0.4 ? col(226, 196, 130) : col(140, 104, 66);
        const x = r() * 512;
        const y = r() * 896;
        const a = r() * 3.1;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * 18, y + Math.sin(a) * 18);
        g.stroke();
      }
      g.globalAlpha = 1;
      for (let row = 0; row < 4; row++) {
        const y = 896 - 34 - row * 36;
        for (let x = (row % 2) * -26; x < 512; x += 52) {
          g.fillStyle = col(150, 140, 124, 0.8 + r() * 0.35);
          roundRect(g, x + 2, y, 47, 32, 14);
          g.fill();
        }
      }
    });
  if (key === 'B')
    return repeatTex(512, 256, (g) => {
      g.fillStyle = col(204, 188, 168);
      g.fillRect(0, 0, 512, 256);
      for (let i = 0; i < 8; i++)
        for (let x = -128; x < 640; x += 128) {
          g.fillStyle = col(174, 90, 62, 0.86 + r() * 0.24);
          g.fillRect(x + (i % 2) * 64 + 2, i * 32 + 2, 124, 28);
        }
    });
  if (key === 'C')
    // 회벽(옅은 세로 줄) + 나무 징두리(아래 1.3 m) — 가로 2 m, 세로 7 m
    return repeatTex(256, 896, (g) => {
      g.fillStyle = col(240, 230, 208);
      g.fillRect(0, 0, 256, 896);
      g.fillStyle = col(230, 216, 186);
      for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 30, 730);
      g.fillStyle = col(122, 82, 48);
      g.fillRect(0, 726, 256, 170);
      g.fillStyle = col(96, 62, 34);
      g.fillRect(0, 720, 256, 12);
      for (let x = 0; x < 256; x += 128) {
        g.strokeStyle = col(84, 54, 30);
        g.lineWidth = 5;
        g.strokeRect(x + 14, 752, 100, 116);
      }
    });
  // D: 흰 판 이음매 + 푸른 빛줄 — 가로 4 m, 세로 7 m
  return repeatTex(512, 896, (g) => {
    g.fillStyle = col(236, 241, 246, bright ? 1 : 0.75);
    g.fillRect(0, 0, 512, 896);
    g.strokeStyle = col(188, 200, 212, bright ? 1 : 0.6);
    g.lineWidth = 3;
    for (let x = 0; x <= 512; x += 256)
      for (const [y, h] of [
        [0, 300],
        [300, 300],
        [600, 296]
      ] as const)
        g.strokeRect(x, y, 256, h);
    g.fillStyle = '#5aa0ee';
    g.fillRect(0, 296, 512, 8);
    g.fillRect(0, 596, 512, 5);
    g.fillRect(253, 604, 6, 292);
  });
}
const SKIN_UV: Record<ZoneKey, [number, number]> = { A: [4, H], B: [2, 1], C: [2, H], D: [4, H] };

/** 벽 그림(글 없는 시대 풍경) 넷 — 2 × 2 아틀라스, 한 칸 1024 × 384 */
function muralTex(): THREE.CanvasTexture {
  const w = 1024;
  const h = 384;
  return canvasTex(w * 2, h * 2, (g) => {
    const cell = (i: number, f: () => void): void => {
      g.save();
      g.translate((i % 2) * w, Math.floor(i / 2) * h);
      g.beginPath();
      g.rect(0, 0, w, h);
      g.clip();
      f();
      g.restore();
    };
    const sky = (a: string, bb: string): void => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, a);
      gr.addColorStop(1, bb);
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    };
    const hill = (y: number, amp: number, f: number, ph: number, color: string): void => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin((x / w) * f + ph) * amp);
      g.lineTo(w, h);
      g.fill();
    };
    // A 움집 마을과 밭
    cell(0, () => {
      sky('#f6d9a8', '#fbeccf');
      g.fillStyle = '#f2a65a';
      g.beginPath();
      g.arc(820, 110, 44, 0, 7);
      g.fill();
      hill(200, 34, 7, 0.4, '#c9a86a');
      hill(250, 22, 9, 2, '#a88a4a');
      hill(300, 8, 5, 1, '#8a9a48');
      g.strokeStyle = '#6f7f38';
      g.lineWidth = 5;
      for (let i = 0; i < 9; i++) {
        g.beginPath();
        g.moveTo(560 + i * 48, 306);
        g.lineTo(500 + i * 70, 384);
        g.stroke();
      }
      for (const [x, y, k] of [
        [130, 300, 1.1],
        [270, 290, 0.8],
        [400, 306, 1]
      ] as const) {
        g.fillStyle = '#8a6638';
        g.beginPath();
        g.moveTo(x - 74 * k, y + 14);
        g.lineTo(x, y - 86 * k);
        g.lineTo(x + 74 * k, y + 14);
        g.fill();
        g.fillStyle = '#3c2a18';
        g.beginPath();
        g.moveTo(x - 16 * k, y + 14);
        g.lineTo(x, y - 30 * k);
        g.lineTo(x + 16 * k, y + 14);
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,.55)';
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(x, y - 88 * k);
        g.bezierCurveTo(x + 24, y - 130 * k, x - 14, y - 160 * k, x + 20, y - 200 * k);
        g.stroke();
      }
    });
    // B 공장 거리와 기차
    cell(1, () => {
      sky('#d8c0a8', '#f0e0c8');
      hill(230, 14, 6, 0, '#b09a86');
      const r = rng(5);
      for (let i = 0; i < 9; i++) {
        const x = i * 118 - 20;
        const hh = 90 + r() * 60;
        g.fillStyle = i % 2 ? '#8a4a36' : '#a0583e';
        g.fillRect(x, 300 - hh, 104, hh);
        for (let k = 0; k < 3; k++) {
          g.beginPath();
          g.moveTo(x + k * 34.6, 300 - hh);
          g.lineTo(x + k * 34.6, 300 - hh - 24);
          g.lineTo(x + (k + 1) * 34.6, 300 - hh);
          g.fill();
        }
        g.fillStyle = '#f6d68a';
        for (let k = 0; k < 4; k++) g.fillRect(x + 12 + k * 23, 300 - hh + 26, 12, 20);
        if (i % 3 === 1) {
          g.fillStyle = '#6a3a2a';
          g.fillRect(x + 40, 300 - hh - 104, 20, 104);
          g.fillStyle = 'rgba(90,84,80,.35)';
          for (let k = 0; k < 5; k++) {
            g.beginPath();
            g.arc(x + 58 + k * 26, 300 - hh - 116 - k * 9, 14 + k * 5, 0, 7);
            g.fill();
          }
        }
      }
      g.fillStyle = '#5a4a3a';
      g.fillRect(0, 300, w, 84);
      g.fillStyle = '#c8bca8';
      g.fillRect(0, 346, w, 5);
      g.fillStyle = '#1e2422';
      g.fillRect(610, 298, 110, 34);
      g.fillRect(610, 272, 40, 52);
      g.fillRect(692, 268, 14, 32);
      for (let k = 0; k < 4; k++) g.fillRect(480 - k * 122, 302, 112, 30);
      g.beginPath();
      for (const x of [630, 664, 706, ...[0, 1, 2, 3].flatMap((k) => [500 - k * 122, 570 - k * 122])]) {
        g.moveTo(x + 13, 336);
        g.arc(x, 336, 13, 0, 7);
      }
      g.fill();
    });
    // C 전등이 켜진 저녁 거리와 전깃줄
    cell(2, () => {
      sky('#24324e', '#d98a4e');
      const r = rng(12);
      for (let i = 0; i < 13; i++) {
        const x = i * 82 - 10;
        const hh = 90 + r() * 110;
        g.fillStyle = i % 2 ? '#2e2a34' : '#3a3440';
        g.fillRect(x, 320 - hh, 76, hh);
        for (let a = 0; a < 3; a++)
          for (let q = 0; q < Math.floor(hh / 32); q++) {
            g.fillStyle = r() > 0.3 ? '#ffd880' : '#56505a';
            g.fillRect(x + 11 + a * 21, 330 - hh + q * 30, 12, 17);
          }
      }
      g.fillStyle = '#26222a';
      g.fillRect(0, 320, w, 64);
      g.strokeStyle = '#15131a';
      for (const x of [90, 370, 650, 930]) {
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(x, 384);
        g.lineTo(x, 70);
        g.moveTo(x - 44, 96);
        g.lineTo(x + 44, 96);
        g.stroke();
      }
      g.lineWidth = 3;
      for (const dx of [-38, 38])
        for (const x of [-190, 90, 370, 650, 930]) {
          g.beginPath();
          g.moveTo(x + dx, 92);
          g.quadraticCurveTo(x + dx + 140, 140, x + dx + 280, 92);
          g.stroke();
        }
    });
    // D 이어진 도시(점과 선)
    cell(3, () => {
      sky('#eaf3fc', '#bcd8f4');
      const r = rng(8);
      for (let i = 0; i < 16; i++) {
        const x = i * 66;
        const hh = 70 + r() * 150;
        g.fillStyle = i % 2 ? '#8fb4da' : '#7aa3cd';
        g.fillRect(x, 384 - hh, 54, hh);
        g.fillStyle = '#e4f1ff';
        for (let q = 0; q < hh / 26 - 1; q++) g.fillRect(x + 9, 394 - hh + q * 26, 36, 7);
      }
      const pts = Array.from({ length: 15 }, (_, i) => [40 + i * 68, 40 + r() * 130] as [number, number]);
      g.strokeStyle = '#2f6fc0';
      g.lineWidth = 4;
      pts.forEach((p, i) => {
        for (const j of [i + 1, i + 3]) {
          const q = pts[j];
          if (!q) continue;
          g.beginPath();
          g.moveTo(...p);
          g.lineTo(...q);
          g.stroke();
        }
      });
      pts.forEach((p, i) => {
        g.fillStyle = i % 4 ? '#2f6fc0' : '#f0a030';
        g.beginPath();
        g.arc(p[0], p[1], i % 4 ? 11 : 16, 0, 7);
        g.fill();
      });
    });
  });
}

function walls(c: Ctx): void {
  const S = c.statics;
  const plane = (len: number, ux: number, uy: number): THREE.PlaneGeometry => {
    const geo = new THREE.PlaneGeometry(len, H);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * len) / ux, (uv.getY(k) * H) / uy);
    return geo;
  };
  for (const key of ['A', 'B', 'C', 'D'] as const) {
    const [x0, x1] = SKIN[key];
    const [ux, uy] = SKIN_UV[key];
    const list: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const p = plane(x1 - x0, ux, uy);
      if (s > 0) p.rotateY(Math.PI);
      p.translate((x0 + x1) / 2, H / 2, s * (D / 2 - OFF));
      list.push(p);
    }
    if (key === 'A' || key === 'D') {
      const sx = key === 'A' ? -1 : 1;
      const len = D / 2 - 2.2;
      for (const s of [-1, 1]) {
        const p = plane(len, ux, uy);
        p.rotateY((-sx * Math.PI) / 2);
        p.translate(sx * (W / 2 - OFF), H / 2, s * (2.2 + len / 2));
        list.push(p);
      }
    }
    const m = new THREE.Mesh(mergeGeometries(list)!, new THREE.MeshStandardMaterial({ map: skinTex(key, c.bright), roughness: 0.95, metalness: 0 }));
    m.name = `cg:wall${key}`;
    c.kit.root.add(m);
  }
  const add = (mat: THREE.Material, size: [number, number, number], pos: [number, number, number]): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
    m.position.set(...pos);
    S.add(m);
  };
  const M = c.M;
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.16);
    // 구역 경계 기둥
    for (const [x, mat] of [
      [X_B, M.woodDark],
      [X_C, M.woodDark],
      [X_D, M.white]
    ] as const)
      add(mat, [0.4, H, 0.3], [x, H / 2, z]);
    // A 통나무 기둥
    for (const x of [-31.6, -27.4, -18.6]) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, H, 9), M.wood);
      l.position.set(x, H / 2, z);
      S.add(l);
    }
    // B 나무 기둥 + 가로대
    for (const x of [-8.6, 0.6]) add(M.woodDark, [0.28, H, 0.2], [x, H / 2, z]);
    add(M.woodDark, [X_C - X_B, 0.24, 0.18], [(X_B + X_C) / 2, 5.1, z]);
    // C 돌림띠, D 걸레받이
    add(M.woodLight, [X_D - X_C, 0.14, 0.14], [(X_C + X_D) / 2, 5.4, z]);
    add(M.steelDark, [X_END - X_D, 0.16, 0.08], [(X_D + X_END) / 2, 0.08, z + s * 0.1]);
  }
  // 벽 그림: 구역마다 북·남(넷째 구역 북쪽은 사슬 선반 자리라 뺀다)
  const geos: THREE.BufferGeometry[] = [];
  const MW = 6.2;
  const MH = (MW * 384) / 1024;
  const spots: [number, number, number][] = [
    [0, -23, -1],
    [0, -23, 1],
    [1, -4, -1],
    [1, -4, 1],
    [2, 12, -1],
    [2, 12, 1],
    [3, 25, 1]
  ];
  for (const [i, x, s] of spots) {
    const p = new THREE.PlaneGeometry(MW, MH);
    const uv = p.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % 2) + uv.getX(k)) / 2, (1 - Math.floor(i / 2) + uv.getY(k)) / 2);
    if (s > 0) p.rotateY(Math.PI);
    p.translate(x, 3.25, s * (D / 2 - 0.125));
    geos.push(p);
    add(i === 3 ? M.steelDark : M.woodDark, [MW + 0.24, MH + 0.24, 0.06], [x, 3.25, s * (D / 2 - 0.09)]);
  }
  const mm = new THREE.Mesh(mergeGeometries(geos)!, new THREE.MeshBasicMaterial({ map: muralTex(), color: new THREE.Color(1, 1, 1).multiplyScalar(c.bright ? 0.95 : 0.62), toneMapped: false }));
  mm.name = 'cg:murals';
  c.kit.root.add(mm);
  // 서쪽 벽: 관 이름·한 줄
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.1, 3.3, -5.4], yaw: Math.PI / 2, color: CG_COLOR },
      { text: T.line, pos: [-W / 2 + 0.1, 3.3, 6.6], yaw: Math.PI / 2, color: CG_COLOR }
    ],
    0.16
  );
  t.name = 'cg:entryTags';
  c.kit.root.add(t);
}

// ───────── 천장(위에서 볼 때 숨김) ─────────

function ceiling(c: Ctx): void {
  const g = new THREE.Group();
  g.name = 'cg:ceiling';
  c.kit.root.add(g);
  const M = c.M;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, rz = 0): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    g.add(m);
  };
  // A 통나무 서까래 + 짚 덮개
  add(new THREE.BoxGeometry(X_B - X_START, 0.1, D - 0.1), M.thatch, (X_B + X_START) / 2, H - 0.08, 0);
  for (let x = X_START + 1.2; x < X_B; x += 1.9) add(new THREE.CylinderGeometry(0.1, 0.12, D - 0.2, 8), M.wood, x, H - 0.28, 0, Math.PI / 2);
  for (const z of [-6.4, 0, 6.4]) add(new THREE.CylinderGeometry(0.14, 0.14, X_B - X_START, 9), M.woodDark, (X_B + X_START) / 2, H - 0.52, z, 0, Math.PI / 2);
  // B 네모 들보와 도리
  for (let x = X_B + 2; x < X_C; x += 3.2) add(new THREE.BoxGeometry(0.26, 0.4, D - 0.2), M.woodDark, x, H - 0.35, 0);
  for (const z of [-5.5, 0, 5.5]) add(new THREE.BoxGeometry(X_C - X_B, 0.2, 0.2), M.woodDark, (X_B + X_C) / 2, H - 0.62, z);
  // C 매단 전구(전선 + 갓 + 전구)
  for (let x = X_C + 1.5; x < X_D; x += 3) {
    for (const z of [-3.4, 3.4]) {
      add(new THREE.CylinderGeometry(0.01, 0.01, 1.6, 5), M.ironDark, x, H - 0.8, z);
      add(new THREE.ConeGeometry(0.3, 0.2, 18), M.brass, x, 5.42, z);
      add(new THREE.SphereGeometry(0.1, 12, 10), M.bulb, x, 5.28, z);
    }
  }
  // D 푸른 빛줄
  for (const z of [-7, -3.5, 3.5, 7]) {
    add(new THREE.BoxGeometry(X_END - X_D - 1, 0.1, 0.34), M.white, (X_D + X_END) / 2, H - 0.1, z);
    add(new THREE.BoxGeometry(X_END - X_D - 1.2, 0.03, 0.12), M.glowD, (X_D + X_END) / 2, H - 0.17, z);
  }
  mergeStatic(g);
  collapseStatics(g);
  if (!c.bright) {
    for (const [x, k, col] of [
      [-28, 34, 0xffc890],
      [-19, 60, 0xffc890],
      [-9, 85, 0xffd8a8],
      [1, 85, 0xffd8a8],
      [12, 140, 0xffe6b0],
      [25, 140, 0xdcebff]
    ] as const) {
      const p = new THREE.PointLight(col, k, 0, 1.4);
      p.position.set(x, 4.4, 0);
      c.kit.root.add(p);
    }
  }
}

// ───────── 구역 표지(천장에 매단 판, 앞뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#17211e';
      g.fillRect(0, y0, 1024, 256);
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 20, 256);
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.font = `800 52px ${FONT}`;
      g.fillStyle = '#f0c890';
      g.fillText(z.k, 64, y0 + 38);
      g.fillStyle = '#f8f4ea';
      let fs = 78;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 40 && g.measureText(z.t).width > 920) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const geos: THREE.BufferGeometry[] = [];
  const sy = 5.2;
  ZONES.forEach((z, i) => {
    const sx = z.x0 + 3.4;
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.0, 1.0);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.06, 4.06), c.M.frame);
    back.position.set(sx, sy, 0);
    c.statics.add(back);
    for (const dz of [-1.7, 1.7]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, H - sy - 0.55, 4), c.M.ironDark);
      w.position.set(sx, (H - 0.02 + sy + 0.53) / 2, dz);
      c.statics.add(w);
    }
  });
  const m = new THREE.Mesh(mergeGeometries(geos)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.name = 'cg:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 벽 앞 소품(이름표 없음, |z| > 10) ─────────

function props(c: Ctx): void {
  const M = c.M;
  const S = c.statics;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    S.add(m);
  };
  const lathe = (pts: number[][], k = 1, seg = 20): THREE.LatheGeometry => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a! * k, b! * k)), seg);
  const col = c.kit.collider;
  const r = rng(77);
  // A 북: 장작 더미
  {
    const [x, z] = [-17.0, -10.4];
    for (let row = 0; row < 4; row++) for (let i = 0; i < 6 - row; i++) add(new THREE.CylinderGeometry(0.11, 0.11, 0.8, 8), i % 2 ? M.wood : M.woodLight, x - 0.55 + i * 0.22 + row * 0.11, 0.11 + row * 0.19, z, Math.PI / 2);
    col.addBox(x, z, 0.75, 0.45);
  }
  // A 남: 토기 항아리 셋과 짚단
  {
    const prof = [
      [0.02, 0],
      [0.13, 0.05],
      [0.24, 0.3],
      [0.22, 0.48],
      [0.15, 0.58],
      [0.19, 0.64]
    ];
    const pot = c.P.get('cg:clay2', () => new THREE.MeshStandardMaterial({ color: 0xa8683e, roughness: 0.85, side: THREE.DoubleSide }));
    for (const [dx, k] of [
      [-0.5, 1.2],
      [0.1, 0.95],
      [0.62, 1.1]
    ] as const)
      add(lathe(prof, k), pot, -25.6 + dx, 0, 10.35);
    col.addBox(-25.5, 10.35, 0.95, 0.4);
    for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.1, 0.24, 0.9, 10), M.thatch, -16.9 + i * 0.5, 0.45, 10.4 - (i % 2) * 0.15, 0, 0, (r() - 0.5) * 0.12);
    col.addBox(-16.4, 10.35, 0.85, 0.4);
  }
  // A 북: 막돌 더미
  for (let i = 0; i < 9; i++) add(new THREE.DodecahedronGeometry(0.16 + r() * 0.12, 0), i % 2 ? M.stone : M.stoneDark, -29.6 + (i % 4) * 0.34 + r() * 0.1, 0.14 + Math.floor(i / 4) * 0.24, -10.35 + r() * 0.2, r() * 3, r() * 3);
  col.addBox(-29.1, -10.3, 0.85, 0.45);
  // B: 나무 상자와 통
  const crate = (x: number, z: number, s: number, y = s / 2, ry = 0): void => {
    add(new THREE.BoxGeometry(s, s, s), M.woodLight, x, y, z, 0, ry);
    for (const dy of [-s * 0.34, s * 0.34]) add(new THREE.BoxGeometry(s + 0.02, 0.07, s + 0.02), M.wood, x, y + dy, z, 0, ry);
  };
  crate(-12.4, -10.3, 0.7);
  crate(-11.6, -10.35, 0.6);
  crate(-12.0, -10.32, 0.5, 0.95, 0.2);
  col.addBox(-12.0, -10.3, 0.85, 0.45);
  const barrel = (x: number, z: number): void => {
    add(
      lathe(
        [
          [0, 0],
          [0.25, 0],
          [0.31, 0.42],
          [0.25, 0.84],
          [0, 0.84]
        ],
        1,
        18
      ),
      M.wood,
      x,
      0,
      z
    );
    for (const y of [0.16, 0.68]) add(new THREE.TorusGeometry(0.285, 0.018, 6, 24), M.iron, x, y, z, Math.PI / 2);
  };
  barrel(-10.6, 10.35);
  barrel(-9.9, 10.4);
  col.addBox(-10.25, 10.35, 0.75, 0.4);
  crate(4.2, 10.3, 0.7, 0.35, 0.12);
  col.addBox(4.2, 10.3, 0.45, 0.45);
  // C: 전봇대(북쪽 벽 앞)와 가로등(남쪽)
  {
    const [x, z] = [16.8, -10.3];
    add(new THREE.CylinderGeometry(0.1, 0.13, 5.0, 12), M.woodDark, x, 2.5, z);
    add(new THREE.BoxGeometry(1.5, 0.1, 0.1), M.woodDark, x, 4.6, z + 0.08);
    for (const dx of [-0.6, -0.25, 0.25, 0.6]) add(new THREE.CylinderGeometry(0.04, 0.055, 0.14, 10), M.white, x + dx, 4.72, z + 0.08);
    col.addCircle(x, z, 0.25);
    const [lx, lz] = [16.6, 10.35];
    add(new THREE.CylinderGeometry(0.05, 0.08, 3.0, 12), M.ironDark, lx, 1.5, lz);
    add(new THREE.CylinderGeometry(0.2, 0.24, 0.12, 14), M.ironDark, lx, 0.06, lz);
    add(new THREE.CylinderGeometry(0.2, 0.13, 0.36, 8), M.bulb, lx, 3.2, lz);
    add(new THREE.ConeGeometry(0.27, 0.2, 8), M.ironDark, lx, 3.48, lz);
    col.addCircle(lx, lz, 0.3);
  }
  // D: 셈틀 장(문짝에 푸른 빛줄) — 북쪽 서편, 남쪽 동편
  const rack = (x: number, z: number, f: number): void => {
    add(new THREE.BoxGeometry(0.7, 2.0, 0.6), M.steelDark, x, 1.0, z);
    for (let i = 0; i < 7; i++) add(new THREE.BoxGeometry(0.5, 0.025, 0.02), i % 3 === 1 ? M.glow : M.glowD, x, 0.35 + i * 0.24, z + f * 0.305);
  };
  for (const dx of [0, 0.78]) rack(19.6 + dx, -10.4, 1);
  col.addBox(20.0, -10.4, 0.8, 0.35);
  for (const dx of [0, 0.78]) rack(29.8 + dx, 10.4, -1);
  col.addBox(30.2, 10.4, 0.8, 0.35);
}

// ───────── 글판 ─────────

/** 받침 기둥 둘(판 뒤) — yaw = 판이 보는 방향 */
function stand(c: Ctx, x: number, z: number, yaw: number, w: number): void {
  const ax = Math.cos(yaw);
  const az = -Math.sin(yaw);
  const bx = -Math.sin(yaw) * 0.07;
  const bz = -Math.cos(yaw) * 0.07;
  for (const s of [-1, 1]) {
    const px = x + bx + (ax * s * w) / 2;
    const pz = z + bz + (az * s * w) / 2;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.7, 0.09), c.M.woodDark);
    post.position.set(px, 1.35, pz);
    post.rotation.y = yaw;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.6), c.M.iron);
    foot.position.set(px, 0.025, pz);
    foot.rotation.y = yaw;
    c.statics.add(post, foot);
  }
  for (let i = 0; i <= 4; i++) {
    const k = (i / 4 - 0.5) * w;
    c.kit.collider.addCircle(x + bx + ax * k, z + bz + az * k, 0.24);
  }
}

function panels(c: Ctx): void {
  // 들어가는 글: 통로 남쪽에서 들어서는 사람 쪽을 봄(사람은 x −27.7 에 서고 카메라는 그 뒤 −32 쯤)
  const [ix, iz] = [-23.4, 4.7];
  const yaw = -2.1;
  stand(c, ix, iz, yaw, 2.7);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: CG_COLOR, pos: [ix, iz], rotY: yaw, width: 2.6, y: 1.62, ratio: 0.98 });
  // 구역 입구 판(남쪽, 서쪽을 봄)
  for (const z of ZONES) {
    const g = T.gates[z.key];
    const x = z.x0 + 0.85;
    stand(c, x, 8.6, -Math.PI / 2, 2.7);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x, 8.6], rotY: -Math.PI / 2, width: 2.6, y: 1.6, ratio: z.key === 'D' ? 0.94 : 0.8 });
  }
  // 나가는 길(동쪽 벽, 문 남쪽)
  const open = isSocHallOpen('standard');
  const E = T.exit;
  c.kit.panel({ title: open ? E.title : E.titleLobby, body: fill(E.body, { 문: open ? E.go : E.goLobby }), kicker: E.kicker, color: 0x4a6fcc, pos: [W / 2 - 0.1, 4.8], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.84 });
}
