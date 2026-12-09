# -*- coding: utf-8 -*-
"""209 타원 구름 접촉 — 그림으로 보는 조립 단계. 치수·자리는 items/n209.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 왼쪽 축 = (0, 0, 0). 세운 11×15 틀 y 0~8, 가로 15칸 빔 y −8~0,
바퀴 층 y −15.8~−8, 걸쇠·안내 핀 층 y −23.6~−15.8. 그림 자세 = 판화 자세(매끈한 면끼리 맞닿음)."""
import ldraw as L
from ldraw import printed, mesh_of

import n209 as N

NO = 209
VIEW = dict(az=28, el=22)
F = N.FRAME
BX = N.BEAM_X
CD = N.C_D
LS, RS = N.LSTACK, N.RSTACK
CX, CZ = N.crank_xz()

PRINTS = {
    'driver': dict(dat='mm507-209-ellipse-driver.dat', title='MM507 209 Ellipse Driver (printed)', stl='209-ellipse-driver.stl',
                   label='몰이 타원 바퀴(왼쪽, 안내 핀)', icon='lego/print-209-ellipse-driver.svg', make=lambda: mesh_of(N.driver_at())),
    'follower': dict(dat='mm507-209-ellipse-follower.dat', title='MM507 209 Ellipse Follower (printed)', stl='209-ellipse-follower.stl',
                     label='따름 타원 바퀴(오른쪽)', icon='lego/print-209-ellipse-follower.svg', make=lambda: mesh_of(N.follower_at())),
    'fork': dict(dat='mm507-209-fork.dat', title='MM507 209 Fork Catch (printed)', stl='209-fork.stl',
                 label='갈래 걸쇠', icon='lego/print-209-fork.svg', make=lambda: mesh_of(N.fork_at())),
}
MESH = [('driver', 'follower')]      # 두 타원 바퀴의 피치선이 맞닿음(2D 검사로 따로 봄)


def _mid(st, k):
    return (st[k][1] + st[k][2]) / 2


STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 가로로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~15번, 왼변·오른변 구멍은 아래부터 1~11번이에요. '
              '아랫변 2번·14번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z') for n in N.FOOT_N]),
    dict(text='9칸 빔(검정) 두 개를 앞뒤로 눕혀, 앞에서 일곱째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam9', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 왼변 7번과 오른변 7번 구멍(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '왼변', 7, '-y'), L.pin_at(F, '오른변', 7, '-y')]),
    dict(text='15칸 빔(검정)의 1번 구멍(왼쪽 끝)과 15번 구멍(오른쪽 끝)을 두 핀에 끼워 틀 앞에 가로로 달아요. 빔 구멍은 왼쪽부터 1~15번이에요.',
         add=[L.beam('beam15', (BX[0], -4, 0), (BX[14], -4, 0), hole='y')]),
    dict(text='15칸 빔의 3번 구멍과 9번 구멍에 4칸 축(검정)을 하나씩 뒤에서 꽂아요. 두 축 사이가 48 mm(6칸)예요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle4', (0, N.AXL[0], 0), (0, N.AXL[1], 0)), L.span('axle4', (CD, N.AXL[0], 0), (CD, N.AXL[1], 0))],
         view=dict(az=208, el=22)),
    dict(text='왼쪽 축에 몰이 바퀴를 안내 핀이 앞을 보게 끼워요. 먼 끝(안내 핀 쪽)이 오른쪽 위를 보게 해요.',
         add=[printed('driver')]),
    dict(text='오른쪽 축에 따름 바퀴를 뽑을 때 위였던 면이 앞을 보게 끼우고, 축에 가까운 끝이 왼쪽 아래를 보게 돌려 두 바퀴의 매끈한 면끼리 닿게 맞대요(판화 자세).',
         add=[printed('follower')]),
    dict(text='따름 바퀴 앞에 갈래 걸쇠를 위였던 면이 앞을 보게 끼우고, 작은 맞춤 점 구멍이 바퀴의 점 구멍과 겹치게 해요. 걸쇠의 홈은 바퀴의 뾰족한 끝 쪽을 향해요.',
         add=[printed('fork')]),
    dict(text='오른쪽 축 끝에 부시(연회색)를, 왼쪽 축 끝에 부시를 끼워요.',
         add=[L.along('bush', (CD, _mid(RS, 3), 0), '+y'), L.along('bush', (0, _mid(LS, 2), 0), '+y')]),
    dict(text='왼쪽 축 끝에 2칸 빔(하늘색)의 십자 구멍을 끼우고, 둥근 구멍에 3칸 핀(파랑)을 꽂아 손잡이로 써요. '
              '손잡이를 시계 방향으로 천천히 돌리면 매끈한 면이 밀다가, 안내 핀이 걸쇠 홈에 들어가며 이가 물리기 시작해요.',
         add=[L.beam('beam2', (0, _mid(LS, 3), 0), (CX, _mid(LS, 3), CZ), hole='y'),
              L.span('pin3', (CX, LS[3][2], CZ), (CX, LS[3][2] - 24, CZ))]),
]

AFTER = [N.GUIDE['steps'][-1]]
