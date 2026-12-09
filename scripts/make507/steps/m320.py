# -*- coding: utf-8 -*-
"""320 끝없는 사슬 보조 동력 — 그림으로 보는 조립 단계. 치수·자리는 items/n320.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 앞 받침 틀 [y −8, 0], 뒤 받침 틀 [y 48, 56], 아래 틀 구멍 z 0~112, 위 틀 z 120~232.
앞뒤로 뚫린 홀수 번 구멍만 쓴다: p 축 = 위 틀 윗변 3번, P 축 = 윗변 7번, 걸쇠 받침 = 앞 위 틀 윗변 1번,
5칸 빔 핀 = 아래 틀 왼변·오른변 13번·15번, 위 틀 1번, 아래 11칸 축 = 아래 틀 아랫변 1번·11번.
그림 자세: 다 감았을 때(N.show_u — W 맨 위, w 맨 아래)."""
import ldraw as L
from ldraw import printed, mesh_of

import n320 as N

NO = 320
VIEW = dict(az=30, el=20)
FL, FU, BL, BU = N.FRAMES
STUD, GAP = N.STUD, N.GAP
U = N.show_u()
(XW, ZW), (XS, ZS) = N.blocks(U)
PX, PZ = N.Pp
QX, QZ = N.PP
TOPV = dict(zoom=1.9, dx=0.0, dy=0.36)

PRINTS = {
    'ratchet': dict(dat='mm507-320-ratchet.dat', title='MM507 320 Ratchet Wheel (printed)', stl='320-ratchet.stl',
                    label='래칫 바퀴(이 6개, 십자 구멍)', icon='lego/print-320-ratchet.svg', make=lambda: mesh_of(N.ratchet_at())),
    'pul_p': dict(dat='mm507-320-901-pulley-big-p.dat', title='MM507 320 901 Big Pulley p (printed)', stl='901-pulley-big.stl',
                  label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at('big', N.Pp, N.Y_p))),
    'pul_P': dict(dat='mm507-320-901-pulley-big-pp.dat', title='MM507 320 901 Big Pulley P (printed)', stl='901-pulley-big.stl',
                  label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at('big', N.PP, N.Y_P))),
    'pul_W': dict(dat='mm507-320-901-pulley-big-w.dat', title='MM507 320 901 Big Pulley W (printed)', stl='901-pulley-big.stl',
                  label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at('big', (XW, ZW), N.Y_p))),
    'pul_s': dict(dat='mm507-320-901-pulley-small.dat', title='MM507 320 901 Small Pulley w (printed)', stl='901-pulley-small.stl',
                  label='901 작은 도르래', icon='lego/print-901-pulley-small.svg', make=lambda: mesh_of(N.pulley_at('small', (XS, ZS), N.Y_P))),
}
MESH = [('pin', 'ratchet')]          # 걸쇠 끝 핀이 래칫 홈에 얹혀 쉼(닿음)


def _on(key, x, z, y0, y1):
    return L.along(key, (x, (y0 + y1) / 2, z), '+y')


def _ax(key, x, z, y0, y1):
    return L.span(key, (x, y0, z), (x, y1, z))


def _links(y, out):
    F0, F1 = (FL, FU) if y < 0 else (BL, BU)
    pins = [L.pin_at(F0, s, n, out) for s in ('왼변', '오른변') for n in (13, 15)] + [L.pin_at(F1, s, 1, out) for s in ('왼변', '오른변')]
    return pins + [L.beam('beam5', (x, y, 96.0), (x, y, 128.0), hole='y') for x in (0.0, 80.0)]


H1, H3 = N.pawl_holes()

