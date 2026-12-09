# -*- coding: utf-8 -*-
"""399 조임 고리 쇠사슬 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n399.py 의 3D 자리(N.half_parts·N.rod_at·N.nut_at·COLS·TOP_BEAM·HANG·WEIGHT)를 그대로 읽어 쓴다.
좌표: 눕힌 5×7 틀 아랫면 z 0 · 윗면 z 8, 왼쪽 아래 구멍 (0,0), x 오른쪽, y 뒤. 기둥 = 왼변·오른변 3번(위아래로 뚫린 구멍).
고리는 걸이 빔 3번 아래에 다리가 앞뒤(y)로 가게 매달린다. 그림은 처음 자리(너트를 조이기 전). 50 g 추는 산 것이라 회색 원기둥으로만 그린다."""
import common as CM
import parts as P
import ldraw as L
from ldraw import printed, mesh_of

import n399 as N

NO = 399
VIEW = dict(az=-40, el=18)
FIT_SKIP = ['axle_long']          # 32칸 축은 길어서 그림 배율에서 뺌(위 끝은 걸이 빔이 보여 줌)


def _rod(top):
    r = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=12) - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1)
    return N.rod_at(top, r)


def _ends_z(z0, z1):
    return lambda a, b: any(abs(a[2] - z) < 1e-3 and abs(b[2] - z) < 1e-3 for z in (z0, z1))


def _rod_spec(top):
    z = N.ZU if top else N.ZL
    z1 = z - CM.SC_LEN if top else z + CM.SC_LEN
    return dict(dat=f'mm507-399-904-screw-rod-{"up" if top else "low"}.dat', title='MM507 904 Screw Rod (printed)', stl='904-screw-rod.stl',
                label='904 나사 막대', icon='lego/print-904-screw-rod.svg', make=lambda: mesh_of(_rod(top)), edge=_ends_z(min(z, z1), max(z, z1)))


PRINTS = {
    'rod_up': _rod_spec(True),
    'rod_low': _rod_spec(False),
    'nut': dict(dat='mm507-399-swivel-nut.dat', title='MM507 399 Swivel Nut (printed)', stl='399-swivel-nut.stl',
                label='회전 너트(뒷벽 핀 구멍 + 빈 방 + 904 암나사)', icon='lego/print-399-swivel-nut.svg',
                make=lambda: mesh_of(N.nut_at(True)), edge_deg=40.0),
}
# 아래 쪽 회전 너트 = 같은 출력 부품을 x 축 둘레로 뒤집어(180°) 아래 쪽 자리로 — n399.nut_at(False) 와 같은 자리
_QU, _QL = N.half_parts(True), N.half_parts(False)
_NUT_LOW = printed('nut', turn_to=('x', 180), about=(0, 0, 0),
                   shift=(0, _QL['nut0'][1] + _QU['nut0'][1], _QL['nut0'][2] + _QU['nut0'][2]))


def _half(q):
    """쪽 하나: (빔·2칸 빔·돌림 막이 핀), (9칸 축·반 부시 둘), (너트 핀)"""
    x, zc = q['beam']
    (xa, ya), (_, yb), z2 = q['beam2']
    first = [L.beam('beam5', (x, N.LEGS[0], zc), (x, N.LEGS[1], zc), hole='z'),
             L.beam('beam2', (xa, ya, z2), (xa, yb, z2), hole='z'), L.along('pin', q['pin_stop'], '+z')]
    a0, a1 = q['axle']
    axle = [L.span('axle9', a0, a1), L.along('half_bush', q['hb_out'], '+z'), L.along('half_bush', q['hb_tip'], '+z')]
    return first, axle, [L.along('pin', q['pin_nut'], '+z')]


U1, U2, U3 = _half(_QU)
D1, D2, D3 = _half(_QL)
_LINK = dict(az=-40, el=18, zoom=2.0, dy=-0.19)
_T = N.TOP_BEAM
_HX, _HY = N.HANG

