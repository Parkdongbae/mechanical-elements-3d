// right-types 「산업재산권 네 갈래」 — 받침 위 왼쪽 전화기 세 대(송화기·수화기가 따로 있는 막대형, 하나로 합친 손 수화기형, 여러 가지 모양 둘)와
// 이름표 자리(빈 판), 오른쪽 권리 상자 넷(특허권·실용신안권·디자인권·상표권 — 맞는 카드가 들어가면 뚜껑이 열린다).
// 체험 「네 갈래 가르기」: 카드 일곱 장 → 상자 넷. 방법 카드를 실용신안에(N2-017), 이름 카드를 디자인에(N2-020·022), 수학 공식(N2-013)은 되돌아온다.
// 시범 보기: 전화기 세 대가 특허·실용신안·디자인 상자 위로 차례로 옮겨 가요. 글은 data.ts 의 TYPES(N2-010~026, N2-033).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type Result, type Sorter, type SortCard, type SortBin, Exp, Marker, Timeline, el, resultLine, levelRow, row, sorter, noteRow, tagPill, infoInto, setHook, frame, frontView, frontPos, world, toStatic, addStation, box, cyl, rigid, ease, fastK, colorMat, A_COLOR, FLAG_COLOR } from '../common';
import { TYPES, STATIONS, UI, TAGS } from '../data';
import type { Slot } from '../zone';

