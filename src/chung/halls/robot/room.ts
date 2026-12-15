// 로보틱스관 방 꾸밈(주인): 연구소 천장(빛 판 격자·케이블 통로), 구역 표지, 들어서는 자리의 입구 패널과 전시대 robotics-group,
// 벽 패널 넷(받침과 무게중심·발 디디는 순서·유압식과 전동식·넘어지며 배우기), 바닥 그림(길 안내·받침 예시·무대 고리), 퀴즈 전시대.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, light, canvasTex, roundPlinth, wordPanel, wordWrap, ROBOT_COLOR, ROBOT_INK, SAFETY } from './common';
import { TEXT } from './data';
import { FONT, css, roundRect } from '../../../musk/kit/text';
import { emissive } from '../../../musk/kit/mats';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H } from './zone';
import { Quad, SPOT_STYLE, quadMats } from './legs/quad';
import { Humanoid } from './legs/humanoid';
import { ATLAS, TABLE } from './legs/atlas';
import { PAD } from './legs/spot';
import { CONSOLE } from './legs/index';

const COOL = 0xdcefff;

export interface Decor {
  update(dt: number, t: number): void;
  dispose(): void;
}

export function buildRoomDecor(c: Ctx): Decor {
  ceiling(c);
  zoneSigns(c);
  entry(c);
  const g = groupStation(c);
  wallPanels(c);
  floorDecal(c);
  const quiz = quizStation(c);
  return {
    update(dt: number) {
      quiz.update(dt);
      void g;
    },
    dispose() {
      quiz.dispose();
    }
  };
}

/** 천장: 빛 판 격자 + 케이블 통로(방 전체 — 방은 주인 몫) */
function ceiling(c: Ctx): void {
  const lamp = c.P.get('rb:lamp', () => emissive(COOL, c.bright ? 2.2 : 3.2));
  const tray = c.P.get('rb:tray', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xb4bcc6 : 0x2b3138, metalness: 0.7, roughness: 0.45 }));
  const y = H - 0.25;
  for (let x = -17; x <= 17; x += 4.25)
    for (let z = -10; z <= 10; z += 5) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.5), lamp);
      p.position.set(x, y, z);
      c.statics.add(p);
      const f = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.6), tray);
      f.position.set(x, y + 0.04, z);
      c.statics.add(f);
    }
  // 케이블 통로(동서로 긴 사다리꼴 통) 둘
  for (const z of [-7.5, 7.5]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(W - 1, 0.12, 0.42), tray);
    t.position.set(0, H - 0.75, z);
    c.statics.add(t);
    for (let x = -18; x <= 18; x += 3) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.65, 4), tray);
      r.position.set(x, H - 0.4, z);
      c.statics.add(r);
    }
  }
  // 실제 빛: 방 전체에 은은한 차가운 점광 둘(빛 수가 많으면 셰이더가 무거워진다)
  const a = new THREE.PointLight(COOL, c.bright ? 120 : 260, 0, 1.4);
  a.position.set(-11, H - 1.2, 0);
  const b = new THREE.PointLight(COOL, c.bright ? 120 : 260, 0, 1.4);
  b.position.set(11, H - 1.2, 0);
  c.kit.root.add(a, b);
}

