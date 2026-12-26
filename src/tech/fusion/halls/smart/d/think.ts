// smart-think 「생각해 보기 — 줄어드는 일과 새로 생기는 일」 — 일 카드 넷을 줄어드는 일 · 달라지는 일 · 새로 생기는 일 그릇에 놓는다. 정답·점수 없음(FV-037, FV-038 은 같은 무게로 설명에).
// 되묻는 갈래(붉은 줄 없이): 카드를 고르지 않음 / 놓지 않은 카드가 있음 / 넷을 모두 한 그릇에 / 보통에서 한 줄이 비었음. 적은 글은 어디에도 보내거나 남기지 않는다.
// 그리기 호출: 카드 1 · 그림판 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, ease, el, paint as dye } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { Lab, addRow, backBoard, boardBg, boardBox, boardText, inst, pBox, pCyl, setAt, stage, toggles } from '../kit';

const D = EXP.think;
const T = STATIONS['smart-think'];
const L = T.labels;
const NAMES = [L.b0!, L.b1!, L.b2!];
const COL = [0x5fa8dc, 0x9ab84a, 0xe8b04a];
const BX = [-0.72, 0, 0.72];
const BZ = 0.24;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  let pick = -1;
  /** 카드마다 놓은 그릇(−1 = 아직) */
  let side = [-1, -1, -1, -1];
  const board = backBoard(c, st, { pw: 1300, ph: 600, w: 2.0, y: 0.98 }, (q, w, h) => {
    boardBg(q, w, h, '#2b2a44');
    boardText(q, D.ask[0]!, w / 2, 56, 50, '#ffffff', 'center', w - 60);
    boardText(q, D.ask[1]!, w / 2, 122, 50, '#ffffff', 'center', w - 60);
    NAMES.forEach((t, k) => {
      const cw = (w - 80) / 3;
      const x = 28 + k * (cw + 12);
      boardBox(q, x, 172, cw, h - 196, 22, 'rgba(255,255,255,.09)');
      boardText(q, t, x + cw / 2, 212, 42, ['#8fd6ff', '#cfe88a', '#ffcf7a'][k]!, 'center', cw - 30);
      let y = 282;
      side.forEach((v, i) => {
        if (v !== k) return;
        // 긴 이름은 두 줄로
        const ws = D.cards[i]!.split(' ');
        const cut = Math.ceil(ws.length / 2);
        boardText(q, ws.slice(0, cut).join(' '), x + 24, y, 34, '#ffffff', 'left', cw - 44);
        boardText(q, ws.slice(cut).join(' '), x + 24, y + 36, 34, '#ffffff', 'left', cw - 44);
        y += 80;
      });
    });
  });
  const bowl = (hex: number): THREE.BufferGeometry => dye(new THREE.LatheGeometry([[0, 0], [0.215, 0], [0.285, 0.11], [0.27, 0.11], [0.2, 0.02], [0, 0.02]].map(([x, y]) => new THREE.Vector2(x!, y!)), 48), hex);
  st.put([...BX.flatMap((x, i) => [bowl(COL[i]!).translate(x, 0.024, BZ), pCyl(0xefe6dc, 0.29, 0.02, 'y', x, 0.01, BZ, 40)]), pBox(0xb98a5a, 1.3, 0.05, 0.2, 0, 0.025, -0.32)], M.paint);
  BX.forEach((x, i) => st.tg(NAMES[i]!, x, 0.055, BZ + 0.33, COL[i]));
  const cards = inst([pBox(0xfff6d8, 0.2, 0.008, 0.13), pBox(0x9a6aa8, 0.2, 0.012, 0.022, 0, 0, -0.054)], M.paint, 4, st.g);

  let cardTg: ReturnType<typeof toggles> | null = null;
  let mineBox: HTMLElement | null = null;
  let ta: HTMLTextAreaElement | null = null;
  let count: HTMLElement | null = null;
  const sync = (): void => {
    cardTg?.paint([0, 1, 2, 3].map((i) => i === pick));
    cardTg?.btns.forEach((b, i) => (b.textContent = side[i]! < 0 ? D.cards[i]! : `${D.cards[i]} → ${NAMES[side[i]!]}`));
    if (mineBox) mineBox.style.display = lab.easy ? 'none' : '';
    const n = (k: number): number => side.filter((v) => v === k).length;
    if (count) count.textContent = fill(D.count, { 가: n(0), 나: n(1), 다: n(2) });
    board.redraw();
  };
  const choose = (i: number): void => {
    pick = i;
    lab.res?.set('', '');
    sync();
  };
  const end = (): string => (new Set(side).size === 1 ? D.same : D.success);
  const drop = (k: number): void => {
    if (pick < 0) return void lab.res?.set('info', D.pick);
    side[pick] = k;
    pick = -1;
    if (side.includes(-1)) lab.res?.set('info', D.placed);
    else if (lab.easy) lab.res?.set('ok', end());
    else lab.res?.set('info', D.write);
    sync();
  };
  const finish = (): void => {
    if (side.includes(-1)) lab.res?.set('info', D.left);
    else if (!lab.easy && !ta?.value.trim()) lab.res?.set('info', D.write);
    else lab.res?.set('ok', end());
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: [],
    view: { pos: st.W(0, 1.25, 2.65), target: st.W(0, 0.48, 0) },
    bubbleY: st.top + 1.6,
    controls: (p) => {
      p.body.appendChild(el('div', 'fs-sec', D.card));
      cardTg = toggles(p.body, D.cards, 'card', (i) => (lab.user(), choose(i)));
      addRow(p.body, ...D.put.map((t, k) => btn(t, `put${k}`, () => (lab.user(), drop(k)))));
      count = el('p', 'fs-count');
      p.body.appendChild(count);
      mineBox = el('div');
      ta = el('textarea', 'fs-in');
      ta.maxLength = 80;
      ta.placeholder = D.ph;
      ta.dataset.k = 'mine';
      ta.setAttribute('aria-label', D.mine);
      mineBox.append(el('div', 'fs-sec', D.mine), ta);
      p.body.appendChild(mineBox);
      addRow(p.body, btn(D.done, 'done', () => (lab.user(), finish()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      pick = -1;
      side = [-1, -1, -1, -1];
      if (ta) ta.value = '';
      sync();
    },
    demo: () => {
      lab.after(0.8, () => choose(0));
      lab.after(1.8, () => drop(1));
      lab.after(3.2, () => choose(2));
      lab.after(4.2, () => {
        drop(2);
        lab.demoing = false;
      });
    },
    exit: () => {
      cardTg = null;
      mineBox = count = null;
      ta = null;
    }
  });

  const home = (i: number): [number, number, number] => [-0.48 + i * 0.32, 0.055, -0.32];
  const at = [0, 1, 2, 3].map((i) => new THREE.Vector3(...home(i)));
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      for (let i = 0; i < 4; i++) {
        // 전시 모습: 카드가 그릇을 옮겨 다닌다(답이 하나가 아니라는 뜻)
        const v = lab.on ? side[i]! : Math.floor(t / 4 + i * 0.7) % 4 === 3 ? -1 : (Math.floor(t / 4 + i * 0.7) + i) % 3;
        const h = home(i);
        const mates = lab.on ? side.slice(0, i).filter((q) => q === v).length : i;
        const to = v < 0 ? [h[0], pick === i ? 0.15 : h[1], h[2]] : [BX[v]! + (mates % 2 ? 0.025 : -0.025), 0.05 + mates * 0.011, BZ + (mates > 1 ? 0.02 : -0.015)];
        const p = at[i]!;
        const far = Math.hypot(p.x - to[0]!, p.z - to[2]!);
        p.x = ease(p.x, to[0]!, d, 4);
        p.z = ease(p.z, to[2]!, d, 4);
        p.y = ease(p.y, to[1]! + Math.min(0.26, far * 0.9), d, 8);
        setAt(cards, i, p.x, p.y, p.z, 1, v < 0 ? 0 : [0.2, -0.25, 0.35, -0.1][i]);
      }
    },
    dispose: () => lab.dispose()
  };
}
