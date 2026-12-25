// 박물관 HUD(DOM): 말풍선, 미니 지도, 탐험 수첩, 조이스틱, 체험 조작 칸 틀, 퀴즈 창, 화면 전환 막, 관 제목.
// 모든 요소는 접두어 mk-. 색·글꼴은 tokens.css 와 musk.css 를 따른다. 관 글은 data.ts 에서 넘겨받는다.

import type { QuizQuestion } from '../types';
import type { MuseumUiText } from '../types';

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

const SVG = {
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5A2.5 2.5 0 0 1 6.5 19H20v3H6.5"/><path d="M9 7h7M9 11h5"/></svg>',
  sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a6.8 6.8 0 0 0 10.7 10.7z"/></svg>',
  mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 5 6M21 9l-5 6"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/></svg>',
  badge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/></svg>'
};

export interface MapMark {
  x: number;
  z: number;
  color: number;
  kind: 'door' | 'station' | 'talk';
  seen?: boolean;
}

export interface MapState {
  outlines: [number, number][][];
  marks: MapMark[];
  player: { x: number; z: number; yaw: number };
  camYaw: number;
}

export interface NotebookHall {
  id: string;
  name: string;
  color: number;
  stations: { id: string; title: string; seen: boolean }[];
  badge: boolean;
  quiz: number;
  quizTotal: number;
  here: boolean;
  ready: boolean;
}

// ───────── 체험 조작 칸 ─────────

export interface SliderOpts {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  /** 값 글자(예: v => `${v} km`) */
  format?: (v: number) => string;
  onInput: (v: number) => void;
  /** 눈금 글자(왼쪽·오른쪽 끝) */
  ends?: [string, string];
}

