// ★ 패킷 길 찾기 체험(전용 장면). 여섯 단계: 조각내기 → 번호 붙이기 → 길 고르기 → 끊긴 길 돌아가기 → 순서 맞추기 → 다시 받기.
// 시간은 칸으로 흐른다. 한 칸마다 라우터(또는 가)에 닿은 조각마다 다음 길을 고르고, 다 고르면 모든 조각이 한 칸만큼 함께 움직인다.
// 쉬움(가위선·번호 안내, 가장 빠른 길 깜박임, 끊길 길 미리 번개 표시) / 보통(모두 직접, 깜짝 혼잡·끊김, 별 셋), 시범 보기,
// 끝낸 뒤 「전화처럼 길 하나를 통째로 잡았다면?」 견줌. 숫자는 모두 체험용(sim.ts).

import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { TEXT } from '../data';
import { NET_COLOR, OK_COLOR, BAD_COLOR, BRASS, pickOn, type Ctx } from '../common';
import { sixCard } from '../../../../shared/sixCard';
import { noteEl } from '../../../../shared/note';
import { FONT, css } from '../../../../../musk/kit/text';
import { QuestScene, ORIGIN, nodeName, NODE_POS as SCENE_NODE } from './scene';
import { PacketNet, letterChars, cutPieces, PIECE_MAX, STAR_SLACK, EASY_BREAK, BREAK_T, LINKS, type Level, type Trip, type NodeId } from './sim';

const Q = TEXT.quest;
const U = TEXT.ui;
/** 한 칸이 흐르는 데 걸리는 화면 시간(초) */
const TICK = 0.75;

const CSS = `
.nq-steps{display:grid;grid-template-columns:repeat(6,1fr);gap:3px;margin:6px 0}
.nq-steps span{font-size:11px;font-weight:800;text-align:center;padding:4px 2px;border-radius:7px;background:rgba(63,168,119,.12);opacity:.55;line-height:1.2}
.nq-steps span.on{opacity:1;background:rgba(63,168,119,.4);outline:2px solid #3fa877}
.nq-steps span.done{opacity:.85;background:rgba(76,196,122,.22)}
.nq-letter{display:flex;flex-wrap:wrap;align-items:center;gap:0;margin:8px 0;padding:8px 6px;border-radius:10px;background:rgba(0,0,0,.18);border:1px solid rgba(63,168,119,.4)}
.nq-ch{display:inline-flex;align-items:center;justify-content:center;width:30px;height:38px;font-size:20px;font-weight:900;border-radius:6px;background:rgba(255,179,71,.18)}
.nq-ch.long{background:rgba(224,87,74,.35)}
.nq-gap{width:14px;height:40px;border:0;background:transparent;cursor:pointer;position:relative;padding:0;color:inherit}
.nq-gap::after{content:'';position:absolute;left:6px;top:4px;bottom:4px;width:2px;background:rgba(255,255,255,.12)}
.nq-gap.word{width:20px}
.nq-gap.cut::after{background:#ffb347;width:3px;left:5px;box-shadow:0 0 6px #ffb347}
.nq-gap.hint::after{animation:nqBlink .8s infinite;background:#5dff9a}
@keyframes nqBlink{50%{opacity:.15}}
.nq-lens{font-size:12.5px;opacity:.85;margin:2px 0 6px}
.nq-rows{display:flex;flex-direction:column;gap:5px;margin:6px 0}
.nq-row{display:grid;grid-template-columns:1fr auto auto;gap:6px;align-items:center;padding:5px 8px;border-radius:9px;background:rgba(255,179,71,.1);border:1px solid rgba(255,179,71,.35)}
.nq-row b{font-size:16px}
.nq-row select{font-size:15px;font-weight:800;border-radius:7px;padding:3px 6px;background:rgba(0,0,0,.25);color:inherit;border:1px solid rgba(255,255,255,.25)}
.nq-row select option{color:#111}
.nq-to{display:flex;gap:3px}
.nq-to button,.nq-opt,.nq-chip,.nq-slot{font:inherit;color:inherit;cursor:pointer}
.nq-to button{min-width:34px;border-radius:7px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.2);font-weight:900;padding:4px 6px}
.nq-to button.on{background:#3fa877;color:#08130d}
.nq-opts{display:flex;flex-direction:column;gap:5px;margin:6px 0}
.nq-opt{display:flex;justify-content:space-between;align-items:center;gap:8px;text-align:left;border-radius:10px;border:1px solid rgba(63,168,119,.5);background:rgba(63,168,119,.12);padding:8px 10px;font-weight:900;font-size:15px;min-height:42px}
.nq-opt.best{border-color:#5dff9a;background:rgba(93,255,154,.22);animation:nqPulse 1s infinite}
.nq-opt.broken{border-color:rgba(224,87,74,.7);background:rgba(224,87,74,.14)}
.nq-opt:disabled{opacity:.45;cursor:default;animation:none}
@keyframes nqPulse{50%{box-shadow:0 0 0 3px rgba(93,255,154,.35)}}
.nq-load{display:inline-flex;gap:2px;align-items:center;font-size:11px;font-weight:700;opacity:.9}
.nq-load i{display:inline-block;width:10px;height:12px;border-radius:2px;background:rgba(255,255,255,.15)}
.nq-load i.on{background:#ffc04a}.nq-load.full i.on{background:#e0574a}
.nq-tray,.nq-slots{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}
.nq-chip{border-radius:8px;border:1px solid rgba(255,179,71,.6);background:rgba(255,179,71,.2);font-weight:900;padding:6px 8px;font-size:15px}
.nq-chip small{opacity:.7;font-size:11px;margin-right:4px}
.nq-chip.sel{background:#ffb347;color:#1a0f04}
.nq-slot{min-width:64px;min-height:44px;border-radius:8px;border:2px dashed rgba(255,255,255,.35);background:rgba(0,0,0,.18);font-weight:900;font-size:15px;padding:4px 6px;display:flex;flex-direction:column;align-items:center;justify-content:center}
.nq-slot small{font-size:11px;opacity:.7}
.nq-slot.full{border-style:solid;border-color:#ffb347;background:rgba(255,179,71,.18)}
.nq-slot.miss{border-color:#e0574a}
.nq-hud{position:absolute;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:12px;background:rgba(6,16,10,.86);border:1px solid rgba(63,168,119,.7);color:#dff7e8;pointer-events:none;white-space:nowrap}
.nq-stars{font-size:26px;letter-spacing:4px;color:#ffd36a;margin:4px 0}
`;
let cssOn = false;
function ensureCss(): void {
  if (cssOn) return;
  const s = document.createElement('style');
  s.dataset.nq = '1';
  s.textContent = CSS;
  document.head.appendChild(s);
  cssOn = true;
}
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

