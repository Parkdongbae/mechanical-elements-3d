// 휴대전화관 ★ 「전화가 이어지는 길」 구역 — cell/ 작업자 몫(주인이 만든 빈 껍데기). 이 폴더 밖은 고치지 않는다.
//
// 약속(docs/lee-halls-plan.md 휴대전화관 표, docs/lee-text/phone.md, docs/lee-text/_fixes.md):
// - 범위: x 3~15(경계는 zone.ts 의 CELL_X·NOW_X), z −15~15. 경계선 양쪽 0.8 m(BAND_KEEP)는 주인의 바닥 띠·입구 패널 자리라 비워 둔다.
//   x = 3 근처 z 10~13.6 에는 주인의 구역 입구 패널(「전화가 이어지는 길」)이 선다. 방 벽·바닥·천장·조명 띠는 주인이 만든다.
//   북쪽 벽(z = −15) 의 x 3~15 구간은 이 구역 몫(벽 패널 phone-wall-cell 「셀이 이어지는 지도」 — 글은 CELL.wall).
// - 꼴: `export function buildCell(c: Ctx): Zone` — c 는 주인이 넘기는 이 구역 전용 Ctx(재질 모음 c.P·c.M 은 관 공용, c.statics 는 이 구역 전용).
//   움직이지 않는 것은 c.statics 에 넣는다(주인이 구역을 다 지은 뒤 mergeStatic + collapseStatics 로 합친다 — 합친 뒤에는 재질 값을 바꿔도 안 바뀐다).
//   움직이거나 색이 바뀌는 것은 c.kit.root 에 직접 붙인다. 돌려주는 Zone.stations = 이 구역이 세운 전시대 수(extra 제외).
// - 전시대 2개: `phone-cell-hex`(셀은 왜 벌집 모양일까), `phone-handover`(★ 전화가 이어지는 길 체험, 전용 장면 — x.isolate).
// - 글: data.ts 의 `CELL` 묶음만 쓰고 고친다(조작 단추 글도 CELL 에 더한다). 다른 묶음(TEXT·EARLY·NOW)은 고치지 않는다.
// - 그리기 호출: 관 전체 위 시점 300 이하 — 이 구역과 now/ 를 합쳐 약 110. 반복 물체는 InstancedMesh, 글자 판은 tagSheet 로 묶는다.
//
// 이 구역에 둔 것:
//  · 기지국 철탑 모형(세 다리 트러스, 세 방향 안테나 판, 접시 안테나, 장비함, 낮은 울타리) — 북동쪽 [12.4, −11.4], 높이 6.2 m(실제보다 작게 줄인 모형)
//  · 육각 칸 바닥 무늬(철탑이 한 칸의 가운데) — x 3.8~14.2, z −14.6~7
//  · phone-cell-hex — 기울인 도시 지도 판에 원·삼각형·사각형·육각형 셀 깔기(hexTable.ts)
//  · phone-handover — 줄인 도시·산 모형 + 흐름 선, [E] 로 전용 장면 체험(scene.ts)
//  · 북쪽 벽 패널 phone-wall-cell 「셀이 이어지는 지도」(세 칸 도해)

import * as THREE from 'three';
import type { Ctx } from '../common';
import { canvasTex, floorDecal, light, tagSheet, PHONE_COLOR, TEAL_LIGHT } from '../common';
import type { Zone } from '../zone';
import { CELL } from '../data';
import { WALL_DECOR_FRONT } from '../../../../musk/kit/room';
import { FONT } from '../../../../musk/kit/text';
import { towerGeo, bar } from './tower';
import { hexTableModel, HexExp } from './hexTable';
import { buildDiorama } from './diorama';
import { CellExperience } from './scene';

const TOWER: [number, number] = [12.4, -11.4];
const TOWER_H = 6.2;
const HEX_POS: [number, number] = [6.4, -7.0];
const HAND_POS: [number, number] = [10.0, 1.2];
const HEX_A = 1.1;

