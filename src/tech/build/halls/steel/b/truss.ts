// steel-truss 「세모의 힘 — 트러스」 — 받침 두 개(왼쪽 핀, 오른쪽 굴림) 위에 놓인 두 칸짜리 네모 틀(마디 6 · 막대 7).
// 체험: 칸마다 대각선(없음 · ／ · ＼)을 넣어 세모로 짜고 「옆으로 밀기」로 밀어 본다. 네모 칸이 있으면 막대 길이를 지키며 움직일 수 있는 꼴(solve.ts mechanism)대로 찌그러지고,
//   세모로 다 짜면 모양을 지키며 미는 힘에 대한 막대 힘이 보인다. 짐은 마디(위 셋 · 아래 가운데)나 막대 가운데에 건다 — 마디면 마디법(solveTruss)으로 막대마다
//   당김(푸른, 벌어지는 화살표) · 누름(붉은, 마주 보는 화살표)을 셈해 색과 화살표로, 막대 가운데면 그 막대가 휘고 실패 글. 「받침에서 떼어 들기」로 받침 없이도 세모는 모양을 지킨다.
// 그리기 호출: 막대(인스턴스 1) · 마디(1) · 힘 화살표(2) · 대각선 자리(2, 쉬움에서만) · 미는 화살표(2) · 짐(2) · 들 줄(1) · 이름표(2) · 사진 액자(약 4).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow3, el, btn, resultLine, levelRow, infoInto, light, plinthFor, photoStand, tagSheet, tag, forceLegend, pickOn, ease, B_COLOR, PUSH, PULL } from '../common';
import { B_EXP, STATIONS, UI, FORCE } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type Truss, type V2, solveTruss, mechanism, relax } from './solve';
import { Rods, Arrows, rodG, boxG, mergeAll, viewOf, worldOf, tagSeg, exposeState } from './util';

const D = B_EXP.truss;
const T = STATIONS['steel-truss'];
/** 칸 폭 · 높이(m) */
const L = 0.5;
const H = 0.5;
/** 틀 왼쪽 아래 마디의 모형 좌표 */
const FX = -0.78;
const FY = 0.17;
const FZ = -0.05;
const NODES: V2[] = [
  [0, 0],
  [L, 0],
  [2 * L, 0],
  [0, H],
  [L, H],
  [2 * L, H]
];
/** 막대 차례: 아래 왼 · 아래 오 · 위 왼 · 위 오 · 왼 세로 · 가운데 세로 · 오른 세로 (+ 왼 대각선 · 오른 대각선) — B_EXP.truss.members 와 같은 차례 */
const BASE: [number, number][] = [
  [0, 1],
  [1, 2],
  [3, 4],
  [4, 5],
  [0, 3],
  [1, 4],
  [2, 5]
];
/** 칸마다 대각선(1 = ／ 왼쪽 아래 → 오른쪽 위, 2 = ＼ 왼쪽 위 → 오른쪽 아래) */
const DIAG: [number, number][][] = [
  [
    [0, 0],
    [0, 4],
    [3, 1]
  ],
  [
    [0, 0],
    [1, 5],
    [4, 2]
  ]
];
const SUP_STAND = [
  { node: 0, x: true, y: true },
  { node: 2, x: false, y: true }
];
/** 들어 올릴 때: 위 두 모서리를 줄로 매단다 */
const SUP_LIFT = [
  { node: 3, x: true, y: true },
  { node: 5, x: false, y: true }
];
/** 짐 걸 곳(B_EXP.truss.loads 차례): 마디 넷 + 막대 가운데 둘 */
const LOADS: ({ node: number } | { member: number })[] = [{ node: 3 }, { node: 4 }, { node: 5 }, { node: 1 }, { member: 2 }, { member: 0 }];
const COL_STEEL = 0x9aa3ad;
const COL_ZERO = 0xd5d9dd;
const AMP = 0.17;
const LIFT_Y = 0.2;

