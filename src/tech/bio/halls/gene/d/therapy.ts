// gene-therapy — 뒤쪽: 두 갈래 길(몸 밖에서 고쳐 넣기 / 몸속에 직접 넣기)이 끝까지 이어진 화살 위로 알갱이가 흐른다. 앞쪽: 사람 카드 셋과 맞춤 열쇠 셋.
// 열쇠는 유전 정보 무늬와 몸 상태 색이 모두 맞아야 한다. 보통에서는 무늬가 같은 사람이 둘이라 몸 상태까지 살펴야 한다. 병·약 이름과 치료 효과는 쓰지 않는다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, ease, el, txt, D_COLOR, GENE, OK_GREEN } from '../common';
import { EXP, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, Dots, Lab, Match, Order, Plates, addRow, along, boxG, cylG, paint, rodG, sphG, stage } from '../kit';
import { css, roundRect } from '../../../../../musk/kit/text';

const D = EXP.therapy;
const T = STATIONS['gene-therapy'];
/** 무늬 0 둥근 · 1 세모 · 2 네모 / 몸 상태 색 0 파랑 · 1 주황 */
type Need = [number, number];
const PEOPLE: Need[][] = [[[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [2, 0]]];
const TINT = [0x2f6fd0, 0xe07a2c];
/** 카드 단추에 보이는 차례 */
const OA = [0, 1, 2];
const OB = [2, 0, 1];
const OC = [1, 2, 0];

const PX = [-0.92, -0.42, 0.08];
const KX = [0.58, 0.86, 1.14];

/** 무늬 하나 그리기 */
function shape(q: CanvasRenderingContext2D, k: number, x: number, y: number, r: number): void {
  q.beginPath();
  if (k === 0) q.arc(x, y, r, 0, 7);
  else if (k === 1) {
    q.moveTo(x, y - r * 1.1);
    q.lineTo(x + r * 1.05, y + r * 0.8);
    q.lineTo(x - r * 1.05, y + r * 0.8);
    q.closePath();
  } else q.rect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76);
  q.fill();
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  const M = c.M;
  // ── 뒤쪽: 사람 둘과 두 갈래 길 ──
  const person = (x: number, z: number, col: number): THREE.BufferGeometry[] => [paint(col, new THREE.CapsuleGeometry(0.085, 0.16, 8, 22).scale(1, 1, 0.7).translate(x, 0.2, z)), paint(0xe0b48c, sphG(0.062, x, 0.44, z, 20)), paint(0x4a3a2e, new THREE.SphereGeometry(0.066, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.45).translate(x, 0.446, z - 0.006)), paint(0xcfc4de, cylG(0.13, 0.02, 'y', x, 0.01, z, 28))];
  const Z = -0.42;
  const A = -0.92; // 몸 밖 갈래의 사람
  const B = 0.62; // 몸속 갈래의 사람
  const DISH: Pt = [-0.28, 0.5, Z];
  const outP: Pt[] = [[A + 0.09, 0.26, Z + 0.07], [A + 0.24, 0.42, Z + 0.07], [A + 0.36, 0.52, Z + 0.07], [DISH[0] - 0.1, 0.52, Z + 0.07]];
  const backP: Pt[] = [[DISH[0], 0.44, Z + 0.07], [DISH[0] - 0.06, 0.26, Z + 0.07], [DISH[0] - 0.22, 0.17, Z + 0.07], [A + 0.12, 0.17, Z + 0.07]];
  const inP: Pt[] = [[1.12, 0.5, Z + 0.07], [1.0, 0.44, Z + 0.07], [0.84, 0.3, Z + 0.07], [B + 0.11, 0.24, Z + 0.07]];
  const road = (p: Pt[]): THREE.BufferGeometry[] => {
    const out: THREE.BufferGeometry[] = [];
    for (let i = 1; i < p.length; i++) out.push(rodG(p[i - 1]!, p[i]!, 0.009, 8), sphG(0.009, ...p[i]!, 8));
    const [a, b] = [p[p.length - 2]!, p[p.length - 1]!];
    out.push(new THREE.ConeGeometry(0.03, 0.07, 14).rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2).translate(...b));
    return out;
  };
  st.put(
    ...person(A, Z, 0x6fa3dc),
    ...person(B, Z, 0x9a86cc),
    paint(D_COLOR, ...road(outP), ...road(backP)),
    paint(0xb8743a, ...road(inP)),
    // 몸 밖에서 고치는 접시
    paint(0xdfe9f2, cylG(0.13, 0.03, 'y', DISH[0], 0.44, Z, 32), cylG(0.018, 0.43, 'y', DISH[0], 0.215, Z, 12), cylG(0.08, 0.02, 'y', DISH[0], 0.01, Z, 24)),
    paint(0xf6dcc0, cylG(0.115, 0.008, 'y', DISH[0], 0.459, Z, 32)),
    // 직접 넣는 유전자를 담은 그릇
    paint(0xe9e2f2, cylG(0.055, 0.14, 'y', 1.14, 0.52, Z, 22), cylG(0.016, 0.45, 'y', 1.14, 0.225, Z, 12), cylG(0.075, 0.02, 'y', 1.14, 0.01, Z, 24)),
    paint(GENE, cylG(0.057, 0.05, 'y', 1.14, 0.5, Z, 22)),
    // 카드 받침
    paint(0xcfc4de, boxG(1.56, 0.02, 0.34, -0.42, 0.01, 0.42), boxG(0.86, 0.02, 0.34, 0.86, 0.01, 0.42))
  );
  tg(T.labels.out!, -0.6, 0.72, Z + 0.02);
  tg(T.labels.in!, 0.86, 0.72, Z + 0.02);
  D.plates.forEach((t, i) => tg(t, [-0.78, DISH[0] + 0.26, -0.58][i]!, [0.6, 0.5, 0.3][i]!, Z + 0.12));

  const cells = new Dots(g, sphG(0.03, 0, 0, 0, 14), M.inst, 6);
  const genes = new Dots(g, new THREE.CapsuleGeometry(0.011, 0.034, 4, 10), M.inst, 4);
  for (let i = 0; i < 4; i++) genes.color(i, GENE);
  const [pOut, pBack, pIn] = [along(outP), along(backP), along(inP)];

  // ── 앞쪽: 사람 카드와 열쇠 ──
  const cards = new Plates(g, 3, 0.42, 0.42, (q, i, w, h) => {
    const [k, col] = PEOPLE[lab?.easy === false ? 1 : 0]![i]!;
    const ok = !!match?.done[i];
    q.fillStyle = css(ok ? OK_GREEN : match?.sel === i ? 0xf2c230 : D_COLOR);
    q.fillRect(0, 0, w, h);
    q.fillStyle = '#fbf8fd';
    roundRect(q, 9, 9, w - 18, h - 18, 10);
    q.fill();
    txt(q, D.who[i]!, w / 2, 44, 42, '#2b2040', 'center', 900, w - 30);
    txt(q, D.gene, 20, 122, 30, '#4a4258', 'left', 800, w * 0.55);
    q.fillStyle = '#2b2040';
    shape(q, k, w - 58, 122, 26);
    txt(q, D.state, 20, 206, 30, '#4a4258', 'left', 800, w * 0.55);
    q.fillStyle = css(TINT[col]!);
    roundRect(q, w - 92, 182, 68, 48, 12);
    q.fill();
  }, -0.35);
  const keys = new Plates(g, 3, 0.25, 0.38, (q, i, w, h) => {
    const [k, col] = PEOPLE[lab?.easy === false ? 1 : 0]![i]!;
    q.fillStyle = '#efe9f6';
    q.fillRect(0, 0, w, h);
    q.fillStyle = css(TINT[col]!);
    q.beginPath();
    q.arc(w / 2, 76, 58, 0, 7);
    q.fill();
    q.fillRect(w / 2 - 13, 120, 26, 104);
    q.fillRect(w / 2, 164, 38, 20);
    q.fillRect(w / 2, 200, 30, 20);
    q.fillStyle = '#ffffff';
    shape(q, k, w / 2, 76, 30);
  }, -0.35);
  const put = (): void => {
    for (let i = 0; i < 3; i++) {
      cards.to(i, [PX[i]!, 0.2, 0.42]);
      // 이어진 열쇠는 작아져 그 사람 카드 바로 앞에 선다(카드의 무늬와 색을 가리지 않는다)
      if (match?.done[i]) keys.to(i, [PX[i]!, 0.1, 0.7]);
      else keys.to(i, [KX[OC.indexOf(i)]!, 0.2, 0.42]);
    }
  };

  // ── 체험 ──
  let routeOk = false;
  const order = new Order(3, () => D.order, () => lab.user(), () => {
    routeOk = false;
  });
  /** 둘 다 마쳤으면 성공, 아니면 아직 남은 일을 알려 준다 */
  const both = (text: string): void => {
    if (routeOk && match.all()) return lab.win(`${text} ${D.ok}`);
    lab.res?.set('info', text + (match.all() ? D.keyFirst : match.done.some(Boolean) ? D.keyMore : D.orderMore));
  };
  const check = (): void => {
    if (!order.full()) return void lab.res?.set('info', UI.putAll);
    if (order.right()) {
      routeOk = true;
      return both(D.orderOk);
    }
    const at = (i: number): number => order.slots.indexOf(i);
    lab.res?.set('bad', at(0) > at(1) || at(0) > at(2) ? D.orderBad[0]! : D.orderBad[1]!);
  };
  const need = (): Need[] => PEOPLE[lab.easy ? 0 : 1]!;
  const match: Match = new Match(
    [0, 1, 2],
    () => lab.user(),
    (a, b, ok) => {
      cards.redraw();
      put();
      if (a < 0) return void lab.res?.set('info', UI.pickFirst);
      if (!ok) return void lab.res?.set('bad', need()[a]![0] === need()[b]![0] ? D.keyBadColor : D.keyBad);
      both(fill(D.keyOk, { 사람: D.who[a]! }));
    },
    (a) => {
      cards.redraw();
      lab.res?.set('info', fill(D.picked[0]!, { 사람: D.who[a]! }));
    },
    () => lab.shown
  );
  let keyBtns: HTMLElement[] = [];
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', D.note],
    view: { pos: W(0.05, 1.65, 2.5), target: W(0.05, 0.22, 0.08) },
    bubbleY: st.top + 1.35,
    controls: (p) => {
      order.ui(p.body, D.orderT, 'card', [1, 2, 0]);
      addRow(p, btn(UI.check, 'check', () => (lab.user(), check()), 'mk-btn mk-btn-primary'));
      const h = p.body.appendChild(el('div'));
      match.ui(h, D.people, D.who, OA, D.keys, D.key, OB);
      keyBtns = [0, 1, 2].map((i) => h.querySelector<HTMLElement>(`[data-k="b${i}"]`)!);
    },
    reset: () => {
      order.clear();
      match.clear();
      routeOk = false;
      keyBtns.forEach((b, i) => (b.textContent = (lab.easy ? D.key : D.keyN)[i]!));
      cards.redraw();
      keys.redraw();
      put();
    },
    demo: () => {
      [0, 1, 2].forEach((i) => lab.after(1 + i * 1.1, () => order.put(i)));
      lab.after(4.6, check);
      [0, 1, 2].forEach((i) => {
        lab.after(7 + i * 2.6, () => match.pick(i));
        lab.after(8.3 + i * 2.6, () => match.try(i, i));
      });
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      keyBtns = [];
    }
  });
  lab.reset();
  cards.snap();
  keys.snap();

  let glow = 0;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      cards.update(d);
      keys.update(d);
      keys.meshes.forEach((m, i) => m.scale.setScalar(ease(m.scale.x, match.done[i] ? 0.5 : 1, d, 6)));
      glow = ease(glow, 1, d, 1);
      // 몸 밖 갈래: 꺼낸 세포(살구빛) → 접시에서 고침 → 초록 표시가 든 세포가 되돌아감
      for (let i = 0; i < 6; i++) {
        const k = (t * 0.09 + i / 6) % 1;
        const p: Pt = k < 0.42 ? pOut(k / 0.42) : k < 0.56 ? [DISH[0] - 0.1 + ((k - 0.42) / 0.14) * 0.1, 0.5 + Math.sin(((k - 0.42) / 0.14) * Math.PI) * 0.04, Z + 0.08] : pBack((k - 0.56) / 0.44);
        cells.set(i, p[0], p[1], p[2], glow);
        cells.color(i, k < 0.49 ? 0xf0a58c : 0x5fbf86);
      }
      cells.flush();
      // 몸속 갈래: 유전자가 곧바로 몸으로 간다
      for (let i = 0; i < 4; i++) {
        const p = pIn((t * 0.14 + i / 4) % 1);
        genes.set(i, p[0], p[1], p[2], glow, t + i);
      }
      genes.flush();
    },
    dispose: () => lab.dispose()
  };
}
