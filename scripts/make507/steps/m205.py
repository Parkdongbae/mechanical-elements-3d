# -*- coding: utf-8 -*-
"""205 두 이빨 피니언 — 그림으로 보는 조립 단계. 치수·자리는 items/n205.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 피니언 축(15칸 빔 2번 구멍) = (0, 0, 0), 바퀴 축 = 빔 9번 (0, 0, 56).
15칸 빔 y −8~0, 그 뒤에 세운 11×15 틀(뒤판) y 0~8, 발 = 뒤판 아랫변 2번·10번에 9칸 빔 둘."""
import numpy as np

import ldraw as L
from ldraw import printed, mesh_of

import n205 as N

NO = 205
VIEW = dict(az=30, el=20)
F = N.FRAME
D = N.D
PSI, W = N.show_pose()


def _y(stack, name):
    a, b = N._y(stack, name)
    return a, b


def _rz(deg):
    c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg))
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])


def _turn(m_from, d_from, m_to, d_to):
    """같은 출력 부품의 둘째 자리: (세우는 행렬, 평면 돌림) → 틀 좌표 돌림 행렬"""
    a = np.array(m_from, float) @ _rz(d_from)
    b = np.array(m_to, float) @ _rz(d_to)
    return b @ a.T


PRINTS = {
    'cam': dict(dat='mm507-205-cam.dat', title='MM507 205 Pinion Cam (printed)', stl='205-cam.stl',
                label='피니언 캠', icon='lego/print-205-cam.svg', make=lambda: mesh_of(N.front_cam_at())),
    'half': dict(dat='mm507-205-wheel-half.dat', title='MM507 205 Wheel Half (printed)', stl='205-wheel-half.stl',
                 label='이 달린 바퀴 반쪽', icon='lego/print-205-wheel-half.svg', make=lambda: mesh_of(N.front_half_at())),
}

# 앞 캠 / 앞 반쪽의 바닥면(w 0) y: 둘째 자리는 그 점 둘레로 돌린 뒤 옮김
YC_F = _y(N.PIN_STACK, '앞 캠')[1]
YH_F = _y(N.WHEEL_STACK, '앞 반쪽')[1]
BACK_CAM = printed('cam', turn_to=_turn(N.MF, PSI, N.MF, PSI + 180.0), about=(0.0, YC_F, 0.0),
                   shift=(0.0, _y(N.PIN_STACK, '뒤 캠')[1] - YC_F, 0.0))
# 뒤 반쪽: 뒤집어(윗면이 뒤) 끼움 — 앞 반쪽 자리를 바퀴 가운데 둘레로 뒤집어 돌림
BACK_HALF = printed('half', turn_to=_turn(N.MF, W, N.MB, -W), about=(0.0, YH_F, D),
                    shift=(0.0, _y(N.WHEEL_STACK, '뒤 반쪽')[0] - YH_F, 0.0))


def _bush(stack, k, z):
    """stack 의 k 번째(0부터) 부시"""
    n, a, b = stack[k]
    assert n == '부시'
    return L.along('bush', (0.0, (a + b) / 2, z), '+y')


STEPS = [
    dict(text='11×15 틀(하늘색)을 짧은 변이 아래로 가게 세워 뒤판으로 써요. 아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - N.FRAME_BOT) for n in N.FOOT_N]),
    dict(text='9칸 빔(검정) 두 개를 앞뒤로 눕혀, 앞에서 일곱째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 앞으로 넘어지지 않아요.',
         add=[L.beam('beam9', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='뒤판 아랫변 5번과 윗변 5번(앞뒤로 뚫린 구멍)에 핀(검정)을 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '아랫변', 5, '-y'), L.pin_at(F, '윗변', 5, '-y')]),
    dict(text='15칸 빔(검정)을 세로로 대고 1번·15번 구멍을 두 핀에 끼워요. 빔 구멍은 아래부터 1~15번이에요. 2번 구멍이 피니언 축, 9번 구멍이 바퀴 축 자리예요.',
         add=[L.beam('beam15', (0, -N.FT / 2, N.HZ(1)), (0, -N.FT / 2, N.HZ(15)), hole='y')]),
    dict(text='7칸 축(노랑)에 부시(연회색)를 끼우고, 뒤판 빈칸 쪽에서 빔 2번 구멍에 꽂아 앞으로 내요. 뒤 부시가 축이 앞으로 빠지지 않게 잡아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle7', (0, N.AX_PIN[0], 0), (0, N.AX_PIN[1], 0)), _bush(N.PIN_STACK, 0, 0.0)],
         view=dict(az=210, el=20)),
    dict(text='6칸 축(빨강)에도 부시를 끼우고, 같은 쪽에서 빔 9번 구멍에 꽂아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle6', (0, N.AX_WHEEL[0], D), (0, N.AX_WHEEL[1], D)), _bush(N.WHEEL_STACK, 0, D)],
         view=dict(az=210, el=20)),
    dict(text='앞으로 나온 두 축에 부시(연회색)를 하나씩 끼워 빔에 닿게 밀어요.',
         add=[_bush(N.PIN_STACK, 2, 0.0), _bush(N.WHEEL_STACK, 2, D)]),
    dict(text='9번 축에 바퀴 반쪽 하나를 작은 점(오목)이 뒤를 보게 끼워요. 이것이 뒷줄 이예요.',
         add=[BACK_HALF]),
    dict(text='다른 바퀴 반쪽은 점이 앞을 보게(뒤집어) 겹쳐 끼우고, 앞에 부시를 끼워 막아요. 뒤집었으니 두 줄의 이가 저절로 반 칸(15°) 엇갈려요.',
         add=[printed('half'), _bush(N.WHEEL_STACK, 5, D)]),
    dict(text='2번 축에 캠 하나(뒤 캠)를 끼우고, 다른 캠(앞 캠)은 넓은 쪽이 뒤 캠과 반대쪽을 보게(반 바퀴 돌려) 끼워요. 두 캠은 바퀴 반쪽 두 장과 같은 층이에요. '
              '앞 캠의 좁은 쪽이 앞 줄 두 이 사이에 들어가게 바퀴를 살짝 돌려 맞춰요.',
         add=[BACK_CAM, printed('cam')], view=dict(zoom=1.6, dy=-0.32)),
    dict(text='2번 축 앞에 부시와 12이 기어(검정)를 끼워 손잡이로 써요. 손잡이를 앞에서 볼 때 반시계로 돌리면 앞 캠과 뒤 캠이 번갈아 이를 밀어 바퀴가 시계 방향으로 천천히 돌아요.',
         add=[_bush(N.PIN_STACK, 5, 0.0), L.along('gear12', (0.0, sum(_y(N.PIN_STACK, '12이 기어')) / 2, 0.0), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
