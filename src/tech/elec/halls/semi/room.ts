// 전자의 시대 관 방 꾸밈: 옅은 하늘빛 벽 + 아랫벽의 칩 무늬(검은 몸체와 금빛 다리), 세로로 긴 등(서쪽은 달아오른 주황, 동쪽은 흰빛 — 묶음 'semi:ceiling'),
// 매끈한 판 무늬 바닥과 짙은 청록 가운데 길(서쪽의 굵은 길 두 줄이 동쪽으로 갈수록 갈라져 가늘고 많아진다), 북쪽 벽 위의 「작아지고 많아지는」 그림 띠,
// 북쪽 벽 앞의 큰 모형 셋(진공관 → 트랜지스터 → 집적 회로), 남쪽의 정적 진열 둘(이극관·삼극관, 정류·발광 다이오드), 구역 표지·바닥 연도 띠·입구 패널 넷, 들어가는 글·관람 순서, 벽 패널 셋, 나가는 글.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, type TagItem, canvasTex, tagSheet, boxG, cylG, cylX, rodG, mergeGeos, wireG, A_COLOR, B_COLOR, C_COLOR, D_COLOR, SEMI_COLOR } from './common';
import { TEXT } from './data';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, DOOR_LOBBY_Z, DOOR_PREV_Z, YARD_X, YARD_FRONT, YARD_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { emissive } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { isElecHallOpen } from '../../registry';

const T = TEXT;
const HALF = D / 2;

const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

export function buildRoom(c: Ctx): Part {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  bands(c);
  walls(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  giants(c);
  return {};
}

function put(c: Ctx, geo: THREE.BufferGeometry, mat: THREE.Material): void {
  c.statics.add(new THREE.Mesh(geo, mat));
}

// ───────── 천장 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'semi:ceiling';
  c.kit.root.add(ceil);
  const rail: THREE.BufferGeometry[] = [];
  for (const z of [-8, -4, 4, 8]) rail.push(boxG(W - 0.4, 0.1, 0.1, 0, H - 0.12, z));
  ceil.add(new THREE.Mesh(mergeGeos(rail), c.M.steel));
  // 서쪽의 주황 등에서 동쪽의 흰 등으로
  const tone = [0xffb066, 0xffd9a8, 0xf2f6ff, 0xe2f0ff];
  const rim: THREE.BufferGeometry[] = [];
  tone.forEach((col, i) => {
    const lamp: THREE.BufferGeometry[] = [];
    const x0 = -W / 2 + 1 + i * ((W - 2) / 4);
    for (const z of [-4, 4])
      for (let k = 0; k < 2; k++) {
        const x = x0 + 2.7 + k * 5.5;
        rim.push(boxG(4.4, 0.08, 0.3, x, H - 0.3, z));
        lamp.push(new THREE.PlaneGeometry(4.3, 0.22).rotateX(Math.PI / 2).translate(x, H - 0.345, z));
      }
    ceil.add(new THREE.Mesh(mergeGeos(lamp), c.P.get(`semi:strip${i}`, () => emissive(col, 4))));
  });
  ceil.add(new THREE.Mesh(mergeGeos(rim), c.M.white));
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    for (const [x, k, col] of [
      [-20, 95, 0xffd2a4],
      [-12.5, 110, 0xffdcb8],
      [-4.5, 115, 0xeef4ff],
      [4, 115, 0xe6f2ff],
      [12, 115, 0xe6f2ff],
      [19.5, 105, 0xe6f2ff]
    ] as const) {
      const p = new THREE.PointLight(col, k, 0, 1.4);
      p.position.set(x, 5.4, 0);
      c.kit.root.add(p);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.5);
  }
}

