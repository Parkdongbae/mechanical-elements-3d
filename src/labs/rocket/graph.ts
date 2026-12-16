// 에어로켓 — 「각도–거리」 막대 그래프(SVG). 순수 DOM(three 없음). 가장 멀리 간 각도는 진한 색 + 글자로 표시한다.

const NS = 'http://www.w3.org/2000/svg';
const W = 300;
const H = 150;
const PAD_L = 34;
const PAD_R = 8;
const PAD_T = 18;
const PAD_B = 22;

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string>): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const k of Object.keys(attrs)) e.setAttribute(k, attrs[k]!);
  return e;
}

export class SweepGraph {
  readonly root: HTMLElement;
  private readonly svg: SVGSVGElement;
  private readonly cap: HTMLElement;

  constructor() {
    this.root = document.createElement('figure');
    this.root.className = 'rk-graph';
    this.svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'rk-graph-svg', role: 'img' });
    this.svg.setAttribute('aria-label', '발사 각도에 따른 날아간 거리 막대 그래프');
    this.cap = document.createElement('figcaption');
    this.cap.className = 'rk-graph-cap';
    this.root.append(this.svg, this.cap);
    this.root.hidden = true;
  }

  /** data: 15~75° 의 거리(m). best = 가장 먼 각 */
  render(data: { angle: number; range: number }[], windText: string): { angle: number; range: number } | null {
    this.svg.replaceChildren();
    if (!data.length) {
      this.root.hidden = true;
      return null;
    }
    this.root.hidden = false;
    const best = data.reduce((a, b) => (b.range > a.range ? b : a));
    const top = Math.max(10, Math.ceil(best.range / 20) * 20);
    const pw = W - PAD_L - PAD_R;
    const ph = H - PAD_T - PAD_B;
    for (let v = 0; v <= top; v += top / 4) {
      const y = PAD_T + ph * (1 - v / top);
      this.svg.append(svgEl('line', { x1: String(PAD_L), x2: String(W - PAD_R), y1: y.toFixed(1), y2: y.toFixed(1), class: 'rk-graph-grid' }));
      const t = svgEl('text', { x: String(PAD_L - 4), y: (y + 3.5).toFixed(1), class: 'rk-graph-tick', 'text-anchor': 'end' });
      t.textContent = String(Math.round(v));
      this.svg.append(t);
    }
    const bw = pw / data.length;
    data.forEach((d, i) => {
      const h = (ph * Math.max(0, d.range)) / top;
      const x = PAD_L + i * bw + bw * 0.14;
      const isBest = d === best && d.range > 0;
      this.svg.append(svgEl('rect', { x: x.toFixed(1), y: (PAD_T + ph - h).toFixed(1), width: (bw * 0.72).toFixed(1), height: Math.max(h, 0.5).toFixed(1), rx: '2', class: isBest ? 'rk-bar is-best' : 'rk-bar' }));
      if (d.angle % 15 === 0 || isBest) {
        const t = svgEl('text', { x: (x + bw * 0.36).toFixed(1), y: String(H - 6), class: isBest ? 'rk-graph-tick is-best' : 'rk-graph-tick', 'text-anchor': 'middle' });
        t.textContent = `${d.angle}°`;
        this.svg.append(t);
      }
      if (isBest) {
        const t = svgEl('text', { x: (x + bw * 0.36).toFixed(1), y: (PAD_T + ph - h - 5).toFixed(1), class: 'rk-graph-best', 'text-anchor': 'middle' });
        t.textContent = `${d.range.toFixed(0)} m`;
        this.svg.append(t);
      }
    });
    const unit = svgEl('text', { x: '2', y: '10', class: 'rk-graph-tick' });
    unit.textContent = '거리(m)';
    this.svg.append(unit);
    this.cap.textContent = best.range > 0 ? `${windText}: ${best.angle}° 에서 가장 멀리(${best.range.toFixed(1)} m) 갔어요.` : '발사관에서 빠지지 않아 날지 못했어요.';
    return best;
  }

  clear(): void {
    this.svg.replaceChildren();
    this.cap.textContent = '';
    this.root.hidden = true;
  }

  dispose(): void {
    this.root.remove();
  }
}
