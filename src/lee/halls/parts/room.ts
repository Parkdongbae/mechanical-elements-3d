// 전기·부품관 방 꾸밈(주인): 천장 트러스와 등(창업 세대 따뜻한 색 / 다음 세대 중간 색 / 지금 차가운 색), 천장 구역 표지,
// 바닥 그림 한 장(구역 색 · 「1987」 띠 · 「2020 → 지금」 띠 · 전시 섬), 구역 입구 패널 셋, 벽 패널 셋(텔레비전에 모이는 부품 · 쌓고 말아서 넓히기 · 작은 부품이 들어가는 곳),
// 서쪽 벽 부품 선반(형태 모형), 퀴즈 전시대, 관 안내도. 전지 구역(cell/)의 벽 패널은 전지 작업자가 세운다.

import * as THREE from 'three';
import { type Ctx, canvasTex, floorDecal, light, roundPlinth, PARTS_COLOR, PARTS_COLOR2, WARM, MID, COOL, BLUE, ORANGE } from './common';
import { TEXT } from './data';
import { FONT, css, roundRect } from '../../../musk/kit/text';
import { emissive } from '../../../musk/kit/mats';
import { mergeStatic } from '../../../musk/kit/merge';
import { Pal, miniCapacitor } from '../../minis';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, NEXT_X, NOW_X, X0 } from './zone';

/** 퀴즈 전시대 */
export const QUIZ_POS: [number, number] = [2.9, 7.0];

/** 전시 섬 자리(바닥 그림의 옅은 둥근 네모): [가운데 x, 가운데 z, 너비, 깊이] — 창업 세대 4 + 지금 3 + 퀴즈 + 전지 구역 4 */
export const ISLANDS: [number, number, number, number][] = [
  [-15.0, -8.0, 9.4, 5.6],
  [-7.6, -8.2, 5.8, 4.6],
  [-16.2, 3.6, 6.4, 5.2],
  [-8.4, 3.4, 5.2, 4.8],
  [9.8, 3.8, 4.6, 4.2],
  [14.6, 8.6, 7.0, 5.4],
  [19.4, 3.4, 4.2, 4.4],
  [QUIZ_POS[0], QUIZ_POS[1], 2.4, 2.4],
  [1.2, -7.5, 4.0, 4.0],
  [14.0, -8.5, 6.0, 5.0],
  [10.4, -3.2, 3.2, 3.2],
  [19.0, -3.4, 3.2, 3.2]
];

export function buildRoomDecor(c: Ctx): { update(dt: number, t: number): void } {
  ceiling(c);
  zoneSigns(c);
  floorArt(c);
  gates(c);
  walls(c);
  shelfWall(c);
  nextHall(c);
  const quiz = quizStation(c);
  return {
    update(dt: number): void {
      quiz.rotation.y += dt * 0.35;
    }
  };
}