// ───────── 구역 표지 ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#10303b';
      g.fillRect(0, y0, 1024, 256);
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0 + 234, 1024, 22);
      g.fillStyle = '#b8e2ee';
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'center';
      g.fillText(z.k, 512, y0 + 28);
      g.fillStyle = '#f6fbfd';
      g.font = `900 76px ${FONT}`;
      g.fillText(z.t, 512, y0 + 108);
    });
  });
  const geos: THREE.BufferGeometry[] = [];
  const sy = 4.7;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2;
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(3.8, 0.95);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    put(c, boxG(0.04, 1.02, 3.88, sx, sy, 0), c.M.pcbDark);
    for (const dz of [-1.6, 1.6]) put(c, cylG(0.012, 0.012, H - 0.16 - sy - 0.5, sx, sy + 0.5, dz, 4), c.M.steel);
  });
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.name = 'semi:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥: 매끈한 판 + 갈라지는 길 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const tint = canvasTex(W * PX, D * PX, (g) => {
    g.globalAlpha = b ? 0.75 : 0.5;
    g.fillStyle = b ? '#e9f1f5' : '#18242b';
    g.fillRect(0, 0, W * PX, D * PX);
    // 실리콘 판을 자른 듯한 네모 칸
    g.globalAlpha = b ? 0.55 : 0.4;
    g.strokeStyle = b ? '#bcd2dc' : '#2f4a56';
    g.lineWidth = 2;
    for (let x = 0; x < W; x += 2) for (let z = 0; z < D; z += 2) g.strokeRect(x * PX + 6, z * PX + 6, 2 * PX - 12, 2 * PX - 12);
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 28;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 28);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.11 : 0.1;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 14);
      g.fill();
      g.globalAlpha = b ? 0.65 : 0.55;
      g.strokeStyle = css(z.color);
      g.lineWidth = 5;
      roundRect(g, x0 + 10, 24, x1 - x0 - 20, D * PX - 48, 10);
      g.stroke();
    }
    const ax0 = toX(X_START + 1.2);
    const ax1 = toX(X_END - 1.2);
    g.globalAlpha = b ? 0.92 : 0.8;
    g.fillStyle = b ? '#2f7f94' : '#164552';
    roundRect(g, ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE), 18);
    g.fill();
    // 굵은 한 줄이 두 줄, 네 줄로 갈라져 가늘어진다(가운데 화살표 자리는 비운다)
    g.globalAlpha = b ? 0.9 : 0.65;
    g.lineJoin = 'round';
    g.strokeStyle = b ? '#f2cf86' : '#b98f45';
    const xs = [X_START + 1.8, X_A + 5, X_B + 5, X_C + 4, X_END - 1.8];
    for (const s of [-1, 1]) {
      let rows = [1.5];
      let gap = 0.34;
      for (let i = 0; i < 4; i++) {
        g.lineWidth = [16, 9, 5, 3][i]!;
        for (const z of rows) {
          g.beginPath();
          g.moveTo(toX(xs[i]!), toZ(s * z));
          g.lineTo(toX(xs[i + 1]!), toZ(s * z));
          g.stroke();
        }
        if (i === 3) break;
        const next: number[] = [];
        g.lineWidth = [9, 5, 3][i]!;
        for (const z of rows)
          for (const d of [-gap / 2, gap / 2]) {
            next.push(z + d);
            g.beginPath();
            g.moveTo(toX(xs[i + 1]!), toZ(s * z));
            g.lineTo(toX(xs[i + 1]! + 0.4), toZ(s * (z + d)));
            g.stroke();
          }
        xs[i + 1]! += 0.4;
        rows = next;
        gap /= 2;
      }
    }
    // 「다음 구역」 화살표
    g.globalAlpha = b ? 0.95 : 0.8;
    const ink = '#f2fafc';
    for (let x = X_A + 3; x < 21; x += 3.6) {
      if ([X_A + 2.2, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.7)) continue;
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = ink;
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
      if (ZONES.some((z) => z.key !== 'D' && x > z.x1 - 5.4 && x < z.x1)) {
        g.font = `800 ${Math.round(0.28 * PX)}px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - L / 2, cz + w * 0.8);
      }
    }
    // ★ 마당
    g.globalAlpha = b ? 0.24 : 0.16;
    g.fillStyle = css(C_COLOR);
    const yx = toX(YARD_X - YARD_W / 2);
    g.fillRect(yx, toZ(-11.8), YARD_W * PX, toZ(YARD_FRONT) - toZ(-11.8));
    g.globalAlpha = b ? 0.9 : 0.7;
    g.strokeStyle = css(C_COLOR);
    g.lineWidth = 7;
    g.strokeRect(yx, toZ(-11.8), YARD_W * PX, toZ(YARD_FRONT) - toZ(-11.8));
    g.globalAlpha = 1;
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  m.renderOrder = 1;
  m.name = 'semi:floorTint';
  c.kit.root.add(m);
}

// ───────── 바닥 연도 띠 넷(한 판) ─────────

function wrap(g: CanvasRenderingContext2D, text: string, w: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const word of text.split(' ')) {
    const t = cur ? `${cur} ${word}` : word;
    if (g.measureText(t).width > w && cur) {
      out.push(cur);
      cur = word;
    } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}

function bands(c: Ctx): void {
  const L = 4.2;
  const Wd = 1.45;
  const cw = 2048;
  const ch = Math.round((cw * Wd) / L);
  const n = ZONES.length;
  const tex = canvasTex(cw, ch * n, (g) => {
    ZONES.forEach((z, i) => {
      const y0 = i * ch;
      g.fillStyle = c.bright ? 'rgba(247,252,254,0.96)' : 'rgba(12,24,30,0.94)';
      g.fillRect(0, y0 + 2, cw, ch - 4);
      g.fillStyle = css(z.color);
      g.fillRect(0, y0 + 2, cw, 18);
      g.fillRect(0, y0 + ch - 20, cw, 18);
      roundRect(g, 50, y0 + ch / 2 - 130, 540, 260, 40);
      g.fill();
      g.fillStyle = '#ffffff';
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      g.font = `900 140px ${FONT}`;
      g.fillText(T.bands[z.key].no, 320, y0 + ch / 2 + 6);
      const x = 650;
      let fs = 112;
      let lines: string[] = [];
      for (; fs > 30; fs -= 2) {
        g.font = `800 ${fs}px ${FONT}`;
        lines = wrap(g, T.bands[z.key].text, cw - x - 60);
        if (lines.length * fs * 1.32 < ch - 100) break;
      }
      g.textAlign = 'left';
      g.fillStyle = c.bright ? '#16323c' : '#eaf6fa';
      lines.forEach((l, j) => g.fillText(l, x, y0 + ch / 2 + (j - (lines.length - 1) / 2) * fs * 1.3 + 4));
    });
  });
  const geos = ZONES.map((z, i) => {
    const geo = new THREE.PlaneGeometry(L, Wd);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
    geo.rotateZ(-Math.PI / 2);
    geo.rotateX(-Math.PI / 2);
    return geo.translate(z.key === 'A' ? z.x0 + 2.2 : z.x0, 0.014, 0);
  });
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  m.renderOrder = 2;
  m.name = 'semi:bands';
  c.kit.root.add(m);
}

// ───────── 벽: 하늘빛 윗벽 + 칩 무늬 아랫벽 + 그림 띠 ─────────

function walls(c: Ctx): void {
  const WH = 1.2;
  const k = c.bright ? 1 : 0.55;
  const tone = (r: number, g: number, b: number): string => `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;
  const chips = canvasTex(512, 384, (g) => {
    g.fillStyle = tone(58, 116, 132);
    g.fillRect(0, 0, 512, 384);
    g.strokeStyle = tone(104, 164, 178);
    g.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.moveTo(i * 64 + 20, 0);
      g.lineTo(i * 64 + 20, 384);
      g.stroke();
    }
    const chip = (x: number, y: number, w: number, h: number): void => {
      g.fillStyle = tone(222, 184, 92);
      for (let i = 0; i < w / 24; i++) {
        g.fillRect(x + 8 + i * 24, y - 14, 10, 14);
        g.fillRect(x + 8 + i * 24, y + h, 10, 14);
      }
      g.fillStyle = tone(30, 40, 46);
      roundRect(g, x, y, w, h, 8);
      g.fill();
      g.fillStyle = tone(120, 140, 150);
      g.beginPath();
      g.arc(x + 16, y + h / 2, 6, 0, 7);
      g.fill();
    };
    chip(30, 50, 192, 84);
    chip(286, 50, 192, 84);
    chip(-98, 240, 192, 84);
    chip(158, 240, 192, 84);
    chip(414, 240, 192, 84);
  });
  chips.wrapS = THREE.RepeatWrapping;
  const gs: THREE.BufferGeometry[] = [];
  const rail: THREE.BufferGeometry[] = [];
  const base: THREE.BufferGeometry[] = [];
  const sky: THREE.BufferGeometry[] = [];
  const add = (len: number, rot: number, x: number, z: number): void => {
    const geo = new THREE.PlaneGeometry(len, WH);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * len) / 1.6);
    gs.push(geo.rotateY(rot).translate(x, WH / 2, z));
    const across = Math.abs(Math.sin(rot)) > 0.5;
    rail.push(boxG(across ? 0.12 : len, 0.05, across ? len : 0.12, x, WH + 0.025, z));
    base.push(boxG(across ? 0.1 : len, 0.12, across ? len : 0.1, x, 0.06, z));
  };
  const up = (len: number, y0: number, rot: number, x: number, z: number): void => {
    sky.push(new THREE.PlaneGeometry(len, H - 0.05 - y0).rotateY(rot).translate(x, (H - 0.05 + y0) / 2, z));
  };
  for (const s of [-1, 1]) {
    add(W - 0.1, s > 0 ? Math.PI : 0, 0, s * (HALF - 0.05));
    up(W - 0.1, WH, s > 0 ? Math.PI : 0, 0, s * (HALF - 0.045));
  }
  const side = (sx: number, z0: number, z1: number): void => {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    add(z1 - z0, rot, sx * (W / 2 - 0.05), (z0 + z1) / 2);
    up(z1 - z0, WH, rot, sx * (W / 2 - 0.045), (z0 + z1) / 2);
  };
  const G = 2.2;
  side(-1, -HALF + 0.05, DOOR_LOBBY_Z - G);
  side(-1, DOOR_LOBBY_Z + G, DOOR_PREV_Z - G);
  side(-1, DOOR_PREV_Z + G, HALF - 0.05);
  side(1, -HALF + 0.05, -G);
  side(1, G, HALF - 0.05);
  for (const [sx, z] of [
    [-1, DOOR_LOBBY_Z],
    [-1, DOOR_PREV_Z],
    [1, 0]
  ] as const)
    up(G * 2, 4.0, sx < 0 ? Math.PI / 2 : -Math.PI / 2, sx * (W / 2 - 0.045), z);
  put(c, mergeGeos(sky), c.P.get('semi:sky', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xd7e6ee : 0x43565f, roughness: 0.95 })));
  put(c, mergeGeos(gs), c.P.get('semi:chips', () => new THREE.MeshStandardMaterial({ map: chips, roughness: 0.6 })));
  put(c, mergeGeos(rail), c.M.brass);
  put(c, mergeGeos(base), c.M.pcbDark);
  mural(c);
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.12, 3.6, -8.7], yaw: Math.PI / 2, color: SEMI_COLOR },
      { text: T.line, pos: [-W / 2 + 0.12, 3.6, 8.7], yaw: Math.PI / 2, color: SEMI_COLOR }
    ],
    0.13
  );
  t.name = 'semi:entryTags';
  c.kit.root.add(t);
}

