// 반도체관 방 꾸밈(주인): 천장 등(창업 세대 따뜻한 갓등 → 다음 세대 중간 판등 → 체험 클린룸 노란 판등 → 지금 차가운 판등),
// 구역 표지, 바닥 구획(구역 색·관람 방향)과 「1987」·「2020 → 지금」 띠, 구역 입구 패널 넷, 입구 글 패널과 입구 벽 패널 셋, 퀴즈 전시대.

import * as THREE from 'three';
import { type Ctx, canvasTex, light, roundPlinth, CHIP_COLOR, EARLY_COLOR, STACK_COLOR, FAB_COLOR, NOW_COLOR, WARM, MID, COOL, CHARGE, tagSheet } from './common';
import { TEXT } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_1987, X_FAB, X_NOW } from './zone';
import { FONT, css, roundRect } from '../../../musk/kit/text';
import { emissive } from '../../../musk/kit/mats';
import { mergeStatic } from '../../../musk/kit/merge';
import { collapseStatics } from '../mergePanels';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const T = TEXT.hall;
/** 벽에 붙이는 패널 가운데와 벽 사이(뒤판·후광이 벽 장식 WALL_DECOR_FRONT 앞에 오게) */
const OFF = 0.08;

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  gates(c);
  entrance(c);
  const quiz = quizStation(c);
  return {
    stations: 1,
    update(dt: number): void {
      quiz.rotation.y += dt * 0.5;
    },
    dispose(): void {}
  };
}

/** 구역 x 범위와 색 */
const ZONES: { x0: number; x1: number; color: number; lamp: number }[] = [
  { x0: -W / 2, x1: X_1987, color: EARLY_COLOR, lamp: WARM },
  { x0: X_1987, x1: X_FAB, color: STACK_COLOR, lamp: MID },
  { x0: X_FAB, x1: X_NOW, color: FAB_COLOR, lamp: 0xfff0a8 },
  { x0: X_NOW, x1: W / 2, color: NOW_COLOR, lamp: COOL }
];

// ───────── 천장 ─────────

function ceiling(c: Ctx): void {
  // 천장 등은 따로 묶어 합친다(위에서 내려다보는 촬영 때 숨길 수 있게)
  const ceil = new THREE.Group();
  ceil.name = 'chip:ceiling';
  c.kit.root.add(ceil);
  const grid = c.P.get('cp:ceilGrid', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xb9c0c8 : 0x23282f, metalness: 0.6, roughness: 0.5 }));
  const lampMats = ZONES.map((z, i) => c.P.get(`cp:lamp${i}`, () => emissive(z.lamp, i === 0 ? 3.0 : 3.4)));
  const y = H - 0.25;
  // 천장 격자(클린룸 천장 거르개 틀을 닮은 가로·세로 보) — 방 전체
  for (let x = -W / 2 + 4; x < W / 2; x += 4) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, D - 0.4), grid);
    b.position.set(x, y, 0);
    ceil.add(b);
  }
  for (let z = -D / 2 + 4; z < D / 2; z += 4) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 0.16, 0.12), grid);
    b.position.set(0, y - 0.02, z);
    ceil.add(b);
  }
  // 등: 창업 세대 = 매단 갓등, 나머지 = 격자 칸 안 판등
  for (let x = -W / 2 + 2; x < W / 2; x += 4) {
    const zi = ZONES.findIndex((z) => x >= z.x0 && x < z.x1);
    for (let z = -D / 2 + 2; z < D / 2; z += 4) {
      if (zi === 0) {
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.1, 4), grid);
        cable.position.set(x, y - 0.55, z);
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.3, 18, 1, true), grid);
        shade.position.set(x, y - 1.2, z);
        const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.28, 18), lampMats[0]!);
        bulb.rotation.x = Math.PI / 2;
        bulb.position.set(x, y - 1.33, z);
        ceil.add(cable, shade, bulb);
      } else {
        const p = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 2.6), lampMats[zi]!);
        p.position.set(x, y - 0.06, z);
        ceil.add(p);
      }
    }
  }
  mergeStatic(ceil);
  collapseStatics(ceil);
  // 실제 빛(어두운 모드만 — 밝은 모드는 키트의 밝은 빛이 방 전체를 비춘다)
  if (!c.bright) {
    const add = (col: number, k: number, x: number, z: number): void => {
      const p = new THREE.PointLight(col, k, 0, 1.4);
      p.position.set(x, H - 1.8, z);
      c.kit.root.add(p);
    };
    add(WARM, 300, -20.5, 0);
    add(MID, 320, -4.5, 0);
    add(0xfff0a8, 260, 11, 0);
    add(COOL, 260, 23, 0);
  }
}

