// ship-dp-why 「시추선은 왜 가만히 있어야 할까」: 바다 단면 수조(길이 12 m) 안에 시추선 모형(길이 9.6 m)이 떠 있고,
// 바다 밑 구멍과 관(라이저)이 이어져 있다. 바다의 힘(주황 화살표)이 배를 밀 때
//  · 줄 방식: 바다 밑에 묶인 줄 네 가닥 가운데 팽팽해진 줄이 배를 붙잡는다(느슨한 줄은 늘어진다).
//  · 추진기 방식: 배 밑 추진기가 물을 반대쪽으로 밀어내며 되민다(물 알갱이 흐름).
// 관은 배가 벗어난 만큼 휘고 색이 변한다. 수조 앞쪽(남쪽) 벽은 유리라 물속이 보인다. 아무도 안 볼 때는 두 방식을 번갈아 보여 준다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { type Ctx, type TagItem, canvasTex, clamp01, light, person, smooth, SEA_DEEP, SEA_TOP, F_SUM, F_THR, SHIP_COLOR } from '../common';
import { WEST } from '../data';
import { Demo, demoButton, focusStation, head, tail } from '../ui';
import { buildDrillship } from './ship';
import { makeArrow } from './arrows';

export const POOL_C: [number, number] = [-11.5, -10.4];
const IX = 6.0; // 안쪽 반 길이(x)
const IZ = 2.7; // 안쪽 반 폭(z)
const RIM = 1.05;
const WY = 0.92; // 수면 높이
const SEABED = 0.04;
const L = 9.6;
const WALL = 0.22;

function tube(pts: THREE.Vector3[], r: number, seg = 18): THREE.TubeGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 6, false);
}

