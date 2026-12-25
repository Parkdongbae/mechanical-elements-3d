// renew-ocean 「바다의 에너지」 — 조력 발전: 바깥바다(왼쪽) | 둑(수문·터빈·발전기) | 안쪽 물(오른쪽). 높이 차이가 있고 수문이 열려야 물이 흘러 터빈이 돈다(EV2-014).
// 물은 늘 높은 쪽에서 낮은 쪽으로 흐르고, 흐르는 쪽이 바뀌면 터빈도 거꾸로 돈다. 흐르는 동안 안쪽 물 높이가 바깥과 같아져 간다.
// 실패: 높이가 같음 / 수문이 닫힘. 쉬움은 막대 하나, 보통은 밀물·썰물 두 막대를 모두 채운다.
// 뒤 판: 랑스 240 MW·시화호 254 MW 막대(길이는 값 그대로의 비율, EV1-047·049) + 조류·파력·온도 차 카드.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, clamp01, ease, photoStand, plinthFor, B_COLOR, ELEC } from '../common';
import { EXP, STATIONS } from '../data';
import type { Slot } from '../zone';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { type Bar, type Pt, type Seg, FlowDots, Lab, SMALL, addStat, bar, boxG, localGroup, mergeGeos, pairG, pickSeg, rodG, shift, worldOf } from '../kit';
import { Village, genG, turbineG } from '../power';

