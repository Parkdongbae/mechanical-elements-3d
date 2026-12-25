// blend-think 「생각해 보기 — 합쳐진 기기와 나」 — 물음을 고르고 생각 쪽지를 좋은 점·걱정되는 점 그릇에 놓는다. 정답·점수 없음(초안 blend.md 10번).
// 되묻는 갈래: 놓지 않은 쪽지가 있음 / 두 쪽지를 같은 쪽에 놓음(그대로 마칠 수 있음) / 보통에서 내 말로 한 줄이 비었음. 적은 글은 어디에도 보내거나 남기지 않는다(창을 닫으면 사라진다).
// 그리기 호출: 쪽지 1 · 판 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, ease, el, paint as dye } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Seg, Lab, backBoard, boardBg, boardBox, boardText, pBox, pCyl, pickSeg, stage, toggles } from '../kit';

const D = EXP.think;
const T = STATIONS['blend-think'];
const L = T.labels;
const BX = [-0.56, 0.56];
const BZ = 0.2;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  let topic = 0;
  let pick = -1;
  /** 쪽지마다 놓은 쪽(0 좋은 점 · 1 걱정되는 점 · −1 아직) */
  let side = [-1, -1];
  const board = backBoard(st, { pw: 1100, ph: 520, w: 1.9, y: 0.98 }, (q, w, h) => {
    boardBg(q, w, h, '#232a3d');
    // 물음을 두 줄로
    const ws = D.asks[topic]!.split(' ');
    q.font = '800 50px sans-serif';
    let cut = 0;
    let best = 1e9;
    for (let i = 1; i < ws.length; i++) {
      const v = Math.max(ws.slice(0, i).join(' ').length, ws.slice(i).join(' ').length);
      if (v < best) {
        best = v;
        cut = i;
      }
    }
    boardText(q, ws.slice(0, cut).join(' '), w / 2, 62, 56, '#ffffff', 'center', w - 60);
    boardText(q, ws.slice(cut).join(' '), w / 2, 136, 56, '#ffffff', 'center', w - 60);
    [L.good!, L.care!].forEach((t, k) => {
      const x = 28 + k * (w / 2 - 6);
      boardBox(q, x, 200, w / 2 - 50, h - 224, 24, 'rgba(255,255,255,.08)');
      boardText(q, t, x + 28, 242, 42, k ? '#ffcf7a' : '#8fd6ff');
      let y = 312;
      side.forEach((v, i) => {
        if (v !== k) return;
        boardText(q, D.notes[topic]![i]!, x + 28, y, 40, '#ffffff', 'left', w / 2 - 110);
        y += 66;
      });
    });
  });
  // 그릇 둘
  const bowl = (hex: number): THREE.BufferGeometry => {
    const g = new THREE.LatheGeometry([[0, 0.02], [0.2, 0.02], [0.27, 0.12], [0.285, 0.12], [0.215, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x!, y!)), 48);
    return dye(g, hex);
  };
  st.put(
    BX.flatMap((x, i) => [bowl(i ? 0xe8b04a : 0x5fa8dc).translate(x, 0.02, BZ), pCyl(0xefe6dc, 0.3, 0.02, 'y', x, 0.01, BZ, 40)]),
    M.ribbon
  );
  st.tg(L.good!, BX[0]!, 0.055, BZ + 0.33, 0x5fa8dc);
  st.tg(L.care!, BX[1]!, 0.055, BZ + 0.33, 0xe8b04a);
  st.put([pBox(0xb98a5a, 0.46, 0.05, 0.34, 0, 0.025, BZ)], M.paint);
  // 쪽지 둘(접힌 자국이 있는 종이)
  const paper = pBox(0xfff6d8, 0.19, 0.006, 0.13);
  const papers = new THREE.InstancedMesh(paper, M.paint, 2);
  papers.frustumCulled = false;
  st.g.add(papers);

  let seg: Seg | null = null;
  let noteTg: ReturnType<typeof toggles> | null = null;
  let noteBox: HTMLElement | null = null;
  let mineBox: HTMLElement | null = null;
  let ta: HTMLTextAreaElement | null = null;
  let count: HTMLElement | null = null;
  const sync = (): void => {
    seg?.set(topic);
    if (noteBox) {
      noteBox.innerHTML = '';
      noteTg = toggles(noteBox, D.notes[topic]!, 'note', (i) => (lab.user(), choose(i)));
      noteTg.paint([pick === 0, pick === 1]);
      noteTg.btns.forEach((b, i) => {
        if (side[i]! >= 0) b.textContent = `${D.notes[topic]![i]} → ${side[i] ? L.care : L.good}`;
      });
    }
    if (mineBox) mineBox.style.display = lab.easy ? 'none' : '';
    if (count) count.textContent = fill(D.count, { 좋: side.filter((v) => v === 0).length, 걱: side.filter((v) => v === 1).length });
    board.redraw();
  };
  const choose = (i: number): void => {
    pick = i;
    lab.res?.set('', '');
    sync();
  };
  const both = (): boolean => side.includes(0) && side.includes(1);
  const drop = (k: number): void => {
    if (pick < 0) return void lab.res?.set('bad', D.pick);
    side[pick] = k;
    pick = -1;
    lab.res?.set('info', side.includes(-1) ? D.put : lab.easy ? (both() ? D.success : D.same) : D.write);
    sync();
  };
  // 정답이 없는 자리라 「틀림」(붉은 줄)으로 되묻지 않는다. 두 쪽지를 같은 쪽에 놓아도 마칠 수 있다
  const done = (): void => {
    if (side.includes(-1)) lab.res?.set('info', D.one);
    else if (!lab.easy && !ta?.value.trim()) lab.res?.set('info', D.write);
    else lab.res?.set('ok', both() ? D.success : D.same);
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: [],
    view: { pos: st.W(0, 1.15, 2.5), target: st.W(0, 0.42, 0) },
    bubbleY: st.top + 1.6,
    controls: (p) => {
      seg = pickSeg(p, D.topic, D.topics, 'topic', (i) => {
        lab.user();
        topic = i;
        pick = -1;
        side = [-1, -1];
        if (ta) ta.value = '';
        lab.res?.set('', '');
        sync();
      });
      p.body.appendChild(el('div', 'bl-sec', D.note));
      noteBox = el('div');
      p.body.appendChild(noteBox);
      const r = el('div', 'bl-row');
      r.append(btn(D.good, 'good', () => (lab.user(), drop(0))), btn(D.care, 'care', () => (lab.user(), drop(1))));
      p.body.appendChild(r);
      count = el('p', 'bl-count');
      p.body.appendChild(count);
      mineBox = el('div');
      ta = el('textarea', 'bl-in');
      ta.maxLength = 80;
      ta.placeholder = D.ph;
      ta.dataset.k = 'mine';
      ta.setAttribute('aria-label', D.mine);
      ta.addEventListener('input', () => lab.user());
      mineBox.append(el('div', 'bl-sec', D.mine), ta);
      p.body.appendChild(mineBox);
      const r2 = el('div', 'bl-row');
      r2.appendChild(btn(D.done, 'done', () => (lab.user(), done()), 'mk-btn mk-btn-primary'));
      p.body.appendChild(r2);
    },
    reset: () => {
      topic = 0;
      pick = -1;
      side = [-1, -1];
      if (ta) ta.value = '';
      sync();
    },
    demo: () => {
      lab.after(0.8, () => choose(0));
      lab.after(1.8, () => drop(0));
      lab.after(3.2, () => choose(1));
      lab.after(4.2, () => drop(1));
    },
    exit: () => {
      seg = null;
      noteTg = null;
      noteBox = mineBox = count = null;
      ta = null;
    }
  });

  const o = new THREE.Object3D();
  const at = [
    [0, 0.06, BZ - 0.075],
    [0, 0.06, BZ + 0.075]
  ].map((p) => new THREE.Vector3(...(p as [number, number, number])));
  const to = new THREE.Vector3();
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      for (let i = 0; i < 2; i++) {
        const v = lab.on ? side[i]! : Math.floor(t / 4) % 3 === 0 ? -1 : i;
        if (v < 0) to.set(0, pick === i ? 0.17 : 0.06, BZ + (i ? 0.075 : -0.075));
        else to.set(BX[v]! + (i ? 0.03 : -0.03), 0.052 + (side[0] === side[1] && i ? 0.012 : 0), BZ + (i ? 0.02 : -0.02));
        const p = at[i]!;
        const far = Math.hypot(p.x - to.x, p.z - to.z);
        p.x = ease(p.x, to.x, d, 4);
        p.z = ease(p.z, to.z, d, 4);
        p.y = ease(p.y, to.y + Math.min(0.28, far * 0.9), d, 8);
        o.position.copy(p);
        o.rotation.set(0, v < 0 ? 0 : i ? 0.3 : -0.25, 0);
        o.updateMatrix();
        papers.setMatrixAt(i, o.matrix);
      }
      papers.instanceMatrix.needsUpdate = true;
    },
    dispose: () => lab.dispose()
  };
}
