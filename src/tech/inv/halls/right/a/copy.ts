// right-copy 「저작권은 언제 생길까」 — 받침 위 「권리가 생기는 때 시간 줄」(막대 + 기둥 넷: 창작 → 출원 → 심사 → 등록, 쉬움에서만 낱말 판이 보임),
// 깃발 둘(산업재산권·저작권 — 앞 오른쪽 깃발 꽂이에 서 있다가 맞는 기둥 위로 옮겨 선다), 뒤쪽에 그림(작은 이젤)과 노래 악보.
// 체험 「권리가 생기는 때」: 깃발 → 자리. 저작권 깃발을 창작 밖에(N2-029), 산업재산권 깃발을 등록 밖에(N2-011) 꽂으면 깃발이 되돌아온다.
// 시범 보기: 그림을 그린 순간 저작권 깃발이 서고, 등록 칸에서 산업재산권 깃발이 서요. 글은 data.ts 의 COPY(N2-027~033, N2-092).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type Result, type Sorter, type SortCard, type SortBin, Exp, Marker, Timeline, Board, el, resultLine, levelRow, row, sorter, noteRow, infoInto, setHook, frame, frontView, frontPos, world, toStatic, addStation, box, cyl, flagMesh, ease, fastK, colorMat, A_COLOR, FLAG_COLOR } from '../common';
import { COPY, STATIONS, UI, fill } from '../data';
import { FONT } from '../../../../../musk/kit/text';
import type { Slot } from '../zone';

