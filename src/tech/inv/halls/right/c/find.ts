// right-find 「비슷한 발명이 있는지 찾기」 — 받침 위 모니터 틀과 「검색 창 모형」 판(지어낸 화면: 영역 단추·낱말 칸·행정 상태 단추·결과 목록), 자판, 서류 더미.
// 체험: ① 영역 ② 낱말 ③ 행정 상태(여러 개 켜고 끄기) → 「찾기」 → ④ 목록 줄 읽기. 상태가 바뀔 때마다 판을 다시 그린다.
// 실패: 낱말 없음 / 영역이 특허·실용신안이 아님(목록 빔, N2-077) / 낱말이 문제와 다름 / 행정 상태가 공개+등록이 아님(지난 서류가 섞임, N2-078).
// 쉬움: 다음에 누를 단추가 반짝인다. 시범 보기는 영역 → 낱말 → 상태 → 찾기 → 목록 첫 줄. 글은 data.ts 의 FIND(N2-075~081, N2-100·101, N1-065).

import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type Result, Exp, Board, Timeline, el, resultLine, levelRow, row, noteRow, tagPill, infoInto, setHook, frame, frontView, frontPos, world, toStatic, addStation, box, fastK, C_COLOR } from '../common';
import { FIND, STATIONS, TAGS, UI } from '../data';
import type { Slot } from '../zone';
import { FONT, roundRect } from '../../../../../musk/kit/text';

