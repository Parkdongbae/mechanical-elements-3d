# 263 편심 원뿔(옆면) — 262 와 같은 장치를 옆에서 본다. 부품·조립·치수는 262 와 같고(같은 STL), 그림은 옆모습과 지레 높이 그래프.
# 나사 막대(공용 904) 앞에 중심에서 비켜 붙은 원뿔이 함께 돌며 앞으로 나아간다.
# 원뿔에 얹힌 지레는 한 바퀴에 한 번 오르내리고, 원뿔이 나아가며 닿는 곳이 가늘어져 내려가는 거리가 올라가는 거리보다 길다.
# 설계표: docs/mm507-sheets/263.md · 262.md. 번호 파일끼리 불러 쓰지 않는 규칙이라 n262.py 의 치수·계산을 그대로 옮겨 적었다(바꿀 때는 둘 다).
# 틀 구멍(Studio 부품 자료 39790, holes.py): 11×15 틀은 네 변 홀수 번만 틀 면을 앞뒤로 꿰뚫고, 짝수 번은 옆 구멍(틀 면을 따라 뚫림)이다.
#   그래서 전에 쓰던 왼변 8번에는 지레 축을 앞뒤로 꽂을 수 없다. → 지레 축을 왼변 9번(한 칸 위)으로 옮겼다(7번은 너트 받침 빔의 핀 자리).
#   지레가 조금 더 기울어(−25° ~ −7°) 원뿔 위에 얹히고, 오르내림(내림 > 오름)은 그대로다.
# 서 있기: 세운 11×15 틀이 두께 8 mm 모서리로만 서면 넘어지므로 아랫변 2번·10번 옆 구멍(위아래로 뚫림)에 핀을 아래로 꽂아
#   9칸 빔 두 개를 앞뒤로 눕혀 발로 단다(119 와 같은 방법).
# 너트 받침 11칸 빔은 레고라 8 mm 두께 → 앞 너트를 빔 앞면(z 8)에 대고 원뿔 처음 자리를 0.1 mm 앞으로(16.4).
# 조립 좌표(단계 그림·구멍·겹침 검사): x 오른쪽, y = −z(앞 = −y), z = 위(앞에서 본 그림의 y) → world().
import math
from functools import lru_cache

import common as CM
import holes as H
import manifold3d as mf
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 263
NAME = "편심 원뿔(옆면)"

# ── 치수(mm). 좌표: 앞에서 본 그림 x 오른쪽·y 위, z 는 틀 앞면에서 앞으로 ──
E = 4.0                 # 원뿔 축이 나사 축에서 비킨 거리
RB, RS, L = 22.0, 10.0, 30.0   # 원뿔 큰 끝·작은 끝 반지름, 길이
TAN = (RB - RS) / L     # 0.4 — 한 바퀴(4 mm)에 닿는 곳 반지름이 1.6 mm 바뀜
PITCH = CM.SC_P         # 904 나사 피치 4
TURNS = 5
TRAVEL = PITCH * TURNS  # 20
FT = H.THICK            # 레고 틀·빔 두께 8
NUT1_Z = (FT, FT + T)   # 앞 너트(빔 앞), 뒤 너트는 (−T, 0)(틀 안쪽 빈칸)
C0 = 16.4               # 처음 자리에서 원뿔 작은 끝(= 나사 막대 앞 끝)의 z
LEVER_Z = (32.0, 32.0 + T)     # 지레(11칸 빔) 두께 자리: 부시 4개 앞
ZC = LEVER_Z[1]         # 지레 앞면 — 원뿔이 앞으로 굵어지므로 여기서 닿는다
PIV = (-40.0, 32.0)     # 지레 축: 틀 왼변 9번 구멍
LEVER_LEN = 80.0        # 11칸 빔 1번~11번
FRAME0 = (-40.0, -32.0)  # 11×15 틀 왼쪽 아래 구멍
TABLE = FRAME0[1] - 4.0 - FT   # 책상(발 빔 아랫면) −44
FOOT_N = (2, 10)                # 발 핀 = 아랫변 2번·10번(위아래로 뚫린 옆 구멍)
FOOT_Z = (-FT / 2 - STUD, -FT / 2 + 7 * STUD)      # 발 9칸 빔 구멍 z(앞으로 +) −12 ~ 52, 2번 구멍에 핀(앞으로 길게)
LEVER_AX = (-FT, -FT + 8 * STUD)                     # 지레 축(8칸) z −8 ~ 56
AX12_LEN = 12 * STUD


