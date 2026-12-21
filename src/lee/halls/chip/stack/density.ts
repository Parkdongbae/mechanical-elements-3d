// chip-density-graph 메모리가 늘어나는 속도: 세운 큰 그래프 판(세로 로그 눈금). 삼성이 발표한 디램 개발 연도 여덟 점(64K~1G)을 잇고,
// 점을 고르면 그 세대의 이름·연도·칸 수가 나온다. 「참고선」은 「해마다 2배」 점선(1M 점을 지나게 그린 참고선).
// 칸 수는 이름의 2의 거듭제곱(64K = 65,536 …) 값으로 찍는다. 월이 있는 값은 그 달 쪽으로 조금 옮겨 찍는다.

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, boxPlinth, light, STACK_COLOR, EARLY_COLOR, CHIP_COLOR } from '../common';
import { TEXT } from '../data';
import { ROOM_H, X_1987 } from '../zone';
import { Exp, addStation } from '../exp';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import type { Part } from './index';

const S = TEXT.stack.density;
const L = TEXT.stack.ladder.steps;
const CX = -6.6;
const CZ = 8.4;
const BW = 5.2;
const BH = 2.9;
/** [연도(달 반영), 칸 수] */
const PTS: [number, number][] = [
  [1983 + 11.5 / 12, 2 ** 16],
  [1984.5, 2 ** 18],
  [1986 + 6.5 / 12, 2 ** 20],
  [1988 + 1.5 / 12, 2 ** 22],
  [1990 + 7.5 / 12, 2 ** 24],
  [1992.5, 2 ** 26],
  [1994 + 7.5 / 12, 2 ** 28],
  [1996 + 10.5 / 12, 2 ** 30]
];

