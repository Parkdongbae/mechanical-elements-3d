// ★ right-star 「한 물건에 든 권리 가려내기와 출원 차례 놓기」 — 둘째 구역 북쪽 출원 창구(STAR.box 안).
// 3D: 뒤쪽 나무 창구 책상, 왼쪽 둥근 받침 위 돌림판(물건 넷 중 한 판씩, 부분마다 깃발 자리), 오른쪽 낮은 「서류의 길」 탁자(역 판 Board 하나,
//     서류 카드가 역을 지나감, 심사 청구 문, 「권리가 생겨요」 깃발), 옆 갈래 길 받침, 「창작과 동시에」 칸, 변리사 안내소.
// 1마당: 부분 고르기(돌림판을 누르거나 부분 이름 단추) → 깃발 고르기. 틀리면 깃발이 되돌아오고 까닭(R-01 1·2). 의자 → 휴대 전화 → 운동화 → 음료수 병.
// 2마당: 기본 네 걸음(출원 준비 → 출원 → 심사 → 등록 → 깃발, 그림 카드는 옆 칸) → 성공하면 자세히 보기(출원 → 방식 심사 → 출원 공개 → 심사 청구 → 실체 심사
//     → 특허 결정 → 설정 등록 → 깃발 → 등록 공고). 실패 까닭(R-01 3·4·5)은 data.ts 의 STAR.two.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type Result, type View, Exp, Marker, Timeline, Board, el, btn, resultLine, levelRow, tabs, row, noteRow, tagPill, infoInto, setHook, addStation, roundPlinth, light, box, cyl, rigid, flagMesh, pickOn, focusFit, ease, fastK, colorMat, B_COLOR, FLAG_COLOR } from '../common';
import { STAR as T, STATIONS, UI, TAGS, fill, type FlagId, type StarPart } from '../data';
import { STAR as Z, type Slot } from '../zone';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { chair, phone, shoe, bottle, type StarObject } from './objects';

const ONE = T.one;
const TWO = T.two;
const [TX, TZ] = Z.turn;
const TURN_H = 0.8;
const PATH_Y = 0.86;
const PATH_X0 = Z.pathX[0];
const PATH_X1 = Z.pathX[1];
const PZ = Z.pathZ;
const FLAG_ORDER: FlagId[] = ['patent', 'utility', 'design', 'mark', 'copy'];