def world(p):
    """앞에서 본 좌표 (x, y 위, z 앞으로) → 조립 좌표 (x, y = −z, z = y)"""
    return (p[0], -p[2], p[1])


FRAME = H.Frame("frame11x15", at=world((*FRAME0, -FT / 2)), i="+x", j="+z")   # 세운 11×15 틀(구멍 축 y)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)


def cone_plan_big():
    return Point(E, 0).buffer(RB, 180).difference(P.cross_hole())


def _cone_make():
    c = mf.Manifold.cylinder(L, RB, RS, 160).translate((E, 0.0, 0.0))
    return c - CM.prism(P.cross_hole(), -1.0, L + 1.0)


PARTS = [dict(file="262-eccentric-cone.stl", label="편심 원뿔(십자 구멍이 4 mm 비킴)", count=1, make=_cone_make, probe=None)]

GUIDE = dict(
    principle="원뿔의 십자 구멍이 원뿔 가운데에서 4 mm 비켜 있어서, 돌 때 원뿔 꼭대기가 한 바퀴에 한 번 오르내려요. 그 위에 얹힌 지레도 따라 오르내려요. "
              "원뿔은 나사 막대와 한 축에 있어서 한 바퀴에 4 mm 씩 앞으로 나아가고, 지레가 닿는 곳이 점점 가늘어져요. 그래서 내려가는 거리가 올라가는 거리보다 조금 길어요.",
    lego=[("frame11x15", 1, "세움"), ("beam11", 3, "너트 받침 2, 지레 1"), ("beam9", 2, "발"), ("pin", 6, "빔 4, 발 2"), ("pin3", 2, "너트 둘을 꿰어 고정"),
          ("axle12", 1, "나사·원뿔 축"), ("axle8", 1, "지레 축"), ("bush", 5, "지레 띄우개 4, 막이 1"), ("gear12", 1, "손잡이")],
    buy=[("고리 추 50 g", "1개(지레 끝에 걸면 더 잘 눌러요, 없어도 됨)"), ("끈", "15 cm")],
    steps=[
        "11×15 틀(하늘색)을 세워요(짧은 변이 아래). 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 9칸 빔(검정) 두 개를 앞뒤로 눕혀 끼워 발로 써요. "
        "왼변 구멍을 아래부터 1~15번이라고 해요(홀수 번만 앞뒤로 꿰뚫는 구멍). 11칸 빔(자홍) 두 개를 틀 앞에 가로로 대고, 1번·11번 구멍을 왼변·오른변 3번과 7번 구멍에 핀(검정)으로 꽂아요.",
        "너트 하나는 두 빔 앞에, 하나는 빔 뒤(틀 안쪽 빈칸)에 같은 쪽이 앞을 보게 대요. 3칸 핀(파랑)으로 앞 너트 귀 → 빔 6번 구멍 → 뒤 너트 귀를 위·아래 두 곳 꿰어요.",
        "12칸 축(빨강)에 나사 막대를 끼우고, 뒤에서 앞으로 두 너트에 돌려 넣어요. 막대 앞 끝이 앞 너트에서 1 mm 쯤 나오면 멈추고, 앞에 원뿔을 작은 끝이 막대에 닿게 끼운 뒤 12이 기어(검정) 손잡이를 끼워요.",
        "8칸 축(검정)을 왼변 9번 구멍에 뒤에서 꽂고, 앞에 부시(연회색) 4개 → 11칸 빔(지레)의 1번 구멍 → 부시 1개를 끼워요. 지레를 원뿔 위에 얹어요(지레 끝에 끈으로 추를 걸어도 돼요).",
        "틀을 한 손으로 잡고 손잡이를 한쪽으로 다섯 바퀴 돌리며 지레 끝을 봐요. 다 되면 거꾸로 다섯 바퀴 돌려 처음 자리로 돌려놓아요.",
    ],
    ask=["한 바퀴 돌릴 때 지레 끝은 몇 번 오르내릴까요? 내려가는 거리와 올라가는 거리는 같을까요?",
         "손잡이를 거꾸로 돌리면 올라가는 거리와 내려가는 거리 가운데 어느 쪽이 길어질까요? 까닭은 무엇일까요?"],
    note="262 와 같은 장치·같은 부품이에요(원뿔 STL 도 262 것). 큰 끝면을 프린터 바닥에 대고 세워서 뽑아요. 옆면 기울기가 22° 라 지지대가 필요 없어요. 나사 막대 1개·너트 2개는 공용 부품 904 를 뽑아요.",
    common=["904"],
    simplify=["책의 롤러 C 대신 11칸 빔(지레)의 아랫면이 원뿔에 얹혀 미끄러져요. 롤러가 도는 모습은 보이지 않지만, 오르내리는 거리는 같아요.",
              "책의 세로 밀대와 누름 추 대신, 한쪽 끝을 축에 단 지레가 제 무게(필요하면 50 g 추)로 원뿔을 눌러요.",
              "판화의 큰 비킴 대신 원뿔 큰 끝 반지름의 약 0.2 만큼(4 mm) 비키게 했어요(설계표처럼). 오르내림 차이가 잘 보이게 원뿔을 설계표보다 더 뾰족하게(기울기 0.15 → 0.4) 했어요.",
              "한쪽으로만 계속 돌리면 원뿔이 지레 밖으로 나가므로, 다섯 바퀴 나아갔다 다섯 바퀴 되돌아와요(설계표와 같음). 왼쪽 미끄럼 축받이 대신 너트 두 개로 막대를 단단히 잡아요."],
)


