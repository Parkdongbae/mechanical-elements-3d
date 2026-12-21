// 조선관 자리 지키기 구역(주인, x −17.5~−1, 안쪽(북쪽) 끝): 전시대 셋.
//  ship-dp-why(시추선 수조) · ship-force-add(힘 화살표 판) · ship-dp ★(받침 위 작은 바다 + 전용 장면 체험).
// 벽 패널: 수조 위 북쪽 벽(줄 방식과 추진기 방식), 힘 판 옆 선 패널(합력 만들기), 북쪽 벽 오른쪽(구멍 위에 머무는 힘).
// 움직이지 않는 이름표는 모두 모아 한 장(tagSheet, 그리기 호출 1)으로 만든다.

import * as THREE from 'three';
import { FONT } from '../../../../musk/kit/text';
import { type Ctx, type TagItem, tagSheet, roundPlinth, light, SHIP_COLOR, SHIP_COLOR2, F_WIND, F_WAVE, F_CURR, F_SUM, F_THR, SEA_TOP } from '../common';
import { WEST } from '../data';
import { ROOM_D } from '../zone';
import { standPanel } from '../room';
import { buildWhy, POOL_C } from './why';
import { buildAdd, ADD_POS } from './add';
import { DpExperience } from './scene';
import { buildDrillship } from './ship';
import { makeArrow } from './arrows';

type Upd = { update(dt: number, t: number): void };
export const DP_POS: [number, number] = [-3.0, -9.4];

type Draw = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;

const col = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

function arrow(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, lw = 6, head = 16): void {
  const a = Math.atan2(y2 - y1, x2 - x1);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2 - Math.cos(a) * head * 0.6, y2 - Math.sin(a) * head * 0.6);
  g.stroke();
  g.beginPath();
  g.moveTo(x2, y2);
  g.lineTo(x2 - Math.cos(a - 0.45) * head, y2 - Math.sin(a - 0.45) * head);
  g.lineTo(x2 - Math.cos(a + 0.45) * head, y2 - Math.sin(a + 0.45) * head);
  g.closePath();
  g.fill();
}

/** 옆에서 본 시추선 그림(왼쪽 고물, 오른쪽 뱃머리): 물 아래 빨강, 물 위 회색, 시추탑, 선실 */
function sideShip(g: CanvasRenderingContext2D, cx: number, wy: number, len: number): void {
  const h = len * 0.1;
  const dr = h * 0.55;
  g.fillStyle = '#9c2f26';
  g.beginPath();
  g.moveTo(cx - len / 2, wy);
  g.lineTo(cx - len / 2 + len * 0.04, wy + dr);
  g.lineTo(cx + len * 0.34, wy + dr);
  g.lineTo(cx + len / 2, wy);
  g.closePath();
  g.fill();
  g.fillStyle = '#6f7b88';
  g.fillRect(cx - len / 2, wy - (h - dr), len, h - dr);
  g.fillStyle = '#eceff2';
  g.fillRect(cx + len * 0.2, wy - h - len * 0.06, len * 0.14, len * 0.06);
  g.strokeStyle = '#e8641f';
  g.lineWidth = 4;
  const tx = cx - len * 0.02;
  g.beginPath();
  g.moveTo(tx - len * 0.035, wy - h);
  g.lineTo(tx - len * 0.012, wy - h - len * 0.3);
  g.moveTo(tx + len * 0.035, wy - h);
  g.lineTo(tx + len * 0.012, wy - h - len * 0.3);
  g.stroke();
  for (let k = 1; k < 6; k++) {
    const yy = wy - h - (len * 0.3 * k) / 6;
    g.beginPath();
    g.moveTo(tx - len * (0.035 - 0.023 * (k / 6)), yy);
    g.lineTo(tx + len * (0.035 - 0.023 * (k / 6)), yy);
    g.stroke();
  }
}