/** 구역 표지(천장에 매단 판, 남쪽을 봄) — 그리기 호출 1 */
function zoneSigns(c: Ctx): void {
  const spots: [number, number][] = [
    [-14.1, -2.7],
    [-14.5, 2.6],
    [-2.6, -6.2]
  ];
  const n = TEXT.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    TEXT.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#10161e';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(ROBOT_COLOR);
      g.fillRect(0, y0, 18, 256);
      g.fillStyle = '#9fd0ff';
      g.font = `800 56px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#ffffff';
      // 글이 길면 판 안에 들어오게 글자 크기를 줄인다(판 오른쪽 끝에서 잘리지 않게)
      let fs = 84;
      g.font = `900 ${fs}px ${FONT}`;
      while (fs > 52 && g.measureText(z.t).width > 1024 - 64 - 48) {
        fs -= 2;
        g.font = `900 ${fs}px ${FONT}`;
      }
      g.fillText(z.t, 64, y0 + 114 + (84 - fs) / 2);
    });
  });
  const geos: THREE.BufferGeometry[] = [];
  spots.forEach(([x, z], i) => {
    const geo = new THREE.PlaneGeometry(4.4, 1.1);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
    geo.translate(x, 5.2, z);
    geos.push(geo);
    const back = new THREE.Mesh(new THREE.BoxGeometry(4.46, 1.16, 0.04), c.M.frame);
    back.position.set(x, 5.2, z - 0.03);
    c.statics.add(back);
    for (const dx of [-1.9, 1.9]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, H - 5.75, 4), c.M.frame);
      w.position.set(x + dx, (H + 5.75) / 2, z - 0.03);
      c.statics.add(w);
    }
  });
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.4 }));
  geos.forEach((g) => g.dispose());
  c.kit.root.add(m);
}

/** 들어서는 자리 왼쪽 앞: 세워 둔 입구 패널(「지금」만 있는 관, 2026년 12월 기준) */
function entry(c: Ctx): void {
  const E = TEXT.entry;
  const x = -2.4;
  const z = 5.4;
  const yaw = 0.3;
  const wdt = 2.6;
  const g = c.kit.panel(wordPanel({
    title: E.title,
    kicker: E.kicker,
    body: E.body,
    color: ROBOT_COLOR,
    pos: [x, z],
    rotY: yaw,
    y: 1.75,
    width: wdt,
    ratio: 0.62,
    drawAt: 'bottom',
    draw: (gg, px, py, pw) => {
      gg.textBaseline = 'top';
      gg.textAlign = 'left';
      gg.fillStyle = '#9fd0ff';
      gg.font = `700 28px ${FONT}`;
      wordWrap(gg, E.asOf, pw).forEach((l, i) => gg.fillText(l, px, py + i * 38));
    }
  }));
  void g;
  // 받침 기둥 둘 + 바닥 발
  const post = c.M.frame;
  for (const dx of [-wdt / 2 + 0.2, wdt / 2 - 0.2]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.75, 0.08), post);
    p.position.set(x + Math.cos(yaw) * dx, 0.875, z - Math.sin(yaw) * dx - 0.06 * Math.cos(yaw));
    c.statics.add(p);
  }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(wdt - 0.2, 0.06, 0.5), post);
  foot.position.set(x, 0.03, z - 0.06);
  foot.rotation.y = yaw;
  c.statics.add(foot);
  c.kit.collider.addCircle(x, z, 0.9);
}

/** 전시대 robotics-group: 안내대 + 세워 둔 패널(지분 원그래프·연표 — 계획은 따로 표시) */
function groupStation(c: Ctx): void {
  const G = TEXT.group;
  const x = -6.6;
  const z = 6.3;
  const yaw = 0.45;
  c.kit.panel(wordPanel({
    title: G.panelTitle,
    kicker: G.kicker,
    body: G.desc[0],
    color: ROBOT_COLOR,
    pos: [x, z],
    rotY: yaw,
    y: 1.85,
    width: 3.0,
    ratio: 0.66,
    drawAt: 'right',
    draw: (g, px, py, pw, ph) => {
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      // 원그래프(인수했을 때의 지분)
      const r = Math.min(pw * 0.26, ph * 0.2);
      const cx = px + pw / 2;
      const cy = py + r + 34;
      g.fillStyle = '#cfe0f2';
      g.font = `800 22px ${FONT}`;
      g.fillText(G.pie, cx, py + 12);
      g.fillStyle = css(ROBOT_INK);
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.8);
      g.closePath();
      g.fill();
      g.fillStyle = '#56657a';
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, r, -Math.PI / 2 + Math.PI * 2 * 0.8, Math.PI * 1.5);
      g.closePath();
      g.fill();
      g.fillStyle = '#ffffff';
      g.font = `900 30px ${FONT}`;
      g.fillText('80%', cx + r * 0.2, cy + r * 0.25);
      g.font = `800 20px ${FONT}`;
      g.fillText('20%', cx - r * 0.55, cy - r * 0.55);
      g.font = `600 18px ${FONT}`;
      g.fillStyle = '#9fd0ff';
      g.fillText(G.pieA, cx, cy + r + 22);
      g.fillStyle = '#b8c2cf';
      g.fillText(G.pieB, cx, cy + r + 46);
      // 연표(아래, 세로)
      let yy = cy + r + 84;
      const step = (py + ph - yy) / G.steps.length;
      G.steps.forEach((s) => {
        g.textAlign = 'left';
        g.fillStyle = s.plan ? '#ffd27a' : '#9fd0ff';
        g.font = `900 22px ${FONT}`;
        g.fillText(s.y, px + 6, yy + 12);
        g.fillStyle = '#e6eefa';
        g.font = `600 19px ${FONT}`;
        const label = s.plan ? `${s.t} (${G.planTag})` : s.t;
        wordWrap(g, label, pw - 120).forEach((l, i) => g.fillText(l, px + 116, yy + 12 + i * 22));
        if (s.plan) {
          g.strokeStyle = '#ffd27a';
          g.setLineDash([5, 4]);
          g.lineWidth = 2;
          g.strokeRect(px + 2, yy - 2, pw - 4, step - 6);
          g.setLineDash([]);
        }
        yy += step;
      });
    }
  }));
  for (const dx of [-1.3, 1.3]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.85, 0.08), c.M.frame);
    p.position.set(x + Math.cos(yaw) * dx, 0.925, z - Math.sin(yaw) * dx - 0.06 * Math.cos(yaw));
    c.statics.add(p);
  }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.06, 0.5), c.M.frame);
  foot.position.set(x, 0.03, z - 0.06);
  foot.rotation.y = yaw;
  c.statics.add(foot);
  c.kit.collider.addCircle(x, z, 1.0);
  // 안내대
  const lx = x + Math.sin(yaw) * 1.05;
  const lz = z + Math.cos(yaw) * 1.05;
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.95, 0.26), c.M.plinth);
  post.position.set(lx, 0.475, lz);
  post.rotation.y = yaw;
  c.statics.add(post);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.46), c.M.plinthTop);
  top.position.set(lx, 1.0, lz);
  top.rotation.set(-0.35, yaw, 0, 'YXZ');
  c.statics.add(top);
  c.kit.collider.addCircle(lx, lz, 0.4);
  c.kit.station({ id: 'robotics-group', title: G.title, pos: [lx, lz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 1.7, desc: G.desc, view: { pos: [lx + Math.sin(yaw) * 2.6, 2.0, lz + Math.cos(yaw) * 2.6], target: [x, 1.8, z] } });
  light(c, [x + Math.sin(yaw) * 2.5, H - 0.25, z + Math.cos(yaw) * 2.5], [x, 1.7, z], { intensity: 320, angle: 0.42 });
  light(c, [-2.4 + 1.6, H - 0.25, 5.4 + 2.2], [-2.4, 1.6, 5.4], { intensity: 260, angle: 0.4 });
}

// ───────── 벽 패널 넷 ─────────

function wallPanels(c: Ctx): void {
  const S = TEXT.walls.support;
  // ① 서쪽 벽: 받침과 무게중심(네 가지 경우)
  c.kit.panel(wordPanel({
    title: S.title,
    kicker: S.kicker,
    body: S.body,
    color: ROBOT_COLOR,
    pos: [-W / 2 + 0.06, 0.4],
    rotY: Math.PI / 2,
    y: 2.6,
    width: 5.2,
    ratio: 0.5,
    drawAt: 'right',
    draw: (g, x, y, w, h) => drawSupportCases(g, x, y, w, h)
  }));
  light(c, [-W / 2 + 3.2, H - 0.25, 0.4], [-W / 2, 2.6, 0.4], { intensity: c.bright ? 170 : 230, angle: 0.55 });
  // ② 북쪽 벽(시험장 위): 발 디디는 순서
  const Gt = TEXT.walls.gait;
  c.kit.panel(wordPanel({
    title: Gt.title,
    kicker: Gt.kicker,
    body: Gt.body,
    color: ROBOT_COLOR,
    pos: [-14.2, -D / 2 + 0.06],
    rotY: 0,
    y: 3.7,
    width: 5.6,
    ratio: 0.42,
    drawAt: 'right',
    draw: (g, x, y, w, h) => drawGaitChart(g, x, y, w, h)
  }));
  light(c, [-14.2, H - 0.25, -D / 2 + 3.4], [-14.2, 3.7, -D / 2], { intensity: c.bright ? 170 : 230, angle: 0.5 });
  // ③ 남쪽 벽(액추에이터 탁자 뒤): 유압식과 전동식
  const Ac = TEXT.walls.act;
  c.kit.panel(wordPanel({
    title: Ac.title,
    kicker: Ac.kicker,
    body: Ac.body,
    color: ROBOT_COLOR,
    pos: [TABLE[0], D / 2 - 0.06],
    rotY: Math.PI,
    y: 2.55,
    width: 4.6,
    ratio: 0.46,
    drawAt: 'right',
    draw: (g, x, y, w, h) => drawActuators(g, x, y, w, h)
  }));
  // ④ 북쪽 벽(걷기 가르치기 조종대 뒤): 넘어지며 배우기 — 큰 화면
  const Lr = TEXT.walls.learn;
  c.kit.panel(wordPanel({
    title: Lr.title,
    kicker: Lr.kicker,
    body: Lr.body,
    color: 0x5fb4ff,
    pos: [CONSOLE[0], -D / 2 + 0.06],
    rotY: 0,
    y: 2.9,
    width: 6.4,
    ratio: 0.4,
    drawAt: 'right',
    draw: (g, x, y, w, h) => drawLearnGraph(g, x, y, w, h)
  }));
  light(c, [CONSOLE[0], H - 0.25, -D / 2 + 3.6], [CONSOLE[0], 2.8, -D / 2], { intensity: c.bright ? 190 : 260, angle: 0.55 });
}

/** 받침 네 경우: 네 발(버팀) · 세 발(버팀) · 두 발 대각선(빨리 바꿔 디디면 버팀) · 두 발 같은 쪽(기욺) */
function drawSupportCases(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const S = TEXT.walls.support;
  const cw = w / 2;
  const ch = h / 2;
  const cases: { feet: boolean[]; label: string; ok: string; good: boolean }[] = [
    { feet: [true, true, true, true], label: S.cases[0]!, ok: S.ok, good: true },
    { feet: [false, true, true, true], label: S.cases[1]!, ok: S.ok, good: true },
    { feet: [true, false, false, true], label: S.cases[2]!, ok: S.fast, good: true },
    { feet: [false, true, false, true], label: S.cases[3]!, ok: S.tip, good: false }
  ];
  cases.forEach((cs, i) => {
    const ox = x + (i % 2) * cw;
    const oy = y + Math.floor(i / 2) * ch;
    const mx = ox + cw / 2;
    const my = oy + ch / 2 - 24;
    // 발 자리(위에서 본 모습, 앞 = 위) — 아래 이름 글과 겹치지 않게 조금 위로
    const fx = cw * 0.16;
    const fy = ch * 0.21;
    const P: [number, number][] = [
      [mx - fx, my - fy],
      [mx + fx, my - fy],
      [mx - fx, my + fy],
      [mx + fx, my + fy]
    ];
    const on = P.filter((_p, k) => cs.feet[k]);
    // 받침
    const col = cs.good ? '#3cdc8a' : '#ff5040';
    g.beginPath();
    const order = [0, 1, 3, 2].filter((k) => cs.feet[k]);
    order.forEach((k, j) => (j ? g.lineTo(P[k]![0], P[k]![1]) : g.moveTo(P[k]![0], P[k]![1])));
    if (on.length >= 3) {
      g.closePath();
      g.fillStyle = col + '40';
      g.fill();
    }
    g.strokeStyle = col;
    g.lineWidth = 5;
    g.stroke();
    // 몸 윤곽
    g.strokeStyle = 'rgba(200,215,235,0.35)';
    g.lineWidth = 2;
    g.strokeRect(mx - fx * 0.8, my - fy * 1.3, fx * 1.6, fy * 2.6);
    P.forEach((p, k) => {
      g.beginPath();
      g.arc(p[0], p[1], 9, 0, Math.PI * 2);
      if (cs.feet[k]) {
        g.fillStyle = '#e6eefa';
        g.fill();
      } else {
        g.strokeStyle = '#ffb020';
        g.lineWidth = 3;
        g.stroke();
      }
    });
    // 무게중심(가운데)
    g.fillStyle = '#ff3030';
    g.beginPath();
    g.arc(mx, my, 8, 0, Math.PI * 2);
    g.fill();
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillStyle = '#ffffff';
    g.font = `800 20px ${FONT}`;
    g.fillText(cs.label, mx, oy + ch - 50);
    g.fillStyle = col;
    g.font = `700 17px ${FONT}`;
    g.fillText(cs.ok, mx, oy + ch - 26);
  });
}

/** 발 디디는 순서 막대 그림(디딘 동안 = 막대): 한 발씩(위) · 대각선 두 발씩(아래) */
function drawGaitChart(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const Gt = TEXT.walls.gait;
  const cols = ['#ff9f1c', '#2ec4b6', '#e71d36', '#7b6cf6'];
  const block = (oy: number, bh: number, title: string, phase: number[], sigma: number): void => {
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.font = `800 20px ${FONT}`;
    g.fillText(title, x, oy);
    const rowH = (bh - 30) / 4;
    const lx = x + 90;
    const lw = w - 96;
    for (let i = 0; i < 4; i++) {
      const ry = oy + 28 + i * rowH;
      g.fillStyle = '#b8c2cf';
      g.font = `600 15px ${FONT}`;
      g.textBaseline = 'middle';
      g.fillText(Gt.rows[i]!, x, ry + rowH / 2);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(lx, ry + 3, lw, rowH - 6);
      // 두 주기
      for (let k = 0; k < 2; k++) {
        const s0 = (k + phase[i]! + sigma) / 2;
        const s1 = (k + phase[i]! + 1) / 2;
        const draw = (a: number, b: number): void => {
          const aa = Math.max(0, a);
          const bb = Math.min(1, b);
          if (bb > aa) {
            g.fillStyle = cols[i]!;
            g.fillRect(lx + aa * lw, ry + 4, (bb - aa) * lw, rowH - 8);
          }
        };
        draw(s0, s1);
        draw(s0 - 1, s1 - 1);
      }
    }
  };
  const half = (h - 24) / 2;
  block(y, half, Gt.walk, [0, 0.5, 0.75, 0.25], 0.25);
  block(y + half + 6, half, Gt.trot, [0, 0.5, 0.5, 0], 0.5);
  g.textAlign = 'right';
  g.textBaseline = 'top';
  g.fillStyle = '#9fb0c6';
  g.font = `600 15px ${FONT}`;
  g.fillText(Gt.time, x + w, y + h - 16);
}

/** 유압식(펌프 → 밸브 → 실린더) / 전동식(전동기 → 감속기 → 관절) 블록 그림 */
function drawActuators(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const A = TEXT.walls.act;
  const row = (oy: number, title: string, color: string, boxes: string[]): void => {
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillStyle = color;
    g.font = `900 22px ${FONT}`;
    g.fillText(title, x, oy);
    const bw = (w - 40) / boxes.length;
    boxes.forEach((b, i) => {
      const bx = x + i * (bw + 20);
      const by = oy + 34;
      const bh = h / 2 - 60;
      g.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(g, bx, by, bw - 4, bh, 10);
      g.fill();
      g.strokeStyle = color;
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = '#ffffff';
      g.font = `800 19px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(b, bx + bw / 2 - 2, by + bh / 2);
      if (i < boxes.length - 1) {
        g.fillStyle = color;
        g.beginPath();
        const ax = bx + bw - 2;
        const ay = by + bh / 2;
        g.moveTo(ax, ay - 9);
        g.lineTo(ax + 16, ay);
        g.lineTo(ax, ay + 9);
        g.closePath();
        g.fill();
      }
      g.textAlign = 'left';
      g.textBaseline = 'top';
    });
  };
  row(y, A.hydro, '#ffb020', [A.pump, A.valve, A.piston, A.joint]);
  row(y + h / 2 + 4, A.elec, '#5fb4ff', [A.motor, A.gear, A.joint]);
}

