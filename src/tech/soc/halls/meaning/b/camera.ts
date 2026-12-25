// meaning-camera 「한 기술이 바뀌어 온 길: 카메라」(작업자) — 받침 위 「어두운 상자 단면」 + 카메라 다섯 단계 상징 소품.
// 왼쪽: 바깥 풍경(나무·집) → 어두운 상자(앞벽을 잘라 안이 보임)의 작은 구멍과 구멍 마개 → 안쪽 벽의 맺힌 풍경(그림판).
// 마개를 열면 맺힌 풍경이 밝아지고 닫으면 어두워진다. 쉬움에서는 빛 길 점선(풍경 → 구멍 → 벽)과 그 길을 따라 흐르는 빛 알갱이가 보인다.
// 맺힌 풍경은 빛이 곧게 나아가는 대로 그린다(일반 원리): 풍경의 점 → 구멍 → 벽의 점을 한 직선으로 이어(onWall) 위아래·좌우가 뒤집힌다.
// 점선도 같은 식으로 짝을 지어, 풍경 위쪽에서 온 빛(노랑)은 벽 아래쪽에, 아래쪽에서 온 빛(하늘색)은 벽 위쪽에 닿는다.
// 오른쪽: 상징 소품 다섯(어두운 상자·판·필름 카메라·디지털카메라·손전화 꼴 — 상표 없음)이 뒤 선반에 섞여 있다가, 둘째 탭에서
// 옛것부터 맞게 놓으면 앞 시간 줄 칸으로 하나씩 옮겨 온다. 글은 data.ts 의 CAMERA(V1-014, V1-034~038).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Board, Exp, Marker, Timeline, el, resultLine, levelRow, row, infoInto, setHook, smooth, focusFit, B_COLOR } from '../common';
import { CAMERA, STATIONS, UI, NOTE_SYMBOL, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { frame, part, frontView, box, cyl, buttons, shake, ensureExtraCss } from '../a/base';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const T = CAMERA.exp;
type Oid = 'box' | 'plate' | 'film' | 'digital' | 'phone';
const ORDER: Oid[] = ['box', 'plate', 'film', 'digital', 'phone'];
/** 창의 카드 순서(섞음) */
const CARD_ORDER: Oid[] = ['digital', 'box', 'phone', 'plate', 'film'];
/** 뒤 선반 자리(섞인 x) */
const SHELF_X: Record<Oid, number> = { phone: 0.52, film: 0.69, box: 0.86, digital: 1.03, plate: 1.2 };
const SHELF_Z = -0.42;
const LINE_Z = 0.42;
const LINE_X = (n: number): number => 0.5 + n * 0.175;

/** 상자(모형 좌표): 구멍 벽 x, 안쪽 벽 x, 높이, 앞뒤 */
const BX0 = -0.62;
const BX1 = 0;
const BH = 0.42;
const BZ0 = -0.5;
const BZ1 = 0.04;
const HOLE: [number, number, number] = [BX0, 0.17, -0.23];
/** 풍경 자리: 나무와 집의 x·z */
const TREE: [number, number] = [-1.12, -0.33];
const HOUSE: [number, number] = [-1.1, -0.12];
type P3 = [number, number, number];
/** 풍경의 한 점에서 구멍을 지난 빛이 안쪽 벽에 닿는 점(곧은 줄) */
const onWall = ([x, y, z]: P3): P3 => {
  const k = (BX1 - 0.012 - BX0) / (BX0 - x);
  return [BX1 - 0.012, HOLE[1] + (HOLE[1] - y) * k, HOLE[2] + (HOLE[2] - z) * k];
};
/** 맺힌 풍경 그림판(안쪽 벽 거의 전부): 너비(z)·높이(y)·가운데 */
const IMG_W = 0.5;
const IMG_H = 0.38;
const IMG_Y = 0.215;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, CAMERA.title, 1.3);
  const { g, sg } = f;
  const M = c.M;

  // ── 정적: 바깥 풍경, 어두운 상자 단면, 시간 줄 ──
  // 풍경: 나무(줄기 + 잎 덩이) 하나와 집 하나, 받침 판
  sg.add(box(M.green, [0.36, 0.012, 0.5], [-1.08, 0.006, -0.2]));
  sg.add(cyl(M.woodDark, 0.018, 0.14, [TREE[0], 0.07, TREE[1]], 'y', 8));
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 1), M.green);
  crown.position.set(TREE[0], 0.19, TREE[1]);
  sg.add(crown);
  sg.add(box(M.white, [0.12, 0.1, 0.14], [HOUSE[0], 0.05, HOUSE[1]]));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.08, 4), M.red);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(HOUSE[0], 0.14, HOUSE[1]);
  sg.add(roof);
  // 상자: 바닥·지붕·뒷벽·안쪽 벽·구멍 벽(가운데 작은 네모 구멍). 앞벽은 잘라 낸 단면
  const dark = c.P.get('mn:camera:dark', () => new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 0.9 }));
  const L = BX1 - BX0;
  const D = BZ1 - BZ0;
  const cx = (BX0 + BX1) / 2;
  const cz = (BZ0 + BZ1) / 2;
  const tw = 0.02;
  sg.add(box(dark, [L + tw, tw, D], [cx, tw / 2, cz]));
  sg.add(box(dark, [L + tw, tw, D], [cx, BH, cz]));
  sg.add(box(dark, [L + tw, BH, tw], [cx, BH / 2, BZ0]));
  sg.add(box(dark, [tw, BH, D], [BX1 + tw / 2, BH / 2, cz]));
  const hs = 0.035;
  const [, hy, hz] = HOLE;
  sg.add(box(dark, [tw, BH, hz - hs / 2 - BZ0], [BX0, BH / 2, (BZ0 + hz - hs / 2) / 2]));
  sg.add(box(dark, [tw, BH, BZ1 - (hz + hs / 2)], [BX0, BH / 2, (BZ1 + hz + hs / 2) / 2]));
  sg.add(box(dark, [tw, hy - hs / 2, hs], [BX0, (hy - hs / 2) / 2, hz]));
  sg.add(box(dark, [tw, BH - (hy + hs / 2), hs], [BX0, (BH + hy + hs / 2) / 2, hz]));
  // 잘라 낸 앞 단면 테(밝은 띠)
  for (const [w, h, x, y] of [
    [L + tw, 0.012, cx, BH],
    [L + tw, 0.012, cx, 0.006],
    [0.012, BH, BX0, BH / 2],
    [0.012, BH, BX1 + tw / 2, BH / 2]
  ] as const)
    sg.add(box(M.woodLight, [w, h, 0.012], [x, y, BZ1 + 0.002]));
  // 시간 줄(오른쪽 앞): 바닥 띠 + 화살표 끝
  sg.add(box(M.woodLight, [0.86, 0.01, 0.12], [LINE_X(2), 0.005, LINE_Z]));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 3), M.woodDark);
  tip.rotation.set(0, 0, -Math.PI / 2);
  tip.position.set(LINE_X(4) + 0.13, 0.02, LINE_Z);
  sg.add(tip);
  sg.add(box(M.woodDark, [0.82, 0.03, 0.12], [0.86, 0.015, SHELF_Z]));

  // ── 움직이는 것 ──
  // 구멍 마개(경첩 = 구멍 위)
  const capPiv = new THREE.Group();
  capPiv.position.set(BX0 - tw / 2 - 0.006, hy + 0.05, hz);
  const cap = (() => {
    const d = new THREE.CylinderGeometry(0.04, 0.04, 0.012, 16);
    d.rotateZ(Math.PI / 2);
    d.translate(0, -0.05, 0);
    const k = new THREE.SphereGeometry(0.01, 8, 6);
    k.translate(-0.01, -0.05, 0);
    const h = new THREE.BoxGeometry(0.01, 0.02, 0.02);
    h.translate(0, -0.005, 0);
    return new THREE.Mesh(mergeGeometries([d.toNonIndexed(), k.toNonIndexed(), h.toNonIndexed()], false)!, M.brass);
  })();
  capPiv.add(cap);
  g.add(capPiv);
  // 맺힌 풍경(안쪽 벽 그림판, -x 를 봄). 거꾸로 선 나무와 집
  const img = new Board(500, 380, IMG_W, IMG_H, drawImage, 1);
  img.mesh.rotation.y = -Math.PI / 2;
  img.mesh.position.set(BX1 - 0.002, IMG_Y, hz);
  const imgMat = img.mesh.material as THREE.MeshBasicMaterial;
  g.add(img.mesh);
  // 빛 길 점선: 풍경의 점 → 구멍 → 벽의 점이 한 직선(위에서 온 빛 노랑, 아래에서 온 빛 하늘색)
  const scenePts: P3[] = [
    [TREE[0], 0.26, TREE[1]],
    [TREE[0], 0.015, TREE[1]],
    [HOUSE[0], 0.18, HOUSE[1]],
    [HOUSE[0], 0.015, HOUSE[1]]
  ];
  const wallPts = scenePts.map((p) => new THREE.Vector3(...onWall(p)));
  const H = new THREE.Vector3(BX0, hy, hz);
  const rayPos: number[] = [];
  const rayCol: number[] = [];
  scenePts.forEach((p, i) => {
    const w = wallPts[i]!;
    rayPos.push(...p, H.x, H.y, H.z, H.x, H.y, H.z, w.x, w.y, w.z);
    const q = new THREE.Color(i % 2 ? 0x6cc8ff : 0xffc93a);
    for (let k = 0; k < 4; k++) rayCol.push(q.r, q.g, q.b);
  });
  const rayGeo = new THREE.BufferGeometry();
  rayGeo.setAttribute('position', new THREE.Float32BufferAttribute(rayPos, 3));
  rayGeo.setAttribute('color', new THREE.Float32BufferAttribute(rayCol, 3));
  const rays = new THREE.LineSegments(rayGeo, new THREE.LineDashedMaterial({ vertexColors: true, dashSize: 0.025, gapSize: 0.012, transparent: true, opacity: 0.95, depthTest: true }));
  rays.computeLineDistances();
  rays.visible = false;
  g.add(rays);
  // 빛 알갱이(풍경의 점 → 구멍 → 그 점의 상이 맺히는 자리)
  const NDOT = 12;
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NDOT * 3), 3));
  const dots = new THREE.Points(dotGeo, new THREE.PointsMaterial({ color: 0xfff0a0, size: 0.03, sizeAttenuation: true, transparent: true, opacity: 0.95 }));
  dots.visible = false;
  dots.frustumCulled = false;
  g.add(dots);
  // 상징 소품 다섯
  const props = {} as Record<Oid, THREE.Mesh>;
  {
    const merged = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(list.map((x) => (x.index ? x.toNonIndexed() : x)), false)!;
    const B = (w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const C = (r: number, len: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, 12).rotateX(Math.PI / 2).translate(x, y, z);
    // 어두운 상자(앞에 작은 구멍 판)
    props.box = new THREE.Mesh(merged([B(0.11, 0.08, 0.08, 0, 0.04, 0), C(0.008, 0.004, 0, 0.05, 0.041)]), M.woodDark);
    // 화학 물질을 바른 판(받침에 세운 판)
    props.plate = new THREE.Mesh(merged([B(0.1, 0.075, 0.008, 0, 0.055, 0), B(0.06, 0.016, 0.04, 0, 0.008, 0)]), M.brass);
    // 필름 카메라(몸통 + 둥근 렌즈 + 위 손잡이 둘)
    props.film = new THREE.Mesh(merged([B(0.12, 0.065, 0.04, 0, 0.033, 0), C(0.022, 0.035, 0, 0.033, 0.035), B(0.018, 0.012, 0.018, -0.035, 0.072, 0), B(0.03, 0.016, 0.02, 0.02, 0.073, 0)]), M.iron);
    // 디지털카메라(얇은 몸통 + 작은 렌즈)
    props.digital = new THREE.Mesh(merged([B(0.11, 0.06, 0.025, 0, 0.03, 0), C(0.016, 0.014, 0.025, 0.032, 0.018)]), M.steel);
    // 손전화 꼴(세운 얇은 판 + 뒷면 작은 렌즈)
    props.phone = new THREE.Mesh(merged([B(0.055, 0.11, 0.008, 0, 0.055, 0), C(0.007, 0.006, -0.012, 0.09, -0.006)]), M.black);
  }
  for (const o of ORDER) {
    props[o].position.set(SHELF_X[o], 0.03, SHELF_Z);
    g.add(props[o]);
  }

  // ── 이름표 ──
  const LB = CAMERA.labels;
  part(f, LB.scene, [-1.08, 0.4, -0.2]);
  part(f, LB.box, [cx, BH + 0.09, cz]);
  // 구멍 이름표는 상자 앞면보다 앞에 두어 상자에 박히지 않게 한다
  part(f, LB.hole, [BX0 - 0.14, hy + 0.2, BZ1 + 0.03]);
  part(f, LB.cap, [BX0 - 0.14, hy - 0.11, BZ1 + 0.05]);
  part(f, LB.wall, [BX1 + 0.13, BH - 0.05, BZ1 + 0.02]);
  part(f, LB.image, [BX1 + 0.14, 0.12, BZ1 + 0.02]);
  f.done();

  const marker = new Marker(0.07);
  const tl = new Timeline();

  // ── 상태 ──
  let easy = true;
  let tab = 0;
  let capOpen = false;
  let looked = false;
  let capK = 0;
  let litK = 0;
  const placed: Oid[] = [];
  let demo = false;
  let xc: ExperienceCtx | null = null;
  let ui: {
    res: ReturnType<typeof resultLine>;
    tabs: { set(i: number): void };
    p1: HTMLElement;
    p2: HTMLElement;
    capB: HTMLButtonElement[];
    cards: Map<string, HTMLButtonElement>;
    slots: HTMLElement[];
  } | null = null;

  const views = [frontView(f, 1.75, 1.15, 0.2, -1.5, -0.1), frontView(f, 2.1, 1.45, 0.1, 0.6, 0.6)];
  const paint = (): void => {
    if (!ui) return;
    ui.p1.style.display = tab === 0 ? '' : 'none';
    ui.p2.style.display = tab === 1 ? '' : 'none';
    ui.capB[0]!.classList.toggle('mn-on', capOpen);
    ui.capB[1]!.classList.toggle('mn-on', !capOpen);
    for (const [id, b] of ui.cards) b.classList.toggle('done', placed.includes(id as Oid));
    ui.slots.forEach((d, i) => {
      const o = placed[i];
      d.classList.toggle('on', !!o);
      d.replaceChildren(el('b', '', fill(T.orderSlot, { 번: i + 1 })), document.createTextNode(o ? T.order.find((x) => x.id === o)!.text : ''));
    });
  };
  const resetTab1 = (): void => {
    capOpen = false;
    looked = false;
    marker.hide();
  };
  const resetTab2 = (): void => {
    placed.length = 0;
    marker.hide();
  };
  const resetAll = (): void => {
    tl.cancel();
    demo = false;
    if (tab === 0) resetTab1();
    else resetTab2();
    if (tab === 0) ui?.res.set('', '');
    else ui?.res.set('info', T.orderPick);
    paint();
  };
  const setTab = (i: unknown): void => {
    const n = Number(i) === 1 ? 1 : 0;
    tl.cancel();
    demo = false;
    tab = n;
    ui?.tabs.set(n);
    marker.hide();
    if (n === 1) ui?.res.set('info', T.orderPick);
    else ui?.res.set('', '');
    if (xc) focusFit(xc, views[n]!);
    paint();
  };
  const setCap = (open: unknown): void => {
    const o = open === true || open === 1 || open === 'open' || open === 'true';
    capOpen = o;
    looked = false;
    marker.hide();
    ui?.res.set('info', o ? T.opened : T.closed);
    paint();
  };
  const look = (): void => {
    if (!capOpen) {
      ui?.res.set('bad', T.badClosed);
      marker.at(g, [BX0 - 0.03, hy, hz]);
      return;
    }
    looked = true;
    marker.hide();
    ui?.res.set('ok', T.success);
  };
  const put = (id: string): void => {
    if (!ORDER.includes(id as Oid)) return;
    const o = id as Oid;
    if (placed.includes(o) || placed.length >= 5) return;
    const want = ORDER[placed.length]!;
    if (o !== want) {
      const bad = o === 'digital' && !placed.includes('film') ? T.badDigital : T.badOrder;
      ui?.res.set('bad', bad);
      shake(ui?.cards.get(o));
      marker.at(g, [SHELF_X[o], 0.16, SHELF_Z]);
      return;
    }
    marker.hide();
    placed.push(o);
    if (placed.length === 5) ui?.res.set('ok', T.orderOk);
    else ui?.res.set('info', T.orderPick);
    paint();
  };
  const startDemo = (): void => {
    tl.cancel();
    demo = true;
    if (tab === 0) {
      resetTab1();
      paint();
      const d = T.demo;
      ui?.res.set('info', d[0]!);
      tl.add(0.6, () => {
        setCap(true);
        ui?.res.set('info', d[0]!);
      });
      tl.add(1.4, () => ui?.res.set('info', d[1]!));
      tl.add(1.8, () => {
        setCap(false);
        ui?.res.set('info', d[2]!);
      });
      tl.add(1.8, () => setCap(true));
      tl.add(1.2, () => {
        look();
        demo = false;
      });
    } else {
      resetTab2();
      paint();
      ui?.res.set('info', T.orderPick);
      for (const o of ORDER) tl.add(0.8, () => put(o));
      tl.add(0.2, () => {
        demo = false;
      });
    }
  };

  const exp = new Exp({
    title: CAMERA.title,
    line: CAMERA.line,
    desc: CAMERA.desc,
    view: views[0]!,
    orbit: [1.0, 4.2],
    build: (x: ExperienceCtx, p) => {
      ensureExtraCss();
      xc = x;
      tab = 0;
      const tabs = p.choices(T.tabs, (i) => setTab(i), 0);
      // 첫째 탭: 구멍 열고 닫기
      const p1 = el('div');
      p.body.appendChild(p1);
      // levelRow 는 p.body 에 붙으므로 잠시 p1 으로 옮긴다
      const before = p.body.childElementCount;
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
      });
      while (p.body.childElementCount > before) p1.appendChild(p.body.children[before]!);
      const capB = row(p1, [
        [T.capOpen, () => setCap(true)],
        [T.capClose, () => setCap(false)]
      ]);
      row(p1, [[T.look, look, true]]);
      p1.append(el('p', 'mk-exp-note'));
      (p1.lastChild as HTMLElement).append(noteEl('simple'), ' ', noteEl('size'));
      // 둘째 탭: 카메라 순서 세우기
      const p2 = el('div');
      p.body.appendChild(p2);
      p2.appendChild(el('p', 'mn-sec', T.orderPick));
      const cards = buttons(p2, 'mn-cards', CARD_ORDER.map((id) => ({ id, label: T.order.find((k) => k.id === id)!.text })), put);
      const ol = el('div', 'mn-order');
      const slots = ORDER.map(() => {
        const d = el('div');
        ol.appendChild(d);
        return d;
      });
      p2.appendChild(ol);
      p2.append(el('p', 'mk-exp-note'));
      (p2.lastChild as HTMLElement).append(noteEl(NOTE_SYMBOL));
      const r = resultLine(p.body);
      ui = { res: r, tabs, p1, p2, capB, cards, slots };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetAll]
      ]);
      resetTab1();
      resetTab2();
      paint();
      setHook('__mnB', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[CAMERA.id], B_COLOR),
    exit: () => {
      tl.cancel();
      demo = false;
      resetTab1();
      resetTab2();
      tab = 0;
      ui = null;
      xc = null;
      setHook('__mnB', null);
    }
  });
  const hook = {
    tab: setTab,
    cap: setCap,
    look,
    put,
    demo: startDemo,
    reset: resetAll,
    state: () => ({ station: CAMERA.id, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '', tab, capOpen, looked, lit: +litK.toFixed(2), rays: rays.visible, placed: [...placed], easy, demo })
  };
  c.kit.station({ id: s.id, title: CAMERA.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.5, experience: exp, desc: CAMERA.desc, verb: STATIONS[CAMERA.id].verb });

  const pk: Record<Oid, number> = { box: 0, plate: 0, film: 0, digital: 0, phone: 0 };
  const tmpA = new THREE.Vector3();
  return {
    update(dt, t) {
      tl.update(dt);
      marker.update(t);
      capK += ((capOpen ? 1 : 0) - capK) * (1 - Math.exp(-6 * dt));
      capPiv.rotation.z = -1.7 * smooth(0, 1, capK);
      // 빛이 들어오는 만큼 맺힌 풍경이 밝아진다(마개가 반쯤 넘게 열려야)
      litK += ((capOpen && capK > 0.5 ? 1 : 0) - litK) * (1 - Math.exp(-3 * dt));
      imgMat.color.setScalar(0.05 + 0.95 * litK);
      const showRays = easy && tab === 0 && capOpen && capK > 0.5 && ui !== null;
      rays.visible = showRays;
      dots.visible = showRays;
      if (showRays) {
        const pos = dotGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < NDOT; i++) {
          const ph = (t * 0.35 + i / NDOT) % 1;
          const sp = scenePts[i % scenePts.length]!;
          if (ph < 0.55) tmpA.set(...sp).lerp(H, ph / 0.55);
          else tmpA.copy(H).lerp(wallPts[i % wallPts.length]!, (ph - 0.55) / 0.45);
          pos.setXYZ(i, tmpA.x, tmpA.y, tmpA.z);
        }
        pos.needsUpdate = true;
      }
      for (const o of ORDER) {
        const n = placed.indexOf(o);
        pk[o] += ((n >= 0 ? 1 : 0) - pk[o]) * (1 - Math.exp(-5 * dt));
        const e = smooth(0, 1, pk[o]);
        const tx = n >= 0 ? LINE_X(n) : SHELF_X[o];
        props[o].position.set(SHELF_X[o] + (tx - SHELF_X[o]) * e, 0.03 * (1 - e) + 0.01 * e + Math.sin(e * Math.PI) * 0.12, SHELF_Z + (LINE_Z - SHELF_Z) * e);
      }
      void demo;
    },
    dispose() {
      setHook('__mnB', null);
    }
  };
}

