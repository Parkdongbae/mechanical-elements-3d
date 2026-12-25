// change-farm 「농사와 마을」 — 받침 위 「신석기 마을 단면」(왼쪽 사냥터, 가운데 밭과 농기구, 오른쪽 움집 마을).
// 체험 「마을 키우기」: 카드 네 장(농기구 → 먹을거리 → 정착 → 움집 마을)을 이을 때마다 밭이 갈리고 곡식이 자라고 움집이 12채까지 늘어요.
// 위쪽 스위치(수렵 사회 / 농업 사회)로 두 모습을 바꿔 봐요. 글은 data.ts 의 FARM·STATIONS.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type OrderGame, Exp, Marker, Timeline, el, frame, row, resultLine, levelRow, orderGame, infoInto, setHook, photoWall, stationPhotos, world, ease, clamp01, lerp, A_COLOR } from '../common';
import type { Slot } from '../zone';
import { FARM, STATIONS, UI, fill } from '../data';
import { noteEl } from '../../../../shared/note';
import { aMats, cone, join, put, wideView } from './util';

const T = FARM.exp;
const ID = FARM.id;
const HOUSES = 12;
const FULL = 4;

/** 움집 자리 12곳(마을 가운데에서 가까운 차례로 늘어난다) */
const HOUSE_POS: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (const z of [-0.5, -0.2, 0.3]) for (const x of [0.55, 0.75, 0.95, 1.15]) out.push([x, z]);
  return out.sort((a, b) => Math.hypot(a[0] - 0.85, a[1] + 0.1) - Math.hypot(b[0] - 0.85, b[1] + 0.1));
})();
/** 곡식 줄: 5줄 × 7포기 */
const ROWS = 5;
const COLS = 7;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, FARM.title, undefined, 1.2);
  const g = f.g;
  const M = c.M;
  const A = aMats(c);
  const S = new THREE.Group();
  S.position.copy(g.position);
  S.rotation.y = g.rotation.y;
  c.statics.add(S);
  const add = (mat: THREE.Material, geo: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    S.add(m);
  };

  // ── 바닥: 흙판 + 왼쪽 풀밭 ──
  add(A.ground, new THREE.BoxGeometry(2.36, 0.03, 1.36), 0, 0.015, 0);
  add(A.grass, new THREE.BoxGeometry(0.66, 0.01, 1.28), -0.85, 0.034, 0);
  // 숲(사냥터 뒤쪽 나무)
  for (const [x, z, k] of [
    [-1.1, -0.5, 1.0],
    [-0.88, -0.56, 0.85],
    [-0.64, -0.5, 1.1],
    [-1.12, -0.12, 0.8]
  ] as const) {
    add(A.trunk, new THREE.CylinderGeometry(0.018 * k, 0.025 * k, 0.12 * k, 6), x, 0.04 + 0.06 * k, z);
    add(M.leaf, cone(0.1 * k, 0.2 * k, 7), x, 0.04 + 0.1 * k, z);
    add(M.leaf, cone(0.075 * k, 0.16 * k, 7), x, 0.04 + 0.2 * k, z);
  }

  // ── 움직이는 것 ──
  // 밭 두둑(갈린 밭)
  const field = new THREE.Mesh(
    join(Array.from({ length: ROWS }, (_, i) => put(new THREE.BoxGeometry(0.78, 1, 0.07), -0.03, 0.5, -0.48 + i * 0.11))),
    A.tilled
  );
  field.position.y = 0.03;
  g.add(field);
  // 곡식
  const grainMat = new THREE.MeshStandardMaterial({ color: 0x5f8a3a, roughness: 0.8 });
  const grain = new THREE.InstancedMesh(join([cone(0.02, 0.17, 5), put(new THREE.SphereGeometry(0.018, 6, 5), 0, 0.17, 0, 0, 0, 0, 0.8, 1.7, 0.8)]), grainMat, ROWS * COLS);
  grain.frustumCulled = false;
  g.add(grain);
  // 농기구(돌 괭이): 나무 자루 + 돌날
  const toolG = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.02), M.wood);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.016, 0.1), M.stone);
  blade.position.x = -0.17;
  toolG.add(handle, blade);
  toolG.position.set(0.12, 0.05, 0.2);
  toolG.rotation.y = 0.25;
  g.add(toolG);
  // 움집(바닥 흙벽 + 초가 지붕) — 12채를 두 번에 그린다
  const baseMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.08, 0.05, 12), M.earth, HOUSES);
  const roofMesh = new THREE.InstancedMesh(cone(0.1, 0.12, 12), M.thatch, HOUSES);
  baseMesh.frustumCulled = roofMesh.frustumCulled = false;
  g.add(baseMesh, roofMesh);
  // 마을 길
  const roadGeo = new THREE.BoxGeometry(1.7, 0.012, 0.1);
  roadGeo.translate(0.85, 0, 0);
  const road = new THREE.Mesh(roadGeo, A.road);
  road.position.set(-0.42, 0.036, 0.08);
  g.add(road);
  // 사냥터: 임시 거처 둘 + 사슴 둘
  const tents = new THREE.Mesh(join([put(cone(0.1, 0.15, 6), -0.62, 0, 0.15), put(cone(0.085, 0.13, 6), -0.9, 0, 0.3)]), M.thatch);
  tents.position.y = 0.035;
  g.add(tents);
  const deerParts: THREE.BufferGeometry[] = [];
  for (const [x, z, ry] of [
    [-0.66, -0.3, 0.4],
    [-0.95, -0.2, -0.3]
  ] as const) {
    const d: THREE.BufferGeometry[] = [put(new THREE.BoxGeometry(0.14, 0.055, 0.05), 0, 0.09, 0), put(new THREE.BoxGeometry(0.03, 0.07, 0.03), 0.075, 0.13, 0, 0, 0, -0.4), put(new THREE.BoxGeometry(0.05, 0.03, 0.03), 0.105, 0.165, 0)];
    for (const [lx, lz] of [
      [-0.05, -0.016],
      [-0.05, 0.016],
      [0.05, -0.016],
      [0.05, 0.016]
    ] as const)
      d.push(put(new THREE.BoxGeometry(0.014, 0.07, 0.014), lx, 0.035, lz));
    const m = join(d);
    put(m, x, 0, z, 0, ry, 0);
    deerParts.push(m);
  }
  const deer = new THREE.Mesh(join(deerParts), A.fur);
  deer.position.y = 0.035;
  g.add(deer);
  const marker = new Marker(0.1);
  g.add(marker.mesh);

  // ── 이름표 ──
  const tg = (text: string, p: [number, number, number]): void => tags.add(text, world(f, p), { yaw: s.yaw, color: A_COLOR });
  tg(FARM.parts.hunt, [-0.85, 0.52, -0.05]);
  tg(FARM.parts.field, [-0.45, 0.12, 0.45]);
  tg(FARM.parts.tool, [0.15, 0.12, 0.45]);
  tg(FARM.parts.grain, [-0.05, 0.36, -0.3]);
  tg(FARM.parts.house, [1.0, 0.34, 0.3]);
  tg(FARM.parts.road, [0.82, 0.1, 0.5]);

  // ── 사진 ──
  const ph = stationPhotos(ID)[0];
  if (ph) {
    photoWall(c, ph, world(f, [0, 0.72, -0.95]), s.yaw, 0.8);
    for (const px of [-0.36, 0.36]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.4, 0.03), M.woodDark);
      post.position.set(px, 0.2, -0.95);
      S.add(post);
    }
  }

  // ── 상태 ──
  let stage = FULL;
  let mode = 1; // 0 수렵 사회 · 1 농업 사회
  let easy = true;
  let demo = false;
  let fast = 1;
  let fieldK = 1;
  let toolK = 1;
  let grainK = 1;
  let roadK = 1;
  let huntK = 0;
  let shown = HOUSES;
  let shownAcc = 0;
  const hs = new Array<number>(HOUSES).fill(1);
  const tl = new Timeline();
  let ui: { res: ReturnType<typeof resultLine>; game: OrderGame; ctl: { set(i: number): void }; houses: HTMLElement } | null = null;
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  const green = new THREE.Color(0x5f8a3a);
  const gold = new THREE.Color(0xe0b83e);
  const ridePos: [number, number][] = [];
  for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) ridePos.push([-0.36 + j * 0.115, -0.48 + i * 0.11]);

  const farmOn = (): boolean => mode === 1;
  const targetHouses = (): number => (farmOn() ? (stage >= 4 ? HOUSES : stage >= 3 ? 5 : 0) : 0);
  const paintHouses = (): void => {
    if (ui) ui.houses.textContent = fill(T.houses, { 수: shown });
  };
  const setMode = (i: number, say = true): void => {
    mode = i;
    ui?.ctl.set(i);
    if (say && ui) ui.res.set('info', i === 0 ? T.huntMsg : T.farmMsg);
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    marker.hide();
    stage = 0;
    mode = 0;
    fieldK = toolK = grainK = roadK = 0;
    huntK = 1;
    shown = 0;
    hs.fill(0);
    ui?.game.reset({ easy });
    ui?.ctl.set(0);
    ui?.res.set('', '');
    paintHouses();
  };
  const failAt = (key: string): void => {
    if (key === 'village' || key === 'settle') marker.at(g, [0.85, 0.3, 0.05]);
    else marker.at(g, [-0.05, 0.3, -0.25]);
    tl.add(2.6, () => marker.hide());
  };

  const exp = new Exp({
    title: FARM.title,
    line: STATIONS[ID].line,
    desc: STATIONS[ID].desc,
    view: wideView(f, 3.3, 1.55, 0.15, 0.22),
    orbit: [0.9, 4.2],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        reset();
      });
      p.text(T.how);
      const ctl = p.choices(T.society, (i) => setMode(i), 0);
      const res = resultLine(p.body);
      const game = orderGame(p.body, {
        cards: T.cards,
        answer: T.cards.map((k) => k.key),
        easy,
        showYear: false,
        seed: 5,
        why: (k, _slot, placed) => ((k === 'village' || k === 'settle') && !placed.includes('food') ? T.failVillageEarly : UI.orderWrong),
        onPlace: (k, slot) => {
          marker.hide();
          stage = slot + 1;
          mode = 1;
          ctl.set(1);
          res.set('info', T.cards.find((x) => x.key === k)?.text ?? '');
        },
        onFail: (k, _slot, reason) => {
          res.set('bad', reason);
          failAt(k);
        },
        onDone: () => res.set('ok', T.ok)
      });
      p.body.appendChild(res.el);
      const houses = el('p', 'mk-exp-note');
      p.body.appendChild(houses);
      p.text(T.houseNote, 'mk-exp-note');
      ui = { res, game, ctl, houses };
      row(p.body, [
        [UI.demo, () => startDemo(), true],
        [UI.reset, reset]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'), ' ', noteEl('exp'));
      p.body.appendChild(n);
      reset();
      setHook('__cgA', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[ID], A_COLOR),
    exit: () => {
      tl.cancel();
      demo = false;
      marker.hide();
      ui = null;
      stage = FULL;
      mode = 1;
      shown = HOUSES;
      hs.fill(1);
      setHook('__cgA', null);
    }
  });

  const startDemo = (): void => {
    reset();
    demo = true;
    const game = ui!.game;
    tl.add(0.6, () => game.place('tools'));
    tl.add(1.6, () => game.place('food'));
    tl.add(3.2, () => game.place('settle'));
    tl.add(2.8, () => game.place('village'));
    tl.add(1.0, () => (demo = false));
  };

  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ id: ID, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '', placed: ui?.game.placed() ?? [], stage, mode: T.society[mode], houses: shown, grain: +grainK.toFixed(2), easy, demo })
  };
  c.kit.station({ id: ID, title: FARM.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.4, experience: exp, desc: STATIONS[ID].desc });

  let lastGrain = -1;
  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      const fa = farmOn();
      fieldK = ease(fieldK, fa && stage >= 1 ? 1 : 0, dt, 4);
      toolK = ease(toolK, fa && stage >= 1 ? 1 : 0, dt, 5);
      grainK = ease(grainK, fa && stage >= 2 ? 1 : 0, dt, 0.8);
      roadK = ease(roadK, fa && stage >= 4 ? 1 : 0, dt, 2.5);
      huntK = ease(huntK, !fa || stage === 0 ? 1 : 0, dt, 5);
      field.visible = fieldK > 0.02;
      field.scale.y = Math.max(0.01, fieldK * 0.07);
      road.visible = roadK > 0.02;
      road.scale.x = Math.max(0.01, roadK);
      toolG.visible = toolK > 0.03;
      toolG.scale.setScalar(Math.max(0.01, toolK));
      toolG.position.y = 0.05 + (1 - toolK) * 0.3;
      tents.visible = huntK > 0.03;
      tents.scale.setScalar(Math.max(0.01, huntK));
      tents.position.set(-0.85 * (1 - huntK), 0.035, 0);
      deer.visible = huntK > 0.03;
      deer.scale.setScalar(Math.max(0.01, huntK));
      deer.position.set(0, 0.035 + 0.006 * Math.sin(t * 2), 0.01 * Math.sin(t * 0.8));
      // 곡식: 자라며 푸른빛 → 누런빛
      if (Math.abs(grainK - lastGrain) > 0.002) {
        lastGrain = grainK;
        grain.visible = grainK > 0.03;
        ridePos.forEach(([x, z], i) => {
          const k = Math.max(0.01, clamp01(grainK * 1.15 - (i % COLS) * 0.02));
          m4.compose(new THREE.Vector3(x, 0.06, z), new THREE.Quaternion(), new THREE.Vector3(k, k, k));
          grain.setMatrixAt(i, m4);
        });
        grain.instanceMatrix.needsUpdate = true;
        col.copy(green).lerp(gold, clamp01((grainK - 0.5) / 0.5));
        grainMat.color.copy(col);
      }
      // 움집: 한 채씩 늘고 줄어요
      const want = targetHouses();
      shownAcc += dt;
      const step = shown > want ? 0.05 : 0.26;
      if (shownAcc >= step && shown !== want) {
        shownAcc = 0;
        shown += shown < want ? 1 : -1;
        paintHouses();
      }
      HOUSE_POS.forEach(([x, z], i) => {
        hs[i] = ease(hs[i]!, i < shown ? 1 : 0, dt, 9);
        const k = Math.max(0.001, hs[i]!);
        m4.compose(new THREE.Vector3(x, 0.05, z), new THREE.Quaternion(), new THREE.Vector3(k, k, k));
        baseMesh.setMatrixAt(i, m4);
        m4.compose(new THREE.Vector3(x, 0.075 + lerp(0.2, 0, k), z), new THREE.Quaternion(), new THREE.Vector3(k, k, k));
        roofMesh.setMatrixAt(i, m4);
      });
      baseMesh.instanceMatrix.needsUpdate = roofMesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      setHook('__cgA', null);
    }
  };
}
