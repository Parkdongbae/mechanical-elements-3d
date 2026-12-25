// meaning-fields 「기술의 다섯 갈래와 합쳐지는 기술」(작업자) — 받침 위 「다섯 문이 있는 홀」 작은 모형.
// 앞벽에 문 다섯(제조·수송·건설·정보 통신·생명), 문 뒤에 지붕 없는 방 다섯, 뒤쪽 위에 「합쳐지는 방」(제조 방에서 정보 통신 방 위까지 이어진 다락).
// 방 안쪽 벽과 합쳐지는 방 안쪽은 한 장의 그림판(Board) — 문이 열리면 그 방에 불이 켜지고, 인공지능 로봇을 두 문에 모두 걸면
// 두 방에서 합쳐지는 방으로 빛줄이 이어지고 작은 로봇이 나타난다.
// 체험: 카드 고르기 → 문 누르기(창의 문 단추 또는 3D 문). 틀리면 붉은 고리 + 까닭. 「끝내기」에서 로봇을 한 문에만 걸었으면 robotOne.
// 글은 data.ts 의 FIELDS(V1-008~017).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Board, Exp, Marker, Timeline, el, resultLine, levelRow, row, infoInto, setHook, pickOn, smooth, A_COLOR } from '../common';
import { FIELDS, STATIONS, UI, fill as fillT } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { frame, part, frontView, box, buttons, setSmall, shake, ensureExtraCss } from './base';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const T = FIELDS.exp;
type Door = keyof typeof FIELDS.doors;
const DOORS: Door[] = ['make', 'move', 'build', 'info', 'life'];
const DX: Record<Door, number> = { make: -1.0, move: -0.5, build: 0, info: 0.5, life: 1.0 };
const DW = 0.3;
const DH = 0.4;
const WALL_H = 0.5;
const BACK_Z = -0.6;
/** 합쳐지는 방(다락) x 범위·높이 */
const MIX_X: [number, number] = [-1.2, 0.7];
const MIX_Y: [number, number] = [0.52, 0.8];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, FIELDS.title, 1.35);
  const { g, sg } = f;
  const M = c.M;

  // ── 정적: 홀 바닥, 앞벽(문 구멍 다섯), 방 칸막이, 합쳐지는 방 틀 ──
  sg.add(box(M.plaster, [2.56, 0.02, 0.9], [0, 0.01, -0.18]));
  const xs: number[] = [-1.27];
  for (const d of DOORS) xs.push(DX[d] - DW / 2 - 0.01, DX[d] + DW / 2 + 0.01);
  xs.push(1.27);
  for (let i = 0; i < xs.length; i += 2) {
    const a = xs[i]!;
    const b = xs[i + 1]!;
    sg.add(box(M.terra, [b - a, WALL_H, 0.04], [(a + b) / 2, WALL_H / 2 + 0.02, 0]));
  }
  for (const d of DOORS) sg.add(box(M.terra, [DW + 0.02, WALL_H - DH - 0.02, 0.04], [DX[d], (DH + 0.02 + WALL_H) / 2 + 0.02, 0]));
  sg.add(box(M.woodDark, [2.6, 0.03, 0.06], [0, WALL_H + 0.035, 0]));
  for (const xx of [-1.25, -0.75, -0.25, 0.25, 0.75, 1.25]) sg.add(box(M.plaster, [0.025, WALL_H, -BACK_Z], [xx, WALL_H / 2 + 0.02, BACK_Z / 2]));
  // 합쳐지는 방: 바닥판·지붕·양 옆벽(앞은 트여 안이 보인다)
  const mw = MIX_X[1] - MIX_X[0];
  const mx = (MIX_X[0] + MIX_X[1]) / 2;
  sg.add(box(M.woodDark, [mw, 0.025, 0.2], [mx, MIX_Y[0], BACK_Z + 0.1]));
  sg.add(box(M.terra, [mw + 0.04, 0.025, 0.24], [mx, MIX_Y[1], BACK_Z + 0.12]));
  for (const xx of MIX_X) sg.add(box(M.terra, [0.025, MIX_Y[1] - MIX_Y[0], 0.22], [xx, (MIX_Y[0] + MIX_Y[1]) / 2, BACK_Z + 0.11]));

  // ── 움직이는 것 ──
  // 안쪽 벽 그림판(방 다섯 + 합쳐지는 방). 판 꼭대기 = 합쳐지는 방 지붕
  const lit: Record<Door, boolean> = { make: false, move: false, build: false, info: false, life: false };
  let mixOn = false;
  const BW = 2.5;
  const BH = MIX_Y[1];
  const board = new Board(1024, 328, BW, BH, (gc, w, h) => drawBack(gc, w, h, lit, mixOn, c.bright));
  board.mesh.position.set(0, BH / 2 + 0.02, BACK_Z + 0.005);
  g.add(board.mesh);
  // 문 다섯(경첩 = 왼쪽 끝)
  const doorGeo = (() => {
    const a = new THREE.BoxGeometry(DW, DH, 0.02);
    a.translate(DW / 2, DH / 2, 0);
    const k = new THREE.SphereGeometry(0.014, 8, 6);
    k.translate(DW - 0.04, DH * 0.48, 0.016);
    const p = new THREE.BoxGeometry(DW * 0.7, DH * 0.32, 0.006);
    p.translate(DW / 2, DH * 0.72, 0.012);
    return mergeGeometries([a, k, p].map((x) => x.toNonIndexed()), false)!;
  })();
  const doors = {} as Record<Door, THREE.Mesh>;
  const doorK: Record<Door, number> = { make: 0, move: 0, build: 0, info: 0, life: 0 };
  const jig: Record<Door, number> = { make: 0, move: 0, build: 0, info: 0, life: 0 };
  for (const d of DOORS) {
    const m = new THREE.Mesh(doorGeo, M.woodDark);
    m.position.set(DX[d] - DW / 2, 0.02, 0.0);
    m.userData.door = d;
    g.add(m);
    doors[d] = m;
  }
  // 작은 로봇(합쳐지는 방 안, 두 문이 이어지면 나타남)
  const robot = (() => {
    const list: THREE.BufferGeometry[] = [];
    const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number): void => {
      geo.translate(x, y, z);
      list.push(geo.index ? geo.toNonIndexed() : geo);
    };
    add(new THREE.BoxGeometry(0.08, 0.09, 0.06), 0, 0.075, 0);
    add(new THREE.BoxGeometry(0.06, 0.05, 0.05), 0, 0.15, 0);
    add(new THREE.CylinderGeometry(0.004, 0.004, 0.04, 5), 0, 0.195, 0);
    add(new THREE.BoxGeometry(0.02, 0.07, 0.02), -0.055, 0.075, 0);
    add(new THREE.BoxGeometry(0.02, 0.07, 0.02), 0.055, 0.075, 0);
    add(new THREE.BoxGeometry(0.022, 0.035, 0.024), -0.022, 0.016, 0);
    add(new THREE.BoxGeometry(0.022, 0.035, 0.024), 0.022, 0.016, 0);
    return new THREE.Mesh(mergeGeometries(list, false)!, M.steel);
  })();
  robot.position.set(-0.25, MIX_Y[0] + 0.012, BACK_Z + 0.1);
  robot.visible = false;
  g.add(robot);

  // ── 이름표 ──
  for (const d of DOORS) part(f, FIELDS.doors[d], [DX[d], WALL_H + 0.1, 0.03]);
  part(f, FIELDS.mixRoom, [mx, MIX_Y[1] + 0.08, BACK_Z + 0.12]);
  f.done();

  const marker = new Marker(0.08);
  const tl = new Timeline();

  // ── 상태 ──
  type CardId = (typeof T.cards)[number]['id'] | 'robot';
  const CARD = new Map(T.cards.map((k): [CardId, (typeof T.cards)[number]] => [k.id, k]));
  let easy = true;
  let sel: CardId | null = null;
  const hung = new Map<CardId, Door>();
  const robotAt = new Set<Door>();
  let demo = false;
  let ui: { res: ReturnType<typeof resultLine>; cards: Map<string, HTMLButtonElement>; bins: Map<string, HTMLButtonElement> } | null = null;

  const allFive = (): boolean => T.cards.every((k) => hung.has(k.id as CardId));
  const robotDoors = T.robotDoors as Door[];
  const paint = (): void => {
    board.redraw();
    if (!ui) return;
    for (const [id, b] of ui.cards) {
      const cid = id as CardId;
      const isDone = cid === 'robot' ? robotAt.size === 2 : hung.has(cid);
      b.classList.toggle('sel', cid === sel);
      b.classList.toggle('done', isDone);
      if (cid === 'robot') setSmall(b, robotAt.size ? fillT(T.hungAt, { 문: [...robotAt].map((d) => FIELDS.doors[d]).join(' · ') }) : '');
      else setSmall(b, hung.has(cid) ? fillT(T.hungAt, { 문: FIELDS.doors[hung.get(cid)!] }) : '');
    }
    const want: Door[] = !easy || !sel ? [] : sel === 'robot' ? robotDoors.filter((d) => !robotAt.has(d)) : [CARD.get(sel)!.door as Door];
    for (const [id, b] of ui.bins) {
      b.classList.toggle('blink', want.includes(id as Door));
      b.classList.toggle('good', lit[id as Door]);
    }
  };
  const openDoor = (d: Door): void => {
    lit[d] = true;
  };
  const resetAll = (): void => {
    tl.cancel();
    demo = false;
    sel = null;
    hung.clear();
    robotAt.clear();
    for (const d of DOORS) {
      lit[d] = false;
      jig[d] = 0;
    }
    mixOn = false;
    marker.hide();
    ui?.res.set('info', T.pick);
    paint();
  };
  const pickCard = (id: string): void => {
    if (id !== 'robot' && !CARD.has(id as CardId)) return;
    const cid = id as CardId;
    if (cid !== 'robot' && hung.has(cid)) return;
    if (cid === 'robot' && robotAt.size === 2) return;
    sel = cid;
    marker.hide();
    paint();
  };
  const wrongAt = (d: Door): void => {
    marker.at(g, [DX[d], DH * 0.55, 0.08]);
    jig[d] = 0.6;
    shake(ui?.bins.get(d));
    if (sel) shake(ui?.cards.get(sel));
  };
  const doneLine = (): string => (robotAt.size === 2 ? `${T.success} ${T.successMix}` : `${T.success} ${T.robotMore}`);
  const hang = (door: string): void => {
    if (!DOORS.includes(door as Door)) return;
    const d = door as Door;
    if (!sel) {
      ui?.res.set('info', T.pick);
      return;
    }
    marker.hide();
    if (sel === 'robot') {
      if (!robotDoors.includes(d)) {
        ui?.res.set('bad', T.robotWrong);
        wrongAt(d);
        return;
      }
      robotAt.add(d);
      openDoor(d);
      if (robotAt.size === 2) {
        mixOn = true;
        sel = null;
        ui?.res.set('ok', allFive() ? `${T.success} ${T.successMix}` : T.successMix);
      } else ui?.res.set('info', fillT(T.hungAt, { 문: FIELDS.doors[d] }));
      paint();
      return;
    }
    const card = CARD.get(sel)!;
    if (card.door !== d) {
      ui?.res.set('bad', fillT(T.wrong, { 문뜻: T.defs[d], 맞는문: FIELDS.doors[card.door as Door] }));
      wrongAt(d);
      return;
    }
    hung.set(sel, d);
    openDoor(d);
    sel = null;
    if (allFive()) ui?.res.set('ok', doneLine());
    else ui?.res.set('info', fillT(T.hungAt, { 문: FIELDS.doors[d] }));
    paint();
  };
  const finish = (): void => {
    marker.hide();
    if (!allFive()) {
      ui?.res.set('info', T.pick);
      return;
    }
    if (robotAt.size === 1) {
      const miss = robotDoors.find((d) => !robotAt.has(d))!;
      ui?.res.set('bad', T.robotOne);
      marker.at(g, [DX[miss], DH * 0.55, 0.08]);
      jig[miss] = 0.6;
      return;
    }
    if (robotAt.size === 0) {
      ui?.res.set('info', T.robotMore);
      return;
    }
    ui?.res.set('ok', doneLine());
  };
  const startDemo = (): void => {
    resetAll();
    demo = true;
    const dm = T.demo;
    ui?.res.set('info', dm[0]!);
    tl.add(0.6, () => pickCard('make'));
    tl.add(0.8, () => {
      hang('make');
      ui?.res.set('info', dm[1]!);
    });
    tl.add(1.6, () => {
      pickCard('robot');
      ui?.res.set('info', dm[2]!);
    });
    tl.add(0.8, () => {
      hang('info');
      ui?.res.set('info', dm[2]!);
    });
    tl.add(0.8, () => {
      hang('make');
      ui?.res.set('info', dm[3]!);
    });
    for (const k of T.cards) {
      if (k.id === 'make') continue;
      tl.add(0.5, () => pickCard(k.id));
      tl.add(0.4, () => hang(k.door));
    }
    tl.add(0.6, () => {
      demo = false;
      finish();
    });
  };

  let unpick: (() => void) | null = null;
  const view = frontView(f, 2.9, 1.75, 0.3, 0.42, 0.42);
  const exp = new Exp({
    title: FIELDS.title,
    line: FIELDS.line,
    desc: FIELDS.desc,
    view,
    orbit: [1.0, 4.4],
    build: (_x: ExperienceCtx, p) => {
      ensureExtraCss();
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      p.text(T.pick, 'mn-sec');
      const cards = buttons(p.body, 'mn-cards', [...T.cards.map((k) => ({ id: k.id, label: k.text })), { id: 'robot', label: T.robot }], pickCard);
      const bins = buttons(
        p.body,
        'mn-bins',
        DOORS.map((d) => ({ id: d, label: FIELDS.doors[d] })),
        hang
      );
      const r = resultLine(p.body);
      ui = { res: r, cards, bins };
      row(p.body, [
        [UI.finish, finish, true],
        [UI.demo, startDemo],
        [UI.reset, resetAll]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('size'), ' ', noteEl('simple'));
      p.body.appendChild(n);
      resetAll();
      unpick = pickOn(c, DOORS.map((d) => doors[d]), (hit) => {
        const d = hit.object.userData.door as Door | undefined;
        if (d) hang(d);
      });
      setHook('__mnA', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[FIELDS.id], A_COLOR),
    exit: () => {
      resetAll();
      unpick?.();
      unpick = null;
      ui = null;
      setHook('__mnA', null);
    }
  });
  const hook = {
    card: pickCard,
    door: hang,
    finish,
    demo: startDemo,
    reset: resetAll,
    state: () => ({
      station: FIELDS.id,
      kind: ui?.res.kind() ?? '',
      text: ui?.res.text() ?? '',
      sel,
      hung: Object.fromEntries(hung),
      robotAt: [...robotAt],
      open: DOORS.filter((d) => lit[d]),
      mix: mixOn,
      easy,
      demo,
      blink: ui ? [...ui.bins].filter(([, b]) => b.classList.contains('blink')).map(([id]) => id) : []
    })
  };
  c.kit.station({ id: s.id, title: FIELDS.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.55, experience: exp, desc: FIELDS.desc, verb: STATIONS[FIELDS.id].verb });

  let mixK = 0;
  return {
    update(dt, t) {
      tl.update(dt);
      marker.update(t);
      for (const d of DOORS) {
        const to = lit[d] ? 1 : 0;
        doorK[d] += (to - doorK[d]) * (1 - Math.exp(-5 * dt));
        jig[d] = Math.max(0, jig[d] - dt);
        doors[d].rotation.y = smooth(0, 1, doorK[d]) * 1.45 + (jig[d] > 0 ? Math.sin(t * 40) * 0.08 * jig[d] : 0);
      }
      mixK += ((mixOn ? 1 : 0) - mixK) * (1 - Math.exp(-4 * dt));
      robot.visible = mixK > 0.05;
      if (robot.visible) {
        robot.scale.setScalar(mixK);
        robot.position.y = MIX_Y[0] + 0.012 + Math.abs(Math.sin(t * 3)) * 0.015;
        robot.rotation.y = Math.sin(t * 1.3) * 0.5;
      }
      void demo;
    },
    dispose() {
      unpick?.();
      setHook('__mnA', null);
    }
  };
}

/** 안쪽 벽 그림: 방 다섯(불 켜짐/꺼짐) + 위쪽 합쳐지는 방(이어지면 빛줄) */
function drawBack(g: CanvasRenderingContext2D, w: number, h: number, lit: Record<Door, boolean>, mix: boolean, bright: boolean): void {
  const kx = w / 2.5;
  const X = (x: number): number => (x + 1.25) * kx;
  const Y = (y: number): number => h - (y / MIX_Y[1]) * h;
  g.fillStyle = bright ? '#d9cbb8' : '#3a332c';
  g.fillRect(0, 0, w, h);
  // 방 다섯
  for (const d of DOORS) {
    const x0 = X(DX[d] - 0.25);
    const x1 = X(DX[d] + 0.25);
    const y0 = Y(WALL_H);
    const y1 = Y(0);
    if (lit[d]) {
      const gr = g.createRadialGradient((x0 + x1) / 2, y0 + (y1 - y0) * 0.35, 4, (x0 + x1) / 2, y0 + (y1 - y0) * 0.35, (x1 - x0) * 0.8);
      gr.addColorStop(0, '#fff3c4');
      gr.addColorStop(1, '#f0a85a');
      g.fillStyle = gr;
    } else g.fillStyle = '#2a2521';
    g.fillRect(x0 + 2, y0, x1 - x0 - 4, y1 - y0);
    // 방 상징(단순한 선 그림)
    g.strokeStyle = lit[d] ? '#7a3e10' : '#4a423b';
    g.fillStyle = g.strokeStyle;
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const cx = (x0 + x1) / 2;
    const cy = y0 + (y1 - y0) * 0.42;
    const r = (x1 - x0) * 0.17;
    icon(g, d, cx, cy, r);
  }
  // 합쳐지는 방(다락)
  const mx0 = X(MIX_X[0]);
  const mx1 = X(MIX_X[1]);
  const my0 = Y(MIX_Y[1]);
  const my1 = Y(MIX_Y[0]);
  g.fillStyle = mix ? '#ffe7a8' : '#2a2521';
  g.fillRect(mx0, my0, mx1 - mx0, my1 - my0);
  if (mix) {
    // 제조 방·정보 통신 방에서 올라온 빛줄이 다락 가운데서 만난다
    g.strokeStyle = '#e0741f';
    g.lineWidth = 9;
    const meet = X(-0.25);
    const yy = (my0 + my1) / 2;
    for (const d of ['make', 'info'] as Door[]) {
      g.beginPath();
      g.moveTo(X(DX[d]), Y(WALL_H) + 6);
      g.lineTo(X(DX[d]), yy);
      g.lineTo(meet, yy);
      g.stroke();
    }
    g.fillStyle = '#e0741f';
    g.beginPath();
    g.arc(meet, yy, 12, 0, Math.PI * 2);
    g.fill();
  }
}

function icon(g: CanvasRenderingContext2D, d: Door, cx: number, cy: number, r: number): void {
  g.beginPath();
  if (d === 'make') {
    // 톱니바퀴
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      g.moveTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
      g.lineTo(cx + Math.cos(a) * r * 1.2, cy + Math.sin(a) * r * 1.2);
    }
    g.moveTo(cx + r * 0.8, cy);
    g.arc(cx, cy, r * 0.8, 0, Math.PI * 2);
    g.stroke();
  } else if (d === 'move') {
    // 바퀴 둘 달린 수레
    g.rect(cx - r * 1.2, cy - r * 0.6, r * 2.4, r * 0.9);
    g.stroke();
    g.beginPath();
    g.arc(cx - r * 0.7, cy + r * 0.55, r * 0.35, 0, Math.PI * 2);
    g.moveTo(cx + r * 1.05, cy + r * 0.55);
    g.arc(cx + r * 0.7, cy + r * 0.55, r * 0.35, 0, Math.PI * 2);
    g.stroke();
  } else if (d === 'build') {
    // 아치 다리
    g.moveTo(cx - r * 1.4, cy - r * 0.3);
    g.lineTo(cx + r * 1.4, cy - r * 0.3);
    g.moveTo(cx - r * 1.1, cy + r * 0.9);
    g.quadraticCurveTo(cx, cy - r * 0.9, cx + r * 1.1, cy + r * 0.9);
    g.stroke();
  } else if (d === 'info') {
    // 퍼져 나가는 물결 세 겹
    g.arc(cx - r * 0.8, cy + r * 0.6, r * 0.18, 0, Math.PI * 2);
    g.fill();
    for (const k of [0.7, 1.2, 1.7]) {
      g.beginPath();
      g.arc(cx - r * 0.8, cy + r * 0.6, r * k, -Math.PI / 2, 0);
      g.stroke();
    }
  } else {
    // 잎
    g.moveTo(cx - r, cy + r);
    g.quadraticCurveTo(cx - r, cy - r, cx + r, cy - r);
    g.quadraticCurveTo(cx + r, cy + r, cx - r, cy + r);
    g.moveTo(cx - r, cy + r);
    g.lineTo(cx + r * 0.4, cy - r * 0.4);
    g.stroke();
  }
}
