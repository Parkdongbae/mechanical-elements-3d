// telegraph-morse-relay 「중계기, 약해진 신호를 다시 키워요」 — 전신 기둥 일곱 개(여섯 구간), 구간마다 세기 계기,
// 기둥 사이 자리에 중계기(전자석·스위치 판·새 전지가 보이는 상자)를 최대 두 개 놓고 「신호 보내기」. 체험용 숫자 100·20·30(sim.ts).

import * as THREE from 'three';
import type { Ctx } from '../common';
import { Exp, addStation, boxPlinth, light, pickOn, wire, rod, tagSheet, B_COLOR, CURRENT, TG_COLOR } from '../common';
import { B, fill } from '../data';
import { runRelay, RELAY_SPANS, RELAY_MIN, RELAY_START } from './sim';
import { KeyModel, RecorderModel, batteryJar, pulseBall, mergeKey, mergeRecorder } from './models';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { noteEl, note3d } from '../../../../shared/note';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { ensureCss, el, resultLine } from './ui';
import { emissive } from '../../../../../musk/kit/mats';

const T = B.relay;
/** 새 전지 쪽 나가는 선(구리빛) */
const CURRENT_MAT = (c: Ctx): THREE.Material => c.M.copper;

/** 중계기 상자(유리 뚜껑 속 전자석·스위치 판·새 전지) — 바닥 가운데 원점, 크기 약 0.2 m */
export function relayBox(c: Ctx): { group: THREE.Group; magnet: THREE.Group; sw: THREE.Mesh; cell: THREE.Group } {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.16), c.M.woodDark);
  base.position.y = 0.01;
  g.add(base);
  const magnet = new THREE.Group();
  for (const sx of [-1, 1]) {
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.05, 12), c.M.coil);
    coil.position.set(sx * 0.02, 0.045, 0);
    magnet.add(coil);
  }
  magnet.position.set(-0.05, 0, 0.02);
  const sw = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.008, 0.02), c.M.brass);
  sw.position.set(0.0, 0.085, 0.02);
  const cell = batteryJar(c, 0.9);
  cell.position.set(0.07, 0.02, -0.03);
  g.add(magnet, sw, cell);
  return { group: g, magnet, sw, cell };
}

