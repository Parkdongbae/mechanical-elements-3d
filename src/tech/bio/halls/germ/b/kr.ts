// germ-pox-kr — 부산 → 충주 → 서울. 갈 곳과 그곳에서 한 일을 골라 길을 잇는다. 이으면 우두 상자가 길을 따라 움직인다.
// 지도는 세 곳의 앞뒤·옆 자리만 단순하게 나타낸 땅 판(나라 경계·바다 모양을 그리지 않는다).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, ease, el, plinthFor, rng, B_COLOR, OK_GREEN } from '../common';
import { EXP, RULE, STATIONS } from '../data';
import type { Slot } from '../zone';
import { type Pt, type Seg, DUMMY, Lab, LampSet, SMALL, addPaint, addRow, boxG, cylG, localGroup, mesh, paint, pickSeg, rodG, sphG, worldOf } from '../kit';

const D = EXP.kr;
const L = STATIONS['germ-pox-kr'].labels;
const LY = 0.1; // 땅 윗면
/** 부산(오른쪽 앞) · 충주(가운데) · 서울(왼쪽 뒤) */
const AT: Pt[] = [[0.72, LY, 0.4], [-0.02, LY, 0.02], [-0.6, LY, -0.36]];
const LEG = [
  new THREE.CatmullRomCurve3([AT[0]!, [0.5, LY, 0.2], [0.24, LY, 0.24], AT[1]!].map((p) => new THREE.Vector3(...(p as Pt)))),
  new THREE.CatmullRomCurve3([AT[1]!, [-0.2, LY, -0.14], [-0.4, LY, -0.12], AT[2]!].map((p) => new THREE.Vector3(...(p as Pt))))
];
const ND = 13;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const top = plinthFor(c, s, c.M.glowB);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  const M = c.M;

  // ── 땅 판: 둥근 모서리 판 위에 낮은 산과 나무 ──
  const land = new THREE.Shape();
  const lw = 1.16;
  const ld = 0.66;
  const r = 0.16;
  land.moveTo(-lw + r, -ld);
  land.lineTo(lw - r, -ld);
  land.quadraticCurveTo(lw, -ld, lw, -ld + r);
  land.lineTo(lw, ld - r);
  land.quadraticCurveTo(lw, ld, lw - r, ld);
  land.lineTo(-lw + r, ld);
  land.quadraticCurveTo(-lw, ld, -lw, ld - r);
  land.lineTo(-lw, -ld + r);
  land.quadraticCurveTo(-lw, -ld, -lw + r, -ld);
  const slab = new THREE.ExtrudeGeometry(land, { depth: LY, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2);
  const rr = rng(77);
  const hills: THREE.BufferGeometry[] = [];
  const trees: THREE.BufferGeometry[] = [];
  const trunk: THREE.BufferGeometry[] = [];
  for (const [x, z, k] of [[0.36, -0.36, 0.24], [0.62, -0.18, 0.2], [0.18, -0.24, 0.16], [0.86, -0.42, 0.17], [-0.42, 0.34, 0.15], [-0.86, 0.12, 0.17], [-0.14, 0.44, 0.12]] as const) hills.push(new THREE.ConeGeometry(k, k * 0.95, 7).rotateY(x * 9).translate(x, LY + k * 0.475, z));
  for (let i = 0; i < 18; i++) {
    const x = -1.05 + rr() * 2.1;
    const z = -0.58 + rr() * 1.16;
    if (AT.some((p) => Math.hypot(p[0] - x, p[2] - z) < 0.27) || LEG.some((q) => q.getPoints(8).some((p) => Math.hypot(p.x - x, p.z - z) < 0.12))) continue;
    trees.push(new THREE.ConeGeometry(0.035, 0.1, 8).translate(x, LY + 0.075, z));
    trunk.push(cylG(0.008, 0.03, 'y', x, LY + 0.015, z, 6));
  }
  addPaint(s, top, paint(0xa9c07a, slab), paint(0x86a45c, ...hills), paint(0x4f8a4a, ...trees), paint(0x6a4a30, ...trunk));
  // 배우는 곳(부산)·우두를 놓은 곳(충주): 작은 기와집, 종두장(서울): 넓은 기와집
  const house = (x: number, z: number, k: number, ry: number): THREE.BufferGeometry[] => {
    const at = (q: THREE.BufferGeometry): THREE.BufferGeometry => q.rotateY(ry).translate(x, LY, z);
    const roof = new THREE.CylinderGeometry(0.02 * k, 0.2 * k, 0.11 * k, 4).rotateY(Math.PI / 4).scale(1.35, 1, 0.9).translate(0, 0.195 * k, 0);
    return [
      paint(0xefe2c6, at(boxG(0.34 * k, 0.13 * k, 0.2 * k, 0, 0.075 * k, 0))),
      paint(0x8a5c36, at(boxG(0.38 * k, 0.02 * k, 0.24 * k, 0, 0.01 * k, 0)), ...[-0.16, -0.055, 0.055, 0.16].map((q) => at(boxG(0.014 * k, 0.13 * k, 0.012 * k, q * k, 0.075 * k, 0.103 * k)))),
      paint(0x4c5660, at(roof))
    ];
  };
  addPaint(s, top, ...house(AT[0]![0] + 0.24, AT[0]![2] - 0.13, 0.75, -0.2), ...house(AT[1]![0] - 0.06, AT[1]![2] - 0.26, 0.75, 0.15), ...house(AT[2]![0] - 0.28, AT[2]![2] - 0.02, 1.15, 0.25));
  const flags = new LampSet(AT.map((p) => [p[0], p[1] + 0.012, p[2]] as Pt), cylG(0.07, 0.02, 'y', 0, 0, 0, 24), 0xd9c8a4, OK_GREEN);
  g.add(flags.mesh);
  // 길 점선
  const dots = new THREE.InstancedMesh(boxG(0.03, 0.008, 0.03), c.P.get('gm:road', () => new THREE.MeshBasicMaterial({ color: 0xe07a2a, toneMapped: false })), ND * 2);
  dots.frustumCulled = false;
  g.add(dots);
  const box = new THREE.Group();
  mesh(box, M.vc, paint(0x8a5632, boxG(0.15, 0.09, 0.1, 0, 0.05, 0)), paint(0xd6ad55, boxG(0.16, 0.014, 0.11, 0, 0.1, 0), boxG(0.024, 0.026, 0.006, 0, 0.075, 0.053)), paint(0x4a2c1a, rodG([-0.05, 0.107, 0], [-0.03, 0.15, 0], 0.006, 6), rodG([0.05, 0.107, 0], [0.03, 0.15, 0], 0.006, 6), rodG([-0.03, 0.15, 0], [0.03, 0.15, 0], 0.006, 6)));
  g.add(box);
  // 『마과회통』 책 묶음(뒤 왼쪽)
  addPaint(s, top, paint(0xc9a45c, ...[0, 1, 2].map((i) => boxG(0.24, 0.028, 0.32, 1.0, LY + 0.016 + i * 0.031, -0.12))), paint(0xf6efdc, ...[0, 1, 2].map((i) => boxG(0.236, 0.02, 0.316, 1.004, LY + 0.016 + i * 0.031, -0.12))), paint(0x8a3a2a, ...[0, 1, 2, 3].map((i) => sphG(0.006, 0.892, LY + 0.094, -0.24 + i * 0.08, 6))));

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: B_COLOR });
  tg(L.busan!, AT[0]![0] - 0.02, LY + 0.06, AT[0]![2] + 0.16);
  tg(L.chungju!, AT[1]![0], LY + 0.06, AT[1]![2] + 0.16);
  tg(L.seoul!, AT[2]![0] + 0.02, LY + 0.06, AT[2]![2] + 0.18);
  tg(L.hall!, AT[2]![0] - 0.28, LY + 0.38, AT[2]![2] - 0.02);
  tg(L.book!, 0.96, LY + 0.2, -0.14);

  // ── 상태 ──
  let step = 0; // 이은 곳 수
  let u = 0; // 상자가 온 길 0~2
  let place = 0;
  let job = 0;
  let segP: Seg | null = null;
  let segJ: Seg | null = null;
  let doneEl: HTMLElement | null = null;
  let tip: HTMLElement | null = null;
  const sync = (): void => {
    segP?.set(place);
    segJ?.set(job);
    if (doneEl) doneEl.textContent = `${D.done}: ${D.places.slice(0, step).join(' → ') || D.none}`;
    if (tip) tip.textContent = lab.easy && step < 3 ? D.tips[step]! : '';
    // 이 길과 상관없는 일은 보통에서만
    const extra = segJ?.el.querySelectorAll('button')[3] as HTMLElement | undefined;
    if (extra) extra.style.display = lab.easy ? 'none' : '';
  };
  const link = (): void => {
    if (step >= 3) return void lab.res?.set('ok', D.success);
    if (place < step) return void lab.res?.set('info', D.badBack);
    if (place > step) return void lab.res?.set('bad', step === 0 ? D.badStart : D.badSkip);
    if (job === 3) return void lab.res?.set('bad', D.badOther);
    if (job !== place) return void lab.res?.set('bad', step === 0 && job > 0 ? `${D.badStart}` : D.badJob[place]!);
    step++;
    sync();
    if (step === 3) {
      lab.demoing = false;
      lab.res?.set('ok', D.success);
    } else lab.res?.set('info', D.step[step - 1]!);
  };
  const lab: Lab = new Lab(c, s, {
    text: STATIONS['germ-pox-kr'],
    exp: D,
    notes: [RULE, D.note, 'simple'],
    view: { pos: W(0.16, 1.8, 2.55), target: W(0.18, 0.12, 0) },
    bubbleY: top + 1.3,
    controls: (p) => {
      tip = p.body.appendChild(el('p', 'gm-tip'));
      // 처음부터 맞게 골라져 있지 않게 서울·종두장부터 보인다
      segP = pickSeg(p, D.place, D.places, 'place', (i) => (lab.user(), (place = i), sync()), 2);
      segJ = pickSeg(p, D.job, D.jobs, 'job', (i) => (lab.user(), (job = i), sync()), 2);
      segJ.el.style.flexWrap = 'wrap';
      addRow(p, btn(D.go, 'go', () => (lab.user(), link()), 'mk-btn mk-btn-primary'));
      doneEl = p.body.appendChild(el('p', 'gm-state'));
    },
    reset: () => {
      step = lab.on ? 0 : 3;
      place = job = 2;
      sync();
    },
    demo: () => {
      [0, 1, 2].forEach((i) => {
        lab.after(1 + i * 3, () => ((place = i), sync()));
        lab.after(1.7 + i * 3, () => ((job = i), sync()));
        lab.after(2.4 + i * 3, link);
      });
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      segP = segJ = null;
      doneEl = tip = null;
    }
  });
  tags.add(STATIONS['germ-pox-kr'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: B_COLOR });
  lab.reset();
  const v = new THREE.Vector3();

  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      const goal = Math.max(0, step - 1);
      u = Math.abs(goal - u) < 0.003 ? goal : ease(u, goal, d, 1.7);
      AT.forEach((_, i) => flags.set(i, step > i && u > i - 0.1 ? 1 : 0));
      LEG[u >= 1 ? 1 : 0]!.getPoint(u >= 1 ? u - 1 : u, v);
      box.position.set(v.x, v.y + 0.022, v.z);
      let n = 0;
      LEG.forEach((q, k) => {
        for (let i = 1; i < ND; i++) {
          const f = i / ND;
          if (k + f > u + 0.001) return;
          q.getPoint(f, DUMMY.position);
          DUMMY.position.y += 0.006;
          DUMMY.rotation.set(0, 0, 0);
          DUMMY.scale.setScalar(1);
          DUMMY.updateMatrix();
          dots.setMatrixAt(n++, DUMMY.matrix);
        }
      });
      dots.count = Math.max(1, n);
      dots.visible = n > 0;
      dots.instanceMatrix.needsUpdate = true;
    },
    dispose: () => lab.dispose()
  };
}
