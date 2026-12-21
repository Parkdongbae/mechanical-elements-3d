// 반도체관 ★ 칩 만들기 체험 구역(fab/) — 체험 작업자(Opus) 몫. 지금은 빈 껍데기(주인이 만듦).
//
// 지킬 약속(docs/lee-halls-plan.md 「구역 약속」·반도체관 표, docs/lee-text/chip.md D 절, docs/lee-text/_fixes.md 「반도체관」):
// - 범위: x 4 ~ 18, z −16 ~ 16 (방 56×32×8, 가운데 [0,0], 북쪽 = −z). 이 밖에 물체·충돌을 두지 않는다.
//   비워 둘 자리(주인이 쓴다): x 4 ~ 5 · z 9.5 ~ 13 (체험 구역 입구 패널), 바닥 띠 x 17.4 ~ 18.6 (「2020 → 지금」 띠),
//   천장 y 7.2 위(주인의 천장 등·구역 표지). 방 벽·바닥·천장 조명은 주인이 짓는다.
// - 꼴: `export function buildFab(c: Ctx): Zone` (Zone 은 ../zone.ts). stations = 이 구역이 단 본 전시대 수(2).
//   전시대 id: `chip-fab-process`(여덟 단계, 「감광액 벗기기」 포함), `chip-fab-dust`(먼지 미니 과제). 등록은 c.kit.station({...}) 로 직접.
// - 글: 화면 글은 모두 ../data.ts 의 `TEXT.fab` 묶음에만 쓴다(다른 묶음은 고치지 않는다). 숫자는 값 표 「채택」 값만, 체험 숫자는 「모형 값」 표시.
// - 재질·도우미: ../common.ts(Ctx·Palette·light·roundPlinth·boxPlinth·tagSheet·TagBag·Board·fitView). common.ts 는 고치지 말고 모자라면 이 폴더에 만든다.
//   움직이지 않는 메시는 c.statics 에 넣는다 — 주인이 buildFab 뒤에 합친다(mergeStatic + collapseStatics). 움직이는 것은 c.kit.root 에 따로.
//   kit.panel 패널·전시대 받침·바닥 빛도 주인이 마지막에 합친다(mergeKitPanels·mergePedestals·mergeStationPools).
// - 그리기 호출: 이 구역 + now 구역을 합쳐 관 전체 위 시점에서 100 쯤. 그림자 조명은 쓰지 않는다(주인이 관 전체 3개 몫을 쓴다).
// - 전용 장면은 x.isolate(group) 로. 체험 exit() 에서 바꾼 것을 모두 되돌린다. 밝은/어두운 두 모드는 c.bright 로 고른다.
// - 다른 폴더(주인 파일·now/)는 고치지 않는다. 이 껍데기 머리 주석의 약속은 지우지 말고 아래에 덧붙인다.
//
// ── 체험 작업자가 덧붙임 ──
// 방 안 자리(x 5.4 ~ 17.0):
//   북쪽(z −15.6 ~ −5.2) 클린룸 칸: 구멍 뚫린 바닥 무늬, 천장 공기 거름 장치(노란 빛 판), 노란 유리 칸막이,
//     큰 노광 장치 모형(흰 몸통 + 노란 창 속 광원·마스크 받침·렌즈 기둥·웨이퍼 받침), 천장 운반 레일과 매달린 웨이퍼 운반 상자, 상자 선반.
//   칸막이 가운데 바람으로 먼지 터는 문(지나갈 수 있음), 그 남쪽 방진복 걸이(방진복 갈아입는 곳).
//   남쪽: 전시대 chip-fab-process(체험 입구, 조작대) · chip-fab-dust(작은 유리방 모형), 가운데 「한 층을 만든 단면」 큰 모형(아주 크게 키운 모형).
// 체험: play.ts(칩 한 층 만들기, 전용 장면 world.ts), dust.ts(먼지 미니 과제, 전용 장면). 계산 sim.ts, 단면 그림 section.ts, 계기 hud.ts.

import * as THREE from 'three';
import type { Ctx } from '../common';
import type { Zone } from '../zone';
import { light, boxPlinth, tagSheet, canvasTex, person, rod, FAB_COLOR } from '../common';
import { emissive, darkMetal } from '../../../../musk/kit/mats';
import { FONT, css } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { TEXT } from '../data';
import { FabPlay } from './play';
import { DustPlay } from './dust';
import { ORDER, apply, freshState, N, CW, colX, SUB_H, FILM_H, FILM2_H, DOPE_H, WELL_H } from './sim';
import { SEC_COL } from './section';

const T = TEXT.fab;
const BAY = { x0: 5.4, x1: 17.0, z0: -15.6, z1: -5.2 };
const GATE_X = 11.2;
const ST_PROCESS: [number, number] = [8.6, 1.2];
const ST_DUST: [number, number] = [14.4, 1.2];
const MODEL = { x: 14.7, z: 7.4 };
const OPTIC = { x: 7.4, z: 6.8 };
const PATH = { x: 11.2, z0: 3.4, z1: 13.4, w: 1.8 };