/** 천장 트러스 + 등. 구역마다 등 꼴과 빛 색이 다르다 */
function ceiling(c: Ctx): void {
  // 천장 것은 따로 묶어 합친다(위에서 내려다볼 때 통째로 숨길 수 있게 — ../ceilingHide)
  const ceil = new THREE.Group();
  ceil.name = 'parts:ceiling';
  c.kit.root.add(ceil);
  const truss = c.P.get('pt:truss', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9aa1aa : 0x2a2f36, metalness: 0.7, roughness: 0.5 }));
  const lampWarm = c.P.get('pt:lampWarm', () => emissive(WARM, 3.2));
  const lampMid = c.P.get('pt:lampMid', () => emissive(MID, 3.2));
  const lampCool = c.P.get('pt:lampCool', () => emissive(COOL, 3.6));
  const yTop = H - 0.3;
  const yBot = H - 0.95;
  const z0 = -D / 2 + 0.3;
  const z1 = D / 2 - 0.3;
  for (let x = -21; x <= 21; x += 6) {
    for (const y of [yTop, yBot]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, z1 - z0), truss);
      b.position.set(x, y, 0);
      ceil.add(b);
    }
    for (let z = z0 + 0.6; z < z1 - 0.3; z += 1.2) {
      const dg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, 0.06), truss);
      dg.position.set(x, (yTop + yBot) / 2, z);
      dg.rotation.x = (Math.round((z - z0) / 1.2) % 2 ? 1 : -1) * 0.6;
      ceil.add(dg);
    }
    for (let z = -10; z <= 10; z += 6.7) {
      if (x > NOW_X) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.34), lampCool);
        p.position.set(x, yBot - 0.3, z);
        ceil.add(p);
      } else if (x > NEXT_X) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 20), lampMid);
        p.position.set(x, yBot - 0.3, z);
        ceil.add(p);
      } else {
        // 옛 갓등(등갓 + 따뜻한 전구)
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 0.26, 18, 1, true), truss);
        shade.position.set(x, yBot - 0.4, z);
        ceil.add(shade);
        const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.36, 18), lampWarm);
        bulb.rotation.x = Math.PI / 2;
        bulb.position.set(x, yBot - 0.52, z);
        ceil.add(bulb);
      }
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.25, 4), truss);
      cable.position.set(x, yBot - 0.13, z);
      ceil.add(cable);
    }
  }
  // 실제 빛(넓게 은은히): 창업 세대 둘, 다음 세대 하나, 지금 둘
  const add = (col: number, k: number, x: number, z = 0): void => {
    const p = new THREE.PointLight(col, (c.bright ? 0.45 : 1) * k, 0, 1.3);
    p.position.set(x, H - 1.6, z);
    c.kit.root.add(p);
  };
  add(WARM, 170, -16);
  add(WARM, 150, -9);
  add(MID, 170, 1);
  add(COOL, 200, 13, 4);
  add(COOL, 160, 17, -6);
  mergeStatic(ceil);
}

/** 천장에 매단 구역 표지(남쪽을 봄) */
function zoneSigns(c: Ctx): void {
  const spots: [number, number][] = [
    [-12, -1.4],
    [1, -2.2],
    [14, -1.6]
  ];
  const cols = [WARM, MID, COOL];
  const cable = c.P.get('pt:truss', () => new THREE.MeshStandardMaterial({ color: 0x2a2f36 }));
  const yS = 4.9;
  TEXT.zones.forEach((z, i) => {
    const tex = canvasTex(1024, 256, (g) => {
      g.fillStyle = '#0c1118';
      roundRect(g, 0, 0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(PARTS_COLOR);
      g.fillRect(0, 0, 18, 256);
      g.fillStyle = css(cols[i]!);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, 34);
      g.fillStyle = '#ffffff';
      const long = z.t.length > 11;
      g.font = `900 ${long ? 64 : 84}px ${FONT}`;
      g.fillText(z.t, 64, long ? 124 : 112);
    });
    const [x, zz] = spots[i]!;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: c.bright ? 0.7 : 0.3, roughness: c.bright ? 0.4 : 0.92 }));
    m.position.set(x, yS, zz);
    c.kit.root.add(m);
    const back = new THREE.Mesh(new THREE.BoxGeometry(4.46, 1.16, 0.04), c.M.frame);
    back.position.set(x, yS, zz - 0.03);
    c.statics.add(back);
    for (const dx of [-1.9, 1.9]) {
      const top = H - 0.95;
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (yS + 0.55), 4), cable);
      w.position.set(x + dx, (top + yS + 0.55) / 2, zz - 0.03);
      c.statics.add(w);
    }
  });
}

