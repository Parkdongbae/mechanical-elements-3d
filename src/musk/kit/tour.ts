// 자동 관람 — 학생 인형이 전시대를 차례로 찾아가고, 전시대마다 해설(녹음된 목소리 + 자막)을 들려주며 체험의 움직임을 대신 눌러 준다.
// 대본·소리: public/<tour 주소>/tour.json + <소리 이름>.mp3 (scripts/tech-narr/build.mjs 가 만든다).
// 박물관(Museum)이 TourHost 로 이어 준다. 관을 옮겨도(모드 exit → enter) 이어진다.
//
// 대본 꼴(tour.json):
//   { halls: { lobby: { intro: Seg[], stations: [{ id, segs: Seg[] }], outro: Seg[] }, <관 id>: … }, outro: Seg[] }
//   Seg = { a: 소리 파일 이름(확장자 없이), say: 자막, act?: Act[], hold?: 소리 뒤 더 기다릴 초 }
//   Act = { click: '단추 글', at?: 초 } | { slide: '슬라이더 이름', to: 값, dur?: 초, at?: 초 } | { wait: 초 }

import type { HallKit, Interactable } from './hallkit';
import type { StationHandle } from './station';
import type { Collider } from './collide';
import type { Player } from './player';
import { PLAYER_RADIUS } from './player';

export type TourAct = { click: string; nth?: number; at?: number } | { slide: string; to: number; dur?: number; at?: number } | { wait: number };

export interface TourSeg {
  /** 소리 파일 이름(확장자 없이) */
  a: string;
  /** 자막(읽어 주는 글) */
  say: string;
  act?: TourAct[];
  /** 소리가 끝난 뒤 더 기다릴 초(시범이 끝나기를 기다릴 때) */
  hold?: number;
}

export interface TourHall {
  intro?: TourSeg[];
  stations?: { id: string; segs: TourSeg[] }[];
  outro?: TourSeg[];
}

export interface TourData {
  halls: Record<string, TourHall>;
  outro?: TourSeg[];
}

export interface TourHost {
  /** 대본·소리 폴더 주소(끝에 /) */
  base: string;
  /** 관 차례(로비 뺀 것) */
  hallIds(): string[];
  hallName(id: string): string;
  hallId(): string;
  /** 관이 다 지어져 걸을 수 있나 */
  ready(): boolean;
  kit(): HallKit | null;
  player(): Player | null;
  /** 열려 있는 체험의 전시대 id */
  expId(): string | null;
  open(h: StationHandle): void;
  close(): void;
  goTo(id: string): void;
  /** HUD(.mk-hud) */
  hud(): HTMLElement | null;
  toast(msg: string): void;
}

class Cancel extends Error {}
class Skip extends Error {}

const ICON = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12-7.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 4.5v15l10-7.5zM16.5 4.5h3v15h-3z"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  guide: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="2.5" y="13" width="4.5" height="7" rx="1.6"/><rect x="17" y="13" width="4.5" height="7" rx="1.6"/></svg>'
};

// ───────── 길 찾기(충돌 모양을 격자로 찍어 가장 짧은 길) ─────────

const CELL = 0.3;

class Grid {
  readonly x0: number;
  readonly z0: number;
  readonly w: number;
  readonly h: number;
  readonly free: Uint8Array;

  constructor(col: Collider) {
    const b = col.bounds();
    let { minX, maxX, minZ, maxZ } = b;
    for (const c of col.circles) {
      minX = Math.min(minX, c.x - c.r);
      maxX = Math.max(maxX, c.x + c.r);
      minZ = Math.min(minZ, c.z - c.r);
      maxZ = Math.max(maxZ, c.z + c.r);
    }
    this.x0 = minX - 1;
    this.z0 = minZ - 1;
    this.w = Math.min(600, Math.ceil((maxX - minX + 2) / CELL));
    this.h = Math.min(600, Math.ceil((maxZ - minZ + 2) / CELL));
    this.free = new Uint8Array(this.w * this.h);
    const p = { x: 0, z: 0 };
    const r = PLAYER_RADIUS + 0.1;
    for (let j = 0; j < this.h; j++) {
      for (let i = 0; i < this.w; i++) {
        p.x = this.x0 + (i + 0.5) * CELL;
        p.z = this.z0 + (j + 0.5) * CELL;
        this.free[j * this.w + i] = col.resolve(p, r) ? 0 : 1;
      }
    }
  }