/** 체험 조작 칸: 제목·설명·슬라이더·단추 묶음·계기·닫기. 관 체험은 enter 에서 채운다 */
export class ExpPanel {
  readonly el: HTMLElement;
  readonly body: HTMLElement;
  private titleEl: HTMLElement;
  private kickerEl: HTMLElement;
  constructor(parent: HTMLElement, color: number, onClose: () => void) {
    this.el = document.createElement('section');
    this.el.className = 'mk-exp';
    this.el.style.setProperty('--mk-c', hex(color));
    this.el.innerHTML = `
      <header class="mk-exp-head">
        <button type="button" class="mk-exp-close" aria-label="체험 끝내고 돌아가기">${SVG.back}<span>돌아가기</span><kbd>Esc</kbd></button>
        <small class="mk-exp-kicker"></small>
        <h2 class="mk-exp-title"></h2>
      </header>
      <div class="mk-exp-body"></div>`;
    parent.appendChild(this.el);
    this.titleEl = this.el.querySelector('.mk-exp-title')!;
    this.kickerEl = this.el.querySelector('.mk-exp-kicker')!;
    this.body = this.el.querySelector('.mk-exp-body')!;
    this.el.querySelector('.mk-exp-close')!.addEventListener('click', onClose);
    // 조작 칸 위 끌기·휠이 카메라로 새지 않게
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.el.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    requestAnimationFrame(() => this.el.classList.add('is-in'));
  }
  title(t: string, kicker = ''): this {
    this.titleEl.textContent = t;
    this.kickerEl.textContent = kicker;
    return this;
  }
  /** 문단(글은 data.ts 에서). 여러 번 부르면 이어 붙는다 */
  text(paras: string | string[], cls = ''): HTMLElement {
    const d = document.createElement('div');
    d.className = `mk-exp-text ${cls}`;
    d.innerHTML = (Array.isArray(paras) ? paras : [paras]).map((p) => `<p>${esc(p)}</p>`).join('');
    this.body.appendChild(d);
    return d;
  }
  /** 큰 글자 카드(연도·수치 등) — set 으로 바꾼다 */
  card(): { el: HTMLElement; set(big: string, title: string, note?: string): void } {
    const d = document.createElement('div');
    d.className = 'mk-exp-card';
    d.innerHTML = '<strong></strong><b></b><p></p>';
    this.body.appendChild(d);
    return {
      el: d,
      set(big, title, note = ''): void {
        d.querySelector('strong')!.textContent = big;
        d.querySelector('b')!.textContent = title;
        d.querySelector('p')!.textContent = note;
        d.classList.remove('pop');
        void d.offsetWidth;
        d.classList.add('pop');
      }
    };
  }
  slider(o: SliderOpts): { el: HTMLElement; input: HTMLInputElement; set(v: number): void } {
    const d = document.createElement('label');
    d.className = 'mk-exp-slider';
    const fmt = o.format ?? ((v: number) => String(v));
    d.innerHTML = `<span class="mk-exp-sl-head"><span>${esc(o.label)}</span><output></output></span>
      <input type="range" min="${o.min}" max="${o.max}" step="${o.step ?? 1}" value="${o.value}" />
      ${o.ends ? `<span class="mk-exp-sl-ends"><span>${esc(o.ends[0])}</span><span>${esc(o.ends[1])}</span></span>` : ''}`;
    const input = d.querySelector('input')!;
    const out = d.querySelector('output')!;
    const paint = (): void => {
      const k = (Number(input.value) - o.min) / (o.max - o.min || 1);
      input.style.setProperty('--k', `${k * 100}%`);
      out.textContent = fmt(Number(input.value));
    };
    input.addEventListener('input', () => {
      paint();
      o.onInput(Number(input.value));
    });
    paint();
    this.body.appendChild(d);
    return {
      el: d,
      input,
      set(v: number): void {
        input.value = String(v);
        paint();
      }
    };
  }
  /** 단추 묶음(하나 고르기). 고른 번호를 onPick 으로 */
  choices(labels: string[], onPick: (i: number) => void, active = 0): { el: HTMLElement; set(i: number): void } {
    const d = document.createElement('div');
    d.className = 'mk-exp-seg';
    d.innerHTML = labels.map((l, i) => `<button type="button" data-i="${i}" class="${i === active ? 'is-on' : ''}">${esc(l)}</button>`).join('');
    const set = (i: number): void => d.querySelectorAll('button').forEach((b, k) => b.classList.toggle('is-on', k === i));
    d.querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
      b.addEventListener('click', () => {
        const i = Number(b.dataset.i);
        set(i);
        onPick(i);
      })
    );
    this.body.appendChild(d);
    return { el: d, set };
  }
  button(label: string, onClick: () => void, primary = false): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = primary ? 'mk-btn mk-btn-primary' : 'mk-btn';
    b.textContent = label;
    b.addEventListener('click', onClick);
    this.body.appendChild(b);
    return b;
  }
  /** 막대 계기(0~1) */
  meter(label: string): { el: HTMLElement; set(k: number, text?: string): void } {
    const d = document.createElement('div');
    d.className = 'mk-exp-meter';
    d.innerHTML = `<span><span>${esc(label)}</span><output></output></span><i><b></b></i>`;
    this.body.appendChild(d);
    const bar = d.querySelector('b')!;
    const out = d.querySelector('output')!;
    return {
      el: d,
      set(k: number, text = ''): void {
        bar.style.width = `${Math.max(0, Math.min(1, k)) * 100}%`;
        out.textContent = text;
      }
    };
  }
  clear(): void {
    this.body.innerHTML = '';
  }
  remove(): void {
    this.el.classList.remove('is-in');
    const el = this.el;
    setTimeout(() => el.remove(), 220);
  }
}

// ───────── HUD ─────────

/** HUD 가 박물관마다 다르게 쓰는 것 */
export interface HudText extends MuseumUiText {
  /** 박물관 이름(수첩 윗글) */
  museum: string;
  /** 배지 전체 수(관 수) */
  badgeTotal: number;
  /** HUD 요소의 data-museum(박물관별 색) */
  id: string;
}

export interface HudCallbacks {
  onNotebook(): void;
  onSound(): void;
  onTheme(): void;
  onAction(): void;
  onStick(x: number, y: number): void;
}

export class MuskUI {
  readonly el: HTMLElement;
  readonly layer: HTMLElement;
  private map: HTMLCanvasElement;
  private mapName: HTMLElement;
  private bubble: HTMLElement;
  private actBtn: HTMLButtonElement;
  private hint: HTMLElement;
  private fadeEl: HTMLElement;
  private titleEl: HTMLElement;
  private stick: HTMLElement;
  private soundBtn: HTMLButtonElement;
  private themeBtn: HTMLButtonElement;
  private bookCount: HTMLElement;
  private touch = false;
  private hintTimer = 0;
  private stickId: number | null = null;

