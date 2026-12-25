// ★ standard-village 「그 마을에 맞는 기술 고르기」(주인) — 넓고 낮은 탁자 위 마을 모형(scene.ts)과 다섯 단계 체험.
//   1 마을 읽기(여섯 칸) → 2 기술 고르기 → 3 조건과 한계(채점 없음) → 4 마을 바꿔 보기(내다보기) → 5 놀이 기구 펌프의 까닭 넷 → 결과.
// 다음 단계로 가는 조건: 1 = 카드 한 장 읽기 · 2 = 기술 하나 이상 맞게 붙이기 · 3 = 한계 한 줄 · 4 = 나온 마을 모두 내다보기 · 5 = 까닭 넷 모두 잇기.
// 글은 data.ts 의 VILLAGE 만 쓴다. 검증 훅: window.__scVillage.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, type Frame, C_COLOR, Exp, Timeline, addStation, boxPlinth, btn, el, focusFit, frontView, infoInto, levelRow, light, resultLine, row, setHook, standPos } from '../common';
import { CONDITIONS, STATIONS, TAILS, UI, VILLAGE, VILLAGE_CELLS, fill, type TechKey, type VillageCard } from '../data';
import type { Slot } from '../zone';
import { HD, HW, buildScene, type Mode } from './scene';

const V = VILLAGE;
const TOP = 0.55;
/** 카드 상자 차례(마을 차례와 어긋나게) */
const TECH_ORDER: TechKey[] = ['bottle', 'hitech', 'pot', 'solar', 'roller', 'play', 'washer', 'straw', 'treadle'];
/** 5단계 까닭 카드를 보여 주는 차례 */
const REASON_ORDER = [2, 0, 3, 1];

const card = (key: string): VillageCard => V.villages.find((v) => v.key === key)!;
/** 받침이 있으면 앞, 없으면 뒤 조사 */
const josa = (w: string, a: string, b: string): string => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b);
/** 「{기술}이」「{기술}은」의 조사를 기술 이름에 맞춘다 */
const say = (s: string, tech: string, v: Record<string, string>): string =>
  fill(s.replace('{기술}이', `{기술}${josa(tech, '이', '가')}`).replace('{기술}은', `{기술}${josa(tech, '은', '는')}`), { ...v, 기술: tech });

