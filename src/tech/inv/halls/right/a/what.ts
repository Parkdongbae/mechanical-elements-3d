// right-what 「지식재산과 지식재산권」 — 받침 위 왼쪽 「보호와 공개 저울」(기둥 + 들보 + 접시 둘: 보호·공개), 오른쪽 방패와 그 아래 카드 칸 넷, 열린 책, 권리 카드 더미.
// 체험 ㄱ 「권리가 주는 것 연결하기」: 카드 넷을 방패 아래에 놓는다. 「남의 것을 마음대로 써요」 카드는 되돌아온다(N2-004).
// 체험 ㄴ 「보호와 공개 저울 맞추기」: 카드 셋을 접시에 올리고 「저울 보기」. 공개 접시가 비면 보호 쪽으로 기운다(N2-008). 시범 보기는 하나씩 올려 수평에 닿는다.
// 글은 data.ts 의 WHAT(N2-001~009).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type Result, type Sorter, Exp, Marker, Timeline, el, resultLine, levelRow, tabs, row, sorter, noteRow, infoInto, setHook, frame, frontView, frontPos, world, addStation, box, cyl, rigid, ease, fastK, A_COLOR } from '../common';
import { WHAT, STATIONS, UI } from '../data';
import type { Slot } from '../zone';

const T = WHAT.exp;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, WHAT.title, 1.3, true);
  const g = f.g;
  const M = c.M;
  const L = WHAT.labels;
  // ── 저울(왼쪽) ──
  const scale = new THREE.Group();
  scale.position.set(-0.45, 0, 0);
  g.add(scale);
  const base = new THREE.Group();
  base.add(box(M.woodDark, [0.5, 0.04, 0.3], [0, 0.02, 0]), cyl(M.brass, 0.018, 0.62, [0, 0.33, 0], 'y', 10), cyl(M.brass, 0.04, 0.04, [0, 0.66, 0], 'z', 12));
  scale.add(base);
  rigid([base]);
  const beam = new THREE.Group();
  beam.position.set(0, 0.66, 0);
  beam.add(box(M.brass, [0.74, 0.024, 0.024], [0, 0, 0.03]));
  scale.add(beam);
  const pans: THREE.Group[] = [];
  const stacks: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const pan = new THREE.Group();
    pan.position.set(sx * 0.34, 0.66, 0.03);
    for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
      const ch = cyl(M.steel, 0.003, 0.22, [Math.cos(a) * 0.05, -0.11, Math.sin(a) * 0.05], 'y', 4);
      ch.rotation.set(Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22);
      pan.add(ch);
    }
    pan.add(cyl(M.brass, 0.1, 0.014, [0, -0.22, 0], 'y', 24));
    const stack = box(M.paper, [0.1, 0.012, 0.07], [0, -0.205, 0]);
    stack.visible = false;
    pan.add(stack);
    stacks.push(stack);
    scale.add(pan);
    rigid([pan], [stack]);
    pans.push(pan);
  }
  // 접시 이름표
  tags.add(L.protect, worldOf(f, [-0.45 - 0.34, 0.2, 0.2]), { yaw: s.yaw, color: 0x3f6fd6 });
  tags.add(L.open, worldOf(f, [-0.45 + 0.34, 0.2, 0.2]), { yaw: s.yaw, color: 0xd9682f });
  // ── 방패 + 카드 칸 넷(오른쪽) ──
  const sh = new THREE.Shape();
  sh.moveTo(-0.16, 0.2);
  sh.lineTo(0.16, 0.2);
  sh.lineTo(0.16, 0.02);
  sh.quadraticCurveTo(0.15, -0.14, 0, -0.22);
  sh.quadraticCurveTo(-0.15, -0.14, -0.16, 0.02);
  sh.closePath();
  const shieldGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false, curveSegments: 8 });
  const shield = new THREE.Mesh(shieldGeo, c.P.get('ir:shield', () => new THREE.MeshStandardMaterial({ color: 0x5b6fd6, metalness: 0.4, roughness: 0.4, emissive: 0x1a2260, emissiveIntensity: 0.4 })));
  shield.position.set(0.5, 0.78, -0.1);
  c.statics.add(placed(f, shield));
  const post = cyl(M.woodDark, 0.015, 0.56, [0.5, 0.28, -0.12], 'y', 8);
  c.statics.add(placed(f, post));
  const slotCards: THREE.Mesh[] = [];
  for (let k = 0; k < 4; k++) {
    const x = 0.26 + k * 0.16;
    c.statics.add(placed(f, box(M.ink, [0.13, 0.004, 0.09], [x, 0.004, 0.12])));
    const card = box(M.paper, [0.12, 0.006, 0.08], [x, 0.012, 0.12]);
    card.visible = false;
    g.add(card);
    slotCards.push(card);
  }
  // 열린 책 + 카드 더미(꾸밈)
  const bookL = box(M.paper, [0.16, 0.012, 0.2], [-0.06, 0.02, 0.18]);
  bookL.rotation.z = 0.12;
  const bookR = box(M.paper, [0.16, 0.012, 0.2], [0.1, 0.02, 0.18]);
  bookR.rotation.z = -0.12;
  c.statics.add(placed(f, box(M.folderRed, [0.34, 0.01, 0.22], [0.02, 0.006, 0.18])), placed(f, bookL), placed(f, bookR));
  for (let k = 0; k < 5; k++) c.statics.add(placed(f, box(k % 2 ? M.paper : M.white, [0.12, 0.008, 0.08], [0.88, 0.006 + k * 0.009, -0.18])));
  tags.add(L.shield, worldOf(f, [0.5, 1.05, -0.1]), { yaw: s.yaw, color: A_COLOR });
  tags.add(L.book, worldOf(f, [0.04, 0.07, 0.42]), { yaw: s.yaw, color: A_COLOR });

  const marker = new Marker(0.06);
  const tl = new Timeline();
  // ── 상태 ──
  let tab = 0;
  let easy = true;
  /** 접시에 올린 카드: 카드 번호 → 접시(0 보호, 1 공개) */
  const onPan = new Map<number, number>();
  let tilt = 0;
  let tiltTo = 0;
  let aDone = false;
  let bDone = false;
  let ui: { resA: Result; resB: Result; sort: Sorter; panBtns: HTMLButtonElement[]; cardBtns: HTMLButtonElement[] } | null = null;
  let selB = -1;

  const panTilt = (): number => {
    const a = [...onPan.values()].filter((v) => v === 0).length;
    const b = [...onPan.values()].filter((v) => v === 1).length;
    // 보호 쪽 카드 하나, 공개 쪽 카드 둘이 다 올라가면 수평(체험용 저울)
    return Math.max(-0.32, Math.min(0.32, (a * 2 - b) * 0.14));
  };
  const paintB = (): void => {
    if (!ui) return;
    ui.cardBtns.forEach((b, i) => {
      b.classList.toggle('sel', selB === i);
      b.classList.toggle('done', onPan.has(i));
      b.disabled = onPan.has(i);
    });
    for (const k of [0, 1]) {
      const n = [...onPan.values()].filter((v) => v === k).length;
      stacks[k]!.visible = n > 0;
      stacks[k]!.scale.y = Math.max(1, n);
    }
  };
  const resetB = (): void => {
    tl.cancel();
    onPan.clear();
    selB = -1;
    tiltTo = 0.0;
    bDone = false;
    marker.hide();
    ui?.resB.set('', '');
    paintB();
  };
  const putOnPan = (card: number, pan: number): void => {
    if (card < 0) {
      ui?.resB.set('info', UI.pickCard);
      return;
    }
    if (onPan.has(card)) return;
    if (T.bCards[card]!.pan !== pan) {
      ui?.resB.set('bad', T.bWrongPan);
      marker.at(scale, [pan ? 0.34 : -0.34, 0.5, 0.15]);
      return;
    }
    marker.hide();
    onPan.set(card, pan);
    selB = -1;
    tiltTo = panTilt();
    ui?.resB.set('info', T.bCards[card]!.t);
    paintB();
  };
  const weigh = (): void => {
    const open = [...onPan.values()].filter((v) => v === 1).length;
    // 빈 저울은 기울지 않는다
    if (!onPan.size) {
      ui?.resB.set('info', T.bMore);
      return;
    }
    if (open === 0) {
      // 공개 접시가 비면 보호 쪽으로 기운다
      tiltTo = 0.32;
      marker.at(scale, [0.34, 0.5, 0.15]);
      ui?.resB.set('bad', T.bEmpty);
      return;
    }
    if (onPan.size < T.bCards.length) {
      ui?.resB.set('info', T.bMore);
      return;
    }
    tiltTo = 0;
    marker.hide();
    bDone = true;
    ui?.resB.set('ok', T.bOk);
  };
  const demoB = (): void => {
    resetB();
    ui?.resB.set('info', T.demo);
    T.bCards.forEach((cd, i) => tl.add(1.0, () => putOnPan(i, cd.pan)));
    tl.add(0.9, weigh);
  };
  const shownSlots = (): void => {
    const st = ui?.sort.state();
    const n = st ? Object.keys(st.placed).length : 0;
    slotCards.forEach((m, k) => (m.visible = k < n));
  };

  const view = frontView(f, 2.35, 1.3, 0.4);
  const exp = new Exp({
    title: WHAT.title,
    line: WHAT.line,
    desc: WHAT.desc,
    view,
    orbit: [0.9, 4],
    build: (_x: ExperienceCtx, p) => {
      easy = true; // 창을 다시 열면 고르기 줄도 「쉬움」부터
      tab = 0;
      const [pa, pb] = tabs(p, T.tabs, (i) => (tab = i));
      // ㄱ
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        ui?.sort.setEasy(e);
      }, pa);
      pa.appendChild(el('p', '', T.aHow));
      const resA = resultLine(pa);
      const cards = [...T.aCards.map((t, i) => ({ id: `a${i}`, label: t, ok: ['shield'] })), { id: 'x', label: T.aWrongCard, ok: [] as string[] }];
      // 섞어 놓기(틀린 카드는 둘째 자리)
      cards.splice(1, 0, cards.pop()!);
      const sort = sorter(
        pa,
        {
          bins: [{ id: 'shield', label: T.aBin, slots: 4 }],
          cards,
          res: resA,
          judge: (card) => (card.ok.length ? { ok: true, text: T.aGood } : { ok: false, text: T.aWrong }),
          retireWrong: (card) => card.ok.length === 0,
          onPlace: () => shownSlots(),
          onDone: () => {
            aDone = true;
            resA.set('ok', T.aOk);
          }
        },
        { pick: UI.pickCard, left: T.aSlots, meaning: UI.meaning }
      );
      row(pa, [[UI.reset, () => {
        sort.reset();
        aDone = false;
        resA.set('', '');
        shownSlots();
      }]]);
      // ㄴ
      pb.appendChild(el('p', '', T.bHow));
      const cr = el('div', 'ir-cards');
      const cardBtns = T.bCards.map((cd, i) => {
        const b = el('button', '', cd.t);
        b.type = 'button';
        b.addEventListener('click', () => {
          selB = selB === i ? -1 : i;
          paintB();
        });
        cr.appendChild(b);
        return b;
      });
      pb.appendChild(cr);
      const panBtns = row(pb, T.bPans.map((t, k) => [t, () => putOnPan(selB, k)] as [string, () => void]));
      row(pb, [[T.bWeigh, weigh, true]]);
      const resB = resultLine(pb);
      row(pb, [
        [UI.demo, demoB],
        [UI.reset, resetB]
      ]);
      ui = { resA, resB, sort, panBtns, cardBtns };
      noteRow(p.body, ['simple', 'size']);
      sort.setEasy(easy);
      resetB();
      setHook(WHAT.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[WHAT.id]),
    exit: () => {
      tl.cancel();
      marker.hide();
      ui = null;
      setHook(WHAT.id, null);
    }
  });
  const hook = {
    state: () => ({
      id: WHAT.id,
      tab,
      easy,
      aDone,
      bDone,
      tilt: Math.round(tilt * 100) / 100,
      onPan: [...onPan.entries()],
      sort: ui?.sort.state(),
      kind: (tab === 0 ? ui?.resA.kind() : ui?.resB.kind()) ?? '',
      text: (tab === 0 ? ui?.resA.el.textContent : ui?.resB.el.textContent) ?? ''
    }),
    placeA: (a: string) => {
      const [card, bin] = String(a).split(',');
      ui?.sort.place(card!, bin!);
    },
    pan: (a: string) => {
      const [card, pan] = String(a).split(',').map(Number);
      putOnPan(card!, pan!);
    },
    weigh,
    demoB
  };
  addStation(c, { id: WHAT.id, title: WHAT.title, pos: frontPos(f, 1.3), exp, desc: WHAT.desc, bubbleY: f.top + 1.4 });

  return {
    update(dt0, t) {
      const dt = dt0 * fastK();
      tl.update(dt);
      marker.update(t);
      tilt = ease(tilt, tiltTo, dt, 4);
      beam.rotation.z = tilt;
      // 접시는 들보 끝을 따라 오르내리고 늘 바로 선다
      pans.forEach((pan, i) => {
        const sx = i === 0 ? -1 : 1;
        pan.position.set(sx * 0.34 * Math.cos(tilt), 0.66 + sx * 0.34 * Math.sin(tilt), 0.03);
      });
    },
    dispose() {
      setHook(WHAT.id, null);
    }
  };
}

/** 모형 좌표의 메시를 바깥(정적 묶음) 좌표로 옮겨 놓는다 */
function placed(f: { g: THREE.Group }, m: THREE.Mesh): THREE.Mesh {
  f.g.updateMatrix();
  m.updateMatrix();
  m.applyMatrix4(f.g.matrix);
  return m;
}

const worldOf = world;
