// steel-curtain 「유리와 커튼월」 — 네모 받침 위 왼쪽에 뼈대 건물 한 칸(강철 기둥·I자 보·바닥 + 바꿔 끼우는 바깥벽), 가운데에 벽이 받치는 작은 벽돌 건물,
// 오른쪽에 녹은 유리를 흘리는 욕조(앞 줄 = 녹은 주석 면, 뒤 줄 = 울퉁불퉁한 바닥). 온도·욕조 크기 숫자는 쓰지 않는다(HB2-32).
// 체험: ① 건물을 고르고 바깥벽 칸을 「두꺼운 벽돌 벽」↔「커튼월 유리」로 바꿔 끼운다(벽돌 건물은 바꿀 수 없다). 붉은 무게 화살표는 바깥벽을 바꿔도 기둥을 따라 내려간다.
//   ② 바닥을 고르고 「유리 띠 흘리기」 — 주석 위에서는 평평한 띠, 울퉁불퉁한 바닥 위에서는 바닥을 따라 울퉁불퉁한 띠.
// 실패 셋: 벽돌 건물의 벽을 유리로 · 울퉁불퉁한 바닥에 흘림 · 「1959년에 곧바로」 고르기. (B2-171, B2-172, B2-177, B2-178, B2-179, B2-180)
// 그리기 호출(체험 밖): 바깥벽(벽돌) 1 + 커튼월 틀 1 + 유리 판 1 + 커튼월 이름표 1 = 4(유리 띠·화살표·안내 이름표는 체험 중에만).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow3, btn, el, infoInto, light, plinthFor, photoStand, tag, tagSheet, disposeTree, forceLegend, smooth, clamp01, ibeamGeo, C_COLOR, PUSH } from '../common';
import { STATIONS, UI, C_EXP } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { SMALL, Lab, addRow, addStat, boxG, localGroup, mergeGeos, segK, v3, worldOf } from './kit';

const D = C_EXP.curtain;
const T = STATIONS['steel-curtain'];
const L = T.labels!;

/** 뼈대 건물 칸: 가운데 x · 너비 · 깊이 · 층 높이 · 층 수 */
const FX = -0.78;
const FW = 0.62;
const FD = 0.36;
const FH = 0.2;
const NF = 3;
/** 바깥벽 면 z(기둥 앞) */
const SKIN_Z = FD / 2 + 0.03;
/** 벽돌 건물: 가운데 x · 너비 */
const BXC = 0.0;
const BW = 0.46;
/** 유리 욕조: x 범위 · 줄 가운데 z(앞 = 주석, 뒤 = 울퉁불퉁) · 바닥 높이 */
const TX0 = 0.56;
const TX1 = 1.26;
const LANE = 0.145;
const LIQ = 0.06;
const bump = (x: number): number => 0.012 * Math.sin((x - TX0) * 38) + 0.006 * Math.sin((x - TX0) * 91 + 1.3);

function brickSkin(): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (let i = 0; i < NF; i++) list.push(boxG(FW + 0.04, FH - 0.01, 0.06, FX, i * FH + FH / 2, SKIN_Z + 0.01));
  return mergeGeos(list);
}

function mullions(): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  const h = NF * FH;
  for (const k of [-1, -1 / 3, 1 / 3, 1]) list.push(boxG(0.014, h, 0.02, FX + k * (FW / 2 + 0.01), h / 2, SKIN_Z));
  for (let i = 0; i <= NF; i++) list.push(boxG(FW + 0.034, 0.014, 0.02, FX, Math.min(h - 0.007, Math.max(0.007, i * FH)), SKIN_Z));
  return mergeGeos(list);
}