  constructor(root: HTMLElement, private cb: HudCallbacks, private text: HudText) {
    const MUSEUM_UI = text;
    const el = document.createElement('div');
    el.className = 'mk-hud';
    el.dataset.museum = text.id;
    el.innerHTML = `
      <div class="mk-map"><canvas width="300" height="300" aria-label="미니 지도"></canvas><span class="mk-map-name"></span></div>
      <div class="mk-top">
        <button type="button" class="mk-chip" data-act="sound" aria-label="소리 켜고 끄기"></button>
        <button type="button" class="mk-chip mk-chip-theme" data-act="theme" aria-label="${MUSEUM_UI.themeAria}"></button>
        <button type="button" class="mk-chip mk-chip-book" data-act="book">${SVG.book}<span>탐험 수첩</span><b class="mk-book-count"></b></button>
      </div>
      <button type="button" class="mk-bubble" hidden><kbd>E</kbd><span></span></button>
      <div class="mk-hint"></div>
      <div class="mk-stick" aria-hidden="true"><i></i></div>
      <button type="button" class="mk-act" hidden><span></span></button>
      <div class="mk-layer"></div>
      <div class="mk-title"><small></small><strong></strong></div>
      <div class="mk-fade is-on"><span class="mk-loading"><i aria-hidden="true"></i>여는 중…</span></div>`;
    root.appendChild(el);
    this.el = el;
    this.layer = el.querySelector('.mk-layer')!;
    this.map = el.querySelector('.mk-map canvas')!;
    this.mapName = el.querySelector('.mk-map-name')!;
    this.bubble = el.querySelector('.mk-bubble')!;
    this.actBtn = el.querySelector('.mk-act')!;
    this.hint = el.querySelector('.mk-hint')!;
    this.fadeEl = el.querySelector('.mk-fade')!;
    this.titleEl = el.querySelector('.mk-title')!;
    this.stick = el.querySelector('.mk-stick')!;
    this.soundBtn = el.querySelector('[data-act="sound"]')!;
    this.bookCount = el.querySelector('.mk-book-count')!;
    el.querySelector('[data-act="book"]')!.addEventListener('click', () => cb.onNotebook());
    this.soundBtn.addEventListener('click', () => cb.onSound());
    this.themeBtn = el.querySelector('[data-act="theme"]')!;
    this.themeBtn.addEventListener('click', () => {
      this.themeBtn.blur();
      cb.onTheme();
    });
    this.bubble.addEventListener('click', () => cb.onAction());
    this.actBtn.addEventListener('click', () => cb.onAction());
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    window.addEventListener('touchstart', this.onFirstTouch, { passive: true });
    this.setTouch(this.touch);
    this.bindStick();
  }

  private onFirstTouch = (): void => {
    if (!this.touch) this.setTouch(true);
  };

  private setTouch(on: boolean): void {
    this.touch = on;
    this.el.classList.toggle('is-touch', on);
    this.showHint();
  }