// ───────── 구역 표지(천장에 매단 판, 남쪽을 본다) ─────────

function zoneSigns(c: Ctx): void {
  const spots: [number, number][] = [
    [-20.5, 4.2],
    [-4.5, 4.2],
    [11, 4.2],
    [23, 4.2]
  ];
  const cols = [EARLY_COLOR, STACK_COLOR, FAB_COLOR, NOW_COLOR];
  const n = T.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#12161d';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      g.fillStyle = css(cols[i]!);
      g.font = `800 54px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#ffffff';
      g.font = `900 72px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  // 앞(남쪽)·뒤(북쪽) 두 면 모두 글을 붙인다 — 뒤에서 보거나 위에서 내려다볼 때 검은 빈 판으로 보이지 않게.
  // 틀·줄도 같은 묶음에 넣어 표지와 함께 숨기고 보인다.
  const grp = new THREE.Group();
  grp.name = 'chip:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const top = H - 0.25;
  const sy = 6.1;
  T.zones.forEach((_z, i) => {
    const [sx, sz] = spots[i]!;
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.4, 1.1);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      if (face) geo.rotateY(Math.PI);
      geo.translate(sx, sy, face ? sz - 0.06 : sz);
      geos.push(geo);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(4.46, 1.16, 0.04), c.M.frame);
    back.position.set(sx, sy, sz - 0.03);
    frame.add(back);
    for (const dx of [-1.9, 1.9]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (sy + 0.58), 4), c.M.frame);
      w.position.set(sx + dx, (top + sy + 0.58) / 2, sz - 0.03);
      frame.add(w);
    }
  });
  grp.add(frame);
  mergeStatic(frame);
  const signs = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.75, roughness: 0.4 }));
  grp.add(signs);
}

// ───────── 바닥: 구역 색 구획 · 관람 방향 · 띠 둘 ─────────

