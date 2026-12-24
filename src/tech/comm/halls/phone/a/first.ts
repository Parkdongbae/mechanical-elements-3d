// phone-first 노트에 남은 첫 통화(기둥 묶음 ③ 어디에 처음 썼나 · 그래서 — 읽고 보는 전시대).
// 받침 위: 펼친 실험 노트(큰 판 — 「노트의 말 보기」를 누르면 노트에 적힌 말이 한 글자씩 나타남), 액체 송화기 자리(속은 보여 주지 않음 —
// 값 표 H-1 보류라 겉모습만 덮개를 씌운 통으로), 받는 쪽 전화기. 크기는 실제와 다르다.

import * as THREE from 'three';
import {
  type Ctx,
  type TagBag,
  Exp,
  addStation,
  statusLine,
  light,
  hangPhoto,
  panelPhotos,
  woodPlinth,
  rod,
  frontView,
  Board,
  A_COLOR,
  type Status
} from '../common';
import { TEXT } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { FONT } from '../../../../../musk/kit/text';
import { testHook } from './util';
import type { Part } from './index';

const S = TEXT.first;
const SLOT = SLOTS['phone-first']!;
const TOP = 0.82;

export function buildFirst(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const [X, Z] = SLOT.pos;
  const yaw = SLOT.yaw;
  const G = new THREE.Group();
  G.position.set(X, 0, Z);
  G.rotation.y = yaw;
  k.root.add(G);
  const st = new THREE.Group();
  st.position.copy(G.position);
  st.rotation.y = yaw;
  c.statics.add(st);
  woodPlinth(c, X, Z, 1.25, 0.5, TOP, yaw);
  const toW = (lx: number, ly: number, lz: number): [number, number, number] => {
    const v = new THREE.Vector3(lx, ly, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    return [X + v.x, v.y, Z + v.z];
  };

  // 펼친 노트: 두 쪽(기울여 세운 판) — 왼쪽 쪽은 줄만, 오른쪽 쪽에 그날의 말
  let typed = 0; // 나타난 글자 수
  const line = S.noteLine;
  const paper = (g: CanvasRenderingContext2D, w: number, h: number): void => {
    g.fillStyle = '#f1e6cc';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(70,100,140,0.35)';
    g.lineWidth = 2;
    for (let y = 120; y < h - 30; y += 46) {
      g.beginPath();
      g.moveTo(30, y);
      g.lineTo(w - 30, y);
      g.stroke();
    }
    g.strokeStyle = 'rgba(160,60,60,0.35)';
    g.beginPath();
    g.moveTo(80, 20);
    g.lineTo(80, h - 20);
    g.stroke();
  };
  const right = new Board(700, 860, 0.62, 0.76, () => {}, c.bright ? 0.25 : 0.55);
  const drawRight = (): void =>
    right.setDraw((g, w, h) => {
      paper(g, w, h);
      // 글씨를 크게·진하게(전에는 34·46px 로 전시대 앞에서 읽기 어려웠다). 날짜·머리말은 왼쪽 쪽으로 옮김
      g.font = `800 76px ${FONT}`;
      g.fillStyle = '#14203a';
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      const shown = line.slice(0, typed);
      const words = shown.split(' ');
      let y = 230;
      let cur = '';
      for (const wd of words) {
        const tryL = cur ? `${cur} ${wd}` : wd;
        if (g.measureText(tryL).width > w - 140) {
          g.fillText(cur, 100, y);
          y += 138;
          cur = wd;
        } else cur = tryL;
      }
      if (cur) g.fillText(cur, 100, y);
      g.font = `700 30px ${FONT}`;
      g.fillStyle = '#4a3a26';
      g.fillText(S.noteSmall, 100, h - 50, w - 130);
    });
  drawRight();
  const left = new Board(
    700,
    860,
    0.62,
    0.76,
    (g, w, h) => {
      paper(g, w, h);
      const [d, rest] = S.noteHead.split(' — ');
      g.fillStyle = '#3a2a1a';
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      g.font = `900 68px ${FONT}`;
      g.fillText(d ?? S.noteHead, 100, 250, w - 130);
      if (rest) {
        g.font = `800 50px ${FONT}`;
        g.fillText(rest, 100, 370, w - 130);
      }
    },
    c.bright ? 0.25 : 0.55
  );
  left.mesh.position.set(-0.33, TOP + 0.42, -0.15);
  left.mesh.rotation.set(-0.35, 0.18, 0, 'YXZ');
  right.mesh.position.set(0.33, TOP + 0.42, -0.15);
  right.mesh.rotation.set(-0.35, -0.18, 0, 'YXZ');
  G.add(left.mesh, right.mesh);
  // 노트 받침(나무 독서대)
  const stand = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.04, 0.5), c.M.wood);
  stand.position.set(0, TOP + 0.02, -0.12);
  const lean = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.8, 0.03), c.M.wood);
  lean.position.set(0, TOP + 0.41, -0.21);
  lean.rotation.x = -0.35;
  st.add(stand, lean);

  // 액체 송화기 자리(겉모습만): 나무 받침 + 덮개 씌운 통 + 말하는 통
  const lx = -0.92;
  const lbase = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.22), c.M.wood);
  lbase.position.set(lx, TOP + 0.02, 0.22);
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 18), c.M.ebonite);
  can.position.set(lx, TOP + 0.12, 0.22);
  const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.03, 0.08, 18, 1, true), c.M.brass);
  mouth.position.set(lx, TOP + 0.36, 0.22);
  st.add(lbase, can, mouth, rod([lx, TOP + 0.2, 0.22], [lx, TOP + 0.32, 0.22], 0.012, c.M.brass, 6));
  // 받는 쪽 전화기(나무 받침 + 전자석 통 + 나팔)
  const rx = 0.95;
  const rb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.22), c.M.wood);
  rb.position.set(rx, TOP + 0.02, 0.22);
  const rcan = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 18), c.M.coil);
  rcan.rotation.z = Math.PI / 2;
  rcan.position.set(rx, TOP + 0.12, 0.22);
  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.07, 18, 1, true), c.M.ebonite);
  horn.rotation.z = -Math.PI / 2;
  horn.position.set(rx + 0.1, TOP + 0.12, 0.22);
  st.add(rb, rcan, horn);
  st.add(rod([lx + 0.06, TOP + 0.05, 0.22], [rx - 0.08, TOP + 0.05, 0.22], 0.005, c.M.cord, 5));

  tags.add(S.tags.note, toW(0, TOP + 0.9, -0.1), { yaw, color: A_COLOR });
  tags.add(S.tags.liquid, toW(lx, TOP + 0.52, 0.24), { yaw, color: A_COLOR });
  tags.add(S.tags.recv, toW(rx, TOP + 0.3, 0.24), { yaw, color: A_COLOR });
  light(c, [X + 1.0, ROOM_H - 0.4, Z - 2.6], [X, 1.2, Z], { intensity: 170, angle: 0.4 });
  hangPhoto(c, S.id, [X + 2.4, 1.7, 11.85], Math.PI, 0.8);

  // ── 체험(읽고 보기) ──
  let status: Status | null = null;
  let typing = false;
  let acc = 0;
  let btn: HTMLButtonElement | null = null;
  const start = (): void => {
    typed = 0;
    typing = true;
    acc = 0;
    drawRight();
  };
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    six: S.six,
    sixStart: 'first',
    notes: ['size', S.inside],
    more: S.more,
    view: frontView(X, 1.25, Z, yaw, 2.6, 0.5),
    viewPhone: { pos: [X, 2.4, Z - 4.6], target: [X, 0.95, Z] },
    build(_x, p) {
      status = statusLine(p);
      status.set(S.noteHead);
      btn = p.button(typed >= line.length ? S.again : S.show, () => start(), true);
      panelPhotos(p, S.id);
    },
    update(dt) {
      if (!typing) return;
      acc += dt;
      while (acc > 0.12 && typed < line.length) {
        acc -= 0.12;
        typed++;
        drawRight();
      }
      if (typed >= line.length) {
        typing = false;
        status?.set(`${S.noteHead} — ${line}`, 'ok');
        if (btn) btn.textContent = S.again;
      }
    },
    exit() {
      status = null;
      btn = null;
      typing = false;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [X, Z - 1.3], exp, reach: 2.8, bubbleY: 2.2 });
  testHook(S.id, { show: () => start() });
  return { stations: 1, update() {} };
}