type StepId = 'prep' | 'file' | 'exam' | 'reg' | 'form' | 'pub' | 'sub' | 'grant' | 'set' | 'gaz';
type CardId = StepId | 'flag' | 'copy' | 'request';

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const k = c.kit;
  const col = k.collider;
  const tg = T.tags;

  // ───── 창구 책상(뒤쪽) ─────
  const desk = (x0: number, x1: number, z: number, h: number, d: number): void => {
    const top = box(M.woodDark, [x1 - x0, 0.05, d], [(x0 + x1) / 2, h, z]);
    const front = box(M.wood, [x1 - x0 - 0.04, h - 0.05, 0.04], [(x0 + x1) / 2, (h - 0.05) / 2, z + d / 2 - 0.03]);
    c.statics.add(top, front);
    col.addBox((x0 + x1) / 2, z, (x1 - x0) / 2, d / 2 + 0.05);
  };
  desk(-4.2, 4.2, -9.35, 1.05, 0.7);
  // 창구 칸막이 유리와 번호 판(글자 없음)
  for (let x = -3.2; x <= 3.4; x += 2.2) {
    c.statics.add(box(M.glass, [1.9, 0.7, 0.02], [x, 1.45, -9.6]), box(M.woodDark, [0.04, 0.8, 0.06], [x - 0.97, 1.45, -9.6]));
    c.statics.add(box(M.blue, [0.3, 0.16, 0.02], [x, 1.96, -9.58]));
  }
  // 책상 위 서류철·도장(꾸밈)
  for (let i = 0; i < 6; i++) c.statics.add(box(i % 2 ? M.folderBlue : M.paper, [0.32, 0.03, 0.24], [-3.6 + i * 1.35, 1.09, -9.3]));
  tags.add(tg.counter, [0, 2.35, -9.5], { color: B_COLOR });

  // ───── 돌림판(왼쪽) ─────
  roundPlinth(c, TX, TZ, 0.85, TURN_H, true, c.M.glowB);
  const spin = new THREE.Group();
  spin.position.set(TX, TURN_H, TZ);
  k.root.add(spin);
  const disc = cyl(colorMat(c, 0x2b3142, 0.5, 0.3), 0.78, 0.04, [0, 0.02, 0], 'y', 40);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.012, 6, 48), M.brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.04;
  spin.add(disc, rim);
  rigid([spin]);
  const objs: StarObject[] = [chair(c), phone(c), shoe(c), bottle(c)];
  objs.forEach((o, i) => {
    o.root.position.y = 0.04;
    o.root.visible = i === 0;
    spin.add(o.root);
  });
  tags.add(tg.turn, [TX, TURN_H + 1.35, TZ], { color: B_COLOR });
  light(c, [TX + 0.6, 4.9, TZ + 2.2], [TX, TURN_H + 0.4, TZ], { intensity: 190, angle: 0.4, shadow: true });

  // 꽂힌 깃발(부분 수만큼, 천 재질은 깃발 색으로 바꿈)
  const MAXP = 8;
  const planted: THREE.Group[] = [];
  for (let i = 0; i < MAXP; i++) {
    const f = flagMesh(c, FLAG_COLOR.patent!, 0.24);
    f.visible = false;
    planted.push(f);
  }
  const flagCloth = (f: THREE.Group, id: FlagId): void => {
    const ref = flagMesh(c, FLAG_COLOR[id]!, 0.24);
    (f.children[1] as THREE.Mesh).material = (ref.children[1] as THREE.Mesh).material;
  };
  // 되돌아오는 깃발(틀렸을 때 잠깐)
  const bounce = flagMesh(c, FLAG_COLOR.patent!, 0.24);
  bounce.visible = false;
  let bounceT = 0;

  // ───── 서류의 길(오른쪽 낮은 탁자) ─────
  const pathLen = PATH_X1 - PATH_X0;
  desk(PATH_X0 - 0.25, PATH_X1 + 0.25, PZ, PATH_Y - 0.03, 0.62);
  const board = new Board(2048, 300, pathLen, 0.62, () => {});
  board.mesh.rotation.x = -0.5;
  board.mesh.position.set((PATH_X0 + PATH_X1) / 2, PATH_Y + 0.29, PZ - 0.12);
  k.root.add(board.mesh);
  // 역 판 받침 다리(뒤쪽)
  for (const fx of [0.1, 0.5, 0.9]) c.statics.add(box(M.woodDark, [0.05, 0.5, 0.04], [PATH_X0 + pathLen * fx, PATH_Y + 0.25, PZ - 0.29]));
  // 서류가 지나가는 줄(판 앞)과 심사 청구 문(실체 심사 역 앞), 옆 갈래 길(실체 심사 역에서 앞으로 꺾인 판) — 자세히 보기에서만
  c.statics.add(box(colorMat(c, 0x5b6fd6, 0.6, 0), [pathLen, 0.008, 0.16], [(PATH_X0 + PATH_X1) / 2, PATH_Y + 0.004, PZ + 0.18]));
  const gateX = (): number => stopX(3, 7) - pathLen / 14;
  const sideX = stopX(3, 7);
  const gate = new THREE.Group();
  gate.add(box(M.woodDark, [0.04, 0.5, 0.03], [0, 0.25, 0.06]), box(M.woodDark, [0.04, 0.5, 0.03], [0, 0.25, 0.29]), box(M.woodDark, [0.04, 0.04, 0.26], [0, 0.5, 0.175]));
  gate.add(box(M.woodLight, [0.34, 0.03, 0.5], [sideX - gateX(), -0.02, 0.56]), box(M.woodDark, [0.05, PATH_Y - 0.03, 0.05], [sideX - gateX(), -(PATH_Y + 0.03) / 2, 0.74]));
  gate.position.set(gateX(), PATH_Y, PZ);
  k.root.add(gate);
  rigid([gate]);
  gate.visible = false;
  // 문을 막는 가로대(심사 청구 전)
  const bar = box(M.red, [0.03, 0.04, 0.2], [gateX(), PATH_Y + 0.2, PZ + 0.175]);
  bar.visible = false;
  k.root.add(bar);
  const reqFlag = flagMesh(c, 0xd6a443, 0.24);
  reqFlag.position.set(gateX(), PATH_Y + 0.52, PZ + 0.18);
  reqFlag.visible = false;
  k.root.add(reqFlag);
  // 서류 카드(움직임, 비스듬히 선 종이)
  const doc = new THREE.Group();
  doc.add(box(M.paper, [0.22, 0.012, 0.28], [0, 0, 0]), box(M.blue, [0.22, 0.006, 0.05], [0, 0.009, -0.1]), box(M.ink, [0.15, 0.004, 0.014], [0, 0.008, 0.0]), box(M.ink, [0.15, 0.004, 0.014], [0, 0.008, 0.05]));
  k.root.add(doc);
  rigid([doc]);
  doc.rotation.x = 0.95;
  /** 옆 갈래 길로 나갔다 돌아오는 시간(0 이면 쉼) */
  let sideT = 0;
  // 「권리가 생겨요」 깃발(금빛)
  const rightFlag = flagMesh(c, 0xe6b030, 0.32);
  rightFlag.visible = false;
  k.root.add(rightFlag);
  let rightFall = 0;
  // 그림 카드와 「창작과 동시에」 칸(돌림판과 길 사이)
  const asideX = -1.55;
  const asideZ = -6.55;
  c.statics.add(box(M.woodDark, [0.5, 0.82, 0.4], [asideX, 0.41, asideZ]), box(colorMat(c, FLAG_COLOR.copy!, 0.6, 0), [0.44, 0.02, 0.34], [asideX, 0.83, asideZ]));
  col.addBox(asideX, asideZ, 0.3, 0.25);
  tags.add(tg.side, [asideX, 1.25, asideZ + 0.1], { color: FLAG_COLOR.copy });
  const pic = new THREE.Group();
  pic.add(box(M.white, [0.16, 0.012, 0.2], [0, 0, 0]), box(colorMat(c, 0x7fc4b0, 0.6, 0), [0.12, 0.004, 0.08], [0, 0.008, 0.03]), box(colorMat(c, 0xffd25a, 0.6, 0), [0.04, 0.004, 0.04], [0.03, 0.009, -0.05]));
  k.root.add(pic);
  rigid([pic]);
  const picHome = new THREE.Vector3(PATH_X0 - 0.13, PATH_Y + 0.02, PZ - 0.15);
  const picAside = new THREE.Vector3(asideX, 0.85, asideZ);
  const picPos = picHome.clone();
  // 변리사 안내소(오른쪽 끝)
  const bx = 4.0;
  const bz = -5.7;
  c.statics.add(box(M.wood, [0.7, 1.0, 0.5], [bx, 0.5, bz]), box(M.woodDark, [0.8, 0.05, 0.6], [bx, 1.02, bz]), box(M.woodDark, [0.05, 1.1, 0.05], [bx - 0.37, 1.55, bz - 0.27]), box(M.woodDark, [0.05, 1.1, 0.05], [bx + 0.37, 1.55, bz - 0.27]), box(colorMat(c, 0x3f8fd6, 0.6, 0), [0.84, 0.22, 0.04], [bx, 2.1, bz - 0.27]));
  col.addBox(bx, bz, 0.42, 0.32);
  tags.add(tg.booth, [bx, 2.4, bz - 0.2], { color: B_COLOR });
  tags.add(tg.path, [(PATH_X0 + PATH_X1) / 2, 1.6, PZ - 0.25], { color: B_COLOR });
  light(c, [1.4, 4.9, -5.6], [1.4, PATH_Y, PZ], { intensity: 170, angle: 0.5 });

  const marker = new Marker(0.06);
  const tl = new Timeline();
  const view1: View = { pos: [TX + 0.3, 2.2, TZ + 2.4], target: [TX, TURN_H + 0.45, TZ] };
  const view2: View = { pos: [1.15, 3.1, PZ + 4.7], target: [1.15, PATH_Y + 0.1, PZ] };

  // ───── 상태 ─────
  let tab = 0;
  let easy = true;
  let easy2 = true;
  let x: ExperienceCtx | null = null;
  // 1마당
  let round = 0;
  let sel = '';
  const placed = new Map<string, FlagId>();
  let spinTo = 0;
  let spinA = 0;
  const roundsDone = new Set<number>();
  let oneDone = false;
  // 2마당
  let mode: 'basic' | 'adv' = 'basic';
  let passed: StepId[] = [];
  let flagged = false;
  let copied = false;
  let requested = false;
  let basicDone = false;
  let twoDone = false;
  let docX = PATH_X0;
  let docTo = PATH_X0;
  let ui: {
    res1: Result;
    res2: Result;
    head1: HTMLElement;
    parts: HTMLElement;
    flags: HTMLButtonElement[];
    next: HTMLButtonElement;
    cards: HTMLElement;
    head2: HTMLElement;
    trail: HTMLElement;
    hint: HTMLElement;
    locked: HTMLElement;
    modeBtns: HTMLButtonElement[];
    tip: HTMLElement;
  } | null = null;
  let unpick: (() => void) | null = null;

  const R = (): (typeof T.rounds)[number] => T.rounds[round]!;
  const partOf = (id: string): StarPart | undefined => R().parts.find((p) => p.id === id);
  const flagT = (id: FlagId): (typeof T.flags)[number] => T.flags.find((f) => f.id === id)!;
  const steps = (): { id: StepId; t: string; job: string }[] => (mode === 'basic' ? TWO.basic : TWO.adv) as { id: StepId; t: string; job: string }[];
  /** 자세히 보기에서 깃발이 꽂힐 차례(설정 등록 뒤) */
  const flagAfter = (): StepId => (mode === 'basic' ? 'reg' : 'set');
  function stopX(i: number, n: number): number {
    return PATH_X0 + (i + 0.5) * (pathLen / n);
  }

  // ───── 1마당 ─────
  const anchorWorld = (id: string): THREE.Vector3 | null => {
    const g = objs[round]!.parts.get(id);
    if (!g) return null;
    return (g.userData.anchor as THREE.Vector3).clone();
  };
  const paintFlags = (): void => {
    let i = 0;
    for (const f of planted) f.visible = false;
    for (const [pid, fid] of placed) {
      const a = anchorWorld(pid);
      const f = planted[i++];
      if (!a || !f) continue;
      flagCloth(f, fid);
      objs[round]!.root.add(f);
      f.position.copy(a);
      f.visible = true;
    }
  };
  const paint1 = (): void => {
    if (!ui) return;
    const r = R();
    ui.head1.textContent = fill(ONE.round, { 번: round + 1, 물건: r.name, 표시: r.tag });
    ui.parts.replaceChildren();
    for (const p of r.parts) {
      const b = el('button', '', p.label);
      b.type = 'button';
      b.dataset.part = p.id;
      if (placed.has(p.id)) {
        b.classList.add('done');
        b.textContent = `${p.label} · ${flagT(placed.get(p.id)!).t}`;
      }
      if (sel === p.id) b.classList.add('sel');
      b.addEventListener('click', () => pickPart(p.id));
      ui.parts.appendChild(b);
    }
    ui.flags.forEach((b, i) => {
      const f = T.flags[i]!;
      b.replaceChildren(el('b', '', f.t));
      if (easy) b.append(el('small', '', f.rule));
    });
    const done = roundsDone.has(round);
    ui.next.disabled = !done || round === T.rounds.length - 1;
  };
  const pickPart = (id: string): void => {
    if (!partOf(id) || placed.has(id)) return;
    sel = id;
    marker.hide();
    ui?.res1.set('info', fill(ONE.picked, { 부분: partOf(id)!.label }));
    paint1();
  };
  const reason = (p: StarPart, f: FlagId): string => {
    if ((p.kind === 'mark' && f === 'design') || (p.kind === 'shape' && f === 'mark')) return ONE.wrongMarkShape;
    if (p.kind === 'art') return ONE.wrongArt;
    if (R().id === 'chair' && f === 'copy') return ONE.wrongChairCopy;
    return fill(ONE.wrongOther, { 까닭: flagT(p.ok[0]!).hint });
  };
  const putFlag = (f: FlagId): void => {
    if (!sel) {
      ui?.res1.set('info', ONE.pick);
      return;
    }
    const p = partOf(sel)!;
    const a = anchorWorld(sel);
    if (!p.ok.includes(f)) {
      ui?.res1.set('bad', reason(p, f));
      if (a) {
        marker.at(objs[round]!.root, [a.x, a.y, a.z]);
        flagCloth(bounce, f);
        objs[round]!.root.add(bounce);
        bounce.position.copy(a);
        bounce.visible = true;
        bounceT = 0.8;
      }
      return;
    }
    marker.hide();
    placed.set(sel, f);
    const why = p.ok.length > 1 ? T.bothHint : flagT(f).hint;
    sel = '';
    paintFlags();
    if (placed.size === R().parts.length) {
      roundsDone.add(round);
      if (roundsDone.size === T.rounds.length) {
        oneDone = true;
        ui?.res1.set('ok', `${fill(ONE.good, { 까닭: why })} ${ONE.ok}`);
      } else ui?.res1.set('ok', `${fill(ONE.good, { 까닭: why })} ${fill(ONE.roundDone, { 물건: R().name })}`);
    } else ui?.res1.set('ok', fill(ONE.good, { 까닭: why }));
    paint1();
  };
  const setRound = (i: number): void => {
    tl.cancel();
    round = Math.max(0, Math.min(T.rounds.length - 1, i));
    objs.forEach((o, j) => (o.root.visible = j === round));
    placed.clear();
    roundsDone.delete(round);
    sel = '';
    // 새 물건은 늘 앞쪽부터 보이게
    spinTo = 0;
    spinA = 0;
    marker.hide();
    bounce.visible = false;
    paintFlags();
    ui?.res1.set('', '');
    paint1();
  };
  const reset1 = (): void => {
    roundsDone.clear();
    oneDone = false;
    setRound(0);
  };
  const demo1 = (): void => {
    reset1();
    ui?.res1.set('info', ONE.demo);
    tl.add(0.8, () => pickPart('tilt'));
    tl.add(1.0, () => putFlag('patent'));
    tl.add(1.2, () => pickPart('arm'));
    tl.add(1.0, () => putFlag('utility'));
  };

  // ───── 2마당 ─────
  const expectNext = (): CardId | null => {
    const st = steps();
    const last = passed[passed.length - 1];
    if (last === flagAfter() && !flagged) return 'flag';
    if (passed.length === st.length) return null;
    return st[passed.length]!.id;
  };
  const docStop = (): void => {
    const n = steps().length;
    docTo = passed.length ? stopX(passed.length - 1, n) : PATH_X0 - 0.12;
  };
  const cardList = (): { id: CardId; t: string }[] => {
    const st = steps().map((s) => ({ id: s.id as CardId, t: s.t }));
    const extra: { id: CardId; t: string }[] = [{ id: 'flag', t: TWO.flag }];
    if (mode === 'basic') extra.push({ id: 'copy', t: TWO.copyCard });
    else extra.push({ id: 'request', t: TWO.request });
    // 섞어 놓기(고정 차례 — 늘 같은 섞임)
    const all = [...st, ...extra];
    const order = mode === 'basic' ? [2, 4, 0, 5, 3, 1] : [3, 7, 1, 5, 8, 0, 6, 2, 4];
    return order.map((i) => all[i]!).filter(Boolean);
  };
  const paint2 = (): void => {
    if (!ui) return;
    const st = steps();
    ui.head2.textContent = mode === 'basic' ? TWO.basicHead : TWO.advHead;
    ui.modeBtns[1]!.disabled = !basicDone;
    ui.modeBtns.forEach((b, i) => b.classList.toggle('ir-on', (i === 0) === (mode === 'basic')));
    // 지나온 역 줄
    ui.trail.replaceChildren();
    st.forEach((s, i) => {
      const done = i < passed.length;
      const sp = el('span', done ? 'fill' : '');
      sp.append(el('b', '', done ? s.t : easy2 ? `${i + 1}` : '?'));
      if (easy2 && done) sp.append(el('small', '', `${i + 1}`));
      if (done && s.id === flagAfter() && flagged) sp.classList.add('flag');
      ui!.trail.appendChild(sp);
    });
    // 고를 카드
    const nx = expectNext();
    ui.cards.replaceChildren();
    for (const cd of cardList()) {
      const used = (passed as CardId[]).includes(cd.id) || (cd.id === 'flag' && flagged) || (cd.id === 'copy' && copied) || (cd.id === 'request' && requested);
      const b = el('button', used ? 'done' : '', cd.t);
      b.type = 'button';
      b.disabled = used;
      b.dataset.card = cd.id;
      if (easy2 && !used && (cd.id === nx || (nx === 'sub' && !requested && cd.id === 'request'))) b.classList.add('ir-blink');
      b.addEventListener('click', () => pick(cd.id));
      ui.cards.appendChild(b);
    }
    ui.locked.style.display = basicDone ? 'none' : '';
    ui.hint.textContent = easy2 && nx && nx !== 'flag' ? `${passed.length + 1}. ${st[passed.length]!.job}` : '';
    gate.visible = mode === 'adv';
    bar.visible = mode === 'adv' && !requested;
    reqFlag.visible = mode === 'adv' && requested;
    board.redraw();
  };
  const dropFlag = (text: string): void => {
    rightFlag.visible = true;
    rightFlag.position.set(docTo + 0.18, PATH_Y + 0.01, PZ + 0.18);
    rightFall = 1;
    ui?.res2.set('bad', text);
  };
  const finish2 = (): void => {
    if (mode === 'basic') {
      if (!copied) {
        ui?.res2.set('info', TWO.needCopy);
        return;
      }
      basicDone = true;
      ui?.res2.set('ok', `${TWO.flagHere} ${TWO.basicOk}`);
    } else {
      twoDone = true;
      ui?.res2.set('ok', `${TWO.ok} ${T.result}`);
    }
    paint2();
  };
  const pick = (id: CardId): void => {
    if (twoDone && mode === 'adv') return;
    marker.hide();
    const nx = expectNext();
    const last = passed[passed.length - 1];
    if (id === 'copy') {
      copied = true;
      ui?.res2.set('info', TWO.copyAside);
      paint2();
      if (nx === null && flagged) finish2();
      return;
    }
    if (id === 'request') {
      if (!passed.includes('file')) {
        ui?.res2.set('bad', TWO.requestEarly);
        return;
      }
      requested = true;
      ui?.res2.set('info', `${TWO.requestOk} ${TWO.requestJob}`);
      paint2();
      return;
    }
    if (id === 'flag') {
      if (nx === 'flag') {
        flagged = true;
        rightFall = 0;
        rightFlag.visible = true;
        rightFlag.position.set(docTo + 0.18, PATH_Y + 0.01, PZ + 0.18);
        rightFlag.rotation.set(0, 0, 0);
        ui?.res2.set('ok', TWO.flagHere);
        paint2();
        if (expectNext() === null) finish2();
        return;
      }
      if (last === 'file' || last === 'form') dropFlag(TWO.flagAfterFile);
      else if (last === 'pub') dropFlag(TWO.flagAfterPub);
      else dropFlag(TWO.flagEarly);
      return;
    }
    // 역 카드
    if (id === nx) {
      if (id === 'sub' && !requested) {
        ui?.res2.set('bad', TWO.noRequest);
        marker.at(k.root, [gateX(), PATH_Y + 0.2, PZ + 0.2]);
        return;
      }
      passed.push(id);
      docStop();
      const st = steps().find((s) => s.id === id)!;
      ui?.res2.set('info', fill(TWO.passed, { 역: st.t, 할일: st.job }));
      paint2();
      if (expectNext() === null) finish2();
      return;
    }
    if (mode === 'adv' && last === 'file' && nx === 'form') ui?.res2.set('bad', TWO.formWrong);
    else ui?.res2.set('bad', TWO.wrongOrder);
    const ni = passed.length;
    marker.at(k.root, [stopX(Math.min(ni, steps().length - 1), steps().length), PATH_Y + 0.15, PZ]);
  };
  const reset2 = (m: 'basic' | 'adv' = mode): void => {
    tl.cancel();
    mode = m;
    passed = [];
    flagged = false;
    copied = false;
    requested = false;
    if (m === 'adv') twoDone = false;
    rightFlag.visible = false;
    rightFall = 0;
    marker.hide();
    docStop();
    ui?.res2.set('', '');
    paint2();
  };
  const demo2 = (): void => {
    reset2('basic');
    ui?.res2.set('info', TWO.demo);
    for (const id of ['prep', 'file', 'exam', 'reg', 'flag'] as CardId[]) tl.add(1.0, () => pick(id));
  };

  // ───── 길 판 그리기 ─────
  function drawPath(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = '#1d2238';
    roundRect(g, 0, 0, w, h, 30);
    g.fill();
    const st = steps();
    const n = st.length;
    const cw = w / n;
    st.forEach((s, i) => {
      const done = i < passed.length;
      const x0 = i * cw + 10;
      g.fillStyle = done ? css(B_COLOR) : 'rgba(255,255,255,0.08)';
      roundRect(g, x0, 40, cw - 20, h - 80, 22);
      g.fill();
      if (done && flagged && s.id === flagAfter()) {
        g.strokeStyle = '#e6b030';
        g.lineWidth = 10;
        roundRect(g, x0, 40, cw - 20, h - 80, 22);
        g.stroke();
      }
      g.fillStyle = done ? '#ffffff' : '#c9d2f2';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      let fs = n > 5 ? 84 : 100;
      g.font = `900 ${fs}px ${FONT}`;
      const label = done || easy2 ? (done ? s.t : `${i + 1}`) : '?';
      while (fs > 30 && g.measureText(label).width > cw - 64) g.font = `900 ${--fs}px ${FONT}`;
      g.fillText(label, x0 + (cw - 20) / 2, h / 2);
      if (i < n - 1) {
        g.fillStyle = '#e6c46a';
        g.font = `900 50px ${FONT}`;
        g.fillText('→', (i + 1) * cw, h / 2);
      }
    });
  }

  board.setDraw(drawPath);

  // ───── 체험 ─────
  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: view1,
    orbit: [1.2, 10],
    build: (xx, p) => {
      x = xx;
      const [p1, p2] = tabs(p, T.tabs, (i) => {
        tab = i;
        marker.hide();
        focusFit(xx, i === 0 ? view1 : view2, 0.8);
      });
      tab = 0; // 창은 늘 1마당부터 열린다(2마당에서 나갔다 들어오면 돌림판 누르기가 듣지 않던 것)
      easy = true;
      easy2 = true;
      // 1마당
      levelRow(
        p,
        ONE.easy,
        ONE.normal,
        (e) => {
          easy = e;
          paint1();
        },
        p1
      );
      p1.appendChild(el('p', '', ONE.how));
      const head1 = el('p', 'ir-sec');
      p1.appendChild(head1);
      const parts = el('div', 'ir-cards');
      p1.appendChild(parts);
      const fb = el('div', 'ir-bins');
      const flags = FLAG_ORDER.map((id) => {
        const b = el('button');
        b.type = 'button';
        b.dataset.flag = id;
        b.style.borderColor = css(FLAG_COLOR[id]!);
        b.addEventListener('click', () => putFlag(id));
        fb.appendChild(b);
        return b;
      });
      p1.appendChild(fb);
      const res1 = resultLine(p1);
      const r1 = row(p1, [
        [ONE.spin, () => (spinTo += Math.PI / 2)],
        [UI.next, () => setRound(round + 1), true]
      ]);
      row(p1, [
        [UI.demo, demo1],
        [UI.reset, reset1]
      ]);
      const n1 = noteRow(p1, ['simple', 'size']);
      n1.append(tagPill(TAGS.textbook), tagPill(TAGS.made));
      // 2마당
      const modeRow = el('div', 'ir-row');
      const modeBtns = [btn(modeRow, TWO.basicHead, () => reset2('basic')), btn(modeRow, TWO.advHead, () => basicDone && reset2('adv'))];
      levelRow(
        p,
        TWO.easy,
        TWO.normal,
        (e) => {
          easy2 = e;
          paint2();
        },
        p2
      );
      p2.appendChild(modeRow);
      const locked = el('p', 'mk-exp-note', TWO.advLocked);
      p2.appendChild(locked);
      p2.appendChild(el('p', '', TWO.how));
      const head2 = el('p', 'ir-sec');
      p2.appendChild(head2);
      const trail = el('div', 'ir-path');
      p2.appendChild(trail);
      const hint = el('p', 'mk-exp-note');
      p2.appendChild(hint);
      const cards = el('div', 'ir-cards');
      p2.appendChild(cards);
      const res2 = resultLine(p2);
      const tip = el('div', 'ir-tip');
      row(p2, [
        [
          TWO.sideBtn,
          () => {
            tip.textContent = TWO.side;
            // 실체 심사 역에 있을 때만 서류가 옆 갈래로 나갔다 돌아온다
            if (mode === 'adv' && passed[passed.length - 1] === 'sub') sideT = 1;
          }
        ],
        [TWO.boothBtn, () => (tip.textContent = TWO.booth)]
      ]);
      p2.appendChild(tip);
      row(p2, [
        [UI.demo, demo2],
        [UI.reset, () => reset2()]
      ]);
      noteRow(p2, ['simple']);
      ui = { res1, res2, head1, parts, flags, next: r1[1]!, cards, head2, trail, hint, locked, modeBtns, tip };
      unpick = pickOn(c, [objs[0]!.root, objs[1]!.root, objs[2]!.root, objs[3]!.root], (hit) => {
        for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
          const id = o.userData.part as string | undefined;
          if (id) {
            if (tab === 0) pickPart(id);
            return;
          }
        }
      });
      if (oneDone) reset1(); // 네 판을 다 마치고 다시 열면 첫 판부터
      else paint1();
      reset2('basic');
      setHook(T.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[T.id]),
    exit: () => {
      tl.cancel();
      marker.hide();
      unpick?.();
      unpick = null;
      ui = null;
      x = null;
      setHook(T.id, null);
    }
  });
  void x;
  const hook = {
    state: () => ({
      id: T.id,
      tab,
      easy,
      round,
      sel,
      placed: [...placed.entries()],
      roundsDone: [...roundsDone],
      oneDone,
      mode,
      passed: [...passed],
      flagged,
      copied,
      requested,
      basicDone,
      twoDone,
      kind: (tab === 0 ? ui?.res1.kind() : ui?.res2.kind()) ?? '',
      text: (tab === 0 ? ui?.res1.el.textContent : ui?.res2.el.textContent) ?? ''
    }),
    part: (id: string) => pickPart(String(id)),
    flag: (id: string) => putFlag(String(id) as FlagId),
    plant: (a: string) => {
      const [pid, fid] = String(a).split(',');
      pickPart(pid!);
      putFlag(fid as FlagId);
    },
    round: (i: number) => setRound(Number(i)),
    solveRound: () => {
      for (const p of R().parts) if (!placed.has(p.id)) {
        pickPart(p.id);
        putFlag(p.ok[0]!);
      }
    },
    tab: (i: number) => {
      tab = Number(i);
    },
    mode: (m: string) => reset2(m === 'adv' ? 'adv' : 'basic'),
    pick: (id: string) => pick(String(id) as CardId),
    demo1,
    demo2
  };
  addStation(c, { id: T.id, title: T.title, pos: s.pos, exp, desc: T.desc, verb: T.verb, reach: 3.0, bubbleY: 2.4 });

  return {
    update(dt0, t) {
      const dt = dt0 * fastK();
      tl.update(dt);
      marker.update(t);
      spinA = ease(spinA, spinTo, dt, 4);
      spin.rotation.y = spinA;
      if (bounceT > 0) {
        bounceT -= dt;
        bounce.position.y += dt * 0.25;
        bounce.rotation.z = Math.min(0.9, (0.8 - bounceT) * 1.5);
        if (bounceT <= 0) bounce.visible = false;
      }
      docX = ease(docX, docTo, dt, 3);
      if (sideT > 0) sideT = Math.max(0, sideT - dt / 2.6);
      const out = Math.sin(Math.PI * sideT);
      doc.position.set(sideT > 0 ? docX + (sideX - docX) * Math.min(1, out * 2) : docX, PATH_Y + 0.13, PZ + 0.18 + Math.max(0, out - 0.5) * 0.9);
      if (rightFall > 0) {
        rightFall = Math.max(0, rightFall - dt * 1.2);
        rightFlag.rotation.z = (1 - rightFall) * 1.45;
        if (rightFall === 0) rightFlag.visible = false;
      }
      const target = copied ? picAside : picHome;
      picPos.lerp(target, 1 - Math.exp(-4 * dt));
      pic.position.copy(picPos);
      pic.position.y += copied && picPos.distanceTo(picAside) > 0.05 ? Math.sin((picPos.distanceTo(picAside) / picHome.distanceTo(picAside)) * Math.PI) * 0.4 : 0;
      gate.position.x = gateX();
    },
    dispose() {
      unpick?.();
      setHook(T.id, null);
    }
  };
}