/** 넘어지며 배우기: 시도할수록 간 거리가 늘어나는 예시 그래프(넘어짐 ✕) — 숫자 없는 모양 그림 */
function drawLearnGraph(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const L = TEXT.walls.learn;
  const x0 = x + 30;
  const y0 = y + h - 40;
  const gw = w - 40;
  const gh = h - 70;
  g.strokeStyle = 'rgba(200,215,235,0.6)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x0, y0 - gh);
  g.lineTo(x0, y0);
  g.lineTo(x0 + gw, y0);
  g.stroke();
  const n = 16;
  const bw = gw / n;
  let best = 0;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const k = Math.min(1, 0.08 + (i / (n - 1)) * 0.95 * (0.7 + 0.3 * Math.sin(i * 2.3)));
    const ok = i >= n - 3;
    const v = ok ? 1 : k * 0.9;
    best = Math.max(best, v);
    g.fillStyle = ok ? '#3cdc8a' : '#5f86b0';
    g.fillRect(x0 + i * bw + 3, y0 - gh * v, bw - 6, gh * v);
    if (!ok) {
      g.strokeStyle = '#ff5040';
      g.lineWidth = 3;
      const cx = x0 + i * bw + bw / 2;
      const cy = y0 - gh * v - 12;
      g.beginPath();
      g.moveTo(cx - 6, cy - 6);
      g.lineTo(cx + 6, cy + 6);
      g.moveTo(cx + 6, cy - 6);
      g.lineTo(cx - 6, cy + 6);
      g.stroke();
    }
    pts.push([x0 + i * bw + bw / 2, y0 - gh * best]);
  }
  g.strokeStyle = '#ffb020';
  g.lineWidth = 3;
  g.beginPath();
  pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
  g.stroke();
  g.fillStyle = '#9fb0c6';
  g.font = `600 16px ${FONT}`;
  g.textBaseline = 'top';
  g.textAlign = 'right';
  g.fillText(L.x, x0 + gw, y0 + 8);
  g.textAlign = 'left';
  g.textBaseline = 'bottom';
  g.fillText(L.y, x0 + 6, y0 - gh - 4);
  g.textBaseline = 'top';
  g.fillStyle = '#ff5040';
  g.fillText(`✕ ${L.fall}`, x0 + 6, y0 + 8);
  g.fillStyle = '#3cdc8a';
  g.fillText(`■ ${L.ok}`, x0 + 100, y0 + 8);
}

