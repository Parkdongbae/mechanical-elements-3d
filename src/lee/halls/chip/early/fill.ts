// 창업 세대 구역 채우기(전시대 없음): 반을 잘라 속을 보인 끌어올리는 로, 다 자란 규소 기둥 + 사람,
// 크게 키운 다리 달린 64K 디램 칩(덮개를 잘라 속을 보임), 남쪽 벽 그림 「웨이퍼에서 다리 달린 칩까지」, 옛 공장 바닥 구획 선.
// 모두 움직이지 않으므로 c.statics 에 넣는다(주인이 합친다). 글은 data.ts 의 TEXT.early.fill. 숫자 없음(일반 원리).

import * as THREE from 'three';
import { emissive } from '../../../../musk/kit/mats';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { TEXT } from '../data';
import { type Ctx, type TagBag, roundPlinth, boxPlinth, person, rod, canvasTex, EARLY_COLOR } from '../common';
import { ROOM_D } from '../zone';
import type { Part } from './index';

const F = TEXT.early.fill;

/** 반원통(뒤쪽 −z 절반만, 앞 +z 가 열림) */
function halfCyl(r: number, h: number, seg = 32, open = true): THREE.CylinderGeometry {
  return new THREE.CylinderGeometry(r, r, h, seg, 1, open, Math.PI / 2, Math.PI);
}

