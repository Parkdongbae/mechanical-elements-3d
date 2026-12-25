// meaning-what 「기술이란 무엇일까요」(작업자) — 받침 위 「돌에서 도구로, 흙에서 그릇으로」 가공 마당.
// 왼쪽: 돌 덩이(두 쪽이 붙은 꼴) + 망치 돌 → 깨뜨리면 두 쪽으로 갈라지고 떼어 낸 날이 앞으로 나온다.
// 오른쪽: 흙 덩이 → 빚으면 그릇 꼴(흙빛), 빚어 구우면 가마 앞으로 옮겨 가 가마 불이 켜지고 그릇이 구운 색으로 바뀐다. 흙을 깨뜨리면 부스러진다.
// 체험: 자원(돌/흙) × 방법(깨뜨리기/빚기만 하기/빚어 굽기/그대로 두기) → 「인공물이에요/아니에요」. 돌로 도구, 흙으로 그릇을 다 만들면 성공.
// 받침 뒤에는 사진 액자 둘(신석기 토기, 구석기 돌 도구). 글은 data.ts 의 WHAT(V1-001~006·086·088).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, Timeline, el, resultLine, levelRow, row, infoInto, setHook, photoOn, smooth, clamp01, A_COLOR } from '../common';
import { WHAT, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { frame, part, frontView, box, cyl, ownMat, buttons, setSmall, shake, ensureExtraCss } from './base';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const T = WHAT.exp;
type Res = 'stone' | 'clay';
type Method = 'break' | 'shape' | 'fire' | 'keep';
type Made = keyof typeof T.made;

/** 돌 자리·흙 자리·가마(모형 좌표) */
const STONE: [number, number] = [-0.6, 0.22];
const CLAY: [number, number] = [0.15, 0.22];
const KILN: [number, number] = [0.82, -0.12];
const FIRE_AT: [number, number] = [0.52, 0.32];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, WHAT.title, 1.5);
  const { g, sg } = f;
  const M = c.M;

  // ── 정적: 가공 마당 판, 가마, 사진 기둥 ──
  sg.add(box(M.woodLight, [2.3, 0.02, 0.86], [0, 0.01, 0.2]));
  sg.add(box(M.woodDark, [2.34, 0.025, 0.03], [0, 0.012, 0.64]), box(M.woodDark, [2.34, 0.025, 0.03], [0, 0.012, -0.24]));
  // 가마: 둥근 지붕 + 아궁이(검은 구멍) + 굴뚝
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.terra);
  dome.position.set(KILN[0], 0.02, KILN[1]);
  dome.scale.set(1, 1.15, 1);
  sg.add(dome, cyl(M.terra, 0.27, 0.04, [KILN[0], 0.02, KILN[1]], 'y', 20));
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16, 0, Math.PI), M.black);
  mouth.position.set(KILN[0], 0.03, KILN[1] + 0.262);
  sg.add(mouth, cyl(M.terra, 0.04, 0.16, [KILN[0] + 0.1, 0.33, KILN[1] - 0.06], 'y', 10));
  // 사진 기둥(받침 뒤 바닥에서)
  for (const xx of [-0.62, 0.62]) sg.add(box(M.frame, [0.05, f.top + 0.5, 0.05], [xx, (0.5 - f.top) / 2, -1.08]));
  {
    const [x, z] = s.pos;
    c.kit.collider.addBox(x, z - f.fz * 1.08, 0.75, 0.08);
  }

  // ── 움직이는 것 ──
  // 돌 두 쪽 + 망치 돌: 한 InstancedMesh(그리기 호출 1)
  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  {
    const p = rockGeo.attributes.position as THREE.BufferAttribute;
    const r = (k: number): number => Math.sin(k * 12.9898) * 43758.5453 - Math.floor(Math.sin(k * 12.9898) * 43758.5453);
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      const k = 0.86 + 0.22 * r(Math.round((v.x * 7 + v.y * 13 + v.z * 17) * 100));
      p.setXYZ(i, v.x * k, v.y * k, v.z * k);
    }
    rockGeo.computeVertexNormals();
  }
  const rocks = new THREE.InstancedMesh(rockGeo, M.stone, 3);
  rocks.name = 'mn:what:rocks';
  g.add(rocks);
  const tmp = new THREE.Object3D();
  const setRock = (i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, rz = 0): void => {
    tmp.position.set(x, y, z);
    tmp.rotation.set(rx, 0, rz);
    tmp.scale.set(sx, sy, sz);
    tmp.updateMatrix();
    rocks.setMatrixAt(i, tmp.matrix);
  };
  // 떼어 낸 날: 납작한 잎꼴(뾰족한 날)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.1);
  bladeShape.quadraticCurveTo(0.06, -0.02, 0.012, 0.11);
  bladeShape.lineTo(-0.012, 0.11);
  bladeShape.quadraticCurveTo(-0.06, -0.02, 0, -0.1);
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.012, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 6 });
  bladeGeo.rotateX(-Math.PI / 2);
  bladeGeo.rotateY(0.5);
  const blade = new THREE.Mesh(bladeGeo, c.P.get('mn:what:flint', () => new THREE.MeshStandardMaterial({ color: 0x6f6a66, roughness: 0.45, metalness: 0.1 })));
  blade.visible = false;
  g.add(blade);
  // 흙 덩이
  const lump = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 12), M.clay);
  g.add(lump);
  // 그릇(빚은 흙 → 구운 그릇, 색이 바뀐다)
  const prof = [
    [0, 0],
    [0.07, 0],
    [0.1, 0.04],
    [0.11, 0.09],
    [0.085, 0.15],
    [0.07, 0.17],
    [0.08, 0.19],
    [0.072, 0.195],
    [0.06, 0.175],
    [0.075, 0.15],
    [0.098, 0.09],
    [0.088, 0.04],
    [0.06, 0.012],
    [0, 0.012]
  ].map(([a, b]) => new THREE.Vector2(a!, b!));
  const potMat = ownMat(c, 0x9a7452, { rough: 0.85 });
  const pot = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), potMat);
  pot.visible = false;
  g.add(pot);
  const CLAY_C = new THREE.Color(0x9a7452);
  const POT_C = new THREE.Color(0xb5653a);
  // 부스러진 흙(작은 조각 여럿 → 한 메시)
  const crumbs = (() => {
    const list: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + 0.3;
      const rr = 0.06 + (k % 3) * 0.035;
      const b = new THREE.DodecahedronGeometry(0.018 + (k % 2) * 0.01, 0);
      b.translate(Math.cos(a) * rr, 0.015, Math.sin(a) * rr);
      list.push(b);
    }
    return new THREE.Mesh(mergeGeometries(list, false)!, M.clay);
  })();
  crumbs.position.set(CLAY[0], 0, CLAY[1]);
  crumbs.visible = false;
  g.add(crumbs);
  // 가마 불(아궁이 앞 불꽃 둘)
  const fire = (() => {
    const a = new THREE.ConeGeometry(0.05, 0.16, 8);
    a.translate(-0.03, 0.08, 0);
    const b = new THREE.ConeGeometry(0.04, 0.12, 8);
    b.translate(0.035, 0.06, 0.01);
    return new THREE.Mesh(mergeGeometries([a, b], false)!, M.fire);
  })();
  fire.position.set(KILN[0], 0.02, KILN[1] + 0.3);
  fire.visible = false;
  g.add(fire);
  // 고른 자원 자리 고리
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.01, 6, 40), M.glowA);
  ring.rotation.x = Math.PI / 2;
  ring.visible = false;
  g.add(ring);

  // ── 사진 액자 둘(받침 뒤) ──
  const photos: [string, number][] = [
    ['meaning-paleo-tools', -0.62],
    ['meaning-neolithic-pot', 0.62]
  ];
  for (const [id, xx] of photos) {
    const ph = photoOn(c, id, 0.62);
    if (!ph) continue;
    ph.position.set(xx, 0.82, -1.04);
    g.add(ph);
  }

  // ── 이름표 ──
  const L = WHAT.labels;
  part(f, L.stone, [STONE[0] - 0.08, 0.34, STONE[1]]);
  part(f, L.blade, [STONE[0] - 0.02, 0.06, STONE[1] + 0.47], 0.9);
  part(f, L.clay, [CLAY[0], 0.3, CLAY[1]]);
  part(f, L.pot, [FIRE_AT[0], 0.06, FIRE_AT[1] + 0.27], 0.9);
  part(f, L.kiln, [KILN[0], 0.5, KILN[1]]);
  part(f, L.yard, [-0.12, 0.075, 0.56], 0.9);
  f.done();

  const marker = new Marker(0.09);
  const tl = new Timeline();

  // ── 상태 ──
  let easy = true;
  let res: Res | null = null;
  let method: Method | null = null;
  /** 지금 마당에 놓인 결과(답을 기다리는 것) */
  let cur: Made | null = null;
  let ask = false;
  const done = { blade: false, pot: false };
  let demo = false;
  /** 돌 쪽·흙 쪽 모습과 바뀐 뒤 시간 */
  let stoneMode: 'intact' | 'break' | 'wobble' = 'intact';
  let clayMode: 'lump' | 'crumb' | 'raw' | 'pot' | 'wobble' = 'lump';
  let ts = 9;
  let tc = 9;
  let ui: {
    res: ReturnType<typeof resultLine>;
    made: HTMLElement;
    resB: Map<string, HTMLButtonElement>;
    methB: Map<string, HTMLButtonElement>;
    askRow: HTMLElement;
  } | null = null;

  const paintUi = (): void => {
    if (!ui) return;
    for (const [id, b] of ui.resB) b.classList.toggle('sel', id === res);
    for (const [id, b] of ui.methB) {
      b.classList.toggle('sel', id === method);
      setSmall(b, easy ? T.methodHint[id as Method] : '');
    }
    ui.made.textContent = cur ? T.made[cur] : '';
    ui.askRow.style.display = ask ? '' : 'none';
  };
  const placeRing = (): void => {
    ring.visible = !!res;
    const p = res === 'stone' ? STONE : CLAY;
    ring.position.set(p[0], 0.024, p[1]);
  };
  const resetAll = (): void => {
    tl.cancel();
    demo = false;
    res = null;
    method = null;
    cur = null;
    ask = false;
    done.blade = done.pot = false;
    stoneMode = 'intact';
    clayMode = 'lump';
    ts = tc = 9;
    marker.hide();
    placeRing();
    ui?.res.set('info', T.start);
    paintUi();
  };
  const pick = (r: string): void => {
    if (r !== 'stone' && r !== 'clay') return;
    res = r;
    method = null;
    cur = null;
    ask = false;
    marker.hide();
    placeRing();
    ui?.res.set('info', T.start);
    paintUi();
  };
  const doMethod = (m: string): void => {
    if (!(m in T.methods)) return;
    if (!res) {
      ui?.res.set('info', T.start);
      shake(ui?.resB.get('stone'));
      shake(ui?.resB.get('clay'));
      return;
    }
    method = m as Method;
    marker.hide();
    ask = false;
    cur = null;
    if (res === 'stone') {
      // 돌을 다시 고르면 돌 쪽은 처음 모습부터
      ts = 0;
      if (method === 'break') {
        stoneMode = 'break';
        cur = 'blade';
        ask = true;
      } else if (method === 'keep') {
        stoneMode = 'intact';
        cur = 'stone';
        ask = true;
      } else {
        // 돌은 빚을 수 없어요(빚기만 하기·빚어 굽기 모두)
        stoneMode = 'wobble';
        cur = 'none';
        marker.at(g, [STONE[0], 0.14, STONE[1] + 0.02]);
        ui?.res.set('bad', T.badStoneShape);
      }
      if (done.blade && stoneMode !== 'break') done.blade = false;
    } else {
      tc = 0;
      if (method === 'fire') {
        clayMode = 'pot';
        cur = 'pot';
        ask = true;
      } else if (method === 'keep') {
        clayMode = 'lump';
        cur = 'clay';
        ask = true;
      } else if (method === 'shape') {
        clayMode = 'raw';
        cur = 'raw';
        marker.at(g, [KILN[0], 0.2, KILN[1] + 0.3]);
        ui?.res.set('bad', T.badShape);
      } else {
        clayMode = 'crumb';
        cur = 'crumb';
        marker.at(g, [CLAY[0], 0.06, CLAY[1]]);
        ui?.res.set('bad', T.badClayBreak);
      }
      if (done.pot && clayMode !== 'pot') done.pot = false;
    }
    if (ask) ui?.res.set('info', `${T.made[cur!]} · ${T.askLabel}`);
    paintUi();
  };
  const answer = (yes: unknown): void => {
    const y = yes === true || yes === 1 || yes === 'yes' || yes === 'true';
    if (!ui) return;
    if (!ask || !cur) {
      ui.res.set('info', T.start);
      return;
    }
    if (cur === 'blade' || cur === 'pot') {
      if (!y) {
        ui.res.set('bad', T.badMadeNo);
        marker.at(g, cur === 'blade' ? [STONE[0], 0.08, STONE[1] + 0.3] : [FIRE_AT[0], 0.26, FIRE_AT[1]]);
        return;
      }
      done[cur] = true;
      ask = false;
      const good = cur === 'blade' ? T.goodBlade : T.goodPot;
      if (done.blade && done.pot) ui.res.set('ok', `${T.success} ${good}`);
      else ui.res.set('ok', `${good} ${T.need}`);
    } else {
      // 그대로 둔 자원
      if (y) {
        ui.res.set('bad', cur === 'stone' ? T.badKeep : T.badKeep.slice(T.badKeep.indexOf('. ') + 2));
        marker.at(g, cur === 'stone' ? [STONE[0], 0.14, STONE[1] + 0.02] : [CLAY[0], 0.12, CLAY[1]]);
        return;
      }
      ask = false;
      ui.res.set('ok', `${T.goodNo} ${T.need}`);
    }
    paintUi();
  };
  const startDemo = (): void => {
    resetAll();
    demo = true;
    const d = T.demo;
    ui?.res.set('info', d[0]!);
    tl.add(0.6, () => pick('stone'));
    tl.add(0.6, () => {
      doMethod('break');
      ui?.res.set('info', d[0]!);
    });
    tl.add(1.6, () => {
      answer(true);
      ui?.res.set('info', d[1]!);
    });
    tl.add(1.8, () => {
      pick('clay');
      ui?.res.set('info', d[2]!);
    });
    tl.add(0.6, () => {
      doMethod('fire');
      ui?.res.set('info', d[2]!);
    });
    tl.add(2.8, () => {
      answer(true);
      ui?.res.set('info', d[3]!);
    });
    tl.add(1.6, () => {
      demo = false;
      ui?.res.set('ok', T.success);
    });
  };

  const view = frontView(f, 2.8, 1.7, 0.25, 0.42, 0.42);
  const exp = new Exp({
    title: WHAT.title,
    line: WHAT.line,
    desc: WHAT.desc,
    view,
    orbit: [1.0, 4.2],
    build: (_x: ExperienceCtx, p) => {
      ensureExtraCss();
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paintUi();
      });
      p.body.appendChild(el('p', 'mn-sec', T.resLabel));
      const resB = buttons(p.body, 'mn-cards mn-two', (['stone', 'clay'] as const).map((id) => ({ id, label: T.resources[id] })), pick);
      p.body.appendChild(el('p', 'mn-sec', T.methodLabel));
      const methB = buttons(
        p.body,
        'mn-bins',
        (['break', 'shape', 'fire', 'keep'] as const).map((id) => ({ id, label: T.methods[id], small: T.methodHint[id] })),
        doMethod
      );
      const made = el('p', 'mn-count');
      p.body.appendChild(made);
      const askRow = el('div');
      askRow.appendChild(el('p', 'mn-sec', T.askLabel));
      row(askRow, [
        [T.yes, () => answer(true), true],
        [T.no, () => answer(false)]
      ]);
      p.body.appendChild(askRow);
      const r = resultLine(p.body);
      ui = { res: r, made, resB, methB, askRow };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetAll]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      resetAll();
      setHook('__mnA', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[WHAT.id], A_COLOR),
    exit: () => {
      resetAll();
      ui = null;
      setHook('__mnA', null);
    }
  });
  const hook = {
    pick,
    method: doMethod,
    answer,
    demo: startDemo,
    reset: resetAll,
    state: () => ({ station: WHAT.id, kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '', res, method, cur, ask, done: { ...done }, demo, easy, stoneMode, clayMode })
  };
  c.kit.station({ id: s.id, title: WHAT.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.5, experience: exp, desc: WHAT.desc, verb: STATIONS[WHAT.id].verb });

  // ── 모습 ──
  const pose = (dt: number, t: number): void => {
    ts += dt;
    tc += dt;
    // 돌 쪽
    const [sx, sz] = STONE;
    let split = 0;
    let wob = 0;
    if (stoneMode === 'break') split = smooth(0.5, 0.95, ts);
    if (stoneMode === 'wobble') wob = ts < 0.9 ? Math.sin(ts * 28) * 0.18 * (1 - ts / 0.9) : 0;
    setRock(0, sx - 0.065 - split * 0.09, 0.085 - split * 0.02, sz, 0.085, 0.09, 0.11, 0, wob + split * 0.35);
    setRock(1, sx + 0.065 + split * 0.08, 0.08 - split * 0.02, sz - split * 0.03, 0.08, 0.085, 0.1, 0, wob - split * 0.3);
    // 망치 돌: 쉴 때는 마당 위, 깨뜨릴 때 들렸다 내려친다
    let hx = sx + 0.3;
    let hy = 0.045;
    let hz = sz - 0.12;
    if (stoneMode === 'break' && ts < 1.3) {
      // 들어 올려 돌 위로(0~0.35) → 내려치기(0.35~0.5) → 제자리로(0.75~1.3)
      const go = smooth(0, 0.35, ts) * (1 - smooth(0.75, 1.3, ts));
      const lift = smooth(0, 0.3, ts) * (1 - smooth(0.35, 0.5, ts));
      hx = sx + 0.3 - go * 0.28;
      hz = sz - 0.12 + go * 0.12;
      hy = 0.045 + go * 0.15 + lift * 0.2;
    }
    setRock(2, hx, hy, hz, 0.05, 0.04, 0.045, 0.4, 0.2);
    rocks.instanceMatrix.needsUpdate = true;
    blade.visible = stoneMode === 'break' && ts > 0.5;
    if (blade.visible) {
      const k = smooth(0.5, 0.95, ts);
      blade.scale.setScalar(0.4 + 0.6 * k);
      blade.position.set(sx - 0.02, 0.025, sz + 0.06 + k * 0.24);
    }
    // 흙 쪽
    const [cx, cz] = CLAY;
    lump.visible = clayMode === 'lump' || clayMode === 'crumb' || clayMode === 'wobble' || ((clayMode === 'raw' || clayMode === 'pot') && tc < 0.4);
    if (lump.visible) {
      let kx = 1;
      let ky = 0.75;
      if (clayMode === 'crumb') {
        const k = smooth(0, 0.5, tc);
        kx = 1 + k * 0.35;
        ky = 0.75 - k * 0.45;
      }
      if (clayMode === 'raw' || clayMode === 'pot') {
        const k = 1 - smooth(0, 0.4, tc);
        kx *= k;
        ky *= k;
      }
      lump.scale.set(kx, ky, kx);
      lump.position.set(cx, 0.1 * ky, cz);
    }
    crumbs.visible = clayMode === 'crumb' && tc > 0.15;
    if (crumbs.visible) crumbs.scale.setScalar(smooth(0.15, 0.6, tc));
    pot.visible = (clayMode === 'raw' || clayMode === 'pot') && tc > 0.25;
    let heat = 0;
    if (pot.visible) {
      const grow = smooth(0.25, 0.8, tc);
      pot.scale.set(grow, grow, grow);
      let px = cx;
      let pz = cz;
      if (clayMode === 'pot') {
        const k = smooth(0.9, 1.5, tc);
        px = cx + (FIRE_AT[0] - cx) * k;
        pz = cz + (FIRE_AT[1] - cz) * k;
        heat = smooth(1.4, 2.4, tc);
      }
      pot.position.set(px, 0.022 + Math.sin(clamp01((tc - 0.9) / 0.6) * Math.PI) * 0.06, pz);
      potMat.color.copy(CLAY_C).lerp(POT_C, heat);
    }
    // 가마 불: 굽는 동안 크게, 다 구우면 작게 남는다
    const fireOn = clayMode === 'pot' && tc > 1.2;
    fire.visible = fireOn;
    if (fireOn) {
      const big = 1 - smooth(2.6, 3.4, tc) * 0.55;
      const fl = 1 + 0.12 * Math.sin(t * 17) + 0.08 * Math.sin(t * 29);
      fire.scale.set(big, big * fl, big);
    }
  };
  pose(0, 0);

  return {
    update(dt, t) {
      tl.update(dt);
      marker.update(t);
      pose(dt, t);
      if (ring.visible) ring.scale.setScalar(1 + 0.04 * Math.sin(t * 4));
      void demo;
    },
    dispose() {
      setHook('__mnA', null);
    }
  };
}
