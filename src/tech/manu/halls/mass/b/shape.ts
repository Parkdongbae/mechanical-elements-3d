// mass-shape 「눌러 펴고 찍어요」 — 왼쪽 압연기(옆에서 본 꼴: 롤러 두 개의 끝면이 앞을 본다), 오른쪽 프레스(펀치·다이 단면).
// 압연: 뒤의 전동기 → 기어 상자 → 두 롤러. 윗롤러를 내려 롤 틈을 정하고 밀어 넣으면 판이 얇아진 만큼 길어진다(부피 그대로). 판은 번갈아 오가며 지난다(롤러도 반대로 돈다).
// 프레스: 틈(클리어런스)에 따라 다이 두 쪽이 움직이고, 펀치 모서리와 다이 모서리에서 금이 자란다. 알맞으면 두 금이 만나 매끈하게, 아니면 어긋나 거칠게 잘린다.
// 글은 data.ts 의 SHAPE(M2-129~135, R-09). 두께·틈·문턱 숫자는 체험용.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, Timeline, el, resultLine, levelRow, row, btn, infoInto, setHook, hangPhoto, focusFit, B_COLOR, clamp01, lerp, ensureCss } from '../common';
import { SHAPE, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { K, bx, cy, solid, many, put, stage, still, tagsTo, notes, picks, paint, viewAt } from './base';

const T = SHAPE.exp;
const L = SHAPE.labels;

/** 압연기 가운데 x, 판 아랫면 높이, 롤러 반지름 */
const MX = -0.55;
const YB = 0.42;
const R = 0.15;
/** 두께 1 mm 를 모형 몇 m 로 */
const KT = 0.004;
/** 한 번에 줄일 수 있는 양(mm, 체험용): 열간 · 냉간 */
const MAX = (hot: boolean): number => (hot ? 6 : 2);
/** 판 길이(부피 그대로) */
const len = (mm: number): number => (0.28 * 20) / mm;
/** 프레스 가운데 x, 펀치 반폭, 판 두께, 다이 윗면, 판 반폭 */
const PX = 0.72;
const PW = 0.1;
const TH = 0.08;
const DY = 0.3;
const SW = 0.3;
/** 틈: 좁게 · 알맞게 · 넓게 */
const CL = [0.004, 0.027, 0.07] as const;
/** 금의 기울기(알맞은 틈에서 두 금이 한 줄이 된다) */
const KC = CL[1] / TH;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, SHAPE.title, B_COLOR, 1.27, c.M.glowB);
  const g = st.g;

  // ── 고정 부품(한 메시) ──
  const fixed: THREE.BufferGeometry[] = [
    // 압연기 뒤틀(하우징)·기어 상자·전동기
    bx(0.06, 0.9, 0.06, K.blue, MX - 0.19, 0.45, -0.23),
    bx(0.06, 0.9, 0.06, K.blue, MX + 0.19, 0.45, -0.23),
    bx(0.46, 0.07, 0.09, K.blue, MX, 0.93, -0.23),
    bx(0.24, 0.78, 0.14, K.steelDark, MX, 0.39, -0.4),
    cy(0.11, 0.26, K.green, MX - 0.3, 0.2, -0.42, 'x'),
    cy(0.035, 0.12, K.chrome, MX - 0.16, 0.2, -0.42, 'x'),
    bx(0.22, 0.09, 0.18, K.steelDark, MX - 0.3, 0.045, -0.42),
    // 아랫롤러 축
    cy(0.035, 0.34, K.chrome, MX, YB - R, -0.17, 'z'),
    // 판 받침 굴림대 틀
    bx(0.5, 0.035, 0.03, K.steelDark, MX - 0.45, YB - 0.09, -0.14),
    bx(0.5, 0.035, 0.03, K.steelDark, MX + 0.45, YB - 0.09, -0.14),
    // 프레스: 바닥판·기둥·윗들보·유압통
    bx(0.72, 0.12, 0.4, K.steelDark, PX, 0.06, -0.02),
    bx(0.16, 1.0, 0.1, K.green, PX, 0.5, -0.27),
    bx(0.16, 0.1, 0.36, K.green, PX, 1.01, -0.14),
    cy(0.085, 0.24, K.steel, PX, 0.85, 0)
  ];
  for (const dx of [-0.66, -0.47, -0.28, 0.28, 0.47, 0.66]) {
    fixed.push(cy(0.03, 0.28, K.steel, MX + dx, YB - 0.03, 0, 'z', 10));
    fixed.push(bx(0.025, YB - 0.03, 0.025, K.steelDark, MX + dx, (YB - 0.03) / 2, -0.14));
    fixed.push(cy(0.01, 0.16, K.steelDark, MX + dx, YB - 0.03, -0.14, 'z', 8));
  }
  still(c, st, fixed);

  // ── 롤러(끝면에 방향 무늬) ──
  const rollerBits = (): THREE.BufferGeometry[] => [
    cy(R, 0.34, K.steel, 0, 0, 0, 'z', 32),
    cy(0.04, 0.03, K.steelDark, 0, 0, 0.185, 'z'),
    bx(R * 1.6, 0.018, 0.006, K.steelDark, 0, 0, 0.173),
    bx(0.018, R * 1.6, 0.006, K.steelDark, 0, 0, 0.173),
    cy(0.016, 0.008, K.yellow, R * 0.68, 0, 0.176, 'z', 10)
  ];
  const lower = solid(c, g, rollerBits());
  lower.position.set(MX, YB - R, 0);
  const upper = solid(c, g, rollerBits());
  // 윗롤러 축받이 + 누름 나사(틈을 따라 오르내림)
  const carriage = new THREE.Group();
  g.add(carriage);
  solid(c, carriage, [cy(0.035, 0.34, K.chrome, 0, 0, -0.17, 'z'), bx(0.32, 0.09, 0.05, K.yellow, 0, 0, -0.22), cy(0.022, 0.3, K.chrome, 0, 0.19, -0.23), cy(0.08, 0.025, K.red, 0, 0.35, -0.23, 'y', 16)]);

  // ── 압연 판(두 토막: 들어가는 쪽 + 나온 쪽) ──
  const plateMat = c.P.get('ms:b:plateHot', () => new THREE.MeshStandardMaterial({ color: 0xd8632e, emissive: 0xb83c0c, emissiveIntensity: c.bright ? 0.6 : 1.1, roughness: 0.5 }));
  const plate = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.3), plateMat, 2);
  plate.frustumCulled = false;
  g.add(plate);
  // 마찰 화살표(판을 끌어들이는 쪽)
  const arrowGeo = [bx(0.09, 0.012, 0.012, K.red, -0.015, 0, 0), paint(new THREE.ConeGeometry(0.022, 0.045, 10).rotateZ(-Math.PI / 2), K.red, 0.05, 0, 0)];
  const arrows = many(c, g, arrowGeo, 2);

  // ── 프레스 움직이는 것 ──
  const die = many(c, g, [bx(1, DY - 0.12, 0.3, K.iron)], 2);
  const ram = new THREE.Group();
  g.add(ram);
  solid(c, ram, [bx(PW * 2, 0.13, 0.22, K.chrome, 0, 0.065, 0), bx(0.3, 0.07, 0.26, K.yellow, 0, 0.165, 0)]);
  const piston = many(c, g, [cy(0.035, 1, K.chrome)], 1);
  // 판(잘리기 전 1덩이 / 잘린 뒤 세 조각)
  const sheetMat = c.P.get('ms:b:sheetSteel', () => new THREE.MeshStandardMaterial({ color: 0x7fb4de, metalness: 0.45, roughness: 0.35 }));
  const sheetL = new THREE.Mesh(new THREE.BufferGeometry(), sheetMat);
  const sheetS = new THREE.Mesh(new THREE.BufferGeometry(), sheetMat);
  g.add(sheetL, sheetS);
  /** 금(누르는 동안) + 잘린 가장자리 선(자른 뒤) */
  const NE = 24;
  const cracks = many(c, g, [bx(1, 0.008, 0.004, 0x7a1208)], NE);

  const profile = (pts: [number, number][][]): THREE.BufferGeometry => {
    const shapes = pts.map((p) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))));
    const geo = new THREE.ExtrudeGeometry(shapes, { depth: 0.24, bevelEnabled: false });
    geo.translate(0, 0, -0.12);
    return geo;
  };
  /** 자른 면: 위(펀치 모서리)에서 아래(다이 모서리)로 가는 x 좌표들 */
  const edge = (cl: number): [number, number][] => {
    const top: [number, number] = [PW, TH];
    const bot: [number, number] = [PW + CL[cl]!, 0];
    if (cl === 1) return [top, bot];
    const a = PW + KC * TH * 0.45;
    const b = PW + CL[cl]! - KC * TH * 0.45;
    const out: [number, number][] = [top, [a, TH * 0.55]];
    for (let k = 1; k <= 4; k++) out.push([lerp(a, b, k / 5) + (k % 2 ? 0.017 : -0.017), TH * (0.55 - 0.02 * k)]);
    out.push([b, TH * 0.45], bot);
    return out;
  };
  let sheetKey = -2;
  /** cl < 0 이면 아직 안 잘린 판 */
  const setSheet = (cl: number): void => {
    if (cl === sheetKey) return;
    sheetKey = cl;
    sheetL.geometry.dispose();
    sheetS.geometry.dispose();
    if (cl < 0) {
      sheetL.geometry = profile([
        [
          [-SW, 0],
          [SW, 0],
          [SW, TH],
          [-SW, TH]
        ]
      ]);
      sheetS.geometry = new THREE.BufferGeometry();
      sheetS.visible = false;
    } else {
      const e = edge(cl);
      const right: [number, number][] = [...e, [SW, 0], [SW, TH]];
      const left: [number, number][] = right.map(([x, y]) => [-x, y] as [number, number]).reverse();
      sheetL.geometry = profile([right, left]);
      sheetS.geometry = profile([[...e.map(([x, y]) => [-x, y] as [number, number]), ...[...e].reverse()]]);
      sheetS.visible = true;
    }
  };

  // ── 이름표 ──
  tagsTo(
    tags,
    st,
    s.yaw,
    [
      [L.rolls, MX - 0.36, 0.82, 0.2],
      [L.gap, MX + 0.34, 0.62, 0.2],
      [L.plate, MX - 0.58, 0.22, 0.22],
      // 마찰 화살표가 있는 쪽(판이 들어가는 쪽) 바로 아래
      [L.friction, MX - 0.27, 0.22, 0.22],
      [L.punch, PX - 0.34, 0.66, 0.14],
      [L.die, PX - 0.18, 0.07, 0.3],
      [L.clearance, PX + 0.24, 0.07, 0.34],
      [L.plate, PX + 0.4, 0.45, 0.14]
    ],
    B_COLOR
  );
  hangPhoto(c, s.id, st.w([0.1, 0.92, -0.6]), s.yaw, 0.5);

  const marker = new Marker(0.06);
  const tl = new Timeline();
  // ── 상태 ──
  let tab = 0;
  let easy = true;
  let fast = 1;
  let active = false;
  let demo = false;
  let cur = 20;
  let gap = 20;
  let hot = true;
  /** 판이 놓인 쪽(-1 왼쪽, +1 오른쪽) */
  let side = -1;
  let anim: { t: number; slip: boolean; to: number; msg: string } | null = null;
  let spin = 0;
  let clr = 1;
  let press: { t: number; cl: number } | null = null;
  /** 잘린 상태(-1 아직) */
  let cut = -1;
  let dieX: number = CL[1];
  let idle = 0;
  let help: HTMLElement | null = null;
  let ui: {
    x: ExperienceCtx;
    res: ReturnType<typeof resultLine>;
    roll: HTMLElement;
    press: HTMLElement;
    thick: HTMLElement;
    hint: HTMLElement;
    slider: { set(v: number): void };
    hc: ReturnType<typeof picks>;
    cl: ReturnType<typeof picks>;
    seg: { set(i: number): void };
  } | null = null;

  const paintUi = (): void => {
    if (!ui) return;
    if (help) help.style.display = tab === 0 ? '' : 'none';
    ui.roll.style.display = tab === 0 ? '' : 'none';
    ui.press.style.display = tab === 1 ? '' : 'none';
    ui.thick.textContent = fill(T.thick, { 값: cur });
    // 쉬움에서만 한 번에 줄일 수 있는 양을 보인다
    ui.hint.textContent = easy && tab === 0 ? fill(T.rollMax, { 값: MAX(hot) }) : '';
    ui.hc.set(hot ? 0 : 1);
    ui.cl.set(clr);
    ui.cl.bs[1]!.classList.toggle('good', easy);
    ui.slider.set(gap);
    ui.seg.set(tab);
  };
  const viewFor = (): { pos: [number, number, number]; target: [number, number, number] } => (tab === 0 ? viewAt(st, MX + 0.02, 0.45, 1.85, 0.45) : viewAt(st, PX, 0.34, 1.15, 0.22));
  const goView = (): void => {
    if (ui) focusFit(ui.x, viewFor(), 0.8);
  };

  const reset = (): void => {
    tl.cancel();
    demo = false;
    anim = null;
    press = null;
    cur = 20;
    gap = 20;
    hot = true;
    side = -1;
    cut = -1;
    clr = 1;
    marker.hide();
    ui?.res.set('', '');
    paintUi();
  };
  const push = (): void => {
    if (anim) return;
    marker.hide();
    if (cur <= 10) {
      ui?.res.set('ok', T.rollOk);
      return;
    }
    if (gap >= cur) {
      ui?.res.set('info', T.rollNarrow);
      return;
    }
    const red = cur - gap;
    const slip = red > MAX(hot);
    // 냉간도 미끄러진 까닭부터 말하고 냉간의 쓰임을 잇는다
    anim = { t: 0, slip, to: gap, msg: hot ? T.rollSlip : `${T.rollSlip} ${T.rollCold}` };
    ui?.res.set('', '');
  };
  const doPress = (): void => {
    if (press) return;
    marker.hide();
    cut = -1;
    press = { t: 0, cl: clr };
    ui?.res.set('', '');
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    tab = 0;
    paintUi();
    goView();
    ui?.res.set('info', T.demo);
    [16, 12, 10].forEach((v, i) =>
      tl.add(i ? 2.6 : 0.8, () => {
        gap = v;
        paintUi();
        push();
      })
    );
    tl.add(3.2, () => {
      tab = 1;
      clr = 1;
      paintUi();
      goView();
    });
    tl.add(1.2, () => doPress());
    tl.add(3.0, () => {
      demo = false;
    });
  };

  const exp = new Exp({
    title: SHAPE.title,
    line: SHAPE.line,
    desc: SHAPE.desc,
    view: viewAt(st, MX + 0.02, 0.45, 1.85, 0.45),
    orbit: [0.8, 4.5],
    build: (x, p) => {
      ensureCss();
      active = true;
      easy = true;
      tab = 0;
      const seg = p.choices(T.tabs, (i) => {
        tab = i;
        tl.cancel();
        demo = false;
        ui?.res.set('', '');
        marker.hide();
        paintUi();
        goView();
      });
      levelRow(p, T.rollEasy, T.rollNormal, (e) => {
        easy = e;
        reset();
      });
      help = p.body.lastElementChild as HTMLElement;
      const roll = el('div');
      roll.appendChild(el('p', 'ms-sec', T.rollHow));
      const hc = picks(roll, T.hotCold, (i) => {
        if (anim || demo) return;
        hot = i === 0;
        marker.hide();
        ui?.res.set('', '');
        paintUi();
      });
      p.body.appendChild(roll);
      const slider = p.slider({ label: T.gap, min: 10, max: 20, step: 1, value: 20, format: (v) => `${v} mm`, onInput: (v) => (gap = v) });
      roll.appendChild(slider.el);
      const hint = el('div', 'ms-count');
      const thick = el('div', 'ms-count');
      roll.append(hint, thick);
      notes(roll, 'exp'); // 두께·한 번에 줄일 양은 체험용(프레스 탭에는 숫자가 없다)
      btn(roll, T.push, () => !demo && push(), true);
      const pr = el('div');
      pr.appendChild(el('p', 'ms-sec', T.pressHow));
      const cl = picks(pr, T.clear, (i) => {
        if (press || demo) return;
        clr = i;
        cut = -1;
        marker.hide();
        ui?.res.set('', '');
        paintUi();
      });
      btn(pr, T.press, () => !demo && doPress(), true);
      p.body.appendChild(pr);
      const res = resultLine(p.body);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      notes(p.body, 'simple', 'size');
      ui = { x, res, roll, press: pr, thick, hint, slider, hc, cl, seg };
      reset();
      setHook('__msShape', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[SHAPE.id], B_COLOR),
    exit: () => {
      active = false;
      reset();
      ui = null;
      easy = true;
      tab = 0;
      setHook('__msShape', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ tab, cur, gap, hot, clr, cut, demo, busy: !!anim || !!press, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: SHAPE.id, title: SHAPE.title, pos: [s.pos[0] + st.fx * 1.3, s.pos[1] + st.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: st.top + 1.55, experience: exp, desc: SHAPE.desc });

  const rollSpin = (v: number, dir: number, dt: number): void => {
    spin += (v / R) * dir * dt;
  };

  const step = (dt: number): void => {
    // ── 압연 ──
    const hin = cur * KT;
    const dir = -side;
    let gapH = (anim ? anim.to : Math.min(gap, cur)) * KT;
    /** [가까운 끝, 먼 끝](나가는 방향 좌표), 두께 */
    let a: [number, number, number] = [-0.1 - len(cur), -0.1, hin];
    let b: [number, number, number] = [0, 0, hin];
    let grip = dir;
    if (anim) {
      anim.t += dt;
      if (anim.slip) {
        const q = anim.t < 0.5 ? lerp(-0.1, -0.075, anim.t / 0.5) : anim.t < 1.8 ? -0.085 + 0.01 * Math.sin(anim.t * 30) : lerp(-0.085, -0.1, clamp01((anim.t - 1.8) * 3));
        a = [q - len(cur), q, hin];
        if (anim.t > 0.45 && anim.t < 1.9) rollSpin(0.35, dir, dt);
        if (anim.t > 2.2) {
          const msg = anim.msg;
          anim = null;
          ui?.res.set('bad', msg);
          marker.at(g, [MX - dir * 0.09, YB + hin, 0.2]);
        }
      } else {
        const lin = len(cur);
        const lout = len(anim.to);
        const t = anim.t;
        const T1 = 0.35;
        const T2 = 1.55;
        const T3 = 1.95;
        if (t < T1) {
          const q = -0.1 + 0.1 * (t / T1);
          a = [q - lin, q, hin];
        } else if (t < T2) {
          const u = clamp01((t - T1) / (T2 - T1));
          a = [-lin * (1 - u), 0, hin];
          b = [0, lout * u, anim.to * KT];
          rollSpin(lout / (T2 - T1), dir, dt);
        } else {
          const q = 0.1 * clamp01((t - T2) / (T3 - T2));
          a = [0, 0, hin];
          b = [q, q + lout, anim.to * KT];
          if (t > T3) {
            cur = anim.to;
            anim = null;
            side = dir;
            if (cur <= 10) ui?.res.set('ok', T.rollOk);
            else ui?.res.set('info', fill(T.thick, { 값: cur }));
            paintUi();
          }
        }
      }
    }
    if (!anim) {
      const d2 = -side;
      grip = d2;
      // 쉬는 판: 다음에 지나갈 방향의 뒤쪽에 놓인다
      a = [-0.1 - len(cur), -0.1, cur * KT];
      b = [0, 0, 0];
      gapH = Math.min(gap, cur) * KT;
    }
    const d = anim ? dir : grip;
    const seg = (i: number, q: [number, number, number]): void => {
      const l = q[1] - q[0];
      put(plate, i, MX + d * (q[0] + l / 2), YB + q[2] / 2, 0, l > 0.002 ? { sx: l, sy: q[2], sz: 1 } : { s: 0 });
    };
    seg(0, a);
    seg(1, b);
    const want = hot ? plateMat : c.M.steel;
    if (plate.material !== want) plate.material = want;
    const uy = YB + gapH + R;
    upper.position.set(MX, upper.position.y ? lerp(upper.position.y, uy, Math.min(1, dt * 10)) : uy, 0);
    carriage.position.copy(upper.position);
    upper.rotation.z = spin;
    lower.rotation.z = -spin;
    put(arrows, 0, MX - d * 0.13, YB + Math.max(hin, 0.02) + 0.02, 0.2, { rz: d > 0 ? 0 : Math.PI });
    put(arrows, 1, MX - d * 0.13, YB - 0.022, 0.2, { rz: d > 0 ? 0 : Math.PI });

    // ── 프레스 ──
    dieX = lerp(dieX, CL[press ? press.cl : clr]!, Math.min(1, dt * 8));
    const inner = PW + dieX;
    const dw = 0.34 - inner;
    put(die, 0, PX - inner - dw / 2, 0.12 + (DY - 0.12) / 2, 0, { sx: dw, sy: 1, sz: 1 });
    put(die, 1, PX + inner + dw / 2, 0.12 + (DY - 0.12) / 2, 0, { sx: dw, sy: 1, sz: 1 });
    const UP = DY + TH + 0.11;
    let py = UP;
    let slugY = DY;
    let crackK = 0;
    let shown = cut;
    if (press) {
      press.t += dt;
      const t = press.t;
      if (t < 0.7) py = lerp(UP, DY + TH, t / 0.7);
      else if (t < 1.7) {
        const k = (t - 0.7) / 1.0;
        py = DY + TH - 0.035 * k;
        crackK = k;
      } else if (t < 2.1) {
        const k = (t - 1.7) / 0.4;
        py = DY + TH - 0.035 - 0.02 * k;
        slugY = lerp(DY - 0.03, 0.12, k * k);
        shown = press.cl;
      } else {
        const k = clamp01((t - 2.1) / 0.6);
        py = lerp(DY + TH - 0.055, UP, k);
        slugY = 0.12;
        shown = press.cl;
        if (k >= 1) {
          const cl = press.cl;
          press = null;
          cut = cl;
          if (cl === 1) ui?.res.set('ok', T.pressOk);
          else {
            ui?.res.set('bad', T.pressBad);
            marker.at(g, [PX + PW + CL[cl]! / 2, DY + TH / 2, 0.14]);
          }
        }
      }
    } else if (cut >= 0) slugY = 0.12;
    setSheet(shown);
    ram.position.set(PX, py, 0);
    const top = py + 0.2;
    put(piston, 0, PX, (top + 0.8) / 2, 0, { sx: 1, sy: Math.max(0.02, 0.8 - top), sz: 1 });
    sheetL.position.set(PX, DY, 0);
    sheetS.position.set(PX, slugY, 0);
    // 금: 위 둘(펀치 모서리에서 아래 바깥으로), 아래 둘(다이 모서리에서 위 안쪽으로)
    const clNow = press ? press.cl : 1;
    // 자른 뒤: 양옆 판과 떨어진 조각의 가장자리를 따라 선(매끈함·거칢이 보이게)
    let used = 0;
    if (shown >= 0) {
      const e = edge(shown);
      for (const [y0, sgn] of [
        [DY, 1],
        [DY, -1],
        [slugY, 1],
        [slugY, -1]
      ] as const) {
        for (let k = 0; k + 1 < e.length && used < NE; k++) {
          const [ax, ay] = e[k]!;
          const [bx1, by] = e[k + 1]!;
          const dx = sgn * (bx1 - ax);
          put(cracks, used++, PX + (sgn * (ax + bx1)) / 2, y0 + (ay + by) / 2, 0.124, { rz: Math.atan2(by - ay, dx), sx: Math.hypot(dx, by - ay), sy: 1, sz: 1 });
        }
      }
      for (let i = used; i < NE; i++) put(cracks, i, 0, 0, 0, { s: 0 });
    } else for (let i = 4; i < NE; i++) put(cracks, i, 0, 0, 0, { s: 0 });
    for (let i = 0; i < 4 && shown < 0; i++) {
      const sgn = i % 2 ? 1 : -1;
      const fromTop = i < 2;
      const reach = TH * 0.55 * crackK;
      if (!press || reach < 0.004) {
        put(cracks, i, 0, 0, 0, { s: 0 });
        continue;
      }
      const x0 = fromTop ? PW : PW + CL[clNow]!;
      const y0 = fromTop ? TH : 0;
      const x1 = x0 + (fromTop ? 1 : -1) * KC * reach;
      const y1 = y0 + (fromTop ? -1 : 1) * reach;
      const dx = sgn * (x1 - x0);
      const dy = y1 - y0;
      put(cracks, i, PX + sgn * ((x0 + x1) / 2), DY + (y0 + y1) / 2, 0.124, { rz: Math.atan2(dy, dx), sx: Math.hypot(dx, dy), sy: 1, sz: 1 });
    }
  };
  setSheet(-1);
  step(0);

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      // 구경하는 동안에도 천천히 돌려 보인다
      if (!active && !anim && !press) {
        idle += dt;
        if (idle > 2.5) {
          idle = 0;
          if (cur <= 10) {
            cur = 20;
            gap = 20;
            doPress();
          } else {
            gap = Math.max(10, cur - 5);
            push();
          }
        }
      }
      step(dt);
    },
    dispose() {
      setHook('__msShape', null);
    }
  };
}
