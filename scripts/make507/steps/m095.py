# -*- coding: utf-8 -*-
"""095 경사 원판 캠 — 그림으로 보는 조립 단계. 치수·자리는 items/n095.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽(바닥 빔 방향), y 뒤, z 위. 바닥 9칸 빔 아랫면 z 0(구멍 1~9 = x −32 ~ 32), 발(7칸 빔 둘) z −8~0, 레고 한 층 8.
그림 자세: 캠의 높은 쪽이 막대 밑(psi 0, 막대가 가장 높음)."""
import ldraw as L
from ldraw import printed, mesh_of

import n095 as N

NO = 95
VIEW = dict(az=30, el=30)
LY = N.L
S8 = N.STUD
PX = N.PILLAR_X
PSI = 0.0
ZB = N.Z_CAM + N.follower_bottom(PSI)

PRINTS = {
    'cam': dict(dat='mm507-095-swash-cam.dat', title='MM507 095 Swash Cam (printed)', stl='095-swash-cam.stl',
                label='기운 윗면 캠', icon='lego/print-095-swash-cam.svg', make=lambda: mesh_of(N.cam_at(PSI))),
}


def _beam_x(key, n, z):
    h = (n - 1) * S8 / 2
    return L.beam(key, (-h, 0, z), (h, 0, z), hole='z')


def _beam_y(key, n, x, z):
    h = (n - 1) * S8 / 2
    return L.beam(key, (x, -h, z), (x, h, z), hole='z')


def _pin3(x, y, z0):
    return L.span('pin3', (x, y, z0), (x, y, z0 + 3 * LY))


P3 = N.pin3_rows()          # 기둥마다 [가운데 아래, 끝 둘, 가운데 위]

STEPS = [
    dict(text='7칸 빔(하늘색) 두 개를 72 mm 떨어지게 나란히 앞뒤로 눕혀 발로 쓰고, 9칸 빔(검정)을 그 위에 가로질러 얹어 바닥으로 써요. '
              '바닥 빔 구멍은 왼쪽부터 1~9번이고, 1번·9번 구멍이 두 발의 가운데 구멍 위에 와요.',
         add=[_beam_y('beam7', 7, x, N.FOOT_Z) for x in PX] + [_beam_x('beam9', 9, LY / 2)]),
    dict(text='3칸 빔(노랑)을 바닥 1번·9번 구멍 위에 하나씩 가로질러 놓고, 가운데 구멍에 3칸 핀(파랑)을 위에서 꽂아 3칸 빔 + 바닥 빔 + 발을 함께 꿰어요.',
         add=[_beam_y('beam3_yellow', 3, x, 1.5 * LY) for x in PX] + [_pin3(*P3[0]), _pin3(*P3[4])]),
    dict(text='그 위에 3칸 빔 두 장씩을 더 쌓고, 양 끝 구멍을 3칸 핀(파랑)으로 세 장을 꿰어 기둥 두 개를 만들어요.',
         add=[_beam_y('beam3_yellow', 3, x, (k + 0.5) * LY) for x in PX for k in (2, 3)] + [_pin3(*P3[i]) for i in (1, 2, 5, 6)]),
    dict(text='9칸 빔(검정) 두 개를 겹쳐 기둥 위에 다리로 놓고, 1번·9번 구멍을 3칸 핀(파랑)으로 기둥 맨 위 3칸 빔의 가운데 구멍과 함께 꿰어요.',
         add=[_beam_x('beam9', 9, (k + 0.5) * LY) for k in (4, 5)] + [_pin3(*P3[3]), _pin3(*P3[7])]),
    dict(text='바닥 빔 5번 구멍 위에 부시(연회색)를 놓고, 그 위에 캠을 기운 면이 위로 오게 얹어요(다리 아래 틈으로 넣어요).',
         add=[L.along('bush', (0, 0, 1.5 * LY), '+z'), printed('cam')], view=dict(zoom=1.2)),
    dict(text='7칸 축(노랑)을 위에서 다리 5번 → 캠 → 부시 → 바닥 5번 구멍으로 꽂고, 축 위 끝에 12이 기어(검정)를 끼워 손잡이로 써요.',
         add=[L.span('axle7', (0, 0, 0), (0, 0, 7 * S8)), L.along('gear12', (0, 0, 6.5 * LY), '+z')]),
    dict(text='6칸 축(빨강)을 다리 7번 구멍에 위에서 넣어 아래 끝이 캠 윗면에 얹히게 하고, 위 끝에 12이 기어(검정)를 끼워요. '
              '손잡이를 돌리면 막대가 캠의 기운 면을 따라 한 바퀴에 한 번 오르내려요.',
         add=[L.span('axle6', (N.RF, 0, ZB), (N.RF, 0, ZB + N.FOL_LEN)), L.along('gear12', (N.RF, 0, ZB + N.FOL_LEN - S8 / 2), '+z')]),
]

AFTER = [N.GUIDE['steps'][-1]]
