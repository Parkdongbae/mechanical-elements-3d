// 전시대: 거북선 500원 지폐 — 코드로 그린 단순 도해(실제 지폐를 베끼지 않음: 크기·색·비례가 다르고 「500」과 거북선 실루엣만)
// + 뒤에 선 세 장면 카드. 체험: 장면을 차례로 넘기면 그 카드에 불이 들어오고 「확인된 사실 / 전해지는 이야기 / 배경 설명」 표시가 보인다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { type Ctx, boxPlinth, canvasTex } from '../common';
import { TEXT } from '../data';
import { FONT, wrapText, roundRect } from '../../../../musk/kit/text';
import { sfx } from '../../../../musk/kit/audio';

/** 거북선 옆모습 실루엣(캔버스). 가운데 (cx, cy), 길이 w */
export function drawTurtleSilhouette(g: CanvasRenderingContext2D, cx: number, cy: number, w: number, fill: string, stroke?: string): void {
  const s = w / 400;
  g.save();
  g.translate(cx - 200 * s, cy - 60 * s);
  g.scale(s, s);
  g.beginPath();
  // 선체(양 끝이 들린 배 밑)
  g.moveTo(0, 70);
  g.quadraticCurveTo(30, 112, 90, 116);
  g.lineTo(320, 116);
  g.quadraticCurveTo(372, 110, 392, 76);
  g.lineTo(370, 82);
  // 지붕(거북등)
  g.lineTo(350, 74);
  g.bezierCurveTo(330, 18, 80, 14, 52, 70);
  g.lineTo(20, 74);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = 4;
    g.stroke();
  }
  // 용머리
  g.beginPath();
  g.moveTo(350, 70);
  g.quadraticCurveTo(372, 40, 392, 34);
  g.lineTo(410, 30);
  g.lineTo(404, 42);
  g.lineTo(384, 48);
  g.quadraticCurveTo(372, 60, 364, 76);
  g.closePath();
  g.fill();
  // 돛대
  g.fillRect(170, -40, 5, 72);
  g.fillRect(250, -26, 5, 60);
  g.globalAlpha = 0.85;
  g.fillRect(140, -36, 66, 44);
  g.fillRect(226, -22, 56, 38);
  g.globalAlpha = 1;
  // 지붕 쇠못
  for (let x = 80; x < 330; x += 16) {
    const t = (x - 52) / (350 - 52);
    const y = 70 - Math.sin(t * Math.PI) * 52;
    g.fillRect(x, y - 7, 3, 7);
  }
  // 노
  g.strokeStyle = fill;
  g.lineWidth = 3;
  for (let x = 100; x <= 300; x += 25) {
    g.beginPath();
    g.moveTo(x, 104);
    g.lineTo(x - 18, 140);
    g.stroke();
  }
  g.restore();
}

