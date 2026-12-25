// change-info 「정보 사회와 지능 정보 사회」 — 받침 위 두 모형을 탭으로: 「이어진 컴퓨터 지도」(점과 선이 연표 단계마다 늘어남) · 「스스로 돌아가는 공장」(설비 세 대에 센서·통신 상자가 붙고 인공지능 화면에 불이 들어옴).
// 체험 둘: 「연표 세우기」(카드 아홉 장 순서 잇기) · 「센서와 통신 달아 이어 보기」. 글은 data.ts 의 INFO(체험·물음)·STATIONS.
// 그리기: 모형마다 정적 묶음 하나로 합치고, 컴퓨터·센서·통신 상자·선은 InstancedMesh 로 그린다(보이는 모형 하나가 따로 그리는 메시 6 안쪽). 그림자 없음.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../../musk/types';
import { FONT, css } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, Exp, Marker, Board, Timeline, el, row, resultLine, orderGame, infoInto, setHook, rigid, frame, frontView, world, photoWall, stationPhotos, box, cyl, D_COLOR, ease, type OrderGame } from '../common';
import { INFO, STATIONS, TIME, UI, fill } from '../data';
import type { Slot } from '../zone';
import { setInst } from './util';

const T1 = INFO.exp;
const T2 = INFO.exp2;
const KIND_COLOR = { e: 0x8a96a0, arpa: 0xe8b923, korea: 0x4cc38a, service: 0x59a8ff } as const;
type Kind = keyof typeof KIND_COLOR;