const D = EXP.ocean;
const L = STATIONS['renew-ocean'].labels;
const BED = 0.06;
const Z0 = -0.25;
const Z1 = 0.62;
/** 둑의 왼쪽·오른쪽 면, 물길 가운데 높이와 z */
const DL = -0.2;
const DR = 0.2;
const CY = 0.17;
const CZ = 0.42;
const LOW = 0.26;
const SPAN = 0.4;
/** 전선 두 가닥의 반 간격 */
const OFF: Pt = [0.015, 0, 0.015];
/** 물 높이(0~1)를 모형 높이로 */
const yOf = (v: number): number => LOW + v * SPAN;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowB);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 뒤 판 ──
  const board = new Board(1200, 420, 1.62, 0.567, (q, w, h) => {
    q.fillStyle = '#17303f';
    roundRect(q, 0, 0, w, h, 24);
    q.fill();
    q.textBaseline = 'middle';
    q.textAlign = 'left';
    q.fillStyle = '#ffffff';
    q.font = `900 42px ${FONT}`;
    q.fillText(D.board, 36, 48);
    D.plants.forEach(([name, v], i) => {
      const y = 92 + i * 86;
      const mw = Number(v.split(' ')[0]);
      q.fillStyle = 'rgba(255,255,255,.08)';
      roundRect(q, 380, y, 780, 64, 10);
      q.fill();
      q.fillStyle = i ? css(ELEC) : '#9fc6dd';
      roundRect(q, 380, y, (780 * mw) / 280, 64, 10);
      q.fill();
      q.fillStyle = '#eaf3f8';
      q.font = `800 38px ${FONT}`;
      q.fillText(name, 36, y + 33);
      q.fillStyle = '#12212b';
      q.font = `900 40px ${FONT}`;
      q.fillText(v, 402, y + 34);
    });
    q.fillStyle = '#cfe2ec';
    q.font = `800 34px ${FONT}`;
    q.fillText(D.others, 36, 300);
    D.otherRows.forEach((t, i) => {
      q.fillStyle = '#2b5068';
      roundRect(q, 36 + i * 384, 326, 360, 68, 14);
      q.fill();
      q.fillStyle = '#ffffff';
      q.font = `900 40px ${FONT}`;
      q.textAlign = 'center';
      q.fillText(t, 36 + i * 384 + 180, 361);
      q.textAlign = 'left';
    });
  });
  board.mesh.position.set(...W(-0.32, 1.22, -0.64));
  board.mesh.rotation.y = s.yaw;
  c.kit.root.add(board.mesh);
  addStat(c, s, top, [boxG(1.7, 0.64, 0.035, -0.32, 1.22, -0.665), rodG([-0.95, 0, -0.68], [-0.95, 0.95, -0.68], 0.016), rodG([0.32, 0, -0.68], [0.32, 0.95, -0.68], 0.016)], M.woodDark);

  // ── 바다 바닥·옆 벽 ──
  addStat(c, s, top, [boxG(2.5, BED, Z1 - Z0, 0, BED / 2, (Z0 + Z1) / 2)], M.soil);
  addStat(c, s, top, [boxG(2.5, 0.8, 0.05, 0, 0.4, Z0 - 0.02), boxG(0.04, 0.76, Z1 - Z0, -1.24, 0.38, (Z0 + Z1) / 2), boxG(0.04, 0.76, Z1 - Z0, 1.24, 0.38, (Z0 + Z1) / 2)], M.stoneDark);
  // 마을이 설 둑 뒤 땅
  addStat(c, s, top, [boxG(2.5, 0.8, 0.28, 0, 0.4, -0.42)], M.grass);
  // 둑: 뒤쪽은 통째, 앞은 물길이 보이게 위·아래만 + 유리
  const zc = CZ - 0.2;
  addStat(
    c,
    s,
    top,
    [
      boxG(DR - DL, 0.76, zc - Z0, 0, BED + 0.38, (Z0 + zc) / 2),
      boxG(DR - DL, 0.76 - 0.33, Z1 - zc, 0, BED + 0.33 + (0.76 - 0.33) / 2, (zc + Z1) / 2)
    ],
    M.stone
  );
  addStat(c, s, top, [boxG(DR - DL, 0.33, Z1 - zc - 0.01, 0, BED + 0.165, (zc + Z1) / 2)], M.glass);
  // 둑 위 발전기 방: 발전기는 물길 위에 놓이고, 터빈과 세로 벨트 없이 같은 축으로 이어진다(물길 안 통 속)
  const gen = genG(0.09, CY, CZ, 0.075, BED);
  addStat(c, s, top, gen.iron, M.iron);
  addStat(c, s, top, gen.copper, M.copper);
  // 물 높이 눈금 둘
  for (const x of [-1.16, 1.16]) {
    addStat(c, s, top, [boxG(0.03, 0.6, 0.012, x, BED + 0.36, Z1 + 0.012)], M.paper);
    addStat(c, s, top, [0, 1, 2, 3, 4].map((i) => boxG(0.05, 0.008, 0.015, x, yOf(i / 4), Z1 + 0.014)), M.iron);
  }
  const homes: Pt[] = [
    [0.62, 0.8, -0.42],
    [0.86, 0.8, -0.42],
    [1.1, 0.8, -0.42]
  ];
  const wire: Pt[] = [
    [0.09, CY + 0.07, CZ],
    [0.09, 0.84, CZ],
    [0.3, 1.08, -0.3],
    [0.62, 1.05, -0.4],
    [0.86, 1.05, -0.4],
    [1.1, 1.05, -0.4]
  ];
  // 전선은 두 가닥(발전기에서 나가 집들을 거쳐 되돌아오는 닫힌 길) — 집마다 지붕으로 두 가닥이 내려온다
  addStat(c, s, top, [...pairG(wire, 0.006, OFF), ...homes.flatMap(([x]) => [-1, 1].map((k) => rodG([x + k * 0.025, 1.05, -0.4 + k * OFF[2]], [x + k * 0.025, 0.98, -0.4 + k * OFF[2]], 0.005)))], M.copper);
  addStat(c, s, top, [rodG([0.3, 0.8, -0.3], [0.3, 1.09, -0.3], 0.012), boxG(0.08, 0.014, 0.06, 0.3, 1.068, -0.3)], M.woodDark);
  const town = new Village(c, s, top, homes, 0.17);

  // ── 움직이는 것 ──
  const water = (x0: number, x1: number): THREE.Mesh => {
    const m = new THREE.Mesh(boxG(x1 - x0, 1, Z1 - Z0 - 0.012, (x0 + x1) / 2, 0.5, (Z0 + Z1) / 2), M.water);
    m.position.y = BED;
    g.add(m);
    return m;
  };
  const sea = water(-1.22, DL);
  const lagoon = water(DR, 1.22);
  const spin = new THREE.Mesh(turbineG(1.05, 0.3, 0.1), M.steel);
  spin.position.set(-0.08, CY, CZ);
  const gate = new THREE.Mesh(mergeGeos([boxG(0.022, 0.26, 0.32, 0, 0.13, 0), rodG([0, 0.25, 0.1], [0, 0.62, 0.1], 0.009, 8), rodG([0, 0.25, -0.1], [0, 0.62, -0.1], 0.009, 8), boxG(0.03, 0.03, 0.26, 0, 0.63, 0)]), M.brass);
  gate.position.set(DL - 0.016, BED, CZ);
  const white = c.P.get('rn:foam', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x9fdcff, emissiveIntensity: 0.55, roughness: 0.4 }));
  const inPath: Pt[] = [[-1.0, 0.2, CZ + 0.05], [DL, CY + 0.04, CZ + 0.1], [0, CY + 0.03, CZ + 0.13], [DR, CY + 0.04, CZ + 0.1], [1.0, 0.2, CZ + 0.05]];
  const flow = new FlowDots(inPath, 22, 0.019, white);
  const elec = new FlowDots(shift(wire, OFF), 18, 0.0145, M.elec);
  g.add(spin, gate, flow.mesh, elec.mesh, town.win.mesh);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: B_COLOR });
  tg(L.sea!, -0.78, 0.035, Z1 + 0.05);
  tg(L.lake!, 0.78, 0.035, Z1 + 0.05);
  tg(L.gate!, -0.36, 0.93, CZ + 0.05);
  tg(L.turbine!, -0.11, 0.035, Z1 + 0.05);
  tg(L.gen!, 0.2, 0.44, Z1 + 0.03);
  tg(L.home!, 0.86, 1.16, -0.36);
  photoStand(c, s, top, { lx: 0.93, lz: -0.68, y: 1.46, width: 0.5, index: 1 });

  // ── 상태 ──
  let want = 0.5;
  let out = 0.5;
  let inn = 0.5;
  let open = false;
  let flowV = 0;
  let w = 0;
  let got = [0, 0];
  let won = false;
  let last = '';
  let still = 0;
  let dirNow = 0;
  let sl: { set(v: number): void } | null = null;
  let seg: Seg | null = null;
  let bars: Bar[] = [];
  let rows: HTMLElement[] = [];

  const say = (k: 'bad' | 'info' | 'ok', m: string): void => {
    if (m === last || won || (lab.hold > 0 && k !== 'ok')) return;
    last = m;
    lab.res?.set(k, m);
  };
  const paint = (): void => {
    if (rows[1]) rows[1].style.display = lab.easy ? 'none' : '';
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['renew-ocean'],
    exp: D,
    notes: ['exp', 'simple', 'size'],
    view: { pos: W(-0.1, 1.75, 2.85), target: W(0, 0.62, 0) },
    bubbleY: top + 1.95,
    controls: (p) => {
      const q = p.slider({
        label: D.level,
        min: 0,
        max: 10,
        step: 1,
        value: 5,
        ends: D.levelEnds,
        format: (v) => `${v} / 10`,
        onInput: (v) => {
          lab.user();
          want = v / 10;
          still = 0;
        }
      });
      q.input.dataset.k = 'level';
      sl = q;
      seg = pickSeg(p, D.gate, D.gates, 'gate', (i) => (lab.user(), (open = i === 1), (still = 0)));
      const box = [document.createElement('div'), document.createElement('div')];
      p.body.append(...box);
      rows = box;
      bars = [bar(box[0]!, D.bar, 'rgba(224,173,42,.85)'), bar(box[1]!, D.parts[1]!, 'rgba(224,173,42,.85)')];
      const tip = document.createElement('p');
      tip.className = 'rn-tip';
      tip.textContent = D.tip;
      p.body.appendChild(tip);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => {
      got = [0, 0];
      won = false;
      last = '';
      paint();
    },
    reset: () => {
      want = out = inn = 0.5;
      open = won = false;
      got = [0, 0];
      flowV = w = 0;
      last = '';
      still = 0;
      dirNow = 0;
      sl?.set(5);
      seg?.set(0);
      paint();
    },
    demo: () => {
      for (let i = 6; i <= 10; i++) lab.after(0.3 + (i - 5) * 0.3, () => ((want = i / 10), sl?.set(i)));
      lab.after(2.8, () => ((open = true), seg?.set(1)));
      if (!lab.easy) {
        lab.after(9.5, () => ((open = false), seg?.set(0)));
        for (let i = 1; i <= 10; i++) lab.after(9.6 + i * 0.2, () => ((want = 1 - i / 10), sl?.set(10 - i)));
        lab.after(12.4, () => ((open = true), seg?.set(1)));
      }
    },
    exit: () => {
      sl = seg = null;
      bars = [];
      rows = [];
    }
  });
  tags.add(STATIONS['renew-ocean'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: B_COLOR });

  let tide = 0;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        // 전시 모습: 밀물과 썰물이 천천히 오가고 수문은 열려 있다
        tide += d * 0.32;
        want = 0.5 + 0.5 * Math.sin(tide);
      }
      const op = lab.on ? open : true;
      out = ease(out, want, d, 5);
      const diff = out - inn;
      const run = op && Math.abs(diff) > 0.03;
      const v = run ? Math.sign(diff) * Math.sqrt(Math.abs(diff)) : 0;
      flowV = ease(flowV, v, d, 6);
      inn += v * d * (lab.on ? 0.17 : 0.3);
      if (op && Math.abs(out - inn) < 0.03) inn = ease(inn, out, d, 1.5);
      sea.scale.y = yOf(out) - BED + Math.sin(t * 1.8) * 0.004;
      lagoon.scale.y = yOf(inn) - BED + Math.sin(t * 1.5 + 1) * 0.002;
      gate.position.y = ease(gate.position.y, BED + (op ? 0.29 : 0), d, 7);
      w = ease(w, flowV * 10, d, 3);
      if (Math.abs(w) < 0.05) w = 0;
      spin.rotation.x += w * d;
      if (Math.sign(v) !== 0 && Math.sign(v) !== dirNow) {
        dirNow = Math.sign(v);
        flow.setPath(dirNow > 0 ? inPath : [...inPath].reverse());
      }
      flow.update(d, Math.abs(flowV) > 0.05 ? 0.25 + Math.abs(flowV) * 0.9 : 0);
      const n = Math.abs(w) > 5.5 ? 3 : Math.abs(w) > 3.2 ? 2 : Math.abs(w) > 1.4 ? 1 : 0;
      town.count(n);
      elec.update(d, n > 0 ? 0.3 + n * 0.15 : 0);
      if (!lab.on) return;
      // 모은 전기(체험용): 물이 흐르는 동안만 찬다
      const k = v > 0 ? 0 : 1;
      if (run && !won) got[k] = clamp01(got[k]! + Math.abs(v) * d * 0.42);
      if (lab.easy) bars[0]?.set(clamp01(got[0]! + got[1]!));
      else {
        bars[0]?.set(got[0]!, D.parts[0]!);
        bars[1]?.set(got[1]!);
      }
      const full = lab.easy ? got[0]! + got[1]! >= 0.999 : got[0]! >= 0.999 && got[1]! >= 0.999;
      if (full && !won) {
        say('ok', D.success);
        won = true;
        lab.demoing = false;
        return;
      }
      if (run) {
        still = 0;
        say('info', v > 0 ? D.flowIn : D.flowOut);
      } else {
        still += d;
        if (still > 1.1) {
          if (Math.abs(diff) > 0.05 && !op) say('bad', D.badShut);
          else if (op) say('bad', got[0]! + got[1]! > 0 ? D.even : D.badSame);
          else if (!last) say('info', D.idle);
        }
      }
    },
    dispose: () => lab.dispose()
  };
}
