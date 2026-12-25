// arch-chain 「줄을 거꾸로 세우면 아치」 — 네모 받침 위의 나무 걸이(기둥 둘 + 가로대 + 매다는 두 점)와 사슬, 그 아래 반원 아치 돌.
// 체험: 「두 점의 간격」을 고르고 「줄 매달기」 → 늘어진 곡선에 당기는 힘(푸른 벌어지는 화살표, B1-109) → 「뒤집기」 → 곡선이 뒤집혀 서고
//   누르는 힘(붉은 마주 보는 화살표)이 된다. 「아치 두께」(얇게 · 보통 · 두껍게)를 바꿔 뒤집은 곡선이 돌 두께 안에 드는지 본다(B1-110).
//   벗어나면 알림만(B1-111 — 무너지는 장면 없음). 쉬움은 곡선이 돌 안에 들면 초록 표시. 「시범 보기」는 매달기 → 뒤집기 → 두껍게로 성공 글.
// 곡선은 매단 사슬 꼴(코사인 쌍곡선)을 쓰고, 반원 아치의 가운데 둘레와 견준다(체험용 계산 — 꼴이 같으면 간격과 상관없이 결과가 같다).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow3, el, resultLine, levelRow, infoInto, light, plinthFor, slotView, wedgeGeo, tag, disposeTree, smooth, A_COLOR, ARCH_COLOR, PUSH, PULL, OK_GREEN } from '../common';
import { CHAIN, STATIONS, UI, FORCE } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';

const D = CHAIN;
const DEP = 0.24;
/** 두 점의 간격별 반지름(모형 m) */
const RADII = [0.24, 0.32, 0.4];
/** 두께(반지름에 대한 비) */
const THICKS = [0.1, 0.18, 0.3];
const LINKS = 31;
const BASE = 0.06;
const BAR_Y = 1.05;

