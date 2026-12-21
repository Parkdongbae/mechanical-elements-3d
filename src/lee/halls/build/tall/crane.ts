// build-crane 「스스로 키를 키우는 크레인」: 짓고 있는 건물(코어 + 바닥판, 위에 거푸집) 곁에 선 타워 크레인 모형.
// 기둥 마디(마스트)는 인스턴스 한 묶음, 윗부분(팔·운전실·평형추·꼭대기)은 정점 색 한 덩어리.
// 키 키우기 다섯 단계(올림틀 걸기 → 윗부분 들어 올리기 → 새 마디 끼우기 → 내리기 → 건물에 묶기)를 단추로 차례대로 — 순서가 틀리면 빠진 단계를 알려 준다.
// 키를 키우는 동안에는 짐을 내려놓는다(갈고리에 짐 없음). 한 번 키우면 건물이 두 층 더 오르고, 다시 키울 수 있다(세 번까지).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { type Ctx, type TagItem, boxPlinth, light, ACCENT } from '../common';
import { TALL } from '../data';
import { Demo, demoButton, focusFit, head, tail } from '../ui';
import { type Disp, type V3, tallShared } from './util';

const T = TALL.crane;
const U = TALL.ui.crane;

export const CRANE_POS: [number, number] = [10.2, 3.6];
const CX = CRANE_POS[0];
const CZ = CRANE_POS[1];
const PH = 0.25; // 받침 높이
const MX = 0.75; // 마스트 가운데(지역 x)
const SEC = 0.42; // 마디 높이
const MW = 0.22; // 마스트 폭
const N0 = 9; // 처음 마디 수
const BX = -0.7; // 건물 가운데(지역 x)
const BW = 1.3; // 건물 폭
const FLOOR = 0.3; // 층 높이
const F0 = 7; // 처음 층 수
const MAX_CYCLE = 3;

const YELLOW = 0xf2bf2a;
const WHITE = 0xeef1f4;
const GREY = 0x6b737c;
const DARK = 0x2a2f36;

/** 두 점 사이 네모 막대(색 정점) */
function bar(a: V3, b: V3, w: number, color: number): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const g = new THREE.BoxGeometry(w, d.length(), w).toNonIndexed();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  const m = va.clone().addScaledVector(d, 0.5);
  g.translate(m.x, m.y, m.z);
  return paint(g, color);
}
function blk(s: V3, p: V3, color: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(...s).toNonIndexed();
  g.translate(...p);
  return paint(g, color);
}
function paint(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  g.deleteAttribute('uv');
  const c = new THREE.Color(color);
  const n = g.attributes.position!.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = mergeGeometries(list, false)!;
  list.forEach((g) => g.dispose());
  return out;
}

/** 마스트 한 마디(지역: 가운데 x·z 0, 아래 y 0 ~ 위 SEC) */
function mastSection(color: number): THREE.BufferGeometry {
  const h = MW / 2;
  const list: THREE.BufferGeometry[] = [];
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ] as const)
    list.push(bar([sx * h, 0, sz * h], [sx * h, SEC, sz * h], 0.026, color));
  // 네 면의 가로대와 빗대
  const faces: [V3, V3][] = [
    [
      [-h, 0, h],
      [h, 0, h]
    ],
    [
      [h, 0, h],
      [h, 0, -h]
    ],
    [
      [h, 0, -h],
      [-h, 0, -h]
    ],
    [
      [-h, 0, -h],
      [-h, 0, h]
    ]
  ];
  for (const [a, b] of faces) {
    list.push(bar(a, b, 0.016, color));
    list.push(bar(a, [b[0], SEC, b[2]], 0.014, color));
  }
  return merge(list);
}