function panes(): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  const pw = (FW + 0.02) / 3 - 0.014;
  for (let i = 0; i < NF; i++) for (const k of [-2 / 3, 0, 2 / 3]) list.push(boxG(pw, FH - 0.014, 0.006, FX + k * ((FW + 0.02) / 2), i * FH + FH / 2, SKIN_Z));
  return mergeGeos(list);
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowC);
  const M = c.M;
  const P = c.P;
  const W = worldOf(s, top);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const g = localGroup(c, s, top);
  const h = NF * FH;

  // ── 움직이지 않는 것 ──
  // 뼈대 건물 칸: 기둥 넷 · 층마다 I자 보 · 바닥
  const steelList: THREE.BufferGeometry[] = [];
  for (const cx of [-1, 1]) {
    for (const cz of [-1, 1]) {
      const col = ibeamGeo(h, 0.034, 0.032);
      col.rotateZ(Math.PI / 2);
      col.translate(FX + cx * (FW / 2 - 0.02), h / 2, cz * (FD / 2 - 0.02));
      steelList.push(col);
    }
  }
  const slabList: THREE.BufferGeometry[] = [];
  for (let i = 1; i <= NF; i++) {
    for (const cz of [-1, 1]) {
      const b = ibeamGeo(FW - 0.04, 0.028, 0.022);
      b.translate(FX, i * FH - 0.016, cz * (FD / 2 - 0.02));
      steelList.push(b);
    }
    slabList.push(boxG(FW - 0.02, 0.012, FD - 0.02, FX, i * FH + 0.004, 0));
  }
  addStat(c, s, top, steelList, M.steel);
  // 벽돌 건물(벽이 무게를 받음): 층마다 네 벽과 바닥
  const brickList: THREE.BufferGeometry[] = [];
  const bt = 0.05;
  for (let i = 0; i < NF; i++) {
    const y = i * FH + (FH - 0.012) / 2;
    const hh = FH - 0.012;
    brickList.push(boxG(BW, hh, bt, BXC, y, -FD / 2 + bt / 2), boxG(BW, hh * 0.45, bt, BXC, i * FH + hh * 0.225, FD / 2 - bt / 2));
    for (const sd of [-1, 1]) {
      brickList.push(boxG(bt, hh, FD, BXC + sd * (BW / 2 - bt / 2), y, 0));
      brickList.push(boxG(0.09, hh * 0.55, bt, BXC + sd * (BW / 2 - 0.045), i * FH + hh * 0.45 + hh * 0.275, FD / 2 - bt / 2));
    }
    slabList.push(boxG(BW + 0.02, 0.012, FD + 0.02, BXC, (i + 1) * FH - 0.006, 0));
  }
  addStat(c, s, top, brickList, M.brick);
  addStat(c, s, top, slabList, M.concrete);
  // 유리 욕조와 녹이는 가마
  addStat(c, s, top, [
    boxG(TX1 - TX0 + 0.04, 0.03, 0.62, (TX0 + TX1) / 2, 0.015, 0),
    boxG(TX1 - TX0 + 0.04, 0.05, 0.02, (TX0 + TX1) / 2, 0.055, 0.3),
    boxG(TX1 - TX0 + 0.04, 0.05, 0.02, (TX0 + TX1) / 2, 0.055, -0.3),
    boxG(TX1 - TX0 + 0.04, 0.05, 0.016, (TX0 + TX1) / 2, 0.055, 0),
    boxG(0.02, 0.05, 0.62, TX1 + 0.01, 0.055, 0)
  ], M.steelDark);
  addStat(c, s, top, [boxG(0.12, 0.2, 0.62, TX0 - 0.06, 0.1, 0)], M.brick);
  const hot = P.get('steel:c:hot', () => new THREE.MeshStandardMaterial({ color: 0xff8a3a, emissive: 0xff6a1a, emissiveIntensity: c.bright ? 1.2 : 2.0, roughness: 0.5 }));
  addStat(c, s, top, [boxG(0.01, 0.05, 0.2, TX0 + 0.001, 0.09, LANE), boxG(0.01, 0.05, 0.2, TX0 + 0.001, 0.09, -LANE)], hot);
  const tinM = P.get('steel:c:tin', () => new THREE.MeshStandardMaterial({ color: 0xc9ced4, metalness: 1.0, roughness: 0.14 }));
  const tinG = new THREE.PlaneGeometry(TX1 - TX0, 0.25);
  tinG.rotateX(-Math.PI / 2);
  tinG.translate((TX0 + TX1) / 2, LIQ, LANE);
  addStat(c, s, top, [tinG], tinM);
  const bumpG = new THREE.PlaneGeometry(TX1 - TX0, 0.25, 48, 1);
  bumpG.rotateX(-Math.PI / 2);
  const bp = bumpG.attributes.position as THREE.BufferAttribute;
  for (let k = 0; k < bp.count; k++) {
    const vx = bp.getX(k) + (TX0 + TX1) / 2;
    bp.setY(k, LIQ + bump(vx));
  }
  bumpG.translate((TX0 + TX1) / 2, 0, -LANE);
  bumpG.computeVertexNormals();
  addStat(c, s, top, [bumpG], M.concreteDark);

  // ── 움직이는 것 ──
  const skinBrick = new THREE.Mesh(brickSkin(), M.brick);
  const mull = new THREE.Mesh(mullions(), M.steelDark);
  const glass = new THREE.Mesh(panes(), M.glass);
  glass.renderOrder = 2;
  g.add(skinBrick, mull, glass);
  const glassTags = tagSheet(
    [
      { text: L.mullion!, pos: [FX - FW / 2 - 0.27, 0.34, SKIN_Z + 0.02], color: C_COLOR },
      { text: L.glass!, pos: [FX - FW / 2 - 0.27, 0.22, SKIN_Z + 0.02], color: C_COLOR }
    ],
    0.055
  );
  g.add(glassTags);
  // 유리 띠(녹은 유리가 흘러 나가는 띠)
  const RS = 48;
  const ribbonG = new THREE.PlaneGeometry(1, 0.2, RS, 1);
  ribbonG.rotateX(-Math.PI / 2);
  const ribbonM = new THREE.MeshStandardMaterial({ color: 0xffb070, emissive: 0xff7a2a, emissiveIntensity: 1.2, metalness: 0.1, roughness: 0.1, transparent: true, opacity: 0.88 });
  const ribbon = new THREE.Mesh(ribbonG, ribbonM);
  ribbon.renderOrder = 2;
  g.add(ribbon);
  const easyTags = tagSheet(
    [
      { text: D.flat, pos: [1.37, 0.1, LANE], color: 0x3fbf6a },
      { text: D.bumpy, pos: [1.39, 0.2, -LANE], color: PUSH }
    ],
    0.05
  );
  const holdTag = tag(D.holdWall, 0.05, PUSH);
  holdTag.position.set(BXC, h + 0.2, FD / 2 + 0.05);
  const wTag = tag(D.weight, 0.05, PUSH);
  wTag.position.set(FX, h + 0.2, SKIN_Z + 0.04);
  const arF = [new Arrow3(M.push, 0.012), new Arrow3(M.push, 0.012)];
  const arB = [new Arrow3(M.push, 0.012), new Arrow3(M.push, 0.012)];
  for (const [k, a] of arF.entries()) {
    const ax = FX + (k === 0 ? -1 : 1) * (FW / 2 - 0.02);
    a.set(v3(ax, h + 0.13, FD / 2 + 0.005), v3(ax, -0.005, FD / 2 + 0.005));
  }
  for (const [k, a] of arB.entries()) {
    const ax = BXC + (k === 0 ? -1 : 1) * (BW / 2 - 0.025);
    a.set(v3(ax, h + 0.13, FD / 2 + 0.01), v3(ax, -0.005, FD / 2 + 0.01));
  }
  g.add(easyTags, holdTag, wTag, ...arF.map((a) => a.group), ...arB.map((a) => a.group));
  light(c, W(0, 3.8, 1.8), W(0, 0.4, 0), { intensity: 85, angle: 0.5 });
  photoStand(c, s, top, { lx: 0, lz: -0.5, y: 1.05, width: 0.56 });

  // 이름표(움직이지 않는 것)
  SMALL.bag.add(L.column!, W(FX - FW / 2 - 0.27, 0.46, SKIN_Z + 0.02), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(L.ibeam!, W(FX, h + 0.07, FD / 2 + 0.02), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(D.meltGlass, W(TX0 - 0.08, 0.3, 0.05), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(D.tin, W(0.95, 0.035, 0.36), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(D.rough, W(0.98, 0.26, -0.24), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(D.frameName, W(FX, -0.1, 0.815), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(D.brickName, W(BXC, -0.1, 0.815), { yaw: s.yaw, color: C_COLOR });

  // ── 상태 ──
  const lab = new Lab();
  let active = false;
  let glassOn = true;
  let target = 0;
  let lane = 0;
  let pour = -1;
  let poured = -1;
  let explode = 0;
  let holdT = 0;
  let cool = 0;
  let demo = -1;
  let segB: { set(i: number): void } | null = null;
  let segW: { set(i: number): void } | null = null;
  let segL: { set(i: number): void } | null = null;
  let explodeS: { set(v: number): void } | null = null;

  const placeRibbon = (len: number, cool: number): void => {
    const pa = ribbonG.attributes.position as THREE.BufferAttribute;
    const zc = lane === 0 ? LANE : -LANE;
    for (let k = 0; k < pa.count; k++) {
      const u = k % (RS + 1);
      const row = Math.floor(k / (RS + 1));
      const xx = TX0 + 0.01 + (u / RS) * len;
      const yy = lane === 0 ? LIQ + 0.004 : LIQ + bump(xx) + 0.006;
      pa.setXYZ(k, xx, yy, zc + (row === 0 ? -0.09 : 0.09));
    }
    pa.needsUpdate = true;
    ribbonG.computeVertexNormals();
    ribbonG.computeBoundingSphere();
    ribbonM.emissiveIntensity = (c.bright ? 0.9 : 1.6) * (1 - cool) + 0.05;
    ribbonM.color.setRGB(1 - 0.25 * cool, 0.69 + 0.17 * cool, 0.44 + 0.47 * cool);
    ribbonM.opacity = 0.9 - 0.35 * cool;
  };

  const paint = (): void => {
    const vis = active;
    const e1 = smooth(0, 0.5, explode);
    const e2 = smooth(0.5, 1, explode);
    skinBrick.visible = !glassOn;
    glass.visible = mull.visible = glassTags.visible = glassOn;
    glass.position.set(0, e1 * 0.06, e1 * 0.36);
    mull.position.set(0, e2 * 0.03, e2 * 0.2);
    glassTags.position.z = e1 * 0.36;
    ribbon.visible = vis && (pour >= 0 || poured >= 0);
    easyTags.visible = vis && lab.easy;
    holdTag.visible = vis && holdT > 0;
    for (const a of [...arF, ...arB]) a.visible = vis;
    wTag.visible = vis;
  };

  const verdict = (): void => {
    if (!lab.res) return;
    if (glassOn && poured === 0) lab.res.set('ok', D.success);
  };

  const setWall = (i: number): void => {
    if (target === 1 && i === 1) {
      // 벽돌 건물은 벽이 무게를 받아 바꿀 수 없다
      segW?.set(0);
      holdT = 3;
      lab.res?.set('bad', D.failBrick);
      paint();
      return;
    }
    if (target === 1) {
      segW?.set(0);
      lab.res?.set('', '');
      return;
    }
    glassOn = i === 1;
    lab.res?.set('info', glassOn ? D.wallGlass : D.wallBrick);
    verdict();
    paint();
  };

  const startPour = (): void => {
    pour = 0;
    poured = -1;
    cool = 0;
    placeRibbon(0.001, 0);
    lab.res?.set('info', D.pouring);
    paint();
  };

  const reset = (): void => {
    demo = -1;
    glassOn = false;
    target = 0;
    lane = 0;
    pour = poured = -1;
    explode = 0;
    holdT = 0;
    segB?.set(0);
    segW?.set(0);
    segL?.set(0);
    explodeS?.set(0);
    lab.res?.set('', '');
    lab.clearIdea();
    paint();
  };

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: { pos: [x + fx * 2.9, top + 1.3, z + fz * 2.9], target: [x, top + 0.32, z] },
    orbit: [1.4, 6],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      reset();
      lab.top(p, D, () => paint());
      p.body.appendChild(forceLegend(false));
      p.body.appendChild(el('div', 'sl-sec', D.bldg));
      const sb = p.choices(D.bldgs, (i) => {
        demo = -1;
        target = i;
        segW?.set(i === 0 && glassOn ? 1 : 0);
        lab.res?.set('', '');
      }, 0);
      segK(sb, 'bldg');
      segB = sb;
      p.body.appendChild(el('div', 'sl-sec', D.wall));
      const sw = p.choices(D.walls, (i) => {
        demo = -1;
        setWall(i);
      }, 0);
      segK(sw, 'wall');
      segW = sw;
      p.body.appendChild(el('div', 'sl-sec', D.bath));
      const sl = p.choices(D.baths, (i) => {
        demo = -1;
        lane = i;
        pour = poured = -1;
        lab.res?.set('', '');
        paint();
      }, 0);
      segK(sl, 'bath');
      segL = sl;
      addRow(p, btn(D.pour, 'pour', () => {
        demo = -1;
        startPour();
      }));
      explodeS = p.slider({
        label: UI.explode,
        min: 0,
        max: 100,
        value: 0,
        ends: UI.explodeEnds,
        format: (v) => `${v}%`,
        onInput: (v) => {
          explode = v / 100;
          paint();
        }
      });
      lab.idea(p, D.ideaQ, D.ideas, (i) => {
        const good = i === D.ideaRight;
        lab.markIdea(i, good);
        lab.res?.set(good ? 'info' : 'bad', good ? D.ideaOk : D.failIdea);
      });
      lab.bottom(
        p,
        () => {
          reset();
          demo = 0;
        },
        reset
      );
      paint();
    },
    after: (_x, p) => {
      const nn = el('p', 'mk-exp-note');
      nn.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(nn);
      infoInto(p, T, C_COLOR);
    },
    exit: () => {
      active = false;
      lab.exit();
      segB = segW = segL = null;
      explodeS = null;
      reset();
      glassOn = true;
      paint();
    }
  });

  c.kit.station({ id: s.id, title: T.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.5, verb: T.verb, experience: exp, desc: T.desc });
  tags.add(T.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: C_COLOR });
  SMALL.bag.add(T.part!, W(0, -0.4, 0.815), { yaw: s.yaw, color: C_COLOR });
  paint();

  return {
    update(dt) {
      if (demo >= 0) {
        const d0 = demo;
        demo += dt;
        const at = (t: number): boolean => d0 < t && demo >= t;
        if (at(0.5)) {
          setWall(1);
          segW?.set(1);
        }
        if (at(2.6)) startPour();
        if (demo > 7) demo = -1;
      }
      if (pour >= 0) {
        pour = Math.min(1, pour + dt / 2.6);
        cool = smooth(0.6, 1, pour) * 0.4;
        placeRibbon(Math.max(0.001, (TX1 - TX0 - 0.03) * pour), cool);
        if (pour >= 1) {
          poured = lane;
          pour = -1;
          if (lane === 0) {
            lab.res?.set('info', D.pourTin);
            verdict();
          } else lab.res?.set('bad', D.failBumpy);
        }
        paint();
      } else if (poured >= 0) {
        if (cool < 1) {
          cool = clamp01(cool + dt * 0.4);
          placeRibbon(TX1 - TX0 - 0.03, cool);
        }
      }
      if (holdT > 0) {
        holdT -= dt;
        if (holdT <= 0) paint();
      }
    },
    dispose() {
      exp.exit();
      ribbonM.dispose();
      disposeTree(g);
    }
  };
}
