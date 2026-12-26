// smart-building 「스마트 빌딩」 — 앞이 열린 두 층 건물의 여섯 설비(냉난방 · 조명 · 전기 · 화재 감시 · 보안 · 통신망)를 한곳으로 잇고(FV-026), 때마다 센서가 잰 것을 보고 움직일 장치를 고른다(FV-027).
// 통신망이 꺼지면 다른 설비를 켜도 소식이 모이지 않는다. 때 셋: 해가 깊이 드는 낮(차양) · 바깥이 시원한 낮(창) · 해가 진 저녁(조명). 냉방은 틀렸다고 하지 않고 「그것도 알맞을 수 있다」 로 되묻는다.
// 그리기 호출: 방 벽 2 · 햇살 1 · 해 1 · 차양 1 · 창 1 · 소식 점 1 · 바람 점 1 · 등 2 · 전등 1 · 그림판 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, ease, el } from '../common';
import { EXP, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, type Seg, FlowDots, Lab, LampSet, addRow, backBoard, boardBg, boardBox, boardText, chainRow, pBall, pBox, pCyl, pRod, pickSeg, stage, toggles } from '../kit';
import { personG } from '../models';

const D = EXP.building;
const T = STATIONS['smart-building'];
const L = T.labels;
/** 건물: 왼쪽 벽 · 오른쪽 벽 · 뒤 · 앞 */
const XL = -0.95;
const XR = 0.3;
const ZB = -0.5;
const ZF = 0.12;
const F2 = 0.5;
const TOP = 1.0;
const HUB: Pt = [0.82, 0.2, 0.26];
/** 여섯 설비의 자리(소식이 나오는 곳) */
const AT: Pt[] = [
  [0.12, 0.9, -0.36],
  [-0.4, 0.94, -0.1],
  [0.2, 0.24, -0.42],
  [-0.2, 0.46, -0.1],
  [-0.82, 0.4, 0.02],
  [-0.45, 0.16, -0.36]
];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  const w = XR - XL;
  const cx = (XL + XR) / 2;
  const dz = ZF - ZB;
  const cz = (ZF + ZB) / 2;
  const W1 = 0xf1ede4;
  const g: THREE.BufferGeometry[] = [
    // 바닥판 셋(층과 지붕)
    pBox(0xc9d3d6, w + 0.04, 0.03, dz, cx, 0.015, cz),
    pBox(0xc9d3d6, w + 0.04, 0.03, dz, cx, F2, cz),
    pBox(0x4a78b8, w + 0.08, 0.035, dz + 0.04, cx, TOP + 0.0175, cz),
    // 오른쪽 벽
    pBox(W1, 0.03, TOP, dz, XR + 0.005, TOP / 2, cz),
    // 왼쪽 벽: 아래층은 막힘, 위층은 창 자리만 뚫림
    pBox(W1, 0.03, F2, dz, XL - 0.005, F2 / 2, cz),
    pBox(W1, 0.03, 0.1, dz, XL - 0.005, F2 + 0.05, cz),
    pBox(W1, 0.03, 0.12, dz, XL - 0.005, TOP - 0.06, cz),
    pBox(W1, 0.03, TOP - F2, 0.08, XL - 0.005, (F2 + TOP) / 2, ZB + 0.04),
    pBox(W1, 0.03, TOP - F2, 0.08, XL - 0.005, (F2 + TOP) / 2, ZF - 0.04),
    // 냉난방기
    pBox(0xf8fbfb, 0.28, 0.09, 0.1, 0.12, 0.88, ZB + 0.07),
    pBox(0x9fb0b7, 0.22, 0.012, 0.012, 0.12, 0.85, ZB + 0.124),
    // 전등 갓(위층 · 아래층)
    pRod(0x59666c, [-0.4, 0.985, -0.18], [-0.4, 0.93, -0.18], 0.006),
    pCyl(0x59666c, 0.03, 0.035, 'y', -0.4, 0.92, -0.18, 18, 0.09),
    // 전기 함
    pBox(0x8f9ba1, 0.14, 0.2, 0.05, 0.2, 0.22, ZB + 0.04),
    pBox(0xf0b81e, 0.05, 0.06, 0.006, 0.2, 0.24, ZB + 0.068),
    // 화재 감시기(천장)
    pCyl(0xf8fbfb, 0.05, 0.03, 'y', -0.2, 0.47, -0.16, 20),
    // 보안 카메라
    pBox(0xf8fbfb, 0.05, 0.045, 0.11, -0.85, 0.42, 0.02),
    pCyl(0x22303a, 0.018, 0.02, 'z', -0.85, 0.42, 0.083, 14),
    pRod(0x59666c, [-0.93, 0.44, -0.01], [-0.85, 0.43, -0.01], 0.008),
    // 통신망 상자 + 더듬이
    pBox(0x8b5cd6, 0.2, 0.05, 0.12, -0.45, 0.15, ZB + 0.12),
    pBox(0xb98a5a, 0.34, 0.09, 0.2, -0.45, 0.075, ZB + 0.12),
    pRod(0x22303a, [-0.52, 0.17, ZB + 0.09], [-0.54, 0.3, ZB + 0.09], 0.005),
    pRod(0x22303a, [-0.38, 0.17, ZB + 0.09], [-0.36, 0.3, ZB + 0.09], 0.005),
    // 위층 책상
    pBox(0xb98a5a, 0.36, 0.02, 0.2, -0.36, 0.68, -0.28),
    pBox(0x9a7046, 0.02, 0.16, 0.18, -0.52, 0.595, -0.28),
    pBox(0x9a7046, 0.02, 0.16, 0.18, -0.2, 0.595, -0.28),
    pBox(0x2b3a48, 0.15, 0.1, 0.012, -0.36, 0.75, -0.32),
    // 한데 모으는 곳
    pBox(0x2f3f47, 0.42, 0.1, 0.24, HUB[0], 0.05, HUB[2]),
    pBox(0x2a9aa8, 0.42, 0.16, 0.16, HUB[0], 0.18, HUB[2] - 0.03),
    pBox(0x123038, 0.36, 0.1, 0.006, HUB[0], 0.185, HUB[2] + 0.053),
    ...personG(0.3, 0xe07b2e, 0.02, F2 + 0.015, -0.12),
    ...personG(0.3, 0x3fb06a, -0.08, 0.03, -0.12)
  ];
  // 설비에서 한데 모으는 곳까지 전선(오른쪽 벽 바깥을 따라 내려온다)
  const legs: Pt[][] = AT.map((p, i): Pt[] => {
    const up = i < 2;
    const y = up ? 0.965 - i * 0.012 : 0.485 - (i - 2) * 0.012;
    const z = -0.4 + i * 0.012;
    return [p, [p[0], y, z], [XR + 0.035, y, z], [XR + 0.035, 0.02, z], [HUB[0] - 0.1 + i * 0.04, 0.02, z], [HUB[0] - 0.1 + i * 0.04, 0.02, HUB[2] - 0.12]];
  });
  for (const l of legs) for (let k = 1; k < l.length; k++) g.push(pRod(0x74848b, l[k - 1]!, l[k]!, 0.005));
  st.put(g, M.paint);
  const flow = new FlowDots(legs, 6, 0.013, M.signal, st.g, 0.6);
  // 방 벽(더우면 붉은빛, 어두우면 어둡게)
  const back = (y0: number, y1: number): THREE.MeshBasicMaterial => {
    const m = new THREE.MeshBasicMaterial({ color: 0xf6f0e0, toneMapped: false });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, y1 - y0), m);
    p.position.set(cx, (y0 + y1) / 2, ZB + 0.005);
    st.g.add(p);
    return m;
  };
  const wall2 = back(F2 + 0.015, TOP);
  const wall1 = back(0.03, F2 - 0.015);
  const lamps = new LampSet(AT.map(([x, y, z]): Pt => [x + (x > 0 && y > 0.5 ? 0.11 : 0.03), y, z + 0.06]), new THREE.SphereGeometry(0.016, 12, 8), st.g);
  const hubL = new LampSet([0, 1, 2, 3, 4, 5].map((i): Pt => [HUB[0] - 0.14 + i * 0.056, 0.185, HUB[2] + 0.06]), new THREE.SphereGeometry(0.016, 12, 8), st.g);
  const bulb = new LampSet([[-0.4, 0.9, -0.18]], new THREE.SphereGeometry(0.035, 16, 10), st.g, 0x6a7276, 0xfff0a8);
  // 해와 햇살(바깥 부분 · 방 안 부분)
  const sun = st.mesh([pBall(0xffc93a, 0.09)], M.glowing, -1.2, 1.32, -0.2);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd65a, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const strip = (a: Pt, b: Pt, h0: number, h1: number): THREE.BufferGeometry => {
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute([a[0], a[1] + h0, a[2], a[0], a[1] - h0, a[2], b[0], b[1] + h1, b[2], b[0], b[1] - h1, b[2]], 3));
    q.setIndex([0, 1, 2, 2, 1, 3]);
    return q;
  };
  const beamOut = new THREE.Mesh(strip([-1.17, 1.27, -0.16], [XL, 0.79, -0.16], 0.03, 0.1), beamMat);
  const beamIn = new THREE.Mesh(strip([XL, 0.79, -0.16], [-0.62, 0.62, -0.16], 0.1, 0.1), beamMat);
  /** 차양에 막힌 햇살 */
  const beamCut = new THREE.Mesh(strip([-1.17, 1.27, -0.16], [-1.04, 0.97, -0.16], 0.03, 0.075), beamMat);
  st.g.add(beamOut, beamIn, beamCut);
  // 차양(창 위 통에 말려 있다가 바깥 아래로 펴져 나온다) · 창(위쪽이 붙은 여닫이)
  st.put([pCyl(0xf8fbfb, 0.026, dz - 0.1, 'z', XL - 0.03, 0.915, cz, 18)], M.paint);
  const shade = st.mesh([pBox(0xe2574a, 0.3, 0.012, dz - 0.14, -0.15, 0, 0), pBox(0xf8fbfb, 0.1, 0.014, dz - 0.14, -0.15, 0, 0)], M.paint, XL - 0.03, 0.905, cz);
  shade.rotation.z = 0.42;
  const pane = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.28, dz - 0.18), new THREE.MeshStandardMaterial({ color: 0x8fd0e6, transparent: true, opacity: 0.5, roughness: 0.1 }));
  pane.geometry.translate(0, -0.14, 0);
  pane.position.set(XL - 0.004, 0.88, cz);
  st.g.add(pane);
  const wind = new FlowDots(
    [
      [[-1.24, 0.68, -0.05], [XL, 0.68, -0.05], [-0.1, 0.62, -0.02]],
      [[0.12, 0.84, -0.32], [0.05, 0.7, -0.15], [-0.35, 0.58, 0.02]]
    ],
    7,
    0.014,
    M.drop,
    st.g,
    0.5
  );
  // 더운 공기: 바깥이 더 더울 때 들어오는 길 · 시원한 공기에 밀려 창 위쪽으로 나가는 길
  const warm = new FlowDots(
    [
      [[-1.24, 0.68, -0.05], [XL, 0.68, -0.05], [-0.1, 0.62, -0.02]],
      [[-0.15, 0.8, -0.02], [XL, 0.81, 0.03], [-1.24, 0.86, 0.03]]
    ],
    7,
    0.014,
    M.warm,
    st.g,
    0.5
  );

  let on =D.sys.map(() => false);
  let when = -1;
  let act = -1;
  let done = [false, false, false];
  const all = (): boolean => on.every(Boolean);
  const read = (): boolean => all() && when >= 0;

  const board = backBoard(c, st, { pw: 700, ph: 640, w: 0.92, y: 0.86, x: 0.82, z: -0.5 }, (q, bw, h) => {
    boardBg(q, bw, h);
    boardText(q, D.sense, 36, 56, 48, '#9fdbe2');
    D.keys.forEach((k, i) => {
      const y = 108 + i * 126;
      boardBox(q, 30, y, bw - 60, 112, 14, '#29474f');
      boardText(q, k, 54, y + 32, 32, '#b9dbe0');
      boardText(q, read() ? D.reads[when]![i]! : '…', 54, y + 78, 44, '#ffffff', 'left', bw - 120);
    });
  });

  st.tg(L.hub!, HUB[0], 0.06, 0.48);
  st.tg(L.shade!, -1.14, 1.06, 0.13);
  st.tg(L.vent!, -1.09, 0.6, 0.13);
  st.tg(L.sun!, -1.05, 1.47, -0.2);

  let sysTg: ReturnType<typeof toggles> | null = null;
  let whenSeg: Seg | null = null;
  let actTg: ReturnType<typeof toggles> | null = null;
  let tip: HTMLElement | null = null;
  let count: HTMLElement | null = null;
  let chain: ReturnType<typeof chainRow> | null = null;
  const sync = (): void => {
    sysTg?.paint(on);
    whenSeg?.set(when);
    actTg?.paint([0, 1, 2, 3].map((i) => i === act));
    if (tip) tip.textContent = lab.easy && read() ? D.tips[when]! : '';
    if (count) count.textContent = fill(D.count, { 수: done.filter(Boolean).length });
    const fits = act >= 0 && when >= 0 && (act === D.right[when] || !!D.also[when]![act]);
    chain?.set(!all() || when < 0 ? 0 : act < 0 ? 1 : fits ? 3 : 1, !all() || (act >= 0 && !fits));
    board.redraw();
  };
  const link = (i: number, v = !on[i]): void => {
    on[i] = v;
    act = -1;
    if (all()) lab.res?.set('ok', D.linked);
    else if (!on[5]) lab.res?.set(on.some(Boolean) ? 'bad' : '', on.some(Boolean) ? D.noNet : '');
    else lab.res?.set('info', D.part);
    sync();
  };
  const setWhen = (i: number): void => {
    act = -1;
    when = i;
    if (!all()) lab.res?.set('bad', D.first);
    else lab.res?.set('', '');
    sync();
  };
  const move = (i: number): void => {
    if (!all()) return void lab.res?.set('bad', D.first);
    if (when < 0) return void lab.res?.set('bad', D.noWhen);
    act = i;
    if (i === D.right[when]) {
      const byDemo = lab.demoing;
      lab.demoing = false;
      if (!byDemo) done[when] = true;
      lab.res?.set('ok', done.every(Boolean) ? `${D.ok[when]} ${D.success}` : D.ok[when]!);
    } else if (D.also[when]![i]) lab.res?.set('info', D.also[when]![i]!);
    else lab.res?.set('bad', D.bad[when]![i]!);
    sync();
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', UI.news],
    view: { pos: st.W(0.05, 1.45, 2.85), target: st.W(0, 0.6, 0) },
    bubbleY: st.top + 1.75,
    controls: (p) => {
      p.body.appendChild(el('div', 'fs-sec', D.link));
      sysTg = toggles(p.body, D.sys, 'sys', (i) => (lab.user(), link(i)));
      addRow(
        p.body,
        btn(D.all, 'all', () => {
          lab.user();
          on = on.map(() => true);
          link(0, true);
        })
      );
      whenSeg = pickSeg(p, D.when, D.whens, 'when', (i) => (lab.user(), setWhen(i)), -1);
      tip = el('p', 'fs-tip');
      p.body.appendChild(tip);
      p.body.appendChild(el('div', 'fs-sec', D.act));
      actTg = toggles(p.body, D.acts, 'act', (i) => (lab.user(), move(i)));
      chain = chainRow(p.body);
      count = el('p', 'fs-count');
      p.body.appendChild(count);
    },
    reset: () => {
      on = D.sys.map(() => false);
      when = act = -1;
      done = [false, false, false];
      sync();
    },
    demo: () => {
      [5, 0, 1, 2, 3, 4].forEach((k, i) =>
        lab.after(0.6 + i * 0.5, () => {
          on[k] = true;
          sync();
        })
      );
      lab.after(4.2, () => {
        when = 0;
        sync();
      });
      lab.after(6.2, () => move(0));
    },
    exit: () => {
      sysTg = actTg = null;
      whenSeg = null;
      tip = count = null;
      chain = null;
    }
  });

  const HOT = new THREE.Color(0xf6b48a);
  const FINE = new THREE.Color(0xf6f0e0);
  const DARK = new THREE.Color(0x3c4250);
  const LIT = new THREE.Color(0xfff2c4);
  let auto = 0;
  let sh = 0;
  let op = 0;
  let heat = 0;
  let dark = 0;
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        auto = (auto + d) % 18;
        on = on.map(() => true);
        const n = Math.floor(auto / 6);
        const a = auto % 6 > 2.5 ? n : -1;
        if (n !== when || a !== act) {
          when = n;
          act = a;
          board.redraw();
        }
      }
      const ok = act >= 0 && when >= 0;
      sh = ease(sh, act === 0 ? 1 : 0, d, 4);
      op = ease(op, act === 1 ? 1 : 0, d, 4);
      const cooled = ok && (act === 3 || act === D.right[when]);
      const worse = ok && when === 0 && act === 1;
      heat = ease(heat, when < 0 || when === 2 || cooled ? 0 : worse ? 1.25 : 1, d, 1.6);
      dark = ease(dark, when === 2 && act !== 2 ? 1 : 0, d, 3);
      // 말려 있을 때는 끝만 조금 나와 있다
      shade.scale.x = 0.14 + 0.86 * sh;
      pane.rotation.z = -op * 0.7;
      const day = when !== 2;
      sun.visible = day;
      beamOut.visible = beamIn.visible = when === 0 && sh < 0.5;
      beamCut.visible = when === 0 && sh >= 0.5;
      wall2.color.copy(FINE).lerp(HOT, Math.min(1.2, heat)).lerp(DARK, dark);
      if (when === 2 && act === 2) wall2.color.copy(LIT);
      wall1.color.copy(FINE).lerp(DARK, when === 2 ? 0.55 : 0);
      const net = on[5]!;
      for (let i = 0; i < 6; i++) {
        lamps.set(i, on[i] ? 1 : 0, net ? 0x6df0a0 : 0xffb02e);
        hubL.set(i, on[i] && net ? 1 : 0);
        flow.on[i] = on[i]! && net;
      }
      bulb.set(0, act === 2 ? 1 : 0);
      flow.update(d);
      wind.on[0] = act === 1 && when !== 0;
      wind.on[1] = act === 3;
      wind.update(d);
      warm.on[0] = act === 1 && when === 0;
      warm.on[1] = act === 1 && when === 1;
      warm.update(d);
    },
    dispose: () => lab.dispose()
  };
}