type Phase = 'cut' | 'head' | 'send' | 'sort' | 'resend' | 'done';
type Dest = '나' | '다';

interface Piece {
  key: string;
  text: string;
  num: number | null;
  to: Dest;
  trip: Trip | null;
  /** 다시 보낸 복사본 */
  copy: Trip | null;
}

/** 시점: 그물 전체가 보이게(장면은 방 밖이라 fitView 를 쓰지 않는다) */
function questView(): { pos: [number, number, number]; target: [number, number, number] } {
  const o = ORIGIN;
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  if (asp < 0.7) return { pos: [o.x - 0.3, 13.5, o.z + 5.2], target: [o.x - 0.3, 0, o.z - 1.3] };
  if (asp < 1.3) return { pos: [o.x, 8.0, o.z + 6.0], target: [o.x, 0, o.z + 0.2] };
  // 넓은 화면은 오른쪽에 체험 창이 있으니 그물을 왼쪽으로(도착 칸이 창에 가리지 않게)
  return { pos: [o.x + 0.55, 7.5, o.z + 7.0], target: [o.x + 0.55, 0, o.z + 0.4] };
}

export class QuestExp implements Experience {
  private x: ExperienceCtx | null = null;
  /** 체험 중인가 */
  get active(): boolean {
    return this.x !== null;
  }
  private level: Level = 0;
  private phase: Phase = 'cut';
  private chars: string[] = [];
  private wordCuts: number[] = [];
  private cuts = new Set<number>();
  private pieces: Piece[] = [];
  private net = new PacketNet(0);
  private now = 0;
  /** 지금 고를 차례인 조각(길 고르기) */
  private pending: Trip | null = null;
  private pendingSend = false;
  private resolveChoice: ((link: string) => void) | null = null;
  private resolvePiece: ((p: Piece) => void) | null = null;
  private slots: (Piece | null)[] = [];
  private selected: Piece | null = null;
  private brokeDone = false;
  private resendCount = 0;
  private resendBrokenTries = 0;
  private resendLost = false;
  private run = 0;
  private demo = false;
  private comparing = false;
  private host: HTMLElement | null = null;
  private stepsEl: HTMLElement | null = null;
  private statusEl: HTMLElement | null = null;
  private hud: HTMLElement | null = null;
  private unpick: (() => void) | null = null;
  private levelSeg: { set(i: number): void } | null = null;
  private demoBtn: HTMLButtonElement | null = null;

  constructor(
    private c: Ctx,
    readonly scene: QuestScene
  ) {
    const lc = letterChars(Q.letter);
    this.chars = lc.chars;
    this.wordCuts = lc.wordCuts;
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    x.isolate(this.scene.group);
    this.scene.group.visible = true;
    x.focus(questView(), 1.2);
    x.setOrbitLimits(3, 16);
    const p = x.panel;
    p.title(Q.title, Q.line);
    this.levelSeg = p.choices([U.easy, U.normal], (i) => {
      this.level = i === 0 ? 0 : 1;
      this.restart();
    });
    const row = el('div');
    Object.assign(row.style, { display: 'flex', gap: '6px', flexWrap: 'wrap', margin: '4px 0' });
    this.demoBtn = el('button', 'mk-btn', U.demo);
    this.demoBtn.type = 'button';
    this.demoBtn.addEventListener('click', () => (this.demo ? this.restart() : this.startDemo()));
    const reset = el('button', 'mk-btn', U.reset);
    reset.type = 'button';
    reset.addEventListener('click', () => this.restart());
    row.append(this.demoBtn, reset);
    p.body.appendChild(row);
    this.stepsEl = el('div', 'nq-steps');
    p.body.appendChild(this.stepsEl);
    this.statusEl = el('div', 'mk-exp-text');
    this.statusEl.setAttribute('role', 'status');
    this.statusEl.setAttribute('aria-live', 'polite');
    Object.assign(this.statusEl.style, { borderRadius: '10px', padding: '8px 12px', margin: '6px 0', fontWeight: '700', lineHeight: '1.45' });
    p.body.appendChild(this.statusEl);
    this.host = el('div');
    p.body.appendChild(this.host);
    const tag = el('div');
    tag.style.margin = '4px 0';
    tag.append(noteEl('exp'), ' ', noteEl('simple'));
    p.body.appendChild(tag);
    sixCard(p.body, Q.six, { mode: 'tabs', start: 'use', color: NET_COLOR });
    p.text(Q.desc);
    p.text(Q.also, 'mk-exp-note');
    p.text(Q.more, 'mk-exp-note');
    this.hud = el('div', 'nq-hud');
    this.hud.style.top = window.innerWidth < 700 ? '124px' : '12px';
    this.hud.style.font = `800 14px ${FONT}`;
    x.layer.appendChild(this.hud);
    this.unpick = pickOn(this.c, this.scene.pickables, (hit) => {
      const id = hit.object.userData.link as string | undefined;
      if (id && this.resolveChoice && this.pending && !this.demo) this.choose(id);
    });
    this.restart();
  }