const T = FIND.exp;
type Outcome = 'none' | 'noWord' | 'empty' | 'wrongWord' | 'mixed' | 'half' | 'ok';

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, FIND.title, 1.4);
  const g = f.g;
  const M = c.M;
  const L = FIND.labels;
  // ── 모니터 틀(정적) ──
  toStatic(
    c,
    f,
    box(M.ink, [1.12, 0.74, 0.05], [0, 0.56, -0.2]),
    box(M.ink, [0.08, 0.2, 0.06], [0, 0.1, -0.22]),
    box(M.ink, [0.4, 0.02, 0.22], [0, 0.01, -0.2]),
    box(M.gray, [0.62, 0.025, 0.2], [0, 0.013, 0.12]),
    box(M.paper, [0.26, 0.03, 0.2], [0.72, 0.015, 0.05]),
    box(M.folderBlue, [0.27, 0.01, 0.21], [0.72, 0.034, 0.05])
  );
  // 자판 글쇠 줄(정적, 글자 없음)
  for (let r = 0; r < 3; r++) toStatic(c, f, box(M.white, [0.56, 0.01, 0.04], [0, 0.03, 0.06 + r * 0.055]));
  // ── 검색 창 판 ──
  let area = -1;
  let word = -1;
  const status = new Set<number>();
  let outcome: Outcome = 'none';
  let read = -1;
  let done = false;
  let easy = true;
  const screen = new Board(1024, 672, 1.04, 0.68, () => {});
  queueMicrotask(() => screen.setDraw((g2, w, h) => drawScreen(g2, w, h)));
  screen.mesh.position.set(0, 0.56, -0.17);
  g.add(screen.mesh);
  tags.add(L.screen, world(f, [0, 1.06, -0.2]), { yaw: s.yaw, color: C_COLOR });

  function drawScreen(x: CanvasRenderingContext2D, w: number, h: number): void {
    x.fillStyle = '#eef1f8';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#2c3566';
    x.fillRect(0, 0, w, 64);
    x.fillStyle = '#ffffff';
    x.font = `800 30px ${FONT}`;
    x.textBaseline = 'middle';
    x.textAlign = 'left';
    x.fillText('특허 정보 검색', 24, 33);
    x.font = `700 22px ${FONT}`;
    x.textAlign = 'right';
    x.fillText(TAGS.madeScreen, w - 20, 33);
    x.textAlign = 'left';
    // ① 영역 단추
    const btnRow = (y: number, labels: string[], on: (i: number) => boolean, head: string): void => {
      x.fillStyle = '#39406a';
      x.font = `800 24px ${FONT}`;
      x.fillText(head, 24, y + 24);
      let bx = 200;
      labels.forEach((t, i) => {
        x.font = `800 24px ${FONT}`;
        const bw = x.measureText(t).width + 36;
        x.fillStyle = on(i) ? '#3f6fd6' : '#ffffff';
        roundRect(x, bx, y, bw, 48, 10);
        x.fill();
        x.strokeStyle = '#7f8ac0';
        x.lineWidth = 2;
        x.stroke();
        x.fillStyle = on(i) ? '#ffffff' : '#2c3566';
        x.fillText(t, bx + 18, y + 25);
        bx += bw + 14;
      });
    };
    btnRow(84, T.areas, (i) => i === area, L.area.replace(' 단추', ''));
    // ② 낱말 칸
    x.fillStyle = '#39406a';
    x.fillText(L.word, 24, 172);
    x.fillStyle = '#ffffff';
    roundRect(x, 200, 148, w - 230, 48, 10);
    x.fill();
    x.strokeStyle = '#7f8ac0';
    x.stroke();
    x.fillStyle = '#1e2238';
    x.font = `700 24px ${FONT}`;
    x.fillText(word >= 0 ? T.words[word]! : '', 218, 173);
    // ③ 행정 상태
    btnRow(212, T.statuses, (i) => status.has(i), L.status.replace(' 단추', ''));
    // ④ 결과 목록
    x.fillStyle = '#39406a';
    x.font = `800 24px ${FONT}`;
    x.fillText(L.list, 24, 300);
    x.strokeStyle = '#b8bfdc';
    x.beginPath();
    x.moveTo(24, 320);
    x.lineTo(w - 24, 320);
    x.stroke();
    const list = listFor(outcome);
    if (outcome === 'empty') {
      x.fillStyle = '#8a8fa8';
      x.font = `700 24px ${FONT}`;
      x.fillText('—', 40, 356);
    }
    list.forEach((it, i) => {
      const y = 330 + i * 52;
      x.fillStyle = i === read ? 'rgba(63,111,214,.22)' : i % 2 ? '#f6f7fc' : '#ffffff';
      x.fillRect(24, y, w - 48, 48);
      x.fillStyle = '#1e2238';
      x.font = `700 24px ${FONT}`;
      x.fillText(it.t, 40, y + 25);
      x.fillStyle = it.s === '그 밖' ? '#b4382e' : '#3f6fd6';
      x.font = `800 22px ${FONT}`;
      x.textAlign = 'right';
      x.fillText(it.s, w - 40, y + 25);
      x.textAlign = 'left';
    });
  }
  /** 고른 행정 상태의 줄만(아무것도 고르지 않으면 모두) */
  const listFor = (o: Outcome): { t: string; s: string }[] =>
    o === 'ok' ? T.results : o === 'mixed' || o === 'half' ? [...T.results, ...T.old].filter((it) => !status.size || status.has(T.statuses.indexOf(it.s))) : [];

  const tl = new Timeline();
  let ui: {
    res: Result;
    areaB: HTMLButtonElement[];
    wordB: HTMLButtonElement[];
    statB: HTMLButtonElement[];
    searchB: HTMLButtonElement;
    list: HTMLElement;
  } | null = null;

  const paint = (): void => {
    screen.redraw();
    if (!ui) return;
    ui.areaB.forEach((b, i) => b.classList.toggle('ir-on', i === area));
    ui.wordB.forEach((b, i) => b.classList.toggle('ir-on', i === word));
    ui.statB.forEach((b, i) => b.classList.toggle('ir-on', status.has(i)));
    // 쉬움: 다음에 누를 단추 반짝임
    const all = [...ui.areaB, ...ui.wordB, ...ui.statB, ui.searchB];
    for (const b of all) b.classList.remove('ir-blink');
    if (easy && !done) {
      if (area !== 0) ui.areaB[0]!.classList.add('ir-blink');
      else if (word !== 0) ui.wordB[0]!.classList.add('ir-blink');
      else if (!statusOk()) {
        [0, 1].forEach((i) => !status.has(i) && ui!.statB[i]!.classList.add('ir-blink'));
        if (status.has(2)) ui.statB[2]!.classList.add('ir-blink');
      } else if (outcome !== 'ok') ui.searchB.classList.add('ir-blink');
    }
    // 목록 줄(찾은 뒤에만)
    ui.list.textContent = '';
    listFor(outcome).forEach((it, i) => {
      const b = el('button', i === read ? 'sel' : '', `${it.t} · ${it.s}`);
      b.type = 'button';
      b.addEventListener('click', () => readRow(i));
      ui!.list.appendChild(b);
    });
    if (easy && !done && outcome === 'ok') ui.list.querySelector('button')?.classList.add('ir-blink');
  };
  const statusOk = (): boolean => status.size === 2 && status.has(0) && status.has(1);
  const stale = (): void => {
    if (outcome !== 'none') {
      outcome = 'none';
      read = -1;
    }
  };
  const setArea = (i: number): void => {
    area = i;
    stale();
    paint();
  };
  const setWord = (i: number): void => {
    word = i;
    stale();
    paint();
  };
  const toggle = (i: number): void => {
    if (status.has(i)) status.delete(i);
    else status.add(i);
    stale();
    paint();
  };
  const search = (): void => {
    read = -1;
    if (word < 0) {
      outcome = 'noWord';
      ui?.res.set('bad', T.noWord);
    } else if (area !== 0) {
      outcome = 'empty';
      ui?.res.set('bad', T.wrongArea);
    } else if (word !== 0) {
      outcome = 'empty';
      ui?.res.set('bad', T.wrongWord);
    } else if (status.size === 1 && !status.has(2)) {
      outcome = 'half';
      ui?.res.set('bad', T.halfStatus);
    } else if (!statusOk()) {
      outcome = 'mixed';
      ui?.res.set('bad', T.wrongStatus);
    } else {
      outcome = 'ok';
      ui?.res.set('info', T.read);
    }
    paint();
  };
  const readRow = (i: number): void => {
    const list = listFor(outcome);
    const it = list[i];
    if (!it) return;
    read = i;
    if (outcome !== 'ok') {
      ui?.res.set('bad', outcome === 'half' ? T.halfStatus : T.wrongStatus);
    } else if (T.results[i]!.close) {
      done = true;
      ui?.res.set('ok', `${T.ok} ${T.okMore}`);
    } else ui?.res.set('info', T.readFar);
    paint();
  };
  const reset = (): void => {
    tl.cancel();
    area = -1;
    word = -1;
    status.clear();
    outcome = 'none';
    read = -1;
    done = false;
    ui?.res.set('', '');
    paint();
  };
  const demo = (): void => {
    reset();
    ui?.res.set('info', T.demo);
    tl.add(0.9, () => setArea(0));
    tl.add(0.9, () => setWord(0));
    tl.add(0.9, () => toggle(0));
    tl.add(0.6, () => toggle(1));
    tl.add(0.9, search);
    tl.add(1.0, () => readRow(0));
  };

  const view = frontView(f, 1.75, 1.05, 0.55);
  const exp = new Exp({
    title: FIND.title,
    line: FIND.line,
    desc: FIND.desc,
    view,
    orbit: [0.9, 4],
    build: (_x: ExperienceCtx, p) => {
      easy = true; // 창을 다시 열면 고르기 줄도 「쉬움」부터
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      p.text(T.how);
      p.body.appendChild(el('p', 'ir-tip', T.problem));
      p.body.appendChild(el('p', 'ir-sec', T.step[0]!));
      const areaB = row(p.body, T.areas.map((t, i) => [t, () => setArea(i)] as [string, () => void]));
      p.body.appendChild(el('p', 'ir-sec', T.step[1]!));
      const wordB = row(p.body, T.words.map((t, i) => [t, () => setWord(i)] as [string, () => void]));
      p.body.appendChild(el('p', 'ir-sec', T.step[2]!));
      const statB = row(p.body, T.statuses.map((t, i) => [t, () => toggle(i)] as [string, () => void]));
      const [searchB] = row(p.body, [[T.search, search, true]]);
      p.body.appendChild(el('p', 'ir-sec', T.step[3]!));
      const list = el('div', 'ir-cards');
      p.body.appendChild(list);
      const res = resultLine(p.body);
      row(p.body, [
        [UI.demo, demo],
        [UI.reset, reset]
      ]);
      const n = noteRow(p.body, ['simple']);
      n.prepend(tagPill(TAGS.madeScreen));
      p.body.appendChild(el('p', 'mk-exp-note', T.number));
      ui = { res, areaB, wordB, statB, searchB: searchB!, list };
      reset();
      setHook(FIND.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[FIND.id]),
    exit: () => {
      tl.cancel();
      ui = null;
      setHook(FIND.id, null);
    }
  });
  const hook = {
    state: () => ({ id: FIND.id, easy, area, word, status: [...status], outcome, read, done, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' }),
    area: (i: number) => setArea(Number(i)),
    word: (i: number) => setWord(Number(i)),
    status: (i: number) => toggle(Number(i)),
    search,
    read: (i: number) => readRow(Number(i)),
    demo
  };
  addStation(c, { id: FIND.id, title: FIND.title, pos: frontPos(f, 1.3), exp, desc: FIND.desc, bubbleY: f.top + 1.5 });

  return {
    update(dt0) {
      tl.update(dt0 * fastK());
    },
    dispose() {
      setHook(FIND.id, null);
      screen.tex.dispose();
    }
  };
}
