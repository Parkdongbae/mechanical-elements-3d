// ★ 발명 작업실 전용 장면 — 방과 떨어진 곳(ORIGIN)에 지어 두고 체험 때만 isolate 로 보인다. 빛은 장면 안에 따로 둔다(점 조명 없음).
// 왼쪽: 일곱 칸 선반(위 줄 「이렇게도 볼 수 있어요」, 아래 줄 「교과서의 보기」) — 앞면은 다시 그리는 그림판 하나(칸 이름·읽은 불·놓인 카드).
//       그 앞 카드 받침(남은 카드 그림판)과 날아가는 카드 한 장.
// 오른쪽: 작업대 위 연필·가방·자동차(하나씩 보임), 부품 상자, 「쓰임」 표시판, 「내가 만든 생각」 서랍장.
// 이름 없는 보통 물건으로 단순하게 그렸어요.

import * as THREE from 'three';
import { type Ctx, Board, canvasTex, rng, tagSheet, box, cyl, wrapFill, IV_COLOR, C_COLOR, A_COLOR, D_COLOR } from '../common';
import { MATCH, SEVEN_Q, LABEL } from '../data';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';

export const ORIGIN = new THREE.Vector3(0, 0, 90);

/** 선반 그림판 크기(px)와 칸 자리 */
export const SH = { pw: 2048, ph: 1056, w: 3.2, h: 1.65, x: -1.0, y: 1.6, z: -1.9, left: 230, head: 170 } as const;
export const COL_W = (SH.pw - SH.left - 10) / 7;
export const ROW_H = (SH.ph - SH.head - 10) / 2;
/** 카드 받침 그림판 */
export const ST = { pw: 1024, ph: 440, w: 1.5, h: 0.64, x: -1.0, y: 0.82, z: -0.15, tilt: -1.05 } as const;
/** 닫힌 서랍의 z(앞판이 장 앞면에 거의 맞음) */
export const DRAWER_Z = -1.86;
/** 가방 몸통 바닥이 작업대에 닿거나(바퀴 없음) 바퀴만큼 들리는 높이 */
export const BAG_LIFT = 0.04;
/** 작업대 */
export const BENCH = { x: 2.1, z: -1.0, top: 0.86 } as const;

export interface MatchScene {
  group: THREE.Group;
  shelf: Board;
  stand: Board;
  fly: Board;
  sign: Board;
  /** 작업대 물건 셋: 연필·가방·자동차 */
  things: THREE.Group[];
  eraser: THREE.Object3D;
  wheels: THREE.Object3D;
  cord: THREE.Object3D;
  roof: THREE.Object3D;
  drawer: THREE.Object3D;
}

