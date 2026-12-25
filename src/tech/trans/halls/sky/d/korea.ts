// sky-korea 「우리나라의 하늘」 — 받침 위 「금강호」 모형(엔진 하나 · 날개가 위아래 두 겹 · 1인승 — T2-187, 단순하게 그린 모형이라 크기·만든 나라·기종은 보이지 않는다).
// 나무 뼈대와 천을 씌운 두 겹 날개, 날개 사이 버팀대, 앞쪽 엔진 덮개와 나무 프로펠러(돎), 한 사람이 앉는 조종석, 바퀴 둘과 꼬리 받침.
// 체험(체험용이 아닌 사실만 — T2-185 · T2-187 · T2-189 · T2-190):
//  ① 연표 카드 세 장(1922년 12월 10일 여의도 비행 / 1948년 민간 항공사가 세워짐 / 1948년 10월 30일 서울~부산 노선)을 빠른 해부터 칸에 놓는다.
//  ② 「금강호」는 어떤 비행기였는지 맞는 것을 모두 고른다(엔진 하나 · 엔진 둘 · 날개 위아래 두 겹 · 1인승).
//  「확인하기」: 차례가 틀리면 서울~부산 노선 까닭 글, 고른 것이 틀리면 금강호 까닭 글, 모두 맞으면 성공 글. 쉬움은 칸마다 「제일 먼저 / 그다음 / 마지막」 안내가 보인다.
//  시범: 카드를 차례로 놓고 맞는 것을 고른 뒤 확인한다. 「처음부터」는 카드·고른 것·글을 처음으로 되돌린다.
// 사진은 쓰지 않는다(판정: 금강호 사진은 자유 라이선스가 아니면 쓰지 않는다 — 실물처럼 보이는 그림도 만들지 않는다).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, el, rod, resultLine, levelRow, infoInto, light, slotView, D_COLOR } from '../common';
import { KOREA, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { base, register, devState, ensureDCss, cardRow, btnRow, shuffled, type CardRow } from './kit';

const E = KOREA.exp;
const Y = 0.46; // 몸통 가운데 높이

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const b = base(c, s);
  const { top, root, fixed } = b;
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    fixed.add(o);
  };
  // 몸통(앞이 굵고 꼬리로 가늘어짐) · 엔진 덮개 · 조종석
  add(new THREE.CylinderGeometry(0.1, 0.025, 1.3, 18).rotateZ(Math.PI / 2), M.cloth, 0.2, Y, 0);
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 18).rotateZ(Math.PI / 2), M.brass, -0.5, Y, 0);
  add(new THREE.CylinderGeometry(0.06, 0.12, 0.06, 18).rotateZ(Math.PI / 2), M.steelDark, -0.64, Y, 0);
  add(new THREE.BoxGeometry(0.22, 0.045, 0.15), M.woodDark, 0.12, Y + 0.095, 0);
  add(new THREE.BoxGeometry(0.03, 0.07, 0.14), M.glass, -0.02, Y + 0.14, 0);
  add(new THREE.BoxGeometry(0.06, 0.05, 0.1), M.wood, 0.18, Y + 0.12, 0);
  // 두 겹 날개와 앞 뼈대 · 버팀대
  add(new THREE.BoxGeometry(0.32, 0.018, 1.4), M.cloth, -0.22, Y + 0.3, 0);
  add(new THREE.BoxGeometry(0.32, 0.018, 1.28), M.cloth, -0.22, Y - 0.03, 0);
  for (const yy of [Y + 0.3, Y - 0.03]) add(new THREE.BoxGeometry(0.022, 0.026, yy === Y + 0.3 ? 1.4 : 1.28), M.wood, -0.375, yy, 0);
  for (const z of [-0.62, -0.3, 0.3, 0.62]) {
    for (const x of [-0.13, -0.33]) fixed.add(rod([x, Y - 0.03, z * 0.95], [x, Y + 0.3, z], 0.009, M.wood, 6));
  }
  for (const z of [-0.07, 0.07]) fixed.add(rod([-0.28, Y + 0.08, z], [-0.28, Y + 0.3, z * 2.4], 0.011, M.wood, 6));
  // 꼬리(수직 · 수평)와 꼬리 받침
  add(new THREE.BoxGeometry(0.22, 0.24, 0.014), M.cloth, 0.82, Y + 0.12, 0);
  add(new THREE.BoxGeometry(0.2, 0.014, 0.48), M.cloth, 0.76, Y + 0.025, 0);
  fixed.add(rod([0.86, Y - 0.01, 0], [0.96, 0.03, 0], 0.011, M.wood, 6));
  // 바퀴 둘 · 굵은 굴대 · 다리
  for (const z of [-0.26, 0.26]) {
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 20).rotateX(Math.PI / 2), M.tire, -0.25, 0.1, z);
    fixed.add(rod([-0.2, Y - 0.08, z * 0.25], [-0.25, 0.1, z], 0.011, M.wood, 6));
    fixed.add(rod([-0.3, Y - 0.08, z * 0.25], [-0.25, 0.1, z], 0.011, M.wood, 6));
  }
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.52, 6).rotateX(Math.PI / 2), M.woodDark, -0.25, 0.1, 0);
  // 프로펠러(돎)
  const propG = new THREE.Group();
  propG.position.set(-0.68, Y, 0);
  propG.add(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.64, 0.055), M.wood));
  root.add(propG);

  // 이름표(정적 한 판): 부품은 가는 선으로 잇는다
  const L = KOREA.labels;
  const t = (text: string, lx: number, ly: number, to: number): void => {
    tags.add(text, b.W(lx, ly, 0.0), { yaw: s.yaw, color: D_COLOR });
    add(new THREE.BoxGeometry(0.006, ly - 0.07 - to, 0.006), M.steelDark, lx, to + (ly - 0.07 - to) / 2, 0);
  };
  t(L.engine, -0.55, 1.22, Y + 0.12);
  t(L.wings, -0.2, 1.5, Y + 0.32);
  t(L.seat, 0.35, 1.22, Y + 0.15);
  tags.add(L.wheels, b.W(0.08, 0.1, 0.42), { yaw: s.yaw, color: D_COLOR }); // 바퀴 옆(바퀴를 가리지 않게)
  tags.add(KOREA.title, b.W(0, 1.85, 0), { yaw: s.yaw, color: D_COLOR });
  const c0 = b.W(0, 0, 0);
  light(c, [c0[0] + b.fx * 2.2, 5.2, c0[2] + b.fz * 2.2], [c0[0], top + 0.6, c0[2]], { intensity: 170, angle: 0.42 });

  // ───── 상태 ─────
  let easy = true;
  let demoT = -1;
  let spin = 2;
  let cardsUi: CardRow | null = null;
  let res: ReturnType<typeof resultLine> | null = null;
  let tip: HTMLElement | null = null;
  const traitOn: boolean[] = E.traits.map(() => false);
  const traitBtns: HTMLButtonElement[] = [];
  const order = shuffled(3, 4); // 카드 더미가 정답 차례로 놓이지 않게(시드 5 는 0·1·2 그대로였음)
  const HINTS = [E.hint1, E.hint2, E.hint3];
  const paintTraits = (): void => traitBtns.forEach((bt, i) => bt.classList.toggle('sk-on', traitOn[i]!));
  const changed = (): void => {
    res?.set('', '');
    cardsUi?.mark([]);
  };
  const judge = (): void => {
    const ok = cardsUi!.placed().map((ci, i) => ci === i);
    cardsUi!.mark(ok);
    const want = [true, false, true, true]; // 엔진 하나 · 엔진 둘 · 날개 위아래 두 겹 · 1인승
    if (ok.some((v) => !v)) res?.set('bad', E.failOrder);
    else if (traitOn.some((v, i) => v !== want[i])) res?.set('bad', E.failTrait);
    else res?.set('ok', E.success);
  };
  const reset = (): void => {
    demoT = -1;
    cardsUi?.reset();
    traitOn.fill(false);
    paintTraits();
    res?.set('', '');
    if (tip) tip.textContent = '';
  };
  const exp = new Exp({
    title: KOREA.title,
    line: KOREA.line,
    desc: KOREA.desc,
    view: ((v) => ({ pos: v.pos, target: b.W(-0.1, 0.62, 0) }))(slotView(s, top, 3.6, 1.45)),
    orbit: [1.4, 6.5],
    build: (_x: ExperienceCtx, p) => {
      ensureDCss();
      levelRow(p, E.easy, E.normal, (e) => {
        easy = e;
        reset();
        cardsUi?.hints(easy ? (si) => HINTS[si]! : null);
      });
      p.text(E.how);
      cardsUi = cardRow(p, { cards: E.cards, order, poolLabel: E.poolLabel, slotLabel: E.slotLabel, onChange: changed });
      cardsUi.hints((si) => HINTS[si]!);
      p.body.appendChild(el('div', 'sk-sec2', E.traitLabel));
      const row = el('div', 'sk-pool');
      E.traits.forEach((tx, i) => {
        const bt = el('button', 'sk-card', tx);
        bt.type = 'button';
        bt.addEventListener('click', () => {
          demoT = -1;
          traitOn[i] = !traitOn[i];
          paintTraits();
          changed();
        });
        traitBtns.push(bt);
        row.appendChild(bt);
      });
      p.body.appendChild(row);
      p.button(
        E.check,
        () => {
          demoT = -1;
          judge();
        },
        true
      );
      tip = el('div', 'sk-tip');
      p.body.appendChild(tip);
      res = resultLine(p.body);
      btnRow(p, [
        [
          UI.demo,
          () => {
            reset();
            demoT = 0;
            if (tip) tip.textContent = E.demo;
          }
        ],
        [UI.reset, reset]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      reset();
    },
    after: (_x, p) => infoInto(p, STATIONS[KOREA.id], D_COLOR),
    update: (dt) => {
      if (demoT < 0) return;
      const prev = demoT;
      demoT += dt;
      const hit = (a: number): boolean => prev < a && demoT >= a;
      for (let k = 0; k < 3; k++) if (hit(0.6 + k * 0.7)) cardsUi?.put(k, k);
      for (const [i, at] of [
        [0, 3.0],
        [2, 3.6],
        [3, 4.2]
      ] as [number, number][]) {
        if (hit(at)) {
          traitOn[i] = true;
          paintTraits();
        }
      }
      if (hit(5.0)) {
        judge();
        demoT = -1;
      }
    },
    exit: () => {
      demoT = -1;
    }
  });
  register(c, s, b, { title: KOREA.title, desc: KOREA.desc, exp, bubble: 1.9 });
  devState('__skyKorea', () => ({ easy, placed: cardsUi?.placed() ?? [], traits: traitOn.slice(), res: res?.kind() ?? '', text: res?.el.textContent ?? '' }));
  return {
    update(dt) {
      spin += ((demoT >= 0 || res?.kind() === 'ok' ? 18 : 3) - spin) * Math.min(1, dt * 2);
      propG.rotation.x += spin * dt;
    },
    dispose() {
      exp.exit();
    }
  };
}
