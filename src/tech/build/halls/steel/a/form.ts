// steel-formwork 「거푸집과 굳히기」 — 네모 받침 위 「거푸집 한 칸」(보 하나를 굳히는 틀): 바닥판 + 옆판 넷 + 철근(아래쪽) + 콘크리트 + 다지는 막대 + 양생 덮개.
// 앞쪽 옆판은 속(철근·빈틈)이 보이게 비쳐 그린다(창에도 적음).
// 체험: 틀 짜기 → 철근 놓기 → 콘크리트 붓기 → 다지기 → 양생 켜기 → (굳기를 기다림) → 틀 떼기. 시멘트는 보통 / 빨리 세지는 것(붓기 전에 고름).
//   실패: 다지기 건너뜀 · 굳기 전에 틀을 뗌(옆으로 퍼지는 데까지) · 양생 안 함(겉에 잔금) · 철근 없음. 그 밖의 차례 틀림은 안내만.
// 세기는 체험용 어림: ds = (끝 세기 − s) ÷ τ. 보통 τ 6일, 빨리 세지는 시멘트 τ 2.4일(B2-142), 양생을 안 하면 끝 세기가 절반(B2-129). 0.45 부터 틀을 뗄 수 있다.
// 「떼어 보기」: 옆판을 벌려 콘크리트 모양을 본다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, btn, el, infoInto, light, plinthFor, slotView, photoStand, rng, ease, smooth, clamp01, A_COLOR } from '../common';
import { A_EXP, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { sfx } from '../../../../../musk/kit/audio';
import { frameOf, boxG, cylG, mergeGeos, bar, fillIn, paintToggle, addRow, Lab, Script } from './kit';

const D = A_EXP.form;
const T = STATIONS['steel-formwork'];
const L = T.labels!;
/** 보 치수(길이·높이·폭)와 바닥판 윗면 */
const BL = 1.5;
const BH = 0.32;
const BD = 0.3;
const Y0 = 0.06;
const PT = 0.026;
const CZ = 0.1;
const READY = 0.45;
const DAY_RATE = 0.85;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const top = plinthFor(c, s, c.M.glowA);
  const f = frameOf(c, s, top);
  const M = c.M;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);

  // ── 움직이지 않는 것: 받침 각목 · 바닥판 · 시멘트 포대 ──
  f.S(mergeGeos([-0.6, 0, 0.6].map((x) => boxG(0.07, Y0 - PT, 0.6, x, (Y0 - PT) / 2, 0))), M.woodDark, 0, 0, CZ);
  f.S(boxG(BL + 0.1, PT, BD + 0.1, 0, Y0 - PT / 2, 0), M.ply, 0, 0, CZ);
  const bag = (x: number, y: number, z: number, ry: number): void => {
    const g = new THREE.SphereGeometry(0.5, 14, 10);
    g.scale(0.4, 0.13, 0.26);
    f.S(g, M.paper, x, y, z, ry);
  };
  bag(0.98, 0.065, -0.5, 0.1);
  bag(0.98, 0.17, -0.5, -0.12);

  // ── 옆판 넷(아래 모서리를 축으로 세우고 눕힌다) ──
  const glassPly = c.P.get('steel:aPly', () => new THREE.MeshStandardMaterial({ color: 0xd9ac72, roughness: 0.6, transparent: true, opacity: 0.3, depthWrite: false }));
  const ribs = (w: number, n: number, z: number): THREE.BufferGeometry[] => Array.from({ length: n }, (_, i) => boxG(0.035, BH, 0.03, -w / 2 + 0.06 + (i * (w - 0.12)) / (n - 1), BH / 2, z));
  const pivot = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, z: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(x, Y0, z);
    g.add(new THREE.Mesh(geo, mat));
    f.g.add(g);
    return g;
  };
  const front = pivot(boxG(BL, BH, PT, 0, BH / 2, PT / 2), glassPly, 0, CZ + BD / 2);
  front.add(new THREE.Mesh(mergeGeos([...ribs(BL, 4, PT + 0.015), boxG(BL, 0.03, 0.03, 0, BH - 0.015, PT + 0.015)]), M.wood));
  const backP = pivot(mergeGeos([boxG(BL, BH, PT, 0, BH / 2, -PT / 2), ...ribs(BL, 4, -PT - 0.015)]), M.ply, 0, CZ - BD / 2);
  const endG = (sx: number): THREE.BufferGeometry => boxG(PT, BH, BD + PT * 2, (sx * PT) / 2, BH / 2, 0);
  const endL = pivot(endG(-1), M.ply, -BL / 2, CZ);
  const endR = pivot(endG(1), M.ply, BL / 2, CZ);

  // ── 철근(아래쪽 셋 + 묶음 띠) ──
  const rg: THREE.BufferGeometry[] = [];
  for (const z of [-0.085, 0, 0.085]) {
    // 왼쪽 끝은 옆판 밖으로 조금 나온다(부은 뒤에도 철근이 어디 있는지 보이게)
    const g = new THREE.CylinderGeometry(0.011, 0.011, BL + 0.03, 8);
    g.rotateZ(Math.PI / 2);
    g.translate(-0.065, 0.055, z);
    rg.push(g);
  }
  for (const z of [-0.085, 0.085]) {
    const g = new THREE.CylinderGeometry(0.006, 0.006, BL - 0.1, 6);
    g.rotateZ(Math.PI / 2);
    g.translate(0, BH - 0.06, z);
    rg.push(g);
  }
  for (let i = 0; i < 7; i++) {
    const x = -0.6 + i * 0.2;
    rg.push(boxG(0.008, 0.008, 0.2, x, 0.042, 0), boxG(0.008, 0.008, 0.2, x, BH - 0.052, 0), boxG(0.008, BH - 0.09, 0.008, x, BH / 2, -0.1), boxG(0.008, BH - 0.09, 0.008, x, BH / 2, 0.1));
  }
  const cage = new THREE.Mesh(mergeGeos(rg), M.rebar);
  f.g.add(cage);

  // ── 콘크리트(꼭짓점을 옮겨 퍼짐을 그린다) ──
  const conM = new THREE.MeshStandardMaterial({ color: 0x8d8b86, roughness: 0.75 });
  const cg = new THREE.BoxGeometry(BL - 0.004, 1, BD - 0.004, 26, 6, 8);
  cg.translate(0, 0.5, 0);
  const base = (cg.attributes.position as THREE.BufferAttribute).array.slice() as Float32Array;
  const con = new THREE.Mesh(cg, conM);
  con.position.set(0, Y0, CZ);
  f.g.add(con);
  const shape = (h: number, k: number): void => {
    const pa = cg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) {
      const x = base[i * 3]!;
      const y = base[i * 3 + 1]!;
      const z = base[i * 3 + 2]!;
      const lump = 1 + 0.12 * k * Math.sin(x * 9 + z * 5);
      const w = 1 - y;
      pa.setXYZ(i, x * (1 + 0.16 * k * w), y * BH * h * (1 - 0.42 * k * lump), z * (1 + 1.25 * k * w * lump));
    }
    pa.needsUpdate = true;
    cg.computeVertexNormals();
  };
  // 빈틈(겉에 드러난 어두운 구멍)
  const NV = 34;
  const voids = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), c.P.get('steel:aVoid', () => new THREE.MeshStandardMaterial({ color: 0x35332f, roughness: 1 })), NV);
  voids.frustumCulled = false;
  f.g.add(voids);
  const rv = rng(31);
  const vAt = Array.from({ length: NV }, () => ({ x: (rv() - 0.5) * (BL - 0.12), y: 0.03 + rv() * (BH - 0.07), r: 0.009 + rv() * 0.014 }));
  const dummy = new THREE.Object3D();
  const placeVoids = (k: number, h: number): void => {
    vAt.forEach((v, i) => {
      const on = v.y < BH * h - 0.02 ? Math.max(0.0001, i < 4 ? 0.45 + 0.55 * k : k) : 0.0001;
      dummy.position.set(v.x, Y0 + v.y, CZ + BD / 2 - 0.002);
      dummy.scale.set(v.r * 1.2 * on, v.r * on, 0.004 * on);
      dummy.updateMatrix();
      voids.setMatrixAt(i, dummy.matrix);
    });
    voids.instanceMatrix.needsUpdate = true;
  };
  // 겉의 잔금(양생을 하지 않았을 때)
  const cr: THREE.BufferGeometry[] = [];
  const rc = rng(63);
  for (let k = 0; k < 6; k++) {
    let x = -0.62 + k * 0.24;
    let y = BH - 0.004;
    for (let j = 0; j < 5; j++) {
      const nx = x + (rc() - 0.5) * 0.06;
      const ny = y - 0.026 - rc() * 0.012;
      const g = new THREE.BoxGeometry(0.004, Math.hypot(nx - x, ny - y) * 1.1, 0.003);
      g.rotateZ(Math.atan2(nx - x, y - ny));
      g.translate((x + nx) / 2, (y + ny) / 2, BD / 2);
      cr.push(g);
      x = nx;
      y = ny;
    }
  }
  const cracks = new THREE.Mesh(mergeGeos(cr), c.P.get('steel:aCrack', () => new THREE.MeshBasicMaterial({ color: 0x1c1a18 })));
  cracks.position.set(0, Y0, CZ);
  cracks.visible = false;
  f.g.add(cracks);

  // ── 붓는 통 · 다지는 막대 · 양생 덮개 ──
  const bucket = new THREE.Group();
  bucket.add(new THREE.Mesh(cylG(0.13, 0.05, 0.2, 0, 0.1, 0, 20, true), c.P.get('steel:aTub', () => new THREE.MeshStandardMaterial({ color: 0x5b646d, metalness: 0.4, roughness: 0.55, side: THREE.DoubleSide }))));
  bucket.add(new THREE.Mesh(cylG(0.03, 0.036, 0.3, 0, -0.18, 0, 12), M.wet));
  bucket.visible = false;
  f.g.add(bucket);
  const vibG = mergeGeos([cylG(0.018, 0.018, 0.3, 0, 0, 0, 12), cylG(0.01, 0.01, 0.34, 0, 0.3, 0, 8), boxG(0.13, 0.07, 0.07, 0, 0.66, 0)]);
  const vib = new THREE.Mesh(vibG, M.steelDark);
  f.g.add(vib);
  const VH: [number, number, number] = [1.08, 0.0, 0.3];
  f.S(cylG(0.07, 0.08, 0.05, 0, 0, 0, 16), M.frame, VH[0], 0, VH[2]);
  const cover = new THREE.Mesh(mergeGeos([boxG(BL + 0.06, 0.012, BD + 0.08, 0, 0, 0), boxG(BL + 0.06, 0.07, 0.008, 0, -0.035, BD / 2 + 0.04)]), c.P.get('steel:aCover', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x5f9fc4 : 0x427594, roughness: 0.7 })));
  f.g.add(cover);

  photoStand(c, s, top, { lx: -0.7, lz: -0.6, y: 0.86, width: 0.64 });

  f.label(L.side!, -0.98, 0.52, 0.14);
  f.label(L.rebar!, -0.98, 0.14, 0.3);
  f.label(L.concrete!, 0.42, 0.04, 0.64);
  f.label(L.vib!, 1.02, 0.84, 0.32);
  f.label(L.cover!, 0.5, 0.56, -0.2);
  light(c, f.W(0, 3.6, 1.6), f.W(0, 0.25, 0), { intensity: 85, angle: 0.44 });

  // ── 상태 ──
  const lab = new Lab();
  let active = false;
  let explode = 0;
  let expK = 0;
  let framed = true;
  let barred = true;
  let poured = true;
  let vibbed = true;
  let cure = true;
  let stripped = false;
  let fast = false;
  let str = 1;
  let day = 0;
  let dayCured = 0;
  let panelK = 1;
  let cageK = 1;
  let pourK = 1;
  let vibT = -1;
  let voidK = 0;
  let voidS = -1;
  let coverK = 1;
  let slump = 0;
  let slumpTo = 0;
  let shownH = -1;
  let shownS = -1;
  let paintT = 0;
  let ui: { steps: HTMLButtonElement[]; fast: HTMLButtonElement; day: HTMLElement; str: ReturnType<typeof bar>; ready: ReturnType<typeof bar>; voidB: ReturnType<typeof bar> } | null = null;

  const doneList = (): boolean[] => [framed, barred, poured, vibbed, cure, stripped];
  const next = (): number => {
    const d = doneList();
    const i = d.findIndex((v) => !v);
    return i < 0 ? 6 : i;
  };
  const paintUi = (): void => {
    if (!ui) return;
    const d = doneList();
    const n = next();
    ui.steps.forEach((b, i) => {
      // 차례 번호는 쉬움에서만 보이고, 보통에서는 단추 자리도 섞는다
      b.textContent = lab.easy ? `${i + 1}. ${D.steps[i]}` : D.steps[i]!;
      b.style.order = lab.easy ? '' : String([3, 0, 5, 2, 4, 1][i]);
      b.classList.toggle('sl-on', d[i]!);
      b.classList.toggle('sl-blink', lab.easy && !stripped && i === n && (i < 5 || str >= READY));
    });
    paintToggle(ui.fast, fast, D.fastOn, D.fastOff);
    ui.day.textContent = fillIn(D.dayText, { 일: Math.floor(day) });
    ui.str.set(str, '', 'rgba(63,191,106,.75)');
    ui.ready.set(poured ? str / READY : 0, poured ? (str >= READY ? D.readyYes : D.readyNo) : '', str >= READY ? 'rgba(63,191,106,.75)' : 'rgba(232,116,60,.7)');
    ui.voidB.set(poured ? (vibbed ? 0.1 : 0.8) : 0, poured ? (vibbed ? D.voidFew : D.voidMany) : D.voidNone, vibbed ? 'rgba(63,191,106,.75)' : 'rgba(232,116,60,.75)');
  };
  const clear = (): void => {
    framed = barred = poured = vibbed = cure = stripped = false;
    str = 0;
    day = dayCured = 0;
    panelK = 0;
    cageK = 0;
    pourK = 0;
    vibT = -1;
    voidK = 1;
    slump = slumpTo = 0;
    cracks.visible = false;
  };
  const resetAll = (): void => {
    script.stop();
    clear();
    fast = false;
    lab.res?.set('', '');
    paintUi();
  };
  const order = (): void => lab.res?.set('info', fillIn(D.order, { 일: D.steps[Math.min(5, next())]! }));
  const press = (i: number): void => {
    const r = lab.res;
    if (!r || stripped) return;
    if (i === 0) {
      if (!framed) {
        framed = true;
        sfx('blip');
        r.set('', '');
      }
    } else if (!framed) order();
    else if (i === 1) {
      if (barred) return;
      if (poured) r.set('bad', D.failNoRebar);
      else {
        barred = true;
        sfx('blip');
        r.set('', '');
      }
    } else if (i === 2) {
      if (poured) return;
      poured = true;
      sfx('blip');
      r.set('info', D.poured);
    } else if (!poured) order();
    else if (i === 3) {
      if (vibbed) return;
      if (str >= 0.3) r.set('bad', D.failNoVib);
      else {
        vibbed = true;
        vibT = 0;
        r.set('info', D.vibbed);
      }
    } else if (i === 4) {
      cure = !cure;
      sfx('blip');
      r.set('', '');
    } else {
      // 틀 떼기
      stripped = true;
      vibT = -1;
      if (str < READY) {
        slumpTo = 1;
        r.set('bad', D.failEarly);
      } else if (!barred) r.set('bad', D.failNoRebar);
      else if (!vibbed) r.set('bad', D.failNoVib);
      else if (dayCured < day * 0.5) {
        cracks.visible = true;
        r.set('bad', D.failNoCure);
      } else r.set('ok', fast ? `${D.success}. ${D.successFast}` : D.success);
    }
    paintUi();
  };
  const script = new Script(
    [
      [0.3, () => press(0)],
      [1.4, () => press(1)],
      [2.5, () => press(2)],
      [4.4, () => press(3)],
      [6.4, () => press(4)],
      [13.0, () => press(5)],
      [
        16.0,
        () => {
          clear();
          fast = true;
          lab.res?.set('info', D.fastOn);
          paintUi();
        }
      ],
      [16.4, () => press(0)],
      [17.2, () => press(1)],
      [18.0, () => press(2)],
      [19.7, () => press(3)],
      [21.4, () => press(4)],
      [23.6, () => press(5)]
    ],
    24
  );

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: slotView(s, top, 2.5, 1.2),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      lab.top(p, D, () => paintUi());
      const fastB = btn(D.fastOff, 'fast', () => {
        if (poured) return lab.res?.set('info', D.fastLocked);
        fast = !fast;
        paintUi();
      });
      addRow(p.body, fastB);
      const pick = el('div', 'sl-pick');
      const steps = D.steps.map((t, i) =>
        btn(
          `${i + 1}. ${t}`,
          `step${i}`,
          () => {
            script.stop();
            press(i);
          },
          'mk-btn'
        )
      );
      pick.append(...steps);
      p.body.appendChild(pick);
      const day = el('div', 'sl-count');
      p.body.appendChild(day);
      ui = { steps, fast: fastB, day, str: bar(p.body, D.strBar), ready: bar(p.body, D.readyBar), voidB: bar(p.body, D.voidBar) };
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
      p.slider({ label: UI.explode, min: 0, max: 1, step: 0.01, value: 0, ends: UI.explodeEnds, format: () => '', onInput: (v) => (explode = v) });
      resetAll();
    },
    after: (_x, p) => {
      p.text(D.see, 'mk-exp-note');
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('faster'), ' ', noteEl('size'));
      p.body.appendChild(n);
      infoInto(p, T, A_COLOR);
    },
    exit: () => {
      active = false;
      script.stop();
      lab.exit();
      ui = null;
      explode = 0;
      rest();
    }
  });
  /** 가만히 둘 때: 틀 안에서 굳는 보(덮개는 뒤로 반쯤 걷음) */
  const rest = (): void => {
    clear();
    framed = barred = poured = vibbed = cure = true;
    panelK = cageK = pourK = 1;
    voidK = 0;
    str = 1;
  };
  rest();

  c.kit.station({ id: s.id, title: T.title, pos: [s.pos[0] + fx * 1.0, s.pos[1] + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.3, verb: UI.try, experience: exp, desc: T.desc });
  tags.add(T.title, f.W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });
  tags.add(T.part!, f.W(0, -0.4, 0.815), { yaw: s.yaw, color: A_COLOR });

  const wetC = new THREE.Color(0x7f7d77);
  const dryC = new THREE.Color(0xc4c2bc);
  return {
    update(dt, t) {
      script.update(dt);
      expK = ease(expK, explode, dt, 8);
      // 시간: 부은 뒤부터 흐른다
      if (active && poured && !stripped && pourK > 0.98) {
        const dd = dt * DAY_RATE;
        day += dd;
        if (cure) dayCured += dd;
        const max = cure ? 1 : 0.5;
        const tau = cure ? (fast ? 2.4 : 6) : fast ? 1.4 : 3;
        if (str < max) str += ((max - str) * dd) / tau;
        paintT -= dt;
        if (paintT <= 0) {
          paintT = 0.15;
          paintUi();
        }
      }
      // 옆판: 눕힘(0) → 세움(1). 떼면 다시 눕는다. 떼어 보기는 옆으로 벌림
      panelK = ease(panelK, framed && !stripped ? 1 : 0, dt, 5);
      const lay = (1 - panelK) * (Math.PI / 2 - 0.02);
      front.rotation.x = lay;
      backP.rotation.x = -lay;
      endL.rotation.z = lay;
      endR.rotation.z = -lay;
      front.position.z = CZ + BD / 2 + 0.2 * expK;
      backP.position.z = CZ - BD / 2 - 0.16 * expK;
      endL.position.x = -BL / 2 - 0.2 * expK;
      endR.position.x = BL / 2 + 0.2 * expK;
      // 철근: 위에서 내려온다
      cage.visible = barred;
      cageK = ease(cageK, barred ? 1 : 0, dt, 4);
      cage.position.set(0, Y0 + 0.55 * (1 - cageK), CZ);
      // 붓기
      if (poured && pourK < 1) pourK = Math.min(1, pourK + dt * 0.7);
      con.visible = poured && pourK > 0.02;
      bucket.visible = active && poured && pourK < 1;
      if (bucket.visible) bucket.position.set(-0.55 + 1.1 * pourK, Y0 + BH + 0.34, CZ);
      slump = ease(slump, slumpTo, dt, 1.8);
      if (Math.abs(pourK - shownH) > 0.004 || Math.abs(slump - shownS) > 0.003) {
        shownH = pourK;
        shownS = slump;
        shape(Math.max(0.02, pourK), slump);
        voidS = -1;
      }
      // 다지기: 막대가 끝에서 끝까지 오르내리며 간다
      if (vibT >= 0) {
        vibT += dt;
        const k = clamp01(vibT / 1.8);
        vib.position.set(-0.6 + 1.2 * k, Y0 + 0.05 + 0.1 * Math.abs(Math.sin(vibT * 5)) + Math.sin(t * 90) * 0.002, CZ);
        voidK = 1 - k;
        if (k >= 1) vibT = -1;
      } else vib.position.set(...VH);
      const vShow = poured && slump < 0.05 ? voidK : 0;
      if (Math.abs(vShow + pourK - voidS) > 0.01) {
        voidS = vShow + pourK;
        placeVoids(vShow, pourK);
      }
      voids.visible = poured && slump < 0.05;
      // 덮개: 켜면 위를 덮고, 끄거나 떼면 뒤로 걷힌다
      coverK = ease(coverK, active ? (cure && !stripped ? 1 : 0) : 0.45, dt, 4);
      cover.position.set(0, Y0 + BH + 0.05 - 0.03 * smooth(0.8, 1, coverK), CZ - 0.5 * (1 - coverK));
      conM.color.copy(wetC).lerp(dryC, clamp01(str * 1.3)).multiplyScalar(c.bright ? 1 : 0.68);
    },
    dispose() {
      exp.exit();
    }
  };
}