/** 지도의 점: 놓는 자리(모형 좌표 x, z), 보이기 시작하는 단계(0~3) */
const NODES: { k: Kind; x: number; z: number; st: number; big?: boolean }[] = [
  { k: 'e', x: -1.0, z: 0.12, st: 0, big: true },
  { k: 'arpa', x: -0.55, z: -0.22, st: 1 },
  { k: 'arpa', x: -0.2, z: 0.22, st: 1 },
  { k: 'korea', x: 0.15, z: -0.22, st: 2 },
  { k: 'korea', x: 0.5, z: 0.22, st: 2 },
  { k: 'service', x: 0.92, z: -0.05, st: 3 },
  { k: 'service', x: 1.08, z: -0.4, st: 3 },
  { k: 'service', x: 0.72, z: -0.4, st: 3 },
  { k: 'service', x: 1.08, z: 0.33, st: 3 },
  { k: 'service', x: 0.72, z: 0.4, st: 3 }
];
/** 지도의 선: 점 번호 둘, 보이기 시작하는 단계 */
const LINES: { a: number; b: number; st: number }[] = [
  { a: 1, b: 2, st: 1 },
  { a: 3, b: 4, st: 2 },
  { a: 2, b: 3, st: 3 },
  { a: 4, b: 5, st: 3 },
  { a: 5, b: 6, st: 3 },
  { a: 5, b: 7, st: 3 },
  { a: 5, b: 8, st: 3 },
  { a: 5, b: 9, st: 3 }
];
/** 공장 설비 세 대의 x */
const MX = [-0.75, 0, 0.75];
const NODE_Y = 0.03;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, INFO.title);
  const M = c.M;
  const GA = new THREE.Group();
  const GB = new THREE.Group();
  f.g.add(GA, GB);

  // ───────── 모형 A: 이어진 컴퓨터 지도 ─────────
  GA.add(box(M.screen, [2.4, 0.03, 1.1], [0, 0.015, 0.05]));
  for (let i = -3; i <= 3; i++) GA.add(box(M.steelDark, [0.006, 0.004, 1.06], [i * 0.36, 0.032, 0.05]));
  for (let i = -1; i <= 1; i++) GA.add(box(M.steelDark, [2.36, 0.004, 0.006], [0, 0.032, 0.05 + i * 0.36]));
  GA.add(box(M.woodDark, [0.05, 0.5, 0.05], [-0.8, 0.28, -0.56]), box(M.woodDark, [0.05, 0.5, 0.05], [0.8, 0.28, -0.56]));
  const bodyGeo = mergeGeometries([
    new THREE.BoxGeometry(0.13, 0.085, 0.07).translate(0, 0.07, 0),
    new THREE.BoxGeometry(0.05, 0.03, 0.04).translate(0, 0.022, 0),
    new THREE.BoxGeometry(0.08, 0.012, 0.05).translate(0, 0.006, 0)
  ])!;
  const scrGeo = new THREE.PlaneGeometry(0.108, 0.062).translate(0, 0.072, 0.0355);
  const bodies = new THREE.InstancedMesh(bodyGeo, M.plastic, NODES.length);
  const screens = new THREE.InstancedMesh(scrGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NODES.length);
  NODES.forEach((n, i) => screens.setColorAt(i, new THREE.Color(KIND_COLOR[n.k])));
  const lineGeo = new THREE.BoxGeometry(1, 0.008, 0.014);
  const lines = new THREE.InstancedMesh(lineGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), LINES.length);
  LINES.forEach((l, i) => lines.setColorAt(i, new THREE.Color(KIND_COLOR[NODES[l.b]!.k])));
  for (const im of [bodies, screens, lines]) im.frustumCulled = false;
  GA.add(bodies, screens, lines);
  // 범례 판(뒤쪽, 살짝 눕힘): 이름표 arpa·korea·service
  let stage = 0;
  let legendStage = -1;
  const nodeP = NODES.map(() => 0);
  const lineP = LINES.map(() => 0);
  const legend = new Board(1024, 320, 1.3, 0.406, (g, w, h) => drawLegend(g, w, h));
  legend.mesh.position.set(0, 0.52, -0.58);
  legend.mesh.rotation.x = -0.25;
  GA.add(legend.mesh);
  function drawLegend(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = '#0c1a24';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = css(D_COLOR);
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = `800 40px ${FONT}`;
    g.fillStyle = '#9fd0ff';
    g.fillText(INFO.models[0]!, 36, 44);
    const items: [Kind, string, number][] = [
      ['arpa', INFO.parts.arpa, 1],
      ['korea', INFO.parts.korea, 2],
      ['service', INFO.parts.service, 3]
    ];
    items.forEach(([k, t, st], i) => {
      const on = stage >= st;
      const y = 120 + i * 80;
      g.globalAlpha = on ? 1 : 0.28;
      g.fillStyle = css(KIND_COLOR[k]);
      g.beginPath();
      g.arc(64, y, 22, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f4f2ea';
      g.font = `800 52px ${FONT}`;
      g.fillText(t, 112, y + 2);
      g.globalAlpha = 1;
    });
  }

  // ───────── 모형 B: 스스로 돌아가는 공장 ─────────
  GB.add(box(M.steelDark, [2.3, 0.08, 0.32], [0, 0.04, 0.42]));
  GB.add(box(M.rubber, [2.26, 0.012, 0.26], [0, 0.087, 0.42]));
  for (const x of [-1.05, -0.35, 0.35, 1.05]) GB.add(box(M.steel, [0.04, 0.0, 0.04], [x, 0, 0.42]));
  for (let i = 0; i < 3; i++) {
    const x = MX[i]!;
    GB.add(box(M.paint, [0.5, 0.3, 0.36], [x, 0.15, -0.08]));
    GB.add(box(M.steelDark, [0.5, 0.03, 0.38], [x, 0.015, -0.08]));
    GB.add(cyl(M.steel, 0.09, 0.1, [x, 0.34, -0.08]));
    GB.add(box(M.steel, [0.06, 0.06, 0.34], [x, 0.36, 0.12]));
    GB.add(cyl(M.iron, 0.025, 0.12, [x, 0.3, 0.3]));
    GB.add(box(M.yellow, [0.5, 0.025, 0.02], [x, 0.12, 0.112]));
  }
  GB.add(box(M.woodDark, [0.05, 0.62, 0.05], [-0.8, 0.31, -0.66]), box(M.woodDark, [0.05, 0.62, 0.05], [0.8, 0.31, -0.66]));
  const senGeo = mergeGeometries([new THREE.CylinderGeometry(0.012, 0.012, 0.1, 8).translate(0, 0.05, 0), new THREE.SphereGeometry(0.034, 12, 8).translate(0, 0.12, 0)])!;
  const comGeo = mergeGeometries([new THREE.BoxGeometry(0.13, 0.075, 0.065).translate(0, 0.0375, 0), new THREE.CylinderGeometry(0.008, 0.008, 0.12, 6).translate(0.045, 0.135, 0)])!;
  const sens = new THREE.InstancedMesh(senGeo, new THREE.MeshBasicMaterial({ color: 0x59c8ff, toneMapped: false }), 3);
  const coms = new THREE.InstancedMesh(comGeo, new THREE.MeshStandardMaterial({ color: 0xe8a73a, emissive: 0x6a3d00, emissiveIntensity: 0.6, roughness: 0.5 }), 3);
  const rods = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 1, 0.008), new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false }), 3);
  const items = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.1, 0.14), M.wood, 5);
  for (const im of [sens, coms, rods, items]) im.frustumCulled = false;
  GB.add(sens, coms, rods, items);
  const att = [0, 1, 2].map(() => ({ s: true, c: true }));
  let linked = true;
  const senP = [1, 1, 1];
  const comP = [1, 1, 1];
  const rodP = [1, 1, 1];
  let aiDirty = true;
  const ai = new Board(1024, 384, 1.6, 0.6, (g, w, h) => drawAi(g, w, h));
  ai.mesh.position.set(0, 0.86, -0.7);
  ai.mesh.rotation.x = -0.22;
  GB.add(ai.mesh);
  const SEN_AT = (i: number): [number, number, number] => [MX[i]! + 0.16, 0.3, -0.08];
  const COM_AT = (i: number): [number, number, number] => [MX[i]! - 0.14, 0.3, -0.08];
  function drawAi(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = '#0c1a24';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = css(D_COLOR);
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = `800 40px ${FONT}`;
    g.fillStyle = '#9fd0ff';
    g.fillText(INFO.parts.ai, 32, 42);
    for (let i = 0; i < 3; i++) {
      const cx = 20 + (w - 40) * ((i + 0.5) / 3);
      g.textAlign = 'center';
      g.font = `800 34px ${FONT}`;
      g.fillStyle = '#f4f2ea';
      g.fillText(T2.machines[i]!, cx, 112);
      const both = att[i]!.s && att[i]!.c;
      for (let r = 0; r < 2; r++) {
        const on = r === 0 ? att[i]!.s : att[i]!.c;
        const y = 168 + r * 50;
        g.fillStyle = on ? (r === 0 ? '#59c8ff' : '#ffb347') : '#2b3a46';
        g.beginPath();
        g.arc(cx - 78, y, 15, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = on ? '#f4f2ea' : '#6f8394';
        g.font = `800 30px ${FONT}`;
        g.textAlign = 'left';
        g.fillText(r === 0 ? INFO.parts.sensor : INFO.parts.comm, cx - 50, y + 1);
      }
      // 상태 불
      const lit = linked && both;
      g.fillStyle = lit ? '#46e07a' : '#2b3a46';
      g.beginPath();
      g.arc(cx, 300, 34, 0, Math.PI * 2);
      g.fill();
      if (lit) {
        g.strokeStyle = 'rgba(120,255,160,0.55)';
        g.lineWidth = 8;
        g.beginPath();
        g.arc(cx, 300, 46, 0, Math.PI * 2);
        g.stroke();
      }
    }
  }
  rigid([GA, GB]);
  GB.visible = false;

  // 사진: 받침 뒤쪽 눈높이
  photoWall(c, stationPhotos(INFO.id)[0], [s.pos[0] - f.fx * 1.75, 1.72, s.pos[1] - f.fz * 1.75], s.yaw, 0.9);

  // ───────── 상태 ─────────
  const marker = new Marker(0.2);
  const tl = new Timeline();
  let easy = true;
  let expOn = false;
  let demo = false;
  let tab = 0;
  let sel = 0;
  let fast = 1;
  let idleT = 0;
  const showTab = (i: number): void => {
    tab = i;
    GA.visible = i === 0;
    GB.visible = i === 1;
  };
  const stageOf = (placed: string[]): number => (placed.includes('service') ? 3 : placed.includes('korea') ? 2 : placed.includes('arpa') ? 1 : 0);

  // 창 요소
  let game: OrderGame | null = null;
  let ui: {
    r1: ReturnType<typeof resultLine>;
    r2: ReturnType<typeof resultLine>;
    s1: HTMLElement;
    s2: HTMLElement;
    tabs: { set(i: number): void };
    help: HTMLElement;
    need: HTMLElement;
    picks: HTMLButtonElement[];
  } | null = null;

  const active = (): ReturnType<typeof resultLine> | null => (ui ? (tab === 0 ? ui.r1 : ui.r2) : null);
  const paintNeed = (): void => {
    if (!ui) return;
    ui.need.textContent = '';
    if (!easy) return;
    for (let i = 0; i < 3; i++) {
      const a = att[i]!;
      ui.need.appendChild(el('div', '', fill(T2.need, { 설비: T2.machines[i]!, 센서: a.s ? T2.have : T2.miss, 통신: a.c ? T2.have : T2.miss })));
    }
  };
  const paintPick = (): void => ui?.picks.forEach((b, i) => b.classList.toggle('sel', i === sel));
  const reset1 = (): void => {
    tl.cancel();
    demo = false;
    game?.reset({ easy, showYear: easy });
    stage = 0;
    ui?.r1.set('', '');
  };
  const reset2 = (): void => {
    tl.cancel();
    demo = false;
    for (const a of att) a.s = a.c = false;
    linked = false;
    aiDirty = true;
    marker.hide();
    ui?.r2.set('', '');
    paintNeed();
  };
  const attach = (i: number, what: 's' | 'c'): void => {
    att[i]![what] = true;
    linked = false;
    aiDirty = true;
    marker.hide();
    if (!demo) ui?.r2.set('', '');
    paintNeed();
  };
  const link = (): void => {
    const lack = att.findIndex((a) => a.s && !a.c);
    const any = lack >= 0 ? lack : att.findIndex((a) => !(a.s && a.c));
    if (any >= 0) {
      linked = false;
      aiDirty = true;
      marker.at(GB, [MX[any]!, 0.25, 0.3]);
      ui?.r2.set('bad', T2.failNoComm);
      return;
    }
    marker.hide();
    linked = true;
    aiDirty = true;
    ui?.r2.set('ok', T2.ok);
  };
  const startDemo1 = (): void => {
    showTab(0);
    ui?.tabs.set(0);
    syncSections();
    reset1();
    demo = true;
    ui?.r1.set('info', T1.demo);
    const g = game;
    if (!g) return;
    for (const cd of T1.cards) tl.add(0.7, () => g.place(cd.key));
    tl.add(0.2, () => (demo = false));
  };
  const startDemo2 = (): void => {
    showTab(1);
    ui?.tabs.set(1);
    syncSections();
    reset2();
    demo = true;
    ui?.r2.set('info', T2.demo);
    for (let i = 0; i < 3; i++) {
      tl.add(0.7, () => attach(i, 's'));
      tl.add(0.7, () => attach(i, 'c'));
    }
    tl.add(0.9, () => {
      link();
      demo = false;
    });
  };
  const syncSections = (): void => {
    if (!ui) return;
    ui.s1.style.display = tab === 0 ? '' : 'none';
    ui.s2.style.display = tab === 1 ? '' : 'none';
    ui.help.textContent = tab === 0 ? (easy ? T1.easy : T1.normal) : easy ? T2.easy : T2.normal;
  };

  const view = frontView(f, 3.0, 1.35, 0.35);
  const exp = new Exp({
    title: STATIONS[INFO.id].title,
    line: STATIONS[INFO.id].line,
    desc: STATIONS[INFO.id].desc ?? [],
    view,
    orbit: [0.9, 4.5],
    build: (_x: ExperienceCtx, p) => {
      expOn = true;
      easy = true;
      tab = 0;
      sel = 0;
      showTab(0);
      for (let i = 0; i < NODES.length; i++) nodeP[i] = 0;
      for (let i = 0; i < LINES.length; i++) lineP[i] = 0;
      const tabs = p.choices(INFO.models, (i) => {
        tl.cancel();
        demo = false;
        showTab(i);
        syncSections();
      }, 0);
      const help = el('p', 'mk-exp-note');
      const lv = p.choices(UI.levels, (i) => {
        easy = i === 0;
        reset1();
        reset2();
        syncSections();
      });
      void lv;
      p.body.appendChild(help);
      // 1 연표 세우기
      const s1 = el('div');
      s1.appendChild(el('p', 'cg-sec', T1.title));
      s1.appendChild(el('p', '', T1.how));
      game = orderGame(s1, {
        cards: T1.cards,
        answer: T1.cards.map((x) => x.key),
        easy,
        showYear: easy,
        seed: 11,
        why: (key, _slot, placed) => (key === 'arpa' && !placed.includes('eniac') ? T1.failArpaFirst : UI.yearWrong),
        onPlace: (_k, _i) => {
          stage = stageOf(game!.placed());
          ui?.r1.set('', '');
        },
        onFail: (_k, _i, reason) => ui?.r1.set('bad', reason),
        onDone: () => {
          stage = 3;
          ui?.r1.set('ok', T1.ok);
        }
      });
      const r1 = resultLine(s1);
      row(s1, [
        [UI.demo, startDemo1],
        [UI.reset, reset1]
      ]);
      // 2 센서와 통신 달아 이어 보기
      const s2 = el('div');
      s2.appendChild(el('p', 'cg-sec', T2.title));
      s2.appendChild(el('p', '', T2.how));
      const pick = el('div', 'cg-pick');
      const picks = T2.machines.map((m, i) => {
        const b = el('button', '', m);
        b.type = 'button';
        b.addEventListener('click', () => {
          sel = i;
          paintPick();
        });
        pick.appendChild(b);
        return b;
      });
      s2.appendChild(pick);
      row(s2, [
        [T2.sensor, () => attach(sel, 's')],
        [T2.comm, () => attach(sel, 'c')],
        [T2.link, link, true]
      ]);
      const need = el('div', 'cg-tip');
      s2.appendChild(need);
      const r2 = resultLine(s2);
      row(s2, [
        [UI.demo, startDemo2],
        [UI.reset, reset2]
      ]);
      p.body.append(s1, s2);
      ui = { r1, r2, s1, s2, tabs, help, need, picks };
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('exp'));
      p.body.appendChild(n);
      reset1();
      reset2();
      paintPick();
      syncSections();
      setHook('__cgD', hook);
    },
    after: (_x, p) => {
      infoInto(p, STATIONS[INFO.id], D_COLOR);
      p.body.appendChild(el('p', 'cg-sec', TIME.think.title));
      p.body.appendChild(el('p', '', INFO.think));
    },
    exit: () => {
      expOn = false;
      tl.cancel();
      demo = false;
      marker.hide();
      ui = null;
      game = null;
      for (const a of att) a.s = a.c = true;
      linked = true;
      aiDirty = true;
      stage = 0;
      setHook('__cgD', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({
      id: INFO.id,
      easy,
      demo,
      tab,
      stage,
      placed: game?.placed() ?? [],
      att: att.map((a) => ({ ...a })),
      linked,
      marker: marker.mesh.visible,
      kind: active()?.kind() ?? '',
      text: active()?.el.textContent ?? ''
    })
  };
  c.kit.station({ id: INFO.id, title: INFO.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.4, experience: exp, desc: STATIONS[INFO.id].desc });
  void world;

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      // 전시 중(창이 닫힘): 두 모형이 번갈아 보이고, 지도는 단계가 커졌다 줄고, 공장은 다 갖춰져 있다
      if (!expOn) {
        idleT += dt;
        const cyc = idleT % 16;
        if (cyc < 8) {
          if (tab !== 0) showTab(0);
          stage = Math.min(3, Math.floor(cyc / 1.8));
        } else if (tab !== 1) showTab(1);
      }
      // 지도
      if (GA.visible) {
        NODES.forEach((n, i) => {
          nodeP[i] = ease(nodeP[i]!, stage >= n.st ? 1 : 0, dt, 7);
          const sc = nodeP[i]! * (n.big ? 2.6 : 1.7);
          setInst(bodies, i, [n.x, NODE_Y, n.z], [sc, sc, sc]);
          setInst(screens, i, [n.x, NODE_Y, n.z], [sc, sc, sc]);
        });
        LINES.forEach((l, i) => {
          lineP[i] = ease(lineP[i]!, stage >= l.st ? 1 : 0, dt, 4);
          const A = NODES[l.a]!;
          const B = NODES[l.b]!;
          const dx = B.x - A.x;
          const dz = B.z - A.z;
          const len = Math.hypot(dx, dz) * lineP[i]!;
          const ux = dx / Math.hypot(dx, dz);
          const uz = dz / Math.hypot(dx, dz);
          setInst(lines, i, [A.x + (ux * len) / 2, 0.05, A.z + (uz * len) / 2], [len, lineP[i]!, lineP[i]!], -Math.atan2(dz, dx));
        });
        if (legendStage !== stage) {
          legendStage = stage;
          legend.redraw();
        }
      }
      // 공장
      if (GB.visible) {
        for (let i = 0; i < 3; i++) {
          senP[i] = ease(senP[i]!, att[i]!.s ? 1 : 0, dt, 9);
          comP[i] = ease(comP[i]!, att[i]!.c ? 1 : 0, dt, 9);
          rodP[i] = ease(rodP[i]!, linked && att[i]!.s && att[i]!.c ? 1 : 0, dt, 5);
          const sa = SEN_AT(i);
          const ca = COM_AT(i);
          setInst(sens, i, sa, [senP[i]!, senP[i]!, senP[i]!]);
          setInst(coms, i, ca, [comP[i]!, comP[i]!, comP[i]!]);
          // 통신 상자 → 인공지능 화면 줄(위로 뻗음)
          const top: [number, number, number] = [ca[0] + 0.045, ca[1] + 0.2, ca[2]];
          const dest = new THREE.Vector3(0, 0.59, -0.63); // 화면 아래 가운데(글을 가리지 않게)
          const from = new THREE.Vector3(...top);
          const d = dest.clone().sub(from);
          const len = d.length() * rodP[i]!;
          const m = new THREE.Object3D();
          m.position.copy(from).addScaledVector(d.clone().normalize(), len / 2);
          m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
          m.scale.set(1, Math.max(1e-4, len), 1);
          m.updateMatrix();
          rods.setMatrixAt(i, m.matrix);
        }
        sens.instanceMatrix.needsUpdate = true;
        rods.instanceMatrix.needsUpdate = true;
        // 물건이 줄지어 흐른다
        const sp = 0.46;
        for (let k = 0; k < 5; k++) {
          const x = -1.15 + ((k * sp + t * 0.12) % (5 * sp));
          const sc = Math.min(1, Math.max(0, Math.min(x + 1.15, 1.15 - x) * 8));
          setInst(items, k, [x, 0.145, 0.42], [sc, sc, sc]);
        }
        if (aiDirty) {
          aiDirty = false;
          ai.redraw();
        }
      }
    },
    dispose() {
      setHook('__cgD', null);
    }
  };
}
