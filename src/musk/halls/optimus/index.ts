// 옵티머스 관 — 네모 28×24. 사람 크기 두 발 로봇 모형(관절 돌려 보기), 손 확대 모형, 두 발 균형, 공장 분류 게임, 액추에이터 단면, 퀴즈.
import * as THREE from 'three';
import type { Hall } from '../../types';
import type { HallKit } from '../../kit/hallkit';
import { getHall } from '../../registry';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { darkMetal } from '../../kit/mats';
import { textPlane } from '../../kit/text';
import { TEXT, QUIZ } from './data';
import { RobotRig } from './robot';
import { BodyExp } from './body';
import { HandExp, HandStation } from './hand';
import { BalanceExp, BalanceStation } from './balance';
import { SortExp, SortStation } from './sorting';
import { ActuatorExp, ActuatorStation } from './actuator';
import { drawBalance, drawBrain, drawDof, drawGear } from './panels';
import { buildDecor, type Decor } from './decor';

/** 퀴즈 전시대: 비스듬한 화면 + 물음표 */
function quizBoard(color: number): THREE.Group {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.62, 16), darkMetal({ color: 0x1a1d23 }));
  stem.position.y = 0.31;
  const board = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.62, 0.05), darkMetal({ color: 0x20242b, rough: 0.3 }));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.54), new THREE.MeshStandardMaterial({ color: 0x06101a, emissive: color, emissiveIntensity: 0.35, roughness: 0.3 }));
  scr.position.z = 0.03;
  const q = textPlane('?', 0.46, { size: 160, weight: 900, color: '#ffffff', glow: '#b9c3cf' });
  q.position.z = 0.04;
  board.add(frame, scr, q);
  board.position.y = 0.95;
  board.rotation.x = -0.35;
  g.add(stem, board);
  return g;
}