function furnace(c: Ctx, tags: TagBag): void {
  const X = -24.8;
  const Z = -5.6;
  const S = c.statics;
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(X + x, y, Z + z);
    S.add(mesh);
    return mesh;
  };
  const shell = c.P.get('ef:shell', () => new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 0.35, roughness: 0.4, side: THREE.DoubleSide }));
  const inner = c.P.get('ef:inner', () => new THREE.MeshStandardMaterial({ color: 0x5b6068, metalness: 0.2, roughness: 0.8, side: THREE.DoubleSide }));
  const cut = c.P.get('ef:cut', () => new THREE.MeshStandardMaterial({ color: 0xe0733a, roughness: 0.6 }));
  const heat = c.P.get('ef:heat', () => emissive(0xff7a2a, c.bright ? 1.6 : 2.6));
  const melt = c.P.get('ef:melt', () => emissive(0xffa24a, c.bright ? 1.4 : 2.4));
  const quartz = c.P.get('ef:quartz', () => new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.3, side: THREE.DoubleSide }));
  const arrow = c.P.get('ef:arrow', () => emissive(EARLY_COLOR, c.bright ? 1.8 : 2.8));

  // 받침(낮은 단)
  boxPlinth(c, X, Z, 1.35, 1.35, 0.3, true, c.M.glowEarly);
  const B = 0.3;
  // 아래 방(넓은 통): 바깥 벽 + 안 벽 + 자른 면 둘
  const R1 = 1.05;
  const H1 = 1.9;
  add(halfCyl(R1, H1), shell, 0, B + H1 / 2, 0);
  add(halfCyl(R1 - 0.12, H1 - 0.02), inner, 0, B + H1 / 2, 0);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.12, H1, 0.02), cut, s * (R1 - 0.06), B + H1 / 2, 0.012);
  // 바닥판·뚜껑(반원판)
  add(new THREE.CylinderGeometry(R1, R1, 0.08, 32, 1, false, Math.PI / 2, Math.PI), shell, 0, B + 0.04, 0);
  const lid = new THREE.CylinderGeometry(R1, 0.42, 0.42, 32, 1, true, Math.PI / 2, Math.PI);
  add(lid, shell, 0, B + H1 + 0.21, 0);
  // 가열기(뒤쪽 반 고리 넷)
  for (let k = 0; k < 4; k++) {
    const t = new THREE.TorusGeometry(0.78, 0.035, 6, 24, Math.PI).rotateX(-Math.PI / 2);
    add(t, heat, 0, B + 0.35 + k * 0.17, 0);
  }
  // 도가니(반) + 녹인 규소(반 원기둥 + 자른 면)
  const yc = B + 0.3;
  add(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 32, 1, false, Math.PI / 2, Math.PI), c.M.steel, 0, yc - 0.03, 0);
  add(halfCyl(0.56, 0.62), quartz, 0, yc + 0.31, 0);
  add(new THREE.CylinderGeometry(0.5, 0.5, 0.42, 32, 1, false, Math.PI / 2, Math.PI), melt, 0, yc + 0.21, 0);
  add(new THREE.PlaneGeometry(1.0, 0.42), melt, 0, yc + 0.21, 0.004);
  // 자라는 기둥(녹인 규소 위로) — 어깨 원뿔 + 몸통 + 가는 목 + 씨앗
  const ytop = yc + 0.42;
  add(new THREE.CylinderGeometry(0.22, 0.2, 0.7, 28), c.M.silicon, 0, ytop + 0.35 + 0.02, 0);
  add(new THREE.CylinderGeometry(0.03, 0.22, 0.22, 28), c.M.silicon, 0, ytop + 0.72 + 0.11, 0);
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 10), c.M.silicon, 0, ytop + 0.94 + 0.15, 0);
  // 위 끌어올림 통(좁은 통, 반) + 끌어올리는 줄 + 꼭대기 감는 장치
  const y2 = B + H1 + 0.42;
  const R2 = 0.42;
  const H2 = 1.6;
  add(halfCyl(R2, H2), shell, 0, y2 + H2 / 2, 0);
  add(halfCyl(R2 - 0.08, H2), inner, 0, y2 + H2 / 2, 0);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.08, H2, 0.02), cut, s * (R2 - 0.04), y2 + H2 / 2, 0.012);
  const yh = y2 + H2;
  add(new THREE.BoxGeometry(1.0, 0.42, 0.7), c.M.frame, 0, yh + 0.21, -0.12);
  add(new THREE.CylinderGeometry(0.16, 0.16, 0.6, 16).rotateZ(Math.PI / 2), c.M.steel, 0, yh + 0.21, 0.28);
  S.add(rod([X, ytop + 1.24, Z], [X, yh + 0.08, Z], 0.008, c.M.steel));
  // 위로 끌어올리는 화살표(원뿔) + 도는 방향 반 고리
  add(new THREE.ConeGeometry(0.1, 0.22, 16), arrow, 0.48, y2 + 0.9, 0.25);
  S.add(rod([X + 0.48, y2 + 0.2, Z + 0.25], [X + 0.48, y2 + 0.8, Z + 0.25], 0.025, arrow));
  add(new THREE.TorusGeometry(0.3, 0.018, 6, 24, Math.PI * 1.4).rotateX(Math.PI / 2), arrow, 0, ytop + 0.55, 0);
  // 옆 조작 상자(옛 공장 설비 느낌)
  add(new THREE.BoxGeometry(0.5, 1.5, 0.7), c.M.white, 1.65, 0.75, -0.4);
  add(new THREE.BoxGeometry(0.02, 0.5, 0.5), c.M.ink, 1.39, 1.15, -0.4);
  c.kit.collider.addBox(X + 1.65, Z - 0.4, 0.35, 0.45);

  const yaw = 0.35;
  tags.add(F.furnace, [X, yh + 0.75, Z + 0.3], { color: EARLY_COLOR, yaw });
  tags.add(F.furnaceSimple, [X, yh + 0.55, Z + 0.3], { color: EARLY_COLOR, yaw });
  tags.add(F.pull, [X + 1.05, y2 + 1.25, Z + 0.4], { color: EARLY_COLOR, yaw });
  tags.add(F.grow, [X + 0.95, ytop + 0.9, Z + 0.6], { color: EARLY_COLOR, yaw });
  tags.add(F.heater, [X - 1.15, B + 1.25, Z + 0.45], { color: EARLY_COLOR, yaw });
  tags.add(F.crucible, [X, B + 0.18, Z + 1.0], { color: EARLY_COLOR, yaw });
}