  update(dt: number): void {
    this.scene.update(dt);
  }

  exit(): void {
    this.run++;
    this.demo = false;
    this.resolveChoice = null;
    this.resolvePiece = null;
    this.scene.cancel();
    this.scene.stopStream();
    this.scene.clearPieces();
    this.unpick?.();
    this.unpick = null;
    this.hud?.remove();
    this.hud = null;
    this.scene.group.visible = false;
    this.x = null;
  }

  // ───────── 공통 ─────────

  private status(text: string, kind: 'ok' | 'bad' | 'info' = 'info'): void {
    const s = this.statusEl;
    if (!s) return;
    s.textContent = text;
    const col = kind === 'ok' ? OK_COLOR : kind === 'bad' ? BAD_COLOR : BRASS;
    s.style.background = `${css(col)}26`;
    s.style.borderLeft = `5px solid ${css(col)}`;
  }

  private stepIndex(): number {
    switch (this.phase) {
      case 'cut':
        return 0;
      case 'head':
        return 1;
      case 'send':
        return this.brokeDone ? 3 : 2;
      case 'sort':
        return 4;
      case 'resend':
        return 5;
      default:
        return 6;
    }
  }

  private paintSteps(): void {
    const s = this.stepsEl;
    if (!s) return;
    const cur = this.stepIndex();
    s.innerHTML = '';
    Q.steps.forEach((name, i) => {
      const sp = el('span', i === cur ? 'on' : i < cur ? 'done' : '', `${i + 1}. ${name}`);
      s.appendChild(sp);
    });
    if (this.hud) {
      const st = cur < 6 ? `${Q.stepOf(cur + 1)} · ${Q.steps[cur]}` : Q.doneHud;
      const tm = this.phase === 'send' || this.phase === 'resend' ? ` · ${Q.clock} ${Q.clockUnit(this.now)}` : '';
      this.hud.textContent = `${this.demo ? `${U.demo} · ` : ''}${st}${tm}`;
    }
  }

  private restart(): void {
    this.run++;
    this.demo = false;
    if (this.demoBtn) this.demoBtn.textContent = U.demo;
    this.comparing = false;
    this.scene.cancel();
    this.scene.stopStream();
    this.scene.clearPieces();
    this.net = new PacketNet(this.level);
    this.scene.resetLinks(null);
    this.scene.showWarn(null);
    for (const l of LINKS) this.scene.setLoad(l.id, this.net.bg(l.id, 0));
    this.scene.setStore(0);
    this.scene.setClock(0);
    this.now = 0;
    this.cuts.clear();
    this.pieces = [];
    this.slots = [];
    this.selected = null;
    this.pending = null;
    this.pendingSend = false;
    this.resolveChoice = null;
    this.resolvePiece = null;
    this.brokeDone = false;
    this.resendCount = 0;
    this.resendBrokenTries = 0;
    this.resendLost = false;
    this.phase = 'cut';
    this.status(this.level === 0 ? Q.easyNote : Q.normalNote);
    this.render();
  }

  private render(): void {
    const h = this.host;
    if (!h) return;
    h.innerHTML = '';
    this.paintSteps();
    if (this.phase === 'cut') this.renderCut(h);
    else if (this.phase === 'head') this.renderHead(h);
    else if (this.phase === 'send' || (this.phase === 'resend' && (this.pending || this.pendingSend))) this.renderSend(h);
    else if (this.phase === 'sort' || this.phase === 'resend') this.renderSort(h);
    else this.renderDone(h);
    // 좁은 화면: 창이 아래로 밀려 있어도 지금 조작할 칸이 보이게
    // (넓은 화면도 — 앞 단계 단추를 누르느라 창이 아래로 내려가 있으면 새 선택지가 머리 밑에 가려진다)
    if (this.phase !== 'cut') h.scrollIntoView({ block: 'nearest' });
  }

  private btn(parent: HTMLElement, label: string, on: () => void, primary = false): HTMLButtonElement {
    const b = el('button', primary ? 'mk-btn mk-btn-primary' : 'mk-btn', label);
    b.type = 'button';
    b.disabled = this.demo;
    b.addEventListener('click', on);
    parent.appendChild(b);
    return b;
  }

  // ───────── 1단계: 조각내기 ─────────

  private currentPieces(): string[] {
    return cutPieces(this.chars, [...this.cuts]);
  }

  private renderCut(h: HTMLElement): void {
    h.appendChild(el('p', 'mk-exp-text', this.level === 0 ? Q.cutHintEasy : Q.cutHint));
    const strip = el('div', 'nq-letter');
    const ps = this.currentPieces();
    // 글자마다 그 글자가 든 조각의 길이
    const lenOf: number[] = [];
    ps.forEach((t) => [...t].forEach(() => lenOf.push(t.length)));
    this.chars.forEach((ch, i) => {
      if (i > 0) {
        const g = el('button', 'nq-gap');
        g.type = 'button';
        g.setAttribute('aria-label', Q.gapLabel(i));
        if (this.wordCuts.includes(i)) g.classList.add('word');
        if (this.cuts.has(i)) g.classList.add('cut');
        else if (this.level === 0 && this.wordCuts.includes(i)) g.classList.add('hint');
        g.disabled = this.demo;
        g.addEventListener('click', () => {
          if (this.cuts.has(i)) this.cuts.delete(i);
          else this.cuts.add(i);
          this.render();
        });
        strip.appendChild(g);
      }
      strip.appendChild(el('span', `nq-ch${(lenOf[i] ?? 0) > PIECE_MAX ? ' long' : ''}`, ch));
    });
    h.appendChild(strip);
    h.appendChild(el('div', 'nq-lens', ps.map((t) => `「${t}」 ${Q.pieceLen(t.length)}`).join(' · ')));
    const row = el('div');
    Object.assign(row.style, { display: 'flex', gap: '6px', flexWrap: 'wrap' });
    h.appendChild(row);
    if (this.level === 0)
      this.btn(row, Q.cutAuto, () => {
        for (const w of this.wordCuts) this.cuts.add(w);
        this.render();
      });
    this.btn(row, Q.cutDone, () => void this.finishCut(), true);
  }