  cx(i: number): number {
    return this.x0 + (i + 0.5) * CELL;
  }
  cz(j: number): number {
    return this.z0 + (j + 0.5) * CELL;
  }

  /** (x, z)에 가장 가까운 빈 칸 */
  nearestFree(x: number, z: number): number {
    const ci = Math.max(0, Math.min(this.w - 1, Math.floor((x - this.x0) / CELL)));
    const cj = Math.max(0, Math.min(this.h - 1, Math.floor((z - this.z0) / CELL)));
    if (this.free[cj * this.w + ci]) return cj * this.w + ci;
    for (let r = 1; r < 14; r++) {
      let best = -1;
      let bd = Infinity;
      for (let j = cj - r; j <= cj + r; j++) {
        for (let i = ci - r; i <= ci + r; i++) {
          if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
          if (!this.free[j * this.w + i]) continue;
          const d = Math.hypot(this.cx(i) - x, this.cz(j) - z);
          if (d < bd) {
            bd = d;
            best = j * this.w + i;
          }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  /** 두 점 사이가 빈 칸으로만 이어지나 */
  clear(ax: number, az: number, bx: number, bz: number): boolean {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (CELL * 0.5)));
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n;
      const z = az + ((bz - az) * k) / n;
      const i = Math.floor((x - this.x0) / CELL);
      const j = Math.floor((z - this.z0) / CELL);
      if (i < 0 || j < 0 || i >= this.w || j >= this.h || !this.free[j * this.w + i]) return false;
    }
    return true;
  }

  /**
   * from 에서 걸어갈 수 있는 칸 가운데 (tx, tz)에서 reach 안쪽인 가장 가까운(걷는 길이) 칸까지의 길.
   * reach 안에 닿는 칸이 없으면 (tx, tz)에 가장 가까운 칸까지. 길이 없으면 null.
   */
  path(fx: number, fz: number, tx: number, tz: number, reach: number): { x: number; z: number }[] | null {
    const start = this.nearestFree(fx, fz);
    if (start < 0) return null;
    const n = this.w * this.h;
    const dist = new Float32Array(n).fill(Infinity);
    const prev = new Int32Array(n).fill(-1);
    // 이진 힙
    const heap: number[] = [];
    const push = (v: number): void => {
      heap.push(v);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (dist[heap[p]!]! <= dist[heap[i]!]!) break;
        [heap[p], heap[i]] = [heap[i]!, heap[p]!];
        i = p;
      }
    };
    const pop = (): number => {
      const top = heap[0]!;
      const last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1;
          const r = l + 1;
          let m = i;
          if (l < heap.length && dist[heap[l]!]! < dist[heap[m]!]!) m = l;
          if (r < heap.length && dist[heap[r]!]! < dist[heap[m]!]!) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i]!, heap[m]!];
          i = m;
        }
      }
      return top;
    };
    dist[start] = 0;
    push(start);
    let goal = -1;
    let nearest = start;
    let nearestD = Infinity;
    const done = new Uint8Array(n);
    while (heap.length) {
      const c = pop();
      if (done[c]) continue;
      done[c] = 1;
      const ci = c % this.w;
      const cj = (c - ci) / this.w;
      const d = Math.hypot(this.cx(ci) - tx, this.cz(cj) - tz);
      if (d < nearestD) {
        nearestD = d;
        nearest = c;
      }
      if (d <= reach) {
        goal = c;
        break;
      }
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const i = ci + di;
          const j = cj + dj;
          if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
          const k = j * this.w + i;
          if (!this.free[k] || done[k]) continue;
          // 모서리를 비스듬히 스치지 않게
          if (di && dj && (!this.free[cj * this.w + i] || !this.free[j * this.w + ci])) continue;
          const nd = dist[c]! + (di && dj ? 1.4142 : 1);
          if (nd < dist[k]!) {
            dist[k] = nd;
            prev[k] = c;
            push(k);
          }
        }
      }
    }
    if (goal < 0) goal = nearest;
    const cells: { x: number; z: number }[] = [];
    for (let c = goal; c >= 0; c = prev[c]!) {
      const i = c % this.w;
      cells.push({ x: this.cx(i), z: this.cz((c - i) / this.w) });
    }
    cells.reverse();
    // 곧게 펴기: 보이는 가장 먼 점으로 건너뛴다
    const out: { x: number; z: number }[] = [];
    let a = 0;
    while (a < cells.length - 1) {
      let b = cells.length - 1;
      while (b > a + 1 && !this.clear(cells[a]!.x, cells[a]!.z, cells[b]!.x, cells[b]!.z)) b--;
      out.push(cells[b]!);
      a = b;
    }
    if (!out.length && cells.length) out.push(cells[cells.length - 1]!);
    return out;
  }
}