/** 맺힌 풍경: 풍경의 점마다 onWall 로 벽 자리를 셈해 그린다 — 나무와 집이 거꾸로 서고 땅이 위에 온다. 바늘구멍 상이라 조금 흐릿하다 */
function drawImage(g: CanvasRenderingContext2D, w: number, h: number): void {
  // 풍경의 점 → 그림판 화소(그림판의 오른쪽 = +z)
  const at = (x: number, y: number, z: number): [number, number] => {
    const [, wy, wz] = onWall([x, y, z]);
    return [((wz - HOLE[2]) / IMG_W + 0.5) * w, (0.5 - (wy - IMG_Y) / IMG_H) * h];
  };
  const poly = (color: string, pts: P3[]): void => {
    g.fillStyle = color;
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(...at(...p)) : g.moveTo(...at(...p))));
    g.closePath();
    g.fill();
  };
  g.filter = 'blur(3px)';
  g.fillStyle = '#a9cfe6';
  g.fillRect(0, 0, w, h);
  const [hx, hz] = HOUSE;
  const [tx, tz] = TREE;
  // 땅(풍경에서는 아래 → 벽에서는 위)
  poly('#5a9a4e', [[hx, 0.014, -1], [hx, 0.014, 1], [hx, -0.3, 1], [hx, -0.3, -1]]);
  poly('#6a4a2e', [[tx, 0, tz - 0.018], [tx, 0, tz + 0.018], [tx, 0.14, tz + 0.018], [tx, 0.14, tz - 0.018]]);
  const ring: P3[] = [];
  for (let i = 0; i < 28; i++) ring.push([tx, 0.19 + Math.sin((i / 28) * Math.PI * 2) * 0.075, tz + Math.cos((i / 28) * Math.PI * 2) * 0.075]);
  poly('#3f8a45', ring);
  poly('#f2efe8', [[hx, 0, hz - 0.07], [hx, 0, hz + 0.07], [hx, 0.1, hz + 0.07], [hx, 0.1, hz - 0.07]]);
  poly('#d0553a', [[hx, 0.1, hz - 0.078], [hx, 0.1, hz + 0.078], [hx, 0.18, hz]]);
  g.filter = 'none';
}