function floor(c: Ctx): void {
  // 구획(낮은 해상도로 충분): 구역마다 옅은 색 + 테두리 선 + 관람 방향 화살표
  const PX = 24;
  const tint = canvasTex(W * PX, D * PX, (g) => {
    const toX = (x: number): number => (x + W / 2) * PX;
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 6;
      const x1 = toX(z.x1) - 6;
      g.fillStyle = css(z.color);
      g.globalAlpha = c.bright ? 0.18 : 0.1;
      roundRect(g, x0, 10, x1 - x0, D * PX - 20, 30);
      g.fill();
      g.globalAlpha = c.bright ? 0.75 : 0.55;
      g.strokeStyle = css(z.color);
      g.lineWidth = 5;
      roundRect(g, x0 + 10, 20, x1 - x0 - 20, D * PX - 40, 26);
      g.stroke();
    }
    // 관람 방향 화살표(가운데 길을 따라 서 → 동)
    g.globalAlpha = c.bright ? 0.6 : 0.45;
    g.fillStyle = c.bright ? '#3b4656' : '#cfd6df';
    const zr = (5.6 + D / 2) * PX;
    for (let x = -24; x <= 24; x += 4) {
      if (Math.abs(x - X_1987) < 1.5 || Math.abs(x - X_NOW) < 1.5 || Math.abs(x) < 2.5) continue;
      const cx = toX(x);
      g.beginPath();
      g.moveTo(cx + 16, zr);
      g.lineTo(cx - 10, zr - 14);
      g.lineTo(cx - 10, zr + 14);
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;
  });
  tint.anisotropy = 4;
  const tmesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  tmesh.rotation.x = -Math.PI / 2;
  tmesh.position.y = 0.006;
  tmesh.renderOrder = 1;
  tmesh.name = 'chip:floorTint';
  c.kit.root.add(tmesh);

  // 띠 둘(한 그림에 두 줄): 띠 길이 방향(z)으로 글을 되풀이해 쓴다
  const BW = 1.3;
  const BL = D - 1.2;
  const bands = [
    { x: X_1987, text: T.band1987, color: STACK_COLOR },
    { x: X_NOW, text: T.bandNow, color: NOW_COLOR }
  ];
  const CW = 160;
  const CH = 2048;
  const tex = canvasTex(CW * 2, CH, (g) => {
    bands.forEach((b, i) => {
      const x0 = i * CW;
      g.save();
      g.fillStyle = c.bright ? '#f7f8fa' : '#0c1016';
      g.fillRect(x0 + 4, 0, CW - 8, CH);
      g.fillStyle = css(b.color);
      g.fillRect(x0 + 4, 0, 14, CH);
      g.fillRect(x0 + CW - 18, 0, 14, CH);
      // 글은 띠를 따라 세로로(아래에서 위로 읽힘 = 남쪽에서 북쪽)
      g.translate(x0 + CW / 2, CH / 2);
      g.rotate(-Math.PI / 2);
      g.font = `900 70px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = c.bright ? '#1b2230' : '#ffffff';
      g.fillText(b.text, 0, 0);
      g.restore();
    });
  });
  const geos = bands.map((b, i) => {
    const geo = new THREE.PlaneGeometry(BW, BL);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / 2);
    geo.rotateX(-Math.PI / 2);
    geo.translate(b.x, 0.012, 0);
    return geo;
  });
  const band = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  band.renderOrder = 2;
  band.name = 'chip:bands';
  c.kit.root.add(band);
}

// ───────── 구역 입구 패널 ─────────

function stand(c: Ctx, x: number, z: number, axis: 'x' | 'z', w: number): void {
  // 패널 두 장을 등 맞대어 거는 받침 기둥 둘 + 발
  for (const s of [-1, 1]) {
    const px = axis === 'x' ? x : x + (s * w) / 2;
    const pz = axis === 'x' ? z + (s * w) / 2 : z;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.7, 0.08), c.M.frame);
    post.position.set(px, 1.35, pz);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? 0.6 : 0.12, 0.05, axis === 'x' ? 0.12 : 0.6), c.M.frame);
    foot.position.set(px, 0.025, pz);
    c.statics.add(post, foot);
  }
  if (axis === 'x') c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
  else c.kit.collider.addBox(x, z, w / 2 + 0.1, 0.18);
}

function gates(c: Ctx): void {
  const k = c.kit;
  // 「1987」: 창업 세대 쪽을 보는 판(서쪽으로 가는 사람이 봄) + 다음 세대 쪽을 보는 판(동쪽으로 오는 사람이 봄)
  const gz = 6.2;
  stand(c, X_1987, gz, 'x', 2.8);
  k.panel({ title: T.gateEarly.title, body: T.gateEarly.body, kicker: T.gateEarly.kicker, color: EARLY_COLOR, pos: [X_1987 + 0.07, gz], rotY: Math.PI / 2, width: 2.7, y: 1.6 });
  k.panel({ title: T.gateStack.title, body: T.gateStack.body, kicker: T.gateStack.kicker, color: STACK_COLOR, pos: [X_1987 - 0.07, gz], rotY: -Math.PI / 2, width: 2.7, y: 1.6 });
  // 체험 구역 입구(서쪽을 본다)
  stand(c, X_FAB + 0.45, 11.2, 'x', 2.8);
  k.panel({ title: T.gateFab.title, body: T.gateFab.body, kicker: T.gateFab.kicker, color: FAB_COLOR, pos: [X_FAB + 0.38, 11.2], rotY: -Math.PI / 2, width: 2.7, y: 1.6 });
  // 지금 구역 입구(서쪽을 본다) — 구석에 기준 시점
  stand(c, X_NOW + 0.45, 11.2, 'x', 2.8);
  k.panel({
    title: T.gateNow.title,
    body: T.gateNow.body,
    kicker: T.gateNow.kicker,
    color: NOW_COLOR,
    pos: [X_NOW + 0.38, 11.2],
    rotY: -Math.PI / 2,
    width: 2.7,
    y: 1.6,
    ratio: 0.7,
    drawAt: 'bottom',
    draw: (g, x, y, w, h) => {
      g.fillStyle = css(NOW_COLOR);
      g.font = `800 30px ${FONT}`;
      g.textAlign = 'right';
      g.textBaseline = 'bottom';
      g.fillText(T.gateNow.corner, x + w, y + h - 6);
    }
  });
}

// ───────── 입구: 들어가는 글 + 입구 벽 패널 셋 ─────────

function entrance(c: Ctx): void {
  const k = c.kit;
  // 들어가는 글(문을 들어서면 바로 앞, 남쪽을 본다)
  stand(c, 0, 7.6, 'z', 3.3);
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: CHIP_COLOR, pos: [0, 7.6 + 0.07], rotY: 0, width: 3.2, y: 1.65, ratio: 0.56 });
  // 등 뒤(북쪽을 본다): 관람 순서 지도
  k.panel({
    title: T.walk,
    color: CHIP_COLOR,
    pos: [0, 7.6 - 0.07],
    rotY: Math.PI,
    width: 3.2,
    y: 1.65,
    ratio: 0.56,
    drawAt: 'bottom',
    draw: (g, x, y, w, h) => {
      const cols = [EARLY_COLOR, STACK_COLOR, FAB_COLOR, NOW_COLOR];
      const xs = [-W / 2, X_1987, X_FAB, X_NOW, W / 2];
      const toX = (v: number): number => x + ((v + W / 2) / W) * w;
      for (let i = 0; i < 4; i++) {
        g.fillStyle = css(cols[i]!);
        g.globalAlpha = 0.85;
        roundRect(g, toX(xs[i]!) + 3, y + 10, toX(xs[i + 1]!) - toX(xs[i]!) - 6, h - 20, 14);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#0d1117';
        g.font = `800 26px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const lines = T.zones[i]!.k.split(' · ');
        lines.forEach((ln, j) => g.fillText(ln, (toX(xs[i]!) + toX(xs[i + 1]!)) / 2, y + h / 2 + (j - (lines.length - 1) / 2) * 32));
      }
    }
  });
  // 입구 벽(남쪽 벽, 북쪽을 본다) — 문 양옆
  const z = D / 2 - OFF;
  const L = T.wallLabels;
  const draws: ((g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void)[] = [
    // 반도체란? — 막는 규소 결정 / 불순물을 섞은 규소 결정
    (g, x, y, w, h) => {
      const half = w / 2 - 12;
      const lattice = (ox: number, dope: boolean): void => {
        const n = 5;
        const s = Math.min(half, h - 50) / n;
        const x0 = ox + (half - s * n) / 2 + s / 2;
        const y0 = y + 8 + s / 2;
        g.strokeStyle = '#59616d';
        g.lineWidth = 3;
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            const cx = x0 + i * s;
            const cy = y0 + j * s;
            if (i < n - 1) {
              g.beginPath();
              g.moveTo(cx, cy);
              g.lineTo(cx + s, cy);
              g.stroke();
            }
            if (j < n - 1) {
              g.beginPath();
              g.moveTo(cx, cy);
              g.lineTo(cx, cy + s);
              g.stroke();
            }
          }
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            const d = dope && i === 2 && j === 2;
            g.fillStyle = d ? css(CHIP_COLOR) : '#9aa3b0';
            g.beginPath();
            g.arc(x0 + i * s, y0 + j * s, s * (d ? 0.26 : 0.2), 0, Math.PI * 2);
            g.fill();
          }
        if (dope) {
          // 움직이는 전하(화살표)
          g.strokeStyle = css(CHARGE);
          g.fillStyle = css(CHARGE);
          g.lineWidth = 6;
          const ay = y0 + s * 2.5;
          g.beginPath();
          g.moveTo(x0, ay);
          g.lineTo(x0 + s * 3.6, ay);
          g.stroke();
          g.beginPath();
          g.moveTo(x0 + s * 4, ay);
          g.lineTo(x0 + s * 3.5, ay - 14);
          g.lineTo(x0 + s * 3.5, ay + 14);
          g.closePath();
          g.fill();
        }
        g.fillStyle = dope ? css(CHARGE) : '#c8cdd5';
        g.font = `800 28px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'bottom';
        g.fillText(dope ? `${L.dope} → ${L.conduct}` : L.block, ox + half / 2, y + h - 4);
      };
      lattice(x, false);
      lattice(x + half + 24, true);
    },
    // 트랜지스터 — 꺼짐 / 켜짐
    (g, x, y, w, h) => {
      const half = w / 2 - 12;
      const one = (ox: number, on: boolean): void => {
        const by = y + h * 0.42;
        g.fillStyle = '#3a414c';
        g.fillRect(ox + 10, by, half - 20, h * 0.36);
        g.fillStyle = '#9aa3b0';
        g.fillRect(ox + 18, by - 16, 54, 22);
        g.fillRect(ox + half - 72, by - 16, 54, 22);
        g.fillStyle = on ? css(CHIP_COLOR) : '#6b7380';
        g.fillRect(ox + half / 2 - 50, by - 46, 100, 30);
        g.fillStyle = '#c8cdd5';
        g.font = `700 24px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'bottom';
        g.fillText(L.gate, ox + half / 2, by - 52);
        if (on) {
          g.strokeStyle = css(CHARGE);
          g.lineWidth = 8;
          g.beginPath();
          g.moveTo(ox + 50, by + 14);
          g.lineTo(ox + half - 50, by + 14);
          g.stroke();
        }
        g.fillStyle = on ? css(CHARGE) : '#c8cdd5';
        g.font = `800 30px ${FONT}`;
        g.textBaseline = 'bottom';
        g.fillText(on ? L.on : L.off, ox + half / 2, y + h - 4);
      };
      one(x, false);
      one(x + half + 24, true);
    },
    // 메모리 칸 — 그릇 + 스위치, 1과 0
    (g, x, y, w, h) => {
      const half = w / 2 - 12;
      const one = (ox: number, full: boolean): void => {
        const cx = ox + half * 0.62;
        const cw = half * 0.32;
        const ct = y + 14;
        const ch = h * 0.62;
        g.strokeStyle = '#c8cdd5';
        g.lineWidth = 5;
        g.strokeRect(cx - cw / 2, ct, cw, ch);
        if (full) {
          g.fillStyle = css(CHARGE);
          g.fillRect(cx - cw / 2 + 6, ct + ch * 0.2, cw - 12, ch * 0.8 - 6);
        }
        // 스위치
        g.fillStyle = full ? css(CHIP_COLOR) : '#6b7380';
        g.fillRect(ox + 16, ct + ch - 30, half * 0.3, 30);
        g.strokeStyle = '#9aa3b0';
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(ox + 16 + half * 0.3, ct + ch - 15);
        g.lineTo(cx - cw / 2, ct + ch - 15);
        g.stroke();
        g.fillStyle = '#c8cdd5';
        g.font = `700 22px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'bottom';
        g.fillText(L.sw, ox + 16, ct + ch - 36);
        g.textAlign = 'center';
        g.fillText(L.cap, cx, y + h - 40);
        g.fillStyle = full ? css(CHARGE) : '#c8cdd5';
        g.font = `900 40px ${FONT}`;
        g.fillText(full ? L.one : L.zero, cx, y + h - 2);
      };
      one(x, true);
      one(x + half + 24, false);
    }
  ];
  const xs = [3.35, -3.35, -6.75];
  T.walls.forEach((p, i) => {
    k.panel({ title: p.title, body: p.body, kicker: p.kicker, color: CHIP_COLOR, pos: [xs[i]!, z], rotY: Math.PI, width: 3.0, y: 1.85, ratio: 0.82, drawAt: 'bottom', draw: draws[i] });
  });
}

// ───────── 퀴즈 전시대 ─────────

function quizStation(c: Ctx): THREE.Group {
  const Q = TEXT.quiz;
  const x = -8.5;
  const z = 12.4;
  roundPlinth(c, x, z, 0.75, 0.95, true);
  // 돌아가는 칩 꼴(로고 없음): 검은 몸통 + 다리
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.36), c.M.ink);
  g.add(body);
  const pinGeo = new THREE.BoxGeometry(0.03, 0.06, 0.06);
  for (let i = 0; i < 9; i++)
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(pinGeo, c.M.metal);
      p.position.set(-0.26 + i * 0.065, -0.03, s * 0.2);
      g.add(p);
    }
  const q = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.02, 8, 48), c.M.glow);
  q.rotation.x = Math.PI / 2;
  g.add(q);
  g.position.set(x, 1.45, z);
  c.kit.root.add(g);
  const t = tagSheet([{ text: Q.tag, pos: [x, 2.25, z], color: CHIP_COLOR }], 0.13);
  t.name = 'chip:quizTag';
  c.kit.root.add(t);
  c.kit.station({ id: Q.id, title: Q.title, pos: [x, z], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.5, verb: Q.verb, quiz: Q.items });
  light(c, [x, H - 0.6, z - 2.2], [x, 1.2, z], { intensity: 140, angle: 0.4, lens: 'warm' });
  return g;
}