  private async finishCut(): Promise<void> {
    const ps = this.currentPieces();
    const bad = ps.find((t) => t.length > PIECE_MAX);
    if (bad) {
      this.status(Q.tooLong(bad.length), 'bad');
      // 조각이 길 입구에서 튕겨 나옴
      const run = this.run;
      const m = this.scene.piece('bad', null, bad);
      this.scene.placeAtNode(m, 'S');
      await this.scene.bounce(m);
      if (run === this.run) this.scene.removePiece('bad');
      return;
    }
    this.pieces = ps.map((t, i) => ({ key: `p${i}`, text: t, num: this.level === 0 ? i + 1 : null, to: '나', trip: null, copy: null }));
    this.status(Q.cutOk(ps.length), 'ok');
    this.phase = 'head';
    this.showPiecesAtSource();
    this.render();
  }

  private showPiecesAtSource(): void {
    this.scene.clearPieces();
    this.pieces.forEach((pc, i) => {
      const m = this.scene.piece(pc.key, pc.num, pc.text);
      m.position.set(-4.6, 0.12 + i * 0.075, -0.2);
    });
  }

  // ───────── 2단계: 번호 붙이기 ─────────

  private renderHead(h: HTMLElement): void {
    h.appendChild(el('p', 'mk-exp-text', this.level === 0 ? Q.numHintEasy : Q.numHint));
    const rows = el('div', 'nq-rows');
    const n = this.pieces.length;
    this.pieces.forEach((pc) => {
      const r = el('div', 'nq-row');
      r.appendChild(el('b', '', `「${pc.text}」`));
      const sel = el('select');
      sel.setAttribute('aria-label', Q.numLabel);
      sel.appendChild(new Option(`${Q.numLabel} —`, ''));
      for (let i = 1; i <= n; i++) sel.appendChild(new Option(String(i), String(i)));
      sel.value = pc.num === null ? '' : String(pc.num);
      sel.disabled = this.level === 0 || this.demo;
      sel.addEventListener('change', () => {
        pc.num = sel.value ? Number(sel.value) : null;
        this.relabel(pc);
      });
      r.appendChild(sel);
      const to = el('div', 'nq-to');
      to.setAttribute('aria-label', Q.toLabel);
      for (const d of Q.toChoices as Dest[]) {
        const b = el('button', pc.to === d ? 'on' : '', d);
        b.type = 'button';
        b.disabled = this.level === 0 || this.demo;
        b.addEventListener('click', () => {
          pc.to = d;
          this.render();
        });
        to.appendChild(b);
      }
      r.appendChild(to);
      rows.appendChild(r);
    });
    h.appendChild(rows);
    h.appendChild(el('div', 'nq-lens', `${Q.numLabel} · ${Q.toLabel}`));
    this.btn(h, Q.headDone, () => void this.finishHead(), true);
  }

  private relabel(pc: Piece): void {
    const old = this.scene.getPiece(pc.key);
    const pos = old?.position.clone();
    const m = this.scene.piece(pc.key, pc.num, pc.text);
    if (pos) m.position.copy(pos);
  }

  private async finishHead(): Promise<void> {
    const noNum = this.pieces.find((p) => p.num === null);
    if (noNum) {
      this.status(Q.noNum, 'bad');
      return;
    }
    const nums = this.pieces.map((p) => p.num!);
    if (new Set(nums).size !== nums.length) {
      this.status(Q.dupNum, 'bad');
      return;
    }
    const badTo = this.pieces.find((p) => p.to !== '나');
    if (badTo) {
      this.status(Q.badTo, 'bad');
      const m = this.scene.getPiece(badTo.key);
      if (m) {
        this.scene.placeAtNode(m, 'S');
        await this.scene.bounce(m);
        this.showPiecesAtSource();
      }
      return;
    }
    this.status(Q.headOk, 'ok');
    this.scene.setStore(this.pieces.length);
    this.phase = 'send';
    void this.runSend();
  }

  // ───────── 3·4단계: 길 고르기 · 끊긴 길 ─────────

  private pieceOf(tr: Trip): Piece | undefined {
    return this.pieces.find((p) => p.trip === tr || p.copy === tr);
  }

  /** 시간 τ 에 조각 tr 이 있는 자리 */
  private posAt(tr: Trip, tau: number): { x: number; z: number; y: number } | null {
    const NP = this.nodePos;
    if (tau < tr.depart) return null;
    for (const h of tr.hops) {
      if (h.enter <= tau && tau < h.exit) {
        const a = NP(h.from);
        const b = NP(h.to);
        const k = (tau - h.enter) / (h.exit - h.enter);
        const e = k * k * (3 - 2 * k);
        return { x: a[0] + (b[0] - a[0]) * e, z: a[1] + (b[1] - a[1]) * e, y: 0.3 + Math.sin(e * Math.PI) * 0.1 };
      }
    }
    // 노드에서 기다림
    let at: NodeId = 'S';
    for (const h of tr.hops) if (h.exit <= tau) at = h.to;
    const p = NP(at);
    return { x: p[0], z: p[1], y: 0.66 };
  }
  private nodePos = (n: NodeId): [number, number] => SCENE_NODE[n];

