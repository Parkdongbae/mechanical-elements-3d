// meaning-good 「기술의 좋은 영향」(작업자) — 받침 없음, 큰 영향 저울(scale.ts)의 서쪽 접시 앞. 체험: 카드 여섯 장을 고르고 네 칸(생활 환경·
// 산업과 경제·문화와 예술·직업 세계) 가운데 하나를 누르면, 맞을 때 3D 왼쪽 접시의 그 칸에 토큰이 쌓이고 접시가 조금 내려간다.
// 여섯 장을 다 올려 네 칸이 다 차면 저울이 반짝이고 성공. 「새 직업이 생겨요」를 문화와 예술 칸에 올리면 badJobArt, 그 밖 틀림은 wrong.
// 쉬움 = 칸 이름 옆에 예. 시범 보기는 카드 하나를 놓아 보인 뒤 나머지를 채워 성공으로 끝난다. 글은 data.ts 의 GOOD·SCALE(V1-039~049).
// 체험을 나가도 접시 위 토큰은 남는다(나쁜 영향 전시대와 함께 보이게). 「처음부터」는 이 전시대 몫(왼쪽 접시)만 비운다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, el, resultLine, levelRow, infoInto, setHook, light, row, Timeline, GOOD as GOOD_C, type ResLine } from '../common';
import { GOOD, SCALE, STATIONS, UI, NOTE_SYMBOL, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import type { Scale } from './scale';

const T = GOOD.exp;
type Card = (typeof T.cards)[number];

export function build(c: Ctx, s: Slot, tags: TagBag, sc: Scale): Part {
  const [x, z] = s.pos;
  tags.add(GOOD.title, [x + 0.1, 2.32, z + 0.75], { yaw: Math.PI, color: GOOD_C, scale: 1.5 });
  light(c, [x + 0.2, 5.0, z - 1.4], [x + 0.2, 0.9, z + 0.8], { intensity: 150, angle: 0.42 });

  const tl = new Timeline();
  let easy = true;
  let demo = false;
  let sel: string | null = null;
  const placed = new Set<string>();
  let ui: { res: ResLine; cards: Map<string, HTMLButtonElement>; bins: Map<string, HTMLButtonElement> } | null = null;
  const binName = (id: string): string => GOOD.bins.find((b) => b.id === id)?.name ?? id;

  const paint = (): void => {
    if (!ui) return;
    for (const cd of T.cards) {
      const b = ui.cards.get(cd.id)!;
      b.classList.toggle('sel', sel === cd.id);
      b.classList.toggle('done', placed.has(cd.id));
    }
    for (const bn of GOOD.bins) {
      const b = ui.bins.get(bn.id)!;
      const need = T.cards.filter((cd) => cd.bin === bn.id).length;
      const n = T.cards.filter((cd) => cd.bin === bn.id && placed.has(cd.id)).length;
      b.querySelector('small')!.style.display = easy ? '' : 'none';
      b.querySelector('em')!.textContent = `${n} / ${need}`;
      b.classList.toggle('good', n >= need);
    }
  };
  const flash = (b: HTMLElement | undefined): void => {
    if (!b) return;
    b.classList.add('bad');
    setTimeout(() => b.classList.remove('bad'), 1200);
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    sel = null;
    placed.clear();
    sc.good = [];
    sc.glow = false;
    sc.refresh();
    ui?.res.set('', '');
    paint();
  };
  const pick = (id: string): void => {
    if (placed.has(id)) return;
    sel = sel === id ? null : id;
    if (!demo) ui?.res.set('', '');
    paint();
  };
  /** 고른 카드를 칸에 올리기 — 맞으면 true */
  const put = (bin: string, cardId: string | null = sel): boolean => {
    if (!ui) return false;
    const cd = T.cards.find((k) => k.id === cardId) as Card | undefined;
    if (!cd || placed.has(cd.id)) {
      ui.res.set('info', T.pick);
      return false;
    }
    if (cd.bin !== bin) {
      ui.res.set('bad', cd.id === 'g6' && bin === 'art' ? T.badJobArt : fill(T.wrong, { 맞는칸: binName(cd.bin) }));
      flash(ui.bins.get(bin));
      sel = cd.id;
      paint();
      return false;
    }
    placed.add(cd.id);
    sel = null;
    sc.good = T.cards.filter((k) => placed.has(k.id)).map((k) => k.bin);
    if (placed.size === T.cards.length) {
      sc.glow = true;
      ui.res.set('ok', T.success);
      demo = false;
    } else ui.res.set('info', fill(T.put, { 칸: binName(bin) }));
    sc.refresh();
    paint();
    return true;
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    sel = 'g2';
    ui?.res.set('info', T.demo[0]!);
    paint();
    tl.add(1.6, () => {
      put('life', 'g2');
      if (demo) ui?.res.set('info', T.demo[1]!);
    });
    for (const cd of T.cards.filter((k) => k.id !== 'g2')) tl.add(cd === T.cards[0] ? 1.8 : 0.7, () => put(cd.bin, cd.id));
  };

  // 남쪽을 보는 시점이라 화면 오른쪽이 서쪽 — 창이 오른쪽을 가리므로 과녁을 접시보다 서쪽에 두어 접시·기둥이 화면 왼쪽·가운데에 오게
  const view = { pos: [9.8, 2.75, 4.2] as [number, number, number], target: [9.8, 0.95, 7.4] as [number, number, number] };
  const exp = new Exp({
    title: GOOD.title,
    line: GOOD.line,
    desc: GOOD.desc,
    view,
    orbit: [1.6, 6],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      p.text(T.pick);
      const cardsEl = el('div', 'mn-cards');
      const cards = new Map<string, HTMLButtonElement>();
      for (const cd of T.cards) {
        const b = el('button', '', cd.text);
        b.type = 'button';
        b.addEventListener('click', () => {
          if (demo) {
            tl.cancel();
            demo = false;
          }
          pick(cd.id);
        });
        cardsEl.appendChild(b);
        cards.set(cd.id, b);
      }
      p.body.appendChild(cardsEl);
      const binsEl = el('div', 'mn-bins');
      const bins = new Map<string, HTMLButtonElement>();
      for (const bn of GOOD.bins) {
        const b = el('button');
        b.type = 'button';
        b.append(el('span', '', bn.name), el('small', '', bn.hint), el('em'));
        b.addEventListener('click', () => {
          if (demo) {
            tl.cancel();
            demo = false;
          }
          put(bn.id);
        });
        binsEl.appendChild(b);
        bins.set(bn.id, b);
      }
      p.body.appendChild(binsEl);
      const res = resultLine(p.body);
      ui = { res, cards, bins };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      const rd = el('div', 'mn-rule');
      rd.append(el('b', '', T.readTitle), el('span', '', T.read));
      p.body.appendChild(rd);
      p.body.appendChild(el('p', 'mk-exp-note', SCALE.note));
      const n = el('p', 'mk-exp-note');
      n.append(noteEl(SCALE.tilt), ' ', noteEl(NOTE_SYMBOL));
      p.body.appendChild(n);
      if (sc.glow && placed.size === T.cards.length) res.set('ok', T.success);
      paint();
      setHook('__mnC', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[GOOD.id], GOOD_C),
    exit: () => {
      tl.cancel();
      demo = false;
      sel = null;
      ui = null;
      setHook('__mnC', null);
    }
  });
  const hook = {
    /** 'g2:life' — 카드 g2 를 생활 환경 칸에 */
    put: (a: string) => {
      const [id, bin] = a.split(':');
      return put(bin ?? '', id ?? null);
    },
    pick: (id: string) => pick(id),
    demo: () => startDemo(),
    reset: () => reset(),
    state: () => ({ station: GOOD.id, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '', easy, demo, sel, placed: [...placed], tilt: +sc.tilt().toFixed(3), target: +sc.target().toFixed(3), glow: sc.glow, good: [...sc.good], bad: [...sc.bad] })
  };
  c.kit.station({ id: GOOD.id, title: GOOD.title, pos: [x, z - 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.1, verb: STATIONS[GOOD.id].verb, experience: exp, desc: GOOD.desc });

  return {
    update(dt) {
      tl.update(dt);
    },
    dispose() {
      tl.cancel();
      setHook('__mnC', null);
    }
  };
}
