// sky-airliner 「제트 여객기와 소리의 벽」 — 받침 위에 뒤로 젖힌 날개·굵은 몸통(창 줄)·꼬리 날개·날개 밑 제트 기관 둘을 가진 여객기 모형(단순하게 그린 모형, 기종 이름 없음).
// 지지대에 달려 「나는 높이」를 따라 오르내리고, 둘레의 공기 알갱이가 높이 오를수록 옅어진다(높이 날수록 공기가 엷음 — 일반 원리, 판정 허용).
// 체험(체험용 숫자): 나는 높이 0 ~ 12 km. 공기의 양(= e^(−높이/8))에 따라 항력과 연료가 드는 정도가 줄고, 바깥 기압도 낮아져 객실 안도 같이 엷어진다.
//   「객실에 공기 채우기」를 켜면 객실 공기가 일정하게 지켜진다(계기 바늘이 초록 띠에 남는다).
//   판정: 높이 8 km 이상에서 1.2초 버티면 — 객실에 공기를 안 채웠으면 실패(객실 공기가 엷어요), 채웠으면 성공.
//   안내: 낮은 하늘(6 km 아래)에서는 「공기가 빽빽해 항력이 커서 연료가 많이 들어요」, 중간(6~8 km)에서는 「조금 더」.
//   시범: 높이를 천천히 올리다가 높은 곳에서 객실에 공기를 채운다.
// 소리의 벽 물음: 「항력이 크게 느는 일」(성공) / 「부술 수 없는 벽」(실패 까닭 글) 중 고른다(T2-177 ~ T2-180).
// 계기: 모형 앞 작은 둥근 계기(객실 공기 — 바늘과 초록 띠)와 창 안의 막대 네 개(바깥 공기·항력·연료·객실 공기). 쉬움은 막대 옆에 쪽수가 보인다.

