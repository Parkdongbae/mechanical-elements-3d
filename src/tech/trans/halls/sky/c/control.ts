// sky-control 「세 축으로 조종해요」 — 둥근 받침 위, 무게 중심(공 이음)에 얹힌 가벼운 비행기 모형이 세 축(키놀이·옆놀이·빗놀이)으로 돈다.
//   앞쪽엔 조종간(앞뒤 = 승강타, 좌우 = 도움날개 또는 날개 비틀기)과 발판(방향타). 손잡이를 돌리면 조종면이 꺾이고 비행기가 그 축으로 돈다.
//   꺾는 방향(물리): 승강타 올림 → 꼬리가 내려가 머리가 들림 / 오른쪽 도움날개 위·왼쪽 아래 → 오른쪽으로 기움 / 방향타 오른쪽 → 머리가 오른쪽.
// 체험: 목표 움직임(머리 들기 → 오른쪽으로 기울이기 → 머리 왼쪽으로 돌리기)에 맞는 조종면을 골라 「이 조종으로 맞추기」.
//   틀린 조종은 실제로 다른 축으로 도는 모습과 까닭 글을 보인다(키놀이·옆놀이·빗놀이 · 방향 반대). 각도는 체험용 숫자(화면에 쓰지 않는다).
// 그리기: 정적(받침 기둥·공·조종대·이름표)은 묶음, 움직이는 건 비행기 부분(몸·날개 둘·도움날개 둘·꼬리·승강타·방향타)과 축 막대 셋·조종간·발판 둘.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, el, resultLine, levelRow, infoInto, light, plinthFor, rod, slotView, B_COLOR, C_COLOR } from '../common';
import { CONTROL, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { bake, follow, box, cyl, ensureBCss } from '../b/kit';

const C = CONTROL;
const E = C.exp;
const D2R = Math.PI / 180;
type Ax = 0 | 1 | 2; // 0 키놀이 · 1 옆놀이 · 2 빗놀이
const AXC = [0x4fc0e8, 0x4fd08a, 0xffa040];
const PIV = 0.74; // 공 이음 높이(받침 윗면 위)
const PS = 1.3; // 비행기 크기

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowB);
  const M = c.M;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const W = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, y, z - lx * fx + lz * fz];

  // ───── 정적: 기둥 · 공 이음 받침 · 조종대 ─────
  const stat = new THREE.Group();
  stat.position.set(x, top, z);
  stat.rotation.y = s.yaw;
  c.statics.add(stat);
  stat.add(cyl(0.2, 0.04, M.steelDark, 20)).position.set(0, 0.02, 0);
  stat.add(cyl(0.035, PIV - 0.1, M.steel, 10)).position.set(0, (PIV - 0.1) / 2 + 0.04, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 16), M.steelDark);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, PIV - 0.12, 0);
  stat.add(ring);
  // 조종대(조종간 · 발판이 달림)
  const CX = 0.5;
  const CZ = 0.7;
  stat.add(box(0.5, 0.1, 0.3, M.woodDark, CX, 0.05, CZ));
  stat.add(box(0.5, 0.02, 0.3, M.wood, CX, 0.11, CZ));
  // 이름표(정적)
  tags.add(C.title, W(0, top + 2.15, 0.1), { yaw: s.yaw, color: C_COLOR });
  tags.add(C.labels.pitch, W(-0.15, top + PIV - 0.02, 1.2), { yaw: s.yaw, color: AXC[0]! });
  tags.add(C.labels.roll, W(1.1, top + PIV + 0.08, -0.1), { yaw: s.yaw, color: AXC[1]! });
  tags.add(C.labels.yaw, W(0.0, top + PIV + 1.08, 0), { yaw: s.yaw, color: AXC[2]! });
  tags.add(C.labels.elevator, W(-1.1, top + PIV - 0.3, 0.25), { yaw: s.yaw, color: B_COLOR });
  tags.add(C.labels.rudder, W(-1.05, top + PIV + 0.55, 0.0), { yaw: s.yaw, color: B_COLOR });
  tags.add(C.labels.aileron, W(-0.75, top + PIV - 0.22, 1.1), { yaw: s.yaw, color: B_COLOR });
  tags.add(C.labels.stick, W(CX + 0.5, top + 0.62, CZ + 0.15), { yaw: s.yaw, color: B_COLOR });
  tags.add(C.labels.pedal, W(CX - 0.3, top + 0.2, CZ + 0.32), { yaw: s.yaw, color: B_COLOR });
  tags.add(C.labels.cg, W(0.45, top + PIV - 0.5, 0.5), { yaw: s.yaw, color: 0xffffff });
  light(c, [x + fx * 2.3 + 0.6 * fz, 5.2, z + fz * 2.3 - 0.6 * fx], [x, top + 0.5, z], { intensity: 190, angle: 0.5 });

  // ───── 움직이는 것: 비행기 ─────
  const root = new THREE.Group();
  root.position.set(x, top, z);
  root.rotation.y = s.yaw;
  c.kit.root.add(root);
  // 비행기 한 벌(체험용 한 벌 + 체험 밖에서 보이는 합친 한 벌)
  const mkPlane = () => {
  const plane = new THREE.Group();
  plane.position.set(0, PIV, 0);
  plane.scale.setScalar(PS);
  plane.rotation.order = 'YZX';
  root.add(plane);
  // 몸통(앞 +x · 위 +y · 오른쪽 날개 +z): 원기둥 몸 · 코 · 지붕 · 꼬리 보
  const body = new THREE.Group();
  const fus = cyl(0.06, 0.8, M.alu, 12);
  fus.rotation.z = Math.PI / 2;
  fus.position.set(-0.02, 0, 0);
  body.add(fus);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 12), M.alu);
  nose.rotation.z = -Math.PI / 2;
  nose.position.set(0.46, 0, 0);
  body.add(nose);
  const cone2 = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 12), M.alu);
  cone2.rotation.z = Math.PI / 2;
  cone2.position.set(-0.57, 0, 0);
  body.add(cone2);
  const can = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), M.alu);
  can.scale.set(1.5, 0.8, 0.9);
  can.position.set(0.15, 0.05, 0);
  body.add(can);
  // 꼬리 고정판(수평·수직)
  body.add(box(0.14, 0.012, 0.56, M.cloth, -0.5, 0.0, 0));
  body.add(box(0.14, 0.2, 0.012, M.cloth, -0.5, 0.13, 0));
  bake(body);
  plane.add(body);
  // 날개 둘(맨 오른쪽 +z · 왼쪽 −z): 날개 뿌리에서 비틀림(날개 비틀기)
  const halves: THREE.Group[] = [];
  const ails: THREE.Group[] = [];
  const cables: THREE.Group[] = [];
  for (const sg of [1, -1]) {
    const h = new THREE.Group();
    h.position.set(0, 0.04, 0);
    h.add(box(0.26, 0.014, 0.74, M.cloth, 0.1, 0, sg * 0.37));
    bake(h);
    plane.add(h);
    halves.push(h);
    // 도움날개(날개 뒤끝 바깥): 경첩 x = −0.03
    const a = new THREE.Group();
    a.position.set(-0.03, 0.04, sg * 0.56);
    const am = box(0.09, 0.014, 0.3, M.clothRed, -0.045, 0, 0);
    a.add(am);
    plane.add(a);
    ails.push(a);
    // 날개 비트는 줄(날개 비틀기 모형에서만 보임)
    const cb = new THREE.Group();
    cb.position.set(0, 0.04, 0);
    cb.add(rod([0.0, -0.1, 0.0], [-0.03, 0.0, sg * 0.7], 0.006, M.steelDark, 4));
    cb.add(rod([0.0, -0.1, 0.0], [0.2, 0.0, sg * 0.7], 0.006, M.steelDark, 4));
    bake(cb);
    cb.visible = false;
    h.add(cb);
    cables.push(cb);
  }
  // 승강타(꼬리 수평판 뒤끝) · 방향타(수직판 뒤끝)
  const elev = new THREE.Group();
  elev.position.set(-0.57, 0, 0);
  elev.add(box(0.09, 0.012, 0.56, M.clothRed, -0.045, 0, 0));
  bake(elev);
  plane.add(elev);
  const rud = new THREE.Group();
  rud.position.set(-0.57, 0.13, 0);
  rud.add(box(0.09, 0.2, 0.012, M.clothRed, -0.045, 0, 0));
  bake(rud);
  plane.add(rud);
  return { plane, halves, ails, cables, elev, rud };
  };
  const { plane, halves, ails, cables, elev, rud } = mkPlane();
  const idleP = mkPlane();
  for (const cb of idleP.cables) cb.parent?.remove(cb);
  bake(idleP.plane);
  // 축 막대 셋(몸틀 기준): 키놀이 = 날개 방향(z) · 옆놀이 = 앞뒤(x) · 빗놀이 = 위아래(y). 비행기와 같이 돈다
  const axG = new THREE.Group();
  axG.position.set(0, PIV, 0);
  axG.scale.setScalar(PS);
  axG.rotation.order = 'YZX';
  root.add(axG);
  const mats = AXC.map((col, i) => c.P.get(`sky:ctlAx${i}`, () => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.3, roughness: 0.4 })));
  const axM: THREE.Mesh[] = [
    rod([0, 0, -0.8], [0, 0, 0.8], 0.011, mats[0]!, 6),
    rod([-0.7, 0, 0], [0.78, 0, 0], 0.011, mats[1]!, 6),
    rod([0, -0.3, 0], [0, 0.66, 0], 0.011, mats[2]!, 6)
  ];
  for (const m of axM) axG.add(m);
  // 조종간 · 발판(조종대 위)
  const stick = new THREE.Group();
  stick.position.set(CX - 0.05, 0.12, CZ);
  stick.add(rod([0, 0, 0], [0, 0.3, 0], 0.014, M.steelDark, 6));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), M.steelDark);
  knob.position.set(0, 0.32, 0);
  stick.add(knob);
  bake(stick);
  root.add(stick);
  const pedals: THREE.Mesh[] = [];
  for (const sg of [1, -1]) {
    const p = box(0.07, 0.025, 0.1, M.alu, CX - 0.2, 0.135, CZ + sg * 0.09);
    root.add(p);
    pedals.push(p);
  }

  // ───── 상태 ─────
  let easy = true;
  let warp = false;
  let goal = 0;
  let demo = -1;
  let demoT = 0;
  let active = false;
  let last: Ax = 0;
  const v = [0, 0, 0]; // 손잡이 값 −4~4
  const cur = [0, 0, 0]; // 지금 자세(도): 키놀이(머리 들림 +) · 옆놀이(오른쪽 +) · 빗놀이(머리 왼쪽 +)
  let res: ReturnType<typeof resultLine> | null = null;
  let liveEl: HTMLElement | null = null;
  let goalEl: HTMLElement | null = null;
  let chips: HTMLElement[] = [];
  const sl: { el: HTMLElement; input: HTMLInputElement; set(n: number): void }[] = [];
  let warpBtn: HTMLButtonElement | null = null;
  const target = (): number[] => [(v[0]! / 4) * 16, (v[1]! / 4) * 25, (-v[2]! / 4) * 22];
  const movedAx = (): Ax | -1 => {
    let b: Ax | -1 = -1;
    let bv = 0;
    for (const i of [0, 1, 2] as Ax[]) if (Math.abs(v[i]!) >= 1 && Math.abs(v[i]!) >= bv) {
      // 같은 크기면 목표가 아닌 쪽을 먼저(틀린 조종 우선)
      if (Math.abs(v[i]!) > bv || i !== goal) {
        b = i;
        bv = Math.abs(v[i]!);
      }
    }
    return b;
  };
  const fmt = (i: number) => (val: number): string =>
    val === 0 ? E.zero : i === 0 ? fill(val > 0 ? E.valUp : E.valDown, { 수: Math.abs(val) }) : fill(val > 0 ? E.valRight : E.valLeft, { 수: Math.abs(val) });
  const liveText = (): string => {
    const a = movedAx();
    if (a < 0) return '';
    const val = v[a]!;
    if (a === 0) return val > 0 ? E.live.pitchUp : E.live.pitchDown;
    if (a === 1) return warp ? (val > 0 ? E.live.rollRightWarp : E.live.rollLeftWarp) : val > 0 ? E.live.rollRight : E.live.rollLeft;
    return val > 0 ? E.live.yawRight : E.live.yawLeft;
  };
  const paintLive = (): void => {
    const a = movedAx();
    chips.forEach((ch, i) => ch.classList.toggle('on', easy && a === i));
    if (liveEl) liveEl.textContent = easy ? liveText() : '';
  };
  const paintGoal = (): void => {
    if (!goalEl) return;
    goalEl.textContent = '';
    if (goal >= 3) {
      goalEl.textContent = E.goalHead + ': ' + E.goals.join(' · ') + ' ✓';
      return;
    }
    goalEl.append(`${E.goalHead} ${goal + 1}/3 · ${E.goalText[goal]}`);
    if (easy) goalEl.appendChild(el('small', '', E.axes[goal]!));
  };
  const setCtl = (i: number, val: number): void => {
    v[i] = val;
    sl[i]?.set(val);
    last = i as Ax;
    paintLive();
  };
  const zeroAll = (): void => {
    for (let i = 0; i < 3; i++) setCtl(i, 0);
    paintLive();
  };
  const judge = (): void => {
    if (goal >= 3) return;
    const a = movedAx();
    const g = goal as Ax;
    const gname = E.goalText[g]!;
    if (a < 0) {
      res?.set('info', E.idle);
      return;
    }
    const need = g === 2 ? -1 : 1; // 머리 들기 +, 오른쪽 +, 왼쪽 방향타 −
    if (a === g) {
      if (Math.sign(v[g]!) === need) {
        const name = E.goals[g]!;
        goal += 1;
        zeroAll();
        paintGoal();
        res?.set('ok', goal >= 3 ? E.success : fill(E.goalDone, { 목표: name }));
      } else res?.set('bad', fill(E.failDir, { 목표: gname }));
      return;
    }
    res?.set('bad', fill(a === 0 ? E.failPitch : a === 1 ? E.failRoll : E.failYaw, { 목표: gname }));
  };
  const reset = (): void => {
    goal = 0;
    demo = -1;
    zeroAll();
    paintGoal();
    res?.set('', '');
  };

  const exp = new Exp({
    title: C.title,
    line: C.line,
    desc: C.desc,
    view: ((vw) => ({ pos: vw.pos, target: [vw.target[0], top + 0.7, vw.target[2]] as [number, number, number] }))(slotView(s, top, 3.5, 2.0)),
    orbit: [1.6, 6.5],
    build: (_x: ExperienceCtx, p) => {
      ensureBCss();
      active = true;
      levelRow(p, E.easy, E.normal, (e) => {
        easy = e;
        paintLive();
        paintGoal();
      });
      p.text(E.how);
      goalEl = el('div', 'sk-goal');
      p.body.appendChild(goalEl);
      sl.length = 0;
      const ends = E.ends;
      for (let i = 0; i < 3; i++) {
        sl.push(
          p.slider({
            label: E.sticks[i]!,
            min: -4,
            max: 4,
            step: 1,
            value: 0,
            ends: ends[i] as [string, string],
            format: fmt(i),
            onInput: (val) => {
              demo = -1;
              v[i] = val;
              last = i as Ax;
              res?.set('', '');
              paintLive();
            }
          })
        );
      }
      chips = [];
      const ax = el('div', 'sk-ax');
      for (let i = 0; i < 3; i++) {
        const ch = el('span', '', E.axes[i]!);
        ch.style.borderColor = '#' + AXC[i]!.toString(16).padStart(6, '0');
        chips.push(ch);
        ax.appendChild(ch);
      }
      p.body.appendChild(ax);
      liveEl = el('p', 'sk-live');
      p.body.appendChild(liveEl);
      p.button(E.judge, () => {
        demo = -1;
        judge();
      }, true);
      warpBtn = p.button(E.modes[1]!, () => {
        demo = -1;
        warp = !warp;
        warpBtn?.classList.toggle('sk-on', warp);
        const lab = sl[1]?.el.querySelector('.mk-exp-sl-head > span');
        if (lab) lab.textContent = warp ? E.sticksWarp[1]! : E.sticks[1]!;
        res?.set('', '');
        paintLive();
      });
      res = resultLine(p.body);
      const row = el('div', 'sk-row');
      const dm = el('button', 'mk-btn', UI.demo);
      dm.type = 'button';
      dm.addEventListener('click', () => {
        reset();
        demo = 0;
        demoT = 0;
        res?.set('info', E.demo);
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', () => {
        if (warp) warpBtn?.click();
        reset();
      });
      row.append(dm, again);
      p.body.appendChild(row);
      p.body.appendChild(el('p', 'mk-exp-note', E.wright));
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('calc'));
      p.body.appendChild(n);
      reset();
    },
    after: (_x, p) => infoInto(p, STATIONS[C.id], C_COLOR),
    exit: () => {
      demo = -1;
      active = false;
      warp = false;
      for (let i = 0; i < 3; i++) v[i] = 0;
    }
  });
  c.kit.station({ id: C.id, title: C.title, pos: [x + fx * 1.35, z + fz * 1.35], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: top + 1.9, verb: UI.look, experience: exp, desc: C.desc });
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__skyControl = {
      state: () => ({ easy, warp, goal, v: [...v], cur: cur.map((n) => Math.round(n)), res: res?.kind() ?? '', text: res?.el.textContent ?? '' })
    };
  }

  const kk = [0, 0, 0];
  void last;
  return {
    update(dt) {
      // 시범: 목표 셋을 차례로(승강타 올림 → 오른쪽 도움날개 → 방향타 왼쪽) 해낸다
      if (demo >= 0) {
        demoT += dt;
        const seq: [number, number, number][] = [
          [0.6, 0, 3],
          [3.2, 1, 3],
          [5.8, 2, -3]
        ];
        for (let k = 0; k < 3; k++) {
          const [t0, i, val] = seq[k]!;
          if (demoT > t0 && goal === k && v[i] !== val) setCtl(i, val);
          if (demoT > t0 + 1.9 && goal === k && v[i] === val) {
            judge();
            if (goal >= 3) demo = -1;
          }
        }
      }
      const tg = target();
      for (let i = 0; i < 3; i++) cur[i] = follow(cur[i]!, tg[i]!, dt, 6);
      plane.rotation.set(cur[1]! * D2R, cur[2]! * D2R, cur[0]! * D2R);
      axG.rotation.copy(plane.rotation);
      // 체험 밖에서 자세가 가운데면 합친 비행기를 보이고, 움직이는 비행기는 숨긴다
      const rest = !active && cur.every((n) => Math.abs(n) < 0.3) && v.every((n) => n === 0);
      plane.visible = !rest;
      idleP.plane.visible = rest;
      // 조종면
      const e = v[0]! / 4;
      const a = v[1]! / 4;
      const r = v[2]! / 4;
      elev.rotation.z = -e * 0.5;
      rud.rotation.y = r * 0.5;
      ails[0]!.visible = ails[1]!.visible = !warp;
      ails[0]!.rotation.z = warp ? 0 : -a * 0.55;
      ails[1]!.rotation.z = warp ? 0 : a * 0.55;
      halves[0]!.rotation.z = warp ? -a * 0.2 : 0;
      halves[1]!.rotation.z = warp ? a * 0.2 : 0;
      cables[0]!.visible = cables[1]!.visible = warp;
      // 조종간 · 발판
      stick.rotation.z = e * 0.45;
      stick.rotation.x = a * 0.45;
      pedals[0]!.position.x = CX - 0.2 + r * 0.04;
      pedals[1]!.position.x = CX - 0.2 - r * 0.04;
      // 축 막대 빛: 목표의 축(쉬움) · 움직이는 축
      const mv = movedAx();
      for (let i = 0; i < 3; i++) {
        const want = (easy && goal < 3 && goal === i ? 1.0 : 0.25) + (easy && mv === i ? 1.6 : 0);
        kk[i] = follow(kk[i]!, want, dt, 8);
        (mats[i] as THREE.MeshStandardMaterial).emissiveIntensity = kk[i]!;
      }
    },
    dispose() {
      exp.exit();
    }
  };
}