/** 지폐 도해 그림 */
function noteTexture(): THREE.CanvasTexture {
  const T = TEXT.banknote;
  return canvasTex(1024, 640, (g) => {
    // 바탕: 종이(도해 느낌의 옅은 모눈)
    g.fillStyle = '#efe9dc';
    g.fillRect(0, 0, 1024, 640);
    g.strokeStyle = 'rgba(42,111,168,0.12)';
    g.lineWidth = 1;
    for (let x = 0; x < 1024; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 640);
      g.stroke();
    }
    for (let y = 0; y < 640; y += 32) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(1024, y);
      g.stroke();
    }
    // 지폐 테두리(단순한 두 줄)
    const x0 = 80;
    const y0 = 70;
    const w = 864;
    const h = 420;
    g.fillStyle = '#d9cfb8';
    roundRect(g, x0, y0, w, h, 20);
    g.fill();
    g.strokeStyle = '#6b5a3c';
    g.lineWidth = 6;
    roundRect(g, x0, y0, w, h, 20);
    g.stroke();
    g.lineWidth = 2;
    roundRect(g, x0 + 18, y0 + 18, w - 36, h - 36, 12);
    g.stroke();
    // 「500」 두 귀퉁이
    g.fillStyle = '#4a3c26';
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.font = `900 92px ${FONT}`;
    g.fillText(T.noteBig, x0 + 44, y0 + 36);
    g.textAlign = 'right';
    g.textBaseline = 'bottom';
    g.fillText(T.noteBig, x0 + w - 44, y0 + h - 30);
    g.font = `800 44px ${FONT}`;
    g.fillText(T.noteWon, x0 + w - 44, y0 + h - 124);
    // 거북선 실루엣(가운데 둥근 칸 안)
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.ellipse(x0 + w * 0.5, y0 + h * 0.53, 270, 150, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#6b5a3c';
    g.lineWidth = 3;
    g.stroke();
    // 물결
    g.strokeStyle = '#6b5a3c';
    g.lineWidth = 3;
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      for (let x = x0 + w * 0.5 - 220; x <= x0 + w * 0.5 + 220; x += 4) {
        const y = y0 + h * 0.53 + 78 + k * 16 + Math.sin(x * 0.06 + k) * 5;
        if (x === x0 + w * 0.5 - 220) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    drawTurtleSilhouette(g, x0 + w * 0.5, y0 + h * 0.5, 380, '#3b2f1d');
    // 설명 띠
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#2a6fa8';
    g.font = `800 36px ${FONT}`;
    g.fillText(T.noteCaption, 512, 560);
    g.fillStyle = '#6a6458';
    g.font = `500 22px ${FONT}`;
    const nl = wrapText(g, T.note, 900);
    nl.forEach((l, i) => g.fillText(l, 512, 604 + i * 26 - (nl.length - 1) * 13));
  });
}

type TagKind = 'fact' | 'story' | 'none';
const TAG_COL: Record<TagKind, string> = { fact: '#3d8fe0', story: '#e0902e', none: '#7d8794' };
function tagText(k: TagKind): string {
  return k === 'fact' ? TEXT.banknote.tagFact : k === 'story' ? TEXT.banknote.tagStory : TEXT.banknote.tagNone;
}

/** 장면 카드 그림(세로 판) */
function sceneTexture(i: number): THREE.CanvasTexture {
  const card = TEXT.banknote.cards[i]!;
  return canvasTex(512, 640, (g) => {
    g.fillStyle = '#141820';
    roundRect(g, 0, 0, 512, 640, 26);
    g.fill();
    const col = TAG_COL[card.tag];
    g.strokeStyle = col;
    g.lineWidth = 8;
    roundRect(g, 4, 4, 504, 632, 24);
    g.stroke();
    // 표시 띠
    g.fillStyle = col;
    roundRect(g, 30, 30, 260, 56, 28);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = `800 30px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(tagText(card.tag), 160, 59);
    g.textAlign = 'left';
    g.fillStyle = '#9fb0c8';
    g.font = `700 28px ${FONT}`;
    g.fillText(card.n, 320, 59);
    // 그림 칸
    g.save();
    g.translate(256, 250);
    if (i === 0) {
      // 빈 바닷가와 돈주머니
      g.fillStyle = '#20476b';
      g.fillRect(-200, 20, 400, 90);
      g.fillStyle = '#c9b48a';
      g.beginPath();
      g.moveTo(-200, 20);
      g.quadraticCurveTo(-40, -10, 60, 20);
      g.lineTo(200, 20);
      g.lineTo(200, -40);
      g.lineTo(-200, -40);
      g.closePath();
      g.fill();
      g.strokeStyle = '#ffd27a';
      g.setLineDash([10, 8]);
      g.lineWidth = 4;
      g.strokeRect(-150, -32, 180, 46);
      g.setLineDash([]);
      g.fillStyle = '#e8c36a';
      g.beginPath();
      g.ellipse(120, -110, 62, 70, 0, 0, Math.PI * 2);
      g.fill();
      g.fillRect(98, -196, 44, 26);
      g.fillStyle = '#6b4c12';
      g.font = `900 70px ${FONT}`;
      g.textAlign = 'center';
      g.fillText('?', 120, -104);
    } else if (i === 1) {
      // 지폐(도해) 한 장
      g.rotate(-0.08);
      g.fillStyle = '#d9cfb8';
      roundRect(g, -190, -110, 380, 200, 14);
      g.fill();
      g.strokeStyle = '#6b5a3c';
      g.lineWidth = 4;
      g.stroke();
      drawTurtleSilhouette(g, 0, -12, 230, '#3b2f1d');
      g.fillStyle = '#4a3c26';
      g.font = `900 40px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(TEXT.banknote.noteBig, -170, -78);
    } else {
      // 추천서 → 유조선 2척
      g.fillStyle = '#eef2f6';
      g.fillRect(-200, -150, 130, 170);
      g.fillStyle = '#9aa6b4';
      for (let k = 0; k < 6; k++) g.fillRect(-184, -128 + k * 24, 98, 6);
      g.fillStyle = '#3d8fe0';
      g.beginPath();
      g.moveTo(-50, -60);
      g.lineTo(10, -60);
      g.lineTo(10, -80);
      g.lineTo(50, -50);
      g.lineTo(10, -20);
      g.lineTo(10, -40);
      g.lineTo(-50, -40);
      g.closePath();
      g.fill();
      for (const yy of [-110, 0]) {
        g.fillStyle = '#9a3a25';
        g.beginPath();
        g.moveTo(70, yy);
        g.lineTo(200, yy);
        g.lineTo(188, yy + 30);
        g.lineTo(80, yy + 30);
        g.closePath();
        g.fill();
        g.fillStyle = '#1f2b3a';
        g.fillRect(70, yy - 12, 130, 12);
        g.fillStyle = '#eef0f0';
        g.fillRect(76, yy - 40, 22, 28);
      }
    }
    g.restore();
    // 제목·한 줄
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillStyle = '#ffffff';
    g.font = `900 40px ${FONT}`;
    g.fillText(TEXT.banknote.sceneIcons[i]!, 32, 430);
    g.fillStyle = '#b9c6d8';
    g.font = `500 26px ${FONT}`;
    wrapText(g, card.t, 440).forEach((l, k) => g.fillText(l, 32, 492 + k * 34));
  });
}

