// 「AI 는 어떻게 답할까」: 다음 낱말 후보와 확률 막대에서 하나씩 골라 문장을 잇는 단순 체험.
// 전시대 위 화면(캔버스)에는 학생이 고르는 문장이 그대로 비치고, 아무도 안 만질 때는 혼자 확률대로 문장을 이어 보여 준다.
import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../types';
import { darkMetal, emissive } from '../../kit/mats';
import { FONT, roundRect } from '../../kit/text';
import { sfx } from '../../kit/audio';
import { NODES, STARTS, TEXT, type Cand } from './data';
import { addStyle, removeStyle } from './style';

/** 문장 상태(체험과 전시대 화면이 함께 쓴다) */
export class SentenceModel {
  startIdx = 0;
  words: string[] = [];
  node: string | undefined;
  /** 마지막으로 고른 낱말의 후보 번호(화면 강조용) */
  lastPick = -1;
  dirty = true;
  constructor() {
    this.reset(0);
  }
  reset(i: number): void {
    this.startIdx = i;
    this.words = [];
    this.node = STARTS[i]!.node;
    this.lastPick = -1;
    this.dirty = true;
  }
  get done(): boolean {
    return !this.node;
  }
  get cands(): Cand[] {
    return this.node ? NODES[this.node]! : [];
  }
  get text(): string {
    return [STARTS[this.startIdx]!.text, ...this.words].join(' ');
  }
  pick(i: number): void {
    const c = this.cands[i];
    if (!c) return;
    this.words.push(c.w);
    this.lastPick = i;
    this.node = c.to;
    this.dirty = true;
  }
  /** 확률대로 뽑기 */
  pickRandom(): void {
    const cs = this.cands;
    let r = Math.random() * 100;
    for (let i = 0; i < cs.length; i++) {
      r -= cs[i]!.p;
      if (r <= 0) return this.pick(i);
    }
    this.pick(cs.length - 1);
  }
}

/** 전시대 화면: 문장 + 후보 막대 */
export class Screen {
  readonly tex: THREE.CanvasTexture;
  private cv: HTMLCanvasElement;
  constructor(private model: SentenceModel) {
    this.cv = document.createElement('canvas');
    this.cv.width = 1024;
    this.cv.height = 576;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
  }
  draw(): void {
    const m = this.model;
    const g = this.cv.getContext('2d')!;
    const W = 1024;
    const H = 576;
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0b1a16');
    bg.addColorStop(1, '#0a0f1c');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#3fcf6a';
    g.fillRect(0, 0, W, 8);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.font = `700 30px ${FONT}`;
    g.fillStyle = '#7dffa0';
    g.fillText(TEXT.next.title, 40, 30);
    // 문장
    g.font = `800 52px ${FONT}`;
    g.fillStyle = '#ffffff';
    const lines = wrap(g, m.text, W - 80);
    lines.slice(-2).forEach((l, i) => g.fillText(l, 40, 86 + i * 66));
    // 후보 막대
    const cs = m.cands;
    const by = 232;
    const bh = 66;
    cs.forEach((c, i) => {
      const y = by + i * (bh + 10);
      g.fillStyle = 'rgba(255,255,255,0.07)';
      roundRect(g, 40, y, W - 80, bh, 14);
      g.fill();
      const wd = ((W - 80) * c.p) / 100;
      const gr = g.createLinearGradient(40, 0, 40 + wd, 0);
      gr.addColorStop(0, 'rgba(63,207,106,0.75)');
      gr.addColorStop(1, 'rgba(245,214,61,0.55)');
      g.fillStyle = gr;
      roundRect(g, 40, y, Math.max(24, wd), bh, 14);
      g.fill();
      g.font = `800 38px ${FONT}`;
      g.fillStyle = '#ffffff';
      g.textAlign = 'left';
      g.fillText(c.w, 62, y + 12);
      g.textAlign = 'right';
      g.fillStyle = '#f5d63d';
      g.fillText(TEXT.next.percent(c.p), W - 62, y + 12);
    });
    g.textAlign = 'left';
    if (m.done) {
      g.font = `700 32px ${FONT}`;
      g.fillStyle = '#f5d63d';
      g.fillText(TEXT.next.done.split('!')[0] + '!', 40, 330);
    }
    this.tex.needsUpdate = true;
    m.dirty = false;
  }
  tick(): void {
    if (this.model.dirty) this.draw();
  }
}

function wrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(' ');
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (g.measureText(t).width > maxW && cur) {
      out.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}