export default function createHall(): Hall {
  let hand: HandStation | null = null;
  let bodyBusy = false;
  let bodyRig: RobotRig | null = null;
  let bal: BalanceStation | null = null;
  let sort: SortStation | null = null;
  let act: ActuatorStation | null = null;
  let decor: Decor | null = null;
  const entry = getHall('optimus')!;
  return {
    id: 'optimus',
    name: TEXT.name,
    color: entry.color,
    build(kit: HallKit): void {
      kit.room({
        shape: 'rect',
        width: 28,
        depth: 24,
        height: 6.5,
        color: entry.color,
        color2: 0xffffff,
        wallColor: 0x2b3038,
        floorColor: 0x262b33,
        pillarEvery: 0,
        doors: [{ to: 'lobby', label: '로비', kicker: 'LOBBY', wall: 's', offset: 0 }]
      });
      const rig = new RobotRig();
      bodyRig = rig;
      if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__muskOpt = { kit, rig, get hand() { return hand; }, get bal() { return bal; }, get sort() { return sort; }, get act() { return act; } };
      const obj = new THREE.Group();
      obj.add(rig.root);
      kit.station({
        id: 'robot-body',
        title: TEXT.body.title,
        pos: [0, -2],
        object: obj,
        size: 1.35,
        height: 0.3,
        desc: TEXT.body.desc,
        verb: TEXT.body.verb,
        bubbleY: 2.3,
        experience: new BodyExp(rig, (on) => (bodyBusy = on))
      });
      const hs = new HandStation();
      kit.station({
        id: 'robot-hand',
        title: TEXT.hand.title,
        pos: [-8.5, -5.5],
        object: hs.group,
        pedestal: 'square',
        size: 1.2,
        height: 0.55,
        desc: TEXT.hand.desc,
        verb: TEXT.hand.verb,
        bubbleY: 2.6,
        experience: new HandExp(hs, new THREE.Vector3(-8.5, 0.55, -5.5))
      });
      hand = hs;
      const bs = new BalanceStation(0.14);
      kit.station({
        id: 'two-leg-balance',
        title: TEXT.balance.title,
        pos: [8.5, -5.5],
        object: bs.group,
        pedestal: 'round',
        size: 2.4,
        height: 0.14,
        desc: TEXT.balance.desc,
        verb: TEXT.balance.verb,
        bubbleY: 2.3,
        experience: new BalanceExp(bs, new THREE.Vector3(8.5, 0.14, -5.5))
      });
      bal = bs;
      const ss = new SortStation();
      kit.station({
        id: 'factory-sorting',
        title: TEXT.sort.title,
        pos: [-8.5, 4.6],
        object: ss.group,
        pedestal: 'square',
        size: 2.0,
        height: 0.1,
        desc: TEXT.sort.desc,
        verb: TEXT.sort.verb,
        bubbleY: 2.4,
        experience: new SortExp(ss, new THREE.Vector3(-8.5, 0.1, 4.6))
      });
      sort = ss;
      const as = new ActuatorStation();
      kit.station({
        id: 'actuator-cutaway',
        title: TEXT.act.title,
        pos: [8.5, 4.6],
        object: as.group,
        pedestal: 'square',
        size: 1.9,
        height: 0.6,
        desc: TEXT.act.desc,
        verb: TEXT.act.verb,
        bubbleY: 2.9,
        experience: new ActuatorExp(as, new THREE.Vector3(8.5, 0.6, 4.6))
      });
      act = as;
      kit.station({ id: 'quiz', title: TEXT.quiz.title, pos: [0, -9.5], object: quizBoard(entry.color), quiz: QUIZ, verb: TEXT.quiz.verb, bubbleY: 2.2 });
      // 조명: 은회색 몸에 하이라이트가 지도록 앞·뒤에서 비추고, 작업대·단면 모형도 밝힌다
      kit.spot({ target: [0, 1.0, -2], from: [-3.2, 5.2, -6.5], color: 0xbfd8ff, intensity: 90, angle: 0.3, cone: false });
      kit.spot({ target: [0, 1.0, -2], from: [3.4, 4.8, 2.4], color: 0xffffff, intensity: 70, angle: 0.34, cone: false });
      kit.spot({ target: [8.5, 1.0, -5.5], from: [6.0, 5.2, -1.5], color: 0xdfe8ff, intensity: 80, angle: 0.4, cone: false });
      kit.spot({ target: [-8.5, 0.9, 4.8], from: [-6.0, 5.4, 8.5], color: 0xffffff, intensity: 130, angle: 0.5, cone: false });
      kit.spot({ target: [8.5, 1.4, 4.6], from: [6.5, 5.4, 9.0], color: 0xfff1de, intensity: 130, angle: 0.5, cone: false });
      kit.spot({ target: [-8.5, 0.9, -5.5], from: [-6.0, 5.2, -1.5], color: 0xffffff, intensity: 90, angle: 0.4, cone: false });
      kit.spot({ target: [7.4, 1.3, 4.6], from: [4.8, 4.6, 7.4], color: 0xfff4e0, intensity: 150, angle: 0.45, cone: false });
      // 손 전시대·분류 작업대 둘레를 넓게 밝히는 빛 + 소품 조명
      kit.spot({ target: [-8.5, 0, -5.5], from: [-8.5, 6.2, -5.4], color: 0xf2f6ff, intensity: 110, angle: 0.62, cone: false });
      kit.spot({ target: [-8.5, 0, 4.6], from: [-8.5, 6.2, 4.7], color: 0xf2f6ff, intensity: 120, angle: 0.68, cone: false });
      kit.spot({ target: [-8.5, 0.9, -0.6], from: [-6.8, 6.0, 1.0], color: 0xffffff, intensity: 90, angle: 0.42, cone: false });
      kit.spot({ target: [8.5, 0.6, -0.45], from: [6.6, 6.0, -0.4], color: 0xffffff, intensity: 90, angle: 0.42, cone: false });
      kit.spot({ target: [-10.6, 0.8, 10.6], from: [-9.0, 6.0, 7.5], color: 0xeaf1ff, intensity: 80, angle: 0.4, cone: false });
      kit.spot({ target: [10.3, 1.0, 10.4], from: [8.6, 6.0, 7.4], color: 0xeaf1ff, intensity: 80, angle: 0.42, cone: false });
      // 은은한 채움 빛: 은회색 몸과 작업대가 검게 묻히지 않게(그리기 호출 없음)
      if (!kit.bright) kit.root.add(new THREE.HemisphereLight(0xe6eeff, 0x2a2e35, 0.85));
      // 가운데 무대 둘레 빛 고리 두 겹(바닥에 붙은 얇은 띠)
      // 밝은 전시장: 가산 흰 고리는 흰 바닥에 묻히므로 옅은 남회색 선으로
      const ringMat = kit.bright
        ? new THREE.MeshBasicMaterial({ color: 0x6f7c92, transparent: true, opacity: 0.55, depthWrite: false })
        : new THREE.MeshBasicMaterial({ color: 0xcfe0ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
      // 둘레 전시대마다 빛 고리(같은 메시에 합친다)
      const ringAt = (x: number, z: number, r0: number, r1: number): THREE.BufferGeometry => new THREE.RingGeometry(r0, r1, 96).rotateX(-Math.PI / 2).translate(x, 0, z);
      const rings = mergeGeometries([
        ringAt(0, -2, 2.05, 2.09),
        ringAt(0, -2, 2.6, 2.615),
        ringAt(-8.5, -5.5, 2.06, 2.1),
        ringAt(-8.5, -5.5, 2.3, 2.312),
        ringAt(8.5, -5.5, 2.81, 2.85),
        ringAt(-8.5, 4.6, 3.16, 3.2),
        ringAt(-8.5, 4.6, 3.42, 3.432),
        ringAt(8.5, 4.6, 3.06, 3.1),
        ringAt(8.5, 4.6, 3.32, 3.332),
        ringAt(0, -9.5, 1.06, 1.1)
      ])!;
      const ringMesh = new THREE.Mesh(rings, ringMat);
      ringMesh.position.set(0, 0.006, 0);
      ringMesh.renderOrder = 2;
      kit.root.add(ringMesh);
      // 벽 전시 패널
      const P = TEXT.panels;
      const pw = 3.1;
      kit.panel({ title: P.dof.title, body: P.dof.body, kicker: P.dof.kicker, color: entry.color, pos: [-13.94, -5.5], rotY: Math.PI / 2, width: pw, draw: drawDof });
      kit.panel({ title: P.brain.title, body: P.brain.body, kicker: P.brain.kicker, color: 0x6fd8ff, pos: [-13.94, 4.6], rotY: Math.PI / 2, width: pw, draw: drawBrain });
      kit.panel({ title: P.balance.title, body: P.balance.body, kicker: P.balance.kicker, color: 0x5fe6b0, pos: [13.94, -5.5], rotY: -Math.PI / 2, width: pw, draw: drawBalance });
      kit.panel({ title: P.gear.title, body: P.gear.body, kicker: P.gear.kicker, color: 0xffc34a, pos: [13.94, 4.6], rotY: -Math.PI / 2, width: pw, draw: drawGear });
      kit.panel({ title: P.news.title, body: P.news.body, kicker: P.news.kicker, color: entry.color, pos: [0, -11.9], rotY: 0, y: 2.3, width: 3.6, ratio: 0.4 });
      // 벽화·금속 벽·소품·바닥 안내 선(조명·전시대를 다 만든 뒤 — 등기구를 합친다)
      decor = buildDecor(kit, entry.color);
      kit.spawn(0, 10.5, Math.PI);
    },
    update(dt, t): void {
      // 전시 중인 로봇: 가만히 서서 고개를 천천히 돌린다
      if (bodyRig && !bodyBusy) {
        bodyRig.neck.rotation.y = Math.sin(t * 0.45) * 0.4;
        bodyRig.neck.rotation.x = 0.06 + Math.sin(t * 0.3) * 0.05;
      }
      hand?.update(dt, t);
      bal?.update(dt, t);
      sort?.update(dt, t);
      act?.update(dt, t);
    },
    dispose(): void {
      delete (window as unknown as Record<string, unknown>).__muskOpt;
      hand?.dispose();
      bal?.dispose();
      decor?.dispose();
      decor = null;
      hand = null;
      bodyRig = null;
      bal = null;
      sort = null;
      act = null;
    }
  };
}
