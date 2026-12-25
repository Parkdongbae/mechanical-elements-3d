// ★ story-note 「실패에서 발명으로: 붙였다 떼는 쪽지」(주인) — 셋째 구역 북쪽의 낮고 넓은 단(6.8 × 3.6 m, 윗면 높이는 plinthFor) 위 「이야기 길」 모형.
// 단 위(왼쪽 → 오른쪽, 서 → 동): 연구실(탁자·약한 접착제 병) → 갈림길 1 → 사무실(책상·서류 선반·창가) → 갈림길 2 → 노래책(보면대·책·책갈피)
//   → 시험 판매 가게 셋 → 갈림길 3 → 견본 나눠 주기 탁자(사람 열) → 전국 가게 선반. 뒤쪽 가장자리에 시간 막대(1968 → 1980, 「10년 넘게」).
// 길은 단 윗면 그림(청록 실선 = 실제로 간 길, 주황 점선 = 지어낸 갈림길). 지어낸 길 끝에는 지어낸 장면(숨김)과 「지어낸 장면이에요」 표가 있다.
// 학생 인형(얼굴 없는 둥근 꼴)이 길을 걷는다. 체험은 방 안에서 그대로(전용 장면·조명 없음 — 처음 열 때 셰이더를 다시 엮지 않게) 연다.
// 흐름(8단계): 1 약한 접착제 → 갈림길 1 → 2 쓸 곳 찾기 → 갈림길 2 → 3 노래책 책갈피(5동작) → 4 시험 판매 → 갈림길 3 → 5 견본·전국 판매 → 끝 확인 카드 8장 → 결과·이어 보기.
// 지어낸 갈림길을 고르면 그 장면을 보여 주고 「지어낸 갈림길이에요」 표를 단 뒤 갈림길로 돌아온다(갈림길 1 의 「더 세게만 고친다」는 3단계를 잠근다).
// 글은 data.ts 의 NOTE. 회사 이름은 값 표 「채택」 줄에 있는 것만 쓴다. 검증 훅 window.__invStoryNote.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, type Part, type View, TagBag, Board, Exp, el, btn, resultLine, levelRow, infoInto, setHook, rigid, canvasTex, focusFit, rng, ease, plinthFor, light, C_COLOR, SR_COLOR, type ResultLine } from '../common';
import { NOTE, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';

const E = NOTE.exp;
const L = NOTE.labels;
/** 단 윗면 그림 크기(m) */
const PW = 6.6;
const PD = 3.4;

type P2 = [number, number];
/** 길 위 멈춤 자리(모형 좌표 x,z) — 0 연구실 · 1 갈림길1 · 2 사무실 · 3 갈림길2 · 4 노래책 · 5 가게 · 6 갈림길3 · 7 견본 탁자 · 8 전국 선반 */
const STOPS: P2[] = [
  [-2.75, 0.25],
  [-1.95, 0.7],
  [-1.2, 0.15],
  [-0.4, 0.7],
  [0.4, 0.2],
  [1.2, 0.35],
  [1.95, 0.7],
  [2.5, 0.35],
  [2.9, -0.25]
];
/** 지어낸 길 끝(갈림길마다 둘) */
const FAKES: [P2, P2][] = [
  [
    [-2.35, 1.3],
    [-1.55, 1.3]
  ],
  [
    [-0.8, 1.3],
    [0.0, 1.3]
  ],
  [
    [1.55, 1.3],
    [2.35, 1.3]
  ]
];
/** 갈림길 단추 차례(r = 실제 길, 0·1 = 지어낸 길 번호) — 실제 길 자리를 갈림길마다 다르게 */
const ORDER: ('r' | 0 | 1)[][] = [
  [0, 'r', 1],
  [1, 0, 'r'],
  ['r', 0, 1]
];
/** 카드 놓는 차례 보기(섞은 차례, 정답 번호) */
const CARD_ORDER = [5, 1, 7, 3, 0, 6, 2, 4];

/** 흐름 단계 */
type Phase = 's1' | 'f1' | 's2' | 'f2' | 's3' | 's4' | 'f3' | 's5' | 'cards' | 'done';
/** 단계 → 위 단계 칸(stages 6) */
const STAGE_OF: Record<Phase, number> = { s1: 0, f1: 0, s2: 1, f2: 1, s3: 2, s4: 3, f3: 3, s5: 4, cards: 5, done: 5 };
/** 단계 → 인형이 서는 자리 */
const STOP_OF: Record<Phase, number> = { s1: 0, f1: 1, s2: 2, f2: 3, s3: 4, s4: 5, f3: 6, s5: 7, cards: 8, done: 8 };

export function buildNote(c: Ctx, s: Slot): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowC);
  const [X, Z] = s.pos;
  const g = new THREE.Group();
  g.position.set(X, top, Z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const tags = new TagBag(0.075);
  const tagAt = (text: string, p: [number, number, number], color = C_COLOR): void => {
    const v = new THREE.Vector3(...p).applyAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw).add(g.position);
    tags.add(text, [v.x, v.y, v.z], { yaw: s.yaw, color });
  };
  light(c, [X, 5.2, Z + 3.4], [X - 1.2, top, Z], { intensity: 200, angle: 0.5, shadow: true });
  light(c, [X + 2, 5.2, Z + 3.4], [X + 1.8, top, Z], { intensity: 160, angle: 0.45 });

  // ── 단 윗면 그림: 길 · 지어낸 길 · 구역 바닥 ──
  const PX = 300;
  const tx = (x: number): number => (x + PW / 2) * PX;
  const tz = (z: number): number => (z + PD / 2) * PX;
  const floorTex = canvasTex(PW * PX, PD * PX, (gg) => {
    gg.fillStyle = '#efe6cf';
    gg.fillRect(0, 0, PW * PX, PD * PX);
    // 자리 바닥(옅은 색 판)
    const areas: [number, number, number, number, string][] = [
      [-3.2, -1.3, 1.0, 1.0, '#dfe9f2'],
      [-1.75, -1.3, 1.1, 1.05, '#ece3d6'],
      [-0.1, -1.2, 1.0, 1.0, '#f1e3e8'],
      [0.75, -1.45, 1.1, 1.2, '#e5efe1'],
      [2.05, -1.0, 0.9, 0.9, '#f5ead2'],
      [2.55, -1.6, 0.75, 1.0, '#e6e2ef']
    ];
    for (const [x, z, w, d, col] of areas) {
      gg.fillStyle = col;
      roundRect(gg, tx(x), tz(z), w * PX, d * PX, 30);
      gg.fill();
    }
    // 지어낸 길(주황 점선)
    gg.lineCap = 'round';
    gg.strokeStyle = '#e07b39';
    gg.lineWidth = 0.07 * PX;
    gg.setLineDash([0.08 * PX, 0.08 * PX]);
    FAKES.forEach((pair, i) => {
      const f = STOPS[1 + i * 2 + (i === 2 ? 1 : 0)]!;
      for (const p of pair) {
        gg.beginPath();
        gg.moveTo(tx(f[0]), tz(f[1]));
        gg.lineTo(tx(p[0]), tz(p[1]));
        gg.stroke();
      }
    });
    gg.setLineDash([]);
    // 실제로 간 길(청록 실선, 테두리)
    for (const [col, w] of [
      ['#ffffff', 0.17],
      [css(SR_COLOR), 0.12]
    ] as const) {
      gg.strokeStyle = col;
      gg.lineWidth = w * PX;
      gg.lineJoin = 'round';
      gg.beginPath();
      STOPS.forEach(([x, z], i) => (i ? gg.lineTo(tx(x), tz(z)) : gg.moveTo(tx(x), tz(z))));
      gg.stroke();
    }
    // 멈춤 자리 점
    gg.fillStyle = '#ffffff';
    for (const [x, z] of STOPS) {
      gg.beginPath();
      gg.arc(tx(x), tz(z), 0.06 * PX, 0, Math.PI * 2);
      gg.fill();
    }
    // 앞 가장자리 단계 글(바닥 글씨)
    gg.fillStyle = '#5a4a32';
    gg.font = `800 ${0.11 * PX}px ${FONT}`;
    gg.textAlign = 'center';
    gg.textBaseline = 'middle';
    const at: [number, number][] = [
      [STOPS[0]![0], 0],
      [STOPS[2]![0], 1],
      [STOPS[4]![0], 2],
      [STOPS[5]![0], 3],
      [STOPS[7]![0], 4]
    ];
    for (const [x, i] of at) gg.fillText(E.stages[i]!, tx(x), tz(1.55));
  });
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.8 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(PW, PD), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.004;
  floor.receiveShadow = true;
  g.add(floor);

  // ── 정적 소품(한 묶음으로 합침) ──
  const st = new THREE.Group();
  g.add(st);
  const bx = (mat: THREE.Material, size: [number, number, number], p: [number, number, number], ry = 0): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
    m.position.set(...p);
    m.rotation.y = ry;
    st.add(m);
    return m;
  };
  const cy = (mat: THREE.Material, r: number, h: number, p: [number, number, number], seg = 14): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
    m.position.set(...p);
    st.add(m);
    return m;
  };
  const table = (x: number, z: number, w: number, d: number, h: number, mat = M.wood): void => {
    bx(mat, [w, 0.03, d], [x, h, z]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(M.woodDark, [0.03, h, 0.03], [x + sx * (w / 2 - 0.04), h / 2, z + sz * (d / 2 - 0.04)]);
  };
  // 연구실: 탁자 + 시험관 꽂이 + 플라스크
  table(-2.7, -0.75, 0.8, 0.42, 0.32);
  for (let i = 0; i < 4; i++) cy(M.glass, 0.014, 0.1, [-2.95 + i * 0.05, 0.39, -0.85], 8);
  bx(M.woodDark, [0.24, 0.02, 0.05], [-2.88, 0.36, -0.85]);
  cy(M.glass, 0.04, 0.08, [-2.45, 0.375, -0.7], 12);
  // 사무실: 책상 + 서류 선반 + 창가(창틀)
  table(-1.45, -0.75, 0.6, 0.36, 0.3);
  bx(M.paper, [0.18, 0.01, 0.13], [-1.5, 0.32, -0.75]);
  for (const y of [0.05, 0.25, 0.45]) bx(M.wood, [0.36, 0.02, 0.18], [-0.95, y, -1.05]);
  for (const dx of [-0.18, 0.18]) bx(M.woodDark, [0.02, 0.5, 0.18], [-0.95 + dx, 0.25, -1.05]);
  for (const y of [0.07, 0.27]) for (let i = 0; i < 4; i++) bx(M.paperDark, [0.07, 0.15, 0.14], [-1.07 + i * 0.08, y + 0.075, -1.05]);
  bx(M.woodDark, [0.5, 0.04, 0.05], [-1.2, 0.95, -1.42]);
  bx(M.woodDark, [0.5, 0.04, 0.05], [-1.2, 0.55, -1.42]);
  for (const dx of [-0.25, 0, 0.25]) bx(M.woodDark, [0.04, 0.44, 0.05], [-1.2 + dx, 0.75, -1.42]);
  bx(M.glass, [0.48, 0.38, 0.01], [-1.2, 0.75, -1.43]);
  // 노래책 자리: 보면대
  bx(M.woodDark, [0.03, 0.5, 0.03], [0.4, 0.25, -0.62]);
  bx(M.woodDark, [0.3, 0.02, 0.3], [0.4, 0.01, -0.62]);
  const lect = bx(M.wood, [0.42, 0.02, 0.3], [0.4, 0.52, -0.62]);
  lect.rotation.x = 0.5;
  // 시험 판매 가게 셋(작은 가게 + 차양)
  for (const [i, x] of [0.85, 1.2, 1.55].entries()) {
    bx(M.white, [0.3, 0.32, 0.26], [x, 0.16, -1.0 - (i % 2) * 0.15]);
    bx(i === 1 ? M.blue : M.red, [0.34, 0.03, 0.12], [x, 0.34, -0.85 - (i % 2) * 0.15]);
  }
  // 견본 탁자
  table(2.35, -0.55, 0.6, 0.32, 0.28);
  // 전국 가게 선반
  for (const y of [0.05, 0.3, 0.55]) bx(M.wood, [0.6, 0.02, 0.2], [2.85, y, -1.2]);
  for (const dx of [-0.3, 0.3]) bx(M.woodDark, [0.02, 0.6, 0.2], [2.85 + dx, 0.3, -1.2]);
  // 갈림길 표지판 셋(기둥 + 팔 둘)
  for (const i of [0, 1, 2]) {
    const [x, z] = STOPS[1 + i * 2 + (i === 2 ? 1 : 0)]!;
    bx(M.woodDark, [0.03, 0.5, 0.03], [x, 0.25, z - 0.12]);
    bx(M.woodLight, [0.22, 0.05, 0.015], [x + 0.08, 0.42, z - 0.12], -0.3);
    bx(M.woodLight, [0.22, 0.05, 0.015], [x - 0.08, 0.34, z - 0.12], 0.4);
  }
  // 시간 막대 받침(뒤 가장자리)
  bx(M.woodDark, [5.6, 0.04, 0.06], [0, 0.02, -1.6]);
  for (const x of [-2.75, 2.75]) bx(M.woodDark, [0.04, 1.62, 0.04], [x, 0.81, -1.6]);
  rigid([st]);

  // ── 바뀌는 것 ──
  // 접착제 병(1단계에서 나타남)
  const bottle = new THREE.Group();
  {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.1, 12), M.glass);
    b.position.y = 0.05;
    const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.06, 12), M.wax);
    liq.position.y = 0.035;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.025, 10), M.paperDark);
    cap.position.y = 0.11;
    bottle.add(b, liq, cap);
  }
  bottle.position.set(-2.62, 0.335, -0.72);
  g.add(bottle);
  // 노래책(두 쪽 — 오른쪽 쪽이 펼쳐짐) + 책갈피
  const book = new THREE.Group();
  book.position.set(0.4, 0.55, -0.6);
  book.rotation.x = 0.5;
  const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.012, 0.24), M.paper);
  pageL.position.set(-0.088, 0.012, 0);
  const coverL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.008, 0.25), M.red);
  coverL.position.set(-0.09, 0.004, 0);
  book.add(pageL, coverL);
  const hinge = new THREE.Group();
  const pageR = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.012, 0.24), M.paper);
  pageR.position.set(0.088, 0.012, 0);
  const coverR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.008, 0.25), M.red);
  coverR.position.set(0.09, 0.004, 0);
  hinge.add(pageR, coverR);
  rigid([hinge]);
  book.add(hinge);
  g.add(book);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.003, 0.14), M.note);
  const glue = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.004, 0.025), M.wax);
  glue.position.set(0, -0.003, -0.055);
  glue.visible = false;
  mark.add(glue);
  g.add(mark);
  // 시험 판매: 가게 앞 쪽지 더미(높이가 고르지 않음)
  const shopNotes = new THREE.Group();
  for (const [i, x] of [0.85, 1.2, 1.55].entries()) {
    const h = [0.06, 0.02, 0.1][i]!;
    const n = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.08), M.note);
    n.position.set(x, h / 2, -0.8 - (i % 2) * 0.15);
    shopNotes.add(n);
  }
  rigid([shopNotes]);
  shopNotes.visible = false;
  g.add(shopNotes);
  // 견본 탁자 위 쪽지 더미
  const sampleNotes = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.12), M.note);
  sampleNotes.position.set(2.35, 0.32, -0.55);
  g.add(sampleNotes);
  // 사람 열(얼굴 없는 둥근 꼴, InstancedMesh) — 아홉은 쪽지를 들고 있음(약 90%)
  const PEOPLE = 10;
  const personGeo = new THREE.CapsuleGeometry(0.03, 0.08, 3, 8);
  personGeo.translate(0, 0.07, 0);
  const people = new THREE.InstancedMesh(personGeo, M.figure, PEOPLE);
  const held = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.04, 0.004), M.note, PEOPLE - 1);
  {
    const m = new THREE.Matrix4();
    for (let i = 0; i < PEOPLE; i++) {
      const a = -0.2 + (i / (PEOPLE - 1)) * 2.0;
      const x = 2.35 + Math.cos(a) * 0.42;
      const z = -0.55 + Math.sin(a) * 0.38;
      m.makeTranslation(x, 0, z);
      people.setMatrixAt(i, m);
      if (i < PEOPLE - 1) {
        m.makeTranslation(x + 0.02, 0.1, z + 0.035);
        held.setMatrixAt(i, m);
      }
    }
  }
  people.visible = false;
  held.visible = false;
  g.add(people, held);
  // 전국 선반 쪽지 더미(판매에서 채워짐)
  const shelfNotes = new THREE.Group();
  for (const y of [0.06, 0.31, 0.56]) for (let i = 0; i < 5; i++) {
    const n = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.08), M.note);
    n.position.set(2.62 + i * 0.115, y + 0.03, -1.2);
    shelfNotes.add(n);
  }
  rigid([shelfNotes]);
  shelfNotes.visible = false;
  g.add(shelfNotes);

  // 지어낸 장면(갈림길마다 둘, 숨김)
  const fakeScenes: THREE.Group[][] = FAKES.map((pair) =>
    pair.map(([x, z]) => {
      const f = new THREE.Group();
      f.position.set(x, 0, z);
      f.visible = false;
      g.add(f);
      return f;
    })
  );
  {
    const add = (f: THREE.Group, mat: THREE.Material, size: [number, number, number], p: [number, number, number]): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
      m.position.set(...p);
      f.add(m);
      return m;
    };
    const bot = (f: THREE.Group, p: [number, number, number], rz = 0): void => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.09, 10), M.glass);
      b.position.set(...p);
      b.rotation.z = rz;
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.05, 10), M.wax);
      l.position.set(p[0], p[1] - 0.015, p[2]);
      l.rotation.z = rz;
      f.add(b, l);
    };
    // 1-0 버린다: 쓰레기통 + 기운 병
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.2, 14, 1, true), M.dark);
    t.position.set(0, 0.1, 0);
    fakeScenes[0]![0]!.add(t);
    bot(fakeScenes[0]![0]!, [0.0, 0.2, 0.0], 0.9);
    // 1-1 더 세게만: 병 셋(흔드는 꼴)
    for (const dx of [-0.08, 0, 0.08]) bot(fakeScenes[0]![1]!, [dx, 0.045, 0]);
    // 2-0 그만둔다: 닫힌 상자
    add(fakeScenes[1]![0]!, M.woodLight, [0.22, 0.14, 0.16], [0, 0.07, 0]);
    add(fakeScenes[1]![0]!, M.wood, [0.24, 0.02, 0.18], [0, 0.15, 0]);
    // 2-1 강한 접착제만: 병 여럿
    for (let i = 0; i < 5; i++) bot(fakeScenes[1]![1]!, [-0.12 + i * 0.06, 0.045, (i % 2) * 0.05]);
    // 3-0 그만둔다: 문 닫힌 가게(덧문)
    add(fakeScenes[2]![0]!, M.white, [0.26, 0.26, 0.2], [0, 0.13, 0]);
    add(fakeScenes[2]![0]!, M.steel, [0.24, 0.2, 0.01], [0, 0.12, 0.105]);
    // 3-1 곧바로 전국에: 쌓인 쪽지
    for (let i = 0; i < 4; i++) add(fakeScenes[2]![1]!, M.note, [0.1, 0.06, 0.1], [(i % 2) * 0.1 - 0.05, 0.03 + Math.floor(i / 2) * 0.06, 0]);
    for (const pair of fakeScenes) for (const f of pair) rigid([f]);
  }
  // 「지어낸 장면이에요」 표(한 장, 고른 장면 위로 옮김)
  const fakeTag = new Board(512, 96, 0.5, 0.094, (gg, w, h) => {
    gg.fillStyle = 'rgba(224,123,57,0.95)';
    roundRect(gg, 0, 0, w, h, 24);
    gg.fill();
    gg.fillStyle = '#ffffff';
    gg.font = `900 46px ${FONT}`;
    gg.textAlign = 'center';
    gg.textBaseline = 'middle';
    gg.fillText(UI.fakeScene, w / 2, h / 2 + 2);
  });
  fakeTag.mesh.visible = false;
  fakeTag.mesh.renderOrder = 4;
  g.add(fakeTag.mesh);

  // 학생 인형(몸 + 머리, 얼굴 없음) — 한 묶음
  const fig = new THREE.Group();
  {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.1, 4, 10), M.figure);
    body.position.y = 0.1;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), M.white);
    head.position.y = 0.24;
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.03), M.note);
    bag.position.set(0, 0.12, -0.05);
    fig.add(body, head, bag);
  }
  rigid([fig]);
  fig.position.set(STOPS[0]![0], 0.004, STOPS[0]![1]);
  g.add(fig);

  // 시간 막대 판(뒤 가장자리, 앞을 봄)
  const reached = new Set<number>();
  let showSpan = false;
  const timeline = new Board(2048, 200, 5.4, 0.53, (gg, w, h) => {
    gg.fillStyle = 'rgba(30,26,22,0.92)';
    roundRect(gg, 0, 0, w, h, 26);
    gg.fill();
    const x0 = 140;
    const x1 = w - 140;
    const xa = (y: number): number => x0 + ((y - 1968) / (1980 - 1968)) * (x1 - x0);
    gg.fillStyle = 'rgba(255,255,255,0.35)';
    gg.fillRect(x0, 92, x1 - x0, 8);
    const pts: { x: number; top: string; bot: string; i: number }[] = E.years.map((yy, i) => ({ x: xa(yy.y), top: `${yy.y}`, bot: yy.t, i: i < 1 ? i : i + 1 }));
    // 1968 과 1977 사이 「몇 해 뒤 · 책갈피」(해 없이)
    pts.splice(1, 0, { x: (xa(1968) + xa(1977)) / 2, top: '', bot: E.yearsMid, i: 1 });
    for (const p of pts) {
      const on = reached.has(p.i);
      gg.fillStyle = on ? css(C_COLOR) : 'rgba(255,255,255,0.3)';
      gg.beginPath();
      gg.arc(p.x, 96, on ? 20 : 14, 0, Math.PI * 2);
      gg.fill();
      gg.fillStyle = on ? '#ffffff' : 'rgba(255,255,255,0.45)';
      gg.textAlign = 'center';
      gg.textBaseline = 'middle';
      if (p.top) {
        gg.font = `900 44px ${FONT}`;
        gg.fillText(p.top, p.x, 44);
      }
      gg.font = `800 34px ${FONT}`;
      gg.fillText(p.bot, p.x, 152);
    }
    if (showSpan) {
      gg.strokeStyle = '#ffd9a8';
      gg.lineWidth = 6;
      gg.beginPath();
      gg.moveTo(xa(1968), 14);
      gg.lineTo(xa(1968), 24);
      gg.lineTo(xa(1980), 24);
      gg.lineTo(xa(1980), 14);
      gg.stroke();
      gg.fillStyle = '#ffd9a8';
      gg.font = `900 40px ${FONT}`;
      gg.textAlign = 'center';
      gg.fillText(E.yearsLabel, (xa(1968) + xa(1980)) / 2, 50);
    }
  });
  timeline.mesh.position.set(0, 1.35, -1.56);
  g.add(timeline.mesh);

  // 이름표
  tagAt(L.lab, [-2.85, 0.7, -0.75]);
  tagAt(L.bottle, [-2.62, 0.5, -0.5]);
  tagAt(L.office, [-1.55, 0.62, -0.75]);
  tagAt(L.book, [0.4, 0.82, -0.5]);
  tagAt(L.mark, [0.62, 0.5, -0.35]);
  tagAt(L.shop, [1.2, 0.48, -0.62]);
  tagAt(L.table, [2.35, 0.56, -0.25]);
  tagAt(L.shelf, [2.85, 0.78, -1.2]);
  for (const i of [0, 1, 2]) {
    const [x, z] = STOPS[1 + i * 2 + (i === 2 ? 1 : 0)]!;
    tagAt(fill(L.sign, { 번: i + 1 }), [x, 0.62, z - 0.12]);
  }
  tagAt(NOTE.title, [0, 1.86, -1.6], SR_COLOR);
  tagAt(NOTE.part, [0, 1.72, -1.6], C_COLOR);
  tags.flush(c.kit.root, 'sr:note:tags');

  // ── 상태 ──
  let phase: Phase = 's1';
  let easy = true;
  let demo = false;
  let fast = 1;
  let locked3 = false;
  /** 갈림길마다 고른 지어낸 길 */
  const triedFake: Set<number>[] = [new Set(), new Set(), new Set()];
  let s2Seen = new Set<number>();
  let s3Next = 0;
  let sampled = false;
  let cardNext = 0;
  const cardBad = new Set<number>();
  let markState: 'in' | 'fallen' | 'stuck' | 'peeled' = 'in';
  let busy = false;
  let enterT = 0;
  let firstFrame = -1;
  let xctx: ExperienceCtx | null = null;
  let panel: ExpPanel | null = null;
  let ui: { res: ResultLine; steps: HTMLElement; box: HTMLElement; cards: HTMLElement; end: HTMLElement; tip: HTMLElement } | null = null;

  // 인형 걷기: 경로(점 목록)를 따라
  let walkPath: P2[] = [];
  let walkDone: (() => void) | null = null;
  const walk = (pts: P2[], done?: () => void): void => {
    walkPath = pts.slice();
    walkDone = done ?? null;
    busy = true;
  };
  const route = (from: number, to: number): P2[] => {
    const out: P2[] = [];
    if (to >= from) for (let i = from + 1; i <= to; i++) out.push(STOPS[i]!);
    else for (let i = from - 1; i >= to; i--) out.push(STOPS[i]!);
    return out;
  };
  let figStop = 0;
  const goPhase = (p: Phase): void => {
    const to = STOP_OF[p];
    const path = route(figStop, to);
    phase = p;
    figStop = to;
    if (path.length) {
      walk(path, () => {
        busy = false;
        render();
        focusStage();
      });
      render();
    } else render();
  };

  // 표시 글
  const say = (k: 'ok' | 'bad' | 'info', t: string): void => ui?.res.set(k, t);
  const markPlace = (): void => {
    // 책갈피 자리: in(책 사이) · fallen(바닥) · stuck(쪽에 붙음) · peeled(떼어 듦)
    const v = new THREE.Vector3();
    if (markState === 'fallen') {
      mark.position.set(0.55, 0.006, -0.35);
      mark.rotation.set(0, 0.6, 0);
    } else {
      // 책 좌표 → 모형 좌표
      v.set(markState === 'peeled' ? 0.06 : 0.02, markState === 'peeled' ? 0.08 : 0.022, markState === 'in' ? -0.05 : -0.02);
      book.localToWorld(v);
      g.worldToLocal(v);
      mark.position.copy(v);
      mark.rotation.set(0.5, 0, markState === 'peeled' ? 0.4 : 0);
    }
  };
  const resetScene = (): void => {
    bottle.visible = false;
    hinge.rotation.z = 0;
    markState = 'in';
    glue.visible = false;
    markPlace();
    shopNotes.visible = false;
    people.visible = false;
    held.visible = false;
    shelfNotes.visible = false;
    sampleNotes.visible = true;
    for (const pair of fakeScenes) for (const f of pair) f.visible = false;
    fakeTag.mesh.visible = false;
    fig.position.set(STOPS[0]![0], 0.004, STOPS[0]![1]);
    fig.rotation.y = Math.PI / 2;
    figStop = 0;
    walkPath = [];
    walkDone = null;
    busy = false;
    reached.clear();
    showSpan = false;
    timeline.redraw();
  };
  const reset = (): void => {
    demo = false;
    demoT = -1;
    phase = 's1';
    locked3 = false;
    for (const t of triedFake) t.clear();
    s2Seen = new Set();
    s3Next = 0;
    sampled = false;
    cardNext = 0;
    cardBad.clear();
    resetScene();
    ui?.end.replaceChildren();
    say('info', E.how);
    render();
    focusStage();
  };
  const reach = (i: number): void => {
    reached.add(i);
    timeline.redraw();
  };

  // 카메라: 단계 자리 앞
  const viewAt = (stop: number, wide = false): View => {
    const [sx, sz] = STOPS[stop]!;
    // 창이 화면 오른쪽을 덮으므로 보는 곳을 오른쪽으로 조금 옮겨 모형이 왼쪽에 오게
    const lx = wide ? 0.25 : Math.max(-2.2, Math.min(2.6, sx + 0.45));
    const p = new THREE.Vector3(lx, wide ? 3.5 : 1.5, wide ? 5.8 : sz + 2.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw).add(g.position);
    const tt = new THREE.Vector3(lx, wide ? 0.1 : 0.25, wide ? -0.2 : sz - 0.55).applyAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw).add(g.position);
    return { pos: [p.x, p.y, p.z], target: [tt.x, tt.y, tt.z] };
  };
  const focusStage = (): void => {
    if (!xctx) return;
    focusFit(xctx, viewAt(STOP_OF[phase], phase === 'cards' || phase === 'done'), 0.9);
  };

  // ── 동작 ──
  const act = (): void => {
    if (busy) return;
    if (phase === 's1') {
      bottle.visible = true;
      bottle.scale.setScalar(0.01);
      anim = { t: 0, dur: 0.8, f: (k) => bottle.scale.setScalar(Math.max(0.01, k)) };
      reach(0);
      say('info', E.s1.done);
      goPhase('f1');
    } else if (phase === 's4') {
      shopNotes.visible = true;
      reach(2);
      say('info', E.s4.done);
      goPhase('f3');
    }
  };
  const spot = (i: number): void => {
    if (busy || phase !== 's2') return;
    s2Seen.add(i);
    say('info', fill(E.s2.none, { 곳: E.s2.spots[i]! }));
    if (s2Seen.size >= E.s2.spots.length) {
      say('info', E.s2.done);
      goPhase('f2');
    } else render();
  };
  const forkIndex = (): number => (phase === 'f1' ? 0 : phase === 'f2' ? 1 : phase === 'f3' ? 2 : -1);
  const forkText = (i: number): typeof E.fork1 => [E.fork1, E.fork2, E.fork3][i]!;
  const fork = (choice: 'r' | 0 | 1): void => {
    const fi = forkIndex();
    if (busy || fi < 0) return;
    const ft = forkText(fi);
    for (const pair of fakeScenes) for (const f of pair) f.visible = false;
    fakeTag.mesh.visible = false;
    if (choice === 'r') {
      if (fi === 0) locked3 = false;
      say('ok', ft.ok);
      goPhase(fi === 0 ? 's2' : fi === 1 ? 's3' : 's5');
      return;
    }
    triedFake[fi]!.add(choice);
    if (fi === 0 && choice === 1) locked3 = true;
    const sc = fakeScenes[fi]![choice]!;
    sc.visible = true;
    const [fx, fz] = FAKES[fi]![choice]!;
    fakeTag.mesh.position.set(fx, 0.42, fz);
    fakeTag.mesh.visible = true;
    const here = STOPS[figStop]!;
    const mid: P2 = [here[0] + (fx - here[0]) * 0.6, here[1] + (fz - here[1]) * 0.6];
    say('bad', ft.fakeMsg[choice]!);
    walk([mid, here], () => {
      busy = false;
      if (ui) ui.res.el.textContent = `${ft.fakeMsg[choice]} ${E.back}`; // 같은 실패 소리를 두 번 내지 않게 글만 잇는다
      render();
    });
    render();
  };
  const s3act = (i: number): void => {
    if (busy || phase !== 's3') return;
    if (locked3) return;
    // 책 펼치기는 언제든 해 볼 수 있음(바르지 않은 책갈피는 또 빠짐)
    if (i === 2 && s3Next < 2) {
      markState = 'fallen';
      markPlace();
      return say('bad', E.s3.noGlue);
    }
    if (i !== s3Next) return say('bad', fill(E.s3.order, { '할 일': E.s3.acts[s3Next]! }));
    if (i === 0) {
      anim = { t: 0, dur: 0.7, f: (k) => (hinge.rotation.z = -k * 0.05) };
      markState = 'fallen';
      markPlace();
      say('info', E.s3.fall);
    } else if (i === 1) {
      glue.visible = true;
      say('info', E.s3.glued);
    } else if (i === 2) {
      markState = 'stuck';
      markPlace();
      say('info', E.s3.stuck);
    } else if (i === 3) {
      markState = 'peeled';
      markPlace();
      say('info', E.s3.peeled);
    } else if (i === 4) {
      markState = 'stuck';
      markPlace();
      reach(1);
      say('ok', E.s3.ok);
      s3Next = 5;
      goPhase('s4');
      return;
    }
    s3Next = i + 1;
    render();
  };
  const sample = (): void => {
    if (busy || phase !== 's5' || sampled) return;
    sampled = true;
    people.visible = true;
    held.visible = true;
    sampleNotes.visible = false;
    reach(3);
    say('info', E.s5.sampled);
    render();
  };
  const sell = (): void => {
    if (busy || phase !== 's5') return;
    if (!sampled) return say('bad', E.s5.needSample);
    shelfNotes.visible = true;
    reach(4);
    showSpan = true;
    timeline.redraw();
    say('info', E.s5.sold);
    goPhase('cards');
  };
  const card = (n: number): void => {
    if (busy || phase !== 'cards') return;
    if (n < cardNext) return;
    if (n !== cardNext) {
      cardBad.add(n);
      const msg = cardNext === 0 ? E.cards.failFirst : n >= 5 && cardNext <= 4 ? E.cards.failSell : fill(E.cards.failOther, { 앞: E.cards.items[cardNext - 1]! });
      say('bad', msg);
      render();
      setTimeout(() => {
        cardBad.delete(n);
        render();
      }, 700);
      return;
    }
    cardNext++;
    if (cardNext >= E.cards.items.length) {
      phase = 'done';
      say('ok', demo ? E.demoDone : E.result.body[0]!);
      demo = false;
      showEnd();
      focusStage();
    } else say('info', E.cards.do);
    render();
  };
  const showEnd = (): void => {
    if (!ui) return;
    const end = ui.end;
    end.replaceChildren();
    end.appendChild(el('p', 'sr-sec', E.result.title));
    for (const t of E.result.body) end.appendChild(el('p', 'mk-exp-text', t));
    end.appendChild(el('p', 'sr-sec', E.chain.title));
    end.appendChild(el('p', 'mk-exp-text', E.chain.a));
    end.appendChild(el('p', 'mk-exp-text', E.chain.b));
  };

  // ── 창 그리기 ──
  const render = (): void => {
    if (!ui) return;
    // 위 단계 칸
    ui.steps.replaceChildren();
    const cur = STAGE_OF[phase];
    E.stages.forEach((t, i) => {
      const sp = el('span', '', i === 2 && locked3 ? `${t} · ${E.locked}` : t);
      if (i < cur || phase === 'done') sp.classList.add('done');
      if (i === cur && phase !== 'done') sp.classList.add('on');
      if (i === 2 && locked3) sp.classList.add('lock');
      ui!.steps.appendChild(sp);
    });
    const box = ui.box;
    box.replaceChildren();
    ui.tip.textContent = busy ? E.walking : '';
    const blink = (b: HTMLButtonElement, on: boolean): void => {
      if (on && easy && !demo && !busy) b.classList.add('sr-blink');
      if (busy || demo) b.disabled = true;
    };
    const fi = forkIndex();
    if (phase === 's1') {
      box.append(el('p', 'sr-sec', E.s1.title), el('p', 'mk-exp-text', E.s1.do));
      blink(btn(box, E.s1.act, act, true), true);
    } else if (fi >= 0) {
      const ft = forkText(fi);
      box.append(el('p', 'sr-sec', ft.ask));
      const col = el('div', 'sr-col');
      for (const o of ORDER[fi]!) {
        const label = o === 'r' ? ft.real : ft.fakes[o]!;
        const b = btn(col, label, () => fork(o));
        if (o !== 'r' && triedFake[fi]!.has(o)) b.appendChild(el('span', 'sr-fake', UI.fakeFork));
        blink(b, o === 'r');
      }
      box.appendChild(col);
      if (easy && !busy) ui.tip.textContent = ft.hint;
    } else if (phase === 's2') {
      box.append(el('p', 'sr-sec', E.s2.title), el('p', 'mk-exp-text', E.s2.do));
      const r = el('div', 'sr-row');
      E.s2.spots.forEach((t, i) => {
        const b = btn(r, t, () => spot(i));
        if (s2Seen.has(i)) b.classList.add('sr-done');
        blink(b, !s2Seen.has(i) && [...Array(3).keys()].find((k) => !s2Seen.has(k)) === i);
      });
      box.appendChild(r);
    } else if (phase === 's3') {
      box.append(el('p', 'sr-sec', E.s3.title), el('p', 'mk-exp-text', E.s3.story), el('p', 'mk-exp-text', E.s3.do));
      const col = el('div', 'sr-col');
      E.s3.acts.forEach((t, i) => {
        const b = btn(col, t, () => s3act(i));
        if (i < s3Next) b.classList.add('sr-done');
        blink(b, i === s3Next);
      });
      box.appendChild(col);
    } else if (phase === 's4') {
      box.append(el('p', 'sr-sec', E.s4.title), el('p', 'mk-exp-text', E.s4.do));
      blink(btn(box, E.s4.act, act, true), true);
    } else if (phase === 's5') {
      box.append(el('p', 'sr-sec', E.s5.title), el('p', 'mk-exp-text', E.s5.do));
      const r = el('div', 'sr-row');
      const b1 = btn(r, E.s5.sample, sample);
      if (sampled) b1.classList.add('sr-done');
      blink(b1, !sampled);
      blink(btn(r, E.s5.sell, sell, true), sampled);
      box.appendChild(r);
    } else if (phase === 'cards' || phase === 'done') {
      box.append(el('p', 'sr-sec', E.cards.title), el('p', 'mk-exp-text', E.cards.do));
      const slots = el('div', 'sr-slots');
      E.cards.items.forEach((t, i) => {
        const d = el('div', i < cardNext ? 'fill' : '', i < cardNext ? t : fill(E.cards.slot, { 번: i + 1 }));
        slots.appendChild(d);
      });
      const cards = el('div', 'sr-cards');
      for (const n of CARD_ORDER) {
        const b = el('button', '', E.cards.items[n]!);
        b.type = 'button';
        if (n < cardNext) b.classList.add('used');
        if (cardBad.has(n)) b.classList.add('bad');
        if (easy && !demo && n === cardNext && phase === 'cards') b.classList.add('sr-blink');
        b.addEventListener('click', () => card(n));
        cards.appendChild(b);
      }
      box.append(slots, cards);
    }
  };

  // 시범: 실제 길만 따라
  let demoT = -1;
  let demoQ: (() => void)[] = [];
  const startDemo = (): void => {
    reset();
    demo = true;
    say('info', E.demo);
    demoQ = [
      act,
      () => fork('r'),
      () => spot(0),
      () => spot(1),
      () => spot(2),
      () => fork('r'),
      ...[0, 1, 2, 3, 4].map((i) => () => s3act(i)),
      act,
      () => fork('r'),
      sample,
      sell,
      ...E.cards.items.map((_t, i) => () => card(i))
    ];
    demoT = 1.0;
    render();
  };

  // 짧은 움직임 하나
  let anim: { t: number; dur: number; f: (k: number) => void } | null = null;

  const exp = new Exp({
    title: NOTE.title,
    line: NOTE.line,
    desc: [],
    view: viewAt(0, true),
    orbit: [1.2, 7],
    build: (x, p) => {
      xctx = x;
      panel = p;
      enterT = performance.now();
      firstFrame = -1;
      p.text(E.honest, 'mk-exp-note');
      levelRow(p, E.easy, E.normal, (e) => {
        easy = e;
        render();
      });
      const steps = el('div', 'sr-steps');
      const res = resultLine(p.body);
      const box = el('div');
      const tip = el('div', 'sr-tip');
      const cards = el('div');
      const end = el('div');
      p.body.append(steps, box, tip, cards, end);
      const r = el('div', 'sr-row');
      btn(r, UI.demo, startDemo);
      btn(r, UI.reset, reset);
      p.body.appendChild(r);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', UI.fakeFork);
      p.body.appendChild(n);
      ui = { res, steps, box, cards, end, tip };
      reset();
      setHook('__invStoryNote', hook);
    },
    after: (_x, p) => {
      p.text(NOTE.desc);
      infoInto(p, STATIONS[NOTE.id], C_COLOR);
    },
    exit: () => {
      reset();
      ui = null;
      xctx = null;
      panel = null;
      setHook('__invStoryNote', null);
      // 체험 밖 모습: 길 끝까지 채운 모습
      showIdle();
    }
  });
  const showIdle = (): void => {
    bottle.visible = true;
    shelfNotes.visible = true;
    shopNotes.visible = true;
    people.visible = true;
    held.visible = true;
    sampleNotes.visible = false;
    markState = 'stuck';
    markPlace();
    for (const i of [0, 1, 2, 3, 4]) reached.add(i);
    showSpan = true;
    timeline.redraw();
  };
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    act: () => act(),
    fork: (o: 'r' | 0 | 1) => fork(o),
    spot: (i: number) => spot(i),
    s3: (i: number) => s3act(i),
    sample: () => sample(),
    sell: () => sell(),
    card: (n: number) => card(n),
    demo: () => startDemo(),
    reset: () => reset(),
    easy: (v: boolean) => {
      easy = v;
      render();
    },
    state: () => ({
      id: NOTE.id,
      phase,
      stage: STAGE_OF[phase],
      busy,
      demo,
      easy,
      locked3,
      fakes: triedFake.map((t) => [...t]),
      s2: [...s2Seen],
      s3Next,
      sampled,
      cardNext,
      reached: [...reached],
      fakeScene: fakeTag.mesh.visible,
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? '',
      tip: ui?.tip.textContent ?? '',
      firstFrameMs: firstFrame,
      panel: !!panel
    })
  };
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  c.kit.station({ id: NOTE.id, title: NOTE.title, pos: [X + fx * 2.3, Z + fz * 2.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.0, bubbleY: top + 1.6, verb: NOTE.verb, experience: exp, desc: NOTE.desc });
  resetScene();
  showIdle();

  const r0 = rng(3);
  const bob = r0() * 6;
  return {
    update(dt0, t) {
      if (ui && firstFrame < 0) firstFrame = performance.now() - enterT;
      const dt = dt0 * fast;
      if (anim) {
        anim.t += dt;
        const k = Math.min(1, anim.t / anim.dur);
        anim.f(k);
        if (k >= 1) anim = null;
      }
      // 걷기
      if (walkPath.length) {
        const [tx2, tz2] = walkPath[0]!;
        const dx = tx2 - fig.position.x;
        const dz = tz2 - fig.position.z;
        const d = Math.hypot(dx, dz);
        const step = 0.9 * dt;
        if (d > 1e-4) fig.rotation.y = ease(fig.rotation.y, Math.atan2(dx, dz), dt, 10);
        if (d <= step) {
          fig.position.x = tx2;
          fig.position.z = tz2;
          walkPath.shift();
          if (!walkPath.length) {
            const f = walkDone;
            walkDone = null;
            f?.();
          }
        } else {
          fig.position.x += (dx / d) * step;
          fig.position.z += (dz / d) * step;
        }
        fig.position.y = 0.004 + Math.abs(Math.sin(t * 9)) * 0.012;
      } else fig.position.y = 0.004;
      if (fakeTag.mesh.visible) fakeTag.mesh.position.y = 0.42 + Math.sin(t * 2 + bob) * 0.01;
      if (bottle.visible && phase === 'f1' && triedFake[0]!.has(1)) bottle.rotation.z = Math.sin(t * 14) * 0.15;
      else bottle.rotation.z = 0;
      // 시범
      if (demo && demoT >= 0 && !busy) {
        demoT -= dt;
        if (demoT < 0) {
          const f = demoQ.shift();
          if (f) {
            f();
            demoT = phase === 'cards' ? 0.45 : 1.1;
          } else demoT = -1;
        }
      }
    },
    dispose() {
      setHook('__invStoryNote', null);
    }
  };
}
