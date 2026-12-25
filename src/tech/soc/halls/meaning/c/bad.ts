// meaning-bad 「기술의 나쁜 영향과 고친 일」(작업자) — 받침 없음, 큰 영향 저울(scale.ts)의 동쪽 접시 앞. 접시 뒤에는 작은 도시 단면(굴뚝·연기 구름)과
// 대기 정화법 판. 체험: 나쁜 영향 카드 다섯과 스모그 카드를 눌러 오른쪽 접시에 올린다(접시가 내려가고, 스모그를 올리면 연기 구름이 짙어짐).
// 스모그가 아닌 카드를 올리면 「함께 생각해 볼 것」 물음(ask)이 뜬다. 고친 일 카드(대기 정화법)를 고른 뒤 스모그 카드를 누르면 linked —
// 연기 구름이 줄고 접시가 조금 올라오며 정화법 판에 카드가 붙는다. 다른 카드에 이으면 badLink. 마지막에 세 갈래 고르기:
// 「어떻게 쓰느냐에 따라 달라요」 = 성공, 「기술은 나쁘다」 = badBad, 「기술은 좋다」 = badGood, 고친 일 없이 고르면 needLink.
// 쉬움 = 스모그 카드 옆 짝(고친 일 카드)이 반짝임. 무섭게 그리지 않는다(사람 없음, 회색 구름만). 글은 data.ts 의 BAD·SCALE(V1-050~061, 판정 4).
// 「처음부터」는 이 전시대 몫(오른쪽 접시·연기·정화법 판)만 되돌린다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, el, resultLine, levelRow, infoInto, setHook, light, row, Timeline, BAD as BAD_C, type ResLine } from '../common';
import { BAD, SCALE, STATIONS, UI, NOTE_SYMBOL } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import type { Scale } from './scale';

const T = BAD.exp;
const ALL = [...T.cards, T.smog];

