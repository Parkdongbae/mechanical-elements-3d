// arch-cheomseongdae 「첨성대의 쌓은 구조」 — 부채꼴 돌을 한 단씩 둥글게 쌓아 올린 병 모양의 몸통(아치·돔이 아니라 「둥글게 층층이 쌓기」).
// 모형: 네모난 기단 2단(B1-151) 위에 부채꼴 돌 27단의 둥근 몸통(한 단 약 30 cm, B1-152), 둘레는 맨 아래 16 m → 14단 11.7 m → 맨 위 9.2 m 로 좁아진다(B1-153),
//       13~15단의 네모난 창(B1-154), 19·20단과 25·26단의 우물 정(井) 자 꼴 긴 돌(B1-155), 맨 위 井자 두 단(B1-156). 돌의 수는 값 표에 없어 정하지 않았다(B1-158).
// 체험: 「한 단마다 안으로 들이기」(조금씩 / 위로 갈수록 넓게 / 많이)를 고르고 차례 카드 5개를 놓는다.
//       위로 갈수록 넓게 → 끝에서 failWide, 너무 많이 들이면 위의 돌이 아래 돌에 반쯤만 얹혀 조용히 내려앉는다(failNarrow, 일반 원리),
//       창·井자 돌은 단을 골라 맞힌다(틀리면 failWindow·failJeong). 쓰임·쌓은 까닭 풀이와 「아치와 같은 원리」·365개 말은 쓰지 않는다(판정).
// 평소 모형은 재질별로 합쳐 그리고, 체험 중에는 부품마다 메시로 나눈다. 몸통은 한 메시에 돌을 합치고 그려 낼 단 수만 늘린다(그리기 호출 1~2).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow3, el, resultLine, levelRow, infoInto, light, plinthFor, wedgeGeo, tag, tagSheet, forceLegend, disposeTree, ease, D_COLOR, PUSH } from '../common';
import { CHEOM, STATIONS, UI, FORCE, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type PartDef, assemble, mergeAll, boxG, resetBtn, demoBtn, kBtn, exposeState, viewOf, tagSeg } from './util';

const D = CHEOM;
/** 실제 1 m 를 모형 몇 m 로 줄였나(받침 위에 알아볼 만큼 크게) */
const S = 0.19;
const NB = 27;
const NSTONE = 20;
const H0 = 0.3 * S;
const BASE_H = 0.395 * S;
const BODY_Y0 = 2 * BASE_H;
const TOP_Y0 = BODY_Y0 + NB * H0;
const SAG_AT = 13;
const TAPER_OK = 0;
const TAPER_WIDE = 1;
const TAPER_MUCH = 2;

/** 한 단의 반지름(실제 m): 값 표의 둘레(16 · 11.7 · 9.2 m)로 이은 줄(B1-153) / 위로 넓게 / 많이 들이기 */
function radiusM(mode: number, i: number): number {
  if (mode === TAPER_WIDE) return 2.0 + 0.06 * i;
  if (mode === TAPER_MUCH) return Math.max(0.4, 2.546 - 0.14 * i);
  return i <= 13 ? 2.546 + ((1.862 - 2.546) * i) / 13 : 1.862 + ((1.464 - 1.862) * (i - 13)) / 13;
}

const tplCache: { g: THREE.BufferGeometry | null } = { g: null };
/** 반지름 1 · 높이 1 인 부채꼴 돌 하나(속 반지름 0.55) */
function template(): THREE.BufferGeometry {
  if (tplCache.g) return tplCache.g;
  const g = wedgeGeo(0.55, 1, 0, (Math.PI * 2) / NSTONE, 1, 0.05, 2, false);
  g.rotateX(-Math.PI / 2);
  tplCache.g = g;
  return g;
}

/** 몸통 단 [from, to) 의 돌들을 하나로 */
function bodyGeo(mode: number, from: number, to: number): THREE.BufferGeometry {
  const tpl = template();
  const list: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (let j = from; j < to; j++) {
    const r = radiusM(mode, j) * S;
    const y = BODY_Y0 + (j + 0.5) * H0;
    for (let k = 0; k < NSTONE; k++) {
      q.setFromAxisAngle(up, ((k + (j % 2) * 0.5) * Math.PI * 2) / NSTONE);
      m.compose(new THREE.Vector3(0, y, 0), q, new THREE.Vector3(r, H0, r));
      list.push(tpl.clone().applyMatrix4(m));
    }
  }
  return list.length ? mergeAll(list) : new THREE.BufferGeometry();
}

