# -*- coding: utf-8 -*-
"""381 보워리의 목수용 조임쇠 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n381.py 를 그대로 읽어 쓴다.
좌표: x = 작업대 길이 방향(막힌 턱이 왼쪽, 턱 바깥 끝 x 0), y = 가로(가운데선 0, 뒤가 +), z = 높이(바닥판 아랫면 0).
레고 부품은 15칸 빔 하나(나무 대신, 구멍이 위아래로 눕힘). 작업대·쐐기는 출력 부품."""
import ldraw as L
from ldraw import printed, mesh_of

import n381 as N

NO = 381
VIEW = dict(az=-30, el=48)      # 왼쪽 앞 위에서(막힌 턱과 V 가 보이게)

PRINTS = {
    'bed': dict(dat='mm507-381-bed.dat', title='MM507 381 Bench with Two Dovetail Cheeks (printed)', stl='381-bed.stl',
                label='작업대(바닥판 + 제비꼬리 뺨 둘)', icon='lego/print-381-bed.svg', make=lambda: mesh_of(N.bed_solid())),
    'wedges': dict(dat='mm507-381-wedges.dat', title='MM507 381 Two Wedges (printed)', stl='381-wedges.stl',
                   label='쐐기 2개(서로 거울)', icon='lego/print-381-wedges.svg', make=lambda: mesh_of(N.wedges_at(N.P_C))),
}

_X0 = N.BEAM_X0 + N.BED_DX + 3.6          # 빔 1번 구멍(왼쪽 끝 구멍) x
_ZB = N.TB + 4.0                           # 빔 두께 가운데 높이

STEPS = [
    dict(text='작업대를 책상에 놓아요. V 자로 벌어진 두 뺨의 좁은 끝(막힌 턱)이 왼쪽이에요.',
         add=[printed('bed')]),
    dict(text='15칸 빔(검정)을 구멍이 위아래로 오게 눕혀 V 의 가운데에 놓고, 왼쪽 끝을 막힌 턱에 대요. 빔이 나무 대신이에요.',
         add=[L.beam('beam15', (_X0, 0, _ZB), (_X0 + 14 * 8, 0, _ZB), hole='z')]),
    dict(text=f'쐐기 두 개를 둥근 뒤끝이 오른쪽으로 오게 뺨이 끝나는 오른쪽 바닥판 위, 빔 양옆에 놓고 왼쪽으로 밀어 넣어요. 쐐기의 기운 바깥 면이 뺨의 기운 면 밑으로 들어가요. '
              f'두 쐐기의 둥근 뒤끝을 번갈아 왼쪽으로 {N.STROKE:.0f} mm 쯤 더 밀면 쐐기가 빔에 닿아 꽉 물어요(그림은 꽉 문 자리).',
         add=[printed('wedges')]),
]

AFTER = ['빔을 당겨 보고, 쐐기를 위로 들어 봐요. 쐐기가 빠지지 않아요.', N.GUIDE['steps'][4]]