export function buildMatchScene(c: Ctx): MatchScene {
  const g = new THREE.Group();
  g.name = 'iv:matchRoom';
  g.position.copy(ORIGIN);
  g.visible = false;
  const M = c.M;
  const add = (o: THREE.Object3D): void => {
    g.add(o);
  };
  // 바닥(밝은 나무 널빤지)
  const floorTex = canvasTex(512, 512, (q) => {
    const r = rng(31);
    for (let row = 0; row < 16; row++) {
      let x = -r() * 120;
      while (x < 512) {
        const len = 90 + r() * 120;
        const v = 0.86 + r() * 0.18;
        q.fillStyle = `rgb(${Math.round(214 * v)},${Math.round(176 * v)},${Math.round(128 * v)})`;
        q.fillRect(x, row * 32, len, 32);
        q.fillStyle = 'rgba(80,45,15,.35)';
        q.fillRect(x + len - 1, row * 32, 2, 32);
        x += len;
      }
      q.fillStyle = 'rgba(80,45,15,.3)';
      q.fillRect(0, row * 32 + 31, 512, 1.5);
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(3, 3);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.75 }));
  floor.rotation.x = -Math.PI / 2;
  add(floor);
  // 뒷벽(회벽) + 징두리 판 + 옆벽
  const back = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.2), M.plaster);
  back.position.set(0, 2.1, -2.4);
  add(back);
  add(box(M.wood, [10, 1.0, 0.04], [0, 0.5, -2.37]));
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.2), M.plaster);
    w.rotation.y = -sx * (Math.PI / 2);
    w.position.set(sx * 4.9, 2.1, 0);
    add(w);
  }
  // 간판
  const signTex = canvasTex(1024, 160, (q) => {
    q.fillStyle = '#3a2614';
    roundRect(q, 0, 0, 1024, 160, 20);
    q.fill();
    q.fillStyle = css(IV_COLOR);
    q.fillRect(0, 0, 14, 160);
    q.fillStyle = '#fbf3e4';
    q.font = `900 60px ${FONT}`;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText(MATCH.sign, 512, 58);
    q.fillStyle = '#ffd27a';
    q.font = `800 38px ${FONT}`;
    q.fillText(MATCH.signSub, 512, 122);
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.5), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.55 }));
  top.position.set(0.6, 3.45, -2.36);
  add(top);

  // ── 일곱 칸 선반(나무 틀 + 앞 그림판) ──
  const frame = new THREE.Group();
  const fw = SH.w + 0.12;
  const fh = SH.h + 0.12;
  frame.add(box(M.woodDark, [fw, fh, 0.05], [SH.x, SH.y, SH.z - 0.2]));
  frame.add(box(M.wood, [fw, 0.06, 0.28], [SH.x, SH.y + fh / 2, SH.z - 0.1]), box(M.wood, [fw, 0.06, 0.28], [SH.x, SH.y - fh / 2, SH.z - 0.1]));
  frame.add(box(M.wood, [0.06, fh, 0.28], [SH.x - fw / 2, SH.y, SH.z - 0.1]), box(M.wood, [0.06, fh, 0.28], [SH.x + fw / 2, SH.y, SH.z - 0.1]));
  for (const [lx] of [[-0.5], [0.5]]) frame.add(box(M.woodDark, [0.08, SH.y - fh / 2, 0.08], [SH.x + lx! * (fw - 0.2), (SH.y - fh / 2) / 2, SH.z - 0.1]));
  add(frame);
  const shelf = new Board(SH.pw, SH.ph, SH.w, SH.h, () => undefined, 0.85);
  shelf.mesh.position.set(SH.x, SH.y, SH.z);
  shelf.mesh.name = 'iv:matchShelf';
  add(shelf.mesh);

  // ── 카드 받침(탁자 + 비스듬한 그림판) ──
  const tbl = new THREE.Group();
  tbl.add(box(M.wood, [1.7, 0.05, 0.7], [ST.x, 0.62, ST.z + 0.05]));
  for (const dx of [-0.78, 0.78]) for (const dz of [-0.28, 0.28]) tbl.add(box(M.woodDark, [0.05, 0.62, 0.05], [ST.x + dx, 0.31, ST.z + 0.05 + dz]));
  // 비스듬한 판의 뒤쪽 받침대(판이 탁자에 박히거나 뜨지 않게)
  for (const dx of [-0.6, 0.6]) tbl.add(box(M.woodDark, [0.05, 0.28, 0.05], [ST.x + dx, 0.785, ST.z - 0.21]));
  add(tbl);
  const stand = new Board(ST.pw, ST.ph, ST.w, ST.h, () => undefined, 0.85);
  stand.mesh.position.set(ST.x, ST.y, ST.z);
  stand.mesh.rotation.x = ST.tilt;
  stand.mesh.name = 'iv:matchStand';
  add(stand.mesh);
  // 날아가는 카드
  const fly = new Board(320, 200, 0.34, 0.21, () => undefined, 0.9);
  fly.mesh.visible = false;
  fly.mesh.renderOrder = 4;
  add(fly.mesh);

  // ── 작업대 ──
  const bench = new THREE.Group();
  bench.add(box(M.wood, [2.2, 0.06, 0.9], [BENCH.x, BENCH.top - 0.03, BENCH.z]));
  for (const dx of [-1.0, 1.0]) for (const dz of [-0.38, 0.38]) bench.add(box(M.woodDark, [0.07, BENCH.top - 0.06, 0.07], [BENCH.x + dx, (BENCH.top - 0.06) / 2, BENCH.z + dz]));
  bench.add(box(M.woodDark, [2.1, 0.04, 0.8], [BENCH.x, 0.22, BENCH.z]));
  // 부품 상자(오른쪽 끝)
  const px = BENCH.x + 0.82;
  const pz = BENCH.z + 0.12;
  bench.add(box(M.red, [0.4, 0.14, 0.3], [px, BENCH.top + 0.07, pz]));
  bench.add(cyl(M.rubber, 0.035, 0.02, [px - 0.1, BENCH.top + 0.16, pz], 'z', 12), cyl(M.yellow, 0.012, 0.06, [px + 0.06, BENCH.top + 0.16, pz - 0.05], 'x', 8));
  bench.add(box(c.P.get('iv:pinkRubber', () => new THREE.MeshStandardMaterial({ color: 0xe98aa0, roughness: 0.8 })), [0.04, 0.03, 0.03], [px + 0.08, BENCH.top + 0.16, pz + 0.06]));
  add(bench);
  // 「쓰임」 표시판(작업대 뒤 기둥 위)
  bench.add(box(M.woodDark, [0.05, 1.1, 0.05], [BENCH.x - 0.7, BENCH.top + 0.55, BENCH.z - 0.43]), box(M.woodDark, [0.05, 1.1, 0.05], [BENCH.x + 0.7, BENCH.top + 0.55, BENCH.z - 0.43]));
  const sign = new Board(768, 300, 1.5, 0.586, () => undefined, 0.85);
  sign.mesh.position.set(BENCH.x, BENCH.top + 1.15, BENCH.z - 0.4);
  sign.mesh.name = 'iv:matchSign';
  add(sign.mesh);

  // ── 연필(누운 육각 몸통, 왼쪽 끝 속은 홈을 판 빈 자리 + 그 안에 끼운 지우개 — N1-098) ──
  const pencil = new THREE.Group();
  {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 6), M.yellow);
    body.rotation.z = Math.PI / 2;
    // 깎은 나무 끝(왼쪽)과 홈의 어두운 속
    const woodEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.022, 0.05, 6), M.woodLight);
    woodEnd.rotation.z = -Math.PI / 2;
    woodEnd.position.x = -0.375;
    pencil.add(woodEnd, cyl(M.ink, 0.016, 0.004, [-0.401, 0, 0], 'x', 12));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 6), M.woodLight);
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = 0.4;
    const lead = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.035, 6), M.ink);
    lead.rotation.z = -Math.PI / 2;
    lead.position.x = 0.46;
    pencil.add(body, tip, lead);
  }
  const eraser = new THREE.Group();
  eraser.add(cyl(c.P.get('iv:pinkRubber', () => new THREE.MeshStandardMaterial({ color: 0xe98aa0, roughness: 0.8 })), 0.017, 0.1, [-0.385, 0, 0], 'x', 12));
  pencil.add(eraser);
  pencil.position.set(BENCH.x - 0.15, BENCH.top + 0.04, BENCH.z + 0.05);
  // ── 가방(몸통 + 손잡이 + 바퀴 둘 + 끄는 끈) ──
  const bag = new THREE.Group();
  {
    bag.add(box(c.P.get('iv:bagCloth', () => new THREE.MeshStandardMaterial({ color: 0x3f6e9a, roughness: 0.85 })), [0.62, 0.42, 0.24], [0, 0.25, 0]));
    bag.add(box(M.ink, [0.2, 0.04, 0.04], [0, 0.49, 0]));
  }
  const wheels = new THREE.Group();
  // 몸통 바닥(y 0.04) 아래에 네 바퀴 — 바퀴가 있으면 가방이 그만큼 들린다(index.ts 의 BAG_LIFT)
  for (const dx of [-0.24, 0.24]) for (const dz of [-0.09, 0.09]) wheels.add(cyl(M.rubber, 0.04, 0.03, [dx, 0, dz], 'z', 14));
  const cord = new THREE.Group();
  {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.31, 0.4, 0), new THREE.Vector3(-0.42, 0.42, 0), new THREE.Vector3(-0.55, 0.3, 0.02), new THREE.Vector3(-0.62, 0.12, 0.04)]);
    cord.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.008, 5, false), M.ink));
  }
  bag.add(wheels, cord);
  bag.position.set(BENCH.x - 0.1, BENCH.top, BENCH.z);
  // ── 자동차(몸체 + 바퀴 넷 + 지붕) ──
  const car = new THREE.Group();
  {
    car.add(box(M.green, [0.72, 0.14, 0.32], [0, 0.11, 0]));
    car.add(box(M.green, [0.4, 0.03, 0.3], [-0.04, 0.2, 0]));
    for (const dx of [-0.24, 0.24]) for (const dz of [-0.165, 0.165]) car.add(cyl(M.rubber, 0.055, 0.04, [dx, 0.055, dz], 'z', 14));
    for (const dz of [-0.13, 0.13]) car.add(box(M.steelDark, [0.04, 0.12, 0.02], [0.14, 0.27, dz]), box(M.steelDark, [0.04, 0.12, 0.02], [-0.22, 0.27, dz]));
  }
  const roof = new THREE.Group();
  roof.add(box(M.green, [0.42, 0.025, 0.3], [-0.04, 0.34, 0]));
  car.add(roof);
  car.position.set(BENCH.x - 0.15, BENCH.top, BENCH.z + 0.02);
  const things = [pencil, bag, car];
  for (const t of things) {
    t.visible = false;
    add(t);
  }

  // ── 「내가 만든 생각」 서랍장(오른쪽 구석) ──
  const cab = new THREE.Group();
  cab.add(box(M.woodDark, [0.7, 0.95, 0.5], [4.0, 0.475, -1.9]));
  add(cab);
  const drawer = new THREE.Group();
  drawer.add(box(M.woodLight, [0.62, 0.22, 0.46], [0, 0, 0]), box(M.brass, [0.14, 0.03, 0.03], [0, 0, 0.245]));
  drawer.position.set(4.0, 0.7, DRAWER_Z);
  add(drawer);

  // ── 이름표 ──
  const L = MATCH.tags;
  const tags = tagSheet(
    [
      { text: L.shelf, pos: [SH.x, SH.y + SH.h / 2 + 0.16, SH.z + 0.02], color: C_COLOR },
      { text: L.cardStand, pos: [ST.x + 0.55, 0.55, ST.z + 0.42], color: C_COLOR },
      { text: L.bench, pos: [BENCH.x - 0.8, BENCH.top + 0.05, BENCH.z + 0.47], color: C_COLOR },
      { text: L.parts, pos: [px, BENCH.top + 0.32, pz + 0.1], color: C_COLOR },
      { text: L.sign, pos: [BENCH.x, BENCH.top + 1.53, BENCH.z - 0.38], color: C_COLOR },
      { text: L.drawer, pos: [4.0, 1.12, -1.6], color: C_COLOR }
    ],
    0.07
  );
  tags.name = 'iv:matchTags';
  add(tags);

  // ── 빛(장면 안) ──
  const hemi = new THREE.HemisphereLight(0xfff8ee, 0x4a3a2c, c.bright ? 1.7 : 1.25);
  add(hemi);
  const key = new THREE.SpotLight(0xfff4e4, 260, 0, 0.75, 0.5, 2);
  key.position.set(0.4, 3.8, 3.0);
  key.target.position.set(0.4, 1.1, -1.2);
  add(key);
  add(key.target);
  const keyB = new THREE.SpotLight(0xffeedd, 120, 0, 0.5, 0.6, 2);
  keyB.position.set(2.4, 3.4, 1.4);
  keyB.target.position.set(2.1, 0.9, -1.0);
  add(keyB);
  add(keyB.target);
  return { group: g, shelf, stand, fly, sign, things, eraser, wheels, cord, roof, drawer };
}