/** 바닥 그림 한 장(그리기 호출 1): 구역 색 · 전시 섬 · 「1987」「2020 → 지금」 경계 띠 · 걷는 길 */
function floorArt(c: Ctx): void {
  const PX = 36; // 1 m = 36 px
  const cw = W * PX;
  const ch = D * PX;
  const xp = (x: number): number => (x - X0) * PX;
  const tex = canvasTex(cw, ch, (g) => {
    g.clearRect(0, 0, cw, ch);
    const a = c.bright ? 0.12 : 0.022;
    const tint = (x0: number, x1: number, col: number, k = a): void => {
      g.fillStyle = css(col) + Math.round(k * 255).toString(16).padStart(2, '0');
      g.fillRect(xp(x0), 0, xp(x1) - xp(x0), ch);
    };
    tint(X0, NEXT_X, 0xffc98a);
    tint(NEXT_X, NOW_X, PARTS_COLOR, a * (c.bright ? 0.6 : 0.3));
    tint(NOW_X, W / 2, 0x8fc4ff);
    for (const [ix, iz, iw, id] of ISLANDS) {
      const x = xp(ix - iw / 2);
      const y = (iz - id / 2 + D / 2) * PX;
      g.fillStyle = c.bright ? 'rgba(200,117,51,0.08)' : 'rgba(200,117,51,0.035)';
      roundRect(g, x, y, iw * PX, id * PX, 0.5 * PX);
      g.fill();
      g.strokeStyle = c.bright ? 'rgba(170,95,35,0.4)' : 'rgba(240,178,122,0.18)';
      g.lineWidth = 3;
      g.stroke();
    }
    // 걷는 길(가는 점선) — 입구에서 북쪽으로, 그리고 동서로
    g.strokeStyle = css(PARTS_COLOR) + (c.bright ? '80' : '60');
    g.lineWidth = 6;
    g.setLineDash([26, 22]);
    g.beginPath();
    g.moveTo(xp(0), ch);
    g.lineTo(xp(0), (D / 2 - 3) * PX);
    g.moveTo(xp(X0 + 3), (D / 2 - 14.2) * PX);
    g.lineTo(xp(W / 2 - 3), (D / 2 - 14.2) * PX);
    g.stroke();
    g.setLineDash([]);
    // 경계 띠
    const band = (x: number, text: string, from: number, to: number): void => {
      const bw = 1.1 * PX;
      const grad = g.createLinearGradient(xp(x) - bw / 2, 0, xp(x) + bw / 2, 0);
      grad.addColorStop(0, css(from));
      grad.addColorStop(0.1, c.bright ? '#2a3238' : '#141a1c');
      grad.addColorStop(0.9, c.bright ? '#2a3238' : '#141a1c');
      grad.addColorStop(1, css(to));
      g.fillStyle = grad;
      g.fillRect(xp(x) - bw / 2, 0.3 * PX, bw, ch - 0.6 * PX);
      g.font = `900 ${Math.round(0.5 * PX)}px ${FONT}`;
      const tw = g.measureText(text).width + 0.8 * PX;
      for (const zz of [-9.5, -1.5, 7.0]) {
        const y = (zz + D / 2) * PX;
        g.fillStyle = c.bright ? '#2a3238' : '#141a1c';
        roundRect(g, xp(x) - tw / 2, y - 0.42 * PX, tw, 0.84 * PX, 0.3 * PX);
        g.fill();
        g.strokeStyle = css(to);
        g.lineWidth = 3;
        g.stroke();
        g.fillStyle = '#ffffff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(text, xp(x), y + 2);
      }
    };
    band(NEXT_X, TEXT.gateNext.band, PARTS_COLOR, PARTS_COLOR2);
    band(NOW_X, TEXT.gateNow.band, BLUE, ORANGE);
  });
  tex.anisotropy = 8;
  floorDecal(c, 0, 0, W, D, tex, 0.012, 1);
}

/** 선 패널(앞뒤 양면) + 다리. rotY: π/2 면 앞면이 동쪽, −π/2 면 서쪽 */
function standPanel(c: Ctx, spec: { title: string; kicker: string; body: string; color: number }, px: number, pz: number, rotY: number, width = 3.0): void {
  const pg = c.kit.panel({ title: spec.title, kicker: spec.kicker, body: spec.body, color: spec.color, pos: [px, pz], rotY, width, ratio: 0.56, y: 1.95 });
  const face = pg.children.find((o) => (o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.type === 'PlaneGeometry') as THREE.Mesh | undefined;
  for (const o of [...pg.children]) {
    const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (mat && mat.blending === THREE.AdditiveBlending) {
      o.removeFromParent();
      (o as THREE.Mesh).geometry.dispose();
      mat.dispose();
    }
  }
  if (face) {
    const backFace = new THREE.Mesh(face.geometry, face.material);
    backFace.position.set(0, face.position.y, -face.position.z);
    backFace.rotation.y = Math.PI;
    pg.add(backFace);
  }
  const half = width / 2 - 0.2;
  const ax = Math.cos(rotY);
  const az = -Math.sin(rotY);
  for (const s of [-half, half]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.12, 0.08), c.M.frame);
    leg.position.set(px + ax * s, 0.56, pz + az * s);
    c.statics.add(leg);
  }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.06, 0.5), c.M.frame);
  foot.position.set(px, 0.03, pz);
  foot.rotation.y = rotY;
  c.statics.add(foot);
  c.kit.collider.addBox(px, pz, Math.abs(ax) * (width / 2) + 0.3, Math.abs(az) * (width / 2) + 0.3);
}