function ingot(c: Ctx, tags: TagBag): void {
  // 끌어올리는 로 곁(로에서 나온 것이 이 기둥이에요)
  const X = -21.5;
  const Z = -3.0;
  roundPlinth(c, X, Z, 0.75, 0.2, true, c.M.glowEarly);
  const S = c.statics;
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, y: number): void => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(X, y, Z);
    S.add(mesh);
  };
  const y0 = 0.2;
  // 받침 고리 + 꼬리 원뿔 + 몸통 + 어깨 + 목·씨앗
  add(new THREE.TorusGeometry(0.17, 0.03, 8, 28).rotateX(Math.PI / 2), c.M.steel, y0 + 0.08);
  add(new THREE.CylinderGeometry(0.16, 0.04, 0.22, 28), c.M.silicon, y0 + 0.11);
  add(new THREE.CylinderGeometry(0.165, 0.165, 1.75, 36), c.M.silicon, y0 + 0.22 + 0.875);
  add(new THREE.CylinderGeometry(0.02, 0.165, 0.2, 28), c.M.silicon, y0 + 1.97 + 0.1);
  add(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 8), c.M.silicon, y0 + 2.17 + 0.07);
  const man = person(c.M.mannequin, 1.7);
  man.position.set(X + 0.5, 0.2, Z + 0.15);
  man.rotation.y = -0.3;
  S.add(man);
  tags.add(F.ingot, [X, 2.75, Z + 0.2], { color: EARLY_COLOR, yaw: 0.3 });
  tags.add(`${F.ingotNote} · ${TEXT.person}`, [X, 2.55, Z + 0.2], { color: EARLY_COLOR, yaw: 0.3 });
}

function bigDip(c: Ctx, tags: TagBag): void {
  const X = -15.6;
  const Z = 12.3;
  const PH = 0.35;
  boxPlinth(c, X, Z, 1.75, 0.85, PH, true, c.M.glowEarly);
  const S = c.statics;
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): void => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(X + x, y, Z + z);
    S.add(mesh);
  };
  const L = 2.7;
  const Wd = 0.9;
  const T = 0.32;
  const yb = PH + 0.34; // 몸통 아래면
  const yt = yb + T;
  // 몸통: 가운데 구멍(덮개를 잘라 냄)을 둘러싼 네 덩이 + 구멍 바닥
  const hx = 0.5;
  const hz = 0.24;
  const depth = 0.14;
  add(new THREE.BoxGeometry(L / 2 - hx, T, Wd), c.M.ink, -(hx + (L / 2 - hx) / 2), yb + T / 2, 0);
  add(new THREE.BoxGeometry(L / 2 - hx, T, Wd), c.M.ink, hx + (L / 2 - hx) / 2, yb + T / 2, 0);
  add(new THREE.BoxGeometry(hx * 2, T, Wd / 2 - hz), c.M.ink, 0, yb + T / 2, -(hz + (Wd / 2 - hz) / 2));
  add(new THREE.BoxGeometry(hx * 2, T, Wd / 2 - hz), c.M.ink, 0, yb + T / 2, hz + (Wd / 2 - hz) / 2);
  add(new THREE.BoxGeometry(hx * 2, T - depth, hz * 2), c.M.ink, 0, yb + (T - depth) / 2, 0);
  const yf = yb + T - depth; // 구멍 바닥 높이
  // 칩 조각(다이) + 다리로 이어지는 안쪽 금속 띠 + 가는 금속 줄
  const die = c.P.get('ef:die', () => new THREE.MeshStandardMaterial({ color: 0x5d6a82, metalness: 0.75, roughness: 0.22 }));
  add(new THREE.BoxGeometry(0.42, 0.03, 0.2), die, 0, yf + 0.015, 0);
  const gold = c.P.get('ef:gold', () => new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 0.9, roughness: 0.3 }));
  const pitch = L / 8;
  for (let i = 0; i < 8; i++) {
    const px = -L / 2 + pitch / 2 + i * pitch;
    for (const sd of [-1, 1]) {
      // 다리(옆으로 나왔다가 아래로 꺾임)
      add(new THREE.BoxGeometry(0.12, 0.03, 0.1), c.M.metal, px, yb + 0.12, sd * (Wd / 2 + 0.05));
      add(new THREE.BoxGeometry(0.12, yb + 0.135 - PH - 0.06, 0.03), c.M.metal, px, (yb + 0.135 + PH + 0.06) / 2, sd * (Wd / 2 + 0.085));
      add(new THREE.BoxGeometry(0.06, 0.12, 0.03), c.M.metal, px, PH + 0.06 - 0.005, sd * (Wd / 2 + 0.085));
      // 구멍 안쪽 금속 띠 끝 + 가는 줄(구멍 안에 보이는 것만: 가운데 넷)
      if (i >= 2 && i <= 5) {
        const ix = (px * hx) / (L / 2) * 0.95;
        add(new THREE.BoxGeometry(0.06, 0.01, 0.05), gold, ix, yf + 0.005, sd * (hz - 0.04));
        const dxp = -0.17 + (i - 2) * 0.113;
        S.add(rod([X + dxp, yf + 0.032, Z + sd * 0.09], [X + ix, yf + 0.012, Z + sd * (hz - 0.05)], 0.004, gold, 4));
      }
    }
  }
  // 1번 다리 표시(홈 + 점) — 몸통 윗면보다 살짝 위
  add(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 20, 1, false, 0, Math.PI), c.M.frame, -L / 2 + 0.002, yt + 0.006, 0);
  add(new THREE.CylinderGeometry(0.045, 0.045, 0.008, 16), c.M.frame, -L / 2 + 0.22, yt + 0.004, -Wd / 2 + 0.16);
  tags.add(F.dip, [X, yt + 0.75, Z - 0.2], { color: EARLY_COLOR, yaw: Math.PI });
  tags.add(TEXT.scaleBig, [X, yt + 0.55, Z - 0.2], { color: EARLY_COLOR, yaw: Math.PI });
  tags.add(F.dipCut, [X, yt + 0.25, Z - 0.6], { color: EARLY_COLOR, yaw: Math.PI });
  tags.add(F.dipLegs, [X - 1.0, PH + 0.2, Z - 0.95], { color: EARLY_COLOR, yaw: Math.PI });
}