export function build(c: Ctx, s: Slot, tags: TagBag, sc: Scale): Part {
  const [x, z] = s.pos;
  tags.add(BAD.title, [x + 0.35, 2.9, z + 0.75], { yaw: Math.PI, color: BAD_C, scale: 1.5 });
  light(c, [x, 5.0, z - 1.4], [x + 0.1, 1.0, z + 1.3], { intensity: 150, angle: 0.45 });

  const tl = new Timeline();
  let easy = true;
  let demo = false;
  let lawSel = false;
  let chosen = -1;
  const placed: string[] = [];
  let ui: { res: ResLine; tip: HTMLElement; cards: Map<string, HTMLButtonElement>; law: HTMLButtonElement; chips: HTMLButtonElement[] } | null = null;

  const paint = (): void => {
    if (!ui) return;
    for (const cd of ALL) {
      const b = ui.cards.get(cd.id)!;
      b.classList.toggle('done', placed.includes(cd.id));
      b.classList.toggle('blink', easy && !sc.linked && lawSel && cd.id === 'smog');
    }
    ui.law.classList.toggle('sel', lawSel);
    ui.law.classList.toggle('done', sc.linked);
    ui.law.classList.toggle('blink', easy && !sc.linked && !lawSel);
    ui.chips.forEach((b, i) => b.classList.toggle('sel', chosen === i));
  };
  const sync = (): void => {
    sc.bad = [...placed];
    sc.refresh();
  };
  const flash = (b: HTMLElement | undefined): void => {
    if (!b) return;
    b.classList.add('bad');
    setTimeout(() => b.classList.remove('bad'), 1200);
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    lawSel = false;
    chosen = -1;
    placed.length = 0;
    sc.linked = false;
    sync();
    if (ui) {
      ui.res.set('', '');
      ui.tip.textContent = '';
    }
    paint();
  };
  const put = (id: string): void => {
    if (!ui || placed.includes(id) || !ALL.some((k) => k.id === id)) return;
    placed.push(id);
    sync();
    ui.res.set('info', T.put);
    ui.tip.textContent = id === 'smog' ? '' : T.ask;
    paint();
  };
  const toggleLaw = (): void => {
    if (!ui || sc.linked) return;
    lawSel = !lawSel;
    ui.res.set(lawSel ? 'info' : '', lawSel ? T.linkPick : '');
    paint();
  };
  const link = (id: string): boolean => {
    if (!ui) return false;
    lawSel = false;
    if (id !== 'smog') {
      ui.res.set('bad', T.badLink);
      flash(ui.cards.get(id));
      paint();
      return false;
    }
    if (!placed.includes('smog')) placed.push('smog');
    sc.linked = true;
    sync();
    ui.tip.textContent = '';
    ui.res.set('ok', T.linked);
    paint();
    return true;
  };
  const clickCard = (id: string): void => {
    if (lawSel) link(id);
    else put(id);
  };
  const choose = (i: number): void => {
    if (!ui) return;
    chosen = sc.linked ? i : -1;
    if (!sc.linked) {
      ui.res.set('bad', T.needLink);
      flash(ui.law);
    } else if (i === 2) {
      ui.res.set('ok', T.okChoice);
      demo = false;
    } else ui.res.set('bad', i === 1 ? T.badBad : T.badGood);
    if (i !== 2 || !sc.linked) flash(ui.chips[i]);
    paint();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo[0]!);
    tl.add(1.0, () => {
      put('smog');
      ui?.res.set('info', T.demo[1]!);
    });
    tl.add(2.0, () => {
      lawSel = true;
      ui?.res.set('info', T.demo[2]!);
      paint();
    });
    tl.add(1.6, () => {
      link('smog');
      ui?.res.set('info', T.demo[3]!);
    });
    tl.add(2.6, () => choose(2));
  };

  // 남쪽을 보는 시점이라 화면 왼쪽이 동쪽 — 창이 오른쪽을 가리므로 과녁을 도시 쪽(동쪽)으로 두어 접시·도시·정화법 판이 화면 왼쪽·가운데에 오게
  const view = { pos: [13.9, 2.9, 4.2] as [number, number, number], target: [13.9, 1.2, 8.1] as [number, number, number] };
  const exp = new Exp({
    title: BAD.title,
    line: BAD.line,
    desc: BAD.desc,
    view,
    orbit: [1.6, 6.5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      p.text(T.pick);
      const stop = (): void => {
        if (demo) {
          tl.cancel();
          demo = false;
        }
      };
      const cardsEl = el('div', 'mn-cards');
      const cards = new Map<string, HTMLButtonElement>();
      for (const cd of ALL) {
        const b = el('button', '', cd.text);
        b.type = 'button';
        b.addEventListener('click', () => {
          stop();
          clickCard(cd.id);
        });
        cardsEl.appendChild(b);
        cards.set(cd.id, b);
      }
      p.body.appendChild(cardsEl);
      const lawRow = el('div', 'mn-cards');
      const law = el('button', '', T.law.text);
      law.type = 'button';
      law.appendChild(el('small', '', T.lawTag));
      law.addEventListener('click', () => {
        stop();
        toggleLaw();
      });
      lawRow.appendChild(law);
      p.body.appendChild(lawRow);
      const tip = el('div', 'mn-tip');
      p.body.appendChild(tip);
      p.body.appendChild(el('p', 'mn-sec', T.choose));
      const chipsEl = el('div', 'mn-chips');
      const chips = T.choices.map((t, i) => {
        const b = el('button', '', t);
        b.type = 'button';
        b.addEventListener('click', () => {
          stop();
          choose(i);
        });
        chipsEl.appendChild(b);
        return b;
      });
      p.body.appendChild(chipsEl);
      const res = resultLine(p.body);
      ui = { res, tip, cards, law, chips };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      p.body.appendChild(el('p', 'mk-exp-note', SCALE.note));
      const n = el('p', 'mk-exp-note');
      n.append(noteEl(SCALE.tilt), ' ', noteEl(NOTE_SYMBOL), ' ', noteEl('size'));
      p.body.appendChild(n);
      if (sc.linked && chosen === 2) res.set('ok', T.okChoice);
      paint();
      setHook('__mnC', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[BAD.id], BAD_C),
    exit: () => {
      tl.cancel();
      demo = false;
      lawSel = false;
      ui = null;
      setHook('__mnC', null);
    }
  });
  const hook = {
    put: (id: string) => put(id),
    law: () => toggleLaw(),
    /** 고친 일 카드를 id 카드에 잇기 */
    link: (id: string) => link(id),
    choose: (i: number) => choose(i),
    demo: () => startDemo(),
    reset: () => reset(),
    state: () => ({ station: BAD.id, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '', tip: ui?.tip.textContent ?? '', easy, demo, lawSel, chosen, placed: [...placed], linked: sc.linked, tilt: +sc.tilt().toFixed(3), target: +sc.target().toFixed(3), smoke: +sc.smoke().toFixed(2), good: [...sc.good], bad: [...sc.bad] })
  };
  c.kit.station({ id: BAD.id, title: BAD.title, pos: [x, z - 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.1, verb: STATIONS[BAD.id].verb, experience: exp, desc: BAD.desc });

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
