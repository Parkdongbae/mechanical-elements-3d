// fire-water 「물방아」 — 물길(뒤 → 앞) 위에 선 물바퀴(축 x). 문을 열면 물이 바퀴 아래쪽을 앞으로 밀고, 같은 축의 톱니바퀴가 세로축의 작은 톱니바퀴를 돌려 맷돌이 돈다(EV1-003·005).
// 도는 방향: 물은 +z, 바퀴 아랫부분도 +z → 바퀴의 각속도 w 는 x축 둘레 음수. 톱니바퀴 위쪽 못이 −z 로 가며 세로축 바퀴의 왼쪽을 밀어 세로축은 y축 둘레 2w(이 24 : 12).
// 실패 셋: 문 닫힘 · 톱니바퀴 떨어짐 · 물이 적음.
// 그리기 호출: 바퀴 1 + 톱니바퀴 1 + 세로축·맷돌 3 + 문 1 + 물 1 + 물 점 1 + 화살표.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, el, ease, photoStand, plinthFor, A_COLOR } from '../common';
import { EXP, STATIONS } from '../data';
import type { Slot } from '../zone';
import { type Pt, FlowDots, Lab, SMALL, addRow, addStat, boxG, cylG, localGroup, mergeGeos, pickSeg, rodG, worldOf } from '../kit';

