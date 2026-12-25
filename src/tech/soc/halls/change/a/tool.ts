// change-tool 「돌과 불과 토기」 — 받침 위 「돌과 불과 토기 터」(왼쪽 돌 덩이·뗀석기·간석기, 가운데 불 자리, 오른쪽 토기 굽는 불).
// 체험 「작은 사슬 잇기」: 카드 세 장(불 → 토기 → 삶고 저장)을 잇는 만큼 터에서 불이 켜지고 토기가 구워지고 토기로 삶아요.
// 「돌 내리치기」는 카드와 따로 언제든 눌러 날이 떼어지는 모습을 봐요. 글은 data.ts 의 TOOL·STATIONS.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type OrderGame, Exp, Marker, Timeline, el, frame, row, resultLine, levelRow, orderGame, infoInto, setHook, photoWall, stationPhotos, world, ease, clamp01, lerp, A_COLOR } from '../common';
import type { Slot } from '../zone';
import { TOOL, STATIONS, UI } from '../data';
import { noteEl } from '../../../../shared/note';
import { aMats, flameGeo, join, potGeo, put, wideView } from './util';

const T = TOOL.exp;
const ID = TOOL.id;

/** 돌 덩이 가운데, 내리치는 자리, 날이 떨어져 놓이는 자리 셋(모형 좌표) */
const BLOCK: [number, number, number] = [-1.0, 0.13, -0.1];
const HIT: [number, number, number] = [-0.95, 0.27, -0.08];
const REST: [number, number, number] = [-1.2, 0.045, 0.28];
const LAND: [number, number, number][] = [
  [-0.68, 0.02, 0.28],
  [-0.56, 0.02, 0.16],
  [-0.8, 0.02, 0.42]
];
const HEARTH: [number, number, number] = [0.3, 0, 0];
const KILN: [number, number, number] = [1.0, 0, 0];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, TOOL.title, undefined, 1.2);
  const g = f.g;
  const M = c.M;
  const A = aMats(c);
  // 정적 묶음(월드에서 합쳐짐) — 받침과 같은 자리·방향
  const S = new THREE.Group();
  S.position.copy(g.position);
  S.rotation.y = g.rotation.y;
  c.statics.add(S);
  const add = (mat: THREE.Material, geo: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    S.add(m);
  };

  // ── 터 바닥: 흙판 + 왼쪽 풀 ──
  add(A.ground, new THREE.BoxGeometry(2.36, 0.03, 1.36), 0, 0.015, 0);
  add(A.grass, new THREE.BoxGeometry(0.2, 0.01, 1.0), -1.1, 0.034, -0.05);
  // ── 돌 덩이(큰 바위) + 쪼개진 자국 ──
  add(M.stoneDark, put(new THREE.DodecahedronGeometry(0.17, 0), 0, 0, 0, 0.2, 0.5, 0, 1.15, 0.85, 1.0), BLOCK[0], BLOCK[1], BLOCK[2]);
  add(M.stone, put(new THREE.DodecahedronGeometry(0.07, 0), 0, 0, 0, 0.5, 0.1, 0.3, 1, 0.7, 0.9), -1.12, 0.06, -0.28);
  // ── 간석기: 갈아서 매끈한 돌도끼 둘 ──
  add(A.polished, put(new THREE.SphereGeometry(1, 14, 8), 0, 0, 0, 0, 0, 0, 0.125, 0.026, 0.062), -0.34, 0.052, -0.28, 0, 0.4, 0);
  add(A.polished, put(new THREE.SphereGeometry(1, 14, 8), 0, 0, 0, 0, 0, 0, 0.1, 0.022, 0.05), -0.2, 0.048, -0.12, 0, -0.5, 0);
  // ── 불 자리: 돌 둘레 + 재 + 숯불 ──
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    add(M.stone, new THREE.DodecahedronGeometry(0.036 + (i % 3) * 0.004, 0), HEARTH[0] + Math.cos(a) * 0.17, 0.05, HEARTH[2] + Math.sin(a) * 0.17, a, a * 2, 0);
  }
  add(A.ash, new THREE.CylinderGeometry(0.15, 0.15, 0.012, 20), HEARTH[0], 0.036, HEARTH[2]);
  for (const [dx, dz] of [
    [0.04, 0.03],
    [-0.05, 0.0],
    [0.0, -0.05]
  ] as const) add(M.fire, new THREE.SphereGeometry(0.022, 8, 6), HEARTH[0] + dx, 0.046, HEARTH[2] + dz);
  // ── 토기 굽는 불 자리: 흙 두둑 + 장작 ──
  add(M.earth, new THREE.CylinderGeometry(0.26, 0.29, 0.05, 22), KILN[0], 0.055, KILN[2]);
  add(A.ash, new THREE.CylinderGeometry(0.2, 0.2, 0.012, 20), KILN[0], 0.083, KILN[2]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    add(M.woodDark, new THREE.BoxGeometry(0.34, 0.03, 0.03), KILN[0], 0.1, KILN[2], 0, a + 0.3, 0);
  }

  // ── 움직이는 것 ──
  // 내리치는 돌(뗀석기를 떼는 망치돌)
  const hammer = new THREE.Mesh(put(new THREE.DodecahedronGeometry(0.05, 0), 0, 0, 0, 0, 0, 0, 1, 0.85, 1), M.stoneDark);
  hammer.position.set(...REST);
  g.add(hammer);
  // 떼어 낸 날(뗀석기) — 놓이는 자리마다 하나
  const flakeGeo = (): THREE.BufferGeometry => put(new THREE.TetrahedronGeometry(0.06), 0, 0, 0, 0, 0, 0, 1.1, 0.3, 0.75);
  const flakes = LAND.map((p, i) => {
    const m = new THREE.Mesh(flakeGeo(), A.flake);
    m.position.set(...p);
    m.rotation.y = 0.6 + i * 1.3;
    g.add(m);
    return m;
  });
  // 불 자리 불꽃, 굽는 불꽃
  const hearthFlame = new THREE.Mesh(flameGeo(0.085, 4, 0.2), M.fire);
  hearthFlame.position.set(HEARTH[0], 0.045, HEARTH[2]);
  g.add(hearthFlame);
  const kilnFlame = new THREE.Mesh(flameGeo(0.15, 6, 0.19), M.fire);
  kilnFlame.position.set(KILN[0], 0.09, KILN[2]);
  g.add(kilnFlame);
  // 굽는 토기: 빚은 흙빛에서 구운 빛으로
  const rawCol = new THREE.Color(0xb5a184);
  const bakedCol = new THREE.Color(0xa8683e);
  const potMatKiln = new THREE.MeshStandardMaterial({ color: rawCol.clone(), roughness: 0.85, side: THREE.DoubleSide });
  const potKiln = new THREE.Mesh(potGeo(1.35), potMatKiln);
  potKiln.position.set(KILN[0], 0.095, KILN[2]);
  g.add(potKiln);
  // 불 위에서 삶는 토기 + 김
  const potHearth = new THREE.Mesh(potGeo(1.1), new THREE.MeshStandardMaterial({ color: bakedCol, roughness: 0.85, side: THREE.DoubleSide }));
  potHearth.position.set(HEARTH[0], 0.095, HEARTH[2]);
  g.add(potHearth);
  const steamMat = A.steamM();
  const steam = new THREE.Mesh(join([put(new THREE.SphereGeometry(0.03, 8, 6), 0, 0, 0), put(new THREE.SphereGeometry(0.024, 8, 6), 0.03, 0.04, 0.01), put(new THREE.SphereGeometry(0.034, 8, 6), -0.02, 0.07, -0.01)]), steamMat);
  g.add(steam);
  const marker = new Marker(0.09);
  g.add(marker.mesh);

  // ── 이름표(받침 눈높이에서 읽히게, 서로 겹치지 않게 엇갈려) ──
  const tg = (text: string, p: [number, number, number]): void => tags.add(text, world(f, p), { yaw: s.yaw, color: A_COLOR });
  tg(TOOL.parts.stone, [-1.0, 0.66, -0.05]);
  tg(TOOL.parts.flake, [-0.66, 0.3, 0.3]);
  tg(TOOL.parts.polished, [-0.26, 0.28, -0.02]);
  tg(TOOL.parts.hearth, [0.3, 0.12, 0.42]);
  tg(TOOL.parts.pot, [1.0, 0.5, 0.0]);
  tg(TOOL.parts.kiln, [0.95, 0.12, 0.42]);

  // ── 사진(받침 뒤쪽 눈높이에 하나) ──
  const ph = stationPhotos(ID)[0];
  if (ph) {
    const pw = 0.8;
    photoWall(c, ph, world(f, [0, 0.72, -0.95]), s.yaw, pw);
    for (const px of [-0.36, 0.36]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.4, 0.03), M.woodDark);
      post.position.set(px, 0.2, -0.95);
      S.add(post);
    }
  }
  // 움직이는 묶음을 뺀 정적 부품은 위 S 에 있어 관이 끝에 합친다

  // ── 상태 ──
  const FULL = 3;
  let stage = FULL;
  let fk = 1;
  let kk = 0.35;
  let bk = 1;
  let ck = 1;
  let easy = true;
  let demo = false;
  let fast = 1;
  let nFlake = 2;
  let fly = -1;
  let flyT = 0;
  let strikeT = -1;
  let spawned = false;
  const tl = new Timeline();
  let ui: { res: ReturnType<typeof resultLine>; game: OrderGame } | null = null;

  const setStage = (n: number): void => {
    stage = n;
  };
  const showFlakes = (): void => flakes.forEach((m, i) => (m.visible = i < nFlake || i === fly));
  showFlakes();

  const reset = (): void => {
    tl.cancel();
    demo = false;
    marker.hide();
    stage = 0;
    fk = kk = bk = ck = 0;
    nFlake = 0;
    fly = -1;
    strikeT = -1;
    hammer.position.set(...REST);
    showFlakes();
    ui?.game.reset({ easy });
    ui?.res.set('', '');
  };
  const strike = (): void => {
    if (strikeT >= 0) return;
    strikeT = 0;
    spawned = false;
    marker.hide();
    if (ui && !ui.game.done()) ui.res.set('info', T.strikeMsg);
  };
  const failAt = (key: string): void => {
    // 모형 반응: 빈 자리를 붉은 고리로 짚는다
    if (key === 'cook') marker.at(g, [HEARTH[0], 0.3, HEARTH[2] + 0.05]);
    else marker.at(g, [KILN[0], 0.3, KILN[2] + 0.05]);
    tl.add(2.6, () => marker.hide());
  };

  const exp = new Exp({
    title: TOOL.title,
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
      const key = TOOL.exp.cards.map((k) => k.key);
      const res = resultLine(p.body);
      const game = orderGame(p.body, {
        cards: T.cards,
        answer: key,
        easy,
        showYear: false,
        seed: 11,
        why: (k, slot, placed) => {
          if (k === 'cook') return T.failCookFirst;
          if (k === 'pot' && slot === 0 && !placed.includes('fire')) return T.failPotFirst;
          return UI.orderWrong;
        },
        onPlace: (k, slot) => {
          marker.hide();
          setStage(slot + 1);
          const card = T.cards.find((x) => x.key === k);
          if (!demo || slot < 2) res.set('info', card?.text ?? '');
        },
        onFail: (k, _slot, reason) => {
          res.set('bad', reason);
          failAt(k);
        },
        onDone: () => res.set('ok', T.ok)
      });
      ui = { res, game };
      p.body.appendChild(res.el);
      row(p.body, [
        [T.strike, strike, true],
        [UI.demo, () => startDemo()],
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
      nFlake = 2;
      fly = -1;
      strikeT = -1;
      hammer.position.set(...REST);
      showFlakes();
      setHook('__cgA', null);
    }
  });

  const startDemo = (): void => {
    reset();
    demo = true;
    const game = ui!.game;
    tl.add(0.6, () => game.place('fire'));
    tl.add(2.0, () => game.place('pot'));
    tl.add(2.4, () => game.place('cook'));
    tl.add(1.0, () => (demo = false));
  };

  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ id: ID, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '', placed: ui?.game.placed() ?? [], stage, easy, demo, flakes: nFlake, fire: +fk.toFixed(2), baked: +bk.toFixed(2), cooking: +ck.toFixed(2) })
  };

  c.kit.station({ id: ID, title: TOOL.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.4, experience: exp, desc: STATIONS[ID].desc });

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      // 단계 → 목표
      fk = ease(fk, stage >= 1 ? 1 : 0, dt, 5);
      kk = ease(kk, stage === 2 ? 1 : stage >= 3 ? 0.35 : 0, dt, 5);
      bk = ease(bk, stage >= 2 ? 1 : 0, dt, 0.9);
      ck = ease(ck, stage >= 3 ? 1 : 0, dt, 4);
      const flick = (k: number, ph: number): number => k * (1 + 0.16 * Math.sin(t * 11 + ph) + 0.08 * Math.sin(t * 23 + ph * 2));
      hearthFlame.visible = fk > 0.03;
      hearthFlame.scale.set(1 + 0.05 * Math.sin(t * 9), Math.max(0.01, flick(fk, 0)), 1 + 0.05 * Math.cos(t * 8));
      kilnFlame.visible = kk > 0.03;
      kilnFlame.scale.set(1, Math.max(0.01, flick(kk, 1.7)), 1);
      potMatKiln.color.copy(rawCol).lerp(bakedCol, clamp01(bk));
      potHearth.visible = ck > 0.04;
      potHearth.scale.setScalar(Math.max(0.01, ck));
      potHearth.position.y = lerp(0.3, 0.095, ck);
      // 김
      steam.visible = ck > 0.8;
      if (steam.visible) {
        const ph = (t * 0.25) % 1;
        steam.position.set(HEARTH[0], 0.3 + ph * 0.18, HEARTH[2]);
        steam.scale.setScalar(0.6 + ph * 0.9);
        steamMat.opacity = 0.55 * (1 - ph);
      }
      // 돌 내리치기
      if (strikeT >= 0) {
        strikeT += dt;
        const k = strikeT;
        const up: [number, number, number] = [HIT[0] - 0.02, 0.55, HIT[2]];
        const at = new THREE.Vector3();
        if (k < 0.35) at.set(...REST).lerp(new THREE.Vector3(...up), smoothstep(k / 0.35));
        else if (k < 0.5) at.set(...up).lerp(new THREE.Vector3(...HIT), ((k - 0.35) / 0.15) ** 2);
        else if (k < 0.8) at.set(...HIT).lerp(new THREE.Vector3(...up), smoothstep((k - 0.5) / 0.3));
        else at.set(...up).lerp(new THREE.Vector3(...REST), smoothstep((k - 0.8) / 0.4));
        hammer.position.copy(at);
        if (k >= 0.5 && !spawned) {
          spawned = true;
          if (nFlake >= LAND.length) {
            nFlake = 0;
            showFlakes();
          }
          fly = nFlake;
          flyT = 0;
          showFlakes();
        }
        if (k >= 1.2) {
          strikeT = -1;
          hammer.position.set(...REST);
        }
      }
      if (fly >= 0) {
        flyT += dt;
        const q = clamp01(flyT / 0.55);
        const m = flakes[fly]!;
        const to = LAND[fly]!;
        m.position.set(lerp(HIT[0] + 0.05, to[0], q), lerp(HIT[1], to[1], q) + Math.sin(q * Math.PI) * 0.22, lerp(HIT[2] + 0.08, to[2], q));
        m.rotation.x = q * 5;
        m.rotation.z = q * 3;
        if (q >= 1) {
          m.rotation.x = m.rotation.z = 0;
          nFlake = fly + 1;
          fly = -1;
          showFlakes();
        }
      }
    },
    dispose() {
      setHook('__cgA', null);
    }
  };
}

function smoothstep(x: number): number {
  const q = clamp01(x);
  return q * q * (3 - 2 * q);
}

