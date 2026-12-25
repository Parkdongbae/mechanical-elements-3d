// arch-concrete 「로마 콘크리트」 — 둥근 받침 위에 재료 더미(석회 · 화산재 · 물 · 돌덩이), 섞는 통(나무 통 + 젓는 막대), 틀(앞이 열린 나무 틀)과 물속 벽을 보이는 물통을 둔 모형.
// 체험: 재료 단추(석회 · 화산재 · 물 · 돌덩이)로 통에 넣고 「섞기」 → 「물속 벽」을 켜고 「틀에 넣어 굳히기」. 틀 앞이 열려 있어 굳은 단면(돌덩이가 박힌 모습)이 보인다.
//   · 석회나 물이 없으면 굳지 않고(연습용 설명), 화산재가 없이 물속에 넣으면 굳지 않는다(B1-161). 돌덩이가 없으면 굳어도 약하다(연습용 설명).
//   · 모두 넣고 물속 벽에서 굳히면 성공 글(B1-161·B1-162). 물 밖에서 굳히면 「물속에서도 해 봐요」 안내.
//   날석회·손으로 만지는 그림은 없다(안전). 「석회와 화산재 2 : 1」은 옛 건축 책의 물속 벽 섞는 비(B1-162).
// 그리기 호출: 통 안 재료 층(InstancedMesh) 1 + 돌덩이(InstancedMesh) 1 + 젓는 막대 1 + 굳는 덩어리 1 + 이름표 2. 틀·통·더미는 정적 묶음.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, el, infoInto, light, plinthFor, slotView, tag, tagSheet, disposeTree, canvasTex, rng, ease, C_COLOR, ARCH_COLOR } from '../common';
import { CONCRETE, STATIONS } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { boxG, btn, addRow, paintToggle, Lab, mergeGeos } from '../b/kit';

