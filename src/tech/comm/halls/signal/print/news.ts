// signal-news 신문이 나오기까지: 신문 한 장이 놓인 책상 + 한 달 달력. 「열흘마다」(한성순보)와 「한 주에 한 번」(한성주보)을 눌러 신문이 나오는 날을 켜 보고,
// 켜진 날을 누르면 신문 한 장이 책상 위로 올라와요. 성공·실패 없음 — 발행 간격 = 소식이 독자에게 닿는 간격. 달력은 체험용 30일 달력이에요.
import * as THREE from 'three';
import { type Ctx, type TagBag, Board, B_COLOR, addNote, addStation, creamBack, hangPhoto, inkCss, light, subHead, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { TX } from './text';
import { PExp, statusTop, type Part, box, btnRow, easelAt, loc, panelView, stand } from './util';
import { FONT } from '../../../../../musk/kit/text';

const S = TEXT.news;
const T = TX.news;
const SLOT = SLOTS['signal-news']!;
const SUNBO = [10, 20, 30];
const JUBO = [7, 14, 21, 28];

export function buildNews(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  const PH = 0.85;
  woodPlinth(c, px, pz, 1.2, 0.6, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  // 책상 위: 받침판 + 펼친 신문(그림판)
  box(1.0, 0.02, 0.62, M.woodLight, -0.4, 0.01, 0.05, st);
  const sheet = new Board(
    640,
    440,
    0.9,
    0.6,
    (g, w, h) => {
      g.fillStyle = c.bright ? '#efe3c6' : '#cdbf9f';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(70,55,35,0.6)';
      g.lineWidth = 4;
      g.strokeRect(10, 10, w - 20, h - 20);
      g.fillStyle = '#1d150c';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `800 64px ${FONT}`;
      g.fillText('한성순보', w / 2, 62);
      g.font = `700 24px ${FONT}`;
      g.fillStyle = '#4a3a24';
      g.fillText(`제호 · 날짜`, w / 2, 112);
      g.fillStyle = 'rgba(60,48,30,0.5)';
      for (let col = 0; col < 3; col++)
        for (let r = 0; r < 9; r++) g.fillRect(34 + col * 200, 150 + r * 28, col === 1 && r < 3 ? 150 : 170, 10);
    },
    0.45
  );
  sheet.mesh.material = new THREE.MeshBasicMaterial({ map: sheet.tex, toneMapped: false });
  sheet.mesh.rotation.x = -Math.PI / 2;
  const sheetRest = new THREE.Vector3(-0.4, 0.03, 0.05);
  sheet.mesh.position.copy(sheetRest);
  dyn.add(sheet.mesh);
  // 달력(뒤에 세움)
  const cal = { on: [false, false] as [boolean, boolean], pick: -1 };
  const board = new Board(
    720,
    420,
    1.1,
    0.64,
    (g, w, h) => {
      creamBack(g, w, h, c.bright);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = inkCss(c.bright);
      g.font = `800 36px ${FONT}`;
      g.fillText(T.monthTitle, w / 2, 40);
      const cw = (w - 60) / 10;
      const ch = (h - 100) / 3;
      for (let d = 1; d <= 30; d++) {
        const col = (d - 1) % 10;
        const row = Math.floor((d - 1) / 10);
        const x = 30 + col * cw + cw / 2;
        const y = 82 + row * ch + ch / 2;
        const sun = cal.on[0] && SUNBO.includes(d);
        const jub = cal.on[1] && JUBO.includes(d);
        if (sun || jub) {
          g.fillStyle = sun ? '#c9a24a' : '#4f9ab0';
          g.beginPath();
          g.arc(x, y, Math.min(cw, ch) * 0.42, 0, 6.28);
          g.fill();
        }
        if (d === cal.pick) {
          g.strokeStyle = '#d33';
          g.lineWidth = 6;
          g.beginPath();
          g.arc(x, y, Math.min(cw, ch) * 0.46, 0, 6.28);
          g.stroke();
        }
        g.fillStyle = sun || jub ? '#fff' : inkCss(c.bright);
        g.font = `700 32px ${FONT}`;
        g.fillText(String(d), x, y + 2);
      }
    },
    0.7
  );
  board.mesh.material = new THREE.MeshBasicMaterial({ map: board.tex, toneMapped: false });
  board.mesh.position.set(0.55, 0.62, -0.1);
  box(0.05, 0.62, 0.05, M.wood, 0.0, 0.31, -0.14, st);
  box(0.05, 0.62, 0.05, M.wood, 1.1, 0.31, -0.14, st);
  dyn.add(board.mesh);

  const tg = (t: string, x: number, y: number, z: number): void => tags.add(t, loc(px, PH, pz, yaw, x, y, z), { yaw, color: B_COLOR });
  tg(S.tags.title, -0.72, 0.42, 0.25);
  tg(S.tags.date, -0.5, 0.12, 0.5);
  tg(S.tags.article, -0.05, 0.3, 0.3);
  easelAt(c, (p, y) => hangPhoto(c, S.id, p, y, 0.7), px, pz, yaw, 1.85, 0.15);
  light(c, [px + Math.sin(yaw) * 2.0, 3.9, pz + Math.cos(yaw) * 2.0], [px, PH + 0.4, pz], { intensity: 140, angle: 0.5, color: 0xffe2b8 });

  const stt = { raise: 0, target: 0 };
  let ui: null | { status: ReturnType<typeof statusTop> } = null;
  const repaint = (): void => board.redraw();
  const exp = new PExp(
    {
      title: S.title,
      line: S.line,
      desc: S.desc,
      view: panelView(px, PH, pz, yaw, 3.0, 1.35, 0.1, 0.25),
      viewPhone: panelView(px, PH, pz, yaw, 4.0, 1.6, 0, 0.2),
      six: S.six,
      sixStart: 'after',
      notes: ['practice'],
      more: S.more,
      orbit: [1.5, 6],
      build(x, p) {
        const status = statusTop(p);
        status.set(T.start, 'info');
        subHead(p, T.monthTitle);
        btnRow(p, [
          {
            label: S.sunbo,
            onClick: () => {
              cal.on[0] = !cal.on[0];
              repaint();
              status.set(cal.on[0] ? T.countSunbo(SUNBO.length) : T.start, 'info');
            }
          },
          {
            label: S.jubo,
            onClick: () => {
              cal.on[1] = !cal.on[1];
              repaint();
              status.set(cal.on[1] ? T.countJubo(JUBO.length) : T.start, 'info');
            }
          }
        ]);
        subHead(p, T.pickDay);
        const grid = document.createElement('div');
        grid.style.cssText = 'display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:3px;margin:6px 0;';
        p.body.appendChild(grid);
        for (let d = 1; d <= 30; d++) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'mk-btn';
          b.style.cssText = 'padding:4px 0;min-width:0;';
          b.textContent = String(d);
          b.addEventListener('click', () => {
            const lit = (cal.on[0] && SUNBO.includes(d)) || (cal.on[1] && JUBO.includes(d));
            cal.pick = d;
            repaint();
            if (lit) {
              stt.target = 1;
              status.set(T.dayOn(d), 'ok');
            } else status.set(cal.on[0] || cal.on[1] ? T.dayOff(d) : T.start, 'info');
          });
          grid.appendChild(b);
        }
        p.text(S.calNote, 'mk-exp-note');
        addNote(p, 'simple');
        ui = { status };
        void x;
      },
      update(dt) {
        stt.raise += (stt.target - stt.raise) * Math.min(1, dt * 5);
        sheet.mesh.position.y = sheetRest.y + stt.raise * 0.3;
        sheet.mesh.rotation.x = -Math.PI / 2 + stt.raise * 0.9;
        sheet.mesh.position.z = sheetRest.z - stt.raise * 0.05;
        if (stt.raise > 0.95 && stt.target === 1) stt.target = 0.999; // 올라온 채로 둔다
      },
      exit() {
        stt.target = 0;
        stt.raise = 0;
        cal.on = [false, false];
        cal.pick = -1;
        repaint();
        sheet.mesh.position.copy(sheetRest);
        sheet.mesh.rotation.x = -Math.PI / 2;
        ui = null;
      }
    },
    S.id
  );
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 2.8, bubbleY: 2.1 });
  void ui;
  return { stations: 1, update() {} };
}
