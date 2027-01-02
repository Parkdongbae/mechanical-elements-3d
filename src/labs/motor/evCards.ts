// 모터의 원리 — 전기차 모터 탭의 패널 카드: 회전자 고르기, 장단점, 네 바퀴 굴림, 400/800 V, 비교 표

import { button, el } from '../../modes/dom';
import { AWD_TEXT, EV_ROTOR_CAR, EV_ROTOR_NAME, EV_WAY, VOLT_TEXT, evPros, type EvRotor } from './data';
import { ampere } from './physics';

type Maker = 'tesla' | 'mobis';

const NS = 'http://www.w3.org/2000/svg';

function svg(tag: string, attrs: Record<string, string | number>, cls = '', text?: string): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (cls) e.setAttribute('class', cls);
  if (text !== undefined) e.textContent = text;
  return e;
}

/** 테슬라 탭: 회전자 고르기 */
export function evPicker(cur: EvRotor, pick: (r: EvRotor) => void): HTMLElement {
  const box = el('div', 'mt-pick');
  box.setAttribute('role', 'radiogroup');
  box.setAttribute('aria-label', '회전자 종류');
  for (const r of ['im', 'pm'] as EvRotor[]) {
    const b = button(`mt-pick-b${r === cur ? ' is-on' : ''}`, EV_ROTOR_NAME[r], () => pick(r));
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(r === cur));
    b.append(el('small', undefined, EV_ROTOR_CAR[r]));
    box.append(b);
  }
  return box;
}

export function prosCard(kind: Maker, rotor: EvRotor): HTMLElement {
  const p = evPros(kind, rotor);
  const c = el('section', 'mt-card mt-pros-card');
  const g = el('div', 'mt-pros');
  for (const [name, list, bad] of [
    ['좋은 점', p.good, false],
    ['아쉬운 점', p.bad, true]
  ] as const) {
    const col = el('div', `mt-pros-c${bad ? ' is-bad' : ''}`);
    const ul = el('ul');
    for (const [icon, text] of list) {
      const li = el('li');
      const ic = el('span', undefined, icon);
      ic.setAttribute('aria-hidden', 'true');
      li.append(ic, el('span', undefined, text));
      ul.append(li);
    }
    col.append(el('strong', 'mt-pros-h', name), ul);
    g.append(col);
  }
  c.append(el('h3', 'mt-h3', p.title), g);
  return c;
}

export function wayCard(kind: Maker): HTMLElement {
  const c = el('section', 'mt-card');
  c.append(el('h3', 'mt-h3', EV_WAY[kind].title), el('p', undefined, EV_WAY[kind].text));
  return c;
}

/** 네 바퀴 굴림: 위에서 본 차. 단추를 누르면 앞 모터를 쉬게 한다 */
export function awdCard(kind: Maker): HTMLElement {
  const t = AWD_TEXT[kind];
  const c = el('section', 'mt-card mt-awd');
  const h = el('div', 'mt-h-row');
  h.append(el('h3', 'mt-h3', '네 바퀴 굴림'), el('span', 'mt-pill', '개념 그림'));
  const s = svg('svg', { viewBox: '0 0 270 166', role: 'img', 'aria-label': '위에서 본 차의 앞뒤 모터와 바퀴' }, 'mt-pic');
  s.append(svg('rect', { x: 52, y: 22, width: 166, height: 106, rx: 26 }, 'mt-pic-car'));
  const spokes: SVGElement[] = [];
  const motors: SVGElement[] = [];
  let clutch: SVGElement | null = null;
  let link: SVGElement | null = null;
  // 앞(왼쪽) · 뒤(오른쪽)
  for (const [x, name] of [
    [88, t.front],
    [182, t.rear]
  ] as const) {
    const front = x === 88;
    const cut = front && kind === 'mobis';
    s.append(svg('line', { x1: x, y1: 20, x2: x, y2: 130 }, 'mt-pic-axle'));
    for (const y of [20, 130]) {
      s.append(svg('rect', { x: x - 17, y: y - 8, width: 34, height: 16, rx: 4 }, 'mt-pic-wheel'));
      s.append(svg('line', { x1: x - 15, y1: y, x2: x + 15, y2: y }, 'mt-pic-tread'));
    }
    // 모비스 앞 모터는 축에서 비켜 있고 디스커넥터로 이어진다
    const mx = cut ? x + 38 : x;
    if (cut) {
      link = svg('line', { x1: x, y1: 75, x2: mx, y2: 75 }, 'mt-pic-axle');
      clutch = svg('rect', { x: x + 5, y: 66, width: 8, height: 18, rx: 2 }, 'mt-pic-clutch');
      s.append(link, clutch);
    }
    const m = svg('circle', { cx: mx, cy: 75, r: 16 }, 'mt-pic-motor');
    const sp = svg('path', { d: `M${mx - 10},75H${mx + 10}M${mx},65V85` }, 'mt-pic-spoke is-spin');
    s.append(m, sp);
    motors.push(m);
    spokes.push(sp);
    s.append(svg('text', { x: front ? 72 : 198, y: 156, 'text-anchor': 'middle' }, '', `${front ? '앞' : '뒤'}: ${name}`));
  }
  s.append(svg('text', { x: 24, y: 79, 'text-anchor': 'middle' }, 'is-dim', '◀ 앞'));
  const p = el('p', 'mt-awd-t');
  const b = button('mt-tog', t.btn, () => set(!rest));
  let rest = false;
  const set = (on: boolean): void => {
    rest = on;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', String(on));
    motors[0]!.classList.toggle('is-off', on);
    // 테슬라: 전류만 끊겨 헛돈다 / 모비스: 떼어 냈으니 모터가 멈춘다
    spokes[0]!.classList.toggle('is-spin', !(on && kind === 'mobis'));
    clutch?.classList.toggle('is-off', on);
    clutch?.setAttribute('transform', on ? 'translate(5 0)' : '');
    link?.setAttribute('x1', String(on ? 103 : 88));
    p.textContent = on ? t.off : t.on;
  };
  set(false);
  c.append(h, s, b, p);
  return c;
}