  /** 한 칸 흐르기: now → now+1 동안 모든 조각을 함께 움직인다 */
  private async tick(run: number): Promise<void> {
    const t0 = this.now;
    const movers = this.net.trips.filter((tr) => tr.depart <= t0 + 1);
    const breakNow = !this.net.broken && this.phase === 'send' && t0 <= BREAK_T && BREAK_T < t0 + 1 && this.net.trips.filter((t) => !t.resend).length >= 3;
    let lost: Trip[] = [];
    let brokenLink = '';
    if (breakNow) {
      const r = this.net.doBreak();
      lost = r.lost;
      brokenLink = r.link;
    }
    let struck = false;
    await this.scene.tween(TICK, (k) => {
      const tau = t0 + k;
      if (breakNow && !struck && tau >= BREAK_T) {
        struck = true;
        void this.scene.strike(brokenLink);
      }
      for (const tr of movers) {
        if (tr.state === 'dropped' || (tr.state === 'lost' && !lost.includes(tr))) continue;
        const pc = this.pieceOf(tr);
        if (!pc) continue;
        const m = this.scene.getPiece(tr.resend ? `${pc.key}c` : pc.key);
        if (!m) continue;
        if (tr.state === 'arrived' && tau >= tr.t) continue;
        if (tr.state === 'lost' && lost.includes(tr) && tau >= BREAK_T) {
          const q = this.posAt(tr, BREAK_T - 0.001);
          if (q) m.position.set(q.x, q.y + (tau - BREAK_T) * 0.6, q.z);
          m.visible = tau < BREAK_T + 0.45;
          continue;
        }
        const q = this.posAt(tr, tau);
        if (q) {
          m.visible = true;
          m.position.set(q.x, q.y, q.z);
        }
      }
    });
    if (run !== this.run) return;
    this.now = t0 + 1;
    this.scene.setClock(this.now);
    for (const l of LINKS) this.scene.setLoad(l.id, this.net.load(l.id, this.now));
    if (breakNow) {
      this.brokeDone = true;
      const nums = lost.map((t) => this.pieceOf(t)?.num).filter((v): v is number => v != null);
      this.status(nums.length ? `${Q.breakNow} ${nums.map((n) => Q.lost(n)).join(' ')}` : Q.breakNone, nums.length ? 'bad' : 'info');
      for (const tr of lost) {
        const pc = this.pieceOf(tr);
        if (pc) this.scene.getPiece(pc.key)!.visible = false;
      }
      this.paintSteps();
    }
    // 도착한 조각을 도착 칸으로
    const arrived = this.net.arrivedTrips().filter((tr) => !tr.resend);
    arrived.forEach((tr, i) => {
      if (tr.t <= this.now) {
        const pc = this.pieceOf(tr);
        const m = pc && this.scene.getPiece(pc.key);
        if (m) this.scene.toTray(m, i);
      }
    });
    for (const tr of this.net.trips)
      if (tr.state === 'arrived' && tr.t === this.now) {
        const pc = this.pieceOf(tr);
        if (pc && !breakNow) this.status(Q.arrived(pc.num!, tr.t), 'ok');
      }
  }

  /** 보내기 단계 전체(쉬움·보통·시범 같은 흐름) */
  private async runSend(): Promise<void> {
    const run = this.run;
    this.now = 0;
    this.scene.setClock(0);
    if (this.level === 0) this.scene.showWarn(EASY_BREAK);
    const order = () => this.pieces.filter((p) => !p.trip).sort((a, b) => a.num! - b.num!);
    let guard = 0;
    while (run === this.run && guard++ < 60) {
      // 이 칸에 내보낼 조각(한 칸에 하나)
      if (order().length) {
        const pc = await this.askPiece(run);
        if (run !== this.run || !pc) return;
        pc.trip = this.net.newTrip(pc.num!, false, this.now);
        await this.decide(pc.trip, run);
        if (run !== this.run) return;
      }
      // 이 칸에 라우터에 닿은 조각들
      for (const tr of this.net.trips.filter((t) => t.state === 'moving' && t.t === this.now && !t.resend).sort((a, b) => a.num - b.num)) {
        await this.decide(tr, run);
        if (run !== this.run) return;
      }
      const busy = this.net.trips.some((t) => t.state === 'moving' && !t.resend) || order().length > 0;
      if (!busy && !this.anyInFlight()) break;
      await this.tick(run);
      if (run !== this.run) return;
    }
    if (run !== this.run) return;
    this.pending = null;
    this.scene.resetLinks(this.net.broken);
    // 5단계로
    this.phase = 'sort';
    this.slots = this.pieces.map(() => null);
    const arrived = this.net.arrivedTrips().map((t) => t.num);
    const inOrder = arrived.every((n, i) => i === 0 || n > arrived[i - 1]!);
    this.status(inOrder ? Q.sortHint : `${Q.sortMixed} ${Q.sortHint}`, 'info');
    this.render();
    if (this.demo) void this.demoSort(run);
    else if (!this.trayPieces().length) this.checkSort();
  }

  private anyInFlight(): boolean {
    return this.net.trips.some((t) => t.state === 'arrived' && t.t > this.now);
  }

  /** 다음에 보낼 조각 고르기(쉬움·시범은 번호 차례로 저절로) */
  private askPiece(run: number): Promise<Piece | null> {
    const left = this.pieces.filter((p) => !p.trip).sort((a, b) => a.num! - b.num!);
    if (this.level === 0 || this.demo) return Promise.resolve(left[0] ?? null);
    this.pendingSend = true;
    this.pending = null;
    this.render();
    return new Promise((res) => {
      this.resolvePiece = (p) => {
        this.pendingSend = false;
        this.resolvePiece = null;
        res(run === this.run ? p : null);
      };
    });
  }

