// 조작 칸 안에 넣는 작은 도우미(소제목·캔버스·단추 줄). 글자는 부르는 쪽이 data.ts 에서 넘긴다.

import type { ExpPanel } from '../../../kit/ui';
import { FONT } from '../../../kit/text';

export function heading(panel: ExpPanel, text: string, color = '#ff6b6b'): HTMLElement {
  const h = document.createElement('div');
  h.textContent = text;
  h.style.cssText = `font-size:13px;font-weight:900;letter-spacing:0.02em;color:${color};margin:6px 0 -4px;`;
  panel.body.appendChild(h);
  return h;
}

export function row(panel: ExpPanel, ...els: HTMLElement[]): HTMLElement {
  const d = document.createElement('div');
  d.className = 'mk-exp-row';
  d.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
  for (const e of els) {
    e.style.flex = '1 1 0';
    d.appendChild(e);
  }
  panel.body.appendChild(d);
  return d;
}

/** 조작 칸 너비에 맞는 캔버스(css 높이 h px, 선명하게 2배) */
export function canvas(panel: ExpPanel, h: number): { el: HTMLCanvasElement; g: CanvasRenderingContext2D; w: number; h: number } {
  const c = document.createElement('canvas');
  const w = 320;
  c.width = w * 2;
  c.height = h * 2;
  c.style.cssText = `width:100%;height:auto;aspect-ratio:${w}/${h};border-radius:12px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);display:block;`;
  panel.body.appendChild(c);
  const g = c.getContext('2d')!;
  g.scale(2, 2);
  return { el: c, g, w, h };
}

export function font(weight: number, px: number): string {
  return `${weight} ${px}px ${FONT}`;
}

/** 눌러서 누르고 있는 동안만 켜지는 큰 단추(터치 운전대) */
export function holdButton(label: string, onChange: (down: boolean) => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.style.cssText =
    'pointer-events:auto;min-width:96px;height:64px;border-radius:16px;font-size:18px;font-weight:900;color:#fff;background:rgba(20,26,36,0.78);border:1px solid rgba(255,255,255,0.18);backdrop-filter:blur(8px);touch-action:none;user-select:none;-webkit-user-select:none;';
  const on = (e: Event): void => {
    e.preventDefault();
    e.stopPropagation();
    b.style.background = 'rgba(232,51,58,0.85)';
    onChange(true);
  };
  const off = (e: Event): void => {
    e.stopPropagation();
    b.style.background = 'rgba(20,26,36,0.78)';
    onChange(false);
  };
  b.addEventListener('pointerdown', on);
  b.addEventListener('pointerup', off);
  b.addEventListener('pointercancel', off);
  b.addEventListener('pointerleave', off);
  return b;
}