// ───────── 바닥 그림(주인 구역 x −20~4) ─────────

function floorDecal(c: Ctx): void {
  const X0 = -W / 2;
  const X1 = 4;
  const Z0 = -D / 2;
  const Z1 = D / 2;
  const pw = 2048;
  const ph = 2048;
  const sx = pw / (X1 - X0);
  const sz = ph / (Z1 - Z0);
  const P = (x: number, z: number): [number, number] => [(x - X0) * sx, (z - Z0) * sz];
  const ink = c.bright ? 'rgba(61,127,196,0.55)' : 'rgba(143,196,255,0.4)';
  const inkSoft = c.bright ? 'rgba(61,127,196,0.25)' : 'rgba(143,196,255,0.16)';
  const tex = canvasTex(pw, ph, (g) => {
    g.clearRect(0, 0, pw, ph);
    // 걷는 길 안내(점선 띠)
    const lane = (pts: [number, number][]): void => {
      g.strokeStyle = inkSoft;
      g.lineWidth = 0.9 * sx;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      pts.forEach(([x, z], i) => {
        const [px, pz] = P(x, z);
        if (i) g.lineTo(px, pz);
        else g.moveTo(px, pz);
      });
      g.stroke();
      g.strokeStyle = ink;
      g.lineWidth = 0.06 * sx;
      g.setLineDash([0.35 * sx, 0.3 * sx]);
      g.stroke();
      g.setLineDash([]);
    };
    lane([
      [0, 10],
      [-1.2, 3],
      [-3.4, -1.2],
      [-3.0, -6.8]
    ]);
    lane([
      [-1.2, 3],
      [-8.2, 2.4],
      [-11.8, 5.2],
      [-12.6, 8.6]
    ]);
    lane([
      [-8.2, 2.4],
      [-10.5, -1.4],
      [-16.5, -1.6]
    ]);
    // 무대 둘레 고리(사람형 로봇)
    const [ax, az] = P(ATLAS[0], ATLAS[1]);
    for (let k = 0; k < 3; k++) {
      g.strokeStyle = k === 0 ? ink : inkSoft;
      g.lineWidth = (k === 0 ? 0.08 : 0.04) * sx;
      g.beginPath();
      g.ellipse(ax, az, (1.6 + k * 0.35) * sx, (1.6 + k * 0.35) * sz, 0, 0, Math.PI * 2);
      g.stroke();
    }
    // 밀어 보기 받침 둘레 화살표 고리
    const [px0, pz0] = P(PAD[0], PAD[1]);
    g.strokeStyle = ink;
    g.lineWidth = 0.05 * sx;
    g.setLineDash([0.2 * sx, 0.18 * sx]);
    g.beginPath();
    g.ellipse(px0, pz0, 2.0 * sx, 2.0 * sz, 0, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    // 받침 예시(서쪽 벽 패널 앞 바닥): 네 발 · 세 발 · 두 발
    const S = TEXT.walls.support;
    const ex = [-1.6, 0.4, 2.4];
    ex.forEach((ez, i) => {
      const cx = -17.6;
      const cz = ez;
      const fx = 0.32;
      const fz = 0.2;
      const feet: [number, number][] = [
        [cx + fx, cz - fz],
        [cx + fx, cz + fz],
        [cx - fx, cz - fz],
        [cx - fx, cz + fz]
      ];
      const use = i === 0 ? [0, 1, 3, 2] : i === 1 ? [1, 3, 2] : [0, 3];
      // 네 발·세 발은 초록(버팀), 대각선 두 발은 주황(빨리 바꿔 디뎌야 버팀) — 벽 패널과 같은 뜻
      const col = i < 2 ? '#2bb673' : '#e8930c';
      g.beginPath();
      use.forEach((k, j) => {
        const [px, pz] = P(feet[k]![0], feet[k]![1]);
        if (j) g.lineTo(px, pz);
        else g.moveTo(px, pz);
      });
      if (use.length >= 3) {
        g.closePath();
        g.fillStyle = 'rgba(60,220,138,0.28)';
        g.fill();
      }
      g.strokeStyle = col;
      g.lineWidth = 0.05 * sx;
      g.stroke();
      feet.forEach(([fx2, fz2], k) => {
        const [px, pz] = P(fx2, fz2);
        g.beginPath();
        g.arc(px, pz, 0.07 * sx, 0, Math.PI * 2);
        if (use.includes(k)) {
          g.fillStyle = c.bright ? '#2a3442' : '#dfe8f3';
          g.fill();
        } else {
          g.strokeStyle = '#ffb020';
          g.lineWidth = 0.025 * sx;
          g.stroke();
        }
      });
      const [mx, mz] = P(cx, cz);
      g.fillStyle = '#ff3030';
      g.beginPath();
      g.arc(mx, mz, 0.06 * sx, 0, Math.PI * 2);
      g.fill();
      // 글: 서쪽 벽 패널을 보고 선 관람객(서쪽을 봄)이 바로 읽게 돌려 쓴다(글 위쪽 = 서쪽)
      g.save();
      const [tx, tz] = P(cx + 0.62, cz);
      g.translate(tx, tz);
      g.rotate(-Math.PI / 2);
      g.fillStyle = c.bright ? '#1b2230' : '#eaf1ff';
      g.font = `800 ${Math.round(0.16 * sx)}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(S.cases[i]!, 0, 0);
      if (i === 2) {
        g.fillStyle = col;
        g.font = `700 ${Math.round(0.11 * sx)}px ${FONT}`;
        g.fillText(S.fast, 0, 0.2 * sx);
      }
      g.restore();
    });
    // 시험장 앞 경계 노랑 띠는 시험장 바닥이 그린다. 걷기 가르치기 조종대 앞: 출발선 그림
    const [cx2, cz2] = P(CONSOLE[0], CONSOLE[1] + 1.3);
    g.fillStyle = c.bright ? 'rgba(61,127,196,0.3)' : 'rgba(95,180,255,0.22)';
    g.fillRect(cx2 - 1.4 * sx, cz2 - 0.05 * sz, 2.8 * sx, 0.1 * sz);
    void SAFETY;
  });
  const geo = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.position.set((X0 + X1) / 2, 0.004, (Z0 + Z1) / 2);
  m.renderOrder = 1;
  c.kit.root.add(m);
}

// ───────── 퀴즈 전시대: 작은 네 발 로봇과 사람형 로봇 모형(1/4)이 천천히 돈다 ─────────

function quizStation(c: Ctx): { update(dt: number): void; dispose(): void } {
  const qx = -7.2;
  const qz = 10.4;
  const h = 0.9;
  roundPlinth(c, qx, qz, 0.75, h, true);
  const spin = new THREE.Group();
  spin.position.set(qx, h, qz);
  c.kit.root.add(spin);
  const q = new Quad(SPOT_STYLE, quadMats(), 'quiz-quad', true);
  const qs = new THREE.Group();
  qs.scale.setScalar(0.32);
  qs.position.set(0.25, 0, 0);
  qs.add(q.group);
  q.stand(new THREE.Vector3(0, 0, 0), Math.PI / 2);
  spin.add(qs);
  const hm = new Humanoid(quadMats(), true);
  const hs = new THREE.Group();
  hs.scale.setScalar(0.3);
  hs.position.set(-0.28, 0, 0);
  hs.add(hm.group);
  spin.add(hs);
  c.kit.station({ id: 'quiz', title: TEXT.quiz.title, pos: [qx, qz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.5, bubbleY: 1.9, quiz: TEXT.quiz.items });
  light(c, [qx + 1, H - 0.25, qz - 2], [qx, 1.1, qz], { intensity: 220, angle: 0.22 });
  return {
    update(dt: number) {
      spin.rotation.y += dt * 0.25;
    },
    dispose() {
      q.dispose();
      hm.dispose();
    }
  };
}
