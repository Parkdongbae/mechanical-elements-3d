// 서쪽 바닥 가운데의 큰 설치물: 태양 전지판 줄 → 메가팩(큰 모형) → 마을 미니어처 탁자로 이어지는 바닥 전선.
// 흐름 점은 「하루 전기 맞추기」 탁자의 시계·계산(충전/방전)을 그대로 따른다 — 낮에는 전지판 → 메가팩(채우기),
// 밤에는 메가팩 → 마을(꺼내 쓰기). 빈 바닥을 채우고, 마을 전시와 흐름이 끊기지 않게 잇는다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { HallKit } from '../../kit/hallkit';
import { FlowDots, glowSprite, lightPool } from '../../kit/fx';
import { darkMetal, emissive, stainless } from '../../kit/mats';
import { textSprite } from '../../kit/text';
import { mergeStatic } from '../../kit/merge';
import { polyline, solarMat } from './parts';
import type { Sample } from './sim';
import { TEXT } from './data';

export interface Plaza {
  update(dt: number, s: Sample, cap: number, packs: number): void;
}

/** 큰 메가팩 모형(원점 = 바닥 가운데, 긴 쪽 = x, 앞 = +z). 길이 L */
function bigMegapack(L: number): { group: THREE.Group; bar: THREE.Mesh; barMat: THREE.MeshStandardMaterial; H: number; D: number } {
  const g = new THREE.Group();
  const H = L * 0.32;
  const D = L * 0.19;
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xeef1f4, roughness: 0.38, metalness: 0.05, clearcoat: 0.4, clearcoatRoughness: 0.4, envMapIntensity: 1.0 });
  const dark = darkMetal({ color: 0x1c2026 });
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.6 });
  // 받침(검은 기초 위 회색 받침틀)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(L + 0.12, 0.08, D + 0.14), new THREE.MeshStandardMaterial({ color: 0x5e6670, roughness: 0.8 }));
  plinth.position.y = 0.04;
  g.add(plinth);
  const skid = new THREE.Mesh(new THREE.BoxGeometry(L - 0.1, 0.06, D - 0.06), dark);
  skid.position.y = 0.11;
  g.add(skid);
  // 몸통
  const body = new THREE.Mesh(new RoundedBoxGeometry(L, H, D, 4, 0.035), shell);
  body.position.y = 0.14 + H / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  // 지붕(조금 넓은 덮개) + 열 관리 팬 덮개 3개
  const roof = new THREE.Mesh(new RoundedBoxGeometry(L + 0.06, 0.07, D + 0.08, 3, 0.025), shell);
  roof.position.y = 0.14 + H + 0.03;
  g.add(roof);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * L * 0.3;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(D * 0.32, D * 0.34, 0.06, 32), shell);
    ring.position.set(x, 0.14 + H + 0.09, 0);
    g.add(ring);
    const grille = new THREE.Mesh(new THREE.CircleGeometry(D * 0.29, 32), dark);
    grille.rotation.x = -Math.PI / 2;
    grille.position.set(x, 0.14 + H + 0.121, 0);
    g.add(grille);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(D * 0.06, D * 0.06, 0.02, 16), seamMat);
    hub.position.set(x, 0.14 + H + 0.125, 0);
    g.add(hub);
  }
  // 앞 문짝: 세로 이음매 + 손잡이 + 아래 환기살
  const doors = 6;
  const dw = L / doors;
  for (let i = 1; i < doors; i++) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, H * 0.92, 0.01), seamMat);
    seam.position.set(-L / 2 + dw * i, 0.14 + H / 2, D / 2 + 0.002);
    g.add(seam);
  }
  for (let i = 0; i < doors; i++) {
    const cx = -L / 2 + dw * (i + 0.5);
    const handle = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.16, 0.03, 2, 0.01), stainless({ color: 0xcfd5dc, rough: 0.25 }));
    handle.position.set(cx + dw * 0.36, 0.14 + H * 0.5, D / 2 + 0.018);
    g.add(handle);
    for (let k = 0; k < 4; k++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(dw * 0.62, 0.014, 0.012), dark);
      slat.position.set(cx - dw * 0.05, 0.14 + H * 0.12 + k * 0.035, D / 2 + 0.004);
      g.add(slat);
    }
  }
  // 옆면 이음매
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.01, H * 0.9, D * 0.9), seamMat);
    side.position.set(sx * (L / 2 + 0.001), 0.14 + H / 2, 0);
    side.scale.x = 0.2;
    g.add(side);
  }
  // 저장량 띠(앞면 위)
  const trough = new THREE.Mesh(new THREE.BoxGeometry(L * 0.86, 0.06, 0.012), dark);
  trough.position.set(0, 0.14 + H * 0.86, D / 2 + 0.005);
  g.add(trough);
  mergeStatic(g);
  const barMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x3fe07a, emissiveIntensity: 3.5, toneMapped: false });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.04, 0.012), barMat);
  bar.geometry.translate(0.5, 0, 0);
  bar.position.set(-L * 0.42, 0.14 + H * 0.86, D / 2 + 0.012);
  bar.scale.x = 0.001;
  g.add(bar);
  return { group: g, bar, barMat, H, D };
}

