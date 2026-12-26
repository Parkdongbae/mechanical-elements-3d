// bench-breadboard 브레드보드 — 18줄 체험 판(위 전원 줄(+), 위쪽 다섯 구멍, 가운데 홈, 아래쪽 다섯 구멍, 아래 전원 줄(−)).
// 구멍을 3D 에서 바로 누르거나(또는 방향 단추로 옮겨) 다리를 꽂는다. 고른 구멍과 속에서 이어진 구멍들이 함께 빛난다.
// 「건전지 끼우기」가 스위치 구실이다(스냅을 먼저 꽂고 건전지는 나중에 — 값 표 E2-071). 셈은 net.ts 라서 어떤 배치든 길이 맞으면 켜진다.
// 합선·저항 없음이면 건전지를 끼우지 않는다(전류가 한순간도 흐르지 않는다).

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Dots, StationLab, batteryParts, boxG, cylG, el, frameOf, light, mergeGeos, photoStand, plinth, register, rigid, wireG, B_COLOR } from '../common';
import { E_BB as E, STATIONS, fill } from '../data';
import { SLOTS } from '../zone';
import { hostOf, fixed } from '../gear';
import { type El, type Sol, I_LED, solve } from '../net';
import { Rig } from '../rig';

const COLS = 18;
const PX = 0.1;
const PZ = 0.076;
/** 줄 번호 0 = 위 전원 줄(+), 1~5 = 위쪽 묶음, 6~10 = 아래쪽 묶음, 11 = 아래 전원 줄(−) */
const ROWS = 12;
const TOP = 0.09;
const X0 = -1.12;
const Z0 = -0.36;
type Hole = { c: number; r: number };
const xOf = (h: Hole): number => X0 + h.c * PX;
const zOf = (h: Hole): number => Z0 + h.r * PZ + (h.r > 0 ? 0.035 : 0) + (h.r > 5 ? 0.06 : 0) + (h.r > 10 ? 0.035 : 0);
/** 속에서 이어진 묶음의 이름 */
const strip = (h: Hole): string => (h.r === 0 ? 'P' : h.r === ROWS - 1 ? 'N' : `${h.c}${h.r <= 5 ? 't' : 'b'}`);
const holesOf = (s: string): Hole[] =>
  s === 'P' || s === 'N' ? Array.from({ length: COLS }, (_, c) => ({ c, r: s === 'P' ? 0 : ROWS - 1 })) : Array.from({ length: 5 }, (_, i) => ({ c: parseInt(s, 10), r: (s.endsWith('t') ? 1 : 6) + i }));
type Leg = Hole | null;
/** 다리 번호: 0 스냅+ 1 스냅− 2·3 저항기 4 긴 다리 5 짧은 다리 6·7 점퍼선 */
const EASY: Leg[] = [{ c: 16, r: 0 }, { c: 16, r: 11 }, { c: 4, r: 0 }, { c: 4, r: 3 }, null, null, null, null];
const GOOD: Leg[] = [{ c: 16, r: 0 }, { c: 16, r: 11 }, { c: 4, r: 0 }, { c: 4, r: 3 }, { c: 4, r: 5 }, { c: 8, r: 5 }, { c: 8, r: 3 }, { c: 8, r: 11 }];
const R = 100;

