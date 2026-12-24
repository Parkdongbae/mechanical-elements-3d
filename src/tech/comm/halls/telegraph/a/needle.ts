// telegraph-needle 바늘이 글자를 가리켜요(바늘 전신) — 다섯 바늘이 걸린 판, 보내는 쪽 손잡이 둘, 열 칸.
// 바늘 둘이 서로를 향해 기울면(왼쪽 바늘은 오른쪽, 오른쪽 바늘은 왼쪽) 두 바늘이 가리키는 선이 만나는 칸이 밝아진다. 한 바늘만, 또는 반대로 기울이면 칸이 정해지지 않는다.
// 칸에는 글자를 쓰지 않는다(글자표는 자료마다 달라 data.ts 가 쓰지 않는다). 전류가 흐르는 쪽으로 바늘이 기운다는 단순한 모형 — 꼬리표 「단순하게 그린 모형이에요」.

import * as THREE from 'three';
import { type Ctx, type TagBag, deskPlinth, light, wire, ease, A_COLOR, OIL } from '../common';
import { A, UI } from '../data';
import { TX } from './text';
import { Exp2, statusBox, btnRow, hint, addPhotos, addNote } from './ui';
import type { Part } from './volta';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { note3d, noteEl } from '../../../../shared/note';
import { COMM_PHOTOS } from '../../../photos';
import { photoFrame, photosFor } from '../../../../shared/photo';
import { mergeStatic } from '../../../../../musk/kit/merge';

const T = A.needle;
const X = -16.8;
const Z = -6.5;
const DESK = 0.9;
const D = 0.2; // 바늘 사이
const ALPHA = Math.PI / 6; // 기울기 30°
const TOP = DESK + 1.2; // 바늘 축 높이
const BZ = Z - 0.3; // 판의 z
const NL = 0.18; // 바늘 길이

/** 칸 열 개: 바늘 i < j 의 쌍 */
const PAIRS: [number, number][] = [];
for (let r = 1; r <= 4; r++) for (let i = 0; i + r <= 4; i++) PAIRS.push([i, i + r]);

const needleX = (i: number): number => X + (i - 2) * D;
const cellPos = (i: number, j: number): [number, number] => [(needleX(i) + needleX(j)) / 2, TOP - ((j - i) * D) / 2 / Math.tan(ALPHA)];