/** 구멍 뚫린 바닥 무늬 */
function tileTex(bright: boolean): THREE.CanvasTexture {
  const t = canvasTex(128, 128, (g) => {
    g.fillStyle = bright ? '#d6d8dc' : '#2e3036';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = bright ? '#9da2aa' : '#1a1b1f';
    for (let y = 0; y < 6; y++)
      for (let x = 0; x < 6; x++) {
        g.beginPath();
        g.arc(14 + x * 20, 14 + y * 20, 4.2, 0, Math.PI * 2);
        g.fill();
      }
    g.strokeStyle = bright ? '#b5b9c0' : '#45474e';
    g.lineWidth = 4;
    g.strokeRect(0, 0, 128, 128);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set((BAY.x1 - BAY.x0) / 0.6, (BAY.z1 - BAY.z0) / 0.6);
  return t;
}

/** 천장 공기 거름 장치 판 */
function ffuTex(): THREE.CanvasTexture {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = '#fff3c4';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(150,128,60,0.35)';
    g.lineWidth = 2;
    for (let i = 10; i < 256; i += 10) {
      g.beginPath();
      g.moveTo(i, 8);
      g.lineTo(i, 248);
      g.stroke();
    }
    g.strokeStyle = '#8a7a48';
    g.lineWidth = 12;
    g.strokeRect(0, 0, 256, 256);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set((BAY.x1 - BAY.x0) / 1.2, (BAY.z1 - BAY.z0) / 1.2);
  return t;
}

/** 웨이퍼 운반 상자(앞이 열리는 통) — 원점 = 바닥 가운데 */
function foup(shell: THREE.Material, dark: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.4), shell);
  body.position.y = 0.17;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.3, 0.04), dark);
  lid.position.set(0, 0.17, 0.215);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.16), dark);
  handle.position.set(0, 0.365, 0);
  g.add(body, lid, handle);
  return g;
}

/** 걸린 방진복(옷걸이에 매달린 흰 옷) — 원점 = 걸이 */
function hangingSuit(m: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, x: number, y: number, rz = 0): void => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, 0);
    mesh.rotation.z = rz;
    g.add(mesh);
  };
  add(new THREE.SphereGeometry(0.13, 12, 8), 0, -0.2);
  add(new THREE.CapsuleGeometry(0.17, 0.42, 4, 10), 0, -0.68);
  add(new THREE.CapsuleGeometry(0.06, 0.5, 4, 8), -0.24, -0.66, 0.12);
  add(new THREE.CapsuleGeometry(0.06, 0.5, 4, 8), 0.24, -0.66, -0.12);
  add(new THREE.CapsuleGeometry(0.075, 0.62, 4, 8), -0.09, -1.32);
  add(new THREE.CapsuleGeometry(0.075, 0.62, 4, 8), 0.09, -1.32);
  g.scale.z = 0.7;
  return g;
}

/** 체험 입구 조작대: 비스듬한 판에 여덟 걸음 그림 */
function processConsole(c: Ctx): THREE.Group {
  const g = new THREE.Group();
  const dm = c.P.get('fab:console', () => darkMetal({ color: 0x23272e }));
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.46, 0.56), dm);
  body.position.y = 0.23;
  g.add(body);
  const top = new THREE.Group();
  top.position.set(0, 0.5, 0);
  top.rotation.x = 0.55;
  g.add(top);
  top.add(new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.05, 0.7), dm));
  const tex = canvasTex(680, 448, (x) => {
    x.fillStyle = '#100e08';
    x.fillRect(0, 0, 680, 448);
    x.strokeStyle = css(FAB_COLOR);
    x.lineWidth = 6;
    x.strokeRect(8, 8, 664, 432);
    x.fillStyle = '#fff6d8';
    x.textAlign = 'center';
    x.textBaseline = 'top';
    x.font = `900 42px ${FONT}`;
    x.fillText(T.process.sign, 340, 26);
    x.font = `700 24px ${FONT}`;
    x.fillStyle = '#d9caa0';
    x.fillText(T.process.signSub, 340, 78);
    ORDER.forEach((st, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const cx = 92 + col * 166;
      const cy = 170 + row * 130;
      x.fillStyle = 'rgba(245,207,58,0.16)';
      x.strokeStyle = css(FAB_COLOR);
      x.lineWidth = 3;
      x.beginPath();
      x.roundRect(cx - 74, cy - 40, 148, 96, 14);
      x.fill();
      x.stroke();
      x.fillStyle = css(FAB_COLOR);
      x.font = `900 30px ${FONT}`;
      x.textBaseline = 'middle';
      x.fillText(String(i + 1), cx, cy - 12);
      x.fillStyle = '#fff6d8';
      x.font = `800 22px ${FONT}`;
      x.fillText(T.play.steps[st].name, cx, cy + 24);
    });
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.66), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.4 }));
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.027;
  top.add(face);
  // 작은 웨이퍼(돌림판 위)
  const wafer = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 48), c.M.silicon);
  wafer.position.set(0.36, 0.47, -0.16);
  g.add(wafer);
  mergeStatic(g);
  return g;
}