/** 지상 태양 전지판 한 장(실물 크기 느낌, 원점 = 바닥, 남쪽 +z 를 보며 기울어짐) */
function solarRack(cols: number, rows: number): THREE.Group {
  const g = new THREE.Group();
  const pw = 1.0;
  const pd = 1.6;
  const tilt = (25 * Math.PI) / 180;
  const gap = 0.06;
  const mat = solarMat();
  const frame = stainless({ color: 0xb8c0ca, rough: 0.35 });
  const dark = darkMetal({ color: 0x2a2f36 });
  const n = cols * rows;
  const panel = new THREE.InstancedMesh(new THREE.BoxGeometry(pw, 0.035, pd), mat, n);
  const rim = new THREE.InstancedMesh(new THREE.BoxGeometry(pw + 0.03, 0.03, pd + 0.03), frame, n);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, 0));
  const lowY = 0.55;
  const cy = lowY + (Math.sin(tilt) * pd) / 2;
  let i = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c - (cols - 1) / 2) * (pw + gap);
      const z = (r - (rows - 1) / 2) * (Math.cos(tilt) * pd + 1.0);
      m4.compose(new THREE.Vector3(x, cy + 0.01, z), q, new THREE.Vector3(1, 1, 1));
      panel.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(x, cy - 0.005, z), q, new THREE.Vector3(1, 1, 1));
      rim.setMatrixAt(i, m4);
      i++;
    }
  }
  panel.castShadow = true;
  g.add(rim, panel);
  // 받침: 줄마다 가로 보 2개 + 기둥 (앞 낮게, 뒤 높게)
  const width = cols * (pw + gap);
  for (let r = 0; r < rows; r++) {
    const z0 = (r - (rows - 1) / 2) * (Math.cos(tilt) * pd + 1.0);
    const fz = z0 + (Math.cos(tilt) * pd) / 2 - 0.15;
    const bz = z0 - (Math.cos(tilt) * pd) / 2 + 0.15;
    const fy = lowY + 0.06;
    const by = lowY + Math.sin(tilt) * (pd - 0.3) + 0.06;
    for (const [zz, yy] of [
      [fz, fy],
      [bz, by]
    ] as const) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(width, 0.05, 0.05), frame);
      beam.position.set(0, yy - 0.04, zz);
      g.add(beam);
      for (const px of [-width / 2 + 0.2, 0, width / 2 - 0.2]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, yy - 0.04, 0.06), frame);
        post.position.set(px, (yy - 0.04) / 2, zz);
        g.add(post);
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.06, 12), dark);
        foot.position.set(px, 0.03, zz);
        g.add(foot);
      }
    }
  }
  mergeStatic(g, [panel, rim]);
  return g;
}