/** 매단 사슬 꼴: 간격 2R, 처짐 R 일 때 a(cosh(1/a) − 1) = 1 의 a(반지름 1 기준) */
const CAT_A = (() => {
  let lo = 0.3;
  let hi = 2;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (m * (Math.cosh(1 / m) - 1) > 1) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
})();
/** 반지름 1 기준 처짐 함수(가운데 0, 양 끝 1) */
const sagAt = (u: number): number => CAT_A * (Math.cosh(u / CAT_A) - 1);
/** 뒤집은 곡선이 가운데 둘레(반지름 1)에서 가장 많이 벗어나는 양 */
const MAX_DEV = (() => {
  let m = 0;
  for (let i = 0; i <= 200; i++) {
    const u = -1 + (2 * i) / 200;
    const y = 1 - sagAt(u);
    m = Math.max(m, Math.abs(Math.hypot(u, y) - 1));
  }
  return m;
})();

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowA);
  const M = c.M;
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const W = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];
  // 나무 걸이(움직이지 않음)
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, BAR_Y, 0.05), M.woodDark);
    p.position.set(sx * 0.62, BAR_Y / 2, -0.16);
    g.add(p);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.05, 0.06), M.wood);
  bar.position.set(0, BAR_Y, -0.16);
  g.add(bar);
  // 사슬 고리(한 번에 그리기)
  const linkMat = c.P.get('arch:chainLink', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x222222, roughness: 0.45, metalness: 0.2 }));
  const links = new THREE.InstancedMesh(new THREE.TorusGeometry(0.014, 0.0045, 5, 10), linkMat, LINKS);
  links.position.z = -0.16 + 0.0;
  g.add(links);
  const linkRed = new THREE.Color(PUSH);
  const linkBlue = new THREE.Color(PULL);
  const pegs: THREE.Mesh[] = [];
  for (let k = 0; k < 2; k++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8), M.iron);
    m.rotation.x = Math.PI / 2;
    g.add(m);
    pegs.push(m);
  }
  // 아치 돌(간격·두께에 따라 다시 짓는다)
  let arch = new THREE.Group();
  g.add(arch);
  const inMat = new THREE.MeshStandardMaterial({ color: OK_GREEN, emissive: OK_GREEN, emissiveIntensity: 0.9, transparent: true, opacity: 0.0, depthWrite: false });
  // 힘 화살표(양 끝)
  const endA: Arrow3[] = [new Arrow3(M.pull, 0.008), new Arrow3(M.pull, 0.008)];
  for (const a of endA) g.add(a.group);
  const L = D.labels;
  const tChain = tag(L.chain, 0.05, ARCH_COLOR);
  const tCurve = tag(L.hang, 0.05, PULL);
  const tFlip = tag(L.flip, 0.05, PUSH);
  const tArch = tag(L.arch, 0.05, ARCH_COLOR);
  const tPull = tag(FORCE.pull, 0.045, PULL);
  const tPush = tag(FORCE.push, 0.045, PUSH);
  for (const m of [tChain, tCurve, tFlip, tArch, tPull, tPush]) {
    m.visible = false;
    g.add(m);
  }
  light(c, W(0, 3.6, 1.6), W(0, 0.5, 0), { intensity: 150, angle: 0.42 });

  // ── 상태 ──
  let gap = 1;
  let thick = 1;
  let hung = false;
  let flipped = false;
  let hangK = 0;
  let flipK = 0;
  let easy = true;
  let demo = false;
  let demoT = 0;
  let res: ReturnType<typeof resultLine> | null = null;
  let mark: HTMLElement | null = null;
  let flipBtn: HTMLButtonElement | null = null;
  let gapSeg: { set(i: number): void } | null = null;
  let thickSeg: { set(i: number): void } | null = null;
  const R = (): number => RADII[gap]!;
  const inside = (): boolean => MAX_DEV <= THICKS[thick]! / 2;

  const rebuildArch = (): void => {
    disposeTree(arch);
    arch = new THREE.Group();
    g.add(arch);
    const r = R();
    const t = THICKS[thick]! * r;
    const n = 9;
    const st = Math.PI / n;
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI - (i + 1) * st;
      const m = new THREE.Mesh(wedgeGeo(r - t / 2, r + t / 2, a0, a0 + st, DEP, 0.012, 5), i === 4 ? M.stoneLight : M.stone);
      m.position.set(0, BASE, 0);
      arch.add(m);
    }
    // 돌 안이 초록으로 빛나는 판(쉬움 — 곡선이 돌 안에 들 때)
    const band = new THREE.Mesh(wedgeGeo(r - t / 2 + 0.003, r + t / 2 - 0.003, 0, Math.PI, 0.004, 0, 36, false), inMat);
    band.position.set(0, BASE, DEP / 2 + 0.004);
    arch.add(band);
    for (const sx of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(t + 0.06, BASE, DEP), M.stoneDark);
      b.position.set(sx * r, BASE / 2, 0);
      arch.add(b);
    }
  };
  rebuildArch();

  /** 고리 자리: 매단 꼴(f = 0)과 뒤집어 선 꼴(f = 1) 사이 */
  const linkPos = (u: number, f: number, k: number): THREE.Vector3 => {
    const r = R();
    const hang = BAR_Y - 0.03 - r * sagAt(u) * k;
    const stand = BASE + r * (1 - sagAt(u));
    return new THREE.Vector3(u * r, hang + (stand - hang) * f, 0);
  };
  const tmp = new THREE.Object3D();
  const paint = (): void => {
    if (flipBtn) flipBtn.disabled = !hung;
    if (mark) {
      mark.textContent = flipped && easy ? (inside() ? `✓ ${D.exp.inside}` : D.exp.outside) : '';
      mark.style.color = inside() ? '#3fbf6a' : '#e8553c';
    }
  };
  const judge = (): void => {
    if (!res) return;
    if (!flipped) {
      res.set(hung ? 'info' : '', hung ? D.exp.hangTip : '');
      return;
    }
    if (inside()) res.set('ok', D.exp.success);
    else res.set('bad', D.exp.fail);
  };
  const exp = new Exp({
    title: D.title,
    line: D.line,
    desc: D.desc,
    view: slotView(s, top, 2.1, 0.9),
    orbit: [1.0, 4.5],
    build: (_x: ExperienceCtx, p) => {
      easy = true;
      hung = flipped = false;
      gap = 1;
      thick = 1;
      rebuildArch();
      levelRow(p, D.exp.easy, D.exp.normal, (e) => {
        easy = e;
        paint();
      });
      p.text(D.exp.how);
      p.body.appendChild(el('div', 'ar-sec', D.exp.gap));
      gapSeg = p.choices(D.exp.gaps, (i) => {
        demo = false;
        gap = i;
        rebuildArch();
        judge();
        paint();
      }, 1);
      const row = el('div', 'ar-row');
      const hb = el('button', 'mk-btn mk-btn-primary', D.exp.hang);
      hb.type = 'button';
      hb.dataset.k = 'hang';
      hb.addEventListener('click', () => {
        demo = false;
        hung = true;
        flipped = false;
        judge();
        paint();
      });
      flipBtn = el('button', 'mk-btn', D.exp.flip);
      flipBtn.type = 'button';
      flipBtn.dataset.k = 'flip';
      flipBtn.addEventListener('click', () => {
        demo = false;
        if (!hung) {
          res?.set('info', D.exp.needHang);
          return;
        }
        flipped = !flipped;
        judge();
        paint();
      });
      row.append(hb, flipBtn);
      p.body.appendChild(row);
      p.body.appendChild(el('div', 'ar-sec', D.exp.thick));
      thickSeg = p.choices(D.exp.thicks, (i) => {
        demo = false;
        thick = i;
        rebuildArch();
        judge();
        paint();
      }, 1);
      mark = el('p', 'ar-count');
      p.body.appendChild(mark);
      res = resultLine(p.body);
      const row2 = el('div', 'ar-row');
      const dm = el('button', 'mk-btn', UI.demo);
      dm.type = 'button';
      dm.dataset.k = 'demo';
      dm.addEventListener('click', () => {
        demo = true;
        demoT = 0;
        hung = flipped = false;
        thick = 1;
        thickSeg?.set(1);
        rebuildArch();
        res?.set('info', D.exp.demo);
      });
      row2.appendChild(dm);
      p.body.appendChild(row2);
      paint();
    },
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('exp'));
      p.body.appendChild(n);
      infoInto(p, STATIONS[D.id], A_COLOR);
    },
    exit: () => {
      demo = false;
      hung = flipped = false;
      res = null;
      mark = null;
      flipBtn = null;
      gapSeg = thickSeg = null;
      gap = 1;
      thick = 1;
      rebuildArch();
    }
  });
  void gapSeg;
  c.kit.station({ id: D.id, title: D.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.5, verb: UI.look, experience: exp, desc: D.desc });
  tags.add(D.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });
  tags.add(D.part, W(0, -0.4, 0.815), { yaw: s.yaw, color: A_COLOR });
  return {
    update(dt, t) {
      if (demo) {
        demoT += dt;
        if (demoT > 0.4 && !hung) {
          hung = true;
          judge();
        }
        if (demoT > 2.6 && !flipped) {
          flipped = true;
          judge();
        }
        if (demoT > 4.6 && thick !== 2) {
          thick = 2;
          thickSeg?.set(2);
          rebuildArch();
          judge();
        }
        if (demoT > 5.4) {
          demo = false;
          res?.set('ok', D.exp.success);
        }
        paint();
      }
      hangK += ((hung ? 1 : 0) - hangK) * Math.min(1, dt * 3);
      flipK += Math.sign((flipped ? 1 : 0) - flipK) * Math.min(Math.abs((flipped ? 1 : 0) - flipK), dt * 0.8);
      const f = smooth(0, 1, flipK);
      const r = R();
      links.visible = hangK > 0.02;
      for (let i = 0; i < LINKS; i++) {
        const u = -1 + (2 * i) / (LINKS - 1);
        const p = linkPos(u, f, hangK);
        const q = linkPos(Math.min(1, u + 0.02), f, hangK);
        tmp.position.set(p.x, p.y, 0);
        tmp.rotation.set(i % 2 ? Math.PI / 2 : 0, 0, Math.atan2(q.y - p.y, q.x - p.x));
        tmp.updateMatrix();
        links.setMatrixAt(i, tmp.matrix);
        links.setColorAt(i, f > 0.5 ? linkRed : linkBlue);
      }
      links.instanceMatrix.needsUpdate = true;
      if (links.instanceColor) links.instanceColor.needsUpdate = true;
      links.position.z = -0.16 * (1 - f) + (DEP / 2 + 0.03) * f;
      // 매다는 두 점(가로대 아래 → 뒤집으면 아치 발)
      pegs.forEach((m, j) => {
        const sx = j ? 1 : -1;
        m.position.set(sx * r, BAR_Y - 0.03, -0.16);
      });
      // 양 끝 화살표: 매단 곡선 = 끝에서 바깥으로 당겨요(벌어짐) · 뒤집은 곡선 = 끝에서 안으로 눌려요(마주 봄)
      const show = hangK > 0.6 && (f < 0.05 || f > 0.95);
      endA.forEach((a, j) => {
        const sx = j ? 1 : -1;
        a.visible = show;
        if (!show) return;
        if (f < 0.5) {
          a.setMat(M.pull);
          const p0 = linkPos(sx * 0.82, 0, 1);
          const p1 = linkPos(sx * 1.0, 0, 1);
          const d = p1.clone().sub(p0).normalize();
          a.set(new THREE.Vector3(p1.x, p1.y, -0.16 + 0.04), new THREE.Vector3(p1.x + d.x * 0.14, p1.y + d.y * 0.14, -0.16 + 0.04));
        } else {
          a.setMat(M.push);
          const p0 = linkPos(sx * 0.8, 1, 1);
          const p1 = linkPos(sx * 1.0, 1, 1);
          const d = p0.clone().sub(p1).normalize();
          const zf = DEP / 2 + 0.06;
          a.set(new THREE.Vector3(p1.x - d.x * 0.14, p1.y - d.y * 0.14 + 0.02, zf), new THREE.Vector3(p1.x + d.x * 0.02, p1.y + d.y * 0.02 + 0.02, zf));
        }
      });
      tChain.visible = hangK > 0.5 && f < 0.05;
      tChain.position.set(-0.4, BAR_Y + 0.08, -0.12);
      tCurve.visible = hangK > 0.5 && f < 0.05;
      tCurve.position.set(0, BAR_Y - 0.03 - r * 1.0 - 0.07, -0.1);
      tPull.visible = tCurve.visible;
      tPull.position.set(r + 0.18, BAR_Y - 0.12, -0.1);
      tFlip.visible = f > 0.95;
      tFlip.position.set(0, BASE + r + THICKS[thick]! * r * 0.5 + 0.1, DEP / 2 + 0.05);
      tPush.visible = f > 0.95;
      tPush.position.set(r + 0.2, BASE + 0.12, DEP / 2 + 0.05);
      tArch.visible = !tChain.visible || f > 0.95;
      tArch.position.set(-r - 0.12, BASE + r * 0.85, DEP / 2 + 0.05);
      inMat.opacity = flipped && easy && inside() && f > 0.95 ? 0.35 + 0.15 * Math.sin(t * 4) : 0;
    }
  };
}