# ── 계산 ─────────────────────────────────────────────
def section(phi_deg, c0):
    """지레 앞면 높이(z = ZC)에서 자른 원뿔 단면 원(나사 축이 원점). phi 0 이면 원뿔 축이 바로 위"""
    u = c0 + L - ZC
    r = RB - TAN * u
    a = math.radians(phi_deg + 90.0)
    return Point(E * math.cos(a), E * math.sin(a)).buffer(r, 128), u, r


def lever_at(phi_deg, c0):
    g, u, r = section(phi_deg, c0)
    return follower_angle(g, PIV[0], PIV[1], length=LEVER_LEN, start=-40, stop=30)


@lru_cache(None)
def simulate(step=3.0):
    """[(φ, 원뿔 작은 끝 z, 지레 각, 지레 끝 높이)] — 나아가는 다섯 바퀴"""
    out = []
    n = int(360 * TURNS / step)
    for i in range(n + 1):
        phi = i * step
        c0 = C0 + PITCH * phi / 360.0
        g = lever_at(phi, c0)
        out.append((phi, c0, g, PIV[1] + LEVER_LEN * math.sin(math.radians(g))))
    return out


def swings(rows):
    """지레 끝 높이의 꼭대기·바닥을 차례로 찾아 (오른 거리들, 내린 거리들)"""
    ys = [r[3] for r in rows]
    ext = [0]
    for i in range(1, len(ys) - 1):
        if (ys[i] - ys[i - 1]) * (ys[i + 1] - ys[i]) < 0:
            ext.append(i)
    ext.append(len(ys) - 1)
    ups, downs = [], []
    for a, b in zip(ext, ext[1:]):
        d = ys[b] - ys[a]
        if a != 0 and b != len(ys) - 1:
            (ups if d > 0 else downs).append(abs(d))
    return ups, downs


# ═════════════ 조립 자리(조립 좌표) — 단계 그림·구멍·겹침 검사 ═════════════
RW = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]     # world() 의 돌림 행렬(거울 아님)


def to_world(m):
    return m.transform(CM.mat(RW))


def cone_at(phi=0.0, c0=C0, cone=None):
    """원뿔(큰 끝이 앞): 제 z 0(큰 끝) → 앞에서 본 z = c0 + L, 제 +x(비킨 쪽) → 각 phi + 90°"""
    m = cone if cone is not None else _cone_make()
    a = math.radians(phi + 90.0)
    c, s_ = math.cos(a), math.sin(a)
    M = [[c, s_, 0], [s_, -c, 0], [0, 0, -1]]          # Rz(a) · diag(1, −1, −1)
    return to_world(m.transform(CM.mat(M, (0.0, 0.0, c0 + L))))


def lever_solid(g):
    """지레(11칸 빔): 축 PIV 에서 각 g, 두께 LEVER_Z"""
    a = math.radians(g)
    tip = (PIV[0] + LEVER_LEN * math.cos(a), PIV[1] + LEVER_LEN * math.sin(a))
    body = mf.Manifold.batch_hull([S.cylinder((*PIV, LEVER_Z[0]), (*PIV, LEVER_Z[1]), 3.6), S.cylinder((*tip, LEVER_Z[0]), (*tip, LEVER_Z[1]), 3.6)])
    holes = [S.cylinder((PIV[0] + STUD * k * math.cos(a), PIV[1] + STUD * k * math.sin(a), LEVER_Z[0] - 1),
                        (PIV[0] + STUD * k * math.cos(a), PIV[1] + STUD * k * math.sin(a), LEVER_Z[1] + 1), 2.45) for k in range(11)]
    return to_world(body - mf.Manifold.batch_boolean(holes, mf.OpType.Add))


