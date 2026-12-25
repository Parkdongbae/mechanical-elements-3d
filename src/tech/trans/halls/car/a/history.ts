// car-engine-history 「가스 기관에서 4행정 기관으로」 — 연표 책상(네모 받침) 위에 세 기관을 단순하게 그린 모형(르누아르의 가스 기관 · 오토와 랑겐의 기관 ·
// 오토의 4행정 기관 — 크기 근거 없음, 플라이휠이 천천히 돈다), 뒤에 선 연도 띠 그림판. 값 표 T2-013 ~ T2-021.
// 체험: 사건 카드 일곱 장을 앞선 일부터 차례로 눌러 연도 띠에 놓는다. 쉬움은 연도가 반쯤 보이고(예: 「185_」), 보통은 설명만.
//   틀리면 까닭 글(1867 ↔ 1876 · 1862 ↔ 1864 · 그 밖)과 연도 띠의 붉은 칸. 맞게 놓으면 카드 아래 한 줄 설명이 펼쳐지고, 관련 기관 모형이 빛난다.
//   「시범 보기」는 카드를 차례로 놓고 성공 글로 끝난다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { type Ctx, type Part, type TagBag, Exp, Board, tagSheet, el, resultLine, levelRow, infoInto, light, plinthFor, slotView, rng, A_COLOR } from '../common';
import { HISTORY, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';

const H = HISTORY;
const Y0 = 1855;
const Y1 = 1890;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowA);
  const M = c.M;
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  /** 받침 좌표(lx 옆, lz 앞) → 방 좌표 */
  const W = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, y, z - lx * fx + lz * fz];
  // 세 기관(정적 몸 + 도는 플라이휠)
  const wheels: THREE.Group[] = [];
  const glows: THREE.MeshStandardMaterial[] = [];
  const fixed = new THREE.Group();
  const addFly = (r: number, px: number, py: number, pz: number, axis: 'x' | 'z'): void => {
    const w = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.12, 6, 28), M.steelDark);
    w.add(rim);
    for (let k = 0; k < 3; k++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(r * 0.12, r * 2, r * 0.08), M.steel);
      sp.rotation.z = (k * Math.PI) / 3;
      w.add(sp);
    }
    w.position.set(px, py, pz);
    if (axis === 'x') w.rotation.y = Math.PI / 2;
    const holder = new THREE.Group();
    holder.add(w);
    g.add(holder);
    wheels.push(w);
  };
  const glowRing = (px: number): void => {
    const mat = new THREE.MeshStandardMaterial({ color: 0x2a1d14, emissive: A_COLOR, emissiveIntensity: 0.0, roughness: 0.6 });
    const ring = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.5), mat);
    ring.position.set(px, 0.012, -0.05);
    g.add(ring);
    glows.push(mat);
  };
  // 1) 르누아르의 가스 기관: 눕힌 실린더 + 받침틀 + 큰 플라이휠
  {
    const px = -0.82;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.34, 16), M.steel);
    cyl.rotation.z = Math.PI / 2;
    cyl.position.set(px, 0.17, -0.05);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.2), M.steelDark);
    bed.position.set(px, 0.03, -0.05);
    const rodm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.02), M.chrome);
    rodm.position.set(px + 0.25, 0.17, -0.05);
    fixed.add(cyl, bed, rodm);
    addFly(0.16, px + 0.2, 0.19, 0.11, 'z');
    glowRing(px);
  }
  // 2) 오토와 랑겐의 기관: 높이 선 실린더 + 위의 플라이휠 둘
  {
    const px = 0;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.5, 16), M.steel);
    cyl.position.set(px, 0.27, -0.1);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.06, 16), M.steelDark);
    base.position.set(px, 0.03, -0.1);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.03), M.steelDark);
    frame.position.set(px + 0.14, 0.3, -0.1);
    fixed.add(cyl, base, frame);
    addFly(0.11, px, 0.6, 0.0, 'z');
    glowRing(px);
  }
  // 3) 오토의 4행정 기관: 눕힌 실린더(머리 쪽 굵음) + 플라이휠 둘
  {
    const px = 0.82;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 16), M.red);
    cyl.rotation.z = Math.PI / 2;
    cyl.position.set(px - 0.08, 0.16, -0.05);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.2), M.redDark);
    head.position.set(px - 0.26, 0.16, -0.05);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.22), M.steelDark);
    bed.position.set(px, 0.03, -0.05);
    fixed.add(cyl, head, bed);
    addFly(0.14, px + 0.16, 0.17, 0.1, 'z');
    addFly(0.14, px + 0.16, 0.17, -0.2, 'z');
    glowRing(px);
  }
  g.add(fixed);
  // 기관 이름표(앞)
  const engTags = tagSheet(
    H.engines.map((t, i) => ({ text: t, pos: [(i - 1) * 0.82, 0.05, 0.56 + (i % 2) * 0.12] as [number, number, number], pitch: 0.6, color: A_COLOR })),
    0.042
  );
  engTags.name = 'car:histEngTags';
  g.add(engTags);
  // 연도 띠 그림판(책상 뒤에 선 판)
  const placed: boolean[] = H.exp.cards.map(() => false);
  let bad = -1;
  const board = new Board(1600, 360, 2.4, 0.54, (q, w, h) => {
    q.fillStyle = '#1b1614';
    roundRect(q, 0, 0, w, h, 26);
    q.fill();
    q.fillStyle = css(A_COLOR);
    q.fillRect(0, 0, 16, h);
    q.font = `900 40px ${FONT}`;
    q.fillStyle = '#fbefe6';
    q.textAlign = 'left';
    q.textBaseline = 'top';
    q.fillText(`${H.exp.band} · ${Y0} ~ ${Y1}`, 40, 22);
    const ax0 = 60;
    const ax1 = w - 60;
    const ay = 190;
    const toX = (y: number): number => ax0 + ((ax1 - ax0) * (y - Y0)) / (Y1 - Y0);
    q.strokeStyle = '#c9b8aa';
    q.lineWidth = 6;
    q.beginPath();
    q.moveTo(ax0, ay);
    q.lineTo(ax1, ay);
    q.stroke();
    for (let y = Y0; y <= Y1; y += 5) {
      q.fillStyle = '#c9b8aa';
      q.fillRect(toX(y) - 2, ay - 12, 4, 24);
      q.font = `700 26px ${FONT}`;
      q.textAlign = 'center';
      q.fillText(String(y), toX(y), ay + 22);
    }
    H.exp.cards.forEach((cd, i) => {
      const px = toX(cd.y);
      const on = placed[i];
      q.fillStyle = bad === i ? '#ff5a40' : on ? css(A_COLOR) : 'rgba(255,255,255,.18)';
      q.beginPath();
      q.arc(px, ay, on || bad === i ? 18 : 10, 0, Math.PI * 2);
      q.fill();
      if (on) {
        q.font = `800 24px ${FONT}`;
        q.fillStyle = '#fbefe6';
        q.textAlign = 'center';
        q.fillText(String(cd.y), px, ay - 64 - (i % 2) * 34);
        q.fillRect(px - 1, ay - 40 - (i % 2) * 34, 2, 22 + (i % 2) * 34);
      }
    });
  });
  board.mesh.position.set(0, 1.0, -0.62);
  g.add(board.mesh);
  for (const sx of [-1.15, 1.15]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.0, 0.04), M.steelDark);
    post.position.set(sx, 0.5, -0.64);
    fixed.add(post);
  }
  mergeStatic(fixed);
  tags.add(H.title, W(0, top + 1.45, -0.6), { yaw: s.yaw, color: A_COLOR });
  tags.add(H.part, W(0, top + 1.34, -0.6), { yaw: s.yaw, color: A_COLOR });
  light(c, [x + fx * 2.2, 5.4, z + fz * 2.2], [x, top + 0.4, z], { intensity: 160, angle: 0.4 });

  // 체험
  const order = H.exp.cards.map((_, i) => i);
  let shuffled: number[] = [];
  let next = 0;
  let easy = true;
  let demoT = -1;
  let cardBtns: HTMLButtonElement[] = [];
  let lineBox: HTMLElement | null = null;
  let res: ReturnType<typeof resultLine> | null = null;
  let tip: HTMLElement | null = null;
  const shuffle = (): void => {
    const r = rng(11 + Math.floor(Math.random() * 1000));
    shuffled = [...order];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
    }
  };
  const label = (i: number): string => {
    const cd = H.exp.cards[i]!;
    return easy ? `${cd.t} · ${String(cd.y).slice(0, 3)}_` : cd.t;
  };
  const paint = (): void => {
    cardBtns.forEach((b, k) => {
      const i = shuffled[k]!;
      b.textContent = placed[i] ? `${H.exp.cards[i]!.t} · ${H.exp.cards[i]!.y}` : label(i);
      b.classList.toggle('done', placed[i]!);
      b.classList.toggle('sel', bad === i);
    });
    glows[0]!.emissiveIntensity = placed[0] ? 1.4 : 0;
    glows[1]!.emissiveIntensity = placed[3] ? 1.4 : 0;
    glows[2]!.emissiveIntensity = placed[4] ? 1.4 : 0;
    board.redraw();
  };
  const reset = (): void => {
    placed.fill(false);
    next = 0;
    bad = -1;
    demoT = -1;
    shuffle();
    if (lineBox) lineBox.innerHTML = '';
    res?.set('', '');
    if (tip) tip.textContent = '';
    paint();
  };
  const pick = (i: number): void => {
    if (placed[i]) return;
    if (i === next) {
      placed[i] = true;
      bad = -1;
      next++;
      res?.set('', '');
      if (lineBox) {
        const p = el('p', 'cr-tip');
        p.textContent = H.exp.cards[i]!.l;
        lineBox.prepend(p);
        while (lineBox.childElementCount > 2) lineBox.lastElementChild?.remove();
      }
      if (next >= order.length) res?.set('ok', H.exp.success);
    } else {
      bad = i;
      const want = H.exp.cards[next]!.y;
      const got = H.exp.cards[i]!.y;
      res?.set('bad', want === 1867 && got === 1876 ? H.exp.fail1867 : want === 1862 && got === 1864 ? H.exp.fail1862 : H.exp.failOther);
    }
    paint();
  };
  const exp = new Exp({
    title: H.title,
    line: H.line,
    desc: H.desc,
    view: slotView(s, top, 2.7, 1.1),
    orbit: [1.4, 5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, H.exp.easy, H.exp.normal, (e) => {
        easy = e;
        reset();
      });
      p.text(H.exp.how);
      const grid = el('div', 'cr-pick');
      shuffle();
      cardBtns = shuffled.map((_, k) => {
        const b = el('button', '', '');
        b.type = 'button';
        b.addEventListener('click', () => {
          demoT = -1;
          pick(shuffled[k]!);
        });
        grid.appendChild(b);
        return b;
      });
      p.body.appendChild(grid);
      lineBox = el('div');
      p.body.appendChild(lineBox);
      tip = el('div', 'cr-tip');
      p.body.appendChild(tip);
      res = resultLine(p.body);
      const row = el('div', 'cr-row');
      const demo = el('button', 'mk-btn', UI.demo);
      demo.type = 'button';
      demo.addEventListener('click', () => {
        reset();
        demoT = 0;
        if (tip) tip.textContent = H.exp.demo;
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', reset);
      row.append(demo, again);
      p.body.appendChild(row);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      reset();
    },
    after: (_x, p) => infoInto(p, STATIONS[H.id], A_COLOR),
    update: (dt) => {
      if (demoT >= 0) {
        const before = demoT;
        demoT += dt;
        for (let i = 0; i < order.length; i++) {
          const at = 0.6 + i * 0.9;
          if (before < at && demoT >= at) pick(i);
        }
        if (demoT > 0.6 + order.length * 0.9) demoT = -1;
      }
    },
    exit: () => {
      demoT = -1;
    }
  });
  c.kit.station({ id: H.id, title: H.title, pos: [x + fx * 1.2, z + fz * 1.2], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.5, verb: UI.look, experience: exp, desc: H.desc });
  return {
    update(dt) {
      for (const w of wheels) w.rotation.z -= dt * 0.9;
    },
    dispose() {
      exp.exit();
    }
  };
}
