// 바다 건너 나르기 체험 화면 위 표시: 단계 표, 안내 글, 기울기 눈금, 거리 눈금·항차, 말뚝 박기 리듬 고리, 마무리 카드.
// 체험 layer 에 붙이고 나갈 때 통째로 지운다. 스타일은 이 파일의 <style> 하나에만.

import { JUBAIL_TEXT } from './data';

const V = JUBAIL_TEXT.voyage;

const CSS = `
.jb-root{position:absolute;inset:0;pointer-events:none;color:#eef3fa;--jb-c:#f2b134}
.jb-top{position:absolute;left:16px;top:76px;right:396px;display:flex;flex-direction:column;align-items:flex-start;gap:8px}
.jb-steps{display:flex;gap:6px;background:rgba(8,12,20,.66);border:1px solid rgba(190,210,240,.2);border-radius:99px;padding:5px}
.jb-steps span{padding:5px 13px;border-radius:99px;font-size:14px;font-weight:800;color:#9fb0c6;white-space:nowrap}
.jb-steps span.on{background:var(--jb-c);color:#14110a}
.jb-steps span.done{color:#7dffb0}
.jb-cue{background:rgba(8,12,20,.66);border:1px solid rgba(190,210,240,.2);border-radius:14px;padding:8px 14px;font-size:17px;font-weight:800;max-width:560px}
.jb-cue.ok{color:#7dffb0;border-color:rgba(125,255,176,.45)}.jb-cue.warn{color:#ffd166;border-color:rgba(255,209,102,.45)}.jb-cue.bad{color:#ff7a6b;border-color:rgba(255,122,107,.6);animation:jb-blink .5s ease-in-out infinite alternate}
.jb-card{background:rgba(8,12,20,.66);border:1px solid rgba(190,210,240,.2);border-radius:14px;padding:9px 13px;width:290px}
.jb-card small{display:block;font-size:12px;font-weight:800;color:#9fb0c6}
.jb-g{margin:4px 0 8px}
.jb-g-head{display:flex;justify-content:space-between;font-size:13px;font-weight:800}
.jb-g-head b{font-size:16px}
.jb-bar{position:relative;height:12px;border-radius:9px;background:linear-gradient(90deg,rgba(255,90,80,.5),rgba(255,209,102,.35) 30%,rgba(255,255,255,.08) 45%,rgba(255,255,255,.08) 55%,rgba(255,209,102,.35) 70%,rgba(255,90,80,.5));margin-top:5px}
.jb-bar u{position:absolute;top:0;bottom:0;left:calc(50% - var(--ok));width:calc(var(--ok) * 2);background:rgba(80,220,140,.55);border-radius:4px}
.jb-bar i{position:absolute;left:50%;top:-2px;bottom:-2px;width:1px;background:rgba(255,255,255,.6)}
.jb-bar s{position:absolute;top:-4px;width:5px;height:20px;margin-left:-2.5px;border-radius:3px;background:#fff;box-shadow:0 0 8px #fff;transition:left .08s linear}
.jb-dist .jb-track{position:relative;height:10px;border-radius:9px;background:rgba(255,255,255,.12);margin:8px 0 4px;overflow:hidden}
.jb-dist .jb-track b{position:absolute;left:0;top:0;bottom:0;background:var(--jb-c);border-radius:9px}
.jb-ticks{display:flex;justify-content:space-between;font-size:11px;font-weight:800;color:#9fb0c6}
.jb-trips{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px}
.jb-trips i{width:11px;height:11px;border-radius:50%;background:rgba(255,255,255,.14)}
.jb-trips i.on{background:var(--jb-c);box-shadow:0 0 6px var(--jb-c)}
.jb-big{font-size:22px;font-weight:900;letter-spacing:-.02em}
.jb-big em{font-style:normal;font-size:13px;color:#9fb0c6;margin-left:4px}
.jb-ring{position:absolute;left:50%;bottom:120px;width:150px;height:150px;margin-left:-75px;pointer-events:auto;cursor:pointer;touch-action:manipulation}
.jb-ring svg{width:100%;height:100%;overflow:visible}
.jb-ring .t{fill:none;stroke:rgba(80,220,140,.9);stroke-width:12}
.jb-ring .m{fill:none;stroke:#fff;stroke-width:5}
.jb-ring .c{fill:rgba(8,12,20,.6)}
.jb-ring text{fill:#fff;font-size:20px;font-weight:900;text-anchor:middle;dominant-baseline:middle}
.jb-ring.hit .t{stroke:#7dffb0}
.jb-pop{position:absolute;left:50%;bottom:280px;transform:translateX(-50%);font-size:26px;font-weight:900;text-shadow:0 2px 12px rgba(0,0,0,.8);opacity:0;transition:opacity .25s}
.jb-pop.on{opacity:1}.jb-pop.ok{color:#7dffb0}.jb-pop.so{color:#ffd166}
.jb-note{position:absolute;left:16px;bottom:14px;font-size:12px;font-weight:700;color:#cdd8e6;background:rgba(8,12,20,.55);padding:5px 11px;border-radius:99px}
.jb-sum{position:absolute;left:calc(50% - 190px);bottom:56px;transform:translate(-50%,0) scale(.95);opacity:0;transition:opacity .4s,transform .4s;background:rgba(8,12,20,.8);border:1px solid rgba(242,177,52,.5);border-radius:18px;padding:16px 22px;display:flex;gap:18px;flex-wrap:wrap;justify-content:center;max-width:min(640px,calc(100% - 440px))}
.jb-sum.on{opacity:1;transform:translate(-50%,0) scale(1)}
.jb-sum b{display:block;font-size:22px;font-weight:900;color:var(--jb-c);white-space:nowrap}
.jb-demo{display:none;background:var(--jb-c);color:#14110a;border-radius:99px;padding:4px 12px;font-size:13px;font-weight:900}
.jb-root.is-demo .jb-demo{display:inline-block}
@keyframes jb-blink{from{opacity:1}to{opacity:.55}}
@media (max-width:760px){
  .jb-top{left:8px;right:8px;top:116px;gap:5px}
  .jb-steps span{padding:3px 9px;font-size:12px}
  .jb-cue{font-size:14px;padding:6px 10px}
  .jb-card{width:auto;max-width:58%;padding:5px 9px}
  .jb-g-head{font-size:11px}.jb-g-head b{font-size:13px}.jb-bar{height:8px}
  .jb-big{font-size:16px}.jb-trips i{width:7px;height:7px}.jb-trips{gap:3px;margin-top:4px}.jb-dist .jb-track{height:6px;margin:4px 0 2px}
  .jb-g{margin:2px 0 4px}
  .jb-ring{bottom:auto;top:40%;width:110px;height:110px;margin-left:-55px}
  .jb-pop{bottom:auto;top:30%}
  .jb-note{bottom:calc(46% + 16px);left:8px;font-size:11px}
  .jb-sum{max-width:calc(100% - 16px);left:50%;bottom:auto;top:24%;gap:8px;padding:10px 12px}
  .jb-sum b{font-size:16px}
}
`;

