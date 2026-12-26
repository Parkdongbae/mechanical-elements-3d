// germ-mold — 세균 접시와 바이러스 접시 가운데에 푸른곰팡이. 곰팡이가 낸 물질을 퍼뜨리면 닿은 곳의 세균은 사라져 맑은 둘레가 생기고, 바이러스는 그대로다.
// 물질이 닿지 않은 먼 곳의 세균은 남는다. 알갱이는 두 접시에 InstancedMesh 하나씩.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, el, photoStand, plinthFor, rng, C_COLOR } from '../common';
import { BIG, EXP, RULE, STATIONS } from '../data';
import type { Slot } from '../zone';
import { type Bar, type Pt, type Seg, DUMMY, Lab, SMALL, addPaint, addRow, bar, boxG, cylG, localGroup, paint, pickSeg, sphG, virusG, worldOf } from '../kit';

const D = EXP.mold;
const L = STATIONS['germ-mold'].labels;
const CX = [-0.56, 0.56];
const CZ = 0.16;
const R = 0.44;
const N = 130;
const MR = 0.1; // 곰팡이 무리 반지름
const REACH = 0.29; // 물질이 퍼지는 데까지

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const top = plinthFor(c, s, c.M.glowC);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 접시 둘과 가운데 푸른곰팡이 ──
  const rr = rng(33);
  for (const x of CX) {
    const wall = new THREE.LatheGeometry([[R + 0.02, 0], [R + 0.02, 0.085], [R, 0.085], [R, 0.03]].map(([a, b]) => new THREE.Vector2(a!, b!)), 48).translate(x, 0.02, CZ);
    const fuzz = Array.from({ length: 60 }, (_, i) => {
      const a = i * 2.39996;
      const q = Math.sqrt((i + 0.5) / 60) * MR;
      return sphG(0.014 + rr() * 0.01, x + Math.cos(a) * q, 0.056 + (1 - q / MR) * 0.016, CZ + Math.sin(a) * q, 7);
    });
    addPaint(s, top, paint(0x5f3a20, cylG(R + 0.07, 0.02, 'y', x, 0.01, CZ, 48)), paint(0xb9d8dc, wall), paint(0xe7d3a0, cylG(R, 0.03, 'y', x, 0.035, CZ, 48)), paint(0xeef3ea, cylG(MR + 0.018, 0.008, 'y', x, 0.053, CZ, 30)), paint(0x4a8f86, ...fuzz.slice(0, 34)), paint(0x6fb0a0, ...fuzz.slice(34)));
  }

  // ── 알갱이 ──
  const at: Pt[][] = CX.map((x, k) => {
    const out: Pt[] = [];
    const q0 = rng(50 + k);
    for (let i = 0; out.length < N; i++) {
      const a = i * 2.39996;
      const q = Math.sqrt(((i % 175) + 0.5) / 175) * (R - 0.03);
      if (q < MR + 0.035) continue;
      out.push([x + Math.cos(a) * q + (q0() - 0.5) * 0.012, 0.062, CZ + Math.sin(a) * q + (q0() - 0.5) * 0.012]);
    }
    return out;
  });
  const grain = [new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.62, 1.1, 4, 8).rotateZ(Math.PI / 2), c.M.germ, N), new THREE.InstancedMesh(virusG(10), c.M.virus, N)];
  for (const m of grain) {
    m.frustumCulled = false;
    g.add(m);
  }
  const lay = (k: number, t: number): void => {
    const rad = spread[k]! * REACH;
    let left = 0;
    at[k]!.forEach(([x, y, z], i) => {
      const q = Math.hypot(x - CX[k]!, z - CZ);
      const gone = k === 0 ? clamp01((rad - q) / 0.03) : 0;
      if (gone < 0.5) left++;
      DUMMY.position.set(x, y + Math.sin(t * 2 + i) * 0.002, z);
      DUMMY.rotation.set(0, i * 1.7 + Math.sin(t + i) * 0.15, 0);
      DUMMY.scale.setScalar(Math.max(1e-5, (k ? 0.0165 : 0.0105) * (1 - gone)));
      DUMMY.updateMatrix();
      grain[k]!.setMatrixAt(i, DUMMY.matrix);
    });
    grain[k]!.instanceMatrix.needsUpdate = true;
    rest[k] = left / N;
  };
  // 퍼지는 물질: 옅은 푸른 원판
  const film = CX.map((x) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), c.P.get('gm:film', () => new THREE.MeshBasicMaterial({ color: c.bright ? 0x5fc8d8 : 0x3f98aa, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false })));
    m.position.set(x, 0.0545, CZ);
    m.renderOrder = 2;
    g.add(m);
    return m;
  });
  // 고른 접시를 알려 주는 테
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 0.045, 0.012, 8, 60).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf2c230, toneMapped: false }));
  ring.position.set(CX[0]!, 0.03, CZ);
  g.add(ring);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: C_COLOR });
  tg(L.left!, CX[0]!, 0.05, 0.71);
  tg(L.right!, CX[1]!, 0.05, 0.71);
  // 이름표에서 두 접시의 곰팡이까지 이은 안내선
  tg(L.mold!, 0, 0.3, CZ - 0.03);
  addPaint(s, top, paint(0x3a3f44, boxG(0.012, 0.25, 0.012, 0, 0.13, CZ - 0.04)), paint(0x4a8f86, boxG(1.0, 0.008, 0.008, 0, 0.2, CZ - 0.04), boxG(0.008, 0.13, 0.008, CX[0]! + 0.06, 0.135, CZ - 0.04), boxG(0.008, 0.13, 0.008, CX[1]! - 0.06, 0.135, CZ - 0.04)));
  photoStand(c, s, top, 'germ-mold-petri', { lx: -0.5, lz: -0.6, y: 0.62, width: 0.56 });
  photoStand(c, s, top, 'germ-mold-fleming-sample', { lx: 0.62, lz: -0.6, y: 0.5, width: 0.26 });

  // ── 상태 ──
  let dish = 0;
  const spread = [1, 0];
  const rest = [1, 1];
  let run = -1;
  let guess = [-1, -1];
  let done = [false, false];
  let seg: Seg | null = null;
  let meter: Bar | null = null;
  let ask: HTMLElement | null = null;
  let ans: HTMLButtonElement[] = [];
  const sync = (): void => {
    seg?.set(dish);
    if (ask) ask.textContent = lab.easy ? D.ask : D.askN;
    ans.forEach((b, i) => {
      b.textContent = (lab.easy ? D.ans : D.ansN)[i]!;
      b.className = guess[dish] === i ? 'sel' : '';
    });
  };
  const judge = (): void => {
    const ok = guess[dish] === dish; // 세균 접시 = 들었어요(0), 바이러스 접시 = 듣지 않았어요(1)
    ans[guess[dish]!]?.classList.add(ok ? 'good' : 'bad');
    if (!ok) {
      lab.res?.set('bad', D.bad[dish]!);
      guess[dish] = -1;
      return;
    }
    done[dish] = true;
    if (done.every(Boolean)) {
      lab.demoing = false;
      lab.res?.set('ok', D.success);
    } else lab.res?.set('info', D.half[dish]!);
  };
  const go = (): void => {
    if (!lab.easy && guess[dish]! < 0) return void lab.res?.set('info', D.guessFirst);
    spread[dish] = 0;
    run = 0;
    lab.res?.set('info', D.spreading);
  };
  const answer = (i: number): void => {
    if (run >= 0) return;
    guess[dish] = i;
    sync();
    if (!lab.easy) {
      // 보통: 예상을 바꾸면 다시 퍼뜨려 확인한다
      spread[dish] = 0;
      done[dish] = false;
      return;
    }
    if (spread[dish]! < 1) {
      guess[dish] = -1;
      sync();
      return void lab.res?.set('info', D.first);
    }
    judge();
  };
  const lab: Lab = new Lab(c, s, {
    text: STATIONS['germ-mold'],
    exp: D,
    notes: [RULE, BIG, 'faster'],
    view: { pos: W(0.2, 1.6, 2.35), target: W(0.2, 0.2, 0.02) },
    bubbleY: top + 1.4,
    controls: (p) => {
      seg = pickSeg(p, D.dish, D.dishes, 'dish', (i) => {
        lab.user();
        if (run >= 0) spread[dish] = 0;
        run = -1;
        dish = i;
        sync();
      });
      meter = bar(p.body, D.left, '#8f6bc0');
      addRow(p, btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary'));
      ask = p.body.appendChild(el('div', 'gm-sec'));
      const box = el('div', 'gm-pick');
      ans = D.ans.map((t, i) => btn(t, `ans${i}`, () => (lab.user(), answer(i)), ''));
      box.append(...ans);
      p.body.appendChild(box);
    },
    reset: () => {
      dish = 0;
      run = -1;
      spread[0] = lab.on ? 0 : 1;
      spread[1] = lab.on ? 0 : 1;
      guess = [-1, -1];
      done = [false, false];
      sync();
    },
    demo: () => {
      [0, 1].forEach((i) => {
        const t = 0.8 + i * 6.4;
        lab.after(t, () => {
          dish = i;
          if (!lab.easy) guess[i] = i;
          sync();
        });
        lab.after(t + 0.8, go);
        if (lab.easy)
          lab.after(t + 4.8, () => {
            guess[i] = i;
            sync();
            judge();
          });
      });
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      seg = null;
      meter = null;
      ask = null;
      ans = [];
    }
  });
  tags.add(STATIONS['germ-mold'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: C_COLOR });

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (run >= 0) {
        run += d;
        spread[dish] = clamp01(run / 2.6);
        if (run >= 3) {
          run = -1;
          if (lab.easy) lab.res?.set('info', D.see[dish]!);
          else judge();
        }
      }
      film.forEach((m, k) => {
        m.visible = spread[k]! > 0.01;
        m.scale.setScalar(Math.max(0.01, MR + spread[k]! * (REACH - MR)));
        lay(k, t);
      });
      ring.visible = lab.on;
      ring.position.x += (CX[dish]! - ring.position.x) * Math.min(1, d * 10);
      meter?.set(rest[dish]!);
    },
    dispose: () => lab.dispose()
  };
}