/** 井자 돌(긴 돌): 단 번호(0부터) 목록에 대해, 짝수 단은 x 방향 · 홀수 단은 z 방향 두 개씩 */
function jeongGeo(mode: number, courses: number[]): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (const j of courses) {
    const r = radiusM(mode, j) * S;
    const y = BODY_Y0 + (j + 0.5) * H0;
    const len = 2 * r + 0.1;
    for (const sgn of [-1, 1]) {
      if (j % 2 === 0) list.push(boxG(len, H0 * 0.92, H0 * 0.92, 0, y, sgn * r * 0.5));
      else list.push(boxG(H0 * 0.92, H0 * 0.92, len, sgn * r * 0.5, y, 0));
    }
  }
  return list.length ? mergeAll(list) : new THREE.BufferGeometry();
}

const WIN_STARTS = [12, 6, 20];
const JEONG_SETS = [[18, 19, 24, 25], [8, 9, 14, 15], [22, 23, 26]];

function defsOf(c: Ctx, mode: number, dark: THREE.Material, winAt: number, jeongSet: number[]): PartDef[] {
  const M = c.M;
  const defs: PartDef[] = [];
  defs.push({ key: 'base', mat: M.granite, geo: mergeAll([boxG(5.36 * S, BASE_H, 5.36 * S, 0, BASE_H / 2, 0), boxG(5.18 * S, BASE_H, 5.18 * S, 0, BASE_H * 1.5, 0)]) });
  defs.push({ key: 'bodyLow', mat: M.granite, geo: bodyGeo(mode, 0, SAG_AT) });
  defs.push({ key: 'bodyHigh', mat: M.granite, geo: bodyGeo(mode, SAG_AT, NB) });
  const wy = BODY_Y0 + (winAt + 1.5) * H0;
  const wr = radiusM(mode, winAt + 1) * S;
  defs.push({ key: 'win', mat: dark, geo: mergeAll([boxG(0.95 * S, 3 * H0 * 0.98, 0.04, 0, wy, wr + 0.004)]) });
  defs.push({ key: 'jeong', mat: M.stoneLight, geo: jeongGeo(mode, jeongSet) });
  const tb: THREE.BufferGeometry[] = [];
  const a = 0.24;
  for (const sgn of [-1, 1]) {
    tb.push(boxG(0.62, 0.06, 0.06, 0, TOP_Y0 + 0.03, sgn * a));
    tb.push(boxG(0.06, 0.06, 0.62, sgn * a, TOP_Y0 + 0.09, 0));
  }
  defs.push({ key: 'top', mat: M.stoneLight, geo: mergeAll(tb) });
  return defs;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowD);
  const M = c.M;
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const W = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];
  const dark = new THREE.MeshBasicMaterial({ color: 0x15110d });

  // ── 상태 ──
  let active = false;
  let mode = TAPER_OK;
  let winAt = WIN_STARTS[0]!;
  let jeongSet = JEONG_SETS[0]!;
  let easy = true;
  let baseOn = true;
  let bodyTarget = NB;
  let bodyN = NB;
  let bodyDone = true;
  let winOn = true;
  let jeongOn = true;
  let topOn = true;
  let flaw: '' | 'wide' | 'much' = '';
  let sagK = 0;
  let ghostWin = 0;
  let ghostJeong = 0;
  let model = new THREE.Group();
  let mesh = new Map<string, THREE.Mesh>();
  let labels: THREE.Mesh | null = null;
  const pushUp = new Arrow3(M.push, 0.016);
  const pushDown = new Arrow3(M.push, 0.016);
  const arrows = new THREE.Group();
  arrows.add(pushUp.group, pushDown.group);
  const tPush = tag(FORCE.push, 0.055, PUSH);
  arrows.add(tPush);
  arrows.visible = false;
  g.add(arrows);
  let res: ReturnType<typeof resultLine> | null = null;
  let stepBtns: HTMLButtonElement[] = [];
  let winBtns: HTMLButtonElement[] = [];
  let jeongBtns: HTMLButtonElement[] = [];
  let winRow: HTMLElement | null = null;
  let jeongRow: HTMLElement | null = null;
  let count: HTMLElement | null = null;
  let taperSeg: { el: HTMLElement; set(i: number): void } | null = null;
  let demo = false;
  let demoT = 0;
  let demoI = 0;
  let nextAt = 0;

  const shownCount = (): number => Math.floor(bodyN + 1e-6);
  const rebuild = (): void => {
    disposeTree(model);
    const a = assemble(defsOf(c, mode, dark, winAt, jeongSet), active);
    model = a.group;
    mesh = a.mesh;
    g.add(model);
    if (labels) {
      labels.geometry.dispose();
      labels.removeFromParent();
    }
    const L = D.labels;
    const h = 0.05;
    const wd = (t: string): number => h * (0.9 + t.length * 0.95);
    const right = (t: string, y: number): { text: string; pos: [number, number, number]; color: number } => ({ text: t, pos: [0.55 + wd(t) / 2, y, 0.15], color: D_COLOR });
    const left = (t: string, y: number): { text: string; pos: [number, number, number]; color: number } => ({ text: t, pos: [-0.55 - wd(t) / 2, y, 0.15], color: D_COLOR });
    labels = tagSheet(
      [
        right(L.top, TOP_Y0 + 0.2),
        right(L.jeong, BODY_Y0 + 25 * H0 - 0.03),
        right(L.courses, BODY_Y0 + 20 * H0),
        left(L.body, BODY_Y0 + 20 * H0),
        left(L.window, BODY_Y0 + 13.5 * H0),
        left(L.base, BASE_H)
      ],
      h
    );
    g.add(labels);
    labels.visible = !active || (bodyDone && topOn);
    applyVisible();
    paintModel();
  };
  const applyVisible = (): void => {
    for (const [k, m] of mesh) {
      m.visible = !active || ((k === 'base' && baseOn) || (k === 'bodyLow' && bodyN > 0.5) || (k === 'bodyHigh' && bodyN > SAG_AT) || (k === 'win' && (winOn || ghostWin > 0)) || (k === 'jeong' && (jeongOn || ghostJeong > 0)) || (k === 'top' && topOn));
    }
  };
  const paintModel = (): void => {
    const lo = mesh.get('bodyLow');
    const hi = mesh.get('bodyHigh');
    const per = template().attributes.position!.count * NSTONE;
    if (lo) lo.geometry.setDrawRange(0, per * Math.max(0, Math.min(SAG_AT, shownCount())));
    if (hi) hi.geometry.setDrawRange(0, per * Math.max(0, Math.min(NB - SAG_AT, shownCount() - SAG_AT)));
  };
  rebuild();
  light(c, W(0, 3.8, 1.8), W(0, 0.9, 0), { intensity: 190, angle: 0.42 });

  const setRes = (kind: 'ok' | 'bad' | 'info' | '', text: string): void => res?.set(kind, text);
  const paint = (): void => {
    const done = [baseOn, bodyDone && !flaw, winOn, jeongOn, topOn];
    stepBtns.forEach((b, i) => {
      b.classList.toggle('done', !!done[i]);
      const next = done.findIndex((d) => !d);
      b.classList.toggle('ar-blink', easy && i === next);
    });
    winBtns.forEach((b, i) => b.classList.toggle('ar-blink', easy && i === 0 && !winOn));
    jeongBtns.forEach((b, i) => b.classList.toggle('ar-blink', easy && i === 0 && !jeongOn));
    if (winRow) winRow.style.display = bodyDone && !flaw && !winOn ? '' : 'none';
    if (jeongRow) jeongRow.style.display = winOn && !jeongOn ? '' : 'none';
    if (count) count.textContent = `${fill(D.exp.count, { 수: shownCount() })} · ${D.exp.course}`;
    if (labels) labels.visible = !active || (bodyDone && topOn);
    applyVisible();
  };
  const resetBody = (): void => {
    bodyTarget = 0;
    bodyN = 0;
    bodyDone = false;
    winOn = jeongOn = topOn = false;
    flaw = '';
    sagK = 0;
    ghostWin = ghostJeong = 0;
  };
  const failText = (): string => (flaw === 'wide' ? D.exp.failWide : D.exp.failNarrow);
  const setTaper = (i: number): void => {
    if (mode === i && !flaw) return;
    mode = i;
    taperSeg?.set(i);
    if (active) resetBody();
    rebuild();
    if (active) setRes('', '');
    paint();
  };
  const press = (i: number): void => {
    if (i === 0) {
      if (baseOn) return;
      baseOn = true;
      setRes('info', fill(D.exp.placed, { 이름: D.exp.steps[0]! }));
    } else if (i === 1) {
      if (!baseOn) return setRes('bad', D.exp.failOrder);
      if (flaw) return setRes('bad', failText());
      if (bodyTarget > 0) return;
      bodyTarget = NB;
      setRes('info', fill(D.exp.placed, { 이름: D.exp.steps[1]! }));
    } else if (i === 2) {
      if (flaw) return setRes('bad', failText());
      if (!bodyDone) return setRes('bad', D.exp.failOrder);
      setRes('info', D.exp.pickWin);
    } else if (i === 3) {
      if (!winOn) return setRes('bad', D.exp.failOrder);
      setRes('info', D.exp.pickJeong);
    } else if (i === 4) {
      if (!jeongOn) return setRes('bad', D.exp.failOrder);
      topOn = true;
      setRes('ok', `${D.exp.success}. ${D.girth}`);
    }
    paint();
  };
  const pickWin = (i: number): void => {
    if (!bodyDone || winOn) return;
    winAt = WIN_STARTS[i]!;
    if (i === 0) {
      winOn = true;
      rebuild();
      setRes('info', fill(D.exp.placed, { 이름: D.exp.steps[2]! }));
    } else {
      winOn = false;
      ghostWin = 1.4;
      rebuild();
      setRes('bad', D.exp.failWindow);
    }
    paint();
  };
  const pickJeong = (i: number): void => {
    if (!winOn || jeongOn) return;
    jeongSet = JEONG_SETS[i]!;
    if (i === 0) {
      jeongOn = true;
      rebuild();
      setRes('info', fill(D.exp.placed, { 이름: D.exp.steps[3]! }));
    } else {
      jeongOn = false;
      ghostJeong = 1.4;
      rebuild();
      setRes('bad', D.exp.failJeong);
    }
    paint();
  };
  const reset = (): void => {
    demo = false;
    mode = TAPER_OK;
    taperSeg?.set(0);
    baseOn = false;
    resetBody();
    winAt = WIN_STARTS[0]!;
    jeongSet = JEONG_SETS[0]!;
    rebuild();
    setRes('', '');
    paint();
  };

  const exp = new Exp({
    title: D.title,
    line: D.line,
    desc: D.desc,
    view: viewOf(s, top, 3.5, 1.9, 0.95, 0),
    orbit: [1.2, 6],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      easy = true;
      mode = TAPER_OK;
      baseOn = false;
      resetBody();
      winAt = WIN_STARTS[0]!;
      jeongSet = JEONG_SETS[0]!;
      levelRow(p, D.exp.easy, D.exp.normal, (e) => {
        easy = e;
        paint();
      });
      tagSeg(p.body.querySelector('.mk-exp-seg'), 'lv');
      p.text(D.exp.how);
      p.body.appendChild(el('div', 'ar-sec', D.exp.taperHead));
      taperSeg = p.choices(D.exp.tapers, (i) => {
        demo = false;
        setTaper(i);
      });
      tagSeg(taperSeg.el, 'taper');
      p.body.appendChild(forceLegend(false));
      p.body.appendChild(el('div', 'ar-sec', D.exp.stackHead));
      const grid = el('div', 'ar-pick');
      stepBtns = D.exp.steps.map((t, i) => {
        const b = kBtn(`st${i}`, `${i + 1} ${t}`, () => {
          demo = false;
          press(i);
        });
        grid.appendChild(b);
        return b;
      });
      p.body.appendChild(grid);
      winRow = el('div', '');
      winRow.appendChild(el('div', 'ar-sec', D.exp.pickWin));
      const wb = el('div', 'ar-pick');
      winBtns = D.exp.wins.map((t, i) => {
        const b = kBtn(`win${i}`, t, () => {
          demo = false;
          pickWin(i);
        });
        wb.appendChild(b);
        return b;
      });
      winRow.appendChild(wb);
      p.body.appendChild(winRow);
      jeongRow = el('div', '');
      jeongRow.appendChild(el('div', 'ar-sec', D.exp.pickJeong));
      const jb = el('div', 'ar-pick');
      jeongBtns = D.exp.jeongs.map((t, i) => {
        const b = kBtn(`jeong${i}`, t, () => {
          demo = false;
          pickJeong(i);
        });
        jb.appendChild(b);
        return b;
      });
      jeongRow.appendChild(jb);
      p.body.appendChild(jeongRow);
      count = el('p', 'ar-count');
      p.body.appendChild(count);
      res = resultLine(p.body);
      const row = el('div', 'ar-row');
      row.append(
        demoBtn(() => {
          reset();
          demo = true;
          demoT = 0;
          demoI = 0;
          nextAt = 0.3;
          setRes('info', D.exp.demo);
        }),
        resetBtn(p, reset)
      );
      p.body.appendChild(row);
      rebuild();
      paint();
    },
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      infoInto(p, STATIONS[D.id], D_COLOR);
    },
    exit: () => {
      active = false;
      demo = false;
      res = null;
      stepBtns = [];
      winBtns = [];
      jeongBtns = [];
      winRow = jeongRow = count = null;
      taperSeg = null;
      mode = TAPER_OK;
      baseOn = winOn = jeongOn = topOn = bodyDone = true;
      bodyTarget = bodyN = NB;
      flaw = '';
      sagK = 0;
      ghostWin = ghostJeong = 0;
      winAt = WIN_STARTS[0]!;
      jeongSet = JEONG_SETS[0]!;
      rebuild();
    }
  });
  c.kit.station({ id: D.id, title: D.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: top + 2.6, verb: UI.look, experience: exp, desc: D.desc });
  tags.add(D.title, W(0, 2.45, 0.0), { yaw: s.yaw, color: D_COLOR });
  tags.add(D.part, W(0, 2.31, 0.0), { yaw: s.yaw, color: D_COLOR });
  const unexpose = exposeState('cheom', () => ({ mode, bodyN: +bodyN.toFixed(1), bodyDone, baseOn, winOn, jeongOn, topOn, flaw, sagK: +sagK.toFixed(2), easy, kind: res?.kind() ?? '', demo, active }));

  const demoSeq: (() => boolean | void)[] = [
    () => setTaper(TAPER_OK),
    () => press(0),
    () => press(1),
    () => bodyDone,
    () => press(2),
    () => pickWin(0),
    () => press(3),
    () => pickJeong(0),
    () => press(4)
  ];

  return {
    update(dt) {
      if (demo) {
        demoT += dt;
        if (demoT >= nextAt) {
          const r = demoSeq[demoI]?.();
          if (r !== false) {
            demoI++;
            nextAt = demoT + 0.8;
            if (demoI >= demoSeq.length) demo = false;
          }
        }
      }
      // 한 단씩 쌓인다(많이 들이면 SAG_AT 단에서 멈추고 위쪽이 내려앉는다)
      if (active && bodyN < bodyTarget) {
        bodyN = Math.min(bodyTarget, bodyN + dt * 9);
        if (mode === TAPER_MUCH && bodyN >= SAG_AT + 3 && !flaw) {
          bodyTarget = bodyN;
          flaw = 'much';
          setRes('bad', D.exp.failNarrow);
        } else if (bodyN >= NB && !bodyDone) {
          bodyDone = true;
          if (mode === TAPER_WIDE) {
            flaw = 'wide';
            setRes('bad', D.exp.failWide);
          } else setRes('info', D.exp.okTaper);
        }
        paintModel();
        paint();
      }
      const sagT = flaw === 'much' ? 1 : 0;
      sagK = ease(sagK, sagT, dt, 2.2);
      const hi = mesh.get('bodyHigh');
      if (hi) {
        hi.position.set(0.05 * sagK, -0.05 * sagK, 0);
        hi.rotation.z = -0.1 * sagK;
      }
      // 틀린 자리를 잠깐 보여 준 뒤 거둔다
      if (ghostWin > 0) {
        ghostWin -= dt;
        if (ghostWin <= 0) {
          winAt = WIN_STARTS[0]!;
          rebuild();
          paint();
        }
      }
      if (ghostJeong > 0) {
        ghostJeong -= dt;
        if (ghostJeong <= 0) {
          jeongSet = JEONG_SETS[0]!;
          rebuild();
          paint();
        }
      }
      // 눌려요: 위의 돌이 아래 단을 누르고 땅이 받친다
      arrows.visible = active && bodyN > 1 && !flaw;
      if (arrows.visible) {
        const topY = Math.min(TOP_Y0, BODY_Y0 + shownCount() * H0);
        const ax = 0.7;
        pushDown.set(new THREE.Vector3(ax, topY + 0.4, 0), new THREE.Vector3(ax, topY + 0.08, 0));
        pushUp.set(new THREE.Vector3(ax, -0.0, 0), new THREE.Vector3(ax, 0.3, 0));
        tPush.position.set(ax + 0.28, (topY + 0.3) / 2, 0.05);
      }
    },
    dispose() {
      unexpose();
      exp.exit();
    }
  };
}
