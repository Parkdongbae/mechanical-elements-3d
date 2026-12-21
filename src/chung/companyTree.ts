// 로비 북쪽 벽의 「현대 회사 나무」: 둥근 벽을 따라 휜 큰 판(코드로 그린 그림).
// 뿌리 1947 현대토건사 → 줄기 1950 현대건설 → 가지 끝에 지금의 그룹과 회사(이름·연도·지금 소속 그룹만 — docs/chung-values.md 4절).
// 판은 벽 장식(WALL_DECOR_FRONT = 0.035 m)보다 앞(받침판 뒷면이 벽에서 0.05 m)에, 벽과 같은 곡률로 휘어 붙는다. 그리는 함수는 글자 기준선을 직접 정한다.
// 다른 박물관도 쓴다(이병철·이건희 박물관 「삼성 회사 지도」): buildCompanyTree 에 data 를 넘긴다. data 에 root·trunk 가 없으면
// 줄기·뿌리 대신 「하는 일로 묶은 지도」(그룹 상자를 가운데 마디에 잇는 꼴)로 그린다. data 를 안 넘기면 정주영 박물관의 TREE.

import * as THREE from 'three';
import { FONT, css, roundRect, wrapText } from '../musk/kit/text';
import { darkMetal, emissive } from '../musk/kit/mats';
import type { HallEntry } from '../musk/registry';
import { TREE } from './lobbyData';

/** 판에 쓰는 회사 하나(hall = 이 회사를 다루는 관 id) */
export interface TreeDataCompany {
  name: string;
  year?: string;
  detail?: string;
  hall?: string;
  /** 이 회사를 다루는 관이 여럿일 때(지도 꼴 전용 — 있으면 hall 대신 쓴다) */
  halls?: string[];
}

export interface TreeDataGroup {
  group: string;
  color: number;
  companies: TreeDataCompany[];
  hall?: string;
}

/** 판 글. root·trunk 가 있으면 나무, 없으면 지도(hub = 가운데 마디 글) */
export interface TreeData {
  kicker: string;
  title: string;
  note: string;
  root?: { year: string; name: string };
  trunk?: { year: string; name: string };
  rootNote?: string;
  hub?: string;
  groups: TreeDataGroup[];
}

const CW = 2800;
const CH = 1300;

/** 회사 상자 자리(캔버스 px) — 체험이 「그 회사」를 비출 때 쓴다 */
export interface TreeSlot {
  group: number;
  company: number;
  x: number;
  y: number;
}

