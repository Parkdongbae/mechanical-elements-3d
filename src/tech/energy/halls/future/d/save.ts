// future-save 「아끼는 것도 에너지 기술」 — 앞이 트인 집/학교(네 칸)에서 쓰지 않는데 켜져 있는 세 곳을 찾아 끄고, 방법을 한 줄로 적어 카드를 붙인다(EV2-026).
// 칸: 0 쓰는 사람이 있는 방 · 1 빈 방 · 2 아무도 안 보는 화면(집)/아무도 없는 곳의 선풍기(학교) · 3 햇빛이 드는 곳.
// 실패: 쓰는 방을 끔 / 세 곳을 찾기 전에 붙임 / 빈 카드 / 아끼는 양을 숫자로 적음(절약량은 말하지 않는다).
// 그리기 호출: 전등 1 + 방 빛 1 + 집·학교 물건 6 + 화면 1 + 선풍기 1 + 표시 1 + 카드 판 1.

import * as THREE from 'three';
import { Board, type Ctx, type Part, type TagBag, btn, ease, el, plinthFor, D_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { Lab, LampSet, PROBES, type Pt, type Seg, addRow, addStat, boxG, cylG, localGroup, mergeGeos, pickSeg, rodG, worldOf } from '../kit';
import { FONT, roundRect } from '../../../../../musk/kit/text';

const D = EXP.save;
const L = STATIONS['future-save'].labels;
/** 방 가운데 [x, 바닥 y] */
const CW = 0.78;
const CH = 0.5;
const HX = -0.4;
const ROOM: [number, number][] = [[HX - CW / 2, 0.05], [HX + CW / 2, 0.05], [HX - CW / 2, 0.05 + CH], [HX + CW / 2, 0.05 + CH]];
const Z0 = -0.36;
const Z1 = 0.22;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowD);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 집 껍데기(앞이 트임) ──
  addStat(c, s, top, [boxG(2.5, 0.03, 1.46, 0, 0.015, 0)], M.grass);
  const wd = Z1 - Z0;
  const zc = (Z0 + Z1) / 2;
  const T = 0.03;
  const floor = (y: number): THREE.BufferGeometry => boxG(CW * 2 + T, T, wd, HX, y - T / 2 + 0.005, zc);
  addStat(c, s, top, [floor(0.05), floor(0.05 + CH), floor(0.05 + CH * 2), boxG(T, CH * 2, wd, HX - CW, 0.05 + CH, zc), boxG(T, CH * 2, wd, HX, 0.05 + CH, zc), boxG(T, CH * 2, wd, HX + CW, 0.05 + CH, zc)], M.wall);
  // 뒤벽: 오른쪽 위 칸은 큰 창(햇빛)
  const [wx, wy] = ROOM[3]!;
  addStat(c, s, top, [boxG(CW * 2, CH, T, HX, 0.05 + CH / 2, Z0), boxG(CW, CH, T, HX - CW / 2, 0.05 + CH * 1.5, Z0), boxG(CW, 0.1, T, wx, wy + 0.05, Z0), boxG(CW, 0.08, T, wx, wy + CH - 0.04, Z0), boxG(0.08, CH, T, wx - CW / 2 + 0.04, wy + CH / 2, Z0), boxG(0.08, CH, T, wx + CW / 2 - 0.04, wy + CH / 2, Z0)], M.wall);
  addStat(c, s, top, [boxG(CW - 0.16, CH - 0.18, 0.012, wx, wy + CH / 2 + 0.01, Z0)], c.P.get('nw:daySky', () => new THREE.MeshBasicMaterial({ color: 0xbfe6ff, toneMapped: false })));
  addStat(c, s, top, [boxG(0.02, CH - 0.18, 0.02, wx, wy + CH / 2 + 0.01, Z0 + 0.01), boxG(CW - 0.16, 0.02, 0.02, wx, wy + CH / 2, Z0 + 0.01)], M.white);
  // 전등 줄
  addStat(c, s, top, ROOM.map(([x, y]) => cylG(0.005, 0.12, 'y', x, y + CH - 0.08, zc, 6)), M.iron);

  // 사람(단순한 꼴): 앉아 있는 몸과 머리
  const sit = (x: number, y: number, z: number): THREE.BufferGeometry[] => [cylG(0.045, 0.13, 'y', x, y + 0.16, z, 16, 0.055), new THREE.SphereGeometry(0.042, 16, 12).translate(x, y + 0.275, z), boxG(0.08, 0.035, 0.11, x, y + 0.1, z + 0.05)];
  const chair = (x: number, y: number, z: number): THREE.BufferGeometry[] => [boxG(0.11, 0.015, 0.11, x, y + 0.08, z), boxG(0.11, 0.12, 0.015, x, y + 0.14, z - 0.05), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => boxG(0.012, 0.08, 0.012, x + a * 0.045, y + 0.04, z + b * 0.045)))];
  const desk = (x: number, y: number, z: number, w = 0.24): THREE.BufferGeometry[] => [boxG(w, 0.016, 0.13, x, y + 0.155, z), ...[-1, 1].map((a) => boxG(0.014, 0.15, 0.11, x + (a * w) / 2 - a * 0.012, y + 0.075, z))];
  const [a0, b0] = ROOM[0]!;
  const [a1, b1] = ROOM[1]!;
  const [a2, b2] = ROOM[2]!;
  const homeWood = [...chair(a0, b0, -0.12), boxG(0.12, 0.26, 0.1, a0 - 0.28, b0 + 0.13, -0.28), boxG(0.42, 0.07, 0.26, a1 + 0.08, b1 + 0.035, -0.14), boxG(0.03, 0.15, 0.26, a1 + 0.29, b1 + 0.075, -0.14), boxG(0.34, 0.09, 0.1, a2, b2 + 0.045, -0.26), boxG(0.5, 0.17, 0.13, wx, wy + 0.085, -0.25)];
  const homeSoft = [boxG(0.36, 0.04, 0.24, a1 + 0.08, b1 + 0.09, -0.14), boxG(0.34, 0.07, 0.13, a2, b2 + 0.035, 0.08), boxG(0.34, 0.09, 0.03, a2, b2 + 0.1, 0.14)];
  const schoolWood = [...chair(a0 - 0.17, b0, -0.14), ...chair(a0 + 0.17, b0, -0.14), ...desk(a0 - 0.17, b0, 0.0, 0.2), ...desk(a0 + 0.17, b0, 0.0, 0.2), ...[-0.2, 0.2].flatMap((dx) => [...chair(a1 + dx, b1, -0.14), ...desk(a1 + dx, b1, 0.0, 0.2)]), ...desk(a2 - 0.22, b2, -0.16, 0.2)];
  const schoolSoft = [boxG(0.46, 0.18, 0.012, a0, b0 + 0.32, Z0 + 0.025), boxG(0.46, 0.18, 0.012, a1, b1 + 0.32, Z0 + 0.025), boxG(0.1, 0.2, 0.012, wx - 0.25, wy + 0.1, Z0 + 0.03)];
  const book = (x: number, y: number, z: number): THREE.BufferGeometry[] => [-1, 1].map((k) => boxG(0.05, 0.006, 0.07, 0, 0, 0).rotateZ(k * 0.25).translate(x + k * 0.025, y, z));
  const cloth = c.P.get('nw:cloth', () => new THREE.MeshStandardMaterial({ color: 0x4f86c6, roughness: 0.8 }));
  const people = c.P.get('nw:people', () => new THREE.MeshStandardMaterial({ color: 0xe0915c, roughness: 0.75 }));
  const sets = [
    [new THREE.Mesh(mergeGeos(homeWood), M.wood), new THREE.Mesh(mergeGeos(homeSoft), cloth), new THREE.Mesh(mergeGeos([...sit(a0, b0, -0.12)]), people), new THREE.Mesh(mergeGeos(book(a0, b0 + 0.19, -0.02)), M.white)],
    [new THREE.Mesh(mergeGeos(schoolWood), M.wood), new THREE.Mesh(mergeGeos(schoolSoft), c.P.get('nw:chalk', () => new THREE.MeshStandardMaterial({ color: 0x2f6a4c, roughness: 0.85 }))), new THREE.Mesh(mergeGeos([...sit(a0 - 0.17, b0, -0.14), ...sit(a0 + 0.17, b0, -0.14)]), people), new THREE.Mesh(mergeGeos([...book(a0 - 0.17, b0 + 0.175, 0), ...book(a0 + 0.17, b0 + 0.175, 0)]), M.white)]
  ];
  for (const q of sets) g.add(...q);
  // 집: 화면 / 학교: 선풍기
  const tv = new LampSet([[a2, b2 + 0.19, -0.26]], boxG(0.28, 0.17, 0.014), 0x20262c, 0x5fc3ff);
  const fanStand = new THREE.Mesh(mergeGeos([cylG(0.06, 0.015, 'y', a2 + 0.14, b2 + 0.012, -0.1, 20), cylG(0.01, 0.2, 'y', a2 + 0.14, b2 + 0.11, -0.1, 10), cylG(0.026, 0.05, 'z', a2 + 0.14, b2 + 0.225, -0.11, 16), new THREE.TorusGeometry(0.095, 0.006, 6, 30).translate(a2 + 0.14, b2 + 0.225, -0.07)]), M.steel);
  const bl = [0, 1, 2].map((i) => boxG(0.045, 0.075, 0.006, 0, 0.048, 0).rotateY(0.5).rotateZ((i * Math.PI * 2) / 3));
  const fan = new THREE.Mesh(mergeGeos([...bl, cylG(0.016, 0.02, 'z')]), M.wind);
  fan.position.set(a2 + 0.14, b2 + 0.225, -0.07);
  const lamp = new LampSet(ROOM.map(([x, y]) => [x, y + CH - 0.165, zc] as Pt), new THREE.SphereGeometry(0.038, 18, 12), 0x6c7075, 0xffc21a);
  // 켜진 방의 뒤벽 빛(방 넷 = 한 묶음)
  const glow = new LampSet([ROOM[0]!, ROOM[1]!, ROOM[2]!].map(([x, y]) => [x, y + CH / 2, Z0 + 0.018] as Pt), boxG(CW - 0.04, CH - 0.04, 0.004), c.bright ? 0xa9a79f : 0x4a4d52, 0xffe9ad);
  const mark = new LampSet(ROOM.map(([x, y]) => [x + 0.3, y + CH - 0.09, Z1 - 0.02] as Pt), new THREE.OctahedronGeometry(0.035), 0x3fbf6a, 0xf2a020);
  g.add(tv.mesh, fanStand, fan, lamp.mesh, glow.mesh, mark.mesh);

  // ── 카드 판 ──
  let text = '';
  const board = new Board(560, 640, 0.62, 0.709, (q, w, h) => {
    q.fillStyle = '#c79a62';
    roundRect(q, 0, 0, w, h, 22);
    q.fill();
    q.fillStyle = '#b78a54';
    for (let i = 0; i < 90; i++) q.fillRect((i * 137) % w, (i * 211) % h, 5, 3);
    q.fillStyle = text ? '#fffdf4' : 'rgba(255,253,244,.45)';
    roundRect(q, 48, 62, w - 96, h - 124, 16);
    q.fill();
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillStyle = '#3f7a1e';
    q.font = `900 44px ${FONT}`;
    q.fillText(L.card!, w / 2, 128);
    if (!text) return;
    q.fillStyle = '#d8452f';
    q.beginPath();
    q.arc(w / 2, 72, 15, 0, Math.PI * 2);
    q.fill();
    // 낱말 단위로 줄을 나누고, 긴 낱말은 글자에서 자른다
    q.fillStyle = '#23301c';
    q.font = `800 46px ${FONT}`;
    const lines: string[] = [];
    let ln = '';
    for (const word of text.split(/\s+/)) {
      const t = ln ? `${ln} ${word}` : word;
      if (q.measureText(t).width <= w - 150) {
        ln = t;
        continue;
      }
      if (ln) lines.push(ln);
      ln = '';
      for (const ch of word) {
        if (q.measureText(ln + ch).width > w - 150) {
          lines.push(ln);
          ln = '';
        }
        ln += ch;
      }
    }
    if (ln) lines.push(ln);
    lines.slice(0, 6).forEach((t, i, a) => q.fillText(t, w / 2, h / 2 + 40 + (i - (a.length - 1) / 2) * 60));
  });
  board.mesh.position.set(0.86, 0.62, 0.05);
  board.mesh.rotation.y = -0.18;
  g.add(board.mesh);
  addStat(c, s, top, [rodG([0.68, 0.03, -0.02], [0.68, 0.7, -0.02], 0.014, 10), rodG([1.04, 0.03, 0.04], [1.04, 0.7, 0.04], 0.014, 10)], M.woodDark);
  // 이름표(집·학교): 고른 곳만 보인다
  const names = [L.home!, L.school!].map((t) => {
    const b = new Board(256, 96, 0.3, 0.1125, (q, w, h) => {
      q.fillStyle = '#14233a';
      roundRect(q, 0, 0, w, h, 20);
      q.fill();
      q.fillStyle = '#f2f7ff';
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.font = `900 56px ${FONT}`;
      q.fillText(t, w / 2, h / 2 + 3);
    });
    b.mesh.position.set(HX, 0.05 + CH * 2 + 0.08, Z1 + 0.01);
    g.add(b.mesh);
    return b.mesh;
  });

  // ── 상태 ──
  let place = 0;
  const off = [false, false, false, false];
  let segP: Seg | null = null;
  let spotB: HTMLButtonElement[] = [];
  let input: HTMLInputElement | null = null;
  let count: HTMLElement | null = null;
  const found = (): number => off.filter(Boolean).length;
  const paint = (): void => {
    segP?.set(place);
    spotB.forEach((b, i) => {
      b.textContent = D.spots[place]![i]!;
      b.classList.toggle('done', off[i]!);
      b.classList.remove('bad');
      b.disabled = off[i]!;
    });
    if (count) count.textContent = fill(D.found, { 수: found() });
  };
  const init = (): void => {
    off.fill(false);
    text = '';
    if (input) input.value = '';
    board.redraw();
    paint();
  };
  const turn = (i: number): void => {
    paint();
    if (i === 0) {
      spotB[0]?.classList.add('bad');
      return void lab.res?.set('bad', D.badUse);
    }
    off[i] = true;
    paint();
    lab.res?.set('ok', D.offs[i]!);
  };
  const pin = (): void => {
    const v = (input?.value ?? '').trim();
    if (found() < 3) return void lab.res?.set('bad', fill(D.badFirst, { 수: found() }));
    if (!v) return void lab.res?.set('bad', D.badEmpty);
    if (/\d|퍼센트|%/.test(v)) return void lab.res?.set('bad', D.badNum);
    text = v;
    board.redraw();
    lab.res?.set('ok', D.success);
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['future-save'],
    exp: D,
    notes: ['simple'],
    view: { pos: W(0.05, 1.3, 2.75), target: W(0.05, 0.55, 0) },
    bubbleY: top + 1.6,
    controls: (p) => {
      segP = pickSeg(p, D.place, D.places, 'place', (i) => {
        lab.user();
        place = i;
        init();
        lab.res?.set('', '');
      });
      p.body.appendChild(el('div', 'nw-sec', D.turn));
      const box = el('div', 'nw-why');
      // 쓰는 방이 맨 앞에 오지 않게 섞는다
      const list = [2, 0, 3, 1];
      spotB = [0, 1, 2, 3].map((i) => btn(D.spots[0]![i]!, `spot${i}`, () => (lab.user(), turn(i)), ''));
      box.append(...list.map((i) => spotB[i]!));
      p.body.appendChild(box);
      count = el('p', 'nw-count');
      p.body.appendChild(count);
      p.body.appendChild(el('div', 'nw-sec', D.write));
      input = el('input');
      input.type = 'text';
      input.maxLength = 40;
      input.placeholder = D.hold;
      input.setAttribute('aria-label', D.write);
      input.dataset.k = 'card';
      input.style.cssText = 'width:100%;box-sizing:border-box;padding:9px 10px;border-radius:9px;border:1px solid rgba(140,150,162,.8);background:rgba(255,255,255,.92);color:#1c2530;font:inherit;font-size:15px';
      // 글을 쓰는 동안 걷기·단축 글쇠가 눌리지 않게
      for (const k of ['keydown', 'keyup', 'keypress'] as const)
        input.addEventListener(k, (e) => {
          if (k === 'keydown' && (e as KeyboardEvent).key === 'Escape') return;
          e.stopPropagation();
        });
      p.body.appendChild(input);
      addRow(p, btn(D.pin, 'pin', () => (lab.user(), pin()), 'mk-btn mk-btn-primary'));
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: init,
    reset: () => {
      place = 0;
      init();
    },
    demo: () => {
      lab.after(1, () => turn(1));
      lab.after(2.6, () => turn(2));
      lab.after(4.2, () => turn(3));
      lab.after(5.8, () => input && (input.value = D.demoCard));
      lab.after(7, () => (pin(), (lab.demoing = false)));
    },
    exit: () => {
      segP = null;
      spotB = [];
      input = count = null;
    }
  });
  tags.add(STATIONS['future-save'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: D_COLOR });

  let idle = 0;
  let w = 0;
  const offNow = (i: number): boolean => (lab.on ? off[i]! : i > 0 && idle > 2 + i * 2);
  const where = (): number => (lab.on ? place : 0);
  PROBES.list.push(
    ...[1, 3].map((i) => ({ name: `save-lamp${i}`, live: () => !offNow(i), lamps: () => lamp.lit(i) })),
    { name: 'save-tv', live: () => !offNow(2) && where() === 0, lamps: () => tv.lit(0) }
  );
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) idle = (idle + d) % 13;
      const p = where();
      sets.forEach((q, i) => q.forEach((m) => (m.visible = i === p)));
      names.forEach((m, i) => (m.visible = i === p));
      tv.mesh.visible = p === 0;
      fanStand.visible = fan.visible = p === 1;
      for (let i = 0; i < 4; i++) {
        // 칸 2 는 전등이 아니라 화면·선풍기가 켜져 있다
        lamp.set(i, i !== 2 && !offNow(i) ? 1 : 0);
        if (i < 3) glow.set(i, i !== 2 && !offNow(i) ? 1 : 0);
        mark.set(i, 1);
        const show = lab.on && lab.easy && i > 0 && !off[i] && Math.sin(t * 5) > -0.3;
        mark.move(i, show ? [ROOM[i]![0] + 0.3, ROOM[i]![1] + CH - 0.09, Z1 - 0.02] : [0, -5, 0]);
      }
      tv.set(0, offNow(2) ? 0 : 1);
      w = ease(w, p === 1 && !offNow(2) ? 11 : 0, d, 3);
      fan.rotation.z -= w * d;
    },
    dispose: () => lab.dispose()
  };
}
