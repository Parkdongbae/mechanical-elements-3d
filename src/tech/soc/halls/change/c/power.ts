// change-power 「전구와 전기」(작업자 c/) — 받침 위 두 모형을 탭으로 바꾼다.
//   ① 탄소 실 전구와 아크등: 스위치를 켜면 유리 구 안 탄소 실이 달아오르고, 아크등은 두 탄소 막대 사이 불꽃이 인다.
//   ② 공장의 힘 전하기: 왼쪽은 큰 축 하나에서 납작 벨트로 기계 셋, 오른쪽은 기계마다 전동기. 벨트의 넓은 면이 풀리 테를 감싼다.
// 체험: 카드 다섯 장 순서 세우기(경복궁 전등이 전구 앞이면 실패) · 기계 한 대만 켜 보기(큰 축이 꺼진 채 켜면 실패, 두 공장 모두 해 보면 성공).
// 그리기: 탭마다 보이는 쪽만 그린다 — 정적 부품은 한 메시로 합치고, 움직이는 것(축·벨트·바퀴 묶음·화살표)은 메시 하나씩. 글은 data.ts 의 POWER.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  type Ctx,
  type Part,
  type TagBag,
  type OrderGame,
  Exp,
  Marker,
  Timeline,
  C_COLOR,
  beltTexture,
  box,
  btn,
  cyl,
  ease,
  el,
  flatBelt,
  frame,
  frontView,
  infoInto,
  orderGame,
  photoWall,
  rigid,
  resultLine,
  rod,
  row,
  setHook,
  stationPhotos,
  tagSheet,
  world
} from '../common';
import { POWER, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';

const T = POWER.exp;
const T2 = POWER.exp2;
const P = POWER.parts;

// ───── 모형 ① 자리(받침 윗면 기준 m) ─────
const BX = -0.6; // 전구
const AX = 0.7; // 아크등
const SWX = 0.05; // 스위치

// ───── 모형 ② 자리 ─────
const SHX = -1.05; // 큰 축 가운데 x
const SHY = 1.0; // 큰 축 높이
const SH_R = 0.11; // 큰 축 풀리 반지름
const MW_R = 0.07; // 기계 풀리(바퀴) 반지름
const WHEEL_W = 0.14; // 풀리 폭(벨트 폭 0.12 가 안쪽에 앉는다)
const BELT_W = 0.12;
const MZ = [0.45, 0, -0.45]; // 기계 셋의 z(앞 → 뒤)
const LX = [-0.75, -0.5, -0.25]; // 왼쪽 공장 기계 x
const LY = 0.42;
const RX = [0.4, 0.65, 0.9]; // 오른쪽 공장 기계 x
const RY = 0.36;
const REPEAT = 0.064; // 벨트 무늬가 되풀이되는 길이(m)

function colored(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const col = new THREE.Color(hex);
  const n = g.attributes.position!.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = col.r;
    a[i * 3 + 1] = col.g;
    a[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** 축이 z 인 바퀴 조각들(테 + 붉은 살 + 붉은 가운데) — 꼭짓점 색으로 한 메시에 합친다 */
function wheelParts(r: number, w: number, x: number, y: number, z: number, rim: number, spoke: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const rimG = new THREE.CylinderGeometry(r, r, w, 24);
  rimG.rotateX(Math.PI / 2);
  out.push(colored(rimG, rim));
  for (const a of [0, Math.PI / 2]) {
    const sp = new THREE.BoxGeometry(r * 1.9, r * 0.2, w + 0.014);
    sp.rotateZ(a);
    out.push(colored(sp, spoke));
  }
  const hub = new THREE.CylinderGeometry(r * 0.3, r * 0.3, w + 0.024, 12);
  hub.rotateX(Math.PI / 2);
  out.push(colored(hub, spoke));
  for (const g of out) g.translate(x, y, z);
  return out;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, POWER.title, POWER.part, 1.62);
  const M = c.M;
  const mA = new THREE.Group();
  const mB = new THREE.Group();
  mB.visible = false;
  f.g.add(mA, mB);

  // ═════════ 모형 ① 탄소 실 전구와 아크등 ═════════
  mA.add(box(M.woodDark, [2.4, 0.04, 1.4], [0, 0.02, 0]));
  // 전구: 소켓 · 유리 구 · 지지 철사 · 탄소 실
  mA.add(cyl(M.brass, 0.1, 0.16, [BX, 0.12, 0], 'y', 18), cyl(M.iron, 0.12, 0.05, [BX, 0.22, 0], 'y', 18));
  for (const dx of [-0.07, 0.07]) mA.add(rod([BX + dx, 0.24, 0], [BX + dx, 0.47, 0], 0.006, M.steel, 5));
  const glassMesh = new THREE.Mesh(new THREE.SphereGeometry(0.3, 28, 18), M.glass);
  glassMesh.position.set(BX, 0.54, 0);
  mA.add(glassMesh);
  const filMat = new THREE.MeshStandardMaterial({ color: 0x2a2018, emissive: 0xff7a1a, emissiveIntensity: 0, roughness: 0.6 });
  filMat.name = 'cg:filament';
  const filCurve = new THREE.CatmullRomCurve3(
    [
      [-0.07, 0.47],
      [-0.07, 0.6],
      [-0.035, 0.7],
      [0, 0.58],
      [0.035, 0.7],
      [0.07, 0.6],
      [0.07, 0.47]
    ].map(([x, y]) => new THREE.Vector3(x!, y!, 0))
  );
  const filament = new THREE.Mesh(new THREE.TubeGeometry(filCurve, 48, 0.013, 6), filMat);
  filament.position.set(BX, 0, 0);
  mA.add(filament);
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xffb030, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  haloMat.name = 'cg:halo';
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.37, 20, 14), haloMat);
  halo.position.set(BX, 0.54, 0);
  halo.visible = false;
  mA.add(halo);
  // 아크등: 바닥판 · 기둥 · 팔 · 두 탄소 막대와 잡이
  mA.add(box(M.iron, [0.5, 0.05, 0.4], [AX + 0.1, 0.065, 0]));
  mA.add(cyl(M.iron, 0.035, 1.0, [AX + 0.36, 0.55, -0.12], 'y', 12));
  mA.add(rod([AX + 0.36, 0.98, -0.12], [AX, 0.98, 0], 0.025, M.iron, 8));
  mA.add(cyl(M.steel, 0.026, 0.2, [AX, 0.88, 0], 'y', 10), cyl(M.ink, 0.022, 0.18, [AX, 0.69, 0], 'y', 10));
  mA.add(cyl(M.steel, 0.035, 0.27, [AX, 0.2, 0], 'y', 10), cyl(M.ink, 0.022, 0.185, [AX, 0.4275, 0], 'y', 10));
  // 스위치 판 · 철사
  mA.add(box(M.paint, [0.34, 0.06, 0.2], [SWX, 0.07, 0.4]));
  mA.add(rod([SWX, 0.1, 0.34], [BX, 0.07, 0.1], 0.006, M.ink, 5), rod([SWX, 0.1, 0.34], [AX, 0.09, 0.1], 0.006, M.ink, 5));
  const lever = new THREE.Group();
  lever.position.set(SWX, 0.1, 0.4);
  lever.add(box(M.red, [0.035, 0.15, 0.035], [0, 0.07, 0]));
  mA.add(lever);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfff2c4, toneMapped: false });
  sparkMat.name = 'cg:spark';
  const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), sparkMat);
  spark.position.set(AX, 0.56, 0);
  spark.visible = false;
  mA.add(spark);
  // 이름표(한 판) + 가리킴 막대
  const pt = (px: number, py: number, to: [number, number, number]): void => {
    mA.add(rod([px, py + 0.04, 0.7], to, 0.004, M.ink, 4));
  };
  pt(-1.0, 0.2, [BX - 0.29, 0.46, 0.05]);
  pt(-0.45, 0.2, [BX + 0.03, 0.66, 0.02]);
  pt(0.35, 0.2, [AX, 0.56, 0.04]);
  pt(0.95, 0.2, [AX, 0.7, 0.04]);
  const tagA = tagSheet(
    [
      { text: P.glass, pos: [-1.0, 0.18, 0.7], color: C_COLOR },
      { text: P.filament, pos: [-0.45, 0.18, 0.7], color: C_COLOR },
      { text: P.spark, pos: [0.35, 0.18, 0.7], color: C_COLOR },
      { text: P.rods, pos: [0.95, 0.18, 0.7], color: C_COLOR },
      { text: POWER.lampTag, pos: [BX, 1.0, 0.1], color: C_COLOR }
    ],
    0.05
  );
  mA.add(tagA);

  // ═════════ 모형 ② 공장의 힘 전하기 ═════════
  mB.add(box(M.woodDark, [2.5, 0.04, 1.5], [0, 0.02, 0]));
  mB.add(box(M.frame, [0.03, 0.4, 1.4], [-0.02, 0.24, 0]));
  for (const z of [-0.7, 0.7]) mB.add(box(M.iron, [0.06, 1.0, 0.06], [SHX, 0.52, z]));
  // 기계 여섯(왼쪽 셋 · 오른쪽 셋): 몸통 + 받침대(왼쪽) 또는 전동기 통(오른쪽)
  const bodyMats = [M.paint, M.blue, M.green];
  for (let i = 0; i < 3; i++) {
    mB.add(box(bodyMats[i]!, [0.3, 0.22, 0.3], [LX[i]!, 0.15, MZ[i]!]));
    mB.add(box(M.iron, [0.045, 0.1, 0.045], [LX[i]!, 0.31, MZ[i]!]));
    mB.add(box(bodyMats[i]!, [0.3, 0.22, 0.3], [RX[i]!, 0.15, MZ[i]!]));
    mB.add(cyl(M.copper, 0.078, 0.2, [RX[i]!, RY, MZ[i]! - 0.05], 'z', 16));
  }
  // 큰 축(축 + 풀리 셋 + 붉은 살) — 하나의 메시로, 돌린다
  const shaftGeos: THREE.BufferGeometry[] = [];
  const shRod = new THREE.CylinderGeometry(0.035, 0.035, 1.44, 12);
  shRod.rotateX(Math.PI / 2);
  shaftGeos.push(colored(shRod, 0xaab0b6));
  for (const z of MZ) shaftGeos.push(...wheelParts(SH_R, WHEEL_W, 0, 0, z, 0x7c8288, 0xc0462e));
  const shaftMesh = new THREE.Mesh(mergeGeometries(shaftGeos, false)!, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.45 }));
  shaftMesh.position.set(SHX, SHY, 0);
  shaftGeos.forEach((g) => g.dispose());
  mB.add(shaftMesh);
  // 납작 벨트 셋(한 메시): 큰 축 풀리 → 기계 풀리. 넓은 면이 풀리 테를 감싼다
  const beltGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const bg = flatBelt([SHX, SHY], SH_R, [LX[i]!, LY], MW_R, BELT_W, 0.012, 20);
    bg.translate(0, 0, MZ[i]!);
    beltGeos.push(bg);
  }
  const beltTex = beltTexture();
  beltTex.repeat.set(1 / REPEAT, 1);
  const beltMesh = new THREE.Mesh(mergeGeometries(beltGeos, false)!, new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.75, side: THREE.DoubleSide }));
  beltGeos.forEach((g) => g.dispose());
  mB.add(beltMesh);
  // 기계 풀리 셋 + 전동기 바퀴 셋(한 번에 그리는 InstancedMesh)
  const wheelGeo = mergeGeometries(wheelParts(MW_R, WHEEL_W, 0, 0, 0, 0x7c8288, 0xc0462e), false)!;
  const wheels = new THREE.InstancedMesh(wheelGeo, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.45 }), 6);
  wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  wheels.frustumCulled = false;
  mB.add(wheels);
  // 쉬움에서 힘이 전해지는 길을 보이는 화살표(InstancedMesh 하나)
  const arrows = new THREE.InstancedMesh(new THREE.ConeGeometry(0.03, 0.08, 8), new THREE.MeshBasicMaterial({ color: 0xffb020, toneMapped: false }), 6);
  arrows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  arrows.frustumCulled = false;
  mB.add(arrows);
  // 고른 기계 자리 표시(바닥 빛 판)
  const sel = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.012, 0.44), M.glowC);
  sel.position.y = 0.046;
  mB.add(sel);
  const tagB = tagSheet(
    [
      { text: T2.factories[0]!, pos: [-0.65, 0.1, 0.74], color: C_COLOR },
      { text: T2.factories[1]!, pos: [0.65, 0.1, 0.74], color: C_COLOR },
      { text: P.shaft, pos: [SHX, 1.24, 0.35], color: C_COLOR },
      { text: P.belt, pos: [-0.55, 0.8, 0.58], color: C_COLOR },
      { text: P.motor, pos: [0.6, 0.66, 0.62], color: C_COLOR }
    ],
    0.05
  );
  mB.add(tagB);
  mB.add(rod([-0.64, 0.8, 0.58], [-0.9, 0.78, 0.47], 0.004, M.ink, 4), rod([0.5, 0.62, 0.6], [RX[0]!, RY + 0.08, 0.5], 0.004, M.ink, 4));
  const marker = new Marker(0.13);

  // 정적 부품 합치기(그리기 호출 줄이기) — 움직이는 것은 빼 둔다
  rigid([mA], [glassMesh, filament, halo, lever, spark, tagA]);
  rigid([mB], [shaftMesh, beltMesh, wheels, arrows, sel, tagB, marker.mesh]);

  // 사진: 받침 뒤쪽(통로 반대) 눈높이
  photoWall(c, stationPhotos(s.id)[0], world(f, [0, 0.62, -1.55]), s.yaw, 0.62);

  // ═════════ 상태 ═════════
  const tl = new Timeline();
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  let tab = 0;
  let easy = true;
  let demo = false;
  let fast = 1;
  let lamp = false;
  let lampV = 0;
  let leverV = 0;
  let fac = 0;
  let mch = 0;
  let shaftOn = true;
  const onL = [false, false, false];
  const onR = [false, false, false];
  const tried = [false, false];
  let wS = 0;
  let shaftAng = 0;
  const wL = [0, 0, 0];
  const aL = [0, 0, 0];
  const wR = [0, 0, 0];
  const aR = [0, 0, 0];
  let wob = 0;
  let markT = 0;
  let game: OrderGame | null = null;
  let ui: {
    res: ReturnType<typeof resultLine>;
    tabs: { set(i: number): void };
    lv: { set(i: number): void };
    help: HTMLElement;
    secA: HTMLElement;
    secB: HTMLElement;
    facSel: { set(i: number): void };
    mchSel: { set(i: number): void };
    lampBtn: HTMLButtonElement;
    shaftBtn: HTMLButtonElement;
  } | null = null;

  const paint = (): void => {
    if (!ui) return;
    ui.secA.style.display = tab === 0 ? '' : 'none';
    ui.secB.style.display = tab === 1 ? '' : 'none';
    ui.help.textContent = tab === 0 ? (easy ? T.easy : T.normal) : easy ? T2.easy : T2.normal;
    ui.lampBtn.classList.toggle('cg-on', lamp);
    ui.shaftBtn.textContent = shaftOn ? T2.shaftOff : T2.shaftOn;
    ui.shaftBtn.disabled = fac === 1;
    mA.visible = tab === 0;
    mB.visible = tab === 1;
  };
  const note = (kind: 'ok' | 'bad' | 'info' | '', text: string): void => ui?.res.set(kind, text);
  const hideMarker = (): void => {
    marker.hide();
    markT = 0;
  };
  const showMarker = (pos: [number, number, number]): void => {
    marker.at(mB, pos);
    markT = 1.6;
  };
  const setLamp = (v: boolean): void => {
    lamp = v;
    if (ui) {
      paint();
      if (tab === 0 && v) note('info', `${T.lampMsg} ${T.arcMsg}`);
    }
  };
  const setTab = (i: number): void => {
    tab = i;
    ui?.tabs.set(i);
    note('', '');
    hideMarker();
    paint();
  };
  const setFac = (i: number): void => {
    fac = i;
    ui?.facSel.set(i);
    note('', '');
    hideMarker();
    paint();
  };
  const setMch = (i: number): void => {
    mch = i;
    ui?.mchSel.set(i);
    note('', '');
    hideMarker();
  };
  const settle = (): void => {
    if (tried[0] && tried[1]) note('ok', T2.ok);
    else note('info', fac === 0 ? T2.beltRun : T2.motorRun);
  };
  const pressOn = (): void => {
    if (fac === 0) {
      onL[mch] = true;
      if (!shaftOn) {
        note('bad', T2.failShaftOff);
        wob = 0.9;
        showMarker([SHX, SHY + 0.2, 0.2]);
        return;
      }
      tried[0] = true;
    } else {
      onR[mch] = true;
      tried[1] = true;
    }
    hideMarker();
    settle();
  };
  const toggleShaft = (): void => {
    if (fac === 1) return;
    shaftOn = !shaftOn;
    hideMarker();
    paint();
    if (shaftOn && onL.some(Boolean)) {
      tried[0] = true;
      settle();
    } else note('', '');
  };
  const resetAll = (): void => {
    tl.cancel();
    demo = false;
    lamp = false;
    fac = 0;
    mch = 0;
    shaftOn = true;
    onL.fill(false);
    onR.fill(false);
    tried.fill(false);
    wob = 0;
    hideMarker();
    game?.reset({ easy, showYear: easy });
    ui?.facSel.set(0);
    ui?.mchSel.set(0);
    note('', '');
    paint();
  };
  const startDemo = (): void => {
    resetAll();
    demo = true;
    note('info', tab === 0 ? T.demo : T2.demo);
    if (tab === 0) {
      for (const k of ['bulb', 'palace', 'factory', 'volt', 'end']) tl.add(0.95, () => game?.place(k));
    } else {
      tl.add(0.9, () => setMch(1));
      tl.add(0.8, toggleShaft);
      tl.add(1.0, pressOn);
      tl.add(2.0, toggleShaft);
      tl.add(1.6, pressOn);
      tl.add(1.8, () => setFac(1));
      tl.add(0.9, () => setMch(2));
      tl.add(0.9, pressOn);
    }
    tl.add(0.2, () => {
      demo = false;
    });
  };
  const setEasy = (e: boolean): void => {
    easy = e;
    ui?.lv.set(e ? 0 : 1);
    game?.reset({ easy: e, showYear: e });
    paint();
  };

  const exp = new Exp({
    title: T.title,
    line: POWER.part,
    desc: STATIONS[POWER.id].desc,
    view: frontView(f, 3.0, 1.55, 0.4),
    orbit: [1.0, 5],
    build: (_x, p) => {
      const tabs = p.choices(POWER.models, (i) => setTab(i), tab);
      const lv = p.choices(UI.levels, (i) => setEasy(i === 0), easy ? 0 : 1);
      const help = el('p', 'mk-exp-note', T.easy);
      p.body.appendChild(help);
      // ── 구역 A: 스위치 + 순서 세우기
      const secA = el('div');
      secA.appendChild(p.text(T.how));
      const lampBtn = btn(secA, T.lampOn, () => {
        if (demo) return;
        setLamp(!lamp);
        if (!lamp) note('', '');
      });
      game = orderGame(secA, {
        cards: T.cards,
        answer: ['bulb', 'palace', 'factory', 'volt', 'end'],
        easy,
        showYear: easy,
        why: (key, _slot, placed) => (key === 'palace' && !placed.includes('bulb') ? T.failPalaceFirst : UI.yearWrong),
        onPlace: (key) => {
          if (key === 'bulb') setLamp(true);
        },
        onFail: (_k, _i, reason) => {
          note('bad', reason);
          lampV = Math.min(lampV, 0.5);
        },
        onDone: () => note('ok', T.ok)
      });
      p.body.appendChild(secA);
      // ── 구역 B: 기계 한 대만 켜 보기
      const secB = el('div');
      secB.appendChild(p.text(T2.how));
      const facSel = p.choices(T2.factories, (i) => setFac(i), fac);
      secB.appendChild(facSel.el);
      const mchSel = p.choices(T2.machines, (i) => setMch(i), mch);
      secB.appendChild(mchSel.el);
      const [onBtn, shaftBtn] = row(secB, [
        [T2.on, () => {
          if (!demo) pressOn();
        }, true],
        [T2.shaftOff, () => {
          if (!demo) toggleShaft();
        }]
      ]);
      void onBtn;
      p.body.appendChild(secB);
      const res = resultLine(p.body);
      ui = { res, tabs, lv, help, secA, secB, facSel, mchSel, lampBtn, shaftBtn: shaftBtn! };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetAll]
      ]);
      p.text(T2.tagNote, 'mk-exp-note');
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      resetAll();
      setHook('__cgC', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[POWER.id], C_COLOR),
    exit: () => {
      resetAll();
      tab = 0;
      easy = true;
      mA.visible = true;
      mB.visible = false;
      game = null;
      ui = null;
      setHook('__cgC', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    tab: setTab,
    easy: (b: number) => setEasy(!!b),
    lamp: (b: number) => setLamp(!!b),
    place: (key: string) => game?.place(key),
    factory: setFac,
    machine: setMch,
    on: pressOn,
    shaft: toggleShaft,
    demo: startDemo,
    reset: resetAll,
    state: () => ({
      id: POWER.id,
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? '',
      tab,
      easy,
      demo,
      lamp,
      placed: game?.placed() ?? [],
      fac,
      mch,
      shaftOn,
      onL: [...onL],
      onR: [...onR],
      tried: [...tried]
    })
  };
  c.kit.station({ id: POWER.id, title: POWER.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.4, experience: exp, desc: STATIONS[POWER.id].desc });

  const q = new THREE.Quaternion();
  const dir = new THREE.Vector3();
  return {
    update(dt0, t) {
      const dt = Math.min(dt0, 0.05);
      tl.update(dt0 * fast);
      // 모형 ① 전구
      lampV = ease(lampV, lamp ? 1 : 0, dt, 5);
      filMat.emissiveIntensity = lampV * 3.4;
      filMat.color.setRGB(0.16 + lampV * 0.5, 0.12 + lampV * 0.2, 0.08);
      haloMat.opacity = lampV * 0.3;
      halo.visible = lampV > 0.02;
      leverV = ease(leverV, lamp ? -0.55 : 0.55, dt, 9);
      lever.rotation.z = leverV;
      spark.visible = lampV > 0.1;
      if (spark.visible) {
        const fl = 0.75 + 0.35 * Math.sin(t * 53) * Math.sin(t * 29 + 1);
        spark.scale.set(fl, 1.4 + 0.5 * Math.sin(t * 41), fl);
        spark.rotation.y = t * 9;
      }
      if (tab === 1) {
        // 모형 ② 축·벨트·바퀴
        wob = Math.max(0, wob - dt);
        wS = ease(wS, shaftOn ? 2.4 : 0, dt, 2.5);
        shaftAng += wS * dt;
        shaftMesh.rotation.z = shaftAng;
        beltTex.offset.x -= (wS * SH_R * dt) / REPEAT;
        for (let i = 0; i < 3; i++) {
          wL[i] = ease(wL[i]!, shaftOn && onL[i] ? (wS * SH_R) / MW_R : 0, dt, 4);
          aL[i] = aL[i]! + wL[i]! * dt;
          wR[i] = ease(wR[i]!, onR[i] ? 3.2 : 0, dt, 5);
          aR[i] = aR[i]! + wR[i]! * dt;
          const shake = wob > 0 && fac === 0 && i === mch ? Math.sin(t * 60) * 0.14 * wob : 0;
          dummy.position.set(LX[i]!, LY, MZ[i]!);
          dummy.rotation.set(0, 0, aL[i]! + shake);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          wheels.setMatrixAt(i, dummy.matrix);
          dummy.position.set(RX[i]!, RY, MZ[i]! + 0.09);
          dummy.rotation.set(0, 0, aR[i]!);
          dummy.updateMatrix();
          wheels.setMatrixAt(3 + i, dummy.matrix);
        }
        wheels.instanceMatrix.needsUpdate = true;
        if (wob > 0) shaftMesh.rotation.z += Math.sin(t * 55) * 0.05 * wob;
        // 화살표: 쉬움에서만, 돌고 있는 기계만
        for (let i = 0; i < 3; i++) {
          const showL = easy && shaftOn && onL[i];
          if (showL) {
            const fr = (t * 0.7 + i * 0.3) % 1;
            dir.set(LX[i]! - SHX, LY - SHY, 0).normalize();
            q.setFromUnitVectors(up, dir);
            dummy.position.set(SHX + (LX[i]! - SHX) * (0.2 + fr * 0.6), SHY + (LY - SHY) * (0.2 + fr * 0.6), MZ[i]! + 0.1);
            dummy.quaternion.copy(q);
            dummy.scale.setScalar(1);
          } else {
            dummy.position.set(0, -5, 0);
            dummy.scale.setScalar(0.0001);
          }
          dummy.updateMatrix();
          arrows.setMatrixAt(i, dummy.matrix);
          if (easy && onR[i]) {
            dummy.position.set(RX[i]!, RY + 0.17 + 0.025 * Math.sin(t * 6 + i), MZ[i]!);
            dummy.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
            dummy.scale.setScalar(1);
          } else {
            dummy.position.set(0, -5, 0);
            dummy.scale.setScalar(0.0001);
          }
          dummy.updateMatrix();
          arrows.setMatrixAt(3 + i, dummy.matrix);
        }
        dummy.quaternion.identity();
        arrows.instanceMatrix.needsUpdate = true;
        sel.position.set(fac === 0 ? LX[mch]! : RX[mch]!, 0.046, MZ[mch]!);
        if (markT > 0) {
          markT -= dt;
          marker.update(t);
          if (markT <= 0) marker.hide();
        }
      }
    },
    dispose() {
      setHook('__cgC', null);
    }
  };
}
