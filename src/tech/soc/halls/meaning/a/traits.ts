// meaning-traits 「기술의 다섯 가지 특성」(작업자) — 둥근 받침 위 「다섯 꽃잎 바퀴」(상징 모형).
// 가운데 「기술」 둥근 판, 둘레에 꽃잎 다섯이 봉오리처럼 서 있다. 뜻 카드를 맞는 꽃잎에 놓으면 꽃잎이 바깥으로 펼쳐지고
// 그 자리에 아주 단순한 장면이 켜진다 — 생산적: 돌 덩이가 그릇으로 바뀜 / 실용적: 집 창에 불이 켜짐 / 융합적: 두 덩이가 합쳐짐 /
// 사회와 상호 작용: 두 기둥 사이를 화살표가 오감 / 실천적: 망치가 말뚝을 두드림. 틀리면 꽃잎이 떨고 카드가 튕겨 나온다.
// 글은 data.ts 의 TRAITS(V1-018~023).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, Timeline, el, resultLine, levelRow, row, infoInto, setHook, smooth, A_COLOR } from '../common';
import { TRAITS, STATIONS, UI, NOTE_SYMBOL, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { frame, part, frontView, box, cyl, ownMat, buttons, setSmall, shake, ensureExtraCss } from './base';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const T = TRAITS.exp;
type Pid = 'prod' | 'use' | 'fuse' | 'soc' | 'act';
const PIDS: Pid[] = ['prod', 'use', 'fuse', 'soc', 'act'];
/** 꽃잎 방향(앞 +z 에서 잰 각) */
const ANG: Record<Pid, number> = { prod: -0.63, use: 0.63, fuse: 1.88, soc: Math.PI, act: -1.88 };
const HINGE = 0.27;
const SCENE_R = 0.6;
/** 창의 카드 순서(꽃잎 순서와 다르게) */
const CARD_ORDER: Pid[] = ['soc', 'prod', 'act', 'use', 'fuse'];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, TRAITS.title, 1.3);
  const { g, sg } = f;
  const M = c.M;
  const dir = (p: Pid, r: number, y = 0): [number, number, number] => [Math.sin(ANG[p]) * r, y, Math.cos(ANG[p]) * r];

  // ── 정적: 가운데 「기술」 둥근 판 ──
  sg.add(cyl(M.tech, 0.24, 0.07, [0, 0.035, 0], 'y', 32));
  sg.add(cyl(M.woodDark, 0.26, 0.02, [0, 0.01, 0], 'y', 32));
  part(f, TRAITS.center, [0, 0.105, 0.0], Math.PI / 2 - 0.35);

  // ── 꽃잎 다섯(경첩 = 안쪽 끝) ──
  const leaf = new THREE.Shape();
  leaf.moveTo(-0.05, 0);
  leaf.quadraticCurveTo(-0.19, 0.2, 0, 0.5);
  leaf.quadraticCurveTo(0.19, 0.2, 0.05, 0);
  leaf.lineTo(-0.05, 0);
  const leafGeo = new THREE.ExtrudeGeometry(leaf, { depth: 0.014, bevelEnabled: false, curveSegments: 10 });
  // 모양 평면(x-y) → 바닥에 눕히고 +z 로 뻗게
  leafGeo.rotateX(Math.PI / 2);
  const petalMat = c.P.get('mn:traits:petal', () => new THREE.MeshStandardMaterial({ color: 0xe9a55e, roughness: 0.6, side: THREE.DoubleSide }));
  const piv = {} as Record<Pid, THREE.Group>;
  for (const p of PIDS) {
    const pg = new THREE.Group();
    pg.position.set(...dir(p, HINGE, 0.075));
    pg.rotation.y = ANG[p];
    const m = new THREE.Mesh(leafGeo, petalMat);
    m.userData.petal = p;
    pg.add(m);
    g.add(pg);
    piv[p] = pg;
  }

  // ── 꽃잎 장면(열린 꽃잎 위에서만 보임) ──
  const at = (p: Pid, dx = 0, y = 0.09, dr = 0): THREE.Vector3 => {
    const a = ANG[p];
    // 꽃잎 쪽 r, 옆 dx(꽃잎에 수직)
    return new THREE.Vector3(Math.sin(a) * (SCENE_R + dr) + Math.cos(a) * dx, y, Math.cos(a) * (SCENE_R + dr) - Math.sin(a) * dx);
  };
  // 생산적: 돌 덩이 ↔ 그릇(모양을 번갈아 바꿈)
  const rockGeo = new THREE.DodecahedronGeometry(0.06, 0);
  const potGeo = new THREE.LatheGeometry(
    [
      [0, 0],
      [0.04, 0],
      [0.06, 0.04],
      [0.05, 0.08],
      [0.042, 0.09],
      [0.034, 0.085],
      [0.045, 0.07],
      [0.05, 0.04],
      [0.03, 0.008],
      [0, 0.008]
    ].map(([a, b]) => new THREE.Vector2(a!, b!)),
    18
  );
  const prod: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(rockGeo, M.stone);
  // 실용적: 집 + 창(불 켜짐)
  const house = (() => {
    const a = new THREE.BoxGeometry(0.12, 0.08, 0.1);
    a.translate(0, 0.04, 0);
    const r = new THREE.ConeGeometry(0.1, 0.07, 4);
    r.rotateY(Math.PI / 4);
    r.translate(0, 0.115, 0);
    return new THREE.Mesh(mergeGeometries([a.toNonIndexed(), r.toNonIndexed()], false)!, M.white);
  })();
  const winMat = ownMat(c, 0x3a3020, { emissive: 0xffc860, emissiveIntensity: 0 });
  const win = box(winMat, [0.05, 0.035, 0.006], [0, 0, 0]);
  // 융합적: 파랑 덩이 + 주황 덩이
  const fuseA = box(M.sci, [0.06, 0.06, 0.06], [0, 0, 0]);
  const fuseB = box(M.tech, [0.06, 0.06, 0.06], [0, 0, 0]);
  // 사회와 상호 작용: 두 기둥 + 오가는 화살표
  const posts = (() => {
    const a = new THREE.CylinderGeometry(0.018, 0.018, 0.12, 10);
    a.translate(-0.09, 0.06, 0);
    const b = new THREE.CylinderGeometry(0.018, 0.018, 0.12, 10);
    b.translate(0.09, 0.06, 0);
    return new THREE.Mesh(mergeGeometries([a, b], false)!, M.woodDark);
  })();
  const arrow = (() => {
    const sh = new THREE.CylinderGeometry(0.008, 0.008, 0.1, 6);
    sh.rotateZ(Math.PI / 2);
    const hd = new THREE.ConeGeometry(0.022, 0.04, 8);
    hd.rotateZ(-Math.PI / 2);
    hd.translate(0.065, 0, 0);
    return new THREE.Mesh(mergeGeometries([sh.toNonIndexed(), hd.toNonIndexed()], false)!, M.yellow);
  })();
  // 실천적: 망치 + 말뚝
  const hammer = (() => {
    const h = new THREE.BoxGeometry(0.012, 0.012, 0.13);
    h.translate(0, 0, 0.065);
    const hd = new THREE.BoxGeometry(0.035, 0.03, 0.05);
    hd.translate(0, 0, 0.14);
    return new THREE.Mesh(mergeGeometries([h, hd], false)!, M.iron);
  })();
  const peg = cyl(M.wood, 0.016, 0.07, [0, 0, 0], 'y', 8);
  const scenes: Record<Pid, THREE.Mesh[]> = { prod: [prod], use: [house, win], fuse: [fuseA, fuseB], soc: [posts, arrow], act: [hammer, peg] };
  for (const p of PIDS) for (const m of scenes[p]) {
    m.visible = false;
    g.add(m);
  }
  // 이름표(꽃잎 낱말) — 받침 가장자리, 뒤쪽은 높게
  for (const p of PIDS) {
    const back = Math.max(0, -Math.cos(ANG[p]));
    const tp = dir(p, 0.88, 0.1 + back * 0.42);
    part(f, TRAITS.petals.find((x) => x.id === p)!.word, tp);
  }
  f.done();

  const marker = new Marker(0.08);
  const tl = new Timeline();

  // ── 상태 ──
  let easy = true;
  let sel: Pid | null = null;
  const open: Record<Pid, boolean> = { prod: false, use: false, fuse: false, soc: false, act: false };
  const k: Record<Pid, number> = { prod: 0, use: 0, fuse: 0, soc: 0, act: 0 };
  const jig: Record<Pid, number> = { prod: 0, use: 0, fuse: 0, soc: 0, act: 0 };
  let demo = false;
  let ui: { res: ReturnType<typeof resultLine>; cards: Map<string, HTMLButtonElement>; bins: Map<string, HTMLButtonElement> } | null = null;
  const word = (p: Pid): string => TRAITS.petals.find((x) => x.id === p)!.word;

  const paint = (): void => {
    if (!ui) return;
    for (const [id, b] of ui.cards) {
      b.classList.toggle('sel', id === sel);
      b.classList.toggle('done', open[id as Pid]);
    }
    for (const [id, b] of ui.bins) {
      setSmall(b, easy ? TRAITS.petals.find((x) => x.id === id)!.hint : '');
      b.classList.toggle('good', open[id as Pid]);
    }
  };
  const resetAll = (): void => {
    tl.cancel();
    demo = false;
    sel = null;
    for (const p of PIDS) {
      open[p] = false;
      jig[p] = 0;
    }
    marker.hide();
    ui?.res.set('info', T.pick);
    paint();
  };
  const pickCard = (id: string): void => {
    if (!PIDS.includes(id as Pid) || open[id as Pid]) return;
    sel = id as Pid;
    marker.hide();
    paint();
  };
  const place = (petal: string): void => {
    if (!PIDS.includes(petal as Pid)) return;
    const p = petal as Pid;
    if (!sel) {
      ui?.res.set('info', T.pick);
      return;
    }
    marker.hide();
    if (sel !== p) {
      ui?.res.set('bad', `${T.bounce} ${fill(T.wrong, { 꽃잎뜻: T.defs[p], 맞는낱말: word(sel) })}`);
      jig[p] = 0.7;
      marker.at(g, dir(p, 0.5, 0.2));
      shake(ui?.cards.get(sel));
      shake(ui?.bins.get(p));
      sel = null;
      paint();
      return;
    }
    open[p] = true;
    sel = null;
    if (PIDS.every((x) => open[x])) ui?.res.set('ok', T.success);
    else ui?.res.set('info', `${fill(T.open, { 낱말: word(p) })} ${T.scenes[p]}`);
    paint();
  };
  const startDemo = (): void => {
    resetAll();
    demo = true;
    const d = T.demo;
    ui?.res.set('info', d[0]!);
    tl.add(0.8, () => pickCard('fuse'));
    tl.add(1.0, () => {
      place('fuse');
      ui?.res.set('info', d[1]!);
    });
    tl.add(1.4, () => ui?.res.set('info', d[2]!));
    for (const p of PIDS) {
      if (p === 'fuse') continue;
      tl.add(1.0, () => pickCard(p));
      tl.add(0.5, () => place(p));
    }
    tl.add(0.3, () => {
      demo = false;
    });
  };

  const view = frontView(f, 2.3, 1.75, 0.15, 0.25, 0.45);
  const exp = new Exp({
    title: TRAITS.title,
    line: TRAITS.line,
    desc: TRAITS.desc,
    view,
    orbit: [1.0, 4.2],
    build: (_x: ExperienceCtx, p) => {
      ensureExtraCss();
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      p.text(T.pick, 'mn-sec');
      const cards = buttons(p.body, 'mn-cards', CARD_ORDER.map((id) => ({ id, label: T.cards.find((x) => x.id === id)!.text })), pickCard);
      const bins = buttons(p.body, 'mn-bins', PIDS.map((id) => ({ id, label: word(id), small: TRAITS.petals.find((x) => x.id === id)!.hint })), place);
      const r = resultLine(p.body);
      ui = { res: r, cards, bins };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetAll]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl(NOTE_SYMBOL));
      p.body.appendChild(n);
      resetAll();
      setHook('__mnA', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[TRAITS.id], A_COLOR),
    exit: () => {
      resetAll();
      ui = null;
      setHook('__mnA', null);
    }
  });
  const hook = {
    card: pickCard,
    petal: place,
    demo: startDemo,
    reset: resetAll,
    state: () => ({ station: TRAITS.id, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '', sel, open: PIDS.filter((p) => open[p]), easy, demo })
  };
  c.kit.station({ id: s.id, title: TRAITS.title, pos: [s.pos[0] + f.fx * 1.4, s.pos[1] + f.fz * 1.4], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.5, experience: exp, desc: TRAITS.desc, verb: STATIONS[TRAITS.id].verb });

  const CLOSED = -1.78; // 봉오리: 안쪽으로 조금 기울어 선다
  const pose = (dt: number, t: number): void => {
    for (const p of PIDS) {
      k[p] += ((open[p] ? 1 : 0) - k[p]) * (1 - Math.exp(-4 * dt));
      jig[p] = Math.max(0, jig[p] - dt);
      const e = smooth(0, 1, k[p]);
      piv[p].rotation.x = CLOSED * (1 - e) + (jig[p] > 0 ? Math.sin(t * 38) * 0.12 * jig[p] : 0);
      const show = k[p] > 0.6;
      for (const m of scenes[p]) m.visible = show;
    }
    // 장면 움직임(되풀이)
    if (prod.visible) {
      const ph = (t * 0.5) % 1;
      const toPot = ph > 0.5;
      prod.geometry = toPot ? potGeo : rockGeo;
      prod.material = toPot ? M.pot : M.stone;
      const kk = Math.min(1, Math.min(ph % 0.5, 0.5 - (ph % 0.5)) * 12);
      prod.scale.setScalar(0.3 + 0.7 * kk);
      prod.position.copy(at('prod', 0, toPot ? 0.09 : 0.14));
    }
    if (house.visible) {
      house.position.copy(at('use', 0, 0.085));
      house.rotation.y = ANG.use;
      const a = ANG.use;
      win.position.set(house.position.x + Math.sin(a) * 0.052, 0.13, house.position.z + Math.cos(a) * 0.052);
      win.rotation.y = a;
      winMat.emissiveIntensity = (c.bright ? 1.6 : 2.6) * smooth(0.2, 0.5, (t * 0.4) % 1);
    }
    if (fuseA.visible) {
      const ph = (t * 0.45) % 1;
      const gap = 0.09 * (1 - smooth(0.1, 0.55, ph)) + 0.09 * smooth(0.85, 1, ph);
      fuseA.position.copy(at('fuse', -0.03 - gap, 0.12));
      fuseB.position.copy(at('fuse', 0.03 + gap, 0.12));
      fuseA.rotation.y = fuseB.rotation.y = ANG.fuse;
    }
    if (posts.visible) {
      posts.position.copy(at('soc', 0, 0.085));
      posts.rotation.y = ANG.soc;
      const ph = (t * 0.5) % 2;
      const go = ph < 1;
      const x = go ? -0.06 + smooth(0, 1, ph) * 0.12 : 0.06 - smooth(1, 2, ph) * 0.12;
      arrow.position.copy(at('soc', x, 0.2));
      arrow.rotation.set(0, ANG.soc + (go ? 0 : Math.PI), 0);
    }
    if (hammer.visible) {
      const sw = Math.max(0, Math.sin(t * 5));
      peg.position.copy(at('act', 0.05, 0.11 - ((t * 0.3) % 1) * 0.03));
      hammer.position.copy(at('act', -0.09, 0.22));
      hammer.rotation.set(0, ANG.act + Math.PI / 2, 0);
      hammer.rotateX(0.15 + sw * 0.9);
    }
  };
  pose(1, 0);

  return {
    update(dt, t) {
      tl.update(dt);
      marker.update(t);
      pose(dt, t);
      void demo;
    },
    dispose() {
      setHook('__mnA', null);
    }
  };
}
