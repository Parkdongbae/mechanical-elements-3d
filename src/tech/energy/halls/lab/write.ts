// 글을 쓰는 전시대(평가·카드 뉴스·내일의 에너지)가 함께 쓰는 것 — 글 입력 칸과 그림판 위 줄 나누기.

import { FONT } from '../../../../musk/kit/text';
import { el } from './common';

/** 한 줄 글 입력 칸(data-k = k). 글을 쓰는 동안 걷기·단축 글쇠가 눌리지 않게 글쇠를 여기서 멈춘다(Esc 는 지나간다) */
export function textInput(k: string, label: string, hold: string, max = 40): HTMLInputElement {
  const i = el('input');
  i.type = 'text';
  i.maxLength = max;
  i.placeholder = hold;
  i.setAttribute('aria-label', label);
  i.dataset.k = k;
  i.style.cssText = 'width:100%;box-sizing:border-box;padding:9px 10px;border-radius:9px;border:1px solid rgba(140,150,162,.8);background:rgba(255,255,255,.92);color:#1c2530;font:inherit;font-size:15px';
  for (const n of ['keydown', 'keyup', 'keypress'] as const)
    i.addEventListener(n, (e) => {
      if (n === 'keydown' && (e as KeyboardEvent).key === 'Escape') return;
      e.stopPropagation();
    });
  return i;
}

/** 낱말 단위로 줄을 나누고, 긴 낱말은 글자에서 자른다 */
export function wrapLines(g: CanvasRenderingContext2D, text: string, w: number): string[] {
  const out: string[] = [];
  let ln = '';
  for (const word of text.split(/\s+/)) {
    const t = ln ? `${ln} ${word}` : word;
    if (g.measureText(t).width <= w) {
      ln = t;
      continue;
    }
    if (ln) out.push(ln);
    ln = '';
    for (const ch of word) {
      if (g.measureText(ln + ch).width > w) {
        out.push(ln);
        ln = '';
      }
      ln += ch;
    }
  }
  if (ln) out.push(ln);
  return out;
}

/** 칸(가운데 cx, 위 y, 폭 w, 높이 h) 안에 들어가게 글자 크기를 줄여 가며 여러 줄로 쓴다 */
export function fitText(g: CanvasRenderingContext2D, text: string, cx: number, y: number, w: number, h: number, size: number, weight = 800): void {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let fs = size;
  let lines: string[] = [];
  for (; fs > 12; fs -= 2) {
    g.font = `${weight} ${fs}px ${FONT}`;
    lines = wrapLines(g, text, w);
    if (lines.length * fs * 1.28 <= h) break;
  }
  const lh = fs * 1.28;
  lines.forEach((t, i) => g.fillText(t, cx, y + h / 2 + (i - (lines.length - 1) / 2) * lh));
}