/** 칸 가운데(px) → 장면 좌표 */
export function cellPos(col: number, row: number, k = 0): THREE.Vector3 {
  const cx = SH.left + col * COL_W + COL_W / 2;
  const cy = SH.head + row * ROW_H + 70 + k * 132;
  return new THREE.Vector3(SH.x - SH.w / 2 + (cx / SH.pw) * SH.w, SH.y + SH.h / 2 - (cy / SH.ph) * SH.h, SH.z + 0.03);
}

/** 선반 그림판 그리기 */
export function drawShelf(
  q: CanvasRenderingContext2D,
  o: { easy: boolean; read: boolean[]; on: number; placed: { id: string; col: number; row: number }[]; showRows: boolean; bad: { col: number; row: number } | null; blink: boolean }
): void {
  const W = SH.pw;
  const H = SH.ph;
  q.fillStyle = '#f7efe0';
  q.fillRect(0, 0, W, H);
  // 줄 이름(왼쪽)
  const rows: [string, string][] = [
    [LABEL.real, '#3f9e6e'],
    [LABEL.book, '#4a78c8']
  ];
  rows.forEach(([t, col], r) => {
    const y = SH.head + r * ROW_H;
    q.fillStyle = col;
    q.globalAlpha = o.showRows ? 1 : 0.35;
    roundRect(q, 10, y + 6, SH.left - 20, ROW_H - 12, 18);
    q.fill();
    q.globalAlpha = 1;
    q.fillStyle = '#fffaf0';
    q.font = `900 40px ${FONT}`;
    q.textAlign = 'center';
    q.textBaseline = 'top';
    const words = t.split(' ');
    const lines = words.length > 2 ? [words.slice(0, 2).join(' '), words.slice(2).join(' ')] : [words[0]!, words.slice(1).join(' ')];
    lines.forEach((ln, i) => q.fillText(ln, SH.left / 2, y + ROW_H / 2 - 50 + i * 52));
  });
  // 칸
  SEVEN_Q.forEach((s, col) => {
    const x = SH.left + col * COL_W;
    const on = col === o.on;
    q.fillStyle = on ? css(IV_COLOR) : o.read[col] ? '#5a4632' : '#7a6650';
    roundRect(q, x + 5, 8, COL_W - 10, SH.head - 14, 16);
    q.fill();
    // 읽은 불
    q.fillStyle = o.read[col] ? '#ffd760' : 'rgba(255,255,255,.25)';
    q.beginPath();
    q.arc(x + COL_W - 30, 34, 13, 0, Math.PI * 2);
    q.fill();
    q.fillStyle = '#fffaf0';
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.font = `900 46px ${FONT}`;
    q.fillText(s.name, x + COL_W / 2, o.easy ? 64 : 84);
    if (o.easy) {
      let fs = 28;
      q.font = `700 ${fs}px ${FONT}`;
      const w = `(${s.word})`;
      while (fs > 16 && q.measureText(w).width > COL_W - 24) q.font = `700 ${--fs}px ${FONT}`;
      q.fillText(w, x + COL_W / 2, 124);
    }
    for (let r = 0; r < 2; r++) {
      const y = SH.head + r * ROW_H;
      q.fillStyle = r === 0 ? 'rgba(63,158,110,.1)' : 'rgba(74,120,200,.1)';
      roundRect(q, x + 5, y + 6, COL_W - 10, ROW_H - 12, 14);
      q.fill();
      q.strokeStyle = on ? css(IV_COLOR) : 'rgba(90,70,50,.35)';
      q.lineWidth = on ? 6 : 3;
      roundRect(q, x + 5, y + 6, COL_W - 10, ROW_H - 12, 14);
      q.stroke();
      if (o.bad && o.bad.col === col && o.bad.row === r && o.blink) {
        q.strokeStyle = '#ff3a2a';
        q.lineWidth = 10;
        roundRect(q, x + 8, y + 9, COL_W - 16, ROW_H - 18, 14);
        q.stroke();
      }
    }
  });
  // 놓인 카드
  const count = new Map<string, number>();
  for (const p of o.placed) {
    const key = `${p.col}:${p.row}`;
    const k = count.get(key) ?? 0;
    count.set(key, k + 1);
    const cd = MATCH.cards.find((m) => m.id === p.id);
    if (!cd) continue;
    const x = SH.left + p.col * COL_W + 14;
    const y = SH.head + p.row * ROW_H + 16 + k * 134;
    q.fillStyle = '#fffaf0';
    roundRect(q, x, y, COL_W - 28, 124, 12);
    q.fill();
    q.fillStyle = cd.kind === 'real' ? '#3f9e6e' : '#4a78c8';
    q.fillRect(x, y, COL_W - 28, 12);
    q.fillStyle = '#2a241e';
    q.textAlign = 'center';
    q.textBaseline = 'top';
    let fs = 27;
    q.font = `800 ${fs}px ${FONT}`;
    while (fs > 18 && q.measureText(cd.text).width > (COL_W - 44) * 3) q.font = `800 ${--fs}px ${FONT}`;
    wrapFill(q, cd.text, x + (COL_W - 28) / 2, y + 22, COL_W - 44, fs * 1.18, true, 3);
  }
  void H;
}

