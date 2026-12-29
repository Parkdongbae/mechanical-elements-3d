// gene-cell — 다 자란 세포를 「되돌리는 문」으로 줄기세포로 되돌린 다음, 칸으로 보내 신경·근육·피부 세포로 기른다. 보통에서는 배아 줄기세포로도 시작한다.
// 줄기세포가 어떤 칸에서 자라느냐에 따라 다른 세포가 된다는 것만 보인다(기르는 조건·절차는 쓰지 않는다).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, canvasTex, clamp01, ease, el, photoStand, smooth, C_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, type Seg, Dots, Lab, Multi, addRow, boxG, cylG, latheG, mesh, paint, paintAll, pickSeg, rodG, sphG, stage } from '../kit';

const D = EXP.cell;
const T = STATIONS['gene-cell'];
/** 접시(다 자란 세포)와 문 뒤 자리(줄기세포) */
const DISH: Pt = [-0.95, 0.13, 0.12];
const BACK: Pt = [-0.14, 0.13, 0.12];
const DOOR_X = -0.55;
const TRAY: Pt[] = [[0.36, 0.09, -0.2], [0.74, 0.09, 0.2], [1.08, 0.09, -0.2]];

/** 세포 다섯 가지: 다 자란 세포 · 줄기세포 · 신경 · 근육 · 피부 */
const adultG = (): THREE.BufferGeometry[] => [paint(0x7f9cc4, new THREE.SphereGeometry(0.1, 26, 16).scale(1.15, 0.5, 0.85)), paint(0x3f5c8c, sphG(0.036, 0.01, 0.03, 0.02, 16))];
const stemG = (): THREE.BufferGeometry[] => [
  paint(0xf0b35a, sphG(0.092, 0, 0, 0, 26)),
  paint(0xf7d193, ...Array.from({ length: 16 }, (_, i) => {
    const y = 1 - ((i + 0.5) / 16) * 2;
    const a = i * 2.39996;
    const q = Math.sqrt(1 - y * y);
    return sphG(0.022, Math.cos(a) * q * 0.084, y * 0.084, Math.sin(a) * q * 0.084, 10);
  }))
];
const nerveG = (): THREE.BufferGeometry[] => {
  const arms: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = 1.1 + i * 1.02;
    const p: Pt = [Math.cos(a) * 0.075, 0, Math.sin(a) * 0.075];
    arms.push(rodG([0, 0, 0], p, 0.007), rodG(p, [p[0] + Math.cos(a + 0.6) * 0.03, 0, p[2] + Math.sin(a + 0.6) * 0.03], 0.0045), rodG(p, [p[0] + Math.cos(a - 0.6) * 0.03, 0, p[2] + Math.sin(a - 0.6) * 0.03], 0.0045));
  }
  arms.push(rodG([0, 0, 0], [0.17, 0, 0.0], 0.0075), rodG([0.17, 0, 0], [0.2, 0, 0.025], 0.005), rodG([0.17, 0, 0], [0.2, 0, -0.025], 0.005));
  return [paint(0x8a6bc8, sphG(0.032, 0, 0, 0, 16), ...arms), paint(0x4c3580, sphG(0.014, 0, 0.024, 0, 10))];
};
const muscleG = (): THREE.BufferGeometry[] => [
  paint(0xd4574e, new THREE.SphereGeometry(0.03, 20, 14).scale(4.6, 0.8, 1)),
  paint(0xf0a49a, ...[-0.075, -0.045, -0.015, 0.015, 0.045, 0.075].map((x) => new THREE.TorusGeometry(0.03 * Math.sqrt(1 - (x / 0.138) ** 2), 0.004, 6, 20).rotateY(Math.PI / 2).scale(1, 0.82, 1).translate(x, 0, 0)))
];
const skinG = (): THREE.BufferGeometry[] => [paint(0xe8b48e, cylG(0.056, 0.026, 'y', 0, 0, 0, 6)), paint(0xb8764e, new THREE.SphereGeometry(0.017, 12, 8).scale(1, 0.5, 1).translate(0, 0.013, 0))];