/** 벽 ⑥: 줄 방식(왼쪽) · 추진기 방식(오른쪽) 옆면 도해 */
const drawWhy: Draw = (g, x, y, w, h) => {
  const T = WEST.why;
  const half = w / 2;
  for (let side = 0; side < 2; side++) {
    const cx = x + half * side + half / 2;
    const wy = y + h * 0.42;
    g.fillStyle = 'rgba(40,140,200,0.35)';
    g.fillRect(x + half * side + 6, wy, half - 12, h * 0.5);
    g.fillStyle = '#8c7d5c';
    g.fillRect(x + half * side + 6, y + h * 0.9, half - 12, h * 0.04);
    sideShip(g, cx, wy, half * 0.74);
    g.strokeStyle = '#5be07a';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(cx - half * 0.02, wy + half * 0.05);
    g.lineTo(cx - half * 0.02, y + h * 0.9);
    g.stroke();
    arrow(g, x + half * side + half * 0.06, y + h * 0.26, x + half * side + half * 0.3, y + h * 0.26, col(F_SUM), 7, 18);
    if (side === 0) {
      g.strokeStyle = '#d8dee6';
      g.lineWidth = 4;
      for (const dx of [-0.3, 0.3]) {
        g.beginPath();
        g.moveTo(cx + half * dx, wy + half * 0.05);
        g.lineTo(cx + half * dx * 1.5, y + h * 0.9);
        g.stroke();
      }
    } else {
      g.strokeStyle = 'rgba(223,244,255,0.9)';
      g.lineWidth = 4;
      for (const dx of [-0.25, 0.25])
        for (let k = 0; k < 3; k++) {
          g.beginPath();
          g.moveTo(cx + half * dx, wy + half * 0.1 + k * 8);
          g.lineTo(cx + half * (dx + 0.12), wy + half * 0.1 + k * 8 + 2);
          g.stroke();
        }
    }
    arrow(g, cx + half * 0.1, y + h * 0.74, cx - half * 0.14, y + h * 0.74, '#5be07a', 7, 18);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.font = `800 ${Math.round(h * 0.07)}px ${FONT}`;
    const t = side === 0 ? T.wallLeft : T.wallRight;
    const parts = t.split(': ');
    g.fillText(parts[0]!, cx, y + h * 0.02);
    g.font = `600 ${Math.round(h * 0.052)}px ${FONT}`;
    g.fillText(parts[1] ?? '', cx, y + h * 0.1);
  }
  g.strokeStyle = 'rgba(255,255,255,0.4)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x + half, y + h * 0.02);
  g.lineTo(x + half, y + h * 0.96);
  g.stroke();
};

/** 벽 ⑦: 화살표 머리에 다음 꼬리를 이어 합력 */
const drawAdd: Draw = (g, x, y, w, h) => {
  const T = WEST.add;
  const p = (u: number, v: number): [number, number] => [x + w * u, y + h * v];
  const a0 = p(0.12, 0.72);
  const a1 = p(0.34, 0.5);
  const a2 = p(0.55, 0.62);
  const a3 = p(0.8, 0.3);
  arrow(g, a0[0], a0[1], a1[0], a1[1], col(F_WIND), 8, 20);
  arrow(g, a1[0], a1[1], a2[0], a2[1], col(F_WAVE), 8, 20);
  arrow(g, a2[0], a2[1], a3[0], a3[1], col(F_CURR), 8, 20);
  g.setLineDash([14, 10]);
  arrow(g, a0[0], a0[1], a3[0], a3[1], col(F_SUM), 9, 24);
  g.setLineDash([]);
  g.font = `800 ${Math.round(h * 0.08)}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const lab = (t: string, u: number, v: number, c: string): void => {
    g.fillStyle = c;
    g.fillText(t, ...p(u, v));
  };
  lab(T.wallNames[0]!, 0.18, 0.5, col(F_WIND));
  lab(T.wallNames[1]!, 0.45, 0.4, col(F_WAVE));
  lab(T.wallNames[2]!, 0.7, 0.55, col(F_CURR));
  lab(T.wallNames[3]!, 0.5, 0.2, col(F_SUM));
};

/** 벽 ⑧: 바다의 합력(주황)과 크기가 같고 방향이 반대인 추진기 합력(초록) → 합 0 */
const drawBalance: Draw = (g, x, y, w, h) => {
  const T = WEST.dp;
  const cx = x + w / 2;
  const cy = y + h * 0.5;
  g.strokeStyle = 'rgba(255,255,255,0.5)';
  g.lineWidth = 4;
  g.setLineDash([10, 8]);
  g.beginPath();
  g.arc(cx, cy, h * 0.36, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  sideShip(g, cx, cy + h * 0.02, w * 0.4);
  arrow(g, cx - w * 0.36, cy - h * 0.22, cx - w * 0.06, cy - h * 0.22, col(F_SUM), 9, 22);
  arrow(g, cx + w * 0.36, cy + h * 0.3, cx + w * 0.06, cy + h * 0.3, col(F_THR), 9, 22);
  g.fillStyle = '#ffffff';
  g.font = `800 ${Math.round(h * 0.09)}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(`${T.tagSum} = 0`, cx, y + h * 0.93);
};

