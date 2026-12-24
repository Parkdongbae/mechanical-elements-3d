// ★ 전신국 체험(telegraph-office) — 방의 북쪽 벽 앞 부스(겉모습) + 전용 장면 체험.
// 방 1 보내기(누른 시간 → 점·줄, 판정·실패 까닭), 방 2 받아 적기(딸깍 소리·불빛 → 글자판), 방 3 중계기 놓기(선 그림),
// 마지막 친구 이름 보내기. 쉬움(부호표·박자 막대) / 보통, 시범, 기회 수. 소리는 공용 audio.ts(소리 끔을 따른다).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import type { Ctx } from '../common';
import { canvasTex, TG_COLOR, TG_CREAM, CURRENT } from '../common';
import { OFFICE, OFFICE_WORDS, MORSE, fill } from '../data';
import { buildOfficeScene, ORIGIN, DESK_Y, type OfficeScene } from './scene';
import { timeline, readPresses, judgeSend, runRelay, RELAY_SPANS, RELAY_MIN, RELAY_START, codeOf, type Press, type Seg } from '../b/sim';
import { ensureCss, el, letterPad, codeTable, drawBar, resultLine, clickDown, clickUp, pretty } from '../b/ui';
import { noteEl } from '../../../../shared/note';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';

const O = OFFICE;
type Room = 0 | 1 | 2 | 3;

