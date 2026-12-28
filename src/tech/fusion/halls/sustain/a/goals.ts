// sustain-goals 「지속가능발전목표 17」 — 번호만 적힌 열일곱 칸 판. 물음에 맞게 답하면 칸이 차례로 켜지고, 고른 칸에 내가 할 수 있는 일을 건다.
// 목표마다의 이름은 적지 않는다(판정 9 — 이름과 개수만).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { FONT, css } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';
import { Board, el, btn, wrapText, A_COLOR } from '../common';
import { GOALS, X_GOALS as X, fill, josa } from '../data';
import { COL, TAU, ball, box, cylY, join, paint } from '../geo';
import { Deck, type Frame, Lab, DEV, addRow } from '../kit';

const N = 17;
const HUES = [0xd9883a, 0x7a9a2e, 0x3d8fc4, 0xa8608f, 0x2f9a8a, 0xc9a22e];
/** 칸 자리: 여섯 · 여섯 · 다섯 */
const AT = Array.from({ length: N }, (_, i): [number, number] => {
  const row = Math.floor(i / 6);
  const n = row < 2 ? 6 : 5;
  return [(i - row * 6 - (n - 1) / 2) * 0.235, 0.86 - row * 0.225];
});
const Z = -0.2;

class GoalsLab extends Lab {
  private tiles: THREE.InstancedMesh;
  private nums: THREE.Mesh;
  private mark: THREE.Mesh;
  private card: Board;
  private ring: THREE.Mesh;
  /** 맞힌 물음 수 */
  private step = 0;
  private lit = 0;
  private sel = 0;
  private act0 = -1;
  private hung = '';
  private hungAt = -1;
  private qEl: HTMLElement | null = null;
  private qDecks: Deck[] = [];
  private after: HTMLElement | null = null;
  private tileEl: HTMLElement | null = null;
  private acts: Deck | null = null;
  private input: HTMLInputElement | null = null;
  private shown = -1;
  private idle = 0;