export function buildBreadboard(c: Ctx): Part {
  const t = STATIONS['bench-breadboard'];
  const s = SLOTS['bench-breadboard'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const last: Hole = { c: COLS - 1, r: ROWS - 1 };
  const mx = (X0 + xOf(last)) / 2;
  const mz = (Z0 + zOf(last)) / 2;
  const w = xOf(last) - X0 + 0.18;
  const d = zOf(last) - Z0 + 0.16;
  f.S(boxG(w, TOP - 0.01, d, mx, (TOP - 0.01) / 2, mz), M.white);
  // 구멍 그림이 있는 윗면(그림 한 장)
  const pw = 1800;
  const ph = Math.round((pw * d) / w);
  const cv = document.createElement('canvas');
  cv.width = pw;
  cv.height = ph;
  {
    const g = cv.getContext('2d')!;
    const k = pw / w;
    const U = (x: number): number => (x - mx + w / 2) * k;
    const V = (z: number): number => (z - mz + d / 2) * k;
    g.fillStyle = c.bright ? '#f7f4ec' : '#cfcac0';
    g.fillRect(0, 0, pw, ph);
    g.fillStyle = 'rgba(70,60,80,.24)';
    g.fillRect(0, V((zOf({ c: 0, r: 5 }) + zOf({ c: 0, r: 6 })) / 2) - 0.018 * k, pw, 0.036 * k);
    for (const [r, col] of [[0, '#d23c34'], [ROWS - 1, '#2f62c0']] as const) {
      g.fillStyle = col;
      const z = zOf({ c: 0, r }) + (r ? 0.042 : -0.042);
      g.fillRect(U(X0 - 0.02), V(z) - 3, (COLS - 1) * PX * k + 0.04 * k, 7);
    }
    for (let i = 0; i < COLS; i++)
      for (let r = 0; r < ROWS; r++) {
        const x = U(xOf({ c: i, r }));
        const y = V(zOf({ c: i, r }));
        g.fillStyle = '#b9b2a4';
        g.fillRect(x - 17, y - 17, 34, 34);
        g.fillStyle = '#26222c';
        g.fillRect(x - 11, y - 11, 22, 22);
      }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(mx, TOP - 0.008, mz), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  f.g.add(face);

  // 건전지와 스냅: 판 오른쪽
  const BX = 1.12;
  const BZ = 0.12;
  f.S(boxG(0.4, 0.03, 0.62, BX, 0.015, BZ + 0.02), M.pcb);
  fixed(hostOf(f).put, [[mergeGeos([boxG(0.32, 0.03, 0.4, 0, 0.045, 0), boxG(0.32, 0.08, 0.02, 0, 0.07, 0.2), boxG(0.32, 0.08, 0.02, 0, 0.07, -0.2)]), M.black]], BX, 0, BZ);
  // 건전지 둘을 한 줄로 이은 꼴: 앞 칸은 + 가 오른쪽, 뒤 칸은 + 가 왼쪽(빨간 스냅 쪽)
  const cell = rigid([...batteryParts(M, 1, 0, 0, 0.07, 0.3, 0.06), ...batteryParts(M, 1, 0, 0, 0, 0.3, 0.06).map(([g, m]): [THREE.BufferGeometry, THREE.Material] => [g.rotateY(Math.PI).translate(0, 0, -0.07), m])]);
  f.g.add(cell);
  const snapP: P3 = [BX - 0.2, 0.1, BZ - 0.1];
  const snapN: P3 = [BX - 0.2, 0.1, BZ + 0.1];
  f.S(mergeGeos([cylG(0.016, 0.02, 0.05, snapP[0], 0.06, snapP[2], 12), cylG(0.016, 0.02, 0.05, snapN[0], 0.06, snapN[2], 12)]), M.brass);

  // 부품(다리 자리가 바뀔 때마다 다시 짓는다)
  const mk = (m: THREE.Material): THREE.Mesh => {
    const q = new THREE.Mesh(new THREE.BufferGeometry(), m);
    q.visible = false;
    f.g.add(q);
    return q;
  };
  const red = mk(M.red);
  const blk = mk(M.black);
  const grn = mk(M.green);
  const lead = mk(M.lead);
  const cream = mk(M.cream);
  const lensM = new THREE.MeshStandardMaterial({ emissiveIntensity: 0, roughness: 0.25, transparent: true, opacity: 0.92 });
  lensM.color.set(0xff2a18).multiplyScalar(c.bright ? 0.3 : 0.24);
  lensM.emissive.set(0xff2a18);
  const haloM = new THREE.MeshBasicMaterial({ color: 0xff2a18, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const lens = new THREE.Group();
  lens.add(new THREE.Mesh(mergeGeos([cylG(0.05, 0.05, 0.07, 0, 0, 0, 22), new THREE.SphereGeometry(0.05, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.07, 0), cylG(0.058, 0.058, 0.014, 0, -0.004, 0, 22)]), lensM), new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12).translate(0, 0.06, 0), haloM));
  f.g.add(lens);
  const strips = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.006, 1), new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.62, toneMapped: false, depthWrite: false }), 14);
  strips.frustumCulled = false;
  strips.renderOrder = 2;
  f.g.add(strips);
  const mark = new Dots(f.g, 1, c.bright ? 0x7a2fd0 : 0xd0a0ff, 1, new THREE.TorusGeometry(0.05, 0.011, 8, 24).rotateX(Math.PI / 2));
  const rig = new Rig(c, hostOf(f), { pool: c.beads, frame: f.g.matrixWorld, cap: 190, r: 0.013, gap: 0.07 });
  const S = { legs: EASY.slice() as Leg[], cur: { c: 8, r: 4 } as Hole, leg: 4, bat: false, judged: false, hold: 0 };

  f.label(t.labels.hole!, X0 + 0.24, 0.14, Z0 - 0.1);
  f.label(t.labels.plus!, X0 + 1.02, 0.14, Z0 - 0.1);
  f.label(t.labels.minus!, X0 + 1.45, 0.05, zOf(last) + 0.12);
  // 홈이 끝나는 오른쪽 바로 옆
  f.label(t.labels.gap!, xOf(last) + 0.17, 0.11, (zOf({ c: 0, r: 5 }) + zOf({ c: 0, r: 6 })) / 2 + 0.02);
  f.label(t.labels.battery!, BX, 0.05, BZ + 0.36);
  photoStand(c, f, { lx: -0.72, width: 0.62, lz: -0.68, index: 0 });
  photoStand(c, f, { lx: 0.42, width: 0.62, lz: -0.68, index: 1 });
  light(c, [s.pos[0], 5.2, s.pos[1] - 3.4], [s.pos[0], 1.0, s.pos[1]], { angle: 0.4, shadow: true });

  const P = (h: Hole, y = TOP): P3 => [xOf(h), y, zOf(h)];
  const mid = (a: P3, b: P3): P3 => [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2];
  const setGeo = (m: THREE.Mesh, list: THREE.BufferGeometry[]): void => {
    m.geometry.dispose();
    m.visible = list.length > 0;
    m.geometry = list.length ? mergeGeos(list) : new THREE.BufferGeometry();
  };
  /** 두 구멍을 넘어가는 부품의 길: 위로 섰다가 가로질러 내려온다 */
  const over = (a: P3, b: P3, y: number): P3[] => [a, [a[0], y, a[2]], [b[0], y, b[2]], b];
  /** 한쪽 다리만 꽂힌 부품은 다른 다리를 공중에 둔다 */
  const pair = (i: number): [P3, P3] | null => {
    const a = S.legs[i];
    const b = S.legs[i + 1];
    if (!a && !b) return null;
    const pa = a ? P(a) : ([P(b!)[0] - 0.2, 0.24, P(b!)[2]] as P3);
    return [pa, b ? P(b) : [pa[0] + 0.2, 0.24, pa[2]]];
  };
  /** 회로의 가지들. 두 다리가 다 꽂힌 것만 */
  const els = (o: { bat: boolean; flip?: boolean; swap?: boolean }): El[] => {
    const L = S.legs;
    const list: El[] = [{ id: 'bat', k: 'bat', a: 'B-', b: 'B+', v: 3, off: !o.bat }];
    const sp = o.swap ? 1 : 0;
    if (L[sp]) list.push({ id: 'sp', k: 'link', a: 'B+', b: strip(L[sp]!) });
    if (L[1 - sp]) list.push({ id: 'sn', k: 'link', a: strip(L[1 - sp]!), b: 'B-' });
    if (L[2] && L[3]) list.push({ id: 'res', k: 'res', a: strip(L[2]), b: strip(L[3]), r: R });
    if (L[4] && L[5]) list.push({ id: 'led', k: 'led', a: strip(L[o.flip ? 5 : 4]!), b: strip(L[o.flip ? 4 : 5]!) });
    if (L[6] && L[7]) list.push({ id: 'jump', k: 'link', a: strip(L[6]), b: strip(L[7]) });
    return list;
  };
  const lit = (q: Sol): boolean => !q.fault && (q.i.led ?? 0) > 1e-4;
  const sameStrip = (): boolean => [2, 4].some((i) => S.legs[i] && S.legs[i + 1] && strip(S.legs[i]!) === strip(S.legs[i + 1]!));

  const rebuild = (): void => {
    const L = S.legs;
    const wr = (a: P3, b: P3, y: number): P3[] => over(a, b, y);
    const free = (from: P3): P3 => [from[0] - 0.12, 0.12, from[2] + (from[2] < BZ ? -0.18 : 0.18)];
    const sp = wr(snapP, L[0] ? P(L[0]) : free(snapP), 0.2);
    const sn = wr(snapN, L[1] ? P(L[1]) : free(snapN), 0.2);
    setGeo(red, [wireG(sp, 0.011)]);
    setGeo(blk, [wireG(sn, 0.011)]);
    const jp = pair(6);
    setGeo(grn, jp ? [wireG(over(jp[0], jp[1], 0.25), 0.012)] : []);
    const leads: THREE.BufferGeometry[] = [];
    const body: THREE.BufferGeometry[] = [];
    const rp = pair(2);
    if (rp) {
      leads.push(wireG(over(rp[0], rp[1], 0.17), 0.007));
      const m = mid(...rp);
      const len = Math.hypot(rp[1][0] - rp[0][0], rp[1][2] - rp[0][2]);
      const bl = Math.min(0.17, Math.max(0.07, len * 0.6));
      body.push(new THREE.CylinderGeometry(0.03, 0.03, bl, 16).rotateZ(Math.PI / 2).rotateY(-Math.atan2(rp[1][2] - rp[0][2], rp[1][0] - rp[0][0])).translate(m[0], 0.17, m[2]));
    }
    const lp = pair(4);
    let ledPath: P3[] = [];
    if (lp) {
      const m = mid(...lp);
      const dx = lp[1][0] - lp[0][0];
      const dz = lp[1][2] - lp[0][2];
      const n = Math.hypot(dx, dz) || 1;
      const u: P3 = [(dx / n) * 0.022, 0, (dz / n) * 0.022];
      const ly = 0.27;
      ledPath = [lp[0], [m[0] - u[0], 0.17, m[2] - u[2]], [m[0] - u[0], ly + 0.02, m[2] - u[2]], [m[0] + u[0], ly + 0.02, m[2] + u[2]], [m[0] + u[0], 0.17, m[2] + u[2]], lp[1]];
      leads.push(wireG(ledPath.slice(0, 3), 0.007), wireG(ledPath.slice(3), 0.007));
      // 긴 다리에 감은 빨간 표시
      red.geometry.dispose();
      setGeo(red, [wireG(sp, 0.011), cylG(0.014, 0.014, 0.014, m[0] - u[0], 0.19, m[2] - u[2], 10), cylG(0.014, 0.014, 0.014, m[0] - u[0], 0.22, m[2] - u[2], 10)]);
      lens.position.set(m[0], ly, m[2]);
    }
    lens.visible = !!lp;
    setGeo(lead, leads);
    setGeo(cream, body);
    // 셈과 알갱이 길
    rig.empty();
    const paths: Record<string, P3[]> = {
      bat: [snapN, [BX - 0.16, 0.13, BZ + 0.07], [BX + 0.15, 0.13, BZ + 0.07], [BX + 0.15, 0.13, BZ - 0.07], [BX - 0.16, 0.13, BZ - 0.07], snapP],
      sp,
      sn: [...sn].reverse(),
      res: rp ? over(rp[0], rp[1], 0.17) : [],
      led: ledPath,
      jump: jp ? over(jp[0], jp[1], 0.25) : []
    };
    for (const e of els({ bat: S.bat })) rig.add(e, paths[e.id]!);
    drawStrips();
  };
  const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
  const m4 = new THREE.Matrix4();
  /** 고른 구멍의 묶음(체험 중) + 다리가 꽂힌 묶음 */
  const drawStrips = (): void => {
    const list = new Set<string>();
    if (lab.isOpen()) list.add(strip(S.cur));
    for (const L of S.legs) if (L) list.add(strip(L));
    let i = 0;
    for (const q of list) {
      const hs = holesOf(q);
      const a = hs[0]!;
      const b = hs[hs.length - 1]!;
      const sx = Math.abs(xOf(b) - xOf(a)) + 0.05;
      const sz = Math.abs(zOf(b) - zOf(a)) + 0.05;
      strips.setMatrixAt(i++, m4.makeScale(sx, 1, sz).setPosition((xOf(a) + xOf(b)) / 2, TOP - 0.003, (zOf(a) + zOf(b)) / 2));
    }
    for (; i < 14; i++) strips.setMatrixAt(i, HIDE);
    strips.instanceMatrix.needsUpdate = true;
    mark.at(0, xOf(S.cur), TOP + 0.012, zOf(S.cur), lab.isOpen());
  };

  const where = (h: Hole): string => (h.r === 0 ? E.rail[0]! : h.r === ROWS - 1 ? E.rail[1]! : fill(E.strip, { 칸: h.c + 1, 쪽: E.side[h.r <= 5 ? 0 : 1]! }));
  let legs: ReturnType<StationLab['pick']> | null = null;
  let spot: HTMLElement | null = null;
  let bBat: HTMLButtonElement | null = null;
  let bPull: HTMLButtonElement | null = null;
  let unhook: (() => void) | null = null;

  const batOff = (l: StationLab): void => {
    l.wipe();
    if (S.bat) l.info(E.first);
    S.bat = false;
    S.judged = false;
  };
  const move = (dx: number, dz: number): void => {
    S.cur = { c: (S.cur.c + dx + COLS) % COLS, r: (S.cur.r + dz + ROWS) % ROWS };
    drawStrips();
  };
  const plug = (l: StationLab): void => {
    const { c: hc, r } = S.cur;
    const now = S.legs[S.leg];
    if (now && now.c === hc && now.r === r) return; // 이미 그 구멍에 꽂혀 있다
    if (S.legs.some((q, i) => i !== S.leg && q?.c === hc && q.r === r)) return l.fail(E.busy);
    batOff(l);
    S.legs[S.leg] = { ...S.cur };
    const n = [1, 2, 3, 4, 5, 6, 7].map((k) => (S.leg + k) % 8).find((k) => !S.legs[k]);
    if (n !== undefined) S.leg = n;
    rebuild();
  };
  const unplug = (l: StationLab): void => {
    if (!S.legs[S.leg]) return;
    batOff(l);
    S.legs[S.leg] = null;
    rebuild();
  };
  const power = (l: StationLab): void => {
    if (S.bat) {
      S.bat = false;
      S.judged = false;
      l.wipe();
      return rebuild();
    }
    const q = solve(els({ bat: true }));
    if (q.fault) return l.fail(sameStrip() ? E.same : q.fault === 'over' ? E.over : E.short, E.hint);
    if (!lit(q) && sameStrip()) return l.fail(E.same, E.hint);
    S.bat = true;
    S.judged = false;
    S.hold = 0;
    l.wipe();
    rebuild();
  };
  const judge = (l: StationLab): void => {
    if (rig.I('led') > 0) {
      const crossed = S.legs[0]!.r === ROWS - 1 && S.legs[1]!.r === 0;
      return l.win(crossed ? E.okSwap : E.ok, E.why, E.whyBad);
    }
    if (!S.legs[4] || !S.legs[5]) return l.fail(E.noled, E.hint);
    if (S.legs[0]?.r === ROWS - 1 && S.legs[1]?.r === 0 && lit(solve(els({ bat: true, swap: true })))) return l.fail(E.swap, E.hint);
    if (lit(solve(els({ bat: true, flip: true })))) return l.fail(E.rev, E.hint);
    l.fail(E.open, E.hint);
  };
  /** 3D 판의 구멍을 바로 누르기(끌어서 돌려 보는 것과 가리려고 거의 움직이지 않은 때만) */
  const hook = (l: StationLab): void => {
    const cvs = c.kit.renderer.domElement;
    const ray = new THREE.Raycaster();
    ray.layers.mask = c.kit.camera.layers.mask;
    let down: [number, number] | null = null;
    const onDown = (e: PointerEvent): void => void (down = [e.clientX, e.clientY]);
    const onUp = (e: PointerEvent): void => {
      const from = down;
      down = null;
      if (!from || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6) return;
      const b = cvs.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), c.kit.camera);
      const hit = ray.intersectObject(face)[0];
      if (!hit) return;
      const p = f.g.worldToLocal(hit.point.clone());
      let best: Hole = { c: 0, r: 0 };
      let bd = 9;
      for (let i = 0; i < COLS; i++)
        for (let r = 0; r < ROWS; r++) {
          const dd = Math.hypot(p.x - xOf({ c: i, r }), p.z - zOf({ c: i, r }));
          if (dd < bd) [bd, best] = [dd, { c: i, r }];
        }
      if (bd > 0.07) return;
      if (l.touch()) return;
      S.cur = best;
      plug(l);
      l.s.paint?.(l);
    };
    cvs.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    unhook = () => {
      cvs.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  };

  const lab: StationLab = new StationLab(c, {
    t,
    color: B_COLOR,
    view: f.view(1.92, 2.15, 0.1),
    orbit: [0.9, 5],
    how: E.how,
    notes: ['exp', 'simple', 'bigger'],
    opened: hook,
    ui(l, host) {
      host.appendChild(el('div', 'bn-goal', E.goal));
      legs = l.pick(host, E.pick, E.legs, 'leg', (i) => {
        S.leg = i;
        if (S.legs[i]) S.cur = { ...S.legs[i]! };
        drawStrips();
      }, '44%');
      spot = el('div', 'bn-sec');
      host.appendChild(spot);
      l.row(host, ...E.move.map((q, i) => {
        const b = l.btn(q, `mv${i}`, () => move([-1, 1, 0, 0][i]!, [0, 0, -1, 1][i]!));
        b.style.flexBasis = '20%';
        return b;
      }));
      bPull = l.btn(E.unplug, 'unplug', () => unplug(l));
      l.row(host, l.btn(E.put, 'put', () => plug(l)), bPull);
      bBat = l.btn('', 'bat', () => power(l));
      l.row(host, bBat);
    },
    paint() {
      legs?.set(S.leg);
      legs?.list.forEach((b, i) => (b.textContent = `${S.legs[i] ? '● ' : '○ '}${E.legs[i]}`));
      if (spot) spot.textContent = fill(E.where, { 자리: where(S.cur) });
      if (bPull) bPull.disabled = !S.legs[S.leg];
      if (bBat) {
        bBat.textContent = S.bat ? E.off : E.on;
        bBat.classList.toggle('bn-on', S.bat);
      }
    },
    reset(l) {
      Object.assign(S, { legs: l.easy ? EASY.slice() : EASY.map(() => null), cur: { c: 8, r: 4 }, leg: l.easy ? 4 : 0, bat: false, judged: false, hold: 0 });
      rebuild();
    },
    demo(l) {
      let at = 1;
      GOOD.forEach((h, i) => {
        if (S.legs[i]) return;
        l.after(at, () => {
          S.leg = i;
          S.cur = { ...h! };
          drawStrips();
        });
        l.after(at + 0.8, () => plug(l));
        at += 1.6;
      });
      l.after(at + 0.4, () => power(l));
      l.after(at + 5, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { legs: GOOD.slice(), bat: true, judged: true });
      rebuild();
    },
    closed() {
      unhook?.();
      unhook = null;
      legs = null;
      spot = bBat = bPull = null;
    },
    state: () => ({ legs: S.legs.map((q) => (q ? `${q.c}.${q.r}` : '-')).join(' '), leg: S.leg, cur: `${S.cur.c}.${S.cur.r}`, bat: S.bat, lit: rig.I('led') > 0, i: rig.I('led'), beads: rig.live, full: rig.full })
  });
  lab.s.idle();
  register(c, f, lab, 1.3);
  let ck = 0;
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      rig.update(dt);
      const v = Math.min(1, Math.max(0, rig.I('led')) / I_LED);
      lensM.emissiveIntensity = v > 0 ? 0.35 + v * 4.6 : 0;
      haloM.opacity = v > 0 ? 0.04 + v * 0.24 : 0;
      // 건전지: 빼면 홀더 위로 떠 있다
      ck += ((S.bat ? 0 : 1) - ck) * (1 - Math.exp(-dt * 9));
      cell.position.set(BX, 0.125 + ck * 0.2, BZ);
      if (!lab.isOpen() || !S.bat || S.judged) return;
      S.hold += dt;
      if (S.hold < 0.7) return;
      S.judged = true;
      judge(lab);
      lab.s.paint?.(lab);
    }
  };
}