import * as THREE from 'three';
import { mergeStatic } from '../../../../../musk/kit/merge';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow, Board, el, resultLine, levelRow, infoInto, light, slotView, clamp01, tagSheet, D_COLOR, DRAG } from '../common';
import { AIRLINER, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { base, register, devState, ensureDCss, btnRow } from './kit';

const E = AIRLINER.exp;
const ALT_MAX = 12;
const NDOT = 70;
/** 높이(km) → 공기의 양(체험용) */
const dens = (alt: number): number => Math.exp(-alt / 8);
/** 높이(km) → 바깥 기압(체험용, 해면 = 1) */
const pOut = (alt: number): number => Math.exp(-alt / 7);
const CAB_MIN = 0.78;
const Y_LO = 0.32;
const Y_HI = 0.86;

/** 날개 모양(위에서 본 모양, 뒤(+x)로 젖힘) — z 가 양수 쪽 */
function wingGeo(sign: 1 | -1, root: number, tipZ: number, tipX: number, chordR: number, chordT: number, th: number): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  const pts: [number, number][] = [
    [-root, 0.1],
    [tipX - chordT, tipZ],
    [tipX, tipZ],
    [-root + chordR, 0.1]
  ];
  pts.forEach(([x, z], i) => (i === 0 ? sh.moveTo(x, z * sign) : sh.lineTo(x, z * sign)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false });
  g.rotateX(Math.PI / 2); // 모양의 y → z, 두께는 아래로
  g.translate(0, th / 2, 0);
  return g;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const b = base(c, s);
  const { top, root, fixed } = b;

  // ───── 움직이지 않는 것: 계기 기둥 ─────
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.5, 8), M.steelDark);
  post.position.set(-1.05, 0.25, 0.55);
  fixed.add(post);

  // ───── 움직이는 것: 여객기(한 묶음, 재질별로 합침) ─────
  const planeG = new THREE.Group();
  root.add(planeG);
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.6, 20).rotateZ(Math.PI / 2), M.white);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), M.white);
  nose.scale.set(1.7, 1, 1);
  nose.position.set(-0.8, 0, 0);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.13, 0.5, 16).rotateZ(-Math.PI / 2), M.white);
  tail.position.set(1.05, 0.02, 0);
  const wingR = new THREE.Mesh(wingGeo(1, 0.35, 0.8, 0.55, 0.6, 0.2, 0.025), M.white);
  const wingL = new THREE.Mesh(wingGeo(-1, 0.35, 0.8, 0.55, 0.6, 0.2, 0.025), M.white);
  wingR.position.y = -0.06;
  wingL.position.y = -0.06;
  const finShape = new THREE.Shape();
  finShape.moveTo(0.78, 0.1);
  finShape.lineTo(1.18, 0.56);
  finShape.lineTo(1.3, 0.56);
  finShape.lineTo(1.28, 0.06);
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape, { depth: 0.03, bevelEnabled: false }).translate(0, 0, -0.015), M.red);
  const stabR = new THREE.Mesh(wingGeo(1, -0.85, 0.36, 1.2, 0.3, 0.14, 0.02), M.white);
  const stabL = new THREE.Mesh(wingGeo(-1, -0.85, 0.36, 1.2, 0.3, 0.14, 0.02), M.white);
  stabR.position.y = 0.02;
  stabL.position.y = 0.02;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.1345, 0.1345, 0.12, 20, 1, true).rotateZ(Math.PI / 2), M.red);
  stripe.position.set(-0.5, 0, 0);
  planeG.add(fus, nose, tail, wingR, wingL, fin, stabR, stabL);
  // 창 줄과 조종실 창 · 제트 기관 둘 · 지지대
  for (const sz of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.01), M.steelDark);
      w.position.set(-0.6 + i * 0.09, 0.04, sz * 0.13);
      planeG.add(w);
    }
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 14).rotateZ(Math.PI / 2), M.steelDark);
    eng.position.set(0.0, -0.16, sz * 0.4);
    const inl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.05, 14).rotateZ(Math.PI / 2), M.chrome);
    inl.position.set(-0.19, -0.16, sz * 0.4);
    planeG.add(eng, inl);
  }
  const cock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.2), M.steelDark);
  cock.position.set(-0.86, 0.08, 0);
  const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 8), M.steelDark);
  strut.position.set(0.1, -0.74, 0);
  planeG.add(cock, strut, stripe);
  mergeStatic(planeG);

  // 공기 알갱이(높이에 따라 옅어짐)
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.024, 8, 6), new THREE.MeshBasicMaterial({ color: 0xcfe8ff }), NDOT);
  dots.frustumCulled = false;
  root.add(dots);
  // 항력 화살표(뒤쪽 = +x)
  const drag = new Arrow(DRAG, 0.018, 0.09);
  root.add(drag.group);
  const xAxis = new THREE.Vector3(1, 0, 0);

  // 객실 공기 계기(바늘과 초록 띠)
  let cabP = 1;
  const gauge = new Board(256, 256, 0.46, 0.46, (g, w, h) => {
    g.fillStyle = '#16181c';
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = '#8f98a3';
    g.stroke();
    // 눈금 호: 0(옅음) → 1(해면) = 왼쪽 아래 → 오른쪽 아래(위로 도는 270도)
    const a0 = Math.PI * 0.75;
    const sweep = Math.PI * 1.5;
    g.lineWidth = 20;
    g.strokeStyle = '#d9604a';
    g.beginPath();
    g.arc(w / 2, h / 2, 84, a0, a0 + sweep * CAB_MIN * 0.9);
    g.stroke();
    g.strokeStyle = '#4fd08a';
    g.beginPath();
    g.arc(w / 2, h / 2, 84, a0 + sweep * CAB_MIN * 0.9, a0 + sweep);
    g.stroke();
    const a = a0 + sweep * clamp01(cabP);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(w / 2, h / 2);
    g.lineTo(w / 2 + Math.cos(a) * 74, h / 2 + Math.sin(a) * 74);
    g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(w / 2, h / 2, 12, 0, Math.PI * 2);
    g.fill();
  });
  const gmat = gauge.mesh.material as THREE.MeshBasicMaterial;
  gmat.transparent = true;
  gmat.alphaTest = 0.4;
  gauge.mesh.position.set(-1.05, 0.72, 0.55);
  root.add(gauge.mesh);

  // 이름표(정적 한 판)
  const L = AIRLINER.labels;
  // 객실·젖힌 날개·제트 기관 이름표는 여객기와 함께 오르내린다(한 판 — 그리기 호출 1)
  const planeTags = tagSheet(
    [
      { text: L.cabin, pos: [-0.35, 0.3, 0.14], color: D_COLOR },
      { text: L.sweep, pos: [0.72, 0.02, 1.12], color: D_COLOR },
      { text: L.engine, pos: [-0.25, -0.34, 0.5], color: D_COLOR }
    ],
    0.08
  );
  planeG.add(planeTags);
  tags.add(L.gauge, b.W(-1.05, 1.15, 0.55), { yaw: s.yaw, color: D_COLOR });
  tags.add(AIRLINER.title, b.W(0, 2.25, 0), { yaw: s.yaw, color: D_COLOR });
  const c0 = b.W(0, 0, 0);
  light(c, [c0[0] + b.fx * 2.2, 5.2, c0[2] + b.fz * 2.2], [c0[0], top + 0.9, c0[2]], { intensity: 180, angle: 0.42 });

  // ───── 상태 ─────
  let easy = true;
  let alt = 0;
  let filled = false;
  let hold = 0;
  let demoT = -1;
  let dShow = 0;
  let altSl: { set(v: number): void } | null = null;
  let fillBtn: HTMLButtonElement | null = null;
  let res: ReturnType<typeof resultLine> | null = null;
  let tip: HTMLElement | null = null;
  let res2: ReturnType<typeof resultLine> | null = null;
  let mach: { set(i: number): void } | null = null;
  let mAir: { set(k: number, t?: string): void } | null = null;
  let mDrag: { set(k: number, t?: string): void } | null = null;
  let mFuel: { set(k: number, t?: string): void } | null = null;
  let mCab: { set(k: number, t?: string): void } | null = null;
  const cabNow = (): number => (filled ? Math.max(pOut(alt), CAB_MIN) : pOut(alt));
  const paintFill = (): void => {
    if (fillBtn) {
      fillBtn.textContent = `${E.fill} · ${UI.onOff[filled ? 0 : 1]}`;
      fillBtn.classList.toggle('sk-on', filled);
    }
  };
  const reset = (): void => {
    alt = 0;
    filled = false;
    hold = 0;
    demoT = -1;
    altSl?.set(0);
    paintFill();
    res?.set('', '');
    res2?.set('', '');
    mach?.set(-1);
    if (tip) tip.textContent = '';
  };
  const exp = new Exp({
    title: AIRLINER.title,
    line: AIRLINER.line,
    desc: AIRLINER.desc,
    view: ((v) => ({ pos: v.pos, target: b.W(0, 0.7, 0) }))(slotView(s, top, 3.6, 1.45)),
    orbit: [1.4, 6.5],
    build: (_x: ExperienceCtx, p) => {
      ensureDCss();
      levelRow(p, E.easy, E.normal, (e) => {
        easy = e;
        reset();
      });
      p.text(E.how);
      altSl = p.slider({
        label: E.alt,
        min: 0,
        max: ALT_MAX,
        step: 0.5,
        value: 0,
        format: (v) => fill(E.unitKm, { 수: v }),
        onInput: (v) => {
          demoT = -1;
          alt = v;
        }
      });
      fillBtn = p.button(E.fill, () => {
        demoT = -1;
        filled = !filled;
        paintFill();
      });
      mAir = p.meter(E.airBar);
      mDrag = p.meter(E.dragBar);
      mFuel = p.meter(E.fuelBar);
      mCab = p.meter(E.cabBar);
      tip = el('div', 'sk-tip');
      p.body.appendChild(tip);
      res = resultLine(p.body);
      // 소리의 벽 물음(T2-177 ~ T2-180)
      p.body.appendChild(el('div', 'sk-sec2', E.ask));
      p.text([E.machWhat, E.x1], 'mk-exp-note');
      mach = p.choices(
        E.answers,
        (i) => {
          res2?.set(i === 0 ? 'ok' : 'bad', i === 0 ? E.machOk : E.machBad);
        },
        -1
      );
      res2 = resultLine(p.body);
      btnRow(p, [
        [
          UI.demo,
          () => {
            reset();
            demoT = 0;
            if (tip) tip.textContent = E.demo;
          }
        ],
        [UI.reset, reset]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      paintFill();
    },
    after: (_x, p) => infoInto(p, STATIONS[AIRLINER.id], D_COLOR),
    update: (dt) => {
      if (demoT >= 0) {
        demoT += dt;
        if (demoT > 0.6 && demoT < 6.6) {
          alt = Math.min(10, (demoT - 0.6) * 1.7);
          altSl?.set(Math.round(alt * 2) / 2);
        }
        if (demoT > 7.2 && !filled) {
          filled = true;
          paintFill();
        }
        if (demoT > 16) demoT = -1;
      }
      const d = dens(alt);
      const pct = (v: number): string => (easy ? fill(E.pct, { 수: Math.round(v * 100) }) : '');
      mAir?.set(d, pct(d));
      mDrag?.set(d, pct(d));
      const fuelK = 0.15 + 0.85 * d;
      mFuel?.set(fuelK, pct(fuelK));
      mCab?.set(cabNow(), pct(cabNow()));
      if (demoT < 0 && tip) tip.textContent = alt < 6 ? E.lowTip : alt < 8 ? E.midTip : '';
      // 판정: 높이 8 km 이상에서 1.2초
      if (alt >= 8) {
        hold += dt;
        if (hold > 1.2) {
          if (!filled) res?.set('bad', E.cabinBad);
          else res?.set('ok', `${E.cabinOk}. ${E.thin}`);
        }
      } else {
        hold = 0;
        if (res && res.kind()) res.set('', '');
      }
    },
    exit: () => {
      demoT = -1;
    }
  });
  register(c, s, b, { title: AIRLINER.title, desc: AIRLINER.desc, exp, bubble: 2.2 });
  devState('__skyAirliner', () => ({ easy, alt, filled, cab: Math.round(cabNow() * 100) / 100, res: res?.kind() ?? '', text: res?.el.textContent ?? '' }));

  // 알갱이 자리(고정 무작위)
  let sd = 5;
  const rnd = (): number => {
    sd = (sd * 1664525 + 1013904223) >>> 0;
    return sd / 4294967296;
  };
  const dx: number[] = [];
  const dy: number[] = [];
  const dz: number[] = [];
  for (let i = 0; i < NDOT; i++) {
    dx.push(-1.25 + rnd() * 2.5);
    dy.push(0.1 + rnd() * 1.3);
    dz.push(-0.7 + rnd() * 1.4);
  }
  const dummy = new THREE.Object3D();
  return {
    update(dt) {
      // 높이를 지지대와 함께 부드럽게 따라가고, 알갱이는 높이에 따라 줄어든다
      dShow += (alt - dShow) * Math.min(1, dt * 4);
      const ya = Y_LO + (dShow / ALT_MAX) * (Y_HI - Y_LO);
      planeG.position.y = ya;
      const d = dens(dShow);
      for (let i = 0; i < NDOT; i++) {
        dx[i] = dx[i]! + dt * 0.35;
        if (dx[i]! > 1.25) dx[i] = -1.25;
        // 위 칸(높이)일수록 알갱이가 줄어든다
        const keep = i / NDOT < d;
        dummy.position.set(dx[i]!, dy[i]!, dz[i]!);
        dummy.scale.setScalar(keep ? 1 : 0.0001);
        dummy.updateMatrix();
        dots.setMatrixAt(i, dummy.matrix);
      }
      dots.instanceMatrix.needsUpdate = true;
      drag.group.position.set(1.28, ya, 0);
      drag.set(0.08 + 0.55 * d, xAxis);
      const target = cabNow();
      if (Math.abs(target - cabP) > 0.004) {
        cabP += (target - cabP) * Math.min(1, dt * 3);
        gauge.redraw();
      }
    },
    dispose() {
      exp.exit();
    }
  };
}