// ───────── 자동 관람 ─────────

interface Waiter {
  at: number;
  res: () => void;
}

export class AutoTour {
  active = false;
  paused = false;
  /** 관을 옮기는 중(박물관 모드가 exit → enter 하는 사이) — 그동안 관람을 끝내지 않는다 */
  traveling: string | null = null;

  private data: TourData | null = null;
  private gen = 0;
  private skipGen = 0;
  private clock = 0;
  private waiters: Waiter[] = [];
  private frameJobs: ((dt: number) => boolean)[] = [];
  private audio: HTMLAudioElement | null = null;
  private audioDone: (() => void) | null = null;
  private walk: { pts: { x: number; z: number }[]; i: number; res: (ok: boolean) => void; stuck: number; lastX: number; lastZ: number; goal: { x: number; z: number } } | null = null;
  private grid: { kit: HallKit; grid: Grid } | null = null;
  private chip: HTMLButtonElement | null = null;
  private bar: HTMLElement | null = null;
  private hallWait: { id: string; res: () => void } | null = null;
  /** 점검용(개발): 소리 없이 빠르게 돌며 못 찾은 단추를 misses 에 모은다 */
  fast = false;
  misses: string[] = [];
  /** 점검용(개발): 이 전시대부터 시작 */
  startAt: string | null = null;
  private where = '';

  constructor(private host: TourHost) {}

  /** 걷기·말풍선을 자동 관람이 맡고 있나(쉬는 동안에는 학생이 직접 걷는다) */
  get owning(): boolean {
    return this.active && !this.paused;
  }

  // ── 화면 ──

  /** 박물관에 들어설 때마다(HUD 가 새로 만들어진다) */
  attach(): void {
    const hud = this.host.hud();
    if (!hud) return;
    const top = hud.querySelector('.mk-top');
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'mk-chip mk-chip-tour';
    chip.setAttribute('aria-label', '자동 관람 시작하기(해설을 들으며 전시대를 차례로 돌아봐요)');
    chip.innerHTML = `${ICON.guide}<span>자동 관람</span>`;
    chip.addEventListener('click', () => {
      chip.blur();
      void this.start();
    });
    top?.prepend(chip);
    this.chip = chip;
    const bar = document.createElement('div');
    bar.className = 'mk-tour';
    bar.hidden = true;
    bar.innerHTML = `
      <div class="mk-tour-cap" aria-live="polite"><small></small><p></p></div>
      <div class="mk-tour-ctl">
        <button type="button" data-t="pause" aria-label="해설 잠깐 멈추기">${ICON.pause}<span>잠깐 멈춤</span></button>
        <button type="button" data-t="next" aria-label="다음 전시대로 넘어가기">${ICON.next}<span>다음 전시</span></button>
        <button type="button" data-t="stop" aria-label="자동 관람 그만 보기">${ICON.stop}<span>그만 보기</span></button>
      </div>`;
    bar.addEventListener('pointerdown', (e) => e.stopPropagation());
    bar.querySelector('[data-t="pause"]')!.addEventListener('click', () => this.togglePause());
    bar.querySelector('[data-t="next"]')!.addEventListener('click', () => this.skip());
    bar.querySelector('[data-t="stop"]')!.addEventListener('click', () => this.stop());
    hud.appendChild(bar);
    this.bar = bar;
    this.syncUi();
  }