/** 먼지 과제 전시물: 작은 유리방(천장 거름 장치 + 웨이퍼 + 먼지 알 + 아래로 흐르는 공기 줄) */
function dustBox(c: Ctx): THREE.Group {
  const g = new THREE.Group();
  const glassM = new THREE.MeshStandardMaterial({ color: 0xfff3c0, transparent: true, opacity: 0.18, roughness: 0.05, depthWrite: false });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.7), glassM);
  box.position.y = 0.34;
  box.renderOrder = 2;
  g.add(box);
  const frame = c.M.frame;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.6, 0.03), frame);
      p.position.set(sx * 0.465, 0.34, sz * 0.365);
      g.add(p);
    }
  const ffu = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.05, 0.76), emissive(0xfff0b8, 1.8));
  ffu.position.y = 0.665;
  g.add(ffu);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.04, 0.76), frame);
  base.position.y = 0.02;
  g.add(base);
  const table = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.3), c.M.steel);
  table.position.y = 0.12;
  g.add(table);
  const wafer = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.01, 40), c.M.silicon);
  wafer.position.y = 0.205;
  g.add(wafer);
  const dustM = new THREE.MeshStandardMaterial({ color: 0xb99a66, roughness: 0.9, emissive: 0x2a1e0a });
  const flowM = emissive(0x8fd8ff, 1.4);
  for (let i = 0; i < 14; i++) {
    const d = new THREE.Mesh(new THREE.IcosahedronGeometry(0.012, 0), dustM);
    const a = i * 2.4;
    d.position.set(Math.cos(a) * (0.24 + (i % 3) * 0.06), 0.26 + ((i * 37) % 30) / 80, Math.sin(a) * 0.2);
    g.add(d);
  }
  for (let i = 0; i < 5; i++) {
    const ln = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.36, 0.006), flowM);
    ln.position.set(-0.32 + i * 0.16, 0.44, 0.22);
    g.add(ln);
  }
  mergeStatic(g, [box]);
  return g;
}

/** 큰 노광 장치(모형): 흰 몸통 + 노란 창 + 속(광원 → 마스크 받침 → 렌즈 기둥 → 웨이퍼 받침) */
function scanner(c: Ctx, white: THREE.Material, glassM: THREE.Material, yel: THREE.Material): void {
  const S = c.statics;
  const x0 = 7.6;
  const x1 = 15.4;
  const z0 = -13.6;
  const z1 = -9.6;
  const H = 3.0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    S.add(mesh);
    return mesh;
  };
  const dm = c.M.frame;
  // 몸통: 받침·뒤판·옆판·윗판(앞은 유리창)
  add(new THREE.BoxGeometry(x1 - x0, 0.3, z1 - z0), dm, cx, 0.15, cz);
  add(new THREE.BoxGeometry(x1 - x0 - 0.3, H - 0.3, 0.12), white, cx, 0.3 + (H - 0.3) / 2, z0 + 0.06);
  add(new THREE.BoxGeometry(0.14, H - 0.3, z1 - z0), white, x0 + 0.07, 0.3 + (H - 0.3) / 2, cz);
  add(new THREE.BoxGeometry(0.14, H - 0.3, z1 - z0), white, x1 - 0.07, 0.3 + (H - 0.3) / 2, cz);
  add(new THREE.BoxGeometry(x1 - x0 + 0.04, 0.22, z1 - z0 + 0.04), white, cx, H + 0.11, cz);
  // 앞면: 아래 판 + 유리창 + 창틀(노란 빛 줄)
  add(new THREE.BoxGeometry(x1 - x0 - 0.3, 0.7, 0.1), white, cx, 0.3 + 0.35, z1 - 0.06);
  const win = add(new THREE.BoxGeometry(x1 - x0 - 0.3, H - 1.1, 0.03), glassM, cx, 1.0 + (H - 1.1) / 2, z1 - 0.06);
  win.renderOrder = 2;
  add(new THREE.BoxGeometry(x1 - x0 - 0.3, 0.06, 0.06), yel, cx, H - 0.06, z1 + 0.01);
  add(new THREE.BoxGeometry(x1 - x0 - 0.3, 0.06, 0.06), yel, cx, 1.03, z1 + 0.01);
  // 속: 광원 상자(오른쪽 위) → 빛 길 관 → 마스크 받침 → 렌즈 기둥 → 웨이퍼 받침
  const lx = cx + 1.0;
  add(new THREE.BoxGeometry(1.5, 0.6, 1.4), dm, x1 - 1.1, H - 0.6, cz);
  add(new THREE.CylinderGeometry(0.13, 0.13, x1 - 1.85 - (lx + 0.9), 16).rotateZ(Math.PI / 2), c.M.steel, (lx + 0.9 + x1 - 1.85) / 2, H - 0.6, cz);
  add(new THREE.BoxGeometry(1.8, 0.12, 1.5), c.M.steel, lx, H - 0.88, cz);
  add(new THREE.CylinderGeometry(0.5, 0.42, 1.1, 28), c.M.steel, lx, H - 1.55, cz);
  for (let k = 0; k < 3; k++) add(new THREE.TorusGeometry(0.51, 0.03, 6, 28).rotateX(Math.PI / 2), dm, lx, H - 1.15 - k * 0.32, cz);
  add(new THREE.BoxGeometry(2.0, 0.2, 1.6), dm, lx, 0.62, cz);
  add(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 32), c.M.silicon, lx, 0.735, cz);
  // 빛 길(보라 빛 줄): 렌즈 기둥 아래 → 웨이퍼
  const beam = c.P.get('fab:beam', () => emissive(0x9a8cff, 2.4));
  add(new THREE.CylinderGeometry(0.05, 0.12, 0.42, 12), beam, lx, 0.96, cz);
  // 왼쪽: 웨이퍼 넣는 곳(상자 받침 둘)
  for (const zz of [-0.55, 0.55]) add(new THREE.BoxGeometry(0.7, 0.9, 0.6), dm, x0 + 0.9, 0.3 + 0.45, cz + zz * 1.1);
  c.kit.collider.addBox(cx, cz, (x1 - x0) / 2 + 0.1, (z1 - z0) / 2 + 0.1);
  c.kit.outlines.push([
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
    [x0, z0]
  ]);
}

