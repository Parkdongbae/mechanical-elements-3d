// arch-why 「보 다음에 아치가 나왔어요」 — 네모 받침 위 작은 돌 아치 모형(받침 둘 · 쐐기 꼴 돌 여덟 · 이맛돌 · 나무 홍예틀) + 자리 번호 ①~⑤.
// 체험: 이름 카드(홍예 · 쐐기 꼴 돌 · 홍예틀 · 이맛돌 · 받침)를 골라 모형의 번호 자리에 놓는다. 쉬움은 자리 단추에 첫 글자가 반쯤 보이고, 보통은 카드가 섞인다.
//   틀리면 그 카드가 가리키는 것의 까닭 글(B1-105·B1-108·B1-116·B1-122)과 붉은 칸. 맞게 놓으면 모형에 이름표가 붙고 그 자리가 빛난다.
//   「떼어 보기」 밀대로 돌을 바깥으로 벌려 쐐기 꼴을 본다. 「시범 보기」는 자리를 차례로 반짝이며 모두 놓고 성공 글로 끝난다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, el, resultLine, levelRow, infoInto, light, plinthFor, slotView, wedgeGeo, tag, rng, A_COLOR, ARCH_COLOR } from '../common';
import { WHY, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';

const D = WHY;
const R = 0.36;
const T = 0.13;
const DEP = 0.3;
const Y0 = 0.3;
const N = 9;
const STEP = Math.PI / N;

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
  const W = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];
  // 받침 둘
  const abut: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.32, Y0, DEP + 0.1), M.stoneDark);
    m.position.set(sx * (R + 0.14), Y0 / 2, 0);
    g.add(m);
    abut.push(m);
  }
  // 돌 아홉(가운데 이맛돌은 밝은 돌)
  const stones: THREE.Mesh[] = [];
  for (let i = 0; i < N; i++) {
    const a0 = Math.PI - (i + 1) * STEP;
    const m = new THREE.Mesh(wedgeGeo(R, R + T, a0, a0 + STEP, DEP, 0.01, 6), i === 4 ? M.stoneLight : M.stone);
    m.position.y = Y0;
    m.userData.mid = a0 + STEP / 2;
    g.add(m);
    stones.push(m);
  }
  // 홍예틀(나무)
  const frame = new THREE.Group();
  {
    const rim = new THREE.Mesh(wedgeGeo(R - 0.05, R - 0.004, 0, Math.PI, DEP - 0.08, 0, 18, false), M.wood);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(2 * R - 0.04, 0.04, DEP - 0.1), M.wood);
    tie.position.y = -0.02;
    frame.add(rim, tie);
    for (const lx of [-0.24, 0, 0.24]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.035, Y0 - 0.04, 0.035), M.woodDark);
      leg.position.set(lx, -0.04 - (Y0 - 0.04) / 2, 0);
      frame.add(leg);
    }
    for (let k = 1; k < 6; k++) {
      const a = (Math.PI * k) / 6;
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, R - 0.06, 4), M.wood);
      sp.rotation.z = a - Math.PI / 2;
      sp.position.set((Math.cos(a) * (R - 0.06)) / 2, (Math.sin(a) * (R - 0.06)) / 2, 0);
      frame.add(sp);
    }
    frame.position.y = Y0;
    g.add(frame);
  }
  // 자리 번호(정적 이름표) — 모형 앞
  const zf = DEP / 2 + 0.05;
  const SP: [number, number, number][] = [
    [-0.02, Y0 + R + T + 0.2, zf], // ① 홍예(전체)
    [-(R + T) * 0.98, Y0 + 0.32, zf], // ② 쐐기 꼴 돌(왼쪽 둘째 돌 옆)
    [0, Y0 + 0.16, zf + 0.04], // ③ 홍예틀
    [0.2, Y0 + R + T + 0.05, zf], // ④ 이맛돌
    [-(R + 0.14), Y0 * 0.45, zf + 0.02] // ⑤ 받침
  ];
  D.exp.spotShort.forEach((n, i) => tags.add(n, W(...SP[i]!), { yaw: s.yaw, color: A_COLOR }));
  // 맞게 놓으면 붙는 이름표(움직임)
  const L = D.labels;
  const names = [L.arch, L.stone, L.frame, L.key, L.abut];
  const nameTags = names.map((n, i) => {
    const m = tag(n, 0.06, ARCH_COLOR);
    const p = SP[i]!;
    m.position.set(p[0] + (i === 3 ? 0.22 : i === 1 ? -0.14 : i === 4 ? 0 : 0), p[1] + (i === 0 ? 0.11 : i === 4 ? -0.1 : 0.08), p[2] + 0.01);
    m.visible = false;
    g.add(m);
    return m;
  });
  // 빛나는 고리(고른 자리)
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xffd070, emissive: 0xffb030, emissiveIntensity: 1.3, roughness: 0.4 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 20), ringMat);
  ring.visible = false;
  g.add(ring);
  light(c, W(0, 3.6, 1.6), W(0, 0.4, 0), { intensity: 150, angle: 0.42 });

  // ── 체험 상태 ──
  let explode = 0;
  let explodeK = 0;
  let easy = true;
  let matched = [false, false, false, false, false];
  let sel: number | null = null;
  let focus = -1;
  let demo = false;
  let demoT = 0;
  let host: HTMLElement | null = null;
  let res: ReturnType<typeof resultLine> | null = null;
  let ui: { cards: HTMLButtonElement[]; spots: HTMLButtonElement[] } | null = null;
  const order = (): number[] => {
    if (easy) return [0, 1, 2, 3, 4];
    const o = [0, 1, 2, 3, 4];
    const r = rng(7);
    for (let i = o.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [o[i], o[j]] = [o[j]!, o[i]!];
    }
    return o;
  };
  const paint = (): void => {
    if (!ui) return;
    ui.cards.forEach((b) => {
      const i = Number(b.dataset.i);
      b.classList.toggle('sel', sel === i);
      b.classList.toggle('done', matched[i]!);
      b.disabled = matched[i]!;
    });
    ui.spots.forEach((b, i) => {
      b.classList.toggle('good', matched[i]!);
      b.textContent = matched[i] ? `${D.exp.spotShort[i]} ${D.exp.cards[i]}` : easy ? `${D.exp.spots[i]} · ${D.exp.hint[i]}` : D.exp.spots[i]!;
    });
    nameTags.forEach((m, i) => (m.visible = matched[i]!));
  };
  const finish = (): void => {
    if (matched.every(Boolean)) res?.set('ok', D.exp.success);
  };
  const pickSpot = (i: number): void => {
    if (!res || !ui) return;
    focus = i;
    if (matched[i]) return;
    if (sel === null) {
      res.set('info', D.exp.pick);
      return;
    }
    if (sel === i) {
      matched[i] = true;
      sel = null;
      res.set('', '');
      finish();
    } else {
      const b = ui.spots[i]!;
      b.classList.add('bad');
      setTimeout(() => b.classList.remove('bad'), 1100);
      res.set('bad', D.exp.fails[sel]!);
    }
    paint();
  };
  const buildUi = (): void => {
    const h = host;
    if (!h) return;
    h.innerHTML = '';
    h.appendChild(el('p', '', D.exp.how));
    h.appendChild(el('div', 'ar-sec', D.exp.cardsTitle));
    const pick = el('div', 'ar-pick');
    h.appendChild(pick);
    const cards: HTMLButtonElement[] = [];
    for (const i of order()) {
      const b = el('button', '', D.exp.cards[i]!);
      b.type = 'button';
      b.dataset.i = String(i);
      b.dataset.k = `card${i}`;
      b.addEventListener('click', () => {
        demo = false;
        sel = sel === i ? null : i;
        paint();
      });
      pick.appendChild(b);
      cards.push(b);
    }
    h.appendChild(el('div', 'ar-sec', D.exp.spotsTitle));
    const sp = el('div', 'ar-why');
    h.appendChild(sp);
    const spots: HTMLButtonElement[] = [];
    D.exp.spots.forEach((_t, i) => {
      const b = el('button', '');
      b.type = 'button';
      b.dataset.k = `spot${i}`;
      b.addEventListener('click', () => {
        demo = false;
        pickSpot(i);
      });
      sp.appendChild(b);
      spots.push(b);
    });
    res = resultLine(h);
    const row = el('div', 'ar-row');
    const dm = el('button', 'mk-btn', UI.demo);
    dm.type = 'button';
    dm.dataset.k = 'demo';
    dm.addEventListener('click', () => {
      matched = [false, false, false, false, false];
      sel = null;
      demo = true;
      demoT = 0;
      res?.set('info', D.exp.demo);
      paint();
    });
    const rs = el('button', 'mk-btn', UI.reset);
    rs.type = 'button';
    rs.dataset.k = 'reset';
    rs.addEventListener('click', () => {
      demo = false;
      matched = [false, false, false, false, false];
      sel = null;
      focus = -1;
      res?.set('', '');
      paint();
    });
    row.append(dm, rs);
    h.appendChild(row);
    ui = { cards, spots };
    paint();
  };
  const exp = new Exp({
    title: D.title,
    line: D.line,
    desc: D.desc,
    view: slotView(s, top, 1.9, 0.95),
    orbit: [1.0, 4.5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, D.exp.easy, D.exp.normal, (e) => {
        easy = e;
        sel = null;
        buildUi();
      });
      p.slider({ label: UI.explode, min: 0, max: 1, step: 0.01, value: 0, ends: UI.explodeEnds, format: () => '', onInput: (v) => (explode = v) });
      host = el('div');
      p.body.appendChild(host);
      easy = true;
      matched = [false, false, false, false, false];
      sel = null;
      focus = -1;
      buildUi();
    },
    after: (_x, p) => {
      p.body.appendChild(noteEl('simple'));
      infoInto(p, STATIONS[D.id], A_COLOR);
    },
    exit: () => {
      demo = false;
      explode = 0;
      host = null;
      ui = null;
      res = null;
      focus = -1;
      paint();
    }
  });
  c.kit.station({ id: D.id, title: D.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.3, verb: UI.look, experience: exp, desc: D.desc });
  // 받침 앞면의 제목과 기둥 발명품 물음
  tags.add(D.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });
  tags.add(D.part, W(0, -0.4, 0.815), { yaw: s.yaw, color: A_COLOR });
  return {
    update(dt, t) {
      explodeK += (explode - explodeK) * Math.min(1, dt * 8);
      const e = explodeK;
      stones.forEach((m) => {
        const a = m.userData.mid as number;
        m.position.set(Math.cos(a) * 0.12 * e, Y0 + Math.sin(a) * 0.12 * e, 0);
      });
      frame.position.set(0, Y0 - 0.1 * e, 0.16 * e);
      abut.forEach((m, j) => (m.position.x = (j ? 1 : -1) * (R + 0.14 + 0.1 * e)));
      if (demo) {
        demoT += dt;
        const k = Math.floor(demoT / 1.1);
        focus = Math.min(4, k);
        if (k < 5 && !matched[k] && demoT - k * 1.1 > 0.7) {
          matched[k] = true;
          paint();
        }
        if (k >= 5) {
          demo = false;
          res?.set('ok', D.exp.success);
        }
      }
      ring.visible = focus >= 0;
      if (focus >= 0) {
        const p = SP[focus]!;
        ring.position.set(p[0], p[1], p[2] - 0.02);
        ring.scale.setScalar(1 + 0.25 * Math.sin(t * 6));
      }
    }
  };
}
