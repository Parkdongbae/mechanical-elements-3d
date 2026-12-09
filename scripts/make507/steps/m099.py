# -*- coding: utf-8 -*-
"""099 나선 안내 홈(드릴 이송) — 그림으로 보는 조립 단계. 치수·자리는 items/n099.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 7×11 틀 [y 0, 8], 11칸 빔(세로) [−8, 0] — 1번 = 원판 축 (0, ·, 0), 11번 = z −80.
그림 자세: 처음(핀이 홈 안쪽 끝, 원판 0°)."""
import ldraw as L
from ldraw import printed, mesh_of

import n099 as N

NO = 99
VIEW = dict(az=28, el=22)
F = N.FRAME
PSI = 0.0
R0 = N.follower_r(PSI)

PRINTS = {
    'disc': dict(dat='mm507-099-spiral-guide-disc.dat', title='MM507 099 Spiral Guide Disc (printed)', stl='099-spiral-guide-disc.stl',
                 label='나선 안내 원판', icon='lego/print-099-spiral-guide-disc.svg', make=lambda: mesh_of(N.disc_at(PSI))),
    'bar': dict(dat='mm507-099-feed-bar.dat', title='MM507 099 Feed Bar (printed)', stl='099-feed-bar.stl',
                label='이송 막대(핀 구멍 + 긴 구멍)', icon='lego/print-099-feed-bar.svg', make=lambda: mesh_of(N.bar_at(PSI))),
}


def _y(a, b):
    return (a + b) / 2


STEPS = [
    dict(text='7×11 틀(자홍)을 세로로 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이에요. 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 아랫변 3번 구멍(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '아랫변', 3, '-y')]),
    dict(text='11칸 빔(자홍)을 틀 앞에 세로로 대고, 맨 아래 11번 구멍을 그 핀에 끼워요. 빔 맨 위 1번 구멍이 틀 윗변 3번 구멍과 겹쳐요. 빔 구멍은 위부터 1~11번이에요.',
         add=[L.beam('beam11', (0, _y(*N.Y_BEAM), 0), (0, _y(*N.Y_BEAM), N.BEAM_PIN_Z), hole='y')]),
    dict(text='5칸 축(연회색) 뒤 끝에 12이 기어(검정, 손잡이)를 끼우고, 틀 윗변 3번 → 빔 1번 구멍으로 뒤에서 꽂아요. 이 축이 빔 위 끝도 붙들어요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle5', (0, N.AX5_Y[1], 0), (0, N.AX5_Y[0], 0)), L.along('gear12', (0, _y(*N.Y_KNOB), 0), '+y')],
         view=dict(az=208, el=22)),
    dict(text='이송 막대의 둥근 구멍(위 끝)에 핀(검정)을 앞으로 나오게 꽂고, 막대를 빔 앞에 세로로 대요.',
         add=[printed('bar'), L.span('pin', (0, N.PIN_Y[1], -R0), (0, N.PIN_Y[0], -R0))]),
    dict(text='막대의 긴 구멍 너머로 부시 달린 3칸 핀(연회색) 두 개를 앞에서 빔 7번·8번 구멍에 꽂아요(부시가 앞). 막대가 위아래로만 미끄러지는지 봐요.',
         add=[L.along('pin3_bush', (0, N.GPIN_C, gy), '+y') for gy in N.GUIDE_Y], view=dict(zoom=1.2)),
    dict(text='원판을 홈이 뒤(막대 쪽)를 보게 들고, 막대의 핀을 나선 홈 안쪽 끝에 넣으면서 가운데 십자 구멍을 축 앞 끝에 끼워요. '
              '손잡이를 앞에서 볼 때 반시계로 돌리면 막대가 한 바퀴에 8 mm 씩 내려가요.',
         add=[printed('disc')]),
]

AFTER = [N.GUIDE['steps'][-1]]