/** 북쪽 벽(z = −16) 배경 그림: /lee/bg/cleanroom.jpg(2:1). 파일이 없으면 뒤판 색만 남는다 */
function cleanroomMural(c: Ctx): void {
  // 노광 장치(윗면 약 3.2 m)에 가리지 않게 그 위에 건다: 아래 3.3 m ~ 위 6.8 m(천장 거름 장치 아래)
  const mw = 7.0;
  const mh = mw / 2;
  const y0 = 3.3;
  const cx = 11.5;
  const cy = y0 + mh / 2;
  const zw = -16 + 0.07;
  const mat = new THREE.MeshBasicMaterial({ color: c.bright ? 0xe9e2cc : 0x3a3528, toneMapped: true });
  new THREE.TextureLoader().load(
    '/lee/bg/cleanroom.jpg',
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      mat.map = tex;
      mat.color.setScalar(c.bright ? 1.0 : 0.72);
      mat.needsUpdate = true;
    },
    undefined,
    () => {}
  );
  const m = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mat);
  m.position.set(cx, cy, zw);
  m.userData.noAO = true;
  m.name = 'fab:mural';
  c.kit.root.add(m);
  const back = new THREE.Mesh(new THREE.BoxGeometry(mw + 0.16, mh + 0.16, 0.03), c.M.frame);
  back.position.set(cx, cy, -16 + 0.035);
  c.statics.add(back);
  // 아래 오른쪽 구석 글(노광 장치에 가리지 않는 자리)
  const cap = canvasTex(512, 128, (g) => {
    g.fillStyle = 'rgba(12,15,20,0.88)';
    g.beginPath();
    g.roundRect(0, 0, 512, 128, 16);
    g.fill();
    g.fillStyle = '#ffe9a8';
    g.font = `800 34px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const words = T.room.muralNote.split(' ');
    const half = Math.ceil(words.length / 2);
    g.fillText(words.slice(0, half).join(' '), 256, 42);
    g.fillText(words.slice(half).join(' '), 256, 88);
  });
  const cm = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.35), new THREE.MeshBasicMaterial({ map: cap, transparent: true }));
  cm.position.set(cx + mw / 2 - 0.8, y0 + 0.28, zw + 0.02);
  cm.renderOrder = 2;
  c.kit.root.add(cm);
}

/** 「한 층을 만든 단면」 큰 모형(맞는 순서로 여덟 걸음을 마친 단면) — 원점 = 받침 윗면 가운데, 앞면 +z. k = 줄임 비 */
function finishedSection(c: Ctx, group: THREE.Group, k: number): void {
  let s = freshState();
  for (const st of ORDER) s = apply(s, st, 0);
  const mk = (name: string, color: number, rough: number, metal = 0.05): THREE.Material =>
    c.P.get(`fab:sec-${name}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  const mats = {
    base: mk('base', SEC_COL.base, 0.42, 0.35),
    well: mk('well', SEC_COL.well, 0.55),
    dope: mk('dope', SEC_COL.dope, 0.5),
    film: mk('film', SEC_COL.film, 0.25),
    film2: mk('film2', SEC_COL.film2, 0.32)
  };
  const DZ = 1.0;
  const box = (m: THREE.Material, x0: number, x1: number, y0: number, y1: number): void => {
    if (y1 - y0 < 0.002) return;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry((x1 - x0) * k, (y1 - y0) * k, DZ), m);
    mesh.position.set(((x0 + x1) / 2) * k, ((y0 + y1) / 2 + SUB_H) * k, 0);
    group.add(mesh);
  };
  // 같은 층이 이어지는 칸은 한 상자로
  const runs = (val: (i: number) => [number, number] | null, m: THREE.Material): void => {
    let i = 0;
    while (i < N) {
      const v = val(i);
      if (!v) {
        i++;
        continue;
      }
      let j = i + 1;
      while (j < N) {
        const w = val(j);
        if (!w || w[0] !== v[0] || w[1] !== v[1]) break;
        j++;
      }
      box(m, colX(i) - CW / 2, colX(j - 1) + CW / 2, v[0], v[1]);
      i = j;
    }
  };
  const dd = (i: number): number => (s.doped[i]! > 0.5 ? DOPE_H : 0);
  const ww = (i: number): number => (s.well[i] ? WELL_H : 0);
  runs((i) => [-SUB_H, -Math.max(ww(i), dd(i))], mats.base);
  runs((i) => (ww(i) > dd(i) ? [-ww(i), -dd(i)] : null), mats.well);
  runs((i) => (dd(i) ? [-dd(i), 0] : null), mats.dope);
  runs((i) => (s.film[i]! > 0.5 ? [0, FILM_H] : null), mats.film);
  runs((i) => {
    const b = s.film[i]! > 0.5 ? FILM_H : 0;
    return [b, b + FILM2_H];
  }, mats.film2);
}