export function buildDp(c: Ctx): Upd {
  const list: Upd[] = [];
  const tags: TagItem[] = [];
  const add = (f: () => Upd | void, name: string): void => {
    try {
      const r = f();
      if (r) list.push(r);
    } catch (e) {
      console.error(`[ship] ${name} 전시를 짓지 못했어요`, e);
    }
  };
  add(() => buildWhy(c, tags), 'dp-why');
  add(() => buildAdd(c, tags), 'force-add');
  add(() => buildDpStation(c, tags), 'dp');
  walls(c);
  if (tags.length) {
    const sheet = tagSheet(tags, 0.062);
    sheet.name = 'ship:dpTags';
    c.kit.root.add(sheet);
  }
  return {
    update(dt, t) {
      for (const u of list) u.update(dt, t);
    }
  };
}

/** ★ 전시대: 받침 위 작은 바다(과녁 원·시추선·힘 화살표) — 천천히 밀려나다 되밀리는 모습을 되풀이 */
function buildDpStation(c: Ctx, tags: TagItem[]): Upd {
  const T = WEST.dp;
  const [px, pz] = DP_POS;
  const h = 0.95;
  roundPlinth(c, px, pz, 1.25, h, true);
  const sea = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.05, 48), new THREE.MeshStandardMaterial({ color: SEA_TOP, roughness: 0.25, metalness: 0.1 }));
  sea.position.set(px, h + 0.03, pz);
  c.statics.add(sea);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.66, 48), new THREE.MeshBasicMaterial({ color: 0x5be07a }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(px, h + 0.06, pz);
  c.statics.add(ring);
  const mk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 12), new THREE.MeshBasicMaterial({ color: 0xffc23a }));
  mk.position.set(px, h + 0.065, pz);
  c.statics.add(mk);
  const sh = buildDrillship(c.P, c.bright, 1.1);
  const g = new THREE.Group();
  g.add(sh.group);
  sh.group.position.y = -sh.dims.draft * 0.3;
  g.position.set(px, h + 0.06, pz);
  c.kit.root.add(g);
  const aS = makeArrow(F_SUM, 0.018);
  const aT = makeArrow(F_THR, 0.018);
  c.kit.root.add(aS.group, aT.group);
  tags.push({ text: '★', pos: [px, h + 0.95, pz], yaw: 0, color: SHIP_COLOR2 }, { text: T.tagScale, pos: [px, 0.14, pz + 1.55], yaw: 0, pitch: 0.55, color: 0x8a9aa0 });
  const scene = new DpExperience(c);
  c.kit.station({ id: 'ship-dp', title: T.title, pos: [px, pz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.4, bubbleY: 2.3, verb: '체험하기', experience: scene, desc: T.desc });
  light(c, [px + 0.8, 10.6, pz + 2.6], [px, h, pz], { intensity: 900, angle: 0.2, lens: 'mid', color: 0xeaf4ff });
  return {
    update(_dt, t) {
      const cyc = (t % 8) / 8;
      const d = cyc < 0.5 ? cyc * 2 : 1 - (cyc - 0.5) * 2;
      g.position.set(px + 0.1 + d * 0.25, h + 0.06 + Math.sin(t * 1.4) * 0.004, pz - d * 0.18);
      g.rotation.y = Math.PI / 2 - 0.4;
      const y = h + 0.32;
      aS.set(px - 0.3, pz + 0.24, 0.42 * (0.4 + d * 0.6), -0.3 * (0.4 + d * 0.6), y);
      aT.set(px + 0.35, pz - 0.1, -0.42 * d, 0.3 * d, y);
    }
  };
}

function walls(c: Ctx): void {
  const W = WEST.why;
  c.kit.panel({ title: W.wallTitle, kicker: W.wallKicker, body: W.wallBody, color: SHIP_COLOR, pos: [POOL_C[0], -ROOM_D / 2 + 0.06], rotY: 0, width: 6.4, ratio: 0.52, y: 7.4, drawAt: 'bottom', draw: drawWhy });
  const D = WEST.dp;
  c.kit.panel({ title: D.wallTitle, kicker: D.wallKicker, body: D.wallBody, color: SHIP_COLOR2, pos: [DP_POS[0] - 0.4, -ROOM_D / 2 + 0.06], rotY: 0, width: 3.6, ratio: 0.7, y: 6.2, drawAt: 'bottom', draw: drawBalance });
  const A = WEST.add;
  standPanel(c, { title: A.wallTitle, kicker: A.wallKicker, body: A.wallBody, color: SHIP_COLOR, draw: drawAdd }, ADD_POS[0] + 3.4, ADD_POS[1], -Math.PI / 2, 2.8, 0.75, 1.75);
}