/** 북쪽 벽 위의 그림 띠: 칸마다 네모가 작아지고 많아진다(개수를 뜻하지 않는 꾸밈 그림) */
function mural(c: Ctx): void {
  const w = 40;
  const h = 1.15;
  const n = 7;
  const cw = 4096;
  const ch = Math.round((cw * h) / w);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h).translate(0, 5.35, -HALF + 0.07),
    new THREE.MeshBasicMaterial({
      toneMapped: false,
      map: canvasTex(cw, ch, (g) => {
        g.fillStyle = c.bright ? '#1f5f70' : '#123842';
        g.fillRect(0, 0, cw, ch);
        const cell = cw / n;
        for (let i = 0; i < n; i++) {
          const rows = i < 2 ? 1 : i < 4 ? 2 : i < 5 ? 4 : i < 6 ? 7 : 11;
          const cols = i === 0 ? 1 : i === 1 ? 2 : i === 2 ? 5 : i === 3 ? 8 : i === 4 ? 17 : i === 5 ? 30 : 48;
          const x0 = i * cell + 22;
          const iw = cell - 44;
          const sx = iw / cols;
          const sy = (ch - 20) / rows;
          const s = Math.min(sx, sy) * 0.72;
          // 주황(뜨거운 전극) → 청록 → 흰빛
          const t = i / (n - 1);
          g.fillStyle = `rgb(${Math.round(245 - 80 * t)},${Math.round(160 + 75 * t)},${Math.round(80 + 165 * t)})`;
          for (let r = 0; r < rows; r++)
            for (let q = 0; q < cols; q++) {
              const px = x0 + (q + 0.5) * sx - s / 2;
              const py = 10 + (r + 0.5) * sy - s / 2;
              if (i < 2) {
                g.beginPath();
                g.arc(px + s / 2, py + s / 2, s / 2, 0, 7);
                g.fill();
              } else g.fillRect(px, py, s, s);
            }
        }
      })
    })
  );
  m.name = 'semi:mural';
  c.kit.root.add(m);
  put(c, mergeGeos([boxG(w + 0.1, 0.05, 0.06, 0, 5.35 + h / 2 + 0.02, -HALF + 0.07), boxG(w + 0.1, 0.05, 0.06, 0, 5.35 - h / 2 - 0.02, -HALF + 0.07)]), c.M.brass);
}

