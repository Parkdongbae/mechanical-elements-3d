// 구역 벽 패널(도해는 코드로, 글자 기준선은 직접 지정): 진공 흡착 · 어깨 힘 그래프 · 걸음의 박자 · 편심 바퀴 · 카메라와 라이다 · 달이.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { Bag, C } from './parts';
import { OTHERS } from './data';
import { wordPanel } from '../common';
import { torqueBefore, torqueAfter } from './shoulder';

const COOL = 0x6fb4e8;
const NORTH_Z = -12.94;
const EAST_X = 19.94;
const SOUTH_Z = 12.94;

type G = CanvasRenderingContext2D;

function txt(g: G, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', weight = 700): void {
  g.textBaseline = 'alphabetic';
  g.textAlign = align;
  g.font = `${weight} ${size}px ${FONT}`;
  g.fillStyle = color;
  g.fillText(s, x, y);
  g.textAlign = 'left';
}

function arrow(g: G, x0: number, y0: number, x1: number, y1: number, color: string, w = 9): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const hl = w * 2.6;
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1 - Math.cos(a) * hl * 0.6, y1 - Math.sin(a) * hl * 0.6);
  g.stroke();
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - Math.cos(a - 0.45) * hl, y1 - Math.sin(a - 0.45) * hl);
  g.lineTo(x1 - Math.cos(a + 0.45) * hl, y1 - Math.sin(a + 0.45) * hl);
  g.closePath();
  g.fill();
}