  showHint(): void {
    this.hint.innerHTML = this.touch
      ? '<span>왼쪽 아래 막대로 걷기</span><span>화면을 끌어 둘러보기</span><span>가까이 가서 단추 누르기</span>'
      : '<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 걷기</span><span><kbd>Shift</kbd> 달리기</span><span>끌어서 둘러보기</span><span><kbd>E</kbd> 살펴보기</span>';
    this.hint.classList.add('is-on');
    window.clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => this.hint.classList.remove('is-on'), 9000);
  }

  private bindStick(): void {
    const knob = this.stick.querySelector('i')!;
    const R = 46;
    const move = (e: PointerEvent): void => {
      const r = this.stick.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2);
      let dy = e.clientY - (r.top + r.height / 2);
      const l = Math.hypot(dx, dy);
      if (l > R) {
        dx = (dx / l) * R;
        dy = (dy / l) * R;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.cb.onStick(dx / R, -dy / R);
    };
    const end = (e: PointerEvent): void => {
      if (e.pointerId !== this.stickId) return;
      this.stickId = null;
      knob.style.transform = '';
      this.stick.classList.remove('is-active');
      this.cb.onStick(0, 0);
    };
    this.stick.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.stickId = e.pointerId;
      this.stick.setPointerCapture(e.pointerId);
      this.stick.classList.add('is-active');
      move(e);
    });
    this.stick.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stickId) move(e);
    });
    this.stick.addEventListener('pointerup', end);
    this.stick.addEventListener('pointercancel', end);
  }

  setSound(on: boolean): void {
    this.soundBtn.innerHTML = `${on ? SVG.sound : SVG.mute}<span>${on ? '소리 켬' : '소리 끔'}</span>`;
    this.soundBtn.setAttribute('aria-pressed', String(on));
  }

  /** 환경 모드 단추: 지금 밝으면 「어둡게」(달), 어두우면 「밝게」(해) */
  setTheme(bright: boolean): void {
    const MUSEUM_UI = this.text;
    this.themeBtn.innerHTML = `${bright ? SVG.moon : SVG.sun}<span>${bright ? MUSEUM_UI.toDark : MUSEUM_UI.toBright}</span>`;
    this.themeBtn.title = bright ? MUSEUM_UI.toDark : MUSEUM_UI.toBright;
    this.el.classList.toggle('is-bright', bright);
  }

  setBookCount(text: string): void {
    this.bookCount.textContent = text;
  }

  setHallName(name: string, color: number): void {
    this.mapName.textContent = name;
    this.el.style.setProperty('--mk-c', hex(color));
  }

  /** 말풍선: 화면 좌표(px). null 이면 숨김 */
  setBubble(p: { x: number; y: number; label: string; kind: string } | null): void {
    if (!p) {
      this.bubble.hidden = true;
      this.actBtn.hidden = true;
      return;
    }
    this.bubble.hidden = false;
    this.bubble.dataset.kind = p.kind;
    const span = this.bubble.querySelector('span')!;
    if (span.textContent !== p.label) span.textContent = p.label;
    this.bubble.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`;
    this.actBtn.hidden = !this.touch;
    const as = this.actBtn.querySelector('span')!;
    if (as.textContent !== p.label) as.textContent = p.label;
  }

  setWalking(on: boolean): void {
    this.el.classList.toggle('is-exp', !on);
  }

  fade(on: boolean, loading = false): void {
    this.fadeEl.classList.toggle('is-on', on);
    this.fadeEl.classList.toggle('is-loading', loading);
  }

  /** 막 없이 「여는 중…」 표시만(밝게/어둡게 바꿔 같은 관을 다시 지을 때 — 그동안 화면은 앞 장면 그대로 서 있다) */
  busy(on: boolean): void {
    this.fadeEl.classList.toggle('is-busy', on);
  }

  showTitle(name: string, kicker: string, color: number): void {
    this.titleEl.querySelector('strong')!.textContent = name;
    this.titleEl.querySelector('small')!.textContent = kicker;
    this.titleEl.style.setProperty('--mk-c', hex(color));
    this.titleEl.classList.remove('is-on');
    void this.titleEl.offsetWidth;
    this.titleEl.classList.add('is-on');
  }

  drawMap(s: MapState): void {
    const cv = this.map;
    const g = cv.getContext('2d');
    if (!g) return;
    const W = cv.width;
    const H = cv.height;
    g.clearRect(0, 0, W, H);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const o of s.outlines)
      for (const [x, z] of o) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
    if (!isFinite(minX)) return;
    const pad = 22;
    const sc = Math.min((W - pad * 2) / (maxX - minX || 1), (H - pad * 2) / (maxZ - minZ || 1));
    const ox = W / 2 - ((minX + maxX) / 2) * sc;
    const oz = H / 2 - ((minZ + maxZ) / 2) * sc;
    const P = (x: number, z: number): [number, number] => [ox + x * sc, oz + z * sc];
    const col = getComputedStyle(this.el).getPropertyValue('--mk-c').trim() || '#6ea8ff';
    g.lineJoin = 'round';
    for (const o of s.outlines) {
      g.beginPath();
      o.forEach(([x, z], i) => {
        const [px, pz] = P(x, z);
        if (i) g.lineTo(px, pz);
        else g.moveTo(px, pz);
      });
      g.closePath();
      g.fillStyle = 'rgba(120,150,200,0.10)';
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = col;
      g.globalAlpha = 0.85;
      g.stroke();
      g.globalAlpha = 1;
    }
    for (const m of s.marks) {
      const [px, pz] = P(m.x, m.z);
      const c = hex(m.color);
      if (m.kind === 'door') {
        g.fillStyle = c;
        g.fillRect(px - 9, pz - 4, 18, 8);
      } else if (m.kind === 'talk') {
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(px, pz, 6, 0, Math.PI * 2);
        g.fill();
      } else if (m.seen) {
        g.strokeStyle = 'rgba(200,210,225,0.55)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(px, pz, 7, 0, Math.PI * 2);
        g.stroke();
      } else {
        g.fillStyle = c;
        g.shadowColor = c;
        g.shadowBlur = 12;
        g.beginPath();
        g.arc(px, pz, 8, 0, Math.PI * 2);
        g.fill();
        g.shadowBlur = 0;
      }
    }
    // 시야 부채꼴 + 내 위치 화살표
    const [px, pz] = P(s.player.x, s.player.z);
    const lookA = Math.atan2(-Math.cos(s.camYaw), -Math.sin(s.camYaw));
    const fov = 0.7;
    const gr = g.createRadialGradient(px, pz, 0, px, pz, 60);
    gr.addColorStop(0, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(px, pz);
    g.arc(px, pz, 60, lookA - fov, lookA + fov);
    g.closePath();
    g.fill();
    const a = Math.atan2(Math.cos(s.player.yaw), Math.sin(s.player.yaw));
    g.save();
    g.translate(px, pz);
    g.rotate(a);
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#0b1220';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(14, 0);
    g.lineTo(-9, 9);
    g.lineTo(-4, 0);
    g.lineTo(-9, -9);
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
  }

  // ── 탐험 수첩 ──

  openNotebook(halls: NotebookHall[], total: { seen: number; total: number; badges: number }, acts: { onLobby?: () => void; onHome: () => void; onHelp: () => void }): void {
    this.closeModal();
    const m = document.createElement('div');
    m.className = 'mk-modal';
    const list = halls
      .map(
        (h) => `
      <section class="mk-nb-hall${h.here ? ' is-here' : ''}" style="--mk-c:${hex(h.color)}">
        <header>
          <span class="mk-nb-badge${h.badge ? ' is-on' : ''}" title="${h.badge ? '배지 받음' : '모든 전시를 보면 배지'}">${SVG.badge}</span>
          <strong>${esc(h.name)}</strong>
          ${h.here ? '<em>지금 여기</em>' : ''}
          <span class="mk-nb-count">${h.ready ? `${h.stations.filter((s) => s.seen).length} / ${h.stations.length}` : h.stations.length ? '' : '아직 안 가 봄'}</span>
          ${h.quizTotal ? `<span class="mk-nb-stars">${Array.from({ length: h.quizTotal }, (_, i) => `<i class="${i < h.quiz ? 'is-on' : ''}">${SVG.star}</i>`).join('')}</span>` : ''}
        </header>
        ${h.stations.length ? `<ul>${h.stations.map((s) => `<li class="${s.seen ? 'is-seen' : ''}"><span>${s.seen ? SVG.check : ''}</span>${esc(s.title)}</li>`).join('')}</ul>` : ''}
      </section>`
      )
      .join('');
    m.innerHTML = `
      <div class="mk-modal-card mk-nb" role="dialog" aria-label="탐험 수첩">
        <header class="mk-modal-head">
          <div><small>${esc(this.text.museum)}</small><h2>탐험 수첩</h2></div>
          <button type="button" class="mk-x" aria-label="닫기">${SVG.close}</button>
        </header>
        <div class="mk-nb-sum">
          <span>본 전시 <strong>${total.seen}</strong> / ${total.total}</span>
          <span>배지 <strong>${total.badges}</strong> / ${this.text.badgeTotal}</span>
        </div>
        <div class="mk-nb-list">${list}</div>
        <footer class="mk-modal-foot">
          <button type="button" class="mk-btn" data-act="help">조작법</button>
          ${acts.onLobby ? '<button type="button" class="mk-btn mk-btn-primary" data-act="lobby">로비로</button>' : ''}
          <button type="button" class="mk-btn" data-act="home">${SVG.home}<span>박물관 나가기</span></button>
        </footer>
      </div>`;
    this.el.appendChild(m);
    const close = (): void => this.closeModal();
    m.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.target === m) close();
    });
    m.querySelector('.mk-x')!.addEventListener('click', close);
    m.querySelector('[data-act="help"]')!.addEventListener('click', () => {
      close();
      acts.onHelp();
    });
    m.querySelector('[data-act="lobby"]')?.addEventListener('click', () => {
      close();
      acts.onLobby?.();
    });
    m.querySelector('[data-act="home"]')!.addEventListener('click', () => {
      close();
      acts.onHome();
    });
    requestAnimationFrame(() => m.classList.add('is-in'));
  }

  // ── 퀴즈 ──

  openQuiz(title: string, color: number, qs: QuizQuestion[], onDone: (correct: number) => void, onAnswer?: (ok: boolean) => void): void {
    this.closeModal();
    const m = document.createElement('div');
    m.className = 'mk-modal';
    m.style.setProperty('--mk-c', hex(color));
    m.innerHTML = `<div class="mk-modal-card mk-quiz" role="dialog" aria-label="퀴즈">
        <header class="mk-modal-head"><div><small>${esc(title)}</small><h2>퀴즈 <span class="mk-q-no"></span></h2></div><button type="button" class="mk-x" aria-label="닫기">${SVG.close}</button></header>
        <div class="mk-q-body"></div></div>`;
    this.el.appendChild(m);
    m.addEventListener('pointerdown', (e) => e.stopPropagation());
    m.querySelector('.mk-x')!.addEventListener('click', () => this.closeModal());
    const body = m.querySelector<HTMLElement>('.mk-q-body')!;
    const no = m.querySelector<HTMLElement>('.mk-q-no')!;
    let i = 0;
    let correct = 0;
    const show = (): void => {
      const q = qs[i];
      if (!q) {
        no.textContent = '';
        body.innerHTML = `<div class="mk-q-result"><div class="mk-q-stars">${qs.map((_, k) => `<i class="${k < correct ? 'is-on' : ''}">${SVG.star}</i>`).join('')}</div>
          <p><strong>${correct}</strong> / ${qs.length} 문제를 맞혔어요.</p>
          <div class="mk-q-actions"><button type="button" class="mk-btn" data-act="again">다시 풀기</button><button type="button" class="mk-btn mk-btn-primary" data-act="ok">확인</button></div></div>`;
        onDone(correct);
        body.querySelector('[data-act="again"]')!.addEventListener('click', () => {
          i = 0;
          correct = 0;
          show();
        });
        body.querySelector('[data-act="ok"]')!.addEventListener('click', () => this.closeModal());
        return;
      }
      no.textContent = `${i + 1} / ${qs.length}`;
      body.innerHTML = `<p class="mk-q-q">${esc(q.q)}</p><div class="mk-q-choices">${q.choices.map((c, k) => `<button type="button" data-k="${k}"><span>${k + 1}</span>${esc(c)}</button>`).join('')}</div><div class="mk-q-explain" hidden></div>`;
      body.querySelectorAll<HTMLButtonElement>('.mk-q-choices button').forEach((b) =>
        b.addEventListener('click', () => {
          const k = Number(b.dataset.k);
          const ok = k === q.answer;
          if (ok) correct++;
          onAnswer?.(ok);
          body.querySelectorAll<HTMLButtonElement>('.mk-q-choices button').forEach((bb, kk) => {
            bb.disabled = true;
            if (kk === q.answer) bb.classList.add('is-right');
            else if (kk === k) bb.classList.add('is-wrong');
          });
          const ex = body.querySelector<HTMLElement>('.mk-q-explain')!;
          ex.hidden = false;
          ex.innerHTML = `<strong>${ok ? '맞았어요!' : '아쉬워요.'}</strong> ${q.explain ? esc(q.explain) : ''}<button type="button" class="mk-btn mk-btn-primary">${i + 1 < qs.length ? '다음 문제' : '결과 보기'}</button>`;
          ex.querySelector('button')!.addEventListener('click', () => {
            i++;
            show();
          });
        })
      );
    };
    show();
    requestAnimationFrame(() => m.classList.add('is-in'));
  }

  /** 배지 받음 알림(가운데 큰 카드, 3초) */
  badge(name: string, color: number): void {
    const d = document.createElement('div');
    d.className = 'mk-badge-pop';
    d.style.setProperty('--mk-c', hex(color));
    d.innerHTML = `<span>${SVG.badge}</span><small>배지 받음</small><strong>${esc(name)}</strong>`;
    this.el.appendChild(d);
    setTimeout(() => d.remove(), 3400);
  }

  get modalOpen(): boolean {
    return !!this.el.querySelector('.mk-modal');
  }

  closeModal(): void {
    this.el.querySelectorAll('.mk-modal').forEach((m) => m.remove());
  }

  dispose(): void {
    window.clearTimeout(this.hintTimer);
    window.removeEventListener('touchstart', this.onFirstTouch);
    this.el.remove();
  }
}