/** 칸마다 자란 세포들의 자리 */
const NERVE: [number, number, number][] = [[-0.06, -0.1, 0.1], [0.0, 0.02, -0.2], [-0.07, 0.12, 0.15]];
const MUSCLE: [number, number, number][] = [-0.12, -0.06, 0, 0.06, 0.12].map((z, i) => [(i % 2) * 0.03 - 0.015, z, 0]);
const SKIN: [number, number, number][] = [[0, 0, 0], ...Array.from({ length: 6 }, (_, i): [number, number, number] => [Math.cos((i / 6) * Math.PI * 2 + Math.PI / 6) * 0.102, Math.sin((i / 6) * Math.PI * 2 + Math.PI / 6) * 0.102, 0])];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  const M = c.M;
  const dish = (x: number, z: number, r: number): THREE.BufferGeometry => paint(0xdfe9f2, latheG([[0, 0.02], [r, 0.02], [r + 0.012, 0.075], [r + 0.022, 0.075], [r + 0.012, 0], [0, 0]], x, 0, z, 40));
  const COL = [0x8a6bc8, 0xd4574e, 0xd9905e];
  st.put(
    dish(DISH[0], DISH[2], 0.19),
    dish(BACK[0], BACK[2], 0.17),
    paint(0xf6dcc0, cylG(0.185, 0.012, 'y', DISH[0], 0.028, DISH[2], 40), cylG(0.165, 0.012, 'y', BACK[0], 0.028, BACK[2], 40)),
    // 되돌리는 문: 둥근 테와 받침
    paint(C_COLOR, new THREE.TorusGeometry(0.2, 0.03, 12, 44).rotateY(Math.PI / 2).translate(DOOR_X, 0.27, DISH[2]), boxG(0.1, 0.07, 0.3, DOOR_X, 0.035, DISH[2])),
    // 칸 셋
    ...TRAY.map(([x, , z], i) => paint(COL[i]!, boxG(0.36, 0.05, 0.02, x, 0.045, z + 0.18), boxG(0.36, 0.05, 0.02, x, 0.045, z - 0.18), boxG(0.02, 0.05, 0.38, x - 0.18, 0.045, z), boxG(0.02, 0.05, 0.38, x + 0.18, 0.045, z))),
    paint(0xfaf6f0, ...TRAY.map(([x, , z]) => boxG(0.36, 0.02, 0.36, x, 0.015, z)))
  );
  // 문 안의 되돌아가는 화살(도는 화살표 그림)
  const swirl = new THREE.Mesh(
    new THREE.CircleGeometry(0.175, 40),
    new THREE.MeshBasicMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
      map: canvasTex(256, 256, (q) => {
        q.fillStyle = 'rgba(150,226,200,.4)';
        q.fillRect(0, 0, 256, 256);
        q.strokeStyle = '#1f7a5c';
        q.fillStyle = '#1f7a5c';
        q.lineWidth = 16;
        for (const a of [0, Math.PI]) {
          q.beginPath();
          q.arc(128, 128, 76, a + 0.5, a + 2.6);
          q.stroke();
          q.save();
          q.translate(128 + Math.cos(a + 0.42) * 76, 128 + Math.sin(a + 0.42) * 76);
          q.rotate(a + 0.42);
          q.beginPath();
          q.moveTo(-26, 6);
          q.lineTo(26, 6);
          q.lineTo(0, -34);
          q.fill();
          q.restore();
        }
      })
    })
  );
  const swirlG = new THREE.Group();
  swirlG.position.set(DOOR_X, 0.27, DISH[2]);
  swirlG.rotation.y = -Math.PI / 2 + 0.55; // 앞에서도 그림이 보이게 비스듬히
  swirlG.add(swirl);
  g.add(swirlG);

  const adult = mesh(g, M.vc, ...adultG());
  const stem = mesh(g, M.vc, ...stemG());
  const kinds = [new Dots(g, paintAll(nerveG()), M.vc, NERVE.length), new Dots(g, paintAll(muscleG()), M.vc, MUSCLE.length), new Dots(g, paintAll(skinG()), M.vc, SKIN.length)];
  const spots = [NERVE, MUSCLE, SKIN];

  tg(T.labels.dish!, DISH[0], 0.05, 0.4);
  tg(T.labels.door!, DOOR_X, 0.56, DISH[2]);
  D.kinds.forEach((t, i) => tg(t, TRAY[i]![0], 0.05, TRAY[i]![2] + 0.23));
  photoStand(c, s, st.top, 'gene-cell-plant-tubes', { lx: -0.1, lz: -0.6, y: 0.62, width: 0.72 });

  // ── 상태 ──
  let start = 0; // 0 다 자란 세포 · 1 배아 줄기세포
  let back = false; // 되돌렸나
  let run = -1; // 보내는 중(0~1)
  let turn = -1; // 되돌리는 중(0~1)
  let bounce = false; // 다 자란 세포를 그대로 보냄
  let dest = 0;
  let full = [true, true, true];
  let used = [false, false];
  const size = [1, 1, 1];
  let segS: Seg | null = null;
  let startBox: HTMLElement | null = null;
  let state: HTMLElement | null = null;
  const to = new Multi(D.tos, () => lab.user(), () => {}, true);
  const isStem = (): boolean => start === 1 || back;
  const goal = (): number => (lab.easy ? 2 : 3);
  const count = (): number => full.filter(Boolean).length;
  const say = (): void => {
    if (state) state.textContent = D.state[start ? 2 : back ? 1 : 0]!;
  };
  /** 움직이던 것을 바로 끝맺는다(누른 뒤에 앞의 일이 뒤늦게 글을 바꾸지 않게) */
  const settle = (): void => {
    if (turn >= 0) back = true;
    turn = run = -1;
    say();
  };
  const revert = (): void => {
    settle();
    if (start) return void lab.res?.set('info', D.embryo);
    if (back) return void lab.res?.set('info', D.already);
    turn = 0;
  };
  const send = (): void => {
    settle();
    const i = to.one;
    if (i < 0) return void lab.res?.set('info', D.noTo);
    // 칸이 모두 찼어도 아직 써 보지 않은 세포가 있으면 다시 기를 수 있다
    const again = !lab.easy && count() >= 3 && !used[start];
    if (full[i] && !again) return void lab.res?.set('info', count() >= 3 ? D.fullAll : D.full);
    dest = i;
    bounce = !isStem();
    if (again) full[i] = false;
    run = 0;
  };
  const arrived = (): void => {
    if (bounce) return void lab.res?.set('bad', D.direct);
    full[dest] = true;
    used[start] = true;
    back = false;
    to.clear();
    say();
    const both = used.every(Boolean);
    if (count() >= goal() && (lab.easy || both)) return lab.win(lab.easy ? D.ok : D.okBoth);
    lab.res?.set('info', fill(D.grown, { 것: D.kinds[dest]! }) + (count() < 3 ? D.more : '') + (!lab.easy && !both ? D.other : ''));
  };
  const setStart = (i: number): void => {
    settle();
    start = i;
    back = false;
    segS?.set(i);
    say();
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', D.note],
    view: { pos: W(0.05, 1.35, 2.6), target: W(0.02, 0.24, 0.05) },
    bubbleY: st.top + 1.4,
    controls: (p) => {
      startBox = el('div');
      const n0 = p.body.childElementCount;
      segS = pickSeg(p, D.start, D.starts, 'start', (i) => (lab.user(), setStart(i)));
      while (p.body.childElementCount > n0) startBox.appendChild(p.body.children[n0]!);
      p.body.appendChild(startBox);
      state = p.body.appendChild(el('p', 'gn-state'));
      addRow(p, btn(D.back, 'back', () => (lab.user(), revert())));
      to.ui(p.body, D.to, 'to');
      addRow(p, btn(D.go, 'go', () => (lab.user(), send()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      turn = run = -1;
      start = 0;
      back = false;
      full = lab.on ? [false, false, false] : [true, true, true];
      used = [false, false];
      to.clear();
      segS?.set(0);
      startBox?.classList.toggle('gn-hide', lab.easy);
      say();
    },
    demo: () => {
      let a = 1;
      const act = (gap: number, f: () => void): void => {
        lab.after(a, f);
        a += gap;
      };
      for (let i = 0; i < goal(); i++) {
        if (i === 2) act(1, () => setStart(1));
        else act(2.4, revert);
        act(0.8, () => to.set(i, true));
        act(3.4, send);
      }
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      segS = null;
      startBox = state = null;
    }
  });

  const from = new THREE.Vector3();
  const now = new THREE.Vector3(...DISH);
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (turn >= 0) {
        turn += d / 1.7;
        if (turn >= 1) {
          turn = -1;
          back = true;
          say();
          lab.res?.set('info', D.backOk);
        }
      }
      const home = isStem() ? BACK : DISH;
      let k = 0;
      if (run >= 0) {
        run += d / 2.4;
        k = clamp01(run);
      }
      const goingBack = turn >= 0 ? smooth(0, 1, turn) : 0;
      from.set(...home);
      if (turn >= 0) from.set(DISH[0] + (BACK[0] - DISH[0]) * goingBack, DISH[1] + Math.sin(goingBack * Math.PI) * 0.14, DISH[2]);
      let grow = 0;
      if (run >= 0) {
        const q = TRAY[dest]!;
        const m = smooth(0, 0.5, k);
        const w = bounce ? m * (1 - smooth(0.7, 1, k)) : m;
        now.set(from.x + (q[0] - from.x) * w, from.y + (q[1] + 0.05 - from.y) * w + Math.sin(w * Math.PI) * 0.34, from.z + (q[2] - from.z) * w);
        grow = bounce ? 0 : smooth(0.55, 1, k);
      } else now.copy(from);
      const stemOn = turn >= 0 ? goingBack > 0.5 : isStem();
      const s0 = (1 - grow) * (1 + Math.sin(t * 2) * 0.02);
      adult.visible = !stemOn;
      stem.visible = stemOn && s0 > 0.02;
      adult.position.copy(now);
      stem.position.copy(now);
      stem.scale.setScalar(Math.max(0.01, s0));
      stem.rotation.y = t * 0.3;
      swirl.rotation.z = turn >= 0 ? -t * 6 : -t * 0.5;
      for (let i = 0; i < 3; i++) {
        const goalS = full[i] ? 1 : run >= 0 && !bounce && dest === i ? grow : 0;
        size[i] = goalS === 1 || goalS === 0 ? ease(size[i]!, goalS, d, 8) : goalS;
        const [x, y, z] = TRAY[i]!;
        spots[i]!.forEach((q, j) => {
          const e = clamp01(size[i]! * 1.6 - (j / spots[i]!.length) * 0.6);
          kinds[i]!.set(j, x + q[0] * e, y - 0.045 + (i === 2 ? 0 : 0.02), z + q[1] * e, e, 0, q[2]);
        });
        kinds[i]!.flush();
      }
      if (run >= 1) {
        run = -1;
        arrived();
      }
    },
    dispose: () => lab.dispose()
  };
}