/** 윗부분(돌림판·운전실·팔·평형추 팔·꼭대기·갈고리 수레). 지역 원점 = 마스트 꼭대기 가운데. 팔은 −x(건물 쪽) */
function topGeo(): THREE.BufferGeometry {
  const L: THREE.BufferGeometry[] = [];
  const h = MW / 2;
  // 돌림판
  L.push(blk([0.34, 0.08, 0.34], [0, 0.04, 0], GREY));
  // 운전실(팔 쪽 옆)
  L.push(blk([0.2, 0.18, 0.16], [-0.02, 0.17, 0.2], WHITE));
  L.push(blk([0.02, 0.12, 0.14], [-0.125, 0.18, 0.2], 0x8fc4ff));
  // 꼭대기 탑(위로 좁아짐)
  const ap: V3 = [0, 0.85, 0];
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ] as const)
    L.push(bar([sx * h, 0.08, sz * h], ap, 0.022, YELLOW));
  // 팔(삼각 단면 격자): 길이 3.1, −x 로
  const JL = 3.1;
  const jy = 0.12;
  const jt = 0.2;
  const jw = 0.09;
  const n = 14;
  for (const sz of [-1, 1]) L.push(bar([0, jy, sz * jw], [-JL, jy, sz * jw * 0.6], 0.02, YELLOW));
  L.push(bar([0, jy + jt, 0], [-JL, jy + jt * 0.55, 0], 0.02, YELLOW));
  for (let i = 0; i < n; i++) {
    const x0 = (-JL * i) / n;
    const x1 = (-JL * (i + 1)) / n;
    const k0 = 1 - 0.45 * (i / n);
    const k1 = 1 - 0.45 * ((i + 1) / n);
    const top0: V3 = [x0, jy + jt * k0, 0];
    const top1: V3 = [x1, jy + jt * k1, 0];
    for (const sz of [-1, 1]) {
      L.push(bar([x0, jy, sz * jw * (1 - 0.4 * (i / n))], top1, 0.012, YELLOW));
      L.push(bar([x1, jy, sz * jw * (1 - 0.4 * ((i + 1) / n))], top1, 0.012, YELLOW));
    }
    void top0;
  }
  // 평형추 팔(+x) + 평형추
  const CL = 1.05;
  for (const sz of [-1, 1]) L.push(bar([0, jy, sz * 0.1], [CL, jy, sz * 0.1], 0.03, YELLOW));
  L.push(blk([CL, 0.02, 0.2], [CL / 2, jy + 0.02, 0], GREY));
  for (let i = 0; i < 3; i++) L.push(blk([0.1, 0.24, 0.22], [CL - 0.08 - i * 0.11, jy - 0.06, 0], 0x9ca3ab));
  // 갈고리 수레(팔 아래)
  L.push(blk([0.14, 0.05, 0.16], [-2.6, jy - 0.04, 0], DARK));
  return merge(L);
}