  /** 박물관 모드가 나갈 때 — 관을 옮기는 중이 아니면 관람을 끝낸다 */
  detach(): void {
    if (this.active && !this.traveling) this.stop();
    this.haltWalk();
    this.chip = null;
    this.bar = null;
  }

  /** 다시 들어왔을 때: 옮겨 가려던 관이 아니면(학생이 다른 곳으로 감) 끝낸다 */
  resume(hallId: string): void {
    if (!this.active) return;
    if (this.traveling !== hallId) this.stop();
  }

  private syncUi(): void {
    const hud = this.host.hud();
    hud?.classList.toggle('is-tour', this.owning);
    hud?.classList.toggle('is-tour-on', this.active);
    if (this.chip) this.chip.hidden = this.active;
    if (this.bar) {
      this.bar.hidden = !this.active;
      const b = this.bar.querySelector<HTMLElement>('[data-t="pause"]')!;
      b.innerHTML = this.paused ? `${ICON.play}<span>이어 보기</span>` : `${ICON.pause}<span>잠깐 멈춤</span>`;
      b.setAttribute('aria-label', this.paused ? '해설 이어 보기' : '해설 잠깐 멈추기');
      b.classList.toggle('is-on', this.paused);
    }
  }

  private caption(kicker: string, text: string): void {
    if (!this.bar) return;
    this.bar.querySelector('small')!.textContent = kicker;
    this.bar.querySelector('p')!.textContent = text;
    this.bar.querySelector('.mk-tour-cap')!.classList.toggle('is-empty', !text);
  }

  // ── 시작·멈춤 ──

  async start(): Promise<void> {
    if (this.active || !this.host.ready()) return;
    // 학생이 누른 그 순간에 소리 재생 허락을 얻어 둔다(관을 옮긴 뒤에도 같은 것을 쓴다)
    this.audio ??= new Audio();
    this.audio.preload = 'auto';
    try {
      this.audio.muted = true;
      this.audio.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
      void this.audio.play().catch(() => undefined);
    } catch {
      /* 소리를 못 내도 자막으로 이어 간다 */
    }
    this.active = true;
    this.paused = false;
    const gen = ++this.gen;
    this.syncUi();
    this.caption('자동 관람', '해설을 준비하고 있어요…');
    if (!this.data) {
      try {
        const r = await fetch(`${this.host.base}tour.json`, { cache: 'no-cache' });
        if (!r.ok) throw new Error(String(r.status));
        this.data = (await r.json()) as TourData;
      } catch (e) {
        console.warn('자동 관람 대본을 불러오지 못했어요', e);
        if (gen === this.gen) {
          this.stop();
          this.host.toast('자동 관람을 준비하지 못했어요. 잠시 뒤에 다시 눌러 주세요.');
        }
        return;
      }
    }
    if (gen !== this.gen) return;
    this.audio.muted = false;
    this.host.close();
    try {
      await this.run(gen);
    } catch (e) {
      if (!(e instanceof Cancel)) console.error('자동 관람이 멈췄어요', e);
    }
    if (gen === this.gen) this.stop();
  }

  stop(): void {
    if (!this.active) return;
    this.gen++;
    this.active = false;
    this.paused = false;
    this.traveling = null;
    this.hallWait = null;
    this.haltWalk();
    this.stopAudio();
    for (const w of this.waiters.splice(0)) w.res();
    this.frameJobs.length = 0;
    this.caption('', '');
    this.syncUi();
  }

  togglePause(): void {
    if (!this.active) return;
    this.paused = !this.paused;
    const p = this.host.player();
    if (p) p.auto = null;
    if (this.audio && this.audioDone) {
      if (this.paused) this.audio.pause();
      else void this.audio.play().catch(() => undefined);
    }
    this.syncUi();
  }

  /** 지금 전시대(또는 걷기)를 건너뛰고 다음으로 */
  skip(): void {
    if (!this.active) return;
    if (this.paused) this.togglePause();
    this.skipGen++;
    this.haltWalk();
    this.stopAudio();
    for (const w of this.waiters.splice(0)) w.res();
    this.frameJobs.length = 0;
  }