/** 남쪽 벽 그림: 웨이퍼 → 검사·자르기 → 다리 달린 틀에 얹고 줄 잇기 → 덮개 싸고 검사 */
function mural(c: Ctx): void {
  const M = F.mural;
  const PW = 2400;
  const PHc = 720;
  const tex = canvasTex(PW, PHc, (g) => {
    g.fillStyle = '#12161d';
    roundRect(g, 0, 0, PW, PHc, 28);
    g.fill();
    g.fillStyle = css(EARLY_COLOR);
    g.fillRect(0, 0, PW, 12);
    g.font = `900 64px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillStyle = '#ffffff';
    g.fillText(M.title, 56, 44);
    const cw = PW / 4;
    const cy = 330;
    const wafer = (x: number): void => {
      g.strokeStyle = '#c9d3e0';
      g.lineWidth = 6;
      g.fillStyle = '#5d6a82';
      g.beginPath();
      g.arc(x, cy, 120, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.save();
      g.beginPath();
      g.arc(x, cy, 112, 0, Math.PI * 2);
      g.clip();
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = 3;
      for (let k = -5; k <= 5; k++) {
        g.beginPath();
        g.moveTo(x + k * 24, cy - 130);
        g.lineTo(x + k * 24, cy + 130);
        g.stroke();
        g.beginPath();
        g.moveTo(x - 130, cy + k * 24);
        g.lineTo(x + 130, cy + k * 24);
        g.stroke();
      }
      g.restore();
    };
    const dies = (x: number): void => {
      for (let k = 0; k < 3; k++) {
        const ox = x - 150 + k * 110;
        g.fillStyle = k === 2 ? '#8a3b3b' : '#5d6a82';
        g.fillRect(ox, cy - 50, 90, 90);
        g.strokeStyle = '#c9d3e0';
        g.lineWidth = 4;
        g.strokeRect(ox, cy - 50, 90, 90);
      }
      g.fillStyle = '#7ee08a';
      g.font = `800 40px ${FONT}`;
      g.textAlign = 'center';
      g.fillText('○  ○  ×', x - 50, cy + 60);
    };
    const frameDie = (x: number, covered: boolean): void => {
      const bw = 300;
      const bh = 120;
      g.fillStyle = '#c9cfd6';
      for (let k = 0; k < 8; k++) {
        const px = x - bw / 2 + 18 + k * 37;
        g.fillRect(px, cy - bh / 2 - 34, 14, 34);
        g.fillRect(px, cy + bh / 2, 14, 34);
      }
      if (covered) {
        g.fillStyle = '#1d2026';
        g.fillRect(x - bw / 2, cy - bh / 2, bw, bh);
        g.strokeStyle = '#6a7380';
        g.lineWidth = 4;
        g.strokeRect(x - bw / 2, cy - bh / 2, bw, bh);
        g.fillStyle = '#6a7380';
        g.beginPath();
        g.arc(x - bw / 2, cy, 16, -Math.PI / 2, Math.PI / 2);
        g.fill();
      } else {
        g.strokeStyle = '#c9cfd6';
        g.lineWidth = 4;
        g.strokeRect(x - bw / 2, cy - bh / 2, bw, bh);
        g.fillStyle = '#5d6a82';
        g.fillRect(x - 50, cy - 30, 100, 60);
        g.strokeStyle = '#d8b25a';
        g.lineWidth = 3;
        for (let k = 0; k < 8; k++) {
          const px = x - bw / 2 + 25 + k * 37;
          g.beginPath();
          g.moveTo(x - 40 + (k * 80) / 7, cy - 26);
          g.lineTo(px, cy - bh / 2 + 2);
          g.stroke();
          g.beginPath();
          g.moveTo(x - 40 + (k * 80) / 7, cy + 26);
          g.lineTo(px, cy + bh / 2 - 2);
          g.stroke();
        }
      }
    };
    wafer(cw * 0.5);
    dies(cw * 1.5);
    frameDie(cw * 2.5, false);
    frameDie(cw * 3.5, true);
    g.fillStyle = css(EARLY_COLOR);
    for (let k = 1; k < 4; k++) {
      const ax = cw * k;
      g.beginPath();
      g.moveTo(ax + 26, cy);
      g.lineTo(ax - 14, cy - 26);
      g.lineTo(ax - 14, cy + 26);
      g.closePath();
      g.fill();
    }
    g.font = `700 34px ${FONT}`;
    g.fillStyle = '#e8edf3';
    g.textBaseline = 'top';
    g.textAlign = 'left';
    M.steps.forEach((s, i) => {
      // 칸 너비에 맞게 줄 바꿈
      const words = s.split(' ');
      let line = '';
      let y = 520;
      const x0 = cw * i + 40;
      for (const w of words) {
        const t = line ? `${line} ${w}` : w;
        if (g.measureText(t).width > cw - 80) {
          g.fillText(line, x0, y);
          y += 44;
          line = w;
        } else line = t;
      }
      g.fillText(line, x0, y);
    });
    g.font = `700 28px ${FONT}`;
    g.fillStyle = '#9fb0c6';
    g.textAlign = 'right';
    g.textBaseline = 'bottom';
    g.fillText(M.note, PW - 40, PHc - 22);
  });
  const w = 9.0;
  const h = (w * PHc) / PW;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.8, roughness: 0.6 }));
  m.rotation.y = Math.PI;
  m.position.set(-20.5, 4.6, ROOM_D / 2 - 0.07);
  c.kit.root.add(m);
  const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.03), c.M.frame);
  back.position.set(-20.5, 4.6, ROOM_D / 2 - 0.035);
  c.statics.add(back);
}

/** 옛 공장 바닥 구획 선(노랑·검정 빗금 띠) — 로·칩 모형 둘레 */
function floorLines(c: Ctx): void {
  const yel = c.P.get('ef:lineY', () => new THREE.MeshStandardMaterial({ color: 0xe8b93a, roughness: 0.7 }));
  const blk = c.P.get('ef:lineK', () => new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.7 }));
  const rect = (x0: number, z0: number, x1: number, z1: number): void => {
    const seg = 0.4;
    const edge = (ax: number, az: number, bx: number, bz: number): void => {
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.round(len / seg));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const along = ax === bx;
        const m = new THREE.Mesh(new THREE.BoxGeometry(along ? 0.1 : len / n, 0.008, along ? len / n : 0.1), i % 2 ? blk : yel);
        m.position.set(ax + (bx - ax) * t, 0.016, az + (bz - az) * t);
        c.statics.add(m);
      }
    };
    edge(x0, z0, x1, z0);
    edge(x0, z1, x1, z1);
    edge(x0, z0, x0, z1);
    edge(x1, z0, x1, z1);
  };
  rect(-26.6, -7.6, -22.6, -3.6);
  rect(-17.8, 10.9, -13.4, 13.9);
  rect(-22.7, -4.2, -20.1, -1.8);
}

export function buildFill(c: Ctx, tags: TagBag): Part {
  furnace(c, tags);
  ingot(c, tags);
  bigDip(c, tags);
  mural(c);
  floorLines(c);
  return { stations: 0, update() {} };
}
