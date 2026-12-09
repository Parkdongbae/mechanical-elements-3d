# -*- coding: utf-8 -*-
"""369 사이클로이드 면 진자 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n369.py 를 그대로 읽어 쓴다(x 오른쪽, y 뒤, z 위, 틀 아랫변 구멍 줄 z 0, 매단 점 O = (0, −11.7, 136)).

설계(n369): 세운 11×15 틀(짧은 변이 아래, 구멍 축 y). 아랫변 2·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 15칸 빔 둘을 앞뒤로 눕혀 다리로.
뺨 판은 윗변 1·3·9·11번(앞뒤로 뚫린 구멍)의 3칸 핀에 받침 기둥을 끼운다. 추(50 g)는 산 것이라 그리지 않고 끈만 그린다."""
import ldraw as L
from ldraw import printed, mesh_of

import n369 as N

NO = 369
VIEW = dict(az=28, el=22)

F = N.FRAME
O = N.O_FRAME

PRINTS = {
    'plate': dict(dat='mm507-369-cheek-plate.dat', title='MM507 369 Cycloidal Cheek Plate (printed)', stl='369-cheek-plate.stl',
                  label='사이클로이드 뺨 판(볼 둘 + 줄 홈)', icon='lego/print-369-cheek-plate.svg', make=lambda: mesh_of(N.plate_at())),
}

STRING = L.string([(0.0, N.Y_STR, O[1] + N.PL_Y1 + 3.0), (0.0, N.Y_STR, O[1]), (0.0, N.Y_STR, O[1] - N.LSTR)], thick=1.2, color='갈색')

STEPS = [
    dict(text='11×15 틀(하늘색)을 짧은 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변 구멍은 아래부터 1~15번이에요. '
              '홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=4.0) for n in N.FEET_N]),
    dict(text='15칸 빔(검정) 두 개를 앞뒤로 눕혀, 앞에서 아홉째 구멍을 아래로 나온 두 핀에 끼워 다리로 써요. 다리가 앞쪽으로 길게 나와 틀이 넘어지지 않아요.',
         add=[L.beam('beam15', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 윗변 1·3·9·11번 구멍(앞뒤로 뚫린 구멍)에 3칸 핀(파랑)을 뒤에서 꽂아 두 칸이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '윗변', n, '-y', key='pin3', depth=8.0) for n in N.PIN_TOP], view=dict(az=20, el=30)),
    dict(text='뺨 판의 받침 기둥이 틀 쪽(뒤)을 보게 대고 네 3칸 핀에 끼워요. 두 볼 사이 뾰족한 곳이 끈을 매다는 점이에요.',
         add=[printed('plate')]),
    dict(text=f'끈(갈색) 한쪽 끝을 뺨 판 꼭대기 가운데 작은 구멍에 넣어 매단 점으로 빼고, 꼭대기 쪽에 매듭을 지어요. 매단 점에서 {N.LSTR:.0f} mm 되는 곳에 '
              '50 g 추를 매달아요(그림은 끈만). 추를 옆으로 당겼다 놓으면 끈이 사이클로이드 볼에 감겼다 풀리며, 크게 흔들든 작게 흔들든 한 번 오가는 시간이 같아요.',
         add=[STRING], view=dict(az=0, el=8)),
]

AFTER = [N.GUIDE['steps'][-1]]