const T = COPY.exp;
/** 기둥 x(모형 좌표)와 높이, 시간 줄 z */
const POST_X = [-0.84, -0.28, 0.28, 0.84];
const POST_H = 0.32;
const LINE_Z = 0.05;
/** 깃발 꽂이 자리(모형 좌표) */
const HOLD: [number, number, number][] = [
  [1.02, 0.03, 0.38],
  [1.1, 0.03, 0.46]
];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, COPY.title, 1.2, true);
  const g = f.g;
  const M = c.M;
  const L = COPY.labels;
  // ── 시간 줄: 막대 + 기둥 넷 + 화살 끝 ──
  toStatic(c, f, box(M.woodDark, [1.86, 0.03, 0.05], [0, 0.015, LINE_Z]));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 12), M.woodDark);
  tip.rotation.z = -Math.PI / 2;
  tip.position.set(0.97, 0.02, LINE_Z);
  toStatic(c, f, tip);
  POST_X.forEach((x) => toStatic(c, f, cyl(M.brass, 0.012, POST_H, [x, POST_H / 2, LINE_Z], 'y', 10), cyl(M.ink, 0.035, 0.02, [x, 0.04, LINE_Z], 'y', 16)));
  // 쉬움에서만 보이는 낱말 판(기둥 앞, 받침 위에 비스듬히)
  const words = new Board(1024, 96, 1.9, 0.18, (gg, w, h) => {
    gg.fillStyle = 'rgba(24,22,40,0.88)';
    gg.fillRect(0, 0, w, h);
    gg.fillStyle = '#f4f2fb';
    gg.font = `900 52px ${FONT}`;
    gg.textAlign = 'center';
    gg.textBaseline = 'middle';
    T.slots.forEach((t, i) => gg.fillText(t, ((POST_X[i]! + 0.95) / 1.9) * w, h / 2));
  });
  words.mesh.rotation.x = -1.0;
  words.mesh.position.set(0, 0.06, LINE_Z + 0.2);
  g.add(words.mesh);
  // ── 그림(작은 이젤) + 노래 악보(뒤쪽, 창작 쪽) ──
  const easelL = box(M.woodLight, [0.015, 0.34, 0.015], [-0.98, 0.17, -0.42]);
  easelL.rotation.z = 0.12;
  const easelR = box(M.woodLight, [0.015, 0.34, 0.015], [-0.78, 0.17, -0.42]);
  easelR.rotation.z = -0.12;
  toStatic(c, f, easelL, easelR, box(M.white, [0.22, 0.17, 0.012], [-0.88, 0.25, -0.4]));
  toStatic(c, f, box(colorMat(c, 0x3f8fd6, 0.7, 0), [0.2, 0.06, 0.004], [-0.88, 0.2, -0.392]), box(colorMat(c, 0xe0a83a, 0.7, 0), [0.05, 0.05, 0.004], [-0.83, 0.29, -0.391]), box(colorMat(c, 0x35a387, 0.7, 0), [0.07, 0.04, 0.004], [-0.93, 0.25, -0.391]));
  const sheet = box(M.paper, [0.26, 0.004, 0.18], [-0.5, 0.004, -0.42]);
  const lines: THREE.Mesh[] = [];
  for (let k = 0; k < 5; k++) lines.push(box(M.ink, [0.22, 0.002, 0.003], [-0.5, 0.008, -0.48 + k * 0.03]));
  for (let k = 0; k < 4; k++) lines.push(box(M.ink, [0.014, 0.006, 0.012], [-0.58 + k * 0.05, 0.01, -0.47 + (k % 3) * 0.03]));
  toStatic(c, f, sheet, ...lines);
  // 깃발 꽂이
  toStatic(c, f, box(M.ink, [0.2, 0.03, 0.18], [1.06, 0.015, 0.42]));
  tags.add(L.art, world(f, [-0.88, 0.48, -0.4]), { yaw: s.yaw, color: A_COLOR });
  tags.add(L.score, world(f, [-0.5, 0.16, -0.4]), { yaw: s.yaw, color: A_COLOR });
  tags.add(L.line, world(f, [0, 0.62, LINE_Z]), { yaw: s.yaw, color: A_COLOR });
  // ── 깃발 둘(움직임) ──
  const flags = T.flags.map((fl) => {
    const m = flagMesh(c, FLAG_COLOR[fl.id]!, 0.28);
    g.add(m);
    return m;
  });
  flags.forEach((m, i) => m.position.set(...HOLD[i]!));
  tags.add(L.flagI, world(f, [0.95, 0.52, 0.42]), { yaw: s.yaw, color: FLAG_COLOR.ind });
  tags.add(L.flagC, world(f, [0.95, 0.39, 0.42]), { yaw: s.yaw, color: A_COLOR });

  const marker = new Marker(0.06);
  const tl = new Timeline();
  const flagTo: [number, number, number][] = HOLD.map((p) => [...p] as [number, number, number]);
  /** 틀린 자리에서 잠깐 떴다 돌아오는 때(초) */
  const bounce = [0, 0];
  let easy = true;
  let done = false;
  let ui: { res: Result; sort: Sorter } | null = null;

  const resetAll = (): void => {
    tl.cancel();
    done = false;
    marker.hide();
    HOLD.forEach((p, i) => (flagTo[i] = [...p] as [number, number, number]));
    bounce[0] = bounce[1] = 0;
    ui?.sort.reset();
    ui?.res.set('', '');
  };
  const flagIdx = (id: string): number => T.flags.findIndex((x) => x.id === id);
  const judge = (card: SortCard, bin: SortBin): { ok: boolean; text: string } => {
    const fl = T.flags[flagIdx(card.id)]!;
    if (card.ok.includes(bin.id)) return { ok: true, text: `${fl.t}: ${T.good}` };
    return { ok: false, text: card.id === 'copy' ? T.copyWrong : T.indWrong };
  };
  const onPlace = (card: SortCard, bin: SortBin, ok: boolean): void => {
    const fi = flagIdx(card.id);
    const si = Number(bin.id.slice(1));
    if (ok) {
      marker.hide();
      flagTo[fi] = [POST_X[si]! + (fi ? 0.0 : 0.0), POST_H, LINE_Z];
    } else {
      // 깃발이 그 자리로 갔다가 떨어져 꽂이로 돌아온다
      flagTo[fi] = [POST_X[si]!, POST_H + 0.06, LINE_Z];
      bounce[fi] = 0.9;
      marker.at(g, [POST_X[si]!, POST_H + 0.08, LINE_Z + 0.06]);
    }
  };
  const startDemo = (): void => {
    resetAll();
    ui?.res.set('info', T.demo);
    tl.add(1.2, () => ui?.sort.place('copy', 's0'));
    tl.add(1.6, () => ui?.sort.place('ind', 's3'));
  };

  const view = frontView(f, 2.65, 1.3, 0.3);
  const exp = new Exp({
    title: COPY.title,
    line: COPY.line,
    desc: COPY.desc,
    view,
    orbit: [0.9, 4],
    build: (_x: ExperienceCtx, p) => {
      easy = true; // 창을 다시 열면 고르기 줄도 「쉬움」부터
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        words.mesh.visible = e;
        ui?.sort.setEasy(e);
      });
      p.body.appendChild(el('p', '', T.how));
      const res = resultLine(p.body);
      const sort = sorter(
        p.body,
        {
          bins: T.slots.map((t, i) => ({ id: `s${i}`, label: fill(T.slotName, { 번: i + 1 }), hint: t })),
          cards: T.flags.map((fl) => ({ id: fl.id, label: fl.t, ok: [`s${fl.ok}`] })),
          res,
          judge,
          onPlace,
          hintMode: 'easy',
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
      noteRow(p.body, ['simple', 'size']);
      sort.setEasy(easy);
      words.mesh.visible = easy;
      resetAll();
      setHook(COPY.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[COPY.id]),
    exit: () => {
      tl.cancel();
      marker.hide();
      words.mesh.visible = true;
      ui = null;
      setHook(COPY.id, null);
    }
  });
  const hook = {
    state: () => ({
      id: COPY.id,
      easy,
      done,
      flags: flagTo.map((p) => p.map((v) => Math.round(v * 100) / 100)),
      sort: ui?.sort.state(),
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? ''
    }),
    /** place('깃발id,자리id') — 깃발: ind · copy, 자리: s0 창작 · s1 출원 · s2 심사 · s3 등록 */
    place: (a: string) => {
      const [card, bin] = String(a).split(',');
      ui?.sort.place(card!, bin!);
    },
    demo: startDemo,
    reset: resetAll
  };
  addStation(c, { id: COPY.id, title: COPY.title, pos: frontPos(f, 1.3), exp, desc: COPY.desc, bubbleY: f.top + 1.3 });

  return {
    update(dt0, t) {
      const dt = dt0 * fastK();
      tl.update(dt);
      marker.update(t);
      flags.forEach((m, i) => {
        if (bounce[i]! > 0) {
          bounce[i] = Math.max(0, bounce[i]! - dt);
          if (bounce[i] === 0) flagTo[i] = [...HOLD[i]!] as [number, number, number];
        }
        const to = flagTo[i]!;
        m.position.set(ease(m.position.x, to[0], dt, 5), ease(m.position.y, to[1], dt, 5), ease(m.position.z, to[2], dt, 5));
        // 틀린 자리에서는 기울며 떨어진다
        m.rotation.z = ease(m.rotation.z, bounce[i]! > 0 ? 0.9 : 0, dt, 6);
      });
    },
    dispose() {
      setHook(COPY.id, null);
    }
  };
}
