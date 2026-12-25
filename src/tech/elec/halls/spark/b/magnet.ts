// spark-magnet 전류가 자석을 만들다 — 한 바퀴 도는 회로(전지 → 나침반 위 곧은 전선 → 스위치 → 쇠막대에 감은 전선 → 전지).
// 스위치를 켜면 바늘이 움직이고 전자석이 쇠 조각을 든다. 전지 방향을 바꾸면 바늘이 반대로. 실패: 전선 떨어짐 · 나침반 멀리 · 스위치 열림.
// 방향: +x 쪽을 북으로 놓았다. 북쪽으로 흐르는 전선 아래의 바늘은 엔극이 서쪽(−z)으로 돈다(오른손 규칙).

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Flow, StationLab, frameOf, plinth, register, light, photoStand, batteryParts, boxG, cylG, helix, tubeG, wireG, mergeGeos, rigid, ease, rng, B_COLOR } from '../common';
import { STATIONS, E_MAGNET as E, UI } from '../data';
import { SLOTS } from '../zone';
import { Knife } from '../parts';

const BX = -1.0;
const BZ = 0.16;
const CX = -0.3;
const EX = 0.68;

export function buildMagnet(c: Ctx): Part {
  const t = STATIONS['spark-magnet'];
  const s = SLOTS['spark-magnet'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  // 전지(가운데를 축으로 돌려 방향을 바꾼다)
  f.S(boxG(0.44, 0.03, 0.14, BX, 0.015, BZ), M.woodDark);
  f.S(mergeGeos([boxG(0.012, 0.1, 0.05, BX - 0.2, 0.07, BZ), boxG(0.012, 0.1, 0.05, BX + 0.2, 0.07, BZ)]), M.brass);
  const bat = rigid(batteryParts(M, 1, 0, 0, 0, 0.37, 0.055));
  bat.position.set(BX, 0.09, BZ);
  f.g.add(bat);
  // 곧은 전선(나침반 위)
  const wy = 0.27;
  const x0 = -0.62;
  const x1 = 0.02;
  f.S(mergeGeos([cylG(0.018, 0.022, wy, x0, 0, 0), cylG(0.018, 0.022, wy, x1, 0, 0)]), M.wood);
  f.S(wireG([[BX + 0.2, 0.09, BZ], [x0 - 0.06, 0.09, BZ], [x0, wy, 0], [x1, wy, 0], [0.11, 0.06, 0]], 0.011), M.wire);
  const knife = new Knife(c, f, 0.22, 0, 0.2);
  // 전자석: 쇠막대(위에서 매달림)와 감은 전선
  f.S(mergeGeos([boxG(0.03, 0.56, 0.05, EX + 0.24, 0.28, -0.06), boxG(0.3, 0.03, 0.05, EX + 0.11, 0.545, -0.06), boxG(0.16, 0.025, 0.2, EX + 0.24, 0.0125, -0.06)]), M.wood);
  f.S(cylG(0.03, 0.03, 0.34, EX, 0.19, -0.06, 20), M.iron);
  const coil = helix([EX, 0.49, -0.06], [EX, 0.25, -0.06], 0.045, 12, 12);
  f.S(tubeG(coil, 0.0085, 6), M.copper);
  const cTop = coil[0]!;
  const cBot = coil[coil.length - 1]!;
  f.S(wireG([[0.32, 0.06, 0], [0.45, 0.02, 0.05], [0.5, 0.02, 0.05], [0.54, 0.49, -0.01], cTop], 0.011), M.wire);
  // 돌아오는 전선(뒤쪽). 가운데 한 마디는 뗄 수 있다
  const rz = -0.34;
  const g0 = -0.32;
  const g1 = -0.6;
  f.S(wireG([cBot, [EX + 0.12, 0.25, -0.01], [EX + 0.14, 0.03, -0.2], [EX + 0.14, 0.03, rz], [g0, 0.03, rz]], 0.011), M.wire);
  f.S(wireG([[g1, 0.03, rz], [-1.3, 0.03, rz], [-1.3, 0.03, BZ], [-1.28, 0.09, BZ], [BX - 0.2, 0.09, BZ]], 0.011), M.wire);
  f.S(mergeGeos([cylG(0.02, 0.024, 0.05, g0, 0, rz, 12), cylG(0.02, 0.024, 0.05, g1, 0, rz, 12)]), M.brass);
  const link = new THREE.Group();
  link.position.set(g1, 0.045, rz);
  link.add(new THREE.Mesh(wireG([[0, 0, 0], [g0 - g1, 0, 0]], 0.013), M.red));
  f.g.add(link);
  // 나침반
  const comp = new THREE.Group();
  comp.add(rigid([
    [cylG(0.125, 0.13, 0.045, 0, 0, 0, 32), M.brass],
    [cylG(0.112, 0.112, 0.004, 0, 0.044, 0, 32), M.cream],
    [mergeGeos([0, 1, 2, 3].map((i) => boxG(0.022, 0.003, 0.006, 0.098, 0.05, 0).rotateY((i * Math.PI) / 2))), M.dark],
    [cylG(0.005, 0.005, 0.025, 0, 0.046, 0, 8), M.dark]
  ]));
  const tri = (len: number): THREE.BufferGeometry => {
    const sh = new THREE.Shape([new THREE.Vector2(0, -0.016), new THREE.Vector2(len, 0), new THREE.Vector2(0, 0.016)]);
    return new THREE.ExtrudeGeometry(sh, { depth: 0.005, bevelEnabled: false }).rotateX(-Math.PI / 2);
  };
  const needle = rigid([[tri(0.095), M.red], [tri(0.095).rotateY(Math.PI), M.blue]]);
  needle.position.y = 0.066;
  comp.add(needle);
  comp.position.set(CX, 0, 0);
  f.g.add(comp);
  // 쇠 조각
  const r = rng(11);
  const cl: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) cl.push(boxG(0.045, 0.008, 0.011, 0, 0, 0).rotateY(r() * 3).translate((r() - 0.5) * 0.045, r() * 0.022, (r() - 0.5) * 0.045));
  const clips = new THREE.Mesh(mergeGeos(cl), M.steel);
  f.g.add(clips);
  f.S(cylG(0.1, 0.1, 0.014, EX, 0, -0.06, 24), M.cream);
  f.label(t.labels.battery!, BX, 0.05, BZ + 0.18);
  f.label(t.labels.wire!, CX, wy + 0.08, 0.02);
  f.label(t.labels.needle!, CX - 0.02, 0.05, 0.31);
  f.label(t.labels.sw!, 0.22, 0.04, 0.12);
  f.label(t.labels.coil!, EX + 0.06, 0.65, 0.0);
  f.label(t.labels.iron!, EX - 0.04, 0.05, 0.14);
  photoStand(c, f, { lx: -0.78, lz: -0.62, width: 0.38, y: 0.46 });
  light(c, [s.pos[0], 5.2, s.pos[1] + 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.36 });

  const path: P3[] = [[BX + 0.2, 0.09, BZ], [x0 - 0.06, 0.09, BZ], [x0, wy, 0], [x1, wy, 0], [0.11, 0.06, 0], [0.32, 0.066, 0], [0.45, 0.02, 0.05], [0.5, 0.02, 0.05], [0.54, 0.49, -0.01], ...coil.filter((_, i) => i % 3 === 0), cBot, [EX + 0.12, 0.25, -0.01], [EX + 0.14, 0.03, -0.2], [EX + 0.14, 0.03, rz], [g0, 0.045, rz], [g1, 0.045, rz], [-1.3, 0.03, rz], [-1.3, 0.03, BZ], [-1.28, 0.09, BZ], [BX - 0.2, 0.09, BZ]];
  const flow = new Flow(c.beads, 62, path, f.g.matrixWorld, 0.0145);
  const S = { on: false, dir: 1, joined: true, far: false, ang: 0, vel: 0, bat: 0, lift: 0, seen: new Set<number>(), link: 0, z: 0 };
  flow.gap([g0, 0.045, rz], [g1, 0.045, rz], () => !S.joined).gap([0.12, 0.063, 0], [0.32, 0.063, 0], () => !S.on);
  const cur = (): number =>(S.on && S.joined ? S.dir : 0);
  let bs: HTMLButtonElement[] = [];
  const judge = (l: StationLab): void => {
    if (S.on && !S.joined) return l.fail(E.badOpen);
    if (!cur()) return;
    if (S.far) return l.fail(E.badFar);
    const before = S.seen.size;
    S.seen.add(S.dir);
    if (S.seen.size >= 2) {
      if (before < 2) l.win(E.ok, E.why, E.whyBad);
    } else l.info(l.easy ? E.move1 : E.move2);
  };
  const toggle = (l: StationLab): void => {
    const had = cur() !== 0;
    S.on = !S.on;
    if (S.on) judge(l);
    else if (had) l.info(E.back);
    else l.say('', '');
  };
  const flip = (l: StationLab): void => {
    S.dir = -S.dir;
    if (!S.on) l.fail(E.badSw);
    else judge(l);
  };
  const lab = new StationLab(c, {
    t,
    color: B_COLOR,
    view: f.view(2.3, 1.15, 0.24, -0.08),
    orbit: [1.1, 5],
    how: E.how,
    notes: ['simple'],
    ui(l, host) {
      bs = [
        l.btn('', 'sw', () => toggle(l)),
        l.btn(E.flip, 'flip', () => flip(l)),
        l.btn('', 'far', () => {
          S.far = !S.far;
          if (cur()) judge(l);
        }),
        l.btn('', 'wire', () => {
          S.joined = !S.joined;
          if (S.on) judge(l);
          else l.say('', '');
        })
      ];
      l.row(host, bs[0]!, bs[1]!);
      l.row(host, bs[2]!, bs[3]!);
    },
    paint() {
      if (!bs.length) return;
      bs[0]!.textContent = S.on ? UI.swOff : UI.swOn;
      bs[0]!.classList.toggle('sk-on', S.on);
      bs[2]!.textContent = S.far ? E.near : E.far;
      bs[3]!.textContent = S.joined ? UI.wireOff : UI.wireOn;
    },
    reset(l) {
      S.on = false;
      S.dir = 1;
      S.joined = l.easy;
      S.far = false;
      S.seen.clear();
    },
    demo(l) {
      S.joined = true;
      l.after(0.8, () => toggle(l));
      l.after(4.2, () => flip(l));
      l.after(8.5, () => l.demoEnd());
    },
    idle() {
      S.on = true;
      S.dir = 1;
      S.joined = true;
      S.far = false;
    },
    state: () => ({ on: S.on, dir: S.dir, joined: S.joined, far: S.far, ang: +S.ang.toFixed(2) })
  });
  lab.s.idle();
  register(c, f, lab);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      const i = cur();
      // 바늘: 스프링처럼 흔들리다 멎는다
      const goal = i * (S.far ? 0.1 : 1.05);
      const n = Math.max(1, Math.ceil(dt / 0.02));
      for (let k = 0; k < n; k++) {
        const h = dt / n;
        S.vel += ((goal - S.ang) * 42 - S.vel * 4.2) * h;
        S.ang += S.vel * h;
      }
      needle.rotation.y = S.ang;
      S.z = ease(S.z, S.far ? 0.5 : 0, dt, 5);
      comp.position.z = S.z;
      S.bat = ease(S.bat, S.dir > 0 ? 0 : Math.PI, dt, 7);
      bat.rotation.y = S.bat;
      S.lift = ease(S.lift, i ? 1 : 0, dt, i ? 9 : 14);
      clips.position.set(EX, 0.02 + S.lift * 0.143, -0.06);
      S.link = ease(S.link, S.joined ? 0 : 1, dt, 8);
      link.rotation.z = S.link * 0.7;
      knife.set(S.on);
      knife.update(dt);
      flow.speed = i * 0.28;
      flow.update(dt);
    }
  };
}
