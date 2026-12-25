// idea-borrow 「빌려 오기」 — 네모 받침 뒤 줄에 원리를 빌려 온 곳 넷(우엉 열매·새 날개·벌집 짜임·네모 무늬 코드), 앞 줄에 만든 것 넷(자리는 섞여 있어요).
// 체험: 뒤의 것을 고르고 앞의 것을 눌러 이어요. 맞으면 받침 위에 색 띠가 이어지고 만든 것이 움직여요. 다 쓴 페트병 카드는 「다르게 쓰기」라서 이어지지 않아요.
// 「현미경으로 보기」: 가시 끝의 갈고리가 천의 고리에 걸리는 모습(크게 그린 것). 글은 data.ts 의 BORROW(N1-015·026·036·053~055·112·113).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, type ResLine, TagBag, Marker, Board, tagSheet, el, row, resultLine, levelRow, setHook, rigid, frame, frontView, box, cyl, rod, rng, canvasTex, pickOn, Timeline, ease, clamp01, ZONE_COLOR } from '../common';
// 네모 무늬 코드 그림은 읽히지 않는 무늬(상표·실제 주소 없음)
import { BORROW, LABEL, UI } from '../data';
import type { Slot } from '../zone';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { register, cardBtn, flat, settle } from '../b/kit';

