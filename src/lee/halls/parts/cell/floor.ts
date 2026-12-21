// 전지 구역 바닥 구획: 충전·방전 체험 앞에 이온(파랑)·전자(주황)의 길을 보이는 바닥 그림 한 장, 컨테이너 모형 앞 줄 한 장(그리기 호출 2).

import * as THREE from 'three';
import { canvasTex, floorDecal, type Ctx } from '../common';
import { CELL } from '../data';
import { FONT } from '../../../../musk/kit/text';
import { FLOW_POS } from './flow';
import { CONTAINER_POS } from './shapes';

export function buildFloor(c: Ctx): void {
  const F = CELL.flowUi.floor;
  const bright = c.bright;
  const W = 8.2;
  const D = 3.4;
  const ppm = 120;
  const tex = canvasTex(Math.round(W * ppm), Math.round(D * ppm), (g) => {
    const w = W * ppm;
    const h = D * ppm;
    g.fillStyle = bright ? 'rgba(200,117,51,0.10)' : 'rgba(200,117,51,0.12)';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = bright ? 'rgba(160,90,35,0.8)' : 'rgba(240,178,122,0.8)';
    g.lineWidth = 5;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.setLineDash([22, 14]);
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.strokeStyle = '#4aa8ff';
    g.beginPath();
    g.moveTo(w * 0.28, h * 0.78);
    g.lineTo(w * 0.72, h * 0.78);
    g.stroke();
    g.strokeStyle = '#ff9a3c';
    g.beginPath();
    g.moveTo(w * 0.28, h * 0.9);
    g.lineTo(w * 0.72, h * 0.9);
    g.stroke();
    g.setLineDash([]);
    g.textBaseline = 'middle';
    g.font = `800 34px ${FONT}`;
    g.textAlign = 'left';
    g.fillStyle = '#4aa8ff';
    g.fillText(F.ion, w * 0.74, h * 0.78);
    g.fillStyle = '#ff9a3c';
    g.fillText(F.electron, w * 0.74, h * 0.9);
    g.textAlign = 'right';
    g.fillStyle = bright ? '#7a4a22' : '#f0d6bc';
    g.fillText(F.title, w * 0.26, h * 0.84);
  });
  floorDecal(c, FLOW_POS[0], FLOW_POS[1] + 0.4, W, D, tex);
  const tex2 = canvasTex(Math.round(6.4 * ppm), Math.round(0.9 * ppm), (g) => {
    const w = 6.4 * ppm;
    const h = 0.9 * ppm;
    g.fillStyle = bright ? 'rgba(120,130,140,0.18)' : 'rgba(180,190,200,0.12)';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = bright ? 'rgba(90,100,110,0.8)' : 'rgba(210,220,230,0.7)';
    g.lineWidth = 4;
    g.setLineDash([26, 16]);
    g.strokeRect(6, 6, w - 12, h - 12);
    g.setLineDash([]);
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.font = `800 32px ${FONT}`;
    g.fillStyle = bright ? '#3b444e' : '#dfe6ee';
    g.fillText(F.container, w / 2, h / 2);
  });
  floorDecal(c, CONTAINER_POS[0], CONTAINER_POS[1] + 1.8, 6.4, 0.9, tex2);
  void THREE;
}
