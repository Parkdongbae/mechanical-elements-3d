// arch-vs-beam 「보와 아치 견줌」 — 네모 받침 위에 같은 폭의 돌 보(왼쪽)와 돌 아치(오른쪽)를 나란히 둔 모형.
// 체험: 「폭」(1 · 2 · 4칸)을 고르고 「짐 얹기」. 보는 위가 눌리고(붉은 마주 보는 화살표) 아래가 당겨져요(푸른 벌어지는 화살표) —
//   보 아래쪽 당기는 힘 막대는 폭 1칸의 1 · 4 · 16배(체험용 숫자, B1-070). 4칸에서는 보 가운데 아래에 금이 간다(B1-068·B1-069).
//   아치는 붉은 화살표가 돌을 따라 받침으로 내려간다. 「받침 버팀」을 끄고 짐을 얹으면 받침이 조금 벌어지고 꼭대기가 내려앉는다(B1-122) — 무너지지 않는다.
//   보에 금이 가는 것과 받침을 버텨 아치가 서는 것을 둘 다 보면 성공 글. 보통은 까닭 고르기 카드에 답해야 한다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow3, el, resultLine, levelRow, infoInto, light, plinthFor, slotView, wedgeGeo, tag, askWhy, disposeTree, A_COLOR, ARCH_COLOR, PUSH, PULL } from '../common';
import { VSBEAM, STATIONS, UI, FORCE, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';

const D = VSBEAM;
/** 폭 1칸의 길이(모형 m)와 칸 수 */
const UNIT = 0.25;
const SPANS = [1, 2, 4];
const DEP = 0.26;
const POST_H = 0.34;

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
  const BX = -0.64;
  const AX = 0.64;
  const zf = DEP / 2 + 0.05;
  let model = new THREE.Group();
  g.add(model);
  // 움직이는 것들(다시 지을 때 함께 바뀐다)
  let beamL: THREE.Mesh | null = null;
  let beamR: THREE.Mesh | null = null;
  let crack: THREE.Mesh | null = null;
  let archStones: THREE.Mesh[] = [];
  let abuts: THREE.Mesh[] = [];
  let braces: THREE.Mesh[] = [];
  let beamLoad: THREE.Mesh | null = null;
  let archLoad: THREE.Mesh | null = null;
  const pushA: Arrow3[] = [];
  const pullA: Arrow3[] = [];
  const archA: Arrow3[] = [];
  const thrA: Arrow3[] = [];
  let span = UNIT;
  let rA = 0.3;
  const TH = 0.09;
  const archY = POST_H;

  const rebuild = (n: number): void => {
    disposeTree(model);
    model = new THREE.Group();
    g.add(model);
    pushA.length = pullA.length = archA.length = thrA.length = 0;
    span = UNIT * n;
    // ── 돌 보: 기둥 둘 + 보(반쪽 둘 — 금이 갈 때 가운데가 조금 처진다) ──
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, POST_H, DEP), M.stoneDark);
      p.position.set(BX + sx * (span / 2 + 0.05), POST_H / 2, 0);
      model.add(p);
    }
    const half = span / 2 + 0.1;
    const mkHalf = (sx: number): THREE.Mesh => {
      const geo = new THREE.BoxGeometry(half, 0.07, DEP);
      geo.translate((sx * half) / 2, 0.035, 0);
      const m = new THREE.Mesh(geo, M.stone);
      m.position.set(BX, POST_H, 0);
      model.add(m);
      return m;
    };
    beamL = mkHalf(-1);
    beamR = mkHalf(1);
    crack = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.05), new THREE.MeshBasicMaterial({ color: 0x1b120b }));
    crack.position.set(BX, POST_H + 0.025, DEP / 2 + 0.002);
    crack.visible = false;
    model.add(crack);
    for (const sx of [-1, 1]) {
      const p = new Arrow3(M.push, 0.008);
      p.set(new THREE.Vector3(BX + sx * Math.max(0.16, span * 0.4), POST_H + 0.06, zf), new THREE.Vector3(BX + sx * 0.03, POST_H + 0.06, zf));
      model.add(p.group);
      pushA.push(p);
      const q = new Arrow3(M.pull, 0.008);
      q.set(new THREE.Vector3(BX + sx * 0.03, POST_H + 0.012, zf), new THREE.Vector3(BX + sx * Math.max(0.16, span * 0.4), POST_H + 0.012, zf));
      model.add(q.group);
      pullA.push(q);
    }
    beamLoad = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, DEP - 0.06), M.stoneDark);
    beamLoad.position.set(BX, POST_H + 0.11, 0);
    model.add(beamLoad);
    // ── 아치: 받침 둘 + 쐐기 꼴 돌(폭에 맞춘 반원) ──
    rA = Math.max(0.12, span / 2);
    const nS = n >= 4 ? 9 : n >= 2 ? 7 : 5;
    const st = Math.PI / nS;
    archStones = [];
    for (let i = 0; i < nS; i++) {
      const a0 = Math.PI - (i + 1) * st;
      const m = new THREE.Mesh(wedgeGeo(rA, rA + TH, a0, a0 + st, DEP, 0.01, 4), i === (nS - 1) / 2 ? M.stoneLight : M.stone);
      m.position.set(AX, archY, 0);
      m.userData.mid = a0 + st / 2;
      model.add(m);
      archStones.push(m);
    }
    abuts = [];
    braces = [];
    for (const sx of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, POST_H, DEP), M.stoneDark);
      b.position.set(AX + sx * (rA + 0.05), POST_H / 2, 0);
      model.add(b);
      abuts.push(b);
      // 받침 버팀(바깥에 붙인 비스듬한 돌)
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.lineTo(0.16, 0);
      sh.lineTo(0.02, POST_H);
      sh.lineTo(0, POST_H);
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: DEP, bevelEnabled: false });
      geo.translate(0, 0, -DEP / 2);
      const w = new THREE.Mesh(geo, M.stone);
      w.scale.x = sx;
      w.position.set(AX + sx * (rA + 0.11), 0, 0);
      model.add(w);
      braces.push(w);
    }
    archLoad = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, DEP - 0.06), M.stoneDark);
    archLoad.position.set(AX, archY + rA + TH + 0.04, 0);
    model.add(archLoad);
    // 아치의 힘의 길(붉은 화살표 — 짐에서 돌을 따라 받침으로)
    const rm = rA + TH / 2;
    const a0 = new Arrow3(M.push, 0.008);
    a0.set(new THREE.Vector3(AX, archY + rA + TH + 0.12, zf), new THREE.Vector3(AX, archY + rm + 0.02, zf));
    model.add(a0.group);
    archA.push(a0);
    for (const sx of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 4; k++) {
        const a = Math.PI / 2 - sx * (k * Math.PI) / 8;
        pts.push(new THREE.Vector3(AX + Math.cos(a) * rm, archY + Math.sin(a) * rm, zf));
      }
      pts.push(new THREE.Vector3(AX + sx * rm, archY - 0.14, zf));
      for (let k = 0; k < pts.length - 1; k++) {
        const a = new Arrow3(M.push, 0.007);
        a.set(pts[k]!.clone().lerp(pts[k + 1]!, 0.1), pts[k]!.clone().lerp(pts[k + 1]!, 0.92));
        model.add(a.group);
        archA.push(a);
      }
      // 옆으로 미는 힘(아치 발 → 바깥)과 받침이 버티는 힘(바깥 → 안): 마주 보는 붉은 화살표
      const t1 = new Arrow3(M.push, 0.009);
      t1.set(new THREE.Vector3(AX + sx * (rA + 0.0), POST_H - 0.06, zf + 0.02), new THREE.Vector3(AX + sx * (rA + 0.1), POST_H - 0.06, zf + 0.02));
      const t2 = new Arrow3(M.push, 0.009);
      t2.set(new THREE.Vector3(AX + sx * (rA + 0.32), POST_H - 0.06, zf + 0.02), new THREE.Vector3(AX + sx * (rA + 0.14), POST_H - 0.06, zf + 0.02));
      model.add(t1.group, t2.group);
      thrA.push(t1, t2);
    }
    // 이름표(모형 앞)
    const L = D.labels;
    const mk = (text: string, col: number, px: number, py: number): void => {
      const m = tag(text, 0.05, col);
      m.position.set(px, py, zf + 0.02);
      model.add(m);
    };
    mk(L.beam, ARCH_COLOR, BX, POST_H - 0.12);
    mk(L.arch, ARCH_COLOR, AX, archY + rA + TH + 0.24);
    mk(L.abut, ARCH_COLOR, AX - rA - 0.05, POST_H * 0.35);
    tPush = tag(FORCE.push, 0.045, PUSH);
    tPush.position.set(BX, POST_H + 0.2, zf + 0.02);
    tPull = tag(FORCE.pull, 0.045, PULL);
    tPull.position.set(BX, POST_H - 0.05, zf + 0.04);
    tLoad = tag(L.load, 0.045, ARCH_COLOR);
    tLoad.position.set(BX - 0.17, POST_H + 0.12, zf + 0.02);
    model.add(tPush, tPull, tLoad);
  };
  let tPush: THREE.Mesh | null = null;
  let tPull: THREE.Mesh | null = null;
  let tLoad: THREE.Mesh | null = null;
  rebuild(1);
  light(c, W(0, 3.6, 1.7), W(0, 0.4, 0), { intensity: 150, angle: 0.42 });

  // ── 체험 상태 ──
  let easy = true;
  let width = 0;
  let loaded = false;
  let brace = true;
  let sawBeam = false;
  let sawArch = false;
  let demo = false;
  let demoT = 0;
  let loadK = 0;
  let res: ReturnType<typeof resultLine> | null = null;
  let bar: { set(k: number, text?: string): void } | null = null;
  let barWhy: HTMLElement | null = null;
  let askBox: HTMLElement | null = null;
  let ask: (() => void) | null = null;
  let loadBtn: HTMLButtonElement | null = null;
  let braceBtn: HTMLButtonElement | null = null;
  let widthSeg: { set(i: number): void } | null = null;
  let steps: HTMLElement | null = null;
  const mult = (): number => SPANS[width]! * SPANS[width]!;
  const paint = (): void => {
    if (loadBtn) loadBtn.textContent = loaded ? D.exp.unload : D.exp.load;
    if (braceBtn) {
      braceBtn.textContent = brace ? D.exp.braceOn : D.exp.braceOff;
      braceBtn.classList.toggle('ar-on', brace);
    }
    bar?.set(loaded ? mult() / 16 : 0, loaded ? fill(D.exp.bar, { 배: mult() }) : '');
    if (barWhy) barWhy.textContent = easy && loaded && width > 0 ? D.exp.barWhy : '';
    if (steps) steps.textContent = [sawBeam ? `✓ ${D.exp.stepBeam}` : '', sawArch ? `✓ ${D.exp.stepArch}` : ''].filter(Boolean).join('  ');
  };
  const check = (): void => {
    if (!res) return;
    ask?.();
    ask = null;
    // 받침 버팀을 끈 채 짐을 얹으면, 앞서 성공했더라도 아치가 서지 못하는 모습을 먼저 보여 준다
    if (sawBeam && sawArch && !(loaded && !brace)) {
      res.set('ok', D.exp.success);
      paint();
      return;
    }
    if (!loaded) {
      res.set('', '');
      return;
    }
    if (!brace) {
      if (easy) res.set('bad', D.exp.failBrace);
      else {
        res.set('bad', D.exp.failBrace.split('.')[0] + '.');
        if (askBox)
          ask = askWhy(askBox, D.exp.askBrace, () => {
            res?.set('info', D.exp.failBrace);
          });
      }
      return;
    }
    sawArch = true;
    if (width === 2) {
      const done = (): void => {
        sawBeam = true;
        check();
      };
      if (easy) {
        res.set('bad', D.exp.failBeam);
        sawBeam = true;
        if (sawArch && sawBeam) setTimeout(() => res?.set('ok', D.exp.success), 1400);
      } else if (!sawBeam) {
        res.set('info', D.exp.stepBeam);
        if (askBox) ask = askWhy(askBox, D.exp.askBeam, done);
      } else check();
    } else res.set('info', D.exp.stepArch);
    paint();
  };
  const exp = new Exp({
    title: D.title,
    line: D.line,
    desc: D.desc,
    // 폭 4칸의 보와 아치가 함께 들어오게 조금 물러선다
    view: slotView(s, top, 3.1, 1.25),
    orbit: [1.0, 5],
    build: (_x: ExperienceCtx, p) => {
      easy = true;
      width = 0;
      loaded = false;
      brace = true;
      sawBeam = sawArch = false;
      rebuild(1);
      levelRow(p, D.exp.easy, D.exp.normal, (e) => {
        easy = e;
        sawBeam = sawArch = false;
        check();
        paint();
      });
      p.text(D.exp.how);
      p.body.appendChild(el('div', 'ar-sec', D.exp.width));
      widthSeg = p.choices(D.exp.widths, (i) => {
        demo = false;
        width = i;
        rebuild(SPANS[i]!);
        check();
        paint();
      });
      const row = el('div', 'ar-row');
      loadBtn = el('button', 'mk-btn mk-btn-primary', D.exp.load);
      loadBtn.type = 'button';
      loadBtn.dataset.k = 'load';
      loadBtn.addEventListener('click', () => {
        demo = false;
        loaded = !loaded;
        check();
        paint();
      });
      braceBtn = el('button', 'mk-btn', D.exp.braceOn);
      braceBtn.type = 'button';
      braceBtn.dataset.k = 'brace';
      braceBtn.addEventListener('click', () => {
        demo = false;
        brace = !brace;
        check();
        paint();
      });
      row.append(loadBtn, braceBtn);
      p.body.appendChild(row);
      bar = p.meter(D.exp.bar.split(' · ')[0]!);
      barWhy = el('p', 'mk-exp-note');
      p.body.appendChild(barWhy);
      steps = el('p', 'ar-count');
      p.body.appendChild(steps);
      askBox = el('div');
      p.body.appendChild(askBox);
      res = resultLine(p.body);
      const row2 = el('div', 'ar-row');
      const dm = el('button', 'mk-btn', UI.demo);
      dm.type = 'button';
      dm.dataset.k = 'demo';
      dm.addEventListener('click', () => {
        demo = true;
        demoT = 0;
        sawBeam = sawArch = false;
        res?.set('info', D.exp.demo);
      });
      row2.appendChild(dm);
      p.body.appendChild(row2);
      paint();
    },
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'));
      p.body.appendChild(n);
      infoInto(p, STATIONS[D.id], A_COLOR);
    },
    exit: () => {
      demo = false;
      loaded = false;
      brace = true;
      ask?.();
      ask = null;
      res = null;
      askBox = null;
      loadBtn = braceBtn = null;
      steps = barWhy = null;
      bar = null;
      widthSeg = null;
      width = 0;
      rebuild(1);
    }
  });
  c.kit.station({ id: D.id, title: D.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.3, verb: UI.look, experience: exp, desc: D.desc });
  tags.add(D.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });
  tags.add(D.part, W(0, -0.4, 0.815), { yaw: s.yaw, color: A_COLOR });
  return {
    update(dt, t) {
      if (demo) {
        demoT += dt;
        // 1칸 → 4칸에서 짐 → 받침 버팀 켜고 아치 보기
        const step = Math.floor(demoT / 1.6);
        if (step === 0 && width !== 0) {
          width = 0;
          rebuild(1);
          widthSeg?.set(0);
        }
        if (step === 1 && width !== 2) {
          width = 2;
          rebuild(4);
          widthSeg?.set(2);
        }
        loaded = step >= 1;
        brace = true;
        if (step >= 3) {
          demo = false;
          sawBeam = sawArch = true;
          res?.set('ok', D.exp.success);
        }
        paint();
      }
      loadK += ((loaded ? 1 : 0) - loadK) * Math.min(1, dt * 5);
      const crackOn = loaded && width === 2;
      const sag = crackOn ? 0.035 * loadK : 0.004 * loadK * SPANS[width]!;
      const half = span / 2 + 0.1;
      if (beamL && beamR) {
        // 반쪽마다 바깥 기둥 위 끝을 축으로 조금 돈다
        for (const [m, sx] of [
          [beamL, -1],
          [beamR, 1]
        ] as const) {
          const th = sx * sag;
          const px = BX + sx * half;
          const py = POST_H + 0.07;
          m.rotation.z = th;
          m.position.x = px - (Math.cos(th) * (px - BX) - Math.sin(th) * (py - POST_H)) + 0;
          m.position.y = py - (Math.sin(th) * (px - BX) + Math.cos(th) * (py - POST_H));
        }
      }
      if (crack) {
        crack.visible = crackOn && loadK > 0.5;
        crack.position.y = POST_H + 0.02 - sag * half;
      }
      if (beamLoad) {
        beamLoad.visible = loaded;
        beamLoad.position.y = POST_H + 0.11 - sag * half + (1 - loadK) * 0.15;
      }
      if (archLoad) {
        archLoad.visible = loaded;
        archLoad.position.y = archY + rA + TH + 0.04 + (1 - loadK) * 0.15 - (!brace ? 0.04 * loadK : 0);
      }
      const k = loaded ? 1 : 0;
      const pulse = 1 + 0.12 * Math.sin(t * 5);
      for (const a of [...pushA, ...pullA]) a.visible = k > 0 && loadK > 0.6;
      for (const a of pushA) a.group.scale.setScalar(1);
      if (tPush) tPush.visible = loaded && loadK > 0.6;
      if (tPull) tPull.visible = loaded && loadK > 0.6;
      if (tLoad) tLoad.visible = loaded;
      archA.forEach((a, j) => {
        a.visible = loaded && brace && loadK > 0.6;
        const sc = 1 + 0.12 * Math.sin(t * 5 - j * 0.7);
        a.group.scale.setScalar(sc);
        a.group.position.set(0, 0, 0);
      });
      void pulse;
      thrA.forEach((a) => (a.visible = loaded && brace && loadK > 0.6));
      // 받침 버팀이 꺼지면 짐을 얹을 때 받침이 조금 벌어지고 꼭대기가 내려앉는다(무너지지 않음)
      const spread = !brace ? 0.03 * loadK : 0;
      abuts.forEach((m, j) => (m.position.x = AX + (j ? 1 : -1) * (rA + 0.05 + spread)));
      braces.forEach((m, j) => (m.visible = brace) && (m.position.x = AX + (j ? 1 : -1) * (rA + 0.11)));
      archStones.forEach((m) => {
        const a = m.userData.mid as number;
        const side = Math.cos(a);
        m.position.x = AX + Math.sign(side) * spread * Math.min(1, Math.abs(side) * 3);
        m.position.y = archY - (1 - Math.abs(side)) * spread * 1.4;
      });
    }
  };
}