export function buildWhy(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = WEST.why;
  const [px, pz] = POOL_C;
  const bright = c.bright;
  // ── 수조: 뒤·양옆 벽(콘크리트), 앞 벽(아래 받침 + 유리), 바다 바닥 ──
  const wallM = c.M.plinth;
  const wallBox = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material = wallM): void => {
    const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    me.position.set(x, y + h / 2, z);
    me.receiveShadow = true;
    c.statics.add(me);
  };
  wallBox(IX * 2 + WALL * 2, RIM, WALL, px, 0, pz - IZ - WALL / 2);
  wallBox(WALL, RIM, IZ * 2, px - IX - WALL / 2, 0, pz);
  wallBox(WALL, RIM, IZ * 2, px + IX + WALL / 2, 0, pz);
  wallBox(IX * 2 + WALL * 2, 0.3, WALL, px, 0, pz + IZ + WALL / 2);
  wallBox(IX * 2 + WALL * 2, 0.07, WALL, px, RIM - 0.07, pz + IZ + WALL / 2, c.M.plinthTop);
  // 윗 가장자리 덮개
  for (const [w, d, x, z] of [
    [IX * 2 + WALL * 2 + 0.06, 0.06, px, pz - IZ - WALL / 2],
    [0.06, IZ * 2, px - IX - WALL / 2, pz],
    [0.06, IZ * 2, px + IX + WALL / 2, pz]
  ] as const)
    wallBox(w, 0.04, d + (w > 1 ? 0 : 0), x, RIM, z, c.M.plinthTop);
  // 유리(앞 벽)
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(IX * 2, RIM - 0.37),
    new THREE.MeshPhysicalMaterial({ color: 0xcfe9ff, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0, depthWrite: false, side: THREE.DoubleSide })
  );
  glass.position.set(px, 0.3 + (RIM - 0.37) / 2, pz + IZ + 0.01);
  glass.renderOrder = 4;
  c.kit.root.add(glass);
  // 가장자리 빛 줄(수조 안쪽 윗 가장자리)
  for (const [w, d, x, z] of [
    [IX * 2, 0.02, px, pz - IZ + 0.02],
    [0.02, IZ * 2, px - IX + 0.02, pz],
    [0.02, IZ * 2, px + IX - 0.02, pz]
  ] as const) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.015, d), c.M.glow);
    s.position.set(x, RIM - 0.006, z);
    c.statics.add(s);
  }
  c.kit.collider.addBox(px, pz, IX + WALL + 0.15, IZ + WALL + 0.15);

  // 바다 바닥(모래빛) + 바위 몇 개 + 구멍(머리 장치)
  const sandTex = canvasTex(512, 256, (g) => {
    g.fillStyle = bright ? '#c9b78f' : '#8c7d5c';
    g.fillRect(0, 0, 512, 256);
    for (let k = 0; k < 900; k++) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '60,45,20'},${0.05 + Math.random() * 0.08})`;
      g.fillRect(Math.random() * 512, Math.random() * 256, 2 + Math.random() * 3, 2 + Math.random() * 3);
    }
  });
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(IX * 2, IZ * 2), new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.95, color: 0x52707e })); // 전시 등빛이 세서 모래가 물빛을 덮어 버린다 — 물 밑 바닥이라 푸르스름하게 어둡힌다
  bed.rotation.x = -Math.PI / 2;
  bed.position.set(px, SEABED, pz);
  bed.receiveShadow = true;
  c.statics.add(bed);
  const rockM = c.P.get('why:rock', () => new THREE.MeshStandardMaterial({ color: bright ? 0x7f786b : 0x5b564d, roughness: 0.95 }));
  for (const [rx, rz, rs] of [
    [-4.8, 1.7, 0.2],
    [-2.2, -2.1, 0.14],
    [3.4, 2.0, 0.17],
    [5.0, -1.2, 0.22],
    [-5.3, -1.3, 0.12]
  ] as const) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 0), rockM);
    r.position.set(px + rx, SEABED + rs * 0.5, pz + rz);
    r.rotation.set(rx, rz, 0);
    c.statics.add(r);
  }
  // 구멍 머리 장치(둥근 받침 + 위로 선 짧은 관)
  const well = new THREE.Group();
  well.position.set(px, SEABED, pz);
  const baseM = c.P.get('why:wellBase', () => new THREE.MeshStandardMaterial({ color: 0xe8c03a, roughness: 0.5, metalness: 0.2 }));
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.07, 18), baseM);
  base.position.y = 0.035;
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.3, 14), c.M.caseGrey);
  stack.position.y = 0.2;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 20), baseM);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.12;
  well.add(base, stack, ring);
  c.statics.add(well);

  // ── 닻 네 곳(줄 방식) ──
  const anchors: THREE.Vector3[] = [
    new THREE.Vector3(px - 4.7, SEABED + 0.05, pz - 2.25),
    new THREE.Vector3(px + 4.7, SEABED + 0.05, pz - 2.25),
    new THREE.Vector3(px - 4.7, SEABED + 0.05, pz + 2.25),
    new THREE.Vector3(px + 4.7, SEABED + 0.05, pz + 2.25)
  ];
  for (const a of anchors) {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.26), c.M.frame);
    blk.position.set(a.x, SEABED + 0.06, a.z);
    c.statics.add(blk);
  }

  // ── 물: 부피(옅은 색) + 출렁이는 수면 ──
  // 빛을 받는 재질은 위에서 내려다볼 때(센 전시 등빛을 정면으로 받음) 물빛이 하얗게 바래서, 물 부피는 빛과 상관없는 색으로 칠한다
  const vol = new THREE.Mesh(new THREE.BoxGeometry(IX * 2 - 0.02, WY - SEABED - 0.012, IZ * 2 - 0.02), new THREE.MeshBasicMaterial({ color: bright ? 0x1c6894 : SEA_DEEP, transparent: true, opacity: 0.8, depthWrite: false }));
  vol.position.set(px, SEABED + (WY - SEABED) / 2, pz); // 윗면을 수면보다 6 mm 아래로(같은 평면 깜빡임 막기), 밑면도 바닥 판보다 6 mm 위
  vol.renderOrder = 3;
  c.kit.root.add(vol);
  const rip = canvasTex(256, 256, (g) => {
    g.fillStyle = 'rgba(0,0,0,0)';
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 3;
    for (let k = 0; k < 8; k++) {
      g.beginPath();
      for (let x = 0; x <= 256; x += 8) {
        const y = k * 32 + 14 + Math.sin(x * 0.05 + k * 1.3) * 7;
        if (x) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
    }
  });
  rip.wrapS = rip.wrapT = THREE.RepeatWrapping;
  rip.repeat.set(6, 2.6);
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(IX * 2 - 0.02, IZ * 2 - 0.02), new THREE.MeshStandardMaterial({ color: bright ? 0x2b84b4 : SEA_TOP, map: rip, transparent: true, opacity: bright ? 0.6 : 0.7, roughness: bright ? 0.45 : 0.1, envMapIntensity: bright ? 0.3 : 1, depthWrite: false }));
  surf.rotation.x = -Math.PI / 2;
  surf.position.set(px, WY, pz);
  surf.renderOrder = 4;
  c.kit.root.add(surf);

  // ── 시추선(움직이는 묶음) ──
  const sh = buildDrillship(c.P, bright, L);
  const D = sh.dims;
  const ship = new THREE.Group();
  ship.add(sh.group);
  const baseY = WY - D.draft;
  ship.position.set(px - D.wellX, baseY, pz);
  c.kit.root.add(ship);

  // 줄 네 가닥(바다 밑에 묶임): 배에 붙는 자리(좌우 옆구리)
  const attach = [
    new THREE.Vector3(L * 0.3, D.draft * 0.5, -D.B * 0.46),
    new THREE.Vector3(-L * 0.3, D.draft * 0.5, -D.B * 0.46),
    new THREE.Vector3(L * 0.3, D.draft * 0.5, D.B * 0.46),
    new THREE.Vector3(-L * 0.3, D.draft * 0.5, D.B * 0.46)
  ];
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xcfd6dd, roughness: 0.5, metalness: 0.3 });
  const lineMesh: THREE.Mesh[] = anchors.map(() => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), lineMat);
    m.visible = false;
    c.kit.root.add(m);
    return m;
  });
  const lineTauts = [0, 0, 0, 0];
  const riserMat = new THREE.MeshStandardMaterial({ color: 0x5be07a, roughness: 0.4, metalness: 0.4 });
  const riser = new THREE.Mesh(new THREE.BufferGeometry(), riserMat);
  c.kit.root.add(riser);
  // 줄 길이(원래 위치에서 같은 길이): 북쪽(−z)으로 0.55 m 밀렸을 때 남쪽 줄이 딱 팽팽해지는 길이
  const MAXD = 0.55;
  const worldAttach = (i: number, dz: number): THREE.Vector3 => attach[i]!.clone().add(new THREE.Vector3(px - D.wellX, baseY, pz + dz));
  const restLen = anchors.map((a, i) => worldAttach(i, a.z > pz ? -MAXD : MAXD).distanceTo(a));

  // 추진기 물 흐름(알갱이)
  const NJ = 32;
  const jetM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 5), new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.8, depthWrite: false }), NJ * 4);
  jetM.frustumCulled = false;
  jetM.renderOrder = 5;
  c.kit.root.add(jetM);
  const jetSeed = Array.from({ length: NJ * 4 }, () => Math.random());

  // 힘 화살표: 바다가 미는 힘(주황, 북쪽) · 붙잡는 힘(초록, 남쪽) — 배 위 공중
  const aSea = makeArrow(F_SUM, 0.17);
  const aHold = makeArrow(F_THR, 0.17);
  c.kit.root.add(aSea.group, aHold.group);

  // 이름표(수조 앞 윗 가장자리에 서 있는 판)
  const tagY = RIM + 0.08;
  tags.push(
    { text: T.tagShip, pos: [px - D.wellX - 3.4, tagY, pz + IZ + 0.3], yaw: 0, color: SHIP_COLOR },
    { text: T.tagWell, pos: [px, tagY, pz + IZ + 0.3], yaw: 0, color: 0xe8c03a },
    { text: T.tagLine, pos: [px + 4.7, tagY, pz + IZ + 0.3], yaw: 0, color: 0xcfd6dd },
    { text: T.tagThruster, pos: [px - 3.2, tagY + 0.34, pz + IZ + 0.3], yaw: 0, color: F_THR },
    { text: T.tagScale, pos: [px, 0.14, pz + IZ + WALL + 0.25], yaw: 0, pitch: 0.55, color: 0x8a9aa0 }
  );
  // 실제 키 사람(옆에서 크기 견줌 — 모형이 얼마나 큰지)
  const per = person(c.M.mannequin, 1.7);
  per.position.set(px + IX + 1.0, 0, pz + 1.6);
  per.rotation.y = -Math.PI / 2 - 0.6;
  c.statics.add(per);
  c.kit.collider.addCircle(px + IX + 1.0, pz + 1.6, 0.35);
  for (const dx of [-3.6, 3.6]) light(c, [px + dx, 10.7, pz + 2.8], [px + dx * 0.3, 0.8, pz], { intensity: 900, angle: 0.4, lens: 'mid', color: 0xe6f2ff });

  // ── 움직임 ──
  let mode = 1; // 0 줄 · 1 추진기
  let tm = 0; // 방식을 바꾼 뒤 시간
  let idle = true;
  let idleT = 0;
  let inExp = false;
  let seg: { set(i: number): void } | null = null;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let mSea: { set(k: number, text?: string): void } | null = null;
  let mHold: { set(k: number, text?: string): void } | null = null;
  const demo = new Demo();
  const setMode = (m: number, fromUser = true): void => {
    if (fromUser) idle = false;
    mode = m;
    tm = 0;
    seg?.set(m);
    card?.set(m === 0 ? '줄' : '추진기', T.cardTitle + ' · ' + T.modes[m]!, m === 0 ? T.noteLine : T.noteThr);
  };
  const exp: Experience = {
    enter(x: ExperienceCtx) {
      inExp = true;
      idle = false;
      head(x, T, '조선관 · 자리 지키기');
      seg = x.panel.choices(T.modes, (i) => (demo.stop(), setMode(i)), mode);
      demoButton(x, () =>
        demo.start([
          [0, () => setMode(0)],
          [8.5, () => setMode(1)],
          [17, () => undefined]
        ])
      );
      mSea = x.panel.meter(T.tagSeaForce);
      mHold = x.panel.meter(T.tagHold);
      card = x.panel.card();
      tail(x, T);
      setMode(mode, false);
      focusStation(x, { pos: [px + 9.2, 4.8, pz + 11.5], target: [px + 1.8, 1.2, pz] }, [px, 0.9, pz]);
      x.setOrbitLimits(3, 24);
    },
    update() {},
    exit() {
      demo.stop();
      inExp = false;
      idle = true;
      idleT = 0;
      seg = card = mSea = mHold = null;
    }
  };
  c.kit.station({ id: 'ship-dp-why', title: T.title, pos: [px, pz + IZ + 1.7], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 4.4, bubbleY: 2.0, desc: T.desc, experience: exp });

  const tmpA = new THREE.Vector3();
  const m4 = new THREE.Matrix4();
  const q0 = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pp = new THREE.Vector3();
  const lastShip = new THREE.Vector3(1e9, 0, 0);
  void inExp;
  const drawLines = (dz: number, force: number): void => {
    for (let i = 0; i < 4; i++) {
      const a = worldAttach(i, dz);
      const an = anchors[i]!;
      const len = a.distanceTo(an);
      const slack = restLen[i]! - len; // > 0 이면 느슨
      const taut = clamp01(1 - slack / 0.12);
      lineTauts[i] = taut;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        const p = a.clone().lerp(an, t);
        // 느슨하면 가운데가 아래로 처진다
        p.y -= Math.max(0, slack) * 1.1 * Math.sin(t * Math.PI);
        pts.push(p);
      }
      const m = lineMesh[i]!;
      m.geometry.dispose();
      m.geometry = tube(pts, 0.03 + 0.02 * taut, 14);
      m.visible = mode === 0;
      void force;
    }
  };
  const drawRiser = (dz: number): void => {
    const top = new THREE.Vector3(px - D.wellX + D.wellX, baseY + 0.05, pz + dz);
    const bot = new THREE.Vector3(px, SEABED + 0.3, pz);
    const mid = new THREE.Vector3(px + (top.x - px) * 0.1, (top.y + bot.y) / 2, pz + dz * 0.12);
    const pts = [bot, new THREE.Vector3(px, bot.y + 0.35, pz), mid, new THREE.Vector3(top.x, top.y - 0.25, top.z + dz * 0.0), top];
    riser.geometry.dispose();
    riser.geometry = tube(pts, 0.05, 16);
    const k = clamp01(Math.abs(dz) / 0.5);
    riserMat.color.setRGB(0.36 + 0.64 * k, 0.88 - 0.55 * k, 0.48 - 0.3 * k);
  };

  return {
    update(dt, t) {
      demo.update(dt);
      if (idle) {
        idleT += dt;
        if (idleT > 11) {
          idleT = 0;
          setMode(1 - mode, false);
        }
      }
      tm += dt;
      const f = smooth(0.8, 2.6, tm); // 바다 힘이 차오름
      let dz = 0;
      let hold = 0;
      let thr = 0;
      if (mode === 0) {
        dz = -MAXD * Math.pow(f, 0.8);
        hold = smooth(0.6, 1, f);
      } else {
        thr = smooth(0.25, 0.95, f * 0.9 + (tm > 3 ? 0.1 : 0));
        dz = -0.3 * f * (1 - thr) - 0.0;
        hold = thr * f;
      }
      const bob = Math.sin(t * 1.4) * 0.012;
      ship.position.set(px - D.wellX, baseY + bob, pz + dz);
      ship.rotation.x = Math.sin(t * 1.1) * 0.006;
      ship.rotation.z = Math.sin(t * 0.8 + 1) * 0.004;
      if (Math.abs(lastShip.z - dz) > 0.002 || lastShip.x === 1e9 || mode !== lastShip.y) {
        lastShip.set(0, mode, dz);
        drawLines(dz, f);
        drawRiser(dz);
      }
      // 줄 색: 팽팽하면 주황
      lineMat.color.setRGB(0.81 + 0.19 * Math.max(...lineTauts) * 0.8, 0.84 - 0.4 * Math.max(...lineTauts), 0.87 - 0.6 * Math.max(...lineTauts));
      // 화살표(배 위 공중)
      const ay = WY + 1.5;
      const sx = px - D.wellX;
      aSea.set(sx - 2.2, pz + 1.8 + dz, 0, -2.4 * f, ay);
      aHold.set(sx + 2.2, pz - 1.8 + dz, 0, 2.4 * hold, ay);
      aSea.show(f > 0.05);
      aHold.show(hold > 0.05);
      // 추진기 물줄기(방식 1)
      let n = 0;
      for (let k = 0; k < D.thr.length; k++) {
        const [tx, tz] = D.thr[k]!;
        const wx = sx + tx;
        const wz = pz + dz + tz;
        for (let j = 0; j < NJ; j++, n++) {
          const ph = (jetSeed[n]! + t * 0.9) % 1;
          const on = mode === 1 && thr > 0.05;
          pp.set(wx + (jetSeed[(n * 7) % jetSeed.length]! - 0.5) * 0.12, baseY - 0.2 + (jetSeed[(n * 3) % jetSeed.length]! - 0.5) * 0.1, wz - ph * (0.8 + 1.2 * thr));
          const s = on ? 0.6 + 0.8 * (1 - ph) : 0;
          sc.set(s, s, s);
          m4.compose(pp, q0, sc);
          jetM.setMatrixAt(n, m4);
        }
      }
      jetM.instanceMatrix.needsUpdate = true;
      rip.offset.x = (t * 0.03) % 1;
      rip.offset.y = (t * 0.012) % 1;
      mSea?.set(f, '');
      mHold?.set(hold, mode === 0 ? T.modes[0] : T.modes[1]);
      void tmpA;
    }
  };
}