/** 구역 입구 패널 셋 + 들어가는 글 */
function gates(c: Ctx): void {
  // 남쪽 벽(북쪽을 봄): 들어가는 글, 창업 세대 입구
  c.kit.panel({ title: TEXT.intro.title, kicker: TEXT.intro.kicker, body: TEXT.intro.body, color: PARTS_COLOR, pos: [-15.6, D / 2 - 0.06], rotY: Math.PI, width: 3.8, ratio: 0.5, y: 2.5 });
  c.kit.panel({ title: TEXT.gateEarly.title, kicker: TEXT.gateEarly.kicker, body: TEXT.gateEarly.body, color: 0xffc98a, pos: [-11.4, D / 2 - 0.06], rotY: Math.PI, width: 3.6, ratio: 0.54, y: 2.5 });
  // 다음 세대: x = −4 경계 바로 안쪽, 동쪽을 봄
  standPanel(c, { ...TEXT.gateNext, color: 0xffe0a8 }, NEXT_X + 0.2, 11.7, Math.PI / 2, 3.0);
  // 지금: x = 6 경계, 서쪽을 봄(기준 시점은 kicker 에)
  standPanel(c, { ...TEXT.gateNow, kicker: `${TEXT.gateNow.kicker} · ${TEXT.gateNow.asOf}`, color: 0x8fc4ff }, NOW_X + 0.45, 11.8, -Math.PI / 2, 3.0);
}

type Draw = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;

