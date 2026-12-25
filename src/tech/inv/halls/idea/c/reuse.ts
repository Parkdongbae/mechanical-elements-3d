// idea-reuse 「다르게 쓰기와 뒤집기」 — 네모 받침 위 두 체험(탭). 단순하게 그린 모형이에요.
// ㄱ 쓸 곳 찾기: 공기 방울판을 벽 → 온실 → 물건에 써 봐요. 벽지로는 팔리지 않았고 덮개로도 잘되지 않았지만, 물건을 감싸는 포장재로는 널리 퍼졌어요.
// ㄴ 라벨 뒤집기: 병 라벨을 안쪽에 붙이면 뒤집기, 아예 없애고 병에 바로 인쇄하면 빼기. 옆의 작은 판은 병을 위에서 자른 모습이에요.
// 글은 data.ts 의 REUSE(N1-039·040·058~061).

import * as THREE from 'three';
import { type Ctx, type Part, type ResLine, TagBag, Marker, Board, el, row, btn, resultLine, levelRow, setHook, rigid, frame, frontView, box, cyl, rod, canvasTex, pickOn, Timeline, ease, clamp01, smooth, ZONE_COLOR } from '../common';
import { REUSE, UI } from '../data';
import type { Slot } from '../zone';
import { roundRect } from '../../../../../musk/kit/text';
import { register, cardBtn } from '../b/kit';

