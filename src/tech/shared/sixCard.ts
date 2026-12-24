// 발명품 「여섯 물음」 카드(docs/tech-museum-prd.md 0-1) — 전시대 창(ExpPanel) 안에 탭 또는 접이로 보여 준다.
// 물음: 왜 / 누가·언제 / 어떻게 만들었나 / 어떻게 쓰나 / 어디에 처음 썼나 / 그래서. 칸은 일부만 있어도 된다(없는 칸은 숨김).
// 값 표에 근거가 없어 비워 둔 칸을 「기록이 뚜렷하지 않아요」로 보이려면 unknown 에 그 칸을 적는다(지어내지 않기).
// 쓰는 법(체험 enter 안에서):
//   const six = sixCard(x.panel.body, {
//     why: '소식은 말과 배의 빠르기를 넘지 못했어요.',
//     who: ['1844년 …', '…'],             // 문단 여러 개는 배열
//     build: '…', use: '…', first: '…', after: '…',
//     also: '모스 부호는 모스와 베일이 함께 다듬었어요.',   // 「함께 알아 둘 것」(선택)
//     next: '전화관',                        // 「그래서 → 다음」 꼬리(선택)
//     notes: { use: 'exp' },                 // 칸마다 꼬리표(선택, note.ts 의 낱말 또는 글)
//     unknown: ['first']                     // 근거 없는 칸(선택)
//   }, { mode: 'tabs', start: 'why', onShow: (k) => …3D 쪽 바꾸기… });
//   six.show('build');                       // 코드에서 칸 바꾸기
// mode: 'tabs'(기본 — 여섯 단추 3×2, 한 칸씩) | 'fold'(접이 — 여러 칸을 위아래로 펼침, 긴 글에 좋음).
// 폰(390×844)에서는 창이 화면 아래 절반이라 단추를 두 줄로 줄이고 글을 15px 로 둔다(styles/tech.css 의 .tm-six).

import { noteEl, type NoteKey } from './note';
import { css } from '../../musk/kit/text';

export type SixKey = 'why' | 'who' | 'build' | 'use' | 'first' | 'after';

export const SIX_KEYS: SixKey[] = ['why', 'who', 'build', 'use', 'first', 'after'];

export const SIX_LABEL: Record<SixKey, string> = {
  why: '왜',
  who: '누가·언제',
  build: '어떻게 만들었나',
  use: '어떻게 쓰나',
  first: '어디에 처음 썼나',
  after: '그래서'
};

export const SIX_UNKNOWN = '기록이 뚜렷하지 않아요';
const ALSO_LABEL = '함께 알아 둘 것';
const NEXT_LABEL = '그래서 → 다음';

export type SixSpec = Partial<Record<SixKey, string | string[]>> & {
  also?: string;
  next?: string;
  notes?: Partial<Record<SixKey, NoteKey | string>>;
  unknown?: SixKey[];
};

export interface SixCardOpts {
  mode?: 'tabs' | 'fold';
  /** 처음 보일 칸(기본: 있는 칸 가운데 첫째) */
  start?: SixKey;
  /** 칸을 바꿀 때(3D 모형을 함께 바꾸는 데 쓴다) */
  onShow?: (k: SixKey) => void;
  /** 강조색(기본 창 주제색) */
  color?: number;
}

export interface SixCardHandle {
  el: HTMLElement;
  /** 보이는 칸(빈 칸 제외)의 순서 */
  keys: SixKey[];
  show(k: SixKey): void;
  current(): SixKey | null;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function body(spec: SixSpec, k: SixKey): HTMLElement {
  const d = el('div', 'tm-six-body');
  const v = spec[k];
  const paras = v === undefined ? [SIX_UNKNOWN] : Array.isArray(v) ? v : [v];
  for (const p of paras) d.appendChild(el('p', v === undefined ? 'is-unknown' : '', p));
  const n = spec.notes?.[k];
  if (n) d.appendChild(noteEl(n));
  return d;
}

export function sixCard(parent: HTMLElement, spec: SixSpec, opts: SixCardOpts = {}): SixCardHandle {
  const unknown = new Set(spec.unknown ?? []);
  const keys = SIX_KEYS.filter((k) => spec[k] !== undefined || unknown.has(k));
  const root = el('section', `tm-six is-${opts.mode ?? 'tabs'}`);
  if (opts.color !== undefined) root.style.setProperty('--mk-c', css(opts.color));
  parent.appendChild(root);
  let cur: SixKey | null = null;
  const handle: SixCardHandle = { el: root, keys, show: () => undefined, current: () => cur };

  if ((opts.mode ?? 'tabs') === 'tabs') {
    const bar = el('div', 'tm-six-tabs');
    bar.setAttribute('role', 'tablist');
    const panes = new Map<SixKey, HTMLElement>();
    const btns = new Map<SixKey, HTMLButtonElement>();
    keys.forEach((k, i) => {
      const b = el('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.innerHTML = `<i>${i + 1}</i>`;
      b.append(document.createTextNode(SIX_LABEL[k]));
      b.addEventListener('click', () => handle.show(k));
      bar.appendChild(b);
      btns.set(k, b);
      const pane = el('div', 'tm-six-pane');
      pane.setAttribute('role', 'tabpanel');
      pane.appendChild(el('h4', '', SIX_LABEL[k]));
      pane.appendChild(body(spec, k));
      pane.hidden = true;
      panes.set(k, pane);
    });
    root.appendChild(bar);
    for (const p of panes.values()) root.appendChild(p);
    handle.show = (k) => {
      if (!panes.has(k)) return;
      const changed = k !== cur;
      cur = k;
      for (const [kk, p] of panes) p.hidden = kk !== k;
      for (const [kk, b] of btns) {
        b.classList.toggle('is-on', kk === k);
        b.setAttribute('aria-selected', String(kk === k));
      }
      if (changed) opts.onShow?.(k);
    };
  } else {
    const items = new Map<SixKey, HTMLDetailsElement>();
    keys.forEach((k, i) => {
      const d = el('details', 'tm-six-fold');
      const s = el('summary');
      s.innerHTML = `<i>${i + 1}</i>`;
      s.append(document.createTextNode(SIX_LABEL[k]));
      d.append(s, body(spec, k));
      d.addEventListener('toggle', () => {
        if (d.open && cur !== k) {
          cur = k;
          opts.onShow?.(k);
        }
      });
      root.appendChild(d);
      items.set(k, d);
    });
    handle.show = (k) => {
      const d = items.get(k);
      if (!d) return;
      d.open = true;
      d.scrollIntoView({ block: 'nearest' });
    };
  }

  if (spec.also) {
    const a = el('p', 'tm-six-also');
    a.append(el('b', '', ALSO_LABEL), el('span', '', spec.also));
    root.appendChild(a);
  }
  if (spec.next) {
    const n = el('p', 'tm-six-next');
    n.append(el('b', '', NEXT_LABEL), el('span', '', spec.next));
    root.appendChild(n);
  }
  const first = opts.start && keys.includes(opts.start) ? opts.start : keys[0];
  if (first) handle.show(first);
  return handle;
}