const T = BORROW.exp;
const COL = [-0.94, -0.31, 0.31, 0.94];
/** 앞 줄 자리마다 놓인 만든 것(번호는 to 의 번호) */
const FRONT = [2, 0, 3, 1];
const BACK_Z = -0.4;
const FRONT_Z = 0.36;
const BACK_H = 0.24;
const BAND = [0xd9673a, 0x3f9e6e, 0xe2a52c, 0x4a78c8];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, BORROW.title, BORROW.part, 1.8);
  const g = f.g;
  const M = c.M;
  const color = ZONE_COLOR[s.zone];
  const burrM = c.P.get('iv:burr', () => new THREE.MeshStandardMaterial({ color: 0x8a7a3a, roughness: 0.9 }));
  const wingM = c.P.get('iv:wing', () => new THREE.MeshStandardMaterial({ color: 0xece2cc, roughness: 0.9, side: THREE.DoubleSide }));
  const up = new THREE.Vector3(0, 1, 0);

  // ── 뒤 줄 받침 ──
  const base = new THREE.Group();
  COL.forEach((x) => base.add(box(M.woodLight, [0.54, BACK_H, 0.4], [x, BACK_H / 2, BACK_Z])));
  settle(c, g, base);

  const srcs: THREE.Group[] = COL.map((x, i) => {
    const gr = new THREE.Group();
    gr.position.set(x, BACK_H, BACK_Z);
    gr.userData.src = i;
    g.add(gr);
    return gr;
  });

  // 0 우엉 열매(갈고리 가시는 인스턴스)
  {
    const gr = srcs[0]!;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 14), burrM);
    core.position.y = 0.18;
    gr.add(core);
    const n = 70;
    const spines = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0035, 0.006, 0.05, 5), burrM, n);
    const hooks = new THREE.InstancedMesh(new THREE.TorusGeometry(0.012, 0.0035, 4, 10, Math.PI * 1.25), burrM, n);
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.39996;
      const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      o.quaternion.setFromUnitVectors(up, d);
      o.position.copy(d).multiplyScalar(0.12);
      o.position.y += 0.18;
      o.updateMatrix();
      spines.setMatrixAt(i, o.matrix);
      o.position.copy(d).multiplyScalar(0.147);
      o.position.y += 0.18;
      o.translateX(0.012);
      o.updateMatrix();
      hooks.setMatrixAt(i, o.matrix);
    }
    gr.add(spines, hooks, cyl(M.green, 0.012, 0.07, [0, 0.035, 0], 'y', 8));
  }
  // 1 새 날개(깃이 있는 날개 — 뼈대와 깃)
  {
    const gr = srcs[1]!;
    const wing = new THREE.Group();
    const sh = new THREE.Shape();
    sh.moveTo(-0.24, 0.02);
    sh.quadraticCurveTo(-0.05, 0.17, 0.27, 0.11);
    sh.lineTo(0.23, 0.06);
    sh.lineTo(0.2, 0.075);
    sh.quadraticCurveTo(0.17, -0.01, 0.13, 0.02);
    sh.quadraticCurveTo(0.09, -0.08, 0.04, -0.04);
    sh.quadraticCurveTo(-0.01, -0.13, -0.07, -0.08);
    sh.quadraticCurveTo(-0.12, -0.15, -0.18, -0.09);
    sh.quadraticCurveTo(-0.24, -0.08, -0.24, 0.02);
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(sh, 8), wingM);
    wing.add(mesh);
    wing.add(rod([-0.24, 0.02, 0.008], [-0.05, 0.1, 0.008], 0.014, M.woodDark), rod([-0.05, 0.1, 0.008], [0.27, 0.11, 0.008], 0.01, M.woodDark));
    for (const [x, y] of [
      [-0.18, -0.09],
      [-0.07, -0.08],
      [0.04, -0.04],
      [0.13, 0.02]
    ] as const)
      wing.add(rod([x + 0.04, 0.075, 0.006], [x, y, 0.006], 0.004, M.woodDark));
    wing.position.set(0, 0.26, 0);
    flat(gr, wing);
    gr.add(cyl(M.steelDark, 0.012, 0.3, [-0.2, 0.14, -0.012], 'y', 8));
  }
  // 2 벌집 짜임
  {
    const gr = srcs[2]!;
    const cell = new THREE.CylinderGeometry(0.05, 0.05, 0.08, 6, 1, true);
    cell.rotateX(Math.PI / 2);
    const combM = c.P.get('iv:comb', () => new THREE.MeshStandardMaterial({ color: 0xe0a828, roughness: 0.6, side: THREE.DoubleSide }));
    const at: [number, number][] = [];
    for (let row2 = 0; row2 < 4; row2++) for (let k = 0; k < (row2 % 2 ? 4 : 5); k++) at.push([-0.173 + (k + (row2 % 2) * 0.5) * 0.0866, 0.06 + row2 * 0.075]);
    const inst = new THREE.InstancedMesh(cell, combM, at.length);
    const o = new THREE.Object3D();
    at.forEach(([x, y], i) => {
      o.position.set(x, y, 0);
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
    });
    gr.add(inst);
  }
  // 3 네모 무늬 코드(상자에 붙은 무늬 — 읽히지 않는 그림)
  {
    const gr = srcs[3]!;
    const codeTex = canvasTex(256, 256, (q) => {
      q.fillStyle = '#fffaf0';
      q.fillRect(0, 0, 256, 256);
      q.fillStyle = '#221c16';
      const r = rng(77);
      const u = 16;
      for (let i = 1; i < 15; i++) for (let j = 1; j < 15; j++) if (r() > 0.52) q.fillRect(i * u, j * u, u, u);
      for (const [x, y] of [
        [1, 1],
        [10, 1],
        [1, 10]
      ] as const) {
        q.fillStyle = '#fffaf0';
        q.fillRect((x - 1) * u, (y - 1) * u, 7 * u, 7 * u);
        q.fillStyle = '#221c16';
        q.fillRect(x * u, y * u, 5 * u, 5 * u);
        q.fillStyle = '#fffaf0';
        q.fillRect((x + 1) * u, (y + 1) * u, 3 * u, 3 * u);
        q.fillStyle = '#221c16';
        q.fillRect((x + 1.75) * u, (y + 1.75) * u, 1.5 * u, 1.5 * u);
      }
    });
    gr.add(box(M.cork, [0.3, 0.3, 0.14], [0, 0.15, 0]));
    const code = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), new THREE.MeshBasicMaterial({ map: codeTex, color: 0xdddddd, toneMapped: false }));
    code.position.set(0, 0.15, 0.072);
    gr.add(code);
  }

  // ── 앞 줄: 만든 것 ──
  const tgts: THREE.Group[] = [];
  FRONT.forEach((to, col) => {
    const gr = new THREE.Group();
    gr.position.set(COL[col]!, 0, FRONT_Z);
    gr.userData.tgt = to;
    g.add(gr);
    tgts[to] = gr;
  });
  // 0 찍찍이(고리 천 위에 갈고리 천)
  const top0 = new THREE.Group();
  {
    const gr = tgts[0]!;
    gr.add(box(M.cloth, [0.4, 0.03, 0.2], [0, 0.015, 0]));
    const loops = new THREE.InstancedMesh(new THREE.TorusGeometry(0.014, 0.0028, 4, 10, Math.PI), M.white, 60);
    const hooks = new THREE.InstancedMesh(new THREE.TorusGeometry(0.012, 0.0035, 4, 10, Math.PI * 1.3), M.ink, 60);
    const o = new THREE.Object3D();
    for (let i = 0; i < 60; i++) {
      const x = -0.17 + (i % 10) * 0.038;
      const z = -0.075 + Math.floor(i / 10) * 0.03;
      o.position.set(x, 0.03, z);
      o.rotation.set(0, (i * 1.7) % 3, 0);
      o.updateMatrix();
      loops.setMatrixAt(i, o.matrix);
      o.position.set(x, -0.028, z);
      o.rotation.set(Math.PI, (i * 2.3) % 3, 0);
      o.updateMatrix();
      hooks.setMatrixAt(i, o.matrix);
    }
    gr.add(loops);
    top0.add(box(M.steelDark, [0.4, 0.03, 0.2], [0, 0, 0]), hooks);
    top0.position.y = 0.2;
    gr.add(top0);
  }
  // 1 글라이더(날개 둘 + 꼬리, 받침대 위)
  const fly = new THREE.Group();
  {
    const gr = tgts[1]!;
    gr.add(cyl(M.steelDark, 0.01, 0.2, [0, 0.1, 0], 'y', 8), cyl(M.woodDark, 0.09, 0.02, [0, 0.01, 0], 'y', 18));
    const sh = new THREE.Shape();
    sh.moveTo(0.02, 0.1);
    sh.quadraticCurveTo(0.2, 0.14, 0.3, 0.0);
    sh.quadraticCurveTo(0.23, 0.02, 0.2, -0.05);
    sh.quadraticCurveTo(0.15, -0.01, 0.11, -0.07);
    sh.quadraticCurveTo(0.07, -0.03, 0.02, -0.06);
    const geo = new THREE.ShapeGeometry(sh, 8);
    geo.rotateX(-Math.PI / 2);
    // 날개 둘과 꼬리를 한 메시로(그리기 호출 하나). 왼 날개는 거울 꼴이라 면의 도는 방향을 되돌린다
    const right = geo.clone().applyMatrix4(new THREE.Matrix4().makeRotationZ(0.16));
    const left = geo.clone().applyMatrix4(new THREE.Matrix4().makeRotationZ(-0.16).multiply(new THREE.Matrix4().makeScale(-1, 1, 1)));
    const li = left.index!;
    for (let k = 0; k < li.count; k += 3) {
      const b = li.getX(k + 1);
      li.setX(k + 1, li.getX(k + 2));
      li.setX(k + 2, b);
    }
    for (const sx of [-1, 1])
      for (const [x, z] of [
        [0.29, 0],
        [0.2, 0.05],
        [0.11, 0.07]
      ] as const)
        fly.add(rod([0, 0.004, -0.08], [sx * x, x * 0.16 + 0.004, z], 0.0035, M.woodDark));
    const tail = new THREE.CircleGeometry(0.07, 18, 0, Math.PI).rotateZ(Math.PI).rotateX(-Math.PI / 2).translate(0, 0, 0.24);
    const wings = new THREE.Mesh(mergeGeometries([right, left, tail], false)!, wingM);
    fly.add(wings, rod([0, 0, -0.08], [0, 0, 0.26], 0.007, M.woodDark), box(M.woodDark, [0.008, 0.09, 0.07], [0, 0.04, 0.27]));
    fly.position.y = 0.22;
    fly.rotation.x = 0.55; // 앞에서 날개 면이 보이게 기울임
    gr.add(fly);
    rigid([fly], [wings]);
  }
  // 2 충격 흡수 장치(벌집 덩어리 + 달려와 부딪치는 추)
  const pad = new THREE.Group();
  const hammer = box(M.steelDark, [0.11, 0.16, 0.16], [0.17, 0.09, 0]);
  {
    const gr = tgts[2]!;
    gr.add(box(M.woodDark, [0.52, 0.012, 0.22], [0, 0.006, 0]), box(M.steelDark, [0.04, 0.2, 0.2], [-0.23, 0.11, 0]));
    // 벌집 덩어리: 육각 구멍이 앞을 보게(가로 0~0.2), 부딪치면 가로로 눌림
    const cell = new THREE.CylinderGeometry(0.03, 0.03, 0.12, 6, 1, true);
    cell.rotateX(Math.PI / 2);
    const combM = c.P.get('iv:comb', () => new THREE.MeshStandardMaterial({ color: 0xe0a828, roughness: 0.6, side: THREE.DoubleSide }));
    const at: [number, number][] = [];
    for (let row2 = 0; row2 < 4; row2++) for (let n = 0; n < (row2 % 2 ? 3 : 4); n++) at.push([0.026 + (n + (row2 % 2) * 0.5) * 0.052, 0.042 + row2 * 0.045]);
    const inst = new THREE.InstancedMesh(cell, combM, at.length);
    const o = new THREE.Object3D();
    at.forEach(([x, y], k) => {
      o.position.set(x, y, 0);
      o.updateMatrix();
      inst.setMatrixAt(k, o.matrix);
    });
    pad.add(inst);
    pad.position.x = -0.21;
    gr.add(pad, hammer);
  }
  // 3 제품 정보를 알려 주는 것(휴대 전화 화면)
  let got3 = false;
  const screen = new Board(
    256,
    420,
    0.19,
    0.31,
    (q, w, h) => {
      q.fillStyle = got3 ? '#f4f9ff' : '#2b323a';
      roundRect(q, 0, 0, w, h, 24);
      q.fill();
      if (!got3) return;
      q.fillStyle = '#4a78c8';
      q.fillRect(0, 0, w, 90);
      q.fillStyle = '#fffaf0';
      q.font = `900 40px ${FONT}`;
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.fillText(BORROW.tags.screen, w / 2, 48);
      q.fillStyle = '#c9d3df';
      for (let i = 0; i < 6; i++) q.fillRect(30, 130 + i * 44, i % 2 ? 140 : 196, 18);
    },
    0.85
  );
  {
    const gr = tgts[3]!;
    const phone = new THREE.Group();
    phone.add(box(M.ink, [0.22, 0.36, 0.03], [0, 0, 0]));
    screen.mesh.position.z = 0.017;
    phone.add(screen.mesh);
    phone.position.set(0, 0.2, 0);
    phone.rotation.x = -0.18;
    flat(gr, phone);
    gr.add(box(M.woodDark, [0.2, 0.04, 0.12], [0, 0.02, 0]));
  }
  // 움직이지 않는 부품은 한 묶음으로 모아 합친다(그리기 호출 줄이기). 움직이는 것: 갈고리 천(top0)·글라이더(fly)·벌집 덩어리(pad)·추
  const fixed = new THREE.Group();
  g.add(fixed);
  for (const gr of [...srcs, ...tgts]) {
    gr.updateMatrix();
    for (const o of [...gr.children]) {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (o as THREE.InstancedMesh).isInstancedMesh || o === hammer) continue;
      o.updateMatrix();
      o.applyMatrix4(gr.matrix);
      fixed.add(o);
    }
  }
  settle(c, g, fixed);
  const tgtHits = tgts.map((gr) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.3), new THREE.MeshBasicMaterial({ visible: false }));
    h.position.y = 0.2;
    gr.add(h);
    return gr;
  });
  const srcHits = srcs.map((gr) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.4, 0.34), new THREE.MeshBasicMaterial({ visible: false }));
    h.position.y = 0.2;
    gr.add(h);
    return gr;
  });

  // ── 이어 주는 띠(받침 윗면) ──
  const bands = T.to.map((_, i) => {
    const a = new THREE.Vector3(COL[i]!, 0.006, BACK_Z + 0.21);
    const b = new THREE.Vector3(COL[FRONT.indexOf(i)]!, 0.006, FRONT_Z - 0.14);
    const d = b.clone().sub(a);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.008 + i * 0.0015, d.length()), new THREE.MeshBasicMaterial({ color: BAND[i]! }));
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.rotation.y = Math.atan2(d.x, d.z);
    m.visible = false;
    g.add(m);
    return m;
  });

  const selBar = box(M.glow, [0.54, 0.02, 0.025], [0, BACK_H + 0.012, BACK_Z + 0.2]);
  selBar.visible = false;
  g.add(selBar);

  // ── 크게 본 모습(현미경) ──
  const scope = new THREE.Group();
  scope.position.set(-0.55, 1.22, -0.3);
  scope.scale.setScalar(0.92);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.43, 40), c.P.get('iv:scopeBg', () => new THREE.MeshBasicMaterial({ color: 0x25313b })));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.022, 10, 48), M.brass);
  scope.add(disc, ring, rod([0.2, -0.38, 0], [0.34, -0.58, -0.02], 0.022, M.steelDark));
  const fabric = new THREE.Group();
  fabric.add(box(M.cloth, [0.52, 0.07, 0.08], [0, -0.22, 0.05]));
  const loopG = new THREE.TorusGeometry(0.06, 0.011, 8, 22, Math.PI);
  const loopMs = [-0.17, -0.02, 0.15].map((x) => {
    const m = new THREE.Mesh(loopG, M.white);
    m.position.set(x, -0.19, 0.06);
    fabric.add(m);
    return m;
  });
  scope.add(fabric);
  const spine = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.34, 0), new THREE.Vector3(0, 0.14, 0), new THREE.Vector3(0.004, 0.0, 0), new THREE.Vector3(0.04, -0.045, 0), new THREE.Vector3(0.085, -0.02, 0), new THREE.Vector3(0.08, 0.03, 0)]);
  spine.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.017, 8, false), c.P.get('iv:burrBright', () => new THREE.MeshStandardMaterial({ color: 0xc2ab4e, roughness: 0.6 }))));
  spine.position.set(-0.08, 0.02, 0.07);
  scope.add(spine);
  scope.add(
    tagSheet(
      [
        { text: BORROW.tags.spine, pos: [-0.2, 0.22, 0.1], color },
        { text: BORROW.tags.hook, pos: [0.19, 0.04, 0.12], color },
        { text: BORROW.tags.loop, pos: [0.22, -0.055, 0.13], color },
        { text: BORROW.tags.cloth, pos: [0, -0.3, 0.13], color }
      ],
      0.045
    )
  );
  scope.visible = false;
  g.add(scope);

  const small = new TagBag(0.055);
  small.add(BORROW.tags.burr, [COL[0]!, BACK_H + 0.43, BACK_Z], { color });
  small.add(BORROW.tags.bird, [COL[1]!, BACK_H + 0.46, BACK_Z], { color });
  small.add(T.from[2]!, [COL[2]!, BACK_H + 0.43, BACK_Z], { color });
  small.add(LABEL.book, [COL[3]!, BACK_H + 0.39, BACK_Z], { color });
  FRONT.forEach((to, col) => small.add(to === 1 ? BORROW.tags.glider : T.to[to]!, [COL[col]!, 0.045, FRONT_Z + (to === 1 ? 0.33 : 0.24)], { color }));
  small.flush(g, 'iv:borrow:tags');

  // ── 상태·체험 ──
  const marker = new Marker(0.13);
  const tl = new Timeline();
  const done = T.from.map(() => false);
  const since = T.from.map(() => 0);
  let sel = -1;
  let easy = true;
  let scoping = false;
  let demo = false;
  let fast = 1;
  let clock = 0;
  const PET = 4;
  let ui: { res: ResLine; from: HTMLElement; to: HTMLElement; scope: HTMLButtonElement; level: { set(i: number): void } } | null = null;
  let stopPick: (() => void) | null = null;

  const paint = (): void => {
    bands.forEach((b, i) => (b.visible = done[i]!));
    scope.visible = scoping;
    if (!ui) return;
    ui.from.replaceChildren();
    [...T.from, T.petToBorrow.card].forEach((t, i) => {
      cardBtn(ui!.from, t, done[i] ? 'done' : sel === i ? 'sel' : '', () => pick(i), easy && i < PET ? T.clue[i]! : '');
    });
    ui.to.replaceChildren();
    FRONT.forEach((to) => cardBtn(ui!.to, T.to[to]!, done[to] ? 'good' : '', () => link(sel, to)));
    ui.scope.classList.toggle('iv-on', scoping);
  };
  const pick = (i: number): void => {
    if (done[i]) return;
    sel = sel === i ? -1 : i;
    marker.hide();
    ui?.res.set('', '');
    paint();
  };
  const link = (from: number, to: number): void => {
    if (from < 0 || (done[to] && from !== PET)) return;
    const at: [number, number, number] = [COL[FRONT.indexOf(to)]!, 0.18, FRONT_Z + 0.18];
    if (from === PET) {
      marker.at(g, at);
      ui?.res.set('bad', T.petToBorrow.what, T.petToBorrow.why);
      return;
    }
    if (from !== to) {
      marker.at(g, at);
      ui?.res.set('bad', T.wrongPair.what, T.wrongPair.why);
      return;
    }
    done[from] = true;
    since[from] = 0;
    sel = -1;
    marker.hide();
    if (from === 3) {
      got3 = true;
      screen.redraw();
    }
    if (done.every(Boolean)) ui?.res.set('ok', T.ok);
    else ui?.res.set('info', `${T.from[from]} → ${T.to[to]}`);
    paint();
  };
  const toggleScope = (on = !scoping): void => {
    scoping = on;
    paint();
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    done.fill(false);
    since.fill(0);
    sel = -1;
    scoping = false;
    got3 = false;
    screen.redraw();
    marker.hide();
    ui?.res.set('', '');
    paint();
  };
  const runDemo = (): void => {
    reset();
    demo = true;
    toggleScope(true);
    ui?.res.set('info', T.demo);
    T.from.forEach((_, i) => {
      tl.add(i === 0 ? 3.2 : 1.1, () => pick(i));
      tl.add(0.8, () => link(i, i));
    });
    tl.add(0.5, () => (demo = false));
  };
  const level = (i: number): void => {
    easy = i === 0;
    ui?.level.set(i);
    paint();
  };
  const hook = {
    state: () => ({ easy, sel, done: [...done], scoping, demo, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '', marker: marker.mesh.visible }),
    pick,
    link,
    scope: () => toggleScope(),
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
    title: BORROW.title,
    line: BORROW.line,
    desc: BORROW.desc,
    view: frontView(f, 2.55, 1.85, 0.45),
    build: (_x, p) => {
      const lv = levelRow(p, T.easy, T.normal, (e) => level(e ? 0 : 1));
      const res = resultLine(p.body);
      const from = el('div', 'iv-cards');
      p.body.appendChild(from);
      p.body.appendChild(el('div', 'iv-sec', '↓'));
      const to = el('div', 'iv-pick');
      p.body.appendChild(to);
      const [scopeBtn] = row(p.body, [[T.scope, () => toggleScope()]]);
      row(p.body, [
        [UI.demo, runDemo],
        [UI.reset, reset]
      ]);
      ui = { res, from, to, scope: scopeBtn!, level: lv };
      easy = true;
      reset();
      stopPick = pickOn(c, [...srcHits, ...tgtHits], (hit) => {
        let o: THREE.Object3D | null = hit.object;
        while (o && o.userData.src === undefined && o.userData.tgt === undefined) o = o.parent;
        if (!o) return;
        if (o.userData.src !== undefined) pick(o.userData.src as number);
        else link(sel, o.userData.tgt as number);
      });
      setHook('__ideaBorrow', hook);
    },
    update: (dt0, t) => {
      tl.update(dt0 * fast);
      marker.update(t);
    },
    exit: () => {
      stopPick?.();
      stopPick = null;
      ui = null;
      easy = true;
      reset();
      setHook('__ideaBorrow', null);
    }
  });

  return {
    update(dt0) {
      const dt = dt0 * fast;
      clock += dt;
      done.forEach((d, i) => d && (since[i]! += dt));
      // 고른 것 앞에 빛 띠
      selBar.visible = sel >= 0 && sel < PET;
      if (selBar.visible) selBar.position.x = COL[sel]!;
      // 찍찍이: 붙었다 떨어졌다
      const k0 = done[0] ? clamp01(Math.sin(since[0]! * 1.6) * 1.6 + 0.4) : 1;
      top0.position.y = ease(top0.position.y, done[0] ? 0.064 + k0 * 0.12 : 0.2, dt, 6);
      top0.rotation.z = done[0] ? k0 * 0.25 : 0;
      // 글라이더: 떠서 흔들림
      fly.position.y = ease(fly.position.y, done[1] ? 0.36 + Math.sin(since[1]! * 1.8) * 0.04 : 0.22, dt, 4);
      fly.rotation.z = done[1] ? Math.sin(since[1]! * 1.3) * 0.09 : 0;
      // 충격 흡수: 추가 부딪치면 벌집이 눌림
      const u = done[2] ? (since[2]! % 2.4) / 2.4 : 0;
      const push = u < 0.4 ? u / 0.4 : u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4;
      hammer.position.x = 0.18 - push * 0.26;
      // 벌집 덩어리는 벽(x −0.21)에 붙은 채 추의 앞면까지 눌림
      pad.scale.x = Math.min(1, (hammer.position.x - 0.055 + 0.21) / 0.2);
      // 크게 본 갈고리: 내려가 고리에 걸고 당김
      if (scope.visible) {
        const v = (clock % 3.6) / 3.6;
        const down = v < 0.35 ? v / 0.35 : 1;
        const pull = v < 0.5 ? 0 : Math.min(1, (v - 0.5) / 0.3);
        spine.position.y = 0.04 - down * 0.17 + pull * 0.07;
        spine.position.x = -0.1 + (v < 0.35 ? -0.05 : v < 0.5 ? -0.05 + ((v - 0.35) / 0.15) * 0.05 : 0);
        loopMs[0]!.scale.y = 1 + pull * 0.75;
      }
    },
    dispose() {
      exp.exit();
      setHook('__ideaBorrow', null);
    }
  };
}
