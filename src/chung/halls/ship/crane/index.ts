// 조선관 — 골리앗 크레인 구역(x 6~21). 방 벽·바닥은 주인이 만든다.
// ① 방 안 큰 모형(1/10): 도크를 넘어 선 골리앗 크레인과 조립 중인 선체 — diorama.ts
// ② 전시대 goliath-crane: 크레인의 세 움직임(주행·횡행·권상)을 단추로 하나씩 + 제원 카드
// ③ 전시대 crane-play ★: 바깥 조선소 전용 장면에서 블록 다섯 개 올리기 → 진수 — play.ts
// ④ 북쪽 벽: 진자 원리 패널 + 줄 길이가 1 : 4 인 진짜 진자 둘

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { Zone } from '../zone';
import { FONT, css, textPlane, textSprite } from '../../../../musk/kit/text';
import { darkMetal, gloss, matte } from '../../../../musk/kit/mats';
import { sfx } from '../../../../musk/kit/audio';
import { mergeStatic } from '../../../../musk/kit/merge';
import { CRANE_TEXT } from './data';
import { buildDiorama, SCALE, BASE_H, type Diorama } from './diorama';
import { CranePlay } from './play';

export type { Zone };

const C = CRANE_TEXT;
/** 모형 자리(방 좌표) */
const DIO_X = 13.5;
const DIO_Z = -1.9;
const ST_GOLIATH: [number, number] = [10.2, 12.4];
const ST_PLAY: [number, number] = [15.9, 12.4];

/** 크레인 세 움직임 체험(방 안 모형을 움직인다) */
class GoliathExp implements Experience {
  private queue: { gx?: number; tz?: number; L?: number; arrow: 'g' | 't' | 'h' | null }[] = [];
  private note: HTMLElement | null = null;
  private homeG: number;
  private homeL: number;
  constructor(private d: Diorama) {
    this.homeG = d.rig.gx;
    this.homeL = d.rig.L;
  }
  enter(x: ExperienceCtx): void {
    const G = C.goliath;
    x.focus({ pos: [DIO_X + 9.5, 8.6, DIO_Z + 16.5], target: [DIO_X - 0.5, 5.0, DIO_Z - 0.5] }, 1.1);
    x.setOrbitLimits(8, 30);
    const p = x.panel;
    p.text(G.intro);
    const card = p.card();
    card.set(G.fact.big, G.fact.title, G.fact.note);
    p.text([G.factSource], 'mk-exp-small');
    this.note = p.text([''], 'mk-exp-note');
    const runs: [string, () => void][] = [
      [G.moves[0]!.label, () => this.run(0)],
      [G.moves[1]!.label, () => this.run(1)],
      [G.moves[2]!.label, () => this.run(2)],
      [G.all, () => this.run(3)]
    ];
    for (const [label, fn] of runs) p.button(label, fn, false);
    p.button(G.stop, () => this.stop());
    p.text([G.principle, G.parts, G.trolleys], 'mk-exp-small');
    p.text([C.model.scale + ' · ' + C.model.simple], 'mk-exp-small');
  }
  private run(i: number): void {
    const G = C.goliath;
    const g = this.homeG;
    const L = this.homeL;
    sfx('blip');
    if (i === 0)
      this.queue = [
        { gx: g + 40, arrow: 'g' },
        { gx: g - 35, arrow: 'g' },
        { gx: g, arrow: 'g' }
      ];
    else if (i === 1)
      this.queue = [
        { tz: 28, arrow: 't' },
        { tz: -28, arrow: 't' },
        { tz: 0, arrow: 't' }
      ];
    else if (i === 2)
      this.queue = [
        { L: L - 22, arrow: 'h' },
        { L: L + 5, arrow: 'h' },
        { L, arrow: 'h' }
      ];
    else
      this.queue = [
        { gx: g + 30, tz: 22, L: L - 14, arrow: null },
        { gx: g, tz: 0, L, arrow: null }
      ];
    const text = i < 3 ? G.moves[i]!.note : G.allNote;
    if (this.note) this.note.innerHTML = `<p>${text}</p>`;
    this.next();
  }
  private next(): void {
    const s = this.queue.shift();
    if (!s) {
      this.d.showArrow(null);
      return;
    }
    this.d.goTo(s);
    this.d.showArrow(s.arrow);
  }
  private stop(): void {
    this.queue = [];
    this.d.home();
    this.d.showArrow(null);
  }
  update(): void {
    if (!this.d.busy()) this.next();
  }
  exit(): void {
    this.stop();
    this.note = null;
  }
}