def nut_at(z0):
    """904 너트(귀가 위아래) — 나사 구멍은 산 지름 + 틈까지(나사산 틈은 따로 잼)"""
    n = CM.prism(rot(CM.nut_plan_outer(), 90), z0, z0 + T) - CM.prism(Point(0, 0).buffer(CM.SC_R + CM.SC_CLEAR, 64), z0 - 1, z0 + T + 1)
    return to_world(n)


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    out = [(f"빔 핀 {e} {n}번", (e, n), "y") for e in ("왼변", "오른변") for n in (3, 7)]
    out.append(("지레 축", ("왼변", 9), "y"))
    out += [(f"발 핀 아랫변 {n}번", ("아랫변", n), "z") for n in FOOT_N]
    return out


def _beam_z(x0, y0, x1, y1, z0, z1):
    """앞에서 본 면에 놓인 곧은 빔(구멍 축 = 앞뒤)"""
    n = int(round(math.hypot(x1 - x0, y1 - y0) / STUD)) + 1
    body = mf.Manifold.batch_hull([S.cylinder((x0, y0, z0), (x0, y0, z1), 3.6), S.cylinder((x1, y1, z0), (x1, y1, z1), 3.6)])
    holes = [S.cylinder((x0 + (x1 - x0) * k / (n - 1), y0 + (y1 - y0) * k / (n - 1), z0 - 1),
                        (x0 + (x1 - x0) * k / (n - 1), y0 + (y1 - y0) * k / (n - 1), z1 + 1), 2.45) for k in range(n)]
    return body - mf.Manifold.batch_boolean(holes, mf.OpType.Add)


def solids(phi=0.0, c0=C0):
    """[(이름, 입체)] 조립 좌표"""
    out = [("11×15 틀", S.frame(FRAME))]
    for x in FOOT_X:
        fb = S.box((x - 3.6, FRAME0[1] - 4.0 - FT, FOOT_Z[0] - 3.6), (x + 3.6, FRAME0[1] - 4.0, FOOT_Z[1] + 3.6))
        fb = fb - mf.Manifold.batch_boolean([S.cylinder((x, TABLE - 1, z), (x, FRAME0[1] - 3.0, z), 2.45)
                                             for z in np.arange(FOOT_Z[0], FOOT_Z[1] + 0.1, STUD)], mf.OpType.Add)
        out.append((f"발 9칸 빔 x{x:.0f}", to_world(fb)))
        out.append((f"발 핀 x{x:.0f}", to_world(S.cylinder((x, TABLE, -FT / 2), (x, TABLE + 2 * STUD, -FT / 2), 2.4))))
    for y in (-16.0, 16.0):
        out.append((f"너트 받침 빔 y{y:.0f}", to_world(_beam_z(-40, y, 40, y, 0.0, FT))))
        out += [(f"빔 핀 x{x:.0f} y{y:.0f}", to_world(S.cylinder((x, y, -FT), (x, y, FT), 2.4))) for x in (-40.0, 40.0)]
        out.append((f"3칸 핀 y{y:.0f}", to_world(S.cylinder((0, y, -FT), (0, y, 2 * FT), 2.4))))
    out += [("뒤 너트", nut_at(-T)), ("앞 너트", nut_at(NUT1_Z[0]))]
    s = c0 - CM.SC_LEN
    out += [("12칸 축", to_world(S.cylinder((0, 0, s), (0, 0, s + AX12_LEN), 2.4))),
            ("904 나사 막대", to_world(S.tube((0, 0, s), (0, 0, c0), CM.SC_R - CM.SC_H))),
            ("편심 원뿔", cone_at(phi, c0)),
            ("12이 기어", to_world(S.tube((0, 0, c0 + L), (0, 0, c0 + L + T), 6.8)))]
    out.append(("8칸 축(지레)", to_world(S.cylinder((*PIV, LEVER_AX[0]), (*PIV, LEVER_AX[1]), 2.4))))
    out += [(f"지레 부시 z{z:.0f}", to_world(S.tube((*PIV, z + 0.1), (*PIV, z + STUD - 0.1), 3.6))) for z in (0, 8, 16, 24, LEVER_Z[1] + 0.2)]
    out.append(("지레", lever_solid(lever_at(phi, c0))))
    return out