function hexPath(g: CanvasRenderingContext2D, cx: number, cy: number, a: number): void {
  g.beginPath();
  for (let k = 0; k < 6; k++) {
    const x = cx + Math.cos((k * Math.PI) / 3) * a;
    const y = cy + Math.sin((k * Math.PI) / 3) * a;
    if (k) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.closePath();
}

/** 육각 칸 바닥 그림 */
function hexFloor(c: Ctx): void {
  const x0 = 3.8;
  const x1 = 14.2;
  const z0 = -14.6;
  const z1 = 7.0;
  const W = 640;
  const ppm = W / (x1 - x0);
  const Hh = Math.round((z1 - z0) * ppm);
  const bright = c.bright;
  const tex = canvasTex(W, Hh, (g) => {
    const P = (x: number, z: number): [number, number] => [(x - x0) * ppm, (z - z0) * ppm];
    const dx = 1.5 * HEX_A;
    const dz = Math.sqrt(3) * HEX_A;
    for (let i = -8; i <= 8; i++)
      for (let j = -12; j <= 12; j++) {
        const cx = TOWER[0] + i * dx;
        const cz = TOWER[1] + j * dz + (i & 1 ? dz / 2 : 0);
        if (cx < x0 - HEX_A || cx > x1 + HEX_A || cz < z0 - HEX_A || cz > z1 + HEX_A) continue;
        // 가장자리로 갈수록 옅게
        const edge = Math.min(cx - x0, x1 - cx, cz - z0, z1 - cz);
        const fade = Math.max(0, Math.min(1, (edge + 0.4) / 1.6));
        const ring = Math.round(Math.hypot((cx - TOWER[0]) / dx, (cz - TOWER[1]) / dz));
        const [px, py] = P(cx, cz);
        hexPath(g, px, py, HEX_A * ppm * 0.985);
        if (i === 0 && j === 0) {
          g.fillStyle = bright ? 'rgba(25,183,168,0.30)' : 'rgba(25,183,168,0.12)';
          g.fill();
        } else if (ring <= 1) {
          g.fillStyle = bright ? 'rgba(25,183,168,0.12)' : 'rgba(25,183,168,0.035)';
          g.fill();
        }
        g.strokeStyle = bright ? `rgba(14,140,128,${0.55 * fade})` : `rgba(50,150,142,${0.05 * fade})`;
        g.lineWidth = i === 0 && j === 0 ? 6 : 3;
        g.stroke();
      }
  });
  floorDecal(c, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, tex, 0.007, 1);
}

/** 철탑 모형(정적 묶음) + 이름표 */
function towerModel(c: Ctx): { antennaY: number } {
  const tg = towerGeo(TOWER_H, 'high');
  const steel = c.P.get('cell:steel', () => new THREE.MeshStandardMaterial({ color: 0xc3cad2, roughness: 0.38, metalness: 0.75 }));
  const white = c.P.get('cell:white', () => new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.45 }));
  const dark = c.P.get('cell:dark', () => new THREE.MeshStandardMaterial({ color: 0x59616b, roughness: 0.55, metalness: 0.35 }));
  const conc = c.P.get('cell:concrete', () => new THREE.MeshStandardMaterial({ color: 0xa7a59f, roughness: 0.92 }));
  const g = new THREE.Group();
  g.position.set(TOWER[0], 0, TOWER[1]);
  g.rotation.y = 0.35;
  g.add(new THREE.Mesh(tg.steel, steel), new THREE.Mesh(tg.white, white), new THREE.Mesh(tg.dark, dark), new THREE.Mesh(tg.base, conc));
  // 낮은 울타리(기둥 + 두 줄 난간) — 철탑 둘레 2.9 m 네모
  const fence: THREE.BufferGeometry[] = [];
  const hs = 1.45;
  const corners: [number, number][] = [
    [-hs, -hs],
    [hs, -hs],
    [hs, hs],
    [-hs, hs]
  ];
  for (let k = 0; k < 4; k++) {
    const a = corners[k]!;
    const b = corners[(k + 1) % 4]!;
    const n = 4;
    for (let i = 0; i < n; i++) {
      const px = a[0] + ((b[0] - a[0]) * i) / n;
      const pz = a[1] + ((b[1] - a[1]) * i) / n;
      fence.push(bar(new THREE.Vector3(px, 0, pz), new THREE.Vector3(px, 0.55, pz), 0.018, 6).toNonIndexed());
    }
    for (const y of [0.25, 0.52]) fence.push(bar(new THREE.Vector3(a[0], y, a[1]), new THREE.Vector3(b[0], y, b[1]), 0.012, 6).toNonIndexed());
  }
  const fg = new THREE.BufferGeometry();
  {
    // 합치기(정적 묶음이 다시 합치지만, 여기서 한 도형으로 줄여 둔다)
    let n = 0;
    for (const f of fence) n += f.getAttribute('position').count;
    const pos = new Float32Array(n * 3);
    const nor = new Float32Array(n * 3);
    let o = 0;
    for (const f of fence) {
      pos.set(f.getAttribute('position').array as Float32Array, o * 3);
      nor.set(f.getAttribute('normal').array as Float32Array, o * 3);
      o += f.getAttribute('position').count;
      f.dispose();
    }
    fg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    fg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  }
  const fm = new THREE.Mesh(fg, c.M.frame);
  fm.rotation.y = -0.35;
  g.add(fm);
  // 바닥 콘크리트 판(바닥 무늬보다 위)
  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.06, 2.7), conc);
  pad.position.y = 0.03;
  pad.rotation.y = -0.35;
  g.add(pad);
  c.statics.add(g);
  c.kit.collider.addBox(TOWER[0], TOWER[1], 1.62, 1.62);
  // 이름표(관람객 쪽 +z 를 보게)
  const M = CELL.handover.modelTags;
  const tags = tagSheet(
    [
      { text: M.tower, pos: [TOWER[0] - 0.2, 1.05, TOWER[1] + 1.6] },
      { text: M.small, pos: [TOWER[0] - 0.2, 0.78, TOWER[1] + 1.6], color: 0x9aa6b4 },
      { text: M.antenna, pos: [TOWER[0] - 1.35, TOWER_H * 0.93, TOWER[1] + 0.55] },
      { text: M.dish, pos: [TOWER[0] - 1.2, TOWER_H * 0.72, TOWER[1] + 0.2] },
      { text: M.box, pos: [TOWER[0] + 1.05, 0.95, TOWER[1] + 1.35] },
      { text: M.cell, pos: [TOWER[0] - 0.1, 0.02, TOWER[1] + 2.05], pitch: Math.PI / 2 }
    ],
    0.13
  );
  c.statics.add(tags);
  // 조명(그림자 없음)
  light(c, [TOWER[0] - 2.2, c.kit.ceiling - 0.3, TOWER[1] + 3.2], [TOWER[0], 3.6, TOWER[1]], { color: TEAL_LIGHT, intensity: 260, angle: 0.42, lens: 'cool', cone: 0.06, shadow: true });
  return { antennaY: tg.antennaY };
}