/** 조작대(전시대 1 위): 비스듬한 판에 세 단추 */
function consoleObject(color: number): THREE.Group {
  const g = new THREE.Group();
  const dm = darkMetal({ color: 0x23272e });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.42, 0.5), dm);
  body.position.y = 0.21;
  g.add(body);
  const top = new THREE.Group();
  top.position.set(0, 0.47, 0);
  top.rotation.x = -0.55;
  g.add(top);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.62), dm);
  top.add(slab);
  // 판 그림(글은 data.ts)
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 340;
  const x = c.getContext('2d')!;
  x.fillStyle = '#0d1218';
  x.fillRect(0, 0, 512, 340);
  x.strokeStyle = css(color);
  x.lineWidth = 6;
  x.strokeRect(8, 8, 496, 324);
  x.fillStyle = '#eaf1ff';
  x.font = `900 34px ${FONT}`;
  x.textAlign = 'center';
  x.textBaseline = 'top';
  x.fillText(C.goliath.sign, 256, 26);
  const cols = ['#f2b632', '#5fb4ff', '#7dffb0'];
  C.goliath.moves.forEach((m, i) => {
    const cx = 100 + i * 156;
    x.fillStyle = cols[i]!;
    x.beginPath();
    x.arc(cx, 160, 52, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#eaf1ff';
    x.font = `800 34px ${FONT}`;
    x.textBaseline = 'top';
    x.fillText(m.key, cx, 238);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.57), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.6, roughness: 0.4 }));
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.027;
  top.add(face);
  // 진짜 단추 셋(판 그림 원 위)
  const bm = [0xf2b632, 0x5fb4ff, 0x7dffb0];
  bm.forEach((col, i) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.04, 20), gloss(col, 0.3));
    b.position.set(-0.86 / 2 + (100 + i * 156) * (0.86 / 512), 0.048, -0.57 / 2 + 160 * (0.57 / 340));
    top.add(b);
  });
  mergeStatic(g);
  return g;
}

/** 조종석(전시대 2 위): 의자 + 양쪽 조종간 + 앞 화면 */
function cabObject(color: number): THREE.Group {
  const g = new THREE.Group();
  const seatM = matte(0x30353c, 0.7);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), seatM);
  seat.position.set(0, 0.45, 0.15);
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.1), seatM);
  back.position.set(0, 0.78, 0.42);
  back.rotation.x = -0.12;
  g.add(back);
  const dm = darkMetal({ color: 0x23282f });
  const sm = darkMetal({ color: 0x9aa3ad });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.4, 12), dm);
  post.position.set(0, 0.2, 0.15);
  g.add(post);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.55), dm);
    arm.position.set(s * 0.42, 0.42, 0.1);
    g.add(arm);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.2, 10), sm);
    stick.position.set(s * 0.42, 0.72, 0.02);
    stick.rotation.x = s * 0.18;
    g.add(stick);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 10), gloss(s < 0 ? 0xf2b632 : 0x5fb4ff, 0.3));
    knob.position.set(s * 0.42, 0.83, 0.0);
    g.add(knob);
  }
  // 앞 화면(크레인 그림)
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 300;
  const x = c.getContext('2d')!;
  const bg = x.createLinearGradient(0, 0, 0, 300);
  bg.addColorStop(0, '#0b1a2b');
  bg.addColorStop(1, '#06101a');
  x.fillStyle = bg;
  x.fillRect(0, 0, 512, 300);
  x.strokeStyle = css(color);
  x.lineWidth = 6;
  x.strokeRect(6, 6, 500, 288);
  x.strokeStyle = '#f2b632';
  x.lineWidth = 7;
  x.beginPath();
  x.moveTo(110, 250);
  x.lineTo(130, 70);
  x.lineTo(382, 70);
  x.lineTo(402, 250);
  x.stroke();
  x.beginPath();
  x.moveTo(110, 70);
  x.lineTo(402, 70);
  x.lineTo(402, 52);
  x.lineTo(110, 52);
  x.closePath();
  x.stroke();
  x.strokeStyle = '#cfd8e6';
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(256, 70);
  x.lineTo(256, 150);
  x.stroke();
  x.fillStyle = '#e9a92b';
  x.fillRect(206, 150, 100, 50);
  x.setLineDash([8, 6]);
  x.strokeStyle = '#7dffb0';
  x.strokeRect(206, 196, 100, 50);
  x.setLineDash([]);
  x.fillStyle = '#eaf1ff';
  x.font = `900 34px ${FONT}`;
  x.textAlign = 'center';
  x.textBaseline = 'top';
  x.fillText(C.play.sign, 256, 254);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.36), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.35 }));
  scr.position.set(0, 0.98, -0.35);
  scr.rotation.x = -0.18;
  g.add(scr);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.04), dm);
  frame.position.set(0, 0.98, -0.395);
  frame.rotation.x = -0.18;
  g.add(frame);
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.08), dm);
  stand.position.set(0, 0.39, -0.42);
  g.add(stand);
  mergeStatic(g);
  return g;
}

