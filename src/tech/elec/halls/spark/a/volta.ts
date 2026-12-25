// spark-volta 볼타 전지 — 구리·젖은 판지·아연을 쌓고 위아래 전선을 이어 불을 켠다. 아래 구리 쪽이 +, 위 아연 쪽이 −(값 표 E1-007, 전류는 + 에서 나와 − 로).
// 쉬움: 한 층(세 장)씩, 보통: 한 장씩 골라 쌓기. 실패: 빈 더미 · 전선 안 이음 · 판지 빠짐 · 마른 판지 · 차례 바뀜. 전압 숫자는 쓰지 않는다.

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Flow, StationLab, frameOf, plinth, register, light, photoStand, boxG, cylG, wireG, mergeGeos, ease, A_COLOR } from '../common';
import { STATIONS, E_VOLTA as E, UI, fill } from '../data';
import { SLOTS } from '../zone';

type K = 0 | 1 | 2 | 3; // 구리 · 젖은 판지 · 아연 · 마른 판지
const MAX = 18;
const PX = -0.12;
const R = 0.15;
const TH = [0.024, 0.02, 0.024, 0.02];
const LX = 0.62;

export function buildVolta(c: Ctx): Part {
  const t = STATIONS['spark-volta'];
  const s = SLOTS['spark-volta'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const base = 0.06;
  f.S(cylG(0.24, 0.26, 0.05, PX), M.woodDark);
  f.S(cylG(0.16, 0.16, 0.012, PX, 0.049), M.copper);
  // 판을 잡아 주는 유리 막대 셋
  const posts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) posts.push(cylG(0.01, 0.01, 0.62, PX + Math.sin((i * Math.PI * 2) / 3 + 1) * (R + 0.018), 0.05, Math.cos((i * Math.PI * 2) / 3 + 1) * (R + 0.018), 8));
  f.S(mergeGeos(posts), M.cream);
  // 판(종류마다 InstancedMesh)
  const mats = [M.copper, c.P.get('spark:wetCard', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x2f6f96 : 0x2a5f80, roughness: 0.35 })), M.zinc, M.card];
  const discs = TH.map((h, i): THREE.InstancedMesh => {
    const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(i === 1 || i === 3 ? R - 0.012 : R, i === 1 || i === 3 ? R - 0.012 : R, h * 0.94, 32), mats[i]!, MAX);
    m.count = 0;
    m.frustumCulled = false;
    f.g.add(m);
    return m;
  });
  // 전구
  f.S(cylG(0.1, 0.11, 0.05, LX, 0), M.woodDark);
  f.S(cylG(0.04, 0.045, 0.08, LX, 0.05), M.brass);
  f.S(new THREE.SphereGeometry(0.085, 22, 16).translate(LX, 0.21, 0), M.glass);
  const fmat = new THREE.MeshStandardMaterial({ color: 0x5a4630, emissive: 0xffb347, emissiveIntensity: 0 });
  const fil = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 16, Math.PI).translate(LX, 0.2, 0), fmat);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.081, 18, 12).translate(LX, 0.21, 0), new THREE.MeshBasicMaterial({ color: c.bright ? 0xff9c0a : 0xffc860, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  halo.renderOrder = 2; // 유리보다 나중에 그려야 불빛이 유리 빛에 묻히지 않는다
  f.g.add(fil, halo);
  // 전선: 아래(+) → 전구, 전구 → 위(−). 위 전선은 더미 높이를 따라 다시 짓는다
  f.S(wireG([[PX + 0.15, 0.056, 0], [PX + 0.3, 0.02, 0.1], [LX - 0.12, 0.02, 0.1], [LX - 0.05, 0.075, 0]], 0.009), M.wire);
  const top = new THREE.Mesh(new THREE.BufferGeometry(), M.wire);
  f.g.add(top);
  // 남은 판을 담은 상자
  f.S(boxG(0.5, 0.02, 0.34, -0.82, 0.01, 0.05), M.wood);
  for (const [i, x] of [-0.96, -0.82, -0.68].entries()) {
    const k = [0, 1, 2][i]!;
    const g: THREE.BufferGeometry[] = [];
    for (let j = 0; j < 3; j++) g.push(cylG(0.065, 0.065, 0.018, x, 0.02 + j * 0.02, 0.05 + (i - 1) * 0.05, 20));
    f.S(mergeGeos(g), mats[k]!);
  }
  f.label(t.labels.cu!, -1.02, 0.17, 0.12);
  f.label(t.labels.card!, -0.82, 0.25, 0.14);
  f.label(t.labels.zn!, -0.6, 0.17, 0.16);
  f.label(t.labels.pile!, PX, 0.83, 0.02);
  f.label(t.labels.lamp!, LX, 0.05, 0.2);
  c.labels.add('+', f.W(PX + 0.27, 0.11, 0.16), { yaw: s.yaw, color: 0xc8443a });
  photoStand(c, f, { lx: 1.08, lz: -0.35, width: 0.42 });
  light(c, [s.pos[0], 5.2, s.pos[1] - 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.36 });

  const S = { pile: [] as K[], wire: false, glow: 0, topY: base, drop: 0 };
  const flow = new Flow(c.beads, 30, [[0, 0, 0], [1, 0, 0]], f.g.matrixWorld, 0.012);
  const m4 = new THREE.Matrix4();
  const height = (): number => S.pile.reduce<number>((a, k) => a + TH[k]!, 0);
  /** 바른 층 수와 까닭 */
  const judge = (): { n: number; why: string } => {
    // 온전한 층 위에 구리 판 한 장만 더 얹힌 것은 전선이 닿는 자리일 뿐이라 전류를 막지 않는다
    const p = S.pile.length > 1 && S.pile[S.pile.length - 1] === 0 && S.pile[S.pile.length - 2] === 2 ? S.pile.slice(0, -1) : S.pile;
    if (!p.length) return { n: 0, why: E.badNone };
    if (p.includes(3)) return { n: 0, why: E.badDry };
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i]!;
      const b = p[i + 1]!;
      // 층 안에서 구리와 아연이 바로 닿음(다음 층의 구리가 아연 위에 놓이는 것은 맞다)
      if (a === 0 && b === 2) return { n: 0, why: E.badTouch };
      if (b !== (((a as number) + 1) % 3)) return { n: 0, why: E.badOrder };
    }
    if (p[0] !== 0) return { n: 0, why: E.badOrder };
    if (p.length < 3 || p[p.length - 1] !== 2) return { n: 0, why: E.badNone };
    return { n: p.length / 3, why: '' };
  };
  const rebuildTop = (): void => {
    top.geometry.dispose();
    const y = base + height();
    const on = S.wire && S.pile.length > 0;
    const pts: P3[] = on
      ? [[PX, y + 0.008, 0], [PX + 0.06, y + 0.05, 0], [LX - 0.02, y + 0.05 > 0.4 ? y + 0.05 : 0.4, -0.1], [LX + 0.13, 0.2, -0.06], [LX + 0.05, 0.075, 0]]
      : [[PX + 0.32, 0.36, 0.0], [LX - 0.02, 0.42, -0.1], [LX + 0.13, 0.2, -0.06], [LX + 0.05, 0.075, 0]];
    top.geometry = wireG(pts, 0.009);
    flow.setPath([[PX + 0.15, 0.056, 0], [PX + 0.3, 0.02, 0.1], [LX - 0.12, 0.02, 0.1], [LX - 0.05, 0.075, 0], [LX - 0.03, 0.2, 0], [LX, 0.23, 0], [LX + 0.03, 0.2, 0], [LX + 0.05, 0.075, 0], ...pts.slice(0, on ? 4 : 0).reverse(), [PX, base, 0]]);
  };
  const place = (): void => {
    const n = [0, 0, 0, 0];
    let y = base;
    S.pile.forEach((k, i) => {
      const h = TH[k]!;
      const lift = i === S.pile.length - 1 ? S.drop * 0.14 : 0;
      discs[k]!.setMatrixAt(n[k]!++, m4.makeTranslation(PX, y + h / 2 + lift, 0));
      y += h;
    });
    discs.forEach((d, i) => {
      d.count = n[i]!;
      d.instanceMatrix.needsUpdate = true;
    });
  };
  let bWire: HTMLButtonElement | null = null;
  let bar: { set(k: number, text?: string, color?: string): void } | null = null;
  const live = (): number => (S.wire ? judge().n : 0);
  const check = (l: StationLab): void => {
    if (!S.wire) {
      if (S.pile.length) l.fail(E.badOpen);
      else l.say('', '');
      return;
    }
    const j = judge();
    if (!j.n) l.fail(j.why);
    else if (j.n < 4) l.info(E.weak);
    else l.win(E.ok, E.why, E.whyBad);
  };
  const add = (l: StationLab, ks: K[]): void => {
    if (S.pile.length + ks.length > MAX) {
      l.info(E.full);
      return;
    }
    S.pile.push(...ks);
    S.drop = 1;
    rebuildTop();
    if (S.wire) {
      // 보통 단계에서 한 장씩 얹는 동안에는 층이 끝날 때 판단한다
      if (l.easy || S.pile.length % 3 === 0 || ks[0] === 3) check(l);
      else l.say('', '');
    } else l.say('', '');
  };
  const wire = (l: StationLab, v: boolean): void => {
    S.wire = v;
    rebuildTop();
    check(l);
  };
  const lab = new StationLab(c, {
    t,
    color: A_COLOR,
    view: f.view(2.35, 0.85, 0.38, 0.02),
    orbit: [1.2, 5],
    how: E.how,
    notes: ['simple', 'exp'],
    ui(l, host) {
      if (l.easy) l.row(host, l.btn(E.layer, 'layer', () => add(l, [0, 1, 2])), l.btn(E.unlayer, 'unlayer', () => { S.pile.length = Math.max(0, S.pile.length - 3); rebuildTop(); if (S.wire) check(l); else l.say('', ''); }));
      else {
        l.pick(host, '', E.pieces, 'piece', (i) => add(l, [i as K]));
        l.row(host, l.btn(E.undo, 'undo', () => { S.pile.pop(); rebuildTop(); if (S.wire) check(l); else l.say('', ''); }), l.btn(E.empty, 'empty', () => { S.pile = []; rebuildTop(); if (S.wire) check(l); else l.say('', ''); }));
      }
      bWire = l.btn(UI.wireOn, 'wire', () => wire(l, !S.wire));
      l.row(host, bWire);
      bar = l.bar(host, E.gauge);
    },
    paint() {
      if (bWire) {
        bWire.textContent = S.wire ? UI.wireOff : UI.wireOn;
        bWire.classList.toggle('sk-on', S.wire);
      }
      const n = judge().n;
      bar?.set(n / 6, fill(E.layers, { 수: n }));
    },
    reset() {
      S.pile = [];
      S.wire = false;
      S.drop = 0;
      rebuildTop();
    },
    demo(l) {
      l.after(0.4, () => add(l, [0, 1, 2]));
      l.after(1.4, () => wire(l, true));
      for (let i = 0; i < 3; i++) l.after(3.2 + i * 1.3, () => add(l, [0, 1, 2]));
      l.after(9, () => l.demoEnd());
    },
    idle() {
      S.pile = [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2];
      S.wire = true;
      S.drop = 0;
      rebuildTop();
    },
    state: () => ({ pile: S.pile.join(''), wire: S.wire, n: judge().n, glow: +S.glow.toFixed(2) })
  });
  lab.s.idle();
  register(c, f, lab);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      S.drop = Math.max(0, S.drop - dt * 3.5);
      place();
      const n = live();
      S.glow = ease(S.glow, n / 6, dt, 6);
      fmat.emissiveIntensity = S.glow * 9;
      (halo.material as THREE.MeshBasicMaterial).opacity = Math.min(0.8, Math.max(0, S.glow - 0.05) * 1.1);
      flow.visible = n > 0;
      flow.speed = n * 0.09;
      flow.update(dt);
    }
  };
}