  constructor(f: Frame) {
    super(f, GOALS, X);
    const M = f.c.M;
    f.S(box(1.56, 0.86, 0.04, 0, 0.62, Z - 0.035), M.woodLight);
    for (const s of [-1, 1]) f.S(box(0.05, 1.0, 0.05, s * 0.8, 0.5, Z - 0.035), M.woodDark);
    f.S(box(1.7, 0.05, 0.12, 0, 1.03, Z - 0.035), M.woodDark);
    for (const s of [-1, 1]) f.S(box(0.12, 0.04, 0.34, s * 0.8, 0.02, Z - 0.035), M.woodDark);
    this.tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.19, 0.03), new THREE.MeshStandardMaterial({ roughness: 0.55 }), N);
    const m4 = new THREE.Matrix4();
    AT.forEach(([x, y], i) => {
      this.tiles.setMatrixAt(i, m4.makeTranslation(x, y, Z));
      this.tiles.setColorAt(i, new THREE.Color(0x8a9088));
    });
    f.g.add(this.tiles);
    this.nums = new THREE.Mesh(this.numGeo(), this.numMat());
    f.g.add(this.nums);
    // 고른 칸 테두리
    this.mark = f.solid(join([...[-1, 1].map((s) => paint(box(0.23, 0.014, 0.05, 0, s * 0.104, 0), COL.gold)), ...[-1, 1].map((s) => paint(box(0.014, 0.222, 0.05, s * 0.108, 0, 0), COL.gold))]), 0, 0, Z);
    // 앞에 놓인 카드와 작은 지구 모형
    this.card = new Board(900, 300, 0.96, 0.32, (g, w, h) => this.drawCard(g, w, h));
    this.card.mesh.position.set(0.2, 0.19, 0.24);
    this.card.mesh.rotation.x = -0.35;
    f.g.add(this.card.mesh);
    f.S(new THREE.BoxGeometry(1.02, 0.02, 0.38).rotateX(Math.PI / 2 - 0.35), M.woodDark, 0.2, 0.182, 0.225);
    f.solid(join([paint(cylY(0.07, 0.02, 0, 0.01, 0, 28), COL.woodDark), paint(cylY(0.009, 0.07, 0, 0.05, 0, 12), COL.steel)]), -0.62, 0, 0.24);
    const land: THREE.BufferGeometry[] = [paint(ball(0.12, 0, 0, 0, 32), COL.blue)];
    // 뭍: 공 겉면을 덮는 얇은 조각(가운데 방향 a·b, 벌어진 각 r) 여럿이 겹쳐 고르지 않은 모양이 된다
    for (const [a, b, r] of [[0.3, 0.5, 0.42], [0.62, 0.22, 0.3], [0.75, -0.35, 0.34], [2.1, 0.4, 0.5], [2.6, 0.12, 0.34], [3.3, -0.45, 0.3], [4.1, 0.55, 0.45], [4.6, 0.3, 0.38], [4.75, -0.25, 0.3], [5.5, 0.75, 0.26]] as const)
      land.push(paint(new THREE.SphereGeometry(0.1225, 22, 8, 0, TAU, 0, r).rotateX(Math.PI / 2 - b).rotateY(a), COL.leaf));
    this.ring = f.solid(join(land), -0.62, 0.2, 0.24);
    DEV.report[GOALS.id] = () => ({ 맞힘: this.step, 켜진칸: this.shown, 고른칸: this.sel + 1, 건일: this.hung, err: 0 });
    this.reset();
    this.mount({ dist: 1.95, h: 0.85, look: 0.56, notes: [X.note] });
  }
  /** 숫자 17개를 한 판(그리기 호출 1)으로 */
  private numGeo(): THREE.BufferGeometry {
    const list = AT.map(([x, y], i) => {
      const g = new THREE.PlaneGeometry(0.14, 0.14);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      const c = i % 6;
      const r = Math.floor(i / 6);
      for (let k = 0; k < 4; k++) uv.setXY(k, (c + uv.getX(k)) / 6, 1 - (r + 1 - uv.getY(k)) / 3);
      return g.translate(x, y, Z + 0.0165);
    });
    return join(list);
  }
  private numMat(): THREE.Material {
    const cv = document.createElement('canvas');
    cv.width = 768;
    cv.height = 384;
    const g = cv.getContext('2d')!;
    // 밝은 칸·어두운 배경 어디서나 읽히게 짙은 색
    g.fillStyle = '#1f2a1a';
    g.font = `900 84px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < N; i++) g.fillText(String(i + 1), (i % 6) * 128 + 64, Math.floor(i / 6) * 128 + 68);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
  }
  private get total(): number {
    return this.easy ? 3 : 4;
  }
  private drawCard(g: CanvasRenderingContext2D, w: number, h: number): void {
    const B = X.board;
    g.fillStyle = '#f7f4e6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = css(A_COLOR);
    g.fillRect(0, 0, w, 14);
    g.textAlign = 'left';
    g.textBaseline = 'top';
    const all = this.step >= this.total;
    g.fillStyle = '#24321a';
    g.font = `900 54px ${FONT}`;
    g.fillText(this.hung ? B.mine : B.t, 36, 44);
    g.font = `800 40px ${FONT}`;
    g.fillStyle = '#4a5a34';
    if (this.hung) wrapText(g, this.hung, 36, 126, w - 72, 54, 3);
    else g.fillText(all ? B.y : B.q, 36, 136);
  }
  protected build(p: ExpPanel): void {
    this.qEl = el('p', 'ssn-tip');
    p.body.appendChild(this.qEl);
    this.qDecks = X.qs.map((q, k) => {
      const d = new Deck(p.body, `q${k}-`, q.a.length, this.act((i: number) => this.answer(k, i)), q.a.length === 2 ? 'one' : '');
      q.a.forEach((t, i) => d.set(i, { text: t }));
      return d;
    });
    const box = el('div');
    this.after = box;
    p.body.appendChild(box);
    this.tileEl = el('p', 'ssn-count');
    box.appendChild(this.tileEl);
    addRow(box, btn(X.prev, 'prev', this.act(() => this.pickTile(this.sel - 1))), btn(X.next, 'next', this.act(() => this.pickTile(this.sel + 1))));
    box.appendChild(el('p', 'ssn-sec', X.act));
    this.acts = new Deck(box, 'act', X.acts.length, this.act((i: number) => this.pickAct(i)), 'two');
    X.acts.forEach((t, i) => this.acts!.set(i, { text: t }));
    const inp = el('input', 'ssn-in');
    inp.type = 'text';
    inp.maxLength = 40;
    inp.placeholder = X.place;
    inp.setAttribute('aria-label', X.own);
    inp.dataset.k = 'own';
    // 끝난 시범을 비우는 일은 글을 적기 전(칸을 누를 때)에 한다 — 적은 글이 지워지지 않게
    inp.addEventListener('focus', () => this.touch());
    inp.addEventListener('input', () => {
      this.act0 = -1;
      this.paint();
    });
    // 글을 적는 동안 걷기 글쇠가 먹지 않게
    for (const ev of ['keydown', 'keyup'] as const) inp.addEventListener(ev, (e) => (e.key !== 'Escape' ? e.stopPropagation() : undefined));
    this.input = inp;
    box.appendChild(inp);
    addRow(box, btn(X.hang, 'hang', this.act(() => this.hang()), 'mk-btn mk-btn-primary'));
    const n = el('p', 'mk-exp-note');
    n.appendChild(noteEl(X.priv));
    box.appendChild(n);
  }
  protected closed(): void {
    this.qEl = this.after = this.tileEl = null;
    this.qDecks = [];
    this.acts = null;
    this.input = null;
  }
  protected reset(): void {
    this.step = this.open ? 0 : X.qs.length;
    this.lit = 0;
    this.sel = 0;
    this.act0 = -1;
    this.hung = '';
    this.hungAt = -1;
    if (this.input) this.input.value = '';
    this.paint();
    this.card.redraw();
  }
  private paint(): void {
    const all = this.step >= this.total;
    if (this.qEl) {
      this.qEl.style.display = all ? 'none' : '';
      if (!all) this.qEl.textContent = X.qs[this.step]!.q;
    }
    this.qDecks.forEach((d, k) => {
      d.show(!all && k === this.step);
      X.qs[k]!.a.forEach((_, i) => d.set(i, { blink: this.easy && k === this.step && i === X.qs[k]!.ok }));
    });
    if (this.after) this.after.style.display = all ? '' : 'none';
    if (this.tileEl) this.tileEl.textContent = fill(X.tile, { 수: this.sel + 1 });
    X.acts.forEach((_, i) => this.acts?.set(i, { cls: this.act0 === i ? 'sel' : '' }));
  }
  private answer(k: number, i: number): void {
    if (k !== this.step) return;
    const q = X.qs[k]!;
    if (i !== q.ok) {
      this.res?.set('bad', q.bad[i]!);
      return;
    }
    this.step++;
    const all = this.step >= this.total;
    this.res?.set('info', all ? X.lit : X.right);
    this.paint();
    if (all) this.card.redraw();
  }
  private pickTile(i: number): void {
    if (this.step < this.total) return;
    this.sel = (i + N) % N;
    this.paint();
  }
  private pickAct(i: number): void {
    if (this.step < this.total) return;
    this.act0 = i;
    if (this.input) this.input.value = '';
    this.paint();
  }
  private hang(): void {
    if (this.step < this.total) return;
    const own = this.input?.value.trim() ?? '';
    const t = own || (this.act0 >= 0 ? X.acts[this.act0]! : '');
    if (!t) {
      this.res?.set('bad', X.pickFirst);
      return;
    }
    this.hung = t;
    this.hungAt = this.sel;
    this.res?.set('ok', fill(X.ok, { 수: this.sel + 1, 일: t, 을: josa(t, '을', '를') }));
    this.card.redraw();
  }
  protected demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [];
    let t = 1;
    for (let k = 0; k < this.total; k++) {
      out.push([t, () => this.answer(k, X.qs[k]!.ok)]);
      t += 1.8;
    }
    t += 1.4;
    for (let i = 1; i <= 4; i++) out.push([(t += 0.5), () => this.pickTile(i)]);
    out.push([(t += 1), () => this.pickAct(2)], [t + 1.2, () => this.hang()]);
    return out;
  }
  tick(dt: number): void {
    this.ring.rotation.y = (this.ring.rotation.y + dt * 0.35) % TAU;
    if (!this.open) {
      // 닫혀 있을 때는 칸이 하나씩 켜졌다가 처음부터
      this.idle = (this.idle + dt) % 14;
      this.lit = Math.min(N, Math.floor(this.idle * 2));
    } else if (this.step >= this.total) this.lit = Math.min(N, this.lit + dt * 14);
    else this.lit = 0;
    const n = Math.floor(this.lit);
    const key = n * 100 + this.hungAt;
    if (key !== this.shown * 100 + this.hungAt || this.tiles.userData.h !== this.hungAt) {
      this.shown = n;
      this.tiles.userData.h = this.hungAt;
      for (let i = 0; i < N; i++) this.tiles.setColorAt(i, new THREE.Color(i === this.hungAt ? 0xf2b430 : i < n ? HUES[i % 6]! : 0x7d847a));
      this.tiles.instanceColor!.needsUpdate = true;
    }
    this.mark.visible = this.open && this.step >= this.total;
    const [x, y] = AT[this.sel]!;
    this.mark.position.set(x, y, Z);
  }
}

export const buildGoals = (f: Frame): Lab => new GoalsLab(f);
