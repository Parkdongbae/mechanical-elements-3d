// mobile-now 지금과 앞으로, 함께 생각해 볼 것 — 「지금의 쓰임」 낱말 넷(교과서: 클라우드 컴퓨팅·빅데이터·사물 인터넷·확장 현실)과
// 카드 네 장(개인 정보·사이버 예절·저작권·가까운 무선)을 뒤집고 마음에 드는 생각을 고르는 체험.
// 맞고 틀림이 없고 한쪽 결론을 내리지 않는다. 발표만 된 일·앞날 예측은 싣지 않는다.
import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, D_COLOR, Exp, addStation, boxPlinth, ease, light, localToWorld, pickOn, statusLine, testHook } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { FONT } from '../../../../../musk/kit/text';
import { sfx } from '../../../../../musk/kit/audio';
import { T } from './text';
import { box, cyl, stand, standView } from '../cell/util';

const S = TEXT.now;
const SLOT = SLOTS['mobile-now']!;
const CARD_X = [-0.47, 0.06, 0.59, 1.12];

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number): number {
  let line = '';
  let yy = y;
  for (const ch of text) {
    if (g.measureText(line + ch).width > maxW && line) {
      g.fillText(line, x, yy);
      line = ch === ' ' ? '' : ch;
      yy += lh;
    } else line += ch;
  }
  if (line) g.fillText(line, x, yy);
  return yy + lh;
}