ALLOWED = {("지레", "편심 원뿔"), ("12칸 축", "편심 원뿔")}   # 지레가 원뿔에 얹힘(2D 닿음 계산) / 축 ↔ 원뿔 십자 구멍(축을 원기둥으로 봄)


def overlaps():
    bad, worst, n = [], 0.0, 0
    for phi, c0 in ((0.0, C0), (180.0, C0 + PITCH / 2), (360.0 * TURNS, C0 + TRAVEL)):
        sol = solids(phi, c0)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, b = sol[i][0], sol[j][0]
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v, hit = S.overlap(sol[i][1], sol[j][1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b} {v:.2f}(φ{phi:.0f})")
    return bad, worst, n


def check():
    rows = simulate()
    ups, downs = swings(rows)
    us = [section(r[0], r[1])[1] for r in rows]
    strip = LineString([(0, 0), (LEVER_LEN, 0)]).buffer(3.6, 32)
    rod_gap = min(mv(rot(strip, r[2]), *PIV).distance(Point(0, 0).buffer(CM.SC_R, 64)) for r in rows[::5])
    s_start, s_end = C0 - CM.SC_LEN, C0 + TRAVEL - CM.SC_LEN
    nut_ok = s_end <= -T and C0 >= NUT1_Z[1]
    nut_len = min(-T - s_start, -T - s_end), min(C0 - NUT1_Z[1], C0 + TRAVEL - NUT1_Z[1])
    wall = RS - E - P.AX_LEN / 2
    over = math.degrees(math.atan(TAN))
    table = TABLE
    piv_gap = abs(PIV[0]) - (E + RB) - 3.6
    ang = [r[2] for r in rows]
    bad_ov, worst, nov = overlaps()
    ax12 = (C0 + L + T) - (C0 - CM.SC_LEN)
    return [
        FRAME.check_row(inserts(), "빔·지레 축 핀은 앞뒤로 꿰뚫는 홀수 번 구멍, 발 핀은 위아래로 뚫린 옆 구멍에"),
        ("레고·출력 부품끼리 겹치지 않음(처음·반 바퀴·다섯 바퀴 뒤)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼, 지레 ↔ 원뿔은 닿음 계산)"),
        ("서 있기: 발 9칸 빔 둘이 틀 앞뒤로 받침", FOOT_Z[0] - 3.6 <= -FT - 4 and FOOT_Z[1] + 3.6 >= LEVER_Z[1] + STUD and FOOT_X[1] - FOOT_X[0] >= 6 * STUD,
         f"발 z(앞으로) {FOOT_Z[0] - 3.6:.1f} ~ {FOOT_Z[1] + 3.6:.1f}(틀 뒷면 {-FT:.0f}, 지레 앞면 {LEVER_Z[1]:.1f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm, 책상 {TABLE:.0f}"),
        ("12칸 축: 나사 막대 + 원뿔 + 12이 기어", ax12 <= AX12_LEN, f"{ax12:.1f} ≤ {AX12_LEN:.0f} mm"),
        ("8칸 축(지레): 틀 + 부시 4 + 지레 + 부시", abs((LEVER_AX[1] - LEVER_AX[0]) - 8 * STUD) < 1e-9 and LEVER_AX[1] >= LEVER_Z[1] + 0.2 + STUD - 0.01,
         f"z {LEVER_AX[0]:.0f} ~ {LEVER_AX[1]:.0f}"),
        ("한 바퀴에 한 번 오르내림(다섯 바퀴)", len(ups) >= 4 and len(downs) >= 4, f"오름 {len(ups)}번, 내림 {len(downs)}번(처음·끝 반쪽 빼고)"),
        ("내려가는 거리가 올라가는 거리보다 김(나아갈 때)", min(downs) > max(ups),
         f"지레 끝 내림 {min(downs):.1f}~{max(downs):.1f} mm, 오름 {min(ups):.1f}~{max(ups):.1f} mm"),
        ("바퀴마다 닿는 곳 반지름이 줄어드는 양 = 피치 × 기울기", abs(PITCH * TAN - 1.6) < 1e-9, f"{PITCH:.0f} × {TAN:.2f} = {PITCH * TAN:.1f} mm"),
        ("지레가 늘 원뿔 위에 닿음(닿는 곳이 원뿔 안)", 0 < min(us) and max(us) < L, f"큰 끝에서 {min(us):.1f}~{max(us):.1f} mm (원뿔 길이 {L:.0f})"),
        ("지레 ↔ 나사 막대 틈", rod_gap >= 1.0, f"가장 가까울 때 {rod_gap:.1f} mm"),
        ("나사 막대가 두 너트에 늘 물림(다섯 바퀴 내내)", nut_ok, f"뒤 너트 뒤로 {nut_len[0]:.1f} mm, 앞 너트 앞으로 {nut_len[1]:.1f} mm 이상 나옴"),
        ("원뿔 작은 끝 ↔ 앞 너트 틈(처음 자리)", C0 - NUT1_Z[1] >= 0.5, f"{C0 - NUT1_Z[1]:.1f} mm"),
        ("살 두께: 작은 끝에서 십자 구멍 둘레", wall >= 2.0, f"{wall:.2f} mm"),
        ("세워 뽑을 때 옆면 기울기(45° 이내)", over <= 45, f"{over:.1f}°"),
        ("원뿔 ↔ 책상(틀 아래)", -(E + RB) - table >= 3.0, f"{-(E + RB) - table:.1f} mm"),
        ("원뿔 ↔ 지레 축 부시", piv_gap >= 2.0, f"{piv_gap:.1f} mm"),
        ("지레 각 범위", max(ang) - min(ang) > 5, f"{min(ang):.1f}° ~ {max(ang):.1f}°"),
    ]


# ── 그림 ─────────────────────────────────────────────
def front_scene(f, phi, c0, title, ghost=None):
    """앞(원뿔 큰 끝 쪽)에서 본 조립"""
    fr, bot, left, right, top = frame(11, 15, *FRAME0)
    f.lego(fr, "frame11x15", 0.9)
    for x in FOOT_X:            # 발(앞에서 본 9칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, TABLE, x + 3.6, FRAME0[1] - 4.0), "beam9", 0.5, 0.9, dash="4 2")
    for y in (-16, 16):
        g, pts = beam(11, -40, y)
        f.lego(g, "beam11", 0.95)
        for x in (-40, 40):
            f.pin(x, y)
    nut_g = rot(CM.nut_plan_outer(), 90).difference(Point(0, 0).buffer(CM.SC_R + CM.SC_CLEAR, 64))
    f.printed(nut_g, 0.5, "hp2", dash="3 2")
    for y in (-16, 16):
        f.lego(Point(0, y).buffer(2.4, 24), "pin3", 1.0, 0.9)
    a = math.radians(phi + 90)
    cx, cy = E * math.cos(a), E * math.sin(a)
    f.printed(Point(cx, cy).buffer(RB, 180).difference(rot(P.cross_hole(), phi)), 0.9)
    sec, u, r = section(phi, c0)
    f.path(sec, "none", C["red"], 1.0, dash="4 3")
    f.lego(Point(0, 0).buffer(7.0, 32), "gear12", 0.85, 0.8)
    f.axle(0, 0, phi, key="axle12")
    f.path(Point(cx, cy).buffer(1.0, 16), C["red"], C["red"], 0.5)
    if ghost is not None:
        bm, _ = beam(11)
        f.path(mv(rot(bm, ghost, 0, 0), *PIV), "none", C["lego_s"], 1.0, dash="4 3")
    g = lever_at(phi, c0)
    bm, _ = beam(11)
    f.lego(Point(*PIV).buffer(3.6, 32), "bush", 1.0, 0.8)
    f.lego(mv(rot(bm, g, 0, 0), *PIV), "beam11", 0.92, 1.2)
    f.axle(*PIV, key="axle8")
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 51, title, "t", px=True)
    return g


