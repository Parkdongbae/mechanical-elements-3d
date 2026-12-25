// mass-korea-steel 「우리나라의 제철소」 — 고로(제선) → 전로(제강) → 압연 롤러 한 줄 흐름과 포항 연표.
// 공장 카드를 이은 차례대로 세 자리에 공장이 서고, 「흘려 보내기」를 누르면 철광석·석탄 → 쇳물(국자 수레) → 강철(덩어리) → 판이 끊김 없이 이어진다.
// 차례가 틀리면 틀린 자리 앞에서 흐름이 멈춘다. 연표에서는 준공한 차례대로 공장이 나타난다(압연 → 고로·전로).
// 그리기 호출: 고정 부품은 정적 묶음, 움직이는 것은 상자 묶음·원기둥 묶음·공장 한 덩이·전로·이름표. 글은 data.ts 의 KOREA(M2-098, M2-182 ~ M2-190).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Timeline, Marker, el, resultLine, levelRow, row, btn, infoInto, setHook, tagSheet, addStatic, D_COLOR, clamp01, lerp, ensureCss } from '../common';
import { KOREA, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { K, bx, cy, bar, paint, solid, merge, many, put, stage, notes, picks, viewAt } from '../b/base';
import { converterProfile } from '../a/base';
import { noteEl } from '../../../../shared/note';

const T = KOREA.exp;
const L = KOREA.labels;
/** 공장 세 자리 x, 흐름이 지나는 줄 z */
const SX = [-0.56, 0.1, 0.76];
const Z = 0.1;
const CARD_EASY = [0, 1, 2];
const CARD_HARD = [2, 0, 1];
const EV_SHUF = [3, 0, 5, 2, 4, 1];
const DONE = 12.4;

/** 공장 고정 부품(자리 x 에 세움). 0 제선(고로) · 1 제강(전로 받침·기중기) · 2 압연 */
function plantGeo(kind: number, x: number): THREE.BufferGeometry[] {
  const cone = (rt: number, rb: number, h: number, color: number, y: number): THREE.BufferGeometry => paint(new THREE.CylinderGeometry(rt, rb, h, 16), color, x, y, -0.14);
  if (kind === 0) {
    return [
      bx(0.3, 0.05, 0.24, K.steelDark, x, 0.025, -0.14),
      cone(0.13, 0.11, 0.2, 0x8a4a32, 0.15),
      cone(0.085, 0.13, 0.24, 0x9a5a40, 0.37),
      cone(0.055, 0.085, 0.12, K.steel, 0.55),
      cy(0.14, 0.025, K.steelDark, x, 0.25, -0.14),
      cy(0.092, 0.02, K.steelDark, x, 0.49, -0.14),
      // 원료를 올리는 비탈
      bar([x - 0.3, 0.02, -0.17], [x - 0.02, 0.63, -0.17], 0.018, K.iron),
      bar([x - 0.14, 0.02, -0.17], [x - 0.14, 0.37, -0.17], 0.012, K.iron),
      // 쇳물이 나오는 홈
      bx(0.05, 0.025, 0.18, K.steelDark, x, 0.19, -0.01)
    ];
  }
  if (kind === 1) {
    return [
      ...[Z - 0.13, Z + 0.13].flatMap((z) => [bx(0.026, 0.3, 0.025, K.blue, x, 0.15, z), bx(0.12,0.025, 0.04, K.blue, x, 0.0125, z), cy(0.022, 0.035, K.chrome, x, 0.3, z, 'z')]),
      // 국자를 드는 기중기
      bx(0.03, 0.68, 0.03, K.yellow, x - 0.28, 0.34, -0.1),
      bx(0.03, 0.68, 0.03, K.yellow, x + 0.04, 0.34, -0.1),
      bx(0.36, 0.035, 0.03, K.yellow, x - 0.12, 0.69, -0.1),
      bx(0.03, 0.025, 0.22, K.yellow, x - 0.17, 0.69, 0)
    ];
  }
  return [
    ...[Z - 0.11, Z + 0.11].flatMap((z) => [bx(0.018, 0.25, 0.025, K.green, x - 0.075, 0.125, z), bx(0.018, 0.25, 0.025, K.green, x + 0.075, 0.125, z), bx(0.17, 0.05, 0.035, K.green, x, 0.265, z)]),
    bx(0.04, 0.03, 0.24, K.green, x, 0.265, Z),
    cy(0.05, 0.1, K.iron, x, 0.135, -0.1, 'z'),
    bx(0.09, 0.09, 0.09, K.iron, x, 0.045, -0.1)
  ];
}
const PLANT_NAME = [L.furnace, L.converter, L.mill];
const PLANT_TAG_Y = [0.71, 0.78, 0.38];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, KOREA.title, D_COLOR, 1.14, c.M.glowD);
  tags.add(KOREA.part, st.w([0, 1.01, -0.5]), { yaw: s.yaw, color: D_COLOR });
  tags.add(L.ore, st.w([-1.02, 0.27, -0.1]), { yaw: s.yaw, color: D_COLOR });
  const g = st.g;

  // ── 고정 부품(정적 묶음: 원료 더미·국자 수레 길·롤러 받침·연표 줄) ──
  const sg = new THREE.Group();
  sg.position.copy(g.position);
  sg.rotation.y = g.rotation.y;
  c.statics.add(sg);
  const fixed = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): void => {
    const m = addStatic(c, geo, mat, x, y, z);
    sg.add(m);
  };
  for (let i = 0; i < 14; i++) {
    const k = i % 2;
    const lay = i < 9 ? 0 : 1;
    fixed(new THREE.DodecahedronGeometry(0.038), k ? c.M.coal : c.M.ore, -1.12 + (i % 3) * 0.065 + lay * 0.02, 0.032 + lay * 0.05, -0.08 + Math.floor((i % 9) / 3) * 0.07 + lay * 0.02);
  }
  for (const z of [Z - 0.05, Z + 0.05]) fixed(new THREE.BoxGeometry(0.82, 0.016, 0.016), c.M.steel, -0.42, 0.008, z);
  for (let i = 0; i < 17; i++) fixed(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 10).rotateX(Math.PI / 2), c.M.steel, 0.17 + i * 0.066, 0.05, Z);
  for (const z of [Z - 0.09, Z + 0.09]) fixed(new THREE.BoxGeometry(1.1, 0.06, 0.014), c.M.frame, 0.7, 0.03, z);
  fixed(new THREE.BoxGeometry(1.9, 0.016, 0.05), c.M.frame, 0, 0.008, 0.56);

  // ── 움직이는 것 ──
  const lit = c.P.get('ms:d:inst', () => new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.5 }));
  const unlit = c.P.get('ms:d:unlit', () => new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  const cyls = many(c, g, [new THREE.CylinderGeometry(1, 1, 1, 18)], 8, lit);
  const bits = many(c, g, [new THREE.BoxGeometry(1, 1, 1)], 48, unlit);
  const plants = solid(c, g, plantGeo(0, SX[0]!));
  const vessel = (() => {
    const lathe = new THREE.LatheGeometry(converterProfile(0.092, 0.2, 0.018), 20);
    const m = solid(c, g, [paint(lathe, 0x565c62, 0, -0.1, 0), cy(0.1, 0.028, K.yellow, 0, -0.01, 0, 'y', 20), cy(0.018, 0.25, K.chrome, 0, 0, 0, 'z', 10)]);
    return m;
  })();
  let plantTags: THREE.Mesh | null = null;
  const tokenTags = [L.ore, L.melt, L.steel, T.stuff[3]!].map((text) => {
    const m = tagSheet([{ text, pos: [0, 0, 0], color: 0xff8a2a }], 0.052);
    m.visible = false;
    g.add(m);
    return m;
  });
  const marker = new Marker(0.11);
  const tl = new Timeline();

  // ── 상태 ──
  let tab = 0;
  let easy = true;
  let active = false;
  let demo = false;
  let fast = 1;
  let order: number[] = [];
  let events: number[] = [];
  let timeWrong = -1;
  let t = 0;
  let running = false;
  let stop = DONE;
  let clock = 0;
  let spin = 0;
  let idle = 0;
  let shownKey = '';
  let ui: { res: ReturnType<typeof resultLine>; host: HTMLElement } | null = null;

  /** 지금 모형에 선 공장 [종류, 자리] */
  const standing = (): [number, number][] => {
    if (tab === 0) return order.map((k, i) => [k, i]);
    const out: [number, number][] = [];
    if (events.includes(3)) out.push([0, 0], [1, 1]);
    if (events.includes(2)) out.push([2, 2]);
    return out;
  };
  const relayout = (): void => {
    const list = standing();
    const key = JSON.stringify(list);
    if (key === shownKey) return;
    shownKey = key;
    plants.visible = list.length > 0;
    if (list.length) {
      plants.geometry.dispose();
      plants.geometry = merge(list.flatMap(([k, i]) => plantGeo(k, SX[i]!)));
    }
    if (plantTags) {
      const m = plantTags.material as THREE.MeshBasicMaterial;
      m.map?.dispose();
      m.dispose();
      plantTags.geometry.dispose();
      plantTags.removeFromParent();
      plantTags = null;
    }
    if (list.length) {
      plantTags = tagSheet(
        list.map(([k, i]) => ({ text: PLANT_NAME[k]!, pos: [SX[i]!, PLANT_TAG_Y[k]!, k === 2 ? Z + 0.14 : -0.06] as [number, number, number], color: D_COLOR })),
        0.052
      );
      g.add(plantTags);
    }
  };

  // ── 조작 ──
  const clearRun = (): void => {
    running = false;
    t = 0;
    marker.hide();
  };
  const render = (): void => {
    if (!ui) return;
    const h = ui.host;
    h.innerHTML = '';
    if (tab === 0) {
      h.appendChild(el('p', 'mk-exp-note', T.how));
      const slots = el('div', 'ms-slots');
      slots.style.gridTemplateColumns = 'repeat(3,1fr)';
      for (let i = 0; i < 3; i++) {
        const k = order[i];
        const b = el('button', easy && i === order.length ? 'ms-blink' : '');
        b.type = 'button';
        b.append(el('small', '', `${T.stuff[i]} →`), el('b', '', k === undefined ? '？' : T.plants[k]!), el('small', '', `→ ${T.stuff[i + 1]}`));
        b.addEventListener('click', () => {
          if (demo || k === undefined) return;
          order.splice(i);
          clearRun();
          ui?.res.set('', '');
          render();
        });
        slots.appendChild(b);
      }
      h.appendChild(slots);
      const seq = easy ? CARD_EASY : CARD_HARD;
      const p = picks(
        h,
        seq.map((k) => T.plants[k]!),
        (i) => !demo && place(seq[i]!)
      );
      seq.forEach((k, i) => (p.bs[i]!.disabled = order.includes(k)));
      seq.forEach((k, i) => (p.bs[i]!.style.opacity = order.includes(k) ? '0.4' : ''));
      const r = el('div', 'ms-row');
      btn(r, T.flow, () => !demo && flow(), true);
      h.appendChild(r);
      // 강철이 굳는 과정을 줄인 그림이라 흐름 단추 바로 아래에 밝힌다
      const cut = el('p', 'mk-exp-note', `${T.skip} `);
      cut.append(noteEl('simple'));
      h.appendChild(cut);
    } else {
      h.appendChild(el('p', 'mk-exp-note', T.timeHow));
      const done = el('div', 'ms-cards');
      for (let i = 0; i < 6; i++) {
        const b = el('button', easy && i === events.length ? 'ms-blink' : '', i < events.length ? `${i + 1}. ${T.events[events[i]!]}` : `${i + 1}. ？`);
        b.type = 'button';
        b.style.flexBasis = '100%';
        b.style.minHeight = '0';
        b.style.cursor = 'default';
        done.appendChild(b);
      }
      h.appendChild(done);
      const left = el('div', 'ms-cards');
      for (const i of EV_SHUF) {
        if (events.includes(i)) continue;
        const b = el('button', timeWrong === i ? 'sel' : '', T.events[i]!);
        b.type = 'button';
        b.style.flexBasis = '45%';
        b.addEventListener('click', () => !demo && pickEvent(i));
        left.appendChild(b);
      }
      h.appendChild(left);
    }
  };
  const place = (k: number): void => {
    if (order.includes(k) || order.length >= 3) return;
    clearRun();
    order.push(k);
    ui?.res.set('', '');
    render();
  };
  const flow = (): void => {
    if (order.length < 3) {
      ui?.res.set('info', T.how);
      return;
    }
    clearRun();
    stop = order[0] !== 0 ? 1.0 : order[1] !== 1 ? 4.4 : DONE;
    running = true;
    ui?.res.set(demo ? 'info' : '', demo ? T.demo : '');
  };
  const finish = (): void => {
    running = false;
    demo = false;
    if (stop < DONE) {
      const i = order[0] !== 0 ? 0 : 1;
      marker.at(g, [SX[i]!, 0.2, Z + 0.14]);
      ui?.res.set('bad', T.bad);
    } else ui?.res.set('ok', T.ok);
  };
  const pickEvent = (i: number): void => {
    if (events.includes(i)) return;
    if (i === events.length) {
      events.push(i);
      timeWrong = -1;
      if (events.length === 6) {
        demo = false;
        ui?.res.set('ok', T.timeOk);
      } else ui?.res.set(demo ? 'info' : '', demo ? T.demo : '');
    } else {
      timeWrong = i;
      ui?.res.set('bad', T.timeBad[i]!);
    }
    render();
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    order = [];
    events = [];
    timeWrong = -1;
    clearRun();
    ui?.res.set('', '');
    render();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    if (tab === 0) {
      [0, 1, 2].forEach((k) => tl.add(0.8, () => place(k)));
      tl.add(0.8, flow);
    } else for (let i = 0; i < 6; i++) tl.add(1.1, () => pickEvent(i));
  };
  const setTab = (i: number): void => {
    tab = i;
    reset();
  };

  // ── 움직임 그리기 ──
  const col = new THREE.Color();
  let nb = 0;
  const bit = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, rz = 0): void => {
    put(bits, nb, x, y, z, { sx, sy, sz, rz });
    bits.setColorAt(nb++, col.set(color));
  };
  let nc = 0;
  const cyl = (x: number, y: number, z: number, r: number, len: number, color: number, o: { rx?: number; rz?: number } = {}): void => {
    put(cyls, nc, x, y, z, { sx: r, sy: len, sz: r, ...o });
    cyls.setColorAt(nc++, col.set(color));
  };
  /** 두 점 사이 물줄기 */
  const stream = (x0: number, y0: number, x1: number, y1: number, color: number): void => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    bit((x0 + x1) / 2, (y0 + y1) / 2, Z, 0.022 + 0.004 * Math.sin(clock * 30), Math.hypot(dx, dy), 0.022, color, -Math.atan2(dx, dy));
  };
  const seg = (a: number, b: number): number => clamp01((t - a) / (b - a));
  const MELT = 0xff8a1e;
  const HOT = 0xff5a28;

  const draw = (dt: number): void => {
    relayout();
    nb = 0;
    nc = 0;
    const list = standing();
    const slotOf = (k: number): number => list.find((p) => p[0] === k)?.[1] ?? -1;
    const cs = slotOf(1);
    const ms = slotOf(2);
    const flowing = tab === 0 && (running || t > 0);
    const done = running ? false : t >= DONE;

    // 빈자리 바닥 표시 / 연표에서 켜진 공장
    for (let i = 0; i < 3; i++) {
      const has = list.some((p) => p[1] === i);
      if (has && !(tab === 1 && events.includes(4))) continue;
      const blink = tab === 0 && easy && active && i === order.length && Math.sin(clock * 6) > 0;
      bit(SX[i]!, 0.004, -0.14, 0.32, 0.008, 0.2, has ? 0x58d890 : blink ? 0xffc850 : tab === 1 && events.includes(1) ? 0x8a7448 : 0x46504c);
    }
    // 연표 등
    if (tab === 1) for (let i = 0; i < 6; i++) bit(-0.75 + i * 0.3, 0.035, 0.56, 0.055, 0.04, 0.055, events.includes(i) ? 0xffb030 : 0x6a6e72);

    // ① 원료가 비탈을 타고 고로 위로
    let token = -1;
    let tx = 0;
    let ty = 0;
    if (flowing && t < 2.2) {
      const foot: [number, number] = [SX[0]! - 0.3, 0.05];
      for (let i = 0; i < 4; i++) {
        const k = clamp01(t / 1.5 - i * 0.14);
        if (k <= 0 || (k >= 1 && stop >= DONE)) continue;
        const a = clamp01(k / 0.4);
        const b = clamp01((k - 0.4) / 0.6);
        // 첫 자리가 고로가 아니면 비탈이 없으니 바닥에서 그 공장 앞까지만 간다
        const up = order[0] === 0 && b > 0;
        const x = up ? lerp(foot[0], SX[0]! - 0.02, b) : order[0] === 0 ? lerp(-1.0, foot[0], a) : lerp(-1.0, SX[0]! - 0.14 - i * 0.055, k);
        const y = up ? lerp(foot[1], 0.65, b) : 0.023;
        bit(x, y, up ? -0.17 : order[0] === 0 ? lerp(0, -0.17, a) : 0.22, 0.045, 0.045, 0.045, i % 2 ? 0x3a3a40 : 0xb0573a);
        if (i === 0) {
          token = 0;
          tx = x;
          ty = y + 0.13;
        }
      }
    }
    // ② 국자 수레: 고로에서 쇳물을 받아 전로로
    // 첫 자리에 다른 공장이 서면 수레는 그 앞(왼쪽)에 비켜 선다
    const home = list.some(([k, i]) => i === 0 && k !== 0) ? -0.79 : SX[0]!;
    const by = SX[1]! - 0.17;
    let lx = home;
    let ly = 0.095;
    let tip = 0;
    let fill = 0;
    if (flowing) {
      fill = seg(2.2, 3.2) - seg(5.0, 6.2);
      lx = lerp(home, by, seg(3.2, 4.4));
      ly = lerp(0.095, 0.48, seg(4.4, 5.0) - seg(6.2, 6.8));
      tip = seg(4.9, 5.2) - seg(6.0, 6.3);
      if (t > 6.8) lx = lerp(by, home, seg(6.8, 8.4));
    }
    cyl(lx, ly, Z, 0.058, 0.085, 0x50555b, { rz: -tip * 1.0 });
    if (ly < 0.12) {
      bit(lx, 0.045, Z, 0.14, 0.018, 0.12, 0x2b2e31);
      for (const dx of [-0.05, 0.05]) for (const dz of [-0.05, 0.05]) cyl(lx + dx, 0.033, Z + dz, 0.018, 0.012, 0x1d1f21, { rx: Math.PI / 2 });
    } else {
      cyl(lx, (ly + 0.69) / 2, Z - 0.085, 0.005, 0.69 - ly, 0xb0b4b8);
      bit(lx, ly, Z - 0.072, 0.02, 0.02, 0.03, 0x2b2e31);
    }
    if (fill > 0.02) bit(lx + tip * 0.035, ly + 0.043 - tip * 0.012, Z, 0.075 * fill, 0.012, 0.075 * fill, MELT, -tip * 1.0);
    if (flowing && t > 2.2 && t < 3.2) {
      stream(home, 0.19, home, 0.14, MELT);
    }
    if (flowing && t >= 2.3 && t < 5.0) {
      token = 1;
      tx = lx;
      ty = ly + 0.13;
    }
    // 전로
    let tilt = 0;
    if (flowing) tilt = 0.7 * (seg(4.5, 5.0) - seg(6.2, 6.7)) - 1.9 * (seg(7.8, 8.4) - seg(9.3, 10.0));
    vessel.visible = cs >= 0;
    const vx = cs >= 0 ? SX[cs]! : 0;
    vessel.position.set(vx, 0.3, Z);
    vessel.rotation.z = tilt;
    if (flowing && t > 5.05 && t < 6.1) {
      stream(lx + 0.06, ly + 0.02, vx - 0.06, 0.37, MELT);
      token = 1;
      tx = vx - 0.12;
      ty = 0.6;
    }
    // 공기 불기: 입구 불꽃
    if (cs === 1 && flowing && t > 6.6 && t < 7.8) {
      const h = 0.09 + 0.03 * Math.sin(clock * 22);
      bit(vx, 0.4 + h / 2, Z, 0.05, h, 0.05, 0xffc23a);
      bit(vx + 0.012 * Math.sin(clock * 13), 0.4 + h, Z, 0.026, 0.05, 0.026, 0xfff1c4);
      token = 1;
      tx = vx;
      ty = 0.62;
    }
    // ③ 강철을 따라 덩어리로 → 롤러 탁자
    const sx0 = SX[1]! + 0.19;
    const mx = SX[2]!;
    if (flowing && t > 8.3 && t < 9.3) stream(vx + 0.095, 0.27, sx0, 0.11, 0xffd070);
    if (flowing && t > 8.3) {
      const grow = seg(8.3, 9.3);
      const x = lerp(sx0, mx - 0.07, seg(9.3, 10.4));
      const roll = seg(10.4, 12.2);
      const len = 0.13 * grow * (1 - roll);
      // 롤러에 들어가기 전 덩어리(들어간 만큼 짧아진다)
      if (len > 0.004) bit(roll > 0 ? mx - len / 2 : x, 0.068 + 0.028 * grow, Z, roll > 0 ? len : 0.13 * grow, 0.056 * grow, 0.1, HOT);
      // 롤러를 지나 길고 얇아진 판
      if (roll > 0) bit(mx + (0.47 * roll) / 2, 0.0755, Z, 0.47 * roll, 0.015, 0.11, done ? 0xb9bec4 : 0xff8450);
      if (t < 10.4) {
        token = 2;
        tx = x;
        ty = 0.27;
      } else {
        token = 3;
        tx = mx + 0.25;
        ty = 0.2;
      }
    }
    // 압연 롤러(덩어리를 끌어들이는 쪽으로 돈다)
    if (ms >= 0) {
      const x = SX[ms]!;
      const turning = ms === 2 && running && t > 10.3 && t < 12.2;
      if (turning) spin += dt * 5;
      cyl(x, 0.033, Z, 0.035, 0.19, 0x9aa1a8, { rx: Math.PI / 2 });
      cyl(x, 0.128, Z, 0.045, 0.19, 0xb4bac0, { rx: Math.PI / 2 });
      bit(x, 0.128, Z + 0.097, 0.07, 0.01, 0.004, 0xffd43a, spin);
      bit(x, 0.033, Z + 0.097, 0.055, 0.01, 0.004, 0xffd43a, -spin);
    }
    tokenTags.forEach((m, i) => {
      m.visible = i === token && i > 0;
      if (i === token) m.position.set(tx, ty, Z + 0.1);
    });
    bits.count = nb;
    cyls.count = nc;
    if (bits.instanceColor) bits.instanceColor.needsUpdate = true;
    if (cyls.instanceColor) cyls.instanceColor.needsUpdate = true;
  };

  const exp = new Exp({
    title: KOREA.title,
    line: KOREA.line,
    desc: KOREA.desc,
    view: viewAt(st, 0, 0.3, 2.35, 1.0),
    orbit: [0.9, 4.5],
    build: (_x: ExperienceCtx, p) => {
      ensureCss();
      active = true;
      easy = true;
      tab = 0;
      p.choices(T.tabs, setTab);
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        reset();
      });
      const host = el('div');
      p.body.appendChild(host);
      const res = resultLine(p.body);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      notes(p.body, 'size');
      ui = { res, host };
      reset();
      setHook('__msKorea', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[KOREA.id], D_COLOR),
    exit: () => {
      active = false;
      tab = 0;
      reset();
      ui = null;
      easy = true;
      order = [0, 1, 2];
      idle = 0;
      setHook('__msKorea', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ tab, easy, demo, order: [...order], events: [...events], running, t: Math.round(t * 10) / 10, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: KOREA.id, title: KOREA.title, pos: [s.pos[0] + st.fx * 1.3, s.pos[1] + st.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: st.top + 1.45, experience: exp, desc: KOREA.desc });

  order = [0, 1, 2];
  draw(0);

  return {
    update(dt0, now) {
      const dt = dt0 * fast;
      clock += dt0;
      tl.update(dt);
      marker.update(now);
      if (running) {
        t = Math.min(stop, t + dt);
        if (t >= stop) finish();
      }
      if (!active && !running) {
        idle += dt;
        if (idle > 2.5) {
          idle = 0;
          order = [0, 1, 2];
          stop = DONE;
          t = 0;
          running = true;
        }
      }
      draw(dt);
    },
    dispose() {
      setHook('__msKorea', null);
    }
  };
}