function line(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, col: string, lw = 4): void {
  g.strokeStyle = col;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

/** 도해 아래 띠: 글 칸을 한 줄로(칸마다 둥근 판) */
function bandChips(g: CanvasRenderingContext2D, items: string[], x: number, y: number, w: number, h: number, col: string): void {
  const n = items.length;
  const gap = w * 0.02;
  const cw = (w - gap * (n - 1)) / n;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  items.forEach((t, i) => {
    const cx = x + i * (cw + gap);
    g.fillStyle = '#10161f';
    roundRect(g, cx, y, cw, h, 14);
    g.fill();
    g.strokeStyle = col;
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#ffffff';
    let fs = Math.round(h * 0.34);
    g.font = `800 ${fs}px ${FONT}`;
    while (g.measureText(t).width > cw - 18 && fs > 12) {
      fs -= 2;
      g.font = `800 ${fs}px ${FONT}`;
    }
    g.fillText(t, cx + cw / 2, y + h / 2 + 1);
  });
}

/** 창업 세대 벽: 가운데 텔레비전, 둘레에 부품 이름표 넷 */
const drawEarlyWall: Draw = (g, x, y, w, h) => {
  const T = TEXT.wallEarly;
  const cx = x + w / 2;
  const cy = y + h * 0.4;
  // 텔레비전(나무 상자 + 둥근 화면)
  g.fillStyle = '#6e4526';
  roundRect(g, cx - w * 0.13, cy - h * 0.2, w * 0.26, h * 0.4, 16);
  g.fill();
  g.fillStyle = '#10161f';
  roundRect(g, cx - w * 0.1, cy - h * 0.16, w * 0.15, h * 0.32, 14);
  g.fill();
  g.fillStyle = '#7fe0b0';
  g.globalAlpha = 0.35;
  roundRect(g, cx - w * 0.095, cy - h * 0.15, w * 0.14, h * 0.3, 12);
  g.fill();
  g.globalAlpha = 1;
  g.fillStyle = '#c9a77c';
  for (let k = 0; k < 5; k++) g.fillRect(cx + w * 0.07, cy - h * 0.12 + k * h * 0.045, w * 0.04, h * 0.02);
  g.fillStyle = '#ffffff';
  g.font = `800 ${Math.round(h * 0.06)}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.fillText(T.center, cx, cy + h * 0.22);
  // 부품 이름표 넷 + 선
  const tags: [string, number, number, string][] = [
    [T.parts[0]!, x + w * 0.12, y + h * 0.1, '#7fe0b0'],
    [T.parts[1]!, x + w * 0.88, y + h * 0.1, '#9fd6ff'],
    [T.parts[2]!, x + w * 0.12, y + h * 0.66, '#5fd08a'],
    [T.parts[3]!, x + w * 0.88, y + h * 0.66, '#f0b27a']
  ];
  for (const [t, tx, ty, col] of tags) {
    line(g, tx, ty, tx > cx ? cx + w * 0.12 : cx - w * 0.12, tx > cx ? cy + (ty < cy ? -h * 0.05 : h * 0.1) : cy + (ty < cy ? -h * 0.05 : h * 0.1), col, 4);
    g.font = `800 ${Math.round(h * 0.07)}px ${FONT}`;
    const tw = g.measureText(t).width + 28;
    g.fillStyle = '#10161f';
    roundRect(g, tx - tw / 2, ty - h * 0.055, tw, h * 0.11, 14);
    g.fill();
    g.strokeStyle = col;
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#ffffff';
    g.textBaseline = 'middle';
    g.fillText(t, tx, ty + 2);
  }
  bandChips(g, T.band, x + w * 0.02, y + h * 0.84, w * 0.96, h * 0.14, '#ffc98a');
};

/** 다음 세대 벽: 왼쪽 판을 겹쳐 쌓기, 오른쪽 띠를 말기 */
const drawNextWall: Draw = (g, x, y, w, h) => {
  const T = TEXT.wallNext;
  const lx = x + w * 0.25;
  const rx = x + w * 0.75;
  const top = y + h * 0.1;
  // 쌓기: 전극(구리)과 유전체(옅은 갈색) 번갈아
  for (let i = 0; i < 9; i++) {
    const yy = top + 18 + i * h * 0.062;
    const even = i % 2 === 0;
    g.fillStyle = even ? '#b89a74' : '#c87533';
    const ww = even ? w * 0.34 : w * 0.3;
    g.fillRect(lx - w * 0.17, yy, ww, h * 0.042);
  }
  // 마주 보는 면 화살표
  line(g, lx + w * 0.19, top + h * 0.18, lx + w * 0.19, top + h * 0.34, '#4aa8ff', 5);
  // 말기: 소용돌이 띠
  g.strokeStyle = '#c87533';
  g.lineWidth = 7;
  g.beginPath();
  for (let a = 0; a < 7.5 * Math.PI; a += 0.12) {
    const r = h * 0.03 + a * h * 0.0095;
    const px = rx + Math.cos(a) * r;
    const py = top + h * 0.3 + Math.sin(a) * r;
    if (a === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.stroke();
  g.strokeStyle = '#8fc4ff';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(rx, top + h * 0.3, h * 0.27, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#ffffff';
  g.font = `800 ${Math.round(h * 0.06)}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.fillText(T.left, lx, top + h * 0.66);
  g.fillText(T.right, rx, top + h * 0.66);
  bandChips(g, T.band, x + w * 0.02, y + h * 0.84, w * 0.96, h * 0.14, '#c87533');
};

/** 지금 벽: 스마트폰·자동차 한 대에 들어가는 콘덴서 수 */
const drawNowWall: Draw = (g, x, y, w, h) => {
  const T = TEXT.wallNow;
  const blocks: [string, string, number, 'phone' | 'car'][] = [
    [T.phone, T.phoneN, x + w * 0.27, 'phone'],
    [T.car, T.carN, x + w * 0.73, 'car']
  ];
  for (const [label, num, cx, kind] of blocks) {
    const cy = y + h * 0.3;
    g.fillStyle = '#1a222d';
    g.strokeStyle = '#8fc4ff';
    g.lineWidth = 4;
    if (kind === 'phone') {
      roundRect(g, cx - h * 0.1, cy - h * 0.2, h * 0.2, h * 0.4, 18);
      g.fill();
      g.stroke();
      g.fillStyle = '#c87533';
      for (let i = 0; i < 12; i++) g.fillRect(cx - h * 0.07 + (i % 4) * h * 0.04, cy - h * 0.12 + Math.floor(i / 4) * h * 0.05, h * 0.026, h * 0.016);
    } else {
      roundRect(g, cx - h * 0.28, cy - h * 0.06, h * 0.56, h * 0.17, 16);
      g.fill();
      g.stroke();
      roundRect(g, cx - h * 0.17, cy - h * 0.17, h * 0.34, h * 0.13, 14);
      g.fill();
      g.stroke();
      g.fillStyle = '#3a4049';
      for (const dx of [-0.17, 0.17]) {
        g.beginPath();
        g.arc(cx + dx * h * 1.0, cy + h * 0.12, h * 0.055, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#c87533';
      for (let i = 0; i < 12; i++) g.fillRect(cx - h * 0.2 + (i % 6) * h * 0.07, cy - h * 0.03 + Math.floor(i / 6) * h * 0.05, h * 0.03, h * 0.018);
    }
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.font = `800 ${Math.round(h * 0.07)}px ${FONT}`;
    g.fillText(label, cx, y + h * 0.56);
    g.fillStyle = '#ffd9a8';
    g.font = `900 ${Math.round(h * 0.11)}px ${FONT}`;
    g.fillText(num, cx, y + h * 0.66);
  }
  g.fillStyle = '#9fb0c4';
  g.font = `700 ${Math.round(h * 0.052)}px ${FONT}`;
  g.textBaseline = 'bottom';
  g.textAlign = 'center';
  g.fillText(T.note, x + w / 2, y + h * 0.99);
};

/** 벽 패널 셋: 창업 세대(북쪽 벽), 다음 세대(남쪽 벽, 문 오른쪽), 지금(남쪽 벽 동쪽) */
function walls(c: Ctx): void {
  const A = TEXT.wallEarly;
  c.kit.panel({ title: A.title, kicker: A.kicker, body: A.body, color: 0xffc98a, pos: [-11.6, -D / 2 + 0.06], rotY: 0, width: 4.4, ratio: 0.64, y: 3.3, drawAt: 'bottom', draw: drawEarlyWall });
  const B = TEXT.wallNext;
  c.kit.panel({ title: B.title, kicker: B.kicker, body: B.body, color: PARTS_COLOR, pos: [3.5, D / 2 - 0.06], rotY: Math.PI, width: 3.6, ratio: 0.7, y: 3.2, drawAt: 'bottom', draw: drawNextWall });
  const C = TEXT.wallNow;
  c.kit.panel({ title: C.title, kicker: C.kicker, body: C.body, color: 0x8fc4ff, pos: [17.6, D / 2 - 0.06], rotY: Math.PI, width: 4.2, ratio: 0.62, y: 3.2, drawAt: 'bottom', draw: drawNowWall });
}

/** 서쪽 벽 부품 선반(이름 없는 형태 모형): 세 단 선반에 브라운관·기판·콘덴서·저항 모형을 줄지어 둔다 */
function shelfWall(c: Ctx): void {
  const x = X0 + 0.55;
  const z0 = -10.2;
  const z1 = 10.2;
  const len = z1 - z0;
  const zc = (z0 + z1) / 2;
  const post = c.M.frame;
  const board = c.M.plinth;
  for (const y of [0.45, 1.3, 2.15]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, len), board);
    b.position.set(x, y, zc);
    c.statics.add(b);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, len), c.M.glow);
    rim.position.set(x + 0.31, y + 0.03, zc);
    c.statics.add(rim);
  }
  for (let z = z0; z <= z1 + 0.01; z += 3.4) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.4, 0.06), post);
    p.position.set(x + 0.28, 1.2, z);
    c.statics.add(p);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.4, len), c.M.ink);
  back.position.set(X0 + 0.28, 1.2, zc);
  c.statics.add(back);
  // 칸마다 놓는 물건: 0 브라운관 유리(앞쪽 상자 + 깔때기 + 목), 1 기판, 2 큰 콘덴서(원통), 3 저항(작은 원통 묶음), 4 스피커 원판
  const kinds = [0, 1, 2, 3, 4, 2, 1, 0, 3, 4];
  const copper = c.M.copper;
  const glassy = c.P.get('pt:shelfGlass', () => new THREE.MeshStandardMaterial({ color: 0xaecbd8, transparent: true, opacity: 0.55, roughness: 0.15, metalness: 0.1, depthWrite: false }));
  [0.475, 1.325, 2.175].forEach((sy, row) => {
    for (let i = 0; i < 10; i++) {
      const z = z0 + 1.0 + i * 2.0;
      const k = kinds[(i + row * 3) % kinds.length]!;
      const px = x + 0.02;
      if (k === 0) {
        const s = row === 2 ? 0.55 : 0.8;
        const face = new THREE.Mesh(new THREE.BoxGeometry(0.06 * s, 0.36 * s, 0.48 * s), glassy);
        face.position.set(px - 0.2 * s, sy + 0.2 * s, z);
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.2 * s, 0.34 * s, 4, 1, true), glassy);
        cone.rotation.z = Math.PI / 2;
        cone.rotation.x = Math.PI / 4;
        cone.scale.set(1, 1, 1.25);
        cone.position.set(px - 0.03 * s, sy + 0.2 * s, z);
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.035 * s, 0.22 * s, 12), glassy);
        neck.rotation.z = Math.PI / 2;
        neck.position.set(px + 0.2 * s, sy + 0.2 * s, z);
        c.statics.add(face, cone, neck);
      } else if (k === 1) {
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.46), c.M.pcb);
        pcb.position.set(px, sy + 0.17, z);
        c.statics.add(pcb);
        for (let j = 0; j < 4; j++) {
          const comp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.07), j % 2 ? c.M.caseBlack : c.M.ceramic);
          comp.position.set(px + 0.035, sy + 0.08 + (j % 2) * 0.12, z - 0.15 + j * 0.1);
          c.statics.add(comp);
        }
      } else if (k === 2) {
        for (let j = 0; j < 3; j++) {
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.24 + j * 0.04, 14), j % 2 ? c.M.nickel : copper);
          cap.position.set(px, sy + 0.14 + j * 0.02, z - 0.16 + j * 0.16);
          c.statics.add(cap);
        }
      } else if (k === 3) {
        for (let j = 0; j < 6; j++) {
          const rs = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 8), j % 2 ? c.M.ceramic : c.M.copper);
          rs.rotation.x = Math.PI / 2;
          rs.position.set(px - 0.1 + (j % 3) * 0.1, sy + 0.04 + Math.floor(j / 3) * 0.045, z);
          c.statics.add(rs);
        }
      } else {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 20), c.M.caseBlack);
        sp.rotation.z = Math.PI / 2;
        sp.position.set(px - 0.15, sy + 0.2, z);
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.14, 0.05, 18), c.M.caseGrey);
        cone.rotation.z = Math.PI / 2;
        cone.position.set(px - 0.11, sy + 0.2, z);
        c.statics.add(sp, cone);
      }
    }
  });
  c.kit.collider.addBox(x + 0.05, zc, 0.52, len / 2 + 0.2);
}