def parts_fig(no):
    """원뿔 부품 그림(262·263 같은 그림)"""
    f = Fig(800, 470)
    f.text(20, 32, f"{no} 편심 원뿔 — 1개 뽑기(나사 막대 1개·너트 2개는 공용 904)", "h", "start", px=True)
    # 옆모습(축을 지나 자른 모습)
    f.at(90, 215, 4.6)
    sec = Polygon([(0, -RB + E), (0, RB + E), (L, RS + E), (L, -RS + E)])
    sec = sec.difference(box(-1, -P.AX_LEN / 2, L + 1, P.AX_LEN / 2))
    f.printed(sec)
    f.line(-4, E, L + 6, E, "dim", extra=' stroke-dasharray="6 3"')
    f.line(-4, 0, L + 6, 0, "dim")
    f.text(L + 7, E + 1.0, "원뿔 축", "s", "start")
    f.text(L + 7, -3.0, "나사 축(십자 구멍)", "s", "start")
    f.dimension(-3, 0, -3, E, "", (0, 0))
    f.text(-4, E / 2 - 0.8, f"비킴 {E:.0f}", "s", "end")
    f.dimension(0, -RB + E - 4, L, -RB + E - 4, f"길이 {L:.0f}", (0, 15))
    f.label(0, RB + E - 2, 8, RB + E + 6, f"큰 끝 지름 {2 * RB:.0f}(프린터 바닥)", "start")
    f.label(L, RS + E - 1, L + 4, RS + E + 9, f"작은 끝 지름 {2 * RS:.0f}", "start")
    f.text(L / 2, -RB + E - 14, "축을 지나 자른 모습", "t")
    # 큰 끝면
    f.at(590, 230, 4.2)
    f.printed(cone_plan_big())
    f.path(Point(E, 0).buffer(RS, 96), "none", C["part_s"], 0.8, dash="3 2")
    cross_mark(f, 0, 0)
    f.path(Point(E, 0).buffer(0.9, 16), C["red"], C["red"], 0.5)
    f.label(E, 0.9, 12, 26, "원뿔 가운데", "start")
    f.label(-1.5, -1.5, -14, -28, "십자 구멍(4 mm 비킴)", "end")
    f.text(E, -RB - 7, "큰 끝면(점선: 작은 끝)", "t")
    notes(f, 405, [f"옆면 기울기: 반지름이 1 mm 갈 때 {TAN} mm 줄어든다(세워 뽑을 때 22°, 지지대 필요 없음).",
                   "나사 피치 4 mm 라서 한 바퀴에 원뿔이 4 mm 나아가고, 지레가 닿는 곳 반지름은 4 × 0.4 = 1.6 mm 바뀐다.",
                   "뽑기: 큰 끝면을 프린터 바닥에 대고 세운다. 십자 구멍은 위아래로 곧게 뚫린다."], x=20)
    return f.save(f"{no}-parts.svg", f"{no} 편심 원뿔 부품 그림")