/** 같은 전력에서 전압과 전류(전류 = 전력 ÷ 전압) */
export function voltCard(): HTMLElement {
  const c = el('section', 'mt-card mt-v800');
  const h = el('div', 'mt-h-row');
  h.append(el('h3', 'mt-h3', '800 V가 좋은 까닭'), el('span', 'mt-pill', '개념 그림'));
  const seg = el('div', 'mt-opts');
  seg.setAttribute('role', 'radiogroup');
  seg.setAttribute('aria-label', '전압 고르기');
  const s = svg('svg', { viewBox: '0 0 270 104', role: 'img', 'aria-label': '전압에 따른 전류의 크기' }, 'mt-pic');
  const wire = svg('line', { x1: 62, y1: 34, x2: 200, y2: 34 }, 'mt-pic-wire');
  s.append(wire);
  for (const [x, t] of [
    [12, '전지'],
    [200, '인버터']
  ] as const) {
    s.append(svg('rect', { x, y: 14, width: 56, height: 40, rx: 7 }, 'mt-pic-car'), svg('text', { x: x + 28, y: 38, 'text-anchor': 'middle' }, '', t));
  }
  const note = svg('text', { x: 131, y: 13, 'text-anchor': 'middle' }, 'is-dim');
  s.append(note, svg('text', { x: 12, y: 84 }, '', '전류'));
  s.append(svg('rect', { x: 46, y: 72, width: 212, height: 16, rx: 4 }, 'mt-pic-rail'));
  const bar = svg('rect', { x: 46, y: 72, width: 212, height: 16, rx: 4 }, 'mt-pic-bar');
  const val = svg('text', { x: 54, y: 84 }, 'is-on-bar');
  s.append(bar, val);
  const p = el('p');
  const max = ampere(1, 400);
  const btns = ([400, 800] as const).map((v) => {
    const b = button('mt-opt', `${v} V`, () => set(v));
    b.setAttribute('role', 'radio');
    seg.append(b);
    return { v, b };
  });
  const set = (v: 400 | 800): void => {
    const r = ampere(1, v) / max;
    bar.setAttribute('width', String(212 * r));
    (bar as SVGElement).style.width = `${212 * r}px`;
    wire.setAttribute('stroke-width', String(20 * r));
    note.textContent = r < 1 ? '가는 전선' : '굵은 전선';
    val.textContent = r < 1 ? '반' : '400 V일 때';
    p.textContent = VOLT_TEXT[v];
    for (const x of btns) {
      x.b.classList.toggle('is-on', x.v === v);
      x.b.setAttribute('aria-checked', String(x.v === v));
    }
  };
  set(800);
  c.append(h, seg, s, el('p', 'mt-note', '전력 = 전압 × 전류. 같은 전력을 보낼 때를 견주었어요.'), p);
  return c;
}

export function compareTable(cur: Maker, rows: { label: string; tesla: string; mobis: string }[], note: string, open: boolean): HTMLElement {
  const d = el('details', 'mt-cmp');
  d.open = open;
  const t = el('div', 'mt-cmp-t');
  t.setAttribute('role', 'table');
  const cls = (k: Maker): string | undefined => (k === cur ? 'is-cur' : undefined);
  const row = (c: string, l: string, a: string, b: string): void => {
    const r = el('div', c);
    r.setAttribute('role', 'row');
    r.append(el('span', 'mt-cmp-l', l), el('span', cls('tesla'), a), el('span', cls('mobis'), b));
    t.append(r);
  };
  row('mt-cmp-r is-head', '', '테슬라 (모델 3·Y)', '현대모비스 (E-\u2060GMP)');
  for (const r of rows) row('mt-cmp-r', r.label, r.tesla, r.mobis);
  t.append(el('p', 'mt-note', note));
  d.append(el('summary', 'mt-cmp-s', '테슬라와 현대모비스 비교'), t);
  return d;
}