/** 부스 겉모습 + 전시대. pos = 부스 앞 가운데(벽 쪽 z) */
export function buildOfficeBooth(c: Ctx, pos: [number, number]): { update(dt: number): void; dispose(): void } {
  const [bx, bz] = pos;
  // 부스: 벽에 붙은 나무 전신국 앞면(문틀·창·간판), 깊이 2.8 m
  const W = 5.6;
  const Dp = 2.6;
  const Hh = 3.2;
  const front = bz + Dp / 2;
  const facade = new THREE.Group();
  const wall = (w: number, h: number, x: number, y: number, z: number, d = 0.12): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), c.M.woodDark);
    m.position.set(x, y, z);
    facade.add(m);
  };
  // 앞 벽: 왼쪽부터 벽 0.6 · 문 1.2 · 벽 0.4 · 창 2.8 · 벽 0.6
  const L = bx - W / 2;
  wall(0.6, Hh, L + 0.3, Hh / 2, front);
  wall(1.2, Hh - 2.3, L + 1.2, 2.3 + (Hh - 2.3) / 2, front); // 문 위
  wall(0.4, Hh, L + 2.0, Hh / 2, front);
  wall(2.8, 0.9, L + 3.6, 0.45, front); // 창 아래
  wall(2.8, 0.7, L + 3.6, Hh - 0.35, front); // 창 위
  wall(0.6, Hh, L + 5.3, Hh / 2, front);
  // 옆 벽
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, Hh, Dp), c.M.woodDark);
    m.position.set(bx + (s * W) / 2, Hh / 2, bz);
    facade.add(m);
  }
  // 지붕 처마 + 지붕 위 작은 전신 기둥(선이 부스로 들어옴)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.12, Dp + 0.5), c.M.wood);
  roof.position.set(bx, Hh + 0.06, bz + 0.2);
  facade.add(roof);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 8), c.M.woodDark);
  mast.position.set(bx + 2.2, Hh + 0.8, bz - 0.6);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.07), c.M.woodDark);
  arm.position.set(bx + 2.2, Hh + 1.4, bz - 0.6);
  facade.add(mast, arm);
  // 창 안(따뜻한 불빛) + 창살
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.8, Hh - 1.6), new THREE.MeshStandardMaterial({ color: 0x3a2814, emissive: 0xffc070, emissiveIntensity: c.bright ? 0.35 : 0.9, roughness: 0.6 }));
  glow.position.set(L + 3.6, 0.9 + (Hh - 1.6) / 2, front - 0.07);
  facade.add(glow);
  for (let i = 1; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, Hh - 1.6, 0.05), c.M.wood);
    bar.position.set(L + 2.2 + (i * 2.8) / 4, 0.9 + (Hh - 1.6) / 2, front);
    facade.add(bar);
  }
  // 문(열린 문틀, 안쪽은 어둠)
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.3), new THREE.MeshStandardMaterial({ color: 0x1a120a, roughness: 1 }));
  door.position.set(L + 1.2, 1.15, front - 0.07);
  facade.add(door);
  // 간판
  const signTex = canvasTex(1024, 200, (g) => {
    g.fillStyle = '#2a1d10';
    roundRect(g, 0, 0, 1024, 200, 24);
    g.fill();
    g.strokeStyle = css(TG_COLOR);
    g.lineWidth = 8;
    roundRect(g, 10, 10, 1004, 180, 18);
    g.stroke();
    g.fillStyle = css(TG_CREAM);
    g.font = `900 72px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(O.boothTag, 512, 104);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.66), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: c.bright ? 0.5 : 0.9 }));
  sign.position.set(L + 3.6, Hh - 0.35, front + 0.07);
  facade.add(sign);
  facade.traverse((o) => o.updateMatrix());
  c.statics.add(facade);
  c.kit.collider.addBox(bx, bz, W / 2 + 0.1, Dp / 2 + 0.1);

  const scene = buildOfficeScene(c);
  c.kit.root.add(scene.group);
  const exp = new OfficeExp(scene);
  c.kit.station({ id: O.id, title: O.title, pos: [bx - W / 2 + 1.2, front + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.6, verb: O.verb, experience: exp });
  return {
    update(dt: number): void {
      if (scene.group.visible) scene.update(dt);
    },
    dispose(): void {
      exp.exit();
    }
  };
}

/** 받는 쪽 소리·불빛 재생기 */
class Player {
  segs: Seg[] = [];
  t = -1;
  unit = 0.3;
  private on = false;
  constructor(private s: OfficeScene, private light: () => boolean, private tape: () => boolean) {}
  start(text: string, unit: number): void {
    this.segs = timeline(text);
    this.unit = unit;
    this.t = 0;
    if (this.tape()) this.s.rec.clear();
  }
  get busy(): boolean {
    return this.t >= 0;
  }
  stop(): void {
    this.t = -1;
    this.set(false);
  }
  /** 지금까지 흐른 단위(재생 중이 아니면 −1) */
  get u(): number {
    return this.t < 0 ? -1 : this.t / this.unit;
  }
  update(dt: number): void {
    if (this.t < 0) return;
    this.t += dt;
    const u = this.t / this.unit;
    let acc = 0;
    let on = false;
    let end = true;
    for (const sg of this.segs) {
      if (u < acc + sg.u) {
        on = sg.on;
        end = false;
        break;
      }
      acc += sg.u;
    }
    if (end && u > acc + 2) {
      this.stop();
      return;
    }
    this.set(on);
  }
  private set(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    if (on) clickDown();
    else clickUp();
    this.s.sounder.set(on);
    this.s.flash.emissiveIntensity = on && this.light() ? 4 : 0.05;
    if (this.tape()) this.s.rec.setCurrent(on);
  }
}

class OfficeExp implements Experience {
  private x: ExperienceCtx | null = null;
  private host: HTMLElement | null = null;
  private hud: HTMLElement | null = null;
  private hudBar: HTMLCanvasElement | null = null;
  private hudGuide: HTMLCanvasElement | null = null;
  private hudText: HTMLElement | null = null;
  private easy = true;
  private room: Room = 0;
  private now = 0;
  // 보내기 상태
  private presses: Press[] = [];
  private downAt = -1;
  private lastUp = -1;
  private target = '';
  private taskI = 0;
  private tries = 10;
  private res: ReturnType<typeof resultLine> | null = null;
  private triesEl: HTMLElement | null = null;
  private table: ReturnType<typeof codeTable> | null = null;
  private keyBtn: HTMLButtonElement | null = null;
  private bad = -1;
  private demo: { segs: Seg[]; t: number; on: boolean } | null = null;
  private judged = false;
  // 받기 상태
  private player: Player;
  private lightOn = true;
  private typed = '';
  private typedEl: HTMLElement | null = null;
  private again = 3;
  // 중계기
  private relays = new Set<number>();
  private relayCv: HTMLCanvasElement | null = null;
  private relayShown = false;
  private relayResult: ReturnType<typeof runRelay> | null = null;
  private recOn = 0;
  // 이름
  private nameMode = false;
  constructor(private s: OfficeScene) {
    this.player = new Player(
      s,
      () => this.lightOn,
      () => this.easy
    );
  }
  get unit(): number {
    return this.easy ? 0.4 : 0.25;
  }
  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const o = ORIGIN;
    // 방 밖 장면이라 fitView(방 안으로 자름)를 쓰지 않는다. 좁은 화면은 조금 뒤로
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.6 : 1.25;
    const tgt: [number, number, number] = [o.x + 0.05, DESK_Y + 0.05, o.z - 0.45];
    x.focus({ pos: [tgt[0] - 0.1 * k, tgt[1] + 0.85 * k, tgt[2] + 1.65 * k], target: tgt }, 1.2);
    x.setOrbitLimits(0.6, 2.4);
    const p = x.panel;
    p.title(O.title, O.line);
    p.choices(O.levels, (i) => {
      this.easy = i === 0;
      this.render();
    });
    p.choices(O.rooms, (i) => {
      this.room = i as Room;
      this.render();
    });
    this.host = el('div');
    p.body.appendChild(this.host);
    p.text(O.how);
    p.text(O.desc);
    p.body.appendChild(noteEl('exp'));
    p.text(O.model, 'mk-exp-note');
    p.text(O.more, 'mk-exp-note');
    // 화면 위 종이 띠(HUD)
    this.hud = el('div');
    Object.assign(this.hud.style, { position: 'absolute', left: '50%', top: window.innerWidth < 700 ? '70px' : '12px', transform: 'translateX(-50%)', width: 'min(640px, 92vw)', padding: '8px 10px', borderRadius: '12px', background: 'rgba(26,18,10,.86)', border: '1px solid rgba(201,162,74,.6)', color: '#f3e6c4', pointerEvents: 'none', font: `700 14px ${FONT}` });
    this.hudGuide = el('canvas', 'tg-bar');
    this.hudGuide.style.height = '34px';
    this.hudBar = el('canvas', 'tg-bar');
    this.hudText = el('div');
    this.hudText.style.marginTop = '4px';
    this.hud.append(this.hudGuide, this.hudBar, this.hudText);
    x.layer.appendChild(this.hud);
    window.addEventListener('keydown', this.onKey, true);
    window.addEventListener('keyup', this.onKey, true);
    this.room = 0;
    this.easy = true;
    this.render();
  }
  exit(): void {
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('keyup', this.onKey, true);
    this.player.stop();
    this.release(false);
    this.s.group.visible = false;
    this.s.rec.clear();
    this.hud?.remove();
    this.hud = this.hudBar = this.hudGuide = this.hudText = null;
    this.x = null;
    this.host = null;
    this.res = null;
    this.demo = null;
  }

  private onKey = (e: KeyboardEvent): void => {
    if (e.code !== 'Space' || !this.x) return;
    const tgt = e.target as HTMLElement | null;
    if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA')) return;
    if (this.room !== 0 && !(this.room === 3 && this.nameMode)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    if (e.type === 'keydown') this.pressDown();
    else this.release(true);
  };

  // ───── 화면 짓기 ─────

  private render(): void {
    const h = this.host;
    if (!h) return;
    h.innerHTML = '';
    this.player.stop();
    this.demo = null;
    this.presses = [];
    this.downAt = -1;
    this.bad = -1;
    this.judged = false;
    this.nameMode = false;
    this.table = null;
    this.keyBtn = null;
    this.s.rec.clear();
    if (this.hud) this.hud.style.display = this.room === 2 ? 'none' : '';
    h.appendChild(el('p', 'mk-exp-note', this.easy ? O.easyNote : O.normalNote));
    if (this.room === 0) this.renderSend(O.send.title, this.easy ? OFFICE_WORDS.sendEasy : OFFICE_WORDS.sendNormal);
    else if (this.room === 1) this.renderRecv();
    else if (this.room === 2) this.renderRelay();
    else this.renderName();
    this.drawHud();
  }

  private triesLine(h: HTMLElement): void {
    this.triesEl = el('p', '', fill(O.tries, { n: this.tries }));
    h.appendChild(this.triesEl);
  }

  private keyButton(h: HTMLElement): void {
    const b = el('button', 'tg-key');
    b.type = 'button';
    b.append(document.createTextNode(O.send.keyBtn), el('small', '', O.send.keyHint));
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      this.pressDown();
    });
    const up = (): void => this.release(true);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
    h.appendChild(b);
    this.keyBtn = b;
  }

  private renderSend(title: string, list: string[]): void {
    const h = this.host!;
    this.tries = 10;
    this.taskI = Math.min(this.taskI, list.length - 1);
    this.target = list[this.taskI] ?? list[0]!;
    h.appendChild(el('h4', '', title));
    h.appendChild(el('p', '', O.send.how));
    h.appendChild(el('p', '', fill(O.unitIs, { s: this.unit })));
    h.appendChild(noteEl('exp'));
    const task = el('div', 'tg-word', `${O.task}: ${this.target}`);
    h.appendChild(task);
    if (this.easy) {
      const hint = el('p', '', [...this.target].map((ch) => (ch === ' ' ? ' / ' : `${ch} ${pretty(codeOf(ch))}`)).join('   '));
      hint.style.fontFamily = 'ui-monospace, Consolas, monospace';
      h.appendChild(hint);
    }
    this.keyButton(h);
    const row = el('div', 'tg-row');
    const fin = el('button', 'mk-btn mk-btn-primary', O.send.finish);
    fin.type = 'button';
    fin.addEventListener('click', () => this.judge());
    const clr = el('button', 'mk-btn', O.send.clear);
    clr.type = 'button';
    clr.addEventListener('click', () => {
      this.presses = [];
      this.bad = -1;
      this.judged = false;
      this.s.rec.clear();
      this.res?.set('', '');
      this.drawHud();
    });
    const dm = el('button', 'mk-btn', O.demo);
    dm.type = 'button';
    dm.addEventListener('click', () => this.startDemo());
    row.append(fin, clr, dm);
    if (!this.nameMode) {
      const nx = el('button', 'mk-btn', O.next);
      nx.type = 'button';
      nx.addEventListener('click', () => {
        this.taskI = (this.taskI + 1) % list.length;
        this.render();
      });
      row.appendChild(nx);
    }
    h.appendChild(row);
    this.res = resultLine(h);
    this.triesLine(h);
    this.tableBlock(h);
    h.appendChild(el('p', 'mk-exp-note', O.rule));
  }

  private tableBlock(h: HTMLElement): void {
    const tb = codeTable(h);
    this.table = tb;
    if (!this.easy) {
      tb.el.style.display = 'none';
      const b = el('button', 'mk-btn', O.tableOpen);
      b.type = 'button';
      b.addEventListener('click', () => {
        const open = tb.el.style.display === 'none';
        tb.el.style.display = open ? '' : 'none';
        b.textContent = open ? O.tableClose : O.tableOpen;
      });
      h.insertBefore(b, tb.el);
    }
  }

  private renderRecv(): void {
    const h = this.host!;
    const R = O.recv;
    const list = this.easy ? OFFICE_WORDS.recvEasy : OFFICE_WORDS.recvNormal;
    this.taskI = this.taskI % list.length;
    this.target = list[this.taskI]!;
    this.typed = '';
    this.again = this.easy ? 99 : 3;
    this.tries = 10;
    h.appendChild(el('h4', '', R.title));
    h.appendChild(el('p', '', R.how));
    h.appendChild(el('p', '', fill(O.unitIs, { s: this.easy ? 0.5 : 0.3 })));
    h.appendChild(noteEl('exp'));
    const row = el('div', 'tg-row');
    const lb = el('button', 'mk-btn mk-btn-primary', R.listen);
    lb.type = 'button';
    let first = true;
    const againEl = el('span', '', '');
    const listen = (): void => {
      if (this.player.busy) {
        this.res?.set('info', R.busy);
        return;
      }
      if (!first) {
        if (this.again <= 0) return;
        this.again--;
      }
      first = false;
      lb.textContent = R.again;
      againEl.textContent = this.easy ? '' : fill(R.againLeft, { n: this.again });
      this.player.start(this.target, this.easy ? 0.5 : 0.3);
    };
    lb.addEventListener('click', listen);
    const lt = el('button', 'mk-btn', R.lightOff);
    lt.type = 'button';
    lt.addEventListener('click', () => {
      this.lightOn = !this.lightOn;
      lt.textContent = this.lightOn ? R.lightOff : R.lightOn;
    });
    const dm = el('button', 'mk-btn', O.demo);
    dm.type = 'button';
    dm.addEventListener('click', () => {
      this.res?.set('info', R.demo);
      this.player.start(this.target, 0.5);
    });
    row.append(lb, lt, dm);
    h.appendChild(row);
    h.appendChild(againEl);
    h.appendChild(el('p', 'mk-exp-note', R.yours));
    this.typedEl = el('div', 'tg-word', '—');
    h.appendChild(this.typedEl);
    letterPad(
      h,
      (k) => {
        if (k === 'BACK') this.typed = this.typed.slice(0, -1);
        else if (k === ' ') {
          if (this.typed && !this.typed.endsWith(' ')) this.typed += ' ';
        } else if (this.typed.length < 14) this.typed += k;
        this.typedEl!.textContent = this.typed || '—';
      },
      [
        { label: R.space, key: ' ' },
        { label: R.back, key: 'BACK' }
      ],
      false
    );
    const row2 = el('div', 'tg-row');
    const ck = el('button', 'mk-btn mk-btn-primary', R.check);
    ck.type = 'button';
    ck.addEventListener('click', () => this.checkRecv());
    const nx = el('button', 'mk-btn', O.next);
    nx.type = 'button';
    nx.addEventListener('click', () => {
      this.taskI = (this.taskI + 1) % list.length;
      this.render();
    });
    row2.append(ck, nx);
    h.appendChild(row2);
    this.res = resultLine(h);
    this.triesLine(h);
    if (this.easy) this.tableBlock(h);
  }

  private checkRecv(): void {
    const R = O.recv;
    if (this.tries <= 0) {
      this.res?.set('bad', O.noTries);
      return;
    }
    const want = this.target;
    const got = this.typed.trim();
    if (got === want) {
      this.res?.set('ok', R.ok);
      return;
    }
    this.tries--;
    if (this.triesEl) this.triesEl.textContent = fill(O.tries, { n: this.tries });
    const wW = want.split(' ');
    const gW = got.split(' ').filter(Boolean);
    if (wW.length > 1 && gW.length < wW.length && got.replace(/ /g, '').length >= want.replace(/ /g, '').length - 1) {
      this.res?.set('bad', R.failSpace);
      return;
    }
    const w = want.replace(/ /g, '');
    const g = got.replace(/ /g, '');
    for (let i = 0; i < w.length; i++) {
      const a = w[i]!;
      const b = g[i];
      if (b === undefined) {
        this.res?.set('bad', R.failShort);
        return;
      }
      if (a !== b) {
        const pair = codeOf(a) + codeOf(w[i + 1] ?? '');
        if (w[i + 1] && MORSE[b] === pair) this.res?.set('bad', R.failJoin);
        else this.res?.set('bad', fill(R.failLetter, { right: a, wrong: b, code: pretty(codeOf(a)) }));
        return;
      }
    }
    this.res?.set('bad', O.send.failOther);
  }

  private renderRelay(): void {
    const h = this.host!;
    const R = O.relay;
    this.relays.clear();
    this.relayResult = null;
    this.relayShown = this.easy;
    h.appendChild(el('h4', '', R.title));
    h.appendChild(el('p', '', R.how));
    h.appendChild(el('p', 'mk-exp-note', R.rule));
    h.appendChild(noteEl('exp'));
    const cv = el('canvas');
    Object.assign(cv.style, { width: '100%', height: '170px', display: 'block', borderRadius: '10px', background: '#f3e6c4', cursor: 'pointer', touchAction: 'manipulation' });
    h.appendChild(cv);
    this.relayCv = cv;
    const left = el('p', '', '');
    h.appendChild(left);
    const upd = (): void => {
      left.textContent = fill(R.left, { n: 2 - this.relays.size }) + (this.relayShown ? '' : ` · ${R.hidden}`);
      this.drawRelay();
    };
    cv.addEventListener('click', (e) => {
      const r = cv.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width;
      const node = Math.round(fx * RELAY_SPANS * 1.0 - 0.0);
      // 기둥 x = 0.06 + k/6 × 0.88
      const k = Math.round(((fx - 0.06) / 0.88) * RELAY_SPANS);
      void node;
      if (k < 1 || k >= RELAY_SPANS) return;
      if (this.relays.has(k)) this.relays.delete(k);
      else if (this.relays.size < 2) this.relays.add(k);
      this.relayResult = null;
      if (!this.easy) this.relayShown = false;
      this.res?.set('', '');
      upd();
    });
    const row = el('div', 'tg-row');
    const sb = el('button', 'mk-btn mk-btn-primary', R.send);
    sb.type = 'button';
    sb.addEventListener('click', () => {
      this.relayResult = runRelay([...this.relays]);
      this.relayShown = true;
      const rr = this.relayResult;
      this.s.key.set(true);
      setTimeout(() => this.s.key.set(false), 300);
      if (rr.result === 'ok') {
        this.recOn = 0.6;
        this.res?.set('ok', this.relays.size === 1 ? `${R.ok} · ${R.star}` : R.ok);
      } else this.res?.set('bad', rr.result === 'none' ? R.failNone : rr.result === 'front' ? R.failFront : R.failBack);
      upd();
    });
    const cb = el('button', 'mk-btn', R.clear);
    cb.type = 'button';
    cb.addEventListener('click', () => {
      this.relays.clear();
      this.relayResult = null;
      this.res?.set('', '');
      upd();
    });
    const dm = el('button', 'mk-btn', O.demo);
    dm.type = 'button';
    dm.addEventListener('click', () => {
      this.relays.clear();
      this.relays.add(3);
      this.relayResult = runRelay([3]);
      this.relayShown = true;
      this.res?.set('info', R.demo);
      upd();
    });
    row.append(sb, cb, dm);
    h.appendChild(row);
    this.res = resultLine(h);
    requestAnimationFrame(upd);
  }

  private drawRelay(): void {
    const cv = this.relayCv;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const Wd = cv.clientWidth || 320;
    const Hd = cv.clientHeight || 170;
    cv.width = Math.round(Wd * dpr);
    cv.height = Math.round(Hd * dpr);
    const g = cv.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#f3e6c4';
    g.fillRect(0, 0, Wd, Hd);
    const X = (k: number): number => Wd * (0.06 + (k / RELAY_SPANS) * 0.88);
    const lineY = Hd * 0.72;
    const top = Hd * 0.12;
    const mh = Hd * 0.42;
    // 30 기준선
    g.strokeStyle = 'rgba(216,64,44,.7)';
    g.setLineDash([5, 4]);
    g.beginPath();
    g.moveTo(X(0), top + mh * (1 - RELAY_MIN / RELAY_START));
    g.lineTo(X(RELAY_SPANS), top + mh * (1 - RELAY_MIN / RELAY_START));
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = 'rgba(216,64,44,.85)';
    g.font = `700 11px ${FONT}`;
    g.fillText(`${RELAY_MIN}`, 2, top + mh * (1 - RELAY_MIN / RELAY_START) + 4);
    // 선
    g.strokeStyle = '#2a2218';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(X(0), lineY);
    g.lineTo(X(RELAY_SPANS), lineY);
    g.stroke();
    // 계기
    const rr = this.relayResult;
    const vals = rr ? rr.ends : this.easy ? new Array(RELAY_SPANS).fill(0).map((_, k) => RELAY_START - 20 * (k + 1)) : null;
    for (let i = 0; i < RELAY_SPANS; i++) {
      const cx = (X(i) + X(i + 1)) / 2;
      g.strokeStyle = 'rgba(80,60,20,.35)';
      g.lineWidth = 1;
      g.strokeRect(cx - 9, top, 18, mh);
      if (vals && this.relayShown) {
        const v = vals[i] ?? 0;
        const hh = (Math.max(0, v) / RELAY_START) * mh;
        g.fillStyle = v < RELAY_MIN ? '#d8402c' : '#' + CURRENT.toString(16);
        g.fillRect(cx - 8, top + mh - hh, 16, hh);
        g.fillStyle = '#3a2810';
        g.font = `800 11px ${FONT}`;
        g.textAlign = 'center';
        g.fillText(`${Math.max(0, v)}`, cx, top - 2);
      }
    }
    // 기둥과 중계기 자리
    g.textAlign = 'center';
    for (let k = 0; k <= RELAY_SPANS; k++) {
      g.fillStyle = '#5a3c22';
      g.fillRect(X(k) - 2, lineY - 16, 4, 26);
      if (k > 0 && k < RELAY_SPANS) {
        const on = this.relays.has(k);
        g.beginPath();
        g.arc(X(k), lineY + 22, 11, 0, Math.PI * 2);
        g.fillStyle = on ? '#c9a24a' : 'rgba(201,162,74,.18)';
        g.fill();
        g.strokeStyle = '#8f6e2c';
        g.lineWidth = 2;
        g.stroke();
        g.fillStyle = on ? '#1a1208' : '#8f6e2c';
        g.font = `900 12px ${FONT}`;
        g.fillText(`${k}`, X(k), lineY + 26);
      }
    }
    g.fillStyle = '#3a2810';
    g.font = `800 12px ${FONT}`;
    g.textAlign = 'left';
    g.fillText(O.relay.send0, X(0) - 8, Hd - 4);
    g.textAlign = 'right';
    g.fillText(O.relay.recv0, X(RELAY_SPANS) + 8, Hd - 4);
  }

  private renderName(): void {
    const h = this.host!;
    const N = O.name;
    h.appendChild(el('h4', '', N.title));
    h.appendChild(el('p', '', N.how));
    const inp = el('input', 'tg-inp');
    inp.type = 'text';
    inp.maxLength = 12;
    inp.placeholder = OFFICE_WORDS.namePlaceholder;
    inp.setAttribute('aria-label', N.input);
    h.appendChild(inp);
    const res0 = resultLine(h);
    const row = el('div', 'tg-row');
    const st = el('button', 'mk-btn mk-btn-primary', N.start);
    st.type = 'button';
    const sendBox = el('div');
    st.addEventListener('click', () => {
      const v = (inp.value || OFFICE_WORDS.namePlaceholder).toUpperCase().replace(/\s+/g, ' ').trim();
      if (!/^[A-Z0-9 ]{1,12}$/.test(v)) {
        res0.set('bad', N.bad);
        return;
      }
      res0.set('', '');
      inp.blur();
      sendBox.innerHTML = '';
      const saveHost = this.host;
      this.host = sendBox;
      this.nameMode = true;
      this.taskI = 0;
      this.renderSend(`${N.title}: ${v}`, [v]);
      this.host = saveHost;
      this.drawHud();
    });
    const fr = el('button', 'mk-btn', N.friend);
    fr.type = 'button';
    fr.addEventListener('click', () => {
      const v = (inp.value || OFFICE_WORDS.namePlaceholder).toUpperCase().replace(/\s+/g, ' ').trim();
      if (!/^[A-Z0-9 ]{1,12}$/.test(v)) {
        res0.set('bad', N.bad);
        return;
      }
      if (!this.player.busy) this.player.start(v, this.easy ? 0.5 : 0.3);
    });
    row.append(st, fr);
    h.appendChild(row);
    h.appendChild(sendBox);
  }

  // ───── 보내기 동작 ─────

  private pressDown(): void {
    if (this.downAt >= 0 || this.demo) return;
    if (this.room !== 0 && !this.nameMode) return;
    if (this.judged) {
      this.presses = [];
      this.bad = -1;
      this.judged = false;
      this.s.rec.clear();
    }
    this.downAt = this.now;
    this.keyBtn?.classList.add('down');
    this.signal(true);
    this.table?.highlight(null);
  }

  private release(record: boolean): void {
    if (this.downAt < 0) return;
    if (record) this.presses.push({ t0: this.downAt, t1: this.now });
    this.downAt = -1;
    this.lastUp = this.now;
    this.keyBtn?.classList.remove('down');
    this.signal(false);
    this.drawHud();
  }

  private signal(on: boolean): void {
    this.s.key.set(on);
    this.s.rec.setCurrent(on);
    this.s.sounder.set(on);
    if (on) clickDown();
    else clickUp();
  }

  private judge(): void {
    if (!this.presses.length || this.judged) return;
    const S = O.send;
    if (this.tries <= 0) {
      this.res?.set('bad', O.noTries);
      return;
    }
    const r = readPresses(this.presses, this.unit);
    const j = judgeSend(this.target, r);
    this.judged = true;
    if (j.ok) {
      const secs = Math.round((this.presses[this.presses.length - 1]!.t1 - this.presses[0]!.t0) * 10) / 10;
      const msg = fill(S.ok, { w: this.target, s: secs });
      this.res?.set('ok', this.nameMode ? `${msg} ${O.name.result}` : msg);
      this.bad = -1;
    } else {
      this.tries--;
      if (this.triesEl) this.triesEl.textContent = fill(O.tries, { n: this.tries });
      this.bad = j.mark;
      let msg = S.failOther;
      if (j.why === 'dashShort') msg = fill(S.failDashShort, { u: j.u });
      else if (j.why === 'dotLong') msg = fill(S.failDotLong, { u: j.u });
      else if (j.why === 'split') msg = S.failSplit;
      else if (j.why === 'join') msg = S.failJoin;
      else if (j.why === 'word') msg = S.failWord;
      this.res?.set('bad', `${msg} (${O.send.read}: ${r.text || '—'})`);
    }
    this.drawHud();
  }

  private startDemo(): void {
    this.presses = [];
    this.bad = -1;
    this.judged = false;
    this.s.rec.clear();
    const d = OFFICE_WORDS.demo;
    this.demo = { segs: timeline(d), t: 0, on: false };
    this.res?.set('info', `${O.task}: ${d} — ${O.send.demoDot} · ${O.send.demoGap} · ${O.send.demoDash}`);
  }

  // ───── 화면 위 띠 ─────

  private pressSegs(): Seg[] {
    const segs: Seg[] = [];
    const u = this.unit;
    const list = [...this.presses];
    if (this.downAt >= 0) list.push({ t0: this.downAt, t1: this.now });
    list.forEach((p, i) => {
      if (i > 0) {
        const gap = (p.t0 - list[i - 1]!.t1) / u;
        segs.push({ on: false, u: Math.min(9, gap), ci: 0, kind: gap < 2 ? 'in' : gap < 5 ? 'letter' : 'word' });
      }
      const du = (p.t1 - p.t0) / u;
      segs.push({ on: true, u: Math.min(6, du), ci: 0, kind: du < 2 ? 'dot' : 'dash' });
    });
    return segs;
  }

  private drawHud(): void {
    if (!this.hud || !this.hudBar || !this.hudGuide || !this.hudText) return;
    const sending = this.room === 0 || (this.room === 3 && this.nameMode);
    if (this.room === 1) {
      this.hudGuide.style.display = 'none';
      this.hudBar.style.display = this.easy ? '' : 'none';
      this.hudText.textContent = this.easy ? '' : O.recv.how;
      if (this.easy) drawBar(this.hudBar, this.player.segs, { upto: this.player.u < 0 ? 0 : this.player.u });
      return;
    }
    if (!sending) {
      this.hud.style.display = this.room === 3 ? 'none' : this.hud.style.display;
      return;
    }
    this.hud.style.display = '';
    this.hudGuide.style.display = this.easy ? '' : 'none';
    this.hudBar.style.display = '';
    if (this.easy) drawBar(this.hudGuide, timeline(this.target), {}); // 34px 띠에는 범례가 잘려서 넣지 않는다(범례는 조작 칸 막대에 있음)
    const segs = this.demo ? this.demoSegs() : this.pressSegs();
    drawBar(this.hudBar, segs, { bad: this.bad >= 0 ? this.bad : undefined });
    const r = readPresses(this.presses, this.unit);
    this.hudText.textContent = `${O.send.read}: ${r.text || '—'}`;
  }

  private demoSegs(): Seg[] {
    const d = this.demo!;
    const u = d.t / this.unit;
    const out: Seg[] = [];
    let acc = 0;
    for (const s of d.segs) {
      if (acc >= u) break;
      out.push({ ...s, u: Math.min(s.u, u - acc) });
      acc += s.u;
    }
    return out;
  }

  update(dt: number): void {
    if (!this.x) return;
    this.now += dt;
    this.player.update(dt);
    if (this.recOn > 0) {
      this.recOn -= dt;
      this.s.rec.setCurrent(this.recOn > 0);
      this.s.sounder.set(this.recOn > 0);
    }
    if (this.demo) {
      const d = this.demo;
      d.t += dt;
      const u = d.t / this.unit;
      let acc = 0;
      let on = false;
      let end = true;
      for (const s of d.segs) {
        if (u < acc + s.u) {
          on = s.on;
          end = false;
          break;
        }
        acc += s.u;
      }
      if (on !== d.on) {
        d.on = on;
        this.signal(on);
      }
      if (end && u > acc + 3) {
        this.demo = null;
        this.signal(false);
      }
      this.drawHud();
      return;
    }
    if (this.downAt >= 0) this.drawHud();
    else if (this.player.busy && this.room === 1) this.drawHud();
    // 손을 뗀 채 오래 쉬면 저절로 판정
    const sending = this.room === 0 || (this.room === 3 && this.nameMode);
    if (sending && this.presses.length && !this.judged && this.downAt < 0 && this.now - this.lastUp > Math.max(3, 10 * this.unit)) this.judge();
  }
}