export function buildCrane(c: Ctx, tags: TagItem[]): Disp {
  const kit = c.kit;
  boxPlinth(c, CX, CZ, 1.75, 1.2, PH, true);
  const G = new THREE.Group();
  G.position.set(CX, PH, CZ);
  kit.root.add(G);
  const vmat = c.P.get('bd:tallVc', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 }));

  // ── 마스트(인스턴스) + 바닥 받침 ──
  const maxSec = N0 + MAX_CYCLE + 1;
  const mast = new THREE.InstancedMesh(mastSection(YELLOW), vmat, maxSec);
  G.add(mast);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.5), c.M.concreteDark);
  base.position.set(CX + MX, PH + 0.04, CZ);
  c.statics.add(base);
  const mastBase = 0.08;
  // 새 마디(따로 움직임)
  const newSec = new THREE.Mesh(mastSection(0xffd65a), vmat);
  G.add(newSec);
  // 올림틀(빨간 틀 + 유압 통)
  const frameH = SEC * 1.7;
  const fr: THREE.BufferGeometry[] = [];
  const fh = MW / 2 + 0.05;
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ] as const)
    fr.push(bar([sx * fh, 0, sz * fh], [sx * fh, frameH, sz * fh], 0.03, 0xd8432f));
  for (const y of [0, frameH * 0.5, frameH])
    for (const [a, b] of [
      [
        [-fh, y, fh],
        [fh, y, fh]
      ],
      [
        [fh, y, fh],
        [fh, y, -fh]
      ],
      [
        [fh, y, -fh],
        [-fh, y, -fh]
      ],
      [
        [-fh, y, -fh],
        [-fh, y, fh]
      ]
    ] as [V3, V3][])
      fr.push(bar(a, b, 0.024, 0xd8432f));
  // 새 마디를 밀어 넣는 받침대(+x 쪽으로 뻗음)
  fr.push(bar([fh, SEC * 0.2, -0.08], [fh + 0.55, SEC * 0.2, -0.08], 0.02, 0xd8432f));
  fr.push(bar([fh, SEC * 0.2, 0.08], [fh + 0.55, SEC * 0.2, 0.08], 0.02, 0xd8432f));
  const frame = new THREE.Mesh(merge(fr), vmat);
  G.add(frame);
  const jackMat = new THREE.MeshStandardMaterial({ color: 0xcfd6de, metalness: 0.8, roughness: 0.25 });
  const jack = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 10), jackMat);
  G.add(jack);
  const glowMat = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.BoxGeometry(fh * 2 + 0.06, frameH + 0.04, fh * 2 + 0.06), glowMat);
  G.add(glow);

  // ── 윗부분 ──
  const top = new THREE.Group();
  const topMesh = new THREE.Mesh(topGeo(), vmat);
  top.add(topMesh);
  // 꼭대기 → 팔 끝 · 평형추 팔 끝 줄(정적 꼴)
  const pend = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.85, 0), new THREE.Vector3(-3.1, 0.23, 0), new THREE.Vector3(0, 0.85, 0), new THREE.Vector3(1.0, 0.13, 0), new THREE.Vector3(0, 0.85, 0), new THREE.Vector3(-1.5, 0.27, 0)]);
  top.add(new THREE.LineSegments(pend, new THREE.LineBasicMaterial({ color: c.bright ? 0x3a4049 : 0xb9c0c8 })));
  // 갈고리 줄 + 짐
  const hookLine = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-2.6, 0.07, 0), new THREE.Vector3(-2.6, -0.9, 0)]);
  top.add(new THREE.LineSegments(hookLine, new THREE.LineBasicMaterial({ color: DARK })));
  const load = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.2), c.M.orange);
  load.position.set(-2.6, -0.98, 0);
  top.add(load);
  G.add(top);

  // ── 건물(코어 + 바닥판 인스턴스 + 거푸집) ──
  const maxF = F0 + MAX_CYCLE * 2 + 1;
  const slabs = new THREE.InstancedMesh(new THREE.BoxGeometry(BW, 0.05, BW), c.M.concrete, maxF);
  G.add(slabs);
  const coreMesh = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1, 0.52), c.M.concreteDark);
  G.add(coreMesh);
  const cols = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, FLOOR, 0.06), c.M.concreteDark, maxF * 4);
  G.add(cols);
  const form = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.34, 0.66), c.P.get('bd:tallForm', () => new THREE.MeshStandardMaterial({ color: 0xe07a2a, roughness: 0.7, metalness: 0.1 })));
  G.add(form);
  // 묶는 받침(마스트 ↔ 건물) — 단계마다 다시 만든다
  const ties = new THREE.Mesh(new THREE.BufferGeometry(), vmat);
  G.add(ties);

  // ── 상태 ──
  let nSec = N0;
  let floors = F0;
  // 묶는 받침은 이미 지은 층 높이에만 건다(허공에 묶지 않게): 맨 위 바닥판 아래에 들어가는 가장 높은 마디
  const tieFor = (nf: number): number => Math.floor((nf * FLOOR - 0.05 - mastBase) / SEC) - 1;
  const TIE0 = [1];
  let tieAt: number[] = [...TIE0]; // 마디 번호(그 마디 위쪽에 묶음)
  let stage = 0; // 다음에 할 단계(0~4), 5 = 끝
  let cycle = 0;
  let lift = 0; // 윗부분 들어 올린 높이(0~SEC)
  let frameY = 0; // 올림틀 아래 높이(지역 y)
  let newX = 0.9; // 새 마디 x 위치(마스트에 대한)
  let newVis = false;
  let loadOn = true;
  let growF = 0; // 자라는 중인 층(0~1)
  let anim: { t: number; dur: number; f: (k: number) => void; end?: () => void } | null = null;
  let glowT = 0;
  let wrongT = 0;
  let idleSlew = 0;
  const mastTop = (): number => mastBase + nSec * SEC;
  const parkY = (): number => mastTop() - frameH - SEC * 2.2;
  frameY = parkY();

  const m4 = new THREE.Matrix4();
  const layout = (): void => {
    for (let i = 0; i < maxSec; i++) {
      if (i < nSec) m4.makeTranslation(MX, mastBase + i * SEC, 0);
      else m4.makeScale(0, 0, 0);
      mast.setMatrixAt(i, m4);
    }
    mast.instanceMatrix.needsUpdate = true;
    const nf = floors + growF;
    const full = Math.floor(nf);
    for (let i = 0; i < maxF; i++) {
      const on = i < full || (i === full && growF > 0);
      const k = i < full ? 1 : growF;
      if (on) {
        m4.makeScale(1, 1, 1).setPosition(BX, (i + 1) * FLOOR * (i < full ? 1 : 1) - 0.025, 0);
        if (i === full) m4.makeScale(k, 1, k).setPosition(BX, (i + 1) * FLOOR - 0.025, 0);
      } else m4.makeScale(0, 0, 0);
      slabs.setMatrixAt(i, m4);
      for (let q = 0; q < 4; q++) {
        const sx = q & 1 ? 1 : -1;
        const sz = q & 2 ? 1 : -1;
        if (on) m4.makeScale(1, i < full ? 1 : k, 1).setPosition(BX + sx * (BW / 2 - 0.08), i * FLOOR + (FLOOR * (i < full ? 1 : k)) / 2, sz * (BW / 2 - 0.08));
        else m4.makeScale(0, 0, 0);
        cols.setMatrixAt(i * 4 + q, m4);
      }
    }
    slabs.instanceMatrix.needsUpdate = true;
    cols.instanceMatrix.needsUpdate = true;
    // 코어는 바닥판보다 한 층 앞서 오른다
    const coreH = (nf + 1) * FLOOR;
    coreMesh.scale.y = coreH;
    coreMesh.position.set(BX, coreH / 2, 0);
    form.position.set(BX, coreH + 0.05, 0);
    // 윗부분 · 올림틀 · 유압 통
    top.position.set(MX, mastTop() + lift, 0);
    frame.position.set(MX, frameY + lift * (stage >= 2 || anim ? 1 : 0), 0);
    glow.position.set(MX, frame.position.y + frameH / 2, 0);
    const jackLen = 0.12 + lift;
    jack.scale.y = jackLen;
    jack.position.set(MX + MW / 2 + 0.07, frame.position.y - jackLen / 2 + SEC * 0.1, 0.12);
    jack.visible = stage >= 1 && stage <= 4;
    newSec.visible = newVis;
    newSec.position.set(MX + newX, mastTop(), 0);
    load.visible = loadOn;
  };
  const buildTies = (): void => {
    const L: THREE.BufferGeometry[] = [];
    for (const s of tieAt) {
      const y = mastBase + (s + 1) * SEC - 0.05;
      const h = MW / 2 + 0.03;
      L.push(blk([MW + 0.08, 0.04, MW + 0.08], [MX, y, 0], 0xd8432f));
      for (const sz of [-1, 1]) L.push(bar([MX - h, y, sz * 0.1], [BX + BW / 2, y, sz * 0.32], 0.025, 0xd8432f));
    }
    ties.geometry.dispose();
    ties.geometry = L.length ? merge(L) : new THREE.BufferGeometry();
  };
  buildTies();
  layout();

  // 이름표
  tags.push(
    { text: U.tagMast, pos: [CX + MX + 0.62, PH + 1.5, CZ + 0.15], color: YELLOW },
    { text: U.tagCore, pos: [CX + BX, PH + 0.5, CZ + BW / 2 + 0.06], color: 0x9ca3ab },
    { text: U.scale, pos: [CX, 0.12, CZ + 1.45], pitch: 0.7, color: 0x8a9aa0 }
  );
  light(c, [CX + 0.6, 12.4, CZ + 3.6], [CX, 2.8, CZ], { intensity: 620, angle: 0.3, lens: 'mid', color: 0xfff1dc });

  // ── 단계 실행 ──
  let x: ExperienceCtx | null = null;
  let btns: HTMLButtonElement[] = [];
  let sayEl: HTMLElement | null = null;
  let meter: { set(k: number, t?: string): void } | null = null;
  let againBtn: HTMLButtonElement | null = null;
  const demo = new Demo();
  const say = (s: string, bad = false): void => {
    if (!sayEl) return;
    sayEl.textContent = s;
    sayEl.style.color = bad ? '#ff8a7a' : '';
  };
  const paintBtns = (): void => {
    btns.forEach((b, i) => {
      b.classList.toggle('mk-btn-primary', i === stage);
      b.style.opacity = i < stage ? '0.55' : '1';
    });
    if (againBtn) againBtn.style.display = stage >= 5 && cycle < MAX_CYCLE ? '' : 'none';
    meter?.set(nSec / (N0 + MAX_CYCLE), `${nSec} ${U.unit}`);
  };
  const run = (dur: number, f: (k: number) => void, end?: () => void): void => {
    anim = { t: 0, dur, f, end };
  };
  /** 시범 보기가 누른 단계: 앞 단계 움직임이 끝나기 전이면 끝난 뒤에 누른다(화면이 느려도 순서가 밀리지 않게) */
  let pending = -1;
  const press = (i: number, fromDemo = false): void => {
    if (anim && fromDemo) {
      pending = i;
      return;
    }
    if (anim || stage >= 5) return;
    if (i !== stage) {
      say(`${U.wrongHead} ${U.missing[stage]!}`, true);
      // 알림 글이 조작 칸 아래로 밀려 안 보이면 살짝 내려 보여 준다
      sayEl?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      wrongT = 1.2;
      sfx('wrong', 0.5);
      btns[i]?.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 260 });
      return;
    }
    sfx('blip', 0.5);
    const done = (): void => {
      say(U.ok[i]!);
      stage = i + 1;
      if (stage >= 5) say(U.done);
      paintBtns();
    };
    if (i === 0) {
      loadOn = false;
      const y0 = frameY;
      const y1 = mastTop() - frameH + SEC * 0.15;
      run(1.4, (k) => (frameY = y0 + (y1 - y0) * k), () => ((glowT = 1.2), done()));
    } else if (i === 1) run(1.6, (k) => (lift = SEC * k), done);
    else if (i === 2) {
      newVis = true;
      newX = 0.9;
      run(1.4, (k) => (newX = 0.9 * (1 - k)), done);
    } else if (i === 3)
      run(1.0, (k) => (lift = SEC * (1 - k)), () => {
        newVis = false;
        nSec++;
        frameY += SEC;
        lift = 0;
        done();
      });
    else if (i === 4)
      run(0.8, () => {}, () => {
        const s = tieFor(floors);
        if (!tieAt.includes(s)) tieAt = [...tieAt, s];
        buildTies();
        frameY = parkY();
        loadOn = true;
        cycle++;
        done();
      });
    paintBtns();
  };
  const grow = (then?: () => void): void => {
    run(1.4, (k) => (growF = k * 2 >= 1 ? 1 : k * 2), () => {
      floors += 1;
      growF = 0;
      run(0.8, (k) => (growF = k), () => {
        floors += 1;
        growF = 0;
        then?.();
      });
    });
  };
  const resetAll = (): void => {
    anim = null;
    pending = -1;
    nSec = N0;
    floors = F0;
    growF = 0;
    tieAt = [...TIE0];
    stage = 0;
    cycle = 0;
    lift = 0;
    newVis = false;
    loadOn = true;
    frameY = parkY();
    buildTies();
    paintBtns();
  };
  const again = (): void => {
    if (cycle >= MAX_CYCLE || anim) return;
    stage = 0;
    paintBtns();
    grow(() => say(U.tagLoad));
  };

  const exp: Experience = {
    enter(cx) {
      x = cx;
      head(cx, T, TALL.common.kickerNext);
      btns = T.steps.map((s, i) => cx.panel.button(`${i + 1}. ${s}`, () => press(i)));
      againBtn = cx.panel.button(U.again, again, true);
      demoButton(cx, () => {
        resetAll();
        say(U.demo);
        const order: [number, () => void][] = [];
        for (let i = 0; i < 5; i++) order.push([0.6 + i * 2.4, () => press(i, true)]);
        demo.start(order);
      });
      cx.panel.button(TALL.common.reset, () => (demo.stop(), resetAll(), say(U.tagLoad)));
      meter = cx.panel.meter(U.meter);
      sayEl = cx.panel.text([U.tagLoad], 'mk-exp-note');
      tail(cx, T);
      cx.panel.text([U.scale], 'mk-exp-note');
      resetAll();
      idleSlew = 0;
      focusFit(cx, { pos: [CX - 0.4, 3.6, CZ + 7.4], target: [CX - 1.0, 2.6, CZ] }, [CX - 0.4, 2.8, CZ]);
      if (import.meta.env.DEV) (window as unknown as { __crane?: unknown }).__crane = { press, state: () => ({ stage, nSec, cycle, anim: !!anim }) };
    },
    update(dt) {
      demo.update(dt);
    },
    exit() {
      demo.stop();
      resetAll();
      x = null;
      btns = [];
      sayEl = null;
      meter = null;
      againBtn = null;
      if (import.meta.env.DEV) delete (window as unknown as { __crane?: unknown }).__crane;
    }
  };

  return {
    object: new THREE.Group(),
    experience: exp,
    update(dt, t) {
      if (anim) {
        anim.t += dt;
        const k = Math.min(1, anim.t / anim.dur);
        const e = k * k * (3 - 2 * k);
        anim.f(e);
        if (k >= 1) {
          const end = anim.end;
          anim = null;
          end?.();
          if (!anim && pending >= 0) {
            const p = pending;
            pending = -1;
            press(p, true);
          }
        }
      }
      // 체험 밖: 윗부분이 천천히 돌고 짐이 흔들린다
      if (!x) idleSlew += dt * 0.18;
      else idleSlew *= Math.exp(-dt * 3);
      const wantSlew = tallShared.gameOpen ? Math.PI / 2 : Math.sin(idleSlew) * 0.5;
      top.rotation.y += (wantSlew - top.rotation.y) * Math.min(1, dt * 1.2);
      load.rotation.y = Math.sin(t * 0.7) * 0.2;
      glowT = Math.max(0, glowT - dt);
      wrongT = Math.max(0, wrongT - dt);
      glowMat.opacity = glowT > 0 ? 0.35 * glowT : 0;
      glowMat.color.setHex(wrongT > 0 ? 0xff5a4a : ACCENT);
      if (wrongT > 0) glowMat.opacity = 0.3 * wrongT;
      layout();
    },
    dispose() {}
  };
}
