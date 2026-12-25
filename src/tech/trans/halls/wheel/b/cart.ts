// wheel-korea-cart 우리나라의 수레와 가마(작업자 b/) — 네모 받침 위 뒷줄에 탈것 넷(손수레·두 바퀴 달구지·네 바퀴 달구지·가마)을 섞어 세우고, 앞줄에 쓰임 자리 넷 판을 깐다.
// 조작: 탈것 카드(또는 탈것을 눌러) 고르기 → 알맞은 자리 누르기. 맞으면 탈것이 그 자리로 굴러가 머물고, 틀리면 다녀와서 제자리로 돌아온다. 넷을 모두 놓으면 성공.
// 쉬움: 카드에 설명 일부(hints)가 붙고 다음 카드가 반짝인다. 보통: 카드 이름만. 시범 보기: 카드가 차례로 제자리에 놓인다.
// 갈래: 맞는 자리(까닭 글 reasons[카드]) / 틀린 자리(같은 까닭 글, 붉은 고리) / 넷 모두 놓음(success).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, Exp, addStation, boxPlinth, light, rigid, el, btn, resultLine, levelRow, infoInto, Marker, setHook, pickOn, tag, B_COLOR } from '../common';
import { CART, UI } from '../data';
import type { Slot } from '../zone';
import { frameOf, bake, wheelDisc, viewOf } from './local';

const H = 0.8;
const HOME_Z = -0.42;
const PAD_Z = 0.32;
const SLOT_X = [-0.975, -0.325, 0.325, 0.975];
/** 카드(0 손수레 · 1 두 바퀴 · 2 네 바퀴 · 3 가마)가 처음 서는 뒷줄 칸 — 일부러 섞는다 */
const HOME_SLOT = [2, 3, 1, 0];

interface Vehicle {
  g: THREE.Group;
  spin: THREE.Group[];
  R: number;
  label: THREE.Mesh;
  part: THREE.Mesh | null;
}

