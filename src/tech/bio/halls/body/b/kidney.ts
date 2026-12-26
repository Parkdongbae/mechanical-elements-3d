// body-kidney — 막으로 거르는 원리. 방울이 막 위를 왼쪽에서 오른쪽으로 지나가고, 구멍보다 작은 것만 구멍 자리로 내려가 아래 길로 빠진다.
// 방울은 구멍 자리에서만 내려간다(막대를 뚫지 않는다). 보통은 맞는 구멍이 둘이다. 실제 장치의 꼴·쓰는 법은 다루지 않는다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, el, photoStand } from '../common';
import { EXP, NOTBODY, RULE, STATIONS } from '../data';
import type { Slot } from '../zone';
import { type Bar, type Pt, type Seg, DUMMY, Dots, Lab, addRow, along, bar, boxG, cylG, mesh, paint, pickSeg, sphG, stage } from '../kit';

const D = EXP.kidney;
const T = STATIONS['body-kidney'];
/** 막: 구멍 일곱, 사이 0.2 */
const X0 = -0.98;
const P = 0.2;
const NH = 7;
const MY = 0.46;
/** 방울 셋: 지름, 색. 쉬움은 첫째·셋째만 */
const SIZE = [0.045, 0.1, 0.13];
const COL = [0xf08a30, 0x3fae72, 0x3f78d0];
const HOLE_E = [0.03, 0.075, 0.155];
const HOLE_N = [0.03, 0.06, 0.085, 0.115, 0.155];
const COUNT_E = [12, 0, 8];
const COUNT_N = [10, 6, 6];
const N = 22;
const GAP = 0.17;
const GO = 2.7;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  const M = c.M;
  const L = P * NH;
  const cx = X0 + L / 2;

  // ── 앞이 트인 두 층 길: 위 = 들어와 지나가는 길, 가운데 = 막, 아래 = 걸러 낸 것이 나가는 길 ──
  st.put(
    paint(0xdfe9f3, boxG(L + 0.1, 0.86, 0.02, cx, 0.46, -0.24)),
    paint(0x7f93a8, boxG(L + 0.1, 0.03, 0.5, cx, 0.895, 0), boxG(L + 0.1, 0.03, 0.5, cx, 0.03, 0), boxG(0.03, 0.565, 0.5, X0 - 0.05, 0.3125, 0), boxG(0.03, 0.125, 0.5, X0 - 0.05, 0.8275, 0), ...[-1, 1].map((q) => boxG(0.03, 0.17, 0.165, X0 - 0.05, 0.68, q * 0.1675))),
    // 오른쪽 받는 칸 둘(위 = 남은 것, 아래 = 걸러 낸 것)
    paint(0xc3e0cb, boxG(0.5, 0.02, 0.5, 0.79, 0.47, 0), boxG(0.02, 0.4, 0.5, 1.03, 0.66, 0), boxG(0.5, 0.42, 0.02, 0.79, 0.67, -0.24)),
    paint(0xf3d9bd, boxG(0.5, 0.02, 0.5, 0.79, 0.03, 0), boxG(0.02, 0.4, 0.5, 1.03, 0.24, 0), boxG(0.5, 0.42, 0.02, 0.79, 0.24, -0.24)),
    // 들어오는 관: 옆 벽의 구멍에 끼워져 있다(큰 방울보다 굵게, 안쪽 끝은 어두운 입구)
    paint(0x5a6b7c, cylG(0.084, 0.17, 'x', X0 - 0.12, 0.68, 0, 28)),
    paint(0x2b3642, cylG(0.07, 0.004, 'x', X0 - 0.034, 0.68, 0, 28))
  );
  // 막: 구멍 사이의 막대(폭만 바뀐다)
  const bars = new THREE.InstancedMesh(boxG(1, 0.045, 0.46), c.P.get('bd:mem', () => new THREE.MeshStandardMaterial({ color: 0x8a5ab8, roughness: 0.6 })), NH + 1);
  bars.frustumCulled = false;
  g.add(bars);
  const setHole = (w: number): void => {
    for (let i = 0; i <= NH; i++) {
      DUMMY.position.set(X0 + i * P, MY, 0);
      DUMMY.rotation.set(0, 0, 0);
      DUMMY.scale.set(P - w, 1, 1);
      DUMMY.updateMatrix();
      bars.setMatrixAt(i, DUMMY.matrix);
    }
    bars.instanceMatrix.needsUpdate = true;
  };
  const balls = new Dots(g, sphG(0.5, 0, 0, 0, 18), M.inst, N);
  mesh(g, M.vc, paint(0x3a4652, new THREE.ConeGeometry(0.03, 0.08, 14).rotateZ(-Math.PI / 2).translate(X0 + 0.1, 0.939, 0.1), cylG(0.01, 0.16, 'x', X0, 0.939, 0.1, 8)));

  tg(T.labels.in!, X0 + 0.34, 0.97, 0.2);
  tg(T.labels.mem!, X0 - 0.13, MY, 0.27);
  tg(T.labels.out!, 0.8, 0.97, 0.2);
  tg(T.labels.waste!, 0.72, 0.03, 0.4);
  photoStand(c, s, st.top, 'body-kidney-drum', { lx: -0.2, lz: -0.6, y: 1.36, width: 0.56 });

  // ── 상태 ──
  let hole = 1;
  let run = -1;
  /** 방울마다: 종류, 빠지는가, 지나는 길 */
  let list: { k: number; pass: boolean; at: (k: number) => Pt }[] = [];
  let segE: Seg | null = null;
  let segN: Seg | null = null;
  let boxE: HTMLElement | null = null;
  let boxN: HTMLElement | null = null;
  let bars3: Bar[] = [];
  let midRow: HTMLElement | null = null;
  const easy = (): boolean => !lab.on || lab.easy;
  const width = (): number => (easy() ? HOLE_E : HOLE_N)[hole]!;
  const count = (): number[] => (easy() ? COUNT_E : COUNT_N);
  const deal = (): void => {
    const cnt = [...count()];
    const kinds: number[] = [];
    // 종류를 고르게 섞는다
    const total = count();
    while (cnt[0]! + cnt[1]! + cnt[2]! > 0) {
      let best = -1;
      for (let k = 0; k < 3; k++) if (cnt[k]! > 0 && (best < 0 || cnt[k]! / total[k]! > cnt[best]! / total[best]!)) best = k;
      cnt[best]!--;
      kinds.push(best);
    }
    let up = 0;
    let dn = 0;
    const piled = new Map<string, number>();
    list = kinds.map((k, i) => {
      const r = SIZE[k]! / 2;
      const pass = SIZE[k]! < width();
      const z = ((i % 3) - 1) * 0.145;
      const y = MY + 0.03 + r + (i % 2) * 0.13;
      // 아홉 칸에 차례로 놓고, 열째부터는 아래 방울 위에 맞닿게 얹는다
      const end = (j: number, floor: number): Pt => {
        const cell = `${floor}|${j % 9}`;
        const under = piled.get(cell) ?? floor;
        piled.set(cell, under + r * 2);
        return [0.64 + (j % 3) * 0.14, under + r, (Math.floor((j % 9) / 3) - 1) * 0.145];
      };
      const from: Pt = [X0 - 0.12, 0.68, 0];
      const mouth: Pt = [X0 + 0.03, 0.68, 0];
      if (!pass) {
        const e = end(up++, 0.48);
        return { k, pass, at: along([from, mouth, [X0 + 0.09, y, z], [0.48, y, z], [e[0], Math.max(e[1], y), e[2]], e]) };
      }
      const hx = X0 + P * ((i * 3) % NH) + P / 2;
      const low = 0.05 + r + (i % 2) * 0.05;
      return { k, pass, at: along([from, mouth, [X0 + 0.09, y, z], [hx, y, z], [hx, low + 0.1, z], [hx + 0.08, low, z], [0.5, low, z], end(dn++, 0.04)]) };
    });
    for (let i = 0; i < N; i++) balls.color(i, COL[list[i]?.k ?? 0]!);
  };
  const show = (): void => {
    const cnt = count();
    bars3.forEach((b, k) => {
      const n = run < 0 && !shown ? 0 : list.filter((q, i) => q.k === k && q.pass && (shown || run - i * GAP > GO * 0.75)).length;
      b.set(cnt[k] ? n / cnt[k]! : 0, `${D.pass} ${n} / ${cnt[k]}`);
    });
  };
  let shown = false;
  const fresh = (): void => {
    run = -1;
    shown = false;
    setHole(width());
    deal();
    show();
    (lab.easy ? segE : segN)?.set(hole);
    boxE?.classList.toggle('bd-hide', !lab.easy);
    boxN?.classList.toggle('bd-hide', lab.easy);
    midRow?.classList.toggle('bd-hide', lab.easy);
  };
  const end = (): void => {
    shown = true;
    show();
    const w = width();
    if (w < SIZE[0]!) return void lab.res?.set('bad', D.small);
    if (w > SIZE[2]!) return void lab.res?.set('bad', D.big);
    if (!lab.easy && w > SIZE[1]!) return void lab.res?.set('bad', D.mid);
    lab.demoing = false;
    lab.res?.set('ok', D.ok + (lab.easy ? '' : D.also));
  };
  const go = (): void => {
    fresh();
    run = 0;
    lab.res?.set('info', D.running);
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: [RULE, D.note, NOTBODY],
    view: { pos: W(0.1, 1.15, 2.85), target: W(0, 0.5, 0) },
    bubbleY: st.top + 1.95,
    controls: (p) => {
      const pick = (labels: string[], key: string): [HTMLElement, Seg] => {
        const box = el('div');
        const n0 = p.body.childElementCount;
        const seg = pickSeg(p, D.hole, labels, key, (i) => {
          lab.user();
          hole = i;
          fresh();
        });
        while (p.body.childElementCount > n0) box.appendChild(p.body.children[n0]!);
        p.body.appendChild(box);
        return [box, seg];
      };
      [boxE, segE] = pick(D.holes, 'hole');
      [boxN, segN] = pick(D.holesN, 'n');
      addRow(p, btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary'));
      const host = p.body.appendChild(el('div'));
      bars3 = [];
      D.kinds.forEach((t, k) => {
        const row = host.appendChild(el('div'));
        bars3.push(bar(row, t, ['#e07a20', '#2f9e62', '#3f78d0'][k]!));
        if (k === 1) midRow = row;
      });
    },
    reset: () => {
      hole = lab.on ? 0 : 1;
      fresh();
    },
    demo: () => {
      const last = lab.easy ? 2 : 4;
      const good = lab.easy ? 1 : 2;
      lab.after(0.8, () => ((hole = last), fresh()));
      lab.after(1.6, go);
      lab.after(10.6, () => ((hole = good), fresh()));
      lab.after(11.6, go);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      segE = segN = null;
      boxE = boxN = midRow = null;
      bars3 = [];
    }
  });
  fresh();

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      const all = list.length * GAP + GO;
      if (run >= 0) {
        run += d;
        show();
        if (run >= all) {
          run = -1;
          end();
        }
      }
      const now = run >= 0 ? run : shown ? all : lab.on ? -1 : (t % (all + 2)) as number;
      for (let i = 0; i < N; i++) {
        const q = list[i];
        const k = q ? clamp01((now - i * GAP) / GO) : 0;
        if (!q || k <= 0) {
          balls.set(i, 0, 0, 0, 0);
          continue;
        }
        const e = k * k * (3 - 2 * k) * 0.3 + k * 0.7;
        const p = q.at(e);
        balls.set(i, p[0], p[1], p[2], SIZE[q.k]!);
      }
      balls.flush();
    },
    dispose: () => lab.dispose()
  };
}
