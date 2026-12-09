# -*- coding: utf-8 -*-
"""088 연속 회전을 간헐 회전으로(달팽이 캠과 멈춤쇠 원판) — 그림으로 보는 조립 단계.
치수·자리는 items/n088.py 를 그대로 읽어 쓴다(x 오른쪽, y 뒤, z 위, 틀 윗면 z 0, 축 = 윗변 3번 (0, 0)).

설계(n088): 눕힌 5×7 틀의 7구멍 긴 변(윗변)은 홀수 번만 위아래로 뚫려 있다 → 축 = 윗변 3번, 보스 핀 = 윗변 1번·5번.
그림은 원판이 쉬는 자세(N.rest_pose())."""
import ldraw as L
from ldraw import printed, mesh_of

import n088 as N

NO = 88
VIEW = dict(az=30, el=42)

F = N.FRAME
TH, BETA = N.rest_pose()


def _edge(a, b):
    """눕힌 판들은 윗면·아랫면 테두리(z 가 같은 모서리)만 선으로"""
    return abs(a[2] - b[2]) < 1e-3


PRINTS = {
    'boss': dict(dat='mm507-088-eccentric-boss.dat', title='MM507 088 Eccentric Boss (printed)', stl='088-eccentric-boss.stl',
                 label='치우친 보스(고정)', icon='lego/print-088-eccentric-boss.svg', make=lambda: mesh_of(N.boss_at()), edge=_edge),
    'disc': dict(dat='mm507-088-stop-disc.dat', title='MM507 088 Stop Disc (printed)', stl='088-stop-disc.stl',
                 label='멈춤쇠 원판', icon='lego/print-088-stop-disc.svg', make=lambda: mesh_of(N.disc_at(BETA)), edge=_edge),
    'cam': dict(dat='mm507-088-snail-cam.dat', title='MM507 088 Snail Cam (printed)', stl='088-snail-cam.stl',
                label='턱 달린 달팽이 캠', icon='lego/print-088-snail-cam.svg', make=lambda: mesh_of(N.cam_at(TH)), edge=_edge),
}

STEPS = [
    dict(text='5×7 틀(검정)을 긴 변이 앞뒤로 오게 책상에 눕혀요. 뒤쪽 긴 변(윗변)의 구멍을 왼쪽부터 1~7번이라고 해요. '
              '긴 변은 홀수 번(1·3·5·7)만 위아래로 뚫린 구멍이에요.',
         add=[L.frame(F)]),
    dict(text='윗변 1번·5번 구멍에 핀(검정)을 위에서 꽂아 반이 위로 나오게 해요.',
         add=[L.pin_at(F, '윗변', n, '+z') for n in (1, 5)]),
    dict(text='치우친 보스(기둥이 위)의 핀 구멍 두 개를 두 핀에 끼워 틀 위에 붙여요. 보스의 둥근 구멍이 윗변 3번 구멍 바로 위에 와요.',
         add=[printed('boss')]),
    dict(text='멈춤쇠 원판을 멈춤쇠가 위를 보게 보스의 둥근 기둥에 끼워요. 원판이 기둥 둘레로 부드럽게 도는지 봐요.',
         add=[printed('disc')]),
    dict(text='달팽이 캠을 보스 기둥 위에 얹고, 6칸 축(빨강)을 위에서 캠 → 보스 → 틀 윗변 3번 구멍 차례로 끝까지 꽂아요. '
              '캠의 턱 면이 멈춤쇠 옆면을 미는 쪽(위에서 볼 때 반시계)으로 돌게 놓아요.',
         add=[printed('cam'), L.span('axle6', (0, 0, N.AX6[0]), (0, 0, N.AX6[1]))]),
    dict(text='캠 위로 나온 축에 부시(연회색)와 12이 기어(검정)를 끼워 손잡이로 써요. 손잡이를 위에서 볼 때 반시계로 고르게 돌리면 '
              '원판이 반 바퀴 가고 쉬기를 되풀이해요.',
         add=[L.along('bush', (0, 0, N.Z_BUSH + 4), '+z'), L.along('gear12', (0, 0, N.Z_GEAR + 4), '+z')],
         ),
]

AFTER = [N.GUIDE['steps'][-1]]