STEPS = [
    dict(text='위 쪽 만들기: 5칸 빔(자홍)을 구멍이 위아래로 오게 눕혀요. 빔 구멍은 앞쪽부터 1~5번이에요. 2칸 빔(하늘색)을 그 위에 겹쳐 십자 구멍을 1번 위에 두고, '
              '2칸 빔의 둥근 구멍과 5칸 빔 2번 구멍에 핀(검정)을 꽂아요.',
         add=U1, view=_LINK),
    dict(text='9칸 축(연회색)에 반 부시(노랑)를 끼우고 위에서 2칸 빔 십자 구멍 → 5칸 빔 1번 구멍으로 꿰어요. 밑으로 나온 축에 공용 904 나사 막대를 끼우고 끝에 반 부시를 끼워요. '
              '2칸 빔이 핀에 걸려 있어 나사가 돌지 못해요.',
         add=U2 + [printed('rod_up')], view=_LINK),
    dict(text='5칸 빔 5번 구멍에 핀을 아래로 반 나오게 꽂고, 그 핀에 회전 너트의 뒷벽 구멍을 끼워요. 너트는 열린 쪽이 아래를 보고, 핀 둘레로 돌아요.',
         add=U3 + [printed('nut')], view=_LINK),
    dict(text='아래 쪽은 위 쪽과 똑같이 만들어 뒤집은 것이에요. 5칸 빔을 위 쪽 밑에 눕혀요. 뒤집었으니 이번에는 1번 구멍이 뒤쪽이에요. 2칸 빔을 그 밑에 겹쳐 십자 구멍을 1번 밑에 두고, 둥근 구멍과 5칸 빔 2번에 핀을 꽂아요.',
         add=D1, view=_LINK),
    dict(text='9칸 축에 반 부시를 끼우고 밑에서 2칸 빔 → 5칸 빔 1번으로 꿰고, 위로 나온 축에 904 나사 막대 → 반 부시를 끼워요. '
              '이 막대를 위 쪽 회전 너트에 밑에서 돌려 넣어요(나사 끝이 너트 빈 방 입구까지).',
         add=D2 + [printed('rod_low')], view=_LINK),
    dict(text='아래 쪽 5칸 빔 5번(앞쪽)에 핀을 위로 반 나오게 꽂고 회전 너트를 끼운 뒤, 너트를 돌려 위 쪽 나사 막대를 받아들여요. 두 쪽이 서로의 나사로 이어진 조임 고리가 됐어요.',
         add=D3 + [_NUT_LOW], view=_LINK),
    dict(text='5×7 틀(검정)을 탁자에 눕혀요. 긴 변(왼변·오른변)은 앞쪽부터 1~7번이고, 1·3·5·7번이 위아래로 뚫린 구멍이에요. '
              '32칸 축(검정) 두 개를 왼변 3번·오른변 3번에 꽂아 아래 끝이 탁자에 닿게 세우고, 틀 위에 부시(연회색)를 끼워요. 만든 고리는 잠시 손에 들고 있어요(그림에서는 매달 자리에 보여요).',
         add=[L.frame(N.FRAME)] + [L.span('axle_long', (x, y, N.COL_Z[0]), (x, y, N.COL_Z[1])) for x, y in N.COLS]
             + [L.along('bush', (x, y, sum(N.COL_BUSH) / 2), '+z') for x, y in N.COLS]),
    dict(text='두 기둥 꼭대기에 반 부시 → 5칸 빔(1번·5번 구멍) → 반 부시를 끼워 걸이를 만들어요.',
         add=[L.along('half_bush', (x, y, _T[0] - N.HB / 2), '+z') for x, y in N.COLS]
             + [L.beam('beam5', (0, _HY, sum(_T) / 2), (32, _HY, sum(_T) / 2), hole='z')]
             + [L.along('half_bush', (x, y, _T[1] + N.HB / 2), '+z') for x, y in N.COLS]),
    dict(text='걸이 빔 3번 구멍에 끈으로 고리 위 쪽 빔 3번 구멍을 다리가 앞뒤로 가게 매달고, 아래 쪽 빔 3번 구멍에 끈으로 50 g 추를 달아 추가 틀 빈칸 속 탁자에 살짝 닿게 길이를 맞춰요. '
              '두 회전 너트를 반 바퀴씩 번갈아 조이면 고리가 짧아지며 추가 들려 올라가요.',
         add=[L.string([(_HX, _HY, sum(_T) / 2), (_HX, _HY, N.ZU + N.LT / 2)], color='갈색'),
              L.string([(_HX, _HY, N.ZL - N.LT / 2), (_HX, _HY, N.WEIGHT[0] + N.WEIGHT[1])], color='갈색'),
              L.string([(_HX, _HY, N.WEIGHT[0] + 0.5), (_HX, _HY, N.WEIGHT[0] + N.WEIGHT[1])], thick=2 * N.WEIGHT[2], color='은색')]),
]

AFTER = [N.GUIDE['steps'][-1]]
