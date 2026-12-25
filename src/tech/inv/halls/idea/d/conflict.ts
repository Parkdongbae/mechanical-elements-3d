// idea-conflict 「생각해 보기: 서로 부딪치는 두 조건」 — 네모 받침 위 두 접시 저울. 단순하게 그린 모형이고 크기는 실제와 달라요.
// 빨대(곧은·주름)와 핀(걸쇠 없는·걸쇠 달린) 설계를 골라 저울에 올려요. 조건을 채운 접시에만 추가 실려, 둘 다 채우면 저울이 수평이에요.
// 글은 data.ts 의 CONFLICT(N1-078~081, N2-052).

import * as THREE from 'three';
import { type Ctx, type Frame, type Part, type ResLine, TagBag, Marker, Board, tagSheet, el, row, btn, resultLine, levelRow, setHook, rigid, frontView, box, cyl, rod, photoStand, world, Timeline, ease, smooth, ZONE_COLOR } from '../common';
import { CONFLICT, LABEL, UI } from '../data';
import type { Slot } from '../zone';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { register, fit, flat } from '../b/kit';
import { lit as selfLit, litM, litPlinth } from './steps';

const T = CONFLICT.exp;
const MINE_KEY = 'tm-inv-idea-conflict-mine';
type Kind = 'straw' | 'pin';
const PIVOT = new THREE.Vector3(0, 0.7, -0.18);
const ARM = 0.56;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = litM(c);
  const color = ZONE_COLOR[s.zone];
  const top = litPlinth(c, s);
  const g = new THREE.Group();
  g.position.set(s.pos[0], top, s.pos[1]);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const f: Frame = { top, fx: Math.sin(s.yaw), fz: Math.cos(s.yaw), g };
  tags.add(CONFLICT.title, world(f, [0, 1.6, -0.6]), { yaw: s.yaw, color });
  tags.add(CONFLICT.part, world(f, [0, 1.43, -0.6]), { yaw: s.yaw, color });
  photoStand(c, s);

  const blue = selfLit(c, c.P.get('iv:straw', () => new THREE.MeshStandardMaterial({ color: 0x3c86d4, roughness: 0.45 })));
  const clothM = selfLit(c, c.P.get('iv:pinCloth', () => new THREE.MeshStandardMaterial({ color: 0xd9a0a0, roughness: 0.95 })));
  const skin = selfLit(c, c.P.get('iv:finger', () => new THREE.MeshStandardMaterial({ color: 0xe8b894, roughness: 0.7 })));

  // ═══ 정적: 저울 기둥, 설계 올리는 판, 양옆 견본 넷 ═══
  const fixed = new THREE.Group();
  fixed.position.copy(g.position);
  fixed.rotation.copy(g.rotation);
  fixed.add(cyl(M.woodDark, 0.17, 0.05, [0, 0.025, PIVOT.z], 'y', 28), cyl(M.brass, 0.028, PIVOT.y, [0, PIVOT.y / 2, PIVOT.z], 'y', 12));
  fixed.add(box(M.woodDark, [0.74, 0.03, 0.34], [0, 0.015, 0.45]), box(M.card, [0.7, 0.008, 0.3], [0, 0.034, 0.45]));
  // 견본: 왼쪽 곧은 빨대·주름 빨대, 오른쪽 걸쇠 없는 핀·안전핀(눕혀 둠)
  for (const z of [0.16, 0.6]) fixed.add(box(M.woodLight, [0.46, 0.02, 0.16], [-0.98, 0.01, z]), box(M.woodLight, [0.46, 0.02, 0.16], [0.98, 0.01, z]));
  fixed.add(cyl(blue, 0.016, 0.38, [-0.98, 0.038, 0.16], 'x', 10));
  fixed.add(cyl(blue, 0.016, 0.38, [-0.98, 0.038, 0.6], 'x', 10));
  for (let i = 0; i < 5; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.006, 6, 14), blue);
    r.position.set(-0.92 + i * 0.02, 0.038, 0.6);
    r.rotation.y = Math.PI / 2;
    fixed.add(r);
  }
  const lyingPin = (z: number, latch: boolean): void => {
    const y = 0.032;
    fixed.add(rod([0.84, y, z - 0.035], [1.1, y, z - 0.035], 0.008, M.steel, 8));
    fixed.add(rod([0.84, y, z + 0.035], [1.09, y, z + (latch ? -0.02 : 0.05)], 0.008, M.steel, 8));
    fixed.add(rod([0.84, y, z - 0.035], [0.815, y, z], 0.008, M.steel, 8), rod([0.815, y, z], [0.84, y, z + 0.035], 0.008, M.steel, 8));
    if (latch) fixed.add(box(M.brass, [0.05, 0.03, 0.05], [1.11, y, z - 0.03]));
  };
  lyingPin(0.16, false);
  lyingPin(0.6, true);
  flat(c.statics, fixed);
  // 부품 이름표(작게, 견본 앞에 눕혀)
  g.add(
    tagSheet(
      [
        ...(
          [
            [CONFLICT.tags.straight, -0.98, 0.29],
            [CONFLICT.tags.bendy, -0.98, 0.74],
            [CONFLICT.tags.pin, 0.98, 0.29],
            [CONFLICT.tags.safety, 0.98, 0.74]
          ] as const
        ).map(([text, x, z]) => ({ text, pos: [x, 0.04, z] as [number, number, number], pitch: 0.7, color })),
        { text: CONFLICT.tags.pans, pos: [0, 0.83, PIVOT.z] as [number, number, number], color }
      ],
      0.047
    )
  );

  // ═══ 저울 ═══
  const beam = new THREE.Group();
  beam.position.copy(PIVOT);
  beam.add(box(M.brass, [ARM * 2 + 0.04, 0.03, 0.03], [0, 0, 0]), cyl(M.steelDark, 0.035, 0.06, [0, 0, 0], 'z', 14));
  rigid([beam]);
  g.add(beam);
  const pans = [-1, 1].map(() => {
    const p = new THREE.Group();
    p.add(cyl(M.steel, 0.19, 0.016, [0, -0.3, 0], 'y', 28));
    for (const [x, z] of [
      [-0.17, 0],
      [0.09, 0.15],
      [0.09, -0.15]
    ] as const)
      p.add(rod([0, 0, 0], [x, -0.295, z], 0.004, M.steelDark, 5));
    rigid([p]);
    g.add(p);
    return p;
  });
  const weights = pans.map((p) => {
    const w = box(M.okLamp, [0.13, 0.1, 0.13], [0, -0.242, 0]);
    w.visible = false;
    p.add(w);
    return w;
  });

  // 조건 판 둘
  let kind: Kind = 'straw';
  let easy = true;
  /** 접시에 얹힌 판정(null = 아직) */
  let lit: [boolean, boolean] | null = null;
  // 판 둘을 한 장(가운데는 투명)에 그려 그리기 호출 하나로
  const boards = new Board(
    1502,
    224,
    2.16,
    0.322,
    (q) => {
      for (const i of [0, 1]) {
        const w = 640;
        const h = 224;
        q.save();
        q.translate(i * 862, 0);
        q.fillStyle = '#fbf5e8';
        roundRect(q, 0, 0, w, h, 22);
        q.fill();
        q.fillStyle = i === 0 ? '#4a78c8' : '#d9673a';
        roundRect(q, 0, 0, w, 66, 22);
        q.fill();
        q.textBaseline = 'middle';
        q.textAlign = 'center';
        q.fillStyle = '#fffaf0';
        q.font = `900 40px ${FONT}`;
        q.fillText(i === 0 ? CONFLICT.tags.pan1 : CONFLICT.tags.pan2, w / 2 - 30, 36);
        // 조건 불
        q.beginPath();
        q.arc(w - 58, 34, 24, 0, Math.PI * 2);
        q.fillStyle = !lit ? '#8b8578' : lit[i] ? '#52e07e' : '#ff5040';
        q.fill();
        q.lineWidth = 5;
        q.strokeStyle = '#fffaf0';
        q.stroke();
        q.fillStyle = '#2a241e';
        const text = easy || lit ? (i === 0 ? T[kind].c1 : T[kind].c2) : '?';
        fit(q, text, w / 2, 146, w - 40, 50, 2);
        q.restore();
      }
    },
    0.9
  );
  (boards.mesh.material as THREE.MeshBasicMaterial).transparent = true;
  boards.mesh.position.set(0, 1.12, -0.6);
  g.add(boards.mesh);
  {
    const posts = new THREE.Group();
    posts.position.copy(g.position);
    posts.rotation.copy(g.rotation);
    for (const x of [-0.62, 0.62]) posts.add(box(M.woodDark, [0.045, 0.98, 0.04], [x, 0.49, -0.63]));
    flat(c.statics, posts);
  }

  // ═══ 빨대 설계 ═══
  const straw = new THREE.Group();
  straw.position.set(-0.06, 0.038, 0.45);
  g.add(straw);
  const cupM = c.P.get('iv:cup', () => new THREE.MeshStandardMaterial({ color: 0xbfe0f2, roughness: 0.1, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true }));
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.082, 0.24, 28, 1, true), cupM);
  cup.position.y = 0.12;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.006, 6, 36), M.white);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.24;
  straw.add(cup);
  const BY = 0.3;
  // 컵 테두리 + 빨대 아랫부분은 함께 한 메시
  const lower = new THREE.Group();
  lower.add(rim, cyl(blue, 0.017, BY, [0, BY / 2, 0], 'y', 12));
  rigid([lower]);
  const upper = cyl(blue, 0.017, 0.17, [0, 0, 0], 'y', 12);
  const kink = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), blue);
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.019, 0.0065, 6, 14), blue, 8);
  rings.frustumCulled = false;
  straw.add(lower, upper, kink, rings);
  // 구멍 자른 면(꺾인 곳)
  const hole = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 36), blue);
  hole.position.set(0.3, 0.14, 0.03);
  straw.add(hole);
  const holeTag = tagSheet([{ text: CONFLICT.tags.hole, pos: [0.3, 0.035, 0.12], color }], 0.042);
  straw.add(holeTag);

  const m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion();
  const v3 = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const xAxis = new THREE.Vector3(1, 0, 0);
  const zAxis = new THREE.Vector3(0, 0, 1);
  const flatQ = new THREE.Quaternion().setFromAxisAngle(xAxis, Math.PI / 2);
  /** 빨대를 bend(rad)만큼 꺾어 놓는다. 오른쪽(+x)으로 꺾인다 */
  const setStraw = (bendy: boolean, bend: number): void => {
    const len = 0.11;
    const th = Math.max(0.001, bend);
    const R = len / th;
    const at = (a: number): THREE.Vector3 => (bendy ? v3.set(R * (1 - Math.cos(a)), BY + R * Math.sin(a), 0) : v3.set(0, BY, 0));
    const end = at(bend).clone();
    upper.rotation.z = -bend;
    upper.position.set(end.x + Math.sin(bend) * 0.085, end.y + Math.cos(bend) * 0.085, 0);
    rings.visible = bendy;
    for (let i = 0; i < 8; i++) {
      const a = (bend * i) / 7;
      const p = bend < 0.01 ? v3.set(0, BY + (len * i) / 7, 0) : at(a);
      q4.setFromAxisAngle(zAxis, -a).multiply(flatQ);
      rings.setMatrixAt(i, m4.compose(p, q4, one));
    }
    rings.instanceMatrix.needsUpdate = true;
    // 주름 빨대는 곧게 있을 때도 주름이 보이고, 곧은 빨대는 꺾인 곳이 납작해져요
    if (bendy && bend < 0.01) upper.position.y = BY + len + 0.085;
    kink.visible = !bendy;
    kink.position.set(0, BY, 0);
    const k = Math.min(1, bend / 1.3);
    kink.scale.set(1 + 0.25 * k, 1 - 0.65 * k, 1);
    hole.scale.set(1, bendy ? 1 - 0.06 * k : 1 - 0.85 * k, 1);
    // 구멍 자른 면은 체험 중에만 보여요
    hole.visible = holeTag.visible = !idle;
  };

  // ═══ 핀 설계 ═══
  const pin = new THREE.Group();
  pin.position.set(0, 0.038, 0.45);
  g.add(pin);
  const cloth = new THREE.Group();
  cloth.add(box(clothM, [0.11, 0.035, 0.24], [-0.02, 0.1, 0]), box(M.woodDark, [0.09, 0.085, 0.03], [-0.02, 0.043, -0.1]));
  rigid([cloth]);
  pin.add(cloth);
  const body = new THREE.Group();
  body.add(rod([-0.2, 0.2, 0], [0.19, 0.2, 0], 0.01, M.steel, 10));
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 8, 24), M.steel);
  coil.position.set(-0.2, 0.15, 0);
  body.add(coil);
  rigid([body]);
  pin.add(body);
  const needle = new THREE.Group();
  needle.position.set(-0.2, 0.1, 0);
  needle.add(rod([0, 0, 0], [0.37, 0, 0], 0.01, M.steel, 10));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.045, 10), M.steel);
  tip.rotation.z = -Math.PI / 2;
  tip.position.set(0.39, 0, 0);
  needle.add(tip);
  rigid([needle]);
  pin.add(needle);
  const latch = new THREE.Group();
  latch.add(box(M.brass, [0.07, 0.014, 0.07], [0.205, 0.214, 0]), box(M.brass, [0.014, 0.135, 0.07], [0.242, 0.154, 0]), box(M.brass, [0.07, 0.014, 0.07], [0.205, 0.083, 0]), box(M.brass, [0.07, 0.13, 0.012], [0.205, 0.148, -0.034]));
  rigid([latch]);
  pin.add(latch);
  const finger = new THREE.Group();
  const fg = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.13, 6, 14), skin);
  fg.rotation.z = -0.9;
  fg.position.set(0.056, 0.044, 0);
  finger.add(fg);
  pin.add(finger);

  // ═══ 상태 ═══
  let pick: 0 | 1 | null = null;
  let at = 1;
  let idle = true;
  let clock = 0;
  let fast = 1;
  let demo = false;
  const solved = { straw: false, pin: false };
  const marker = new Marker(0.06);
  const tl = new Timeline();
  let ui: { res: ResLine; host: HTMLElement; level: { set(i: number): void } } | null = null;

  const good = (): boolean => pick === 1;
  const mineList = (): [string, string][] => {
    try {
      const v = JSON.parse(localStorage.getItem(MINE_KEY) ?? '[]') as unknown;
      return Array.isArray(v) ? (v as [string, string][]).filter((o) => Array.isArray(o) && typeof o[0] === 'string') : [];
    } catch {
      return [];
    }
  };
  let session: [string, string][] = [];

  const paint = (): void => {
    boards.redraw();
    weights.forEach((w, i) => (w.visible = !!lit && lit[i]!));
    straw.visible = kind === 'straw';
    pin.visible = kind === 'pin';
    latch.visible = kind === 'pin' && pick === 1;
    if (!ui) return;
    const h = ui.host;
    h.replaceChildren();
    (['straw', 'pin'] as Kind[]).forEach((k) => {
      h.appendChild(el('div', 'iv-sec', k === 'straw' ? `${CONFLICT.tags.straight} / ${CONFLICT.tags.bendy}` : `${CONFLICT.tags.pin} / ${CONFLICT.tags.safety}`));
      const r = el('div', 'iv-pick');
      [T[k].a, T[k].b].forEach((label, i) => {
        const on = kind === k && pick === i;
        const b = el('button', on ? (lit ? (i === 1 ? 'good' : 'bad') : 'sel') : '', label);
        b.type = 'button';
        b.addEventListener('click', () => choose(k, i as 0 | 1));
        r.appendChild(b);
      });
      h.appendChild(r);
    });
    h.appendChild(el('p', 'iv-tip', T.think));
    const inputs = [CONFLICT.tags.pan1, CONFLICT.tags.pan2].map((ph) => {
      const inp = el('input', 'iv-input');
      inp.type = 'text';
      inp.maxLength = 60;
      inp.placeholder = ph;
      inp.setAttribute('aria-label', ph);
      h.appendChild(inp);
      return inp;
    });
    btn(h, T.save, () => {
      const a = inputs[0]!.value.trim();
      const b = inputs[1]!.value.trim();
      if (!a && !b) {
        ui?.res.set('info', T.saveEmpty);
        return;
      }
      ui?.res.set('info', T.saved);
      session = [[a, b] as [string, string], ...mineList()].slice(0, 5);
      try {
        localStorage.setItem(MINE_KEY, JSON.stringify(session));
      } catch {
        /* 저장할 수 없으면 이번만 보여 준다 */
      }
      paint();
    });
    const list = mineList().length ? mineList() : session;
    if (list.length) {
      const ul = el('div', 'iv-cards');
      for (const [a, b] of list) {
        const card = el('button', 'done');
        card.type = 'button';
        card.append(el('em', 'mine', LABEL.mine), [a, b].filter(Boolean).join(' / '));
        ul.appendChild(card);
      }
      h.appendChild(ul);
    }
  };

  const verdict = (): void => {
    lit = good() ? [true, true] : [true, false];
    if (good()) {
      solved[kind] = true;
      marker.hide();
      ui?.res.set('ok', T.ok);
    } else {
      const bad = kind === 'straw' ? T.straightBad : T.pinBad;
      ui?.res.set('bad', bad.what, bad.why);
      marker.at(g, kind === 'straw' ? [-0.06, BY + 0.038, 0.49] : [0.2, 0.14, 0.49]);
    }
    paint();
  };
  const choose = (k: Kind, i: 0 | 1): void => {
    idle = false;
    kind = k;
    pick = i;
    at = 0;
    lit = null;
    marker.hide();
    ui?.res.set('info', T[k][i === 0 ? 'a' : 'b']);
    paint();
  };
  const clear = (): void => {
    tl.cancel();
    demo = false;
    kind = 'straw';
    pick = null;
    at = 1;
    lit = null;
    solved.straw = solved.pin = false;
    marker.hide();
    ui?.res.set('', '');
  };
  const reset = (): void => {
    clear();
    idle = false;
    paint();
  };
  const runDemo = (): void => {
    reset();
    demo = true;
    tl.add(0.3, () => choose('straw', 0));
    tl.add(3.4, () => {
      choose('straw', 1);
      ui?.res.set('info', T.demo);
    });
    tl.add(2.6, () => (demo = false));
  };
  const level = (i: number): void => {
    easy = i === 0;
    ui?.level.set(i);
    paint();
  };

  const hook = {
    state: () => ({ kind0: kind, pick, lit, easy, at: +at.toFixed(2), tilt: +beam.rotation.z.toFixed(3), solved: { ...solved }, demo, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '' }),
    choose,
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

  // 말풍선은 제목 이름표 위에
  const exp = register(c, s, { ...f, top: top + 0.65 }, {
    title: CONFLICT.title,
    line: CONFLICT.line,
    desc: CONFLICT.desc,
    view: frontView(f, 2.75, 1.95, 0.55),
    build: (_x, p) => {
      const lv = levelRow(p, T.easy, T.normal, (e) => level(e ? 0 : 1));
      const res = resultLine(p.body);
      const host = el('div');
      p.body.appendChild(host);
      row(p.body, [
        [UI.demo, runDemo],
        [UI.reset, reset]
      ]);
      ui = { res, host, level: lv };
      easy = true;
      reset();
      setHook('__ideaConflict', hook);
    },
    update: (dt) => {
      tl.update(dt * fast);
    },
    exit: () => {
      ui = null;
      clear();
      easy = true;
      idle = true;
      paint();
      setHook('__ideaConflict', null);
    }
  });
  paint();

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      clock += dt;
      marker.update(t);
      if (at < 1) {
        at = Math.min(1, at + dt / 2.2);
        if (at >= 1) verdict();
      }
      if (kind === 'straw') {
        // 둘러볼 때는 주름 빨대가 천천히 꺾였다 펴져요
        const bend = idle ? 1.35 * smooth(-0.3, 0.3, Math.sin(clock * 0.9)) : pick === null ? 0 : 1.35 * smooth(0.1, 0.85, at);
        setStraw(idle || pick === 1, bend);
      } else {
        const inK = smooth(0, 0.35, at);
        const close = smooth(0.38, 0.6, at);
        const shift = -0.14 * (1 - inK);
        body.position.x = needle.position.x = 0;
        body.position.x = shift;
        needle.position.x = -0.2 + shift;
        latch.position.x = shift;
        // 걸쇠 달린 핀은 다물리고, 걸쇠 없는 핀은 벌어진 채 끝이 드러나요
        needle.rotation.z = pick === 1 ? -0.22 * (1 - close) : -0.22 + 0.08 * close;
        const down = smooth(0.62, 0.95, at);
        const tx = -0.2 + shift + Math.cos(needle.rotation.z) * 0.41;
        const ty = 0.1 + Math.sin(needle.rotation.z) * 0.41;
        const goal = pick === 1 ? [0.262, 0.222] : [tx, ty + 0.012];
        finger.position.set(goal[0]! + 0.16 * (1 - down), goal[1]! + 0.18 * (1 - down), 0);
      }
      const want = lit ? ((lit[0] ? 1 : 0) - (lit[1] ? 1 : 0)) * 0.16 : 0;
      beam.rotation.z = ease(beam.rotation.z, want, dt, 3.5);
      const a = beam.rotation.z;
      pans.forEach((p, i) => {
        const side = i === 0 ? -1 : 1;
        p.position.set(PIVOT.x + side * Math.cos(a) * ARM, PIVOT.y + side * Math.sin(a) * ARM, PIVOT.z);
      });
    },
    dispose() {
      exp.exit();
      setHook('__ideaConflict', null);
    }
  };
}