function drawTree(g: CanvasRenderingContext2D, halls: HallEntry[], lobbyColor: number, TREE: TreeData): TreeSlot[] {
  const slots: TreeSlot[] = [];
  const amber = css(lobbyColor);
  // 바탕
  const bg = g.createLinearGradient(0, 0, 0, CH);
  bg.addColorStop(0, '#141a24');
  bg.addColorStop(1, '#0a0d13');
  g.fillStyle = bg;
  roundRect(g, 0, 0, CW, CH, 40);
  g.fill();
  const glow = g.createRadialGradient(CW / 2, CH * 0.95, 20, CW / 2, CH * 0.95, CW * 0.55);
  glow.addColorStop(0, amber + '38');
  glow.addColorStop(1, amber + '00');
  g.fillStyle = glow;
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = amber + 'b0';
  roundRect(g, 6, 6, CW - 12, CH - 12, 36);
  g.stroke();
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(255,255,255,0.10)';
  roundRect(g, 22, 22, CW - 44, CH - 44, 26);
  g.stroke();

  // 제목 줄
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.fillStyle = amber;
  g.fillRect(70, 66, 14, 120);
  g.font = `700 40px ${FONT}`;
  g.fillText(TREE.kicker, 108, 64);
  g.font = `900 92px ${FONT}`;
  g.fillStyle = '#ffffff';
  g.fillText(TREE.title, 104, 108);
  g.font = `500 38px ${FONT}`;
  g.fillStyle = '#c9d3e2';
  const noteLines = wrapText(g, TREE.note, 1150);
  noteLines.forEach((l, i) => g.fillText(l, 1560, 92 + i * 54));

  // 그룹 상자 자리(회사가 많은 그룹은 넓게)
  const groups = TREE.groups;
  const hubMode = !TREE.root || !TREE.trunk;
  // 지도 꼴은 그룹이 많아도 판 안에 들어오게 같은 너비로 나눈다(나무 꼴은 그대로)
  const widths = hubMode
    ? groups.map(() => Math.min(560, (CW - 120 - 40 * (groups.length - 1)) / groups.length))
    : groups.map((gr) => (gr.companies.length > 1 ? 560 : gr.companies.some((c) => c.hall) ? 500 : 470));
  const total = widths.reduce((x, y) => x + y, 0);
  const GAP = groups.length > 1 ? (CW - 120 - total) / (groups.length - 1) : 0;
  const TOP = 290;
  const ROW = 128;
  const HEAD = 88;
  let bx = 60;
  const boxes = groups.map((gr, i) => {
    const w = widths[i]!;
    const rows = gr.companies.map((c) => (hallsOf(c).length > 1 ? ROW + 34 : hallsOf(c).length ? ROW : ROW - 34));
    const h = HEAD + rows.reduce((x, y) => x + y, 0) + 18;
    const b = { x: bx, y: TOP, w, h, gr, rows };
    bx += w + GAP;
    return b;
  });

  if (!TREE.root || !TREE.trunk) {
    drawHub(g, boxes, amber, TREE.hub ?? '');
    boxes.forEach((b, gi) => drawGroup(g, b.x, b.y, b.w, b.h, b.gr, gi, halls, HEAD, b.rows, slots, true));
    return slots;
  }
  const root = TREE.root;
  const trunk = TREE.trunk;
  // 줄기·뿌리·가지
  const TX = CW / 2;
  const trunkTop = 900;
  const trunkBot = 1150;
  const wood = (w: number): CanvasGradient => {
    const lg = g.createLinearGradient(TX - w, 0, TX + w, 0);
    lg.addColorStop(0, '#6b4a2b');
    lg.addColorStop(0.5, '#b98552');
    lg.addColorStop(1, '#6b4a2b');
    return lg;
  };
  // 가지(줄기 꼭대기 → 상자 아래 가운데)
  g.lineCap = 'round';
  for (const b of boxes) {
    const ex = b.x + b.w / 2;
    const ey = b.y + b.h + 8;
    const w = 26 - Math.abs(ex - TX) / 160;
    g.strokeStyle = '#8a6239';
    g.lineWidth = Math.max(12, w);
    g.shadowColor = amber;
    g.shadowBlur = 18;
    g.beginPath();
    g.moveTo(TX, trunkTop + 30);
    g.bezierCurveTo(TX + (ex - TX) * 0.15, trunkTop - 160, ex, ey + 220, ex, ey);
    g.stroke();
    g.shadowBlur = 0;
    // 가지 끝 마디
    g.fillStyle = css(b.gr.color);
    g.beginPath();
    g.arc(ex, ey, 14, 0, Math.PI * 2);
    g.fill();
  }
  // 줄기
  g.fillStyle = wood(46);
  g.beginPath();
  g.moveTo(TX - 40, trunkBot);
  g.bezierCurveTo(TX - 30, trunkBot - 120, TX - 34, trunkTop + 80, TX - 22, trunkTop);
  g.lineTo(TX + 22, trunkTop);
  g.bezierCurveTo(TX + 34, trunkTop + 80, TX + 30, trunkBot - 120, TX + 40, trunkBot);
  g.closePath();
  g.fill();
  // 뿌리
  g.strokeStyle = '#7a5532';
  for (const [dx, w] of [
    [-260, 14],
    [-140, 18],
    [140, 18],
    [260, 14],
    [-60, 12],
    [60, 12]
  ] as const) {
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(TX + dx * 0.12, trunkBot - 10);
    g.quadraticCurveTo(TX + dx * 0.6, trunkBot + 10, TX + dx, trunkBot + 70);
    g.stroke();
  }
  // 땅 선
  g.strokeStyle = 'rgba(255,255,255,0.14)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(TX - 620, trunkBot + 4);
  g.lineTo(TX + 620, trunkBot + 4);
  g.stroke();

  // 뿌리 이름표(1947 현대토건사)
  const pill = (cx: number, cy: number, year: string, name: string, fill: string, ink: string, big: boolean): void => {
    g.font = `900 ${big ? 50 : 42}px ${FONT}`;
    const yw = g.measureText(year).width;
    g.font = `800 ${big ? 50 : 42}px ${FONT}`;
    const nw = g.measureText(name).width;
    const w = yw + nw + 90;
    const h = big ? 92 : 78;
    g.fillStyle = fill;
    roundRect(g, cx - w / 2, cy - h / 2, w, h, h / 2);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 3;
    g.stroke();
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = `900 ${big ? 50 : 42}px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(year, cx - w / 2 + 34, cy + 2);
    g.font = `800 ${big ? 50 : 42}px ${FONT}`;
    g.fillText(name, cx - w / 2 + 56 + yw, cy + 2);
  };
  pill(TX, trunkBot + 66, root.year, root.name, amber, '#1b1306', true);
  g.font = `600 32px ${FONT}`;
  g.fillStyle = '#aeb9c9';
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.fillText(TREE.rootNote ?? '', TX + 720, trunkBot + 46);
  pill(TX, trunkTop + 120, trunk.year, trunk.name, '#f3efe6', '#22252b', false);

  // 그룹 상자
  boxes.forEach((b, gi) => drawGroup(g, b.x, b.y, b.w, b.h, b.gr, gi, halls, HEAD, b.rows, slots));
  return slots;
}

/** 지도 꼴: 아래 가운데 마디에서 그룹 상자마다 가는 금빛 선(회로 선처럼 꺾어서) */
function drawHub(g: CanvasRenderingContext2D, boxes: { x: number; y: number; w: number; h: number; gr: TreeDataGroup }[], gold: string, hub: string): void {
  const HX = CW / 2;
  const HY = 1130;
  const bus = 1010;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const b of boxes) {
    const ex = b.x + b.w / 2;
    const ey = b.y + b.h + 8;
    g.strokeStyle = css(b.gr.color);
    g.lineWidth = 8;
    g.shadowColor = css(b.gr.color);
    g.shadowBlur = 14;
    g.beginPath();
    g.moveTo(HX, HY);
    g.lineTo(HX, bus + 40);
    g.lineTo(ex + (HX - ex) * 0.02, bus + 40);
    g.lineTo(ex, bus);
    g.lineTo(ex, ey);
    g.stroke();
    g.shadowBlur = 0;
    g.fillStyle = css(b.gr.color);
    g.beginPath();
    g.arc(ex, ey, 14, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = gold;
  g.beginPath();
  g.arc(HX, HY, 34, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.3)';
  g.lineWidth = 4;
  g.stroke();
  if (hub) {
    g.font = `800 40px ${FONT}`;
    g.fillStyle = '#e8eef8';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(hub, HX + 60, HY + 2);
  }
}

/** 회사를 다루는 관 id 들(halls 가 있으면 halls, 없으면 hall) */
function hallsOf(c: TreeDataCompany): string[] {
  return c.halls ?? (c.hall ? [c.hall] : []);
}

function drawGroup(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, gr: TreeDataGroup, gi: number, halls: HallEntry[], HEAD: number, rows: number[], slots: TreeSlot[], fit = false): void {
  const col = css(gr.color);
  g.fillStyle = 'rgba(255,255,255,0.06)';
  roundRect(g, x, y, w, h, 26);
  g.fill();
  g.strokeStyle = col + 'cc';
  g.lineWidth = 4;
  roundRect(g, x, y, w, h, 26);
  g.stroke();
  // 머리(그룹 이름)
  g.fillStyle = col;
  roundRect(g, x, y, w, HEAD, 26);
  g.fill();
  g.fillRect(x, y + HEAD - 26, w, 26);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.font = `900 44px ${FONT}`;
  g.fillStyle = gr.color === 0x9aa3ad || gr.color === 0xf5c518 ? '#14181f' : '#ffffff';
  g.fillText(gr.group, x + 28, y + HEAD / 2 + 2);
  // 회사: 이름 / 연도 / 이 회사를 다루는 관(관 문과 같은 색)
  let cy = y + HEAD + 12;
  gr.companies.forEach((c, ci) => {
    const cHalls = hallsOf(c).map((id) => halls.find((hh) => hh.id === id)).filter((hh): hh is HallEntry => !!hh);
    const hall = cHalls[0];
    g.fillStyle = hall ? css(hall.color) : 'rgba(255,255,255,0.4)';
    g.beginPath();
    g.arc(x + 36, cy + 30, 10, 0, Math.PI * 2);
    g.fill();
    g.textAlign = 'left';
    g.textBaseline = 'top';
    // 지도 꼴: 이름이 칸보다 길면 글자 크기를 줄여 한 줄에 담는다(나무 꼴은 그대로)
    let nameSize = 40;
    if (fit) {
      g.font = `800 ${nameSize}px ${FONT}`;
      while (nameSize > 28 && g.measureText(c.name).width > w - 80) {
        nameSize -= 2;
        g.font = `800 ${nameSize}px ${FONT}`;
      }
    } else g.font = `800 ${nameSize}px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(fit ? c.name : (wrapText(g, c.name, w - 80)[0] ?? c.name), x + 58, cy + 8 + (40 - nameSize) / 2);
    if (c.year) {
      g.font = `500 26px ${FONT}`;
      g.fillStyle = '#aab6c8';
      g.fillText(wrapText(g, c.year, w - 80)[0] ?? '', x + 58, cy + 56);
    }
    if (cHalls.length === 1) {
      g.font = `800 25px ${FONT}`;
      g.fillStyle = css(hall!.color);
      g.fillText(`→ ${hall!.name}`, x + 58, cy + 90);
    } else if (cHalls.length > 1) {
      // 관이 여럿: 관 이름을 관 색으로 이어 쓰되 칸이 모자라면 다음 줄로
      g.font = `800 25px ${FONT}`;
      let lx = x + 58;
      let ly = cy + 90;
      cHalls.forEach((hh, k) => {
        const label = (k === 0 ? '→ ' : '') + hh.name + (k < cHalls.length - 1 ? ' ·' : '');
        const lw = g.measureText(label + ' ').width;
        if (lx > x + 58 && lx + lw > x + w - 20) {
          lx = x + 58;
          ly += 32;
        }
        g.fillStyle = css(hh.color);
        g.fillText(label, lx, ly);
        lx += lw;
      });
    }
    slots.push({ group: gi, company: ci, x: x + w / 2, y: cy + 50 });
    cy += rows[ci]!;
  });
}

