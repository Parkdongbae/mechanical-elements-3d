// change-steam 「증기 기관과 공장」(작업자 b/) — 보일러(불)·굴뚝 연기 → 증기 관 → 실린더 속 피스톤 왕복 → 연결대 → 크랭크·플라이휠(도는 축) → 납작 벨트 → 공장 기계 풀리·맞물린 톱니,
// 앞쪽에는 연료 막대 두 개와 작은 도시. 체험 둘: 「연료 막대 견주기」(와트 고르기 실패) · 「공장이 늘면」(도시 카드를 먼저 놓으면 실패).
// 숫자(막대 칸·집 수·돎 빠르기)는 체험용. 글은 모두 data.ts 의 STEAM.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../../musk/types';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, B_COLOR, Exp, Marker, Timeline, beltTexture, box, collapseKeep, cyl, ease, el, flatBelt, frame, frontView, gear, infoInto, levelRow, orderGame, placeRod, resultLine, rigid, row, setHook, type OrderGame } from '../common';
import { STEAM, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { labelAt, sidePhoto, staticGroup } from './util';

const T = STEAM.exp;
const T2 = STEAM.exp2;
const CZ = 0.23; // 기관 몸통(실린더·연결대)이 놓인 앞뒤 자리
const FZ = 0.12; // 플라이휠·벨트·기계 풀리가 놓인 앞뒤 자리
const FW = { x: 0.48, y: 0.52, r: 0.3 };
const MP = { x: 1.08, y: 0.4, r: 0.12 };
const RC = 0.1; // 크랭크 반지름
const LR = 0.4; // 연결대 길이
const RODL = 0.3; // 피스톤 막대 길이
const BAR_CELLS = 3;
const HOUSE_N = 16;
const STAGES = [2, 4, 8, 14];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, STEAM.title, undefined, 1.3);
  const g = f.g;
  const M = c.M;
  const sg = staticGroup(c, f);
  const fireM = M.fire.clone();
  const steamMat = new THREE.MeshBasicMaterial({ color: 0xf4f4f0, transparent: true, opacity: 0.8, depthWrite: false });
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0xb9bbbd, transparent: true, opacity: 0.55, depthWrite: false });

  // ── 정적: 바닥판, 보일러(벽돌 아궁이·몸통·덮개·굴뚝), 증기 관, 실린더 겉통, 안내 틀, 축받이, 기계 몸, 길 ──
  sg.add(box(M.stone, [2.46, 0.03, 1.46], [0, 0.015, 0]));
  sg.add(box(M.brick, [0.74, 0.2, 0.4], [-0.88, 0.13, CZ]));
  sg.add(box(M.ironDark, [0.3, 0.1, 0.02], [-0.88, 0.13, CZ + 0.205])); // 불 구멍 둘레
  sg.add(cyl(M.copper, 0.2, 0.68, [-0.88, 0.43, CZ], 'x', 28));
  sg.add(cyl(M.brass, 0.205, 0.03, [-1.2, 0.43, CZ], 'x', 28));
  sg.add(cyl(M.brass, 0.205, 0.03, [-0.56, 0.43, CZ], 'x', 28));
  sg.add(cyl(M.brick, 0.05, 0.4, [-1.12, 0.82, CZ], 'y', 16));
  sg.add(cyl(M.ironDark, 0.065, 0.04, [-1.12, 1.03, CZ], 'y', 16));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 10), M.brass);
  dome.position.set(-0.75, 0.65, CZ);
  sg.add(dome);
  sg.add(cyl(M.steel, 0.025, 0.1, [-0.75, 0.71, CZ], 'y', 10));
  sg.add(cyl(M.steel, 0.025, 0.35, [-0.575, 0.74, CZ], 'x', 10));
  sg.add(cyl(M.steel, 0.025, 0.15, [-0.4, 0.67, CZ], 'y', 10));
  sg.add(cyl(M.iron, 0.095, 0.03, [-0.56, 0.52, CZ], 'x', 20));
  sg.add(cyl(M.iron, 0.095, 0.03, [-0.06, 0.52, CZ], 'x', 20));
  sg.add(cyl(M.glass, 0.088, 0.47, [-0.31, 0.52, CZ], 'x', 24));
  for (const y of [-0.05, 0.05]) sg.add(cyl(M.steel, 0.01, 0.36, [0.14, 0.52 + y, CZ], 'x', 8));
  sg.add(box(M.iron, [0.04, 0.14, 0.06], [0.3, 0.52, CZ]));
  sg.add(box(M.iron, [0.16, 0.45, 0.2], [FW.x, 0.255, -0.04]));
  sg.add(box(M.ironDark, [0.2, 0.04, 0.26], [FW.x, 0.05, -0.04]));
  sg.add(box(M.iron, [0.5, 0.58, 0.26], [1.0, 0.32, -0.12]));
  sg.add(box(M.ironDark, [0.5, 0.05, 0.28], [1.0, 0.04, -0.12]));
  for (const dx of [-0.14, 0, 0.14]) sg.add(cyl(M.brass, 0.025, 0.16, [1.0 + dx, 0.69, -0.12], 'y', 10));
  // 도시 쪽 길(앞쪽)
  sg.add(box(M.ironDark, [1.0, 0.012, 0.1], [0.75, 0.036, 0.72]));
  for (let i = 0; i < 6; i++) sg.add(box(M.white, [0.06, 0.004, 0.012], [0.4 + i * 0.14, 0.044, 0.72]));
  // 연료 막대 받침(두 줄)
  for (const z of [0.5, 0.64]) sg.add(box(M.ironDark, [0.4, 0.015, 0.1], [-0.95, 0.0375, z]));

  // 부품 이름표
  labelAt(tags, f, STEAM.parts.boiler, [-0.8, 0.8, CZ]);
  labelAt(tags, f, STEAM.parts.chimney, [-1.0, 1.12, CZ]);
  labelAt(tags, f, STEAM.parts.cylinder, [-0.18, 0.335, 0.4]);
  labelAt(tags, f, STEAM.parts.shaft, [FW.x, 0.93, FZ]);
  labelAt(tags, f, STEAM.parts.machine, [1.0, 0.86, -0.12]);
  labelAt(tags, f, STEAM.parts.road, [0.2, 0.1, 0.8]);
  labelAt(tags, f, T.engines[0]!, [-0.52, 0.23, 0.5]);
  labelAt(tags, f, T.engines[1]!, [-0.36, 0.1, 0.66]);

  // ── 움직이는 것 ──
  // 불꽃: 아궁이 앞(뾰족 셋을 한 모양으로)
  const flameGeo = mergeGeometries(
    [-0.09, 0, 0.09].map((x, i) => {
      const cn = new THREE.ConeGeometry(0.05, 0.11 + i * 0.0, 8).toNonIndexed();
      cn.translate(x, 0.055, 0);
      return cn;
    })
  )!;
  const flame = new THREE.Mesh(flameGeo, fireM);
  flame.position.set(-0.88, 0.07, CZ + 0.18);
  const flameBack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.02), fireM);
  flameBack.position.set(-0.88, 0.13, CZ + 0.2);
  // 피스톤(머리·막대·가로대): 원점 = 피스톤 머리
  const piston = new THREE.Group();
  piston.add(cyl(M.steel, 0.078, 0.04, [0, 0, 0], 'x', 20));
  piston.add(cyl(M.steel, 0.015, RODL, [RODL / 2, 0, 0], 'x', 10));
  piston.add(box(M.brass, [0.06, 0.05, 0.045], [RODL, 0, 0]));
  piston.position.set(-0.22, 0.52, CZ);
  // 연결대
  const conrod = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1, 0.025), M.steel);
  // 플라이휠·도는 축·크랭크
  const fw = new THREE.Group();
  fw.position.set(FW.x, FW.y, FZ);
  {
    const prof: THREE.Vector2[] = [];
    for (const [r, z] of [[0.255, -0.06], [0.3, -0.06], [0.3, 0.06], [0.255, 0.06], [0.255, -0.06]] as const) prof.push(new THREE.Vector2(r, z));
    const rim = new THREE.LatheGeometry(prof, 48);
    rim.rotateX(Math.PI / 2);
    fw.add(new THREE.Mesh(rim, M.iron));
    for (let k = 0; k < 3; k++) {
      const sp = box(M.iron, [0.024, 0.52, 0.03], [0, 0, 0]);
      sp.rotation.z = (k * Math.PI) / 3;
      fw.add(sp);
    }
    fw.add(cyl(M.steel, 0.03, 0.46, [0, 0, 0.0], 'z', 14));
    fw.add(cyl(M.brass, 0.06, 0.1, [0, 0, 0.04], 'z', 16));
    fw.add(cyl(M.brass, 0.1, 0.03, [0, 0, 0.075], 'z', 20));
    const pin = cyl(M.red, 0.02, 0.1, [RC, 0, 0.12], 'z', 10);
    fw.add(pin);
    fw.add(box(M.red, [0.05, 0.05, 0.02], [0.27, 0, 0.065]));
  }
  // 벨트(납작: 넓은 면이 플라이휠 테·기계 풀리 테를 감싼다)
  const bt = beltTexture();
  bt.repeat.set(2, 1);
  const beltMat = new THREE.MeshStandardMaterial({ map: bt, roughness: 0.75, side: THREE.DoubleSide });
  const belt = new THREE.Mesh(flatBelt([FW.x, FW.y], FW.r, [MP.x, MP.y], MP.r, 0.1, 0.01, 28), beltMat);
  belt.position.z = FZ;
  // 기계 풀리 + 작은 톱니(같은 축)
  const mp = new THREE.Group();
  mp.position.set(MP.x, MP.y, 0);
  mp.add(cyl(M.iron, MP.r, 0.12, [0, 0, FZ], 'z', 28));
  mp.add(cyl(M.iron, MP.r + 0.015, 0.012, [0, 0, FZ + 0.06], 'z', 28));
  mp.add(cyl(M.iron, MP.r + 0.015, 0.012, [0, 0, FZ - 0.06], 'z', 28));
  mp.add(cyl(M.steel, 0.025, 0.32, [0, 0, 0.14], 'z', 10));
  const gs = gear(0.07, 10, 0.05, M.brass);
  gs.position.set(0, 0, 0.255);
  mp.add(gs);
  mp.add(box(M.red, [0.05, 0.05, 0.02], [0.08, 0, FZ + 0.07]));
  // 큰 톱니(작은 톱니 바로 아래에서 맞물림, 반대로 돎)
  const gb = new THREE.Group();
  gb.position.set(MP.x, MP.y - 0.2, 0);
  const gbig = gear(0.14, 20, 0.05, M.brass);
  gbig.position.z = 0.255;
  gb.add(gbig);
  gb.add(cyl(M.steel, 0.022, 0.27, [0, 0, 0.12], 'z', 10));
  gb.add(box(M.red, [0.04, 0.04, 0.02], [0.1, 0, 0.285]));
  g.add(flame, flameBack, piston, conrod, fw, belt, mp, gb);
  rigid([piston, fw, mp, gb]);

  // 연기·증기: 한 번에 그리는 동그라미(연기 8 + 관 속 증기 5)
  const puffGeo = new THREE.SphereGeometry(1, 10, 8);
  const smoke = new THREE.InstancedMesh(puffGeo, smokeMat, 8);
  const vapor = new THREE.InstancedMesh(puffGeo, steamMat, 5);
  smoke.frustumCulled = vapor.frustumCulled = false;
  g.add(smoke, vapor);

  // 연료 막대 둘(칸 3개씩): 앞줄 와트, 뒷줄 보통. 칸마다 색으로 남음·줄어듦
  const cellGeo = new THREE.BoxGeometry(0.11, 0.05, 0.08);
  const cells = new THREE.InstancedMesh(cellGeo, new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.1 }), 2 * BAR_CELLS);
  cells.frustumCulled = false;
  const cellPos = (row2: number, i: number): [number, number, number] => [-1.07 + i * 0.12, 0.07, row2 === 0 ? 0.5 : 0.64];
  g.add(cells);

  // 작은 도시: 집(몸통 + 지붕)을 한 모양으로 합쳐 InstancedMesh 하나
  const houseGeo = (() => {
    const body = new THREE.BoxGeometry(0.1, 0.09, 0.09).toNonIndexed();
    body.translate(0, 0.045, 0);
    const sh = new THREE.Shape();
    sh.moveTo(-0.06, 0);
    sh.lineTo(0.06, 0);
    sh.lineTo(0, 0.05);
    const roof = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false }); // 밀어낸 꼴은 본디 색인이 없다
    roof.translate(0, 0.09, -0.05);
    const paintGeo = (geo: THREE.BufferGeometry, col: [number, number, number]): THREE.BufferGeometry => {
      geo.deleteAttribute('uv');
      const n = geo.attributes.position!.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) arr.set(col, i * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      return geo;
    };
    return mergeGeometries([paintGeo(body, [0.95, 0.92, 0.86]), paintGeo(roof, [0.45, 0.2, 0.15])])!;
  })();
  const houses = new THREE.InstancedMesh(houseGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), HOUSE_N);
  houses.frustumCulled = false;
  // 놓는 차례: 가운데부터 퍼짐
  const hOrder: [number, number][] = [];
  const cols = [3, 4, 2, 5, 1, 6, 0, 7];
  for (const rowZ of [0.58, 0.46]) for (const ci of cols) hOrder.push([0.38 + ci * 0.115, rowZ]);
  const hCol = new THREE.Color();
  for (let i = 0; i < HOUSE_N; i++) {
    hCol.setHSL(0.06 + (i % 5) * 0.045, 0.35, 0.62 + (i % 3) * 0.07);
    houses.setColorAt(i, hCol);
  }
  g.add(houses);

  collapseKeep(g, [flame, flameBack, piston, conrod, fw, belt, mp, gb, smoke, vapor, cells, houses]);

  sidePhoto(c, f, s, sg, 1.72, 0.62);

  // ── 상태 ──
  let game!: OrderGame;
  const marker = new Marker(0.22);
  const tl = new Timeline();
  let easy = true;
  let demo = false;
  let fast = 1;
  let tab = 0;
  let power = 1; // 돎 빠르기 배율(체험 중 일을 시키면 세짐)
  let theta = 0;
  let wFw = 1;
  let angM = 0;
  let stage = 0;
  let shownHouses = STAGES[0]!;
  let run: { t: number } | null = null;
  let spent = [0, 0]; // 줄어든 칸(보통, 와트)
  let ran = false;
  let asked: '' | 'ok' | 'watt' = '';
  let doneB = false;
  let ui: {
    res: ReturnType<typeof resultLine>;
    meters: { set(k: number, text?: string): void }[];
    tip: HTMLElement;
    ask: HTMLElement;
    pick: HTMLButtonElement[];
    runB: HTMLButtonElement;
    game: OrderGame;
    tabs: { set(i: number): void };
    secs: HTMLElement[];
    lv: { set(i: number): void }[];
  } | null = null;

  const paintBars = (): void => {
    if (!ui) return;
    ui.meters[0]!.set((BAR_CELLS - spent[0]!) / BAR_CELLS, easy ? `${BAR_CELLS - spent[0]!}` : '');
    ui.meters[1]!.set((BAR_CELLS - spent[1]!) / BAR_CELLS, easy ? `${BAR_CELLS - spent[1]!}` : '');
  };
  const clearRes = (): void => {
    marker.hide();
    ui?.res.set('', '');
  };
  const resetA = (): void => {
    run = null;
    spent = [0, 0];
    ran = false;
    asked = '';
    power = 1;
    if (ui) {
      ui.tip.textContent = '';
      ui.ask.style.display = 'none';
      ui.pick.forEach((b) => b.classList.remove('good', 'bad'));
    }
    paintBars();
  };
  const resetB = (): void => {
    stage = 0;
    doneB = false;
    ui?.game.reset();
  };
  const resetAll = (): void => {
    tl.cancel();
    demo = false;
    marker.hide();
    clearRes();
    resetA();
    resetB();
  };
  const startRun = (): void => {
    if (run) return;
    clearRes();
    resetA();
    run = { t: 0 };
    power = 2.3;
  };
  const finishRun = (): void => {
    run = null;
    power = 1;
    ran = true;
    spent = [BAR_CELLS, 1];
    paintBars();
    if (ui) {
      ui.tip.textContent = fill(T.bars, { 보통: BAR_CELLS, 와트: 1 });
      ui.ask.style.display = '';
      ui.res.set('ok', T.ok);
    }
  };
  const answer = (i: number): void => {
    if (!ran || !ui) return;
    marker.hide();
    ui.pick.forEach((b, k) => b.classList.toggle('good', k === i && i === 0));
    if (i === 0) {
      asked = 'ok';
      ui.pick[1]!.classList.remove('bad');
      ui.res.set('ok', T.askOk);
    } else {
      asked = 'watt';
      ui.pick[1]!.classList.add('bad');
      ui.res.set('bad', T.failWatt);
      marker.at(g, [-0.3, 0.52, 0.42]);
    }
  };
  const startDemoA = (): void => {
    resetAll();
    ui?.tabs.set(0);
    showTab(0);
    demo = true;
    ui?.res.set('info', T.demo);
    tl.add(0.8, () => demo && startRun());
    tl.add(3.6, () => demo && answer(0));
    tl.add(1.0, () => {
      demo = false;
    });
  };
  const startDemoB = (): void => {
    resetAll();
    ui?.tabs.set(1);
    showTab(1);
    demo = true;
    ui?.res.set('info', T2.demo);
    for (const k of ['engine', 'factory', 'city']) tl.add(1.3, () => demo && ui?.game.place(k));
    tl.add(1.0, () => {
      demo = false;
    });
  };
  const showTab = (i: number): void => {
    tab = i;
    ui?.secs.forEach((e, k) => (e.style.display = k === i ? '' : 'none'));
    marker.hide();
    ui?.res.set('', '');
  };

  const exp = new Exp({
    title: STEAM.title,
    line: STATIONS[STEAM.id].line,
    desc: STATIONS[STEAM.id].desc,
    view: frontView(f, 3.4, 1.9, 0.15, 0.45),
    orbit: [0.9, 5.2],
    build: (_x: ExperienceCtx, p) => {
      const tabs = p.choices([T.title, T2.title], (i) => showTab(i), 0);
      p.text(STEAM.moveNote, 'mk-exp-note');
      const wrap = (fn: () => void): HTMLElement => {
        const d = el('div');
        const start = p.body.childNodes.length;
        fn();
        const moved = [...p.body.childNodes].slice(start);
        p.body.appendChild(d);
        moved.forEach((n) => d.appendChild(n));
        return d;
      };
      const lv: { set(i: number): void }[] = [];
      let meters: { set(k: number, text?: string): void }[] = [];
      let tip!: HTMLElement;
      let ask!: HTMLElement;
      let pick: HTMLButtonElement[] = [];
      let runB!: HTMLButtonElement;
      let res!: ReturnType<typeof resultLine>;
      const secA = wrap(() => {
        lv.push(
          levelRow(p, T.easy, T.normal, (e) => {
            easy = e;
            lv.forEach((l) => l.set(e ? 0 : 1));
            game.reset({ easy }); // 「공장이 늘면」의 고리 모양 힌트도 함께 바꾼다
            stage = 0;
            paintBars();
          })
        );
        p.text(T.how);
        meters = [p.meter(T.engines[0]!), p.meter(T.engines[1]!)];
        [runB] = row(p.body, [[T.run, () => {
          demo = false;
          tl.cancel();
          startRun();
        }, true]]) as [HTMLButtonElement];
        tip = el('div', 'cg-tip');
        p.body.appendChild(tip);
        ask = el('div');
        ask.style.display = 'none';
        ask.appendChild(el('p', 'cg-count', T.ask));
        const pk = el('div', 'cg-pick');
        pick = T.askChoices.map((t, i) => {
          const b = el('button', '', t);
          b.type = 'button';
          b.addEventListener('click', () => {
            demo = false;
            tl.cancel();
            answer(i);
          });
          pk.appendChild(b);
          return b;
        });
        ask.appendChild(pk);
        p.body.appendChild(ask);
      });
      const secB = wrap(() => {
        const ctl = p.choices(UI.levels, (i) => {
          easy = i === 0;
          lv.forEach((l) => l.set(i));
          game.reset({ easy });
          stage = 0;
          paintBars();
        });
        lv.push(ctl);
        p.text(T2.how);
        game = orderGame(p.body, {
          cards: T2.cards,
          answer: T2.cards.map((k) => k.key),
          easy,
          showYear: false,
          seed: 11,
          why: (key, _slot, placed) => (key === 'city' && !placed.includes('factory') ? T2.failCityFirst : UI.orderWrong),
          onPlace: (_k, slot) => {
            stage = slot + 1;
            clearRes();
          },
          onFail: (key, _slot, reason) => {
            ui?.res.set('bad', reason);
            if (key === 'city') marker.at(g, [0.77, 0.14, 0.62]);
          },
          onDone: () => {
            doneB = true;
            demo = false;
            ui?.res.set('ok', T2.ok);
          }
        });
        p.body.appendChild(game.el);
      });
      secB.style.display = 'none';
      res = resultLine(p.body);
      row(p.body, [
        [UI.demo, () => (tab === 0 ? startDemoA() : startDemoB())],
        [UI.reset, resetAll]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      p.text(T.barNote, 'mk-exp-note');
      ui = { res, meters, tip, ask, pick, runB, game, tabs, secs: [secA, secB], lv };
      resetAll();
      showTab(0);
      setHook('__cgB', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[STEAM.id], B_COLOR),
    exit: () => {
      resetAll();
      ui = null;
      setHook('__cgB', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({
      id: STEAM.id,
      easy,
      demo,
      tab,
      running: !!run,
      ran,
      spent: [...spent],
      asked,
      stage,
      houses: shownHouses,
      placed: ui?.game.placed() ?? [],
      doneB,
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? ''
    })
  };
  c.kit.station({ id: STEAM.id, title: STEAM.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.5, experience: exp, desc: STATIONS[STEAM.id].desc });

  // ── 매 프레임 ──
  const m4 = new THREE.Matrix4();
  const q0 = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const tmp = new THREE.Vector3();
  const pa = new THREE.Vector3();
  const pb = new THREE.Vector3();
  const colA = new THREE.Color(0xe8a42a);
  const colB = new THREE.Color(0x3a3630);
  const colW = new THREE.Color(0x56c28b);
  const pipe: [number, number][] = [
    [-0.75, 0.68],
    [-0.75, 0.74],
    [-0.4, 0.74],
    [-0.4, 0.6]
  ];
  const pipeLen = [0.06, 0.35, 0.14];
  const pipeTot = pipeLen.reduce((a, b) => a + b, 0);
  const pipeAt = (u: number): [number, number] => {
    let d = (u % 1) * pipeTot;
    for (let i = 0; i < 3; i++) {
      if (d <= pipeLen[i]!) {
        const a = pipe[i]!;
        const b = pipe[i + 1]!;
        const k = d / pipeLen[i]!;
        return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      }
      d -= pipeLen[i]!;
    }
    return pipe[3]!;
  };

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      // 일을 시키는 동안: 연료가 한 칸씩 줄어든다
      if (run) {
        run.t += dt;
        const r = run.t;
        spent = [r > 0.8 ? 1 : 0, r > 2.6 ? 1 : 0];
        if (r > 1.7) spent[0] = 2;
        if (r > 2.6) spent[0] = 3;
        paintBars();
        if (r >= 3.4) finishRun();
      }
      // 크랭크·플라이휠
      wFw = ease(wFw, 1.0 * power, dt, 3);
      theta += wFw * dt;
      fw.rotation.z = theta;
      const px = FW.x + RC * Math.cos(theta);
      const py = FW.y + RC * Math.sin(theta);
      const cross = px - Math.sqrt(LR * LR - (RC * Math.sin(theta)) ** 2);
      piston.position.x = cross - RODL;
      pa.set(cross, 0.52, CZ + 0.012);
      pb.set(px, py, CZ + 0.012);
      placeRod(conrod, pa, pb, 1);
      // 벨트·기계 풀리·톱니
      const wM = (wFw * FW.r) / MP.r;
      angM += wM * dt;
      mp.rotation.z = angM;
      gb.rotation.z = -angM * (10 / 20);
      bt.offset.x -= wFw * FW.r * bt.repeat.x * dt;
      // 불: 일할수록 세게 타오름
      const k = 0.8 + 0.25 * Math.sin(t * 17) + 0.12 * Math.sin(t * 29);
      fireM.emissiveIntensity = (c.bright ? 2.2 : 3.4) * (0.7 + 0.3 * k) * (power > 1.5 ? 1.35 : 1);
      flame.scale.set(1, 0.7 + 0.5 * k * (power > 1.5 ? 1.3 : 1), 1);
      // 굴뚝 연기
      for (let i = 0; i < 8; i++) {
        const u = (t * 0.22 * (0.7 + 0.3 * power) + i / 8) % 1;
        const sc = 0.035 + u * 0.075;
        tmp.set(-1.12 + u * 0.55 + Math.sin(u * 6 + i) * 0.03, 1.07 + u * 0.35, CZ);
        m4.compose(tmp, q0, tmp.clone().set(sc, sc, sc));
        smoke.setMatrixAt(i, m4);
      }
      smoke.instanceMatrix.needsUpdate = true;
      smokeMat.opacity = 0.55;
      // 관 속 증기
      for (let i = 0; i < 5; i++) {
        const u = (t * 0.45 * power + i / 5) % 1;
        const [vx, vy] = pipeAt(u);
        tmp.set(vx, vy, CZ);
        const sc = 0.02 * (1 - 0.3 * Math.abs(Math.sin(u * Math.PI)));
        m4.compose(tmp, q0, new THREE.Vector3(sc, sc, sc));
        vapor.setMatrixAt(i, m4);
      }
      vapor.instanceMatrix.needsUpdate = true;
      // 연료 칸
      for (let r2 = 0; r2 < 2; r2++) {
        for (let i = 0; i < BAR_CELLS; i++) {
          const left = BAR_CELLS - spent[r2]!;
          const idx = r2 * BAR_CELLS + i;
          const p0 = cellPos(r2, i);
          m4.compose(tmp.set(p0[0], p0[1], p0[2]), q0, i < left ? one : new THREE.Vector3(1, 0.3, 1));
          cells.setMatrixAt(idx, m4);
          cells.setColorAt(idx, i < left ? (r2 === 0 ? colA : colW) : colB);
        }
      }
      cells.instanceMatrix.needsUpdate = true;
      if (cells.instanceColor) cells.instanceColor.needsUpdate = true;
      // 도시: 카드를 이을 때마다 집이 늘어난다
      const want = STAGES[Math.min(stage, 3)]!;
      shownHouses = want;
      for (let i = 0; i < HOUSE_N; i++) {
        const pos = hOrder[i]!;
        const tall = i >= 8 ? 1.5 : 1;
        const on = i < want;
        m4.compose(tmp.set(pos[0], 0.04, pos[1]), q0, on ? new THREE.Vector3(1, tall, 1) : new THREE.Vector3(0, 0, 0));
        houses.setMatrixAt(i, m4);
      }
      houses.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      setHook('__cgB', null);
    }
  };
}
