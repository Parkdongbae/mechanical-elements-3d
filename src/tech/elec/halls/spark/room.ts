// 전기를 다루기까지의 관 방 꾸밈: 따뜻한 회벽 + 나무 판 두른 아랫벽, 벽 위쪽의 구리 선(사기 애자), 천장 나무 보와 매단 등(묶음 'spark:ceiling'),
// 나무 마루 바닥 + 구역 색 구획, 바닥의 닫힌 구리 길(큰 전지 → 북쪽 줄 → 동쪽 전등 → 남쪽 줄 → 전지, 빛 알갱이가 한 바퀴 돈다), 바닥 연도 띠 넷,
// 구역 표지, 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 패널 셋(닫힌 회로 약속·세 낱말·기둥 발명품), 나가는 글.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type P3, Flow, canvasTex, tagSheet, boxG, cylG, mergeGeos, rng, wireG, zigzag, A_COLOR, B_COLOR, C_COLOR, D_COLOR, SPARK_COLOR, SPARK_2, COPPER } from './common';
import { TEXT, fill } from './data';
import { type Zone, ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, YARD_X, YARD_FRONT, YARD_W, BATTERY_AT, LAMP_AT, loopPath } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { emissive } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { isElecHallOpen } from '../../registry';

const T = TEXT;
const HALF = D / 2;
const POSTS = [-23, -16.5, -7.4, -1.8, 9.4, 16.2, 24.6];

const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  bands(c);
  walls(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  const tick = loop(c);
  return { stations: 0, update: tick, dispose() {} };
}

function put(c: Ctx, geo: THREE.BufferGeometry, mat: THREE.Material): void {
  c.statics.add(new THREE.Mesh(geo, mat));
}

// ───────── 천장 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'spark:ceiling';
  c.kit.root.add(ceil);
  const beams: THREE.BufferGeometry[] = [];
  for (let x = -24; x <= 24; x += 6) beams.push(boxG(0.26, 0.34, D - 0.2, x, H - 0.2, 0));
  for (const z of [-6, 0, 6]) beams.push(boxG(W - 0.2, 0.22, 0.2, 0, H - 0.46, z));
  ceil.add(new THREE.Mesh(mergeGeos(beams), c.M.woodDark));
  const cord: THREE.BufferGeometry[] = [];
  const shade: THREE.BufferGeometry[] = [];
  const bulb: THREE.BufferGeometry[] = [];
  for (let x = -21; x <= 21; x += 7)
    for (const z of [-4.2, 4.2]) {
      cord.push(cylG(0.012, 0.012, 1.0, x, H - 1.45, z, 5));
      shade.push(cylG(0.06, 0.34, 0.22, x, H - 1.66, z, 18));
      bulb.push(new THREE.SphereGeometry(0.1, 12, 8).translate(x, H - 1.7, z));
    }
  ceil.add(new THREE.Mesh(mergeGeos(cord), c.M.black), new THREE.Mesh(mergeGeos(shade), c.M.brass), new THREE.Mesh(mergeGeos(bulb), c.M.lens));
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    for (const [x, k] of [
      [-23, 95],
      [-15, 110],
      [-6, 115],
      [3, 115],
      [12, 115],
      [21, 110]
    ] as const) {
      const p = new THREE.PointLight(0xffe6c2, k, 0, 1.4);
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
      g.fillStyle = '#211a12';
      g.fillRect(0, y0, 1024, 256);
      g.fillStyle = css(ZONES[i]!.color);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#fbf4e6';
      g.font = `900 74px ${FONT}`;
      g.fillText(z.t, 64, y0 + 118);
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
    put(c, boxG(0.04, 1.02, 3.88, sx, sy, 0), c.M.woodDark);
    for (const dz of [-1.6, 1.6]) put(c, cylG(0.012, 0.012, H - 0.5 - sy - 0.5, sx, sy + 0.5, dz, 4), c.M.black);
  });
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.name = 'spark:zoneSigns';
  c.kit.root.add(m);
}

