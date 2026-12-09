# -*- coding: utf-8 -*-
"""192 맹글 휠 — 그림으로 보는 조립 단계. 치수·자리는 items/n192.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 휠 중심 = (0, ·, 0). 세운 7×11 틀 y 0~8, 15칸 빔 y −8~0(빔 1번 = 틀 아랫변 3번),
휠 −23.6~−8(바닥판이 뒤), 세로 홈 막대 앞판 −32.2~−24.4, 앞 부시·손잡이 그 앞. 그림 자세: 피니언이 바깥 호를 묾."""
import ldraw as L
from ldraw import printed, mesh_of

import n192 as N

NO = 192
VIEW = dict(az=-28, el=20)
BACK = dict(az=152, el=20)
F = N.FRAME
S = N.s_show()
PX, PZ = N.pinion_xz(S)
BZ = N.BEAM_Z
MESH = [('gear12', 'wheel')]

PRINTS = {
    'wheel': dict(dat='mm507-192-eccentric-mangle-wheel.dat', title='MM507 192 Eccentric Mangle Wheel (printed)', stl='192-eccentric-mangle-wheel.stl',
                  label='치우친 맹글 휠', icon='lego/print-192-eccentric-mangle-wheel.stl'.replace('.stl', '.svg'), make=lambda: mesh_of(N.wheel3d(S))),
    'bar': dict(dat='mm507-192-slot-bar.dat', title='MM507 192 Slot Bar (printed)', stl='192-slot-bar.stl',
                label='세로 홈 막대', icon='lego/print-192-slot-bar.svg', make=lambda: mesh_of(N.bar3d())),
}


def _y(key, x, z, y01):
    return L.along(key, (x, sum(y01) / 2, z), '+y')


_FR_PINS = [n for n in N.FR_PIN_N if n != N.HW]
_SIDE = {N.FR_PIN_N[0]: '아랫변', N.FR_PIN_N[1]: '윗변'}

STEPS = [
    dict(text='7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이에요. '
              '아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 아래로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - sum(N.FOOT_PIN) / 2) for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 맨 뒤 구멍을 두 핀에 끼워 발로 써요. 발이 앞으로 길게 나와 휠 쪽으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text=('틀 ' + '·'.join(f'{_SIDE[n]} 3번' for n in _FR_PINS) + '(앞뒤로 뚫린 구멍)에 핀(검정)을 앞에서 꽂아 반이 앞으로 나오게 해요.'),
         add=[L.pin_at(F, _SIDE[n], 3, '-y') for n in _FR_PINS]),
    dict(text=('15칸 빔(검정)을 세로로 대고 ' + '·'.join(f'{n}번' for n in _FR_PINS) + ' 구멍을 핀에 끼워요. 빔 구멍은 아래부터 1~15번이에요. '
               + f'{N.HW}번 구멍이 휠 축, {N.HB}번·{N.HB + 1}번 구멍이 세로 홈 막대의 받침 자리예요.'
               + (f' 빔 {N.HW}번 구멍이 틀 윗변 3번 구멍 바로 앞에 와요.' if N.AXLE_THRU else '')),
         add=[L.beam('beam15', (0, -N.FT / 2, BZ[0]), (0, -N.FT / 2, BZ[-1]), hole='y')]),
    dict(text=('6칸 축(빨강) 에 부시(연회색)를 끼워 ' + ('틀 윗변 3번 → ' if N.AXLE_THRU else '') + f'빔 {N.HW}번 구멍에 뒤에서 꽂아요. (그림은 뒤에서 본 모습)'),
         add=[L.span('axle6', (0, N.AXW[0], 0), (0, N.AXW[1], 0)), _y('bush', 0, 0, N.Y_BUSH_B)], view=BACK),
    dict(text='맹글 휠을 이 층이 앞을 보게 앞으로 나온 축에 끼워 빔에 붙여요.',
         add=[printed('wheel')]),
    dict(text='5칸 축(연회색)에 12이 기어(검정, 피니언)를 끼우고, 축 뒤 끝을 휠의 안내 홈에, 피니언을 C자 홈 속 이에 넣어요. 피니언 축은 휠 중심 바로 아래에 와요.',
         add=[L.span('axle5', (PX, N.AXP[0], PZ), (PX, N.AXP[1], PZ)), _y('gear12', PX, PZ, N.Y_PG)]),
    dict(text='세로 홈 막대를 받침 기둥이 뒤로 가게 앞에서 씌워요. 둥근 구멍에 휠 축 앞 끝, 세로 홈에 피니언 축을 넣고 받침 기둥을 빔에 대요.',
         add=[printed('bar')]),
    dict(text=f'핀(검정) 두 개를 틀 빈칸으로 손을 넣어 빔 {N.HB}번·{N.HB + 1}번 구멍에 뒤에서 꽂아 받침 기둥에 박아요. (그림은 뒤에서 본 모습)',
         add=[L.along('pin', (0, sum(N.Y_BARPIN) / 2, BZ[n - 1]), '+y') for n in (N.HB, N.HB + 1)], view=BACK),
    dict(text='휠 축 앞 끝에 부시(연회색), 피니언 축 앞에 부시와 20이 기어(황갈색, 손잡이)를 끼워요. 손잡이를 한 방향으로 고르게 돌리면 '
              '휠이 한쪽으로 돌다가 피니언이 홈 끝을 돌아 섬 쪽 이를 물면서 반대로 돌아요.',
         add=[_y('bush', 0, 0, N.Y_BUSH_F), _y('bush', PX, PZ, N.Y_BUSH_F), _y('gear20', PX, PZ, N.Y_G20)]),
]

AFTER = []