def side_scene(f, phi, c0, title):
    """오른쪽 옆에서 본 조립(가로 = 앞뒤 z, 앞이 오른쪽)"""
    y0 = FRAME0[1] - 4.0
    f.lego(box(-FT, y0, 0, FRAME0[1] + 14 * STUD + 4.0), "frame11x15", 0.9)
    f.lego(box(FOOT_Z[0] - 3.6, TABLE, FOOT_Z[1] + 3.6, y0), "beam9", 0.6, 0.9)
    for y in (-16, 16):
        f.lego(box(0, y - 3.6, FT, y + 3.6), "beam11", 0.95)
    for z0 in (-T, NUT1_Z[0]):
        f.printed(box(z0, -CM.NUT_EAR - 5.05, z0 + T, CM.NUT_EAR + 5.05), 0.95, "hp2")
    for y in (-16, 16):
        f.lego(box(-FT, y - 2.4, 2 * FT, y + 2.4), "pin3", 1.0, 0.8)
    s = c0 - CM.SC_LEN
    f.lego(box(s, -2.4, c0 + L + T + 4, 2.4), "axle12", 1.0, 0.8)
    rod = box(s, -CM.SC_R, c0, CM.SC_R)
    f.printed(rod, 1.0)
    for k in range(int(CM.SC_LEN / PITCH)):
        z = s + k * PITCH
        f.line(z, -CM.SC_R, z + PITCH / 2, CM.SC_R, "lead")
    a = math.radians(phi + 90)
    yc = E * math.sin(a)
    cone = Polygon([(c0, yc - RS), (c0, yc + RS), (c0 + L, yc + RB), (c0 + L, yc - RB)])
    f.printed(cone, 1.0)
    f.line(c0 - 2, yc, c0 + L + 2, yc, "dim", extra=' stroke-dasharray="5 3"')
    f.lego(box(c0 + L, -7.0, c0 + L + T, 7.0), "gear12", 1.0, 0.9)
    # 지레 축·부시·지레(옆에서 보면 두께만큼의 띠)
    f.lego(box(LEVER_AX[0], PIV[1] - 2.4, LEVER_AX[1], PIV[1] + 2.4), "axle8", 1.0, 0.8)
    for k in range(4):
        f.lego(box(k * 8 + 0.2, PIV[1] - 3.6, k * 8 + 7.8, PIV[1] + 3.6), "bush", 1.0, 0.8)
    f.lego(box(LEVER_Z[1] + 0.2, PIV[1] - 3.6, LEVER_Z[1] + 7.8, PIV[1] + 3.6), "bush", 1.0, 0.8)
    g = lever_at(phi, c0)
    ytip = PIV[1] + LEVER_LEN * math.sin(math.radians(g))
    f.lego(box(LEVER_Z[0], min(PIV[1], ytip) - 3.6, LEVER_Z[1], max(PIV[1], ytip) + 3.6), "beam11", 0.85, 1.1)
    sec, u, r = section(phi, c0)
    f.path(Point(ZC, yc + r).buffer(1.2, 16), C["red"], C["red"], 0.5)
    X, _ = f.xy(20, 0)
    f.text(X, f.oy + f.s * 52, title, "t", px=True)
    return yc