const D = CONCRETE;
const TUB: [number, number] = [-0.3, 0.2];
const FORM: [number, number] = [0.6, 0.26];
const NROCK = 8;
const ING = ['lime', 'ash', 'water', 'rock'] as const;
type Ing = (typeof ING)[number];
type Result = 'ok' | 'air' | 'weak' | 'nolime' | 'nowater' | 'noash';

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowC);
  const M = c.M;
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const W = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];
  const addS = (geo: THREE.BufferGeometry, mat: THREE.Material, lx: number, ly: number, lz: number, ry = 0): void => {
    const m = new THREE.Mesh(geo, mat);
    const w = W(lx, ly, lz);
    m.position.set(w[0], w[1], w[2]);
    m.rotation.y = s.yaw + ry;
    c.statics.add(m);
  };

  // ── 움직이지 않는 것: 통 · 틀 · 재료 더미 ──
  const inMat = c.P.get('arch:woodIn', () => new THREE.MeshStandardMaterial({ color: 0x4a3320, roughness: 0.9, side: THREE.BackSide }));
  const pileWhite = c.P.get('arch:pileLime', () => new THREE.MeshStandardMaterial({ color: 0xd8d3c6, roughness: 0.95 }));
  const pileAsh = c.P.get('arch:pileAsh', () => new THREE.MeshStandardMaterial({ color: 0x4a433c, roughness: 0.95 }));
  const [tx, tz] = TUB;
  addS(new THREE.CylinderGeometry(0.4, 0.37, 0.34, 28, 1, true), M.wood, tx, 0.17, tz);
  addS(new THREE.CylinderGeometry(0.385, 0.355, 0.34, 28, 1, true), inMat, tx, 0.17, tz);
  const bot = new THREE.CircleGeometry(0.36, 24);
  bot.rotateX(-Math.PI / 2);
  addS(bot, M.woodDark, tx, 0.03, tz);
  for (const hy of [0.08, 0.27]) {
    const t = new THREE.TorusGeometry(0.395, 0.012, 6, 28);
    t.rotateX(Math.PI / 2);
    addS(t, M.iron, tx, hy, tz);
  }
  const rim = new THREE.TorusGeometry(0.39, 0.018, 6, 28);
  rim.rotateX(Math.PI / 2);
  addS(rim, M.woodDark, tx, 0.34, tz);
  // 틀(앞이 열려 있다)
  const [fx0, fz0] = FORM;
  const form = mergeGeos([boxG(0.62, 0.04, 0.62, 0, 0.02, 0), boxG(0.62, 0.36, 0.05, 0, 0.2, -0.285), boxG(0.05, 0.36, 0.62, -0.285, 0.2, 0), boxG(0.05, 0.36, 0.62, 0.285, 0.2, 0)]);
  addS(form, M.wood, fx0, 0, fz0);
  // 재료 더미: 석회(흰 원뿔) · 화산재(어두운 원뿔) · 물동이 · 돌덩이 쌓기
  const cone = (r: number, h: number): THREE.BufferGeometry => {
    const k = new THREE.ConeGeometry(r, h, 14);
    k.translate(0, h / 2, 0);
    return k;
  };
  addS(cone(0.23, 0.24), pileWhite, -0.74, 0, -0.5);
  addS(cone(0.23, 0.26), pileAsh, -0.26, 0, -0.74);
  const jar = new THREE.CylinderGeometry(0.13, 0.1, 0.24, 14);
  jar.translate(0, 0.12, 0);
  addS(jar, M.stoneDark, 0.24, 0, -0.74);
  const jw = new THREE.CylinderGeometry(0.115, 0.115, 0.01, 14);
  jw.translate(0, 0.235, 0);
  addS(jw, M.water, 0.24, 0, -0.74);
  const r0 = rng(11);
  const rocks0: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const r = new THREE.IcosahedronGeometry(0.07 + r0() * 0.03, 0);
    r.translate((r0() - 0.5) * 0.22, 0.06 + (i > 3 ? 0.09 : 0), (r0() - 0.5) * 0.18);
    rocks0.push(r);
  }
  addS(mergeGeos(rocks0), M.granite, 0.72, 0, -0.42);

  // ── 통 안 재료(층 네 개 — 물 · 석회 · 화산재 · 섞은 반죽) ──
  const layerMat = c.P.get('arch:concLayer', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }));
  const cyl = new THREE.CylinderGeometry(0.34, 0.34, 1, 24);
  cyl.translate(0, 0.5, 0);
  const layers = new THREE.InstancedMesh(cyl, layerMat, 4);
  layers.frustumCulled = false;
  const LAYER_COL = [0x4a8fb4, 0xd9d4c6, 0x4a433c, 0x6b655d].map((h) => new THREE.Color(h));
  LAYER_COL.forEach((col, i) => layers.setColorAt(i, col));
  g.add(layers);
  layers.position.set(tx, 0, tz);
  // 돌덩이(한 번에 그리기)
  const rockGeo = new THREE.IcosahedronGeometry(0.06, 0);
  const rockMesh = new THREE.InstancedMesh(rockGeo, M.granite, NROCK);
  rockMesh.frustumCulled = false;
  const rr = rng(23);
  const rockPos: [number, number, number][] = [];
  for (let i = 0; i < NROCK; i++) {
    const a = rr() * Math.PI * 2;
    const rad = Math.sqrt(rr()) * 0.25;
    rockPos.push([Math.cos(a) * rad, 0.8 + rr() * 0.4, Math.sin(a) * rad]);
  }
  g.add(rockMesh);
  rockMesh.position.set(tx, 0, tz);
  // 젓는 막대
  const paddleG = mergeGeos([boxG(0.04, 0.6, 0.04, 0, 0.3, 0), boxG(0.3, 0.035, 0.04, 0, 0.12, 0), boxG(0.04, 0.035, 0.3, 0, 0.18, 0)]);
  const paddle = new THREE.Mesh(paddleG, M.woodDark);
  paddle.position.set(tx, 0.08, tz);
  g.add(paddle);

  // ── 틀 안 덩어리 ──
  const mkTex = (kind: 'hard' | 'weak'): THREE.CanvasTexture =>
    canvasTex(256, 256, (cg) => {
      const q = rng(kind === 'hard' ? 5 : 9);
      cg.fillStyle = kind === 'hard' ? '#a29d92' : '#c4beb1';
      cg.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 700; i++) {
        const v = Math.floor(120 + q() * 80);
        cg.fillStyle = `rgba(${v},${v - 4},${v - 10},0.35)`;
        cg.fillRect(q() * 256, q() * 256, 1 + q() * 3, 1 + q() * 3);
      }
      if (kind === 'hard') {
        for (let i = 0; i < 14; i++) {
          const cx = 20 + q() * 216;
          const cy = 20 + q() * 216;
          const r = 12 + q() * 18;
          cg.beginPath();
          for (let k = 0; k < 7; k++) {
            const a = (k / 7) * Math.PI * 2;
            const rad = r * (0.75 + q() * 0.4);
            cg[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
          }
          cg.closePath();
          cg.fillStyle = `rgb(${96 + Math.floor(q() * 30)},${92 + Math.floor(q() * 26)},${86 + Math.floor(q() * 24)})`;
          cg.fill();
          cg.strokeStyle = 'rgba(60,56,50,0.7)';
          cg.lineWidth = 2;
          cg.stroke();
        }
      } else {
        cg.strokeStyle = 'rgba(50,44,38,0.85)';
        cg.lineWidth = 3;
        for (let i = 0; i < 5; i++) {
          let px = q() * 256;
          let py = q() * 256;
          cg.beginPath();
          cg.moveTo(px, py);
          for (let k = 0; k < 6; k++) {
            px += (q() - 0.5) * 70;
            py += (q() - 0.3) * 50;
            cg.lineTo(px, py);
          }
          cg.stroke();
        }
      }
    });
  const matHard = c.P.get('arch:concHard', () => new THREE.MeshStandardMaterial({ map: mkTex('hard'), roughness: 0.92 }));
  const matWeak = c.P.get('arch:concWeak', () => new THREE.MeshStandardMaterial({ map: mkTex('weak'), roughness: 0.95 }));
  const matWet = c.P.get('arch:concWet', () => new THREE.MeshStandardMaterial({ color: 0x5f5a53, roughness: 0.5 }));
  const blockGeo = new THREE.BoxGeometry(0.5, 0.3, 0.5);
  blockGeo.translate(0, 0.15, 0);
  const block = new THREE.Mesh(blockGeo, matHard);
  block.position.set(fx0, 0.04, fz0);
  g.add(block);
  // 물속 벽을 보이는 물통(투명)
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.8), M.water);
  tank.position.set(fx0, 0.27, fz0);
  tank.visible = false;
  g.add(tank);

  // 이름표
  const L = D.labels;
  const names = tagSheet(
    [
      { text: L.lime, pos: [-0.72, 0.36, -0.3], color: C_COLOR },
      { text: L.ash, pos: [-0.2, 0.5, -0.62], color: C_COLOR },
      { text: L.water, pos: [0.24, 0.42, -0.62], color: C_COLOR },
      { text: L.rock, pos: [0.72, 0.36, -0.3], color: C_COLOR },
      { text: L.tub, pos: [tx, 0.17, tz + 0.5], color: ARCH_COLOR },
      { text: L.form, pos: [fx0 - 0.12, 0.09, fz0 + 0.45], color: ARCH_COLOR }
    ],
    0.06
  );
  g.add(names);
  const lblHard = tag(L.hard, 0.06, ARCH_COLOR);
  const lblWet = tag(L.wet, 0.06, ARCH_COLOR);
  const lblWeak = tag(L.weak, 0.06, ARCH_COLOR);
  for (const m of [lblHard, lblWet, lblWeak]) {
    m.position.set(fx0 + 0.06, 0.52, fz0 + 0.42);
    g.add(m);
  }
  light(c, W(0, 3.8, 1.7), W(0, 0.4, 0), { intensity: 170, angle: 0.5 });

  // ── 상태 ──
  const lab = new Lab();
  let active = false;
  const have: Record<Ing, boolean> = { lime: false, ash: false, water: false, rock: false };
  let mixed = false;
  let under = false;
  let mixT = -1;
  let pourK = 0;
  let pourTo = 0;
  let cureT = -1;
  let result: Result | null = null;
  let blockState: 'none' | 'wet' | 'hard' | 'weak' | 'slump' = 'hard';
  let demo = -1;
  let spin = 0;
  const demoDone = new Set<string>();
  const ingBtn: Record<string, HTMLButtonElement> = {};
  let mixBtn: HTMLButtonElement | null = null;
  let underBtn: HTMLButtonElement | null = null;
  let hint: HTMLElement | null = null;
  const dummy = new THREE.Object3D();

  const placeLayers = (): void => {
    // 섞기 전: 물 → 석회 → 화산재 순서로 쌓고 돌덩이를 위에 얹는다. 섞은 뒤: 한 덩어리 반죽에 돌덩이가 박힌다
    let y = 0.05;
    const put = (i: number, h: number, on: boolean): void => {
      dummy.position.set(0, y, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, on ? h : 0.0001, 1);
      dummy.updateMatrix();
      layers.setMatrixAt(i, dummy.matrix);
      if (on) y += h;
    };
    if (mixed) {
      const hh = 0.04 + 0.05 * ING.slice(0, 3).filter((k) => have[k]).length;
      put(0, 0, false);
      put(1, 0, false);
      put(2, 0, false);
      put(3, hh, have.lime || have.ash || have.water);
      const mc = !have.water ? 0x9b958a : have.ash && have.lime ? 0x6b655d : have.ash ? 0x544e47 : 0xb4aea1;
      layers.setColorAt(3, new THREE.Color(mc));
    } else {
      put(0, 0.06, have.water);
      put(1, 0.05, have.lime);
      put(2, 0.1, have.ash);
      put(3, 0, false);
    }
    layers.instanceMatrix.needsUpdate = true;
    if (layers.instanceColor) layers.instanceColor.needsUpdate = true;
    const stackTop = y;
    for (let i = 0; i < NROCK; i++) {
      const p = rockPos[i]!;
      const on = have.rock;
      const sink = mixed ? -0.05 : 0.05 + (i % 3) * 0.02;
      dummy.position.set(p[0], stackTop + sink - 0.02 + (i % 2) * 0.03, p[2]);
      dummy.rotation.set(i, i * 1.7, 0);
      dummy.scale.setScalar(on ? 1 : 0.0001);
      dummy.updateMatrix();
      rockMesh.setMatrixAt(i, dummy.matrix);
    }
    rockMesh.instanceMatrix.needsUpdate = true;
  };
  const paintBlock = (): void => {
    const st = blockState;
    block.visible = st !== 'none';
    block.material = st === 'hard' ? matHard : st === 'weak' ? matWeak : matWet;
    lblHard.visible = st === 'hard';
    lblWeak.visible = st === 'weak';
    lblWet.visible = st === 'wet' || st === 'slump';
  };
  const paint = (): void => {
    for (const k of ING) paintToggle(ingBtn[k] ?? null, have[k], D.exp.cards[ING.indexOf(k)]!, D.exp.cards[ING.indexOf(k)]!);
    paintToggle(underBtn, under, D.exp.underwaterOff, D.exp.underwater);
    tank.visible = under;
    if (hint) hint.textContent = lab.easy ? D.exp.ratio : '';
    placeLayers();
    paintBlock();
  };
  const emptyBlock = (): void => {
    blockState = 'none';
    pourK = pourTo = 0;
    cureT = -1;
    result = null;
  };
  const resetAll = (): void => {
    demo = -1;
    for (const k of ING) have[k] = false;
    mixed = false;
    under = false;
    mixT = -1;
    emptyBlock();
    lab.res?.set('', '');
    lab.clearAsk();
    paint();
  };
  const toggleIng = (k: Ing): void => {
    demo = -1;
    have[k] = !have[k];
    mixed = false;
    mixT = -1;
    emptyBlock();
    lab.res?.set('', '');
    lab.clearAsk();
    paint();
  };
  const doMix = (): void => {
    if (!ING.some((k) => have[k])) {
      lab.res?.set('info', D.exp.needMix);
      return;
    }
    mixT = 0;
    emptyBlock();
    lab.res?.set('', '');
    paint();
  };
  const decide = (): Result => {
    if (!have.lime) return 'nolime';
    if (!have.water) return 'nowater';
    if (!have.ash && under) return 'noash';
    if (!have.rock) return 'weak';
    return under ? 'ok' : 'air';
  };
  const doSet = (): void => {
    if (!mixed) {
      lab.res?.set('info', D.exp.needMix);
      return;
    }
    emptyBlock();
    blockState = 'wet';
    pourTo = 1;
    cureT = 0;
    result = decide();
    lab.res?.set('', '');
    paint();
  };
  const finishCure = (): void => {
    const r = result!;
    const res = lab.res;
    cureT = -1;
    if (r === 'ok' || r === 'air') blockState = 'hard';
    else if (r === 'weak') blockState = 'weak';
    else blockState = 'slump';
    paintBlock();
    if (!res) return;
    if (r === 'ok') res.set('ok', D.exp.success);
    else if (r === 'air') res.set('info', D.exp.successAir);
    else if (r === 'weak') res.set('bad', D.exp.weakNoRock);
    else if (r === 'nolime') res.set('bad', D.exp.failNoLime);
    else if (r === 'nowater') res.set('bad', D.exp.failNoWater);
    else if (lab.easy) res.set('bad', D.exp.failNoAsh);
    else {
      res.set('bad', D.exp.failNoAsh.split('. ')[0]! + '.');
      lab.askOnce('ash', D.exp.askAsh, D.exp.failNoAsh);
    }
  };

  const exp = new Exp({
    title: D.title,
    line: D.line,
    desc: D.desc,
    view: slotView(s, top, 2.7, 1.9),
    orbit: [1.4, 6],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      lab.top(p, D.exp, () => paint());
      p.body.appendChild(el('div', 'ar-sec', D.exp.cards.join(' · ')));
      const row = el('div', 'ar-row');
      ING.forEach((k, i) => {
        const b = btn(D.exp.cards[i]!, `ing${i}`, () => toggleIng(k));
        ingBtn[k] = b;
        row.appendChild(b);
      });
      p.body.appendChild(row);
      hint = el('p', 'mk-exp-note');
      p.body.appendChild(hint);
      mixBtn = btn(D.exp.mix, 'mix', () => {
        demo = -1;
        doMix();
      });
      underBtn = btn(D.exp.underwater, 'under', () => {
        demo = -1;
        under = !under;
        emptyBlock();
        lab.res?.set('', '');
        paint();
      });
      const setBtn = btn(D.exp.set, 'set', () => {
        demo = -1;
        doSet();
      }, true);
      addRow(p, mixBtn, underBtn);
      addRow(p, setBtn);
      lab.bottom(
        p,
        () => {
          resetAll();
          demoDone.clear();
          demo = 0;
        },
        resetAll
      );
      resetAll();
    },
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'));
      p.body.appendChild(n);
      p.text(D.exp.practiceNote, 'mk-exp-note');
      infoInto(p, STATIONS[D.id], C_COLOR);
    },
    exit: () => {
      active = false;
      demo = -1;
      lab.exit();
      for (const k of ING) have[k] = true;
      mixed = true;
      under = false;
      mixT = -1;
      pourK = pourTo = 1;
      cureT = -1;
      result = null;
      blockState = 'hard';
      block.scale.set(1, 1, 1);
      hint = null;
      mixBtn = underBtn = null;
      for (const k of Object.keys(ingBtn)) delete ingBtn[k];
      paint();
    }
  });
  // 가만히 둘 때: 재료가 섞여 있고 틀 안에 굳은 덩어리가 있다
  for (const k of ING) have[k] = true;
  mixed = true;
  pourK = pourTo = 1;
  paint();

  c.kit.station({ id: D.id, title: D.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.4, verb: STATIONS[D.id].verb, experience: exp, desc: D.desc });
  tags.add(D.title, W(0, -0.24, 1.12), { yaw: s.yaw, color: C_COLOR });
  tags.add(D.part, W(0, -0.4, 1.12), { yaw: s.yaw, color: C_COLOR });

  return {
    update(dt) {
      if (!active && demo < 0) return;
      if (demo >= 0) {
        demo += dt;
        const stepOf = (a: number, f: () => void, key: string): void => {
          if (demo >= a && !demoDone.has(key)) {
            demoDone.add(key);
            f();
          }
        };
        stepOf(0.3, () => ING.forEach((k) => (have[k] = true)), 'a');
        stepOf(0.35, () => paint(), 'b');
        stepOf(1.2, doMix, 'c');
        stepOf(3.4, () => {
          under = true;
          paint();
        }, 'd');
        stepOf(4.2, doSet, 'e');
        if (demo > 12) {
          demo = -1;
          demoDone.clear();
        }
      }
      if (mixT >= 0) {
        mixT += dt;
        spin += dt * 9;
        paddle.rotation.y = spin;
        if (mixT > 1.4) {
          mixT = -1;
          mixed = true;
          lab.res?.set('info', D.exp.mixed);
          paint();
        }
      }
      pourK = ease(pourK, pourTo, dt, 4);
      block.scale.y = Math.max(0.001, pourK) * (blockState === 'slump' ? 0.78 : 1);
      block.scale.x = block.scale.z = blockState === 'slump' ? 1.04 : 1;
      if (cureT >= 0) {
        cureT += dt;
        if (cureT > 2.2) finishCure();
      }
    },
    dispose() {
      exp.exit();
      disposeTree(g);
    }
  };
}