/** 바닥 「여덟 걸음」 길 그림(위 = 북쪽). 1번이 남쪽 끝 */
function pathTex(bright: boolean): THREE.CanvasTexture {
  const W = 240;
  const Hc = Math.round((W * (PATH.z1 - PATH.z0)) / PATH.w);
  return canvasTex(W, Hc, (g) => {
    g.clearRect(0, 0, W, Hc);
    const n = ORDER.length;
    const th = Hc / n;
    ORDER.forEach((st, i) => {
      const y = Hc - (i + 1) * th;
      g.fillStyle = bright ? 'rgba(245,207,58,0.30)' : 'rgba(245,207,58,0.16)';
      g.strokeStyle = bright ? 'rgba(176,132,10,0.9)' : 'rgba(245,207,58,0.85)';
      g.lineWidth = 5;
      g.beginPath();
      g.roundRect(14, y + 12, W - 28, th - 44, 16);
      g.fill();
      g.stroke();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = bright ? '#7a5800' : '#f5cf3a';
      g.font = `900 46px ${FONT}`;
      g.fillText(String(i + 1), W / 2, y + 12 + (th - 44) * 0.36);
      g.fillStyle = bright ? '#2a2210' : '#fff3cf';
      g.font = `800 25px ${FONT}`;
      g.fillText(T.play.steps[st].name, W / 2, y + 12 + (th - 44) * 0.74);
      // 다음 칸으로 가는 화살표(북쪽)
      if (i < n - 1) {
        g.fillStyle = bright ? 'rgba(176,132,10,0.9)' : 'rgba(245,207,58,0.85)';
        g.beginPath();
        g.moveTo(W / 2, y - 2);
        g.lineTo(W / 2 - 16, y + 12);
        g.lineTo(W / 2 + 16, y + 12);
        g.closePath();
        g.fill();
      }
    });
  });
}

