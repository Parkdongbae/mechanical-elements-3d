// mass-weld 「용접」 — 작업대 위 쇠판 두 장의 이음매(x 방향)를 아크 용접한다. 뒤 레일의 손잡이 수레가 전극(용접봉)을 잡고 이음매를 따라 간다.
// 전원 상자에서 전선 두 가닥(전극 손잡이·작업대 집게)이 이어져 전기 길이 닫힌다. 보호 가스는 가스통 → 호스 → 노즐.
// 차례: 보호구 → 공기 막기 → 아크 켜기 → 움직이기. 보호구가 틀리면 아크를 켜지 않고 눈 표시가 붉어진다. 공기를 안 막으면 이음매에 얼룩과 구멍이 남는다.
// 글은 data.ts 의 WELD(M2-136~141).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, Timeline, Board, el, resultLine, levelRow, row, btn, infoInto, setHook, B_COLOR, clamp01, ensureCss, rng } from '../common';
import { WELD, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { K, bx, cy, bar, solid, many, put, stage, still, tagsTo, notes, picks, paint, viewAt } from './base';

const T = WELD.exp;
const L = WELD.labels;
/** 작업대 윗면, 쇠판 윗면, 이음매 왼쪽·오른쪽 끝, 이음매 z */
const TY = 0.3;
const PY = 0.35;
const X0 = -0.42;
const X1 = 0.34;
const SZ = 0.08;
const NB = 30;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, WELD.title, B_COLOR, 1.3, c.M.glowB);
  const g = st.g;

  // ── 고정 부품 ──
  const fixed: THREE.BufferGeometry[] = [
    // 작업대
    bx(1.3, 0.05, 0.62, K.steelDark, -0.04, TY - 0.025, SZ),
    ...[-0.62, 0.55].flatMap((x) => [-0.2, 0.36].map((z) => bx(0.05, TY - 0.05, 0.05, K.iron, x, (TY - 0.05) / 2, z))),
    // 쇠판 두 장(가운데 V 홈)
    bx(0.82, 0.05, 0.2, 0x6f767e, -0.04, TY + 0.025, SZ - 0.114),
    bx(0.82, 0.05, 0.2, 0x6f767e, -0.04, TY + 0.025, SZ + 0.114),
    bx(0.82, 0.03, 0.028, K.black, -0.04, TY + 0.015, SZ),
    // 뒤 기둥 둘 + 레일
    bx(0.05, 0.86, 0.05, K.iron, -0.6, 0.43, -0.34),
    bx(0.05, 0.86, 0.05, K.iron, 0.52, 0.43, -0.34),
    cy(0.022, 1.17, K.chrome, -0.04, 0.84, -0.34, 'x'),
    // 전원 상자(다이얼 둘)
    bx(0.3, 0.3, 0.3, K.red, -0.93, 0.15, -0.2),
    cy(0.04, 0.02, K.white, -0.99, 0.2, -0.04, 'z'),
    cy(0.04, 0.02, K.white, -0.87, 0.2, -0.04, 'z'),
    // 작업대 집게 + 전선
    bx(0.05, 0.08, 0.07, K.copper, -0.68, TY - 0.01, SZ + 0.2),
    bar([-0.82, 0.06, -0.05], [-0.76, 0.04, SZ + 0.2], 0.014, K.black),
    bar([-0.76, 0.04, SZ + 0.2], [-0.68, TY - 0.05, SZ + 0.2], 0.014, K.black),
    // 가스통(손잡이 쪽으로 호스)
    cy(0.11, 0.66, K.green, 0.86, 0.33, -0.34),
    paint(new THREE.SphereGeometry(0.11, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), K.green, 0.86, 0.66, -0.34),
    cy(0.035, 0.08, K.brass, 0.86, 0.8, -0.34),
    // 눈 표시 판 받침, 보호면 걸이
    bx(0.04, 0.62, 0.04, K.iron, 1.02, 0.31, -0.08),
    bx(0.04, 0.34, 0.04, K.iron, 0.86, 0.17, 0.46),
    bx(0.18, 0.03, 0.14, K.iron, 0.86, 0.015, 0.46)
  ];
  still(c, st, fixed);

  // ── 차광 유리 보호면(걸이 위) — 고르면 아크 쪽을 가린다 ──
  const mask = new THREE.Group();
  g.add(mask);
  solid(c, mask, [bx(0.24, 0.27, 0.035, K.steelDark), bx(0.25, 0.04, 0.09, K.steelDark, 0, 0.15, -0.025), bx(0.14, 0.07, 0.012, 0x0c3a24, 0, 0.02, 0.022), bx(0.17, 0.014, 0.014, K.yellow, 0, 0.068, 0.022)]);
  mask.position.set(0.86, 0.47, 0.47);

  // ── 손잡이 수레(전극) ──
  const head = new THREE.Group();
  g.add(head);
  // 원점 = 전극 끝(아크 자리)
  solid(c, head, [
    bx(0.12, 0.1, 0.09, K.yellow, 0, 0.84 - PY, -0.34 - SZ),
    bar([0, 0.84 - PY, -0.34 - SZ], [0, 0.34, -0.14], 0.022, K.steelDark),
    bar([0, 0.34, -0.14], [0, 0.2, -0.04], 0.034, K.black),
    bar([0, 0.2, -0.04], [0, 0.018, 0], 0.01, K.copper)
  ]);
  // 전선(전원 → 손잡이)·가스 호스(가스통 → 노즐): 수레를 따라 늘어난다
  const hoses = many(c, g, [cy(0.012, 1, K.black, 0, 0, 0, 'y', 8)], 4);
  const gasHose = many(c, g, [cy(0.012, 1, 0x2d6b45, 0, 0, 0, 'y', 8)], 2);
  const nozzle = solid(c, head, [cy(0.045, 0.07, K.brass, 0, 0.13, -0.025)]);
  nozzle.rotation.x = 0;
  // 보호 가스(옅은 덮개)
  const gas = new THREE.Mesh(
    new THREE.ConeGeometry(0.095, 0.13, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x8fd6ff, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })
  );
  gas.position.y = 0.065;
  head.add(gas);
  // 아크(빛 덩이 + 튀는 줄기) · 쇳물 웅덩이
  const arc = many(c, g, [paint(new THREE.OctahedronGeometry(1, 0), K.white)], 7, new THREE.MeshBasicMaterial({ color: 0xcfe8ff, toneMapped: false }));
  const pool = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 8), c.M.molten);
  pool.scale.set(1.2, 0.32, 0.8);
  g.add(pool);
  // 이음매에 남는 것(깨끗한 살 / 얼룩)·구멍
  const bead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 10, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.4 }), NB);
  const pores = many(c, g, [paint(new THREE.SphereGeometry(0.007, 8, 6), K.black)], NB);
  bead.frustumCulled = false;
  g.add(bead);
  const rnd = rng(7);
  const jit = Array.from({ length: NB }, () => [rnd() - 0.5, rnd() - 0.5, rnd()]);
  const CLEAN = new THREE.Color(0xe8eef5);
  const DIRTY = new THREE.Color(0x6a4a2a);
  const DIRTY2 = new THREE.Color(0x2e241a);
  const HOTC = new THREE.Color(0xff8a2a);

  // ── 눈 표시 판 ──
  /** 0 보호면 · 1 선글라스 · 2 없음 · -1 아직 */
  let gear = -1;
  let flash = false;
  const eye = new Board(
    256,
    200,
    0.3,
    0.235,
    (g2, w, h) => {
      const bad = flash;
      g2.fillStyle = bad ? '#ffd9d2' : gear === 0 ? '#d8f3de' : '#f1ede4';
      g2.fillRect(0, 0, w, h);
      // 눈
      g2.lineWidth = 9;
      g2.strokeStyle = bad ? '#c22a1a' : '#22262b';
      g2.beginPath();
      g2.moveTo(120, 100);
      g2.quadraticCurveTo(178, 46, 238, 100);
      g2.quadraticCurveTo(178, 154, 120, 100);
      g2.stroke();
      g2.fillStyle = bad ? '#c22a1a' : '#22262b';
      g2.beginPath();
      g2.arc(178, 100, 22, 0, Math.PI * 2);
      g2.fill();
      // 아크 빛
      g2.fillStyle = '#3d8fe0';
      g2.beginPath();
      for (let i = 0; i < 16; i++) {
        const r = i % 2 ? 9 : 24;
        const a = (i / 16) * Math.PI * 2;
        g2.lineTo(30 + Math.cos(a) * r, 100 + Math.sin(a) * r);
      }
      g2.fill();
      // 가리개
      if (gear === 0 || gear === 1) {
        g2.fillStyle = gear === 0 ? '#0c3a24' : 'rgba(80,80,90,0.45)';
        g2.fillRect(84, 40, 18, 120);
      }
      // 빛살
      g2.strokeStyle = '#3d8fe0';
      g2.lineWidth = 6;
      for (const dy of [-22, 0, 22]) {
        g2.beginPath();
        g2.moveTo(56, 100 + dy * 0.6);
        g2.lineTo(gear === 0 ? 82 : 116, 100 + dy);
        g2.stroke();
      }
      if (bad) {
        g2.strokeStyle = '#c22a1a';
        g2.lineWidth = 10;
        g2.strokeRect(6, 6, w - 12, h - 12);
      }
    },
    0.9
  );
  eye.mesh.position.set(1.02, 0.74, -0.06);
  g.add(eye.mesh);

  tagsTo(
    tags,
    st,
    s.yaw,
    [
      [L.rod, -0.2, 0.68, 0.05],
      [L.arc, 0.32, 0.55, 0.14],
      // 판 위에 두면 이음매 앞부분을 가린다 → 작업대 앞면 아래에 이음매와 나란히
      [L.pool, -0.2, 0.22, 0.42],
      [L.seam, 0.3, 0.22, 0.42],
      [L.shield, 0.62, 0.92, -0.3],
      [L.mask, 0.8, 0.14, 0.62]
    ],
    B_COLOR
  );

  const marker = new Marker(0.07);
  const tl = new Timeline();
  // ── 상태 ──
  let easy = true;
  let fast = 1;
  let active = false;
  let demo = false;
  /** 0 보호 · 1 없음 · -1 아직 */
  let shield = -1;
  let arcOn = false;
  let moving = false;
  /** 이음매를 따라간 정도 0~1 */
  let pos = 0;
  /** 남긴 살이 더러운지 */
  let dirty = false;
  let done = false;
  let idle = 0;
  let ui: { res: ReturnType<typeof resultLine>; gear: ReturnType<typeof picks>; shield: ReturnType<typeof picks>; arc: HTMLButtonElement; move: HTMLButtonElement; tip: HTMLElement } | null = null;

  /** 다음에 할 차례: 0 보호구 · 1 공기 막기 · 2 아크 · 3 움직이기 · 4 끝 */
  const nextStep = (): number => (gear !== 0 ? 0 : shield !== 0 ? 1 : !arcOn && !done ? 2 : done ? 4 : 3);
  const paintUi = (): void => {
    if (!ui) return;
    ui.gear.set(gear);
    ui.shield.set(shield);
    const n = nextStep();
    const blink = (b: Element, on: boolean): void => void b.classList.toggle('ms-blink', on && easy && !demo);
    blink(ui.gear.bs[0]!, n === 0);
    blink(ui.shield.bs[0]!, n === 1);
    blink(ui.arc, n === 2);
    blink(ui.move, n === 3 && !moving);
    const k = ui.res.kind();
    ui.tip.textContent = !easy || demo || n > 3 || k === 'bad' || k === 'ok' ? '' : [T.failNone, T.failAir, WELD.line, WELD.line][n]!;
  };
  const clearBead = (): void => {
    pos = 0;
    dirty = false;
    done = false;
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    gear = -1;
    shield = -1;
    arcOn = false;
    moving = false;
    flash = false;
    clearBead();
    marker.hide();
    eye.redraw();
    ui?.res.set('', '');
    paintUi();
  };
  const pickGear = (i: number): void => {
    gear = i;
    flash = false;
    if (i !== 0) {
      arcOn = false;
      moving = false;
    }
    marker.hide();
    ui?.res.set('', '');
    eye.redraw();
    paintUi();
  };
  const pickShield = (i: number): void => {
    shield = i;
    arcOn = false;
    moving = false;
    clearBead();
    marker.hide();
    ui?.res.set('', '');
    paintUi();
  };
  const arcStart = (): void => {
    if (gear !== 0) {
      flash = true;
      eye.redraw();
      ui?.res.set('bad', gear === 1 ? T.failGlasses : T.failNone);
      marker.at(g, [1.02, 0.74, -0.03]);
      paintUi();
      return;
    }
    if (shield < 0) {
      ui?.res.set('info', T.needShield);
      return;
    }
    marker.hide();
    if (done) clearBead();
    arcOn = true;
    ui?.res.set('', '');
    paintUi();
  };
  const move = (): void => {
    if (!arcOn) {
      ui?.res.set('info', T.needArc);
      return;
    }
    moving = true;
    dirty = shield === 1;
    paintUi();
  };
  const finish = (): void => {
    moving = false;
    arcOn = false;
    done = true;
    if (dirty) {
      ui?.res.set('bad', T.failAir);
      marker.at(g, [(X0 + X1) / 2, PY + 0.01, SZ]);
      marker.mesh.rotation.x = Math.PI / 2;
    } else ui?.res.set('ok', T.ok);
    paintUi();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    paintUi();
    tl.add(0.7, () => {
      gear = 0;
      eye.redraw();
      paintUi();
    });
    tl.add(0.8, () => {
      shield = 0;
      paintUi();
    });
    tl.add(0.8, () => {
      arcOn = true;
    });
    tl.add(0.8, () => {
      moving = true;
    });
  };

  const exp = new Exp({
    title: WELD.title,
    line: WELD.line,
    desc: WELD.desc,
    view: viewAt(st, 0.02, 0.45, 2.1, 0.75),
    orbit: [0.8, 4.5],
    build: (_x: ExperienceCtx, p) => {
      ensureCss();
      active = true;
      easy = true;
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        reset();
      });
      p.text(T.how);
      const gearRow = picks(p.body, T.gear, (i) => !demo && !moving && pickGear(i));
      const shieldRow = picks(p.body, T.shield, (i) => !demo && !moving && pickShield(i));
      const r = el('div', 'ms-row');
      p.body.appendChild(r);
      const arcB = btn(r, T.arc, () => !demo && arcStart(), true);
      const moveB = btn(r, T.move, () => !demo && move(), true);
      const tip = el('div', 'ms-tip');
      p.body.appendChild(tip);
      const res = resultLine(p.body);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      // 이 창의 숫자(약 3,600 ℃)는 값 표 값이라 「체험용 숫자」 꼬리표를 달지 않는다
      notes(p.body, 'simple', 'size');
      ui = { res, gear: gearRow, shield: shieldRow, arc: arcB, move: moveB, tip };
      reset();
      setHook('__msWeld', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[WELD.id], B_COLOR),
    exit: () => {
      active = false;
      reset();
      ui = null;
      easy = true;
      setHook('__msWeld', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ gear, shield, arcOn, moving, pos: Math.round(pos * 100) / 100, dirty, done, demo, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: WELD.id, title: WELD.title, pos: [s.pos[0] + st.fx * 1.3, s.pos[1] + st.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: st.top + 1.55, experience: exp, desc: WELD.desc });

  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const mat = new THREE.Matrix4();
  const one = new THREE.Vector3();
  const link = (m: THREE.InstancedMesh, i: number, a: [number, number, number], b: [number, number, number]): void => {
    va.set(...a);
    vb.set(...b);
    mid.copy(va).add(vb).multiplyScalar(0.5);
    vb.sub(va);
    const l = vb.length();
    q.setFromUnitVectors(up, vb.normalize());
    mat.compose(mid, q, one.set(1, l, 1));
    m.setMatrixAt(i, mat);
    m.instanceMatrix.needsUpdate = true;
  };
  /** 전선·호스: 전원/가스통에서 뒤 위로 올라갔다가 손잡이로 내려온다 */
  const cables = (x: number): void => {
    const hx = x;
    const pts: [number, number, number][] = [
      [-0.88, 0.3, -0.22],
      [-0.66, 0.98, -0.36],
      [hx - 0.1, 0.98, -0.3],
      [hx - 0.03, 0.72, -0.1],
      [hx, PY + 0.3, SZ - 0.12]
    ];
    for (let i = 0; i < 4; i++) link(hoses, i, pts[i]!, pts[i + 1]!);
    const gp: [number, number, number][] = [
      [0.86, 0.83, -0.34],
      [hx + 0.14, 0.94, -0.24],
      [hx + 0.03, PY + 0.15, SZ - 0.04]
    ];
    for (let i = 0; i < 2; i++) link(gasHose, i, gp[i]!, gp[i + 1]!);
  };
  let t0 = 0;
  const maskHome = new THREE.Vector3(0.86, 0.47, 0.47);
  const maskOn = new THREE.Vector3(0.7, 0.55, 0.5);
  const step = (dt: number): void => {
    t0 += dt;
    if (moving) {
      pos = clamp01(pos + dt / 3.2);
      if (pos >= 1) {
        finish();
        if (demo) demo = false;
        paintUi();
      }
    }
    const x = X0 + (X1 - X0) * pos;
    head.position.set(x, PY + (arcOn ? 0.018 : 0.08), SZ);
    cables(x);
    const gassed = shield === 0;
    nozzle.visible = gassed;
    gasHose.visible = gassed;
    gas.visible = gassed && arcOn;
    mask.position.lerp(gear === 0 ? maskOn : maskHome, Math.min(1, dt * 6));
    pool.visible = arcOn;
    pool.position.set(x, PY + 0.002, SZ);
    for (let i = 0; i < 7; i++) {
      if (!arcOn) {
        put(arc, i, 0, 0, 0, { s: 0 });
        continue;
      }
      if (i === 0) put(arc, 0, x, PY + 0.012, SZ, { s: 0.022 + 0.008 * Math.sin(t0 * 47), ry: t0 * 9 });
      else {
        const k = (t0 * 2.3 + i * 0.27) % 1;
        const a = i * 1.9 + Math.floor(t0 * 2.3 + i * 0.27) * 2.4;
        put(arc, i, x + Math.cos(a) * k * 0.11, PY + 0.02 + k * (0.12 - k * 0.1), SZ + Math.sin(a) * k * 0.09, { s: 0.008 * (1 - k) });
      }
    }
    for (let i = 0; i < NB; i++) {
      const u = (i + 0.5) / NB;
      const has = u <= pos + 0.001 && pos > 0.01;
      const j = jit[i]!;
      const bxp = X0 + (X1 - X0) * u;
      if (!has) {
        put(bead, i, 0, 0, 0, { s: 0 });
        put(pores, i, 0, 0, 0, { s: 0 });
        continue;
      }
      if (dirty) put(bead, i, bxp, PY + 0.002, SZ + j[1]! * 0.022, { sx: 1.1, sy: 0.3 + j[2]! * 0.45, sz: 0.8 + j[0]! });
      else put(bead, i, bxp, PY + 0.004, SZ, { sx: 1.15, sy: 0.8, sz: 1.35 });
      const fresh = clamp01(1 - (pos - u) * 5);
      const col = dirty ? (i % 3 ? DIRTY : DIRTY2).clone() : CLEAN.clone();
      if (arcOn) col.lerp(HOTC, fresh);
      bead.setColorAt(i, col);
      if (dirty && i % 2 === 0) put(pores, i, bxp + j[0]! * 0.02, PY + 0.012, SZ + j[1]! * 0.02, { s: 0.7 + j[2]! * 0.7 });
      else put(pores, i, 0, 0, 0, { s: 0 });
    }
    if (bead.instanceColor) bead.instanceColor.needsUpdate = true;
  };
  bead.setColorAt(0, CLEAN);
  step(0);

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      // 구경하는 동안: 보호구·보호 가스를 갖춘 채 되풀이해 보인다
      if (!active && !moving) {
        idle += dt;
        if (idle > 3) {
          idle = 0;
          gear = 0;
          shield = 0;
          clearBead();
          arcOn = true;
          moving = true;
          eye.redraw();
        }
      }
      step(dt);
    },
    dispose() {
      setHook('__msWeld', null);
    }
  };
}
