// telegraph-morse-code 「점과 줄로 글자를 보내요(모스 부호)」 — 글자를 고르면 점·줄 블록이 시간 막대로 늘어서고(전시대 위 3D 블록 + 조작 칸 막대),
// 소리(딸깍)와 불빛으로 재생. 도전(같은 글자 수 두 낱말 견주기), 과제(E 와 같은 길이의 글자 찾기), 시범.
// 더 해 보기(cipher.ts): 한글 약속표로 낱말 풀기 — 「부호도 약속이에요」.

import * as THREE from 'three';
import type { Ctx } from '../common';
import { Exp, addStation, boxPlinth, light, B_COLOR, CURRENT, TG_CREAM } from '../common';
import { B, CODE_PAIRS, fill } from '../data';
import { timeline, totalUnits, type Seg } from './sim';
import { sixCard } from '../../../../shared/sixCard';
import { noteEl } from '../../../../shared/note';
import { ensureCss, el, letterPad, codeTable, drawBar, resultLine, clickDown, clickUp } from './ui';
import { emissive } from '../../../../../musk/kit/mats';
import { cipherBlock } from './cipher';

const T = B.code;
const MAX_BLOCKS = 120;
const CELL = 0.045;

export function buildMorseCode(c: Ctx, pos: [number, number]): { update(dt: number): void } {
  const [px, pz] = pos;
  const H = 0.8;
  boxPlinth(c, px, pz, 1.4, 0.45, H, true, c.M.glowB);
  // 전시대 위 크림색 띠 판(앞 = 북쪽 −z, 통로 쪽)
  const root = new THREE.Group();
  root.position.set(px, H, pz);
  root.rotation.y = Math.PI;
  c.kit.root.add(root);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.02, 0.5), c.P.get('tg:creamBoard', () => new THREE.MeshStandardMaterial({ color: TG_CREAM, roughness: 0.85 })));
  strip.position.y = 0.01;
  root.add(strip);
  root.updateMatrixWorld(true);
  c.statics.attach(strip);
  // 블록(인스턴스 하나, 점 = 짧은 상자, 줄 = 긴 상자). 쉼 칸은 색 낮은 얇은 판
  const blockGeo = new THREE.BoxGeometry(1, 0.05, 0.12);
  blockGeo.translate(0.5, 0.025, 0);
  const dark = new THREE.MeshStandardMaterial({ color: 0x241d14, roughness: 0.5, metalness: 0.2 });
  const blocks = new THREE.InstancedMesh(blockGeo, dark, MAX_BLOCKS);
  blocks.count = 0;
  root.add(blocks);
  const gapGeo = new THREE.BoxGeometry(1, 0.006, 0.06);
  gapGeo.translate(0.5, 0.003, 0);
  const gaps = new THREE.InstancedMesh(gapGeo, new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.7 }), MAX_BLOCKS);
  gaps.count = 0;
  root.add(gaps);
  // 재생 불빛(작은 등)
  const lampMat = emissive(CURRENT, 0.05);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), lampMat);
  lamp.position.set(1.2, 0.12, -0.15);
  root.add(lamp);
  // 재생 위치 막대
  const cursor = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.14, 0.2), emissive(CURRENT, 2.2));
  cursor.visible = false;
  root.add(cursor);
  light(c, [px, 5.6, pz - 2.4], [px, H, pz], { intensity: 120, angle: 0.4, lens: 'warm', cone: 0.06 });

  let word = '';
  let segs: Seg[] = [];
  let playT = -1;
  const unit = 0.18;
  let onPrev = false;
  let wordEl: HTMLElement | null = null;
  let totalEl: HTMLElement | null = null;
  let bar: HTMLCanvasElement | null = null;
  let table: ReturnType<typeof codeTable> | null = null;
  let res: ReturnType<typeof resultLine> | null = null;
  let taskOn = false;
  const m4 = new THREE.Matrix4();
  const layout = (): void => {
    const total = Math.max(1, segs.reduce((a, s) => a + s.u, 0));
    const cell = Math.min(CELL, 2.5 / total);
    let x = -1.25;
    let bi = 0;
    let gi = 0;
    for (const s of segs) {
      const w = s.u * cell;
      if (s.on && bi < MAX_BLOCKS) {
        m4.makeScale(Math.max(0.004, w - cell * 0.15), 1, 1).setPosition(x, 0.02, 0.04);
        blocks.setMatrixAt(bi++, m4);
      } else if (!s.on && s.kind !== 'in' && gi < MAX_BLOCKS) {
        m4.makeScale(Math.max(0.004, w - cell * 0.15), 1, 1).setPosition(x, 0.02, 0.16);
        gaps.setMatrixAt(gi++, m4);
      }
      x += w;
    }
    blocks.count = bi;
    gaps.count = gi;
    blocks.instanceMatrix.needsUpdate = true;
    gaps.instanceMatrix.needsUpdate = true;
  };
  const refresh = (): void => {
    segs = timeline(word);
    layout();
    if (wordEl) wordEl.textContent = word || '—';
    if (totalEl) totalEl.textContent = `${T.exp.total}: ${fill(T.exp.units, { n: segs.reduce((a, s) => a + s.u, 0) })}`;
    if (bar) drawBar(bar, segs, { labels: { dot: T.exp.legendDot, dash: T.exp.legendDash, gap: T.exp.legendGap } });
  };
  const play = (): void => {
    if (!segs.length) return;
    playT = 0;
  };
  const onKey = (k: string): void => {
    if (k === 'BACK') word = word.slice(0, -1);
    else if (k === 'CLR') word = '';
    else if (k === ' ') {
      if (word && !word.endsWith(' ')) word += ' ';
    } else if (word.replace(/ /g, '').length < 10) word += k;
    playT = -1;
    refresh();
    table?.highlight(k.length === 1 && k !== ' ' ? k : null);
    if (taskOn && k.length === 1 && k !== ' ') {
      if (k === 'E') {
        res?.set('ok', T.exp.taskOk);
        taskOn = false;
      } else res?.set('bad', `${k}: ${fill(T.exp.units, { n: totalUnits(k) })}`);
    }
  };
  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: { pos: [px, 2.3, pz - 2.6], target: [px, H + 0.05, pz] },
    orbit: [1.2, 5],
    build: (_x, p) => {
      ensureCss();
      sixCard(p.body, { ...T.six }, { mode: 'tabs', start: 'use', color: B_COLOR });
      p.body.appendChild(el('h4', '', T.exp.title));
      p.text(T.exp.how);
      wordEl = el('div', 'tg-word', '—');
      p.body.appendChild(wordEl);
      bar = el('canvas', 'tg-bar');
      p.body.appendChild(bar);
      totalEl = el('p', '', '');
      p.body.appendChild(totalEl);
      letterPad(p.body, onKey, [
        { label: T.exp.space, key: ' ' },
        { label: '⌫', key: 'BACK' },
        { label: T.exp.clear, key: 'CLR' }
      ]);
      const row = el('div', 'tg-row');
      const pb = el('button', 'mk-btn mk-btn-primary', T.exp.play);
      pb.type = 'button';
      pb.addEventListener('click', play);
      const tb = el('button', 'mk-btn', T.exp.table);
      tb.type = 'button';
      tb.addEventListener('click', () => {
        if (table) table.el.style.display = table.el.style.display === 'none' ? '' : 'none';
      });
      const db = el('button', 'mk-btn', B.ui.demo);
      db.type = 'button';
      db.addEventListener('click', () => {
        word = 'HI';
        refresh();
        res?.set('info', T.exp.demo);
        play();
      });
      row.append(pb, tb, db);
      p.body.appendChild(row);
      p.text(T.exp.rule);
      table = codeTable(p.body);
      table.el.style.display = 'none';
      res = resultLine(p.body);
      // 도전
      p.body.appendChild(el('h4', '', T.exp.challenge));
      const crow = el('div', 'tg-row');
      CODE_PAIRS.forEach(([a, b]) => {
        for (const [w, other] of [
          [a, b],
          [b, a]
        ] as const) {
          const btn = el('button', 'mk-btn', w);
          btn.type = 'button';
          btn.addEventListener('click', () => {
            word = w;
            refresh();
            play();
            const ua = totalUnits(w);
            const ub = totalUnits(other);
            if (ua > ub) res?.set('ok', `${fill(T.exp.ok, { a: `${w} ${ua}`, b: `${other} ${ub}` })} ${T.exp.why}`);
            else res?.set('bad', `${w} ${ua} < ${other} ${ub}. ${T.exp.challengeHint}`);
          });
          crow.appendChild(btn);
        }
      });
      p.body.appendChild(crow);
      const tk = el('button', 'mk-btn', T.exp.task);
      tk.type = 'button';
      tk.addEventListener('click', () => {
        taskOn = true;
        word = '';
        refresh();
        res?.set('info', T.exp.task);
      });
      p.body.appendChild(tk);
      p.body.appendChild(noteEl('exp'));
      cipherBlock(p.body);
      refresh();
    },
    exit: () => {
      playT = -1;
      wordEl = totalEl = null;
      bar = null;
      table = null;
      res = null;
      taskOn = false;
    }
  });
  addStation(c, { id: T.id, title: T.title, pos: [px, pz - 0.85], exp, reach: 2.6, bubbleY: 1.9 });

  return {
    update(dt: number): void {
      if (playT < 0) {
        cursor.visible = false;
        lampMat.emissiveIntensity = 0.05;
        onPrev = false;
        return;
      }
      playT += dt;
      const u = playT / unit;
      let acc = 0;
      let on = false;
      for (const s of segs) {
        if (u < acc + s.u) {
          on = s.on;
          break;
        }
        acc += s.u;
      }
      const total = segs.reduce((a, s) => a + s.u, 0);
      if (u >= total) {
        playT = -1;
        on = false;
      }
      if (on !== onPrev) {
        if (on) clickDown();
        else clickUp();
        onPrev = on;
      }
      lampMat.emissiveIntensity = on ? 3.2 : 0.05;
      const cell = Math.min(CELL, 2.5 / Math.max(1, total));
      cursor.visible = playT >= 0;
      cursor.position.set(-1.25 + Math.min(u, total) * cell, 0.07, 0.08);
      if (bar) drawBar(bar, segs, { upto: u, labels: { dot: T.exp.legendDot, dash: T.exp.legendDash, gap: T.exp.legendGap } });
    }
  };
}