def draw():
    out = [parts_fig(NO)]
    rows = simulate()
    ups, downs = swings(rows)
    f = Fig(880, 820)
    f.text(20, 32, "263 조립 — 오른쪽 옆에서 본 모습(앞이 오른쪽). 262 와 같은 장치", "h", "start", px=True)
    f.at(130, 290, 2.4)
    side_scene(f, 0.0, C0, "처음: 원뿔 작은 끝이 앞 너트 바로 앞")
    f.label(-T / 2, 70, 12, 92, "11×15 틀(세움, 옆에서 본 모습)", "start")
    f.label(T * 1.5, -20, 22, -30, "앞 너트 · 빔 · 뒤 너트(3칸 핀으로 꿰기)", "start")
    f.label(C0 - 20, CM.SC_R, -6, 50, "나사 막대(904)", "end")
    f.at(560, 290, 2.4)
    yc = side_scene(f, 360.0 * TURNS, C0 + TRAVEL, "다섯 바퀴 뒤: 20 mm 나아감")
    f.label(C0 + TRAVEL + L, yc - RB + 1, 70, -18, "원뿔 큰 끝(앞)", "start")
    f.label(LEVER_Z[1] - 2, 30, 18, 76, "지레(11칸 빔)", "start")
    f.label(ZC, yc + RS + 6, 50, 36, "닿는 곳(빨간 점)", "start")
    f.line(C0 + L + T + 6, -30, C0 + TRAVEL + L + T + 6, -30, "arr", False, True)
    # 그래프
    gx, gy, gw, gh = 90, 500, 700, 160
    ys = [r[3] for r in rows]
    ymin, ymax = min(ys), max(ys)
    f.raw(f'<rect x="{gx}" y="{gy}" width="{gw}" height="{gh}" fill="#f8fafc" stroke="#cbd5e1"/>')
    pts = " ".join(f"{gx + gw * r[0] / (360 * TURNS):.1f},{gy + gh - gh * (r[3] - ymin + 2) / (ymax - ymin + 4):.1f}" for r in rows)
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{C["red"]}" stroke-width="2"/>')
    for k in range(TURNS + 1):
        x = gx + gw * k / TURNS
        f.raw(f'<line x1="{x:.1f}" y1="{gy}" x2="{x:.1f}" y2="{gy + gh}" stroke="#cbd5e1"/>')
        f.text(x, gy + gh + 16, f"{k}바퀴", "s", px=True)
    f.text(gx - 8, gy + 12, "높음", "s", "end", px=True)
    f.text(gx - 8, gy + gh, "낮음", "s", "end", px=True)
    f.text(gx, gy - 10, "지레 끝 높이(계산) — 나아가는 다섯 바퀴", "t", "start", px=True)
    y = notes(f, gy + gh + 44, [
        f"한 바퀴에 한 번 오르내린다. 내려가는 거리 {min(downs):.1f}~{max(downs):.1f} mm, 올라가는 거리 {min(ups):.1f}~{max(ups):.1f} mm(지레 끝).",
        "원뿔이 앞으로 나아가 지레가 닿는 곳이 바퀴마다 1.6 mm 가늘어지기 때문에 그래프가 조금씩 내려간다. 거꾸로 돌리면 반대가 된다.",
        "층과 구멍은 262 조립 그림과 같다: 빔은 왼변·오른변 3번·7번, 지레 축은 왼변 9번 구멍, 지레는 부시 4개 앞. 발은 9칸 빔 둘(아랫변 2·10번).",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "편심 원뿔", "1개", cone_plan_big()), ("print", "나사 막대(904)", "1개", box(0, -6, 48, 6)),
             ("print", "너트(904)", "2개", CM.nut_plan_outer()), ("buy", "고리 추 50 g", "")])
    out.append(f.save("263-assembly.svg", "263 편심 원뿔 조립 그림(옆면)"))
    return out
