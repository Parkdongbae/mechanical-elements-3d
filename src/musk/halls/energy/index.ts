// xAI·테슬라 에너지 관(PRD 4-7) — 네모 방 34×24×7 m. 서쪽 = 에너지 마을(마을·발전소 미니어처, 하루 전기 맞추기),
// 동쪽 = xAI 데이터센터 통로(서버 랙·냉각 배관, AI 가 다음 낱말을 고르는 체험). 로비 문은 남쪽 벽 가운데.

import * as THREE from 'three';
import type { Hall } from '../../types';
import type { HallKit } from '../../kit/hallkit';
import { getHall } from '../../registry';
import { darkMetal, emissive } from '../../kit/mats';
import { glowSprite, lightPool } from '../../kit/fx';
import { panelMesh, textPlane } from '../../kit/text';
import { buildHouseCloseup, buildPlantCloseup, type Closeup } from './closeups';
import { DayTable } from './daytable';
import { DayExperience } from './dayexp';
import { buildPlaza, type Plaza } from './plaza';
import { DC, buildDataCenter, miniRack, type DataCenter } from './datacenter';
import { NextWordExperience, SentenceModel, buildConsole } from './nextword';
import { drawBucket, drawCards, drawFlow, drawLoop } from './panels';
import { QUIZ, TEXT } from './data';

export const ROOM = { width: 34, depth: 24, height: 7 } as const;

/** 퀴즈 전시대 위 조형(겹친 빛 고리) */
function quizObject(color: number): { object: THREE.Group; tick(t: number): void } {
  const g = new THREE.Group();
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.9, 16), darkMetal({ color: 0x1a1e25 }));
  col.position.y = 0.45;
  g.add(col);
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.34 - i * 0.08, 0.018, 8, 64), emissive(i === 1 ? 0xffffff : color, 4));
    r.position.y = 1.25;
    g.add(r);
    rings.push(r);
  }
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 1), emissive(color, 5));
  core.position.y = 1.25;
  g.add(core);
  const glow = glowSprite(color, 1.3, 0.5);
  glow.position.y = 1.25;
  g.add(glow);
  return {
    object: g,
    tick(t) {
      rings.forEach((r, i) => {
        r.rotation.x = t * (0.6 + i * 0.35);
        r.rotation.y = t * (0.4 - i * 0.2);
      });
      core.rotation.y = t;
    }
  };
}

