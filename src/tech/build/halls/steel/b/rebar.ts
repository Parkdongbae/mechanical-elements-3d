// steel-rebar-why 「쇠를 넣은 콘크리트」 — 받침 위 「철근 콘크리트 이야기 띠」: 작은 배 · 작은 집 · 화분 · 보 · 기둥(콘크리트 겉 + 안의 쇠막대·철망).
// 「떼어 보기」 밀대로 콘크리트 겉(한 덩어리)을 위로 걷어 올리며 옅게 해서 안의 쇠막대와 철망을 본다(쇠는 정적 묶음, 겉만 움직인다).
// 체험: 사람 카드 다섯(랑보 · 윌킨슨 · 쿠아녜 · 모니에 · 와이스)을 한 일 카드와 짝짓는다. 쉬움은 사람 카드에 해가 보이고(와이스는 해 없음 — J-04), 보통은 해를 가리고 한 일 카드를 섞는다.
//   틀린 짝은 그 사람이 한 일을 까닭으로 보인다. 「누가 발명했을까요?」에서 한 사람을 고르면 실패 글(B2-146, B2-155), 「여러 사람」을 고르고 다섯 짝을 다 맞추면 성공 글.
//   사람 카드를 고르면 그 사람과 이어진 모형 아래에 빛 고리가 돈다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, el, btn, resultLine, levelRow, infoInto, light, plinthFor, photoStand, tagSheet, rng, B_COLOR } from '../common';
import { B_EXP, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { boxG, rodG, mergeAll, viewOf, worldOf, tagSeg, exposeState } from './util';

const D = B_EXP.rebar;
const T = STATIONS['steel-rebar-why'];
/** 모형 다섯의 가운데 x(보는 사람 왼쪽 → 오른쪽): 작은 배 · 작은 집 · 화분 · 보 · 기둥 */
const OX = [-0.94, -0.45, 0.04, 0.52, 0.98];
/** 사람 → 이어진 모형(와이스는 없음) */
const LINK = [0, 1, 1, 2, -1];
const RB = 0.0045;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowB);
  const M = c.M;
  const W = worldOf(s, top);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);

  // ── 콘크리트 겉(움직임) · 쇠(정적) · 받침 토막(정적) ──
  const shell: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const base: THREE.BufferGeometry[] = [];
  const R = (a: [number, number, number], b: [number, number, number], r = RB): void => void steel.push(rodG(a, b, r, 5));
  // 작은 배: 옆에서 본 사다리꼴 배 몸 + 안의 철망(가로 · 세로 쇠막대)
  {
    const cx = OX[0]!;
    const sh = new THREE.Shape();
    sh.moveTo(-0.17, 0.085);
    sh.lineTo(0.17, 0.085);
    sh.lineTo(0.12, 0.005);
    sh.lineTo(-0.12, 0.005);
    sh.closePath();
    const ge = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: false });
    ge.translate(cx, 0, -0.07);
    shell.push(ge);
    for (const yy of [0.03, 0.06]) for (const zz of [-0.045, 0, 0.045]) R([cx - (yy > 0.05 ? 0.14 : 0.11), yy, zz], [cx + (yy > 0.05 ? 0.14 : 0.11), yy, zz]);
    for (let k = -2; k <= 2; k++) R([cx + k * 0.05, 0.045, -0.055], [cx + k * 0.05, 0.045, 0.055]);
  }
  // 작은 2층 집: 벽 + 지붕 판, 안에 바닥·지붕 쇠막대와 벽 위를 두른 쇠막대(쿠아녜: 벽이 벌어지지 않게)
  {
    const cx = OX[1]!;
    shell.push(boxG(0.24, 0.2, 0.18, cx, 0.1, 0), boxG(0.28, 0.026, 0.22, cx, 0.213, 0));
    for (const yy of [0.1, 0.212]) for (const zz of [-0.06, 0, 0.06]) R([cx - 0.11, yy, zz], [cx + 0.11, yy, zz]);
    const ty = 0.185;
    R([cx - 0.105, ty, -0.075], [cx + 0.105, ty, -0.075]);
    R([cx - 0.105, ty, 0.075], [cx + 0.105, ty, 0.075]);
    R([cx - 0.105, ty, -0.075], [cx - 0.105, ty, 0.075]);
    R([cx + 0.105, ty, -0.075], [cx + 0.105, ty, 0.075]);
  }
  // 화분: 위가 넓은 원기둥 + 안의 철망(세로 막대 · 둥근 띠)
  {
    const cx = OX[2]!;
    const ge = new THREE.CylinderGeometry(0.1, 0.072, 0.17, 24);
    ge.translate(cx, 0.085, 0);
    shell.push(ge);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      R([cx + Math.cos(a) * 0.062, 0.015, Math.sin(a) * 0.062], [cx + Math.cos(a) * 0.088, 0.16, Math.sin(a) * 0.088]);
    }
    for (const [yy, rr] of [
      [0.04, 0.066],
      [0.09, 0.075],
      [0.14, 0.084]
    ] as const) {
      const tr = new THREE.TorusGeometry(rr, RB, 4, 28);
      tr.rotateX(Math.PI / 2);
      tr.translate(cx, yy, 0);
      steel.push(tr);
    }
  }
  // 보: 받침 토막 둘 위 + 아래쪽 쇠막대 둘
  {
    const cx = OX[3]!;
    base.push(boxG(0.06, 0.045, 0.1, cx - 0.16, 0.0225, 0), boxG(0.06, 0.045, 0.1, cx + 0.16, 0.0225, 0));
    shell.push(boxG(0.42, 0.075, 0.085, cx, 0.045 + 0.0375, 0));
    for (const zz of [-0.022, 0.022]) R([cx - 0.2, 0.058, zz], [cx + 0.2, 0.058, zz], 0.006);
    for (let k = -3; k <= 3; k++) {
      const xx = cx + k * 0.055;
      R([xx, 0.056, -0.03], [xx, 0.11, -0.03], 0.003);
      R([xx, 0.056, 0.03], [xx, 0.11, 0.03], 0.003);
      R([xx, 0.056, -0.03], [xx, 0.056, 0.03], 0.003);
      R([xx, 0.11, -0.03], [xx, 0.11, 0.03], 0.003);
    }
  }
  // 기둥: 발판 위 + 세로 쇠막대 넷 · 띠
  {
    const cx = OX[4]!;
    base.push(boxG(0.15, 0.03, 0.15, cx, 0.015, 0));
    shell.push(boxG(0.085, 0.36, 0.085, cx, 0.03 + 0.18, 0));
    for (const [ax, az] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1]
    ] as const)
      R([cx + ax * 0.026, 0.032, az * 0.026], [cx + ax * 0.026, 0.385, az * 0.026], 0.006);
    for (let k = 0; k < 5; k++) {
      const yy = 0.07 + k * 0.07;
      R([cx - 0.03, yy, -0.03], [cx + 0.03, yy, -0.03], 0.003);
      R([cx - 0.03, yy, 0.03], [cx + 0.03, yy, 0.03], 0.003);
      R([cx - 0.03, yy, -0.03], [cx - 0.03, yy, 0.03], 0.003);
      R([cx + 0.03, yy, -0.03], [cx + 0.03, yy, 0.03], 0.003);
    }
  }
  for (const [geo, mat] of [
    [mergeAll(steel), M.rebar],
    [mergeAll(base), M.concreteDark]
  ] as const) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, top, z);
    mesh.rotation.y = s.yaw;
    c.statics.add(mesh);
  }
  const shellMat = (M.concrete as THREE.MeshStandardMaterial).clone();
  shellMat.name = 'steel:b:shell';
  shellMat.transparent = true;
  const shellMesh = new THREE.Mesh(mergeAll(shell), shellMat);
  g.add(shellMesh);
  // 모형 이름표(정적 — 앞 가장자리에 낮게) · 안쪽 이름표(떼어 볼 때만)
  const L = T.labels!;
  const names = [L.boat!, L.house!, L.pot!, L.beam!, L.column!];
  g.add(
    tagSheet(
      names.map((t, i) => ({ text: t, pos: [OX[i]!, 0.035, 0.36] as [number, number, number], color: B_COLOR })),
      0.042
    )
  );
  const inner = tagSheet(
    [
      { text: L.bar!, pos: [OX[3]!, 0.17, 0.1], color: B_COLOR },
      { text: L.mesh!, pos: [OX[2]!, 0.21, 0.13], color: B_COLOR },
      { text: L.mesh!, pos: [OX[0]!, 0.14, 0.1], color: B_COLOR },
      { text: L.bar!, pos: [OX[1]!, 0.27, 0.12], color: B_COLOR }
    ],
    0.036
  );
  inner.visible = false;
  g.add(inner);
  // 고른 사람과 이어진 모형 아래 빛 고리
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xf2c230, transparent: true, opacity: 0.85, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.01, 6, 40), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.008;
  ring.visible = false;
  g.add(ring);
  light(c, W(0, 3.6, 1.7), W(0, 0.3, 0), { intensity: 85, angle: 0.45 });

  // ── 체험 상태 ──
  let active = false;
  let easy = true;
  let explode = 0;
  let explodeK = 0;
  let matched = [false, false, false, false, false];
  let invOk = false;
  let sel = -1;
  let demo = false;
  let demoT = 0;
  let demoI = 0;
  let host: HTMLElement | null = null;
  let res: ReturnType<typeof resultLine> | null = null;
  let pBtns: HTMLButtonElement[] = [];
  let wBtns: HTMLButtonElement[] = [];
  let iBtns: HTMLButtonElement[] = [];

  const paint = (): void => {
    pBtns.forEach((b, i) => {
      b.classList.toggle('sel', sel === i);
      b.classList.toggle('done', matched[i]!);
      b.textContent = easy && D.years[i] ? `${D.people[i]} · ${D.years[i]}` : D.people[i]!;
    });
    wBtns.forEach((b, j) => {
      b.classList.toggle('good', matched[j]!);
      b.textContent = matched[j] ? `${D.people[j]} — ${D.works[j]}` : D.works[j]!;
    });
    iBtns.forEach((b, k) => b.classList.toggle('good', k === 5 && invOk));
  };
  const evaluate = (): void => {
    if (!res) return;
    if (matched.every(Boolean)) res.set(invOk ? 'ok' : 'info', invOk ? D.success : D.needInventor);
  };
  const pickPerson = (i: number): void => {
    if (matched[i]) return;
    sel = sel === i ? -1 : i;
    paint();
  };
  const pickWork = (j: number): void => {
    if (matched[j]) return;
    if (sel < 0) {
      res?.set('info', D.pickFirst);
      return;
    }
    if (j === sel) {
      matched[j] = true;
      sel = -1;
      res?.set('info', `${D.matched} ${D.facts[j]}`);
      evaluate();
    } else {
      const b = wBtns[j]!;
      b.classList.add('bad');
      setTimeout(() => b.classList.remove('bad'), 1100);
      res?.set('bad', `${D.wrongPair} ${D.facts[sel]}`);
    }
    paint();
  };
  const pickInventor = (k: number): void => {
    if (k < 5) {
      invOk = false;
      const b = iBtns[k]!;
      b.classList.add('bad');
      setTimeout(() => b.classList.remove('bad'), 1100);
      res?.set('bad', D.badInventor);
    } else {
      invOk = true;
      if (matched.every(Boolean)) evaluate();
      else res?.set('info', D.needPairs);
    }
    paint();
  };
  const buildUi = (): void => {
    const h = host;
    if (!h) return;
    h.innerHTML = '';
    h.appendChild(el('p', '', D.how));
    h.appendChild(el('div', 'sl-sec', D.peopleHead));
    const pp = el('div', 'sl-pick');
    pBtns = D.people.map((_t, i) => {
      const b = btn('', `p${i}`, () => {
        demo = false;
        pickPerson(i);
      }, '');
      pp.appendChild(b);
      return b;
    });
    h.appendChild(pp);
    h.appendChild(el('div', 'sl-sec', D.worksHead));
    const ww = el('div', 'sl-why');
    const order = [0, 1, 2, 3, 4];
    if (!easy) {
      const r = rng(17);
      for (let i = 4; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [order[i], order[j]] = [order[j]!, order[i]!];
      }
    }
    wBtns = [];
    for (const j of order) {
      const b = btn('', `w${j}`, () => {
        demo = false;
        pickWork(j);
      }, '');
      wBtns[j] = b;
      ww.appendChild(b);
    }
    h.appendChild(ww);
    h.appendChild(el('div', 'sl-sec', D.inventorHead));
    const iv = el('div', 'sl-pick');
    iBtns = [...D.people, D.inventorMany].map((t, k) => {
      const b = btn(t, `inv${k}`, () => {
        demo = false;
        pickInventor(k);
      }, '');
      iv.appendChild(b);
      return b;
    });
    h.appendChild(iv);
    res = resultLine(h);
    const row = el('div', 'sl-row');
    row.append(
      btn(UI.demo, 'demo', () => {
        reset();
        demo = true;
        demoT = 0;
        demoI = 0;
        res?.set('info', D.demo);
      }),
      btn(UI.reset, 'reset', () => reset())
    );
    h.appendChild(row);
    paint();
  };
  const reset = (): void => {
    demo = false;
    matched = [false, false, false, false, false];
    invOk = false;
    sel = -1;
    res?.set('', '');
    paint();
  };
  // 시범: 사람 → 한 일 짝을 차례로, 마지막에 「여러 사람」
  const demoSeq: (() => void)[] = [];
  for (let i = 0; i < 5; i++) demoSeq.push(() => pickPerson(i), () => pickWork(i));
  demoSeq.push(() => pickInventor(5));

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: viewOf(s, top, 2.35, 0.9, 0.2),
    orbit: [1.0, 4.5],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      easy = true;
      levelRow(p, D.easy, D.normal, (e) => {
        easy = e;
        sel = -1;
        buildUi();
      });
      tagSeg(p.body.querySelector('.mk-exp-seg'), 'lv');
      p.slider({ label: UI.explode, min: 0, max: 1, step: 0.01, value: 0, ends: UI.explodeEnds, format: () => '', onInput: (v) => (explode = v) });
      host = el('div');
      p.body.appendChild(host);
      matched = [false, false, false, false, false];
      invOk = false;
      sel = -1;
      buildUi();
    },
    after: (_x, p) => {
      p.text(D.move, 'mk-exp-note');
      p.body.appendChild(noteEl('simple'));
      infoInto(p, T, B_COLOR);
    },
    exit: () => {
      active = false;
      demo = false;
      explode = 0;
      host = null;
      res = null;
      pBtns = [];
      wBtns = [];
      iBtns = [];
      sel = -1;
    }
  });
  c.kit.station({ id: s.id, title: T.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.1, verb: T.verb ?? UI.try, experience: exp, desc: T.desc });
  tags.add(T.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: B_COLOR });
  if (T.part) tags.add(T.part, W(0, -0.4, 0.815), { yaw: s.yaw, color: B_COLOR });
  photoStand(c, s, top, { lx: 0.9, lz: -0.45, width: 0.5 });
  const unexpose = exposeState('rebar', () => ({ matched: [...matched], invOk, sel, easy, explode: +explodeK.toFixed(2), kind: res?.kind() ?? '', text: res?.el.textContent ?? '', active }));

  return {
    update(dt, t) {
      if (demo) {
        demoT += dt;
        if (demoT > demoI * 0.75 + 0.3) {
          demoSeq[demoI]?.();
          demoI++;
          if (demoI >= demoSeq.length) demo = false;
        }
      }
      explodeK += (explode - explodeK) * Math.min(1, dt * 8);
      const e = explodeK;
      shellMesh.position.y = 0.26 * e;
      shellMat.opacity = 1 - 0.82 * e;
      shellMat.depthWrite = e < 0.05;
      inner.visible = e > 0.3;
      const li = sel >= 0 ? LINK[sel]! : -1;
      ring.visible = active && li >= 0;
      if (ring.visible) {
        ring.position.x = OX[li]!;
        ring.scale.setScalar(1 + 0.12 * Math.sin(t * 6));
      }
    },
    dispose() {
      unexpose();
      exp.exit();
    }
  };
}
