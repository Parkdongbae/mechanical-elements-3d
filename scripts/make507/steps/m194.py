# -*- coding: utf-8 -*-
"""194 맹글 휠 3 — 그림으로 보는 조립 단계. 치수·자리는 items/n194.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 휠 축(15칸 빔 13번 구멍) = (0, 0, 0).
15칸 빔 y −8~0, 그 뒤에 세운 11×15 틀(뒤판) y 0~8, 발 = 뒤판 아랫변 2번·10번에 9칸 빔 둘.
그림 자세 = N.S_SHOW(피니언이 말뚝 줄을 바깥에서 묾)."""
import ldraw as L
from ldraw import printed, mesh_of

import n194 as N

NO = 194
VIEW = dict(az=30, el=20)
F = N.FRAME
ZP = -N.dist(N.S_SHOW)          # 피니언 축 높이


def _mid(yy):
    return (yy[0] + yy[1]) / 2


PRINTS = {
    'wheel': dict(dat='mm507-194-one-row-mangle-wheel.dat', title='MM507 194 One-row Mangle Wheel (printed)', stl='194-one-row-mangle-wheel.stl',
                  label='맹글 휠(말뚝 한 줄 + 안내 홈)', icon='lego/print-194-one-row-mangle-wheel.svg', make=lambda: mesh_of(N.wheel_at())),
    'pinion': dict(dat='mm507-194-pinion-m2.dat', title='MM507 194 Pinion 12T module 2 (printed)', stl='194-pinion-m2.stl',
                   label='피니언(12이, 모듈 2)', icon='lego/print-194-pinion-m2.svg', make=lambda: mesh_of(N.pinion_at())),
    'bar': dict(dat='mm507-194-slot-bar.dat', title='MM507 194 Slot Bar (printed)', stl='194-slot-bar.stl',
                label='세로 홈 막대(받침 기둥 달림)', icon='lego/print-194-slot-bar.svg', make=lambda: mesh_of(N.bar_at())),
}

STEPS = [
    dict(text='11×15 틀(하늘색)을 짧은 변이 아래로 가게 세워 뒤판으로 써요. 아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. '
              '아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - N.FRAME_BOT) for n in N.FOOT_N]),
    dict(text='9칸 빔(검정) 두 개를 앞뒤로 눕혀, 앞에서 일곱째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 앞으로 넘어지지 않아요.',
         add=[L.beam('beam9', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='뒤판 아랫변 5번과 윗변 5번(앞뒤로 뚫린 구멍)에 핀(검정)을 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '아랫변', 5, '-y'), L.pin_at(F, '윗변', 5, '-y')]),
    dict(text=f'15칸 빔(검정)을 세로로 대고 1번·15번 구멍을 두 핀에 끼워요. 빔 구멍은 아래부터 1~15번이에요. {N.HW}번 구멍이 휠 축 자리예요.',
         add=[L.beam('beam15', (0, -N.FT / 2, N.HZ(1)), (0, -N.FT / 2, N.HZ(15)), hole='y')]),
    dict(text=f'6칸 축(빨강)에 부시(연회색)를 끼우고, 뒤판 빈칸 쪽에서 빔 {N.HW}번 구멍에 꽂아 앞으로 내요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle6', (0, N.AX6[0], 0), (0, N.AX6[1], 0)), L.along('bush', (0, _mid(N.Y_RBUSH), 0), '+y')],
         view=dict(az=210, el=20)),
    dict(text='맹글 휠을 바닥판이 빔 쪽, 말뚝이 앞을 보게 축에 끼워 빔에 닿게 밀어요. 바닥판 앞의 가운데 층에 안내 홈이 있어요.',
         add=[printed('wheel')]),
    dict(text='5칸 축(연회색)에 피니언을 끼우고, 축 뒤 끝을 휠의 안내 홈에 넣으면서 피니언을 말뚝 줄에 물려요(그림은 말뚝 줄을 바깥에서 무는 자리).',
         add=[L.span('axle5', (0, N.AX5[0], ZP), (0, N.AX5[1], ZP)), printed('pinion')], view=dict(zoom=1.4, dy=-0.05)),
    dict(text=f'빔 {N.HB}번·{N.HB + 1}번 구멍에 핀(검정)을 앞에서 꽂아 반이 앞으로 나오게 해요. 홈 막대의 받침 기둥이 여기에 끼워져요.',
         add=[L.along('pin', (0, -N.FT, N.HZ(k)), '+y') for k in (N.HB, N.HB + 1)], view=dict(zoom=1.4, dy=-0.25)),
    dict(text='세로 홈 막대를 앞에서 씌워요: 위 둥근 구멍에 휠 축 앞 끝, 세로 홈에 피니언 축을 넣고, 받침 기둥의 두 구멍을 두 핀에 끼워요.',
         add=[printed('bar')]),
    dict(text='휠 축 앞 끝과 피니언 축에 부시(연회색)를 하나씩 끼워 홈 막대에 닿게 밀어요.',
         add=[L.along('bush', (0, _mid(N.Y_WBUSH), 0), '+y'), L.along('bush', (0, _mid(N.Y_PBUSH), ZP), '+y')]),
    dict(text='피니언 축 앞 끝에 20이 기어(황갈색)를 끼워 손잡이로 써요. 손잡이를 한 방향으로 돌리면 피니언이 말뚝 줄을 바깥에서 물 때와 안쪽에서 물 때 휠이 번갈아 반대로 돌아요.',
         add=[L.along('gear20', (0, _mid(N.Y_G20), ZP), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
