// spark-motor 전동기가 일을 하다 — 옆을 걷어 속이 보이는 전차: 전지 → 자석 사이의 코일이 돎 → 맞물린 톱니 → 바퀴 → 전차가 간다.
// 정류장까지 갔다가 전지 방향을 바꿔 돌아오면 성공. 실패: 톱니 안 맞물림(전동기만 돎) · 전지 안 이음.
// 톱니: 코일 축 톱니 → 사이 톱니 → 바퀴 톱니(셋 다 같은 크기라 코일과 바퀴가 같은 쪽으로 같은 빠르기로 돈다).

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Flow, StationLab, frameOf, plinth, register, light, photoStand, batteryParts, boxG, wireG, mergeGeos, rigid, ease, C_COLOR } from '../common';
import { STATIONS, E_MOTOR as E } from '../data';
import { SLOTS } from '../zone';

const GR = 0.042;
const WR = 0.085;
const RAIL = 0.035;
const WX = 0.19;
const WY = RAIL + WR;
const IY = WY + GR * 2;
const CY = IY + GR * 2;
const END = 0.52;

function gear(z: number): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(GR - 0.005, GR - 0.005, 0.02, 24).rotateX(Math.PI / 2).translate(0, 0, z)];
  for (let i = 0; i < 12; i++) list.push(boxG(0.012, 0.012, 0.02, 0, GR - 0.001, z).rotateZ((i / 12) * Math.PI * 2));
  return mergeGeos(list);
}

