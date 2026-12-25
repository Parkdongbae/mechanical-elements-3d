// sky-wright-flyer 「1903년의 비행기와 네 번의 비행」 — 활주 나무 레일 위에 선 복엽기 모형(날개폭 12.3 m 를 2.0 m 로 줄임): 위·아래 천 날개 + 나무 버팀대 · 날개 앞쪽의 승강타 둘(앞 날개) ·
//   수직 꼬리날개 둘 · 아래 날개 위 휘발유 기관 + 체인 + 뒤쪽 프로펠러 둘 · 엉덩이로 움직이는 받침대와 날개 비트는 줄 · 활주 썰매(스키드).
// 체험: 뜨는 데 필요한 것 셋 — ① 양력을 내는 날개 ② 앞으로 미는 힘(기관과 프로펠러) ③ 조종(승강타·날개 비틀기·방향타) — 을 하나씩 달고 「시험 비행」.
//   하나라도 빠지면 못 뜨는 까닭이 보인다: 날개가 없으면 달려도 위로 밀리지 않고 / 기관이 없으면 바람이 약해 양력이 모자라고 / 조종이 없으면 떠올라도 머리가 들려 내려온다.
//   셋을 갖추면 날고, 그때서야 「네 번의 비행」 기록 막대(값 표 값)가 열려 하나씩 날려 볼 수 있다. 쉬움은 갖춘 개수와 까닭 한 줄이 보이고, 보통은 단추만 있다.
//   「시범 보기」는 날개 → 기관 → 조종을 차례로 달고 날아 성공 글로 끝난다. 숫자는 값 표의 값뿐(체험용 계산 없음).
// 그리기: 받침·레일은 정적 묶음, 움직이는 건 날개 묶음 · 기관 묶음 · 프로펠러 둘 · 조종 묶음 · 몸틀(스키드)뿐(묶음마다 재질별로 합침).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, el, resultLine, infoInto, light, boxPlinth, rod, slotView, B_COLOR, THRUST, LIFT as LIFT_C } from '../common';
import { FLYER, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { bake, clothWing, follow, box, cyl, ensureBCss } from './kit';

const F = FLYER;
const E = F.exp;
const D2R = Math.PI / 180;
const SPAN = 2.03;
const CH = 0.33;
const GAP = 0.34;
const YL = 0.1; // 아래 날개 높이
const X_START = -0.5;
const X_END = 0.85;
const YAW = -0.62; // 트랙 방향(받침 틀 기준)
const PYR_L = YL + GAP * 0.5; // 프로펠러 높이

type Need = 'wing' | 'engine' | 'control';
const NEEDS: Need[] = ['wing', 'engine', 'control'];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = 0.8;
  boxPlinth(c, x, z, 1.5, 1.2, top, true, c.M.glowB);
  const M = c.M;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const W = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, y, z - lx * fx + lz * fz];

  // ───── 정적: 레일 · 눈금 ─────
  const stat = new THREE.Group();
  stat.position.set(x, top, z);
  stat.rotation.y = s.yaw;
  c.statics.add(stat);
  // 비행기와 레일은 받침 모서리에 비스듬히 놓아 앞쪽에서 날개 폭과 코가 함께 보이게 한다(트랙 틀 = 받침 틀을 YAW 만큼 돌린 것)
  const railG = new THREE.Group();
  railG.rotation.y = YAW;
  stat.add(railG);
  railG.add(box(2.7, 0.025, 0.07, M.wood, 0, 0.0125, 0));
  for (let k = -6; k <= 6; k++) railG.add(box(0.05, 0.012, 0.22, M.woodDark, k * 0.2, 0.006, 0));
  // 트랙 틀 좌표 → 받침 틀 좌표
  const ca = Math.cos(YAW);
  const sa = Math.sin(YAW);
  const TL = (tx0: number, ty: number, tz: number): [number, number, number] => {
    const tx = tx0 + X_START; // 처음 자리(레일 뒤쪽)에 선 비행기 기준
    return [tx * ca + tz * sa, ty, -tx * sa + tz * ca];
  };
  // 이름표(정적): 부품 가까이 두고 가는 선(받침 틀)으로 잇는다
  // 제목은 조금 서쪽·낮게(동쪽 뒤 벽의 「여섯 물음」 패널과 겹쳐 보이지 않게)
  tags.add(F.title, W(-1.0, top + 1.42, -0.5), { yaw: s.yaw, color: B_COLOR });
  const lab: [string, [number, number, number], [number, number, number]][] = [
    [F.labels.wing, TL(0.0, YL + GAP, 0.3), [0.05, 1.28, -0.7]],
    [F.labels.elevator, TL(0.8, YL + 0.12, 0.3), [1.22, 0.55, 0.05]],
    [F.labels.rudder, TL(-0.86, YL + 0.22, 0.1), [-1.05, 1.12, -0.7]],
    [F.labels.props, TL(-0.5, PYR_L + 0.1, -0.4), [-1.05, 0.9, -0.7]],
    [F.labels.chain, TL(-0.34, YL + 0.12, -0.2), [0.1, 0.9, -0.7]],
    // 앞쪽 두 이름표는 받침 앞 가장자리 바로 위(낮게) — 앞에서 볼 때 비행기를 가리지 않게
    [F.labels.engine, TL(-0.04, YL + 0.1, 0.13), [-0.75, 0.1, 1.12]],
    [F.labels.cradle, TL(0.18, YL + 0.03, -0.12), [0.7, 0.1, 1.12]]
  ];
  // 이름표 선: 가는 원기둥은 멀리서 들쭉날쭉한 검은 줄로 보여서, 1 픽셀 선(옅은 나무색) 한 묶음으로 그린다
  const linePts: number[] = [];
  for (const [text, anchor, at] of lab) {
    tags.add(text, W(at[0], top + at[1], at[2]), { yaw: s.yaw, color: B_COLOR });
    const y0 = at[1] > 0.5 ? at[1] - 0.07 : at[1] + 0.06;
    linePts.push(at[0], y0, at[2], anchor[0], anchor[1], anchor[2]);
  }
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePts, 3));
  const tagLines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0xc8a06a, transparent: true, opacity: 0.75 }));
  tagLines.position.set(x, top, z);
  tagLines.rotation.y = s.yaw;
  c.kit.root.add(tagLines);
  light(c, [x + fx * 2.3 + 0.9 * fz, 5.2, z + fz * 2.3 - 0.9 * fx], [x, top + 0.3, z], { intensity: 190, angle: 0.5 });

  // ───── 움직이는 것: 비행기(몸틀 + 세 묶음) ─────
  const root = new THREE.Group();
  root.position.set(x, top, z);
  root.rotation.y = s.yaw;
  c.kit.root.add(root);
  const track = new THREE.Group();
  track.rotation.y = YAW;
  root.add(track);
  const plane = new THREE.Group();
  track.add(plane);
  // 비행기 부품 한 벌을 host 에 단다(체험용 한 벌 + 체험 밖에서 보이는 통째로 합친 한 벌)
  const PXR = -0.5;
  const mkParts = (plane: THREE.Group) => {
  // 몸틀: 스키드 둘 + 버팀 + 아래 날개 받침 막대 + 레일 위 작은 수레
  const frame = new THREE.Group();
  for (const sg of [-1, 1]) {
    const sk = cyl(0.014, 1.3, M.wood, 8);
    sk.rotation.z = Math.PI / 2;
    sk.position.set(0.1, 0.02, sg * 0.3);
    frame.add(sk);
    for (const px of [-0.3, 0.45]) frame.add(rod([px, 0.02, sg * 0.3], [px, YL, sg * 0.3], 0.008, M.wood, 5));
  }
  frame.add(box(0.5, 0.025, 0.06, M.woodDark, 0.0, 0.038, 0));
  bake(frame);
  plane.add(frame);
  // 날개 묶음: 위·아래 천 날개 + 버팀대
  const wings = new THREE.Group();
  for (const y of [YL, YL + GAP]) {
    const w = new THREE.Mesh(clothWing(CH, SPAN, 0.014, 6, 6), M.cloth);
    w.position.set(0, y, 0);
    wings.add(w);
    wings.add(rod([CH * 0.45, y + 0.004, -SPAN / 2], [CH * 0.45, y + 0.004, SPAN / 2], 0.007, M.wood, 5));
    wings.add(rod([-CH * 0.45, y + 0.002, -SPAN / 2], [-CH * 0.45, y + 0.002, SPAN / 2], 0.005, M.wood, 5));
  }
  for (const zz of [-0.98, -0.78, -0.55, -0.33, -0.11, 0.11, 0.33, 0.55, 0.78, 0.98]) {
    wings.add(rod([CH * 0.42, YL, zz], [CH * 0.42, YL + GAP, zz], 0.006, M.wood, 5));
    wings.add(rod([-CH * 0.42, YL, zz], [-CH * 0.42, YL + GAP, zz], 0.006, M.wood, 5));
  }
  bake(wings);
  plane.add(wings);
  // 기관 묶음: 기관(상자 + 실린더 넷) + 체인 둘(앞 날개 → 프로펠러 둘 뒤 톱니바퀴)
  const PYR = YL + GAP * 0.5;
  const PZ = 0.4;
  const engine = new THREE.Group();
  engine.add(box(0.22, 0.09, 0.14, M.steelDark, -0.04, YL + 0.07, 0.13));
  for (let k = 0; k < 4; k++) {
    const cy = cyl(0.022, 0.07, M.alu, 8);
    cy.position.set(-0.11 + k * 0.045, YL + 0.15, 0.13);
    engine.add(cy);
  }
  engine.add(cyl(0.035, 0.04, M.steelDark, 10));
  engine.children[engine.children.length - 1]!.position.set(-0.17, YL + 0.08, 0.13);
  // 체인: 기관 → 프로펠러 톱니바퀴(교차해서 한쪽은 반대로 돈다)
  engine.add(rod([-0.17, YL + 0.08, 0.17], [PXR + 0.02, PYR, PZ], 0.006, M.steelDark, 5));
  engine.add(rod([-0.17, YL + 0.08, 0.09], [PXR + 0.02, PYR, -PZ], 0.006, M.steelDark, 5));
  for (const sg of [-1, 1]) {
    const sp = cyl(0.03, 0.02, M.steelDark, 10);
    sp.rotation.z = Math.PI / 2;
    sp.position.set(PXR + 0.02, PYR, sg * PZ);
    engine.add(sp);
  }
  bake(engine);
  plane.add(engine);
  // 프로펠러 둘(따로 돈다)
  const props: THREE.Group[] = [];
  for (const sg of [-1, 1]) {
    const pg = new THREE.Group();
    pg.position.set(PXR, PYR, sg * PZ);
    pg.userData.by = PYR;
    // 날 두 장은 따로 한 묶음(전시 상태에서도 이것만 천천히 돌린다), 가운데 축은 x 축 원기둥이라 돌려도 모습이 같다
    const blades = new THREE.Group();
    for (const a of [0, Math.PI]) {
      const bl = box(0.012, 0.2, 0.05, M.wood, 0, 0.11, 0);
      const h = new THREE.Group();
      h.rotation.x = a;
      bl.rotation.y = 0.45;
      h.add(bl);
      blades.add(h);
    }
    bake(blades);
    pg.add(blades);
    pg.userData.blades = blades;
    pg.add(cyl(0.016, 0.05, M.steelDark, 8));
    pg.children[pg.children.length - 1]!.rotation.z = Math.PI / 2;
    bake(pg, [blades]);
    props.push(pg);
    plane.add(pg);
  }
  // 조종 묶음: 앞 승강타 둘(위아래로 겹친 두 판) · 수직 꼬리날개 둘 · 엉덩이 받침대 + 날개 비트는 줄
  const ctrl = new THREE.Group();
  for (const y of [YL + 0.04, YL + 0.04 + 0.12]) {
    const el2 = new THREE.Mesh(clothWing(0.1, 0.62, 0.004, 3, 2), M.cloth);
    el2.position.set(0.8, y, 0);
    ctrl.add(el2);
  }
  for (const zz of [-0.1, 0.1]) {
    ctrl.add(rod([0.1, YL + 0.02, zz], [0.78, YL + 0.04, zz * 0.9], 0.006, M.wood, 5)); // 앞쪽 버팀 막대
    ctrl.add(rod([0.8, YL + 0.04, zz * 2.4], [0.8, YL + 0.16, zz * 2.4], 0.005, M.wood, 4));
  }
  for (const zz of [-0.1, 0.1]) {
    const rd = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.28), M.cloth);
    rd.position.set(-0.86, YL + 0.18, zz);
    rd.rotation.y = Math.PI / 2;
    ctrl.add(rd);
    ctrl.add(rod([-0.15, YL + 0.02, zz], [-0.86, YL + 0.05, zz], 0.006, M.wood, 5));
    ctrl.add(rod([-0.15, YL + GAP, zz], [-0.86, YL + 0.3, zz], 0.006, M.wood, 5));
  }
  ctrl.add(box(0.2, 0.022, 0.46, M.woodDark, 0.18, YL + 0.025, -0.12)); // 엉덩이 받침대
  ctrl.add(rod([0.1, YL + 0.04, -0.12], [-0.16, YL + 0.015, -SPAN / 2 + 0.03], 0.0035, M.steelDark, 4)); // 날개 비트는 줄
  ctrl.add(rod([0.1, YL + 0.04, -0.12], [-0.16, YL + 0.015, SPAN / 2 - 0.03], 0.0035, M.steelDark, 4));
  bake(ctrl);
  plane.add(ctrl);
  return { frame, wings, engine, props, ctrl };
  };
  const { wings, engine, props, ctrl } = mkParts(plane);
  // 체험 밖(전시 상태)에서는 완성한 비행기를 한 덩어리로 합쳐 보인다(재질별 그리기 몇 번)
  const idleG = new THREE.Group();
  idleG.position.set(X_START, 0, 0);
  // 전시 상태: 프로펠러 날만 남기고 한 덩어리로 합친다(날은 천천히 돈다 — 서로 반대로)
  const idleBlades = mkParts(idleG).props.map((pg) => pg.userData.blades as THREE.Group);
  bake(idleG, idleBlades);
  track.add(idleG);
  let live = false;
  const part: Record<Need, THREE.Object3D[]> = { wing: [wings], engine: [engine, ...props], control: [ctrl] };
  const showV: Record<Need, number> = { wing: 0, engine: 0, control: 0 };
  const wantV: Record<Need, boolean> = { wing: false, engine: false, control: false };
  // 바람 화살표(앞으로 미는 힘 · 양력): 날 때만 잠깐 보여 준다
  void THRUST;
  void LIFT_C;

  // ───── 상태 ─────
  type Fly = { kind: 'ok' | 'wing' | 'engine' | 'control'; t: number; dur: number; cruise: number; rec: number };
  let easy = true;
  let fly: Fly | null = null;
  let succeeded = false;
  let demo = -1;
  let demoT = 0;
  let res: ReturnType<typeof resultLine> | null = null;
  let tip: HTMLElement | null = null;
  let hintEl: HTMLElement | null = null;
  let countEl: HTMLElement | null = null;
  const needBtn: Partial<Record<Need, HTMLButtonElement>> = {};
  let flyBtn: HTMLButtonElement | null = null;
  let recBox: HTMLElement | null = null;
  let recBtns: HTMLButtonElement[] = [];
  let prog = 0;

  const have = (): number => NEEDS.filter((n) => wantV[n]).length;
  const paintNeeds = (): void => {
    for (const n of NEEDS) needBtn[n]?.classList.toggle('sk-on', wantV[n]);
    if (countEl) countEl.textContent = easy ? E.count.replace('{수}', String(have())) : '';
    if (hintEl) {
      hintEl.textContent = '';
      if (easy) {
        const miss = NEEDS.filter((n) => !wantV[n]);
        if (miss.length) hintEl.textContent = E.why[NEEDS.indexOf(miss[0]!)] ?? '';
      }
    }
  };
  const paintRecs = (): void => {
    recBtns.forEach((b) => (b.disabled = !succeeded));
    if (recBox) recBox.classList.toggle('sk-lock', !succeeded);
  };
  const setNeed = (n: Need, on: boolean): void => {
    wantV[n] = on;
    paintNeeds();
    res?.set('', '');
  };
  const start = (kind: Fly['kind'], dur = 4.6, cruise = 0.3, rec = -1): void => {
    fly = { kind, t: 0, dur, cruise, rec };
    prog = 0;
    res?.set('', '');
    if (tip) tip.textContent = '';
  };
  const missing = (): Need[] => NEEDS.filter((n) => !wantV[n]);
  const test = (): void => {
    const m = missing();
    if (!m.length) start('ok');
    else start(m.includes('wing') ? 'wing' : m.includes('engine') ? 'engine' : 'control', 3.6);
  };
  const failText = (): string => {
    const m = missing();
    const parts = m.map((n) => (n === 'wing' ? E.failWing : n === 'engine' ? E.failEngine : E.failControl));
    return parts.join(' ');
  };
  const afterFly = (f: Fly): void => {
    if (f.rec >= 0) return;
    if (f.kind === 'ok') {
      succeeded = true;
      paintRecs();
      res?.set('ok', E.success);
    } else res?.set('bad', failText());
  };
  const reset = (): void => {
    for (const n of NEEDS) wantV[n] = false;
    fly = null;
    succeeded = false;
    demo = -1;
    paintNeeds();
    paintRecs();
    res?.set('', '');
    if (tip) tip.textContent = '';
    plane.position.set(X_START, 0, 0);
    plane.rotation.set(0, 0, 0);
  };

  const exp = new Exp({
    title: F.title,
    line: F.line,
    desc: F.desc,
    view: ((vw) => ({ pos: vw.pos, target: [vw.target[0], top + 0.3, vw.target[2]] as [number, number, number] }))(slotView(s, top, 3.3, 1.9)),
    orbit: [1.6, 6.5],
    build: (_x: ExperienceCtx, p) => {
      ensureBCss();
      live = true;
      const help = el('p', 'mk-exp-note', E.easy);
      p.choices(UI.levels, (i) => {
        easy = i === 0;
        help.textContent = easy ? E.easy : E.normal;
        paintNeeds();
      });
      p.body.appendChild(help);
      p.text(E.how);
      E.needs.forEach((label, i) => {
        const b = p.button(label, () => {
          demo = -1;
          const n = NEEDS[i]!;
          setNeed(n, !wantV[n]);
        });
        needBtn[NEEDS[i]!] = b;
      });
      countEl = el('div', 'sk-count');
      p.body.appendChild(countEl);
      hintEl = el('div', 'sk-tip');
      p.body.appendChild(hintEl);
      flyBtn = p.button(E.test, () => {
        demo = -1;
        test();
      }, true);
      tip = el('div', 'sk-tip');
      p.body.appendChild(tip);
      res = resultLine(p.body);
      // 네 번의 비행 기록(값 표 값, 막대) — 셋을 갖춘 뒤에 하나씩 날려 본다
      p.body.appendChild(el('div', 'sk-sec', E.recHead));
      recBox = el('div', 'sk-recs');
      recBtns = [];
      E.flights.forEach((f, i) => {
        const b = el('button', 'sk-rec');
        b.type = 'button';
        b.innerHTML = '';
        const t1 = el('span', 'sk-rec-t', `${E.ordinals[i]} · ${f.at} · ${f.who}`);
        const t2 = el('span', 'sk-rec-d', `${f.time} · ${f.dist}`);
        const bar = el('i', 'sk-rec-bar');
        const fillB = el('b');
        fillB.style.width = `${Math.max(4, Math.round((f.m / 260) * 100))}%`;
        bar.appendChild(fillB);
        b.append(t1, t2, bar);
        b.addEventListener('click', () => {
          demo = -1;
          for (const n of NEEDS) wantV[n] = true;
          paintNeeds();
          start('ok', 3.4 + Math.min(1, f.m / 260) * 5.2, 0.25 + Math.min(1, f.m / 260) * 0.5, i);
          if (tip) tip.textContent = `${E.ordinals[i]} 비행: ${f.at} ${f.who} · ${f.time} · ${f.dist}`;
        });
        recBtns.push(b);
        recBox!.appendChild(b);
      });
      p.body.appendChild(recBox);
      const row = el('div', 'sk-row');
      const dm = el('button', 'mk-btn', UI.demo);
      dm.type = 'button';
      dm.addEventListener('click', () => {
        reset();
        demo = 0;
        demoT = 0;
        if (tip) tip.textContent = E.demo;
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', reset);
      row.append(dm, again);
      p.body.appendChild(row);
      p.text([E.ground, E.air, E.see]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      reset();
    },
    after: (_x, p) => infoInto(p, STATIONS[F.id], B_COLOR),
    exit: () => {
      demo = -1;
      live = false;
      fly = null;
    }
  });
  c.kit.station({ id: F.id, title: F.title, pos: [x + fx * 1.5, z + fz * 1.5], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.9, bubbleY: top + 1.9, verb: UI.look, experience: exp, desc: F.desc });
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__skyFlyer = {
      state: () => ({ easy, have: have(), want: { ...wantV }, flying: fly ? fly.kind : '', succeeded, res: res?.kind() ?? '', text: res?.el.textContent ?? '' })
    };
  }
  plane.position.set(X_START, 0, 0);
  for (const n of NEEDS) for (const o of part[n]) o.visible = false;

  const ss = (a: number, b: number, v: number): number => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  return {
    update(dt) {
      plane.visible = live;
      idleG.visible = !live;
      if (!live) {
        idleBlades[0]!.rotation.x += dt * 1.2;
        idleBlades[1]!.rotation.x -= dt * 1.2;
        return;
      }
      // 시범: 날개 → 기관 → 조종을 차례로 달고 날아 성공으로 끝낸다
      if (demo >= 0) {
        demoT += dt;
        if (demoT > 0.6 && !wantV.wing) setNeed('wing', true);
        if (demoT > 1.6 && !wantV.engine) setNeed('engine', true);
        if (demoT > 2.6 && !wantV.control) setNeed('control', true);
        if (demoT > 3.6 && !fly && !succeeded) {
          test();
          demo = -1;
        }
      }
      // 부품이 들어오고 나가는 모습
      for (const n of NEEDS) {
        showV[n] = follow(showV[n], wantV[n] ? 1 : 0, dt, 7);
        const v = showV[n];
        for (const o of part[n]) {
          o.visible = v > 0.02;
          o.position.y = (o.userData.by ?? 0) + (1 - v) * (n === 'wing' ? 0.9 : n === 'engine' ? 0.7 : 0.8);
        }
      }
      // 비행
      let spin = 0;
      if (fly) {
        fly.t += dt;
        const u = Math.min(1, fly.t / fly.dur);
        let px = X_START;
        let py = 0;
        let pitch = 0;
        let jitter = 0;
        if (fly.kind === 'ok') {
          const roll = ss(0, 0.25, u);
          px = X_START + 0.4 * roll * roll + (X_END - X_START - 0.4) * ss(0.2, 1, u);
          const H = 0.3 + (fly.rec >= 0 ? 0.04 : 0);
          py = H * ss(0.25, 0.5, u) * (1 - ss(0.82, 1, u)) + 0.02 * Math.sin(u * 14) * ss(0.5, 0.6, u) * (1 - ss(0.82, 0.95, u));
          pitch = (8 * ss(0.25, 0.45, u) - 8 * ss(0.75, 1, u)) * D2R;
          spin = 40;
        } else if (fly.kind === 'wing') {
          px = X_START + 1.1 * (u * (2 - u));
          spin = wantV.engine ? 40 : 0;
        } else if (fly.kind === 'engine') {
          px = X_START + 0.04 * Math.sin(u * 30) * (1 - u);
          jitter = 0.015 * Math.sin(u * 40);
          spin = 0;
        } else {
          px = X_START + 1.45 * ss(0, 0.8, u);
          py = 0.24 * ss(0.15, 0.45, u) * (1 - ss(0.6, 1, u));
          pitch = 30 * D2R * ss(0.2, 0.55, u) * (1 - ss(0.75, 1, u));
          spin = 40;
        }
        plane.position.set(px, py, 0);
        plane.rotation.z = pitch + jitter;
        prog = u;
        if (u >= 1) {
          const f = fly;
          fly = null;
          afterFly(f);
          if (f.kind === 'ok' && f.rec < 0) {
            plane.position.set(X_END, 0, 0);
          }
        }
      } else if (Math.abs(plane.position.x - X_START) > 0.001 && !fly) {
        // 날고 난 뒤 레일 처음 자리로 천천히 돌아온다
        plane.position.x = follow(plane.position.x, X_START, dt, 2.2);
        plane.rotation.z = follow(plane.rotation.z, 0, dt, 4);
        plane.position.y = follow(plane.position.y, 0, dt, 4);
      }
      void prog;
      void flyBtn;
      const w = spin;
      props[0]!.rotation.x += dt * w;
      props[1]!.rotation.x -= dt * w;
    },
    dispose() {
      exp.exit();
    }
  };
}