STEPS = [
    dict(text='11×15 틀(하늘색) 두 개를 긴 변이 세로가 되게 세워 위아래로 맞대요(앞 받침). 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. '
              '홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요.',
         add=[L.frame(FL), L.frame(FU)]),
    dict(text='아래 틀 왼변·오른변 13번·15번과 위 틀 왼변·오른변 1번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 하고, '
              '5칸 빔(자홍) 두 개를 세로로 대어 두 틀을 이어요(빔 한 개에 핀 3개).',
         add=_links(N.LINK_Y[0], '-y')),
    dict(text='같은 받침을 하나 더 만들어 48 mm(6칸) 뒤에 마주 세워요. 5칸 빔은 뒤 받침의 뒷면에 달아요.',
         add=[L.frame(BL), L.frame(BU)] + _links(N.LINK_Y[1], '+y')),
    dict(text='두 받침의 아래 틀 아랫변 1번·11번에 11칸 축(노랑)을 앞에서 꽂아 잇고, 앞뒤 바깥에 부시(연회색)를 끼워 빠지지 않게 해요.',
         add=[_ax('axle11', x, 0.0, *N.AX11_Y) for x in (0.0, 80.0)] + [_on('bush', x, 0.0, y, y + 8) for x in (0.0, 80.0) for y in (-16.0, GAP + 8)]),
    dict(text='래칫 바퀴(출력)를 9칸 축(연회색) 앞 끝에 끼우고, 축을 앞 위 틀 윗변 3번에 꽂아 래칫이 앞 틀 앞면에 닿게 해요. 축 끝은 뒤 틀 윗변 3번까지 가요.',
         add=[printed('ratchet'), _ax('axle9', PX, PZ, *N.AXp_Y)], view=TOPV),
    dict(text='두 틀 사이에서 p 축에 부시 2 → 반 부시(노랑) → 901 큰 도르래 p → 부시 2 → 반 부시 차례로 끼워요(축을 조금 빼고 끼운 뒤 다시 밀어 넣어요).',
         add=[_on('bush' if b - a > 5 else 'half_bush', PX, PZ, a, b) for a, b in N.SP_p] + [printed('pul_p')], view=TOPV),
    dict(text='P 축: 2칸 빔(하늘색)의 십자 구멍을 9칸 축 앞 끝에 끼우고, 축을 앞 위 틀 윗변 7번에 꽂아요. 2칸 빔은 아래로 늘어뜨리고 둥근 구멍에 3칸 핀(파랑)을 꽂아 두 칸이 앞으로 나오게 해요(P 표시 — 손가락으로 잡는 곳).',
         add=[L.beam('beam2', (QX, N.ARM_Y, QZ), (QX, N.ARM_Y, QZ - STUD), hole='y'), _ax('axle9', QX, QZ, *N.AXP_Y),
              L.span('pin3', (QX, -32.0, QZ - STUD), (QX, -8.0, QZ - STUD))], view=TOPV),
    dict(text='두 틀 사이에서 P 축에 부시 → 반 부시 → 901 큰 도르래 P → 부시 3 → 반 부시 차례로 끼워요. P 는 p 보다 한 칸 앞 층이에요.',
         add=[_on('bush' if b - a > 5 else 'half_bush', QX, QZ, a, b) for a, b in N.SP_P] + [printed('pul_P')], view=TOPV),
    dict(text='걸쇠: 앞 위 틀 윗변 1번에 3칸 핀(마찰 없음, 황갈색)을 뒤에서 꽂아 앞으로 나오게 하고, 3칸 빔(노랑) 1번 구멍을 그 끝에 헐겁게 끼워요(래칫보다 한 칸 앞). '
              '3번 구멍에 핀(검정)을 앞에서 꽂아 뒤로 나온 끝이 래칫 홈에 얹히게 해요. 걸쇠는 제 무게로 내려앉아요.',
         add=[L.span('pin3_free', (N.Q[0], 0.0, N.Q[1]), (N.Q[0], -24.0, N.Q[1])), L.beam('beam3_yellow', H1, H3, hole='y'),
              L.span('pin', (H3[0], -24.0, H3[2]), (H3[0], -8.0, H3[2]))], view=dict(zoom=2.6, dx=-0.2, dy=0.4)),
    dict(text='W(큰 추 쪽): 5칸 빔(자홍) 두 개 사이 1번 구멍에 901 큰 도르래를 3칸 축(노랑)으로 끼우고, 4번 구멍에 4칸 축(검정)을 꿰어 앞 끝·뒤 끝이 조금씩 나오게 해요(3번은 도르래 테에 걸려요).',
         add=[printed('pul_W'), _ax('axle3', XW, ZW, N.Z_B - 12, N.Z_B + 12), _ax('axle4', XW, ZW - N.HANG_W, N.Z_B - 16, N.Z_B + 16)] +
             [L.beam('beam5', (XW, y, ZW), (XW, y, ZW - 4 * STUD), hole='y') for y in N.W_BEAMS], view=dict(zoom=1.8, dx=0.05, dy=0.1)),
    dict(text='w(작은 추 쪽): 3칸 빔(노랑) 두 개 사이 1번 구멍에 901 작은 도르래를 3칸 축으로, 3번 구멍에 3칸 축(추 거는 축)을 끼워요.',
         add=[printed('pul_s'), _ax('axle3', XS, ZS, N.Z_F - 12, N.Z_F + 12), _ax('axle3', XS, ZS - N.HANG, N.Z_F - 12, N.Z_F + 12)] +
             [L.beam('beam3_yellow', (XS, y, ZS), (XS, y, ZS - 2 * STUD), hole='y') for y in N.w_BEAMS], view=dict(zoom=1.3, dy=0.05)),
]
STEPS[-1]['add'].append(L.string(N.rope3d(U), thick=1.0, color='갈색', closed=True))
STEPS[-1]['text'] += (' 끈 1 m 를 고리로 묶어 p 꼭대기 → p 왼쪽(b) → w 밑 → (a) P 왼쪽에서 꼭대기 넘어 → P 오른쪽(d) → W 밑 → (c) p 오른쪽으로 걸어요(그림의 갈색 줄). '
                      'W 의 4칸 축 앞 끝·뒤 끝에 50 g 추를 하나씩, w 의 추 거는 축에 50 g 추 하나를 걸어요(추는 그리지 않음). '
                      'P 표시를 손가락으로 잡고 조금씩 놓아 주면 W 가 내려오고, 그대로 b 를 당기면 W 가 올라가요.')

AFTER = [N.GUIDE['steps'][-1]]