export function buildNow(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  const PH = 0.78;
  boxPlinth(c, px, pz, 1.4, 0.6, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  box(2.8, 0.04, 1.2, M.woodLight, 0, 0.02, 0, st);

  const state = {
    sel: -1,
    flipped: S.cards.map(() => false),
    pick: S.cards.map(() => -1)
  };

  // ── 스마트폰(이동 통신 · 위성 신호로 자리 찾기 · 가까운 무선이 함께 들어 있어요) ──
  const phone = new THREE.Group();
  phone.position.set(-1.07, 0.04, 0.12);
  phone.rotation.y = 0.28;
  dyn.add(phone);
  box(0.5, 0.82, 0.045, M.ink, 0, 0.41, 0, phone);
  box(0.28, 0.025, 0.16, M.alu, 0, 0.0, -0.07, phone);
  const hl = (): number => (state.sel >= 0 ? state.sel : -1);
  const phoneScr = new Board(400, 700, 0.44, 0.74, () => {}, 0.9);
  phoneScr.mesh.position.set(0, 0.41, 0.025);
  phone.add(phoneScr.mesh);
  const drawPhone = (): void => {
    phoneScr.setDraw((g, w, h) => {
      g.fillStyle = '#0d1320';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#6fe0ff';
      g.font = `800 34px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(T.now.phoneTitle, w / 2, 52);
      // 카드 번호 → 줄: 카드 1(개인 정보 — 내 자리) = 위성 신호로 자리 찾기, 카드 2(사이버 예절) = 이동 통신, 카드 3(저작권) = 없음, 카드 4 = 가까운 무선
      const rowOf = [1, 0, -1, 2];
      T.now.phoneRows.forEach((nm, r) => {
        const y = 150 + r * 170;
        const on = hl() >= 0 && rowOf[hl()] === r;
        g.fillStyle = on ? 'rgba(255,209,102,0.32)' : 'rgba(111,224,255,0.12)';
        g.beginPath();
        g.roundRect(24, y - 62, w - 48, 124, 20);
        g.fill();
        g.strokeStyle = on ? '#ffd166' : '#6fe0ff';
        g.fillStyle = on ? '#ffd166' : '#6fe0ff';
        g.lineWidth = 6;
        const ix = 82;
        if (r === 0) {
          for (let k = 0; k < 4; k++) g.fillRect(ix - 28 + k * 16, y + 22 - k * 14, 10, 14 + k * 14);
        } else if (r === 1) {
          g.beginPath();
          g.arc(ix, y - 8, 22, Math.PI, 0);
          g.lineTo(ix, y + 30);
          g.closePath();
          g.stroke();
          g.beginPath();
          g.arc(ix, y - 8, 7, 0, Math.PI * 2);
          g.fill();
        } else {
          for (const rr of [10, 22, 34]) {
            g.beginPath();
            g.arc(ix - 14, y + 4, rr, -0.7, 0.7);
            g.stroke();
          }
          g.beginPath();
          g.arc(ix - 18, y + 4, 4, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = '#eef4ff';
        g.font = `800 ${nm.length > 8 ? 26 : 30}px ${FONT}`;
        g.textAlign = 'left';
        g.fillText(nm, 140, y + 4);
        g.textAlign = 'center';
      });
    });
  };
  drawPhone();

  // ── 생각 카드 세 장(앞 = 제목, 뒤 = 물음과 고른 생각) ──
  const faces: { g: THREE.Group; front: Board; back: Board; t: number }[] = [];
  const CW = 0.5;
  const CH = 0.7;
  const paintBack = (k: number): void => {
    const card = S.cards[k]!;
    faces[k]!.back.setDraw((g, w, h) => {
      g.fillStyle = c.bright ? '#fff4da' : '#2a2216';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 8;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = c.bright ? '#2a1d12' : '#f6ecd6';
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      g.font = `800 38px ${FONT}`;
      g.fillText(card.title, 28, 66);
      g.font = `700 27px ${FONT}`;
      let y = wrap(g, card.q, 28, 112, w - 56, 36);
      if (state.pick[k]! >= 0) {
        y += 8;
        g.fillStyle = '#b8721f';
        g.font = `800 28px ${FONT}`;
        g.fillText(T.now.other, 28, y);
        y += 40;
        g.font = `700 27px ${FONT}`;
        card.picks.forEach((pk, i) => {
          g.fillStyle = i === state.pick[k] ? '#2a8a56' : c.bright ? '#2a1d12' : '#f6ecd6';
          y = wrap(g, `${i === state.pick[k] ? '● ' : '○ '}${pk}`, 28, y, w - 56, 36) + 4;
        });
      }
    });
  };
  S.cards.forEach((card, k) => {
    const g = new THREE.Group();
    g.position.set(CARD_X[k]!, 0.04 + CH / 2 + 0.06, -0.12);
    const front = new Board(432, 592, CW, CH, (gg, w, h) => {
      gg.fillStyle = c.bright ? '#fde7b0' : '#3a2e18';
      gg.fillRect(0, 0, w, h);
      gg.strokeStyle = '#c9a24a';
      gg.lineWidth = 10;
      gg.strokeRect(5, 5, w - 10, h - 10);
      gg.fillStyle = c.bright ? '#2a1d12' : '#f6ecd6';
      gg.textAlign = 'center';
      gg.textBaseline = 'middle';
      gg.font = `800 120px ${FONT}`;
      gg.fillText(String(k + 1), w / 2, h * 0.38);
      // 카드 이름·「눌러 뒤집기」는 밝은 방에서도 읽히게 크고 진하게(빛남은 밝은 모드에서 낮춤)
      gg.font = `900 60px ${FONT}`;
      gg.fillText(card.title, w / 2, h * 0.64, w - 40);
      gg.font = `900 38px ${FONT}`;
      gg.fillStyle = c.bright ? '#5a300a' : '#e8b860';
      gg.fillText(T.now.flip, w / 2, h * 0.86, w - 40);
    }, c.bright ? 0.18 : 0.4);
    const back = new Board(432, 592, CW, CH, () => {}, 0.4);
    back.mesh.rotation.y = Math.PI;
    front.mesh.position.z = 0.006;
    back.mesh.position.z = -0.006;
    g.add(front.mesh, back.mesh);
    box(0.46, 0.08, 0.14, M.wood, 0, -CH / 2 - 0.02, 0, g);
    dyn.add(g);
    faces.push({ g, front, back, t: 0 });
    paintBack(k);
  });

  const tp = (lx: number, ly: number, lz: number): [number, number, number] => localToWorld(px, pz, yaw, lx, PH + ly, lz);
  tags.add(TEXT.near.tags.phone, tp(-1.0, 1.0, 0.1), { yaw, color: D_COLOR });
  light(c, [px - Math.sin(yaw) * 0.4, 3.9, pz + Math.cos(yaw) * 1.4], [px, PH + 0.5, pz], { intensity: 140, angle: 0.55, color: 0xfff0d8 });

  // ── 체험 ──
  let status: ReturnType<typeof statusLine> | null = null;
  let seg: { el: HTMLElement; set(i: number): void } | null = null;
  let qEl: HTMLElement | null = null;
  let picksEl: HTMLElement | null = null;
  let afterEl: HTMLElement | null = null;
  let stopPick: (() => void) | null = null;

  const paintPicks = (): void => {
    if (!picksEl || !qEl || !afterEl) return;
    picksEl.textContent = '';
    afterEl.textContent = '';
    if (state.sel < 0) {
      qEl.textContent = '';
      return;
    }
    const card = S.cards[state.sel]!;
    qEl.textContent = card.q;
    const chosen = state.pick[state.sel]!;
    card.picks.forEach((pk, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mk-btn' + (chosen === i ? ' mk-btn-primary' : '');
      b.textContent = pk;
      b.style.margin = '3px 6px 3px 0';
      b.addEventListener('click', () => choose(i));
      picksEl!.appendChild(b);
    });
    if (chosen >= 0) {
      afterEl.innerHTML = '';
      const a = document.createElement('div');
      a.textContent = S.after;
      a.style.fontWeight = '800';
      const o = document.createElement('div');
      o.textContent = `${T.now.other}: ${card.picks.join(' / ')}`;
      o.style.marginTop = '4px';
      afterEl.append(a, o);
    }
  };
  const flipTo = (k: number): void => {
    state.sel = k;
    state.flipped[k] = true;
    seg?.set(k);
    drawPhone();
    paintPicks();
    status?.set(state.pick[k]! >= 0 ? S.after : T.now.pickAsk, 'info');
    sfx('blip', 0.25);
  };
  function choose(i: number): void {
    if (state.sel < 0) return;
    state.pick[state.sel] = i;
    paintBack(state.sel);
    paintPicks();
    status?.set(S.after, 'ok');
    sfx('ok', 0.4);
  }

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc],
    get view() {
      return standView(px, PH, pz, yaw, 3.1, 1.2, 0.2, 0.45);
    },
    notes: ['simple'],
    orbit: [1.8, 5],
    build(x, p) {
      void x;
      // 지금의 쓰임(교과서 낱말 넷)
      const uh = p.text(S.usesTitle);
      uh.style.fontWeight = '800';
      p.text(S.usesHint, 'mk-exp-note');
      let useCard: { set(big: string, title: string, note?: string): void } | null = null;
      p.choices(S.uses.map((u) => u.word), (i) => {
        const u = S.uses[i]!;
        useCard?.set(u.word, u.text);
        sfx('blip', 0.2);
      }, 0);
      useCard = p.card();
      useCard.set(S.uses[0]!.word, S.uses[0]!.text);
      const th = p.text(S.exp);
      th.style.fontWeight = '800';
      th.style.marginTop = '10px';
      p.text(T.now.hint);
      seg = p.choices(S.cards.map((cd, i) => `${T.now.cardWord} ${i + 1} · ${cd.title}`), (i) => flipTo(i), state.sel);
      qEl = p.text('');
      picksEl = document.createElement('div');
      p.body.appendChild(picksEl);
      afterEl = document.createElement('div');
      afterEl.className = 'mk-exp-text';
      p.body.appendChild(afterEl);
      status = statusLine(p);
      status.set(T.now.start, 'info');
      paintPicks();
      stopPick = pickOn(c, faces.map((f) => f.front.mesh), (hit) => {
        const k = faces.findIndex((f) => f.front.mesh === hit.object);
        if (k >= 0) flipTo(k);
      });
      p.button(S.exp, () => {
        state.sel = -1;
        state.flipped = S.cards.map(() => false);
        state.pick = S.cards.map(() => -1);
        S.cards.forEach((_, k) => paintBack(k));
        seg?.set(-1);
        drawPhone();
        paintPicks();
        status?.set(T.now.start, 'info');
      });
    },
    exit() {
      stopPick?.();
      stopPick = null;
      status = null;
      seg = null;
      qEl = null;
      picksEl = null;
      afterEl = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.0, bubbleY: 2.3 });
  testHook(S.id, {
    flip1: () => flipTo(0),
    pick1: () => choose(0)
  });
  void cyl;
  return {
    stations: 1,
    update(dt) {
      faces.forEach((f, k) => {
        f.t = ease(f.t, state.flipped[k] ? 1 : 0, dt, 6);
        f.g.rotation.y = f.t * Math.PI;
      });
    }
  };
}
