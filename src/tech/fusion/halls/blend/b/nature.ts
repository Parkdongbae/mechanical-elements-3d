// blend-nature 「자연에서 빌려 온 생각」 — 왼쪽: 크게 키운 찍찍이(굽은 갈고리가 고리 안으로 들어가 걸리고, 끝부터 떼면 한 줄씩 빠진다) · 오른쪽: 크게 키운 연잎 겉면 위 물방울(FV-012·013·015).
// 실패: 곧은 가시 · 둥근 혹 · 매끈한 천 · 누르지 않고 당김 · 매끈한 겉면(퍼져서 미끄러지고 먼지가 남음). 두 가지를 모두 확인하면 성공.
// 갈고리의 J 꼴 바닥이 고리의 윗줄 바로 아래에 놓인다(HANG) — 당기면 그 자리에서 고리를 들어 올린다. 왼쪽 끝부터 들면 한 줄씩 갈고리가 펴지며 고리가 빠지고, 빠진 뒤 제 꼴로 돌아온다(bendCol).
// 그리기 호출: 윗판 1 · 고리 1 · 겉면 판 1 · 돌기 1 · 물방울 1 · 자국 1 · 먼지 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, ease, el, paint as dye, photoWall, rng } from '../common';
import { EXP, STATIONS } from '../data';
import type { Slot } from '../zone';
import { type Pt, type Seg, Lab, mergeGeos, pBall, pBox, pCyl, pRod, pickSeg, stage, tubeG } from '../kit';

const D = EXP.nature;
const T = STATIONS['blend-nature'];
const L = T.labels;
// ── 찍찍이 치수(크게 키운 모형) ──
const VX = -0.62;
const COLS = 5;
const ROWS = 3;
const DX = 0.2;
const DZ = 0.2;
const JR = 0.045;
const STEM = 0.17;
const WIRE = 0.011;
const LOOP = 0.13;
const BASE = 0.07;
const PW = 1.08;
/** 윗판 아랫면 높이(천 윗면에서): 눌렀을 때 · 갈고리가 고리에 걸려 팽팽할 때 · 멀리 */
const PRESS = 0.25;
const HANG = LOOP - 0.019 + STEM + JR;
const FAR = 0.62;
/** 갈고리가 굽은 각: 제 꼴 · 떼는 힘에 다 펴졌을 때(고리가 빠지는 꼴), 그 사이를 나눈 꼴 수 */
const BEND = Math.PI + 0.65;
const OPEN = 0.5;
const FRAMES = 14;
/** 내려올 때 옆으로 비켜 있는 거리 — 고리 사이로 내려온 뒤 옆으로 밀려 끝이 고리 안으로 들어간다(고리 철사를 뚫지 않는다) */
const ASIDE = -0.09;
// ── 연잎 치수 ──
const LX = 0.62;
const LW = 0.94;
const LD = 0.62;
const LY = 0.36;
const DROP = 0.085;

function grid(f: (x: number, z: number) => THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) out.push(...f((i - (COLS - 1) / 2) * DX, (j - 1) * DZ));
  return out;
}