/** 안테나에서 퍼지는 전파 고리(움직임 — kit.root) */
function waveRings(c: Ctx, y: number): { update(t: number): void } {
  const list: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.96, 1, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: c.bright ? 0x0e9a8c : 0x5ff0e0, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, blending: c.bright ? THREE.NormalBlending : THREE.AdditiveBlending, toneMapped: false })
    );
    m.position.set(TOWER[0], y, TOWER[1]);
    m.renderOrder = 4;
    c.kit.root.add(m);
    list.push(m);
  }
  return {
    update(t) {
      list.forEach((m, i) => {
        const k = (t * 0.32 + i / 3) % 1;
        m.scale.setScalar(0.5 + k * 3.4);
        (m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * (c.bright ? 0.6 : 0.5);
      });
    }
  };
}

/** 북쪽 벽 패널 도해: 기지국 하나의 셀 → 이어 붙인 셀 → 겹친 곳에서 통화 넘김 */
function drawWall(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const Wl = CELL.wall;
  g.save();
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  const cw = w / 3;
  const cy = y + h * 0.42;
  const a = Math.min(cw * 0.17, h * 0.15);
  const teal = '#19b7a8';
  const tower = (px: number, py: number): void => {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(px, py - 14);
    g.lineTo(px - 8, py + 9);
    g.lineTo(px + 8, py + 9);
    g.closePath();
    g.fill();
  };
  for (let s = 0; s < 3; s++) {
    const cx = x + cw * (s + 0.5);
    if (s === 0) {
      g.fillStyle = 'rgba(25,183,168,0.35)';
      hexPath(g, cx, cy, a * 1.3);
      g.fill();
      g.strokeStyle = teal;
      g.lineWidth = 4;
      g.stroke();
      // 퍼지는 전파
      g.strokeStyle = 'rgba(160,255,240,0.55)';
      g.lineWidth = 2.5;
      for (const r of [0.45, 0.75, 1.05]) {
        g.beginPath();
        g.arc(cx, cy, a * r, 0, Math.PI * 2);
        g.stroke();
      }
      tower(cx, cy);
    } else if (s === 1) {
      const aa = a * 0.62;
      const dx = 1.5 * aa;
      const dy = Math.sqrt(3) * aa;
      const cols = ['rgba(25,183,168,0.4)', 'rgba(80,150,230,0.38)', 'rgba(140,110,230,0.36)'];
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 1; j++) {
          const px = cx + i * dx;
          const py = cy + j * dy + (i & 1 ? dy / 2 : 0) + dy * 0.25;
          if (Math.abs(px - cx) > cw * 0.45 || Math.abs(py - cy) > h * 0.3) continue;
          hexPath(g, px, py, aa * 0.98);
          g.fillStyle = cols[(((i + 3) % 3) + (((j + 3) % 3) * 2)) % 3]!;
          g.fill();
          g.strokeStyle = 'rgba(200,255,248,0.75)';
          g.lineWidth = 2;
          g.stroke();
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.arc(px, py, 4, 0, Math.PI * 2);
          g.fill();
        }
    } else {
      const r = a * 1.05;
      const off = r * 0.78;
      g.fillStyle = 'rgba(25,183,168,0.35)';
      g.beginPath();
      g.arc(cx - off, cy, r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,181,71,0.32)';
      g.beginPath();
      g.arc(cx + off, cy, r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = teal;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(cx - off, cy, r, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = '#ffb547';
      g.beginPath();
      g.arc(cx + off, cy, r, 0, Math.PI * 2);
      g.stroke();
      tower(cx - off, cy);
      tower(cx + off, cy);
      // 걷는 길과 넘기는 곳
      g.strokeStyle = '#7dffb0';
      g.lineWidth = 4;
      g.setLineDash([10, 7]);
      g.beginPath();
      g.moveTo(cx - off - r * 0.6, cy + r * 0.55);
      g.lineTo(cx + off + r * 0.6, cy + r * 0.55);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#7dffb0';
      g.beginPath();
      g.arc(cx, cy + r * 0.55, 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.font = `800 ${Math.round(h * 0.06)}px ${FONT}`;
      g.fillText(Wl.handover, cx, cy + r * 0.55 + h * 0.075);
    }
    // 칸 아래 글
    g.fillStyle = '#ffffff';
    let fs = Math.round(h * 0.068);
    g.font = `800 ${fs}px ${FONT}`;
    while (fs > 14 && g.measureText(Wl.steps[s]!).width > cw * 0.92) {
      fs -= 2;
      g.font = `800 ${fs}px ${FONT}`;
    }
    g.fillText(Wl.steps[s]!, cx, y + h * 0.8);
    if (s < 2) {
      const ax = x + cw * (s + 1);
      g.fillStyle = teal;
      g.beginPath();
      g.moveTo(ax + 12, cy);
      g.lineTo(ax - 10, cy - 12);
      g.lineTo(ax - 10, cy + 12);
      g.closePath();
      g.fill();
    }
  }
  g.fillStyle = 'rgba(220,232,240,0.85)';
  g.font = `700 ${Math.round(h * 0.052)}px ${FONT}`;
  g.fillText(Wl.note, x + w / 2, y + h * 0.94);
  g.restore();
}

export function buildCell(c: Ctx): Zone {
  const kit = c.kit;
  hexFloor(c);
  const tw = towerModel(c);
  const waves = waveRings(c, tw.antennaY);

  // phone-cell-hex
  const hexSize = 0.85;
  const hexH = 0.82;
  const ht = hexTableModel(hexSize);
  const hexView = { pos: [HEX_POS[0] + 0.1, hexH + 2.25, HEX_POS[1] + 2.3] as [number, number, number], target: [HEX_POS[0], hexH + 0.25, HEX_POS[1] - 0.05] as [number, number, number] };
  kit.station({
    id: 'phone-cell-hex',
    title: CELL.hex.title,
    pos: HEX_POS,
    object: ht.group,
    pedestal: 'square',
    size: hexSize,
    height: hexH,
    verb: CELL.hex.verb,
    desc: CELL.hex.desc,
    experience: new HexExp(ht.map, hexView),
    view: hexView,
    bubbleY: hexH + 1.25
  });

  // phone-handover(★ 전용 장면 입구)
  const dio = buildDiorama();
  const exp = new CellExperience(kit);
  kit.station({
    id: 'phone-handover',
    title: CELL.handover.title,
    pos: HAND_POS,
    object: dio.group,
    pedestal: 'round',
    size: 1.5,
    height: 0.5,
    verb: CELL.handover.verb,
    desc: CELL.handover.desc,
    experience: exp,
    reach: 3.4,
    bubbleY: 1.7,
    view: { pos: [HAND_POS[0] + 0.4, 2.7, HAND_POS[1] + 3.4], target: [HAND_POS[0], 0.7, HAND_POS[1]] }
  });

  // 북쪽 벽 패널
  kit.panel({
    title: CELL.wall.title,
    kicker: CELL.wall.kicker,
    body: CELL.wall.body,
    color: PHONE_COLOR,
    pos: [9.4, -15 + WALL_DECOR_FRONT + 0.035],
    rotY: 0,
    width: 4.4,
    ratio: 0.7,
    drawAt: 'bottom',
    draw: drawWall,
    y: 2.55
  });

  return {
    stations: 2,
    update(dt, t) {
      dio.update(dt, t);
      waves.update(t);
    },
    dispose() {
      exp.dispose();
    }
  };
}