export function buildNeedle(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const M = c.M;
  const root = new THREE.Group();
  root.name = 'telegraph:needle';
  k.root.add(root);
  deskPlinth(c, X, Z, 1.05, 0.62, DESK, 0, true);

  // ── 판(나무) + 열 칸 ──
  const boardH = 1.34;
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.3, boardH, 0.05), M.woodDark);
  board.position.set(X, DESK + 0.04 + boardH / 2, BZ);
  const face = new THREE.Mesh(new THREE.BoxGeometry(1.2, boardH - 0.1, 0.01), c.P.get('tg:needleFace', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xe8dfc6 : 0x2a2217, roughness: 0.8 })));
  face.position.set(X, DESK + 0.04 + boardH / 2, BZ + 0.028);
  c.statics.add(board, face);
  const cellMat = c.P.get('tg:cell', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xb89a5a : 0xcdb67e, metalness: 0.5, roughness: 0.4 }));
  const cells: THREE.Vector3[] = [];
  PAIRS.forEach(([i, j]) => {
    const [cx, cy] = cellPos(i, j);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.006, 20), cellMat);
    d.rotation.x = Math.PI / 2;
    d.position.set(cx, cy, BZ + 0.036);
    c.statics.add(d);
    cells.push(new THREE.Vector3(cx, cy, BZ + 0.042));
  });
  // 바늘 쌍 번호(1~5) 표시판은 이름표 묶음으로
  // ── 코일·앞판·축(분해 보기) ──
  const coils = new THREE.Group();
  const axles = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 18), M.coil);
    t.position.set(needleX(i), TOP, BZ + 0.036);
    coils.add(t);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.03, 10), M.brass);
    a.rotation.x = Math.PI / 2;
    a.position.set(needleX(i), TOP, BZ + 0.075);
    axles.add(a);
  }
  mergeStatic(coils);
  mergeStatic(axles);
  root.add(coils, axles);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.2, 0.014), M.wood);
  plate.position.set(X, TOP, BZ + 0.05);
  root.add(plate);
  // ── 바늘 다섯(한 번에 그림) ──
  const ng = new THREE.ConeGeometry(0.011, NL, 4);
  ng.rotateX(Math.PI);
  ng.translate(0, -NL / 2, 0);
  const needles = new THREE.InstancedMesh(ng, c.P.get('tg:needleBlack', () => new THREE.MeshStandardMaterial({ color: 0x15130f, metalness: 0.4, roughness: 0.4 })), 5);
  needles.frustumCulled = false;
  root.add(needles);
  const needleMark = new THREE.Group();
  needleMark.position.set(X, TOP - 0.08, BZ + 0.08);
  root.add(needleMark);
  const boardMark = new THREE.Group();
  boardMark.position.set(X, TOP - 0.7, BZ + 0.05);
  root.add(boardMark);

  // ── 보내는 쪽: 상자와 손잡이 둘 ──
  const sx = X;
  const sz = Z + 0.3;
  const sbox = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.1, 0.26), M.wood);
  sbox.position.set(sx, DESK + 0.05, sz);
  c.statics.add(sbox);
  const sender = new THREE.Group();
  root.add(sender);
  const handleG = new THREE.Group();
  const hGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.16, 8);
  hGeo.translate(0, 0.08, 0);
  const knobGeo = new THREE.SphereGeometry(0.02, 10, 8);
  knobGeo.translate(0, 0.17, 0);
  const handles: THREE.Group[] = [];
  for (const dx of [-0.16, 0.16]) {
    const h = new THREE.Group();
    h.add(new THREE.Mesh(hGeo, M.brass), new THREE.Mesh(knobGeo, M.brassDark));
    mergeStatic(h);
    h.position.set(sx + dx, DESK + 0.1, sz);
    handleG.add(h);
    handles.push(h);
  }
  sender.add(handleG);
  // 보내는 쪽에서 판으로 가는 전선(곧게 늘어진 전선)
  c.statics.add(wire([sx, DESK + 0.1, sz - 0.12], [sx, DESK + 0.1, BZ + 0.03], 0.006, M.copper, 0.0, 4));
  const wireMark = new THREE.Group();
  wireMark.position.set(sx + 0.02, DESK + 0.12, Z - 0.02);
  root.add(wireMark);

  // ── 밝아진 칸과 빛줄기 ──
  const litMat = M.current;
  const lit = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.01, 20), litMat);
  lit.rotation.x = Math.PI / 2;
  lit.visible = false;
  root.add(lit);
  const ray = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.008, 1, 0.004), litMat);
    m.visible = false;
    root.add(m);
    return m;
  });
  const targetMat = c.P.get('tg:targetRing', () => new THREE.MeshBasicMaterial({ color: 0xff7a3d, transparent: true, opacity: 0.9, depthWrite: false }));
  const target = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.006, 6, 24), targetMat);
  target.visible = false;
  root.add(target);

  // ── 이름표 ──
  const L = T.labels;
  tags.add(L.needles, [X, TOP + 0.16, BZ + 0.1], { color: A_COLOR });
  tags.add(L.board, [X + 0.5, TOP - 0.62, BZ + 0.1], { color: A_COLOR });
  tags.add(L.handle, [sx, DESK + 0.4, sz + 0.08], { color: A_COLOR });
  tags.add(L.wire, [sx + 0.3, DESK + 0.2, Z - 0.02], { color: A_COLOR });
  const sm = note3d('simple', c.bright, 0.07);
  sm.position.set(X - 0.62, DESK + 0.12, Z + 0.5);
  root.add(sm);
  light(c, [X, 5.6, Z + 1.8], [X, 1.7, Z - 0.3], { intensity: 180, angle: 0.4, lens: 'warm', color: OIL });
  for (const ph of photosFor(COMM_PHOTOS, T.id)) {
    const f = photoFrame('comm', ph, { width: 0.9, bright: c.bright });
    if (f) {
      f.position.set(X + 1.0, 1.8, -13.85);
      k.root.add(f);
    }
  }
  const ex = new Explode(
    [
      { obj: plate, dir: [0, 0, 1], dist: 0.34, label: L.front, labelOffset: [0.4, 0.14, 0] },
      { obj: coils, label: L.coil, labelOffset: [0, -0.1, 0] },
      { obj: axles, dir: [0, 0, 1], dist: 0.12, label: L.axle, labelOffset: [-0.38, 0.1, 0.06] },
      { obj: needleMark, label: L.needles, labelOffset: [0, -0.2, 0] },
      { obj: boardMark, label: L.board, labelOffset: [0, 0, 0.03] },
      { obj: handleG, label: L.handle, labelOffset: [0, 0.3, 0] },
      { obj: wireMark, label: L.wire, labelOffset: [0.12, 0.05, 0] }
    ],
    { bright: c.bright, color: A_COLOR, labelH: 0.05 }
  );
  root.add(ex.labels);

  // ── 상태 ──
  let active = false;
  let mode = 0;
  let pair = -1; // PAIRS 번호
  let hs: [number, number] = [0, 0]; // 손잡이: −1 왼쪽, 0 가운데, +1 오른쪽
  let targetCell = -1;
  let tilt = [0, 0, 0, 0, 0];
  let demo = false;
  let demoT = 0;
  let demoStep = 0;
  let ui: { status: ReturnType<typeof statusBox>; pairSeg: { set(i: number): void }; hSeg: { set(i: number): void }[] } | null = null;
  let hintBtns: HTMLButtonElement[] = [];
  const m4 = new THREE.Matrix4();

  const tiltTarget = (): number[] => {
    const t = [0, 0, 0, 0, 0];
    if (pair >= 0) {
      const [i, j] = PAIRS[pair]!;
      t[i] = hs[0] * ALPHA;
      t[j] = hs[1] * ALPHA;
    }
    return t;
  };
  const litCell = (): number => {
    if (pair < 0 || hs[0] !== 1 || hs[1] !== -1) return -1;
    return pair;
  };

  function report(): void {
    if (!ui) return;
    const lc = litCell();
    const nz = (hs[0] !== 0 ? 1 : 0) + (hs[1] !== 0 ? 1 : 0);
    if (pair < 0) ui.status.set(TX.needleSel, 'info');
    else if (nz === 0) ui.status.set(mode === 0 ? T.exp.easy : T.exp.task, 'info');
    else if (nz === 1) ui.status.set(T.exp.failOne, 'bad');
    else if (lc < 0) ui.status.set(T.exp.failDir, 'bad');
    else if (mode === 0 || lc === targetCell) ui.status.set(T.exp.success, 'ok');
    else ui.status.set(T.exp.task, 'info');
    // 쉬움 안내: 오른쪽 손잡이를 왼쪽으로, 왼쪽 손잡이를 오른쪽으로
    hintBtns.forEach((b) => hint(b, false));
    if (mode === 0 && lc < 0 && hintBtns.length === 6) {
      if (pair !== PAIRS.findIndex(([a, b]) => a === 1 && b === 3)) hint(hintBtns[0], false);
      else if (hs[1] !== -1) hint(hintBtns[3], true);
      else if (hs[0] !== 1) hint(hintBtns[2], true);
    }
  }

  function newTarget(): void {
    targetCell = mode === 0 ? PAIRS.findIndex(([a, b]) => a === 1 && b === 3) : Math.floor(Math.random() * PAIRS.length);
  }

  function setPair(i: number): void {
    pair = i;
    ui?.pairSeg.set(i);
    report();
  }
  function setH(w: 0 | 1, v: number): void {
    hs[w] = v;
    ui?.hSeg[w]?.set(v + 1);
    report();
  }

  const exp = new Exp2({
    title: T.exp.title,
    line: T.line,
    desc: T.desc,
    view: { pos: [X + 0.4, 2.35, Z + 3.3], target: [X + 0.1, 1.65, Z - 0.3] },
    orbit: [1.2, 6],
    build(_x, p) {
      active = true;
      mode = 0;
      pair = -1;
      hs = [0, 0];
      demo = false;
      p.choices(TX.levels, (i) => {
        mode = i;
        pair = -1;
        hs = [0, 0];
        newTarget();
        ui?.pairSeg.set(-1);
        ui?.hSeg.forEach((h) => h.set(1));
        report();
      });
      const status = statusBox(p, TX.needleSel);
      p.text(`${T.exp.pair} — ${TX.needleSel}`, 'mk-exp-note');
      const pairSeg = p.choices(
        PAIRS.map(([a, b]) => `${a + 1}·${b + 1}`),
        (i) => {
          if (demo) return;
          pair = i;
          report();
        },
        -1
      );
      const mk = (w: 0 | 1, cap: string) => {
        p.text(cap, 'mk-exp-note');
        return p.choices(
          [T.exp.left, UI.center, T.exp.right],
          (i) => {
            if (demo) return;
            hs[w] = i - 1;
            report();
          },
          1
        );
      };
      const hl = mk(0, `${T.labels.handle} — ${UI.leftNeedle}`);
      const hr = mk(1, `${T.labels.handle} — ${UI.rightNeedle}`);
      hintBtns = [...hl.el.querySelectorAll('button'), ...hr.el.querySelectorAll('button')] as HTMLButtonElement[];
      // hintBtns: 0 왼·왼쪽으로 1 왼·가운데 2 왼·오른쪽으로 3~5 오른쪽 바늘
      hintBtns = [hl.el.children[0], hl.el.children[1], hl.el.children[2], hr.el.children[0], hr.el.children[1], hr.el.children[2]] as HTMLButtonElement[];
      btnRow(p, [
        {
          label: TX.demo,
          primary: true,
          onClick: () => {
            demo = true;
            demoStep = 0;
            demoT = 0;
            pair = -1;
            hs = [0, 0];
            pairSeg.set(-1);
            hl.set(1);
            hr.set(1);
            status.set(T.exp.demo, 'info');
          }
        },
        { label: TX.again, onClick: () => { demo = false; pair = -1; hs = [0, 0]; pairSeg.set(-1); hl.set(1); hr.set(1); report(); } }
      ]);
      explodeSlider(p, ex);
      addNote(p, 'simple');
      ui = { status, pairSeg, hSeg: [hl, hr] };
      newTarget();
      report();
    },
    tail(_x, p) {
      p.text(T.also, 'mk-exp-note');
      p.text(T.more, 'mk-exp-note');
      addPhotos(p, T.id);
      p.body.appendChild(noteEl('simple'));
    },
    exit() {
      active = false;
      demo = false;
      pair = -1;
      hs = [0, 0];
      targetCell = -1;
      ex.set(0, true);
      ui = null;
      hintBtns = [];
    }
  });

  c.kit.station({ id: T.id, title: T.title, pos: [X, Z], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.0, bubbleY: 2.3, experience: exp });

  const dirV = new THREE.Vector3();
  return {
    update(dt, t) {
      ex.update(dt);
      if (!active) {
        // 쓰지 않을 때는 바늘이 곧게
      }
      if (demo) {
        demoT -= dt;
        if (demoT <= 0) {
          const pi = PAIRS.findIndex(([a, b]) => a === 1 && b === 3);
          if (demoStep === 0) setPair(pi);
          else if (demoStep === 1) setH(1, -1);
          else if (demoStep === 2) setH(0, 1);
          else demo = false;
          demoStep++;
          demoT = 1.3;
        }
      }
      const tt = active ? tiltTarget() : [0, 0, 0, 0, 0];
      for (let i = 0; i < 5; i++) {
        tilt[i] = ease(tilt[i]!, tt[i]!, dt, 7);
        // 바늘은 축에서 아래로 매달려 있다: +기울기 = 바늘 끝이 오른쪽(손잡이를 오른쪽으로 민 쪽)으로 간다
        m4.makeRotationZ(tilt[i]!);
        m4.setPosition(needleX(i), TOP, BZ + 0.062);
        needles.setMatrixAt(i, m4);
      }
      needles.instanceMatrix.needsUpdate = true;
      // 손잡이
      handles.forEach((h, i) => (h.rotation.z = ease(h.rotation.z, active ? -hs[i]! * 0.5 : 0, dt, 9)));
      // 밝아진 칸 + 빛줄기(두 바늘 끝이 만나는 곳)
      const lc = active ? litCell() : -1;
      lit.visible = lc >= 0;
      for (const r of ray) r.visible = lc >= 0;
      if (lc >= 0) {
        const [i, j] = PAIRS[lc]!;
        const cp = cells[lc]!;
        lit.position.set(cp.x, cp.y, BZ + 0.045);
        [i, j].forEach((n, q) => {
          const from = new THREE.Vector3(needleX(n), TOP, BZ + 0.062);
          dirV.copy(cp).sub(from);
          const len = dirV.length();
          const m = ray[q]!;
          m.scale.set(1, len, 1);
          m.position.copy(from).addScaledVector(dirV, 0.5);
          m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirV.normalize());
        });
      }
      target.visible = active && targetCell >= 0 && mode !== undefined && lc !== targetCell;
      if (target.visible) {
        const cp = cells[targetCell]!;
        target.position.set(cp.x, cp.y, BZ + 0.05);
        target.scale.setScalar(1 + 0.12 * Math.sin(t * 5));
      }
    }
  };
}
