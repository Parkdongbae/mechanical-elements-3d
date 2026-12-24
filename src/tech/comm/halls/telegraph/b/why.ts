// telegraph-morse-why 「모스는 왜, 누구와」 — 1830년대 실험 책상 소품(전지·전선 뭉치·전자석·종이 띠, 인물 없음),
// 여섯 물음 카드(왜·누가·언제) + 「누가 무엇을 했을까」 카드 짝 맞추기(이름과 한 일만 글로).

import * as THREE from 'three';
import type { Ctx } from '../common';
import { Exp, addStation, deskPlinth, light, B_COLOR } from '../common';
import { B, fill } from '../data';
import { batteryJar } from './models';
import { sixCard } from '../../../../shared/sixCard';
import { ensureCss, el, resultLine } from './ui';
import { sfx } from '../../../../../musk/kit/audio';

const T = B.why;

export function buildMorseWhy(c: Ctx, pos: [number, number]): void {
  const [px, pz] = pos;
  const H = 0.82;
  // 책상(앞 = 남쪽 통로 쪽 +z)
  deskPlinth(c, px, pz, 0.95, 0.5, H, 0);
  const add = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0): void => {
    o.position.set(px + x, H + y, pz + z);
    o.rotation.y = ry;
    o.updateMatrixWorld(true);
    c.statics.add(o);
  };
  // 유리 단지 전지 셋
  for (const dx of [-0.7, -0.55, -0.4]) add(batteryJar(c, 1.6), dx, 0, -0.2);
  // 전선 뭉치(감은 고리)
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09 - i * 0.004, 0.008, 6, 24), c.M.coil);
    ring.rotation.x = Math.PI / 2;
    add(ring, -0.1, 0.012 + i * 0.014, 0.12);
  }
  // 말굽 전자석(쇠 + 감은 선)
  const horse = new THREE.Group();
  const u = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 8, 20, Math.PI), c.M.iron);
  u.rotation.z = Math.PI;
  u.position.y = 0.12;
  horse.add(u);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.1, 10), c.M.iron);
    leg.position.set(sx * 0.07, 0.17, 0);
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.07, 14), c.M.coil);
    coil.position.set(sx * 0.07, 0.17, 0);
    horse.add(leg, coil);
  }
  horse.scale.setScalar(1.2);
  add(horse, 0.25, 0, -0.1, 0.3);
  // 종이 띠 두루마리와 풀린 띠
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 18), c.M.paper);
  roll.rotation.x = Math.PI / 2;
  add(roll, 0.62, 0.06, -0.15);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.002, 0.045), c.M.paper);
  add(strip, 0.5, 0.003, 0.15, -0.2);
  // 놋쇠 촛대(기름등 느낌)
  const lamp = new THREE.Group();
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.02, 14), c.M.brass);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), c.M.brass);
  stem.position.y = 0.12;
  const glassM = c.P.get('tg:lampGlass', () => new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb060, emissiveIntensity: c.bright ? 0.6 : 1.6, transparent: true, opacity: 0.8, roughness: 0.2 }));
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.12, 12), glassM);
  glass.position.y = 0.28;
  lamp.add(foot, stem, glass);
  add(lamp, 0.85, 0, -0.3);
  light(c, [px + 1.0, 5.6, pz + 2.2], [px, H, pz], { intensity: 120, angle: 0.36, lens: 'warm', cone: 0.06 });

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: { pos: [px - 0.3, 2.3, pz + 2.4], target: [px, H + 0.1, pz] },
    orbit: [1.2, 5],
    build: (_x, p) => {
      ensureCss();
      sixCard(p.body, { ...T.six }, { mode: 'tabs', start: 'why', color: B_COLOR });
      matchGame(p.body);
    }
  });
  addStation(c, { id: T.id, title: T.title, pos: [px, pz + 0.85], exp, reach: 2.6, bubbleY: 1.9 });
}

/** 「누가 무엇을 했을까」: 이름 카드를 고른 뒤 한 일 카드를 누른다. 쉬움 = 한 일 카드에 이름 첫 글자 힌트 */
function matchGame(parent: HTMLElement): void {
  const M = T.match;
  const box = el('section');
  box.appendChild(el('h4', '', M.title));
  box.appendChild(el('p', '', M.how));
  parent.appendChild(box);
  let easy = true;
  const lv = el('div', 'tg-row');
  const levels = [M.easy, M.normal];
  const lvBtns = levels.map((t, i) => {
    const b = el('button', `mk-btn${i === 0 ? ' mk-btn-primary' : ''}`, t.split(':')[0]!);
    b.type = 'button';
    b.title = t;
    b.addEventListener('click', () => {
      easy = i === 0;
      lvBtns.forEach((x, k) => x.classList.toggle('mk-btn-primary', k === i));
      draw();
    });
    lv.appendChild(b);
    return b;
  });
  box.appendChild(lv);
  const grid = el('div', 'tg-cards');
  box.appendChild(grid);
  const res = resultLine(box);
  const done = new Set<number>();
  let sel = -1;
  // 한 일 카드 순서(보통: 섞음 — 같은 순서가 늘 나오게 정한 섞기)
  const order = [4, 0, 6, 2, 5, 1, 3];
  const draw = (): void => {
    grid.innerHTML = '';
    const names = el('div', 'col');
    const dids = el('div', 'col');
    M.pairs.forEach((pr, i) => {
      const b = el('button', done.has(i) ? 'done' : i === sel ? 'sel' : '', pr.name);
      b.type = 'button';
      b.addEventListener('click', () => {
        if (done.has(i)) return;
        sel = i;
        sfx('blip', 0.6);
        draw();
      });
      names.appendChild(b);
    });
    const seq = easy ? M.pairs.map((_, i) => i) : order;
    for (const i of seq) {
      const pr = M.pairs[i]!;
      const b = el('button', done.has(i) ? 'done' : '', pr.did);
      b.type = 'button';
      if (easy && !done.has(i)) b.appendChild(el('i', '', `${pr.name[0]}…`));
      b.addEventListener('click', () => {
        if (done.has(i)) return;
        if (sel < 0) {
          res.set('info', M.pickName);
          return;
        }
        if (sel === i) {
          done.add(i);
          sel = -1;
          if (done.size === M.pairs.length) res.set('ok', M.done);
          else res.set('ok', fill(M.ok, { station: pr.station }));
        } else {
          res.set('bad', fill(M.wrong, { station: pr.station }));
          b.classList.add('bad');
        }
        draw();
      });
      dids.appendChild(b);
    }
    grid.append(names, dids);
  };
  draw();
}