export function buildCart(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const f = frameOf(c, s);
  boxPlinth(c, f.X, f.Z, 1.45, 0.9, H, true, M.glowB, s.yaw);
  const L = CART.labels;
  const E = CART.exp;

  // ── 정적: 쓰임 자리 판 넷 + 이름표 ──
  const st = new THREE.Group();
  f.root.add(st);
  const padNames = E.places;
  for (let j = 0; j < 4; j++) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.016, 0.6), M.stoneDark);
    pad.position.set(SLOT_X[j]!, H + 0.008, PAD_Z);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.012, 0.025), M.glowB);
    edge.position.set(SLOT_X[j]!, H + 0.012, PAD_Z + 0.31);
    st.add(pad, edge);
    f.tag(tags, padNames[j]!, SLOT_X[j]!, H + 0.02, j % 2 === 0 ? 0.74 : 0.86, B_COLOR, 1.15);
  }
  // 뒷줄 받침판
  const strip = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.014, 0.62), M.woodDark);
  strip.position.set(0, H + 0.007, HOME_Z);
  st.add(strip);
  bake(c, f, st);

  // ── 탈것 넷(움직임) ──
  const vehicles: Vehicle[] = [];
  const mk = (k: number): Vehicle => {
    const g = new THREE.Group();
    const spin: THREE.Group[] = [];
    let R = 0.14;
    const rods = (list: [[number, number, number], [number, number, number]][], mat: THREE.Material, r = 0.012): void => {
      for (const [a, b] of list) {
        const va = new THREE.Vector3(...a);
        const vb = new THREE.Vector3(...b);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, va.distanceTo(vb), 6), mat);
        m.position.copy(va).add(vb).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
        g.add(m);
      }
    };
    const wheelPair = (R0: number, z: number, xs: number[], tyre: boolean): void => {
      const sp = new THREE.Group();
      sp.position.set(0, R0, z);
      for (const x of xs) {
        const w = wheelDisc(c, R0, tyre);
        w.position.x = x;
        sp.add(w);
      }
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, Math.abs(xs[0]!) * 2, 6), M.oak);
      axle.rotation.z = Math.PI / 2;
      sp.add(axle);
      rigid([sp]);
      g.add(sp);
      spin.push(sp);
    };
    let part: THREE.Mesh | null = null;
    if (k === 0) {
      // 손수레: 바퀴 하나(앞), 짐칸, 손잡이 둘
      R = 0.1;
      wheelPair(0.1, 0.16, [0], false);
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.3), M.woodLight);
      tray.position.set(0, 0.17, 0.04);
      const sideA = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.02), M.wood);
      sideA.position.set(0, 0.2, 0.19);
      const sideB = sideA.clone();
      sideB.position.z = -0.11;
      g.add(tray, sideA, sideB);
      rods(
        [
          [[-0.09, 0.19, -0.08], [-0.095, 0.24, -0.36]],
          [[0.09, 0.19, -0.08], [0.095, 0.24, -0.36]],
          [[-0.09, 0.17, -0.12], [-0.09, 0.0, -0.2]],
          [[0.09, 0.17, -0.12], [0.09, 0.0, -0.2]]
        ],
        M.woodDark
      );
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.12), M.rope);
      bag.position.set(0, 0.24, 0.02);
      g.add(bag);
    } else if (k === 1 || k === 2) {
      const four = k === 2;
      R = four ? 0.09 : 0.14;
      if (four) {
        wheelPair(0.09, -0.15, [-0.2, 0.2], true);
        wheelPair(0.09, 0.14, [-0.2, 0.2], true);
      } else wheelPair(0.14, 0, [-0.2, 0.2], true);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, four ? 0.5 : 0.36), M.woodLight);
      bed.position.set(0, four ? 0.16 : 0.2, 0);
      const wl = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, four ? 0.5 : 0.36), M.wood);
      wl.position.set(-0.16, four ? 0.2 : 0.24, 0);
      const wr = wl.clone();
      wr.position.x = 0.16;
      g.add(bed, wl, wr);
      const y0 = four ? 0.16 : 0.2;
      const zf = four ? 0.25 : 0.18;
      rods(
        [
          [[-0.1, y0, 0], [-0.1, y0 - 0.02, zf + 0.2]],
          [[0.1, y0, 0], [0.1, y0 - 0.02, zf + 0.2]]
        ],
        M.woodDark
      );
      const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.025), M.woodDark);
      yoke.position.set(0, y0 - 0.02, zf + 0.2);
      g.add(yoke);
      if (!four) {
        const sack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.18), M.rope);
        sack.position.set(0, 0.27, -0.02);
        g.add(sack);
      } else {
        const sack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.2), M.rope);
        sack.position.set(0, 0.23, 0.0);
        const sack2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.14), M.stone);
        sack2.position.set(0, 0.23, -0.17);
        g.add(sack, sack2);
      }
      part = tag(four ? L.tyre : L.shaft, 0.06, B_COLOR);
      part.position.set(0, 0.1, four ? 0.52 : 0.44);
      part.rotation.x = -0.6;
    } else {
      // 가마: 집 모양 몸통 + 지붕 + 가마채 둘(받침대 위에 올려 둠)
      R = 0.1;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.17, 0.22), M.paper);
      body.position.set(0, 0.21, 0);
      const trimA = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.24), M.red);
      trimA.position.set(0, 0.125, 0);
      const trimB = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.24), M.red);
      trimB.position.set(0, 0.295, 0);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.11, 4), M.woodDark);
      roof.rotation.y = Math.PI / 4;
      roof.position.set(0, 0.36, 0);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.01), M.red);
      door.position.set(0, 0.2, 0.116);
      g.add(body, trimA, trimB, roof, door);
      rods(
        [
          [[-0.09, 0.09, -0.34], [-0.09, 0.09, 0.34]],
          [[0.09, 0.09, -0.34], [0.09, 0.09, 0.34]]
        ],
        M.wood,
        0.014
      );
      for (const z of [-0.18, 0.18]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.03), M.woodDark);
        leg.position.set(0, 0.04, z);
        g.add(leg);
      }
      part = tag(L.poles, 0.06, B_COLOR);
      part.position.set(0, 0.1, 0.44);
      part.rotation.x = -0.6;
    }
    // 이름표(함께 움직인다): 이웃과 겹치지 않게 홀짝으로 높이를 달리 한다
    const name = [L.handcart, L.two, L.four, L.gama][k]!;
    const label = tag(name, 0.075, B_COLOR);
    label.position.set(0, 0.52 + (k % 2) * 0.16, 0.02);
    rigid([g], [...spin, label, ...(part ? [part] : [])]);
    g.add(label);
    if (part) g.add(part);
    g.position.set(SLOT_X[HOME_SLOT[k]!]!, H + 0.014, HOME_Z);
    f.root.add(g);
    return { g, spin, R, label, part };
  };
  for (let k = 0; k < 4; k++) vehicles.push(mk(k));

  light(c, f.W(0, 5.4, 2.2), [f.X, H, f.Z], { intensity: 150, angle: 0.36 });

  // ── 상태 ──
  const marker = new Marker(0.1);
  type Mv = { from: THREE.Vector3; to: THREE.Vector3; t: number; pe: number; dur: number; then: 'stay' | 'back' | 'wait'; wait: number };
  const mv: (Mv | null)[] = [null, null, null, null];
  const placed: boolean[] = [false, false, false, false];
  const home = (k: number): THREE.Vector3 => new THREE.Vector3(SLOT_X[HOME_SLOT[k]!]!, H + 0.014, HOME_Z);
  let sel = -1;
  let easy = true;
  let fast = 1;
  let demo = -1;
  let demoT = 0;
  let lastResult = '';
  let ui: { res: ReturnType<typeof resultLine>; cards: HTMLButtonElement[]; places: HTMLButtonElement[]; count: HTMLElement } | null = null;
  let unpick: (() => void) | null = null;

  const nPlaced = (): number => placed.filter(Boolean).length;
  const paint = (): void => {
    if (!ui) return;
    ui.cards.forEach((b, k) => {
      b.textContent = easy ? `${E.cards[k]} · ${E.hints[k]}` : E.cards[k]!;
      b.classList.toggle('sel', k === sel);
      b.classList.toggle('done', placed[k]!);
      b.classList.toggle('wh-blink', easy && sel < 0 && k === placed.findIndex((p) => !p));
    });
    ui.places.forEach((b) => b.classList.toggle('wh-blink', easy && sel >= 0));
    ui.count.textContent = `${nPlaced()} / 4`;
  };
  const choose = (k: number): void => {
    if (placed[k] || mv[k]) return;
    sel = sel === k ? -1 : k;
    paint();
  };
  const place = (k: number, j: number): void => {
    if (placed[k] || mv[k]) return;
    const ok = j === k;
    const g = vehicles[k]!.g;
    const to = new THREE.Vector3(SLOT_X[j]!, H + 0.02, ok ? PAD_Z : 0.0);
    mv[k] = { from: g.position.clone(), to, t: 0, pe: 0, dur: 1.0, then: ok ? 'stay' : 'back', wait: 0 };
    sel = -1;
    marker.hide();
    const why = ok ? E.reasons[k]! : `${E.wrong} ${E.reasons[k]!}`;
    lastResult = why;
    if (ok) {
      placed[k] = true;
      if (nPlaced() === 4) {
        lastResult = E.success;
        setTimeout(() => ui?.res.set('ok', E.success), 1000 / fast);
        ui?.res.set('ok', why);
      } else ui?.res.set('ok', why);
    } else {
      ui?.res.set('bad', why);
      marker.at(f.root, [SLOT_X[j]!, H + 0.03, PAD_Z], 0, true);
    }
    paint();
  };
  const reset = (): void => {
    for (let k = 0; k < 4; k++) {
      mv[k] = null;
      placed[k] = false;
      const v = vehicles[k]!;
      v.g.position.copy(home(k));
      v.g.rotation.y = 0;
      if (v.part) v.part.visible = true;
    }
    sel = -1;
    demo = -1;
    lastResult = '';
    marker.hide();
    ui?.res.set('', '');
    paint();
  };

  const exp = new Exp({
    title: CART.title,
    line: CART.line,
    desc: CART.desc,
    view: viewOf(s, H, 3.6, 2.1, 0.3),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, pp: ExpPanel) => {
      easy = true;
      pp.text(E.how);
      levelRow(pp, E.easy, E.normal, (e) => {
        easy = e;
        reset();
      });
      const rowC = el('div', 'wh-pick');
      const cards = E.cards.map((_t, k) => {
        const b = el('button', '', _t);
        b.type = 'button';
        b.addEventListener('click', () => choose(k));
        rowC.appendChild(b);
        return b;
      });
      pp.body.appendChild(rowC);
      const rowP = el('div', 'wh-pick');
      const places = E.places.map((t, j) => {
        const b = el('button', '', t);
        b.type = 'button';
        b.addEventListener('click', () => {
          if (sel >= 0) place(sel, j);
          else {
            cards.forEach((cb) => cb.classList.add('wh-blink'));
            setTimeout(paint, 900);
          }
        });
        rowP.appendChild(b);
        return b;
      });
      pp.body.appendChild(rowP);
      const row = el('div', 'wh-row');
      pp.body.appendChild(row);
      btn(row, UI.demo, () => {
        reset();
        demo = 0;
        demoT = 0.4;
        ui?.res.set('info', E.demo);
      });
      btn(row, UI.reset, reset);
      const count = el('div', 'wh-count');
      pp.body.appendChild(count);
      const res = resultLine(pp.body);
      ui = { res, cards, places, count };
      unpick = pickOn(
        c,
        vehicles.map((v) => v.g),
        (hit) => {
          for (let p: THREE.Object3D | null = hit.object; p; p = p.parent) {
            const k = vehicles.findIndex((v) => v.g === p);
            if (k >= 0) return choose(k);
          }
        }
      );
      setHook('__whCart', hook);
      paint();
    },
    after: (_x, pp) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'));
      pp.body.appendChild(n);
      infoInto(pp, { id: CART.id, title: CART.title, line: CART.line, desc: [], six: CART.six, more: CART.more }, B_COLOR);
    },
    exit: () => {
      unpick?.();
      unpick = null;
      ui = null;
      setHook('__whCart', null);
      reset();
    }
  });

  const hook = {
    state: () => ({ sel, placed: [...placed], count: nPlaced(), moving: mv.some(Boolean), result: lastResult, done: nPlaced() === 4 }),
    set fast(v: number) {
      fast = v;
    },
    pick: choose,
    place: (k: number, j: number) => place(k, j),
    demo: () => {
      reset();
      demo = 0;
      demoT = 0.2;
    },
    reset
  };

  addStation(c, { id: CART.id, title: CART.title, pos: [f.X + f.fx * 1.3, f.Z + f.fz * 1.3], exp, reach: 2.6, bubbleY: H + 1.3, verb: '놓아 보기' });

  return {
    update(dt, t) {
      const d = dt * fast;
      marker.update(t);
      // 시범
      if (demo >= 0) {
        demoT -= d;
        if (demoT <= 0 && !mv.some(Boolean)) {
          if (demo < 4) {
            place(demo, demo);
            demo++;
            demoT = 1.5;
          } else demo = -1;
        }
      }
      for (let k = 0; k < 4; k++) {
        const v = vehicles[k]!;
        const m = mv[k];
        const sel1 = sel === k && !m && !placed[k];
        if (m) {
          if (m.wait > 0) {
            m.wait -= d;
            if (m.wait <= 0) {
              m.from = v.g.position.clone();
              m.to = home(k);
              m.t = 0;
              m.pe = 0;
              m.then = 'stay';
            }
            continue;
          }
          m.t = Math.min(1, m.t + d / m.dur);
          const e = m.t * m.t * (3 - 2 * m.t);
          v.g.position.lerpVectors(m.from, m.to, e);
          v.g.position.y += Math.sin(Math.PI * e) * 0.06;
          const dir = m.to.clone().sub(m.from);
          v.g.rotation.y = Math.atan2(dir.x, dir.z === 0 ? 1e-3 : dir.z) * Math.sin(Math.PI * e) * 0.6;
          const run = (dir.length() * (e - m.pe)) / v.R;
          m.pe = e;
          for (const sp of v.spin) sp.rotation.x += run;
          if (v.part) v.part.visible = false;
          if (m.t >= 1) {
            v.g.rotation.y = 0;
            if (m.then === 'back') m.wait = 0.9;
            else {
              mv[k] = null;
              if (v.part) v.part.visible = !placed[k];
            }
          }
        } else {
          v.g.position.y = H + 0.014 + (sel1 ? 0.04 + Math.sin(t * 5) * 0.02 : 0);
        }
      }
    },
    dispose() {
      unpick?.();
      setHook('__whCart', null);
    }
  };
}