// ───────── 큰 모형 셋 ─────────

function giants(c: Ctx): void {
  const M = c.M;
  const G = T.giants;
  const bag: TagItem[] = [];
  const z = -10.5;
  const base = (x: number, w: number, d: number): void => {
    put(c, boxG(w, 0.24, d, x, 0.12, z), M.pcb);
    put(c, boxG(w + 0.06, 0.05, d + 0.06, x, 0.025, z), M.pcbDark);
    c.kit.collider.addBox(x, z, w / 2 + 0.1, d / 2 + 0.1);
  };
  const tag = (name: string, x: number, y: number): void => {
    bag.push({ text: `${name} — ${G.note}`, pos: [x, y, z + 0.1], color: SEMI_COLOR });
  };
  // 진공관: 유리관 속 필라멘트·격자·판
  {
    const x = -9.4;
    base(x, 1.9, 1.5);
    put(c, mergeGeos([cylG(0.62, 0.66, 0.5, x, 0.24, z, 36), cylG(0.66, 0.66, 0.06, x, 0.72, z, 36)]), M.black);
    const env = new THREE.Mesh(mergeGeos([new THREE.CylinderGeometry(0.6, 0.6, 1.5, 36, 1, true).translate(x, 1.52, z), new THREE.SphereGeometry(0.6, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, 2.27, z)]), M.glass);
    env.renderOrder = 2;
    c.kit.root.add(env);
    put(c, mergeGeos([boxG(0.04, 1.1, 0.6, x + 0.32, 1.6, z), rodG([x + 0.32, 0.74, z], [x + 0.32, 1.06, z], 0.03)]), M.steel);
    const bars: THREE.BufferGeometry[] = [-0.24, 0.24].map((d) => rodG([x + 0.02, 0.74, z + d], [x + 0.02, 2.12, z + d], 0.018));
    for (let i = 0; i < 9; i++) bars.push(rodG([x + 0.02, 1.08 + i * 0.13, z - 0.24], [x + 0.02, 1.08 + i * 0.13, z + 0.24], 0.01, 6));
    put(c, mergeGeos(bars), M.lead);
    const fil: [number, number, number][] = [[x - 0.3, 0.74, z - 0.16]];
    for (let i = 0; i <= 8; i++) fil.push([x - 0.3, 1.06 + i * 0.13, z + (i % 2 ? 0.14 : -0.14)]);
    fil.push([x - 0.3, 2.1, z + 0.18], [x - 0.3, 0.74, z + 0.18]);
    put(c, wireG(fil, 0.016), c.P.get('semi:hot', () => emissive(0xff8a30, c.bright ? 2.2 : 3)));
    tag(G.tube, x, 3.12);
  }
  // 트랜지스터: 앞이 납작한 검은 몸통과 다리 셋
  {
    const x = -0.3;
    base(x, 1.5, 1.1);
    put(c, mergeGeos([new THREE.CylinderGeometry(0.42, 0.42, 0.86, 30, 1, false, Math.PI / 2, Math.PI).translate(x, 1.4, z), boxG(0.84, 0.86, 0.2, x, 1.4, z + 0.1)]), M.black);
    put(c, mergeGeos([-0.26, 0, 0.26].map((d) => boxG(0.07, 0.76, 0.05, x + d, 0.6, z + 0.05))), M.lead);
    tag(G.tr, x, 2.12);
  }
  // 집적 회로: 검은 몸체와 다리 여럿(가장 낮고 작다)
  {
    const x = 10.2;
    base(x, 1.5, 1.0);
    put(c, boxG(1.16, 0.2, 0.46, x, 0.56, z), M.black);
    put(c, new THREE.CylinderGeometry(0.04, 0.04, 0.01, 16).translate(x - 0.48, 0.665, z), M.grey);
    put(c, mergeGeos([-1, 1].flatMap((d) => [0, 1, 2, 3, 4, 5, 6].flatMap((i) => [boxG(0.07, 0.03, 0.12, x - 0.48 + i * 0.16, 0.55, z + d * 0.28), boxG(0.07, 0.33, 0.03, x - 0.48 + i * 0.16, 0.4, z + d * 0.335)]))), M.gold);
    tag(G.ic, x, 1.05);
  }
  // 남쪽의 정적 진열 둘(첫째 구역 = 이극관과 삼극관, 셋째 구역 = 정류 다이오드와 발광 다이오드). 북쪽 통로를 본다
  {
    const sz = 6.8;
    const PH = 0.55;
    const isle = (x: number): void => {
      put(c, boxG(3.4, PH - 0.1, 1.3, x, 0.08 + (PH - 0.1) / 2, sz), M.plinth);
      put(c, boxG(3.3, 0.08, 1.2, x, 0.04, sz), M.foot);
      put(c, boxG(3.44, 0.03, 1.34, x, PH - 0.015, sz), M.plinthTop);
      put(c, boxG(3.1, 0.02, 1.0, x, PH + 0.01, sz), M.pcb);
      c.kit.collider.addBox(x, sz, 1.8, 0.75);
    };
    const name = (text: string, x: number): void => {
      bag.push({ text, pos: [x, 0.3, sz - 0.665], yaw: Math.PI, color: SEMI_COLOR, h: 0.085 });
    };
    const y0 = PH + 0.02;
    // 유리관 속: 북쪽에서 보아 왼쪽(+x)에 필라멘트, 오른쪽(−x)에 판
    const ax = -13.4;
    isle(ax);
    const envs: THREE.BufferGeometry[] = [];
    const hot: THREE.BufferGeometry[] = [];
    const lead: THREE.BufferGeometry[] = [];
    [ax + 0.8, ax - 0.8].forEach((x, k) => {
      put(c, mergeGeos([cylG(0.36, 0.39, 0.2, x, y0, sz, 32), cylG(0.38, 0.38, 0.03, x, y0 + 0.19, sz, 32)]), M.black);
      const b = y0 + 0.22;
      envs.push(new THREE.CylinderGeometry(0.34, 0.34, 0.66, 32, 1, true).translate(x, b + 0.33, sz), new THREE.SphereGeometry(0.34, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, b + 0.66, sz));
      const fx = x + 0.17;
      const fil: [number, number, number][] = [[fx, b, sz - 0.1]];
      for (let i = 0; i <= 8; i++) fil.push([fx, b + 0.12 + i * 0.065, sz + (i % 2 ? 0.08 : -0.08)]);
      fil.push([fx, b + 0.68, sz + 0.11], [fx, b, sz + 0.11]);
      hot.push(wireG(fil, 0.009));
      put(c, mergeGeos([boxG(0.022, 0.58, 0.32, x - 0.18, b + 0.41, sz), rodG([x - 0.18, b, sz], [x - 0.18, b + 0.13, sz], 0.016)]), M.steel);
      if (!k) return;
      for (const d of [-0.13, 0.13]) lead.push(rodG([x, b, sz + d], [x, b + 0.7, sz + d], 0.01));
      for (let i = 0; i < 9; i++) lead.push(rodG([x, b + 0.12 + i * 0.068, sz - 0.13], [x, b + 0.12 + i * 0.068, sz + 0.13], 0.006, 6));
    });
    put(c, mergeGeos(lead), M.lead);
    put(c, mergeGeos(hot), c.P.get('semi:hot', () => emissive(0xff8a30, c.bright ? 2.2 : 3)));
    const env = new THREE.Mesh(mergeGeos(envs), M.glass);
    env.renderOrder = 2;
    c.kit.root.add(env);
    name(G.tube2, ax + 0.8);
    name(G.tube3, ax - 0.8);

    const cx = 4.9;
    isle(cx);
    // 정류 다이오드(흰 띠 = 북쪽에서 보아 오른쪽, −x)
    const dx = cx + 0.8;
    const dy = y0 + 0.42;
    put(c, cylX(0.2, 0.66, dx, dy, sz, 32), M.black);
    put(c, cylX(0.203, 0.1, dx - 0.21, dy, sz, 32), M.white);
    put(c, mergeGeos([-1, 1].map((d) => wireG([[dx + d * 0.32, dy, sz], [dx + d * 0.6, dy, sz], [dx + d * 0.6, y0, sz]], 0.022))), M.lead);
    // 발광 다이오드(긴 다리 + 는 북쪽에서 보아 왼쪽, +x)
    const lx = cx - 0.8;
    const ly = y0 + 0.62;
    const lens = c.P.get('semi:giantLens', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xd8523f : 0x9a3a2c, roughness: 0.25 }));
    put(c, mergeGeos([cylG(0.2, 0.2, 0.26, lx, ly, sz, 32), new THREE.SphereGeometry(0.2, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2).translate(lx, ly + 0.26, sz), cylG(0.235, 0.235, 0.05, lx, ly - 0.02, sz, 32)]), lens);
    put(c, mergeGeos([wireG([[lx + 0.09, ly, sz], [lx + 0.09, y0 + 0.02, sz]], 0.02), wireG([[lx - 0.09, ly, sz], [lx - 0.09, y0 + 0.2, sz]], 0.02)]), M.lead);
    name(G.rect, dx);
    name(G.led, lx);
    for (const x of [ax, cx]) bag.push({ text: G.note, pos: [x, 0.3 - 0.13, sz - 0.665], yaw: Math.PI, color: SEMI_COLOR, h: 0.06 });
  }
  bag.push({ text: G.road, pos: [-9.2, 4.5, -HALF + 0.1], color: A_COLOR });
  const tags = tagSheet(bag, 0.16);
  tags.name = 'semi:giantTags';
  c.kit.root.add(tags);
}

