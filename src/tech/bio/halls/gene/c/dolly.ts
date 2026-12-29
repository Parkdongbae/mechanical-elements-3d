// gene-dolly — 핵을 줄 양 · 난자를 줄 양 · 배 속에서 길러 낳을 양을 저마다 고르고, 난자의 핵을 뺀 다음 몸 세포의 핵을 옮기고 시간을 한 칸씩 보낸다.
// 핵의 색 = 그 양의 얼굴색. 새끼의 얼굴색은 언제나 핵을 준 양의 것이다(난자를 준 양·낳은 양은 바뀌어도 새끼 얼굴이 바뀌지 않는다).
// 어른이 바로 생기지 않는다: 세포 하나 → 여러 개 → 배 속 → 작은 새끼 → 어른. 옮기는 도구·절차는 그리지 않는다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, ease, el, photoStand, rng, smooth, tagSheet } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, type Seg, Dots, Lab, addRow, boxG, cylG, mesh, paint, pickSeg, rodG, sphG, stage } from '../kit';

const D = EXP.dolly;
const T = STATIONS['gene-dolly'];
const FACE = [0xf1e4cf, 0x3a3436, 0x9a6238];
const SX = [-0.95, -0.36, 0.23];
const SZ = -0.3;
/** 몸 세포 · 난자 · 새끼가 서는 자리 */
const CELL: Pt = [-0.78, 0.17, 0.42];
const EGG: Pt = [-0.16, 0.17, 0.42];
const LAMB: Pt = [0.88, 0.02, 0.22];

