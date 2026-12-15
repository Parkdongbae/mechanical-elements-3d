// 다리 로봇 구역(주인, x −20~4): 네 발 로봇 시험장(arena) · 밀어 보기 받침과 전시대 spot · 두 발 사람형 로봇과 액추에이터(atlas)
// · ★ 걷기 가르치기 조종대(teach-walking, 북쪽 벽 큰 화면 앞) + 한 발씩 걷는 연구용 로봇 시연대.

import * as THREE from 'three';
import type { Ctx } from '../common';
import { boxPlinth, light, canvasTex, tagSheet, ROBOT_INK } from '../common';
import { TEXT } from '../data';
import { FONT, css } from '../../../../musk/kit/text';
import { darkMetal, emissive } from '../../../../musk/kit/mats';
import { buildArena } from './arena';
import { buildSpotPad, SpotExp, PAD } from './spot';
import { buildAtlas } from './atlas';
import { buildLegParts } from './parts';
import { buildCenter } from './center';
import { TeachPlay } from './teach/play';
import { Quad, LAB_STYLE, quadMats, HX, HZ, OFF, STAND_H } from './quad';

const TX = TEXT.teach;
/** 걷기 가르치기 조종대 */
export const CONSOLE: [number, number] = [-2.2, -9.4];
/** 한 발씩 걷는 시연 로봇(제자리) */
const DEMO_BOT: [number, number] = [-5.6, -10.6];

export interface Legs {
  update(dt: number, t: number): void;
  dispose(): void;
}

/** 조종대 모형: 비스듬한 화면 둘 + 책상 */
function consoleObject(): THREE.Group {
  const g = new THREE.Group();
  const dm = darkMetal({ color: 0x23272e });
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.6), dm);
  desk.position.y = 0.0;
  g.add(desk);
  const tex = canvasTex(1024, 512, (x) => {
    const bg = x.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#0c1a2b');
    bg.addColorStop(1, '#07111c');
    x.fillStyle = bg;
    x.fillRect(0, 0, 1024, 512);
    x.strokeStyle = css(ROBOT_INK);
    x.lineWidth = 10;
    x.strokeRect(6, 6, 1012, 500);
    // 위에서 본 네 발과 받침
    const feet: [number, number, string][] = [
      [380, 150, '#ff9f1c'],
      [380, 330, '#2ec4b6'],
      [650, 150, '#e71d36'],
      [650, 330, '#7b6cf6']
    ];
    x.fillStyle = 'rgba(60,220,138,0.25)';
    x.strokeStyle = '#3cdc8a';
    x.lineWidth = 8;
    x.beginPath();
    x.moveTo(380, 150);
    x.lineTo(650, 330);
    x.lineTo(650, 150);
    x.closePath();
    x.fill();
    x.stroke();
    for (const [fx, fy, c] of feet) {
      x.fillStyle = c;
      x.beginPath();
      x.arc(fx, fy, 26, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = '#ff3030';
    x.beginPath();
    x.arc(540, 220, 20, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#eaf1ff';
    x.font = `900 58px ${FONT}`;
    x.textAlign = 'center';
    x.textBaseline = 'top';
    x.fillText(TX.sign, 512, 400);
  });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.35 }));
  scr.position.set(0, 0.42, -0.12);
  scr.rotation.x = -0.32;
  g.add(scr);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.61, 0.04), dm);
  frame.position.set(0, 0.42, -0.145);
  frame.rotation.x = -0.32;
  g.add(frame);
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.06), dm);
  stand.position.set(0, 0.17, -0.2);
  g.add(stand);
  // 조종 손잡이 둘
  for (const s of [-1, 1]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), emissive(s < 0 ? 0xffb020 : 0x5fb4ff, 1.4));
    knob.position.set(s * 0.45, 0.1, 0.16);
    g.add(knob);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.1, 8), dm);
    stick.position.set(s * 0.45, 0.06, 0.16);
    g.add(stick);
  }
  return g;
}