export function buildMotor(c: Ctx): Part {
  const t = STATIONS['spark-motor'];
  const s = SLOTS['spark-motor'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  // 길(레일 둘 + 침목)
  f.S(mergeGeos([boxG(2.0, 0.016, 0.014, 0, RAIL - 0.008, 0.12), boxG(2.0, 0.016, 0.014, 0, RAIL - 0.008, -0.12)]), M.steel);
  const ties: THREE.BufferGeometry[] = [];
  for (let x = -0.95; x <= 0.96; x += 0.1) ties.push(boxG(0.045, 0.019, 0.34, x, 0.0095, 0));
  f.S(mergeGeos(ties), M.woodDark);
  // 정류장(오른쪽 끝) — 기둥과 지붕
  f.S(mergeGeos([boxG(0.3, 0.05, 0.16, 0.78, 0.025, -0.36), boxG(0.03, 0.4, 0.03, 0.68, 0.25, -0.38), boxG(0.03, 0.4, 0.03, 0.88, 0.25, -0.38)]), M.wood);
  f.S(boxG(0.36, 0.03, 0.22, 0.78, 0.46, -0.36), M.roof);

  // ── 전차 ──
  const car = new THREE.Group();
  f.g.add(car);
  const L = 0.86;
  const FL = 0.17;
  const frame: THREE.BufferGeometry[] = [];
  for (const x of [-L / 2, -0.04, L / 2]) for (const z of [-0.14, 0.14]) frame.push(boxG(0.022, 0.42, 0.022, x, FL + 0.21, z));
  for (const z of [-0.14, 0.14]) frame.push(boxG(L, 0.022, 0.022, 0, FL + 0.41, z));
  car.add(
    rigid([
      [mergeGeos([boxG(L + 0.02, 0.02, 0.05, 0, FL, 0.12), boxG(L + 0.02, 0.02, 0.05, 0, FL, -0.12), boxG(0.46, 0.02, 0.2, -0.2, FL, 0), boxG(L, 0.4, 0.008, 0, FL + 0.21, -0.152)]), M.green],
      [mergeGeos(frame), M.cream],
      [mergeGeos([boxG(L + 0.1, 0.025, 0.36, 0, FL + 0.435, 0), boxG(L - 0.2, 0.04, 0.2, 0, FL + 0.465, 0)]), M.roof],
      // 전동기 자석(빨강 = 엔극 쪽, 파랑 = 에스극 쪽)과 받침
      [boxG(0.05, 0.1, 0.12, WX - 0.115, CY, -0.03), M.red],
      [boxG(0.05, 0.1, 0.12, WX + 0.115, CY, -0.03), M.blue],
      [mergeGeos([boxG(0.29, 0.02, 0.1, WX, CY + 0.065, -0.03), boxG(0.03, 0.03, 0.12, WX - 0.115, CY + 0.06, -0.03), boxG(0.03, 0.03, 0.12, WX + 0.115, CY + 0.06, -0.03)]), M.iron]
    ])
  );
  // 전지: 왼쪽 칸(앞쪽에 놓임)
  const bat = rigid(batteryParts(M, 1, 0, 0, 0, 0.24, 0.045));
  bat.position.set(-0.26, FL + 0.06, 0.03);
  car.add(bat);
  // 전선: 전지 오른쪽 끝 → 코일, 코일 → 전지 왼쪽 끝. 오른쪽 전선은 떼면 젖혀진다
  const cz = 0.05;
  const w1: P3[] = [[-0.14, FL + 0.06, 0.03], [-0.08, FL + 0.06, 0.05]];
  const w2: P3[] = [[0.02, FL + 0.06, 0.05], [0.045, CY - 0.09, cz], [WX - 0.05, CY - 0.085, cz], [WX - 0.014, CY - 0.012, cz]];
  const w3: P3[] = [[WX - 0.004, CY + 0.014, cz], [WX - 0.05, CY + 0.1, cz], [-0.06, CY + 0.1, cz], [-0.4, FL + 0.2, 0.04], [-0.4, FL + 0.06, 0.03], [-0.38, FL + 0.06, 0.03]];
  car.add(new THREE.Mesh(mergeGeos([w1, w2, w3].map((w) => wireG(w, 0.007))), M.wire));
  const link = new THREE.Group();
  link.position.set(-0.08, FL + 0.06, 0.05);
  link.add(new THREE.Mesh(wireG([[0, 0, 0], [0.1, 0, 0]], 0.009), M.red));
  car.add(link);
  // 코일(축 z) + 톱니
  const coil = new THREE.Group();
  coil.position.set(WX, CY, 0);
  const loopG: THREE.BufferGeometry[] = [];
  for (const r of [0.052, 0.062, 0.072]) loopG.push(boxG(r * 2, 0.008, 0.008, 0, 0, -0.085 + (0.072 - r) * 0.8), boxG(r * 2, 0.008, 0.008, 0, 0, 0.025 - (0.072 - r) * 0.8), boxG(0.008, 0.012, 0.11, -r, 0, -0.03), boxG(0.008, 0.012, 0.11, r, 0, -0.03));
  coil.add(rigid([
    [mergeGeos(loopG), M.copper],
    [new THREE.CylinderGeometry(0.009, 0.009, 0.32, 10).rotateX(Math.PI / 2).translate(0, 0, 0.02), M.steel],
    [new THREE.CylinderGeometry(0.016, 0.016, 0.03, 16).rotateX(Math.PI / 2).translate(0, 0, cz), M.brass],
    [gear(0.165), M.brass]
  ]));
  car.add(coil);
  const idler = new THREE.Group();
  idler.add(rigid([[gear(0.165), M.steel], [new THREE.CylinderGeometry(0.008, 0.008, 0.05, 10).rotateX(Math.PI / 2).translate(0, 0, 0.165), M.dark]]));
  car.add(idler);
  // 바퀴 둘 축(오른쪽은 톱니가 붙음)
  const wheelSet = (withGear: boolean): THREE.Group => {
    const list: [THREE.BufferGeometry, THREE.Material][] = [];
    const rims: THREE.BufferGeometry[] = [];
    const spokes: THREE.BufferGeometry[] = [];
    for (const z of [-0.12, 0.12]) {
      rims.push(new THREE.TorusGeometry(WR - 0.009, 0.009, 8, 28).translate(0, 0, z));
      for (let i = 0; i < 3; i++) spokes.push(boxG(WR * 2 - 0.02, 0.012, 0.01, 0, 0, z).rotateZ((i * Math.PI) / 3));
    }
    list.push([mergeGeos(rims), M.dark], [mergeGeos(spokes), M.red], [new THREE.CylinderGeometry(0.009, 0.009, withGear ? 0.34 : 0.27, 10).rotateX(Math.PI / 2).translate(0, 0, withGear ? 0.02 : 0), M.steel]);
    if (withGear) list.push([gear(0.165), M.brass]);
    return rigid(list);
  };
  const w0 = wheelSet(false);
  w0.position.set(-0.28, WY, 0);
  const wg = wheelSet(true);
  wg.position.set(WX, WY, 0);
  car.add(w0, wg);

  f.label(t.labels.tram!, 0, 0.76, 0.0);
  f.label(t.labels.stop!, 0.78, 0.55, -0.24);
  f.label(`${t.labels.magnet} · ${t.labels.coil} · ${t.labels.gear}`, 0.0, 0.05, 0.52);
  photoStand(c, f, { lx: 1.3, lz: -0.4, width: 0.44 });
  light(c, [s.pos[0], 5.2, s.pos[1] - 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.4 });

  const S = { bat: false, gear: false, dir: 1, x: -END, spin: 0, ang: 0, wAng: 0, half: false, done: false, g: 0, link: 0, rot: 0 };
  const flow = new Flow(c.beads, 22, [...w1, ...w2, [WX + 0.05, CY, -0.03], ...w3, [-0.26, FL + 0.115, 0.03]], car.matrixWorld, 0.0105).gap([-0.08, FL + 0.06, 0.05], [0.02, FL + 0.06, 0.05], () => !S.bat);
  let bs: HTMLButtonElement[] = [];
  const judge = (l: StationLab): void => {
    if (S.bat && !S.gear) l.fail(E.badGear);
    else if (!S.bat && S.gear) l.fail(E.badBat);
    else if (S.bat) l.info(E.go);
    else l.say('', '');
  };
  const lab = new StationLab(c, {
    t,
    color: C_COLOR,
    view: f.view(2.35, 0.75, 0.32),
    orbit: [1.0, 5],
    how: E.how,
    notes: ['simple'],
    ui(l, host) {
      bs = [
        l.btn('', 'bat', () => {
          S.bat = !S.bat;
          judge(l);
        }),
        l.btn('', 'gear', () => {
          S.gear = !S.gear;
          judge(l);
        }),
        l.btn(E.flip, 'flip', () => {
          S.dir = -S.dir;
          if (!S.bat) l.say('', '');
        })
      ];
      l.row(host, bs[0]!, bs[1]!);
      l.row(host, bs[2]!);
    },
    paint() {
      if (!bs.length) return;
      bs[0]!.textContent = S.bat ? E.batOff : E.batOn;
      bs[1]!.textContent = S.gear ? E.gearOff : E.gearOn;
      bs[0]!.classList.toggle('sk-on', S.bat);
      bs[1]!.classList.toggle('sk-on', S.gear);
    },
    reset() {
      Object.assign(S, { bat: false, gear: false, dir: 1, x: -END, half: false, done: false });
    },
    demo(l) {
      l.after(0.6, () => { S.bat = true; judge(l); });
      l.after(3.2, () => { S.gear = true; judge(l); });
    },
    tick(l) {
      if (S.x >= END && S.dir > 0 && S.bat && S.gear) {
        S.bat = false;
        S.half = true;
        l.info(E.arrive);
        l.s.paint?.(l);
        if (l.demoing) {
          l.after(1.4, () => (S.dir = -1));
          l.after(2.4, () => (S.bat = true));
        }
      } else if (S.x <= -END && S.dir < 0 && S.bat && S.gear) {
        S.bat = false;
        if (S.half && !S.done) {
          S.done = true;
          l.win(E.ok, E.why, E.whyBad);
          if (l.demoing) l.demoEnd();
        } else l.info(E.atEnd);
        l.s.paint?.(l);
      }
    },
    idle() {
      Object.assign(S, { bat: true, gear: true, dir: 1 });
    },
    state: () => ({ bat: S.bat, gear: S.gear, dir: S.dir, x: +S.x.toFixed(2), half: S.half })
  });
  lab.s.idle();
  register(c, f, lab);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      if (!lab.isOpen() && Math.abs(S.x) >= END) S.dir = S.x > 0 ? -1 : 1;
      const want = S.bat ? S.dir * (S.gear ? 3.6 : 7) : 0;
      S.spin = ease(S.spin, want, dt, 5);
      S.ang += S.spin * dt;
      if (S.gear) {
        const nx = Math.max(-END, Math.min(END, S.x + S.spin * WR * dt));
        S.wAng += (nx - S.x) / WR;
        S.x = nx;
      }
      car.position.x = S.x;
      car.updateMatrixWorld();
      // +x 로 갈 때 바퀴는 앞(+z)에서 보아 시계 방향
      coil.rotation.z = S.gear ? -S.wAng : -S.ang;
      wg.rotation.z = -S.wAng;
      w0.rotation.z = -S.wAng;
      S.g = ease(S.g, S.gear ? 1 : 0, dt, 8);
      idler.position.set(WX - (1 - S.g) * 0.13, IY - (1 - S.g) * 0.02, 0);
      // 톱니 반 칸 어긋나게 맞물림
      idler.rotation.z = (S.gear ? S.wAng : 0) + Math.PI / 12;
      S.link = ease(S.link, S.bat ? 0 : 1, dt, 9);
      link.rotation.z = S.link * 1.0;
      S.rot = ease(S.rot, S.dir > 0 ? 0 : Math.PI, dt, 8);
      bat.rotation.y = S.rot;
      flow.speed = S.bat ? S.dir * 0.3 : 0;
      flow.update(dt);
    }
  };
}