/** 양 한 마리(발바닥 y 0, 머리가 앞(+z)·오른쪽을 비스듬히 본다) */
function sheepG(face: number): THREE.BufferGeometry[] {
  const r = rng(12);
  const wool: THREE.BufferGeometry[] = [new THREE.SphereGeometry(0.12, 24, 16).scale(1.35, 0.95, 1).translate(0, 0.24, 0)];
  for (let i = 0; i < 46; i++) {
    const y = 1 - ((i + 0.5) / 46) * 2;
    const a = i * 2.39996;
    const q = Math.sqrt(1 - y * y);
    wool.push(sphG(0.034 + r() * 0.01, Math.cos(a) * q * 0.152, 0.24 + y * 0.105, Math.sin(a) * q * 0.112, 9));
  }
  wool.push(sphG(0.045, 0.155, 0.37, 0.03, 12), sphG(0.035, 0.13, 0.385, 0.0, 10));
  return [
    paint(0xfaf7f1, ...wool),
    paint(face, new THREE.SphereGeometry(0.056, 20, 14).scale(1.25, 0.95, 0.85).rotateZ(-0.35).translate(0.205, 0.325, 0.045), ...[-1, 1].map((k) => new THREE.SphereGeometry(0.024, 12, 8).scale(1, 0.45, 1.7).translate(0.158, 0.355, 0.045 + k * 0.06)), ...[[-0.09, 0.05], [-0.09, -0.05], [0.09, 0.05], [0.09, -0.05]].map(([x, z]) => cylG(0.017, 0.16, 'y', x, 0.08, z, 10))),
    paint(0x1f1b1d, sphG(0.0085, 0.232, 0.345, 0.084, 8), sphG(0.0085, 0.246, 0.345, 0.012, 8))
  ];
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  const M = c.M;
  const pad = (x: number, z: number, r: number, h = 0.02): THREE.BufferGeometry => cylG(r, h, 'y', x, h / 2, z, 40);
  st.put(
    paint(0x9cc98a, ...SX.map((x) => pad(x, SZ, 0.27)), pad(LAMB[0], LAMB[2], 0.3)),
    paint(0xe9e2f2, pad(CELL[0], CELL[2], 0.17), pad(EGG[0], EGG[2], 0.2)),
    // 핵이 옮겨 가는 길(화살표)
    paint(0x7a6a96, boxG(0.18, 0.006, 0.02, -0.5, 0.005, 0.5), new THREE.ConeGeometry(0.03, 0.06, 3).rotateZ(-Math.PI / 2).translate(-0.4, 0.008, 0.5))
  );
  const flock = FACE.map((f, i) => {
    const m = mesh(g, M.vc, ...sheepG(f));
    m.position.set(SX[i]!, 0.02, SZ);
    m.rotation.y = -0.45;
    return m;
  });
  const lambGeo = flock.map((m) => m.geometry);
  const lamb = new THREE.Mesh(lambGeo[0]!, M.vc);
  lamb.position.set(...LAMB);
  lamb.rotation.y = -0.45;
  g.add(lamb);

  // ── 몸 세포와 난자(겉은 비치고, 핵은 그 양의 얼굴색) ──
  const skin = c.P.get('gn:cellSkin', () => new THREE.MeshStandardMaterial({ color: 0xbfd6f0, transparent: true, opacity: c.bright ? 0.42 : 0.3, roughness: 0.25, depthWrite: false }));
  const body = new THREE.Mesh(sphG(0.115, 0, 0, 0, 28), skin);
  body.position.set(...CELL);
  const ovum = new THREE.Mesh(sphG(0.145, 0, 0, 0, 30), c.P.get('gn:eggSkin', () => new THREE.MeshStandardMaterial({ color: 0xf6d9a4, transparent: true, opacity: c.bright ? 0.45 : 0.32, roughness: 0.25, depthWrite: false })));
  ovum.position.set(...EGG);
  body.renderOrder = ovum.renderOrder = 3;
  g.add(body, ovum);
  const nuc = new Dots(g, sphG(0.05, 0, 0, 0, 18), M.inst, 2);
  // 나뉜 세포 여덟
  const balls = new Dots(g, sphG(0.062, 0, 0, 0, 18), M.inst, 8);
  for (let i = 0; i < 8; i++) balls.color(i, 0xf2c98a);
  // 낳을 양의 배 앞에 크게 보인 둥근 창(배 속에서 자람)
  const womb = new THREE.Group();
  g.add(womb);
  const ring = mesh(womb, M.vc, paint(0xc0587e, new THREE.TorusGeometry(0.115, 0.012, 10, 44)), paint(0xfbe6e4, new THREE.CircleGeometry(0.112, 40).translate(0, 0, -0.006)));
  ring.position.z = 0;
  const baby = mesh(womb, M.vc, paint(0xf2c98a, sphG(0.04, -0.012, 0.0, 0.012, 16), new THREE.SphereGeometry(0.026, 14, 10).translate(0.036, 0.022, 0.014), rodG([-0.03, -0.03, 0.014], [0.0, -0.055, 0.014], 0.007), rodG([0.0, -0.03, 0.014], [0.03, -0.05, 0.014], 0.007)));

  tg(T.labels.cell!, CELL[0], 0.05, 0.62);
  tg(T.labels.ovum!, EGG[0], 0.05, 0.65);
  tg(T.labels.lamb!, LAMB[0], 0.05, 0.55);
  photoStand(c, s, st.top, 'gene-dolly-museum', { lx: 0.93, lz: -0.6, y: 0.78, width: 0.54 });

  const role = [T.labels.nuc!, T.labels.egg!, T.labels.born!].map((text, i) => {
    const m = tagSheet([{ text, pos: [0, 0, 0], color: [0x3f7fd0, 0xd99a2b, 0xc0587e][i]! }], 0.052);
    g.add(m);
    return m;
  });

  // ── 상태 ──
  let who = [0, 1, 2]; // 핵 · 난자 · 낳을 양
  let out = 1;
  let guess = -1;
  let moved = true;
  let step = 4;
  const segs: (Seg | null)[] = [null, null, null, null, null];
  let guessBox: HTMLElement | null = null;
  let line: HTMLElement | null = null;
  const goal = (): number => (lab.easy ? 0 : 2);
  const face = (i: number): string => D.face[i]!;
  const say = (): void => {
    if (line) line.textContent = moved ? fill(D.stepLine, { 것: D.steps[step]! }) : D.notYet;
  };
  const back = (): void => {
    moved = false;
    step = 0;
    say();
  };
  const setWho = (i: number, v: number): void => {
    who[i] = v;
    segs[i]?.set(v);
    back();
  };
  const setOut = (v: number): void => {
    out = v;
    segs[3]?.set(v);
    back();
  };
  const setGuess = (v: number): void => {
    guess = v;
    segs[4]?.set(v);
  };
  const move = (): void => {
    if (moved) return void lab.res?.set('info', step >= 4 ? D.all : D.again);
    if (!out) return void lab.res?.set('bad', D.keep);
    moved = true;
    step = 0;
    say();
    lab.res?.set('info', D.moved);
  };
  /** 태어난 새끼를 보고 맞는지 — 맞으면 빈 글 */
  const wrong = (): string => {
    const v = { 것: face(who[0]!) };
    if (who[0] !== goal()) return fill(D.wrong, v);
    if (!lab.easy && who[guess] !== who[0]) return fill(D.guessBad, v);
    return '';
  };
  const time = (): void => {
    if (!moved) return void lab.res?.set('bad', D.noNuc);
    if (!lab.easy && guess < 0) return void lab.res?.set('info', D.guessFirst);
    if (step >= 4) return void lab.res?.set('info', D.all);
    if (step >= 3) {
      const e = wrong();
      if (e) return void lab.res?.set('bad', e);
    }
    step++;
    say();
    const v = { 것: face(who[0]!) };
    if (step === 3) {
      const e = wrong();
      return void lab.res?.set(e ? 'bad' : 'info', e || fill(D.grow[3]!, v));
    }
    if (step === 4) return lab.win(fill(who[1] === who[0] || who[2] === who[0] ? D.okSame : D.ok, v));
    lab.res?.set('info', D.grow[step]!);
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', D.note, 'faster'],
    view: { pos: W(0.05, 1.3, 2.7), target: W(0, 0.34, 0.05) },
    bubbleY: st.top + 1.55,
    controls: (p) => {
      [D.nuc, D.egg, D.born].forEach((t, i) => (segs[i] = pickSeg(p, t, D.faces, ['nuc', 'egg', 'born'][i]!, (v) => (lab.user(), setWho(i, v)))));
      segs[3] = pickSeg(p, D.out, D.outs, 'out', (v) => (lab.user(), setOut(v)));
      const n0 = p.body.childElementCount;
      segs[4] = pickSeg(p, D.guess, D.guesses, 'guess', (v) => (lab.user(), setGuess(v)), -1);
      guessBox = el('div');
      while (p.body.childElementCount > n0) guessBox.appendChild(p.body.children[n0]!);
      p.body.appendChild(guessBox);
      line = p.body.appendChild(el('p', 'gn-state'));
      addRow(p, btn(D.move, 'move', () => (lab.user(), move())), btn(D.time, 'time', () => (lab.user(), time()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      if (lab.on) {
        setWho(0, 1);
        setWho(1, 0);
        setWho(2, 1);
        setOut(0);
        setGuess(-1);
      } else {
        who = [0, 1, 2];
        out = 1;
        moved = true;
        step = 4;
      }
      guessBox?.classList.toggle('gn-hide', lab.easy);
    },
    demo: () => {
      let a = 0.9;
      const act = (gap: number, f: () => void): void => {
        lab.after(a, f);
        a += gap;
      };
      act(0.8, () => setWho(0, goal()));
      act(0.8, () => setWho(1, 1));
      act(0.8, () => setWho(2, lab.easy ? 2 : 0));
      act(1.1, () => setOut(1));
      if (!lab.easy) act(0.9, () => setGuess(0));
      act(2.2, move);
      for (let i = 0; i < 4; i++) act(1.9, time);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      segs.fill(null);
      guessBox = line = null;
    }
  });

  let go = 1; // 핵이 옮겨진 정도
  let gone = 1; // 난자의 원래 핵이 빠진 정도
  let split = 0;
  let inside = 0;
  let size = 1;
  let show = 1;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      go = ease(go, moved ? 1 : 0, d, moved ? 2.6 : 9);
      gone = ease(gone, out ? 1 : 0, d, 4);
      split = ease(split, moved && step >= 1 ? 1 : 0, d, 4);
      inside = ease(inside, moved && step >= 2 ? 1 : 0, d, 4);
      const born = moved && step >= 3;
      size = ease(size, step >= 4 ? 0.94 : 0.42, d, step >= 4 ? 2 : 12);
      show = ease(show, born ? 1 : 0, d, 7);
      // 핵 둘: 몸 세포의 핵(옮겨 감), 난자의 원래 핵(빠져나와 사라짐)
      nuc.color(0, FACE[who[0]!]!);
      nuc.color(1, FACE[who[1]!]!);
      const k = smooth(0, 1, go);
      const vis = split < 0.5 ? 1 : 0;
      nuc.set(0, CELL[0] + (EGG[0] - CELL[0]) * k, CELL[1] + Math.sin(k * Math.PI) * 0.2 + Math.sin(t * 1.4) * 0.004, CELL[2], vis);
      nuc.set(1, EGG[0] + 0.02 + gone * 0.2, EGG[1] + 0.02 + gone * 0.16, EGG[2] - gone * 0.06, Math.max(0, 1 - gone * 1.05));
      nuc.flush();
      const stay = 1 - smooth(0, 1, inside);
      ovum.scale.setScalar(Math.max(0.001, 1 - split));
      ovum.visible = split < 0.98;
      const bz = SX[who[2]!]!;
      for (let i = 0; i < 8; i++) {
        const o: Pt = [(i & 1 ? 1 : -1) * 0.045, (i & 2 ? 1 : -1) * 0.042, (i & 4 ? 1 : -1) * 0.045];
        const q = split * (0.25 + 0.75 * stay);
        const x = EGG[0] + (bz + 0.06 - EGG[0]) * (1 - stay);
        const y = EGG[1] + (0.24 - EGG[1]) * (1 - stay) + Math.sin(stay * Math.PI) * 0.12;
        const z = EGG[2] + (SZ + 0.16 - EGG[2]) * (1 - stay);
        balls.set(i, x + o[0] * q, y + o[1] * q, z + o[2] * q, inside > 0.96 ? 0 : split * (0.3 + 0.7 * stay));
      }
      balls.flush();
      const w = moved && step === 2 ? inside : 0;
      womb.visible = w > 0.05;
      womb.position.set(bz + 0.02, 0.2, SZ + 0.24);
      womb.scale.setScalar(Math.max(0.01, w));
      baby.scale.setScalar(0.75 + Math.sin(t * 1.6) * 0.05);
      lamb.geometry = lambGeo[who[0]!]!;
      lamb.visible = show > 0.02;
      lamb.scale.setScalar(Math.max(0.01, size * show));
      lamb.position.y = LAMB[1] + Math.abs(Math.sin(t * 3)) * (step === 3 ? 0.025 : 0);
      // 몫 이름표: 같은 양이 여러 몫을 맡으면 위로 쌓는다
      const n = [0, 0, 0];
      role.forEach((m, i) => {
        const a = who[i]!;
        m.position.set(SX[a]!, 0.56 + n[a]! * 0.085, SZ + 0.05);
        n[a]!++;
      });
    },
    dispose: () => lab.dispose()
  };
}