  /** 조각 tr 의 다음 길을 고르게 하고 한 걸음 보낸다(끊긴 길·기다림은 다음 칸으로 미뤄짐) */
  private async decide(tr: Trip, run: number): Promise<void> {
    while (run === this.run && tr.state === 'moving' && tr.t === this.now) {
      this.pending = tr;
      const pc = this.pieceOf(tr)!;
      const m = this.scene.getPiece(tr.resend ? `${pc.key}c` : pc.key);
      if (m) {
        const [x, z] = SCENE_NODE[tr.at];
        m.visible = true;
        m.position.set(x, 0.66, z);
      }
      for (const l of LINKS) this.scene.setLoad(l.id, this.net.load(l.id, this.now, tr));
      this.paintChoices(tr);
      this.render();
      const link = await new Promise<string>((res) => (this.resolveChoice = res));
      this.resolveChoice = null;
      if (run !== this.run) return;
      const r = this.net.step(tr, link);
      this.scene.resetLinks(this.net.broken);
      if (r.kind === 'broken') {
        this.status(Q.broken, 'bad');
        if (tr.resend) this.resendBrokenTries++;
        if (m) await this.scene.bounce(m);
        return;
      }
      if (r.kind === 'dropped') {
        this.status(Q.tooFar, 'bad');
        if (tr.resend) this.resendLost = true;
        if (m) await this.scene.vanish(m, link, tr.at);
        return;
      }
      if (r.kind === 'wait') this.status(Q.full, 'info');
      else if (this.brokeDone && this.phase === 'send') this.status(Q.detour, 'info');
      return;
    }
  }

  /**
   * 가장 빠른 길(쉬움 깜박임·시범). 쉬움에서는 끊기기 전까지 미리 번개로 알려 준 길(EASY_BREAK)을 빼고 셈한다 —
   * 깜박이는 길이 곧 끊길 길이면 안 된다(총지휘 판정).
   */
  private bestFor(tr: Trip): string | null {
    if (this.level !== 0 && !this.demo) return null;
    const avoid = this.level === 0 && !this.net.broken && this.phase === 'send' ? EASY_BREAK : undefined;
    return this.net.best(tr, avoid) ?? this.net.best(tr);
  }

  private paintChoices(tr: Trip): void {
    const opts = this.net.options(tr);
    for (const o of opts) if (!o.broken) this.scene.paintLink(o.link.id, 'choice');
    this.scene.setBlink(this.level === 0 ? this.bestFor(tr) : null);
  }

  private choose(link: string): void {
    const tr = this.pending;
    if (!tr || !this.resolveChoice) return;
    if (!this.net.options(tr).some((o) => o.link.id === link)) return;
    this.lockOpts();
    this.resolveChoice(link);
  }

  /** 고른 뒤 조각이 움직이는 동안 지난 선택지를 눌리지 않게(다음 선택지가 그려질 때까지) */
  private lockOpts(): void {
    this.host?.querySelectorAll<HTMLButtonElement>('.nq-opt').forEach((b) => (b.disabled = true));
  }

  private renderSend(h: HTMLElement): void {
    if (this.pendingSend) {
      h.appendChild(el('p', 'mk-exp-text', Q.sendHint(this.pieces.filter((p) => !p.trip).length ? Math.min(...this.pieces.filter((p) => !p.trip).map((p) => p.num!)) : 0)));
      const opts = el('div', 'nq-opts');
      for (const pc of this.pieces.filter((p) => !p.trip).sort((a, b) => a.num! - b.num!)) {
        const b = el('button', 'nq-opt');
        b.type = 'button';
        b.append(el('span', '', Q.pieceName(pc.num!, pc.text)), el('span', '', '→'));
        b.addEventListener('click', () => {
          if (!this.resolvePiece) return;
          this.lockOpts();
          this.resolvePiece(pc);
        });
        opts.appendChild(b);
      }
      h.appendChild(opts);
      return;
    }
    const tr = this.pending;
    if (!tr) return;
    const pc = this.pieceOf(tr)!;
    h.appendChild(el('p', 'mk-exp-text', `${Q.sendHint(pc.num!)} ${Q.at(nodeName(tr.at))} · ${Q.clock} ${Q.clockUnit(this.now)}`));
    if (this.level === 0 && !this.brokeDone && this.phase === 'send') h.appendChild(el('p', 'mk-exp-note', Q.breakWarn));
    const best = this.bestFor(tr);
    const box = el('div', 'nq-opts');
    for (const o of this.net.options(tr)) {
      const b = el('button', `nq-opt${o.broken ? ' broken' : ''}${o.link.id === best && this.level === 0 ? ' best' : ''}`);
      b.type = 'button';
      b.disabled = this.demo;
      b.append(el('span', '', Q.goBtn(nodeName(o.to))));
      const ld = el('span', `nq-load${o.full ? ' full' : ''}`);
      if (o.broken) ld.textContent = '⚡';
      else {
        ld.append(`${Q.busy} `);
        for (let i = 0; i < 2; i++) ld.appendChild(el('i', i < o.load ? 'on' : ''));
        ld.append(` ${Q.linkLen(o.link.len)}`);
      }
      b.appendChild(ld);
      b.addEventListener('click', () => this.choose(o.link.id));
      box.appendChild(b);
    }
    h.appendChild(box);
    h.appendChild(el('p', 'mk-exp-note', U.tapHint));
  }

  // ───────── 5단계: 순서 맞추기 · 6단계: 다시 받기 ─────────

  private trayPieces(): Piece[] {
    const arrived = this.net.arrivedTrips();
    const out: Piece[] = [];
    for (const tr of arrived) {
      const pc = this.pieceOf(tr);
      if (pc && !out.includes(pc) && !this.slots.includes(pc)) out.push(pc);
    }
    return out;
  }
  private missing(): Piece[] {
    return this.pieces.filter((p) => p.trip?.state !== 'arrived' && p.copy?.state !== 'arrived').sort((a, b) => a.num! - b.num!);
  }