const T = REUSE.exp;
/** 공기 방울판이 놓이는 모양: 0 처음(앞) · 1 벽 · 2 온실 지붕 · 3 물건 감싸기 */
type Shape = (u: number, v: number, out: THREE.Vector3) => void;
const SW = 0.66;
const SH = 0.3;
const WALL = { x: -0.88, z: -0.22 };
const HOUSE = { x: 0, z: -0.18 };
const WRAP = { x: 0.86, z: -0.08 };
const SHAPES: Shape[] = [
  (u, v, o) => o.set((u - 0.5) * SW, 0.012, 0.5 - (v - 0.5) * SH),
  (u, v, o) => o.set(WALL.x + (u - 0.5) * 0.56, 0.1 + v * 0.42, WALL.z + 0.03),
  (u, v, o) => {
    const z = (0.5 - v) * 0.42;
    o.set(HOUSE.x + (u - 0.5) * 0.6, 0.485 - (Math.abs(z) / 0.21) * 0.2, HOUSE.z + z);
  },
  (u, v, o) => {
    const a = (u - 0.5) * Math.PI * 1.96;
    o.set(WRAP.x + Math.sin(a) * 0.125, 0.015 + v * 0.3, WRAP.z + Math.cos(a) * 0.125);
  }
];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, REUSE.title, REUSE.part, 1.45);
  const g = f.g;
  const M = c.M;
  const color = ZONE_COLOR[s.zone];
  const use = new THREE.Group();
  const flip = new THREE.Group();
  g.add(use, flip);

  // ═══ ㄱ 세 곳 ═══
  const props = new THREE.Group();
  const paper = c.P.get('iv:wallPaper', () => new THREE.MeshStandardMaterial({ color: 0xd8c7a8, roughness: 0.9 }));
  props.add(box(paper, [0.66, 0.62, 0.04], [WALL.x, 0.31, WALL.z]), box(M.woodDark, [0.68, 0.05, 0.07], [WALL.x, 0.025, WALL.z + 0.01]), box(M.woodDark, [0.68, 0.03, 0.05], [WALL.x, 0.63, WALL.z]));
  // 온실: 나무 살 + 유리
  const hx = 0.3;
  const hz = 0.18;
  for (const x of [-hx, hx])
    for (const z of [-hz, hz]) props.add(box(M.woodLight, [0.022, 0.27, 0.022], [HOUSE.x + x, 0.135, HOUSE.z + z]));
  for (const z of [-hz, hz]) props.add(box(M.woodLight, [0.62, 0.022, 0.022], [HOUSE.x, 0.27, HOUSE.z + z]));
  for (const x of [-hx, hx]) {
    for (const z of [-hz, hz]) props.add(rod([HOUSE.x + x, 0.27, HOUSE.z + z], [HOUSE.x + x, 0.46, HOUSE.z], 0.012, M.woodLight, 6));
    props.add(box(M.woodLight, [0.022, 0.022, 0.36], [HOUSE.x + x, 0.27, HOUSE.z]));
  }
  props.add(box(M.woodLight, [0.62, 0.022, 0.022], [HOUSE.x, 0.46, HOUSE.z]), box(M.woodDark, [0.6, 0.03, 0.34], [HOUSE.x, 0.015, HOUSE.z]));
  for (let i = 0; i < 5; i++) {
    const x = HOUSE.x - 0.22 + i * 0.11;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 7), M.green);
    leaf.position.set(x, 0.1, HOUSE.z);
    props.add(leaf, cyl(M.orange, 0.028, 0.045, [x, 0.052, HOUSE.z], 'y', 10));
  }
  // 깨지기 쉬운 물건(그릇 항아리)
  const vase = new THREE.Mesh(
    new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.06, 0), new THREE.Vector2(0.095, 0.08), new THREE.Vector2(0.1, 0.16), new THREE.Vector2(0.05, 0.26), new THREE.Vector2(0.045, 0.3), new THREE.Vector2(0.065, 0.34)], 24),
    M.blue
  );
  vase.position.set(WRAP.x, 0.002, WRAP.z);
  props.add(vase);
  // 처음 자리 받침 천(투명한 판이 잘 보이게)
  props.add(box(M.woodDark, [0.76, 0.008, 0.38], [0, 0.004, 0.5]));
  use.add(props);
  rigid([props]);
  const glassWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.23, 0.36), M.glass);
  glassWall.position.set(HOUSE.x, 0.15, HOUSE.z);
  use.add(glassWall);

  // 공기 방울판(면 + 방울 인스턴스)
  const sheetM = c.P.get('iv:bubbleSheet', () => new THREE.MeshStandardMaterial({ color: 0xbfe3f4, roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }));
  const bubbleM = c.P.get('iv:bubble', () => new THREE.MeshStandardMaterial({ color: 0xe8f7ff, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85, emissive: 0x1a3440 }));
  const NU = 28;
  const NV = 10;
  const sheetGeo = new THREE.PlaneGeometry(1, 1, NU, NV);
  const sheet = new THREE.Mesh(sheetGeo, sheetM);
  sheet.frustumCulled = false;
  const uvA = sheetGeo.attributes.uv as THREE.BufferAttribute;
  const BU = 15;
  const BV = 7;
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.019, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), bubbleM, BU * BV);
  bubbles.frustumCulled = false;
  use.add(sheet, bubbles);

  let from = 0;
  let to = 0;
  let move = 1;
  const pa = new THREE.Vector3();
  const pb = new THREE.Vector3();
  const at = (u: number, v: number, out: THREE.Vector3): void => {
    const k = move * move * (3 - 2 * move);
    SHAPES[from]!(u, v, pa);
    SHAPES[to]!(u, v, pb);
    out.lerpVectors(pa, pb, k);
    out.y += Math.sin(k * Math.PI) * 0.3;
  };
  const du = new THREE.Vector3();
  const dv = new THREE.Vector3();
  const nn = new THREE.Vector3();
  const p0 = new THREE.Vector3();
  const obj = new THREE.Object3D();
  const Y = new THREE.Vector3(0, 1, 0);
  const layout = (): void => {
    const pos = sheetGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      at(uvA.getX(i), uvA.getY(i), p0);
      pos.setXYZ(i, p0.x, p0.y, p0.z);
    }
    pos.needsUpdate = true;
    sheetGeo.computeVertexNormals();
    for (let j = 0; j < BV; j++)
      for (let i = 0; i < BU; i++) {
        const u = (i + 0.5) / BU;
        const v = (j + 0.5) / BV;
        at(u, v, p0);
        at(u + 0.01, v, du);
        du.sub(p0);
        at(u, v + 0.01, dv);
        dv.sub(p0);
        nn.crossVectors(du, dv).normalize();
        obj.position.copy(p0).addScaledVector(nn, 0.002);
        obj.quaternion.setFromUnitVectors(Y, nn);
        obj.updateMatrix();
        bubbles.setMatrixAt(j * BU + i, obj.matrix);
      }
    bubbles.instanceMatrix.needsUpdate = true;
  };
  layout();

  const useTags = new TagBag(0.06);
  useTags.add(REUSE.tags.sheet, [0, 0.05, 0.74], { color });
  useTags.add(REUSE.tags.wall, [WALL.x, 0.74, WALL.z], { color });
  useTags.add(REUSE.tags.house, [HOUSE.x, 0.6, HOUSE.z], { color });
  useTags.add(REUSE.tags.wrap, [WRAP.x, 0.46, WRAP.z], { color });
  useTags.flush(use, 'iv:reuse:tagsA');
  const placeHits = [
    [WALL.x, WALL.z],
    [HOUSE.x, HOUSE.z],
    [WRAP.x, WRAP.z]
  ].map(([x, z], i) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.55, 0.34), new THREE.MeshBasicMaterial({ visible: false }));
    h.position.set(x!, 0.28, z!);
    h.userData.place = i;
    use.add(h);
    return h;
  });

  // ═══ ㄴ 병 라벨 ═══
  const BR = 0.17;
  const bottle = new THREE.Group();
  bottle.position.set(-0.22, 0, 0.05);
  flip.add(bottle);
  const glassB = c.P.get('iv:pet', () => new THREE.MeshStandardMaterial({ color: 0x9fd2ee, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
  const body = new THREE.Mesh(
    new THREE.LatheGeometry([new THREE.Vector2(0, 0.012), new THREE.Vector2(BR - 0.02, 0.012), new THREE.Vector2(BR, 0.04), new THREE.Vector2(BR, 0.48), new THREE.Vector2(0.055, 0.6), new THREE.Vector2(0.055, 0.66)], 40),
    glassB
  );
  body.renderOrder = 2;
  const cap = cyl(M.blue, 0.062, 0.045, [0, 0.68, 0], 'y', 24);
  bottle.add(body, cap);
  /** 상표·글자 없는 라벨 무늬 */
  const art = (bg: string | null) => (q: CanvasRenderingContext2D): void => {
    if (bg) {
      q.fillStyle = bg;
      q.fillRect(0, 0, 256, 128);
    }
    q.fillStyle = '#c8483a';
    q.fillRect(0, 12, 256, 14);
    q.fillRect(0, 102, 256, 14);
    q.beginPath();
    q.arc(128, 64, 26, 0, Math.PI * 2);
    q.fill();
    q.fillStyle = '#2f7f55';
    for (const x of [54, 202]) roundRect(q, x - 24, 50, 48, 28, 10);
    q.fill();
  };
  const labelTex = canvasTex(256, 128, art('#fff3d6'));
  const printTex = canvasTex(256, 128, art(null));
  const band = (r: number): THREE.CylinderGeometry => new THREE.CylinderGeometry(r, r, 0.2, 32, 1, true, -1.15, 2.3);
  const label = new THREE.Mesh(band(BR + 0.006), new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.75, side: THREE.DoubleSide }));
  label.position.y = 0.27;
  const printed = new THREE.Mesh(band(BR + 0.002), new THREE.MeshBasicMaterial({ map: printTex, transparent: true, depthWrite: false, color: 0xdddddd }));
  printed.position.y = 0.27;
  printed.renderOrder = 3;
  printed.visible = false;
  bottle.add(label, printed);
  // 위에서 자른 모습(벽 동그라미와 라벨 호)
  let flipMode: '' | 'inside' | 'remove' = '';
  const cut = new Board(
    384,
    384,
    0.56,
    0.56,
    (q) => {
      q.fillStyle = '#fbf5e8';
      roundRect(q, 0, 0, 384, 384, 28);
      q.fill();
      q.lineCap = 'round';
      q.strokeStyle = '#3f8fc4';
      q.lineWidth = 20;
      q.beginPath();
      q.arc(192, 176, 110, 0, Math.PI * 2);
      q.stroke();
      // 앞(보는 쪽)이 아래
      const a0 = Math.PI / 2 - 1.15;
      const a1 = Math.PI / 2 + 1.15;
      if (flipMode === 'remove') {
        q.strokeStyle = '#c8483a';
        q.lineWidth = 7;
        q.setLineDash([8, 14]);
        q.beginPath();
        q.arc(192, 176, 110, a0, a1);
        q.stroke();
        q.setLineDash([]);
      } else {
        q.strokeStyle = '#d9673a';
        q.lineWidth = 18;
        q.beginPath();
        q.arc(192, 176, flipMode === 'inside' ? 86 : 134, a0, a1);
        q.stroke();
      }
      q.fillStyle = '#2a241e';
      q.beginPath();
      q.moveTo(192, 370);
      q.lineTo(172, 338);
      q.lineTo(212, 338);
      q.fill();
    },
    0.9
  );
  cut.mesh.position.set(0.44, 0.38, 0);
  flip.add(cut.mesh);
  flip.add(box(M.woodDark, [0.045, 0.12, 0.045], [0.44, 0.055, -0.02]));
  const flipTags = new TagBag(0.06);
  flipTags.add(REUSE.tags.bottle, [-0.22, 0.79, 0.05], { color });
  flipTags.add(REUSE.tags.label, [-0.6, 0.4, 0.2], { color });
  flipTags.flush(flip, 'iv:reuse:tagsB');

  // ═══ 상태·체험 ═══
  const marker = new Marker(0.1);
  const tl = new Timeline();
  let tab = 0;
  let easy = true;
  let pending = -1;
  const tried = [false, false, false];
  let inK = 0;
  let demo = false;
  let fast = 1;
  let clock = 0;
  let ui: { res: ResLine; host: HTMLElement; levelHost: HTMLElement; tabs: { set(i: number): void }; level: { set(i: number): void } } | null = null;
  let stopPick: (() => void) | null = null;

  const paint = (): void => {
    use.visible = tab === 0;
    flip.visible = tab === 1;
    cut.redraw();
    if (!ui) return;
    ui.levelHost.style.display = tab === 0 ? '' : 'none';
    const h = ui.host;
    h.replaceChildren();
    if (tab === 0) {
      const list = el('div', 'iv-cards');
      h.appendChild(list);
      T.use.places.forEach((pl, i) => cardBtn(list, pl.k, tried[i] ? (i === 2 ? 'good' : 'bad') : '', () => place(i), tried[i] ? pl.r : easy ? pl.hint : ''));
      btn(h, T.use.giveUp, giveUp);
      return;
    }
    const r = el('div', 'iv-cards');
    h.appendChild(r);
    cardBtn(r, T.rev.inside, flipMode === 'inside' ? 'good' : '', () => flipTo('inside'));
    cardBtn(r, T.rev.remove, flipMode === 'remove' ? 'bad' : '', () => flipTo('remove'));
  };
  const place = (i: number): void => {
    if (pending >= 0) return;
    from = to;
    to = i + 1;
    move = from === to ? 1 : 0;
    pending = i;
    marker.hide();
    ui?.res.set('info', T.use.places[i]!.k);
  };
  const arrive = (i: number): void => {
    pending = -1;
    tried[i] = true;
    const pl = T.use.places[i]!;
    if (i === 2) ui?.res.set('ok', `${pl.r} ${T.use.ok}`);
    else {
      ui?.res.set('bad', pl.r);
      marker.at(use, [i === 0 ? WALL.x : HOUSE.x, 0.32, 0.12]);
    }
    paint();
  };
  const giveUp = (): void => {
    ui?.res.set('bad', T.use.giveUpBad.what, T.use.giveUpBad.why);
  };
  const flipTo = (m: 'inside' | 'remove'): void => {
    flipMode = m;
    marker.hide();
    if (m === 'inside') ui?.res.set('ok', T.rev.ok);
    else {
      ui?.res.set('bad', T.rev.removeBad.what, T.rev.removeBad.why);
      marker.at(flip, [-0.22, 0.27, 0.27]);
    }
    paint();
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    pending = -1;
    from = 0;
    to = 0;
    move = 1;
    tried.fill(false);
    flipMode = '';
    layout();
    marker.hide();
    ui?.res.set('', '');
    paint();
  };
  const setTab = (i: number): void => {
    reset();
    tab = i;
    ui?.tabs.set(i);
    paint();
  };
  const runDemo = (): void => {
    reset();
    demo = true;
    if (tab === 0) {
      ui?.res.set('info', T.demo);
      [0, 1, 2].forEach((i) => tl.add(i === 0 ? 1 : 2.2, () => place(i)));
    } else {
      tl.add(0.6, () => flipTo('remove'));
      tl.add(2.4, () => flipTo('inside'));
    }
    tl.add(1.5, () => (demo = false));
  };
  const level = (i: number): void => {
    easy = i === 0;
    ui?.level.set(i);
    paint();
  };
  const hook = {
    state: () => ({ tab, easy, to, move: +move.toFixed(2), tried: [...tried], flipMode, inK: +inK.toFixed(2), demo, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '', marker: marker.mesh.visible }),
    tab: setTab,
    place,
    giveUp,
    flip: flipTo,
    level,
    demo: runDemo,
    reset,
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    }
  };

  const exp = register(c, s, f, {
    title: REUSE.title,
    line: REUSE.line,
    desc: REUSE.desc,
    view: frontView(f, 2.1, 1.4, 0.3),
    build: (_x, p) => {
      const tabs = p.choices(T.tabs, (i) => setTab(i));
      const levelHost = el('div');
      p.body.appendChild(levelHost);
      const before = p.body.children.length;
      const lv = levelRow(p, T.use.easy, T.use.normal, (e) => level(e ? 0 : 1));
      levelHost.append(...Array.from(p.body.children).slice(before));
      const res = resultLine(p.body);
      const host = el('div');
      p.body.appendChild(host);
      row(p.body, [
        [UI.demo, runDemo],
        [UI.reset, reset]
      ]);
      ui = { res, host, levelHost, tabs, level: lv };
      tab = 0;
      easy = true;
      reset();
      stopPick = pickOn(c, placeHits, (hit) => {
        if (tab === 0) place(hit.object.userData.place as number);
      });
      setHook('__ideaReuse', hook);
    },
    update: (dt0, t) => {
      tl.update(dt0 * fast);
      marker.update(t);
    },
    exit: () => {
      stopPick?.();
      stopPick = null;
      ui = null;
      tab = 0;
      easy = true;
      reset();
      setHook('__ideaReuse', null);
    }
  });
  paint();

  return {
    update(dt0) {
      const dt = dt0 * fast;
      clock += dt;
      if (move < 1) {
        move = clamp01(move + dt / 1.2);
        layout();
      }
      if (move >= 1 && pending >= 0) arrive(pending);
      // 라벨: 안쪽이면 벽 안으로, 없애면 떼어져 옆으로
      inK = ease(inK, flipMode === 'inside' ? 1 : 0, dt, 3);
      const k = smooth(0, 1, inK);
      const sc = 1 - k * 0.17;
      label.scale.set(sc, 1, sc);
      label.renderOrder = k > 0.5 ? 1 : 0;
      label.position.x = ease(label.position.x, flipMode === 'remove' ? -0.3 : 0, dt, 3);
      label.position.y = ease(label.position.y, flipMode === 'remove' ? 0.11 : 0.27, dt, 3);
      printed.visible = flipMode === 'remove' && label.position.x < -0.1;
      bottle.rotation.y = flip.visible ? Math.sin(clock * 0.7) * 0.45 : 0;
    },
    dispose() {
      exp.exit();
      setHook('__ideaReuse', null);
    }
  };
}