export function buildDensity(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  let pick = -1;
  let guide = false;
  const board = new Board(2048, Math.round((2048 * BH) / BW), BW, BH, (g, w, h) => {
    g.fillStyle = '#0e1219';
    roundRect(g, 0, 0, w, h, 26);
    g.fill();
    g.fillStyle = css(STACK_COLOR);
    g.fillRect(0, 0, w, 10);
    g.fillStyle = '#ffffff';
    g.font = `900 64px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(S.title, 60, 40);
    // 그래프 칸
    const gx0 = 240;
    const gx1 = w - 80;
    const gy0 = 170;
    const gy1 = h - 130;
    const X = (y: number): number => gx0 + ((y - 1982) / (1998 - 1982)) * (gx1 - gx0);
    const Y = (n: number): number => gy1 - ((Math.log10(n) - 4) / 5.3) * (gy1 - gy0);
    // 1987 경계(창업 세대 / 다음 세대)
    g.fillStyle = 'rgba(227,154,74,0.10)';
    g.fillRect(gx0, gy0, X(1987) - gx0, gy1 - gy0);
    g.strokeStyle = css(EARLY_COLOR);
    g.setLineDash([10, 10]);
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(X(1987), gy0);
    g.lineTo(X(1987), gy1);
    g.stroke();
    g.setLineDash([]);
    // 눈금
    g.font = `700 34px ${FONT}`;
    g.textBaseline = 'middle';
    for (let e = 4; e <= 9; e++) {
      const yy = Y(10 ** e);
      g.strokeStyle = '#2a313c';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(gx0, yy);
      g.lineTo(gx1, yy);
      g.stroke();
      g.fillStyle = '#aab3c0';
      g.textAlign = 'right';
      g.fillText(S.ticks[e - 4]!, gx0 - 20, yy);
    }
    g.textAlign = 'center';
    g.textBaseline = 'top';
    for (let y = 1982; y <= 1998; y += 2) {
      g.fillStyle = '#aab3c0';
      g.fillText(String(y), X(y), gy1 + 14);
    }
    g.fillStyle = '#dfe5ec';
    g.font = `800 32px ${FONT}`;
    g.fillText(S.axisX, (gx0 + gx1) / 2, gy1 + 62);
    g.save();
    g.translate(60, (gy0 + gy1) / 2);
    g.rotate(-Math.PI / 2);
    g.textBaseline = 'middle';
    g.fillText(S.axisY, 0, 0);
    g.restore();
    // 참고선(해마다 2배): 1M 점을 지나게
    if (guide) {
      const [ay, an] = PTS[2]!;
      g.strokeStyle = css(CHIP_COLOR);
      g.lineWidth = 5;
      g.setLineDash([18, 14]);
      g.beginPath();
      const ya = 1982.6;
      const yb = 1997.6;
      g.moveTo(X(ya), Y(an * 2 ** (ya - ay)));
      g.lineTo(X(yb), Y(an * 2 ** (yb - ay)));
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = css(CHIP_COLOR);
      g.font = `800 34px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText(S.guideLabel, X(1989.6) + 20, Y(an * 2 ** (1989.6 - ay)) + 26);
    }
    // 점과 선
    g.strokeStyle = css(STACK_COLOR);
    g.lineWidth = 6;
    g.beginPath();
    PTS.forEach(([y, n], i) => (i ? g.lineTo(X(y), Y(n)) : g.moveTo(X(y), Y(n))));
    g.stroke();
    PTS.forEach(([y, n], i) => {
      const on = i === pick;
      g.fillStyle = L[i]!.early ? css(EARLY_COLOR) : css(STACK_COLOR);
      g.beginPath();
      g.arc(X(y), Y(n), on ? 22 : 15, 0, Math.PI * 2);
      g.fill();
      if (on) {
        g.strokeStyle = '#ffffff';
        g.lineWidth = 5;
        g.stroke();
      }
      g.fillStyle = on ? '#ffffff' : '#c8d0da';
      g.font = `${on ? 900 : 800} ${on ? 40 : 34}px ${FONT}`;
      g.textAlign = 'right';
      g.textBaseline = 'bottom';
      g.fillText(L[i]!.name, X(y) - 22, Y(n) - 14);
    });
    if (pick >= 0) {
      const s = L[pick]!;
      const [y, n] = PTS[pick]!;
      const bx = Math.min(X(y) + 40, gx1 - 560);
      const by = Math.min(Y(n) + 30, gy1 - 170);
      g.fillStyle = 'rgba(20,26,36,0.95)';
      roundRect(g, bx, by, 540, 150, 18);
      g.fill();
      g.strokeStyle = css(CHIP_COLOR);
      g.lineWidth = 4;
      roundRect(g, bx, by, 540, 150, 18);
      g.stroke();
      g.fillStyle = '#ffffff';
      g.font = `900 42px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText(`${s.name} · ${s.date} · ${s.kind}`, bx + 26, by + 22);
      g.fillStyle = css(CHIP_COLOR);
      g.font = `800 38px ${FONT}`;
      g.fillText(s.cells, bx + 26, by + 86);
    }
  });
  board.mesh.position.set(CX, 2.0, CZ);
  k.root.add(board.mesh);
  const back = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.1, BH + 0.1, 0.05), c.M.frame);
  back.position.set(CX, 2.0, CZ - 0.04);
  c.statics.add(back);
  for (const dx of [-BW / 2 + 0.3, BW / 2 - 0.3]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.1), c.M.frame);
    leg.position.set(CX + dx, 0.3, CZ - 0.04);
    c.statics.add(leg);
  }
  boxPlinth(c, CX, CZ - 0.04, BW / 2, 0.25, 0.1, true, c.M.glowStack);
  void X_1987;
  void tags;
  light(c, [CX, ROOM_H - 0.4, CZ + 3.2], [CX, 2.0, CZ], { intensity: 200, angle: 0.5, lens: 'cool', color: 0xeef6ff });

  let on = false;
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    note: S.note,
    view: { pos: [CX + 0.3, 2.0, CZ + 6.0], target: [CX + 0.3, 2.0, CZ] },
    build(_x, p) {
      on = true;
      p.text(S.pick);
      p.choices(L.map((s) => s.name), (i) => {
        pick = i;
        board.redraw();
      }, -1);
      const b = p.button(S.guide, () => {
        guide = !guide;
        b.classList.toggle('mk-btn-primary', guide);
        board.redraw();
      });
    },
    exit() {
      on = false;
      pick = -1;
      guide = false;
      board.redraw();
    }
  });
  void on;
  addStation(c, { id: S.id, title: S.title, pos: [CX, CZ + 1.4], exp, reach: 3.0, bubbleY: 2.4 });
  return { stations: 1, update() {} };
}
