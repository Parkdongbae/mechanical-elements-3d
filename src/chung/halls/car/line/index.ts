// 자동차관 — 조립 라인 구역(x −3~19). 방 벽·바닥은 주인이 만든다.
// ① 방 안 큰 라인 모형(실물에 가까운 크기, 컨베이어 위 공정이 다른 포니 네 대) — room.ts
// ② 전시대 assembly-line ★: 1970년대 공장 전용 장면에서 아홉 공정을 제때 끼우고, 끝나면 시험 주행 — play.ts·drive.ts
// ③ 남쪽 벽 패널: 분업(한 사람이 다 만들기 ↔ 나눠서 만들기)

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { FONT, css, textSprite } from '../../../../musk/kit/text';
import { darkMetal, gloss, emissive } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { LINE_TEXT, STEPS } from './data';
import { buildRoomLine } from './room';
import { makeRig } from './rig';
import { LinePlay } from './play';

export interface Zone {
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

const T = LINE_TEXT;
/** 라인 자리(방 좌표) */
const LINE_X0 = -2.2;
const LINE_X1 = 19.0;
const LINE_Z = -9.2;
const ST_PLAY: [number, number] = [8.4, -3.3];

/** 라인 조작함(전시대 위): 비스듬한 판에 출발·멈춤 단추와 빠르기 손잡이 */
function controlBox(color: number): THREE.Group {
  const g = new THREE.Group();
  const dm = darkMetal({ color: 0x3d4a3f });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.5), dm);
  body.position.y = 0.25;
  g.add(body);
  const top = new THREE.Group();
  top.position.set(0, 0.55, 0);
  top.rotation.x = -0.5;
  g.add(top);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.05, 0.6), dm);
  top.add(slab);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const x = c.getContext('2d')!;
  x.fillStyle = '#e9e4d4';
  x.fillRect(0, 0, 512, 320);
  x.strokeStyle = css(color);
  x.lineWidth = 10;
  x.strokeRect(6, 6, 500, 308);
  x.fillStyle = '#1d232b';
  x.font = `900 40px ${FONT}`;
  x.textAlign = 'center';
  x.textBaseline = 'top';
  x.fillText(T.station.sign, 256, 22);
  // 공정 아홉 칸(작은 네모 줄)
  STEPS.forEach((_s, i) => {
    const cx = 40 + i * 48;
    x.fillStyle = i < 2 ? '#8e979e' : i < 8 ? css(color) : '#2e8b57';
    x.fillRect(cx, 92, 40, 26);
    x.fillStyle = '#ffffff';
    x.font = `800 20px ${FONT}`;
    x.textBaseline = 'middle';
    x.fillText(String(i + 1), cx + 20, 106);
  });
  x.fillStyle = '#1d232b';
  x.textBaseline = 'top';
  x.font = `700 24px ${FONT}`;
  x.fillText('→', 256, 124);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5625), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35, roughness: 0.5 }));
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.027;
  top.add(face);
  // 출발(초록)·멈춤(빨강) 버섯 단추 + 빠르기 손잡이
  const btn = (col: number, bx: number): void => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.05, 20), gloss(col, 0.3));
    b.position.set(bx, 0.05, 0.12);
    top.add(b);
  };
  btn(0x2fa860, -0.28);
  btn(0xd03a2c, -0.08);
  const knobBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 24), emissive(0xe0a91c, 0.4));
  knobBase.position.set(0.22, 0.04, 0.12);
  top.add(knobBase);
  const knob = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.12), darkMetal({ color: 0x1b1d20 }));
  knob.position.set(0.22, 0.07, 0.12);
  knob.rotation.y = 0.6;
  top.add(knob);
  mergeStatic(g);
  return g;
}

