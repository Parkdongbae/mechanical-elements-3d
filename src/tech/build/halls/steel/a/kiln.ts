// steel-cement-build 「시멘트 가마를 뜯어 봐요」 — 네모 받침 위 「분해 가능한 시멘트 가마」(단순하게 그린 모형, 크기는 실제와 다름):
//   왼쪽에서 오른쪽으로 석회암 · 점토 더미 → 분쇄기 → 비스듬히 누운 돌아가는 가마(낮은 끝에 불꽃) → 식히는 곳(클링커 구슬) → 석고 더미 · 곱게 가는 기계 → 시멘트 가루.
// 체험: 카드(갈아 섞기 / 가마에서 굽기 / 식히기 / 석고 넣고 곱게 갈기, 그리고 틀린 길 「석고 없이 곱게 갈기」)를 차례대로 눌러 칸에 놓는다.
//   놓을 때마다 모형이 그 일을 한다(분쇄기 떨림 → 가마가 돌고 불꽃 · 온도 막대가 약 1,480 ℃까지 → 클링커가 식어 회색 → 갈기와 가루 더미).
//   실패: 굽기 전에 곱게 갈기 · 석고를 빼기 · 식히지 않고 곧바로 갈기(B2-118·B2-119). 성공: 「석고를 넣은 시멘트는 너무 빨리 굳지 않아요」.
//   「떼어 보기」 밀대: 곱게 가는 기계 → 식히는 곳 → 돌아가는 가마 → 분쇄기 순서로 앞으로 떼어 낸다.
// 그리기 호출: 분쇄기 1 · 가마 1 · 불꽃 1 · 식히는 곳 1 · 클링커 1 · 곱게 가는 기계 2 · 가루 1. 나머지는 정적 묶음.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, el, infoInto, light, plinthFor, slotView, photoStand, rng, ease, smooth, A_COLOR } from '../common';
import { A_EXP, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { frameOf, pileG, boxG, cylG, mergeGeos, bar, fillIn, Lab, Script } from './kit';

const D = A_EXP.kiln;
const T = STATIONS['steel-cement-build'];
const L = T.labels!;
const NCL = 14;
/** 가마 축: 가운데(x,y)와 기울기(오른쪽으로 내려감) */
const KX = -0.13;
const KY = 0.31;
const SLOPE = -0.12;
const KLEN = 0.94;
const KR = 0.1;
const ky = (x: number): number => KY + SLOPE * (x - KX);
const MOUTH = KX + KLEN / 2;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const top = plinthFor(c, s, c.M.glowA);
  const f = frameOf(c, s, top);
  const M = c.M;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);

  // ── 움직이지 않는 것: 원료 더미 · 가마 받침 · 이음 띠 · 버너 관 · 석고 더미 ──
  const r0 = rng(17);
  const stones: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.DodecahedronGeometry(0.05 + r0() * 0.02, 0);
    g.translate((r0() - 0.5) * 0.18, 0.05 + (i > 2 ? 0.06 : 0), (r0() - 0.5) * 0.14);
    stones.push(g);
  }
  f.S(mergeGeos(stones), M.concreteLight, -1.1, 0, 0.34);
  const clay = new THREE.SphereGeometry(0.1, 14, 10);
  clay.scale(1.3, 0.6, 1);
  clay.translate(0, 0.05, 0);
  f.S(clay, M.brick, -1.1, 0, -0.1);
  // 가마 받침 둘
  for (const px of [-0.45, 0.2]) {
    const h = ky(px) - KR - 0.02;
    f.S(boxG(0.1, h, 0.26, 0, h / 2, 0), M.concreteDark, px, 0, 0);
  }
  // 이음 띠(분쇄기 → 가마 높은 끝, 식히는 곳 → 곱게 가는 기계)
  const belt = (a: [number, number], b: [number, number]): THREE.BufferGeometry => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const g = new THREE.BoxGeometry(len, 0.02, 0.08);
    g.rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0]));
    g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
    return g;
  };
  f.S(mergeGeos([belt([-0.72, 0.3], [-0.6, ky(-0.6) + 0.02]), belt([0.68, 0.13], [0.86, 0.17])]), M.steelDark, 0, 0, 0);
  // 버너 관(가마 낮은 끝 쪽)
  const pipe = new THREE.CylinderGeometry(0.016, 0.016, 0.3, 8);
  pipe.rotateZ(Math.PI / 2);
  pipe.translate(MOUTH + 0.27, ky(MOUTH + 0.12), 0);
  const post = cylG(0.012, 0.012, ky(MOUTH + 0.12), MOUTH + 0.4, 0, 0, 8);
  f.S(mergeGeos([pipe, post]), M.steelDark, 0, 0, 0);
  // 석고 더미
  f.S(pileG(0.09, 0.09, 0, 0, 12), M.paper, 0.8, 0, 0.42);

  // ── 움직이는 것 ──
  // 분쇄기(상자 + 깔때기)
  const hop = new THREE.CylinderGeometry(0.12, 0.05, 0.1, 4, 1, true);
  hop.rotateY(Math.PI / 4);
  hop.translate(0, 0.27, 0);
  const crusherM = c.P.get('steel:aMach', () => new THREE.MeshStandardMaterial({ color: 0x7c8a7a, metalness: 0.5, roughness: 0.5, side: THREE.DoubleSide }));
  const crusher = new THREE.Mesh(mergeGeos([boxG(0.2, 0.22, 0.22, 0, 0.11, 0), hop]), crusherM);
  const CRUSH: [number, number] = [-0.8, 0.08];
  crusher.position.set(CRUSH[0], 0, CRUSH[1]);
  f.g.add(crusher);
  // 가마(열린 원통 + 바퀴 띠 셋 + 세로 줄 넷) — kilnTilt 안에서 축을 따라 돈다
  const kilnHold = new THREE.Group();
  kilnHold.position.set(KX, KY, 0);
  kilnHold.rotation.z = Math.atan(SLOPE);
  f.g.add(kilnHold);
  const kilnM = c.P.get('steel:aKiln', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xb06a3a : 0x8a5230, metalness: 0.35, roughness: 0.55, side: THREE.DoubleSide, emissive: 0xff5a10, emissiveIntensity: 0 }));
  const kparts: THREE.BufferGeometry[] = [];
  const shell = new THREE.CylinderGeometry(KR, KR, KLEN, 22, 1, true);
  kparts.push(shell);
  for (const ty of [-0.33, 0, 0.33]) {
    const t = new THREE.TorusGeometry(KR + 0.008, 0.012, 6, 24);
    t.rotateX(Math.PI / 2);
    t.translate(0, ty, 0);
    kparts.push(t);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    kparts.push(boxG(0.018, KLEN * 0.96, 0.018, Math.cos(a) * (KR + 0.004), 0, Math.sin(a) * (KR + 0.004)));
  }
  const kg = mergeGeos(kparts);
  kg.rotateZ(Math.PI / 2);
  const kiln = new THREE.Mesh(kg, kilnM);
  kilnHold.add(kiln);
  // 불꽃(버너 끝에서 가마 쪽으로 넓어짐)
  const flameM = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false });
  const fg = new THREE.ConeGeometry(0.09, 0.3, 14, 1, true);
  fg.rotateZ(-Math.PI / 2);
  fg.translate(-0.15, 0, 0);
  const flame = new THREE.Mesh(fg, flameM);
  // 버너 끝(축을 따라 가마 입구에서 0.12 앞)에 머리를 두고 가마 쪽으로 0.3 넓어진다 — 머리 쪽을 기준으로 늘였다 줄였다
  flame.position.set(KLEN / 2 + 0.12, 0, 0);
  kilnHold.add(flame);
  // 식히는 곳(쇠 상자 + 위 격자)
  const COOL: [number, number] = [0.56, 0.0];
  const cooler = new THREE.Mesh(mergeGeos([boxG(0.26, 0.12, 0.3, 0, 0.06, 0), boxG(0.28, 0.015, 0.32, 0, 0.125, 0)]), M.steelDark);
  cooler.position.set(COOL[0], 0, COOL[1]);
  f.g.add(cooler);
  // 클링커 구슬(한 번에 그리기)
  const clM = new THREE.MeshStandardMaterial({ color: 0x6a6a68, roughness: 0.7, emissive: 0xff5a10, emissiveIntensity: 0 });
  const clinker = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.022, 0), clM, NCL);
  clinker.frustumCulled = false;
  f.g.add(clinker);
  const rc = rng(41);
  const clHome: [number, number, number][] = [];
  for (let i = 0; i < NCL; i++) clHome.push([COOL[0] + (rc() - 0.5) * 0.2, 0.15 + rc() * 0.02, COOL[1] + (rc() - 0.5) * 0.22]);
  // 곱게 가는 기계(받침 + 도는 통)
  const MILL: [number, number] = [0.98, 0.0];
  const millBase = new THREE.Mesh(mergeGeos([boxG(0.04, 0.09, 0.16, -0.12, 0.045, 0), boxG(0.04, 0.09, 0.16, 0.12, 0.045, 0)]), M.steelDark);
  millBase.position.set(MILL[0], 0, MILL[1]);
  f.g.add(millBase);
  const dg = mergeGeos([new THREE.CylinderGeometry(0.085, 0.085, 0.26, 18), boxG(0.03, 0.27, 0.03, 0.085, 0, 0), boxG(0.03, 0.27, 0.03, -0.085, 0, 0)]);
  dg.rotateZ(Math.PI / 2);
  const drum = new THREE.Mesh(dg, crusherM);
  drum.position.set(MILL[0], 0.17, MILL[1]);
  f.g.add(drum);
  // 시멘트 가루 더미
  const powder = new THREE.Mesh(pileG(0.14, 0.13, 0, 0, 18), M.concrete);
  powder.position.set(1.16, 0, 0.36);
  f.g.add(powder);

  photoStand(c, s, top, { lx: -0.72, lz: -0.6, y: 0.82, width: 0.6 });

  // 모형 이름표
  f.label(L.limestone!, -1.08, 0.22, 0.58);
  f.label(L.clay!, -1.1, 0.2, -0.02);
  f.label(L.crusher!, -0.8, 0.44, 0.2);
  f.label(L.kiln!, -0.15, 0.56, 0.12);
  f.label(L.flame!, 0.34, 0.37, 0.18);
  f.label(L.clinker!, 0.5, 0.25, 0.3);
  f.label(L.cooler!, 0.5, 0.06, 0.5);
  f.label(L.gypsum!, 0.8, 0.17, 0.62);
  f.label(L.mill!, 1.0, 0.36, 0.12);
  f.label(L.powder!, 1.12, 0.06, 0.66);
  light(c, f.W(0, 3.6, 1.6), f.W(0, 0.3, 0), { intensity: 85, angle: 0.44 });

  // ── 상태 ──
  const lab = new Lab();
  let active = false;
  let step = 0;
  let placed: number[] = [];
  let explode = 0;
  let explodeK = 0;
  let spin = 0;
  let shake = 0;
  let burnK = 1;
  let burnTo = 1;
  let heat = 1;
  let heatTo = 1;
  /** 클링커: 0 없음 · 1 가마 끝에서 떨어지는 중 · 2 식히는 곳 위 */
  let clState = 2;
  let clT = 1;
  let glowK = 0;
  let glowTo = 0;
  let grind = 0;
  let grindTo = 0;
  let barT = 0;
  let powderK = 1;
  let powderTo = 1;
  let setFast = false;
  let cardBtns: HTMLButtonElement[] = [];
  let slotEls: HTMLElement[] = [];
  let tempBar: ReturnType<typeof bar> | null = null;
  let clLine: HTMLElement | null = null;
  let setBar: ReturnType<typeof bar> | null = null;
  const dummy = new THREE.Object3D();

  const placeClinker = (): void => {
    const g = clState === 0 ? 0 : clState === 1 ? clT : 1;
    for (let i = 0; i < NCL; i++) {
      const h = clHome[i]!;
      const k = Math.min(1, Math.max(0, g * 1.6 - (i / NCL) * 0.6));
      const sx = MOUTH + 0.02;
      const sy = ky(MOUTH) - 0.05;
      dummy.position.set(sx + (h[0] - sx) * k, sy + (h[1] - sy) * k - Math.sin(k * Math.PI) * 0.02, h[2] * k);
      const gone = grind;
      const sc = clState === 0 || g * 1.6 - (i / NCL) * 0.6 <= 0 ? 0.0001 : Math.max(0.0001, 1 - gone);
      dummy.scale.setScalar(sc);
      dummy.rotation.set(i, i * 1.3, 0);
      dummy.updateMatrix();
      clinker.setMatrixAt(i, dummy.matrix);
    }
    clinker.instanceMatrix.needsUpdate = true;
  };
  const paintUi = (): void => {
    cardBtns.forEach((b) => {
      const i = Number(b.dataset.i);
      const done = placed.includes(i);
      b.classList.toggle('done', done);
      b.disabled = done;
      b.classList.toggle('sl-blink', lab.easy && i === step && step < 4);
    });
    slotEls.forEach((e, j) => {
      const p = placed[j];
      e.classList.toggle('good', p != null);
      e.textContent = `${j + 1}. ${p != null ? D.cards[p] : D.empty}`;
    });
  };
  const paintBars = (): void => {
    const tText = heatTo === 1 ? (heat > 0.97 ? D.tempHot : D.tempUp) : step >= 3 ? D.tempCool : D.tempCold;
    tempBar?.set(heat, tText, heatTo === 1 ? '#e8743c' : 'rgba(125,136,148,.6)');
    if (clLine) clLine.textContent = `${D.clinker}: ${clState === 0 || clT < 0 ? D.clinkerNone : grind > 0.95 ? D.clinkerGone : glowTo > 0 ? D.clinkerHot : D.clinkerCold}`;
    if (setBar) {
      if (powderTo <= 0) setBar.set(0, D.setNone);
      else if (setFast) setBar.set(0.95, D.setFast, '#d94a32');
      else setBar.set(0.5, D.setOk, '#3fbf6a');
    }
  };
  const resetAll = (): void => {
    script.stop();
    step = 0;
    placed = [];
    burnTo = 0;
    heatTo = 0;
    heat = 0;
    clState = 0;
    clT = 0;
    glowTo = 0;
    glowK = 0;
    grind = 0;
    grindTo = 0;
    powderTo = 0;
    setFast = false;
    shake = 0;
    lab.res?.set('', '');
    placeClinker();
    paintUi();
    paintBars();
  };
  const doStep = (i: number): void => {
    if (i === 0) shake = 1.2;
    else if (i === 1) {
      burnTo = 1;
      heatTo = 1;
      clState = 1;
      clT = -0.6;
      glowTo = 1;
    } else if (i === 2) {
      burnTo = 0.25;
      heatTo = 0;
      glowTo = 0;
    } else {
      grind = 0.001;
      grindTo = 1;
      powderTo = 1;
      setFast = i === 4;
    }
  };
  const press = (i: number): void => {
    const res = lab.res;
    if (!res || step >= 4) return;
    const fail = (t: string): void => {
      res.set('bad', t);
      const b = cardBtns.find((x) => Number(x.dataset.i) === i);
      b?.classList.add('bad');
      setTimeout(() => b?.classList.remove('bad'), 1100);
    };
    if (i === step) {
      placed.push(i);
      doStep(i);
      step++;
      if (step >= 4) res.set('ok', D.success);
      else res.set('info', D.done[i]!);
    } else if (i === 3 || i === 4) {
      if (step <= 1) fail(D.failGrindFirst);
      else if (step === 2) fail(D.failNoCool);
      else {
        // 석고 없이 갈면: 가루는 생기지만 굳는 빠르기가 너무 빠르다
        doStep(4);
        fail(D.failNoGypsum);
      }
    } else res.set('info', fillIn(D.order, { 일: D.cards[step]! }));
    paintUi();
    paintBars();
  };
  const script = new Script(
    [
      [0.3, () => press(0)],
      [2.0, () => press(1)],
      [5.2, () => press(2)],
      [7.4, () => press(3)]
    ],
    9.5
  );

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: slotView(s, top, 2.6, 1.3),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      lab.top(p, D, () => paintUi());
      p.slider({ label: UI.explode, min: 0, max: 1, step: 0.01, value: 0, ends: UI.explodeEnds, format: () => '', onInput: (v) => (explode = v) });
      p.body.appendChild(el('div', 'sl-sec', D.cardsTitle));
      const pick = el('div', 'sl-pick');
      cardBtns = [3, 0, 4, 1, 2].map((i) => {
        const b = el('button', '', D.cards[i]!);
        b.type = 'button';
        b.dataset.i = String(i);
        b.dataset.k = `card${i}`;
        b.addEventListener('click', () => {
          script.stop();
          press(i);
        });
        pick.appendChild(b);
        return b;
      });
      p.body.appendChild(pick);
      p.body.appendChild(el('div', 'sl-sec', D.slotsTitle));
      const grid = el('div', 'sl-grid');
      grid.style.gridTemplateColumns = '1fr 1fr';
      slotEls = [0, 1, 2, 3].map(() => {
        const e = el('button', '');
        e.type = 'button';
        e.tabIndex = -1;
        e.style.cursor = 'default';
        grid.appendChild(e);
        return e;
      });
      p.body.appendChild(grid);
      tempBar = bar(p.body, D.temp);
      clLine = el('div', 'sl-count');
      p.body.appendChild(clLine);
      setBar = bar(p.body, D.setBar);
      const foot = el('div');
      p.body.appendChild(foot);
      lab.bottom(
        foot,
        () => {
          resetAll();
          script.start();
          lab.res?.set('info', D.demo);
        },
        resetAll
      );
      resetAll();
    },
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      infoInto(p, T, A_COLOR);
    },
    exit: () => {
      active = false;
      script.stop();
      lab.exit();
      explode = 0;
      cardBtns = [];
      slotEls = [];
      tempBar = setBar = null;
      clLine = null;
      // 가만히 둘 때: 가마가 돌고 불꽃이 있고, 식힌 클링커와 시멘트 가루가 있다
      step = 4;
      burnTo = 1;
      heatTo = heat = 1;
      clState = 2;
      clT = 1;
      glowTo = glowK = 0;
      grind = 0;
      grindTo = 0;
      powderTo = 1;
      setFast = false;
      placeClinker();
    }
  });
  placeClinker();

  c.kit.station({ id: s.id, title: T.title, pos: [s.pos[0] + fx * 1.0, s.pos[1] + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.3, verb: UI.try, experience: exp, desc: T.desc });
  tags.add(T.title, f.W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });
  tags.add(T.part!, f.W(0, -0.4, 0.815), { yaw: s.yaw, color: A_COLOR });

  const home = {
    mill: [MILL[0], MILL[1]],
    cool: [COOL[0], COOL[1]],
    crush: [CRUSH[0], CRUSH[1]]
  };
  return {
    update(dt, t) {
      script.update(dt);
      // 떼어 보기: 곱게 가는 기계 → 식히는 곳 → 가마 → 분쇄기
      explodeK = ease(explodeK, explode, dt, 8);
      const e = explodeK;
      const off = (a: number): number => smooth(a, a + 0.25, e);
      const eM = off(0);
      const eC = off(0.25);
      const eK = off(0.5);
      const eR = off(0.75);
      millBase.position.set(home.mill[0]!, 0.12 * eM, home.mill[1]! + 0.4 * eM);
      drum.position.set(home.mill[0]!, 0.17 + 0.12 * eM, home.mill[1]! + 0.4 * eM);
      cooler.position.set(home.cool[0]!, 0.1 * eC, home.cool[1]! + 0.42 * eC);
      kilnHold.position.set(KX, KY + 0.12 * eK, 0.4 * eK);
      const sh = shake > 0 ? Math.sin(t * 60) * 0.006 : 0;
      crusher.position.set(home.crush[0]! + sh, 0.12 * eR, home.crush[1]! + 0.36 * eR);
      if (shake > 0) shake -= dt;
      // 가마: 도는 빠르기는 불꽃 세기에 따라
      burnK = ease(burnK, burnTo, dt, 2.5);
      spin += dt * (0.4 + 1.6 * burnK);
      kiln.rotation.x = spin;
      flame.visible = burnK > 0.05;
      const fl = burnK * (0.85 + 0.15 * Math.sin(t * 23) * Math.sin(t * 7.3));
      flame.scale.set(Math.max(0.01, fl), Math.max(0.01, 0.7 + 0.3 * fl), Math.max(0.01, 0.7 + 0.3 * fl));
      // 온도(약 1,480 ℃까지 오름) · 클링커
      const h0 = heat;
      heat = heatTo > heat ? Math.min(heatTo, heat + dt * 0.45) : Math.max(heatTo, heat - dt * 0.7);
      if (clState === 1) {
        clT += dt * 0.6;
        if (heat > 0.97 && clT >= 1) {
          clState = 2;
          clT = 1;
        }
      }
      glowK = ease(glowK, glowTo, dt, 1.6);
      clM.emissiveIntensity = glowK * 1.6;
      clM.color.setHex(glowK > 0.3 ? 0x8a5a3a : 0x6a6a68);
      const grinding = grindTo === 1 && grind < 1;
      if (grinding) {
        grind = Math.min(1, grind + dt * 0.6);
        drum.rotation.x += dt * 9;
        placeClinker();
        if (grind >= 1 && active) paintBars();
      } else if (!active) drum.rotation.x += dt * 0.8;
      kilnM.emissiveIntensity = burnK * (active ? 0.35 : 0.15);
      powderK = ease(powderK, powderTo, dt, 2);
      powder.visible = powderK > 0.02;
      powder.scale.setScalar(Math.max(0.01, powderK));
      if (clState === 1) placeClinker();
      barT -= dt;
      if (active && barT <= 0 && (h0 !== heat || grinding || clState === 1 || glowK > 0.02)) {
        barT = 0.12;
        paintBars();
      }
    },
    dispose() {
      exp.exit();
    }
  };
}
