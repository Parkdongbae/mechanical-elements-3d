// sky-engine 「프로펠러와 제트 엔진」 — 받침 위 왼쪽에 1903년 꼴 프로펠러 기관(도는 날개가 공기를 뒤로 밀어요), 오른쪽에 터보제트 기관의 단면(앞이 열려 안이 보임).
// 제트 기관 단면: 흡입구 → 압축기(여러 줄의 작은 날개) → 연소실(불꽃) → 터빈 → 노즐, 터빈과 압축기를 가운데 축이 잇는다(T2-160 ~ T2-164).
// 공기 알갱이가 흡입구 앞에서 노즐 밖까지 한 길로 이어져 흐르고(차갑게 → 눌려 → 불에 데워져 → 빠르게 뿜어져 나감), 뿜는 쪽의 반대(앞)로 추력 화살표가 선다.
// 체험: 다섯 구간 카드(흡입·압축·연소·터빈·배기)를 차례로 놓고, 「연료 넣기」·「가운데 축 잇기」를 켠 뒤 「돌려 보기」.
//   실패 세 갈래: 차례가 틀림(아무것도 못 시작) / 축이 안 이어짐(압축기가 서서 공기 알갱이가 입구에서 못 들어가고, 불이 붙지 않아 터빈도 시동 때처럼 천천히만 돎) / 연료 없음(시동기만 천천히 돌고 불꽃·추력 없음).
//   모두 맞으면 터빈이 압축기를 돌려 기관이 계속 돈다. 쉬움은 칸마다 이름의 첫 글자가 보인다. 시범은 카드·연료·축을 차례로 채우고 돌린다.
// 숫자는 체험용(막대의 눈금)이다. 터보팬(팬 키우기)은 이 전시대에서 모형으로 만들지 않고 설명 글(함께 알아 둘 것)로만 둔다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow, el, resultLine, levelRow, infoInto, light, slotView, clamp01, lerp, D_COLOR, COLD, HOT, THRUST, FLOW } from '../common';
import { ENGINE, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { base, register, devState, ensureDCss, cardRow, btnRow, shuffled, type CardRow } from './kit';

const E = ENGINE.exp;
const Y0 = 0.62;
/** 단면 겉틀의 (반지름, 축 위치) — 흡입구 · 압축기 · 연소실 · 터빈 · 노즐 */
const PROFILE: [number, number][] = [
  [0.34, -0.36],
  [0.39, -0.34],
  [0.31, -0.28],
  [0.3, -0.12],
  [0.27, 0.1],
  [0.24, 0.28],
  [0.36, 0.3],
  [0.36, 0.64],
  [0.29, 0.68],
  [0.28, 0.94],
  [0.17, 1.3]
];
const rAt = (x: number): number => {
  if (x <= PROFILE[0]![1]) return PROFILE[0]![0];
  for (let i = 1; i < PROFILE.length; i++) {
    const a = PROFILE[i - 1]!;
    const b = PROFILE[i]!;
    if (x <= b[1]) return lerp(a[0], b[0], (x - a[1]) / (b[1] - a[1]));
  }
  return PROFILE[PROFILE.length - 1]![0];
};
const X_IN = -0.62; // 프로펠러 기관(x −1.18 ~ −0.72) 뒤에서 시작 — 프로펠러 바람이 제트 흡입구로 이어져 보이지 않게
const X_OUT = 1.9;
const NJ = 34;
const NP = 14;

type Run = 'idle' | 'ok' | 'order' | 'shaft' | 'fuel';

/** 방사 날개 한 줄들을 한 지오메트리로(축은 x) */
function bladeRows(rows: { x: number; n: number; hub: number; tip: number; w: number; chord: number; pitch: number }[]): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (const r of rows) {
    for (let k = 0; k < r.n; k++) {
      const g = new THREE.BoxGeometry(r.w, r.tip - r.hub, r.chord);
      g.rotateY(r.pitch);
      g.translate(0, (r.tip + r.hub) / 2, 0);
      g.rotateX((k / r.n) * Math.PI * 2);
      g.translate(r.x, 0, 0);
      list.push(g);
    }
  }
  const m = mergeGeometries(list, false)!;
  list.forEach((g) => g.dispose());
  return m;
}