// ───────── 바닥: 나무 마루 + 구역 색 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(29);
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 마루 널(동서로 긴 널)
    for (let z = 0; z < D * PX; z += 12) {
      let x = -r() * 160;
      while (x < W * PX) {
        const len = 90 + r() * 130;
        const v = r();
        g.globalAlpha = b ? 0.62 : 0.42;
        g.fillStyle = v > 0.66 ? '#a87c4c' : v > 0.33 ? '#b98b58' : '#9a6f42';
        g.fillRect(x, z, len - 1, 11);
        x += len;
      }
    }
    g.globalAlpha = b ? 0.35 : 0.08;
    g.fillStyle = css(SPARK_2);
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 28;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 28);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.12 : 0.08;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 36);
      g.fill();
      g.globalAlpha = b ? 0.6 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 5;
      roundRect(g, x0 + 10, 24, x1 - x0 - 20, D * PX - 48, 30);
      g.stroke();
    }
    // 가운데 길
    const ax0 = toX(X_A + 1.6);
    const ax1 = toX(20.8);
    g.globalAlpha = b ? 0.42 : 0.2;
    g.fillStyle = b ? '#fbf3e2' : '#8a7a62';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    // 「그래서 → 다음」 화살표
    g.globalAlpha = b ? 0.9 : 0.75;
    const ink = b ? '#5a3f1e' : '#f4e8d0';
    for (let x = X_A + 3; x < 20; x += 3.6) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.7)) continue;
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
      if (ZONES.some((z) => x > z.x0 && x - z.x0 < 5.2)) {
        g.font = `800 ${Math.round(0.28 * PX)}px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - L / 2, cz + w * 0.8);
      }
    }
    // ★ 마당
    g.globalAlpha = b ? 0.2 : 0.14;
    g.fillStyle = css(C_COLOR);
    const yx = toX(YARD_X - YARD_W / 2);
    g.fillRect(yx, toZ(-11.8), YARD_W * PX, toZ(YARD_FRONT) - toZ(-11.8));
    g.globalAlpha = b ? 0.85 : 0.7;
    g.strokeStyle = css(COPPER);
    g.lineWidth = 7;
    g.strokeRect(yx, toZ(-11.8), YARD_W * PX, toZ(YARD_FRONT) - toZ(-11.8));
    g.globalAlpha = 1;
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  m.renderOrder = 1;
  m.name = 'spark:floorTint';
  c.kit.root.add(m);
}

// ───────── 바닥 연도 띠 넷(구리 길 안쪽에만, 글 두 줄, 한 판) ─────────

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
  const L = 5.5;
  const Wd = 1.5;
  const cw = 2048;
  const ch = Math.round((cw * Wd) / L);
  const n = ZONES.length;
  const tex = canvasTex(cw, ch * n, (g) => {
    ZONES.forEach((z, i) => {
      const y0 = i * ch;
      const col = css(z.color);
      g.fillStyle = c.bright ? 'rgba(255,250,238,0.94)' : 'rgba(24,19,13,0.92)';
      g.fillRect(0, y0 + 2, cw, ch - 4);
      g.fillStyle = col;
      g.fillRect(0, y0 + 2, cw, 16);
      g.fillRect(0, y0 + ch - 18, cw, 16);
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.font = `900 210px ${FONT}`;
      g.fillText(T.bands[z.key].year, 40, y0 + ch / 2 + 8);
      const x = 40 + g.measureText(T.bands[z.key].year).width + 50;
      g.fillRect(x - 28, y0 + ch * 0.2, 8, ch * 0.6);
      let fs = 78;
      let lines: string[] = [];
      for (; fs > 30; fs -= 2) {
        g.font = `800 ${fs}px ${FONT}`;
        lines = wrap(g, T.bands[z.key].text, cw - x - 50);
        if (lines.length * fs * 1.32 < ch - 90) break;
      }
      g.fillStyle = c.bright ? '#2a2112' : '#f6ecd4';
      lines.forEach((l, j) => g.fillText(l, x + 10, y0 + ch / 2 + (j - (lines.length - 1) / 2) * fs * 1.3 + 4));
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
  m.name = 'spark:bands';
  c.kit.root.add(m);
}

// ───────── 벽 ─────────

function walls(c: Ctx): void {
  const WH = 1.15;
  const boards = canvasTex(512, 256, (g) => {
    const r = rng(7);
    for (let i = 0; i < 8; i++) {
      const v = 0.82 + r() * 0.24;
      const k = c.bright ? 1 : 0.62;
      g.fillStyle = `rgb(${Math.round(150 * v * k)},${Math.round(104 * v * k)},${Math.round(62 * v * k)})`;
      g.fillRect(i * 64, 0, 62, 256);
      g.fillStyle = 'rgba(40,22,8,.55)';
      g.fillRect(i * 64 + 62, 0, 2, 256);
      g.strokeStyle = 'rgba(60,34,12,.16)';
      for (let k2 = 0; k2 < 5; k2++) {
        const x = i * 64 + 6 + r() * 50;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x + 5, 80, x - 5, 170, x + 2, 256);
        g.stroke();
      }
    }
  });
  boards.wrapS = THREE.RepeatWrapping;
  const mat = c.P.get('spark:boards', () => new THREE.MeshStandardMaterial({ map: boards, roughness: 0.6 }));
  const gs: THREE.BufferGeometry[] = [];
  const add = (len: number, rot: number, x: number, z: number): void => {
    const geo = new THREE.PlaneGeometry(len, WH);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) * len) / 1.6);
    gs.push(geo.rotateY(rot).translate(x, WH / 2, z));
  };
  const rail: THREE.BufferGeometry[] = [];
  const base: THREE.BufferGeometry[] = [];
  const wires: THREE.BufferGeometry[] = [];
  const knob: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const z = s * (HALF - 0.05);
    add(W - 0.1, s > 0 ? Math.PI : 0, 0, z);
    rail.push(boxG(W - 0.1, 0.07, 0.09, 0, WH + 0.03, s * (HALF - 0.05)));
    base.push(boxG(W - 0.1, 0.14, 0.1, 0, 0.07, s * (HALF - 0.05)));
    // 벽 위 두 가닥 구리 선(가는 선 — 나가는 선과 돌아오는 선)과 사기 애자
    for (const y of [4.55, 4.75]) {
      wires.push(new THREE.CylinderGeometry(0.014, 0.014, W - 0.6, 5).rotateZ(Math.PI / 2).translate(0, y, s * (HALF - 0.14)));
      for (let x = -24; x <= 24; x += 4) knob.push(new THREE.CylinderGeometry(0.045, 0.05, 0.12, 8).rotateX(Math.PI / 2).translate(x, y, s * (HALF - 0.09)));
    }
    for (const x of POSTS) {
      put(c, boxG(0.28, H - 0.4, 0.22, x, (H - 0.4) / 2, s * (HALF - 0.12)), c.M.woodDark);
    }
  }
  for (const sx of [-1, 1])
    for (const s of [-1, 1]) {
      const len = HALF - 2.2;
      const zc = s * (2.2 + len / 2);
      add(len, sx < 0 ? Math.PI / 2 : -Math.PI / 2, sx * (W / 2 - 0.05), zc);
      rail.push(boxG(0.09, 0.07, len, sx * (W / 2 - 0.05), WH + 0.03, zc));
      base.push(boxG(0.1, 0.14, len, sx * (W / 2 - 0.05), 0.07, zc));
    }
  // 윗벽: 따뜻한 회벽(문 옆과 문 위까지)
  const lime: THREE.BufferGeometry[] = [];
  const up = (len: number, y0: number, rot: number, x: number, z: number): void => {
    lime.push(new THREE.PlaneGeometry(len, H - 0.05 - y0).rotateY(rot).translate(x, (H - 0.05 + y0) / 2, z));
  };
  for (const s of [-1, 1]) up(W - 0.1, WH, s > 0 ? Math.PI : 0, 0, s * (HALF - 0.045));
  for (const sx of [-1, 1]) {
    const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const s of [-1, 1]) up(HALF - 2.2, WH, rot, sx * (W / 2 - 0.045), s * (2.2 + (HALF - 2.2) / 2));
    up(4.4, 4.0, rot, sx * (W / 2 - 0.045), 0);
  }
  put(c, mergeGeos(lime), c.P.get('spark:lime', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xf2e6cd : 0x6e6048, roughness: 0.95 })));
  put(c, mergeGeos(gs), mat);
  put(c, mergeGeos(rail), c.M.woodDark);
  put(c, mergeGeos(base), c.M.woodDark);
  put(c, mergeGeos(wires), c.M.copper);
  put(c, mergeGeos(knob), c.M.white);
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.12, 3.5, -6.4], yaw: Math.PI / 2, color: SPARK_COLOR },
      { text: T.line, pos: [-W / 2 + 0.12, 3.5, 6.6], yaw: Math.PI / 2, color: SPARK_COLOR }
    ],
    0.16
  );
  t.name = 'spark:entryTags';
  c.kit.root.add(t);
}

// ───────── 바닥의 닫힌 구리 길 ─────────

function loop(c: Ctx): (dt: number, t: number) => void {
  const path = loopPath();
  const strips: THREE.BufferGeometry[] = [];
  const pads: THREE.BufferGeometry[] = [];
  const n = path.length;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = path[i]!;
    const [x1, z1] = path[(i + 1) % n]!;
    const w = 0.1;
    const strip = (za: number, zb: number): void => {
      strips.push(boxG(Math.abs(x1 - x0) + w, 0.012, Math.abs(zb - za) + w, (x0 + x1) / 2, 0.012, (za + zb) / 2));
    };
    if (i === n - 1) {
      // 전지 아래에는 길을 두지 않는다(전지를 거치지 않는 길이 생기면 안 된다)
      strip(z0, BATTERY_AT[1] + 0.85);
      strip(BATTERY_AT[1] - 0.95, z1);
    } else strip(z0, z1);
    pads.push(cylG(0.11, 0.11, 0.02, x0, 0.006, z0, 14));
  }
  put(c, mergeGeos([...strips, ...pads]), c.M.copper);

  // 전지(남쪽 − 에서 북쪽 + 로)
  const [bx, bz] = BATTERY_AT;
  const cyl = (r0: number, len: number, z: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r0, r0, len, 28).rotateX(Math.PI / 2).translate(bx, 0.36, z);
  put(c, cyl(0.28, 0.95, bz + 0.2), c.M.dark);
  put(c, cyl(0.281, 0.4, bz - 0.47), c.M.brass);
  put(c, cyl(0.1, 0.09, bz - 0.71), c.M.steel);
  put(c, boxG(0.5, 0.1, 1.2, bx, 0.06, bz), c.M.woodDark);
  put(c, wireG([[bx, 0.36, bz - 0.74], [bx, 0.36, bz - 0.95], [bx, 0.02, bz - 0.95]], 0.022), c.M.copper);
  put(c, wireG([[bx, 0.36, bz + 0.66], [bx, 0.36, bz + 0.85], [bx, 0.02, bz + 0.85]], 0.022), c.M.copper);
  c.kit.collider.addBox(bx, bz, 0.34, 0.95);

  // 전등: 구리 길이 받침을 타고 올라가 필라멘트를 지나 내려온다
  const [lx, lz] = LAMP_AT;
  const up = lz - 0.14;
  const dn = lz + 0.14;
  put(c, cylG(0.3, 0.34, 0.1, lx, 0.02, lz, 24), c.M.woodDark);
  put(c, cylG(0.05, 0.06, 1.3, lx, 0.1, lz, 12), c.M.wood);
  put(c, cylG(0.17, 0.13, 0.14, lx, 1.36, lz, 20), c.M.brass);
  put(c, wireG([[lx, 0.02, up], [lx, 1.62, up], [lx, 1.74, lz - 0.08]], 0.016), c.M.copper);
  put(c, wireG([[lx, 0.02, dn], [lx, 1.62, dn], [lx, 1.74, lz + 0.08]], 0.016), c.M.copper);
  const fil = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.016, 8, 20, Math.PI).rotateY(Math.PI / 2).translate(lx, 1.74, lz), emissive(0xffb84a, 5));
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 16).translate(lx, 1.76, lz), new THREE.MeshStandardMaterial({ color: 0xfff0cf, emissive: 0xffc870, emissiveIntensity: 0.5, transparent: true, opacity: 0.3, depthWrite: false, roughness: 0.1 }));
  c.kit.root.add(fil, glow);
  c.kit.collider.addCircle(lx, lz, 0.4);

  const y = 0.05;
  const pts: P3[] = [];
  for (const [i, [x, z]] of path.entries()) {
    pts.push([x, y, z]);
    if (i === 0 || Math.abs(x - LAMP_AT[0]) > 0.01 || z > 0) continue;
    // 동쪽에서 통로를 건넌 뒤 전등을 지난다
    pts.push([lx, y, up], [lx, 1.62, up], [lx, 1.74, lz - 0.08], [lx, 1.82, lz], [lx, 1.74, lz + 0.08], [lx, 1.62, dn], [lx, y, dn]);
  }
  // 전지 속을 지나 돌아온다
  pts.push([bx, y, bz + 0.85], [bx, 0.36, bz + 0.85], [bx, 0.36, bz - 0.95], [bx, y, bz - 0.95]);
  const flow = new Flow(c.beads, 150, pts, null, 0.045);
  flow.speed = 1.1;
  flow.place();
  c.labels.add(T.loopBattery, [bx + 0.36, 0.95, bz + 0.2], { yaw: Math.PI / 2, color: SPARK_COLOR });
  c.labels.add(T.loopBattery, [bx - 0.36, 0.95, bz + 0.2], { yaw: -Math.PI / 2, color: SPARK_COLOR });
  c.labels.add(T.loopLamp, [lx - 0.02, 2.2, lz], { yaw: -Math.PI / 2, color: SPARK_COLOR });
  return (dt) => flow.update(Math.min(dt, 0.05));
}

// ───────── 세운 패널 ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    put(c, boxG(0.08, 2.7, 0.08, x, 1.35, z + (s * w) / 2), c.M.woodDark);
    put(c, boxG(0.6, 0.08, 0.16, x, 0.04, z + (s * w) / 2), c.M.woodDark);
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
  const x = -22.6;
  const z = 4.4;
  stand(c, x, z, 2.7);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: SPARK_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.6, y: 1.62, ratio: 1.0 });
  c.kit.panel({
    title: T.walk,
    color: SPARK_COLOR,
    pos: [x + 0.07, z],
    rotY: Math.PI / 2,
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
        g.fillStyle = '#16110a';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `800 27px ${FONT}`;
        const lines = wrap(g, T.zones[i]!.t, w - 26);
        lines.forEach((l, j) => g.fillText(l, gx + (i + 0.5) * w, gy + gh / 2 - 20 + (j - (lines.length - 1) / 2) * 34));
        g.font = `700 17px ${FONT}`;
        g.fillText(T.zones[i]!.k, gx + (i + 0.5) * w, gy + gh / 2 + 52);
      });
    }
  });
}

function exitPanel(c: Ctx): void {
  // index.ts 의 동쪽 문과 같은 차례로 고른다
  const [title, go] = isElecHallOpen('semi') ? [T.exit.title, T.exit.go] : isElecHallOpen('parts') ? [T.exit.titleParts, T.exit.goParts] : [T.exit.titleLobby, T.exit.goLobby];
  c.kit.panel({
    title,
    kicker: T.exit.kicker,
    body: fill(T.exit.body, { 문: go }),
    color: SPARK_COLOR,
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
    const rh = Math.min(66, gh / rows.length);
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
      text(a, gx + 18, gw * split - 26, 27, 800, css(color));
      text(b, gx + gw * split, gw * (1 - split) - 14, 28, 700, '#fbf4e6');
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
  const nz = -HALF + 0.16;
  const sz = HALF - 0.16;
  const C = T.circuit;
  c.kit.panel({
    title: C.title,
    kicker: C.kicker,
    color: A_COLOR,
    pos: [-13.9 + 0.0, nz - 0.02],
    rotY: 0,
    width: 3.0,
    y: 2.6,
    ratio: 0.86,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      // 회로도: 전지 – 스위치 – 전구 – 저항 한 바퀴, 화살표
      const x0 = gx + 110;
      const x1 = gx + gw - 110;
      const y0 = gy + 36;
      const y1 = gy + 196;
      const cx = (x0 + x1) / 2;
      const my = (y0 + y1) / 2;
      g.strokeStyle = '#f0a860';
      g.lineWidth = 6;
      g.lineJoin = 'round';
      const seg = (...p: number[]): void => {
        g.beginPath();
        g.moveTo(p[0]!, p[1]!);
        for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
        g.stroke();
      };
      // 왼쪽 전지(위가 +)
      seg(x0, my - 9, x0, y0, cx - 40, y0);
      seg(cx + 40, y0, x1, y0, x1, my - 34);
      seg(x1, my + 34, x1, y1, cx + 80, y1);
      seg(cx - 80, y1, x0, y1, x0, my + 9);
      seg(x0 - 34, my - 9, x0 + 34, my - 9);
      g.lineWidth = 10;
      seg(x0 - 18, my + 9, x0 + 18, my + 9);
      g.lineWidth = 6;
      // 닫힌 스위치
      seg(cx - 40, y0, cx + 40, y0);
      g.fillStyle = '#f0a860';
      for (const dx of [-40, 40]) {
        g.beginPath();
        g.arc(cx + dx, y0, 8, 0, 7);
        g.fill();
      }
      // 전구
      g.beginPath();
      g.arc(x1, my, 34, 0, 7);
      g.fillStyle = 'rgba(255,205,90,.4)';
      g.fill();
      g.stroke();
      seg(x1 - 24, my - 24, x1 + 24, my + 24);
      seg(x1 + 24, my - 24, x1 - 24, my + 24);
      zigzag(g, cx - 80, y1, cx + 80, 15, 4);
      // 화살표(시계 방향)
      const arrow = (x: number, y: number, d: number): void => {
        g.fillStyle = '#ffe08a';
        g.beginPath();
        g.moveTo(x + d * 18, y);
        g.lineTo(x - d * 10, y - 14);
        g.lineTo(x - d * 10, y + 14);
        g.fill();
      };
      arrow((x0 + cx - 40) / 2, y0, 1);
      arrow((x1 + cx + 40) / 2, y0, 1);
      arrow((x1 + cx + 80) / 2, y1, -1);
      arrow((x0 + cx - 80) / 2, y1, -1);
      g.fillStyle = '#fbf4e6';
      g.font = `800 26px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(C.marks.sw, cx, y0 + 34);
      g.fillText(C.marks.res, cx, y1 - 36);
      g.fillText(C.marks.battery, x0 + 78, my);
      g.fillText(C.marks.lamp, x1 - 74, my);
      g.fillText(C.marks.plus, x0 - 26, my - 32);
      g.fillText(C.marks.minus, x0 - 26, my + 32);
      rowsDraw(C.rows, A_COLOR, 0.28)(g, gx, y1 + 44, gw, gh - (y1 + 44 - gy));
    }
  });
  c.kit.panel({ title: T.words.title, kicker: T.words.kicker, color: B_COLOR, pos: [-10.0, sz], rotY: Math.PI, width: 3.0, y: 2.5, ratio: 0.68, drawAt: 'bottom', draw: rowsDraw(T.words.rows, B_COLOR, 0.36) });
  c.kit.panel({ title: T.pillar.title, kicker: T.pillar.kicker, color: C_COLOR, pos: [1.0 - 0.4, sz], rotY: Math.PI, width: 3.0, y: 2.5, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.pillar.rows, C_COLOR, 0.28) });
}