export class JubailHud {
  readonly root: HTMLElement;
  private steps: HTMLElement[];
  private cueEl: HTMLElement;
  private gauge: HTMLElement;
  private rollEl: { val: HTMLElement; needle: HTMLElement };
  private pitchEl: { val: HTMLElement; needle: HTMLElement };
  private dist: HTMLElement;
  private distBar: HTMLElement;
  private tripText: HTMLElement;
  private trips: HTMLElement[];
  private ring: HTMLElement;
  private ringM: SVGCircleElement;
  private ringText: SVGTextElement;
  private pop: HTMLElement;
  private sum: HTMLElement;
  private popT = 0;
  onRing: (() => void) | null = null;

  constructor(layer: HTMLElement) {
    const r = document.createElement('div');
    r.className = 'jb-root';
    r.innerHTML = `<style>${CSS}</style>
      <div class="jb-top">
        <div class="jb-steps">${V.steps.map((s, i) => `<span>${i + 1}. ${s}</span>`).join('')}<span class="jb-demo">${V.demo}</span></div>
        <div class="jb-cue"></div>
        <div class="jb-card jb-gauge">
          <div class="jb-g" data-k="roll"><div class="jb-g-head"><span>${V.load.roll}</span><b>0.0°</b></div><div class="jb-bar" style="--ok:9%"><u></u><i></i><s style="left:50%"></s></div></div>
          <div class="jb-g" data-k="pitch"><div class="jb-g-head"><span>${V.load.pitch}</span><b>0.0°</b></div><div class="jb-bar" style="--ok:9%"><u></u><i></i><s style="left:50%"></s></div></div>
          <small>${V.load.note}</small>
        </div>
        <div class="jb-card jb-dist">
          <small>${V.sail.dist}</small>
          <div class="jb-big jb-dtext"></div>
          <div class="jb-track"><b style="width:0%"></b></div>
          <div class="jb-ticks"><span>0</span><span>${V.sail.distEnd}</span></div>
          <small style="margin-top:8px">${V.sail.trip} <span class="jb-trip"></span></small>
          <div class="jb-trips">${Array.from({ length: 19 }, () => '<i></i>').join('')}</div>
        </div>
      </div>
      <div class="jb-ring"><svg viewBox="-80 -80 160 160"><circle class="c" r="70"/><circle class="t" r="34"/><circle class="m" r="60"/><text y="102"></text></svg></div>
      <div class="jb-pop"></div>
      <div class="jb-sum">${V.raise.summary.map((s) => `<b>${s}</b>`).join('')}</div>
      <div class="jb-note">${V.simple}</div>`;
    layer.appendChild(r);
    this.root = r;
    this.steps = [...r.querySelectorAll<HTMLElement>('.jb-steps span:not(.jb-demo)')];
    this.cueEl = r.querySelector('.jb-cue')!;
    this.gauge = r.querySelector('.jb-gauge')!;
    const g = (k: string): { val: HTMLElement; needle: HTMLElement } => ({ val: r.querySelector(`[data-k=${k}] b`)!, needle: r.querySelector(`[data-k=${k}] s`)! });
    this.rollEl = g('roll');
    this.pitchEl = g('pitch');
    this.dist = r.querySelector('.jb-dist')!;
    this.distBar = r.querySelector('.jb-track b')!;
    this.tripText = r.querySelector('.jb-trip')!;
    this.trips = [...r.querySelectorAll<HTMLElement>('.jb-trips i')];
    this.ring = r.querySelector('.jb-ring')!;
    this.ringM = r.querySelector('.jb-ring .m')!;
    this.ringText = r.querySelector('.jb-ring text')!;
    this.pop = r.querySelector('.jb-pop')!;
    this.sum = r.querySelector('.jb-sum')!;
    this.ring.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.onRing?.();
    });
    this.showGauges(false);
    this.showDist(false);
    this.showRing(false);
  }

  setStep(i: number): void {
    this.steps.forEach((s, k) => {
      s.classList.toggle('on', k === i);
      s.classList.toggle('done', k < i);
    });
  }
  cue(text: string, kind: '' | 'ok' | 'warn' | 'bad' = ''): void {
    if (this.cueEl.textContent !== text) this.cueEl.textContent = text;
    this.cueEl.className = `jb-cue ${kind}`;
    this.cueEl.style.display = text ? '' : 'none';
  }
  demo(on: boolean): void {
    this.root.classList.toggle('is-demo', on);
  }
  showGauges(on: boolean): void {
    this.gauge.style.display = on ? '' : 'none';
  }
  /** 기울기(도), 눈금 끝 = range 도, 초록 = ok 도 */
  setGauges(roll: number, pitch: number, ok: number, range: number): void {
    const put = (el: { val: HTMLElement; needle: HTMLElement }, v: number): void => {
      el.val.textContent = `${v >= 0 ? '' : '−'}${Math.abs(v).toFixed(1)}°`;
      const k = Math.max(-1, Math.min(1, v / range));
      el.needle.style.left = `${50 + k * 48}%`;
      el.val.style.color = Math.abs(v) <= ok ? '#7dffb0' : Math.abs(v) <= range * 0.55 ? '#ffd166' : '#ff7a6b';
    };
    put(this.rollEl, roll);
    put(this.pitchEl, pitch);
    this.gauge.querySelectorAll<HTMLElement>('.jb-bar').forEach((b) => b.style.setProperty('--ok', `${(ok / range) * 48}%`));
  }
  showDist(on: boolean): void {
    this.dist.style.display = on ? '' : 'none';
  }
  setDist(k: number, text: string, trip: number): void {
    this.distBar.style.width = `${Math.max(0, Math.min(1, k)) * 100}%`;
    const d = this.dist.querySelector('.jb-dtext')!;
    if (d.textContent !== text) d.textContent = text;
    this.tripText.textContent = `${trip} / 19`;
    this.trips.forEach((t, i) => t.classList.toggle('on', i < trip));
  }
  showRing(on: boolean): void {
    this.ring.style.display = on ? '' : 'none';
  }
  /** m = 움직이는 고리 반지름(px, 보기 상자 기준), text 가운데 글 */
  setRing(m: number, text: string, hit: boolean): void {
    this.ringM.setAttribute('r', m.toFixed(1));
    if (this.ringText.textContent !== text) this.ringText.textContent = text;
    this.ring.classList.toggle('hit', hit);
  }
  popMsg(text: string, good: boolean): void {
    this.pop.textContent = text;
    this.pop.className = `jb-pop on ${good ? 'ok' : 'so'}`;
    this.popT = 0.7;
  }
  showSummary(on: boolean): void {
    this.sum.classList.toggle('on', on);
  }
  tick(dt: number): void {
    if (this.popT > 0) {
      this.popT -= dt;
      if (this.popT <= 0) this.pop.classList.remove('on');
    }
  }
  dispose(): void {
    this.root.remove();
  }
}