/** 한 발씩(왼앞 → 오른뒤 → 오른앞 → 왼뒤) 제자리 걸음을 하는 연구용 로봇 */
function crawlBot(c: Ctx): { update(dt: number): void; dispose(): void } {
  const [bx, bz] = DEMO_BOT;
  const top = 0.22;
  boxPlinth(c, bx, bz, 0.9, 0.55, top, true);
  const q = new Quad(LAB_STYLE, quadMats(), 'crawl-quad', c.kit.quality === 'low');
  c.kit.root.add(q.group);
  const base = new THREE.Vector3(bx, top, bz);
  const yaw = 0;
  const feet = q.stand(base, yaw);
  const home = feet.map((f) => f.clone());
  const order = [0, 3, 1, 2];
  let t = 0;
  const quat = new THREE.Quaternion();
  void HX;
  void HZ;
  void OFF;
  const tags = tagSheet([{ text: TX.gaitName.one, pos: [bx, top + 0.02, bz + 0.6], pitch: 1.2, color: ROBOT_INK }], 0.07);
  c.kit.root.add(tags);
  return {
    update(dt: number) {
      t += dt;
      const T = 3.2;
      const ph = (t % T) / T;
      const k = Math.floor(ph * 4);
      const leg = order[k]!;
      const sub = (ph * 4) % 1;
      // 드는 발 반대쪽으로 몸을 옮겨 무게중심을 세 발 받침 안에 둔다
      const sx = leg < 2 ? -0.05 : 0.05;
      const sz = leg % 2 === 0 ? 0.05 : -0.05;
      const lean = Math.sin(Math.min(1, sub * 1.3) * Math.PI);
      for (let i = 0; i < 4; i++) {
        feet[i]!.copy(home[i]!);
        if (i === leg && sub > 0.25 && sub < 0.85) {
          const s = (sub - 0.25) / 0.6;
          feet[i]!.y += Math.sin(s * Math.PI) * 0.1;
        }
      }
      quat.setFromEuler(new THREE.Euler(-sz * lean * 0.6, yaw, sx * lean * 0.4, 'YXZ'));
      q.pose(new THREE.Vector3(bx + sx * lean, top + STAND_H - 0.02, bz + sz * lean), quat, feet);
    },
    dispose() {
      q.dispose();
    }
  };
}

export function buildLegs(c: Ctx): Legs {
  const kit = c.kit;
  const arena = buildArena(c);
  const pad = buildSpotPad(c);
  kit.station({
    id: 'spot',
    title: TEXT.spot.title,
    pos: PAD,
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 3.0,
    bubbleY: 1.3,
    verb: TEXT.spot.verb,
    experience: new SpotExp(pad.robot, arena)
  });
  const atlas = buildAtlas(c);
  buildLegParts(c, -9.8, 1.0, 0);
  // ★ 걷기 가르치기 조종대
  const [cx, cz] = CONSOLE;
  const play = new TeachPlay(kit);
  const h = kit.station({
    id: 'teach-walking',
    title: TX.title,
    pos: [cx, cz],
    object: consoleObject(),
    pedestal: 'square',
    size: 0.75,
    height: 0.8,
    spot: false,
    reach: 2.6,
    verb: TX.verb,
    experience: play
  });
  light(c, [cx + 0.6, kit.ceiling - 0.25, cz + 2.2], [cx, h.top + 0.4, cz], { intensity: 360, angle: 0.3 });
  const bot = crawlBot(c);
  const center = buildCenter(c);
  light(c, [DEMO_BOT[0] + 0.8, kit.ceiling - 0.25, DEMO_BOT[1] + 2.2], [DEMO_BOT[0], 0.5, DEMO_BOT[1]], { intensity: 380, angle: 0.34, shadow: true, far: 12 });
  if (import.meta.env.DEV) (window as unknown as { __rbArena?: unknown }).__rbArena = arena;
  return {
    update(dt: number, t: number) {
      arena.update(dt, t);
      pad.update(dt);
      atlas.update(dt, t);
      bot.update(dt);
      center.update(dt);
    },
    dispose() {
      if (import.meta.env.DEV) delete (window as unknown as { __rbArena?: unknown }).__rbArena;
      arena.dispose();
      pad.dispose();
      atlas.dispose();
      bot.dispose();
      center.dispose();
      play.dispose();
    }
  };
}