/** 판을 반지름 r 인 둥근 벽 곡률로 휜다(판 앞 = +z, 휜 가운데가 +z 쪽 r 거리) */
function bend(geo: THREE.BufferGeometry, r: number): void {
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const rr = r - z;
    const a = x / r;
    p.setXYZ(i, Math.sin(a) * rr, p.getY(i), r - Math.cos(a) * rr);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
}

export interface CompanyTree {
  object: THREE.Group;
  /** 판 가운데 각도·반지름·높이(카메라용) */
  angle: number;
  r: number;
  y: number;
  width: number;
  height: number;
  slots: TreeSlot[];
}

/**
 * 둥근 방(반지름 R)의 벽 angle 쪽에 붙는 회사 나무. width = 판 너비(m).
 */
export function buildCompanyTree(o: { R: number; angle: number; width: number; y: number; halls: HallEntry[]; lobbyColor: number; bright: boolean; data?: TreeData }): CompanyTree {
  const { R, angle, width } = o;
  const height = (width * CH) / CW;
  const c = document.createElement('canvas');
  c.width = CW;
  c.height = CH;
  const g = c.getContext('2d')!;
  const slots = drawTree(g, o.halls, o.lobbyColor, o.data ?? TREE);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  // 앞판(벽에서 0.12 m), 받침판(벽에서 0.07 m) — 둘 다 벽 장식보다 앞
  const rFace = R - 0.12;
  const rBack = R - 0.07;
  const group = new THREE.Group();
  const face = new THREE.PlaneGeometry(width, height, 72, 1);
  bend(face, rFace);
  const faceMesh = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: o.bright ? 0xffffff : 0xe8e8e8 }));
  faceMesh.userData.noAO = true;
  faceMesh.position.z = 0; // 판 기준 = 앞판
  group.add(faceMesh);
  // 받침판: 앞판보다 조금 크고 벽 쪽으로 0.05 m(두께 있는 판처럼 보이게 테두리 띠도)
  const back = new THREE.BoxGeometry(width + 0.16, height + 0.16, 0.04, 72, 1, 1);
  back.translate(0, 0, -(rBack - rFace) + 0.0);
  bend(back, rFace);
  const backMesh = new THREE.Mesh(back, o.bright ? new THREE.MeshStandardMaterial({ color: 0x2a3140, metalness: 0.6, roughness: 0.35 }) : darkMetal({ color: 0x111418, rough: 0.4 }));
  group.add(backMesh);
  // 아래 빛 띠(판 아래 선반)
  const ledge = new THREE.BoxGeometry(width * 0.9, 0.04, 0.12, 60, 1, 1);
  ledge.translate(0, -height / 2 - 0.2, 0.0);
  bend(ledge, rFace);
  group.add(new THREE.Mesh(ledge, emissive(o.lobbyColor, o.bright ? 1.2 : 2.6)));
  // 방 안 자리: 판 가운데가 반지름 rFace 에서 가운데를 본다
  group.position.set(Math.cos(angle) * rFace, o.y, Math.sin(angle) * rFace);
  group.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));
  return { object: group, angle, r: rFace, y: o.y, width, height, slots };
}
