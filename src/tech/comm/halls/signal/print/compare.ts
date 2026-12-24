// signal-type-compare 직지와 구텐베르크 견주기: 연도 막대 위에 네 가지(필승의 흙 활자·『직지』·구텐베르크의 인쇄기·그의 성서)를 나란히 놓아 보기만 해요(영향 관계·우열은 말하지 않음).
// 쉬움: 손잡이를 끌어 네 칸을 차례로 켜요. 보통: 카드를 골라 막대 자리에 놓아요. 「틀 하나로 몇 개」: 밀랍 틀(깨면 없어짐) ↔ 손 주형(다시 열고 닫음). 손 주형은 분해 보기로 열어 봐요.
import * as THREE from 'three';
import { type Ctx, type TagBag, B_COLOR, Demo, OK_COLOR, addNote, addStation, light, levelChoice, subHead, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { TX } from './text';
import { PExp, statusTop, type Part, box, btnRow, cyl, easelAt, loc, mergePieces, mesh, panelView, stand } from './util';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { photoFrame, photosFor } from '../../../../shared/photo';
import { COMM_PHOTOS } from '../../../photos';

const S = TEXT.typeCompare;
const T = TX.cmp;
const SLOT = SLOTS['signal-type-compare']!;
const MX = [-1.05, -0.35, 0.35, 1.05];

export function buildCompareType(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  const PH = 0.85;
  woodPlinth(c, px, pz, 1.5, 0.65, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  const clayM = c.P.get('sg:clay', () => new THREE.MeshStandardMaterial({ color: 0x9a6b45, roughness: 0.95 }));
  const typeM = c.P.get('sg:typeMetal', () => new THREE.MeshStandardMaterial({ color: 0x9a9da3, roughness: 0.35, metalness: 0.85 }));
  const leadM = c.P.get('sg:lead', () => new THREE.MeshStandardMaterial({ color: 0x6f7378, roughness: 0.5, metalness: 0.7 }));
  const waxM = c.P.get('sg:wax', () => new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.55 }));

  // 연도 막대(앞) — 눈금이 고르지 않아요
  box(2.8, 0.05, 0.14, M.woodLight, 0, 0.04, 0.45, st);
  box(2.85, 0.015, 0.16, M.brass, 0, 0.07, 0.45, st);
  // 자리 표지 넷(InstancedMesh 하나)
  const offC = new THREE.Color(0x3a3028);
  const onC = new THREE.Color(OK_COLOR);
  const dots = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16), new THREE.MeshStandardMaterial({ roughness: 0.5 }), 4);
  const d0 = new THREE.Object3D();
  MX.forEach((x, i) => {
    d0.position.set(x, 0.09, 0.45);
    d0.updateMatrix();
    dots.setMatrixAt(i, d0.matrix);
    dots.setColorAt(i, offC);
  });
  dyn.add(dots);
  const handle = mesh(new THREE.BoxGeometry(0.1, 0.1, 0.2), M.brass, MX[0]!, 0.12, 0.45, dyn);

  // ── 넷의 모형(정적) ──
  // 1 필승의 흙 활자: 구운 흙 덩이 몇 개
  for (let i = 0; i < 3; i++) box(0.09, 0.14, 0.09, clayM, MX[0]! - 0.12 + i * 0.12, 0.09, -0.02, st);
  // 2 직지 방식: 크기가 고르지 않은 쇠 활자 셋 + 깨진 밀랍 틀 조각
  [[-0.14, 0.1, 0.12], [0.0, 0.15, 0.1], [0.13, 0.12, 0.14]].forEach(([dx, h, w], i) => box(w!, h!, 0.1 + i * 0.01, typeM, MX[1]! + dx!, 0.06 + h! / 2, -0.02, st));
  box(0.3, 0.05, 0.2, clayM, MX[1]!, 0.05, 0.16, st);
  // 3 구텐베르크의 인쇄기: 나무 틀 + 나사 + 누르는 판
  box(0.07, 0.62, 0.07, M.wood, MX[2]! - 0.17, 0.35, -0.02, st);
  box(0.07, 0.62, 0.07, M.wood, MX[2]! + 0.17, 0.35, -0.02, st);
  box(0.42, 0.07, 0.1, M.wood, MX[2]!, 0.64, -0.02, st);
  box(0.42, 0.18, 0.28, M.woodLight, MX[2]!, 0.15, -0.02, st);
  cyl(0.025, 0.025, 0.4, M.iron, MX[2]!, 0.46, -0.02, st, 10);
  box(0.26, 0.03, 0.2, M.iron, MX[2]!, 0.3, -0.02, st);
  const bar = box(0.5, 0.025, 0.025, M.wood, MX[2]!, 0.58, -0.02, st);
  bar.rotation.y = 0.5;
  // 4 성서: 책 한 권
  box(0.34, 0.07, 0.24, M.hanji, MX[3]!, 0.095, -0.02, st);
  box(0.36, 0.03, 0.26, M.clothDark, MX[3]!, 0.045, -0.02, st);
  box(0.36, 0.03, 0.26, M.clothDark, MX[3]!, 0.145, -0.02, st);

  // ── 틀 하나로 몇 개(뒤) ──
  const BZ = -0.42;
  // 밀랍 틀(깨면 없어짐): 흙 덩이 + 안쪽 활자 하나
  const waxLump = mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), clayM, -0.62, 0.1, BZ, dyn);
  const waxShard = mesh(
    mergePieces([
      { geo: new THREE.BoxGeometry(0.08, 0.05, 0.07), p: [-0.1, 0.03, 0.05], r: [0, 0.4, 0.2] },
      { geo: new THREE.BoxGeometry(0.07, 0.05, 0.08), p: [0.1, 0.03, -0.04], r: [0.3, 0.2, 0] },
      { geo: new THREE.BoxGeometry(0.06, 0.04, 0.06), p: [0.0, 0.03, 0.1], r: [0.1, 0.9, 0.3] }
    ]),
    clayM,
    -0.62,
    0,
    BZ,
    dyn
  );
  waxShard.visible = false;
  const waxType = mesh(new THREE.BoxGeometry(0.08, 0.13, 0.08), typeM, -0.62, 0.075, BZ, dyn);
  waxType.visible = false;
  // 손 주형: 반쪽 둘 + 안의 활자(최대 다섯)
  const HX = 0.55;
  const hmA = mesh(new THREE.BoxGeometry(0.12, 0.2, 0.2), M.iron, HX - 0.06, 0.1, BZ, dyn);
  const hmB = mesh(new THREE.BoxGeometry(0.12, 0.2, 0.2), M.iron, HX + 0.06, 0.1, BZ, dyn);
  const hTypes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.07, 0.07), leadM, 5);
  const ht = new THREE.Object3D();
  for (let i = 0; i < 5; i++) {
    ht.position.set(HX, 0.03 + i * 0.075, BZ + 0.0);
    ht.updateMatrix();
    hTypes.setMatrixAt(i, ht.matrix);
  }
  hTypes.count = 5;
  dyn.add(hTypes);
  void waxM;
  const ex = new Explode(
    [
      { obj: hmA, dir: [-1, 0, 0], dist: 0.2, label: S.tags.handMold, labelOffset: [-0.05, 0.2, 0] },
      { obj: hmB, dir: [1, 0, 0], dist: 0.2 },
      { obj: hTypes, label: S.tags.alloy, labelOffset: [0.25, 0.16, 0] }
    ],
    { bright: c.bright, color: B_COLOR, labelH: 0.05 }
  );
  dyn.add(ex.labels);

  const tg = (t: string, x: number, y: number, z: number): void => tags.add(t, loc(px, PH, pz, yaw, x, y, z), { yaw, color: B_COLOR });
  tg(S.tags.jikji, MX[1]!, 0.34, 0.2);
  tg(S.tags.gutenberg, HX, 0.78, BZ + 0.05);
  tg(S.tags.handMold, HX + 0.42, 0.36, BZ + 0.05);
  tg(T.yearName[0]!, MX[0]!, 0.2, 0.3);
  tg(T.yearName[3]!, MX[3]!, 0.2, 0.3);

  // 사진 둘(직지 쪽·구텐베르크 인쇄기)
  const phs = photosFor(COMM_PHOTOS, S.id);
  [2.1, -2.1].forEach((lat, k) => {
    const ph = phs[k];
    if (!ph) return;
    easelAt(
      c,
      (pos, y) => {
        const fr = photoFrame('comm', ph, { width: 0.7, bright: c.bright });
        if (!fr) return null;
        fr.position.set(...pos);
        fr.rotation.y = y;
        c.kit.root.add(fr);
        return fr;
      },
      px,
      pz,
      yaw,
      lat,
      0.15
    );
  });
  light(c, [px + Math.sin(yaw) * 2.2, 3.9, pz + Math.cos(yaw) * 2.2], [px, PH + 0.4, pz], { intensity: 160, angle: 0.55, color: 0xffe2b8 });

  // ── 체험 ──
  const stt = { lv: 0 as 0 | 1, idx: -1, hx: MX[0]!, placed: [false, false, false, false], sel: -1, mold: -1 };
  const demo = new Demo();
  let moldMsg = false;
  let ui: null | {
    status: ReturnType<typeof statusTop>;
    card: { set(big: string, title: string, note?: string): void };
    easyBox: HTMLElement;
    normBox: HTMLElement;
    cardBtns: HTMLButtonElement[];
    slotBtns: HTMLButtonElement[];
    sl: { set(v: number): void };
    mat: HTMLElement;
  } = null;
  const light4 = (): void => {
    for (let i = 0; i < 4; i++) dots.setColorAt(i, stt.placed[i] ? onC : offC);
    dots.instanceColor!.needsUpdate = true;
  };
  const showIdx = (i: number): void => {
    if (!ui) return;
    const cd = T.cards[i]!;
    ui.card.set(cd.year, cd.t, cd.body);
    ui.mat.textContent = cd.mat;
    stt.hx = MX[i]!;
  };
  const resetAll = (): void => {
    demo.stop();
    stt.placed = [false, false, false, false];
    stt.idx = -1;
    stt.sel = -1;
    stt.hx = MX[0]!;
    stt.mold = -1;
    light4();
    ex.set(0, true);
    waxLump.visible = true;
    waxShard.visible = false;
    waxType.visible = false;
    hTypes.count = 5;
    ui?.status.set(T.start, 'info');
    ui?.sl.set(0);
    ui?.card.set('', '', '');
    if (ui) ui.mat.textContent = '';
    paintCards();
  };
  const paintCards = (): void => {
    if (!ui) return;
    ui.cardBtns.forEach((b, i) => {
      b.classList.toggle('mk-btn-primary', stt.sel === i);
      b.disabled = stt.placed[i]!;
      b.style.opacity = stt.placed[i] ? '0.5' : '1';
    });
  };
  const slider = (v: number): void => {
    for (let i = 0; i <= v; i++) stt.placed[i] = true;
    for (let i = v + 1; i < 4; i++) stt.placed[i] = false;
    light4();
    showIdx(v);
    ui?.status.set(T.sideBySide, 'info');
    if (v === 3) ui?.status.set(T.allDone, 'ok');
  };
  const putCard = (slot: number): void => {
    if (!ui) return;
    if (stt.sel < 0) {
      ui.status.set(T.pickCard, 'info');
      return;
    }
    const card = stt.sel;
    // 『직지』와 구텐베르크(인쇄기·성서) 카드를 서로 바꾸어 놓은 경우
    const swapped = (card === 1 && (slot === 2 || slot === 3)) || ((card === 2 || card === 3) && slot === 1);
    if (card === slot) {
      stt.placed[slot] = true;
      stt.sel = -1;
      light4();
      showIdx(slot);
      paintCards();
      const done = stt.placed.every(Boolean);
      ui.status.set(done ? S.ok : T.placed(T.cards[card]!.t), done ? 'ok' : 'info');
    } else if (swapped) ui.status.set(S.badSwap, 'bad');
    else ui.status.set(T.wrongGeneric, 'bad');
  };
  const moldGo = (): void => {
    stt.mold = 0;
    moldMsg = false;
    waxLump.visible = true;
    waxShard.visible = false;
    waxType.visible = false;
    hTypes.count = 1;
    ex.set(0, true);
    ui?.status.set(T.moldHint, 'info');
  };
  const startDemo = (): void => {
    if (!ui) return;
    resetAll();
    demo.start([
      ...[0, 1, 2, 3].map((i) => ({ at: 0.6 + i * 1.6, run: () => slider(i) })),
      { at: 7.2, run: () => ui?.status.set(S.ok, 'ok') },
      { at: 9.5, run: () => ui?.status.set(TEXT.ui.demoEnd, 'info') }
    ]);
  };

  const exp = new PExp(
    {
      title: S.title,
      line: S.line,
      desc: S.desc,
      view: panelView(px, PH, pz, yaw, 3.2, 1.7, 0.03, 0.2),
      viewPhone: panelView(px, PH, pz, yaw, 3.9, 2.0, 0, 0.15),
      six: S.six,
      sixStart: 'who',
      notes: ['size', 'scale'],
      more: S.more,
      orbit: [1.6, 6.5],
      build(x, p) {
        const status = statusTop(p);
        status.set(T.start, 'info');
        levelChoice(p, (lv) => {
          stt.lv = lv;
          if (ui) {
            ui.easyBox.style.display = lv === 0 ? '' : 'none';
            ui.normBox.style.display = lv === 1 ? '' : 'none';
          }
          resetAll();
        }, 0);
        const card = p.card();
        const mat = p.text('', 'mk-exp-note');
        // 쉬움: 손잡이
        const easyBox = document.createElement('div');
        p.body.appendChild(easyBox);
        const keep = p.body;
        const sl = (() => {
          const s = p.slider({ label: T.handle, min: 0, max: 3, step: 1, value: 0, format: (v) => T.yearName[v]!, ends: T.handleEnds, onInput: (v) => slider(v) });
          easyBox.appendChild(s.el);
          return s;
        })();
        void keep;
        // 보통: 카드 + 자리
        const normBox = document.createElement('div');
        normBox.style.display = 'none';
        p.body.appendChild(normBox);
        const nh = document.createElement('div');
        nh.style.cssText = 'font-weight:800;margin:8px 0 4px;';
        nh.textContent = T.cardsTitle;
        normBox.appendChild(nh);
        const order = [2, 0, 3, 1];
        const cardBtns = order.map((i) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'mk-btn';
          b.style.cssText = 'display:block;width:100%;text-align:left;margin:4px 0;';
          b.textContent = T.cards[i]!.t;
          b.addEventListener('click', () => {
            stt.sel = i;
            ui?.status.set(T.pickCard, 'info');
            paintCards();
          });
          normBox.appendChild(b);
          return { i, b };
        });
        const slotRow = document.createElement('div');
        slotRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:6px 0;';
        normBox.appendChild(slotRow);
        const slotBtns = T.slots.map((n, i) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'mk-btn';
          b.style.flex = '1 1 40%';
          b.textContent = n;
          b.addEventListener('click', () => putCard(i));
          slotRow.appendChild(b);
          return b;
        });
        // 맞는 말 고르기
        subHead(p, T.thinkTitle);
        btnRow(p, [
          { label: T.thinkA, onClick: () => ui?.status.set(S.badFirst, 'bad') },
          { label: T.thinkB, onClick: () => ui?.status.set(T.thinkBOk, 'ok') }
        ]);
        btnRow(p, [{ label: S.moldBtn, onClick: moldGo }]);
        subHead(p, TEXT.ui.explode);
        explodeSlider(p, ex);
        btnRow(p, [
          { label: TEXT.ui.demo, onClick: () => (demo.running ? (demo.stop(), resetAll()) : startDemo()) },
          { label: TEXT.ui.reset, onClick: resetAll }
        ]);
        addNote(p, 'simple');
        ui = {
          status,
          card,
          easyBox,
          normBox,
          cardBtns: cardBtns.map((x) => x.b),
          slotBtns,
          sl,
          mat
        };
        // 카드 버튼 번호표(순서가 섞여 있으므로 원래 번호로 매핑)
        (ui as { cardBtns: HTMLButtonElement[] }).cardBtns = T.cards.map((_, i) => cardBtns.find((x) => x.i === i)!.b);
        paintCards();
        void x;
      },
      update(dt, t) {
        demo.update(dt);
        ex.update(dt);
        handle.position.x += (stt.hx - handle.position.x) * Math.min(1, dt * 6);
        // 틀 하나로 몇 개
        if (stt.mold >= 0) {
          stt.mold += dt;
          const u = stt.mold;
          if (u > 1.3 && waxLump.visible) {
            waxLump.visible = false;
            waxShard.visible = true;
            waxType.visible = true;
            ui?.status.set(S.moldWax, 'info');
          }
          if (u > 2.6 && !moldMsg) {
            moldMsg = true;
            ui?.status.set(S.moldHand, 'info');
          }
          // 손 주형: 열고 닫기를 되풀이하며 활자가 하나씩 늘어요
          const cyc = u % 1.6;
          const open = cyc < 0.8 ? cyc / 0.8 : 1 - (cyc - 0.8) / 0.8;
          ex.set(Math.min(1, open * 1.1), true);
          hTypes.count = Math.min(5, 1 + Math.floor(u / 1.6));
          if (u > 8.5) {
            stt.mold = -1;
            ui?.status.set(`${S.moldWax} ${S.moldHand}`, 'info');
          }
        }
        void t;
      },
      exit() {
        demo.stop();
        stt.mold = -1;
        ex.set(0, true);
        waxLump.visible = true;
        waxShard.visible = false;
        waxType.visible = false;
        hTypes.count = 5;
        stt.placed = [false, false, false, false];
        light4();
        stt.hx = MX[0]!;
        handle.position.x = MX[0]!;
        ui = null;
      }
    },
    S.id
  );
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.0, bubbleY: 2.2 });
  return { stations: 1, update() {} };
}