type Mode = 'idle' | 'push' | 'lift' | 'load';

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowB);
  const M = c.M;
  const W = worldOf(s, top);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);

  // ── 받침 둘(정적): 왼쪽 핀(세모 받침) · 오른쪽 굴림(세모 + 굴대 둘) ──
  {
    const tri = (cx: number, y0: number, h: number): THREE.BufferGeometry => {
      const sh = new THREE.Shape();
      sh.moveTo(-0.07, 0);
      sh.lineTo(0.07, 0);
      sh.lineTo(0, h);
      sh.closePath();
      const ge = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false });
      ge.translate(cx, y0, FZ - 0.06);
      return ge;
    };
    const RX = FX + 2 * L;
    const dark = mergeAll([tri(FX, 0.02, FY - 0.02), boxG(0.2, 0.02, 0.16, FX, 0.01, FZ), tri(RX, 0.044, FY - 0.044), boxG(0.2, 0.02, 0.16, RX, 0.01, FZ)]);
    const rollers = [-0.035, 0.035].map((ox) => {
      const r = new THREE.CylinderGeometry(0.012, 0.012, 0.13, 10);
      r.rotateX(Math.PI / 2);
      r.translate(RX + ox, 0.032, FZ);
      return r;
    });
    for (const [geo, mat] of [
      [dark, M.steelDark],
      [mergeAll(rollers), M.steel]
    ] as const) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, top, z);
      mesh.rotation.y = s.yaw;
      c.statics.add(mesh);
    }
  }

  // ── 움직이는 틀 ──
  const tg = new THREE.Group();
  tg.position.set(FX, FY, FZ);
  g.add(tg);
  const barMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.45 });
  barMat.name = 'steel:b:truss';
  const bars = new Rods(18, 0.016, barMat, 8);
  tg.add(bars.mesh);
  const jointMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.4, roughness: 0.4 });
  const joints = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 12, 8), jointMat, 6);
  joints.frustumCulled = false;
  joints.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(18).fill(1), 3);
  for (let i = 0; i < 6; i++) joints.setColorAt(i, new THREE.Color(0x3b4148));
  tg.add(joints);
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const arrows = new Arrows(18, arrowMat, 0.009);
  arrows.group.position.z = 0.05;
  tg.add(arrows.group);
  // 대각선 놓을 자리(쉬움에서 반짝임)
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0xf2c230, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
  const ghosts = DIAG.map((d, k) => {
    const [a, b] = d[k === 0 ? 2 : 1]!;
    const m = new THREE.Mesh(rodG([NODES[a]![0], NODES[a]![1], 0], [NODES[b]![0], NODES[b]![1], 0], 0.022, 8), ghostMat);
    m.visible = false;
    tg.add(m);
    return m;
  });
  // 미는 손(안전 노랑 화살표) + 낱말
  const pushArrow = new Arrow3(M.safety, 0.016);
  tg.add(pushArrow.group);
  const pushTag = tag(D.pushTag, 0.045, 0xf2c230);
  tg.add(pushTag);
  // 짐(상자 + 줄)
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.085, 0.1), M.concreteDark);
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 5), M.rope);
  tg.add(box, string);
  const boxTag = tag(T.labels!.load!, 0.04, B_COLOR);
  tg.add(boxTag);
  // 들어 올리는 줄 둘
  const ropes = new Rods(2, 0.005, M.rope, 5);
  tg.add(ropes.mesh);
  // 모형 이름표(정적 — 받침·마디·막대·대각선 막대·짐)
  const LB = T.labels!;
  g.add(
    tagSheet(
      [
        { text: LB.support!, pos: [FX - 0.02, 0.06, FZ + 0.12], color: B_COLOR },
        { text: LB.support!, pos: [FX + 2 * L + 0.02, 0.06, FZ + 0.12], color: B_COLOR },
        { text: LB.joint!, pos: [FX + 2 * L + 0.13, FY + H + 0.07, FZ + 0.06], color: B_COLOR },
        { text: LB.bar!, pos: [FX + L * 1.5, FY - 0.055, FZ + 0.1], color: B_COLOR },
        { text: LB.diag!, pos: [FX + L * 0.32, FY + H * 0.62, FZ + 0.08], color: B_COLOR }
      ],
      0.04
    )
  );

  // ── 상태 ──
  let active = false;
  let easy = true;
  let diag: [number, number] = [2, 1];
  let mode: Mode = 'idle';
  let loadAt = -1;
  let shapeOk = false;
  let forceOk = false;
  let force: number[] | null = null;
  let mech: V2[] | null = null;
  let amp = 0;
  let lift = 0;
  let sag = 0;
  let sagMember = -1;
  let demo = false;
  let demoT = 0;
  let demoI = 0;
  let res: ReturnType<typeof resultLine> | null = null;
  let segs: { el: HTMLElement; set(i: number): void }[] = [];
  let list: HTMLElement | null = null;
  let loadBtns: HTMLButtonElement[] = [];
  let unpick: (() => void) | null = null;
  const pos: V2[] = NODES.map((p) => [p[0], p[1]]);

  const truss = (sups = SUP_STAND): Truss => {
    const members = [...BASE];
    diag.forEach((d, k) => {
      if (d) members.push(DIAG[k]![d]!);
    });
    return { nodes: NODES, members, sups };
  };
  const braced = (): boolean => diag[0] > 0 && diag[1] > 0;
  /** 막대 k 의 마디 둘(대각선은 없으면 null) */
  const memberAt = (k: number): [number, number] | null => (k < 7 ? BASE[k]! : diag[k - 7] ? DIAG[k - 7]![diag[k - 7]!]! : null);
  /** 지금 truss() 의 막대 차례 → 이름 차례(0~8) */
  const nameIdx = (): number[] => {
    const out = [0, 1, 2, 3, 4, 5, 6];
    if (diag[0]) out.push(7);
    if (diag[1]) out.push(8);
    return out;
  };
  const loadVec = (node: number, v: V2): V2[] => NODES.map((_, i) => (i === node ? v : [0, 0]));
  const pushF = loadVec(3, [1, 0]);

  const paintList = (): void => {
    if (!list) return;
    list.innerHTML = '';
    if (!force) return;
    list.appendChild(el('div', 'sl-sec', D.forcesHead));
    const mx = Math.max(...force.map((f) => Math.abs(f)), 1e-9);
    const idx = nameIdx();
    const grid = el('div', '');
    grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:2px 10px;font-size:12.5px;font-weight:800;line-height:1.45';
    force.forEach((f, k) => {
      const row = el('div', '');
      const zero = Math.abs(f) < mx * 1e-6;
      const word = zero ? D.zero : f < 0 ? `→ ← ${FORCE.push}` : `← → ${FORCE.pull}`;
      row.append(el('span', '', `${D.members[idx[k]!]}: `), el('span', zero ? '' : f < 0 ? 'sl-push' : 'sl-pull', word));
      if (zero) row.style.opacity = '0.7';
      grid.appendChild(row);
    });
    list.appendChild(grid);
  };

  /** 지금 상태를 셈한다(모드 · 대각선 · 짐 자리) */
  const compute = (): void => {
    force = null;
    mech = null;
    sagMember = -1;
    if (mode === 'idle') {
      paintList();
      return;
    }
    if (mode === 'push') {
      if (braced()) {
        force = solveTruss(truss(), pushF)?.force ?? null;
        shapeOk = true;
        res?.set('ok', forceOk ? `${D.okShape}. ${D.okForce}` : D.nextLoad);
      } else {
        mech = mechanism(truss(), NODES, pushF);
        res?.set('bad', D.badSquare);
      }
    } else if (mode === 'lift') {
      if (braced()) res?.set('info', D.okLift);
      else {
        mech = mechanism(truss(SUP_LIFT), NODES, NODES.map((_, i) => (i < 3 ? [1, 0] : [0, 0])));
        res?.set('bad', D.badLift);
      }
    } else if (mode === 'load') {
      const la = LOADS[loadAt]!;
      if ('member' in la) {
        sagMember = la.member;
        if (!braced()) mech = mechanism(truss(), NODES, pushF);
        res?.set('bad', D.badMid);
      } else if (!braced()) {
        mech = mechanism(truss(), NODES, pushF);
        res?.set('bad', D.badSquare);
      } else {
        force = solveTruss(truss(), loadVec(la.node, [0, -1]))?.force ?? null;
        forceOk = true;
        res?.set('ok', shapeOk ? `${D.okShape}. ${D.okForce}` : D.nextPush);
      }
    }
    paintList();
  };

  const paintUi = (): void => {
    segs.forEach((sg, k) => sg.set(diag[k]!));
    loadBtns.forEach((b, i) => b.classList.toggle('sel', mode === 'load' && loadAt === i));
  };
  const setDiag = (k: number, v: number): void => {
    diag[k] = v;
    mode = 'idle';
    loadAt = -1;
    compute();
    if (braced() && !shapeOk) res?.set('info', D.needDiag);
    else if (res?.kind() === 'bad') res.set('', '');
    paintUi();
  };
  const doPush = (): void => {
    mode = 'push';
    loadAt = -1;
    amp = 0;
    compute();
    paintUi();
  };
  const doLift = (): void => {
    mode = mode === 'lift' ? 'idle' : 'lift';
    loadAt = -1;
    amp = 0;
    compute();
    if (mode === 'idle') res?.set('', '');
    paintUi();
  };
  const doLoad = (i: number): void => {
    mode = 'load';
    loadAt = i;
    amp = 0;
    sag = 0;
    compute();
    paintUi();
  };
  const unload = (): void => {
    mode = 'idle';
    loadAt = -1;
    compute();
    res?.set('', '');
    paintUi();
  };
  const reset = (): void => {
    demo = false;
    diag = [0, 0];
    mode = 'idle';
    loadAt = -1;
    shapeOk = false;
    forceOk = false;
    amp = 0;
    lift = 0;
    sag = 0;
    compute();
    res?.set('', '');
    paintUi();
  };

  // 시범: 네모 밀기(찌그러짐) → 대각선 둘 → 밀기(지킴) → 위 가운데 마디에 짐
  const demoSeq: (() => void)[] = [() => doPush(), () => {}, () => setDiag(0, 2), () => setDiag(1, 1), () => doPush(), () => {}, () => doLoad(1)];

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: viewOf(s, top, 2.0, 0.75, 0.42, -0.22),
    orbit: [1.0, 4.5],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      easy = true;
      levelRow(p, D.easy, D.normal, (e) => {
        easy = e;
      });
      tagSeg(p.body.querySelector('.mk-exp-seg'), 'lv');
      p.text(D.how);
      p.body.appendChild(forceLegend(true));
      segs = [];
      for (let k = 0; k < 2; k++) {
        p.body.appendChild(el('div', 'sl-sec', D.diagHead[k]!));
        const sg = p.choices(D.diagOpts, (i) => {
          demo = false;
          setDiag(k, i);
        });
        tagSeg(sg.el, k ? 'dr' : 'dl');
        segs.push(sg);
      }
      const r1 = el('div', 'sl-row');
      r1.append(
        btn(D.push, 'push', () => {
          demo = false;
          doPush();
        }, 'mk-btn mk-btn-primary'),
        btn(D.lift, 'lift', () => {
          demo = false;
          doLift();
        })
      );
      p.body.appendChild(r1);
      p.body.appendChild(el('div', 'sl-sec', D.loadHead));
      const pk = el('div', 'sl-pick');
      loadBtns = D.loads.map((t, i) => {
        const b = btn(t, `load${i}`, () => {
          demo = false;
          doLoad(i);
        }, '');
        pk.appendChild(b);
        return b;
      });
      pk.appendChild(
        btn(D.unload, 'unload', () => {
          demo = false;
          unload();
        }, '')
      );
      p.body.appendChild(pk);
      res = resultLine(p.body);
      list = el('div', '');
      p.body.appendChild(list);
      const r2 = el('div', 'sl-row');
      r2.append(
        btn(UI.demo, 'demo', () => {
          reset();
          demo = true;
          demoT = 0;
          demoI = 0;
          res?.set('info', D.demo);
        }),
        btn(UI.reset, 'reset', reset)
      );
      p.body.appendChild(r2);
      reset();
      // 모형의 마디·막대를 눌러 짐 걸기
      unpick = pickOn(c, [joints, bars.mesh], (hit) => {
        if (hit.instanceId === undefined) return;
        demo = false;
        if (hit.object === joints) {
          const i = LOADS.findIndex((l) => 'node' in l && l.node === hit.instanceId);
          if (i >= 0) doLoad(i);
        } else {
          const k = hit.instanceId >> 1;
          const i = LOADS.findIndex((l) => 'member' in l && l.member === k);
          if (i >= 0) doLoad(i);
          else {
            // 다른 막대의 가운데: 그 막대가 휜다(실패 글은 같다)
            mode = 'load';
            loadAt = 4;
            compute();
            sagMember = k;
            paintUi();
          }
        }
      });
    },
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', D.calc);
      p.body.appendChild(n);
      infoInto(p, T, B_COLOR);
    },
    exit: () => {
      active = false;
      demo = false;
      unpick?.();
      unpick = null;
      res = null;
      list = null;
      segs = [];
      loadBtns = [];
      diag = [2, 1];
      mode = 'idle';
      loadAt = -1;
      amp = 0;
      lift = 0;
      sag = 0;
      force = null;
      mech = null;
      sagMember = -1;
      draw(0);
    }
  });
  c.kit.station({ id: s.id, title: T.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.2, verb: T.verb ?? UI.try, experience: exp, desc: T.desc });
  tags.add(T.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: B_COLOR });
  if (T.part) tags.add(T.part, W(0, -0.4, 0.815), { yaw: s.yaw, color: B_COLOR });
  photoStand(c, s, top, { lx: 0.86, lz: -0.3, width: 0.52, y: 0.62 });
  light(c, W(0, 3.6, 1.7), W(-0.2, 0.4, 0), { intensity: 85, angle: 0.42 });
  const unexpose = exposeState('truss', () => ({
    diag: [...diag],
    mode,
    loadAt,
    braced: braced(),
    shapeOk,
    forceOk,
    force: force?.map((f, k) => [D.members[nameIdx()[k]!], Math.abs(f) < 1e-9 ? 0 : +f.toFixed(3)]),
    mech: !!mech,
    kind: res?.kind() ?? '',
    active
  }));

  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const v3 = (p: V2, zz = 0): THREE.Vector3 => new THREE.Vector3(p[0], p[1], zz);
  const draw = (t: number): void => {
    // 마디 자리: 찌그러지는 꼴이 있으면 그 방향으로 크게 움직인 뒤 막대 길이를 지키도록 고쳐 잡는다
    for (let i = 0; i < 6; i++) {
      pos[i]![0] = NODES[i]![0] + (mech ? mech[i]![0] * AMP * amp : 0);
      pos[i]![1] = NODES[i]![1] + (mech ? mech[i]![1] * AMP * amp : 0);
    }
    if (mech && amp > 0.001) {
      const tr = truss(mode === 'lift' ? SUP_LIFT : SUP_STAND);
      relax(tr, pos, tr.members.map(([a, b]) => Math.hypot(NODES[b]![0] - NODES[a]![0], NODES[b]![1] - NODES[a]![1])));
    }
    const mx = force ? Math.max(...force.map((f) => Math.abs(f)), 1e-9) : 1;
    const idx = nameIdx();
    let fi = 0;
    arrows.clear();
    for (let k = 0; k < 9; k++) {
      const mm = memberAt(k);
      if (!mm) {
        bars.hide(2 * k);
        bars.hide(2 * k + 1);
        continue;
      }
      const a = v3(pos[mm[0]]!);
      const b = v3(pos[mm[1]]!);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      if (k === sagMember) mid.y -= sag;
      let col = COL_STEEL;
      const f = force && idx[fi] === k ? force[fi] : undefined;
      if (idx[fi] === k) fi++;
      if (f !== undefined) {
        const zero = Math.abs(f) < mx * 1e-6;
        col = zero ? COL_ZERO : f < 0 ? PUSH : PULL;
        if (!zero) {
          const e = b.clone().sub(a).normalize();
          const len = 0.035 + 0.075 * (Math.abs(f) / mx);
          const gap = 0.022;
          for (const sgn of [-1, 1]) {
            const near = mid.clone().addScaledVector(e, sgn * gap);
            const far = mid.clone().addScaledVector(e, sgn * (gap + len));
            // 눌려요: 바깥에서 가운데로(마주 봄) · 당겨져요: 가운데에서 바깥으로(벌어짐)
            if (f < 0) arrows.set(2 * k + (sgn > 0 ? 1 : 0), far, near, PUSH);
            else arrows.set(2 * k + (sgn > 0 ? 1 : 0), near, far, PULL);
          }
        }
      }
      if (k === sagMember && sag > 0.001) col = 0xe89a3c;
      bars.setRod(2 * k, a, mid, col);
      bars.setRod(2 * k + 1, mid, b, col);
    }
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 6; i++) {
      m4.makeTranslation(pos[i]![0], pos[i]![1], 0);
      joints.setMatrixAt(i, m4);
    }
    joints.instanceMatrix.needsUpdate = true;
    // 대각선 자리(쉬움 · 빈 칸만)
    ghosts.forEach((m, k) => {
      m.visible = active && easy && !diag[k] && mode !== 'lift';
      if (m.visible) ghostMat.opacity = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 5));
    });
    // 미는 손
    const pushing = active && mode === 'push';
    pushArrow.visible = pushing;
    pushTag.visible = pushing;
    if (pushing) {
      const p3 = pos[3]!;
      tmp.set(p3[0] - 0.3, p3[1], 0.02);
      tmp2.set(p3[0] - 0.04, p3[1], 0.02);
      pushArrow.set(tmp, tmp2);
      pushTag.position.set(p3[0] - 0.2, p3[1] + 0.07, 0.03);
    }
    // 짐
    const la = mode === 'load' && loadAt >= 0 ? LOADS[loadAt]! : null;
    box.visible = string.visible = boxTag.visible = !!la && active;
    if (la && active) {
      let p: THREE.Vector3;
      let below: boolean;
      if ('node' in la) {
        p = v3(pos[la.node]!);
        below = la.node < 3;
      } else {
        const mm = memberAt(sagMember >= 0 ? sagMember : la.member)!;
        p = v3(pos[mm[0]]!).add(v3(pos[mm[1]]!)).multiplyScalar(0.5);
        p.y -= sag;
        below = mm[0] < 3 && mm[1] < 3;
      }
      if (below) {
        box.position.set(p.x, p.y - 0.12, 0);
        string.position.set(p.x, p.y - 0.04, 0);
        string.scale.set(1, 0.08, 1);
        string.visible = true;
        boxTag.position.set(p.x + 0.12, p.y - 0.12, 0.06);
      } else {
        box.position.set(p.x, p.y + 0.07, 0);
        string.visible = false;
        boxTag.position.set(p.x + 0.12, p.y + 0.09, 0.06);
      }
    }
    // 들 줄
    if (active && lift > 0.002) {
      const hook = new THREE.Vector3(L, H + 0.32, 0);
      ropes.setRod(0, v3(pos[3]!), hook);
      ropes.setRod(1, v3(pos[5]!), hook);
    } else {
      ropes.hide(0);
      ropes.hide(1);
    }
    tg.position.y = FY + LIFT_Y * lift;
  };
  draw(0);

  return {
    update(dt, t) {
      if (!active) return;
      if (demo) {
        demoT += dt;
        if (demoT > demoI * 1.3 + 0.2) {
          demoSeq[demoI]?.();
          demoI++;
          if (demoI >= demoSeq.length) demo = false;
        }
      }
      amp = ease(amp, mech ? 1 : 0, dt, 2.4);
      lift = ease(lift, mode === 'lift' ? 1 : 0, dt, 3);
      sag = ease(sag, sagMember >= 0 ? 0.045 : 0, dt, 4);
      draw(t);
    },
    dispose() {
      unexpose();
      unpick?.();
      exp.exit();
    }
  };
}