/** 다음 세대 구역 남쪽 한가운데 쉼터: 긴 의자 둘(주 전시가 없는 자리를 채운다) */
function nextHall(c: Ctx): void {
  const wood = c.M.wood;
  for (const [bx, bz] of [
    [-1.2, 3.6],
    [-1.2, 0.2]
  ] as const) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 1.8), wood);
    seat.position.set(bx, 0.42, bz);
    c.statics.add(seat);
    for (const dz of [-0.7, 0.7]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.05), c.M.frame);
      leg.position.set(bx, 0.2, bz + dz);
      c.statics.add(leg);
    }
    c.kit.collider.addBox(bx, bz, 0.35, 1.0);
  }
}

/** 퀴즈 전시대: 쌓는 콘덴서 모형이 천천히 돈다 */
function quizStation(c: Ctx): THREE.Group {
  const [qx, qz] = QUIZ_POS;
  const h = 0.9;
  roundPlinth(c, qx, qz, 0.7, h, true);
  const spin = new THREE.Group();
  const pal = new Pal();
  const cap = miniCapacitor(PARTS_COLOR, pal).object;
  cap.scale.setScalar(1.35);
  spin.add(cap);
  mergeStatic(spin);
  spin.position.set(qx, h, qz);
  c.kit.root.add(spin);
  c.kit.station({ id: 'parts-quiz', title: TEXT.quiz.title, pos: [qx, qz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 1.8, quiz: TEXT.quiz.items });
  light(c, [qx + 1, H - 1.2, qz + 2], [qx, 1, qz], { intensity: 180, angle: 0.24, lens: 'mid' });
  return spin;
}

/**
 * 관 안내도(남쪽 벽 앞 선 패널, 남쪽을 봄). 구역이 다 지어진 뒤 불러 전시대 자리(kit.stations)를 점으로 찍는다.
 */
export function guidePanel(c: Ctx): void {
  const T = TEXT.guide;
  const gx = -7.2;
  const gz = 12.6;
  const pts = c.kit.stations.map((s) => s.spec.pos as [number, number]);
  c.kit.panel({
    title: T.title,
    kicker: T.kicker,
    body: T.body,
    color: PARTS_COLOR,
    pos: [gx, gz],
    rotY: 0,
    width: 3.0,
    ratio: 0.78,
    y: 1.75,
    drawAt: 'bottom',
    draw: (g, x, y, w, h) => {
      const sc = Math.min(w / W, h / D);
      const mw = W * sc;
      const mh = D * sc;
      const ox = x + (w - mw) / 2;
      const oy = y + (h - mh) / 2;
      const px = (wx: number): number => ox + (wx + W / 2) * sc;
      const pz = (wz: number): number => oy + (wz + D / 2) * sc;
      const bands: [number, number, string, string][] = [
        [X0, NEXT_X, 'rgba(255,201,138,0.28)', T.early],
        [NEXT_X, NOW_X, 'rgba(200,117,51,0.3)', T.next],
        [NOW_X, W / 2, 'rgba(143,196,255,0.3)', T.now]
      ];
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      for (const [a, b, col, label] of bands) {
        g.fillStyle = col;
        g.fillRect(px(a), oy, px(b) - px(a), mh);
        g.fillStyle = '#ffffff';
        g.font = `800 28px ${FONT}`;
        g.fillText(label, (px(a) + px(b)) / 2, oy + 26);
      }
      g.strokeStyle = css(PARTS_COLOR);
      g.lineWidth = 4;
      g.strokeRect(ox, oy, mw, mh);
      g.fillStyle = '#c9d3e2';
      g.font = `600 22px ${FONT}`;
      g.textBaseline = 'bottom';
      g.fillText(T.door, px(0), pz(D / 2) - 8);
      for (const [sx, sz] of pts) {
        g.fillStyle = css(PARTS_COLOR2);
        g.beginPath();
        g.arc(px(sx), pz(sz), 7, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#ffd23a';
      g.beginPath();
      g.arc(px(gx), pz(gz), 12, 0, Math.PI * 2);
      g.fill();
      g.textBaseline = 'top';
      g.font = `800 24px ${FONT}`;
      g.fillStyle = '#ffffff';
      g.fillText(T.here, px(gx), pz(gz) + 16);
    }
  });
  for (const dx of [-1.3, 1.3]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.035), c.M.frame);
    leg.position.set(gx + dx, 0.31, gz - 0.04);
    c.statics.add(leg);
  }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.06, 0.5), c.M.frame);
  foot.position.set(gx, 0.03, gz);
  c.statics.add(foot);
  c.kit.collider.addBox(gx, gz, 1.55, 0.3);
}

/** 양면 반투명 재질은 한 번에 그린다(three 는 양면 반투명을 뒷면·앞면 두 번 그린다) */
export function trimDrawCalls(root: THREE.Object3D): void {
  const seen = new Set<THREE.Material>();
  root.traverse((o) => {
    const mm = (o as THREE.Mesh).material;
    if (!mm) return;
    for (const m of Array.isArray(mm) ? mm : [mm]) {
      if (seen.has(m)) continue;
      seen.add(m);
      if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;
    }
  });
}