export interface NoteDisplay {
  update(dt: number, t: number): void;
}

export function buildBanknote(c: Ctx, pos: [number, number]): NoteDisplay {
  const [px, pz] = pos;
  const kit = c.kit;
  const H = 0.82;
  boxPlinth(c, px, pz, 0.55, 0.95, H);
  // 받침 위 비스듬한 틀(동쪽, 걸어오는 쪽을 봄)
  const frame = new THREE.Group();
  const tilt = 1.0;
  const nw = 1.6;
  const nh = nw * (640 / 1024);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.05, nh + 0.1, nw + 0.1), c.M.frame);
  frame.add(board);
  const noteTex = noteTexture();
  const note = new THREE.Mesh(new THREE.PlaneGeometry(nw, nh), new THREE.MeshStandardMaterial({ map: noteTex, roughness: 0.6, emissive: 0xffffff, emissiveMap: noteTex, emissiveIntensity: c.bright ? 0.05 : 0.18 }));
  note.rotation.y = Math.PI / 2;
  note.position.x = 0.03;
  frame.add(note);
  // 유리 덮개(살짝 띄움)
  const glassM = c.P.get('sh:glass', () => new THREE.MeshPhysicalMaterial({ color: 0xdfefff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.12, depthWrite: false }));
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.01, nh + 0.08, nw + 0.08), glassM);
  glass.position.x = 0.07;
  frame.add(glass);
  frame.rotation.z = tilt; // 판 앞면(+x)이 동쪽 위를 보게 — 윗변이 서쪽으로 눕는다
  frame.position.set(px + 0.02, H + 0.36, pz);
  kit.root.add(frame);
  // 틀 받침 다리(받침 윗면까지)
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.8), c.M.frame);
  leg.position.set(px - 0.12, H + 0.15, pz);
  c.statics.add(leg);

  // 세 장면 카드(뒤쪽에 선 판, 동쪽을 봄)
  const cards: THREE.MeshStandardMaterial[] = [];
  const cw = 0.86;
  const ch = cw * (640 / 512);
  for (let i = 0; i < 3; i++) {
    const tex = sceneTexture(i);
    const m = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35, roughness: 0.4 });
    cards.push(m);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), m);
    const z = pz - (i - 1) * (cw + 0.14); // 서쪽을 보는 사람에게 왼쪽(남)부터 1 → 3
    p.rotation.y = Math.PI / 2;
    p.position.set(px - 1.55, 1.25 + ch / 2, z);
    kit.root.add(p);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, ch + 0.06, cw + 0.06), c.M.frame);
    back.position.set(px - 1.575, 1.25 + ch / 2, z);
    c.statics.add(back);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.25, 0.05), c.M.frame);
    post.position.set(px - 1.58, 0.625, z);
    c.statics.add(post);
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 3 * cw + 0.5), c.M.frame);
  base.position.set(px - 1.58, 0.03, pz);
  c.statics.add(base);
  kit.collider.addBox(px - 1.58, pz, 0.25, 1.6);

  const exp = new NoteExperience(cards);
  kit.station({
    id: 'banknote-500',
    title: TEXT.banknote.title,
    pos: [px + 0.15, pz],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 2.3,
    bubbleY: 2.2,
    verb: TEXT.banknote.verb,
    experience: exp,
    view: { pos: [px + 3.8, 2.3, pz - 0.9], target: [px - 0.6, 1.5, pz - 1.0] }
  });
  return {
    update(_dt: number, t: number): void {
      exp.pulse(t);
    }
  };
}

