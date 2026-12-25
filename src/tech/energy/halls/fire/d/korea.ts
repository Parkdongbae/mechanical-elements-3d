// fire-korea 「우리나라에 전기가 켜지다」 — 다섯 가지 일(EV1-027~031)을 때 순서대로 고르면 모형의 불이 차례로 켜진다. 끝나면 연도 띠를 끌어 다시 본다.
// 모형: 건청궁 가까운 전등(뒤 왼쪽 기와집) · 회사 건물 · 전차 · 종로 가로등 셋 · 여러 집. 자리와 모양은 단순하게(지도 윤곽 없음).
// 그리기 호출: 등 셋(기와집·가로등 / 창 / 집) 2 + 전차 2 + 이름표.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, el, plinthFor, tag, D_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, LampSet, Lab, SMALL, addStat, boxG, cylG, houseG, localGroup, mergeGeos, rodG, worldOf } from '../kit';

const D = EXP.korea;
const L = STATIONS['fire-korea'].labels;
/** 카드가 보이는 차례(정답 차례 = 번호 차례) */
const SHOW = [3, 0, 4, 2, 1];
const YEARS = [1887, 1898, 1899, 1900, 1961];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowD);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 땅·길 ──
  addStat(c, s, top, [boxG(2.54, 0.02, 1.54, 0, 0.01, 0)], M.stone);
  addStat(c, s, top, [boxG(2.54, 0.006, 0.3, 0, 0.023, 0.2)], M.stoneDark);
  addStat(c, s, top, [boxG(2.5, 0.008, 0.012, 0, 0.029, 0.14), boxG(2.5, 0.008, 0.012, 0, 0.029, 0.26)], M.steelDark);
  // 기와집(뒤 왼쪽): 단 + 기둥 + 벽 + 휘어 오른 지붕
  const PX = -0.82;
  const PZ = -0.42;
  addStat(c, s, top, [boxG(0.72, 0.06, 0.42, PX, 0.05, PZ)], M.stoneDark);
  addStat(c, s, top, [boxG(0.56, 0.2, 0.26, PX, 0.18, PZ)], M.wall);
  const cols: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) for (const z of [-0.16, 0.16]) cols.push(cylG(0.012, 0.22, 'y', PX - 0.3 + i * 0.15, 0.19, PZ + z, 8));
  addStat(c, s, top, cols, M.brick);
  const rf = new THREE.Shape();
  rf.moveTo(-0.3, 0);
  rf.quadraticCurveTo(-0.12, 0.03, -0.02, 0.17);
  rf.lineTo(0.02, 0.17);
  rf.quadraticCurveTo(0.12, 0.03, 0.3, 0);
  rf.lineTo(0.29, -0.025);
  rf.lineTo(-0.29, -0.025);
  rf.closePath();
  const rg = new THREE.ExtrudeGeometry(rf, { depth: 0.84, bevelEnabled: false });
  rg.rotateY(Math.PI / 2);
  rg.translate(PX - 0.42, 0.32, PZ);
  addStat(c, s, top, [rg, boxG(0.86, 0.03, 0.05, PX, 0.5, PZ)], M.roof);
  // 전등 기둥 둘(기와집 앞)
  addStat(c, s, top, [rodG([PX - 0.2, 0.02, PZ + 0.3], [PX - 0.2, 0.27, PZ + 0.3], 0.008), rodG([PX + 0.2, 0.02, PZ + 0.3], [PX + 0.2, 0.27, PZ + 0.3], 0.008)], M.iron);
  // 회사 건물(뒤 가운데)
  addStat(c, s, top, [boxG(0.4, 0.42, 0.3, 0.0, 0.23, -0.44), boxG(0.46, 0.03, 0.36, 0, 0.455, -0.44)], M.brick);
  addStat(c, s, top, [boxG(0.08, 0.14, 0.01, 0, 0.09, -0.286)], M.woodDark);
  // 전차 줄과 기둥
  addStat(c, s, top, [rodG([-1.24, 0.42, 0.2], [1.24, 0.42, 0.2], 0.004), rodG([-1.2, 0.02, 0.38], [-1.2, 0.46, 0.38], 0.01), rodG([-1.2, 0.44, 0.38], [-1.2, 0.44, 0.18], 0.008), rodG([1.2, 0.02, 0.38], [1.2, 0.46, 0.38], 0.01), rodG([1.2, 0.44, 0.38], [1.2, 0.44, 0.18], 0.008)], M.iron);
  // 종로 가로등 셋(앞줄)
  const LX = [-0.62, -0.3, 0.02];
  addStat(c, s, top, LX.flatMap((x) => [rodG([x, 0.02, 0.58], [x, 0.3, 0.58], 0.009), cylG(0.028, 0.015, 'y', x, 0.03, 0.58, 12)]), M.iron);
  // 여러 집(오른쪽 뒤)과 전선
  const walls: THREE.BufferGeometry[] = [];
  const roofs: THREE.BufferGeometry[] = [];
  const homes: Pt[] = [];
  const wires: THREE.BufferGeometry[] = [];
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 4; i++) {
      const x = 0.42 + i * 0.22 + (r % 2) * 0.05;
      const z = -0.62 + r * 0.22;
      const y = 0.02 + (2 - r) * 0.09;
      const h = houseG(0.13, 0.1, 0.11, x, y, z);
      walls.push(h.wall);
      roofs.push(h.roof);
      if (r < 2) walls.push(boxG(0.2, y, 0.2, x, y / 2, z));
      homes.push([x, y + 0.055, z + 0.057]);
      if (i) wires.push(rodG([x - 0.22, y + 0.17, z], [x, y + 0.17, z], 0.003, 4));
    }
  addStat(c, s, top, walls, M.wall);
  addStat(c, s, top, [...roofs, ...wires], M.roof);

  // ── 불(그리기 호출 2) ──
  const balls: Pt[] = [[PX - 0.2, 0.29, PZ + 0.3], [PX + 0.2, 0.29, PZ + 0.3], [PX, 0.2, PZ + 0.145], ...LX.map((x) => [x, 0.325, 0.58] as Pt)];
  const lampA = new LampSet(balls, new THREE.SphereGeometry(0.028, 14, 10));
  const wins: Pt[] = [[-0.12, 0.33, -0.288], [0, 0.33, -0.288], [0.12, 0.33, -0.288], [-0.12, 0.17, -0.288], [0.12, 0.17, -0.288], ...homes];
  const lampB = new LampSet(wins, new THREE.BoxGeometry(0.05, 0.06, 0.008), 0x3a3f46);
  // 전차: 몸 + 창(불빛) + 집전 막대
  const tram = new THREE.Group();
  const body = new THREE.Mesh(mergeGeos([boxG(0.4, 0.13, 0.15, 0, 0.12, 0), boxG(0.46, 0.02, 0.17, 0, 0.3, 0), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => rodG([a * 0.19, 0.18, b * 0.065], [a * 0.19, 0.3, b * 0.065], 0.006))), rodG([0, 0.31, 0], [-0.12, 0.42, 0], 0.005), ...[-0.12, 0.12].map((x) => cylG(0.035, 0.13, 'z', x, 0.06, 0, 14))]), c.P.get('ef:tram', () => new THREE.MeshStandardMaterial({ color: 0x3f6f57, roughness: 0.55 })));
  const glassM = new THREE.MeshBasicMaterial({ color: 0x4a4f56, toneMapped: false });
  const glassW = new THREE.Mesh(boxG(0.36, 0.09, 0.12, 0, 0.235, 0), glassM);
  tram.add(body, glassW);
  tram.position.set(-1.0, 0.02, 0.2);
  g.add(lampA.mesh, lampB.mesh, tram);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: D_COLOR });
  tg(L.palace!, PX, 0.62, PZ + 0.1);
  tg(L.office!, -0.02, 0.6, -0.3);
  tg(L.lamps!, -0.3, 0.06, 0.72);
  tg(L.nation!, 0.8, 0.52, -0.5);
  const tramT = tag(L.tram!, 0.055, D_COLOR);
  tramT.position.set(0, 0.5, 0);
  tram.add(tramT);

  // ── 상태 ──
  let n = 0;
  let year = 1887;
  let tries = 0;
  let cards: HTMLButtonElement[] = [];
  let look: { el: HTMLElement; set(v: number): void } | null = null;
  let state: HTMLElement | null = null;
  const k = [0, 0, 0, 0, 0];

  const lit = (i: number): boolean => (n >= 5 ? year >= YEARS[i]! : i < n);
  const paint = (): void => {
    cards.forEach((b, j) => {
      const i = SHOW[j]!;
      const done = i < n;
      b.textContent = (lab.easy || done ? `${D.years[i]} · ` : '') + D.cards[i];
      b.classList.toggle('good', done);
      b.classList.remove('bad');
    });
    if (look) look.el.style.display = n >= 5 ? '' : 'none';
    if (state) {
      const last = [0, 1, 2, 3, 4].filter(lit).pop();
      state.textContent = last === undefined ? D.before : `${D.years[last]} · ${D.cards[last]}`;
    }
  };
  const pick = (i: number): void => {
    if (i < n) return;
    if (i !== n) {
      tries++;
      paint();
      cards[SHOW.indexOf(i)]?.classList.add('bad');
      lab.res?.set('bad', lab.easy || tries > 1 ? `${D.bad} ${D.hints[n]}` : D.bad);
      return;
    }
    n++;
    tries = 0;
    if (n >= 5) {
      year = 1961;
      look?.set(1961);
      lab.demoing = false;
      lab.res?.set('ok', D.success);
    } else lab.res?.set('info', fill(D.next, { 해: D.years[i]!, 일: D.cards[i]! }));
    paint();
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['fire-korea'],
    exp: D,
    notes: ['simple', 'size'],
    view: { pos: W(0, 1.5, 2.45), target: W(0, 0.32, 0) },
    bubbleY: top + 1.3,
    controls: (p) => {
      const box = el('div', 'ef-why');
      cards = SHOW.map((i) => {
        const b = btn('', `card${i}`, () => (lab.user(), pick(i)), '');
        box.appendChild(b);
        return b;
      });
      p.body.appendChild(box);
      look = p.slider({ label: D.look, min: 1887, max: 1961, step: 1, value: 1961, ends: D.lookEnds, format: (v) => `${v}`, onInput: (v) => ((year = v), paint()) });
      state = el('p', 'ef-state');
      p.body.appendChild(state);
    },
    level: () => paint(),
    reset: () => {
      n = tries = 0;
      year = 1887;
      paint();
    },
    demo: () => {
      for (let i = 0; i < 5; i++) lab.after(0.7 + i * 1.3, () => pick(i));
    },
    exit: () => {
      cards = [];
      look = null;
      state = null;
    }
  });
  tags.add(STATIONS['fire-korea'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: D_COLOR });

  let tx = 0;
  const dark = new THREE.Color(0x4a4f56);
  const warm = new THREE.Color(0xffe08a);
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      for (let i = 0; i < 5; i++) {
        const on = lab.on ? lit(i) : true;
        k[i] = on ? Math.min(1, k[i]! + d * 1.6) : Math.max(0, k[i]! - d * 3);
      }
      const q = (v: number): number => Math.round(v * 20) / 20;
      for (let i = 0; i < 3; i++) lampA.set(i, q(k[0]!));
      for (let i = 3; i < 6; i++) lampA.set(i, q(k[3]!));
      for (let i = 0; i < 5; i++) lampB.set(i, q(k[1]!));
      for (let i = 0; i < 12; i++) lampB.set(5 + i, q(Math.min(1, Math.max(0, k[4]! * 2 - i / 12))));
      glassM.color.copy(dark).lerp(warm, k[2]!);
      tx += k[2]! * d * 0.35;
      tram.position.x = 0.95 * Math.sin(tx);    },
    dispose: () => lab.dispose()
  };
}
