// idea-seven 「일곱 가지 질문」 — 둥근 받침 위 일곱 문 회전대. 문마다 풀이 이름, 문 안에는 이 관에서 만날 발명품의 작은 모형과 이름 판,
// 뒤에는 「질문 판」, 앞에는 회전 손잡이. 체험: 이름 카드를 고르고 알맞은 질문 문장을 눌러 짝지으면 그 문이 앞으로 돌아와 열려요.
// 틀리면 카드가 되돌아오고 까닭을 말해요(바꾸기↔고치기, 빼기↔뒤집기, 그 밖). 글은 data.ts 의 SEVEN·SEVEN_Q(N1-022~033).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, type Part, type ResLine, TagBag, Marker, Board, el, row, resultLine, levelRow, setHook, rigid, frame, frontView, box, cyl, canvasTex, pickOn, Timeline, ease, ZONE_COLOR } from '../common';
import { SEVEN, SEVEN_Q, UI, type SevenKey } from '../data';
import type { Slot } from '../zone';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { register, flat, fit, settle } from './kit';

const T = SEVEN.exp;
const N = SEVEN_Q.length;
/** 문이 놓인 반지름, 문 너비·높이 */
const R = 0.62;
const DW = 0.46;
const DH = 0.56;
/** 질문 문장 단추 차례(이름 차례와 다르게) */
const Q_ORDER = [3, 0, 5, 2, 6, 1, 4];
const DOOR_COL = ['#c9752f', '#3f8f5a', '#3c78b0', '#8a62b0', '#b8892a', '#c14f45', '#2f8c8c'];
const ang = (k: number): number => (k / N) * Math.PI * 2;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, SEVEN.title, SEVEN.part, 1.86);
  const g = f.g;
  const M = c.M;
  const color = ZONE_COLOR[s.zone];

  // ── 회전대(바닥판·지붕판·속심·칸막이·기둥) ──
  const car = new THREE.Group();
  g.add(car);
  car.add(cyl(M.woodDark, 0.7, 0.05, [0, 0.025, 0], 'y', 42));
  car.add(cyl(M.woodLight, 0.67, 0.035, [0, DH + 0.085, 0], 'y', 42));
  car.add(cyl(M.paper, 0.29, DH + 0.02, [0, DH / 2 + 0.05, 0], 'y', 28));
  for (let k = 0; k < N; k++) {
    const a = ang(k + 0.5);
    const wall = box(M.wood, [0.022, DH + 0.02, 0.36], [Math.sin(a) * 0.46, DH / 2 + 0.05, Math.cos(a) * 0.46]);
    wall.rotation.y = a;
    car.add(wall);
  }
  car.add(cyl(M.brass, 0.035, 0.34, [0, DH + 0.27, 0], 'y', 12));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), M.brass);
  knob.position.set(0, DH + 0.47, 0);
  car.add(knob);

  // ── 문 안의 작은 발명품 ──
  const pink = c.P.get('iv:pinkRubber', () => new THREE.MeshStandardMaterial({ color: 0xe98aa0, roughness: 0.8 }));
  const burrM = c.P.get('iv:burr', () => new THREE.MeshStandardMaterial({ color: 0x8a7a3a, roughness: 0.9 }));
  const minis: Record<SevenKey, (m: THREE.Group) => void> = {
    sub: (m) => {
      const st = new THREE.Group();
      st.add(cyl(M.paper, 0.022, 0.3, [0, 0, 0], 'y', 10));
      for (let i = -3; i <= 3; i++) {
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.004, 5, 12), M.orange);
        t.position.y = i * 0.04;
        t.rotation.x = Math.PI / 2 + 0.35;
        st.add(t);
      }
      st.rotation.z = -0.5;
      st.position.y = 0.16;
      flat(m, st);
    },
    add: (m) => {
      const st = new THREE.Group();
      st.add(cyl(M.yellow, 0.024, 0.22, [0, 0, 0], 'x', 6));
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.06, 6), M.woodLight);
      tip.rotation.z = -Math.PI / 2;
      tip.position.x = 0.14;
      st.add(tip, cyl(pink, 0.016, 0.035, [-0.127, 0, 0], 'x', 10));
      st.rotation.z = 0.35;
      st.position.y = 0.16;
      flat(m, st);
    },
    borrow: (m) => {
      const st = new THREE.Group();
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 9), burrM);
      st.add(core);
      for (let i = 0; i < 34; i++) {
        const y = 1 - (2 * (i + 0.5)) / 34;
        const r = Math.sqrt(1 - y * y);
        const a = i * 2.39996;
        const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
        const hook = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.0035, 4, 8, Math.PI * 1.3), burrM);
        hook.position.copy(d).multiplyScalar(0.095);
        hook.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
        st.add(hook);
      }
      st.position.y = 0.15;
      flat(m, st);
    },
    mod: (m) => {
      const st = new THREE.Group();
      st.add(cyl(M.blue, 0.022, 0.2, [0, 0.1, 0], 'y', 10));
      for (let i = 0; i < 6; i++) {
        const u = i / 5;
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.007, 5, 14), M.blue);
        t.position.set((1 - Math.cos(u * 1.4)) * 0.06, 0.21 + Math.sin(u * 1.4) * 0.06, 0);
        t.rotation.set(Math.PI / 2, u * 1.4, 0);
        st.add(t);
      }
      const top = cyl(M.blue, 0.022, 0.12, [0.1, 0.285, 0], 'y', 10);
      top.rotation.z = -1.4;
      st.add(top);
      st.position.y = 0.0;
      flat(m, st);
    },
    use: (m) => {
      const st = new THREE.Group();
      st.add(box(M.white, [0.24, 0.2, 0.008], [0, 0.17, -0.01]));
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 3; j++) {
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.white);
          b.rotation.x = Math.PI / 2;
          b.position.set(-0.084 + i * 0.056, 0.11 + j * 0.06, -0.006);
          st.add(b);
        }
      flat(m, st);
    },
    cut: (m) => {
      const st = new THREE.Group();
      st.add(box(M.green, [0.26, 0.07, 0.13], [0, 0.085, 0]));
      for (const x of [-0.08, 0.08]) for (const z of [-0.07, 0.07]) st.add(cyl(M.rubber, 0.035, 0.02, [x, 0.053, z], 'z', 12));
      st.add(box(M.steelDark, [0.012, 0.06, 0.12], [0.045, 0.15, 0]));
      st.add(box(M.woodDark, [0.04, 0.045, 0.09], [-0.035, 0.14, 0]));
      st.rotation.y = 0.35;
      st.position.y = 0.035;
      flat(m, st);
    },
    rev: (m) => {
      const st = new THREE.Group();
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.24, 18, 1, true), M.glass);
      glass.position.y = 0.17;
      // 안쪽에 붙인 라벨: 뒤쪽 벽 안에 붙여, 앞쪽 유리 너머로 안쪽 면이 보인다
      const inner = c.P.get('iv:labelInner', () => new THREE.MeshStandardMaterial({ color: 0xc8483a, roughness: 0.7, side: THREE.BackSide }));
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.09, 18, 1, true, Math.PI * 0.6, Math.PI * 0.8), inner);
      label.position.y = 0.16;
      st.add(glass, cyl(M.blue, 0.028, 0.04, [0, 0.31, 0], 'y', 12), label);
      flat(m, st);
    }
  };
  SEVEN_Q.forEach((q, k) => {
    const a = ang(k);
    const holder = new THREE.Group();
    holder.position.set(Math.sin(a) * 0.45, 0.11, Math.cos(a) * 0.45);
    holder.rotation.y = a;
    const tmp = new THREE.Group();
    minis[q.key](tmp);
    holder.add(...tmp.children);
    flat(car, holder);
  });

  // ── 문 안 이름 판(한 아틀라스·한 판) ──
  const insideTex = canvasTex(1024, 640, (q) => {
    SEVEN_Q.forEach((s7, k) => {
      const x = (k % 2) * 512;
      const y = Math.floor(k / 2) * 160;
      q.fillStyle = '#fffaf0';
      roundRect(q, x + 4, y + 4, 504, 152, 16);
      q.fill();
      q.fillStyle = DOOR_COL[k]!;
      q.fillRect(x + 4, y + 4, 504, 14);
      q.fillStyle = '#231c15';
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      fit(q, SEVEN.inside[s7.key], x + 256, y + 86, 470, 52, 2);
    });
  });
  const plates = SEVEN_Q.map((_, k) => {
    const geo = new THREE.PlaneGeometry(0.42, 0.13);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ((k % 2) + uv.getX(i)) / 2, 1 - (Math.floor(k / 2) + 1 - uv.getY(i)) / 4);
    geo.translate(0, 0.13, 0.575);
    geo.rotateY(ang(k));
    return geo;
  });
  const plateMesh = new THREE.Mesh(mergeGeometries(plates, false)!, new THREE.MeshBasicMaterial({ map: insideTex, color: 0xdddddd, toneMapped: false }));
  car.add(plateMesh);
  rigid([car], [plateMesh]);

  // ── 문 일곱 ──
  const nameTex = canvasTex(1024, 1024, (q) => {
    SEVEN_Q.forEach((s7, k) => {
      const x = (k % 2) * 512;
      const y = Math.floor(k / 2) * 256;
      q.fillStyle = DOOR_COL[k]!;
      roundRect(q, x + 8, y + 8, 496, 240, 26);
      q.fill();
      q.fillStyle = '#fffaf0';
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      fit(q, s7.name, x + 256, y + 132, 470, 92, 2);
    });
    // 남는 칸: 문 나무 색과 손잡이 색(문 하나를 한 메시로 그리려고)
    q.fillStyle = '#d8b483';
    q.fillRect(512, 768, 256, 256);
    q.fillStyle = '#b98f3a';
    q.fillRect(768, 768, 256, 256);
  });
  const doorM = new THREE.MeshStandardMaterial({ map: nameTex, roughness: 0.6, emissive: 0xffffff, emissiveMap: nameTex, emissiveIntensity: 0.18 });
  const patch = (geo: THREE.BufferGeometry, u: number): THREE.BufferGeometry => {
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u, 0.125);
    return geo;
  };
  const doors = SEVEN_Q.map((_, k) => {
    const a = ang(k);
    const holder = new THREE.Group();
    holder.position.set(Math.sin(a) * R, 0.05, Math.cos(a) * R);
    holder.rotation.y = a;
    const hinge = new THREE.Group();
    hinge.position.x = -DW / 2;
    const panel = patch(new THREE.BoxGeometry(DW, DH, 0.024), 0.625);
    panel.translate(DW / 2, DH / 2, 0);
    const name = new THREE.PlaneGeometry(0.42, 0.21);
    const uv = name.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ((k % 2) + uv.getX(i)) / 2, 1 - (Math.floor(k / 2) + 1 - uv.getY(i)) / 4);
    name.translate(DW / 2, DH * 0.64, 0.0135);
    const grip = patch(new THREE.SphereGeometry(0.022, 10, 8), 0.875);
    grip.translate(DW - 0.06, DH * 0.3, 0.03);
    hinge.add(new THREE.Mesh(mergeGeometries([panel, name, grip], false)!, doorM));
    holder.add(hinge);
    car.add(holder);
    holder.userData.door = k;
    return { holder, hinge, open: 0, to: 0 };
  });

  // ── 회전 손잡이(앞 오른쪽) ──
  const crank = new THREE.Group();
  crank.position.set(0.62, 0.1, 0.68);
  const wheel = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.014, 8, 26), M.red);
  wheel.add(rim, box(M.red, [0.17, 0.018, 0.018], [0, 0, 0]), box(M.red, [0.018, 0.17, 0.018], [0, 0, 0]), cyl(M.brass, 0.018, 0.07, [0.09, 0, 0.035], 'z', 10));
  rigid([wheel]);
  wheel.position.y = 0.04;
  settle(c, g, box(M.woodDark, [0.04, 0.14, 0.04], [0.62, 0.07, 0.65]));
  crank.add(wheel);
  const crankHit = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  crankHit.position.y = 0.04;
  crank.add(crankHit);
  g.add(crank);

  // ── 질문 판 ──
  settle(c, g, box(M.woodDark, [0.04, 1.0, 0.04], [-0.55, 0.5, -0.9]), box(M.woodDark, [0.04, 1.0, 0.04], [0.55, 0.5, -0.9]));
  let shown = -1;
  let easy = true;
  const board = new Board(
    1024,
    300,
    1.36,
    0.4,
    (q, w, h) => {
      q.fillStyle = '#2f2418';
      roundRect(q, 0, 0, w, h, 26);
      q.fill();
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      if (shown < 0) {
        q.fillStyle = '#fbf3e4';
        q.font = `900 70px ${FONT}`;
        q.fillText(SEVEN.title, w / 2, h / 2);
        return;
      }
      const s7 = SEVEN_Q[shown]!;
      q.fillStyle = '#ffd27a';
      q.font = `900 64px ${FONT}`;
      q.fillText(easy ? `${s7.name}(${s7.word})` : s7.name, w / 2, 66);
      q.fillStyle = '#fbf3e4';
      fit(q, s7.q, w / 2, 190, w - 70, 56, 2);
    },
    0.85
  );
  board.mesh.position.set(0, 1.1, -0.87);
  g.add(board.mesh);

  const small = new TagBag(0.06);
  small.add(SEVEN.tags.doors, [-0.92, 0.34, 0.5], { color });
  small.add(SEVEN.tags.handle, [0.86, 0.3, 0.82], { color });
  small.add(SEVEN.tags.board, [0, 1.38, -0.86], { color });
  small.add(SEVEN.tags.pole, [0.3, DH + 0.5, 0], { color });
  small.flush(g, 'iv:seven:tags');

  // ── 상태·체험 ──
  const marker = new Marker(0.07);
  const tl = new Timeline();
  const done = SEVEN_Q.map(() => false);
  let sel = -1;
  let badQ = -1;
  let demo = false;
  let fast = 1;
  let turn = 0;
  let turnTo = 0;
  let ui: { res: ResLine; names: HTMLElement; qs: HTMLElement; level: { set(i: number): void } } | null = null;
  let stopPick: (() => void) | null = null;

  const face = (k: number): void => {
    let a = -ang(k);
    while (a - turn > Math.PI) a -= Math.PI * 2;
    while (a - turn < -Math.PI) a += Math.PI * 2;
    turnTo = a;
  };
  const paint = (): void => {
    board.redraw();
    if (!ui) return;
    ui.names.replaceChildren();
    SEVEN_Q.forEach((s7, k) => {
      const b = el('button', done[k] ? 'good' : k === sel ? 'sel' : '', easy ? `${s7.name} (${s7.word})` : s7.name);
      b.type = 'button';
      b.addEventListener('click', () => pick(k));
      ui!.names.appendChild(b);
    });
    ui.qs.replaceChildren();
    Q_ORDER.forEach((k) => {
      const s7 = SEVEN_Q[k]!;
      const b = el('button', done[k] ? 'done' : k === badQ ? 'bad' : '', s7.q);
      b.type = 'button';
      if (done[k]) b.appendChild(el('small', '', s7.name));
      b.addEventListener('click', () => answer(k));
      ui!.qs.appendChild(b);
    });
  };
  const pick = (k: number): void => {
    if (done[k]) {
      shown = k;
      face(k);
      paint();
      return;
    }
    sel = k;
    badQ = -1;
    marker.hide();
    ui?.res.set('info', T.intro);
    paint();
  };
  const answer = (k: number): void => {
    if (done[k]) return;
    if (sel < 0) {
      ui?.res.set('info', T.intro);
      return;
    }
    const a = SEVEN_Q[sel]!.key;
    const b = SEVEN_Q[k]!.key;
    if (sel !== k) {
      const is = (x: SevenKey, y: SevenKey): boolean => (a === x && b === y) || (a === y && b === x);
      const m = is('sub', 'mod') ? T.swapMod : is('rev', 'cut') ? T.revCut : T.other;
      badQ = k;
      face(sel);
      marker.at(g, [0, DH * 0.5, R + 0.05]);
      ui?.res.set('bad', m.what, m.why);
      paint();
      return;
    }
    done[k] = true;
    sel = -1;
    badQ = -1;
    shown = k;
    marker.hide();
    face(k);
    doors.forEach((d, i) => (d.to = i === k ? 1 : 0));
    if (done.every(Boolean)) ui?.res.set('ok', T.ok);
    else ui?.res.set('info', `${SEVEN_Q[k]!.name}: ${SEVEN_Q[k]!.q}`);
    paint();
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    sel = -1;
    badQ = -1;
    shown = -1;
    done.fill(false);
    for (const d of doors) d.to = 0;
    turnTo = 0;
    turn = turn % (Math.PI * 2);
    marker.hide();
    ui?.res.set('', '');
    paint();
  };
  const runDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    SEVEN_Q.forEach((_, k) => {
      tl.add(0.7, () => pick(k));
      tl.add(0.9, () => answer(k));
    });
    tl.add(0.5, () => (demo = false));
  };
  const level = (i: number): void => {
    easy = i === 0;
    ui?.level.set(i);
    paint();
  };
  const hook = {
    state: () => ({ easy, sel, done: [...done], shown, demo, turn: +turn.toFixed(2), open: doors.map((d) => +d.open.toFixed(2)), kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '', marker: marker.mesh.visible }),
    pick,
    answer,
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
    title: SEVEN.title,
    line: SEVEN.line,
    desc: [...SEVEN.desc],
    view: frontView(f, 2.5, 1.75, 0.55),
    build: (_x, p) => {
      const lv = levelRow(p, T.easy, T.normal, (e) => level(e ? 0 : 1));
      p.text(T.intro, 'mk-exp-note');
      const res = resultLine(p.body);
      const names = el('div', 'iv-pick');
      const qs = el('div', 'iv-cards');
      p.body.append(names, qs);
      row(p.body, [
        [UI.demo, runDemo],
        [UI.reset, reset]
      ]);
      ui = { res, names, qs, level: lv };
      easy = true;
      reset();
      stopPick = pickOn(c, [...doors.map((d) => d.holder), crankHit], (hit) => {
        if (hit.object === crankHit) {
          turnTo -= ang(1);
          return;
        }
        let o: THREE.Object3D | null = hit.object;
        while (o && o.userData.door === undefined) o = o.parent;
        if (o) pick(o.userData.door as number);
      });
      setHook('__ideaSeven', hook);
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
      setHook('__ideaSeven', null);
    }
  });

  return {
    update(dt0) {
      const dt = dt0 * fast;
      const before = turn;
      turn = ease(turn, turnTo, dt, 4);
      car.rotation.y = turn;
      wheel.rotation.z -= (turn - before) * 3;
      for (const d of doors) {
        d.open = ease(d.open, d.to, dt, 5);
        d.hinge.rotation.y = -d.open * 1.75;
      }
    },
    dispose() {
      exp.exit();
      setHook('__ideaSeven', null);
    }
  };
}
