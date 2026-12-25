// renew-korea 「우리나라의 신·재생 에너지」 — 막대 전체 = 2023년 우리나라에서 만든 전기. 신·재생 몫을 어림해 맞추면(9.7%, EV1-053) 그 칸이 크게 펼쳐지고,
// 크게 본 막대에서 태양광이 절반 넘게를 차지함을 본다(EV1-053·054). 태양광의 정확한 값은 값 표에 없어 끝을 흐리게 그리고 「절반 넘게」로만 적는다.
// 실패: 너무 크게 / 너무 작게 어림 / 「절반보다 적어요」. 쉬움은 10%마다 눈금과 ±3, 보통은 눈금 없이 ±1.
// 그리기 호출: 초록 칸 1 + 어림 표시 1 + 크게 본 막대 묶음 3 + 눈금 1 + 이름표 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, canvasTex, clamp01, ease, el, plinthFor, tagSheet, D_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Seg, Lab, SMALL, addRow, addStat, boxG, localGroup, mergeGeos, pickSeg, worldOf } from '../kit';

const D = EXP.korea;
const L = STATIONS['renew-korea'].labels;
/** 전체 막대: 왼쪽 끝 x, 길이, 가운데 y·z */
const X0 = -1.1;
const LEN = 2.2;
const Y = 0.2;
const Z = 0.34;
/** 크게 본 막대 */
const BY = 0.86;
const BZ = -0.42;
const SHARE = 9.7;
/** 태양광 칸의 끝(어림 — 그림에서 흐리게) */
const SOLAR = 0.58;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowD);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  const gray = c.P.get('rn:allBar', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xa9b0ba : 0x5f6873, roughness: 0.6 }));
  addStat(c, s, top, [boxG(LEN, 0.16, 0.24, 0, Y, Z)], gray);
  addStat(c, s, top, [boxG(LEN + 0.08, 0.05, 0.32, 0, 0.095, Z), boxG(0.06, 0.08, 0.26, -1.0, 0.04, Z), boxG(0.06, 0.08, 0.26, 1.0, 0.04, Z)], M.woodDark);
  addStat(c, s, top, [boxG(0.05, 0.72, 0.1, -1.0, 0.36, BZ), boxG(0.05, 0.72, 0.1, 1.0, 0.36, BZ), boxG(LEN + 0.08, 0.05, 0.34, 0, BY - 0.165, BZ)], M.woodDark);

  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = g): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    parent.add(m);
    return m;
  };
  const green = mesh(boxG((LEN * SHARE) / 100, 0.175, 0.255, X0 + (LEN * SHARE) / 200, Y, Z), M.okGreen);
  // 내 어림: 막대 위에 얹힌 노란 틀(왼쪽 끝에서 어림한 데까지) + 끝 화살
  const mine = new THREE.Group();
  const mineBar = mesh(boxG(1, 0.02, 0.02, 0.5, 0, 0), M.elec, mine);
  const tipG = new THREE.ConeGeometry(0.04, 0.1, 4);
  tipG.rotateX(Math.PI);
  const tip = mesh(tipG, M.elec, mine);
  mine.position.set(X0, Y + 0.1, Z + 0.1);
  g.add(mine);
  // 10% 눈금(쉬움)
  const ticks = mesh(mergeGeos(Array.from({ length: 9 }, (_, i) => boxG(0.008, 0.165, 0.004, X0 + (LEN * (i + 1)) / 10, Y, Z + 0.123))), M.paper);
  // 크게 본 막대: 초록 몸 + 태양광 칸(끝이 흐려짐) + 가운데 선
  const big = new THREE.Group();
  g.add(big);
  mesh(boxG(LEN, 0.26, 0.26, 0, BY, BZ), M.okGreen, big);
  const solarT = canvasTex(512, 64, (q) => {
    const gr = q.createLinearGradient(0, 0, 512, 0);
    gr.addColorStop(0, 'rgba(255,196,40,1)');
    gr.addColorStop(0.92, 'rgba(255,196,40,1)');
    gr.addColorStop(1, 'rgba(255,196,40,0)');
    q.fillStyle = gr;
    q.fillRect(0, 0, 512, 64);
  });
  const solar = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.262).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ map: solarT, transparent: true, toneMapped: false, depthWrite: false }));
  solar.position.set(X0, BY, BZ + 0.133);
  solar.renderOrder = 2;
  big.add(solar);
  mesh(boxG(0.014, 0.36, 0.012, 0, BY + 0.02, BZ + 0.14), M.paper, big);
  // 작은 칸 → 크게 본 막대로 펼쳐지는 면
  const fan = new THREE.BufferGeometry();
  const gx = X0 + (LEN * SHARE) / 100;
  fan.setAttribute('position', new THREE.BufferAttribute(new Float32Array([X0, Y + 0.09, Z, gx, Y + 0.09, Z, -X0, BY - 0.19, BZ + 0.17, X0, BY - 0.19, BZ + 0.17]), 3));
  fan.setIndex([0, 1, 2, 0, 2, 3]);
  fan.computeVertexNormals();
  const fanM = new THREE.MeshBasicMaterial({ color: 0x3fbf6a, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
  const fanMesh = new THREE.Mesh(fan, fanM);
  fanMesh.renderOrder = 2;
  big.add(fanMesh);
  const names = tagSheet(
    [
      { text: L.zoom!, pos: [-0.62, BY + 0.24, BZ + 0.1], color: 0x3fbf6a },
      { text: `${L.solar} · ${D.over}`, pos: [-0.62, BY, BZ + 0.15], color: 0xffc628 },
      { text: D.half, pos: [0, BY + 0.24, BZ + 0.15], color: D_COLOR }
    ],
    0.06
  );
  big.add(names);
  const found = tagSheet([{ text: `${L.renew} 약 9.7%`, pos: [X0 + 0.42, 0.035, Z + 0.33], color: 0x3fbf6a }], 0.06);
  g.add(found);
  SMALL.bag.add(L.all!, W(0.42, 0.035, Z + 0.33), { yaw: s.yaw, color: D_COLOR });
  SMALL.bag.add(D.source, W(0, 0.6, BZ + 0.2), { yaw: s.yaw, color: D_COLOR });

  // ── 상태: 0 어림하기 · 1 태양광 고르기 · 2 끝 ──
  let st = 0;
  let guess = 50;
  let k = 0;
  let sk = 0;
  let gk = 50;
  let sl: { el: HTMLElement; set(v: number): void } | null = null;
  let part: HTMLElement | null = null;
  let seg: Seg | null = null;
  let go: HTMLButtonElement | null = null;

  const paint = (): void => {
    if (part) part.style.display = st >= 1 ? '' : 'none';
    if (sl) sl.el.style.display = st >= 1 ? 'none' : '';
    if (go) go.style.display = st >= 1 ? 'none' : '';
  };
  const check = (): void => {
    if (st) return;
    const tol = lab.easy ? 3 : 1;
    if (guess > SHARE + tol) lab.res?.set('bad', fill(D.badHigh, { 수: guess }));
    else if (guess < SHARE - tol) lab.res?.set('bad', fill(D.badLow, { 수: guess }));
    else {
      st = 1;
      lab.res?.set('info', D.found);
      paint();
    }
  };
  const pick = (i: number): void => {
    if (st < 1) return;
    if (i === 0) {
      st = 1;
      lab.res?.set('bad', D.badPart);
    } else {
      st = 2;
      lab.demoing = false;
      lab.res?.set('ok', D.success);
    }
  };
  const lab: Lab = new Lab(c, s, {
    text: STATIONS['renew-korea'],
    exp: D,
    notes: [],
    view: { pos: W(0, 1.45, 2.6), target: W(0, 0.45, 0) },
    bubbleY: top + 1.45,
    controls: (p) => {
      const q = p.slider({
        label: D.guess,
        min: 0,
        max: 50,
        step: 1,
        value: 50,
        ends: ['0%', '50%'],
        format: (v) => fill(D.guessN, { 수: v }),
        onInput: (v) => {
          lab.user();
          guess = v;
          lab.res?.set('', '');
        }
      });
      q.input.dataset.k = 'guess';
      sl = q;
      go = btn(D.check, 'check', () => (lab.user(), check()), 'mk-btn mk-btn-primary');
      addRow(p, go);
      const n0 = p.body.childElementCount;
      seg = pickSeg(p, D.part, D.parts, 'part', (i) => (lab.user(), pick(i)), -1);
      part = el('div');
      part.append(...[...p.body.children].slice(n0));
      p.body.appendChild(part);
    },
    level: () => {
      st = 0;
      lab.res?.set('', '');
      seg?.set(-1);
      paint();
    },
    reset: () => {
      st = 0;
      guess = 50;
      sl?.set(50);
      seg?.set(-1);
      paint();
    },
    demo: () => {
      for (let i = 1; i <= 8; i++) lab.after(0.4 + i * 0.22, () => ((guess = 50 - i * 5), sl?.set(guess)));
      lab.after(2.9, check);
      lab.after(5.4, () => (seg?.set(1), pick(1)));
    },
    exit: () => {
      sl = null;
      seg = null;
      go = null;
      part = null;
    }
  });
  tags.add(STATIONS['renew-korea'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: D_COLOR });

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      // 전시 모습에서는 답을 보이지 않고 어림 표시만 천천히 오간다
      const show = st >= 1;
      k = ease(k, show ? 1 : 0, d, 3);
      sk = ease(sk, st === 2 ? 1 : 0, d, 2.4);
      gk = ease(gk, lab.on ? guess : 27 + 22 * Math.sin(t * 0.5), d, lab.on ? 12 : 4);
      green.visible = found.visible = show;
      ticks.visible = !lab.on || lab.easy;
      mine.visible = st === 0;
      mineBar.scale.x = Math.max(0.001, (LEN * gk) / 100);
      tip.position.set((LEN * gk) / 100, 0.06, 0);
      big.visible = k > 0.03;
      big.scale.y = 1;
      big.position.y = (1 - k) * -0.08;
      fanM.opacity = 0.22 * k;
      solar.visible = sk > 0.02;
      solar.scale.x = Math.max(0.001, LEN * SOLAR * clamp01(sk));
      // 이름표 가운데 줄(태양광)은 칸이 다 찬 뒤에만
      names.geometry.setDrawRange(0, Infinity);
      if (sk < 0.9) hideOne(names, 1, true);
      else hideOne(names, 1, false);
    },
    dispose: () => lab.dispose()
  };
}

/** 한 판으로 합친 이름표(tagSheet) 가운데 i 번째만 숨기거나 보이기: 꼭짓점 넷을 한 점으로 모은다 */
function hideOne(m: THREE.Mesh, i: number, hide: boolean): void {
  const u = m.userData as { base?: Float32Array; hid?: boolean };
  if (u.hid === hide) return;
  u.hid = hide;
  const p = m.geometry.attributes.position as THREE.BufferAttribute;
  u.base ??= new Float32Array(p.array as Float32Array);
  for (let k = i * 4; k < i * 4 + 4; k++) {
    if (hide) p.setXYZ(k, 0, 0, 0);
    else p.setXYZ(k, u.base[k * 3]!, u.base[k * 3 + 1]!, u.base[k * 3 + 2]!);
  }
  p.needsUpdate = true;
}