export default function createHall(): Hall {
  const entry = getHall('energy')!;
  let table: DayTable | null = null;
  let houseView: Closeup | null = null;
  let plantView: Closeup | null = null;
  let dc: DataCenter | null = null;
  let consoleView: ReturnType<typeof buildConsole> | null = null;
  let rack: ReturnType<typeof miniRack> | null = null;
  let quiz: ReturnType<typeof quizObject> | null = null;
  let plaza: Plaza | null = null;
  let tableSpot: THREE.SpotLight | null = null;

  return {
    id: 'energy',
    name: TEXT.name,
    color: entry.color,
    build(kit: HallKit): void {
      kit.room({
        shape: 'rect',
        width: ROOM.width,
        depth: ROOM.depth,
        height: ROOM.height,
        color: entry.color,
        color2: entry.color2,
        pillarEvery: 5.6,
        reflect: 0.5,
        doors: [{ to: 'lobby', label: TEXT.lobbyDoor.label, kicker: TEXT.lobbyDoor.kicker, wall: 's', offset: 0, color: 0xbfd6ff }]
      });
      kit.shadowBudget = 3;

      // 서쪽/동쪽을 가르는 바닥 빛 줄(문에서 북쪽으로)
      for (const [x, c] of [
        [-0.07, 0x3fcf6a],
        [0.07, 0x5fd7ff]
      ] as const) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 19), emissive(c, 2.4));
        s.position.set(x, 0.008, -1.4);
        kit.root.add(s);
      }
      // 간판(북쪽 벽)
      // 밝은 전시장: 옅은 빛 글자는 흰 벽에 묻히므로 진한 주제색 글자로
      const wSign = textPlane(TEXT.signs.west, 0.95, kit.bright ? { size: 96, color: '#1c7a3d' } : { size: 96, color: '#c8ffd6', glow: '#3fcf6a', emissive: 1 });
      wSign.position.set(-9.5, 5.6, -11.94);
      const eSign = textPlane(TEXT.signs.east, 0.95, kit.bright ? { size: 96, color: '#126f8c' } : { size: 96, color: '#d8f6ff', glow: '#5fd7ff', emissive: 1 });
      eSign.position.set(9.0, 6.05, -11.94);
      kit.root.add(wSign, eSign);

      // ───── 서쪽: 에너지 마을 ─────
      table = new DayTable(kit.quality);
      const TX = -9.5;
      const TZ = -4.0;
      kit.station({
        id: 'day-electricity',
        title: TEXT.day.title,
        pos: [TX, TZ],
        object: table.object,
        pedestal: 'square',
        size: 2.4,
        height: 0.75,
        reach: 4.4,
        verb: TEXT.day.verb,
        spot: false,
        bubbleY: 2.2,
        experience: new DayExperience(table, [TX - 1.9, 4.3, TZ + 7.0], [TX + 0.4, 0.9, TZ + 0.3])
      });
      tableSpot = kit.spot({ target: [TX, 0.9, TZ], from: [TX, ROOM.height - 0.3, TZ + 1.5], angle: 0.5, intensity: 150, cone: false });
      // 마을 탁자 → 메가팩 → 태양 전지판으로 이어지는 큰 설치물(빈 바닥을 채우고 흐름을 잇는다)
      plaza = buildPlaza(kit, [TX + 2.4 + 0.08, TZ]);

      houseView = buildHouseCloseup();
      kit.station({
        id: 'energy-village',
        title: TEXT.village.title,
        pos: [-14.2, 4.6],
        object: houseView.object,
        size: 1.15,
        height: 0.7,
        desc: TEXT.village.desc,
        verb: TEXT.village.verb
      });
      plantView = buildPlantCloseup();
      kit.station({
        id: 'solar-megapack',
        title: TEXT.plant.title,
        pos: [-9.0, 6.4],
        object: plantView.object,
        size: 1.3,
        height: 0.7,
        desc: TEXT.plant.desc,
        verb: TEXT.plant.verb
      });
      // 서쪽 바닥이 너무 어둡지 않게: 전시대 둘레 바닥 빛 + 남쪽 통로 위 은은한 조명
      for (const [x, z, r, c, o] of [
        [-14.2, 4.6, 2.6, 0x3fcf6a, 0.12],
        [-9.0, 6.4, 2.8, 0xf5d63d, 0.1],
        [-6.0, 1.8, 4.2, 0x3fcf6a, 0.06]
      ] as const) {
        const lp = lightPool(r, c, o);
        lp.position.set(x, 0.012, z);
        kit.root.add(lp);
      }
      kit.spot({ target: [-6.5, 0, 3.5], from: [-5.5, ROOM.height - 0.3, 6.5], angle: 0.6, intensity: 90, color: 0xfff4dc, cone: false });
      const wp = TEXT.panels;
      kit.panel({ title: wp.flow.title, body: wp.flow.body, kicker: wp.flow.kicker, color: entry.color, pos: [-16.94, -5], rotY: Math.PI / 2, y: 2.4, width: 4.0, ratio: 0.62, drawAt: 'bottom', draw: drawFlow(wp.flow.labels) });
      kit.panel({ title: wp.bucket.title, body: wp.bucket.body, kicker: wp.bucket.kicker, color: entry.color2, pos: [-16.94, 3.2], rotY: Math.PI / 2, y: 2.4, width: 3.6, ratio: 0.66, drawAt: 'bottom', draw: drawBucket(wp.bucket.labels) });
      kit.panel({ title: wp.install.title, body: wp.install.body, kicker: wp.install.kicker, color: entry.color2, pos: [-14.4, -11.94], rotY: 0, y: 2.3, width: 3.6, ratio: 0.6, drawAt: 'bottom', draw: drawCards(wp.install.cards) });

      // ───── 동쪽: xAI 데이터센터 ─────
      dc = buildDataCenter(kit.quality);
      kit.root.add(dc.group);
      const rowMidZ = DC.rackFrom + ((DC.rackCount - 1) * DC.rackStep) / 2;
      const rowHalf = (DC.rackCount * DC.rackStep) / 2;
      kit.collider.addBox(DC.rowLX, rowMidZ, 0.6, rowHalf);
      kit.collider.addBox(DC.rowRX, rowMidZ, 0.6, rowHalf);
      kit.collider.addBox(14.6, -11.0, 1.8, 0.75);
      // 통로 위 조명(차가운 흰빛)
      for (const z of [-7, -1.5, 3.5]) kit.spot({ target: [DC.aisleX, 0, z], from: [DC.aisleX, ROOM.height - 0.4, z], angle: 0.5, intensity: 90, color: 0xcfeaff, cone: false });
      const pool = lightPool(3.2, 0x5fd7ff, 0.1);
      pool.position.set(DC.aisleX, 0.011, 5.4);
      kit.root.add(pool);

      rack = miniRack();
      kit.station({
        id: 'datacenter-corridor',
        title: TEXT.datacenter.title,
        pos: [DC.aisleX, -10.5],
        object: rack.object,
        size: 0.78,
        height: 0.5,
        reach: 3.2,
        desc: TEXT.datacenter.desc,
        verb: TEXT.datacenter.verb
      });

      const model = new SentenceModel();
      consoleView = buildConsole(model);
      const CX = 14.4;
      const CZ = 4.2;
      const yaw = -0.95;
      consoleView.object.rotation.y = yaw;
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      kit.station({
        id: 'next-word',
        title: TEXT.next.title,
        pos: [CX, CZ],
        object: consoleView.object,
        size: 0.85,
        height: 0.6,
        reach: 3,
        verb: TEXT.next.verb,
        bubbleY: 2.0,
        experience: new NextWordExperience(model, [CX + fx * 2.9 - fz * 0.4, 1.9, CZ + fz * 2.9 + fx * 0.4], [CX, 1.45, CZ])
      });

      // X·그록: 받침 위 작은 안내판
      const board = new THREE.Group();
      const pm = panelMesh({ title: TEXT.xgrok.title, kicker: TEXT.xgrok.kicker, body: TEXT.xgrok.body, color: 0x5fd7ff, width: 1.7, ratio: 0.38 });
      pm.position.y = 0.4 + (1.7 * 0.38) / 2 - 0.01; // 다리 끝(0.4 m)에 판 아래가 닿게
      pm.rotation.x = -0.1;
      board.add(pm);
      for (const sx of [-0.55, 0.55]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 8), darkMetal({ color: 0x20252c }));
        leg.position.set(sx, 0.2, -0.05);
        board.add(leg);
      }
      board.rotation.y = yaw;
      kit.station({
        id: 'x-and-grok',
        title: TEXT.xgrok.title,
        pos: [14.4, -1.8],
        object: board,
        size: 0.95,
        height: 0.45,
        desc: [...TEXT.xgrok.desc, TEXT.xgrok.caption],
        verb: TEXT.xgrok.verb
      });
      kit.panel({ title: wp.power.title, body: wp.power.body, kicker: wp.power.kicker, color: 0x5fd7ff, pos: [16.94, -6.6], rotY: -Math.PI / 2, y: 2.4, width: 4.2, ratio: 0.66, drawAt: 'bottom', draw: drawLoop(wp.power.labels) });

      // ───── 퀴즈(로비 문 옆) ─────
      quiz = quizObject(0xf5d63d);
      kit.station({ id: 'quiz', title: TEXT.quiz.title, pos: [3.8, 9.2], object: quiz.object, size: 0.75, height: 0.35, quiz: QUIZ, verb: TEXT.quiz.verb, spot: false });
      kit.spot({ target: [3.8, 0.9, 9.2], from: [3.4, ROOM.height - 0.3, 8.2], angle: 0.3, intensity: 150, cone: true, coneOpacity: 0.06 });

      kit.spawn(0, 9.8, Math.PI);
    },
    update(dt: number, t: number): void {
      table?.tick(dt, t);
      if (table) {
        const s = table.current();
        plaza?.update(dt, s, table.result.cap, table.packs);
        // 마을 미니어처의 밤: 탁자를 비추는 조명을 해의 높이만큼 줄인다(창 불빛·달빛이 보이게)
        if (tableSpot) {
          const h = s.hour;
          const sunUp = h >= 6 && h <= 18 ? Math.sin((Math.PI * (h - 6)) / 12) : 0;
          const want = 150 * (0.12 + 0.88 * Math.min(1, sunUp * 1.6));
          tableSpot.intensity += (want - tableSpot.intensity) * Math.min(1, dt * 4);
        }
      }
      houseView?.tick(dt, t);
      plantView?.tick(dt, t);
      dc?.update(dt, t);
      consoleView?.update(dt, t);
      rack?.update(t);
      quiz?.tick(t);
    },
    dispose(): void {
      table = null;
      houseView = null;
      plantView = null;
      dc = null;
      consoleView = null;
      rack = null;
      quiz = null;
      plaza = null;
      tableSpot = null;
    }
  };
}