/** 진자 패널 도해: 짧은 줄과 네 배 긴 줄, 줄 길이 → 주기 그래프 */
function drawPendulum(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  const P = C.panel;
  g.textBaseline = 'top';
  g.textAlign = 'center';
  // 위: 두 진자
  const top = y + 6;
  const half = h * 0.52;
  const drawOne = (cx: number, len: number, ang: number, label: string, speed: string): void => {
    g.strokeStyle = '#8fa0b4';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx - 40, top);
    g.lineTo(cx + 40, top);
    g.stroke();
    // 흔들리는 길(호)
    g.strokeStyle = color + '88';
    g.setLineDash([6, 6]);
    g.beginPath();
    g.arc(cx, top, len, Math.PI / 2 - ang, Math.PI / 2 + ang);
    g.stroke();
    g.setLineDash([]);
    for (const a of [-ang, ang]) {
      const bx = cx + Math.sin(a) * len;
      const by = top + Math.cos(a) * len;
      g.strokeStyle = a < 0 ? '#5d6b7c' : '#dfe7f1';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx, top);
      g.lineTo(bx, by);
      g.stroke();
      g.fillStyle = a < 0 ? '#7a5a2a' : '#e9a92b';
      g.fillRect(bx - 14, by - 6, 28, 18);
    }
    g.fillStyle = '#ffffff';
    g.font = `800 24px ${FONT}`;
    g.fillText(label, cx, top + len + 20);
    g.fillStyle = color;
    g.font = `900 26px ${FONT}`;
    g.fillText(speed, cx, top + len + 48);
  };
  const longL = half - 70;
  drawOne(x + w * 0.22, longL / 4, 0.5, P.short, P.fast);
  drawOne(x + w * 0.68, longL, 0.28, P.long, P.slow);
  // 아래: 줄 길이 → 한 번 흔들리는 시간(2π√(L/g)) 그래프
  const gx = x + 54;
  const gy = y + half + 46;
  const gw = w - 80;
  const gh = h - half - 96;
  g.fillStyle = '#c9d3e2';
  g.font = `700 22px ${FONT}`;
  g.textAlign = 'left';
  g.fillText(P.graph, gx - 40, gy - 36);
  g.strokeStyle = '#6f7c8c';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(gx, gy);
  g.lineTo(gx, gy + gh);
  g.lineTo(gx + gw, gy + gh);
  g.stroke();
  const Lmax = 80;
  const Tmax = 2 * Math.PI * Math.sqrt(Lmax / 9.8);
  g.strokeStyle = color;
  g.lineWidth = 5;
  g.beginPath();
  for (let i = 0; i <= 60; i++) {
    const L = (Lmax * i) / 60;
    const T = 2 * Math.PI * Math.sqrt(L / 9.8);
    const px = gx + (L / Lmax) * gw;
    const py = gy + gh - (T / Tmax) * gh;
    if (i) g.lineTo(px, py);
    else g.moveTo(px, py);
  }
  g.stroke();
  g.fillStyle = '#c9d3e2';
  g.font = `600 18px ${FONT}`;
  g.textBaseline = 'top';
  for (const L of [0, 20, 40, 60, 80]) {
    const px = gx + (L / Lmax) * gw;
    g.textAlign = 'center';
    g.fillText(String(L), px, gy + gh + 6);
    const T = 2 * Math.PI * Math.sqrt(L / 9.8);
    if (L) {
      g.fillStyle = color;
      g.beginPath();
      g.arc(px, gy + gh - (T / Tmax) * gh, 5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#c9d3e2';
      g.textBaseline = 'bottom';
      g.fillText(`${T.toFixed(0)}`, px, gy + gh - (T / Tmax) * gh - 8);
      g.textBaseline = 'top';
    }
  }
  g.textAlign = 'right';
  g.fillText(P.axisL, gx + gw, gy + gh + 28);
  g.textAlign = 'left';
  g.fillText(P.axisT, gx + 8, gy - 4);
  g.font = `600 17px ${FONT}`;
  g.fillStyle = '#9fb0c6';
  g.textBaseline = 'bottom';
  g.fillText(P.formula, gx - 40, y + h + 4);
}