/** 카드 받침 그림판: 이 판의 카드(4 × 2). 놓은 카드 자리는 null 로 비워 둔다(카드가 자리를 옮기지 않아 눌러 고르기와 어긋나지 않게) */
export function drawStand(q: CanvasRenderingContext2D, o: { ids: (string | null)[]; sel: string | null; easy: boolean; shake: string | null; flash: boolean }): void {
  const W = ST.pw;
  const H = ST.ph;
  q.fillStyle = '#6b4626';
  q.fillRect(0, 0, W, H);
  const cols = 4;
  const cw = (W - 30) / cols;
  const ch = (H - 30) / 2;
  o.ids.forEach((id, i) => {
    const cd = MATCH.cards.find((m) => m.id === id);
    if (!cd) return;
    const x = 15 + (i % cols) * cw;
    const y = 15 + Math.floor(i / cols) * ch;
    const sel = id === o.sel;
    q.fillStyle = sel ? '#ffe2b8' : '#fffaf0';
    roundRect(q, x + 5, y + 5, cw - 10, ch - 10, 14);
    q.fill();
    if (sel) {
      q.strokeStyle = css(IV_COLOR);
      q.lineWidth = 8;
      roundRect(q, x + 5, y + 5, cw - 10, ch - 10, 14);
      q.stroke();
    }
    // 꼬리표 띠(실제 = 초록, 교과서 = 파랑) — 꼬리표를 틀리면 깜빡임
    const tagOn = !(o.shake === id && o.flash);
    q.fillStyle = cd.kind === 'real' ? (tagOn ? '#3f9e6e' : '#ffd760') : tagOn ? '#4a78c8' : '#ffd760';
    q.fillRect(x + 5, y + 5, cw - 10, 16);
    q.fillStyle = '#2a241e';
    q.textAlign = 'center';
    q.textBaseline = 'top';
    q.font = `800 25px ${FONT}`;
    wrapFill(q, cd.text, x + cw / 2, y + 30, cw - 28, 30, true, 3);
    if (o.easy) {
      q.fillStyle = '#8a5a32';
      q.font = `700 19px ${FONT}`;
      wrapFill(q, cd.clue, x + cw / 2, y + ch - 62, cw - 24, 22, true, 2);
    }
  });
  void H;
}