/** 빛 길 모형: 받침 위에 광원 → 마스크(구멍 넷) → 렌즈 → 웨이퍼. 빛 판은 구멍마다 렌즈로 모여 줄어든 무늬로 웨이퍼에 닿는다 */
function opticModel(c: Ctx, tags: { text: string; pos: [number, number, number]; color?: number }[]): void {
  const S = c.statics;
  const { x, z } = OPTIC;
  const ph = 0.4;
  boxPlinth(c, x, z, 1.25, 0.75, ph, true);
  const frame = c.M.frame;
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, px: number, py: number, pz: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x + px, py, z + pz);
    S.add(mesh);
    return mesh;
  };
  const yW = ph + 0.06;
  const yL = ph + 1.05;
  const yM = ph + 2.05;
  const yS = ph + 2.6;
  const half = 0.42;
  // 기둥 넷 + 웨이퍼 + 렌즈 테 + 마스크 판 + 광원 상자
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.05, yS + 0.3 - ph, 0.05), frame, sx * 1.05, (ph + yS + 0.3) / 2, sz * 0.55);
  add(new THREE.CylinderGeometry(0.55, 0.55, 0.03, 48), c.M.silicon, 0, yW, 0);
  const ringG = new THREE.TorusGeometry(0.62, 0.035, 8, 40);
  ringG.rotateX(Math.PI / 2);
  add(ringG, frame, 0, yL, 0);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.4, 0.04, 0.04), frame, sx * 0.85, yL, 0);
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI - Math.PI / 2;
    prof.push(new THREE.Vector2(Math.cos(a) * 0.6, Math.sin(a) * 0.08));
  }
  const lens = add(new THREE.LatheGeometry(prof, 40), c.P.get('fab:lensGlass', () => new THREE.MeshStandardMaterial({ color: 0xbfe4ff, transparent: true, opacity: 0.45, roughness: 0.05, depthWrite: false })), 0, yL, 0);
  lens.renderOrder = 2;
  const maskW = 1.9;
  const holes = [-0.6, -0.2, 0.2, 0.6];
  const hw = 0.09;
  let x0 = -maskW / 2;
  for (const hx of [...holes, maskW / 2 + hw]) {
    const x1 = Math.min(maskW / 2, hx - hw);
    if (x1 - x0 > 0.01) add(new THREE.BoxGeometry(x1 - x0, 0.03, 0.9), c.P.get('fab:chrome', () => new THREE.MeshStandardMaterial({ color: 0x2c3038, metalness: 0.9, roughness: 0.3 })), (x0 + x1) / 2, yM, 0);
    x0 = hx + hw;
  }
  add(new THREE.BoxGeometry(1.2, 0.3, 0.8), frame, 0, yS + 0.15, 0);
  const glowM = emissive(0xb8aaff, 3);
  add(new THREE.BoxGeometry(1.1, 0.02, 0.7), glowM, 0, yS - 0.011, 0);
  // 빛 판(앞뒤 두 장): 광원 → 마스크, 구멍마다 → 렌즈 → 웨이퍼(줄고 뒤집힌 자리)
  const pos: number[] = [];
  const quad = (a: number[], b: number[], cc: number[], d: number[]): void => {
    for (const p of [a, b, cc, a, cc, d]) pos.push(x + p[0]!, p[1]!, z + p[2]!);
  };
  for (const zz of [0.28, -0.28]) {
    quad([-0.5, yS - 0.03, zz], [0.5, yS - 0.03, zz], [0.5, yM + 0.02, zz], [-0.5, yM + 0.02, zz]);
    for (const hx of holes) {
      quad([hx - hw, yM - 0.02, zz], [hx + hw, yM - 0.02, zz], [half, yL + 0.08, zz], [-half, yL + 0.08, zz]);
      const xi = -hx * 0.5;
      quad([-half, yL - 0.08, zz], [half, yL - 0.08, zz], [xi + hw * 0.5, yW + 0.02, zz], [xi - hw * 0.5, yW + 0.02, zz]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const sheetM = c.P.get('fab:lightSheet', () =>
    c.bright
      ? new THREE.MeshBasicMaterial({ color: 0x7a5cff, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide })
      : new THREE.MeshBasicMaterial({ color: 0x8c7bff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
  );
  const sheet = new THREE.Mesh(geo, sheetM);
  sheet.renderOrder = 3;
  S.add(sheet);
  // 이름표: 틀 왼쪽 바깥에 작게(모형을 가리지 않게), 제목은 광원 위
  const ot: { text: string; pos: [number, number, number]; color?: number }[] = [];
  const left = (t: string, y: number, w: number): void => {
    ot.push({ text: t, pos: [x - 1.18 - w / 2, y, z + 0.3] });
  };
  ot.push({ text: T.room.opticTitle, pos: [x, yS + 0.55, z + 0.3] });
  left(T.play.tags.lamp, yS + 0.12, 0.3);
  left(T.play.tags.mask, yM, 1.62);
  left(T.play.tags.lens, yL, 1.38);
  left(T.room.opticWafer, yW + 0.1, 0.92);
  ot.push({ text: TEXT.scaleBig, pos: [x, ph - 0.17, z + 0.77], color: 0x9fb0c6 });
  S.add(tagSheet(ot, 0.11));
  void tags;
  light(c, [x + 0.6, 6.6, z + 3.2], [x, 1.6, z], { color: 0xfff0c8, intensity: c.bright ? 150 : 90, angle: 0.34 });
}

export function buildFab(c: Ctx): Zone {
  const kit = c.kit;
  const S = c.statics;
  const bright = c.bright;
  const P = c.P;
  const white = P.get('fab:white', () => new THREE.MeshStandardMaterial({ color: bright ? 0xeeece4 : 0xa9a69c, roughness: 0.45, metalness: 0.05 }));
  const yel = P.get('fab:yel', () => emissive(FAB_COLOR, bright ? 1.8 : 2.8));
  const glassM = P.get('fab:glass', () => new THREE.MeshStandardMaterial({ color: 0xffe28a, transparent: true, opacity: bright ? 0.22 : 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false }));
  const shell = P.get('fab:foup', () => new THREE.MeshStandardMaterial({ color: 0xd6dbe2, roughness: 0.35, metalness: 0.05 }));
  const foupDark = P.get('fab:foupDark', () => new THREE.MeshStandardMaterial({ color: 0x3a4250, roughness: 0.5 }));
  const suitM = P.get('fab:suit', () => new THREE.MeshStandardMaterial({ color: bright ? 0xf4f6f8 : 0xb4b8bd, roughness: 0.7 }));
  const tags: { text: string; pos: [number, number, number]; yaw?: number; color?: number }[] = [];

  // ── 클린룸 칸: 바닥 무늬·천장 거름 장치 ──
  const bw = BAY.x1 - BAY.x0;
  const bd = BAY.z1 - BAY.z0;
  const bcx = (BAY.x0 + BAY.x1) / 2;
  const bcz = (BAY.z0 + BAY.z1) / 2;
  const tiles = new THREE.Mesh(new THREE.PlaneGeometry(bw, bd), P.get('fab:tiles', () => new THREE.MeshStandardMaterial({ map: tileTex(bright), roughness: 0.6, metalness: 0.2 })));
  tiles.rotation.x = -Math.PI / 2;
  tiles.position.set(bcx, 0.012, bcz);
  tiles.userData.noReflect = true;
  S.add(tiles);
  for (const [w, d, x, z] of [
    [bw, 0.06, bcx, BAY.z1 + 0.2],
    [bw, 0.06, bcx, BAY.z0 + 0.03],
    [0.06, bd, BAY.x0, bcz],
    [0.06, bd, BAY.x1, bcz]
  ] as const) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), yel);
    m.position.set(x, 0.022, z);
    S.add(m);
  }
  const ffuY = 6.9;
  const ffu = new THREE.Mesh(new THREE.PlaneGeometry(bw, bd), P.get('fab:ffu', () => new THREE.MeshBasicMaterial({ map: ffuTex(), color: bright ? 0xf2e2a0 : 0xe6cf80 })));
  ffu.rotation.x = Math.PI / 2;
  ffu.position.set(bcx, ffuY, bcz);
  S.add(ffu);
  // 틀은 흰색: 위에서 내려다볼 때 검은 판으로 보이지 않게
  const ffuFrame = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.3, 0.2, bd + 0.3), white);
  ffuFrame.position.set(bcx, ffuY + 0.11, bcz);
  S.add(ffuFrame);
  tags.push({ text: T.room.filter, pos: [BAY.x0 + 2.0, ffuY - 0.4, BAY.z1 + 0.05] });

  // ── 북쪽 벽 배경 그림(클린룸 복도, 2:1 그대로) ──
  cleanroomMural(c);

  // ── 노란 유리 칸막이(z = BAY.z1) + 바람으로 먼지 터는 문 ──
  const PH = 3.3;
  const gateHW = 1.25;
  for (const [a, b] of [
    [BAY.x0, GATE_X - gateHW - 0.25],
    [GATE_X + gateHW + 0.25, BAY.x1]
  ] as const) {
    const w = b - a;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w, PH - 0.14, 0.04), glassM);
    glass.position.set((a + b) / 2, 0.07 + (PH - 0.14) / 2, BAY.z1);
    glass.renderOrder = 2;
    S.add(glass);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.1), white);
    topRail.position.set((a + b) / 2, PH - 0.04, BAY.z1);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.1), white);
    botRail.position.set((a + b) / 2, 0.035, BAY.z1);
    S.add(topRail, botRail);
    const nPost = Math.max(1, Math.round(w / 1.4));
    for (let k = 0; k <= nPost; k++) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, PH - 0.15, 0.11), white);
      post.position.set(a + (w * k) / nPost, 0.07 + (PH - 0.15) / 2, BAY.z1);
      S.add(post);
    }
    kit.collider.addBox((a + b) / 2, BAY.z1, w / 2, 0.12);
    kit.outlines.push([
      [a, BAY.z1],
      [b, BAY.z1]
    ]);
  }
  // 문: 기둥 둘(바람 구멍 줄) + 윗상자
  const gz = BAY.z1;
  for (const sx of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.7, 1.4), white);
    col.position.set(GATE_X + sx * (gateHW + 0.04), 1.35, gz);
    S.add(col);
    for (let k = 0; k < 6; k++) {
      const nz = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10).rotateZ(Math.PI / 2), c.M.frame);
      nz.position.set(GATE_X + sx * (gateHW - 0.19), 0.6 + k * 0.32, gz + (k % 2 ? 0.3 : -0.3));
      S.add(nz);
    }
    kit.collider.addBox(GATE_X + sx * (gateHW + 0.04), gz, 0.24, 0.72);
  }
  const head = new THREE.Mesh(new THREE.BoxGeometry(gateHW * 2 + 0.9, 0.5, 1.4), white);
  head.position.set(GATE_X, 2.95, gz);
  S.add(head);
  const headLine = new THREE.Mesh(new THREE.BoxGeometry(gateHW * 2 + 0.6, 0.05, 0.02), yel);
  headLine.position.set(GATE_X, 2.78, gz + 0.71);
  S.add(headLine);
  tags.push({ text: T.room.shower, pos: [GATE_X, 3.45, gz + 0.72] });

  // ── 방진복 걸이(칸막이 남쪽, 서쪽) ──
  const rackZ = BAY.z1 + 1.15;
  const rx0 = 5.9;
  const rx1 = 8.9;
  S.add(rod([rx0, 2.05, rackZ], [rx1, 2.05, rackZ], 0.03, c.M.steel));
  for (const x of [rx0, rx1]) S.add(rod([x, 0.04, rackZ], [x, 2.05, rackZ], 0.035, c.M.steel));
  for (const x of [rx0, rx1]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.6), c.M.steel);
    foot.position.set(x, 0.02, rackZ);
    S.add(foot);
  }
  for (let i = 0; i < 4; i++) {
    const s = hangingSuit(suitM);
    s.position.set(rx0 + 0.45 + i * 0.7, 2.0, rackZ);
    S.add(s);
    S.add(rod([rx0 + 0.45 + i * 0.7, 2.04, rackZ], [rx0 + 0.45 + i * 0.7, 1.86, rackZ], 0.008, c.M.steel));
  }
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.42), white);
  bench.position.set(7.4, 0.46, rackZ + 1.0);
  S.add(bench);
  for (const x of [6.3, 8.5]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.36), c.M.steel);
    leg.position.set(x, 0.21, rackZ + 1.0);
    S.add(leg);
  }
  kit.collider.addBox((rx0 + rx1) / 2, rackZ + 0.45, (rx1 - rx0) / 2 + 0.15, 0.85);
  tags.push({ text: T.room.gown, pos: [(rx0 + rx1) / 2, 2.45, rackZ + 0.05] });

  // ── 칸 안: 노광 장치·운반 레일·상자 선반·작업자 ──
  scanner(c, white, glassM, yel);
  tags.push({ text: `${T.room.scanner} — ${T.room.scannerSub}`, pos: [11.5, 3.6, -9.5] });
  const railY = 5.6;
  const rail = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.6, 0.14, 0.24), c.M.steel);
  rail.position.set(bcx, railY, -7.6);
  S.add(rail);
  for (const x of [BAY.x0 + 0.8, bcx, BAY.x1 - 0.8]) S.add(rod([x, railY + 0.07, -7.6], [x, ffuY + 0.01, -7.6], 0.04, c.M.steel));
  const carrier = new THREE.Group();
  const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.5), c.M.frame);
  trolley.position.y = -0.22;
  carrier.add(trolley);
  carrier.add(rod([0, -0.37, 0], [0, -1.3, 0], 0.012, c.M.steel));
  const fp = foup(shell, foupDark);
  fp.position.y = -1.72;
  carrier.add(fp);
  carrier.position.set(bcx, railY, -7.6);
  kit.root.add(carrier);
  mergeStatic(carrier);
  for (const zz of [-0.55, 0.55]) {
    const f = foup(shell, foupDark);
    f.position.set(7.6 + 0.9, 1.2, -11.6 + zz * 1.1);
    f.rotation.y = -Math.PI / 2;
    S.add(f);
  }
  const shelfX = 16.3;
  for (const y of [0.05, 0.75, 1.45]) {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 2.6), c.M.steel);
    sh.position.set(shelfX, y, -7.2);
    S.add(sh);
    for (const zz of [-0.8, 0, 0.8]) {
      const f = foup(shell, foupDark);
      f.position.set(shelfX, y + 0.02, -7.2 + zz);
      f.rotation.y = -Math.PI / 2;
      S.add(f);
    }
  }
  for (const zz of [-1.3, 1.3]) S.add(rod([shelfX, 0, -7.2 + zz], [shelfX, 1.85, -7.2 + zz], 0.025, c.M.steel));
  kit.collider.addBox(shelfX, -7.2, 0.45, 1.45);
  tags.push({ text: T.room.foup, pos: [shelfX - 0.1, 2.2, -5.75] });
  const wy = Math.PI * 0.85;
  const worker = person(suitM, 1.72);
  worker.position.set(9.2, 0, -7.0);
  worker.rotation.y = wy;
  S.add(worker);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.03), foupDark);
  visor.position.set(9.2 + Math.sin(wy) * 0.115, 1.6, -7.0 + Math.cos(wy) * 0.115);
  visor.rotation.y = wy;
  S.add(visor);
  kit.collider.addCircle(9.2, -7.0, 0.35);
  tags.push({ text: T.room.lightNote, pos: [bcx + 2.6, 4.3, BAY.z1 + 0.06], color: 0xffd76a });
  tags.push({ text: TEXT.person, pos: [9.2, 2.05, -6.8], color: 0x9fb0c6 });

  // ── 「한 층을 만든 단면」 큰 모형(남동쪽) ──
  const k = 0.38;
  const mw = 12 * k;
  const mh = 0.5;
  boxPlinth(c, MODEL.x, MODEL.z, mw / 2 + 0.3, 0.75, mh, true);
  const secG = new THREE.Group();
  finishedSection(c, secG, k);
  secG.position.set(MODEL.x, mh, MODEL.z);
  S.add(secG);
  const topY = mh + (SUB_H + FILM_H + FILM2_H) * k;
  tags.push({ text: T.play.result.big, pos: [MODEL.x - mw / 2 + 0.75, topY + 0.3, MODEL.z + 0.3] });
  tags.push({ text: TEXT.scaleBig, pos: [MODEL.x + 0.85, topY + 0.3, MODEL.z + 0.3], color: 0x9fb0c6 });
  const lg = T.play.legend;
  const legend: { text: string; pos: [number, number, number]; color?: number }[] = [];
  const lrow = (items: [string, number][], y: number): void =>
    items.forEach(([t, col], i) => legend.push({ text: t, pos: [MODEL.x - mw / 2 + 0.75 + i * 1.55, y, MODEL.z + 0.775], color: col }));
  lrow(
    [
      [lg.base, SEC_COL.base],
      [lg.well, SEC_COL.well],
      [lg.dope, SEC_COL.dope]
    ],
    0.36
  );
  lrow(
    [
      [lg.film, SEC_COL.film],
      [lg.film2, SEC_COL.film2]
    ],
    0.16
  );
  const legendSheet = tagSheet(legend, 0.1);
  S.add(legendSheet);
  light(c, [MODEL.x, 6.6, MODEL.z + 3.0], [MODEL.x, 0.9, MODEL.z], { color: 0xfff0c8, intensity: c.bright ? 160 : 40, angle: 0.36 });

  // ── 빛 길 모형(남서쪽): 빛 → 마스크 → 렌즈 → 웨이퍼, 렌즈가 무늬를 줄여 찍는다 ──
  opticModel(c, tags);

  // ── 바닥 「여덟 걸음」 길(남쪽 → 북쪽 클린룸 문) ──
  const path = new THREE.Mesh(new THREE.PlaneGeometry(PATH.w, PATH.z1 - PATH.z0), new THREE.MeshBasicMaterial({ map: pathTex(bright), transparent: true, depthWrite: false }));
  path.rotation.x = -Math.PI / 2;
  path.position.set(PATH.x, 0.013, (PATH.z0 + PATH.z1) / 2);
  path.renderOrder = 1;
  path.userData.noReflect = true;
  S.add(path);

  // ── 전시대 ──
  const play = new FabPlay(kit);
  const dust = new DustPlay(kit);
  kit.station({
    id: T.process.id,
    title: T.process.title,
    pos: ST_PROCESS,
    object: processConsole(c),
    pedestal: 'square',
    size: 0.66,
    verb: T.process.verb,
    desc: T.process.desc,
    experience: play
  });
  kit.station({
    id: T.dust.id,
    title: T.dust.title,
    pos: ST_DUST,
    object: dustBox(c),
    pedestal: 'square',
    size: 0.62,
    verb: T.dust.verb,
    desc: T.dust.desc,
    experience: dust
  });

  // ── 빛(노란 클린룸 빛) ──
  light(c, [bcx - 2.5, ffuY - 0.25, -6.0], [10.6, 1.4, -11.0], { color: 0xffd98a, intensity: bright ? 620 : 220, angle: 0.55 });
  light(c, [bcx + 3.5, ffuY - 0.25, -6.5], [16.0, 1.0, -8.0], { color: 0xffd98a, intensity: bright ? 320 : 120, angle: 0.45 });
  const bayFill = new THREE.PointLight(0xffd56a, bright ? 6 : 5, 12, 1.4);
  bayFill.position.set(bcx, 4.6, -9.0);
  kit.root.add(bayFill);

  const sheet = tagSheet(tags, 0.18);
  sheet.name = 'fab:tags';
  S.add(sheet);

  let tt = 0;
  return {
    stations: 2,
    update(dt: number) {
      tt += dt;
      // 운반 상자: 천장 레일을 따라 천천히 오간다
      carrier.position.x = bcx + Math.sin(tt * 0.16) * (bw / 2 - 1.4);
    },
    dispose() {
      play.dispose();
      dust.dispose();
    }
  };
}
