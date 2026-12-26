// germ-vaccine — 넣는 것 셋(힘 잃은 병원체 · 단백질 조각 · 지시문)과 백신 이름을 잇는다. 이으면 그 칸의 세포 위에 방패(상징 그림)가 선다.
// 「병원체 만나게 하기」: 준비된 칸은 방패가 먼저 서 있어 튕겨 나가고, 준비되지 않은 칸은 뒤늦게 선다. 세포 속 디엔에이는 세 칸 모두 늘 그대로다.
// 주사기·주삿바늘은 그리지 않는다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, clamp01, el, plinthFor, txt, C_COLOR } from '../common';
import { BIG, EXP, RULE, SHIELD, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { DUMMY, Lab, Match, SMALL, addPaint, addRow, boxG, cylG, localGroup, mesh, paint, sphG, tubeG, virusG, worldOf, type Pt } from '../kit';

const D = EXP.vaccine;
const L = STATIONS['germ-vaccine'].labels;
const XS = [-0.8, 0, 0.8];
const CY = 0.36;
const CZ = -0.22;
const CR = 0.2;
const SR = 0.29;
const NP = 7;
/** 「넣는 것」 받침을 올린 높이 */
const UP = 0.14;
const WEAK_C = 0xa9adb4;
const PROT = 0xe58a3a;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const top = plinthFor(c, s, c.M.glowC);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  const M = c.M;

  // ── 받침과 세포 ──
  const wave = (x: number, y: number, z: number, k: number): THREE.BufferGeometry => tubeG(Array.from({ length: 9 }, (_, i) => [x + (i - 4) * 0.028 * k, y + Math.sin(i * 1.5) * 0.02 * k, z] as Pt), 0.007 * k, 40);
  for (const x of XS) {
    const helix: THREE.BufferGeometry[] = [];
    // z 에 빼기: 오른쪽으로 감기는 나선
    for (const ph of [0, Math.PI]) helix.push(tubeG(Array.from({ length: 15 }, (_, i) => [x + (i - 7) * 0.0125, CY - 0.01 + Math.sin(i * 0.9 + ph) * 0.028, CZ - Math.cos(i * 0.9 + ph) * 0.028] as Pt), 0.006, 60));
    addPaint(s, top, paint(0x8a5632, cylG(0.2, 0.05, 'y', x, 0.025, CZ, 32)), paint(0xd6ad55, cylG(0.018, 0.13, 'y', x, 0.105, CZ, 12)), paint(0x3a6fc0, ...helix), paint(0xc3ccd0, cylG(0.14, UP + 0.05, 'y', x, (UP + 0.05) / 2, 0.28, 32)));
  }
  // 넣는 것 셋(앞의 옅은 받침 위 — 이름 띠에 가리지 않게 UP 만큼 올린다)
  addPaint(s, top, paint(WEAK_C, virusG(14).scale(0.085, 0.085, 0.085).translate(XS[0]!, UP + 0.13, 0.28)));
  addPaint(s, top, paint(PROT, ...[[-0.055, 0.08, 0.02], [0.05, 0.08, 0.03], [0, 0.08, -0.05], [0.005, 0.125, 0.005]].map(([a, b, d]) => sphG(0.032, XS[1]! + a!, UP + b!, 0.28 + d!, 12))));
  addPaint(s, top, paint(0x8d5fd0, wave(XS[2]!, UP + 0.12, 0.28, 1.0)), paint(0x7d868c, cylG(0.006, 0.08, 'y', XS[2]! - 0.085, UP + 0.085, 0.28, 8), cylG(0.006, 0.08, 'y', XS[2]! + 0.085, UP + 0.085, 0.28, 8)));

  const cells = new THREE.InstancedMesh(new THREE.SphereGeometry(CR, 30, 22), c.P.get('gm:cell', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xf0b8c0 : 0x9a5a66, transparent: true, opacity: 0.42, roughness: 0.35, depthWrite: false })), 3);
  cells.frustumCulled = false;
  cells.renderOrder = 2;
  XS.forEach((x, i) => cells.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, CY, CZ)));
  g.add(cells);
  // 방패: 세포 위를 덮는 둥근 지붕(마디가 보이게 테를 두른다)
  const cap = new THREE.SphereGeometry(SR, 30, 10, 0, Math.PI * 2, 0, 1.15);
  const shields = new THREE.InstancedMesh(cap, M.guard, 3);
  shields.frustumCulled = false;
  shields.renderOrder = 3;
  g.add(shields);
  const rims = new THREE.InstancedMesh(new THREE.TorusGeometry(SR * Math.sin(1.15), 0.011, 8, 40).rotateX(Math.PI / 2).translate(0, SR * Math.cos(1.15), 0), c.P.get('gm:guardRim', () => new THREE.MeshBasicMaterial({ color: 0x1f9a84, toneMapped: false })), 3);
  rims.frustumCulled = false;
  g.add(rims);
  // 다가오는 병원체
  const foes = new THREE.InstancedMesh(virusG(14), M.virus, 3);
  foes.frustumCulled = false;
  g.add(foes);
  // 세포 둘레로 가는 조각: 0 칸 = 힘 잃은 병원체, 1·2 칸 = 단백질 조각
  const weak = new THREE.InstancedMesh(virusG(10), c.P.get('gm:weak', () => new THREE.MeshStandardMaterial({ color: WEAK_C, roughness: 0.6 })), NP);
  const prot = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), c.P.get('gm:prot', () => new THREE.MeshStandardMaterial({ color: PROT, emissive: PROT, emissiveIntensity: 0.3, roughness: 0.5 })), NP * 2);
  for (const m of [weak, prot]) {
    m.frustumCulled = false;
    g.add(m);
  }
  const rna = mesh(g, M.vc, paint(0x8d5fd0, wave(0, 0, 0, 0.9)));

  // ── 이름 띠 ──
  const band = new Board(1500, 190, 2.4, 0.304, (q, w, h) => {
    q.fillStyle = '#2c1f33';
    q.fillRect(0, 0, w, h);
    XS.forEach((x, i) => {
      const px = ((x + 1.2) / 2.4) * w;
      const on = !lab.on || match.done[i]!;
      q.fillStyle = on ? 'rgba(53,194,168,.28)' : 'rgba(255,255,255,.07)';
      q.beginPath();
      q.roundRect(px - 238, 12, 476, h - 24, 18);
      q.fill();
      txt(q, D.whats[i]!, px, 58, 42, '#ffffff', 'center', 900, 440);
      txt(q, on ? D.names[i]! : '?', px, 128, on ? 42 : 50, on ? '#7be8d2' : '#a99ab4', 'center', 900, 440);
    });
  });
  band.mesh.position.set(0, 0.115, 0.6);
  band.mesh.rotation.x = -0.7;
  g.add(band.mesh);
  addPaint(s, top, paint(0x5f3a20, boxG(2.46, 0.34, 0.03).rotateX(-0.7).translate(0, 0.102, 0.583)));

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: C_COLOR });
  tg(L.cell!, XS[0]! - 0.32, 0.24, CZ + 0.18);
  tg(L.dna!, XS[1]! + 0.4, 0.24, CZ + 0.18);
  tg(L.shield!, XS[2]! + 0.24, 0.76, CZ);

  // ── 상태 ──
  const prep = [1, 1, 1]; // 준비된 정도(0~1): 0~0.6 조각이 감, 0.6~1 방패가 섬
  const late = [0, 0, 0];
  let run = -1;
  let tip: HTMLElement | null = null;
  const m4 = new THREE.Matrix4();
  const match = new Match(
    [0, 1, 2],
    () => {
      lab.user();
      stop();
    },
    (a, b, ok) => {
      if (tip) tip.textContent = '';
      if (a < 0) return lab.res?.set('info', UI.pickFirst);
      if (!ok) return lab.res?.set('bad', D.bad[a]!);
      void b;
      band.redraw();
      lab.res?.set('info', match.all() ? `${D.ok[a]} ${D.linked}` : D.ok[a]!);
    },
    (a) => {
      if (tip) tip.textContent = lab.easy ? D.tips[a]! : '';
    }
  );
  const stop = (): void => {
    run = -1;
    late.fill(0);
  };
  const meet = (): void => {
    stop();
    run = 0;
    lab.res?.set('info', D.meeting);
  };
  const lab: Lab = new Lab(c, s, {
    text: STATIONS['germ-vaccine'],
    exp: D,
    notes: [RULE, SHIELD, BIG, 'simple'],
    view: { pos: W(0.1, 1.4, 2.8), target: W(0.08, 0.42, 0) },
    bubbleY: top + 1.35,
    controls: (p) => {
      match.ui(p.body, D.what, D.whats, [2, 0, 1], D.name, D.names, [1, 2, 0]);
      tip = p.body.appendChild(el('p', 'gm-tip'));
      addRow(p, btn(D.meet, 'meet', () => (lab.user(), meet()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      stop();
      match.clear();
      prep.fill(lab.on ? 0 : 1);
      if (tip) tip.textContent = '';
      band.redraw();
    },
    demo: () => {
      [0, 1, 2].forEach((i) => {
        lab.after(0.9 + i * 3.2, () => match.pick(i));
        lab.after(1.8 + i * 3.2, () => match.try(i, i));
      });
      lab.after(11, meet);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => (tip = null)
  });
  tags.add(STATIONS['germ-vaccine'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: C_COLOR });
  band.redraw();

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (run >= 0) {
        run += d;
        if (run >= 4.4) {
          run = -1;
          const n = match.done.filter(Boolean).length;
          if (n === 3) lab.demoing = false;
          lab.res?.set(n === 3 ? 'ok' : 'bad', n === 3 ? D.success : n ? D.some : D.none);
        }
      }
      let np = 0;
      XS.forEach((x, i) => {
        const on = !lab.on || match.done[i]!;
        prep[i] = on ? Math.min(1, prep[i]! + d / 2.2) : 0;
        if (run > 2.3 && !on) late[i] = Math.min(1, late[i]! + d * 1.2);
        const k = Math.max(clamp01((prep[i]! - 0.55) / 0.45), late[i]!);
        m4.makeScale(Math.max(1e-4, k), Math.max(1e-4, k), Math.max(1e-4, k)).setPosition(x, CY, CZ);
        shields.setMatrixAt(i, m4);
        rims.setMatrixAt(i, m4);
        // 병원체: 위에서 내려온다 → 방패에 닿으면 튕겨 올라가고, 방패가 없으면 세포 곁까지 온다
        const guardOn = prep[i]! > 0.9;
        const stopY = CY + (guardOn ? SR + 0.085 : CR + 0.085);
        let y = 1.35;
        let dx = 0;
        if (run >= 0) {
          const q = clamp01(run / 1.8);
          y = 1.15 + (stopY - 1.15) * q * q;
          const back = guardOn ? clamp01((run - 1.8) / 1.6) : clamp01((run - 3.2) / 1.1);
          if (back > 0) {
            y = stopY + back * 0.55;
            dx = Math.sin(back * 1.6) * 0.12;
          }
        }
        DUMMY.position.set(x + dx, y, CZ);
        DUMMY.rotation.set(t * 0.4, t * 0.7 + i, 0);
        const fade = run < 0 ? 0 : Math.min(1, run * 4) * (y > stopY + 0.45 ? 0 : 1);
        DUMMY.scale.setScalar(Math.max(1e-5, 0.085 * fade));
        DUMMY.updateMatrix();
        foes.setMatrixAt(i, DUMMY.matrix);
        // 조각들
        const p = prep[i]!;
        for (let j = 0; j < NP; j++) {
          const a = (j / NP) * 6.283 + t * 0.25;
          const tx = x + Math.cos(a) * (CR + 0.045);
          const tz = CZ + Math.sin(a) * (CR + 0.045);
          const ty = CY + Math.sin(j * 2.1) * 0.05;
          // 2 칸은 지시문이 들어간 뒤 세포에서 나온다
          const f = i === 2 ? clamp01((p - 0.35) / 0.3) : clamp01(p / 0.55 - j * 0.04);
          const from: Pt = i === 2 ? [x, CY, CZ] : [x, UP + 0.16, 0.28];
          DUMMY.position.set(from[0] + (tx - from[0]) * f, from[1] + (ty - from[1]) * f + (i === 2 ? 0 : Math.sin(f * Math.PI) * 0.12), from[2] + (tz - from[2]) * f);
          DUMMY.rotation.set(0, a, 0);
          // 지시문으로 만든 조각은 잠깐만 있다가 준다
          DUMMY.scale.setScalar(p <= 0.001 || (i === 2 && f <= 0) ? 1e-5 : i === 0 ? 0.032 : 0.019);
          DUMMY.updateMatrix();
          if (i === 0) weak.setMatrixAt(j, DUMMY.matrix);
          else prot.setMatrixAt(np++, DUMMY.matrix);
        }
      });
      for (const q of [shields, rims, foes, weak, prot]) q.instanceMatrix.needsUpdate = true;
      foes.visible = run >= 0;
      // 지시문: 받침에서 세포로 들어갔다가 사라진다
      const p2 = prep[2]!;
      const f = clamp01(p2 / 0.35);
      rna.visible = p2 > 0 && p2 < 0.75;
      rna.position.set(XS[2]!, UP + 0.12 + (CY - 0.06 - UP - 0.12) * f + Math.sin(f * Math.PI) * 0.1, 0.28 + (CZ + 0.06 - 0.28) * f);
      rna.scale.setScalar(Math.max(0.01, 1 - clamp01((p2 - 0.5) / 0.25)));
    },
    dispose: () => lab.dispose()
  };
}