export function buildMorseRelay(c: Ctx, pos: [number, number]): { update(dt: number): void } {
  const [px, pz] = pos;
  const H = 0.78;
  const HW = 1.5;
  boxPlinth(c, px, pz, HW, 0.5, H, true, c.M.glowB);
  const root = new THREE.Group();
  root.position.set(px, H, pz);
  c.kit.root.add(root);
  // 앞 = 남쪽(통로 쪽 +z). 보내는 쪽 = 서쪽(왼쪽), 받는 쪽 = 동쪽
  const x0 = -1.25;
  const x1 = 1.25;
  const span = (x1 - x0) / RELAY_SPANS;
  const poleX = (i: number): number => x0 + i * span;
  const wy = 0.42;
  const statics = new THREE.Group();
  for (let i = 0; i <= RELAY_SPANS; i++) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, wy, 8), c.M.woodDark);
    p.position.set(poleX(i), wy / 2, -0.12);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.012), c.M.woodDark);
    arm.position.set(poleX(i), wy - 0.02, -0.12);
    statics.add(p, arm);
  }
  for (let i = 0; i < RELAY_SPANS; i++) statics.add(wire([poleX(i), wy - 0.01, -0.12], [poleX(i + 1), wy - 0.01, -0.12], 0.004, c.M.ink, 0.02, 8));
  // 돌아오는 길(아래 선): 보내는 쪽 전지와 받는 쪽 기록기를 잇는 닫힌 고리가 되게 — 단순하게 그린 모형
  const ry = wy - 0.12;
  for (let i = 0; i < RELAY_SPANS; i++) statics.add(wire([poleX(i), ry, -0.12], [poleX(i + 1), ry, -0.12], 0.003, c.M.ink, 0.015, 8));
  for (let i = 0; i <= RELAY_SPANS; i++) {
    const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.01, 0.012), c.M.woodDark);
    arm2.position.set(poleX(i), ry - 0.005, -0.12);
    statics.add(arm2);
  }
  // 양 끝: 위 선·아래 선을 내려 전건(보내는 쪽)과 기록기(받는 쪽)에 잇는다
  statics.add(rod([x0, wy - 0.01, -0.12], [x0 - 0.02, 0.05, 0.12], 0.003, c.M.ink), rod([x0, ry, -0.12], [x0 - 0.1, 0.05, 0.14], 0.003, c.M.ink));
  statics.add(rod([x1, wy - 0.01, -0.12], [x1 - 0.06, 0.08, 0.14], 0.003, c.M.ink), rod([x1, ry, -0.12], [x1 + 0.04, 0.05, 0.16], 0.003, c.M.ink));
  // 계기판(막대 뒤 판과 받침 기둥 둘) — 막대가 공중에 떠 보이지 않게
  const board = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.1, 0.4, 0.012), c.M.frame);
  board.position.set(0, wy + 0.24, -0.15);
  statics.add(board);
  for (const bx of [x0 - 0.02, x1 + 0.02]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.02, wy + 0.06, 0.02), c.M.frame);
    post.position.set(bx, (wy + 0.06) / 2, -0.15);
    statics.add(post);
  }
  root.add(statics);
  root.updateMatrixWorld(true);
  c.statics.attach(statics);
  // 보내는 쪽 전건·받는 쪽 기록기(작게)
  const key = new KeyModel(c, 1.3);
  key.group.position.set(x0 - 0.05, 0, 0.18);
  root.add(key.group);
  const rec = new RecorderModel(c, 0.9);
  rec.group.position.set(x1 - 0.05, 0, 0.16);
  root.add(rec.group);
  // 구간 계기(세로 막대) — 구간마다 하나, 위에 떠 있음. 인스턴스 하나로
  const barGeo = new THREE.BoxGeometry(0.05, 1, 0.02);
  barGeo.translate(0, 0.5, 0);
  const barMat = emissive(CURRENT, c.bright ? 1.6 : 2.6);
  const bars = new THREE.InstancedMesh(barGeo, barMat, RELAY_SPANS);
  bars.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(RELAY_SPANS * 3), 3);
  root.add(bars);
  const frameGeo = new THREE.BoxGeometry(0.07, 0.32, 0.01);
  for (let i = 0; i < RELAY_SPANS; i++) {
    const f = new THREE.Mesh(frameGeo, c.M.frame);
    f.position.set((poleX(i) + poleX(i + 1)) / 2, wy + 0.24, -0.138);
    root.add(f);
    root.updateMatrixWorld(true);
    c.statics.attach(f);
  }
  // 30 기준선
  const minLine = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.004, 0.004), emissive(0xff6a4a, 2));
  minLine.position.set(0, wy + 0.08 + (RELAY_MIN / RELAY_START) * 0.3, -0.125);
  root.add(minLine);
  // 중계기 놓는 자리(기둥 1~5): 고리 + 놓은 상자
  const slots: THREE.Mesh[] = [];
  const boxes: ReturnType<typeof relayBox>[] = [];
  const ringMat = emissive(TG_COLOR, c.bright ? 1.4 : 2.4);
  const ringGeos: THREE.BufferGeometry[] = [];
  for (let i = 1; i < RELAY_SPANS; i++) {
    const rg = new THREE.TorusGeometry(0.1, 0.012, 6, 28);
    rg.rotateX(Math.PI / 2);
    rg.translate(poleX(i), 0.01, 0.12);
    ringGeos.push(rg);
    const b = relayBox(c);
    b.group.position.set(poleX(i), 0, 0.12);
    // 들어오는 선(서쪽 구간 → 중계기 전자석)과 나가는 선(새 전지·스위치 판 → 동쪽 구간)
    b.group.add(rod([-0.03, wy - 0.012, -0.24], [-0.05, 0.075, 0.02], 0.0028, c.M.ink), rod([0.07, 0.12, -0.03], [0.03, wy - 0.012, -0.24], 0.0028, CURRENT_MAT(c)));
    b.group.visible = false;
    root.add(b.group);
    mergeStatic(b.group, [b.sw]);
    boxes.push(b);
  }
  const numTags = tagSheet(
    Array.from({ length: RELAY_SPANS - 1 }, (_, k) => ({ text: `${k + 1}`, pos: [px + poleX(k + 1), H + 0.05, pz + 0.25] as [number, number, number], color: B_COLOR })),
    0.05
  );
  numTags.name = 'telegraph:relayNums';
  c.kit.root.add(numTags);
  const rings = new THREE.Mesh(mergeGeometries(ringGeos, false)!, ringMat);
  root.add(rings);
  slots.push(rings);
  // 누르기 쉬운 넓은 판(맞히기용, 그리지 않음)
  const hitPad = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.2, 0.3), new THREE.MeshBasicMaterial({ visible: false }));
  hitPad.position.set(0, 0.1, 0.12);
  root.add(hitPad);
  slots.push(hitPad);
  /** 맞힌 점 → 가장 가까운 기둥 번호 */
  const nodeAt = (p: THREE.Vector3): number => {
    const l = root.worldToLocal(p.clone());
    const k = Math.round((l.x - x0) / span);
    return k >= 1 && k < RELAY_SPANS ? k : -1;
  };
  const ball = pulseBall(0.03, c.bright);
  root.add(ball);
  const nt = note3d(T.exp.model, c.bright, 0.05);
  nt.position.set(0, 0.06, 0.42);
  nt.rotation.x = -0.6;
  root.add(nt);
  // 분해 보기는 맨 앞 자리(기둥 3)의 중계기로 보인다
  const showBox = relayBox(c);
  showBox.group.position.set(-HW + 0.28, 0, 0.36);
  showBox.group.scale.setScalar(1.3);
  root.add(showBox.group);
  root.updateMatrixWorld(true);
  const sg = showBox.group;
  mergeStatic(showBox.magnet);
  mergeStatic(showBox.cell);
  const ex = new Explode(
    [
      { obj: showBox.magnet, dir: [-1, 0.6, 0], dist: 0.08, label: T.labels.magnet },
      { obj: showBox.sw, dir: [0, 1, 0], dist: 0.08, label: T.labels.switch },
      { obj: showBox.cell, dir: [1, 0.6, 0], dist: 0.08, label: T.labels.cell, labelOffset: [0, 0.13, 0] }
    ],
    { bright: c.bright, color: B_COLOR, labelH: 0.03 }
  );
  sg.add(ex.labels);
  mergeKey(key);
  mergeRecorder(rec, false);
  light(c, [px, 5.6, pz + 2.6], [px, H + 0.3, pz], { intensity: 140, angle: 0.4, lens: 'warm', cone: 0.06 });

  // ── 상태 ──
  const placed = new Set<number>();
  let easy = true;
  let shown = true; // 계기가 보이는가
  let anim = -1; // 신호가 지나는 중이면 0~RELAY_SPANS
  let result: ReturnType<typeof runRelay> | null = null;
  let res: ReturnType<typeof resultLine> | null = null;
  let leftEl: HTMLElement | null = null;
  let stopPick: (() => void) | null = null;
  let demo = false;
  const color = new THREE.Color();
  const m4 = new THREE.Matrix4();
  const setBars = (vals: (number | null)[]): void => {
    for (let i = 0; i < RELAY_SPANS; i++) {
      const v = vals[i];
      const h = v === null || v === undefined || !shown ? 0.0001 : Math.max(0.004, (v / RELAY_START) * 0.3);
      m4.makeScale(1, h, 1).setPosition((poleX(i) + poleX(i + 1)) / 2, wy + 0.08, -0.12);
      bars.setMatrixAt(i, m4);
      color.set(v !== null && v !== undefined && v < RELAY_MIN ? 0xff5a3a : CURRENT);
      bars.setColorAt(i, color);
    }
    bars.instanceMatrix.needsUpdate = true;
    if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
  };
  setBars(new Array(RELAY_SPANS).fill(null));
  const refresh = (): void => {
    boxes.forEach((b, i) => (b.group.visible = placed.has(i + 1)));
    if (leftEl) leftEl.textContent = fill(T.exp.left, { n: 2 - placed.size });
  };
  const toggle = (node: number): void => {
    if (anim >= 0) return;
    if (placed.has(node)) placed.delete(node);
    else if (placed.size < 2) placed.add(node);
    result = null;
    if (!easy) shown = false;
    setBars(new Array(RELAY_SPANS).fill(null));
    res?.set('', '');
    refresh();
  };
  const send = (): void => {
    if (anim >= 0) return;
    result = runRelay([...placed]);
    anim = 0;
    shown = true;
    key.set(true);
    res?.set('', '');
  };
  const finish = (): void => {
    if (!result) return;
    key.set(false);
    const R = T.exp;
    if (result.result === 'ok') res?.set('ok', placed.size === 1 ? `${R.success} · ${R.star}` : R.success);
    else if (result.result === 'none') res?.set('bad', R.failNone);
    else if (result.result === 'front') res?.set('bad', R.failFront);
    else res?.set('bad', R.failBack);
    if (demo) {
      demo = false;
      res?.set('info', R.demo);
    }
  };
  let recOn = 0;
  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: [...T.desc, T.whyMove, T.lineNote],
    note: T.also,
    view: { pos: [px - 0.2, 2.3, pz + 2.7], target: [px, H + 0.3, pz] },
    orbit: [1.4, 5.5],
    build: (_x, p) => {
      ensureCss();
      const R = T.exp;
      p.text(R.how);
      p.choices([B.ui.easy, B.ui.normal], (i) => {
        easy = i === 0;
        shown = easy;
        setBars(result ? result.ends : new Array(RELAY_SPANS).fill(easy ? RELAY_START : null).map((v, k) => (easy ? RELAY_START - 20 * (k + 1) : v)));
      });
      const row = el('div', 'tg-row');
      for (let n = 1; n < RELAY_SPANS; n++) {
        const b = el('button', 'mk-btn', `${n}`);
        b.type = 'button';
        b.addEventListener('click', () => toggle(n));
        row.appendChild(b);
      }
      p.body.appendChild(row);
      leftEl = el('p', '', '');
      p.body.appendChild(leftEl);
      const row2 = el('div', 'tg-row');
      const sb = el('button', 'mk-btn mk-btn-primary', R.send);
      sb.type = 'button';
      sb.addEventListener('click', send);
      const cb = el('button', 'mk-btn', R.clear);
      cb.type = 'button';
      cb.addEventListener('click', () => {
        placed.clear();
        refresh();
        res?.set('', '');
      });
      const db = el('button', 'mk-btn', B.ui.demo);
      db.type = 'button';
      db.addEventListener('click', () => {
        placed.clear();
        placed.add(3);
        refresh();
        demo = true;
        send();
      });
      row2.append(sb, cb, db);
      p.body.appendChild(row2);
      res = resultLine(p.body);
      p.body.appendChild(noteEl('exp'));
      explodeSlider(p, ex);
      refresh();
      // 처음: 쉬움이면 중계기 없을 때의 줄어드는 세기를 보여 줌
      setBars(new Array(RELAY_SPANS).fill(0).map((_, k) => RELAY_START - 20 * (k + 1)));
      stopPick = pickOn(c, slots, (hit) => {
        const n = nodeAt(hit.point);
        if (n > 0) toggle(n);
      });
    },
    exit: () => {
      stopPick?.();
      stopPick = null;
      res = null;
      leftEl = null;
      ex.set(0, true);
    }
  });
  addStation(c, { id: T.id, title: T.title, pos: [px, pz + 0.85], exp, reach: 2.7, bubbleY: 2.0 });

  return {
    update(dt: number): void {
      key.update(dt);
      ex.update(dt);
      rec.update(dt);
      if (anim >= 0 && result) {
        anim += dt * 1.6;
        const k = Math.min(RELAY_SPANS - 0.001, anim);
        const si = Math.floor(k);
        const f = k - si;
        const s0 = result.starts[si] ?? 0;
        const alive = s0 > 0;
        ball.visible = alive;
        const x = poleX(si) + f * span;
        ball.position.set(x, wy - 0.01 - Math.sin(f * Math.PI) * 0.02, -0.12);
        const strength = s0 - 20 * f;
        ball.scale.setScalar(0.4 + Math.max(0, strength) / RELAY_START);
        // 지나간 구간만 막대
        setBars(result.ends.map((v, i) => (i < si || (i === si && f > 0.95) ? v : null)));
        // 중계기 깜박임
        boxes.forEach((b, i) => {
          const node = i + 1;
          b.sw.position.y = 0.085 - (placed.has(node) && si === node && f < 0.3 && (result!.ends[node - 1] ?? 0) >= RELAY_MIN ? 0.012 : 0);
        });
        if (anim >= RELAY_SPANS) {
          anim = -1;
          ball.visible = false;
          setBars(result.ends);
          if (result.result === 'ok') recOn = 0.5;
          finish();
        }
      }
      if (recOn > 0) {
        recOn -= dt;
        rec.setCurrent(recOn > 0);
      }
      for (const s of slots) s.visible = anim < 0;
    }
  };
}