/** 전시대 모형: 받침 위에 기울어진 화면 */
export function buildConsole(model: SentenceModel): { object: THREE.Group; screen: Screen; update(dt: number, t: number): void } {
  const g = new THREE.Group();
  const screen = new Screen(model);
  screen.draw();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.82, 0.06), darkMetal({ color: 0x14181e, rough: 0.35 }));
  frame.position.set(0, 0.62, 0);
  g.add(frame);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.72), new THREE.MeshBasicMaterial({ map: screen.tex, toneMapped: false }));
  face.position.set(0, 0.62, 0.032);
  g.add(face);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.02, 0.07), emissive(0x3fcf6a, 3));
  edge.position.set(0, 0.04, 0);
  g.add(edge);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.22, 12), darkMetal({ color: 0x1b2027 }));
  stand.position.set(0, 0.15, -0.02);
  g.add(stand);
  g.rotation.x = -0.12;
  const root = new THREE.Group();
  root.add(g);
  // 자동 시연: 아무도 안 만질 때 혼자 문장을 이어 간다
  let acc = 0;
  let hold = 0;
  return {
    object: root,
    screen,
    update(dt): void {
      if (auto.on) {
        if (model.done) {
          hold += dt;
          if (hold > 3) {
            hold = 0;
            model.reset((model.startIdx + 1) % STARTS.length);
          }
        } else {
          acc += dt;
          if (acc > 1.5) {
            acc = 0;
            model.pickRandom();
          }
        }
      }
      screen.tick();
    }
  };
}

/** 체험 중이면 자동 시연을 끈다 */
export const auto = { on: true };

export class NextWordExperience implements Experience {
  private sentEl: HTMLElement | null = null;
  private barsEl: HTMLElement | null = null;
  private doneEl: HTMLElement | null = null;
  private seg: ReturnType<ExperienceCtx['panel']['choices']> | null = null;

  constructor(
    private model: SentenceModel,
    private viewPos: [number, number, number],
    private viewTarget: [number, number, number]
  ) {}

  enter(x: ExperienceCtx): void {
    addStyle();
    auto.on = false;
    const T = TEXT.next;
    const p = x.panel;
    p.title(T.title, T.kicker);
    p.text(T.intro);
    const cap0 = document.createElement('div');
    cap0.className = 'mke-cap';
    cap0.textContent = T.startLabel;
    p.body.appendChild(cap0);
    this.seg = p.choices(
      STARTS.map((s) => s.label),
      (i) => {
        this.model.reset(i);
        this.render();
        sfx('blip', 0.6);
      },
      0
    );
    this.model.reset(0);
    const cap1 = document.createElement('div');
    cap1.className = 'mke-cap';
    cap1.textContent = T.sentence;
    p.body.appendChild(cap1);
    this.sentEl = document.createElement('div');
    this.sentEl.className = 'mke-sent';
    p.body.appendChild(this.sentEl);
    const cap2 = document.createElement('div');
    cap2.className = 'mke-cap';
    cap2.textContent = `${T.candidates} — ${T.pick}`;
    p.body.appendChild(cap2);
    this.barsEl = document.createElement('div');
    this.barsEl.className = 'mke-bars';
    p.body.appendChild(this.barsEl);
    this.doneEl = document.createElement('div');
    this.doneEl.className = 'mke-done';
    this.doneEl.textContent = T.done;
    this.doneEl.hidden = true;
    p.body.appendChild(this.doneEl);
    const row = document.createElement('div');
    row.className = 'mke-row';
    p.body.appendChild(row);
    const dice = p.button(T.dice, () => {
      if (!this.model.done) {
        this.model.pickRandom();
        sfx('blip', 0.7);
        this.render(true);
      }
    });
    const again = p.button(T.restart, () => {
      this.model.reset(this.model.startIdx);
      this.render();
      sfx('blip', 0.6);
    });
    row.append(dice, again);
    p.text(T.note, 'mk-exp-small');
    this.render();
    x.setOrbitLimits(1.6, 6);
    x.focus({ pos: this.viewPos, target: this.viewTarget });
  }

  private render(fresh = false): void {
    const m = this.model;
    if (this.sentEl) {
      const start = STARTS[m.startIdx]!.text;
      const last = m.words[m.words.length - 1];
      const head = m.words.slice(0, -1);
      const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
      const parts = [start, ...head].map(esc).join(' ');
      const tail = last ? ` <span class="mke-new">${esc(last)}</span>` : '';
      this.sentEl.innerHTML = `${parts}${tail}${m.done ? '' : '<span class="mke-cur"></span>'}`;
      void fresh;
    }
    if (this.barsEl) {
      this.barsEl.innerHTML = '';
      m.cands.forEach((c, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mke-bar';
        b.innerHTML = `<b style="width:0%"></b><span>${c.w}</span><em>${TEXT.next.percent(c.p)}</em>`;
        b.addEventListener('click', () => {
          m.pick(i);
          sfx('ok', 0.6);
          this.render(true);
        });
        this.barsEl!.appendChild(b);
        requestAnimationFrame(() => ((b.firstElementChild as HTMLElement).style.width = `${c.p}%`));
      });
    }
    if (this.doneEl) this.doneEl.hidden = !m.done;
  }

  update(): void {
    // 화면(3D)은 hall.update 가 그린다
  }

  exit(): void {
    auto.on = true;
    this.model.reset((this.model.startIdx + 1) % STARTS.length);
    removeStyle();
    void this.seg;
  }
}
