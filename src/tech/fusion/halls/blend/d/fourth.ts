// blend-fourth 「4차 산업 혁명과 융합」 — 다섯 기술 카드를 집·길·가게의 쓰일 자리에 잇는다. 맞게 이으면 그 자리가 움직인다(FV-021, FV-003).
// 실패: 카드를 고르지 않음 · 맞지 않는 자리(그 기술이 하는 일과 견줌). 다섯 자리를 모두 이으면 성공. 아래에 생각 고르기.
// 그리기 호출: 자리 등 1 · 이음 점 1 · 전등 불빛 1 · 로봇 1 · 차 1 · 막대그래프 1 · 신호 점 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, BAND, ease, el, paint as dye } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, FlowDots, Lab, LampSet, houseG, pBall, pBox, pCyl, pRod, stage, toggles } from '../kit';

const D = EXP.fourth;
const T = STATIONS['blend-fourth'];
const L = T.labels;
const N = 5;
/** 카드 자리(앞줄)와 쓰일 자리(뒤) */
const CARD: Pt[] = [-0.96, -0.48, 0, 0.48, 0.96].map((x) => [x, 0.1, 0.6]);
const SPOT: Pt[] = [
  [-0.98, 0.42, -0.155],
  [-0.62, 0.21, -0.16],
  [-0.17, 0.58, -0.45],
  [0.82, 0.045, -0.035],
  [1.02, 0.46, -0.462]
];
/** 카드 색은 띠 색 약속을 따른다: 앞의 넷은 정보통신(보라의 짙고 옅음으로만 구별), 로봇은 재료와 제조 */
const COLS = [BAND.info.color, 0xb79af0, 0x5f3aa8, 0xd2c2f6, BAND.make.color];
const DOTS = 18;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  const g: THREE.BufferGeometry[] = [pBox(0xdfe8d6, 2.5, 0.02, 1.02, 0, 0.01, -0.22), pBox(0x8f969e, 0.5, 0.006, 1.02, 0.02, 0.023, -0.22)];
  for (let i = 0; i < 4; i++) g.push(pBox(0xffffff, 0.02, 0.004, 0.14, 0.02, 0.027, -0.62 + i * 0.26));
  // 집: 앞이 열린 방 하나(전등 · 말로 부리는 기기)
  const wall = 0xf0dfc8;
  g.push(pBox(wall, 0.78, 0.52, 0.03, -0.8, 0.28, -0.5), pBox(wall, 0.03, 0.52, 0.56, -1.175, 0.28, -0.235), pBox(wall, 0.03, 0.52, 0.56, -0.425, 0.28, -0.235), pBox(0xc99a6a, 0.75, 0.02, 0.56, -0.8, 0.03, -0.235));
  const roof = houseG(0.84, 0.52, 0.56, -0.8, 0.02, -0.235).roof;
  g.push(dye(roof, 0xa85a48));
  // 전등(천장에 매달림) · 탁자 · 기기
  g.push(pRod(0x3a3f45, [-0.98, 0.54, -0.22], [-0.98, 0.42, -0.22], 0.006), pCyl(0xe07b2e, 0.02, 0.06, 'y', -0.98, 0.41, -0.22, 20, 0.07), pBox(0xb98a5a, 0.26, 0.02, 0.2, -0.62, 0.16, -0.2), pRod(0xb98a5a, [-0.62, 0.03, -0.2], [-0.62, 0.15, -0.2], 0.02), pCyl(0x55606c, 0.035, 0.1, 'y', -0.62, 0.22, -0.2, 24), pCyl(0x8b5cd6, 0.036, 0.012, 'y', -0.62, 0.262, -0.2, 24));
  // 길: 통신 기둥
  g.push(pRod(0x6a737c, [-0.17, 0.02, -0.5], [-0.17, 0.62, -0.5], 0.012), pBox(0xe6eaee, 0.05, 0.12, 0.03, -0.17, 0.58, -0.47), pRod(0x6a737c, [-0.17, 0.62, -0.5], [-0.17, 0.72, -0.5], 0.004));
  // 가게: 앞이 열린 칸, 선반과 판
  g.push(pBox(0xe3e6f2, 0.8, 0.5, 0.03, 0.82, 0.27, -0.5), pBox(0xe3e6f2, 0.03, 0.5, 0.5, 0.435, 0.27, -0.265), pBox(0xe3e6f2, 0.03, 0.5, 0.5, 1.205, 0.27, -0.265), pBox(0xd5c9b4, 0.77, 0.02, 0.5, 0.82, 0.03, -0.265));
  for (let i = 0; i < 6; i++) {
    const a = pBox(i % 2 ? 0xffffff : 0x5a6fc0, 0.137, 0.014, 0.24, 0.477 + i * 0.137, 0.54, -0.12);
    g.push(a);
  }
  g.push(pBox(0xb98a5a, 0.24, 0.016, 0.16, 0.57, 0.16, -0.4), pBox(0xb98a5a, 0.24, 0.016, 0.16, 0.57, 0.3, -0.4), pBox(0xb98a5a, 0.012, 0.28, 0.16, 0.45, 0.17, -0.4), pBox(0xb98a5a, 0.012, 0.28, 0.16, 0.69, 0.17, -0.4), pBox(0xc99a62, 0.08, 0.07, 0.08, 0.52, 0.203, -0.4), pBox(0xc99a62, 0.08, 0.07, 0.08, 0.62, 0.343, -0.4), pBox(0x25303c, 0.3, 0.2, 0.01, 1.02, 0.35, -0.475));
  // 카드 다섯(세운 판)
  CARD.forEach(([x, , z], i) => {
    const k = pBox(COLS[i]!, 0.3, 0.16, 0.016, 0, 0.08, 0);
    k.rotateX(-0.25);
    k.translate(x, 0.02, z);
    g.push(k, pBox(0xffffff, 0.32, 0.02, 0.08, x, 0.01, z - 0.01));
  });
  st.put(g, M.paint);
  D.cards.forEach((t, i) => st.tg(t, CARD[i]![0], 0.225, CARD[i]![2] - 0.0));
  st.tg(L.home!, -0.8, 0.94, -0.2);
  st.tg(L.road!, 0.02, 0.8, -0.5);
  st.tg(L.shop!, 0.82, 0.64, -0.12);

  // ── 움직이는 것 ──
  const glowM = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.33, 28, 1, true), glowM);
  shade.position.set(-0.98, 0.215, -0.22);
  shade.renderOrder = 2;
  st.g.add(shade);
  const robot = st.mesh(
    [pBox(0xf2f2ee, 0.13, 0.12, 0.13, 0, 0.1, 0), pCyl(0x2a2d31, 0.026, 0.14, 'x', 0, 0.03, 0.04), pCyl(0x2a2d31, 0.026, 0.14, 'x', 0, 0.03, -0.04), pBall(0xf2f2ee, 0.045, 0, 0.2, 0), pBox(0x2a9aa8, 0.055, 0.02, 0.004, 0, 0.205, 0.043), pRod(0x6a737c, [-0.07, 0.13, 0], [-0.05, 0.12, 0.11], 0.01), pRod(0x6a737c, [0.07, 0.13, 0], [0.05, 0.12, 0.11], 0.01), pBox(0xc99a62, 0.1, 0.08, 0.08, 0, 0.12, 0.13)],
    M.paint,
    0.6,
    0.04,
    -0.1
  );
  const car = st.mesh([pBox(0x3a86d4, 0.12, 0.05, 0.26, 0, 0.05, 0), pBox(0x3a86d4, 0.11, 0.045, 0.14, 0, 0.095, -0.01), pBox(0x25303c, 0.112, 0.03, 0.11, 0, 0.095, -0.01), ...[-0.055, 0.055].flatMap((x) => [-0.08, 0.08].map((z) => pCyl(0x22262b, 0.026, 0.022, 'x', x, 0.026, z)))], M.paint, 0.1, 0.026, 0);
  const barG = pBox(0xffb14a, 0.03, 1, 0.006, 0, 0.5, 0);
  const bars = new THREE.InstancedMesh(barG, M.paint, 6);
  bars.frustumCulled = false;
  st.g.add(bars);
  const say = new LampSet([[-0.62, 0.275, -0.2]], new THREE.SphereGeometry(0.022, 16, 12), 0x4b4557, 0xc9a6ff);
  const spots = new LampSet(SPOT, new THREE.SphereGeometry(0.026, 16, 12), 0xb7a9ae, 0x6df0a0);
  const flow = new FlowDots([[-0.17, 0.6, -0.46], [-0.02, 0.5, -0.24], [0.1, 0.16, 0]], 8, 0.013, M.signal);
  const linkM = new THREE.MeshBasicMaterial({ toneMapped: false });
  const links = new THREE.InstancedMesh(new THREE.SphereGeometry(0.011, 10, 8), linkM, N * DOTS);
  links.frustumCulled = false;
  const col = new THREE.Color();
  for (let i = 0; i < N; i++) for (let k = 0; k < DOTS; k++) links.setColorAt(i * DOTS + k, col.set(COLS[D.right[i]!]!));
  st.g.add(say.mesh, spots.mesh, flow.mesh, links);

  let pick = -1;
  let done = Array<boolean>(N).fill(false);
  let cardTg: ReturnType<typeof toggles> | null = null;
  let spotTg: ReturnType<typeof toggles> | null = null;
  let tip: HTMLElement | null = null;
  let count: HTMLElement | null = null;
  const live = { on: false };
  const o = new THREE.Object3D();
  const place = (): void => {
    for (let i = 0; i < N; i++) {
      const a = CARD[D.right[i]!]!;
      const b = SPOT[i]!;
      const on = done[i] || !live.on;
      for (let k = 0; k < DOTS; k++) {
        const u = (k + 0.5) / DOTS;
        o.position.set(a[0] + (b[0] - a[0]) * u, a[1] + 0.12 + (b[1] - a[1] - 0.12) * u + Math.sin(u * Math.PI) * (i === 4 ? 0.08 : 0.24), a[2] + (b[2] - a[2]) * u);
        o.scale.setScalar(on ? 1 : 1e-5);
        o.updateMatrix();
        links.setMatrixAt(i * DOTS + k, o.matrix);
      }
    }
    links.instanceMatrix.needsUpdate = true;
  };
  const sync = (): void => {
    cardTg?.paint(D.cards.map((_, i) => i === pick));
    spotTg?.paint(done);
    spotTg?.btns.forEach((b, i) => {
      b.textContent = `${done[i] ? '✓ ' : ''}${D.spots[i]}`;
      b.classList.toggle('bl-blink', false);
    });
    if (tip) {
      tip.style.display = lab.easy && pick >= 0 ? '' : 'none';
      if (pick >= 0) tip.textContent = `${D.cards[pick]} — ${D.does[pick]}`;
    }
    if (count) count.textContent = fill(D.count, { 수: done.filter(Boolean).length });
    place();
  };
  const choose = (i: number): void => {
    pick = i;
    lab.res?.set('', '');
    sync();
  };
  const join = (i: number): void => {
    if (done[i]) return;
    if (pick < 0) return void lab.res?.set('bad', D.first);
    if (D.right[i] !== pick) {
      const also = (D.also[i] as number[]).includes(pick);
      return void lab.res?.set(also ? 'info' : 'bad', fill(also ? D.alsoText : D.bad, { 카드: D.cards[pick]! }));
    }
    done[i] = true;
    pick = -1;
    const all = done.every(Boolean);
    if (all) lab.demoing = false;
    lab.res?.set('ok', all ? `${D.ok[i]} ${D.success}` : D.ok[i]!);
    sync();
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple'],
    view: { pos: st.W(0, 1.45, 2.85), target: st.W(0, 0.36, 0) },
    bubbleY: st.top + 1.35,
    controls: (p) => {
      live.on = true;
      p.body.appendChild(el('div', 'bl-sec', D.pick));
      cardTg = toggles(p.body, D.cards, 'card', (i) => (lab.user(), choose(i)));
      tip = el('p', 'bl-tip');
      p.body.appendChild(tip);
      p.body.appendChild(el('div', 'bl-sec', D.spot));
      spotTg = toggles(p.body, D.spots, 'spot', (i) => (lab.user(), join(i)));
      count = el('p', 'bl-count');
      p.body.appendChild(count);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    reset: () => {
      pick = -1;
      done = Array<boolean>(N).fill(false);
      sync();
    },
    demo: () => {
      lab.after(0.8, () => choose(1));
      lab.after(2.0, () => join(0));
      lab.after(4.0, () => choose(4));
      lab.after(5.2, () => join(3));
    },
    exit: () => {
      cardTg = spotTg = null;
      tip = count = null;
      live.on = false;
      sync();
    }
  });
  place();

  const k = Array<number>(N).fill(0);
  let walk = 0;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      for (let i = 0; i < N; i++) {
        k[i] = ease(k[i]!, done[i] || !lab.on ? 1 : 0, d, 4);
        spots.set(i, done[i] || !lab.on ? 1 : 0);
      }
      // 전등: 이어지기 전에는 켜져 있고, 이으면 밖에서 끈다(전시 모습에서는 켜졌다 꺼진다)
      const lit = lab.on ? 1 - k[0]! : Math.sin(t * 0.8) > 0 ? 1 : 0;
      glowM.opacity = 0.5 * lit;
      shade.visible = lit > 0.03;
      say.set(0, k[1]! > 0.5 ? Math.round((0.55 + 0.45 * Math.sin(t * 7)) * 8) / 8 : 0);
      flow.update(d, k[2]! > 0.5 ? 0.9 : 0);
      car.position.z = -0.22 + Math.sin(t * 0.6) * 0.3 * (0.35 + 0.65 * k[2]!);
      if (k[2]! > 0.5) flow.setPath([[-0.17, 0.6, -0.46], [-0.02, 0.5, (car.position.z - 0.46) / 2], [0.1, 0.16, car.position.z]]);
      walk += d * k[3]!;
      const w = (Math.sin(walk * 0.9 - Math.PI / 2) + 1) / 2;
      robot.position.set(0.62 + w * 0.42, 0.04, -0.12);
      robot.rotation.y = Math.cos(walk * 0.9 - Math.PI / 2) > 0 ? ease(robot.rotation.y, 0.7, d, 5) : ease(robot.rotation.y, -0.7, d, 5);
      for (let i = 0; i < 6; i++) {
        const h = [0.05, 0.08, 0.06, 0.11, 0.15, 0.13][i]! * k[4]! + 0.004;
        o.position.set(0.91 + i * 0.044, 0.265, -0.466);
        o.scale.set(1, h, 1);
        o.updateMatrix();
        bars.setMatrixAt(i, o.matrix);
      }
      bars.instanceMatrix.needsUpdate = true;
    },
    dispose: () => lab.dispose()
  };
}
