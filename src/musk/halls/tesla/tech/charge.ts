// B-4 충전과 열 관리: 급속 충전기 기둥 + 덮개를 벗긴 배터리 팩(셀 사이를 지나는 냉각수 관) + 히트 펌프.
// 충전기를 꽂으면 충전이 빠르게 오르다 점점 느려지고, 셀이 데워지면 냉각수가 빨라져 열을 실어 나른다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../types';
import type { HallKit } from '../../../kit/hallkit';
import { TEXT } from '../data';
import { darkMetal, emissive, gloss } from '../../../kit/mats';
import { FlowDots } from '../../../kit/fx';
import { sfx } from '../../../kit/audio';
import { approach, bakeToOne, mergeAlike, type Exhibit } from './common';

export function chargeExhibit(kit: HallKit): Exhibit {
  const root = new THREE.Group();
  // ── 충전기 기둥(가늘고 키 큰 둥근 기둥) ──
  const post = new THREE.Group();
  post.position.set(-1.05, 0, -0.35);
  root.add(post);
  const prof = [
    [0, 0],
    [0.17, 0],
    [0.17, 0.05],
    [0.15, 0.1],
    [0.15, 1.38],
    [0.13, 1.5],
    [0.07, 1.56],
    [0, 1.57]
  ].map(([x, y]) => new THREE.Vector2(x!, y!));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), gloss(0xe9ecef, 0.2));
  body.scale.set(1, 1, 0.62);
  post.add(body);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.1, 0.02), emissive(kit.color, 3));
  stripe.position.set(0, 0.85, 0.095);
  post.add(stripe);
  const holster = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.08), darkMetal({ color: 0x202329 }));
  holster.position.set(0.15, 1.05, 0.02);
  post.add(holster);

  // ── 배터리 팩(덮개 벗김) ──
  const pack = new THREE.Group();
  pack.position.set(0.45, 0.42, 0.05);
  root.add(pack);
  const PW = 1.5;
  const PL = 0.95;
  const tray = new THREE.Mesh(new THREE.BoxGeometry(PW, 0.12, PL), new THREE.MeshStandardMaterial({ color: 0x2a3442, metalness: 0.7, roughness: 0.38 }));
  pack.add(tray);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.08), darkMetal({ color: 0x1d2128 }));
    leg.position.set(sx * (PW / 2 - 0.1), -0.24, 0);
    pack.add(leg);
  }
  // 셀(줄 사이로 냉각수 관이 지나도록 줄마다 틈)
  const rows = 6;
  const cols = 22;
  const cellR = 0.022;
  const cellH = 0.1;
  const heatM = new THREE.MeshStandardMaterial({ color: 0x4a6fa8, metalness: 0.5, roughness: 0.35, emissive: 0xff5a1a, emissiveIntensity: 0 });
  const cells = new THREE.InstancedMesh(new THREE.CylinderGeometry(cellR, cellR, cellH, 10), heatM, rows * cols);
  const tmp = new THREE.Object3D();
  const rowZ = (r: number): number => -PL / 2 + 0.1 + r * ((PL - 0.2) / (rows - 1));
  let n = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      tmp.position.set(-PW / 2 + 0.1 + c * ((PW - 0.2) / (cols - 1)), 0.06 + cellH / 2, rowZ(r) + (r % 2 ? 0.035 : -0.035));
      tmp.updateMatrix();
      cells.setMatrixAt(n++, tmp.matrix);
    }
  }
  pack.add(cells);
  // 냉각수 관: 줄 사이를 뱀처럼 오가는 관
  const pipePts: THREE.Vector3[] = [new THREE.Vector3(PW / 2 + 0.25, 0.09, -PL / 2 - 0.05)];
  for (let r = 0; r < rows; r++) {
    const z = rowZ(r);
    const xa = r % 2 ? -PW / 2 + 0.06 : PW / 2 - 0.06;
    const xb = r % 2 ? PW / 2 - 0.06 : -PW / 2 + 0.06;
    pipePts.push(new THREE.Vector3(xa, 0.09, z), new THREE.Vector3(xb, 0.09, z));
  }
  pipePts.push(new THREE.Vector3(PW / 2 + 0.25, 0.09, PL / 2 + 0.05));
  const pipeCurve = new THREE.CatmullRomCurve3(pipePts, false, 'centripetal', 0.2);
  const pipe = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 220, 0.014, 8), new THREE.MeshStandardMaterial({ color: 0x9fd2ff, metalness: 0.2, roughness: 0.2, transparent: true, opacity: 0.55 }));
  pack.add(pipe);
  const coolant = new FlowDots(pipeCurve, { count: 70, color: 0x5fd0ff, size: 0.07, speed: 0.35 });
  pack.add(coolant);
  // 히트 펌프(팩 옆 상자 + 도는 팬)
  const hp = new THREE.Group();
  hp.position.set(PW / 2 + 0.42, 0.0, 0);
  pack.add(hp);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.42, 0.42), darkMetal({ color: 0x2b3038 }));
  hp.add(box);
  const fan = new THREE.Group();
  fan.position.set(0, 0.0, 0.215);
  hp.add(fan);
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.15, 0.01), new THREE.MeshStandardMaterial({ color: 0xc8ced6, metalness: 0.8, roughness: 0.3 }));
    b.position.y = 0.07;
    const h = new THREE.Group();
    h.rotation.z = (i / 5) * Math.PI * 2;
    h.add(b);
    fan.add(h);
  }
  // 충전구(팩 앞 왼쪽)
  const port = new THREE.Vector3(-PW / 2 - 0.02, 0.02, 0.2);
  const portM = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.09), darkMetal({ color: 0x15181c }));
  portM.position.copy(port);
  pack.add(portM);
  const portRing = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 24), emissive(0x5fd7ff, 3));
  portRing.rotation.y = Math.PI / 2;
  portRing.position.copy(port).add(new THREE.Vector3(-0.022, 0, 0));
  pack.add(portRing);

  // 플러그 + 선(움직일 때 다시 만든다)
  const plug = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.07), gloss(0x2a2d33, 0.3));
  root.add(plug);
  const cableM = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.6 });
  let cable: THREE.Mesh | null = null;
  const from = new THREE.Vector3(-1.05 + 0.02, 1.25, -0.35 + 0.06);
  const holsterPos = new THREE.Vector3(-1.05 + 0.15, 1.05, -0.35 + 0.1);
  const portWorld = port.clone().add(pack.position).add(new THREE.Vector3(-0.1, 0, 0));
  let plugK = 0;
  let plugTo = 0;
  const placePlug = (): void => {
    const p = holsterPos.clone().lerp(portWorld, plugK);
    p.y += Math.sin(plugK * Math.PI) * 0.35;
    plug.position.copy(p);
    plug.rotation.y = plugK > 0.5 ? 0 : Math.PI / 2;
    const mid = from.clone().lerp(p, 0.5);
    mid.y = Math.min(from.y, p.y) - 0.45;
    if (cable) {
      cable.geometry.dispose();
      cable.removeFromParent();
    }
    cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from, mid, p]), 24, 0.018, 6), cableM);
    root.add(cable);
  };
  placePlug();

  mergeAlike(fan);
  bakeToOne(root, [plug, fan, cells, coolant, portRing, stripe, ...(cable ? [cable] : [])]);
  let soc = 0.2;
  let heat = 0.1;
  let flow = 0.3;
  let active = false;
  let mC: { set(k: number, text?: string): void } | null = null;
  let mH: { set(k: number, text?: string): void } | null = null;
  let btn: HTMLButtonElement | null = null;
  let fanA = 0;
  let idleT = 0;

  const experience = {
    enter(x: ExperienceCtx): void {
      active = true;
      // 빼 둔 상태에서 시작(학생이 직접 꽂는다)
      plugTo = 0;
      plugK = 0;
      placePlug();
      soc = 0.2;
      heat = 0.1;
      x.panel.title(TEXT.charge.title, TEXT.techWall.kicker);
      x.panel.text(TEXT.charge.intro);
      btn = x.panel.button(plugTo > 0.5 ? TEXT.charge.unplug : TEXT.charge.plug, () => {
        plugTo = plugTo > 0.5 ? 0 : 1;
        if (btn) btn.textContent = plugTo > 0.5 ? TEXT.charge.unplug : TEXT.charge.plug;
        sfx(plugTo > 0.5 ? 'open' : 'close', 0.6);
      }, true);
      mC = x.panel.meter(TEXT.charge.charge);
      mH = x.panel.meter(TEXT.charge.heat);
      x.panel.text([TEXT.charge.pump, TEXT.charge.note], 'mk-exp-small');
      const w = new THREE.Vector3();
      root.getWorldPosition(w);
      x.focus({ pos: [w.x + 0.6, w.y + 2.0, w.z + 2.9], target: [w.x, w.y + 0.5, w.z] }, 1.0);
      x.setOrbitLimits(1.6, 6);
    },
    update(): void {},
    exit(): void {
      active = false;
      mC = mH = null;
      btn = null;
      plugTo = 0;
    }
  };

  return {
    object: root,
    experience,
    tick(dt: number, t: number): void {
      if (!active) {
        // 걷는 동안: 꽂고 8초 충전 → 빼고 4초
        idleT = (idleT + dt) % 12;
        plugTo = idleT < 8 ? 1 : 0;
      }
      const k0 = plugK;
      plugK = approach(plugK, plugTo, 0.9, dt);
      if (plugK !== k0) placePlug();
      const on = plugK > 0.99;
      // 충전 세기: 잔량이 적을 때 세고, 찰수록 약해짐
      const power = on ? Math.max(0.15, 1 - soc * 0.95) : 0;
      soc = on ? Math.min(1, soc + power * 0.05 * dt) : active ? soc : approach(soc, 0.2, 0.05, dt);
      if (soc >= 0.999 && !active) soc = 0.2;
      heat = approach(heat, 0.1 + power * 0.75, 0.25, dt);
      flow = approach(flow, 0.25 + heat * 1.6, 0.6, dt);
      heatM.emissiveIntensity = heat * 1.6;
      coolant.speed = flow * 0.9;
      coolant.setColor(heat > 0.5 ? 0x9ee7ff : 0x5fd0ff);
      coolant.update(dt);
      fanA += flow * 10 * dt;
      fan.rotation.z = fanA;
      (portRing.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 3 + Math.sin(t * 6) * 1.5 : 1.5;
      mC?.set(soc, `${Math.round(soc * 100)}%`);
      mH?.set(heat, '');
    }
  };
}
