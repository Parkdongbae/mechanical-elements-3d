// solve-make 「만들고 시험해요」(작업자 c/) — 작업대(받침) 위: 재료 상자, 도구 판(칼·가위·자 — 걸어 두는 자리가 「안전한 곳」), 시제품 자리(초록 깔판),
// 분리배출 통 셋(종이·비닐·일반). 날카로운 도구는 수칙만 — 다치는 장면은 없다.
// 체험: MAKE.steps 단추를 차례로 누르면 시제품(종이 연필꽂이 상자)이 한 단계씩 3D 로 만들어진다(종이 → 재는 선 → 전개도 → 접어 붙인 상자).
//   「가위로 자르기」 전에 「주변 살피기」가 없으면 badLook. 자른 뒤 가위를 「도구 제자리에 두기」 없이 다른 일을 하면 badPut(작업대 가장자리가 붉게).
//   「시험하기」 없이 「완성」 → badTest. 남은 재료를 「한 통에 모아 버리기」 → badBin. 「남은 재료 나눠 담기」까지 마치면 ok.
// 글은 data.ts 의 MAKE(V2-194~198). 단계 수·크기는 체험용.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, plinthFor, Exp, infoInto, light, slotView, resultLine, levelRow, el, btn, setHook, rigid, Marker, flatBoard, clamp01, C_COLOR, BAD_RED } from '../common';
import type { Slot } from '../zone';
import { MAKE, STATIONS, UI } from '../data';
import { Frame, bake, box, cyl, Queue } from './kit';