/** 분업 도해: 위 = 한 사람이 다(차가 하나씩 차례로), 아래 = 아홉 칸(계단 모양으로 겹침), 오른쪽 = 칸마다 걸리는 시간 막대 */
function drawDivision(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  const P = T.panel;
  g.textBaseline = 'top';
  g.textAlign = 'left';
  const gw = w * 0.64;
  const units = 27;
  const ux = (gw - 70) / units;
  const lx = x + 70;
  const carCol = ['#e8742c', '#5fb4e8', '#e8c23a', '#9bd17a', '#d07ad0'];
  // ── 위: 한 사람 ──
  g.fillStyle = '#ffffff';
  g.font = `800 26px ${FONT}`;
  g.fillText(P.one, x, y);
  g.fillStyle = '#9fb0c6';
  g.font = `600 19px ${FONT}`;
  g.fillText(P.oneNote, x, y + 32);
  const r1 = y + 64;
  const rowH = 26;
  for (let c = 0; c < 3; c++) {
    g.fillStyle = carCol[c]!;
    g.fillRect(lx + c * 9 * ux + 1, r1, 9 * ux - 2, rowH);
    g.fillStyle = '#0b0f16';
    g.font = `800 16px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(`${c + 1}`, lx + c * 9 * ux + 4.5 * ux, r1 + rowH / 2);
    g.textBaseline = 'top';
    g.textAlign = 'left';
  }
  // 나온 차 표시(9, 18, 27)
  g.fillStyle = color;
  for (let c = 1; c <= 3; c++) {
    const px = lx + c * 9 * ux;
    g.beginPath();
    g.moveTo(px, r1 + rowH + 4);
    g.lineTo(px - 7, r1 + rowH + 16);
    g.lineTo(px + 7, r1 + rowH + 16);
    g.fill();
  }
  // 사람 한 명(머리·몸)
  const person = (px: number, py: number, s: number): void => {
    g.fillStyle = '#c9d3e2';
    g.beginPath();
    g.arc(px, py, 6 * s, 0, Math.PI * 2);
    g.fill();
    g.fillRect(px - 6 * s, py + 8 * s, 12 * s, 14 * s);
  };
  person(x + 30, r1 + 2, 1);
  // ── 아래: 아홉 칸 ──
  const y2 = r1 + rowH + 34;
  g.fillStyle = '#ffffff';
  g.font = `800 26px ${FONT}`;
  g.fillText(P.split, x, y2);
  g.fillStyle = '#9fb0c6';
  g.font = `600 19px ${FONT}`;
  g.fillText(P.splitNote, x, y2 + 32);
  const r2 = y2 + 62;
  const lane = Math.min(15, (h - (r2 - y) - 46) / 9);
  for (let j = 0; j < 9; j++) {
    person(x + 30 + (j % 3) * 14 - 14, r2 + j * lane + lane * 0.1, 0.42);
    g.fillStyle = 'rgba(255,255,255,0.06)';
    g.fillRect(lx, r2 + j * lane, units * ux, lane - 2);
  }
  let made = 0;
  for (let c = 0; c < 19; c++) {
    g.fillStyle = carCol[c % carCol.length]!;
    for (let j = 0; j < 9; j++) {
      const t0 = c + j;
      if (t0 >= units) continue;
      g.fillRect(lx + t0 * ux + 1, r2 + j * lane, ux - 2, lane - 2);
    }
    if (c + 9 <= units) made++;
  }
  g.fillStyle = color;
  for (let c = 0; c < made; c++) {
    const px = lx + (c + 9) * ux;
    g.beginPath();
    g.moveTo(px, r2 + 9 * lane + 2);
    g.lineTo(px - 5, r2 + 9 * lane + 12);
    g.lineTo(px + 5, r2 + 9 * lane + 12);
    g.fill();
  }
  // 시간 축
  g.strokeStyle = '#6f7c8c';
  g.lineWidth = 2;
  const ay = r2 + 9 * lane + 18;
  g.beginPath();
  g.moveTo(lx, ay);
  g.lineTo(lx + units * ux, ay);
  g.stroke();
  g.fillStyle = '#c9d3e2';
  g.font = `700 18px ${FONT}`;
  g.textAlign = 'right';
  g.fillText(P.time, lx + units * ux, ay + 4);
  g.textAlign = 'left';
  g.fillStyle = color;
  g.fillText(`▲ ${P.made}: 3 ↔ ${made}`, lx, ay + 4);
  // ── 오른쪽: 칸마다 걸리는 시간 ──
  const bx = x + gw + 30;
  const bw = w - gw - 30;
  g.fillStyle = '#ffffff';
  g.font = `800 22px ${FONT}`;
  g.fillText(P.jobs, bx, y);
  const times = [3.2, 3.8, 4.4, 3.0, 3.4, 2.8, 3.0, 3.4, 2.6];
  const tmax = 4.4;
  const bh = Math.min(30, (h - 120) / 9);
  const by = y + 40;
  times.forEach((t, i) => {
    const slow = t === tmax;
    g.fillStyle = slow ? color : '#5d6b7c';
    const len = (bw - 40) * (t / tmax);
    g.fillRect(bx + 30, by + i * bh, len, bh - 6);
    g.fillStyle = '#c9d3e2';
    g.font = `700 16px ${FONT}`;
    g.textBaseline = 'middle';
    g.fillText(String(i + 1), bx + 6, by + i * bh + (bh - 6) / 2);
    g.textBaseline = 'top';
  });
  // 가장 느린 칸 = 라인 빠르기
  const sx = bx + 30 + (bw - 40);
  g.strokeStyle = color;
  g.setLineDash([6, 5]);
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(sx, by - 8);
  g.lineTo(sx, by + 9 * bh);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = color;
  g.font = `800 19px ${FONT}`;
  g.fillText(P.slow, bx, by + 9 * bh + 6);
  g.fillStyle = '#9fb0c6';
  g.font = `600 16px ${FONT}`;
  const words = P.slowNote;
  const half = Math.ceil(words.length / 2);
  g.fillText(words.slice(0, half), bx, by + 9 * bh + 32);
  g.fillText(words.slice(half), bx, by + 9 * bh + 52);
  g.textBaseline = 'bottom';
  g.fillStyle = '#7d8a9c';
  g.font = `600 15px ${FONT}`;
  g.fillText(P.simple, bx, y + h + 6);
}

export function buildLine(kit: HallKit): Zone {
  const color = kit.color;
  const zone = new THREE.Group();
  zone.name = 'line-zone';
  kit.root.add(zone);
  const PAINT = 0xe8742c;

  // ── 큰 라인 모형 ──
  const line = buildRoomLine({ x0: LINE_X0, x1: LINE_X1, z: LINE_Z, color, makeRig: (c) => makeRig(c, true), paint: PAINT });
  zone.add(line.group);
  const [bx0, bz0, bx1, bz1] = line.box;
  kit.collider.addBox((bx0 + bx1) / 2, (bz0 + bz1) / 2, (bx1 - bx0) / 2, (bz1 - bz0) / 2);
  kit.outlines.push([
    [bx0, bz0],
    [bx1, bz0],
    [bx1, bz1],
    [bx0, bz1],
    [bx0, bz0]
  ]);
  // 라인 조명(그림자 하나 + 채움 둘)
  kit.spot({ target: [8, 0.8, LINE_Z], from: [8, kit.ceiling - 0.3, LINE_Z + 7], angle: 0.95, intensity: 1500, shadow: true, cone: false });
  kit.spot({ target: [1, 1.0, LINE_Z], from: [-1, kit.ceiling - 0.3, LINE_Z + 4], angle: 0.6, intensity: 900, shadow: false, cone: false });
  kit.spot({ target: [15, 1.0, LINE_Z], from: [17, kit.ceiling - 0.3, LINE_Z + 4], angle: 0.6, intensity: 900, shadow: false, cone: false });

  // ── 전시대: 조립 라인 체험 ──
  const play = new LinePlay(kit);
  const h = kit.station({
    id: 'assembly-line',
    title: T.station.title,
    pos: ST_PLAY,
    object: controlBox(color),
    pedestal: 'square',
    size: 0.6,
    spot: false,
    verb: T.station.verb,
    desc: T.station.desc,
    experience: play
  });
  kit.spot({ target: [ST_PLAY[0], h.top + 0.4, ST_PLAY[1]], from: [ST_PLAY[0] + 0.8, kit.ceiling - 0.3, ST_PLAY[1] + 1.4], angle: 0.22, intensity: 900, shadow: false });
  const sign = textSprite(T.station.title, 0.26, { color: '#ffffff', bg: 'rgba(14,18,24,0.9)', weight: 900, size: 56 });
  sign.position.set(ST_PLAY[0], h.top + 1.4, ST_PLAY[1]);
  zone.add(sign);

  // ── 남쪽 벽: 분업 패널 ──
  const wallZ = 15 - 0.07;
  kit.panel({
    title: T.panel.title,
    kicker: T.panel.kicker,
    body: T.panel.body,
    color,
    pos: [11.5, wallZ],
    rotY: Math.PI,
    y: 2.2,
    width: 3.8,
    ratio: 0.92,
    drawAt: 'bottom',
    draw: (g, x, y, w, hh) => drawDivision(g, x, y, w, hh, css(color))
  });
  kit.spot({ target: [11.5, 2.2, wallZ], from: [11.5, kit.ceiling - 0.3, wallZ - 4.2], angle: 0.42, intensity: 800, shadow: false, cone: false });

  return {
    stations: 1,
    update(dt: number, t: number) {
      line.update(dt, t);
    },
    dispose() {
      play.dispose();
      line.dispose();
    }
  };
}