const D = EXP.water;
const L = STATIONS['fire-water'].labels;
/** 물길·바퀴 가운데 x, 축 높이, 바퀴 반지름 */
const WX = -0.78;
const AY = 0.62;
const R = 0.52;
/** 톱니바퀴 x, 못 자리 반지름, 세로축 x */
const CX = 0.02;
const CR = 0.3;
const VX = CX + 0.21;
const N = 24;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 움직이지 않는 것: 물길(돌), 문틀, 축 받침, 맷돌 받침대 ──
  addStat(c, s, top, [boxG(0.44, 0.03, 1.5, WX, 0.015, 0), boxG(0.05, 0.24, 1.5, WX - 0.2, 0.12, 0), boxG(0.05, 0.24, 1.5, WX + 0.2, 0.12, 0), boxG(0.44, 0.24, 0.04, WX, 0.12, -0.75)], M.stoneDark);
  addStat(
    c,
    s,
    top,
    [
      // 문틀
      boxG(0.04, 0.56, 0.05, WX - 0.2, 0.28, -0.6),
      boxG(0.04, 0.56, 0.05, WX + 0.2, 0.28, -0.6),
      boxG(0.46, 0.04, 0.06, WX, 0.57, -0.6),
      // 축 받침 둘
      boxG(0.07, AY - 0.05, 0.12, WX - 0.29, (AY - 0.05) / 2, 0),
      boxG(0.07, AY - 0.05, 0.12, WX + 0.33, (AY - 0.05) / 2, 0),
      boxG(0.09, 0.05, 0.2, WX - 0.29, 0.025, 0),
      boxG(0.09, 0.05, 0.2, WX + 0.33, 0.025, 0),
      // 맷돌 받침대: 기둥 넷 + 판
      ...[-1, 1].flatMap((a) => [-1, 1].map((b) => boxG(0.05, 1.1, 0.05, VX + 0.03 + a * 0.36, 0.55, b * 0.32))),
      boxG(0.84, 0.04, 0.05, VX + 0.03, 1.08, -0.32),
      boxG(0.84, 0.04, 0.05, VX + 0.03, 1.08, 0.32)
    ],
    M.wood
  );
  // 고정된 아랫돌(가운데로 세로축이 지나간다)
  const bed = new THREE.Shape();
  bed.absarc(0, 0, 0.36, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.05, 0, Math.PI * 2, true);
  bed.holes.push(hole);
  const bg = new THREE.ExtrudeGeometry(bed, { depth: 0.1, bevelEnabled: false, curveSegments: 32 });
  bg.rotateX(-Math.PI / 2);
  bg.translate(VX, 1.1, 0);
  addStat(c, s, top, [bg], M.stoneDark);
  addStat(c, s, top, [cylG(0.05, 0.03, 'y', VX, 0.015, 0)], M.iron);

  // ── 움직이는 것 ──
  const paddles: THREE.BufferGeometry[] = [cylG(0.035, 1.12, 'x', 0.24, 0, 0, 16), cylG(0.07, 0.2, 'x', 0, 0, 0, 16)];
  for (const dx of [-0.1, 0.1]) {
    const t = new THREE.TorusGeometry(R - 0.09, 0.016, 6, 40);
    t.rotateY(Math.PI / 2);
    t.translate(dx, 0, 0);
    paddles.push(t);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const p = boxG(0.27, 0.16, 0.014, 0, R - 0.08, 0);
    p.rotateX(a);
    paddles.push(p);
    if (i % 2 === 0) for (const dx of [-0.1, 0.1]) paddles.push(rodG([dx, 0, 0], [dx, Math.cos(a) * (R - 0.1), Math.sin(a) * (R - 0.1)], 0.011));
  }
  const wheel = new THREE.Mesh(mergeGeos(paddles), M.woodDark);
  wheel.position.set(WX, AY, 0);
  const cogs: THREE.BufferGeometry[] = [cylG(CR + 0.035, 0.035, 'x', -0.018, 0, 0, 40), cylG(0.07, 0.08, 'x', -0.03, 0, 0, 16)];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    cogs.push(cylG(0.0125, 0.085, 'x', 0.042, Math.cos(a) * CR, Math.sin(a) * CR, 6));
  }
  const cog = new THREE.Mesh(mergeGeos(cogs), c.P.get('ef:cog', () => new THREE.MeshStandardMaterial({ color: 0xc08a4a, roughness: 0.6 })));
  cog.position.set(CX, AY, 0);
  // 세로축 + 창살 톱니바퀴(원판 둘 + 창살 12) — 창살 사이의 빈틈이 −x 쪽에 오게 반 칸 돌려 둔다
  const lan: THREE.BufferGeometry[] = [cylG(0.022, 1.28, 'y', 0, 0.67, 0, 12), cylG(0.175, 0.02, 'y', 0, AY + CR - 0.075, 0, 24), cylG(0.175, 0.02, 'y', 0, AY + CR + 0.075, 0, 24)];
  for (let i = 0; i < N / 2; i++) {
    const a = ((i + 0.5) / (N / 2)) * Math.PI * 2;
    lan.push(cylG(0.011, 0.15, 'y', -Math.cos(a) * 0.15, AY + CR, Math.sin(a) * 0.15, 6));
  }
  const vert = new THREE.Group();
  vert.position.set(VX, 0, 0);
  vert.add(new THREE.Mesh(mergeGeos(lan), M.brass));
  const runner = new THREE.Mesh(cylG(0.34, 0.11, 'y', 0, 1.262, 0, 36), M.stone);
  const mark: THREE.BufferGeometry[] = [cylG(0.018, 0.12, 'y', 0.25, 1.37, 0, 10)];
  for (let i = 0; i < 4; i++) {
    const b = boxG(0.24, 0.006, 0.02, 0.19, 1.319, 0);
    b.rotateY((i * Math.PI) / 2);
    mark.push(b);
  }
  vert.add(runner, new THREE.Mesh(mergeGeos(mark), M.woodDark));
  const gate = new THREE.Mesh(mergeGeos([boxG(0.35, 0.24, 0.025, 0, 0.12, 0), boxG(0.03, 0.34, 0.025, 0, 0.4, 0), boxG(0.16, 0.03, 0.03, 0, 0.58, 0)]), M.brass);
  gate.position.set(WX, 0.03, -0.6);
  const up = new THREE.Mesh(boxG(0.35, 0.18, 0.1, WX, 0.12, -0.67), M.water);
  const down = new THREE.Mesh(boxG(0.35, 1, 1.33, WX, 0.5, 0.075), M.water);
  const dots = new FlowDots(
    [
      [WX - 0.08, 0.15, -0.56],
      [WX + 0.06, 0.13, -0.1],
      [WX - 0.05, 0.13, 0.3],
      [WX + 0.04, 0.13, 0.73]
    ] as Pt[],
    10,
    0.017,
    c.P.get('ef:foam', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbfe6ff, emissiveIntensity: 0.4, roughness: 0.4 }))
  );
  g.add(wheel, cog, vert, gate, up, down, dots.mesh);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: A_COLOR });
  tg(L.wheel!, WX - 0.28, 1.24, 0.1);
  tg(L.gate!, WX - 0.26, 0.76, -0.55);
  tg(L.stream!, WX, 0.06, 0.785);
  tg(L.gears!, CX + 0.12, 0.42, 0.38);
  tg(L.stone!, VX, 1.21, 0.385);
  photoStand(c, s, top, { lx: 0.98, lz: -0.5, y: 0.6, width: 0.56 });

  // ── 상태 ──
  let open = 0;
  let mesh = true;
  let w = 0;
  let off = 0;
  let ang = 0;
  let vAng = 0;
  let slider: { set(v: number): void } | null = null;
  let seg: { set(i: number): void } | null = null;
  let state: HTMLElement | null = null;

  const paint = (): void => {
    if (state) {
      state.style.display = lab.easy ? '' : 'none';
      state.textContent = D.state[open < 0.05 ? 0 : mesh ? 2 : 1]!;
    }
  };
  const judge = (): void => {
    if (open < 0.05) lab.res?.set('bad', D.badShut);
    else if (!mesh) lab.res?.set('bad', D.badGear);
    else if (open < 0.6) lab.res?.set('bad', D.badSlow);
    else lab.res?.set('ok', D.success);
    lab.demoing = false;
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['fire-water'],
    exp: D,
    notes: ['simple', 'size'],
    view: { pos: W(-0.95, 1.75, 2.75), target: W(0, 0.62, 0) },
    bubbleY: top + 1.7,
    controls: (p) => {
      slider = p.slider({
        label: D.gate,
        min: 0,
        max: 10,
        step: 1,
        value: 0,
        ends: D.gateEnds,
        format: (v) => `${v * 10}%`,
        onInput: (v) => {
          lab.user();
          open = v / 10;
          lab.res?.set('', '');
          paint();
        }
      });
      seg = pickSeg(p, D.gear, D.gears, 'gear', (i) => {
        lab.user();
        mesh = i === 0;
        lab.res?.set('', '');
        paint();
      });
      state = el('p', 'ef-state');
      p.body.appendChild(state);
      addRow(p, btn(D.grind, 'go', () => (lab.user(), judge()), 'mk-btn mk-btn-primary'));
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: paint,
    reset: () => {
      open = 0;
      mesh = true;
      slider?.set(0);
      seg?.set(0);
      paint();
    },
    demo: () => {
      for (let i = 1; i <= 9; i++)
        lab.after(0.6 + i * 0.25, () => {
          open = i / 10;
          slider?.set(i);
          paint();
        });
      lab.after(5, judge);
    },
    exit: () => {
      slider = seg = null;
      state = null;
    }
  });
  tags.add(STATIONS['fire-water'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      const op = lab.on ? open : 0.7;
      const ms = lab.on ? mesh : true;
      w = ease(w, op * 1.5, d, op > 0 ? 1.6 : 1.1);
      if (w < 0.004) w = 0;
      off = ease(off, ms ? 0 : 1, d, 6);
      ang = (ang + w * d) % (Math.PI * 200);
      wheel.rotation.x = -ang;
      cog.rotation.x = -ang;
      cog.position.x = CX - off * 0.12;
      if (off < 0.35) {
        // 맞물려 있을 때는 늘 톱니 수의 비(24 : 12)로 함께 돈다
        vAng = -ang * 2;
      }
      vert.rotation.y = vAng;
      gate.position.y = 0.03 + op * 0.2;
      down.scale.y = 0.02 + 0.11 * Math.min(1, op * 1.6);
      down.position.y = 0.031;
      down.visible = op > 0.02;
      dots.update(d, op > 0.02 ? 0.35 + op * 0.75 : 0);
      up.position.y = Math.sin(t * 2) * 0.002;
    },
    dispose: () => lab.dispose()
  };
}