class NoteExperience implements Experience {
  private x: ExperienceCtx | null = null;
  private idx = 0;
  private box: HTMLElement | null = null;
  private prevBtn: HTMLButtonElement | null = null;
  private nextBtn: HTMLButtonElement | null = null;
  constructor(private cards: THREE.MeshStandardMaterial[]) {}
  enter(x: ExperienceCtx): void {
    this.x = x;
    const T = TEXT.banknote;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.box = document.createElement('div');
    this.box.className = 'mk-exp-card';
    x.panel.body.appendChild(this.box);
    const row = document.createElement('div');
    row.className = 'mk-exp-seg';
    this.prevBtn = document.createElement('button');
    this.prevBtn.type = 'button';
    this.prevBtn.textContent = T.prev;
    this.nextBtn = document.createElement('button');
    this.nextBtn.type = 'button';
    this.nextBtn.textContent = T.next;
    this.prevBtn.addEventListener('click', () => this.go(this.idx - 1));
    this.nextBtn.addEventListener('click', () => this.go(this.idx + 1));
    row.append(this.prevBtn, this.nextBtn);
    x.panel.body.appendChild(row);
    x.panel.text([T.know, T.note], 'mk-exp-note');
    this.go(0);
  }
  private go(i: number): void {
    const T = TEXT.banknote;
    this.idx = Math.max(0, Math.min(2, i));
    const card = T.cards[this.idx]!;
    if (this.box) {
      const col = TAG_COL[card.tag];
      this.box.innerHTML = '';
      const tag = document.createElement('span');
      tag.textContent = tagText(card.tag);
      tag.style.cssText = `display:inline-block;padding:2px 10px;border-radius:999px;background:${col};color:#fff;font-weight:800;font-size:13px;margin-bottom:6px`;
      const n = document.createElement('small');
      n.textContent = ` ${card.n}`;
      n.style.cssText = 'opacity:.7;margin-left:6px';
      const b = document.createElement('b');
      b.textContent = card.t;
      b.style.cssText = 'display:block;font-size:18px;margin:4px 0';
      const p = document.createElement('p');
      p.textContent = card.b;
      this.box.append(tag, n, b, p);
      this.box.classList.remove('pop');
      void this.box.offsetWidth;
      this.box.classList.add('pop');
    }
    if (this.prevBtn) this.prevBtn.disabled = this.idx === 0;
    if (this.nextBtn) this.nextBtn.disabled = this.idx === 2;
    sfx('blip');
  }
  pulse(t: number): void {
    this.cards.forEach((m, i) => {
      const on = this.x !== null && i === this.idx;
      m.emissiveIntensity = on ? 0.75 + 0.15 * Math.sin(t * 4) : this.x ? 0.12 : 0.35;
    });
  }
  update(): void {}
  exit(): void {
    this.x = null;
    this.box = null;
  }
}