  // ── 매 프레임(박물관이 걸을 수 있을 때만 부른다) ──

  update(dt: number): void {
    if (!this.active) return;
    if (this.hallWait && this.host.ready() && this.host.hallId() === this.hallWait.id) {
      const w = this.hallWait;
      this.hallWait = null;
      this.traveling = null;
      w.res();
    }
    if (this.paused) return;
    this.clock += dt;
    if (this.waiters.length) {
      const due = this.waiters.filter((w) => w.at <= this.clock);
      if (due.length) {
        this.waiters = this.waiters.filter((w) => w.at > this.clock);
        for (const w of due) w.res();
      }
    }
    if (this.frameJobs.length) this.frameJobs = this.frameJobs.filter((j) => !j(dt));
    this.stepWalk(dt);
  }

  // ── 기다리기 도구 ──

  /** 취소·건너뛰기를 살핀다 */
  private check(gen: number, skip?: number): void {
    if (gen !== this.gen) throw new Cancel();
    if (skip !== undefined && skip !== this.skipGen) throw new Skip();
  }

  private sleep(sec: number): Promise<void> {
    return new Promise((res) => this.waiters.push({ at: this.clock + sec, res }));
  }

  private stopAudio(): void {
    if (this.audio) {
      try {
        this.audio.pause();
      } catch {
        /* */
      }
    }
    const d = this.audioDone;
    this.audioDone = null;
    d?.();
  }

  /** 소리 하나를 끝까지. 파일이 없거나 못 틀면 글 길이만큼 기다린다(자막만) */
  private speak(seg: TourSeg): Promise<void> {
    const a = this.audio;
    const fallback = (): Promise<void> => this.sleep(Math.max(2.5, seg.say.length * 0.15));
    if (this.fast) return this.sleep(0.5);
    if (!a) return fallback();
    return new Promise<void>((res) => {
      let finished = false;
      const end = (silent: boolean): void => {
        if (finished) return;
        finished = true;
        a.removeEventListener('ended', onEnd);
        a.removeEventListener('error', onErr);
        if (this.audioDone === stop) this.audioDone = null;
        if (silent) void fallback().then(res);
        else res();
      };
      const onEnd = (): void => end(false);
      const onErr = (): void => end(true);
      const stop = (): void => end(false);
      a.addEventListener('ended', onEnd);
      a.addEventListener('error', onErr);
      this.audioDone = stop;
      a.src = `${this.host.base}${seg.a}.mp3`;
      a.currentTime = 0;
      a.play().catch(() => {
        // 재생 허락이 없거나 파일이 없다 → 자막만
        if (!finished && a.error) end(true);
        else if (!finished && a.paused && !this.paused) end(true);
      });
    });
  }

  // ── 걷기 ──

  private gridFor(kit: HallKit): Grid {
    if (this.grid?.kit !== kit) this.grid = { kit, grid: new Grid(kit.collider) };
    return this.grid.grid;
  }

  private haltWalk(): void {
    const p = this.host.player();
    if (p) p.auto = null;
    const w = this.walk;
    this.walk = null;
    w?.res(false);
  }

  /** (tx, tz)에서 reach 안쪽까지 걸어간다. 길이 막혔거나 오래 걸리면 그 자리로 옮겨 세운다 */
  private walkTo(tx: number, tz: number, reach: number): Promise<boolean> {
    const kit = this.host.kit();
    const p = this.host.player();
    if (!kit || !p) return Promise.resolve(false);
    const d0 = Math.hypot(p.pos.x - tx, p.pos.z - tz);
    if (d0 <= reach) return Promise.resolve(true);
    const pts = this.gridFor(kit).path(p.pos.x, p.pos.z, tx, tz, reach);
    if (!pts || !pts.length) return Promise.resolve(false);
    if (this.fast) {
      const g = pts[pts.length - 1]!;
      p.place(g.x, g.z, p.yaw);
      return Promise.resolve(true);
    }
    return new Promise<boolean>((res) => {
      this.walk = { pts, i: 0, res, stuck: 0, lastX: p.pos.x, lastZ: p.pos.z, goal: pts[pts.length - 1]! };
    });
  }