export function buildCrane(kit: HallKit): Zone {
  const color = kit.color;
  const zone = new THREE.Group();
  zone.name = 'crane-zone';
  kit.root.add(zone);

  // ── 큰 모형 ──
  const dio = buildDiorama(0xe9a92b);
  dio.group.position.set(DIO_X, 0, DIO_Z);
  dio.group.rotation.y = -Math.PI / 2;
  zone.add(dio.group);
  // 모형 받침 충돌 + 받침과 구역 끝 사이의 좁은 틈(0.9 m)을 막는다
  const fp = dio.footprint;
  kit.collider.addBox(DIO_X, DIO_Z, 7.45, fp.hz + 0.06);
  kit.outlines.push([
    [DIO_X - fp.hx, DIO_Z - fp.hz],
    [DIO_X + fp.hx, DIO_Z - fp.hz],
    [DIO_X + fp.hx, DIO_Z + fp.hz],
    [DIO_X - fp.hx, DIO_Z + fp.hz],
    [DIO_X - fp.hx, DIO_Z - fp.hz]
  ]);
  // 축척 글(받침 남쪽 면)
  const signBg = 'rgba(14,18,24,0.92)';
  const scaleSign = textPlane(C.model.scale, 0.26, { color: '#ffffff', bg: signBg, weight: 900, size: 64 });
  scaleSign.position.set(DIO_X, 0.95, DIO_Z + fp.hz + 0.09);
  zone.add(scaleSign);
  const simple = textPlane(C.model.simple, 0.13, { color: '#c9d3e2', bg: signBg, weight: 700, size: 48 });
  simple.position.set(DIO_X, 0.62, DIO_Z + fp.hz + 0.09);
  zone.add(simple);
  // 사람 인형 이름표(모형 남쪽 부두의 사람 위)
  const ppl = textSprite(C.model.people, 0.17, { color: '#ffffff', bg: signBg, weight: 800, size: 48 });
  // 모형 좌표 (88, 0, 36) 의 사람(모형 x → 방 +z, 모형 z → 방 -x)
  const px = DIO_X - 36 * SCALE;
  const pz = DIO_Z + 88 * SCALE;
  ppl.position.set(px, BASE_H + 0.52, pz);
  zone.add(ppl);
  const pplLine = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  pplLine.position.set(px, BASE_H + 0.32, pz);
  zone.add(pplLine);

  // 모형 조명(그림자 하나 + 채움 둘)
  kit.spot({ target: [DIO_X, 4.5, DIO_Z], from: [DIO_X + 2.5, kit.ceiling - 0.3, DIO_Z + 6], angle: 0.72, intensity: 3200, shadow: true, cone: false });
  kit.spot({ target: [DIO_X, 2.0, DIO_Z - 6], from: [DIO_X - 4, kit.ceiling - 0.3, DIO_Z - 10], angle: 0.6, intensity: 1800, shadow: false, cone: false });
  kit.spot({ target: [DIO_X, 2.0, DIO_Z + 5], from: [DIO_X + 5, kit.ceiling - 0.3, DIO_Z + 11], angle: 0.6, intensity: 1800, shadow: false, cone: false });

  // ── 전시대 1: 골리앗 크레인 ──
  const gExp = new GoliathExp(dio);
  const h1 = kit.station({
    id: 'goliath-crane',
    title: C.goliath.title,
    pos: ST_GOLIATH,
    object: consoleObject(color),
    pedestal: 'square',
    size: 0.55,
    spot: false,
    verb: C.goliath.verb,
    experience: gExp
  });
  kit.spot({ target: [ST_GOLIATH[0], h1.top + 0.4, ST_GOLIATH[1]], from: [ST_GOLIATH[0] + 0.8, kit.ceiling - 0.3, ST_GOLIATH[1] + 1.2], angle: 0.2, intensity: 900, shadow: false });

  // ── 전시대 2: 크레인 조종 체험 ──
  const play = new CranePlay(kit);
  const h2 = kit.station({
    id: 'crane-play',
    title: C.play.title,
    pos: ST_PLAY,
    object: cabObject(color),
    pedestal: 'square',
    size: 0.8,
    spot: false,
    verb: C.play.verb,
    experience: play
  });
  kit.spot({ target: [ST_PLAY[0], h2.top + 0.5, ST_PLAY[1]], from: [ST_PLAY[0] - 0.8, kit.ceiling - 0.3, ST_PLAY[1] + 1.2], angle: 0.22, intensity: 900, shadow: false });
  // 체험 이름 띠(조종석 뒤 바닥에서 선 기둥 위)
  const playSign = textSprite(C.play.title, 0.24, { color: '#ffffff', bg: 'rgba(14,18,24,0.9)', weight: 900, size: 56 });
  playSign.position.set(ST_PLAY[0], h2.top + 1.45, ST_PLAY[1] - 0.4);
  zone.add(playSign);

  // ── 북쪽 벽: 진자 패널 + 진짜 진자 둘 ──
  const wallZ = -16 + 0.07;
  kit.panel({
    title: C.panel.title,
    kicker: C.panel.kicker,
    body: C.panel.body,
    color,
    pos: [DIO_X - 1.2, wallZ],
    rotY: 0,
    y: 2.25,
    width: 3.6,
    ratio: 0.78,
    draw: (g, x, y, w, h) => drawPendulum(g, x, y, w, h, css(color))
  });
  // 진자 받침 팔(벽에서 나온 들보) + 줄·추(길이 1 : 4 → 빠르기 2 : 1)
  const penX = DIO_X + 2.15;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.5), darkMetal({ color: 0x2a2f37 }));
  arm.position.set(penX, 3.9, wallZ + 0.25);
  zone.add(arm);
  const pens: { g: THREE.Group; len: number }[] = [];
  const bobMat = gloss(0xe9a92b, 0.3);
  for (const [dx, len] of [
    [-0.38, 0.55],
    [0.38, 2.2]
  ] as const) {
    const pg = new THREE.Group();
    pg.position.set(penX + dx, 3.86, wallZ + 0.36);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, len, 6), bobMat);
    rod.position.y = -len / 2;
    pg.add(rod);
    const bob = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.14), bobMat);
    bob.position.y = -len - 0.06;
    pg.add(bob);
    mergeStatic(pg);
    zone.add(pg);
    pens.push({ g: pg, len: len + 0.06 });
  }
  const lbl = textPlane(`${C.panel.short} · ${C.panel.long}`, 0.11, { color: '#ffffff', bg: 'rgba(14,18,24,0.9)', weight: 800, size: 44 });
  lbl.position.set(penX, 4.12, wallZ + 0.03);
  zone.add(lbl);
  kit.spot({ target: [DIO_X, 2.2, wallZ], from: [DIO_X, kit.ceiling - 0.3, wallZ + 4.5], angle: 0.42, intensity: 900, shadow: false, cone: false });

  return {
    stations: 2,
    update(dt: number, t: number) {
      dio.update(dt);
      gExp.update();
      // 진짜 진자: 각진동수 √(g/L) — 짧은 쪽이 두 배 빨리
      for (const p of pens) p.g.rotation.z = 0.32 * Math.sin(t * Math.sqrt(9.81 / p.len));
    },
    dispose() {
      play.dispose();
      dio.dispose();
    }
  };
}

