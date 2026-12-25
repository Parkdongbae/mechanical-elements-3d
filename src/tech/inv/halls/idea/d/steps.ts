// idea-steps 「문제를 푸는 여섯 걸음」 — 네모 받침 위 여섯 정거장 길. 단순하게 그린 모형이고 크기는 실제와 달라요.
// ㄱ 여섯 걸음 놓기: 걸음 카드를 차례로 놓고 → 한 일 카드를 짝짓고 → 열차가 달려 평가에서 부족하면 앞 걸음으로 돌아가요.
// ㄴ 도면 선 굵기: 물체 선과 설명 선의 굵기를 바꿔 도면을 그려요.
// 글은 data.ts 의 STEPS(N1-063~077, 판정 19). 평가에서 부족하게 나온 칸은 지어낸 보기라 LABEL.made 꼬리표를 함께 보인다.

import * as THREE from 'three';
import { type Ctx, type Frame, type Part, type ResLine, TagBag, Marker, Board, tagSheet, el, row, btn, resultLine, levelRow, setHook, rigid, frontView, box, cyl, canvasTex, plinthFor, photoStand, world, Timeline, ZONE_COLOR } from '../common';
import { LABEL, STEPS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { register, cardBtn, fit, flat } from '../b/kit';

const T = STEPS.exp;
const O = T.order;
/** 정거장 x(모형 좌표) */
const SX = (i: number): number => -1.0 + i * 0.4;
const STEP_ORDER = [4, 1, 5, 0, 3, 2];
const JOB_ORDER = [2, 5, 0, 4, 1, 3];
type Phase = 'place' | 'job' | 'run' | 'eval' | 'back' | 'fixed' | 'again' | 'done';

/** 어둡게 모드: 조명을 새로 달지 않고(관 전체 조명 수 유지) 모형 재질이 제 색으로 은은히 빛나게. 합칠 때 빛 값은 꼭짓점에 실려 그리기 호출이 늘지 않아요 */
export function lit<T extends THREE.Material>(c: Ctx, m: T): T {
  const src = m as unknown as THREE.MeshStandardMaterial;
  if (c.bright || !src.isMeshStandardMaterial || src.emissive.getHex() !== 0) return m;
  return c.P.get(`iv:d:lit:${m.uuid}`, () => {
    const x = src.clone();
    x.emissive.copy(src.color).multiplyScalar(0.3);
    return x as unknown as T;
  });
}

/** 공통 재질 모음의 빛나는 판 */
export function litM(c: Ctx): Ctx['M'] {
  return Object.fromEntries(Object.entries(c.M).map(([k, v]) => [k, lit(c, v as THREE.Material)])) as unknown as Ctx['M'];
}

/** 이 구역 받침: 어둡게 모드에서는 전시 조명을 받는 다른 구역 받침만큼만 은은히 빛나는 재질로 짓는다(그리기 호출은 같다) */
export function litPlinth(c: Ctx, s: Slot): number {
  if (c.bright) return plinthFor(c, s, c.M.glowD);
  const glow = (name: string, m: THREE.Material, hex: number): THREE.MeshStandardMaterial =>
    c.P.get(`iv:d:${name}`, () => {
      const x = (m as THREE.MeshStandardMaterial).clone();
      x.emissive.setHex(hex);
      return x;
    });
  const M = { ...c.M, plinth: glow('plinth', c.M.plinth, 0x211b15), plinthTop: glow('plinthTop', c.M.plinthTop, 0x3a3027) } as Ctx['M'];
  return plinthFor({ ...c, M }, s, c.M.glowD);
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = litM(c);
  const color = ZONE_COLOR[s.zone];
  const top = litPlinth(c, s);
  const g = new THREE.Group();
  g.position.set(s.pos[0], top, s.pos[1]);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const f: Frame = { top, fx: Math.sin(s.yaw), fz: Math.cos(s.yaw), g };
  tags.add(STEPS.title, world(f, [0, 1.68, -0.72]), { yaw: s.yaw, color });
  tags.add(STEPS.part, world(f, [0, 1.52, -0.72]), { yaw: s.yaw, color });
  photoStand(c, s);

  // ═══ 정적: 길·정거장·도면 판·판지 시제품·평가 저울 받침 ═══
  const fixed = new THREE.Group();
  fixed.position.copy(g.position);
  fixed.rotation.copy(g.rotation);
  for (const z of [0.07, 0.19]) fixed.add(box(M.steel, [2.36, 0.016, 0.018], [0, 0.02, z]));
  for (let x = -1.14; x <= 1.15; x += 0.12) fixed.add(box(M.woodDark, [0.035, 0.012, 0.18], [x, 0.006, 0.13]));
  for (let i = 0; i < 6; i++) fixed.add(box(M.blue, [0.32, 0.03, 0.1], [SX(i), 0.015, -0.03]), box(M.white, [0.32, 0.008, 0.02], [SX(i), 0.034, 0.01]));
  // 도면 판(기울인 종이): 굵은 물체 선 + 가는 설명 선
  const sheet = new THREE.Group();
  sheet.position.set(0.16, 0.12, 0.5);
  sheet.rotation.x = -0.5;
  sheet.add(box(M.card, [0.32, 0.22, 0.012], [0, 0, 0]));
  for (const [w, h, x, y] of [
    [0.15, 0.016, -0.04, 0.055],
    [0.15, 0.016, -0.04, -0.055],
    [0.016, 0.12, -0.11, 0],
    [0.016, 0.12, 0.03, 0],
    [0.11, 0.004, 0.085, 0.02],
    [0.004, 0.05, 0.14, 0.045]
  ] as const)
    sheet.add(box(M.ink, [w, h, 0.006], [x, y, 0.008]));
  flat(fixed, sheet);
  fixed.add(box(M.woodDark, [0.32, 0.03, 0.14], [0.16, 0.015, 0.52]));
  // 판지 시제품(뚜껑 있는 통)
  const board0 = lit(c, c.P.get('iv:cardboard', () => new THREE.MeshStandardMaterial({ color: 0xb98d55, roughness: 0.95 })));
  fixed.add(box(board0, [0.2, 0.14, 0.16], [0.6, 0.07, 0.52]), box(board0, [0.22, 0.03, 0.18], [0.6, 0.156, 0.52]), box(M.ink, [0.06, 0.06, 0.004], [0.6, 0.075, 0.603]));
  fixed.add(box(M.woodDark, [0.52, 0.04, 0.12], [1.04, 0.02, 0.52]));
  flat(c.statics, fixed);

  // 부품 이름표(작게, 앞쪽에 눕혀 모형을 가리지 않게)
  const low = (text: string, x: number, y: number, z: number): { text: string; pos: [number, number, number]; pitch: number; color: number } => ({ text, pos: [x, y, z], pitch: 0.7, color });
  g.add(
    tagSheet(
      [
        low(STEPS.tags.stops, -0.95, 0.05, 0.52),
        low(STEPS.tags.card, -0.98, 0.37, -0.24),
        low(STEPS.tags.back, 0.6, 0.62, -0.44),
        low(STEPS.tags.drawing, 0.16, 0.035, 0.74),
        low(STEPS.tags.proto, 0.6, 0.035, 0.74),
        low(STEPS.tags.scale, 1.06, 0.035, 0.74)
      ],
      0.047
    )
  );

  // 걸음 카드 여섯 장(그림 한 장 아틀라스, 한 메시) — 열리면 일어선다
  const atlas = canvasTex(768, 128, (q) => {
    for (let i = 0; i < 6; i++) {
      const x = i * 128;
      q.fillStyle = '#fffaf0';
      q.fillRect(x, 0, 128, 128);
      q.fillStyle = '#4a78c8';
      q.fillRect(x, 0, 128, 14);
      q.strokeStyle = '#2a241e';
      q.fillStyle = '#2a241e';
      q.lineWidth = 8;
      q.lineCap = 'round';
      q.beginPath();
      const cx = x + 64;
      if (i === 0) {
        // 살펴볼 문제: 물음표
        q.font = `900 88px ${FONT}`;
        q.textAlign = 'center';
        q.textBaseline = 'middle';
        q.fillText('?', cx, 74);
      } else if (i === 1) {
        q.arc(cx - 10, 60, 28, 0, Math.PI * 2);
        q.moveTo(cx + 10, 80);
        q.lineTo(cx + 36, 106);
      } else if (i === 2) {
        for (const [dx, dy] of [
          [-28, 50],
          [28, 50],
          [0, 92]
        ] as const) {
          q.moveTo(cx + dx + 15, dy);
          q.arc(cx + dx, dy, 15, 0, Math.PI * 2);
        }
      } else if (i === 3) {
        q.rect(cx - 38, 42, 56, 56);
        q.moveTo(cx + 8, 100);
        q.lineTo(cx + 40, 46);
      } else if (i === 4) {
        q.rect(cx - 34, 58, 68, 48);
        q.moveTo(cx - 40, 46);
        q.lineTo(cx + 40, 46);
      } else {
        q.moveTo(cx - 36, 70);
        q.lineTo(cx - 10, 98);
        q.lineTo(cx + 40, 40);
      }
      q.stroke();
    }
  });
  const cardGeo = new THREE.BufferGeometry();
  const cPos = new Float32Array(6 * 4 * 3);
  const cUv: number[] = [];
  const cIdx: number[] = [];
  for (let i = 0; i < 6; i++) {
    cUv.push(i / 6, 0, (i + 1) / 6, 0, i / 6, 1, (i + 1) / 6, 1);
    const k = i * 4;
    cIdx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  cardGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
  cardGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cUv, 2));
  cardGeo.setIndex(cIdx);
  const cards = new THREE.Mesh(cardGeo, new THREE.MeshBasicMaterial({ map: atlas, color: 0xe0e0e0, side: THREE.DoubleSide, toneMapped: false }));
  cards.frustumCulled = false;
  g.add(cards);
  const openK = [0, 0, 0, 0, 0, 0];
  const setCards = (): void => {
    for (let i = 0; i < 6; i++) {
      // 0 = 뒤로 누움, 1 = 일어섬
      const a = (1 - openK[i]!) * 1.5;
      const y = 0.012 + Math.cos(a) * 0.3;
      const z = -0.2 - Math.sin(a) * 0.3;
      const x0 = SX(i) - 0.14;
      const x1 = SX(i) + 0.14;
      cPos.set([x0, 0.012, -0.2, x1, 0.012, -0.2, x0, y, z, x1, y, z], i * 12);
    }
    cardGeo.attributes.position!.needsUpdate = true;
  };
  setCards();

  // 열차
  const train = new THREE.Group();
  train.add(box(M.red, [0.19, 0.075, 0.11], [0.015, 0.09, 0]), box(M.orange, [0.08, 0.075, 0.11], [-0.05, 0.16, 0]), box(M.ink, [0.1, 0.018, 0.125], [-0.05, 0.205, 0]), cyl(M.ink, 0.022, 0.06, [0.07, 0.155, 0], 'y', 10), box(M.steelDark, [0.22, 0.025, 0.09], [0, 0.05, 0]));
  for (const x of [-0.065, 0.07]) for (const z of [-0.06, 0.06]) train.add(cyl(M.rubber, 0.028, 0.016, [x, 0.056, z], 'z', 12));
  rigid([train]);
  train.position.set(SX(0), 0, 0.13);
  g.add(train);

  // 되돌아가는 화살표(6 → 4)
  const arrowM = new THREE.MeshStandardMaterial({ color: 0xe07b39, emissive: 0x3a1a04, roughness: 0.5 });
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(SX(5), 0.38, -0.44), new THREE.Vector3((SX(5) + SX(3)) / 2, 0.72, -0.44), new THREE.Vector3(SX(3), 0.41, -0.44));
  const arrow = new THREE.Group();
  arrow.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.016, 6, false), arrowM));
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 10), arrowM);
  head.position.copy(curve.getPoint(1));
  head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangent(1).normalize());
  arrow.add(head);
  for (const x of [SX(5), SX(3)]) arrow.add(cyl(arrowM, 0.008, 0.39, [x, 0.195, -0.44], 'y', 6));
  g.add(arrow);
  rigid([arrow]);
  const arrowMesh = arrow.children[0] as THREE.Mesh;

  // 평가 저울 다섯 칸
  const cells = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), new THREE.MeshBasicMaterial({ toneMapped: false }), 5);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 5; i++) cells.setMatrixAt(i, m4.makeTranslation(0.85 + i * 0.096, 0.082, 0.52));
  cells.frustumCulled = false;
  g.add(cells);
  const cOff = new THREE.Color(0x55524c);
  const cOk = new THREE.Color(0x46b96a);
  const cBad = new THREE.Color(0xe05040);

  // ═══ 상태 ═══
  let tab = 0;
  let easy = true;
  let phase: Phase = 'place';
  let n = 0;
  let m = 0;
  let miss = -1;
  let pos = 0;
  let goals: number[] = [];
  let onArrive: (() => void) | null = null;
  let idle = true;
  let clock = 0;
  let fast = 1;
  let demo = false;
  let objW = 3;
  let noteW = 3;
  let compare = false;
  const marker = new Marker(0.12);
  const tl = new Timeline();
  let ui: { res: ResLine; host: HTMLElement; tabs: { set(i: number): void }; level: { set(i: number): void }; levelSeg: HTMLElement; levelHelp: HTMLElement } | null = null;

  const drawing = (q: CanvasRenderingContext2D, ox: number, scale: number, ow: number, nw: number): void => {
    q.save();
    q.translate(ox, 0);
    q.strokeStyle = '#1f1b17';
    q.lineCap = 'round';
    q.lineJoin = 'round';
    // 물체: 뚜껑 있는 그릇
    q.lineWidth = ow * 4;
    q.beginPath();
    q.moveTo(-150 * scale, 170);
    q.lineTo(150 * scale, 170);
    q.lineTo(120 * scale, 370);
    q.lineTo(-120 * scale, 370);
    q.closePath();
    q.moveTo(-175 * scale, 170);
    q.lineTo(-160 * scale, 130);
    q.lineTo(160 * scale, 130);
    q.lineTo(175 * scale, 170);
    q.stroke();
    // 설명 선과 부호
    q.lineWidth = nw * 4;
    for (const [x0, y0, x1, y1, t] of [
      [70, 130, 235, 80, '1'],
      [128, 290, 250, 320, '2']
    ] as const) {
      q.beginPath();
      q.moveTo(x0 * scale, y0);
      q.lineTo(x1 * scale, y1);
      q.stroke();
      q.fillStyle = '#1f1b17';
      q.font = `800 44px ${FONT}`;
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.fillText(t, x1 * scale + 28, y1);
    }
    q.restore();
  };

  const board = new Board(
    1280,
    480,
    2.2,
    0.825,
    (q, w, h) => {
      q.fillStyle = '#fbf5e8';
      roundRect(q, 0, 0, w, h, 24);
      q.fill();
      q.textBaseline = 'middle';
      q.textAlign = 'center';
      if (tab === 1) {
        if (compare) {
          drawing(q, w * 0.25, 0.85, 3, 3);
          drawing(q, w * 0.73, 0.85, 6, 2);
          q.fillStyle = '#c8483a';
          q.font = `900 46px ${FONT}`;
          q.fillText(`${T.line.obj} 3 · ${T.line.note} 3`, w * 0.25, 430);
          q.fillStyle = '#2f7d55';
          q.fillText(`${T.line.obj} 6 · ${T.line.note} 2`, w * 0.74, 430);
          q.fillStyle = '#d9cbb0';
          q.fillRect(w / 2 - 3, 30, 6, h - 60);
        } else {
          drawing(q, w * 0.46, 1.25, objW, noteW);
          q.fillStyle = '#2a241e';
          q.font = `900 46px ${FONT}`;
          q.fillText(`${T.line.obj} ${objW}`, w * 0.27, 440);
          q.fillText(`${T.line.note} ${noteW}`, w * 0.73, 440);
        }
        return;
      }
      for (let i = 0; i < 6; i++) {
        const x = 8 + i * 211;
        const placed = i < n;
        q.fillStyle = placed ? '#e4ecfa' : '#ece2cc';
        roundRect(q, x, 12, 205, 340, 18);
        q.fill();
        const cur = (phase === 'place' && i === n) || (phase === 'job' && i === m);
        const train1 = phase !== 'place' && phase !== 'job' && Math.round(pos) === i;
        if (cur || train1) {
          q.lineWidth = 9;
          q.strokeStyle = '#e8a018';
          roundRect(q, x + 4, 16, 197, 332, 15);
          q.stroke();
        }
        if (easy) {
          q.fillStyle = '#4a78c8';
          q.font = `900 46px ${FONT}`;
          q.fillText(String(i + 1), x + 102, 52);
        }
        if (placed) {
          q.fillStyle = '#2a241e';
          fit(q, O.steps[i]!, x + 102, 134, 188, 38, 3);
        }
        if (i < m) {
          q.fillStyle = '#2f6b48';
          fit(q, O.jobs[i]!, x + 102, 270, 188, 30, 4);
        }
      }
      if (phase === 'place' || phase === 'job' || phase === 'run') return;
      O.criteria.forEach((t, i) => {
        const x = 20 + i * 250;
        const bad = i === O.lackAt && phase !== 'again' && phase !== 'done';
        q.fillStyle = bad ? '#e05040' : '#3f9e6e';
        roundRect(q, x, 362, 236, 66, 16);
        q.fill();
        q.fillStyle = '#fffaf0';
        q.font = `900 42px ${FONT}`;
        q.fillText(t, x + 118, 397);
      });
      q.fillStyle = '#6b5a45';
      q.font = `800 30px ${FONT}`;
      q.fillText(LABEL.made, w / 2, 454);
    },
    0.9
  );
  board.mesh.position.set(0, 1.0, -0.72);
  g.add(board.mesh);
  for (const x of [-0.95, 0.95]) g.add(box(M.woodDark, [0.05, 1.0, 0.04], [x, 0.5, -0.75]));
  // 판 기둥은 움직이지 않으니 정적 묶음으로
  {
    const posts = new THREE.Group();
    posts.position.copy(g.position);
    posts.rotation.copy(g.rotation);
    for (const o of g.children.slice(-2)) posts.add(o);
    flat(c.statics, posts);
  }

  const paintCells = (): void => {
    const on = tab === 0 && (phase === 'eval' || phase === 'back' || phase === 'fixed' || phase === 'again' || phase === 'done');
    for (let i = 0; i < 5; i++) cells.setColorAt(i, !on ? cOff : i === O.lackAt && phase !== 'again' && phase !== 'done' ? cBad : cOk);
    cells.instanceColor!.needsUpdate = true;
  };

  const paint = (): void => {
    paintCells();
    board.redraw();
    if (!ui) return;
    const h = ui.host;
    h.replaceChildren();
    ui.levelSeg.style.display = ui.levelHelp.style.display = tab === 0 ? '' : 'none';
    if (tab === 1) {
      const slider = (label: string, v: number, set: (v: number) => void): void => {
        const lab = el('label', 'iv-count', `${label}: ${v}`);
        const r = el('input', 'iv-input');
        r.type = 'range';
        r.min = '1';
        r.max = '6';
        r.step = '1';
        r.value = String(v);
        r.setAttribute('aria-label', label);
        r.addEventListener('input', () => {
          set(Number(r.value));
          lab.textContent = `${label}: ${r.value}`;
          compare = false;
          ui?.res.set('', '');
          board.redraw();
        });
        h.append(lab, r);
      };
      slider(T.line.obj, objW, (v) => (objW = v));
      slider(T.line.note, noteW, (v) => (noteW = v));
      btn(h, T.line.draw, judge, true);
      return;
    }
    const list = el('div', 'iv-cards');
    if (phase === 'place') {
      h.appendChild(el('p', 'mk-exp-note', O.pickStep));
      h.appendChild(el('div', 'iv-sec', STEPS.tags.card));
      for (const i of STEP_ORDER) {
        if (i < n) continue;
        cardBtn(list, easy ? `${i + 1}. ${O.steps[i]}` : O.steps[i]!, i === miss ? 'bad' : '', () => place(i));
      }
      h.appendChild(list);
    } else if (phase === 'job') {
      h.appendChild(el('p', 'mk-exp-note', O.pickJob));
      h.appendChild(el('div', 'iv-sec', `${O.jobCards} — ${O.steps[m]}`));
      for (const j of JOB_ORDER) {
        if (j < m) continue;
        cardBtn(list, O.jobs[j]!, j === miss ? 'bad' : '', () => job(j));
      }
      h.appendChild(list);
    } else if (phase === 'eval') {
      h.appendChild(noteEl(LABEL.made));
      row(h, [
        [UI.finish, finish],
        [O.goBack, goBack, true]
      ]);
    } else if (phase === 'fixed') {
      btn(h, O.again, again, true);
    }
    h.appendChild(el('p', 'iv-tip', `${O.fourNote} ${O.four.join(' → ')}`));
  };

  const go = (to: number[], done?: () => void): void => {
    goals = to;
    onArrive = done ?? null;
  };
  const place = (i: number): void => {
    if (phase !== 'place' || i < n) return;
    idle = false;
    if (i !== n) {
      miss = i;
      // 실행하기(4)를 구체화하기(3)보다 먼저 놓으려 할 때
      if (i === 4 && n <= 3) {
        ui?.res.set('bad', O.makeEarly.what, O.makeEarly.why);
        go([n]);
        marker.at(g, [SX(n), 0.13, 0.22]);
      } else ui?.res.set('bad', O.wrongStep.what, O.wrongStep.why);
      paint();
      return;
    }
    miss = -1;
    marker.hide();
    n++;
    ui?.res.set('info', O.steps[i]!);
    go([i]);
    if (n === 6) {
      phase = 'job';
      go([0]);
      ui?.res.set('info', O.pickJob);
    }
    paint();
  };
  const job = (j: number): void => {
    if (phase !== 'job' || j < m) return;
    if (j !== m) {
      miss = j;
      ui?.res.set('bad', O.wrongJob.what, O.wrongJob.why);
      marker.at(g, [SX(m), 0.13, 0.22]);
      paint();
      return;
    }
    miss = -1;
    marker.hide();
    m++;
    ui?.res.set('info', `${O.steps[j]}: ${O.jobs[j]}`);
    if (m < 6) go([m - 1]);
    else {
      phase = 'run';
      ui?.res.set('info', O.running);
      go([0, 5], () => {
        phase = 'eval';
        ui?.res.set('info', O.lack);
        paint();
      });
    }
    paint();
  };
  const back = (): void => {
    phase = 'back';
    go([3], () => {
      phase = 'fixed';
      paint();
    });
    paint();
  };
  const finish = (): void => {
    if (phase !== 'eval') return;
    ui?.res.set('bad', O.endEarly.what, O.endEarly.why);
    marker.at(g, [SX(3), 0.13, 0.22]);
    back();
  };
  const goBack = (): void => {
    if (phase !== 'eval') return;
    ui?.res.set('info', O.endEarly.why);
    back();
  };
  const again = (): void => {
    if (phase !== 'fixed') return;
    marker.hide();
    phase = 'run';
    ui?.res.set('info', O.again);
    go([5], () => {
      phase = 'done';
      ui?.res.set('ok', O.ok);
      paint();
    });
    paint();
  };
  const judge = (): void => {
    compare = false;
    if (objW >= noteW * 2) {
      marker.hide();
      ui?.res.set('ok', T.line.ok);
    } else {
      const r = objW > noteW ? T.line.under : T.line.same;
      ui?.res.set('bad', r.what, r.why);
    }
    board.redraw();
  };

  const clear = (): void => {
    tl.cancel();
    demo = false;
    phase = 'place';
    n = 0;
    m = 0;
    miss = -1;
    goals = [];
    onArrive = null;
    pos = 0;
    openK.fill(0);
    objW = 3;
    noteW = 3;
    compare = false;
    marker.hide();
    ui?.res.set('', '');
  };
  const reset = (): void => {
    clear();
    idle = false;
    paint();
  };
  const setTab = (i: number): void => {
    clear();
    tab = i;
    idle = false;
    ui?.tabs.set(i);
    paint();
  };
  const runDemo = (): void => {
    reset();
    demo = true;
    if (tab === 1) {
      compare = true;
      ui?.res.set('info', T.line.ok);
      paint();
      demo = false;
      return;
    }
    ui?.res.set('info', T.demo);
    for (let i = 0; i < 6; i++) tl.add(0.45, () => place(i));
    for (let i = 0; i < 6; i++) tl.add(0.55, () => job(i));
    tl.add(6.5, () => {
      ui?.res.set('info', T.demo);
      back();
    });
    tl.add(2.4, again);
    tl.add(2.4, () => (demo = false));
  };
  const level = (i: number): void => {
    easy = i === 0;
    ui?.level.set(i);
    paint();
  };

  const hook = {
    state: () => ({ tab, easy, phase, n, m, pos: +pos.toFixed(2), objW, noteW, demo, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '' }),
    tab: setTab,
    place,
    job,
    level,
    demo: runDemo,
    reset,
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    }
  };

  // 말풍선은 제목 이름표 위에
  const exp = register(c, s, { ...f, top: top + 0.7 }, {
    title: STEPS.title,
    line: STEPS.line,
    desc: STEPS.desc,
    view: frontView(f, 2.8, 2.0, 0.62),
    build: (_x, p) => {
      const tabs = p.choices(T.tabs, (i) => setTab(i));
      const lv = levelRow(p, O.easy, O.normal, (e) => level(e ? 0 : 1));
      const levelHelp = p.body.lastElementChild as HTMLElement;
      const levelSeg = levelHelp.previousElementSibling as HTMLElement;
      const res = resultLine(p.body);
      const host = el('div');
      p.body.appendChild(host);
      row(p.body, [
        [UI.demo, runDemo],
        [UI.reset, reset]
      ]);
      ui = { res, host, tabs, level: lv, levelSeg, levelHelp };
      tab = 0;
      easy = true;
      reset();
      setHook('__ideaSteps', hook);
    },
    update: (dt) => {
      tl.update(dt * fast);
    },
    exit: () => {
      ui = null;
      clear();
      tab = 0;
      easy = true;
      idle = true;
      paint();
      setHook('__ideaSteps', null);
    }
  });
  paint();

  let shown = -1;
  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      clock += dt;
      marker.update(t);
      if (idle) {
        // 둘러볼 때: 여섯 정거장을 지나 4번으로 되돌아갔다가 다시
        const u = (clock * 0.7) % 10;
        pos = u < 5 ? u : u < 5.8 ? 5 : u < 7.8 ? 5 - (u - 5.8) : u < 9.8 ? 3 + (u - 7.8) : 5;
        for (let i = 0; i < 6; i++) openK[i] = Math.min(1, Math.max(0, openK[i]! + (pos >= i - 0.2 ? dt : -dt) * 3));
      } else {
        if (goals.length) {
          const to = goals[0]!;
          const d = to - pos;
          const step = dt * 2.4;
          if (Math.abs(d) <= step) {
            pos = to;
            goals.shift();
            if (!goals.length) {
              const done = onArrive;
              onArrive = null;
              done?.();
            }
          } else pos += Math.sign(d) * step;
        }
        for (let i = 0; i < 6; i++) openK[i] = Math.min(1, Math.max(0, openK[i]! + (i < m ? dt : -dt) * 3));
      }
      train.position.x = SX(pos);
      setCards();
      const returning = phase === 'back' || (idle && (clock * 0.7) % 10 >= 5.8 && (clock * 0.7) % 10 < 7.8);
      arrowM.emissiveIntensity = returning ? 3 + 2 * Math.sin(t * 9) : 1;
      arrowMesh.visible = true;
      const at = Math.round(pos);
      if (ui && tab === 0 && at !== shown && phase !== 'place' && phase !== 'job') {
        shown = at;
        board.redraw();
      }
    },
    dispose() {
      exp.exit();
      setHook('__ideaSteps', null);
    }
  };
}