  private stepWalk(dt: number): void {
    const w = this.walk;
    const p = this.host.player();
    const kit = this.host.kit();
    if (!w || !p || !kit) return;
    if (this.host.expId()) {
      p.auto = null;
      return;
    }
    let t = w.pts[w.i]!;
    let d = Math.hypot(t.x - p.pos.x, t.z - p.pos.z);
    while (d < (w.i === w.pts.length - 1 ? 0.12 : 0.3) && w.i < w.pts.length - 1) {
      w.i++;
      t = w.pts[w.i]!;
      d = Math.hypot(t.x - p.pos.x, t.z - p.pos.z);
    }
    const last = w.i === w.pts.length - 1;
    if (last && d < 0.14) {
      this.walk = null;
      p.auto = null;
      w.res(true);
      return;
    }
    // 남은 길이가 길면 조금 빠르게, 다 와 가면 천천히
    let remain = d;
    for (let k = w.i; k < w.pts.length - 1; k++) remain += Math.hypot(w.pts[k + 1]!.x - w.pts[k]!.x, w.pts[k + 1]!.z - w.pts[k]!.z);
    p.auto = { x: (t.x - p.pos.x) / (d || 1), z: (t.z - p.pos.z) / (d || 1), speed: last ? Math.max(0.9, Math.min(2.6, d * 3)) : remain > 9 ? 3.6 : 2.6 };
    // 끼임 살피기
    const moved = Math.hypot(p.pos.x - w.lastX, p.pos.z - w.lastZ);
    w.lastX = p.pos.x;
    w.lastZ = p.pos.z;
    if (moved < dt * 0.4) w.stuck += dt;
    else w.stuck = Math.max(0, w.stuck - dt * 2);
    if (w.stuck > 1.6) {
      this.walk = null;
      p.auto = null;
      p.place(w.goal.x, w.goal.z, p.yaw);
      kit.collider.resolve(p.pos, PLAYER_RADIUS);
      w.res(true);
    }
  }