function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// ── 진공 흡착 ──
function drawVacuum(g: G, x: number, y: number, w: number, h: number): void {
  const P = OTHERS.logistics.panel;
  const bx = x + w * 0.56;
  const bw = w * 0.3;
  const by = y + h * 0.1;
  const bh = h * 0.78;
  // 상자
  g.fillStyle = '#c99a62';
  roundRect(g, bx, by, bw, bh, 10);
  g.fill();
  g.fillStyle = '#e8d3ae';
  g.fillRect(bx + bw * 0.45, by, bw * 0.1, bh);
  // 판(ㄷ자 — 상자 쪽이 열림) + 안쪽 빈 공간
  const px = x + w * 0.44;
  const pw = w * 0.12;
  const py = y + h * 0.28;
  const ph = h * 0.44;
  g.fillStyle = '#8a97a6';
  roundRect(g, px, py, pw * 0.28, ph, 8);
  g.fill();
  g.fillRect(px, py, pw, ph * 0.12);
  g.fillRect(px, py + ph * 0.88, pw, ph * 0.12);
  g.fillStyle = 'rgba(8,16,28,0.9)';
  g.fillRect(px + pw * 0.28, py + ph * 0.12, pw * 0.72, ph * 0.76);
  // 알갱이: 바깥은 많이, 안쪽은 적게
  const r = rng(7);
  g.fillStyle = '#7fd3ff';
  for (let i = 0; i < 90; i++) {
    const dx = x + 8 + r() * (w * 0.55 - 20);
    const dy = y + 8 + r() * (h - 16);
    if (dx > px - 4 && dy > py && dy < py + ph) continue;
    g.beginPath();
    g.arc(dx, dy, 5, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 40; i++) {
    const dx = bx + bw + 8 + r() * (x + w - bx - bw - 16);
    const dy = y + 8 + r() * (h - 16);
    g.beginPath();
    g.arc(dx, dy, 5, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#ffd36b';
  for (const [ax, ay] of [[0.5, 0.45], [0.53, 0.55]] as const) {
    g.beginPath();
    g.arc(px + pw * ax + pw * 0.2, py + ph * ay, 5, 0, Math.PI * 2);
    g.fill();
  }
  // 압력 화살표
  for (const k of [0.34, 0.5, 0.66]) arrow(g, x + w * 0.2, y + h * k, px - 8, y + h * k, '#2f9bff', 10);
  arrow(g, x + w, y + h * 0.5, bx + bw + 8, y + h * 0.5, '#2f9bff', 10);
  txt(g, P.push, x + w * 0.02, y + h * 0.16, 26, '#9fd0ff');
  txt(g, P.plate, px - 6, py - 12, 26, '#e8eef6', 'center');
  txt(g, P.box, bx + bw / 2, by + bh + 28, 26, '#e8eef6', 'center');
  txt(g, P.outside, x + w * 0.02, y + h - 8, 24, '#9fb0c4');
  txt(g, P.inside, px + pw * 0.95, py + ph + 46, 24, '#ffd36b', 'right');
}

// ── 어깨 힘 그래프 ──
function drawTorque(g: G, x: number, y: number, w: number, h: number): void {
  const P = OTHERS.shoulder.panel;
  const gx = x + 64;
  const gy = y + 8;
  const gw = w - 100;
  const gh = h - 86;
  g.strokeStyle = '#4a5a70';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(gx, gy);
  g.lineTo(gx, gy + gh);
  g.lineTo(gx + gw, gy + gh);
  g.stroke();
  const X = (deg: number): number => gx + (deg / 180) * gw;
  const Y = (v: number): number => gy + gh - v * gh * 0.9;
  // 착용 전과 후 사이를 칠함
  g.fillStyle = 'rgba(70,200,170,0.22)';
  g.beginPath();
  for (let d = 0; d <= 180; d += 3) (d === 0 ? g.moveTo(X(d), Y(torqueBefore(d))) : g.lineTo(X(d), Y(torqueBefore(d))));
  for (let d = 180; d >= 0; d -= 3) g.lineTo(X(d), Y(torqueAfter(d)));
  g.closePath();
  g.fill();
  const curve = (f: (d: number) => number, color: string): void => {
    g.strokeStyle = color;
    g.lineWidth = 7;
    g.lineJoin = 'round';
    g.beginPath();
    for (let d = 0; d <= 180; d += 3) (d === 0 ? g.moveTo(X(d), Y(f(d))) : g.lineTo(X(d), Y(f(d))));
    g.stroke();
  };
  curve(torqueBefore, '#ffa24d');
  curve(torqueAfter, '#35d6b0');
  g.setLineDash([10, 10]);
  g.strokeStyle = '#7f8da1';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(X(90), gy + 4);
  g.lineTo(X(90), gy + gh);
  g.stroke();
  g.setLineDash([]);
  txt(g, P.peak, X(90), gy + gh + 34, 24, '#c9d3e2', 'center');
  txt(g, '0', gx, gy + gh + 34, 24, '#c9d3e2', 'center');
  txt(g, '180', gx + gw, gy + gh + 34, 24, '#c9d3e2', 'center');
  txt(g, P.axisX, gx + gw / 2, gy + gh + 70, 24, '#9fb0c4', 'center');
  txt(g, P.axisY, gx - 12, gy + 24, 24, '#9fb0c4', 'right');
  txt(g, P.without, X(120), Y(0.93) - 14, 28, '#ffa24d', 'left', 800);
  txt(g, P.withIt, X(122), Y(0.4) - 6, 28, '#35d6b0', 'left', 800);
}

// ── 걸음의 박자 ──
function drawGait(g: G, x: number, y: number, w: number, h: number): void {
  const P = OTHERS.walking.panel;
  const gx = x + 20;
  const gy = y + 64;
  const gw = w - 40;
  const gh = h - 150;
  const X = (p: number): number => gx + (p / (Math.PI * 2)) * gw;
  // 모터가 힘을 더하는 때(칠한 띠)
  g.fillStyle = 'rgba(70,170,255,0.2)';
  g.fillRect(X(Math.PI), gy, X(Math.PI * 1.68) - X(Math.PI), gh);
  g.fillStyle = 'rgba(255,170,70,0.2)';
  g.fillRect(X(0), gy, X(Math.PI * 0.62) - X(0), gh);
  g.strokeStyle = '#4a5a70';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(gx, gy + gh);
  g.lineTo(gx + gw, gy + gh);
  g.stroke();
  // 엉덩 관절이 앞으로 굽은 정도: 발을 디딜 때(0) 가장 크고, 딛는 동안 줄어 발을 뗄 때(π) 가장 작고, 앞으로 올리는 동안 다시 커진다(3D 모형 walking.ts 의 hipAngle 과 같은 꼴)
  const hip = (p: number): number => 0.5 + 0.5 * Math.cos(p);
  const knee = (p: number): number => 0.1 + 0.9 * Math.pow(Math.max(0, -Math.sin(p)), 1.5);
  const curve = (f: (p: number) => number, color: string): void => {
    g.strokeStyle = color;
    g.lineWidth = 7;
    g.beginPath();
    for (let i = 0; i <= 80; i++) {
      const p = (i / 80) * Math.PI * 2;
      const px = X(p);
      const py = gy + gh - f(p) * (gh - 14) - 6;
      i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
    }
    g.stroke();
  };
  curve(hip, '#5fc0ff');
  curve(knee, '#ffa24d');
  txt(g, P.stance, X(0), gy - 10, 23, '#ffbd80');
  txt(g, P.swing, X(Math.PI), gy - 10, 23, '#8fd2ff');
  txt(g, P.hip, gx, gy + gh + 36, 24, '#5fc0ff');
  txt(g, P.knee, gx + gw * 0.36, gy + gh + 36, 24, '#ffa24d');
  txt(g, P.axisX, gx + gw, gy + gh + 36, 24, '#9fb0c4', 'right');
}

// ── 편심 바퀴 ──
function drawEcc(g: G, x: number, y: number, w: number, h: number): void {
  const P = OTHERS.mobed.panel;
  const e = Math.min(64, h * 0.17);
  const wr = e;
  const drawOne = (cx: number, up: boolean, label: string): void => {
    const deckY = y + 8;
    const axisY = deckY + wr * 2 + e + 14;
    const cy = up ? axisY - e : axisY + e;
    g.fillStyle = '#9aa8ba';
    roundRect(g, cx - w * 0.2, deckY, w * 0.4, 26, 8);
    g.fill();
    g.setLineDash([8, 8]);
    g.strokeStyle = '#7f8da1';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, axisY, e, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#151a21';
    g.strokeStyle = '#d7dee8';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(cx, cy, wr, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.strokeStyle = '#ffb347';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(cx, axisY);
    g.lineTo(cx, cy);
    g.stroke();
    g.fillStyle = '#2f9bff';
    g.beginPath();
    g.arc(cx, axisY, 11, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffb347';
    g.beginPath();
    g.arc(cx, cy, 8, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#5d6b7e';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx - wr - 30, axisY + e + wr);
    g.lineTo(cx + wr + 30, axisY + e + wr);
    g.stroke();
    txt(g, label, cx, axisY + e + wr + 46, 26, '#e8eef6', 'center');
  };
  drawOne(x + w * 0.24, false, P.low);
  drawOne(x + w * 0.72, true, P.high);
  const ay = y + 8 + wr * 2 + e + 14;
  txt(g, P.axis, x + w * 0.24 + 24, ay + 8, 24, '#7fc0ff');
  txt(g, P.center, x + w * 0.72 + wr + 18, ay - e + 8, 24, '#ffb347');
  txt(g, P.radius, x + w * 0.48, y + h - 4, 26, '#c9d3e2', 'center');
}

// ── 카메라와 라이다 ──
function drawEyes(g: G, x: number, y: number, w: number, h: number): void {
  const P = OTHERS.charging.panel;
  const cy = y + h * 0.42;
  // 카메라 → 바퀴
  const cx = x + w * 0.1;
  g.fillStyle = '#d5dde8';
  roundRect(g, cx - 34, cy - 24, 68, 48, 10);
  g.fill();
  g.fillStyle = '#1a2330';
  g.beginPath();
  g.arc(cx + 26, cy, 15, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(80,170,255,0.25)';
  g.beginPath();
  g.moveTo(cx + 36, cy);
  g.lineTo(x + w * 0.42, cy - 90);
  g.lineTo(x + w * 0.42, cy + 90);
  g.closePath();
  g.fill();
  g.fillStyle = '#151a21';
  g.strokeStyle = '#d7dee8';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(x + w * 0.42 + 30, cy, 52, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  txt(g, P.camera, cx, cy + 74, 28, '#8fd2ff', 'center', 800);
  txt(g, P.cameraNote, x + w * 0.02, y + h - 16, 22, '#9fb0c4');
  txt(g, P.wheel, x + w * 0.42 + 30, cy - 76, 24, '#e8eef6', 'center');
  // 라이다 → 사람
  const lx = x + w * 0.66;
  g.strokeStyle = 'rgba(80,190,255,0.55)';
  g.lineWidth = 3;
  for (let i = 1; i <= 3; i++) {
    g.beginPath();
    g.arc(lx, cy, 28 + i * 34, -0.9, 0.9);
    g.stroke();
  }
  g.fillStyle = '#d5dde8';
  g.beginPath();
  g.arc(lx, cy, 18, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffb02e';
  g.beginPath();
  g.arc(x + w * 0.93, cy - 36, 15, 0, Math.PI * 2);
  g.fill();
  roundRect(g, x + w * 0.93 - 13, cy - 16, 26, 56, 10);
  g.fill();
  txt(g, P.lidar, lx, cy + 74, 28, '#8fd2ff', 'center', 800);
  txt(g, P.person, x + w * 0.93, cy + 92, 24, '#ffbd80', 'center');
  txt(g, P.lidarNote, x + w * 0.52, y + h - 16, 22, '#9fb0c4');
}

// ── 달이 ──
function drawDale(g: G, x: number, y: number, w: number, h: number): void {
  const P = OTHERS.dale;
  const bx = x + w * 0.04;
  const by = y + h * 0.1;
  const bw = w * 0.26;
  g.fillStyle = '#e9eef3';
  roundRect(g, bx, by + h * 0.28, bw, h * 0.5, 22);
  g.fill();
  g.fillStyle = '#35a8ff';
  roundRect(g, bx + bw * 0.1, by + h * 0.34, bw * 0.8, 12, 6);
  g.fill();
  g.fillStyle = '#c3ccd6';
  roundRect(g, bx - 10, by + h * 0.22, bw + 20, 16, 8);
  g.fill();
  g.fillStyle = '#20262d';
  for (const wx of [0.2, 0.8]) {
    g.beginPath();
    g.arc(bx + bw * wx, by + h * 0.8, 20, 0, Math.PI * 2);
    g.fill();
  }
  // 커피잔 16개(4 × 4)
  const cx0 = x + w * 0.42;
  for (let i = 0; i < 16; i++) {
    const cx = cx0 + (i % 4) * 56;
    const cy = by + 12 + Math.floor(i / 4) * 56;
    g.fillStyle = '#f2f4f7';
    roundRect(g, cx, cy, 34, 40, 8);
    g.fill();
    g.fillStyle = '#7a4a2a';
    g.fillRect(cx + 4, cy + 4, 26, 8);
    g.strokeStyle = '#f2f4f7';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx + 36, cy + 20, 9, -1.2, 1.2);
    g.stroke();
  }
  txt(g, P.cups, cx0 + 112, by + h * 0.62, 28, '#e8eef6', 'center', 800);
  // 10 kg 추
  g.fillStyle = '#9aa8ba';
  roundRect(g, x + w * 0.78, by + 20, w * 0.18, h * 0.42, 12);
  g.fill();
  txt(g, P.kg, x + w * 0.87, by + 20 + h * 0.26, 34, '#10151c', 'center', 900);
}

export function buildPanels(kit: HallKit): number {
  const L = OTHERS.logistics.panel;
  const S = OTHERS.shoulder.panel;
  const W = OTHERS.walking.panel;
  const M = OTHERS.mobed.panel;
  const Ch = OTHERS.charging.panel;
  const D = OTHERS.dale;
  const k = kit.panel.bind(kit);
  k(wordPanel({ title: L.title, body: L.body, kicker: L.kicker, color: COOL, pos: [16.4, NORTH_Z], rotY: 0, width: 4.6, ratio: 0.74, y: 3.3, draw: drawVacuum, drawAt: 'bottom' }));
  k(wordPanel({ title: S.title, body: S.body, kicker: S.kicker, color: COOL, pos: [EAST_X, -4.4], rotY: -Math.PI / 2, width: 3.6, ratio: 0.8, y: 3.7, draw: drawTorque, drawAt: 'bottom' }));
  k(wordPanel({ title: W.title, body: W.body, kicker: W.kicker, color: 0x4fd0b8, pos: [EAST_X, 0.8], rotY: -Math.PI / 2, width: 3.6, ratio: 0.8, y: 3.3, draw: drawGait, drawAt: 'bottom' }));
  k(wordPanel({ title: Ch.title, body: Ch.body, kicker: Ch.kicker, color: 0x8f86f0, pos: [EAST_X, 6.6], rotY: -Math.PI / 2, width: 3.6, ratio: 0.8, y: 2.7, draw: drawEyes, drawAt: 'bottom' }));
  k(wordPanel({ title: D.title, body: D.body, kicker: D.kicker, color: COOL, pos: [15.6, SOUTH_Z], rotY: Math.PI, width: 3.6, ratio: 0.8, y: 2.5, draw: drawDale, drawAt: 'bottom' }));
  // 이동 플랫폼 뒤 세움 간판(받침 기둥 두 개)
  k(wordPanel({ title: M.title, body: M.body, kicker: M.kicker, color: 0xf0aa3c, pos: [9.0, -5.7], rotY: 0, width: 3.2, ratio: 0.82, y: 2.1, draw: drawEcc, drawAt: 'bottom' }));
  const stand = new Bag();
  for (const sx of [-1, 1]) stand.cyl(0.04, 2.1, 'y', 9.0 + sx * 1.45, 1.05, -5.72, C.joint, 10);
  const sm = stand.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3 }));
  if (sm) kit.root.add(sm);
  return 6;
}