function hub(x: number, rA: number, rB: number, len: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rA, rB, len, 14);
  g.rotateZ(Math.PI / 2);
  g.translate(x, 0, 0);
  return g;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const b = base(c, s);
  const { top, root, fixed } = b;
  const casing = c.P.get('sky:d:casing', () => new THREE.MeshStandardMaterial({ color: 0xa9b4c0, metalness: 0.75, roughness: 0.38, side: THREE.DoubleSide }));

  // ───── 움직이지 않는 것(받침 위 틀) ─────
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    fixed.add(o);
  };
  // 제트 단면 겉틀(앞(+z)이 열린 둘레)
  add(new THREE.LatheGeometry(PROFILE.map(([r, x]) => new THREE.Vector2(r, x)), 36, 0.95, Math.PI * 2 - 1.9), casing, 0, Y0, 0, 0, 0, -Math.PI / 2);
  // 받침 두 개(제트) · 연료 분사구 · 가운데 축의 양 끝 도막
  for (const sx of [-0.05, 0.85]) add(new THREE.BoxGeometry(0.12, Y0 - 0.34, 0.34), M.steelDark, sx, (Y0 - 0.34) / 2, 0);
  add(new THREE.CylinderGeometry(0.038, 0.038, 0.06, 10), M.chrome, 0.31, Y0, 0, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.038, 0.038, 0.06, 10), M.chrome, 0.65, Y0, 0, 0, 0, Math.PI / 2);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    add(new THREE.SphereGeometry(0.022, 8, 6), M.brass, 0.34, Y0 + Math.cos(a) * 0.2, Math.sin(a) * 0.2);
  }
  // 멈춰 있는 안내 날개
  add(
    bladeRows([
      { x: -0.05, n: 12, hub: 0.2, tip: 0.285, w: 0.01, chord: 0.035, pitch: -0.5 },
      { x: 0.13, n: 12, hub: 0.17, tip: 0.255, w: 0.01, chord: 0.035, pitch: -0.5 },
      { x: 0.8, n: 12, hub: 0.12, tip: 0.27, w: 0.012, chord: 0.04, pitch: 0.5 }
    ]),
    M.steelDark,
    0,
    Y0,
    0
  );
  // 프로펠러 기관: 몸통 · 실린더 머리 · 받침 · 앞 코
  add(new THREE.BoxGeometry(0.46, 0.3, 0.32), M.blue, -0.95, Y0 - 0.02, 0);
  for (let k = 0; k < 4; k++) add(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 10), M.alu, -1.07 + k * 0.1, Y0 + 0.2, 0);
  add(new THREE.BoxGeometry(0.4, Y0 - 0.17, 0.26), M.steelDark, -0.95, (Y0 - 0.17) / 2, 0);
  add(new THREE.CylinderGeometry(0.05, 0.08, 0.1, 12), M.brass, -1.22, Y0 - 0.02, 0, 0, 0, Math.PI / 2);

  // ───── 움직이는 것 ─────
  const propG = new THREE.Group();
  propG.position.set(-1.29, Y0 - 0.02, 0);
  propG.add(new THREE.Mesh(bladeRows([{ x: 0, n: 2, hub: 0.03, tip: 0.42, w: 0.02, chord: 0.11, pitch: 0.55 }]), M.wood));
  root.add(propG);
  const compG = new THREE.Group();
  compG.position.set(0, Y0, 0);
  compG.add(
    new THREE.Mesh(
      mergeGeometries([
        bladeRows([
          { x: -0.09, n: 14, hub: 0.07, tip: 0.27, w: 0.012, chord: 0.04, pitch: 0.55 },
          { x: 0.04, n: 14, hub: 0.08, tip: 0.24, w: 0.012, chord: 0.04, pitch: 0.55 },
          { x: 0.17, n: 14, hub: 0.09, tip: 0.215, w: 0.012, chord: 0.04, pitch: 0.55 },
          { x: 0.25, n: 14, hub: 0.1, tip: 0.19, w: 0.012, chord: 0.04, pitch: 0.55 }
        ]),
        hub(0.08, 0.075, 0.1, 0.4)
      ])!,
      M.alu
    )
  );
  root.add(compG);
  const turbG = new THREE.Group();
  turbG.position.set(0, Y0, 0);
  turbG.add(
    new THREE.Mesh(
      mergeGeometries([
        bladeRows([
          { x: 0.72, n: 14, hub: 0.1, tip: 0.27, w: 0.014, chord: 0.05, pitch: -0.55 },
          { x: 0.88, n: 14, hub: 0.1, tip: 0.275, w: 0.014, chord: 0.05, pitch: -0.55 }
        ]),
        hub(0.8, 0.1, 0.1, 0.3)
      ])!,
      M.copper
    )
  );
  root.add(turbG);
  const shaftG = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.4, 10).rotateZ(Math.PI / 2).translate(0.48, Y0, 0), M.chrome);
  root.add(shaftG);
  // 불꽃(연소실 둘레)
  const flameG = new THREE.Group();
  const fl: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 10; k++) {
    const g = new THREE.ConeGeometry(0.04, 0.3, 8);
    g.rotateZ(-Math.PI / 2);
    g.translate(0.5, 0.2, 0);
    g.rotateX((k / 10) * Math.PI * 2);
    fl.push(g);
  }
  flameG.add(new THREE.Mesh(mergeGeometries(fl)!, M.fire));
  flameG.position.set(0, Y0, 0);
  root.add(flameG);
  // 공기 알갱이(한 번에 그림)
  const parts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), NJ + NP);
  parts.frustumCulled = false;
  root.add(parts);
  // 추력 화살표(앞 = −x)
  const thrust = new Arrow(THRUST, 0.018, 0.1);
  thrust.group.position.set(1.15, 0.14, 0.6);
  root.add(thrust.group);

  // 이름표(정적 한 판)
  const L = ENGINE.labels;
  // 이름표 두 줄(아래 줄 A · 위 줄 B)과 부품까지 내려오는 가는 선
  const t = (text: string, lx: number, ly: number, lz: number, to = 0): void => {
    tags.add(text, b.W(lx, ly, lz), { yaw: s.yaw, color: D_COLOR });
    if (to > 0) add(new THREE.BoxGeometry(0.006, ly - 0.07 - to, 0.006), M.steelDark, lx, to + (ly - 0.07 - to) / 2, lz);
  };
  const RA = Y0 + 0.62;
  const RB = Y0 + 0.92;
  t(L.prop, -1.12, RA, 0, Y0 + 0.37);
  t(L.comp, 0.02, RA, 0, Y0 + 0.28);
  t(L.burn, 0.4, RA, 0, Y0 + 0.37);
  t(L.turbine, 0.84, RA, 0, Y0 + 0.29);
  t(L.nozzle, 1.2, RA, 0, Y0 + 0.2);
  t(L.inlet, -0.3, RB, 0, Y0 + 0.4);
  t(L.shaft, 0.6, RB, 0, Y0 + 0.04);
  t(L.thrust, 0.35, 0.42, 0.62);
  tags.add(ENGINE.title, b.W(0.1, Y0 + 1.4, 0), { yaw: s.yaw, color: D_COLOR });
  const c0 = b.W(0, 0, 0);
  light(c, [c0[0] + b.fx * 2.2, 5.2, c0[2] + b.fz * 2.2], [c0[0], top + 0.8, c0[2]], { intensity: 170, angle: 0.42 });

  // ───── 상태 ─────
  let easy = true;
  let fuel = false;
  let shaft = false;
  let run: Run = 'idle';
  let demoT = -1;
  let omC = 0;
  let omT = 0;
  let omP = 4;
  let flameOn = 0;
  let thrustK = 0;
  let heat = 0;
  let gain = 0.35;
  let cardsUi: CardRow | null = null;
  let fuelBtn: HTMLButtonElement | null = null;
  let shaftBtn: HTMLButtonElement | null = null;
  let tip: HTMLElement | null = null;
  let res: ReturnType<typeof resultLine> | null = null;
  let thrustM: { set(k: number, t?: string): void } | null = null;
  let fuelM: { set(k: number, t?: string): void } | null = null;
  const order = shuffled(5, 7);
  const paintBtns = (): void => {
    if (fuelBtn) {
      fuelBtn.textContent = `${E.fuel} · ${UI.onOff[fuel ? 0 : 1]}`;
      fuelBtn.classList.toggle('sk-on', fuel);
    }
    if (shaftBtn) {
      shaftBtn.textContent = `${E.shaft} · ${UI.onOff[shaft ? 0 : 1]}`;
      shaftBtn.classList.toggle('sk-on', shaft);
    }
  };
  const changed = (): void => {
    run = 'idle';
    res?.set('', '');
    cardsUi?.mark([]);
  };
  const start = (): void => {
    const ok = cardsUi!.placed().map((ci, i) => ci === i);
    cardsUi!.mark(ok);
    if (ok.some((v) => !v)) {
      run = 'order';
      res?.set('bad', E.failOrder);
    } else if (!shaft) {
      run = 'shaft';
      res?.set('bad', E.failShaft);
    } else if (!fuel) {
      run = 'fuel';
      res?.set('bad', E.failFuel);
    } else {
      run = 'ok';
      res?.set('ok', E.success);
    }
    if (tip) tip.textContent = '';
  };
  const reset = (): void => {
    fuel = false;
    shaft = false;
    run = 'idle';
    demoT = -1;
    cardsUi?.reset();
    paintBtns();
    res?.set('', '');
    if (tip) tip.textContent = '';
  };
  const exp = new Exp({
    title: ENGINE.title,
    line: ENGINE.line,
    desc: ENGINE.desc,
    view: ((v) => ({ pos: v.pos, target: b.W(-0.15, 0.62, 0) }))(slotView(s, top, 3.6, 1.45)),
    orbit: [1.4, 6.5],
    build: (_x: ExperienceCtx, p) => {
      ensureDCss();
      levelRow(p, E.easy, E.normal, (e) => {
        easy = e;
        reset();
        cardsUi?.hints(easy ? (si) => `${E.cards[si]![0]}…` : null);
      });
      p.text(E.how);
      cardsUi = cardRow(p, { cards: E.cards, order, poolLabel: E.poolLabel, slotLabel: E.slotLabel, onChange: changed });
      cardsUi.hints((si) => `${E.cards[si]![0]}…`);
      fuelBtn = p.button(E.fuel, () => {
        demoT = -1;
        fuel = !fuel;
        paintBtns();
        changed();
      });
      shaftBtn = p.button(E.shaft, () => {
        demoT = -1;
        shaft = !shaft;
        paintBtns();
        changed();
      });
      p.button(
        UI.run,
        () => {
          demoT = -1;
          start();
        },
        true
      );
      thrustM = p.meter(E.thrustBar);
      fuelM = p.meter(E.fuelBar);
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
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      paintBtns();
    },
    after: (_x, p) => infoInto(p, STATIONS[ENGINE.id], D_COLOR),
    update: (dt) => {
      if (demoT < 0) return;
      const prev = demoT;
      demoT += dt;
      const hit = (a: number): boolean => prev < a && demoT >= a;
      for (let k = 0; k < 5; k++) if (hit(0.6 + k * 0.45)) cardsUi?.put(k, k);
      if (hit(3.1)) {
        fuel = true;
        paintBtns();
      }
      if (hit(3.7)) {
        shaft = true;
        paintBtns();
      }
      if (hit(4.4)) {
        start();
        demoT = -1;
      }
    },
    exit: () => {
      demoT = -1;
    }
  });
  register(c, s, b, { title: ENGINE.title, desc: ENGINE.desc, exp });
  devState('__skyEngine', () => ({ easy, fuel, shaft, run, res: res?.kind() ?? '', text: res?.el.textContent ?? '', placed: cardsUi?.placed() ?? [] }));

  // 알갱이: 제트 쪽은 x 한 길(흡입구 앞 → 노즐 뒤), 프로펠러 쪽은 날개 원판에서 뒤로
  let sd = 11;
  const rnd = (): number => {
    sd = (sd * 1664525 + 1013904223) >>> 0;
    return sd / 4294967296;
  };
  const px: number[] = [];
  const rho: number[] = [];
  const ang: number[] = [];
  for (let i = 0; i < NJ + NP; i++) {
    px.push(i < NJ ? X_IN + rnd() * (X_OUT - X_IN) : -1.27 + rnd() * 0.7);
    rho.push(0.15 + rnd() * 0.75);
    ang.push(rnd() * Math.PI * 2);
  }
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const cC = new THREE.Color(COLD);
  const cW = new THREE.Color(0xfff2d0);
  const cH = new THREE.Color(HOT);
  const cF = new THREE.Color(FLOW);
  const back = new THREE.Vector3(-1, 0, 0);
  const speedAt = (x: number): number => (x < -0.35 ? 0.9 : x < 0.28 ? 0.75 : x < 0.66 ? 0.65 : x < 0.94 ? 1.0 : x < 1.3 ? 2.0 : 2.4);
  return {
    update(dt, tm) {
      const on = run === 'ok';
      const k = Math.min(1, dt * 3);
      omC += ((on ? 16 : run === 'fuel' ? 3 : 0) - omC) * k;
      // 축이 끊기면 압축기가 서서 공기가 안 들어오므로 불도 붙지 않고 터빈도 시동 때처럼 천천히만 돈다
      omT += ((on ? 16 : run === 'fuel' ? 3 : run === 'shaft' ? 3 : 0) - omT) * k;
      omP += ((on ? 30 : run === 'idle' ? 4 : 10) - omP) * Math.min(1, dt * 2);
      compG.rotation.x += omC * dt;
      turbG.rotation.x += omT * dt;
      propG.rotation.x += omP * dt;
      shaftG.visible = shaft;
      const burning = on;
      flameOn += ((burning ? 1 : 0) - flameOn) * Math.min(1, dt * 4);
      flameG.visible = flameOn > 0.05;
      flameG.scale.set(1, 0.5 + flameOn * 0.5 + Math.sin(tm * 40) * 0.08, 0.5 + flameOn * 0.5);
      flameG.rotation.x += dt * 2;
      thrustK += ((on ? 1 : 0) - thrustK) * Math.min(1, dt * 2.5);
      thrust.set(thrustK * 0.9, back);
      heat += ((burning ? 1 : 0) - heat) * Math.min(1, dt * 2);
      gain += ((on ? 1.25 : run === 'idle' ? 0.35 : run === 'fuel' ? 0.5 : run === 'order' ? 0 : 0.75) - gain) * Math.min(1, dt * 2);
      thrustM?.set(thrustK, '');
      fuelM?.set(fuel && run !== 'order' && run !== 'idle' ? (on ? 0.5 : 0.35) : 0, '');
      for (let i = 0; i < NJ + NP; i++) {
        let x = px[i]!;
        if (i < NJ) {
          x += speedAt(x) * gain * dt * 0.45;
          // 축이 안 이어지면 압축기가 안 돌아 알갱이가 입구에서 못 들어간다
          if (run === 'shaft' && x > -0.3) x = X_IN + rnd() * 0.3;
          if (x > X_OUT) x = X_IN;
          px[i] = x;
          const rr = x > 1.3 ? 0.13 * rho[i]! + (x - 1.3) * 0.12 : Math.max(0.05, rAt(x) - 0.05) * rho[i]!;
          dummy.position.set(x, Y0 + Math.cos(ang[i]!) * rr, Math.sin(ang[i]!) * rr);
          col.copy(cC);
          if (x > -0.12) col.lerp(cW, clamp01((x + 0.12) / 0.4) * 0.7);
          if (x > 0.3) col.lerp(cH, clamp01((x - 0.3) / 0.35) * heat);
          const fade = x > 1.3 ? clamp01(1 - (x - 1.3) / 0.6) : 1;
          dummy.scale.setScalar(0.4 + 0.8 * fade + (x > 0.94 ? 0.25 : 0));
        } else {
          // 프로펠러가 뒤(+x)로 밀어낸 공기: 날개 원판 바깥쪽 고리(기관 몸통 바깥)를 지나 기관 뒤끝까지
          x += 0.55 * (0.5 + omP / 20) * dt;
          if (x > -0.7) x = -1.27;
          px[i] = x;
          const rr = 0.2 + 0.25 * ((rho[i]! - 0.15) / 0.75);
          dummy.position.set(x, Y0 - 0.02 + Math.cos(ang[i]! + tm * 3) * rr, Math.sin(ang[i]! + tm * 3) * rr);
          col.copy(cF);
          dummy.scale.setScalar(0.9);
        }
        dummy.updateMatrix();
        parts.setMatrixAt(i, dummy.matrix);
        parts.setColorAt(i, col);
      }
      parts.instanceMatrix.needsUpdate = true;
      if (parts.instanceColor) parts.instanceColor.needsUpdate = true;
    },
    dispose() {
      exp.exit();
    }
  };
}