/** 날아가는 카드 그림 */
export function drawFly(q: CanvasRenderingContext2D, id: string): void {
  const cd = MATCH.cards.find((m) => m.id === id);
  q.fillStyle = '#fffaf0';
  roundRect(q, 0, 0, 320, 200, 18);
  q.fill();
  if (!cd) return;
  q.fillStyle = cd.kind === 'real' ? '#3f9e6e' : '#4a78c8';
  q.fillRect(0, 0, 320, 18);
  q.fillStyle = '#2a241e';
  q.textAlign = 'center';
  q.textBaseline = 'top';
  q.font = `800 32px ${FONT}`;
  wrapFill(q, cd.text, 160, 40, 290, 38, true, 4);
}

/** 「쓰임」 표시판 */
export function drawSign(q: CanvasRenderingContext2D, o: { name: string; use: string; kind: 'real' | 'book' | ''; ask: boolean; blink: boolean }): void {
  q.fillStyle = '#2f2418';
  roundRect(q, 0, 0, 768, 300, 22);
  q.fill();
  q.fillStyle = css(A_COLOR);
  q.font = `900 40px ${FONT}`;
  q.textAlign = 'left';
  q.textBaseline = 'top';
  q.fillText(`${MATCH.tags.use} · ${o.name}`, 30, 22);
  if (o.kind) {
    const t = o.kind === 'real' ? LABEL.real : LABEL.book;
    q.font = `900 26px ${FONT}`;
    const w = q.measureText(t).width + 26;
    q.fillStyle = o.kind === 'real' ? '#3f9e6e' : css(D_COLOR);
    roundRect(q, 738 - w, 26, w, 40, 12);
    q.fill();
    q.fillStyle = '#fffaf0';
    q.fillText(t, 738 - w + 13, 32);
  }
  q.fillStyle = o.ask && o.blink ? 'rgba(255,190,80,.5)' : 'rgba(255,255,255,.1)';
  roundRect(q, 24, 92, 720, 180, 18);
  q.fill();
  q.fillStyle = '#fbf3e4';
  q.font = `800 44px ${FONT}`;
  q.textAlign = 'center';
  q.textBaseline = 'middle';
  q.fillText(o.use || MATCH.bench.ask, 384, 182);
}