export function buildVillage(c: Ctx, s: Slot, tags: TagBag): Part {
  const [sx, sz] = s.pos;
  const fz = Math.cos(s.yaw);
  boxPlinth(c, sx, sz, HW + 0.1, HD + 0.28, TOP, true, c.M.glowC);
  const g = new THREE.Group();
  g.position.set(sx, TOP, sz);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const f: Frame = { top: TOP, fx: Math.sin(s.yaw), fz, g };
  tags.add(V.sign, [sx, TOP + 1.78, sz - fz * (HD - 0.06)], { yaw: s.yaw, color: C_COLOR });
  tags.add(V.signSub, [sx, TOP + 1.62, sz - fz * (HD - 0.06)], { yaw: s.yaw, color: C_COLOR });
  light(c, [sx, 5.4, sz + fz * 2.6], [sx, TOP + 0.2, sz], { intensity: 190, angle: 0.56, shadow: true });
  const sc = buildScene(c, g);
  const rest = (): void => sc.show(card('ㄱ'), 'roller', 'ok', `${V.techs.roller} · ${card('ㄱ').need}`);
  rest();

  // ── 상태 ──
  const tl = new Timeline();
  let easy = true;
  let demo = false;
  let fast = 1;
  let step = 0;
  let reached = 0;
  let sel: string | null = null;
  let finished = false;
  const read = new Set<string>();
  const placed = new Map<string, TechKey>();
  /** 마을 → 맞을지 맞지 않을지 맞게 내다봤나 */
  const moved = new Map<string, boolean>();
  const linked = new Set<number>();
  const checks = new Map<string, Set<number>>();
  let limit = '';
  let reason = -1;
  let ui: { steps: HTMLButtonElement[]; host: HTMLElement; res: ReturnType<typeof resultLine>; next: HTMLButtonElement } | null = null;

  const fitKeys = (): string[] => (easy ? V.easyFit : V.villages.filter((v) => !v.why).map((v) => v.key));
  const moveKeys = (): string[] => (easy ? V.easyMove : V.normalMove);
  const techKeys = (): TechKey[] => (easy ? TECH_ORDER.filter((k) => k === 'hitech' || V.easyFit.some((v) => card(v).tech === k)) : TECH_ORDER);
  const show = (v: VillageCard | null, tech: TechKey | null, mode: Mode): void => sc.show(v, tech, mode, v ? (tech ? `${V.techs[tech]} → ${v.name}: ${v.need}` : `${v.name}: ${v.need}`) : V.title);
  const stepDone = (i: number): boolean => [read.size > 0, placed.size > 0, !!limit, moved.size >= moveKeys().length, linked.size >= 4][i]!;

  const button = (parent: HTMLElement, text: string, sub: string, onClick: () => void): HTMLButtonElement => {
    const b = el('button', '', text);
    b.type = 'button';
    if (sub) b.appendChild(el('i', '', sub));
    b.addEventListener('click', onClick);
    parent.appendChild(b);
    return b;
  };
  const cellsInto = (parent: HTMLElement, v: VillageCard): void => {
    const d = el('div', 'sc-cells');
    v.cells.forEach((t, i) => {
      const q = el('div');
      q.append(el('b', '', VILLAGE_CELLS[i]!), document.createTextNode(t));
      d.appendChild(q);
    });
    parent.appendChild(d);
  };
  const villageRow = (keys: string[], done: (k: string) => boolean, pick: (k: string) => void): void => {
    const d = el('div', 'sc-cards');
    for (const k of keys) {
      const b = button(d, card(k).name, card(k).need, () => pick(k));
      b.classList.toggle('sel', sel === k);
      if (done(k)) b.classList.add('done');
    }
    ui!.host.appendChild(d);
  };

  const pickVillage = (k: string): void => {
    sel = k;
    const v = card(k);
    if (step === 0) {
      read.add(k);
      show(v, null, 'none');
      ui?.res.set('info', fill(V.s1.read, { 마을: v.name, 불편: v.need }));
    } else if (step === 1) {
      const t = placed.get(k);
      show(v, t ?? null, t ? 'ok' : 'none');
      ui?.res.set('info', t ? say(V.s2.ok, V.techs[t], { 마을: v.name }) : fill(V.s1.read, { 마을: v.name, 불편: v.need }));
    } else if (step === 2) {
      show(v, v.tech, 'ok');
    } else if (step === 3) {
      const m = moved.has(k);
      show(v, v.tech, !m ? 'wait' : v.fit ? 'ok' : 'bad');
      ui?.res.set('info', m ? v.why! : fill(V.s4.move, { 기술: V.techs[v.tech], 마을: `${v.name}: ${v.need}` }));
    }
    render();
  };
  const place = (t: TechKey): void => {
    if (!sel) {
      ui?.res.set('info', V.s2.pickVillage);
      return;
    }
    if (placed.has(sel)) return;
    const v = card(sel);
    if (t === v.tech) {
      placed.set(sel, t);
      show(v, t, 'ok');
      const left = fitKeys().filter((k) => !placed.has(k)).length;
      ui?.res.set('ok', `${say(V.s2.ok, V.techs[t], { 마을: v.name })} ${left ? fill(V.s2.left, { 수: left }) : V.s2.done}`);
    } else {
      show(v, t, 'bad');
      ui?.res.set('bad', t === 'hitech' ? V.s2.hitech : t === 'play' ? V.s2.play : say(V.s2.other, V.techs[t], { 불편: v.need }));
    }
    render();
  };
  const saveLimit = (text: string): void => {
    limit = text.trim();
    if (limit) ui?.res.set('ok', V.s3.ok);
    else ui?.res.set('bad', V.s3.need);
    paintSteps();
  };
  const guess = (fits: boolean): void => {
    if (!sel || moved.has(sel)) return;
    const v = card(sel);
    const right = fits === v.fit;
    moved.set(sel, right);
    show(v, v.tech, v.fit ? 'ok' : 'bad');
    const all = moved.size >= moveKeys().length ? ` ${V.s4.done}` : '';
    ui?.res.set(right ? 'ok' : 'bad', `${right ? V.s4.guessOk : v.fit ? V.s4.guessBadFit : V.s4.guessBad}${v.why}${all}`);
    render();
  };
  const link = (slot: number): void => {
    if (reason < 0 || linked.has(slot)) return;
    if (slot !== reason) {
      ui?.res.set('bad', fill(V.s5.wrong, { 칸: V.s5.slots[slot]!, 풀이: V.s5.reasonsFull[reason]! }));
      return;
    }
    linked.add(reason);
    ui?.res.set('ok', linked.size >= 4 ? V.s5.ok : V.s5.reasonsFull[reason]!);
    reason = -1;
    render();
  };
  const goStep = (i: number): void => {
    tl.cancel();
    demo = false;
    step = i;
    reached = Math.max(reached, i);
    finished = false;
    sel = null;
    reason = -1;
    ui?.res.set('', '');
    if (i === 2) sel = [...placed.keys()][0] ?? null;
    if (i === 4) show(card('ㅋ'), 'play', 'bad');
    else if (sel) show(card(sel), card(sel).tech, 'ok');
    else show(null, null, 'none');
    render();
    toTop();
  };
  /** 단계가 바뀌면 창을 맨 위로 — 새 단계의 제목이 결과 줄 밑에 가려지지 않게 */
  function toTop(): void {
    if (ui?.host.parentElement) ui.host.parentElement.scrollTop = 0;
  }
  const next = (): void => {
    if (!stepDone(step)) {
      const left = fitKeys().length - placed.size;
      const why = [V.s1.needRead, `${V.s2.how} ${fill(V.s2.left, { 수: left })}`, V.s3.need, fill(V.s4.left, { 수: moveKeys().length - moved.size }), V.s5.tooFew][step]!;
      ui?.res.set(step === 1 || step === 3 ? 'info' : 'bad', why);
      return;
    }
    if (step < 4) goStep(step + 1);
    else {
      finished = true;
      ui?.res.set('ok', V.resultTitle);
      render();
      toTop();
    }
  };
  const reset = (): void => {
    read.clear();
    placed.clear();
    moved.clear();
    linked.clear();
    checks.clear();
    limit = '';
    reached = 0;
    goStep(0);
  };
  const startDemo = (): void => {
    if (finished) return;
    tl.cancel();
    demo = true;
    if (step === 0) {
      tl.add(0.3, () => pickVillage('ㄱ'));
    } else if (step === 1) {
      placed.delete('ㄱ');
      pickVillage('ㄱ');
      ui?.res.set('info', V.demoLines.s2);
      tl.add(1.4, () => {
        sel = 'ㄱ';
        place('roller');
      });
    } else if (step === 2) {
      sel = 'ㄹ';
      show(card('ㄹ'), 'bottle', 'ok');
      ui?.res.set('info', V.demoLines.s3);
      render();
      tl.add(1.2, () => {
        checks.set('ㄹ', new Set([0, 1, 2, 3, 4]));
        limit = V.s3.demoText;
        render();
      });
      tl.add(1.0, () => saveLimit(V.s3.demoText));
    } else if (step === 3) {
      moved.delete('ㅇ');
      pickVillage('ㅇ');
      ui?.res.set('info', V.demoLines.s4);
      tl.add(1.6, () => {
        sel = 'ㅇ';
        guess(false);
      });
    } else {
      linked.clear();
      reason = -1;
      ui?.res.set('info', V.demoLines.s5);
      render();
      for (const r of REASON_ORDER) {
        tl.add(0.9, () => {
          reason = r;
          render();
        });
        tl.add(0.7, () => {
          reason = r;
          link(r);
        });
      }
    }
    tl.add(0.1, () => (demo = false));
  };

  const paintSteps = (): void => {
    ui?.steps.forEach((b, i) => {
      b.disabled = i > reached;
      b.classList.toggle('on', i === step);
      b.classList.toggle('done', stepDone(i));
    });
    if (ui) ui.next.textContent = step === 4 ? V.s5.finish : V.s1.next;
  };
  function render(): void {
    if (!ui) return;
    const h = ui.host;
    h.innerHTML = '';
    paintSteps();
    ui.next.parentElement!.style.display = finished ? 'none' : '';
    if (finished) {
      h.append(el('p', 'sc-sec', V.resultTitle), el('p', 'sc-count', fill(V.score, { 맞음: placed.size, 전체: fitKeys().length })));
      for (const t of V.result) h.appendChild(el('p', 'sc-tip', t));
      h.appendChild(el('p', 'mk-exp-note', V.scoreNote));
      btn(h, V.again, reset, true);
      return;
    }
    const st = [V.s1, V.s2, V.s3, V.s4, V.s5][step]!;
    h.append(el('p', 'sc-sec', st.title), el('p', 'mk-exp-text', step === 4 ? V.s5.intro : (st as { how: string }).how));
    const cur = sel ? card(sel) : null;
    if (step === 0) {
      villageRow(fitKeys(), (k) => read.has(k) && k !== sel, pickVillage);
      if (cur) cellsInto(h, cur);
    } else if (step === 1) {
      villageRow(fitKeys(), (k) => placed.has(k), pickVillage);
      if (cur) cellsInto(h, cur);
      const d = el('div', 'sc-cards');
      for (const k of techKeys()) {
        const b = button(d, V.techs[k], V.techLine[k], () => place(k));
        if (cur && placed.get(cur.key) === k) b.classList.add('sel');
      }
      h.appendChild(d);
    } else if (step === 2) {
      h.appendChild(el('p', 'sc-sec', V.s3.pick));
      const keys = [...placed.keys()];
      if (sel && !keys.includes(sel)) keys.push(sel);
      const d = el('div', 'sc-cards');
      for (const k of keys) button(d, V.techs[card(k).tech], card(k).name, () => pickVillage(k)).classList.toggle('sel', k === sel);
      h.appendChild(d);
      const set = checks.get(sel ?? '') ?? new Set<number>();
      const cd = el('div', 'sc-cards');
      CONDITIONS.forEach((t, i) => {
        const b = button(cd, t, easy ? V.s3.hint[i]! : '', () => {
          if (set.has(i)) set.delete(i);
          else set.add(i);
          checks.set(sel ?? '', set);
          b.classList.toggle('sel', set.has(i));
          b.setAttribute('aria-pressed', String(set.has(i)));
        });
        b.classList.toggle('sel', set.has(i));
        b.setAttribute('aria-pressed', String(set.has(i)));
      });
      h.append(cd, el('p', 'sc-sec', V.s3.limitLabel));
      const inp = el('input', 'sc-input');
      inp.type = 'text';
      inp.maxLength = 80;
      inp.placeholder = V.s3.limitPh;
      inp.setAttribute('aria-label', V.s3.limitLabel);
      inp.value = limit;
      // 글을 적는 동안 걷기 단추로 읽히지 않게
      inp.addEventListener('keydown', (e) => e.stopPropagation());
      h.appendChild(inp);
      btn(h, V.s3.save, () => saveLimit(inp.value));
    } else if (step === 3) {
      villageRow(moveKeys(), (k) => moved.has(k), pickVillage);
      if (cur) {
        cellsInto(h, cur);
        h.appendChild(el('p', 'sc-count', fill(V.s4.move, { 기술: V.techs[cur.tech], 마을: cur.name })));
        if (!moved.has(cur.key))
          row(h, [
            [V.s4.yes, () => guess(true)],
            [V.s4.no, () => guess(false)]
          ]);
        else if (cur.key === 'ㅇ' || cur.key === 'ㅊ') h.appendChild(noteEl(TAILS.derived));
      }
    } else {
      const d = el('div', 'sc-cards');
      for (const r of REASON_ORDER) {
        const b = button(d, V.s5.reasons[r]!, linked.has(r) ? V.s5.slots[r]! : '', () => {
          if (linked.has(r)) return;
          reason = r;
          render();
        });
        b.classList.toggle('done', linked.has(r));
        b.classList.toggle('sel', reason === r);
      }
      h.appendChild(d);
      const gr = el('div', 'sc-grid2');
      V.s5.slots.forEach((t, i) => {
        const b = btn(gr, t, () => link(i));
        b.classList.toggle('sc-on', linked.has(i));
        b.disabled = reason < 0 || linked.has(i);
      });
      h.appendChild(gr);
    }
  }

  const wide = (): boolean => window.innerWidth / Math.max(1, window.innerHeight) >= 1.3;
  const view = frontView(f, 3.7, 2.1, 0.42);
  // 넓은 화면은 창이 오른쪽을 덮으므로 과녁을 (보는 쪽에서) 오른쪽으로 옮겨 탁자가 왼쪽 빈자리에 오게 한다
  const viewWide = frontView(f, 3.7, 2.1, 0.75);
  viewWide.target = [viewWide.pos[0], viewWide.target[1], viewWide.target[2]];
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ step, reached, easy, demo, sel, finished, read: [...read], placed: [...placed.keys()], moved: [...moved], linked: [...linked], limit, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  const exp = new Exp({
    title: V.title,
    line: V.line,
    desc: V.desc,
    view,
    orbit: [1.6, 6.5],
    note: V.note,
    build: (x: ExperienceCtx, p) => {
      levelRow(p, V.easy, V.normal, (e) => {
        easy = e;
        reset();
      });
      const stepEl = el('div', 'sc-steps');
      const steps = V.steps.map((t, i) => button(stepEl, t, '', () => i <= reached && goStep(i)));
      p.body.appendChild(stepEl);
      // 카드가 길어 창을 내려도 결과 줄이 보이게 위에 붙여 둔다
      const stick = el('div');
      Object.assign(stick.style, { position: 'sticky', top: '0', zIndex: '3', borderRadius: '10px', background: 'rgba(24,28,38,.96)', color: '#f4f2ea' });
      p.body.appendChild(stick);
      const res = resultLine(stick);
      const host = el('div');
      p.body.appendChild(host);
      const [nextB] = row(p.body, [
        [V.s1.next, next, true],
        [V.demo, startDemo],
        [UI.reset, reset]
      ]);
      ui = { steps, host, res, next: nextB! };
      const n = el('p', 'mk-exp-note');
      n.append(noteEl(TAILS.village), ' ', noteEl('size'));
      p.body.appendChild(n);
      easy = true;
      reset();
      setHook('__scVillage', hook);
      // Exp 가 기본 시점을 넣은 바로 뒤에 넓은 화면 시점으로 바꾼다
      if (wide()) queueMicrotask(() => ui && focusFit(x, viewWide));
    },
    after: (_x, p) => infoInto(p, STATIONS[s.id], C_COLOR),
    exit: () => {
      tl.cancel();
      demo = false;
      ui = null;
      rest();
      setHook('__scVillage', null);
    }
  });
  addStation(c, { id: s.id, title: V.title, pos: standPos(s, HD + 0.95), exp, reach: 2.8, bubbleY: TOP + 1.75, verb: V.verb });

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      sc.update(dt, t);
    },
    dispose() {
      exp.exit();
      setHook('__scVillage', null);
    }
  };
}