const T = TYPES.exp;
/** 상자 가운데 x(모형 좌표), 앞뒤 z, 크기 */
const BOX_X = [0.12, 0.42, 0.72, 1.02];
const BOX_Z = 0.05;
const BW = 0.26;
const BH = 0.2;
/** 전화기 세 대 자리(모형 좌표) */
const PHONE_HOME: [number, number, number][] = [
  [-1.0, 0, -0.15],
  [-0.66, 0, -0.15],
  [-0.3, 0, -0.15]
];
/** 카드 id → 전화기 번호 */
const PHONE_OF: Record<string, number> = { phone: 0, onehand: 1, shapes: 2 };

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, TYPES.title, 1.3, true);
  const g = f.g;
  const M = c.M;
  const L = TYPES.labels;
  const black = colorMat(c, 0x1c1c20, 0.4, 0.3);
  const cream = colorMat(c, 0xe9dfc8, 0.6, 0.05);
  const red = M.red;
  const teal = colorMat(c, 0x2f9e8f, 0.45, 0.2);

  // ── 전화기 셋(따로 움직이는 묶음 — 시범 보기·맞힘 때 상자 위로 옮긴다) ──
  const phones: THREE.Group[] = [];
  {
    // ① 막대형: 둥근 발 + 기둥 + 위의 송화기(나팔) + 걸이에 건 수화기(따로)
    const p = new THREE.Group();
    p.add(cyl(black, 0.07, 0.03, [0, 0.015, 0], 'y', 20), cyl(black, 0.014, 0.28, [0, 0.17, 0], 'y', 10));
    const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.018, 0.05, 16), black);
    mouth.rotation.x = Math.PI / 2;
    mouth.position.set(0, 0.32, 0.03);
    p.add(mouth, box(M.brass, [0.04, 0.01, 0.01], [0.03, 0.27, 0]));
    const ear = cyl(black, 0.016, 0.1, [0.075, 0.24, 0], 'y', 10);
    p.add(ear, cyl(black, 0.022, 0.025, [0.075, 0.18, 0], 'y', 12));
    phones.push(p);
  }
  {
    // ② 송화기와 수화기를 하나로 합친 손 수화기형: 몸통 + 다이얼 판 + 받침 위 수화기 막대
    const p = new THREE.Group();
    p.add(box(black, [0.18, 0.07, 0.14], [0, 0.035, 0]), cyl(cream, 0.04, 0.008, [0, 0.074, 0.03], 'y', 20));
    for (const dx of [-0.05, 0.05]) p.add(box(black, [0.02, 0.04, 0.02], [dx, 0.09, -0.04]));
    p.add(box(black, [0.2, 0.025, 0.035], [0, 0.12, -0.04]));
    for (const dx of [-0.095, 0.095]) p.add(cyl(black, 0.022, 0.03, [dx, 0.105, -0.04], 'y', 12));
    phones.push(p);
  }
  {
    // ③ 여러 가지 모양: 둥근 몸의 빨간 전화기 + 납작한 청록 전화기
    const p = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), red);
    dome.position.set(-0.04, 0, 0.02);
    p.add(dome, box(red, [0.12, 0.02, 0.03], [-0.04, 0.07, 0.02]));
    p.add(box(teal, [0.08, 0.03, 0.12], [0.07, 0.015, -0.03]), box(teal, [0.02, 0.02, 0.1], [0.1, 0.04, -0.03]));
    phones.push(p);
  }
  phones.forEach((p, i) => {
    p.position.set(...PHONE_HOME[i]!);
    g.add(p);
  });
  rigid(phones);
  // 이름표 자리(빈 판, 지어낸 보기)
  toStatic(c, f, box(M.ink, [0.3, 0.012, 0.12], [-0.65, 0.006, 0.32]), box(M.brass, [0.26, 0.004, 0.08], [-0.65, 0.014, 0.32]));
  tags.add(L.plate, world(f, [-0.65, 0.14, 0.36]), { yaw: s.yaw, color: A_COLOR });
  tags.add(L.phone1, world(f, [-0.84, 0.5, -0.15]), { yaw: s.yaw, color: A_COLOR });
  tags.add(L.phone2, world(f, [-0.56, 0.34, -0.15]), { yaw: s.yaw, color: A_COLOR });
  tags.add(L.phone3, world(f, [-0.32, 0.2, -0.15]), { yaw: s.yaw, color: A_COLOR });

  // ── 권리 상자 넷(몸통은 정적, 뚜껑은 경첩 묶음) ──
  const lids: THREE.Group[] = [];
  const lidOpen = [0, 0, 0, 0];
  T.bins.forEach((bn, i) => {
    const mat = colorMat(c, FLAG_COLOR[bn.id]!, 0.55, 0.15);
    const x = BOX_X[i]!;
    const t = 0.012;
    toStatic(
      c,
      f,
      box(mat, [BW, t, BW], [x, t / 2, BOX_Z]),
      box(mat, [BW, BH, t], [x, BH / 2, BOX_Z - BW / 2]),
      box(mat, [BW, BH, t], [x, BH / 2, BOX_Z + BW / 2]),
      box(mat, [t, BH, BW], [x - BW / 2, BH / 2, BOX_Z]),
      box(mat, [t, BH, BW], [x + BW / 2, BH / 2, BOX_Z])
    );
    const hinge = new THREE.Group();
    hinge.position.set(x, BH, BOX_Z - BW / 2);
    const lid = box(mat, [BW + 0.01, 0.014, BW + 0.01], [0, 0.007, BW / 2]);
    hinge.add(lid);
    g.add(hinge);
    lids.push(hinge);
    tags.add(bn.t, world(f, [x, 0.07, BOX_Z + BW / 2 + (i % 2 ? 0.28 : 0.1)]), { yaw: s.yaw, color: FLAG_COLOR[bn.id] });
  });
  tags.add(L.boxes, world(f, [0.57, 0.62, BOX_Z]), { yaw: s.yaw, color: A_COLOR });

  const marker = new Marker(0.07);
  const tl = new Timeline();
  /** 전화기 목표 자리(모형 좌표) */
  const phoneTo: [number, number, number][] = PHONE_HOME.map((p) => [...p] as [number, number, number]);
  let easy = true;
  let done = false;
  let demo = false;
  let ui: { res: Result; sort: Sorter } | null = null;

  const binIndex = (id: string): number => T.bins.findIndex((b) => b.id === id);
  const resetAll = (): void => {
    tl.cancel();
    demo = false;
    done = false;
    marker.hide();
    for (let i = 0; i < 4; i++) lidOpen[i] = 0;
    PHONE_HOME.forEach((p, i) => (phoneTo[i] = [...p] as [number, number, number]));
    ui?.sort.reset();
    ui?.res.set('', '');
  };
  const judge = (card: SortCard, bin: SortBin): { ok: boolean; text: string } => {
    const cd = T.cards.find((x) => x.id === card.id)!;
    if (card.ok.includes(bin.id)) return { ok: true, text: cd.why };
    if (card.id === 'math') return { ok: false, text: `${T.wrongMath} ${T.mathDone}` };
    if ((card.id === 'make' || card.id === 'call') && bin.id === 'utility') return { ok: false, text: T.wrongMethod };
    if (card.id === 'name' && bin.id === 'design') return { ok: false, text: T.wrongName };
    return { ok: false, text: T.wrongOther };
  };
  const onPlace = (card: SortCard, bin: SortBin, ok: boolean): void => {
    const bi = binIndex(bin.id);
    if (!ok) {
      marker.at(g, [BOX_X[bi]!, BH + 0.12, BOX_Z + 0.05]);
      return;
    }
    marker.hide();
    lidOpen[bi] = 1;
    const pi = PHONE_OF[card.id];
    if (pi !== undefined) phoneTo[pi] = [BOX_X[bi]!, BH + 0.02, BOX_Z];
  };
  const startDemo = (): void => {
    resetAll();
    demo = true;
    ui?.res.set('info', T.demo);
    tl.add(1.0, () => ui?.sort.place('phone', 'patent'));
    tl.add(1.3, () => ui?.sort.place('onehand', 'utility'));
    tl.add(1.3, () => ui?.sort.place('shapes', 'design'));
    tl.add(1.0, () => {
      demo = false;
      ui?.res.set('info', T.demo);
    });
  };

  const view = frontView(f, 2.35, 1.3, 0.3, 0.0);
  const exp = new Exp({
    title: TYPES.title,
    line: TYPES.line,
    desc: TYPES.desc,
    view,
    orbit: [0.9, 4],
    build: (_x: ExperienceCtx, p) => {
      easy = true; // 창을 다시 열면 고르기 줄도 「쉬움」부터
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        ui?.sort.setEasy(e);
      });
      p.body.appendChild(el('p', '', T.how));
      const res = resultLine(p.body);
      const sort = sorter(
        p.body,
        {
          bins: T.bins.map((b) => ({ id: b.id, label: b.t, hint: b.hint })),
          cards: T.cards.map((cd) => ({ id: cd.id, label: cd.t, ok: [...cd.ok] })),
          res,
          judge,
          onPlace,
          retireWrong: (card) => card.ok.length === 0,
          hintMode: 'button',
          onDone: () => {
            done = true;
            res.set('ok', T.ok);
          }
        },
        { pick: UI.pickCard, left: UI.left, meaning: UI.meaning }
      );
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetAll]
      ]);
      ui = { res, sort };
      const n = noteRow(p.body, ['simple', 'size']);
      n.append(tagPill(`전화기 세 대: ${TAGS.textbook}`), tagPill(`이름표: ${TAGS.made}`));
      sort.setEasy(easy);
      resetAll();
      setHook(TYPES.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[TYPES.id]),
    exit: () => {
      tl.cancel();
      marker.hide();
      ui = null;
      setHook(TYPES.id, null);
    }
  });
  const hook = {
    state: () => ({
      id: TYPES.id,
      easy,
      done,
      demo,
      lids: [...lidOpen],
      sort: ui?.sort.state(),
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? ''
    }),
    /** place('카드id,상자id') — 상자 id: patent · utility · design · mark */
    place: (a: string) => {
      const [card, bin] = String(a).split(',');
      ui?.sort.place(card!, bin!);
    },
    demo: startDemo,
    reset: resetAll
  };
  addStation(c, { id: TYPES.id, title: TYPES.title, pos: frontPos(f, 1.3), exp, desc: TYPES.desc, bubbleY: f.top + 1.4 });

  return {
    update(dt0, t) {
      const dt = dt0 * fastK();
      tl.update(dt);
      marker.update(t);
      lids.forEach((h, i) => (h.rotation.x = ease(h.rotation.x, -lidOpen[i]! * 1.9, dt, 5)));
      phones.forEach((p, i) => {
        const to = phoneTo[i]!;
        p.position.set(ease(p.position.x, to[0], dt, 4), ease(p.position.y, to[1], dt, 4), ease(p.position.z, to[2], dt, 4));
        const k = to[0] === PHONE_HOME[i]![0] ? 1 : 0.7;
        p.scale.setScalar(ease(p.scale.x, k, dt, 4));
      });
    },
    dispose() {
      setHook(TYPES.id, null);
    }
  };
}