/** 갈고리 하나: 줄기 아래 끝에서 +x 쪽으로 bend(rad)만큼 굽은 철사. 굽은 부분의 길이는 늘 같다(펴도 늘어나지 않는다) */
function hookG(bend: number, x = 0, z = 0): THREE.BufferGeometry {
  const R = (JR * BEND) / bend;
  const pts: Pt[] = [[x, 0, z], [x, -STEM * 0.5, z], [x, -STEM, z]];
  for (let k = 1; k <= 10; k++) {
    const a = (bend * k) / 10;
    pts.push([x + R * (1 - Math.cos(a)), -STEM - R * Math.sin(a), z]);
  }
  return dye(tubeG(pts, WIRE, 30), 0xf0d9a8);
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  photoWall(c, s, 'blend-nature-burdock', { lx: -1.75, y: 2.75, h: 1.0 });
  photoWall(c, s, 'blend-nature-hook-macro', { lx: 0.15, y: 2.75, h: 1.0 });
  photoWall(c, s, 'blend-nature-lotus-sem', { lx: 3.6, y: 2.75, h: 1.0 });

  // ───── 찍찍이 ─────
  st.put([pBox(0xe8ddd2, PW + 0.1, 0.05, 0.72, VX, 0.025, 0.12), pBox(0x4a4f57, PW, 0.02, 0.62, VX, BASE - 0.01, 0.12)], M.paint);
  // 고리(아래 천): 앞뒤로 선 고리 — 윗줄이 갈고리의 입 안에 온다
  const loopG = mergeGeos(
    grid((x, z) => {
      const pts: Pt[] = [];
      for (let k = 0; k <= 12; k++) {
        const a = Math.PI * (k / 12);
        pts.push([x + JR, Math.pow(Math.sin(a), 0.6) * LOOP, z - Math.cos(a) * 0.052]);
      }
      return [dye(tubeG(pts, 0.008, 18), 0xe89ab8)];
    })
  );
  const loops = new THREE.Mesh(loopG, M.paint);
  loops.position.set(VX, BASE, 0.12);
  st.g.add(loops);
  // 윗판 셋(끝의 꼴만 다르다). 판 아랫면이 y 0
  const plate = (): THREE.BufferGeometry => pBox(0x4d86b8, PW, 0.03, 0.62, 0, 0.015, 0);
  const tipG = [
    grid((x, z) => [pRod(0xf0d9a8, [x + 0.02, 0, z], [x + 0.02, -STEM - JR, z], WIRE)]),
    grid((x, z) => [pRod(0xf0d9a8, [x + JR, 0, z], [x + JR, -STEM - JR + 0.06, z], WIRE), pBall(0xf0d9a8, 0.034, x + JR, -STEM - JR + 0.034, z)]),
    grid((x, z) => [hookG(BEND, x, z)])
  ];
  // 오른쪽 끝을 축으로 도는 묶음(끝부터 떼기는 왼쪽 끝을 든다)
  const upper = new THREE.Group();
  upper.position.set(VX + PW / 2, BASE + FAR, 0.12);
  const tops = tipG.map((g, i) => {
    const m = new THREE.Mesh(mergeGeos([plate(), ...g]), M.paint);
    m.position.x = -PW / 2;
    m.visible = i === 2;
    upper.add(m);
    return m;
  });
  st.g.add(upper);
  // 갈고리 펴기: 줄(왼쪽 → 오른쪽)마다 들린 높이에 맞는 꼴로 정점만 바꿔 넣는다. 기하는 판 다음에 갈고리가 줄 차례로 놓여 있다
  const hookGeo = tops[2]!.geometry;
  const frames = Array.from({ length: FRAMES }, (_, k) => {
    const g = mergeGeos([hookG(BEND + ((OPEN - BEND) * k) / (FRAMES - 1))]);
    return { p: g.attributes.position!.array as Float32Array, n: g.attributes.normal!.array as Float32Array };
  });
  const hookLen = frames[0]!.p.length;
  const hookAt = hookGeo.attributes.position!.array.length - hookLen * COLS * ROWS;
  const shape = Array<number>(COLS).fill(0);
  const bendCol = (i: number, k: number): void => {
    if (shape[i] === k) return;
    shape[i] = k;
    const P = hookGeo.attributes.position!.array as Float32Array;
    const Q = hookGeo.attributes.normal!.array as Float32Array;
    const f = frames[k]!;
    const x = (i - (COLS - 1) / 2) * DX;
    for (let j = 0; j < ROWS; j++) {
      const at = hookAt + (i * ROWS + j) * hookLen;
      const z = (j - 1) * DZ;
      for (let v = 0; v < hookLen; v += 3) {
        P[at + v] = f.p[v]! + x;
        P[at + v + 1] = f.p[v + 1]!;
        P[at + v + 2] = f.p[v + 2]! + z;
      }
      Q.set(f.n, at);
    }
    hookGeo.attributes.position!.needsUpdate = hookGeo.attributes.normal!.needsUpdate = true;
  };
  /** 갈고리 바닥이 고리에 걸린 자리에서 lift 만큼 들렸을 때의 꼴: 펴지다가 고리가 빠지면 제 꼴로 돌아온다 */
  const shapeOf = (lift: number): number => {
    const o = lift <= 0 ? 0 : lift < 0.046 ? (0.7 * lift) / 0.046 : lift < 0.118 ? 0.7 + (0.3 * (lift - 0.046)) / 0.072 : lift < 0.135 ? 1 : Math.max(0, 1 - (lift - 0.135) / 0.035);
    return Math.round(o * (FRAMES - 1));
  };
  st.tg(L.hook!, -1.12, 0.84, 0.2);
  st.tg(L.loop!, VX, 0.05, 0.52);

  // ───── 우엉 열매(작은 모형) ─────
  const burr: THREE.BufferGeometry[] = [pBall(0x8a6a44, 0.075, 0, 0.34, -0.5), pRod(0x6d7a45, [0, 0.0, -0.5], [0, 0.28, -0.5], 0.01), pCyl(0x7a553a, 0.07, 0.03, 'y', 0, 0.015, -0.5)];
  for (let i = 0; i < 90; i++) {
    const y = 1 - (2 * (i + 0.5)) / 90;
    const q = Math.sqrt(1 - y * y);
    const a = i * 2.39996;
    const dir = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q);
    const side = new THREE.Vector3(-dir.z, 0.2, dir.x).normalize();
    const at = (k: number, w = 0): Pt => [dir.x * k + side.x * w, 0.34 + dir.y * k + side.y * w, -0.5 + dir.z * k + side.z * w];
    burr.push(pRod(0xb08d58, at(0.07), at(0.14), 0.0028, 5), pRod(0x7d5a30, at(0.14), at(0.146, 0.012), 0.0026, 5), pRod(0x7d5a30, at(0.146, 0.012), at(0.136, 0.018), 0.0024, 5));
  }
  st.put(burr, M.paint);
  st.tg(L.burr!, 0.1, 0.56, -0.5);

  // ───── 연잎 겉면 ─────
  st.put(
    [
      pBox(0xe8ddd2, LW + 0.2, 0.03, 0.72, LX, 0.015, 0.12),
      pBox(0x7a553a, 0.05, LY - 0.03, 0.05, LX, (LY - 0.03) / 2, 0.12 - LD / 2 + 0.05),
      pBox(0x7a553a, 0.05, LY - 0.03, 0.05, LX, (LY - 0.03) / 2, 0.12 + LD / 2 - 0.05),
      // 물받이
      pBox(0x8fb7cc, 0.02, 0.06, LD, LX + LW / 2 + 0.09, 0.06, 0.12),
      pBox(0x8fb7cc, 0.02, 0.06, LD, LX + LW / 2 - 0.13, 0.06, 0.12)
    ],
    M.paint
  );
  const leaf = new THREE.Group();
  leaf.position.set(LX, LY, 0.12);
  const slab = new THREE.Mesh(mergeGeos([pBox(0x5f9f58, LW, 0.03, LD, 0, -0.015, 0), pBox(0x4a8446, LW, 0.004, 0.012, 0, 0.0005, 0.0)]), M.paint);
  leaf.add(slab);
  const nub = new THREE.SphereGeometry(0.016, 10, 8);
  nub.scale(1, 1.9, 1);
  const NX = 19;
  const NZ = 12;
  const nubs = new THREE.InstancedMesh(dye(nub, 0x86c27c), M.paint, NX * NZ);
  nubs.frustumCulled = false;
  const o = new THREE.Object3D();
  for (let i = 0; i < NX; i++)
    for (let j = 0; j < NZ; j++) {
      o.position.set((i - (NX - 1) / 2) * 0.049 + (j % 2 ? 0.012 : -0.012), 0.008, (j - (NZ - 1) / 2) * 0.05);
      o.updateMatrix();
      nubs.setMatrixAt(i * NZ + j, o.matrix);
    }
  leaf.add(nubs);
  const drop = new THREE.Mesh(new THREE.SphereGeometry(DROP, 28, 20), M.water);
  leaf.add(drop);
  const trail = new THREE.Mesh(new THREE.BoxGeometry(1, 0.004, 0.17), M.water);
  leaf.add(trail);
  // 먼지: 구르는 길 위의 작은 알갱이
  const ND = 14;
  const r = rng(7);
  const dustAt: Pt[] = Array.from({ length: ND }, (_, i) => [-0.12 + (i / ND) * 0.5, 0, (r() - 0.5) * 0.1]);
  const dust = new THREE.InstancedMesh(dye(new THREE.DodecahedronGeometry(0.0125), 0x8a5a34), M.paint, ND);
  dust.frustumCulled = false;
  leaf.add(dust);
  st.g.add(leaf);
  st.tg(L.leaf!, LX, 0.05, 0.52);
  st.tg(L.drop!, LX - 0.3, 0.74, 0.12);
  st.tg(L.dust!, LX + 0.2, 0.55, 0.12);

  // ───── 상태 ─────
  let tip = 0;
  let cloth = 0;
  let mode: 'up' | 'down' | 'held' | 'peel' = 'up';
  let face = 0;
  let water: 'none' | 'sit' | 'go' = 'none';
  let run = 0;
  let got = [false, false];
  let segs: Seg[] = [];
  let list: HTMLElement[] = [];
  let hint: HTMLElement | null = null;
  const sticks = (): boolean => tip === 2 && cloth === 1;
  const sync = (): void => {
    tops.forEach((m, i) => (m.visible = i === tip));
    segs[0]?.set(tip);
    segs[1]?.set(cloth);
    segs[2]?.set(face);
    list.forEach((e, i) => (e.textContent = `${got[i] ? '✓' : '○'} ${D.list[i]}`));
    if (hint) hint.style.display = lab.easy ? '' : 'none';
  };
  const win = (i: number, text: string): void => {
    got[i] = true;
    sync();
    lab.res?.set('ok', got.every(Boolean) ? `${text} ${D.success}` : text);
  };
  const press = (): void => {
    mode = 'down';
    lab.res?.set('info', D.pressed);
  };
  const pull = (): void => {
    if (mode === 'up' || mode === 'peel') return void lab.res?.set('bad', D.first);
    if (sticks()) {
      mode = 'held';
      lab.res?.set('info', D.hold);
    } else {
      mode = 'up';
      lab.res?.set('bad', tip === 2 ? D.badCloth : D.badTip[tip]!);
    }
  };
  const peel = (): void => {
    if (mode === 'up' || mode === 'peel') return void lab.res?.set('bad', D.first);
    if (!sticks()) {
      mode = 'up';
      return void lab.res?.set('bad', D.noHold);
    }
    mode = 'peel';
    win(0, D.peeled);
  };
  const pour = (): void => {
    water = 'sit';
    run = 0;
    lab.res?.set('info', D.drops[face]!);
  };
  const tilt = (): void => {
    if (water !== 'sit') return void lab.res?.set('bad', D.dropFirst);
    water = 'go';
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['bigger', 'simple'],
    view: { pos: st.W(0, 1.15, 2.75), target: st.W(0, 0.38, 0.05) },
    bubbleY: st.top + 1.35,
    controls: (p) => {
      const a = pickSeg(p, D.velcro, D.tips, 'tip', (i) => (lab.user(), (tip = i), (mode = 'up'), lab.res?.set('', ''), sync()));
      const b = pickSeg(p, D.cloth, D.cloths, 'cloth', (i) => (lab.user(), (cloth = i), (mode = 'up'), lab.res?.set('', ''), sync()));
      const r1 = el('div', 'bl-row');
      r1.append(btn(D.press, 'press', () => (lab.user(), press())), btn(D.pull, 'pull', () => (lab.user(), pull())), btn(D.peel, 'peel', () => (lab.user(), peel())));
      p.body.appendChild(r1);
      hint = el('p', 'bl-tip', D.hint);
      p.body.appendChild(hint);
      const f = pickSeg(p, D.lotus, D.faces, 'face', (i) => (lab.user(), (face = i), (water = 'none'), lab.res?.set('', ''), sync()));
      segs = [a, b, f];
      const r2 = el('div', 'bl-row');
      r2.append(btn(D.pour, 'pour', () => (lab.user(), pour())), btn(D.tilt, 'tilt', () => (lab.user(), tilt())));
      p.body.appendChild(r2);
      list = D.list.map((_, i) => {
        const e = el('p', 'bl-state');
        e.dataset.k = `find${i}`;
        p.body.appendChild(e);
        return e;
      });
    },
    reset: () => {
      tip = cloth = face = 0;
      mode = 'up';
      water = 'none';
      run = 0;
      got = [false, false];
      sync();
    },
    demo: () => {
      lab.after(0.6, () => ((tip = 2), (cloth = 1), sync()));
      lab.after(1.6, press);
      lab.after(3.2, pull);
      lab.after(5.6, peel);
      lab.after(8.4, () => ((face = 1), sync()));
      lab.after(9.2, pour);
      lab.after(11.0, tilt);
    },
    exit: () => {
      segs = [];
      list = [];
      hint = null;
    }
  });
  sync();

  let y = FAR;
  let ang = 0;
  let slide = 0;
  let stretch = 1;
  let tiltK = 0;
  let auto = 0;
  let phase = -1;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        // 전시 모습: 붙였다 떼기와 물방울 굴리기를 되풀이한다
        auto = (auto + d) % 12;
        const ph = auto < 1 ? 0 : auto < 3 ? 1 : auto < 5 ? 2 : auto < 7 ? 3 : 4;
        if (ph !== phase) {
          phase = ph;
          tip = 2;
          cloth = face = 1;
          mode = (['up', 'down', 'held', 'peel', 'up'] as const)[ph]!;
          if (ph === 1) {
            water = 'sit';
            run = 0;
          }
          if (ph === 3) water = 'go';
          sync();
        }
      } else phase = -1;

      // 윗판
      const low = tip === 1 && cloth === 1 ? LOOP + STEM + JR + 0.004 : cloth === 1 ? PRESS : STEM + JR + 0.013;
      const hooks = tip === 2 && cloth === 1;
      // 갈고리는 고리 사이로 비켜 내려와 다 내려온 뒤 옆으로 밀려 걸린다
      slide = hooks ? (mode === 'up' ? ASIDE : mode === 'down' && y > PRESS + 0.012 ? slide : ease(slide, 0, d, 7)) : 0;
      upper.position.x = VX + PW / 2 + slide;
      const pulling = mode === 'held' && (!hooks || slide > -0.006);
      const wantY = mode === 'held' && !pulling ? PRESS :mode === 'down' ? low : pulling ? HANG + 0.03 + Math.sin(t * 5) * 0.006 : mode === 'peel' ? HANG : FAR;
      // 떼는 동안에는 오른쪽 끝이 낮게 남아 한 줄씩 빠진 뒤(일정한 빠르기로 천천히), 마지막 줄을 들어 올려 빼고 나서 더 젖힌다
      const wantA = mode !== 'peel' ? 0 : y > HANG + 0.12 ? 0.85 : 0.42;
      ang = mode === 'peel' ? Math.min(wantA, ang + d * (ang < 0.42 ? 0.2 : 0.5)) : ease(ang, wantA, d, 5);
      y = mode === 'peel' && ang > 0.415 ? Math.min(HANG + 0.14, y + d * 0.12) : ease(y, wantY, d, mode === 'down' ? 5 : 4);
      upper.position.y = BASE + y;
      upper.rotation.z = -ang;
      for (let i = 0; i < COLS; i++) bendCol(i, hooks && mode === 'peel' ? shapeOf(y - HANG + (PW / 2 - (i - (COLS - 1) / 2) * DX) * Math.sin(ang)) : 0);
      loops.visible = cloth === 1;
      const over = mode === 'held' || (mode === 'peel' && ang < 0.12) ? Math.max(0, y - HANG) : 0;
      stretch = ease(stretch, 1 + over / LOOP, d, 14);
      loops.scale.y = stretch;

      // 물방울
      nubs.visible = face === 1;
      const going = water === 'go';
      tiltK = ease(tiltK, going ? 1 : 0, d, 4);
      leaf.rotation.z = -tiltK * 0.3;
      if (going && tiltK > 0.6 && run < 1) {
        run = Math.min(1, run + d * (face === 1 ? 0.75 : 0.22));
        if (run >= 1 && lab.on) {
          if (face === 1) win(1, D.rolled);
          else lab.res?.set('bad', D.slid);
        }
      }
      const x0 = -0.3;
      const x1 = LW / 2 + 0.02;
      const k = face === 1 ? run * run * (2 - run) : run;
      const x = x0 + (x1 - x0) * k;
      drop.visible = water !== 'none' && !(face === 1 && run >= 1);
      if (face === 1) {
        drop.scale.set(1, 0.95, 1);
        drop.position.set(x, 0.036 + DROP * 0.93, 0);
      } else {
        drop.scale.set(1.75, 0.3, 1.45);
        drop.position.set(Math.min(x, LW / 2 - DROP * 1.75), 0.012, 0);
      }
      trail.visible = face === 0 && water === 'go' && run > 0.02;
      const len = Math.max(0.01, drop.position.x - x0);
      trail.scale.x = len;
      trail.position.set(x0 + len / 2, 0.003, 0);
      // 먼지: 돌기 위에서는 물방울에 묻어 함께 내려간다, 매끈한 겉면에서는 그대로 남는다
      const roll = (x - x0) / DROP;
      const base = face === 1 ? 0.046 : 0.01;
      dustAt.forEach((p, i) => {
        const taken = face === 1 && going && x > p[0] - 0.01;
        o.scale.setScalar(taken && run >= 1 ? 1e-5 : 1);
        if (taken) {
          const a = -Math.PI / 2 - (roll - (p[0] - x0) / DROP);
          const q = p[2] * 7;
          o.position.set(x + Math.cos(a) * DROP * Math.cos(q) * 0.96, drop.position.y + Math.sin(a) * DROP * Math.cos(q) * 0.92, Math.sin(q) * DROP * 0.96);
        } else o.position.set(p[0], base, p[2]);
        o.updateMatrix();
        dust.setMatrixAt(i, o.matrix);
      });
      dust.instanceMatrix.needsUpdate = true;
    },
    dispose: () => lab.dispose()
  };
}
