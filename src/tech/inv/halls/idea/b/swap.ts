// idea-swap 「바꾸기와 고치기」 — 네모 받침 위 두 가지 체험(탭). 단순하게 그린 모형이고 크기는 실제와 달라요.
// ㄱ 종이 빨대 만들기: 막대에 종이 띠를 비스듬히 감기 → 풀로 붙이기 → 녹인 파라핀에 담그기 → 물에 담가 보기. 파라핀을 건너뛰면 눅눅해져 처져요.
// ㄴ 바꾸기일까 고치기일까: 카드(작은 모형 일곱)를 두 쟁반에 나눠 놓아요. 늘인 자동차는 쟁반에서 길어져요.
// 글은 data.ts 의 SWAP(N1-024·027·049~052·056·057·034·037·043).

import * as THREE from 'three';
import { type Ctx, type Part, type ResLine, TagBag, Marker, Board, tag, el,row, btn, resultLine, levelRow, setHook, rigid, frame, frontView, box, cyl, pickOn, Timeline, ease, clamp01, lerp, smooth, ZONE_COLOR } from '../common';
import { SWAP, LABEL, UI } from '../data';
import type { Slot } from '../zone';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { register, cardBtn, fit, settle } from './kit';

const T = SWAP.exp;
type Bin = 'sub' | 'mod';
/** 빨대 길이·반지름·감은 바퀴 수 */
const L = 0.72;
const SR = 0.036;
const TURNS = 9;
const SEG = 360;
/** 자리(모형 좌표) */
const ROD = new THREE.Vector3(-0.1, 0.36, -0.12);
const WAX = new THREE.Vector3(-0.62, 0.075, 0.42);
const WATER = new THREE.Vector3(0.6, 0.075, 0.42);

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, SWAP.title, SWAP.part, 1.72);
  const g = f.g;
  const M = c.M;
  const color = ZONE_COLOR[s.zone];

  const make = new THREE.Group();
  const sort = new THREE.Group();
  g.add(make, sort);

  // ═══ ㄱ 종이 빨대 ═══
  // 막대 받침
  const bench = new THREE.Group();
  for (const x of [-0.46, 0.46]) bench.add(box(M.woodDark, [0.05, ROD.y, 0.12], [ROD.x + x, ROD.y / 2, ROD.z]));
  // 풀 병
  bench.add(cyl(M.white, 0.07, 0.13, [0.72, 0.065, -0.12], 'y', 18), cyl(M.orange, 0.04, 0.04, [0.72, 0.15, -0.12], 'y', 12));
  // 파라핀 통·물통(긴 통)
  const tray = (p: THREE.Vector3, mat: THREE.Material): void => {
    bench.add(box(mat, [0.88, 0.016, 0.22], [p.x, 0.008, p.z]));
    for (const z of [-0.11, 0.11]) bench.add(box(mat, [0.9, 0.1, 0.016], [p.x, 0.05, p.z + z]));
    for (const x of [-0.45, 0.45]) bench.add(box(mat, [0.016, 0.1, 0.22], [p.x + x, 0.05, p.z]));
  };
  tray(WAX, M.steelDark);
  tray(WATER, M.steel);
  make.add(bench);
  rigid([bench]);
  const waxM = c.P.get('iv:wax', () => new THREE.MeshStandardMaterial({ color: 0xf3e3a8, roughness: 0.25, emissive: 0x3a2c08 }));
  const waterM = c.P.get('iv:water', () => new THREE.MeshStandardMaterial({ color: 0x4aa8e0, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false }));
  make.add(box(waxM, [0.87, 0.06, 0.2], [WAX.x, 0.046, WAX.z]), box(waterM, [0.87, 0.06, 0.2], [WATER.x, 0.046, WATER.z]));
  // 막대(감고 붙인 뒤 옆으로 뺌)
  const rod = cyl(M.woodLight, SR - 0.008, 0.96, [ROD.x, ROD.y, ROD.z], 'x', 12);
  make.add(rod);

  // 종이 띠(나선) — drawRange 로 감기는 모습
  const paperM = new THREE.MeshStandardMaterial({ color: 0xf2e6c4, roughness: 0.9, side: THREE.DoubleSide });
  const stripeM = new THREE.MeshStandardMaterial({ color: 0xa8742c, roughness: 0.9, side: THREE.DoubleSide });
  const helix = (edge0: number, edge1: number, r: number): THREE.BufferGeometry => {
    const pos: number[] = [];
    const idx: number[] = [];
    const pitch = L / TURNS;
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      const a = t * TURNS * Math.PI * 2;
      const x = -L / 2 + t * (L - pitch);
      for (const e of [edge0, edge1]) pos.push(x + e * pitch, Math.cos(a) * r, Math.sin(a) * r);
      if (i < SEG) {
        const k = i * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  };
  const straw = new THREE.Group();
  const band = new THREE.Mesh(helix(0, 1.04, SR), paperM);
  const seam = new THREE.Mesh(helix(0, 0.12, SR + 0.0015), stripeM);
  straw.add(band, seam);
  straw.position.copy(ROD);
  make.add(straw);
  const base = [band, seam].map((m) => Float32Array.from(m.geometry.attributes.position!.array as Float32Array));
  let sagged = 0;
  const setSag = (v: number): void => {
    if (Math.abs(v - sagged) < 0.002 && v !== 0 && v !== 1) return;
    sagged = v;
    [band, seam].forEach((m, k) => {
      const a = m.geometry.attributes.position as THREE.BufferAttribute;
      const src = base[k]!;
      for (let i = 0; i < a.count; i++) {
        const x = src[i * 3]!;
        const u = (x / L) * 2;
        a.setXYZ(i, x, src[i * 3 + 1]! * (1 - 0.3 * v) - v * 0.085 * (u * u), src[i * 3 + 2]!);
      }
      a.needsUpdate = true;
    });
  };
  // 감기 전 띠(두루마리에서 막대로)
  const roll = new THREE.Group();
  roll.add(cyl(M.paper, 0.075, 0.085, [-0.56, 0.075, -0.38], 'y', 24), cyl(M.woodDark, 0.02, 0.09, [-0.56, 0.08, -0.38], 'y', 10));
  make.add(roll);
  rigid([roll]);
  const feed = box(M.paper, [0.07, 0.006, 1], [0, 0, 0]);
  make.add(feed);
  const brush = new THREE.Group();
  brush.add(cyl(M.red, 0.012, 0.14, [0, 0.09, 0], 'y', 8), box(M.ink, [0.05, 0.035, 0.02], [0, 0.005, 0]));
  rigid([brush]);
  brush.visible = false;
  make.add(brush);
  const drops = [0, 1, 2].map(() => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), waterM);
    d.visible = false;
    make.add(d);
    return d;
  });

  const mkTags = new TagBag(0.06);
  const rodTag = tag(SWAP.tags.rod, 0.06, color);
  make.add(rodTag);
  mkTags.add(SWAP.tags.strip, [-0.78, 0.2, -0.36], { color });
  mkTags.add(SWAP.tags.glue, [0.92, 0.16, -0.12], { color });
  mkTags.add(SWAP.tags.wax, [WAX.x, 0.045, WAX.z + 0.26], { color });
  mkTags.add(SWAP.tags.water, [WATER.x, 0.045, WATER.z + 0.26], { color });
  mkTags.flush(make, 'iv:swap:tagsA');
  const doneTag = new TagBag(0.06);
  doneTag.add(SWAP.tags.straw, [ROD.x, ROD.y + 0.14, ROD.z], { color });
  const strawTag = doneTag.flush(make, 'iv:swap:tagDone')!;

  // ═══ ㄴ 두 쟁반 + 작은 모형 일곱 ═══
  const bins = new THREE.Group();
  const binX: Record<Bin, number> = { sub: -0.64, mod: 0.64 };
  for (const [k, mat] of [['sub', M.green], ['mod', M.blue]] as [Bin, THREE.Material][]) {
    bins.add(box(M.woodLight, [1.16, 0.02, 0.4], [binX[k], 0.01, -0.18]));
    for (const z of [-0.2, 0.2]) bins.add(box(mat, [1.18, 0.05, 0.02], [binX[k], 0.025, -0.18 + z]));
    for (const x of [-0.58, 0.58]) bins.add(box(mat, [0.02, 0.05, 0.4], [binX[k] + x, 0.025, -0.18]));
  }
  bins.add(box(M.woodDark, [2.4, 0.025, 0.2], [0, 0.0125, 0.45]));
  sort.add(bins);
  rigid([bins]);
  const white = M.white;
  const minis: ((m: THREE.Group) => void)[] = [
    // 종이로 만든 빨대
    (m) => {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 10), M.paper);
      st.position.y = 0.12;
      m.add(st);
      for (let i = -2; i <= 2; i++) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.004, 5, 12), M.orange);
        r.position.y = 0.12 + i * 0.045;
        r.rotation.x = Math.PI / 2 + 0.35;
        m.add(r);
      }
    },
    // 면에서 나일론으로(천 두 조각 + 갈고리)
    (m) => {
      m.add(box(white, [0.08, 0.16, 0.014], [-0.055, 0.08, 0]), box(M.blue, [0.08, 0.16, 0.014], [0.055, 0.08, 0]));
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 2; j++) {
          const h = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 4, 8, Math.PI * 1.4), M.ink);
          h.position.set(0.035 + j * 0.04, 0.03 + i * 0.035, 0.018);
          h.rotation.y = Math.PI / 2;
          m.add(h);
        }
    },
    // 자석 라벨
    (m) => {
      m.add(cyl(M.cloth, 0.055, 0.17, [0, 0.085, 0], 'y', 18), cyl(M.white, 0.022, 0.035, [0, 0.19, 0], 'y', 12), cyl(M.red, 0.0565, 0.07, [0, 0.085, 0], 'y', 18), box(M.steelDark, [0.03, 0.03, 0.012], [0, 0.085, 0.06]));
    },
    // 주름 빨대
    (m) => {
      m.add(cyl(M.blue, 0.017, 0.15, [0, 0.075, 0], 'y', 10));
      for (let i = 0; i < 6; i++) {
        const u = (i / 5) * 1.4;
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.006, 5, 14), M.blue);
        r.position.set((1 - Math.cos(u)) * 0.045, 0.155 + Math.sin(u) * 0.045, 0);
        r.rotation.set(Math.PI / 2, u, 0);
        m.add(r);
      }
      const top = cyl(M.blue, 0.017, 0.09, [0.08, 0.212, 0], 'y', 10);
      top.rotation.z = -1.4;
      m.add(top);
    },
    // 손에 드는 휴대 전화
    (m) => {
      m.add(box(M.ink, [0.09, 0.18, 0.045], [0, 0.09, 0]), box(M.steel, [0.055, 0.045, 0.01], [0, 0.135, 0.026]), cyl(M.steelDark, 0.007, 0.07, [0.028, 0.215, 0], 'y', 8));
      for (let i = 0; i < 9; i++) m.add(box(M.white, [0.014, 0.012, 0.008], [-0.022 + (i % 3) * 0.022, 0.035 + Math.floor(i / 3) * 0.022, 0.025]));
    },
    // 길이를 늘인 자동차
    (m) => {
      m.add(box(M.green, [0.2, 0.05, 0.09], [0, 0.055, 0]), box(M.green, [0.11, 0.045, 0.085], [-0.01, 0.102, 0]));
      for (const x of [-0.065, 0.065]) for (const z of [-0.05, 0.05]) m.add(cyl(M.rubber, 0.028, 0.02, [x, 0.028, z], 'z', 12));
      for (const x of [-0.035, 0.02]) m.add(box(M.steelDark, [0.035, 0.028, 0.088], [x, 0.104, 0]));
    },
    // 쉽게 떨어지는 접착제(병 + 반쯤 떨어진 라벨)
    (m) => {
      m.add(cyl(M.cloth, 0.055, 0.17, [0, 0.085, 0], 'y', 18), cyl(M.white, 0.022, 0.035, [0, 0.19, 0], 'y', 12));
      const l = box(M.yellow, [0.08, 0.075, 0.006], [0.055, 0.085, 0.062]);
      l.rotation.y = 0.55;
      m.add(l);
    }
  ];
  const rackPos = (i: number): THREE.Vector3 => new THREE.Vector3(-1.02 + i * 0.34, 0.025, 0.45);
  const items = T.sort.cards.map((_, i) => {
    const gr = new THREE.Group();
    minis[i]!(gr);
    rigid([gr]);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.2), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.12;
    gr.add(hit);
    gr.userData.card = i;
    gr.position.copy(rackPos(i));
    gr.scale.setScalar(1.15);
    sort.add(gr);
    return gr;
  });
  const sortTags = new TagBag(0.075);
  sortTags.add(T.sort.sub, [binX.sub, 0.06, 0.08], { color });
  sortTags.add(T.sort.mod, [binX.mod, 0.06, 0.08], { color });
  sortTags.flush(sort, 'iv:swap:tagsB');
  const binHit = (['sub', 'mod'] as Bin[]).map((k) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.12, 0.42), new THREE.MeshBasicMaterial({ visible: false }));
    h.position.set(binX[k], 0.06, -0.18);
    h.userData.bin = k;
    sort.add(h);
    return h;
  });

  // ═══ 뒤 판 ═══
  settle(c, g, box(M.woodDark, [0.045, 0.9, 0.045], [-0.85, 0.45, -0.7]), box(M.woodDark, [0.045, 0.9, 0.045], [0.85, 0.45, -0.7]));
  let tab = 0;
  let easy = true;
  let wound = 0;
  let glued = false;
  let waxed = false;
  let tested = false;
  const sorted: (Bin | null)[] = T.sort.cards.map(() => null);
  let sel = -1;
  const board = new Board(
    1024,
    360,
    1.9,
    0.67,
    (q, w, h) => {
      q.fillStyle = '#fbf5e8';
      roundRect(q, 0, 0, w, h, 24);
      q.fill();
      q.textBaseline = 'middle';
      if (tab === 0) {
        const on = [wound >= 1, glued, waxed, tested];
        T.make.steps.forEach((t, i) => {
          const x = 20 + i * 250;
          q.fillStyle = on[i] ? '#3f9e6e' : '#d9cbb0';
          roundRect(q, x, 90, 234, 180, 20);
          q.fill();
          q.fillStyle = on[i] ? '#fffaf0' : '#2a241e';
          q.textAlign = 'center';
          fit(q, t, x + 117, 195, 214, 40, 2);
          q.font = `900 44px ${FONT}`;
          q.fillText(String(i + 1), x + 117, 125);
        });
        return;
      }
      (['sub', 'mod'] as Bin[]).forEach((k, n) => {
        const x = 14 + n * 505;
        q.fillStyle = k === 'sub' ? '#3f9a5c' : '#3c6fb4';
        roundRect(q, x, 12, 491, 58, 16);
        q.fill();
        q.fillStyle = '#fffaf0';
        q.textAlign = 'center';
        q.font = `900 38px ${FONT}`;
        q.fillText(T.sort[k], x + 245, 43);
        let row2 = 0;
        T.sort.cards.forEach((cd, i) => {
          if (sorted[i] !== k) return;
          const y = 80 + row2++ * 68;
          q.fillStyle = 'rgba(0,0,0,.06)';
          roundRect(q, x, y, 491, 62, 12);
          q.fill();
          q.fillStyle = '#2a241e';
          fit(q, cd.text, x + 245, y + 32, 465, 32, 1);
        });
      });
    },
    0.9
  );
  board.mesh.position.set(0, 0.86, -0.67);
  g.add(board.mesh);

  // ═══ 상태·체험 ═══
  const marker = new Marker(0.09);
  const tl = new Timeline();
  let act: '' | 'wind' | 'glue' | 'wax' | 'water' = '';
  let at = 0;
  let soggy = 0;
  let demo = false;
  let fast = 1;
  let clock = 0;
  let ui: { res: ResLine; host: HTMLElement; tabs: { set(i: number): void }; level: { set(i: number): void } } | null = null;
  let stopPick: (() => void) | null = null;
  let levelSeg: HTMLElement | null = null;

  const paint = (): void => {
    board.redraw();
    make.visible = tab === 0;
    sort.visible = tab === 1;
    if (!ui) return;
    const h = ui.host;
    h.replaceChildren();
    if (levelSeg) levelSeg.style.display = tab === 0 ? '' : 'none';
    if (tab === 0) {
      h.appendChild(el('p', 'mk-exp-note', easy ? T.make.easy : T.make.normal));
      const can = [wound === 0, wound >= 1 && !glued, glued && !waxed && !tested, glued && !tested];
      const next = wound === 0 ? 0 : !glued ? 1 : !waxed ? 2 : !tested ? 3 : -1;
      const r = el('div', 'iv-row');
      h.appendChild(r);
      T.make.steps.forEach((t, i) => {
        const b = btn(r, t, () => step(i));
        b.disabled = !can[i] || act !== '';
        if (easy && i === next && act === '') b.classList.add('iv-blink');
      });
      return;
    }
    const list = el('div', 'iv-cards');
    h.appendChild(list);
    T.sort.cards.forEach((cd, i) => {
      cardBtn(list, cd.text, sorted[i] ? 'done' : sel === i ? 'sel' : '', () => pick(i), sorted[i] ? T.sort[sorted[i]!] : '', { text: cd.label === 'real' ? LABEL.real : LABEL.book, cls: cd.label });
    });
    const bs = row(h, [
      [T.sort.sub, () => place(sel, 'sub')],
      [T.sort.mod, () => place(sel, 'mod')]
    ]);
    for (const b of bs) b.disabled = sel < 0;
  };
  const step = (i: number): void => {
    if (act) return;
    const ok = [wound === 0, wound >= 1 && !glued, glued && !waxed && !tested, glued && !tested][i];
    if (!ok) return;
    act = (['wind', 'glue', 'wax', 'water'] as const)[i]!;
    at = 0;
    marker.hide();
    ui?.res.set('info', T.make.steps[i]!);
    paint();
  };
  const finishAct = (): void => {
    if (act === 'wind') wound = 1;
    else if (act === 'glue') glued = true;
    else if (act === 'wax') waxed = true;
    else if (act === 'water') {
      tested = true;
      if (waxed) ui?.res.set('ok', T.make.ok);
      else {
        ui?.res.set('bad', T.make.skipWax.what, T.make.skipWax.why);
        marker.at(make, [WATER.x, 0.24, WATER.z]);
      }
    }
    act = '';
    paint();
  };
  const pick = (i: number): void => {
    if (sorted[i]) return;
    sel = sel === i ? -1 : i;
    marker.hide();
    ui?.res.set('', '');
    paint();
  };
  const place = (i: number, k: Bin): void => {
    const cd = T.sort.cards[i];
    if (!cd || sorted[i]) return;
    if (cd.ans !== k) {
      ui?.res.set('bad', cd.wrong, cd.ans === 'sub' ? T.sort.whySub : T.sort.whyMod);
      marker.at(sort, [binX[k], 0.1, -0.18]);
      sel = i;
      paint();
      return;
    }
    sorted[i] = k;
    sel = -1;
    marker.hide();
    if (sorted.every(Boolean)) ui?.res.set('ok', T.sort.ok);
    else ui?.res.set('info', `${cd.text} → ${T.sort[k]}`);
    paint();
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    act = '';
    at = 0;
    wound = 0;
    glued = false;
    waxed = false;
    tested = false;
    soggy = 0;
    sorted.fill(null);
    sel = -1;
    items.forEach((it, i) => it.position.copy(rackPos(i)));
    marker.hide();
    ui?.res.set('', '');
    paint();
  };
  const setTab = (i: number): void => {
    tab = i;
    tl.cancel();
    demo = false;
    marker.hide();
    ui?.tabs.set(i);
    ui?.res.set('', '');
    sel = -1;
    paint();
  };
  const runDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    if (tab === 0) {
      [0, 1, 2, 3].forEach((i) => tl.add(i === 0 ? 0.5 : 2.9, () => step(i)));
    } else T.sort.cards.forEach((cd, i) => tl.add(0.8, () => place(i, cd.ans)));
    tl.add(0.5, () => (demo = false));
  };
  const level = (i: number): void => {
    easy = i === 0;
    ui?.level.set(i);
    paint();
  };
  const hook = {
    state: () => ({ tab, easy, wound, glued, waxed, tested, act, soggy: +soggy.toFixed(2), sorted: [...sorted], sel, demo, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '' }),
    tab: setTab,
    step,
    pick,
    place,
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
    title: SWAP.title,
    line: SWAP.line,
    desc: SWAP.desc,
    view: frontView(f, 2.4, 1.6, 0.36),
    build: (_x, p) => {
      const tabs = p.choices(T.tabs, (i) => setTab(i));
      const lv = levelRow(p, T.make.easy, T.make.normal, (e) => level(e ? 0 : 1));
      // 쉬움/보통은 빨대 만들기에만 있어요(설명은 탭 안에 적음)
      p.body.querySelector('.mk-exp-note')?.remove();
      levelSeg = p.body.lastElementChild as HTMLElement;
      const res = resultLine(p.body);
      const host = el('div');
      p.body.appendChild(host);
      row(p.body, [
        [UI.demo, runDemo],
        [UI.reset, reset]
      ]);
      ui = { res, host, tabs, level: lv };
      tab = 0;
      easy = true;
      reset();
      stopPick = pickOn(c, [...items, ...binHit], (hit) => {
        if (tab !== 1) return;
        let o: THREE.Object3D | null = hit.object;
        while (o && o.userData.card === undefined && o.userData.bin === undefined) o = o.parent;
        if (!o) return;
        if (o.userData.card !== undefined) pick(o.userData.card as number);
        else if (sel >= 0) place(sel, o.userData.bin as Bin);
      });
      setHook('__ideaSwap', hook);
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
      setHook('__ideaSwap', null);
    }
  });
  paint();

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const wetColor = new THREE.Color(0x8a7a5c);
  return {
    update(dt0) {
      const dt = dt0 * fast;
      clock += dt;
      if (act) {
        at += dt / 2.4;
        if (at >= 1) {
          at = 1;
          finishAct();
          at = 0;
        }
      }
      // 감기
      const w = act === 'wind' ? at : wound;
      const count = Math.floor(clamp01(w) * SEG) * 6;
      band.geometry.setDrawRange(0, count);
      seam.geometry.setDrawRange(0, count); // 비스듬히 감긴 이음새
      straw.visible = w > 0;
      feed.visible = act === 'wind' && at < 0.98;
      if (feed.visible) {
        a.set(-0.56, 0.11, -0.38);
        b.set(ROD.x - L / 2 + at * (L - L / TURNS) + 0.04, ROD.y - SR, ROD.z);
        dir.subVectors(b, a);
        feed.scale.z = dir.length();
        feed.position.addVectors(a, b).multiplyScalar(0.5);
        feed.quaternion.setFromUnitVectors(zAxis, dir.normalize());
      }
      if (act === 'wind') straw.rotation.x = at * TURNS * 0.2;
      else straw.rotation.x = 0;
      // 풀칠: 솔이 이음새를 따라감
      brush.visible = act === 'glue';
      if (brush.visible) brush.position.set(ROD.x - L / 2 + at * L, ROD.y + SR + 0.01 + Math.abs(Math.sin(clock * 9)) * 0.012, ROD.z);
      paperM.color.setHex(waxed ? 0xefdc9a : glued ? 0xead9ae : 0xf2e6c4);
      // 막대 빼기: 파라핀이나 물에 담글 때부터 옆으로
      const out = act === 'wax' || act === 'water' || waxed || tested;
      rod.position.x = ease(rod.position.x, out ? ROD.x - 0.3 : ROD.x, dt, 6);
      rod.position.y = ease(rod.position.y, out ? 0.04 : ROD.y, dt, 6);
      rod.position.z = ease(rod.position.z, out ? -0.44 : ROD.z, dt, 6);
      rodTag.position.set(rod.position.x + 0.52, rod.position.y + 0.09, rod.position.z);
      // 담그기: 통 위로 가서 내려갔다가 올라옴
      if (act === 'wax' || act === 'water') {
        const to = act === 'wax' ? WAX : WATER;
        const move = smooth(0, 0.3, at) - smooth(0.78, 1, at);
        const dip = smooth(0.28, 0.45, at) - smooth(0.62, 0.78, at);
        straw.position.set(lerp(ROD.x, to.x, move), lerp(lerp(ROD.y, 0.24, move), 0.062, dip), lerp(ROD.z, to.z, move));
        if (act === 'water' && !waxed) soggy = smooth(0.42, 0.95, at);
      } else straw.position.copy(ROD);
      if (tested && !waxed) soggy = 1;
      setSag(soggy);
      if (soggy > 0) {
        paperM.color.lerp(wetColor, soggy);
      }
      drops.forEach((d, i) => {
        d.visible = soggy >= 1;
        if (d.visible) d.position.set(ROD.x + (i - 1) * 0.26, ROD.y - 0.06 - ((clock * 0.9 + i * 0.35) % 1) * 0.26, ROD.z);
      });
      strawTag.visible = tested && waxed;
      // 카드 모형
      items.forEach((it, i) => {
        const k = sorted[i];
        const to = a.copy(rackPos(i));
        if (k) {
          const n = sorted.slice(0, i).filter((v) => v === k).length;
          to.set(binX[k] - 0.42 + n * 0.28, 0.02, -0.18);
        }
        const far = it.position.distanceTo(to);
        it.position.x = ease(it.position.x, to.x, dt, 5);
        it.position.z = ease(it.position.z, to.z, dt, 5);
        it.position.y = to.y + Math.min(0.28, far * 0.5) + (sel === i ? 0.05 + Math.sin(clock * 5) * 0.015 : 0);
        if (i === 5) it.scale.x = ease(it.scale.x, k ? 1.75 : 1.15, dt, 2.5);
      });
    },
    dispose() {
      exp.exit();
      setHook('__ideaSwap', null);
    }
  };
}