// ───────── 세운 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    put(c, boxG(0.08, 2.7, 0.08, x, 1.35, z + (s * w) / 2), c.M.steel);
    put(c, boxG(0.6, 0.08, 0.16, x, 0.04, z + (s * w) / 2), c.M.pcbDark);
  }
  c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
}

function gates(c: Ctx): void {
  const gz = 9.9;
  for (const z of ZONES) {
    const x = z.x0 + 1.0;
    const g = T.gates[z.key];
    stand(c, x, gz, 2.8);
    for (const s of [-1, 1]) c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x + s * 0.06, gz], rotY: (s * Math.PI) / 2, width: 2.7, y: 1.6, ratio: 0.72 });
  }
}

function entrance(c: Ctx): void {
  const x = -19.0;
  // 앞 관의 문(z 3.2)으로 들어선 사람의 바로 앞을 막지 않게 남쪽으로 비켜 세운다
  const iz = 6.1;
  stand(c, x, iz, 2.7);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: SEMI_COLOR, pos: [x - 0.07, iz], rotY: -Math.PI / 2, width: 2.6, y: 1.62, ratio: 0.72 });
  stand(c, x, -5.0, 2.7);
  c.kit.panel({
    title: T.walk,
    color: SEMI_COLOR,
    pos: [x - 0.07, -5.0],
    rotY: -Math.PI / 2,
    width: 2.6,
    y: 1.62,
    ratio: 0.62,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const w = gw / 4;
      ZONES.forEach((zz, i) => {
        g.fillStyle = css(zz.color);
        roundRect(g, gx + i * w + 5, gy + 10, w - 10, gh - 20, 14);
        g.fill();
        g.fillStyle = '#ffffff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `800 27px ${FONT}`;
        const lines = wrap(g, T.zones[i]!.t, w - 26);
        lines.forEach((l, j) => g.fillText(l, gx + (i + 0.5) * w, gy + gh / 2 - 20 + (j - (lines.length - 1) / 2) * 34));
        g.font = `700 17px ${FONT}`;
        g.fillText(T.zones[i]!.k, gx + (i + 0.5) * w, gy + gh / 2 + 62);
      });
    }
  });
}

