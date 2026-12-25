// spark-static 정전기와 라이덴병 — 막대를 문질러 금속 막대에 대기를 세 번, 내보내는 길을 이으면 한꺼번에 빠져나간다(불꽃 없음, 사람 손 없음).
// 실패: 문지르지 않음 · 유리에 댐 · 빈 병 내보내기. 병: 유리병 안팎의 금속박(앞을 걷어 속이 보임) + 가운데 금속 막대와 사슬(판정 23).

import * as THREE from 'three';
import { type Ctx, type P3, type Part, StationLab, frameOf, plinth, register, light, photoStand, boxG, cylG, rodG, wireG, mergeGeos, rigid, ease, rng, A_COLOR } from '../common';
import { STATIONS, E_STATIC as E, fill } from '../data';
import { SLOTS } from '../zone';

const JX = 0.22;
const N = 27;
const BALL = 0.74;

export function buildStatic(c: Ctx): Part {
  const t = STATIONS['spark-static'];
  const s = SLOTS['spark-static'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  // 병
  f.S(cylG(0.24, 0.25, 0.03, JX), M.woodDark);
  f.S(cylG(0.2, 0.2, 0.46, JX, 0.03, 0, 32), M.glass);
  const foil = (r: number, h: number, open: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, h, 40, 1, true, open / 2, Math.PI * 2 - open).translate(JX, 0.04 + h / 2, 0);
  const foilMat = c.P.get('spark:foil', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x77705f : 0x7d786a, metalness: 0.35, roughness: 0.5, side: THREE.DoubleSide }));
  f.S(foil(0.206, 0.3, 1.5), foilMat);
  f.S(foil(0.186, 0.3, 1.5), foilMat);
  f.S(cylG(0.13, 0.13, 0.07, JX, 0.48), M.wood);
  // 금속 막대 + 공 + 사슬
  f.S(cylG(0.012, 0.012, BALL - 0.24, JX, 0.24), M.brass);
  f.S(new THREE.SphereGeometry(0.05, 20, 14).translate(JX, BALL, 0), M.brass);
  const chain: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) chain.push(new THREE.TorusGeometry(0.015, 0.005, 6, 10).rotateY(i % 2 ? Math.PI / 2 : 0).translate(JX - (i / 7) * 0.16, 0.235 - Math.min(i, 5) * 0.03, 0));
  f.S(mergeGeos(chain), M.brass);
  // 내보내는 길: 바깥 금속박 → 전선 → 기둥 → 젖혀지는 팔
  const PX = JX + 0.46;
  f.S(cylG(0.07, 0.08, 0.03, PX), M.woodDark);
  f.S(cylG(0.018, 0.018, 0.64, PX, 0.03), M.wood);
  f.S(wireG([[JX + 0.2, 0.12, 0], [PX - 0.03, 0.12, 0], [PX - 0.03, 0.7, 0], [PX, BALL, 0]], 0.009), M.copper);
  const arm = new THREE.Group();
  arm.position.set(PX, BALL, 0);
  arm.add(rigid([[mergeGeos([rodG([0, 0, 0], [-0.4, 0, 0], 0.011), new THREE.SphereGeometry(0.02, 12, 8).translate(-0.4, 0, 0)]), M.copper], [new THREE.SphereGeometry(0.026, 12, 8), M.brass]]));
  f.g.add(arm);
  // 막대·천·종이 조각
  f.S(boxG(0.78, 0.025, 0.5, -0.72, 0.0125, 0.1), M.wood);
  f.S(boxG(0.2, 0.045, 0.2, -0.86, 0.047, 0.0), M.red);
  const stick = rigid([
    [cylG(0.019, 0.019, 0.46, 0, -0.23).rotateZ(Math.PI / 2), M.glass],
    [cylG(0.015, 0.015, 0.45, 0, -0.225).rotateZ(Math.PI / 2), M.white],
    [cylG(0.026, 0.026, 0.12, 0, -0.06).rotateZ(Math.PI / 2).translate(-0.27, 0, 0), M.woodDark]
  ]);
  f.g.add(stick);
  const r = rng(5);
  const bits: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) bits.push(boxG(0.035, 0.002, 0.026, 0, 0, 0).rotateY(r() * 3).translate(-0.13 + i * 0.032, r() * 0.004, (r() - 0.5) * 0.05));
  const paper = new THREE.Mesh(mergeGeos(bits), M.white);
  f.g.add(paper);
  f.label(t.labels.glass!, JX - 0.33, 0.47, 0.1);
  f.label(t.labels.inner!, JX - 0.37, 0.32, 0.1);
  f.label(t.labels.outer!, JX - 0.37, 0.18, 0.1);
  f.label(t.labels.rod!, JX - 0.18, 0.82, 0.02);
  f.label(t.labels.path!, PX - 0.12, 1.2, 0.02);
  f.label(t.labels.stick!, -0.74, 0.3, 0.0);
  f.label(t.labels.paper!, -0.62, 0.05, 0.46);
  photoStand(c, f, { lx: 1.08, lz: -0.35, width: 0.44 });
  light(c, [s.pos[0] + 0.6, 5.2, s.pos[1] + 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.36, shadow: true });

  // ── 상태 ──
  const S = { rubbed: false, charge: 0, busy: false, arm: 0, armTo: 0, rub: 0, drain: 0, pos: new THREE.Vector3(), to: new THREE.Vector3(), fresh: 0, stick: 0 };
  const REST: P3 = [-0.72, 0.092, 0.0];
  const seat: THREE.Vector3[] = [];
  for (let i = 0; i < N; i++) {
    const a = 0.95 + ((i % 9) / 8) * (Math.PI * 2 - 1.9);
    seat.push(new THREE.Vector3(JX + Math.sin(a) * 0.172, 0.09 + Math.floor(i / 9) * 0.09, Math.cos(a) * 0.172));
  }
  const at = c.beads.take(N);
  const drainPath = [new THREE.Vector3(JX, 0.24, 0), new THREE.Vector3(JX, BALL, 0), new THREE.Vector3(PX, BALL, 0), new THREE.Vector3(PX - 0.03, 0.12, 0), new THREE.Vector3(JX + 0.21, 0.12, 0)];
  const p = new THREE.Vector3();
  let bar: { set(k: number, text?: string, color?: string): void } | null = null;
  let bs: HTMLButtonElement[] = [];

  const doRub = (l: StationLab): void => {
    if (S.busy) return;
    S.busy = true;
    S.to.set(...REST);
    S.rub = 1.3;
    l.after(1.3, () => {
      S.rubbed = true;
      S.to.set(-0.55, 0.13, 0.16);
      l.say('info', E.rubbed);
    });
    l.after(2.1, () => (S.busy = false));
  };
  const touch = (l: StationLab, glass: boolean): void => {
    if (S.busy) return;
    S.busy = true;
    if (glass) S.to.set(JX - 0.47, 0.42, 0.06);
    else S.to.set(JX - 0.28, BALL, 0);
    l.after(1.0, () => {
      if (!S.rubbed) l.fail(E.badNoRub);
      else if (glass) l.fail(E.badGlass);
      else {
        S.charge = Math.min(3, S.charge + 1);
        S.fresh = 1;
        S.rubbed = false;
        l.say('info', S.charge >= 3 ? E.full : fill(E.got, { 수: S.charge }));
      }
    });
    l.after(1.7, () => {
      S.to.set(...(S.rubbed ? ([-0.55, 0.13, 0.16] as P3) : REST));
      S.busy = false;
    });
  };
  const release = (l: StationLab): void => {
    if (S.busy) return;
    S.busy = true;
    S.armTo = 1;
    l.after(0.8, () => {
      if (S.charge <= 0) {
        l.fail(E.badEmpty);
        return;
      }
      const full = S.charge >= 3;
      S.drain = 0.001;
      l.after(0.9, () => {
        S.charge = 0;
        S.drain = 0;
        if (full) l.win(E.ok, E.why, E.whyBad);
        else l.fail(E.few);
      });
    });
    l.after(2.6, () => {
      S.armTo = 0;
      S.busy = false;
      l.demoing && l.demoEnd();
    });
  };

  const lab = new StationLab(c, {
    t,
    color: A_COLOR,
    view: f.view(2.35, 0.95, 0.4, 0.02),
    orbit: [1.2, 5],
    how: E.how,
    notes: ['simple', 'exp'],
    ui(l, host) {
      bs = [l.btn(E.rub, 'rub', () => doRub(l)), l.btn(E.touchRod, 'rod', () => touch(l, false)), l.btn(E.touchGlass, 'glass', () => touch(l, true)), l.btn(E.release, 'release', () => release(l))];
      l.row(host, bs[0]!);
      l.row(host, bs[1]!, bs[2]!);
      l.row(host, bs[3]!);
      bar = l.bar(host, E.stored);
    },
    paint(l) {
      // 막대나 팔이 움직이는 동안에는 단추를 잠근다(시범 중에는 눌러서 바로 넘겨받을 수 있게 열어 둔다)
      for (const b of bs) b.disabled = S.busy && !l.demoing;
      bar?.set(S.charge / 3, `${S.charge} / 3`);
    },
    reset() {
      Object.assign(S, { rubbed: false, charge: 0, busy: false, armTo: 0, rub: 0, drain: 0, fresh: 0 });
      S.to.set(...REST);
    },
    demo(l) {
      let at0 = 0.3;
      for (let i = 0; i < 3; i++) {
        l.after(at0, () => doRub(l));
        l.after(at0 + 2.3, () => touch(l, false));
        at0 += 4.4;
      }
      l.after(at0 + 0.2, () => release(l));
    },
    idle() {
      Object.assign(S, { rubbed: false, charge: 2, busy: false, armTo: 0, rub: 0, drain: 0, fresh: 0 });
      S.to.set(...REST);
    },
    state: () => ({ charge: S.charge, rubbed: S.rubbed, busy: S.busy })
  });
  lab.s.idle();
  S.pos.set(...REST);
  register(c, f, lab);
  return {
    update(dt0, time) {
      const dt = lab.step(dt0);
      S.rub = Math.max(0, S.rub - dt);
      S.pos.x = ease(S.pos.x, S.to.x, dt, 5);
      S.pos.y = ease(S.pos.y, S.to.y, dt, 5);
      S.pos.z = ease(S.pos.z, S.to.z, dt, 5);
      stick.position.copy(S.pos);
      if (S.rub > 0) stick.position.x += Math.sin(S.rub * 19) * 0.11;
      S.stick = ease(S.stick, S.rubbed ? 1 : 0, dt, 9);
      // 종이 조각: 문지른 막대 아랫면으로 올라붙는다
      paper.position.set(-0.55 + (S.pos.x + 0.02 - -0.55) * S.stick, 0.028 + (S.pos.y - 0.022 - 0.028) * S.stick, 0.26 + (S.pos.z - 0.26) * S.stick);
      S.arm = ease(S.arm, S.armTo, dt, 6);
      arm.rotation.z = -(1 - S.arm) * 1.15;
      if (S.drain > 0) S.drain = Math.min(1, S.drain + dt / 0.8);
      S.fresh = Math.max(0, S.fresh - dt / 0.7);
      for (let i = 0; i < N; i++) {
        const row = Math.floor(i / 9);
        const on = row < S.charge;
        if (!on) {
          c.beads.put(at + i, p, 0);
          continue;
        }
        p.copy(seat[i]!);
        if (S.fresh > 0 && row === S.charge - 1) {
          // 공 → 막대 → 안쪽 금속박
          const k = 1 - S.fresh;
          if (k < 0.5) p.set(JX, BALL + (0.24 - BALL) * (k / 0.5), 0);
          else p.lerpVectors(drainPath[0]!, seat[i]!, (k - 0.5) / 0.5);
        } else if (S.drain > 0) {
          const k = Math.min(0.9999, Math.max(0, S.drain * 1.5 - (i / N) * 0.5)) * 5;
          const seg = Math.floor(k);
          if (seg === 0) p.lerpVectors(seat[i]!, drainPath[0]!, k);
          else p.lerpVectors(drainPath[seg - 1]!, drainPath[seg]!, k - seg);
        } else p.y += Math.sin(time * 3 + i) * 0.003;
        p.applyMatrix4(f.g.matrixWorld);
        c.beads.put(at + i, p, 0.012);
      }
    }
  };
}
