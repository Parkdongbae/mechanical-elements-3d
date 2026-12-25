// standard-paper 「종이는 반으로 접어도 같은 모양」 — 받침 위 접히는 큰 종이(A0 841 × 1189 mm 를 줄인 모형, 가로:세로 = 1 : √2),
// 넓이 막대 판, 바닥 깔판의 A4 크기 표시, 오른쪽에 파일철·복사기 입구·봉투. 글은 data.ts 의 PAPER(V2-041~047).
// 체험: 「접기」 → 긴 변을 반으로 접고(접힌 쪽이 넘어가 포개짐) 90° 돌려 놓는다. 비율 r 인 종이를 긴 변 반으로 접으면
//       새 비율 = max(2/r, r/2) — r = √2 일 때만 처음과 같다. 「겹쳐 보기」는 지금까지의 모든 단계를 같은 긴 변으로 키워 처음 종이 위에 겹친다
//       (두 번 접으면 어떤 비율이든 다시 닮은꼴이 되므로, 한 단계라도 어긋나면 실패로 본다).
//       파일철에 A4 를 넣으면 꼭 맞고, 체험용 다른 크기 종이는 튀어나온다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import {
  type Ctx,
  type Part,
  type TagBag,
  TagBag as Bag,
  frame,
  frontView,
  world,
  focusFit,
  Exp,
  infoInto,
  addStation,
  standPos,
  stationHook,
  resultLine,
  levelRow,
  row,
  el,
  box,
  cyl,
  canvasTex,
  Board,
  Marker,
  Timeline,
  collapseKeep,
  smooth,
  B_COLOR,
  OK_COLOR,
  BAD_COLOR
} from '../common';
import { PAPER, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';

const T = PAPER.exp;
const Lb = PAPER.labels;
const SQ2 = Math.SQRT2;
/** 모형 긴 변(m) — A0 1189 mm 를 줄인 길이 */
const L = 0.74;
/** 줄인 비 */
const K = L / 1.189;
/** 최대 접는 횟수(A0 → A4) */
const MAXN = 4;
const FRAC = ['1', '1/2', '1/4', '1/8', '1/16'];
/** 종이 가운데(모형 좌표) */
const P = new THREE.Vector3(-0.33, 0.012, 0.04);
/** 파일철 가운데 */
const BIND = new THREE.Vector3(0.44, 0, 0.2);
/** 체험용 다른 크기 종이(m, 모형) */
const OTHER: [number, number] = [0.172, 0.248];
const A4: [number, number] = [0.21 * K, 0.297 * K];

/** 접은 횟수에 따른 겉보기 두께 */
const thick = (n: number): number => Math.min(0.024, 0.0016 * 2 ** n);

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, PAPER.title, PAPER.part, 1.25);
  const g = f.g;
  const M = c.M;
  const keep: THREE.Object3D[] = [];

  // ── 정적: 깔판 · 파일철 · 복사기 입구 · 봉투 ──
  g.add(box(M.plasticDark, [0.84, 0.01, 0.82], [P.x, 0.005, P.z]));
  // 파일철(누운 겉장 + 등 + 고리)
  g.add(box(M.blue, [0.165, 0.008, 0.222], [BIND.x, 0.004, BIND.z]));
  g.add(box(M.black, [0.02, 0.012, 0.222], [BIND.x - 0.0925, 0.006, BIND.z]));
  for (const dz of [-0.06, 0.06]) g.add(cyl(M.chrome, 0.009, 0.012, [BIND.x - 0.07, 0.014, BIND.z + dz], 'y', 10));
  // 복사기 입구(작은 상자 + 종이 넣는 틈)
  const CP = new THREE.Vector3(0.58, 0, -0.24);
  g.add(box(M.plastic, [0.3, 0.14, 0.2], [CP.x, 0.07, CP.z]));
  g.add(box(M.plasticDark, [0.3, 0.02, 0.2], [CP.x, 0.15, CP.z]));
  g.add(box(M.black, [0.16, 0.006, 0.012], [CP.x, 0.12, CP.z + 0.101]));
  g.add(box(M.paper, [A4[0], 0.004, 0.05], [CP.x, 0.163, CP.z + 0.06]));
  // 봉투
  g.add(box(M.wood, [0.2, 0.006, 0.14], [0.27, 0.003, -0.26])); // 흰 탁자 위에서 보이게 갈색 봉투
  g.add(box(M.woodLight, [0.2, 0.004, 0.06], [0.27, 0.008, -0.3]));

  // ── 바닥 깔판의 A4 크기 표시(점선 테두리) ──
  const a4Mark = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: canvasTex(256, 182, (q) => {
        q.strokeStyle = '#ffd25a';
        q.lineWidth = 8;
        q.setLineDash([18, 12]);
        q.strokeRect(6, 6, 244, 170);
      }),
      transparent: true,
      depthWrite: false,
      toneMapped: false
    })
  );
  a4Mark.scale.set(L / 4 + 0.014, 1, L / 4 / SQ2 + 0.014);
  a4Mark.position.set(P.x, 0.0105, P.z);
  g.add(a4Mark);
  keep.push(a4Mark);

  // ── 종이(움직임): 머무는 반쪽 + 넘어가는 반쪽 ──
  const stack = new THREE.Group();
  g.add(stack);
  keep.push(stack);
  const half = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), M.paper);
  stack.add(half);
  const pivot = new THREE.Group();
  stack.add(pivot);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), M.paper);
  pivot.add(flap);
  // 접는 선(처음 종이 위 점선 — 4 × 4 칸: 네 번 접는 자리)
  const lines = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: canvasTex(512, 512, (q) => {
        q.strokeStyle = 'rgba(47,154,168,0.95)';
        q.lineWidth = 5;
        q.setLineDash([16, 12]);
        for (const k of [1, 2, 3]) {
          q.beginPath();
          q.moveTo((512 * k) / 4, 0);
          q.lineTo((512 * k) / 4, 512);
          q.moveTo(0, (512 * k) / 4);
          q.lineTo(512, (512 * k) / 4);
          q.stroke();
        }
      }),
      transparent: true,
      depthWrite: false,
      toneMapped: false
    })
  );
  g.add(lines);
  keep.push(lines);

  // ── 겹쳐 보기(단계마다 같은 긴 변으로 키운 테두리 + 지금 종이의 반투명 면) ──
  const ghostLine = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, toneMapped: false }));
  ghostLine.renderOrder = 5;
  const ghostFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: OK_COLOR, transparent: true, opacity: 0.32, depthWrite: false, toneMapped: false })
  );
  ghostFill.renderOrder = 4;
  ghostLine.visible = ghostFill.visible = false;
  g.add(ghostLine, ghostFill);
  keep.push(ghostLine, ghostFill);

  // ── 파일철에 넣는 종이(움직임) ──
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), M.paper);
  sheet.visible = false;
  g.add(sheet);
  keep.push(sheet);

  // ── 넓이 막대 판(뒤쪽에 기대 세움) ──
  let easy = true;
  let n = 0;
  const board = new Board(640, 230, 0.72, 0.259, (q, w, h) => drawBoard(q, w, h, n, easy));
  board.mesh.position.set(P.x, 0.2, -0.45);
  board.mesh.rotation.x = -0.3;
  g.add(board.mesh);
  keep.push(board.mesh);

  collapseKeep(g, keep);

  // ── 부품 이름표(부품 글씨 0.065 — 한 판) ──
  const pt = new Bag(0.065);
  const W = (p: [number, number, number]): [number, number, number] => world(f, p);
  const o = { yaw: s.yaw, color: B_COLOR };
  pt.add(Lb.big, W([P.x - 0.2, 0.5, -0.4]), o);
  pt.add(Lb.folded, W([P.x + 0.22, 0.5, -0.4]), o);
  pt.add(Lb.fold, W([P.x - 0.22, 0.06, 0.5]), o);
  pt.add(Lb.a4, W([P.x + 0.2, 0.06, 0.5]), o);
  pt.add(Lb.copier, W([CP.x, 0.32, CP.z]), o);
  pt.add(Lb.env, W([0.22, 0.16, -0.34]), o);
  pt.add(Lb.file, W([BIND.x, 0.17, BIND.z + 0.02]), o);
  pt.flush(c.kit.root, 'sc:paper:tags');

  const marker = new Marker(0.05);
  const tl = new Timeline();

  // ── 상태 ──
  let r0 = SQ2;
  /** 지금 종이 치수(돌리지 않은 틀에서 x 쪽 a, z 쪽 b) */
  let a = L;
  let b = L / SQ2;
  /** 단계마다의 비율(긴 변 ÷ 짧은 변) */
  let stages: number[] = [SQ2];
  let phase: '' | 'fold' | 'turn' | 'file' = '';
  let pt0 = 0;
  let demo = false;
  let overlay = false;
  let filed: '' | 'a4' | 'other' = '';
  let fileKind: 'a4' | 'other' = 'a4';
  let x0: ExperienceCtx | null = null;
  let ui: {
    res: ReturnType<typeof resultLine>;
    meter: { el: HTMLElement; set(k: number, text?: string): void };
    ticks: HTMLElement;
    count: HTMLElement;
    slider: { set(v: number): void };
    foldBtn: HTMLButtonElement;
    overBtn: HTMLButtonElement;
  } | null = null;

  const isA = (): boolean => Math.abs(r0 - SQ2) < 1e-9;
  const shape = (): void => {
    const th = thick(n);
    stack.position.copy(P);
    stack.rotation.set(0, 0, 0);
    half.scale.set(a, th, b);
    half.position.set(0, th / 2, 0);
    pivot.visible = false;
    lines.visible = n === 0 && phase === '';
    lines.scale.set(a, 1, b);
    lines.position.set(P.x, P.y + th + 0.0008, P.z);
  };
  const paint = (): void => {
    if (!ui) return;
    const k = 1 / 2 ** n;
    ui.meter.set(k, easy ? fill(T.area, { 분수: FRAC[n]! }) : '');
    ui.ticks.style.display = easy ? '' : 'none';
    ui.count.textContent = fill(T.folds, { 수: n });
    ui.foldBtn.disabled = n >= MAXN;
    ui.overBtn.disabled = n === 0;
    board.redraw();
  };
  const hideOverlay = (): void => {
    overlay = false;
    ghostLine.visible = ghostFill.visible = false;
    marker.hide();
  };
  const resetPaper = (): void => {
    tl.cancel();
    phase = '';
    n = 0;
    a = L;
    b = L / r0;
    stages = [r0];
    filed = '';
    sheet.visible = false;
    hideOverlay();
    shape();
    paint();
    board.redraw();
  };
  const reset = (): void => {
    demo = false;
    resetPaper();
    ui?.res.set('', '');
  };
  const setRatio = (v: number): void => {
    r0 = Math.abs(v - 1.41) < 0.004 ? SQ2 : v;
    demo = false;
    resetPaper();
    ui?.res.set('', '');
  };

  const fold = (): void => {
    if (phase || n >= MAXN) return;
    hideOverlay();
    if (filed) sheet.visible = false;
    filed = '';
    const th = thick(n);
    stack.position.copy(P);
    stack.rotation.set(0, 0, 0);
    half.scale.set(a / 2, th, b);
    half.position.set(-a / 4, th / 2, 0);
    pivot.visible = true;
    pivot.position.set(0, th, 0);
    pivot.rotation.set(0, 0, 0);
    flap.scale.set(a / 2, th, b);
    flap.position.set(a / 4, -th / 2, 0);
    lines.visible = false;
    phase = 'fold';
    pt0 = 0;
    if (!demo) ui?.res.set('', '');
  };
  /** 접기가 끝남: 포갠 종이를 한 덩이로 */
  const folded = (): void => {
    n++;
    const th = thick(n);
    half.scale.set(a / 2, th, b);
    half.position.set(0, th / 2, 0);
    pivot.visible = false;
    stack.position.set(P.x - a / 4, P.y, P.z);
    phase = 'turn';
    pt0 = 0;
  };
  /** 돌리기가 끝남: 긴 변이 다시 x 쪽 */
  const turned = (): void => {
    const na = Math.max(b, a / 2);
    const nb = Math.min(b, a / 2);
    a = na;
    b = nb;
    // 새 비율 = max(2/r, r/2)
    stages.push(a / b);
    phase = '';
    shape();
    paint();
    if (n === MAXN && isA()) {
      if (!demo) ui?.res.set('ok', T.ok);
    }
  };

  const showOverlay = (silent = false): void => {
    if (phase || n === 0) return;
    overlay = true;
    const pos: number[] = [];
    const col: number[] = [];
    const ok = new THREE.Color(OK_COLOR);
    const bad = new THREE.Color(BAD_COLOR);
    const base = new THREE.Color(c.bright ? 0x2b3a55 : 0xe8eef8);
    let firstBad = -1;
    stages.forEach((r, k) => {
      const hw = L / 2;
      const hd = L / r / 2;
      const y = P.y + 0.06 + k * 0.003;
      const same = Math.abs(r - stages[0]!) < 0.005;
      if (!same && firstBad < 0) firstBad = k;
      const cc = k === 0 ? base : same ? ok : bad;
      const cs: [number, number][] = [
        [-hw, -hd],
        [hw, -hd],
        [hw, hd],
        [-hw, hd]
      ];
      for (let i = 0; i < 4; i++) {
        const p1 = cs[i]!;
        const p2 = cs[(i + 1) % 4]!;
        pos.push(P.x + p1[0], y, P.z + p1[1], P.x + p2[0], y, P.z + p2[1]);
        col.push(cc.r, cc.g, cc.b, cc.r, cc.g, cc.b);
      }
    });
    ghostLine.geometry.dispose();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    ghostLine.geometry = geo;
    ghostLine.visible = true;
    const rn = stages[stages.length - 1]!;
    ghostFill.scale.set(L, 1, L / rn);
    ghostFill.position.set(P.x, P.y + 0.058, P.z);
    (ghostFill.material as THREE.MeshBasicMaterial).color.setHex(firstBad < 0 ? OK_COLOR : BAD_COLOR);
    ghostFill.visible = true;
    if (silent) return;
    if (firstBad < 0) {
      marker.hide();
      ui?.res.set('ok', n === MAXN && isA() ? T.ok : T.sameShape);
    } else {
      const rb = stages[firstBad]!;
      marker.at(g, [P.x, P.y + 0.07, P.z - (L / stages[0]! + L / rb) / 4]);
      marker.mesh.rotation.x = -Math.PI / 2;
      ui?.res.set('bad', T.failRatio);
    }
  };

  const toFile = (kind: 'a4' | 'other'): void => {
    if (phase) return;
    fileKind = kind;
    hideOverlay();
    const [w, d] = kind === 'a4' ? A4 : OTHER;
    sheet.scale.set(w, 0.003, d);
    // 왼쪽 안 모서리(고리 옆)를 파일철 안쪽 모서리에 맞춘다
    sheet.position.set(BIND.x - 0.074 + w / 2, 0.3, BIND.z - 0.098 + d / 2);
    sheet.visible = true;
    filed = '';
    phase = 'file';
    pt0 = 0;
    ui?.res.set('', '');
  };
  const fileDone = (): void => {
    phase = '';
    filed = fileKind;
    if (fileKind === 'a4') {
      marker.hide();
      ui?.res.set('ok', T.fileOk);
    } else {
      marker.at(g, [BIND.x - 0.074 + OTHER[0] - 0.012, 0.03, BIND.z - 0.098 + OTHER[1] - 0.012]);
      marker.mesh.rotation.x = -Math.PI / 2;
      ui?.res.set('bad', T.fileBad);
    }
  };

  const startDemo = (): void => {
    ui?.slider.set(1.41);
    r0 = SQ2;
    resetPaper();
    demo = true;
    ui?.res.set('info', T.demo);
    for (let i = 0; i < MAXN; i++) tl.add(i === 0 ? 0.6 : 1.9, fold);
    tl.add(2.0, () => {
      showOverlay(true);
      demo = false;
      ui?.res.set('ok', T.ok);
    });
  };

  const view = frontView(f, 1.6, 1.25, 0.08);
  const exp = new Exp({
    title: PAPER.title,
    line: PAPER.line,
    desc: PAPER.desc,
    note: T.note,
    view,
    orbit: [0.8, 4],
    build: (x, p) => {
      x0 = x;
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        reset();
      });
      p.text(T.how);
      const [foldBtn, overBtn] = row(p.body, [
        [T.fold, fold, true],
        [T.overlay, () => showOverlay()],
        [T.unfold, () => reset()]
      ]);
      const slider = p.slider({
        label: T.ratioLabel,
        min: 1,
        max: 2,
        step: 0.01,
        value: 1.41,
        format: (v) => (Math.abs(v - 1.41) < 0.004 ? T.ratioA : v.toFixed(2)),
        onInput: setRatio
      });
      const meter = p.meter(T.areaLabel);
      const bar = meter.el.querySelector('i') as HTMLElement;
      bar.style.position = 'relative';
      const ticks = el('span');
      ticks.style.cssText = 'position:absolute;inset:0;pointer-events:none';
      for (let k = 1; k <= MAXN; k++) {
        const t = el('span');
        t.style.cssText = `position:absolute;top:-2px;bottom:-2px;width:2px;background:rgba(128,128,128,.9);left:${100 / 2 ** k}%`;
        ticks.appendChild(t);
      }
      bar.appendChild(ticks);
      const count = el('p', 'sc-count');
      p.body.appendChild(count);
      const res = resultLine(p.body);
      p.body.appendChild(el('p', 'sc-sec', T.fileLabel));
      row(p.body, [
        [T.fileA4, () => toFile('a4')],
        [T.fileOther, () => toFile('other')]
      ]);
      row(p.body, [
        [UI.demo, startDemo],
        [
          UI.reset,
          () => {
            slider.set(1.41);
            r0 = SQ2;
            reset();
          }
        ]
      ]);
      const nt = el('p', 'mk-exp-note');
      nt.append(noteEl('exp'), ' ', noteEl('simple'));
      p.body.appendChild(nt);
      ui = { res, meter, ticks, count, slider, foldBtn: foldBtn!, overBtn: overBtn! };
      r0 = SQ2;
      reset();
      stationHook(s.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[s.id], B_COLOR),
    exit: () => {
      r0 = SQ2;
      ui = null;
      reset();
      x0 = null;
      stationHook(s.id, null);
    }
  });
  const hook = {
    state: () => ({
      id: s.id,
      easy,
      demo,
      ratio: +r0.toFixed(4),
      folds: n,
      area: 1 / 2 ** n,
      stages: stages.map((v) => +v.toFixed(4)),
      /** 지금 종이 치수를 실제 mm 로 되돌린 값 */
      mm: [Math.round((a / K) * 1000), Math.round((b / K) * 1000)],
      overlay,
      filed,
      busy: phase !== '' || tl.busy,
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? ''
    }),
    refocus: () => x0 && focusFit(x0, view)
  };
  addStation(c, { id: s.id, title: PAPER.title, pos: standPos(s, 1.0), exp, reach: 2.6, bubbleY: f.top + 1.3, verb: UI.try });
  shape();

  return {
    update(dt, t) {
      tl.update(dt);
      marker.update(t);
      if (!phase) return;
      pt0 += dt;
      if (phase === 'fold') {
        const k = smooth(0, 0.9, pt0);
        pivot.rotation.z = Math.PI * k;
        if (pt0 >= 0.9) folded();
      } else if (phase === 'turn') {
        const k = smooth(0, 0.6, pt0);
        stack.rotation.y = (Math.PI / 2) * k;
        stack.position.x = P.x - (a / 4) * (1 - k);
        stack.position.y = P.y + Math.sin(k * Math.PI) * 0.03;
        if (pt0 >= 0.6) turned();
      } else if (phase === 'file') {
        const k = smooth(0, 0.8, pt0);
        sheet.position.y = 0.3 - (0.3 - 0.0115) * k;
        if (pt0 >= 0.8) fileDone();
      }
    },
    dispose() {
      exp.exit();
      stationHook(s.id, null);
    }
  };
}