function exitPanel(c: Ctx): void {
  const open = isElecHallOpen('parts');
  c.kit.panel({
    title: open ? T.exit.title : T.exit.titleLobby,
    kicker: T.exit.kicker,
    body: open ? T.exit.body : T.exit.bodyLobby,
    color: SEMI_COLOR,
    pos: [W / 2 - 0.16, 5.2],
    rotY: -Math.PI / 2,
    width: 2.9,
    y: 2.4,
    ratio: 0.72
  });
}

// ───────── 벽 패널 ─────────

function rowsDraw(rows: [string, string][], color: number, split = 0.42) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(74, gh / rows.length);
    rows.forEach(([a, b], i) => {
      const y = gy + i * rh;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.1)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      const text = (s: string, x: number, w: number, f0: number, weight: number, fillStyle: string): void => {
        let fs = f0;
        g.font = `${weight} ${fs}px ${FONT}`;
        while (fs > 15 && g.measureText(s).width > w) g.font = `${weight} ${--fs}px ${FONT}`;
        g.fillStyle = fillStyle;
        g.fillText(s, x, y + rh / 2);
      };
      text(a, gx + 18, gw * split - 26, 27, 900, color === C_COLOR ? '#9fc0ff' : css(color));
      text(b, gx + gw * split, gw * (1 - split) - 14, 28, 700, '#f6fbfd');
    });
  };
}

/** 합친 벽 판 앞면을 빛을 받지 않는 재질로(어두울 때 가까운 등불이 글을 가리지 않게). mergeKitPanels 뒤에 부른다 */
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
  const sz = HALF - 0.16;
  const add = (p: { kicker: string; title: string; rows: [string, string][] }, x: number, color: number, width: number, ratio: number, split: number): void => {
    c.kit.panel({ title: p.title, kicker: p.kicker, color, pos: [x, sz], rotY: Math.PI, width, y: 2.6, ratio, drawAt: 'bottom', draw: rowsDraw(p.rows, color, split) });
  };
  add(T.years, -13.4, A_COLOR, 3.6, 0.74, 0.28);
  add(T.many, 4.9, D_COLOR, 3.6, 0.6, 0.24);
  add(T.rules, 15.1, SEMI_COLOR, 3.4, 0.6, 0.36);
}