  private renderSort(h: HTMLElement): void {
    const tray = this.trayPieces();
    if (tray.length) {
      h.appendChild(el('p', 'mk-exp-text', Q.sortHint));
      const tw = el('div', 'nq-tray');
      for (const pc of tray) {
        const b = el('button', `nq-chip${this.selected === pc ? ' sel' : ''}`);
        b.type = 'button';
        b.disabled = this.demo;
        const tr = pc.copy?.state === 'arrived' ? pc.copy : pc.trip!;
        b.append(el('small', '', Q.clockUnit(tr.t)), Q.pieceName(pc.num!, pc.text));
        b.addEventListener('click', () => {
          this.selected = this.selected === pc ? null : pc;
          this.render();
        });
        tw.appendChild(b);
      }
      h.appendChild(tw);
    }
    const sw = el('div', 'nq-slots');
    const miss = this.missing();
    this.slots.forEach((pc, i) => {
      const isMiss = miss.some((m) => m.num === i + 1);
      const b = el('button', `nq-slot${pc ? ' full' : ''}${!pc && isMiss && this.phase === 'resend' ? ' miss' : ''}`);
      b.type = 'button';
      b.disabled = this.demo;
      b.append(el('small', '', `${i + 1}`), pc ? pc.text : Q.slotEmpty);
      b.addEventListener('click', () => this.clickSlot(i));
      sw.appendChild(b);
    });
    h.appendChild(sw);
    if (this.phase === 'resend') {
      h.appendChild(el('p', 'mk-exp-text', Q.resendHint));
      const row = el('div');
      Object.assign(row.style, { display: 'flex', gap: '6px', flexWrap: 'wrap' });
      if (miss.length) this.btn(row, Q.resendBtn, () => void this.resend(miss[0]!), true);
      this.btn(row, Q.doneBtn, () => this.complete(), !miss.length);
      h.appendChild(row);
    }
  }

  private clickSlot(i: number): void {
    const cur = this.slots[i];
    if (cur) {
      this.slots[i] = null;
      this.render();
      return;
    }
    if (!this.selected) return;
    this.slots[i] = this.selected;
    this.selected = null;
    this.checkSort();
  }

  /** 도착한 조각을 모두 놓았으면 순서를 본다 */
  private checkSort(): void {
    const tray = this.trayPieces();
    if (tray.length) {
      this.render();
      return;
    }
    const wrong = this.slots.some((pc, i) => pc && pc.num !== i + 1);
    if (wrong) {
      const read = this.slots.filter((p): p is Piece => !!p).map((p) => p.text).join(' ');
      this.status(Q.wrongOrder(read), 'bad');
      this.render();
      return;
    }
    const miss = this.missing();
    if (miss.length) {
      this.phase = 'resend';
      this.status(Q.resendHint, 'info');
      this.render();
      if (this.demo) void this.demoResend(this.run);
      return;
    }
    this.complete();
  }

  private async resend(pc: Piece): Promise<void> {
    const run = this.run;
    this.resendCount++;
    this.scene.setStore(this.pieces.length, pc.num!);
    this.status(Q.missing(pc.num!), 'info');
    await this.scene.message(pc.num!);
    if (run !== this.run) return;
    this.scene.setStore(this.pieces.length);
    this.now = Math.max(this.now, this.net.lastArrival());
    pc.copy = this.net.newTrip(pc.num!, true, this.now);
    const m = this.scene.piece(`${pc.key}c`, pc.num, pc.text);
    this.scene.placeAtNode(m, 'S');
    let guard = 0;
    while (run === this.run && pc.copy.state === 'moving' && guard++ < 30) {
      if (pc.copy.t === this.now) await this.decide(pc.copy, run);
      if (run !== this.run) return;
      if (pc.copy.state !== 'moving' && pc.copy.state !== 'arrived') break;
      await this.tick(run);
    }
    if (run !== this.run) return;
    while (pc.copy.state === 'arrived' && pc.copy.t > this.now) await this.tick(run);
    if (run !== this.run) return;
    this.pending = null;
    this.scene.resetLinks(this.net.broken);
    if (pc.copy.state === 'arrived') {
      this.slots[pc.num! - 1] = pc;
      // 도착 칸의 다음 빈자리(먼저 닿은 조각들 뒤) — 번호 자리에 놓으면 먼저 놓인 조각과 겹친다
      this.scene.toTray(m, Math.max(0, this.net.arrivedTrips().indexOf(pc.copy)));
      this.status(Q.arrived(pc.num!, pc.copy.t), 'ok');
    } else {
      this.status(this.resendLost ? Q.resendLost : Q.tooFar, 'bad');
      pc.copy = null;
    }
    this.render();
    if (this.demo) void this.demoResend(run);
  }

  private complete(): void {
    const miss = this.missing();
    const empty = this.slots.findIndex((p) => !p);
    if (miss.length || empty >= 0) {
      this.status(Q.notDone(miss[0]?.num ?? empty + 1), 'bad');
      return;
    }
    this.phase = 'done';
    // 쉬움에서 번개 표시를 보고 피해 가면 잃은 조각이 없다 — 6단계(다시 받기)는 보통·시범에서 해 본다고 알려 준다
    const noLoss = this.level === 0 && this.resendCount === 0 && !this.demo;
    this.status(noLoss ? `${Q.success} ${Q.easyNoLoss}` : Q.success, 'ok');
    this.render();
    if (this.demo) {
      this.demo = false;
      if (this.demoBtn) this.demoBtn.textContent = U.demo;
      this.status(`${Q.success} ${U.demoEnd}`, 'ok');
      this.render();
    }
  }