export function buildPlaza(kit: HallKit, villageEdge: [number, number]): Plaza {
  const root = new THREE.Group();
  kit.root.add(root);
  const T = TEXT.plaza;

  // 자리: 태양 전지판(북) → 메가팩(가운데) → 마을 탁자(서)
  const SX = -3.7;
  const SZ = -9.4;
  const MX = -3.7;
  const MZ = -5.4;
  const L = 3.6;

  // 바닥 판(설치물 받침): 낮은 콘크리트 판 + 초록 테
  // 판은 마을 탁자 앞까지 넓혀 전선이 모두 판 위로 지나가게(두께 3 cm — 걸어 올라가도 발이 묻히지 않게 얇게)
  const PX0 = villageEdge[0] + 0.1;
  const PX1 = SX + 2.5;
  const pad = new THREE.Mesh(new RoundedBoxGeometry(PX1 - PX0, 0.03, 7.4, 2, 0.012), new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.85 }));
  pad.position.set((PX0 + PX1) / 2, 0.015, (SZ + MZ) / 2 - 0.1);
  pad.receiveShadow = true;
  root.add(pad);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(PX1 - PX0 + 0.04, 0.012, 7.44), emissive(0x3fcf6a, 1.6));
  edge.position.set(pad.position.x, 0.006, pad.position.z);
  root.add(edge);

  const rack = solarRack(3, 2);
  rack.position.set(SX, 0.03, SZ);
  root.add(rack);
  kit.collider.addBox(SX, SZ, 1.75, 1.75);

  const mp = bigMegapack(L);
  mp.group.position.set(MX, 0.03, MZ);
  root.add(mp.group);
  kit.collider.addBox(MX, MZ, L / 2 + 0.15, mp.D / 2 + 0.2);

  // 바닥 전선 홈(어두운 띠) + 흐름 점
  const y = 0.045;
  const trench = (pts: [number, number][]): void => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i]!;
      const [bx, bz] = pts[i + 1]!;
      const len = Math.hypot(bx - ax, bz - az);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, len + 0.16), new THREE.MeshStandardMaterial({ color: 0x14181d, roughness: 0.5, metalness: 0.4 }));
      m.position.set((ax + bx) / 2, 0.036, (az + bz) / 2);
      m.rotation.y = Math.atan2(bx - ax, bz - az);
      root.add(m);
    }
  };
  const fromSolar: [number, number][] = [
    [SX, SZ + 1.6],
    [SX, MZ - mp.D / 2 - 0.05]
  ];
  const toVillage: [number, number][] = [
    [MX - L / 2 - 0.05, MZ],
    [villageEdge[0] + 0.3, MZ],
    [villageEdge[0] + 0.3, villageEdge[1]]
  ];
  trench(fromSolar);
  trench(toVillage);
  const yy = (p: [number, number][], h: number): [number, number, number][] => p.map(([x, z]) => [x, h, z]);
  const solarDots = new FlowDots(polyline(yy(fromSolar, y + 0.02)), { count: 16, color: 0xffd34a, size: 0.12, speed: 1.2 });
  const villageDots = new FlowDots(polyline(yy(toVillage, y + 0.02)), { count: 22, color: 0x5fd7ff, size: 0.12, speed: 1.2 });
  root.add(solarDots, villageDots);

  // 이름표
  const tagS = textSprite(T.solar, 0.3, { size: 64, color: '#fff3c4', glow: '#f5b83a' });
  tagS.position.set(SX, 2.35, SZ);
  const tagM = textSprite(T.pack, 0.24, { size: 64, color: '#d8ffe4', glow: '#3fcf6a' });
  tagM.position.set(MX, 0.03 + mp.H + 0.75, MZ);
  const tagV = textSprite(T.town, 0.2, { size: 60, color: '#d8f6ff', glow: '#5fd7ff' });
  tagV.position.set(villageEdge[0] + 0.3, 0.6, MZ);
  root.add(tagS, tagM, tagV);
  const stateTag = textSprite(T.charging, 0.18, { size: 60, color: '#ffffff', glow: '#3fcf6a' });
  stateTag.position.set(MX, 0.03 + mp.H + 0.45, MZ);
  const dischTag = textSprite(T.discharging, 0.18, { size: 60, color: '#ffffff', glow: '#5fd7ff' });
  dischTag.position.copy(stateTag.position);
  root.add(stateTag, dischTag);

  // 조명: 설치물 위 두 개 + 바닥 빛
  kit.spot({ target: [SX, 0.8, SZ], from: [SX + 1.2, ROOM_H - 0.4, SZ + 3.2], angle: 0.42, intensity: 160, color: 0xfff1d8, cone: true, coneOpacity: 0.05 });
  kit.spot({ target: [MX, 0.8, MZ], from: [MX + 1.5, ROOM_H - 0.4, MZ + 3.4], angle: 0.4, intensity: 150, color: 0xeefcff, cone: false });
  const pool = lightPool(3.6, 0x3fcf6a, 0.12);
  pool.position.set(SX, 0.04, (SZ + MZ) / 2);
  root.add(pool);
  const glow = glowSprite(0x3fe07a, 2.4, 0.18);
  glow.position.set(MX, 0.8, MZ + 0.6);
  root.add(glow);

  return {
    update(dt: number, s: Sample, cap: number, packs: number): void {
      const charging = packs > 0 && s.charge > 0.03;
      const discharging = packs > 0 && s.discharge > 0.03;
      solarDots.visible = s.gen > 0.05;
      solarDots.speed = 0.6 + 1.6 * Math.min(1, s.gen / 5);
      villageDots.visible = discharging;
      solarDots.update(dt);
      villageDots.update(dt);
      stateTag.visible = charging;
      dischTag.visible = discharging;
      const soc = cap > 0 ? s.soc / cap : 0;
      mp.bar.scale.x = Math.max(0.001, L * 0.84 * soc);
      mp.barMat.emissive.setHex(soc < 0.15 ? 0xff7a3a : soc < 0.45 ? 0xf5d63d : 0x3fe07a);
    }
  };
}

const ROOM_H = 7;