/** 넓이 막대 판: A0·A4 치수, 막대(남은 넓이), 쉬움이면 눈금·분수 */
function drawBoard(q: CanvasRenderingContext2D, w: number, h: number, n: number, easy: boolean): void {
  q.fillStyle = '#16242a';
  q.fillRect(0, 0, w, h);
  q.fillStyle = '#2f9aa8';
  q.fillRect(0, 0, w, 8);
  q.fillStyle = '#f4f2ea';
  q.font = `800 30px sans-serif`;
  q.textBaseline = 'middle';
  q.textAlign = 'left';
  q.fillText(Lb.a0size, 22, 42);
  q.fillText(Lb.a4size, 22, 82);
  const x0 = 22;
  const bw = w - 44;
  const y0 = 118;
  const bh = 44;
  q.fillStyle = 'rgba(255,255,255,0.12)';
  q.fillRect(x0, y0, bw, bh);
  q.fillStyle = n === MAXN ? '#ffd25a' : '#6fd3de';
  q.fillRect(x0, y0, bw / 2 ** n, bh);
  if (easy) {
    q.fillStyle = 'rgba(255,255,255,0.75)';
    for (let k = 1; k <= MAXN; k++) q.fillRect(x0 + bw / 2 ** k - 1.5, y0 - 6, 3, bh + 12);
  }
  q.fillStyle = '#f4f2ea';
  q.font = `800 28px sans-serif`;
  q.fillText(`${T.areaLabel}${easy ? ' · ' + fill(T.area, { 분수: FRAC[n]! }) : ''}`, 22, h - 32);
  q.textAlign = 'right';
  q.fillText(fill(T.folds, { 수: n }), w - 22, h - 32);
  q.textAlign = 'left';
}