  private stars(): number {
    let s = 1;
    if (!this.resendLost && this.resendBrokenTries === 0 && this.resendCount <= this.pieces.filter((p) => p.trip?.state !== 'arrived').length) s++;
    if (this.net.lastArrival() <= this.pieces.length + STAR_SLACK) s++;
    return s;
  }

  private renderDone(h: HTMLElement): void {
    h.appendChild(el('p', 'mk-exp-text', this.pieces.map((p) => p.text).join(' ')));
    if (this.level === 1) {
      h.appendChild(el('div', 'nq-stars', Q.stars(this.stars())));
      const ul = el('ul', 'mk-exp-note');
      [...Q.starRules, Q.starTime(this.pieces.length + STAR_SLACK)].forEach((r) => ul.appendChild(el('li', '', r)));
      h.appendChild(ul);
      h.appendChild(el('p', 'mk-exp-note', `${Q.clock}: ${Q.clockUnit(this.net.lastArrival())}`));
    }
    this.btn(h, this.comparing ? Q.compareBack : Q.compareBtn, () => void this.toggleCompare(), true);
    if (this.comparing) {
      h.appendChild(el('p', 'mk-exp-text', Q.compareRun));
    }
  }

  // ───────── 견줌: 전화처럼 길 하나를 통째로 ─────────

  private async toggleCompare(): Promise<void> {
    const run = ++this.run;
    if (this.comparing) {
      this.comparing = false;
      this.scene.stopStream();
      this.scene.resetLinks(this.net.broken);
      for (const pc of this.pieces) {
        const m = this.scene.getPiece(pc.key) ?? this.scene.getPiece(`${pc.key}c`);
        if (m) m.visible = true;
      }
      this.status(Q.success, 'ok');
      this.render();
      return;
    }
    this.comparing = true;
    for (const pc of this.pieces) {
      for (const k of [pc.key, `${pc.key}c`]) {
        const m = this.scene.getPiece(k);
        if (m) m.visible = false;
      }
    }
    const path = ['S-R2', 'R2-R4', 'R4-D'];
    this.scene.startStream(path);
    this.status(Q.compareRun, 'info');
    this.render();
    await this.scene.wait(3.2);
    if (run !== this.run) return;
    await this.scene.strike('R2-R4');
    if (run !== this.run) return;
    this.scene.cutStream(1);
    this.status(`${Q.compareStop} ${Q.compareWhy}`, 'bad');
  }

  // ───────── 시범 보기 ─────────

  private say(i: number): void {
    this.status(`${U.demo}: ${Q.demoSay[i]}`, 'info');
  }

  private async startDemo(): Promise<void> {
    this.level = 1;
    this.levelSeg?.set(1);
    this.restart();
    this.demo = true;
    if (this.demoBtn) this.demoBtn.textContent = U.demoStop;
    const run = this.run;
    const S = this.scene;
    this.render();
    this.say(0);
    for (const w of this.wordCuts) {
      await S.wait(0.35);
      if (run !== this.run) return;
      this.cuts.add(w);
      this.render();
    }
    await S.wait(0.8);
    if (run !== this.run) return;
    this.pieces = this.currentPieces().map((t, i) => ({ key: `p${i}`, text: t, num: i + 1, to: '나', trip: null, copy: null }));
    this.phase = 'head';
    this.showPiecesAtSource();
    this.say(1);
    this.render();
    await S.wait(1.6);
    if (run !== this.run) return;
    this.scene.setStore(this.pieces.length);
    this.phase = 'send';
    this.say(2);
    void this.runSend();
    // 시범의 길 고르기: 가장 빠른 길을 차례로 누른다
    void this.demoChooser(run);
  }

  private async demoChooser(run: number): Promise<void> {
    let said = false;
    while (run === this.run && this.demo) {
      await this.scene.wait(0.55);
      if (run !== this.run || !this.demo) return;
      if (this.resolveChoice && this.pending) {
        if (this.brokeDone && !said) {
          said = true;
          // 번개 글(사라진 조각 번호)을 먼저 읽게 한 뒤 이어 말한다
          await this.scene.wait(2.2);
          if (run !== this.run) return;
          this.say(3);
          await this.scene.wait(1.6);
          if (run !== this.run) return;
        }
        const best = this.net.best(this.pending) ?? this.net.options(this.pending).find((o) => !o.broken)?.link.id;
        if (best) this.resolveChoice(best);
      }
      if (this.phase === 'done') return;
    }
  }

  private async demoSort(run: number): Promise<void> {
    // 도착 순서가 뒤섞인 까닭(sortMixed)을 먼저 읽을 틈을 두고, 그 글을 지우지 않고 이어 말한다
    const arrived = this.net.arrivedTrips().map((t) => t.num);
    const mixed = !arrived.every((n, i) => i === 0 || n > arrived[i - 1]!);
    this.status(`${U.demo}: ${mixed ? `${Q.sortMixed} ` : ''}${Q.demoSay[4]}`, 'info');
    await this.scene.wait(2.6);
    if (run !== this.run) return;
    for (const pc of this.trayPieces()) {
      await this.scene.wait(0.7);
      if (run !== this.run) return;
      this.slots[pc.num! - 1] = pc;
      this.render();
    }
    await this.scene.wait(0.5);
    if (run !== this.run) return;
    this.checkSort();
  }

  private async demoResend(run: number): Promise<void> {
    const miss = this.missing();
    await this.scene.wait(1.0);
    if (run !== this.run) return;
    if (!miss.length) {
      this.complete();
      return;
    }
    this.say(5);
    await this.scene.wait(1.2);
    if (run !== this.run) return;
    await this.resend(miss[0]!);
  }
}
