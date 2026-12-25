// car-korea 「우리나라의 자동차」 — 네모 받침 위에 (왼쪽) 윗덮개 없는 옛 휘발유 승용차(앞바퀴가 뒷바퀴보다 큼) · (오른쪽) 시발 꼴의 지프 모양 단순한 차(덮개를 연 4기통 기관),
// 뒤에 선 연표 띠 그림판. 값 표 T2-087 ~ T2-095(회사 이름 없음).
// 체험: 카드 셋(1903년 무렵 고종의 승용차 · 1912년 택시와 노선버스 · 1955년 시발 자동차)을 앞선 일부터 차례로 연표 띠에 놓는다.
//   틀리면 까닭 글(시발을 먼저 · 택시를 건너뜀), 맞게 놓으면 한 줄 설명이 펼쳐지고 그 차 받침이 빛난다. 쉬움은 카드에 연도 앞자리가 보인다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Board, el, levelRow, infoInto, slotView, rng, D_COLOR } from '../common';
import { KOREA, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { makeBase, seal, box, cyl, labels, registerStation, lod, paint, resultScroll } from '../c/base';

const Y0 = 1900;
const Y1 = 1960;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const b = makeBase(c, s, M.glowD);
  const { g, fixed, top } = b;

  // ── 옛 승용차(1903년 무렵 들여왔다는 기록): 윗덮개 없음, 앞바퀴 큼 ──
  const old = new THREE.Group();
  old.position.set(-0.68, 0, 0.12);
  fixed.add(old);
  {
    const rr = 0.085;
    const rf = 0.13;
    for (const z of [-0.17, 0.17]) {
      // 바퀴(타이어 + 나무 바퀴살 + 놋쇠 가운데)
      for (const [x, r] of [
        [-0.31, rr],
        [0.3, rf]
      ] as [number, number][]) {
        old.add(cyl(r, 0.04, M.tire, x, r, z, 'z', 20));
        old.add(cyl(r * 0.78, 0.045, M.wood, x, r, z, 'z', 16));
        old.add(cyl(0.02, 0.07, M.brass, x, r, z, 'z', 8));
        for (let k = 0; k < 4; k++) {
          const sp = box(r * 1.5, 0.01, 0.012, M.wood, x, r, z + (z > 0 ? 0.03 : -0.03));
          sp.rotation.z = (k * Math.PI) / 4;
          old.add(sp);
        }
      }
    }
    old.add(cyl(0.012, 0.36, M.steelDark, -0.31, 0.085, 0, 'z', 8));
    old.add(cyl(0.012, 0.36, M.steelDark, 0.3, 0.13, 0, 'z', 8));
    old.add(box(0.86, 0.04, 0.24, M.steelDark, 0, 0.2, 0));
    old.add(box(0.5, 0.14, 0.3, M.woodDark, -0.12, 0.29, 0)); // 차체
    old.add(box(0.2, 0.1, 0.26, M.woodDark, 0.31, 0.31, 0)); // 덮개 속 기관 자리
    old.add(box(0.22, 0.03, 0.24, M.steel, 0.31, 0.375, 0));
    for (const x of [-0.27, -0.02]) {
      old.add(box(0.15, 0.05, 0.26, M.red, x, 0.375, 0)); // 긴 의자
      old.add(box(0.03, 0.15, 0.26, M.red, x - 0.08, 0.46, 0)); // 등받이
    }
    old.add(cyl(0.012, 0.22, M.steelDark, 0.12, 0.43, 0, 'y', 8)); // 조향 기둥
    old.children[old.children.length - 1]!.rotation.z = -0.5;
    old.add(cyl(0.055, 0.012, M.rubber, 0.19, 0.53, 0, 'y', 14)); // 운전대
    for (const z of [-0.1, 0.1]) old.add(cyl(0.03, 0.04, M.brass, 0.42, 0.34, z, 'x', 10)); // 등
    old.add(box(0.26, 0.012, 0.32, M.woodDark, -0.12, 0.215, 0)); // 발판
  }

  // ── 시발 꼴 차: 지프에서 가져온 차대·바퀴 + 지프 모양 차체 + 덮개를 연 4기통 기관 ──
  const sib = new THREE.Group();
  sib.position.set(0.72, 0, 0.12);
  fixed.add(sib);
  {
    const r = 0.1;
    for (const x of [-0.3, 0.3]) for (const z of [-0.2, 0.2]) {
      sib.add(cyl(r, 0.07, M.tire, x, r, z, 'z', 20));
      sib.add(cyl(r * 0.5, 0.075, M.steel, x, r, z, 'z', 14));
    }
    sib.add(box(0.86, 0.05, 0.3, M.steelDark, 0, 0.18, 0)); // 차대
    sib.add(box(0.56, 0.16, 0.4, M.green, -0.1, 0.28, 0)); // 지프 모양 차체
    sib.add(box(0.5, 0.015, 0.42, M.green, -0.1, 0.365, 0));
    sib.add(box(0.28, 0.1, 0.38, M.green, 0.27, 0.25, 0)); // 앞 몸
    for (const z of [-0.205, 0.205]) sib.add(box(0.34, 0.025, 0.02, M.white, -0.1, 0.3, z));
    sib.add(box(0.03, 0.2, 0.38, M.steelDark, 0.1, 0.46, 0)); // 앞유리 틀
    sib.add(box(0.012, 0.15, 0.34, M.glass, 0.1, 0.46, 0));
    sib.add(box(0.14, 0.05, 0.3, M.red, -0.22, 0.4, 0)); // 의자
    sib.add(box(0.03, 0.18, 0.3, M.red, -0.3, 0.46, 0));
    for (const z of [-0.12, 0.12]) sib.add(cyl(0.035, 0.03, M.lens, 0.42, 0.28, z, 'x', 12)); // 둥근 전조등
    sib.add(box(0.012, 0.09, 0.2, M.chrome, 0.415, 0.24, 0)); // 앞 쇠살대
    sib.add(cyl(0.085, 0.03, M.steelDark, -0.42, 0.28, 0, 'x', 14)); // 뒤 예비 바퀴
    // 덮개를 열어 보이는 4기통 기관
    sib.add(box(0.22, 0.07, 0.17, M.steelDark, 0.27, 0.34, 0));
    for (const dz of [-0.06, -0.02, 0.02, 0.06]) sib.add(cyl(0.017, 0.07, M.chrome, 0.27 + 0.0, 0.41, dz * 1.4, 'y', 8));
    const hood = box(0.28, 0.012, 0.37, M.green, 0.2, 0.37, 0);
    hood.position.set(0.12, 0.43, 0);
    hood.rotation.z = -1.05;
    sib.add(hood);
  }
  // 받침 앞 줄: 연도 띠 마디 셋
  const padOld = paint(0x3a3220, { emissive: D_COLOR, metal: 0.1, rough: 0.6 });
  const padTax = paint(0x3a3220, { emissive: D_COLOR, metal: 0.1, rough: 0.6 });
  const padSib = paint(0x3a3220, { emissive: D_COLOR, metal: 0.1, rough: 0.6 });
  const pads = [padOld, padTax, padSib];
  const padMesh: THREE.Mesh[] = [];
  [-0.68, 0.0, 0.72].forEach((x, i) => {
    const m = box(0.86, 0.012, 0.09, pads[i]!, x, 0.006, 0.52);
    g.add(m);
    padMesh.push(m);
  });

  // ── 연표 띠 그림판 ──
  const placed: boolean[] = KOREA.exp.cards.map(() => false);
  let bad = -1;
  const toX = (y: number, w: number): number => 60 + ((w - 120) * (y - Y0)) / (Y1 - Y0);
  const board = new Board(1600, 340, 2.3, 0.49, (q, w, h) => {
    q.fillStyle = '#1b1614';
    roundRect(q, 0, 0, w, h, 26);
    q.fill();
    q.fillStyle = css(D_COLOR);
    q.fillRect(0, 0, 16, h);
    q.font = `900 40px ${FONT}`;
    q.fillStyle = '#fbefe6';
    q.textAlign = 'left';
    q.textBaseline = 'top';
    q.fillText(`${KOREA.exp.band} · ${KOREA.exp.cards[0]!.y} ~ ${KOREA.exp.cards[2]!.y}`, 40, 22);
    const ay = 220;
    q.strokeStyle = '#c9b8aa';
    q.lineWidth = 6;
    q.beginPath();
    q.moveTo(60, ay);
    q.lineTo(w - 60, ay);
    q.stroke();
    for (let y = Y0; y <= Y1; y += 10) {
      q.fillStyle = '#c9b8aa';
      q.fillRect(toX(y, w) - 2, ay - 12, 4, 24);
      q.font = `700 26px ${FONT}`;
      q.textAlign = 'center';
      q.fillText(String(y), toX(y, w), ay + 22);
    }
    KOREA.exp.cards.forEach((cd, i) => {
      const px = toX(cd.y, w);
      const on = placed[i];
      q.fillStyle = bad === i ? '#ff5a40' : on ? css(D_COLOR) : 'rgba(255,255,255,.18)';
      q.beginPath();
      q.arc(px, ay, on || bad === i ? 18 : 10, 0, Math.PI * 2);
      q.fill();
      if (on) {
        q.font = `800 26px ${FONT}`;
        q.fillStyle = '#fbefe6';
        q.textAlign = 'center';
        q.fillText(`${cd.y}`, px, ay - 70);
        q.fillRect(px - 1, ay - 42, 2, 24);
      }
    });
  });
  board.mesh.position.set(0, 1.05, -0.64);
  g.add(board.mesh);
  for (const sx of [-1.18, 1.18]) fixed.add(box(0.04, 1.05, 0.04, M.steelDark, sx, 0.52, -0.66));

  // ── 이름표 ──
  labels(b, [
    { text: KOREA.labels.gojong, pos: [-0.68, 0.68, 0.14], color: D_COLOR },
    { text: KOREA.labels.open, pos: [-0.68, 0.6, 0.14], color: D_COLOR },
    { text: KOREA.labels.big, pos: [-0.38, 0.03, 0.5], color: D_COLOR },
    { text: KOREA.labels.small, pos: [-0.98, 0.03, 0.5], color: D_COLOR },
    { text: KOREA.labels.sibal, pos: [0.72, 0.8, 0.14], color: D_COLOR },
    { text: KOREA.labels.body, pos: [0.52, 0.62, 0.32], color: D_COLOR },
    { text: KOREA.labels.engine, pos: [1.0, 0.56, 0.34], color: D_COLOR },
    { text: KOREA.labels.jeep, pos: [0.72, 0.03, 0.5], color: D_COLOR }
  ], 0.034);
  tags.add(KOREA.title, b.W(0, top + 1.55, -0.6), { yaw: s.yaw, color: D_COLOR });
  seal(b);

  // ── 체험 ──
  const order = KOREA.exp.cards.map((_, i) => i);
  let shuffled: number[] = [];
  let next = 0;
  let easy = true;
  let demoT = -1;
  let cardBtns: HTMLButtonElement[] = [];
  let lineBox: HTMLElement | null = null;
  let res: ReturnType<typeof resultScroll> | null = null;
  let tip: HTMLElement | null = null;
  const shuffle = (): void => {
    const r = rng(7 + Math.floor(Math.random() * 1000));
    shuffled = [...order];
    do {
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
      }
    } while (shuffled.every((v, k) => v === k));
  };
  const label = (i: number): string => {
    const cd = KOREA.exp.cards[i]!;
    return easy ? `${cd.t} · ${String(cd.y).slice(0, 3)}_` : cd.t;
  };
  const paintAll = (): void => {
    cardBtns.forEach((bt, k) => {
      const i = shuffled[k]!;
      bt.textContent = placed[i] ? `${KOREA.exp.cards[i]!.t} · ${KOREA.exp.cards[i]!.y}` : label(i);
      bt.classList.toggle('done', placed[i]!);
      bt.classList.toggle('sel', bad === i);
    });
    pads[0]!.emissiveIntensity = placed[0] ? 1.5 : 0;
    pads[1]!.emissiveIntensity = placed[1] ? 1.5 : 0;
    pads[2]!.emissiveIntensity = placed[2] ? 1.5 : 0;
    board.redraw();
  };
  const reset = (): void => {
    placed.fill(false);
    next = 0;
    bad = -1;
    demoT = -1;
    shuffle();
    if (lineBox) lineBox.innerHTML = '';
    res?.set('', '');
    if (tip) tip.textContent = '';
    paintAll();
  };
  const pick = (i: number): void => {
    if (placed[i]) return;
    if (i === next) {
      placed[i] = true;
      bad = -1;
      next++;
      res?.set('', '');
      if (lineBox) {
        const p = el('p', 'cr-tip');
        p.textContent = KOREA.exp.cards[i]!.l;
        lineBox.prepend(p);
        while (lineBox.childElementCount > 2) lineBox.lastElementChild?.remove();
      }
      if (next >= order.length) res?.set('ok', KOREA.exp.success);
    } else {
      bad = i;
      res?.set('bad', i === 2 ? KOREA.exp.failSibal : KOREA.exp.failGojong);
    }
    paintAll();
  };
  const exp = new Exp({
    title: KOREA.title,
    line: KOREA.line,
    desc: KOREA.desc,
    view: slotView(s, top, 2.7, 1.1),
    orbit: [1.4, 5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, KOREA.exp.easy, KOREA.exp.normal, (e) => {
        easy = e;
        reset();
      });
      p.text(KOREA.exp.how);
      const grid = el('div', 'cr-pick');
      shuffle();
      cardBtns = shuffled.map((_, k) => {
        const bt = el('button', '', '');
        bt.type = 'button';
        bt.style.flex = '1 1 100%';
        bt.addEventListener('click', () => {
          demoT = -1;
          pick(shuffled[k]!);
        });
        grid.appendChild(bt);
        return bt;
      });
      p.body.appendChild(grid);
      lineBox = el('div');
      p.body.appendChild(lineBox);
      tip = el('div', 'cr-tip');
      p.body.appendChild(tip);
      res = resultScroll(p.body);
      const row = el('div', 'cr-row');
      const demo = el('button', 'mk-btn', UI.demo);
      demo.type = 'button';
      demo.addEventListener('click', () => {
        reset();
        demoT = 0;
        if (tip) tip.textContent = KOREA.exp.demo;
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', reset);
      row.append(demo, again);
      p.body.appendChild(row);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      reset();
    },
    after: (_x, p) => infoInto(p, STATIONS[KOREA.id], D_COLOR),
    update: (dt) => {
      if (demoT >= 0) {
        const before = demoT;
        demoT += dt;
        for (let i = 0; i < order.length; i++) {
          const at = 0.6 + i * 1.0;
          if (before < at && demoT >= at) pick(i);
        }
        if (demoT > 0.6 + order.length * 1.0) demoT = -1;
      }
    },
    exit: () => {
      demoT = -1;
      placed.fill(false);
      bad = -1;
      next = 0;
      paintAll();
    }
  });
  registerStation(c, b, exp, top + 1.6, KOREA.title, KOREA.desc);
  void padMesh;
  return {
    update() {
      lod(c, b, 12);
    },
    dispose() {
      exp.exit();
    }
  };
}