const T = MAKE.exp;
/** 시제품(접은 상자) 바닥 가로·세로와 벽 높이(m, 체험용) */
const PA = 0.16;
const PB = 0.12;
const PH = 0.08;
/** 펼친 날개 넷의 바깥쪽 방향 */
const DIRS: [number, number][] = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0]
];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const F = new Frame(s);
  const top = plinthFor(c, s, M.glowC);
  // 자리(안쪽 좌표)
  const MAT: [number, number] = [-0.95, -0.25]; // 재료 상자
  const BOARD: [number, number] = [-0.15, -0.64]; // 도구 판
  const PROTO: [number, number] = [0.02, 0.22]; // 시제품 자리
  const BINX = [0.72, 0.96, 1.2];
  const BINZ = -0.3;
  const BIN_H = 0.24;

  // ── 정적 ──
  const st = F.group();
  // 재료 상자(골판지, 위가 열림) + 안의 종이 묶음
  const [mx, mz] = MAT;
  st.add(box(M.card, [0.34, 0.012, 0.26], [mx, top + 0.006, mz]));
  st.add(box(M.card, [0.34, 0.16, 0.012], [mx, top + 0.08, mz + 0.124]));
  st.add(box(M.card, [0.34, 0.16, 0.012], [mx, top + 0.08, mz - 0.124]));
  st.add(box(M.card, [0.012, 0.16, 0.26], [mx + 0.164, top + 0.08, mz]));
  st.add(box(M.card, [0.012, 0.16, 0.26], [mx - 0.164, top + 0.08, mz]));
  st.add(box(M.paperB, [0.3, 0.09, 0.22], [mx, top + 0.055, mz]));
  st.add(box(M.paper, [0.28, 0.004, 0.2], [mx + 0.01, top + 0.102, mz - 0.005], [0, 0.08, 0]));
  // 도구 판(구멍 판) — 앞면 그림: 구멍, 도구 그림자, 「안전한 곳」 초록 테두리
  const [tbx, tbz] = BOARD;
  st.add(box(M.woodDark, [0.84, 0.03, 0.12], [tbx, top + 0.015, tbz]));
  st.add(box(M.ply, [0.82, 0.46, 0.02], [tbx, top + 0.26, tbz - 0.012]));
  const face = flatBoard(0.8, 0.44, 640, (g, W, H) => {
    g.fillStyle = '#d9c39a';
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(70,50,30,0.55)';
    for (let y = 18; y < H; y += 28) for (let x = 18; x < W; x += 28) g.fillRect(x - 3, y - 3, 6, 6);
    // 안전한 곳(도구를 걸어 두는 자리)
    g.strokeStyle = '#2f9a58';
    g.lineWidth = 7;
    g.setLineDash([16, 10]);
    g.strokeRect(30, 34, W - 60, H - 68);
    g.setLineDash([]);
    g.fillStyle = 'rgba(40,40,40,0.22)';
    // 칼·가위·자 그림자(걸어 둘 자리)
    g.fillRect(90, 70, 26, 180);
    g.beginPath();
    g.ellipse(305, 110, 34, 26, 0, 0, Math.PI * 2);
    g.ellipse(355, 110, 34, 26, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(318, 130, 24, 150);
    g.fillRect(500, 60, 50, 230);
  });
  face.position.set(tbx, top + 0.26, tbz + 0.0);
  st.add(face);
  // 칼(늘 걸려 있음 — 손잡이와 짧은 날, 날은 덮개를 씌운 채)
  st.add(box(M.yellow, [0.028, 0.12, 0.016], [tbx - 0.275, top + 0.4, tbz + 0.018]));
  st.add(box(M.plastic, [0.024, 0.08, 0.014], [tbx - 0.275, top + 0.3, tbz + 0.018]));
  // 시제품 자리(초록 깔판)
  const [px, pz] = PROTO;
  st.add(box(M.green, [0.62, 0.008, 0.46], [px, top + 0.004, pz]));
  // 분리배출 통 셋(종이 파랑 · 비닐 노랑 · 일반 회색) — 위는 어두운 속
  const binMats = [M.blue, M.yellow, M.plastic];
  BINX.forEach((x, i) => {
    st.add(cyl(binMats[i]!, 0.1, BIN_H, [x, top + BIN_H / 2, BINZ], 20));
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.088, 20), M.rubber);
    inner.rotation.x = -Math.PI / 2;
    inner.position.set(x, top + BIN_H + 0.002, BINZ);
    st.add(inner);
  });
  bake(c, st);

  // ── 움직이는 것(전시대 묶음 하나, 안쪽 좌표) ──
  const mov = F.group();
  c.kit.root.add(mov);
  const P0 = new THREE.Vector3(px, top + 0.008, pz);
  // 1단계: 펼친 종이 · 2단계: 재는 선
  const sheet = box(M.paperB, [0.44, 0.004, 0.34], [P0.x, P0.y + 0.002, P0.z]);
  const lines = new THREE.Group();
  {
    const geos: THREE.BufferGeometry[] = [];
    const seg = (x0: number, z0: number, x1: number, z1: number): void => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const g = new THREE.BoxGeometry(len, 0.002, 0.004);
      g.rotateY(-Math.atan2(z1 - z0, x1 - x0));
      g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
      geos.push(g);
    };
    // 십자 전개도 테두리(바닥 + 날개 넷)
    const a = PA / 2;
    const b = PB / 2;
    const h = PH;
    const pts: [number, number][] = [
      [-a, -b - h],
      [a, -b - h],
      [a, -b],
      [a + h, -b],
      [a + h, b],
      [a, b],
      [a, b + h],
      [-a, b + h],
      [-a, b],
      [-a - h, b],
      [-a - h, -b],
      [-a, -b]
    ];
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length]!;
      seg(p[0], p[1], q[0], q[1]);
    });
    // 접는 선(바닥 테두리)
    seg(-a, -b, a, -b);
    seg(a, -b, a, b);
    seg(a, b, -a, b);
    seg(-a, b, -a, -b);
    const merged = new THREE.Mesh(mergeAll(geos), M.rubber);
    merged.position.set(P0.x, P0.y + 0.0045, P0.z);
    lines.add(merged);
  }
  // 3단계~: 바닥 + 날개 넷(접힘 각을 바꾼다 — InstancedMesh 하나)
  const proto = new THREE.Group();
  proto.position.copy(P0);
  const bottom = box(M.paperB, [PA, 0.004, PB], [0, 0.002, 0]);
  const flaps = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.paperB, 4);
  // 붙인 테이프(모서리 넷)와 시험 뒤 더 붙인 테이프
  const tapes = new THREE.Mesh(
    mergeAll(
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
      ].map(([sx, sz]) => {
        const g = new THREE.BoxGeometry(0.022, PH * 0.9, 0.022);
        g.translate((sx! * PA) / 2, PH * 0.47, (sz! * PB) / 2);
        return g;
      })
    ),
    M.tape
  );
  const extra = box(M.tape, [PA * 0.7, 0.022, 0.01], [0, PH - 0.014, PB / 2 + 0.004]);
  proto.add(bottom, flaps, tapes, extra);
  mov.add(sheet, lines, proto);
  // 가위(두 날 + 손잡이 고리) — 걸린 자리 ↔ 깔판 위
  const scissors = new THREE.Group();
  {
    scissors.add(box(M.steel, [0.016, 0.13, 0.006], [-0.008, -0.07, 0], [0, 0, 0.12]));
    scissors.add(box(M.steel, [0.016, 0.13, 0.006], [0.008, -0.07, 0], [0, 0, -0.12]));
    for (const sx of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.007, 6, 14), M.red);
      ring.position.set(sx * 0.026, 0.02, 0);
      scissors.add(ring);
    }
    rigid([scissors]);
  }
  const SC_HANG = new THREE.Vector3(tbx + 0.02, top + 0.38, tbz + 0.022);
  const SC_USE = new THREE.Vector3(px + 0.27, top + 0.012, pz + 0.08);
  scissors.position.copy(SC_HANG);
  // 자(걸린 자리 ↔ 종이 위)
  const ruler = box(c.P.get('sv:c:ruler', () => new THREE.MeshStandardMaterial({ color: 0xe8e2c8, roughness: 0.5 })), [0.04, 0.3, 0.006], [0, 0, 0]);
  const RU_HANG = new THREE.Vector3(tbx + 0.25, top + 0.27, tbz + 0.02);
  const RU_USE = new THREE.Vector3(px, top + 0.016, pz - 0.04);
  ruler.position.copy(RU_HANG);
  // 남은 재료(종이 조각 · 비닐 조각 · 일반 쓰레기 — 통마다 하나)
  const scrapMats = [M.paper, c.P.get('sv:c:vinyl', () => new THREE.MeshStandardMaterial({ color: 0xcfe6f2, roughness: 0.25, transparent: true, opacity: 0.75 })), M.rubber];
  const scraps = scrapMats.map((m, k) => {
    const geos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) {
      const g = k === 2 ? new THREE.BoxGeometry(0.03, 0.012, 0.02) : new THREE.BoxGeometry(0.06 - i * 0.01, 0.004, 0.04);
      g.rotateY(i * 1.3 + k);
      g.translate((i - 1) * 0.035, 0.004 + i * 0.004, (i % 2) * 0.03);
      geos.push(g);
    }
    return new THREE.Mesh(mergeAll(geos), m);
  });
  const SCRAP_AT = (k: number): THREE.Vector3 => new THREE.Vector3(px + 0.18 + k * 0.02, top + 0.01, pz + 0.16 - k * 0.07);
  scraps.forEach((m, k) => m.position.copy(SCRAP_AT(k)));
  // 작업대 가장자리(도구를 안 두면 붉게)
  const rimMat = new THREE.MeshBasicMaterial({ color: BAD_RED, toneMapped: false });
  const HW = 1.3;
  const HD = 0.8;
  const rim = new THREE.Mesh(
    mergeAll([
      tr(new THREE.BoxGeometry(HW * 2 + 0.04, 0.025, 0.03), 0, top + 0.012, HD + 0.01),
      tr(new THREE.BoxGeometry(HW * 2 + 0.04, 0.025, 0.03), 0, top + 0.012, -HD - 0.01),
      tr(new THREE.BoxGeometry(0.03, 0.025, HD * 2 + 0.04), HW + 0.01, top + 0.012, 0),
      tr(new THREE.BoxGeometry(0.03, 0.025, HD * 2 + 0.04), -HW - 0.01, top + 0.012, 0)
    ]),
    rimMat
  );
  // 주변 살피기 고리(퍼지는 초록 빛)
  const look = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.012, 6, 48), M.on);
  look.rotation.x = Math.PI / 2;
  look.position.set(px, top + 0.03, pz);
  mov.add(scissors, ruler, ...scraps, rim, look);
  const marker = new Marker(0.07);

  // 이름표
  tags.add(MAKE.title, F.w(0, top + 0.86, tbz), { yaw: s.yaw, color: C_COLOR });
  tags.add(MAKE.labels.box, F.w(mx, top + 0.26, mz + 0.1), { yaw: s.yaw, color: C_COLOR });
  tags.add(MAKE.labels.tools, F.w(tbx, top + 0.56, tbz + 0.03), { yaw: s.yaw, color: C_COLOR });
  tags.add(MAKE.labels.safe, F.w(tbx, top + 0.075, tbz + 0.07), { yaw: s.yaw, color: 0x2f9a58 });
  tags.add(MAKE.labels.proto, F.w(px + 0.68, top + 0.085, pz + 0.2), { yaw: s.yaw, color: C_COLOR });
  tags.add(MAKE.labels.bins, F.w(BINX[1]!, top + BIN_H + 0.32, BINZ), { yaw: s.yaw, color: C_COLOR });
  BINX.forEach((x, i) => tags.add(MAKE.bins[i]!, F.w(x, top + BIN_H + 0.13, BINZ + 0.1), { yaw: s.yaw, color: C_COLOR }));
  light(c, F.w(0, 4.4, 2.0), F.w(0, top + 0.2, 0), { intensity: 130, angle: 0.42 });

  // ── 상태 ──
  let easy = true;
  let stage = 0; // 마친 단계 수(0~6)
  let looked = false;
  let toolOut = false;
  let tested = false;
  let finished = false;
  let sorted = false;
  let fold = 0; // 날개 접힘 0~1(목표 foldTo)
  let foldTo = 0;
  let openK = 0; // 시험 중 벌어짐 0~1
  let testT = 0; // 시험 흔들기 남은 시간
  let lookT = 0;
  let rulerT = 0;
  /** 조각 날아가기: 목표 통(−1 이면 더미 자리), 진행 0~1 */
  const fly = scraps.map(() => ({ to: -1, k: 1, from: new THREE.Vector3(), back: 0 }));
  const q = new Queue();
  let ui: { res: ReturnType<typeof resultLine>; steps: HTMLButtonElement[]; bins: HTMLElement } | null = null;

  const bad = (text: string, at: [number, number, number] | null): void => {
    ui?.res.set('bad', text);
    if (at) marker.at(mov, at, 0);
    else marker.hide();
  };
  const paintSteps = (): void => {
    if (!ui) return;
    ui.steps.forEach((b, i) => {
      b.textContent = easy ? `${i + 1} ${MAKE.steps[i]}` : MAKE.steps[i]!;
      b.classList.toggle('done', i < stage);
      b.classList.toggle('on', easy && i === stage && !toolOut);
    });
    ui.bins.classList.toggle('sv-blink', easy && stage === 5 && finished);
  };
  const show = (): void => {
    sheet.visible = stage >= 1 && stage < 3;
    lines.visible = stage === 2;
    proto.visible = stage >= 3;
    tapes.visible = stage >= 4 && fold > 0.98;
    extra.visible = tested && openK < 0.3;
    for (let k = 0; k < 3; k++) scraps[k]!.visible = stage >= 3 && !(sorted && fly[k]!.k >= 1);
    rim.visible = toolOut && rimOn;
    paintSteps();
  };
  let rimOn = false;
  const putWarn = (): boolean => {
    if (!toolOut) return false;
    rimOn = true;
    bad(T.badPut, [SC_USE.x, SC_USE.y + 0.04, SC_USE.z]);
    show();
    return true;
  };
  const step = (i: number): void => {
    if (putWarn()) return;
    if (i === 5 && stage === 5) {
      // 정리하기: 통 고르기 칸을 짚는다
      if (!finished) return bad(T.badOrder, null);
      ui?.bins.classList.add('sv-blink');
      ui?.res.set('info', T.sort);
      return;
    }
    if (i !== stage) return bad(T.badOrder, null);
    if (i === 2 && !looked) return bad(T.badLook, [SC_HANG.x, SC_HANG.y, SC_HANG.z + 0.02]);
    marker.hide();
    if (i === 4) {
      // 시험하기: 흔들어 보니 한쪽이 벌어짐 → 테이프를 더 붙여 고침
      testT = 1.8;
      tested = true;
      stage = 5;
      ui?.res.set('info', T.testOk);
      show();
      return;
    }
    stage = i + 1;
    if (i === 1) rulerT = 1.4;
    if (i === 2) {
      looked = false;
      toolOut = true;
      rimOn = false;
      scissors.position.copy(SC_USE);
      scissors.rotation.set(-Math.PI / 2, 0, 0.5);
      foldTo = 0;
      fold = 0;
    }
    if (i === 3) foldTo = 1;
    ui?.res.set('info', MAKE.steps[i]!);
    show();
  };
  const doLook = (): void => {
    if (putWarn()) return;
    looked = true;
    lookT = 0.9;
    marker.hide();
    ui?.res.set('info', T.look);
  };
  const doPut = (): void => {
    if (!toolOut) return;
    toolOut = false;
    rimOn = false;
    scissors.position.copy(SC_HANG);
    scissors.rotation.set(0, 0, 0);
    marker.hide();
    ui?.res.set('info', T.put);
    show();
  };
  const doFinish = (): void => {
    if (putWarn()) return;
    if (!tested) return bad(T.badTest, [P0.x, P0.y + 0.12, P0.z]);
    if (testT > 0) return;
    finished = true;
    marker.hide();
    ui?.res.set('info', T.finished);
    show();
  };
  const sendScraps = (all: boolean): void => {
    scraps.forEach((m, k) => {
      const f = fly[k]!;
      f.from.copy(m.position);
      f.to = all ? 2 : k;
      f.k = 0;
      f.back = all ? 1.6 : 0;
    });
  };
  const binOrder = (): boolean => {
    if (putWarn()) return true;
    if (stage < 5 || !finished) {
      bad(stage === 4 ? T.badTest : T.badOrder, null);
      return true;
    }
    // 한 통으로 날아가는 중에도 나눠 담기는 바로 받는다(그 자리에서 제 통으로 날아간다)
    return sorted;
  };
  const doSort = (): void => {
    if (binOrder()) return;
    sorted = true;
    stage = 6;
    marker.hide();
    sendScraps(false);
    ui?.bins.classList.remove('sv-blink');
    ui?.res.set('ok', T.ok);
    show();
  };
  const doOneBin = (): void => {
    if (binOrder() || fly.some((f) => f.k < 1)) return;
    sendScraps(true);
    bad(T.badBin, [BINX[2]!, top + BIN_H + 0.06, BINZ]);
  };
  const reset = (): void => {
    q.clear();
    stage = 0;
    looked = toolOut = tested = finished = sorted = rimOn = false;
    fold = foldTo = openK = testT = lookT = rulerT = 0;
    scissors.position.copy(SC_HANG);
    scissors.rotation.set(0, 0, 0);
    ruler.position.copy(RU_HANG);
    ruler.rotation.set(0, 0, 0);
    scraps.forEach((m, k) => {
      m.position.copy(SCRAP_AT(k));
      fly[k]!.k = 1;
      fly[k]!.to = -1;
      fly[k]!.back = 0;
    });
    marker.hide();
    look.visible = false;
    ui?.res.set('', '');
    ui?.bins.classList.remove('sv-blink');
    show();
  };
  const demo = (): void => {
    reset();
    q.add(0.6, () => step(0))
      .add(1.0, () => step(1))
      .add(1.6, doLook)
      .add(1.0, () => step(2))
      .add(1.0, doPut)
      .add(1.0, () => step(3))
      .add(1.4, () => step(4))
      .add(2.2, doFinish)
      .add(0.8, () => step(5))
      .add(0.8, doSort);
  };

  const exp = new Exp({
    title: MAKE.title,
    line: MAKE.line,
    desc: MAKE.desc,
    view: slotView(s, top, 2.7, 1.45),
    orbit: [1.2, 6],
    build: (_x: ExperienceCtx, p: ExpPanel) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paintSteps();
      });
      p.text(T.head);
      const sw = el('div', 'sv-steps');
      p.body.appendChild(sw);
      const steps = MAKE.steps.map((_, i) => {
        const b = el('button', '', MAKE.steps[i]);
        b.type = 'button';
        b.addEventListener('click', () => step(i));
        sw.appendChild(b);
        return b;
      });
      const r1 = el('div', 'sv-row');
      p.body.appendChild(r1);
      btn(r1, T.look, doLook);
      btn(r1, T.put, doPut);
      btn(r1, T.finish, doFinish, true);
      const bins = el('div', 'sv-row');
      p.body.appendChild(bins);
      btn(bins, T.sort, doSort);
      btn(bins, T.oneBin, doOneBin);
      const res = resultLine(p.body);
      const r3 = el('div', 'sv-row');
      p.body.appendChild(r3);
      btn(r3, UI.demo, demo);
      btn(r3, UI.reset, reset);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', T.note);
      p.body.appendChild(n);
      ui = { res, steps, bins };
      reset();
      setHook('__svC', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[MAKE.id], C_COLOR),
    exit: () => {
      q.clear();
      ui = null;
      reset();
      setHook('__svC', null);
    }
  });
  const hook = {
    state: () => ({ id: MAKE.id, easy, stage, looked, toolOut, tested, finished, sorted, rim: rim.visible, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '' })
  };
  c.kit.station({ id: MAKE.id, title: MAKE.title, pos: [s.pos[0] + F.fx * 1.3, s.pos[1] + F.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.2, experience: exp, desc: MAKE.desc });
  reset();

  const mtx = new THREE.Matrix4();
  const tmp = new THREE.Matrix4();
  const axis = new THREE.Vector3();
  const UPV = new THREE.Vector3(0, 1, 0);
  const setFlaps = (): void => {
    DIRS.forEach(([dx, dz], i) => {
      const along = dx !== 0;
      const half = along ? PA / 2 : PB / 2;
      const w = along ? PB : PA;
      let th = fold * (Math.PI / 2);
      if (i === 0) th -= openK * 0.42;
      axis.set(dx, 0, dz).cross(UPV).negate(); // 위 × 바깥 방향
      mtx.makeTranslation(dx * half, 0.002, dz * half);
      mtx.multiply(tmp.makeRotationAxis(axis, -th));
      mtx.multiply(tmp.makeTranslation((dx * PH) / 2, 0, (dz * PH) / 2));
      mtx.multiply(tmp.makeScale(along ? PH : w, 0.004, along ? w : PH));
      flaps.setMatrixAt(i, mtx);
    });
    flaps.instanceMatrix.needsUpdate = true;
  };
  setFlaps();

  return {
    update(dt, t) {
      q.update(dt);
      marker.update(t);
      if (Math.abs(fold - foldTo) > 1e-3) {
        fold = foldTo > fold ? Math.min(foldTo, fold + dt * 0.9) : foldTo;
        setFlaps();
        show();
      }
      if (testT > 0) {
        testT = Math.max(0, testT - dt);
        const k = 1 - testT / 1.8;
        proto.rotation.z = Math.sin(k * Math.PI * 6) * 0.06 * (1 - k);
        openK = k < 0.45 ? k / 0.45 : Math.max(0, 1 - (k - 0.6) / 0.3);
        setFlaps();
        show();
      } else if (proto.rotation.z !== 0) {
        proto.rotation.z = 0;
        openK = 0;
        setFlaps();
        show();
      }
      if (lookT > 0) {
        lookT = Math.max(0, lookT - dt);
        const k = 1 - lookT / 0.9;
        look.visible = lookT > 0;
        look.scale.setScalar(0.5 + k * 1.1);
      }
      if (rulerT > 0) {
        rulerT = Math.max(0, rulerT - dt);
        const k = rulerT > 0.3 && rulerT < 1.1;
        ruler.position.copy(k ? RU_USE : RU_HANG);
        ruler.rotation.set(k ? -Math.PI / 2 : 0, 0, k ? Math.PI / 2 : 0);
      }
      fly.forEach((f, k) => {
        const m = scraps[k]!;
        if (f.k < 1) {
          f.k = Math.min(1, f.k + dt * 1.4);
          const to = new THREE.Vector3(BINX[f.to]!, top + BIN_H - 0.02, BINZ);
          m.position.lerpVectors(f.from, to, f.k);
          m.position.y += Math.sin(f.k * Math.PI) * 0.28;
          if (f.k >= 1) show();
        } else if (f.back > 0) {
          f.back = Math.max(0, f.back - dt);
          if (f.back === 0) m.position.copy(SCRAP_AT(k));
        }
      });
      rimMat.color.setHex(BAD_RED).multiplyScalar(0.6 + 0.4 * clamp01(0.5 + 0.5 * Math.sin(t * 6)));
    },
    dispose() {
      setHook('__svC', null);
      rimMat.dispose();
    }
  };
}

function tr(g: THREE.BufferGeometry, x: number, y: number, z: number): THREE.BufferGeometry {
  g.translate(x, y, z);
  return g;
}

function mergeAll(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const ng = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of ng) n += g.attributes.position!.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of ng) {
    const c = g.attributes.position!.count;
    pos.set(g.attributes.position!.array as Float32Array, o * 3);
    nor.set(g.attributes.normal!.array as Float32Array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array as Float32Array, o * 2);
    o += c;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