  /** 제자리에서 (x, z) 쪽을 보게 천천히 돈다 */
  private face(x: number, z: number): Promise<void> {
    const p = this.host.player();
    if (!p) return Promise.resolve();
    const want = Math.atan2(x - p.pos.x, z - p.pos.z);
    return new Promise((res) => {
      let t = 0;
      this.frameJobs.push((dt) => {
        t += dt;
        let d = want - p.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(d) < 0.03 || t > 1.2) {
          p.place(p.pos.x, p.pos.z, want);
          res();
          return true;
        }
        p.place(p.pos.x, p.pos.z, p.yaw + d * Math.min(1, dt * 7));
        return false;
      });
    });
  }

  // ── 조작 대신 하기 ──

  private norm(s: string | null): string {
    return (s ?? '').replace(/\s+/g, ' ').trim();
  }

  private findButton(label: string, nth = 0): HTMLElement | null {
    const hud = this.host.hud();
    if (!hud) return null;
    const want = this.norm(label);
    const shown = (e: HTMLElement): boolean => !!e.offsetParent && !(e as HTMLButtonElement).disabled;
    const all = [...hud.querySelectorAll<HTMLElement>('.mk-exp button, .mk-layer button, .mk-exp [role="button"], .mk-layer [role="button"]')].filter(
      (b) => shown(b) && !b.classList.contains('mk-exp-close')
    );
    const exact = all.filter((b) => this.norm(b.textContent) === want);
    if (exact[nth]) return exact[nth]!;
    const part = all.filter((b) => this.norm(b.textContent).includes(want));
    return part[nth] ?? null;
  }

  private findSlider(label: string): HTMLInputElement | null {
    const hud = this.host.hud();
    if (!hud) return null;
    const all = [...hud.querySelectorAll<HTMLInputElement>('.mk-exp input[type="range"], .mk-layer input[type="range"]')].filter((e) => !!e.offsetParent);
    const m = /^#(\d+)$/.exec(label);
    if (m) return all[Number(m[1])] ?? null;
    const want = this.norm(label);
    return all.find((e) => this.norm(e.closest('label')?.textContent ?? e.getAttribute('aria-label')).includes(want)) ?? null;
  }

  private async doAct(act: TourAct, gen: number, skip: number): Promise<void> {
    if ('wait' in act) {
      await this.sleep(this.fast ? Math.min(0.3, act.wait) : act.wait);
      return;
    }
    if ('click' in act) {
      // 창이 막 열려 단추가 아직 없을 수 있다 → 조금 기다려 본다
      for (let k = 0; k < 8; k++) {
        const b = this.findButton(act.click, act.nth);
        if (b) {
          b.scrollIntoView({ block: 'nearest', behavior: this.fast ? 'auto' : 'smooth' });
          b.click();
          // 글 쓰는 칸에 커서가 가면 휴대폰 글자판이 올라온다
          const f = document.activeElement as HTMLElement | null;
          if (f && (f.tagName === 'TEXTAREA' || (f.tagName === 'INPUT' && (f as HTMLInputElement).type !== 'range'))) f.blur();
          return;
        }
        await this.sleep(0.25);
        this.check(gen, skip);
      }
      this.misses.push(`${this.where} 단추: ${act.click}${act.nth ? ` (nth ${act.nth})` : ''}`);
      if (import.meta.env.DEV) console.warn(`[자동 관람] 단추를 찾지 못했어요: ${act.click}`);
      return;
    }
    const input = this.findSlider(act.slide);
    if (!input) {
      this.misses.push(`${this.where} 슬라이더: ${act.slide}`);
      if (import.meta.env.DEV) console.warn(`[자동 관람] 슬라이더를 찾지 못했어요: ${act.slide}`);
      return;
    }
    input.scrollIntoView({ block: 'nearest', behavior: this.fast ? 'auto' : 'smooth' });
    const from = Number(input.value);
    const dur = Math.max(0.1, act.dur ?? 2);
    const step = Number(input.step) || 1;
    await new Promise<void>((res) => {
      let t = 0;
      this.frameJobs.push((dt) => {
        t += dt;
        const k = Math.min(1, t / dur);
        const e = k * k * (3 - 2 * k);
        const v = Math.round((from + (act.to - from) * e) / step) * step;
        if (String(v) !== input.value) {
          input.value = String(v);
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (k >= 1) res();
        return k >= 1;
      });
    });
  }

  private async runActs(acts: TourAct[], gen: number, skip: number): Promise<void> {
    const t0 = this.clock;
    for (const a of acts) {
      const at = 'at' in a && a.at !== undefined ? a.at : 0;
      const wait = this.fast ? 0.15 : t0 + at - this.clock;
      if (wait > 0) await this.sleep(wait);
      this.check(gen, skip);
      await this.doAct(a, gen, skip);
      this.check(gen, skip);
    }
  }

  private async saySegs(segs: TourSeg[] | undefined, kicker: string, gen: number, skip: number): Promise<void> {
    for (const seg of segs ?? []) {
      this.check(gen, skip);
      this.where = seg.a;
      this.caption(kicker, seg.say);
      const acts = seg.act?.length ? this.runActs(seg.act, gen, skip) : Promise.resolve();
      // 조작이 취소로 끝나도 소리 쪽에서 다시 살핀다
      acts.catch(() => undefined);
      await this.speak(seg);
      this.check(gen, skip);
      await acts;
      this.check(gen, skip);
      await this.sleep(this.fast ? 0.2 : (seg.hold ?? 0) + 0.45);
    }
    this.check(gen, skip);
  }

  // ── 관람 차례 ──

  private async run(gen: number): Promise<void> {
    const data = this.data!;
    const order = ['lobby', ...this.host.hallIds()].filter((id) => data.halls[id]);
    let idx = Math.max(0, order.indexOf(this.host.hallId()));
    for (; idx < order.length; idx++) {
      const id = order[idx]!;
      if (this.host.hallId() !== id) await this.travel(id, gen);
      this.check(gen);
      await this.tourHall(id, data.halls[id]!, gen);
      this.check(gen);
    }
    if (data.outro?.length) {
      try {
        await this.saySegs(data.outro, '자동 관람', gen, this.skipGen);
      } catch (e) {
        if (!(e instanceof Skip)) throw e;
      }
    }
    this.check(gen);
    this.host.toast('자동 관람이 끝났어요. 이제 마음에 든 전시대를 직접 살펴봐요.');
  }

  /** 다음 관으로: 그 관으로 가는 문이 이 방에 있으면 문 앞까지 걸어가서 들어간다 */
  private async travel(to: string, gen: number): Promise<void> {
    const kit = this.host.kit();
    const door = kit?.interactables.find((i) => i.id === `door:${to}` && i.enabled !== false);
    this.caption('자동 관람', `${this.host.hallName(to)}(으)로 가요`);
    if (door) {
      try {
        const skip = this.skipGen;
        await this.walkTo(door.x, door.z, 0.5);
        this.check(gen, skip);
      } catch (e) {
        if (!(e instanceof Skip)) throw e;
      }
    }
    this.check(gen);
    this.traveling = to;
    const arrived = new Promise<void>((res) => (this.hallWait = { id: to, res }));
    this.host.goTo(to);
    await arrived;
    this.check(gen);
    await this.sleep(1.2);
    this.check(gen);
  }

  private async tourHall(id: string, hall: TourHall, gen: number): Promise<void> {
    const name = id === 'lobby' ? '로비' : this.host.hallName(id);
    try {
      await this.saySegs(hall.intro, name, gen, this.skipGen);
    } catch (e) {
      if (!(e instanceof Skip)) throw e;
    }
    const list = hall.stations ?? [];
    if (this.fast && id !== 'lobby') {
      // 점검: 해설이 없는 전시대
      for (const s of this.host.kit()?.stations ?? []) if (!s.spec.extra && !list.some((x) => x.id === s.spec.id)) this.misses.push(`${id} 해설 없는 전시대: ${s.spec.id}`);
    }
    for (let n = 0; n < list.length; n++) {
      this.check(gen);
      const st = list[n]!;
      if (this.startAt) {
        if (st.id !== this.startAt) continue;
        this.startAt = null;
      }
      const kit = this.host.kit();
      const h = kit?.stations.find((s) => s.spec.id === st.id);
      const it = kit?.interactables.find((i) => i.id === `station:${st.id}`);
      if (!kit || !h || !it) {
        this.misses.push(`${id} 전시대가 없어요: ${st.id}`);
        continue;
      }
      const skip = this.skipGen;
      const kicker = `${name} · ${n + 1}/${list.length} · ${h.spec.title}`;
      try {
        await this.visit(h, it, st.segs, kicker, gen, skip);
      } catch (e) {
        if (!(e instanceof Skip)) throw e;
      }
      if (this.host.expId()) this.host.close();
      this.check(gen);
      await this.sleep(0.9);
    }
    this.check(gen);
    try {
      await this.saySegs(hall.outro, name, gen, this.skipGen);
    } catch (e) {
      if (!(e instanceof Skip)) throw e;
    }
  }

  private async visit(h: StationHandle, it: Interactable, segs: TourSeg[], kicker: string, gen: number, skip: number): Promise<void> {
    this.caption(kicker, '');
    if (this.host.expId()) this.host.close();
    await this.walkTo(it.x, it.z, Math.max(0.9, it.reach - 0.55));
    this.check(gen, skip);
    await this.face(it.x, it.z);
    this.check(gen, skip);
    const quiz = !!h.spec.quiz?.length;
    if (!quiz) {
      this.host.open(h);
      await this.sleep(1.1);
      this.check(gen, skip);
    }
    // 학생이 체험 창을 직접 닫으면 이 전시대는 건너뛴다
    let watching = !quiz;
    this.frameJobs.push(() => {
      if (!watching) return true;
      if (this.host.expId() !== h.spec.id) {
        watching = false;
        if (skip === this.skipGen && gen === this.gen) this.skip();
        return true;
      }
      return false;
    });
    try {
      await this.saySegs(segs, kicker, gen, skip);
    } finally {
      watching = false;
    }
  }
}
