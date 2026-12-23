# 157 연결봉 달린 벨 크랭크 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m157.ts, 키트 kit/k155.ts(K157), 설계표 docs/mm507-sheets/157.md.
# 원문: 156(홈 있는 벨 크랭크)의 홈 대신 연결봉을 써요. 원판이 한 바퀴 돌면 연결봉이 벨 크랭크를 한 번 흔들고, 옆 팔 끝에 매단 막대가 한 번 오르내려요.
#
# 원본 값(모델 1 단위 = 50 mm 자리)에 모두 같은 배율 SC 를 곱해 씀: 원판 축 ~ 안내 레일 가운데가 꼭 100 mm(구멍 열 칸)가 되는 배율. 손잡이(크랭크 핀)가 축에서 18 mm 넘게 됨.
#   길이 비율·받침점 자리·두 팔 사이 각은 하나도 바꾸지 않음(축은 받침판 한 몸이라 구멍에 맞출 까닭이 없음).
# 원본과 다르게 한 것: 매단 막대를 연결봉보다 뒤(레일 가까이)에 두어 미끄럼 토막이 덜 비틀리게, 손잡이는 크랭크 핀 속 꼬치.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 받침판 0~5 · 원판·벨 크랭크·미끄럼 토막 5.4~10.4 · 매단 막대 11.4~15.4 · 굴대 빗장 12.7~15.0(굴대 통 끝 16.8) · 벨 크랭크 가운데 통 ~17.8
#   · 연결봉 18.2~22.2 · 고리 · 손잡이 꼬치 끝 54.8.
# 원판은 굴대 통 끝의 비탈진 홈에 옆으로 밀어 넣은 빗장이 막고, 빗장은 가운데를 지나는 굴대 꼬치가 막음(끼움의 뻑뻑함에 기대지 않음).
import io
import itertools
import math
import re
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 157
NAME = "연결봉 달린 벨 크랭크"
MODEL = "m157"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k155.ts K157) ═════════════════
M_CR, M_COU, M_ROC, M_ARM, M_BEND, M_PIV, M_ROD, M_R = 0.349, 1.025, 0.466, 0.445, 96.4, (1.0496, 0.028), 0.7, 0.42
SC = 100.0 / (M_PIV[0] + M_ARM)                   # 66.9 mm / 단위 (50 의 1.338배)
CR, COU, ROC, ARM = M_CR * SC, M_COU * SC, M_ROC * SC, M_ARM * SC
D_OP = (M_PIV[0] * SC, M_PIV[1] * SC)
BEND = M_BEND * DEG
ROD_M = M_ROD * SC                                # 원본 비율의 매단 막대(46.8)
ROD = ROD_M                                       # 매단 막대(핀 사이)
R_DM = M_R * SC                                   # 원본 비율의 원판 반지름(28.1)
R_D = R_DM                                        # 원판 반지름

H_O = "F12"
O = K.hole(H_O)
P = (O[0] + D_OP[0], O[1] + D_OP[1])
GX = O[0] + 100.0                                 # 레일 가운데 줄(구멍 P 열)
H_ANCH = ("M10", "M6", "S6")                      # 받침판 꼬치 셋

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE = 5.0
W0, W1 = 5.4, 10.4                                # 원판 판·벨 크랭크 옆 팔·미끄럼 토막
TUBE_TOP = 12.5                                   # 원판 허브 윗면
SLOT0, SLOT1 = 12.6, 14.9                         # 굴대 통 빗장 홈: 바닥, 비탈이 시작하는 높이
CAP0, CAP_T = 12.7, 2.3                           # 굴대 빗장
HEAD_TOP = 16.8                                   # 굴대 통 끝
SH_H = 11.0                                       # 매단 막대가 얹히는 어깨
Z_H = (11.4, 15.4)                                # 매단 막대
T_TOP = 13.4                                      # 벨 크랭크 위 팔 윗면(위 팔은 두껍게)
HUB_TOP = 17.8                                    # 벨 크랭크 가운데 통 윗면
SH = 17.8                                         # 연결봉이 얹히는 어깨
Z_L = (18.2, 22.2)                                # 연결봉
PIN_TOP = 21.0                                    # 연결봉이 끼워지는 핀 둘의 윗면(연결봉 눈 속에서 끝나 고리와 손가락 자리가 뒤로 옴)
SK_BACK = -8.0
HB0 = 9.8                                        # 크랭크 핀 속 손잡이 꼬치 구멍 바닥
EB0 = 12.5                                        # 위 팔 끝 핀 속 마개 꼬치 구멍 바닥
SK_HAN, SK_O, SK_AN, SK_CAP = 45, 25, 15, 20
TIP = 60.0

# ═════════════════ 치수 ═════════════════
PIN_A, PIN_T, PIN_E, PIN_B, SHAFT_P, TUBE_R = 5.0, 5.0, 4.0, 4.0, 6.5, 8.4
CLR = 0.2
BOSS_R = 7.0                                      # 크랭크·위 팔 끝 돋을
BOSS_S = 6.2                                      # 매단 막대 쪽 어깨 돋을
HUB_DR = 11.2                                     # 원판 허브
CAP_R = 10.2                                      # 굴대 빗장 반길이
CAP_HW = K.FIT_D / 2 + 2.15                       # 굴대 빗장 반폭(가운데 구멍 옆 살 2 넘게)
SLOT_HW = CAP_HW + 0.25                           # 빗장 홈 반폭
HUB_BR = 11.2                                     # 벨 크랭크 가운데 통
EYE_R = 7.9                                       # 연결봉 눈
EYE_H = 7.6                                       # 매단 막대 눈
COU_W, HAN_W = 11.0, 11.0
STEP_R = 3.2
CONE = 50.0
EAR_OUT, EAR_W, KEY_ALLOW = 1.6, 5.0, 0.35
# 레일과 미끄럼 토막
SL_HW = 15.0                                      # 토막 반폭
LIP = 46.0                                        # 레일 턱 비탈(수평에서)
RG = 0.3                                          # 레일 틈(한쪽)
RAIL_W = 5.0
SL0, SL_ZC = 5.3, 7.6                             # 토막 뒷면, 옆면이 안으로 기울기 시작하는 높이
SL_Y = (-46.0, 24.5)                              # 토막 아래·위 끝(매단 막대 핀 기준)
RAIL_Y0, RAIL_YL, RAIL_YR = 26.0, 104.5, 137.0    # 레일 아래 끝, 왼 레일 위 끝(벨 크랭크가 지나감), 오른 레일 위 끝

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
SIDE_NEED = 0.77                                 # 손가락 하나로 고리 가까이를 옆으로만 밀 때 잠기기 시작하는 마찰
LOCK_NEED = 0.5 * 1.4 * 1.1 * 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
CLOSE_NEED, PAIN = FING_D * 1.1, 140.0
TOL_V = 0.01


# ═════════════════ 기구(닫힌 식, k155.ts state157·guidedRod 와 같은 풀이) ═════════════════
def kin(phi, off=None):
    """크랭크 각 phi(라디안, 반시계). off = {마디: (dx, dy)} 마디 놀음(O 굴대, A·T·E·B 핀, P 굴대, G 레일)"""
    g = (lambda k: off.get(k, (0.0, 0.0))) if off else (lambda k: (0.0, 0.0))
    ox, oy = O[0] + g("O")[0], O[1] + g("O")[1]
    ax, ay = ox + CR * math.cos(phi), oy + CR * math.sin(phi)
    ax_, ay_ = ax + g("A")[0], ay + g("A")[1]
    px, py = P[0] + g("P")[0], P[1] + g("P")[1]
    qx, qy = px + g("T")[0], py + g("T")[1]              # 위 팔 끝 놀음은 받침점 쪽을 옮긴 것과 같음
    ex, ey = qx - ax_, qy - ay_
    d = math.hypot(ex, ey)
    x = (COU * COU - ROC * ROC + d * d) / (2 * d)
    h = math.sqrt(max(0.0, COU * COU - x * x))
    tx, ty = ax_ + (x * ex - h * ey) / d, ay_ + (x * ey + h * ex) / d
    roc = math.atan2(ty - qy, tx - qx)
    lev = roc - BEND
    t = pose_lever(lev, (px, py), g)
    t.update(phi=phi, O=(ox, oy), A=(ax, ay), T=(tx - g("T")[0], ty - g("T")[1]), cou=math.atan2(ty - ay_, tx - ax_), d=d,
             mu=math.acos(max(-1.0, min(1.0, (COU * COU + ROC * ROC - d * d) / (2 * COU * ROC)))))
    return t


def pose_lever(lev, p=None, g=lambda k: (0.0, 0.0)):
    """벨 크랭크 각 lev 에서 옆 팔 끝 E, 매단 막대, 토막 핀 B"""
    p = p or P
    e = (p[0] + ARM * math.cos(lev), p[1] + ARM * math.sin(lev))
    sx, sy = e[0] + g("E")[0], e[1] + g("E")[1]
    bx = GX + g("G")[0] + g("B")[0]
    by = sy - math.sqrt(ROD * ROD - (bx - sx) ** 2)
    return dict(P=p, lev=lev, E=e, B=(GX + g("G")[0], by - g("B")[1]), han=math.atan2(by - sy, bx - sx),
                T=(p[0] + ROC * math.cos(lev + BEND), p[1] + ROC * math.sin(lev + BEND)))


@lru_cache(None)
def sweep(n=720):
    return tuple(kin(2 * math.pi * i / n) for i in range(n))


def _wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


@lru_cache(None)
def kin_stats():
    s = sweep()
    ys = [t["B"][1] for t in s]
    lv = [t["lev"] / DEG for t in s]
    dy = [ys[(i + 1) % len(ys)] - ys[i] for i in range(len(ys))]
    return dict(ylo=min(ys), yhi=max(ys), stroke=max(ys) - min(ys), turns=sum(1 for i in range(len(dy)) if dy[i] * dy[i - 1] < 0),
                lo=min(lv), hi=max(lv), mu_lo=min(t["mu"] for t in s) / DEG, mu_hi=max(t["mu"] for t in s) / DEG,
                tilt=max(abs(t["han"] / DEG + 90.0) for t in s), cou=(min(t["cou"] for t in s) / DEG, max(t["cou"] for t in s) / DEG),
                rel_c=(min(_wrap(t["cou"] - t["lev"]) / DEG for t in s), max(_wrap(t["cou"] - t["lev"]) / DEG for t in s)),
                hub=min(_seg_d(P, t["A"], t["T"]) for t in s))


def _seg_d(p, a, b):
    ux, uy = b[0] - a[0], b[1] - a[1]
    k = max(0.0, min(1.0, ((p[0] - a[0]) * ux + (p[1] - a[1]) * uy) / (ux * ux + uy * uy)))
    return math.hypot(p[0] - a[0] - k * ux, p[1] - a[1] - k * uy)


@lru_cache(None)
def dead_points():
    """받침대 쪽에서 밀어도 원판이 안 도는 자리(벨 크랭크가 멈추는 크랭크 각)"""
    out = []
    for i in range(360):
        a, b = rates(i)["wb"], rates((i + 1) % 360)["wb"]
        if a * b <= 0:
            out.append(i + a / (a - b))
    return out


# ═════════════════ 힘(마찰 원 + 레일, 모든 접촉 같은 마찰) ═════════════════
N_F = 360
R_J = dict(O=TUBE_R + CLR, A=PIN_A + CLR, T=PIN_T + CLR, E=PIN_E + CLR, B=PIN_B + CLR, P=SHAFT_P + CLR)
ZL_, ZH_ = sum(Z_L) / 2, sum(Z_H) / 2
LAM = 1.0 / math.cos(LIP * DEG)                    # 기운 턱은 앞으로 당기는 힘의 LAM 배로 눌림


@lru_cache(None)
def rates(i, n=N_F):
    """크랭크 1 rad/s 일 때 각 몸의 각속도와 토막 속도(GLM 이 짠 link_velocity 와 대조함)"""
    phi, e = 2 * math.pi * i / n, 1e-6
    t0, t1 = kin(phi - e), kin(phi + e)
    w = lambda k: _wrap(t1[k] - t0[k]) / (2 * e)   # noqa: E731
    return dict(w=1.0, wc=w("cou"), wb=w("lev"), wh=w("han"), vy=(t1["B"][1] - t0["B"][1]) / (2 * e))


def _sg(x):
    return math.copysign(1.0, x) if abs(x) > 1e-12 else 0.0


# 레일 접촉 높이: 토막 뒷면(바닥)·옆면 가운데·기운 턱 가운데
Z_SIDE, Z_LIP = (SL0 + SL_ZC) / 2, (SL_ZC + W1) / 2


def slider_parts(by_pin, bx, by, mu):
    """토막이 레일을 누르는 힘(N): (옆면, 앞에서 본 돌아감으로 더 눌리는 옆면, 앞뒤로 젖혀짐, 좌우로 기욺). 핀이 (bx, by) 로 높이 ZH_ 에서 밂.
    GLM 이 짠 slider_normals 와 대조함"""
    lo = by_pin + SL_Y[0]
    hi = by_pin + SL_Y[1]
    a = max(lo, RAIL_Y0)
    l_l, l_r = min(hi, RAIL_YL) - a, min(hi, RAIL_YR) - a
    L = (l_l + l_r) / 2                            # 앞 턱 두 곳(왼·오른)의 가운데까지
    s = abs(bx)
    c = max(0.0, by_pin - (RAIL_YL if bx < 0 else RAIL_YR), a - by_pin)
    yaw = 2 * (s * c + mu * s * SL_HW) / min(l_l, l_r)
    zf = (SL0 + LAM * Z_LIP) / (1 + LAM)
    return s, yaw, abs(by) * (ZH_ - zf) / L, s * (ZH_ - Z_SIDE) / (2 * (SL_HW - 1.5))


def slider_grip(by_pin, bx, by, mu):
    """레일을 누르는 힘의 합. 비틀림 셋을 따로 다 받는다고 보고 더함(나쁜 쪽)"""
    s, yaw, pitch, roll = slider_parts(by_pin, bx, by, mu)
    return s + yaw + (1 + LAM) * (pitch + roll)


def solve(i, mu, Q, dirn, qmode, iters=600):
    """크랭크 i 도, 마찰 mu, 토막에 위아래로 Q(qmode +1: 움직임을 막는 쪽, -1: 돕는 쪽). 돌려줌 {마디: (fx, fy)}(앞 몸이 뒤 몸에 주는 힘), Tq = 손 돌림힘. 막히면 None
    A 원판→연결봉, T 연결봉→벨, E 벨→막대, B 막대→토막, O 받침→원판, P 받침→벨"""
    t = kin(2 * math.pi * i / N_F)
    r = rates(i)
    w, wc, wb, wh, vy = (dirn * r[k] for k in ("w", "wc", "wb", "wh", "vy"))
    sv = _sg(vy) or 1.0
    d = lambda p, q: (t[q][0] - t[p][0], t[q][1] - t[p][1])   # noqa: E731
    rA, rAT, rPT, rPE, rEB = (CR * math.cos(t["phi"]), CR * math.sin(t["phi"])), d("A", "T"), d("P", "T"), d("P", "E"), d("E", "B")
    qy = -qmode * sv * Q
    nrm = lambda f: math.hypot(*f)   # noqa: E731
    B, T, Pf, grip, tq = (0.0, 0.0), (0.0, 0.0), (0.0, 0.0), 0.0, 0.0
    for _ in range(iters):
        by = -qy + sv * mu * grip
        fB, fT, fP = nrm(B), nrm(T), nrm(Pf)
        th = -mu * fB * (R_J["E"] * _sg(wh - wb) + R_J["B"] * _sg(wh))
        # 막대: rEB x (-B) + th = 0
        bx = (rEB[0] * by - th) / rEB[1]
        Bn = (bx, by)
        tb = -mu * (R_J["T"] * fT * _sg(wb - wc) + R_J["E"] * fB * _sg(wb - wh) + R_J["P"] * fP * _sg(wb))
        tc = -mu * fT * (R_J["A"] * _sg(wc - w) + R_J["T"] * _sg(wc - wb))
        # 벨: rPT x T = rPE x E - tb,  연결봉: rAT x T = tc
        m1 = rPE[0] * by - rPE[1] * bx - tb
        det = -rPT[1] * rAT[0] + rPT[0] * rAT[1]
        Tn = ((rAT[0] * m1 - rPT[0] * tc) / det, (rAT[1] * m1 - rPT[1] * tc) / det)
        Pn = (Bn[0] - Tn[0], Bn[1] - Tn[1])
        gn = slider_grip(t["B"][1], bx, by, mu)
        td = -mu * fT * (R_J["O"] * _sg(w) + R_J["A"] * _sg(w - wc))
        tqn = rA[0] * Tn[1] - rA[1] * Tn[0] - td
        big = max(abs(x) for x in (*Bn, *Tn, *Pn, gn))
        if not math.isfinite(big) or big > 1e6 * max(Q, 1.0):
            return None
        done = max(abs(Bn[0] - B[0]), abs(Bn[1] - B[1]), abs(Tn[0] - T[0]), abs(Tn[1] - T[1]), abs(tqn - tq)) < 1e-9 * (1 + big)
        B, T, Pf, grip, tq = Bn, Tn, Pn, gn, tqn
        if done:
            return dict(A=T, T=T, E=B, B=B, O=T, P=Pf, Tq=tq, grip=grip, t=t)
    return None


def locked(mu):
    for dirn in (1, -1):
        for i in range(N_F):
            s = solve(i, mu, 1.0, dirn, 1)
            if s is None or s["Tq"] * dirn <= 0:
                return (dirn, i)
    return None


@lru_cache(None)
def lock_mu():
    lo, hi, at = 0.0, 0.2, None
    while hi < 3.0:
        at = locked(hi)
        if at:
            break
        lo, hi = hi, hi + 0.2
    if hi >= 3.0:
        return 3.0, None
    while hi - lo > 0.005:
        mid = (lo + hi) / 2
        a = locked(mid)
        if a:
            hi, at = mid, a
        else:
            lo = mid
    return lo, at


@lru_cache(None)
def hold_cases():
    """마디 힘이 큰 두 경우(힘은 토막에 거는 힘에 비례하므로 1 N 으로 풀어 곱함).
    가) 원판 테를 붙잡고 토막을 HOLD 로 밂(마찰 0, 0.2, 0.3, 0.5), 나) 토막을 HOLD 까지 붙잡은 채 손잡이를 손 10 N 으로 억지로 돌림(마찰 0.2·0.3·0.5).
    돌려줌: (자세 i, 마찰, 방향, 미는 쪽, 곱하는 수, 풀이) 목록"""
    out = []
    th = HAND * CR
    for mu in (0.0, 0.2, 0.3, 0.5):
        for dirn in (1, -1):
            for qm in (1, -1):
                for i in range(0, N_F, 2):
                    s = solve(i, mu, 1.0, dirn, qm)
                    if s is None:
                        continue
                    if qm > 0 and mu > 0:
                        q = min(HOLD, th / max(abs(s["Tq"]), 1e-9))
                    else:
                        q = HOLD
                    out.append((i, mu, dirn, qm, q, s))
    return out


@lru_cache(None)
def hold_forces():
    v = dict(A=0.0, E=0.0, P=0.0, grip=0.0, Bx=0.0)
    for i, mu, dirn, qm, q, s in hold_cases():
        v["A"] = max(v["A"], q * math.hypot(*s["A"]))
        v["E"] = max(v["E"], q * math.hypot(*s["E"]))
        v["P"] = max(v["P"], q * math.hypot(*s["P"]))
        v["grip"] = max(v["grip"], q * s["grip"])
        v["Bx"] = max(v["Bx"], q * abs(s["B"][0]))
    return v


@lru_cache(None)
def drive_torque():
    out = {}
    for mu in (0.2, 0.3, 0.5):
        w = 0.0
        for dirn in (1, -1):
            for i in range(0, N_F, 2):
                s = solve(i, mu, 1.0, dirn, 1)
                w = max(w, abs(s["Tq"]) if s else 1e9)
        out[mu] = w
    return out


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def _place(m, deg, x, y):
    return m.rotate((0.0, 0.0, deg)).translate((x, y, 0.0))


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def ear_top(z0):
    return z0 + EAR_OUT * math.tan(CONE * DEG) + 1.0


def ear(r_pin, ang, z0, x=0.0, y=0.0):
    """돌려 거는 귀(n145 와 같은 모양): 핀 끝에서 ang 방향으로 EAR_OUT 나온 혀, 밑면은 50도 비탈"""
    top = ear_top(z0)
    tn = math.tan(CONE * DEG)
    zb = z0 - 0.5 * tn
    cone = _cone(r_pin - 0.5, r_pin - 0.5 + (top - zb) / tn, zb, top, 0, 0, 96)
    tab = mf.Manifold.cube((r_pin + EAR_OUT, EAR_W, top - z0 + 2.0)).translate((0.0, -EAR_W / 2, z0 - 1.0))
    return (tab ^ cone).rotate((0.0, 0.0, ang)).translate((x, y, 0.0))


def ear_plan(r_pin, ang, c=(0.0, 0.0)):
    g = box(r_pin - 0.3, -EAR_W / 2, r_pin + EAR_OUT, EAR_W / 2)
    return affinity.translate(affinity.rotate(g, ang, origin=(0, 0)), *c)


def key_hole(r_pin, ang, c=(0.0, 0.0)):
    """핀이 도는 구멍 + 귀가 지나는 열쇠 홈(ang 방향)"""
    g = box(0.0, -(EAR_W / 2 + KEY_ALLOW), r_pin + EAR_OUT + KEY_ALLOW, EAR_W / 2 + KEY_ALLOW)
    g = unary_union([circ(r_pin + CLR), affinity.rotate(g, ang, origin=(0, 0))])
    return affinity.translate(g, *c)


def _step_bore(x, y, r_pin, z_pin_top, z_top):
    """고리가 얹히는 층이 있는 눈 구멍(아래 = 핀이 도는 구멍, 위 = 꼬치만 지나는 구멍, 사이는 50도 비탈 천장)"""
    rb = r_pin + CLR
    z1 = z_pin_top + 0.4
    z2 = z1 + (rb - STEP_R) * math.tan(CONE * DEG)
    return _cyl(rb, -50.0, z1, x, y) + _cone(rb, STEP_R, z1, z2, x, y) + _cyl(STEP_R, z2 - 0.01, z_top + 1, x, y, 48)


def rail_profiles(hw, z0, z1, zc, slope_deg, gap, wall, base_t):
    """미끄럼 토막과 레일 둘의 가로 단면(가로, 앞뒤). GLM 이 짠 함수(검토해 줄여 씀): 기운 면끼리의 틈도 면에 직각으로 gap"""
    th = math.radians(slope_deg)
    tan_t, sin_t, cos_t = math.tan(th), math.sin(th), math.cos(th)
    dx = (z1 - zc) / tan_t
    slider = Polygon([(-hw, z0), (hw, z0), (hw, zc), (hw - dx, z1), (-hw + dx, z1), (-hw, zc)])
    zc_r = zc + gap * (1.0 - sin_t) / cos_t
    x_tip = hw + gap / sin_t - dx

    def _rail(s):
        xi, xo = s * (hw + gap), s * (hw + gap + wall)
        return Polygon([(xi, base_t - 0.05), (xi, zc_r), (s * x_tip, z1), (xo, z1), (xo, base_t - 0.05)])
    return slider, _rail(1.0), _rail(-1.0)


def along_y(prof, y0, y1):
    """(가로, 앞뒤) 단면을 y0~y1 로 늘인 입체"""
    return K.prism(prof, 0.0, y1 - y0).rotate((90.0, 0.0, 0.0)).translate((0.0, y1, 0.0))


# ═════════════════ 귀 방향(도) ═════════════════
LEV_KEY = 113.0                 # 벨 크랭크를 받침점 굴대와 토막 핀에 끼우는 각(일하는 각 -40~57 의 바깥)
P_NOTCH = 225.0                 # 벨 크랭크 통의 열쇠 홈(두 팔의 반대쪽, 벨 크랭크에서)
P_KEY = (LEV_KEY + P_NOTCH) % 360          # 받침판 굴대 귀
E_REL = 30.0                    # 매단 막대를 옆 팔 핀에 끼울 때 옆 팔에서 잰 막대 각(책상)
E_NOTCH = 0.0                   # 매단 막대 위 눈 열쇠 홈(막대에서, 아래 눈 쪽)
E_KEY = E_REL + E_NOTCH         # 옆 팔 핀 귀(벨 크랭크에서)
B_NOTCH = 180.0                 # 매단 막대 아래 눈 열쇠 홈(위 눈 쪽)
KEY_POSE = pose_lever(LEV_KEY * DEG)
B_KEY = (KEY_POSE["han"] / DEG + B_NOTCH) % 360   # 토막 핀 귀
Z_EAR_H = Z_H[1] + 0.4
Z_EAR_P = HUB_TOP + 0.4
EYE_TOP = 24.1                  # 연결봉 눈 돋을 윗면
RING_L = EYE_TOP + 0.2


# ═════════════════ 입체(부품마다 자기 원점) ═════════════════
SL_PROF, RAIL_R, RAIL_LF = rail_profiles(SL_HW, SL0, W1, SL_ZC, LIP, RG, RAIL_W, Z_BASE)
RAIL_XO = SL_HW + RG + RAIL_W


@lru_cache(None)
def disc_plan():
    return unary_union([circ(R_D, n=192), circ(BOSS_R + 0.6, (CR, 0.0))]).buffer(2.0).buffer(-2.0)


@lru_cache(None)
def disc_local():
    """원판: 원점 = 축, 크랭크 핀이 +x. 허브, 크랭크 돋을(어깨), 핀(지름 10) 속에 손잡이 꼬치 구멍"""
    m = K.prism(disc_plan(), W0, W1) + _cyl(HUB_DR, W1 - 0.01, TUBE_TOP)
    m = m + _cyl(BOSS_R, W1 - 0.01, SH, CR, 0.0) + _cyl(PIN_A, SH - 0.01, PIN_TOP, CR, 0.0)
    m = m - _cyl(TUBE_R + CLR, W0 - 1, TUBE_TOP + 1)
    return m - _cyl(K.FIT_D / 2, HB0, Z_L[1] + 1, CR, 0.0, 32)


@lru_cache(None)
def cap_local():
    """굴대 빗장: 양 끝이 둥근 납작한 막대, 가운데에 굴대 꼬치 구멍. 굴대 통 홈에 왼쪽에서 밀어 넣음"""
    g = circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW))
    return K.prism(g, CAP0, CAP0 + CAP_T) - _cyl(K.FIT_D / 2, CAP0 - 1, CAP0 + CAP_T + 1, 0, 0, 48)


def _taper(L, h0, h1, ang, up=0.0):
    """뿌리 반폭 h0, 끝 반폭 h1 인 팔. up = 위쪽(반시계 쪽) 뿌리만 더 넓히는 양"""
    return affinity.rotate(Polygon([(0, -h0), (L, -h1), (L, h1), (0, h0 + up)]), ang, origin=(0, 0))


T_LOC = (ROC * math.cos(BEND), ROC * math.sin(BEND))


@lru_cache(None)
def bell_plans():
    kh = key_hole(SHAFT_P, P_NOTCH)
    side = unary_union([_taper(ARM, 9.0, 6.0, 0.0, 4.0), circ(7.0, (ARM, 0.0)), circ(HUB_BR)]).buffer(2.0).buffer(-2.0)
    top = unary_union([_taper(ROC, 9.0, 7.0, M_BEND), circ(BOSS_R + 0.3, T_LOC), circ(HUB_BR)]).buffer(2.0).buffer(-2.0)
    return side.difference(kh), top.difference(kh), circ(HUB_BR - 0.05)


@lru_cache(None)
def bell_local():
    """벨 크랭크: 원점 = 받침점, 옆 팔이 +x. 옆 팔 끝 핀(귀), 위 팔 끝 돋을·핀(속에 마개 꼬치 구멍), 가운데 통(열쇠 홈)"""
    side, top, hub = bell_plans()
    kh_in = circ(HUB_BR - 2.0)                             # 열쇠 홈은 맨 끝에 한 번만 파서 벽이 겹치지 않게
    m = K.prism(unary_union([side, top, kh_in]).simplify(0.002), W0, W1) + K.prism(unary_union([top, kh_in]).buffer(-0.01), W1 - 0.5, T_TOP) + K.prism(hub, W1 - 0.5, HUB_TOP)
    m = m - K.prism(key_hole(SHAFT_P, P_NOTCH), W0 - 1.0, HUB_TOP + 1.0)
    m = m + _cyl(BOSS_S, W1 - 0.01, SH_H, ARM, 0.0) + _cyl(PIN_E, SH_H - 0.01, ear_top(Z_EAR_H), ARM, 0.0) + ear(PIN_E, E_KEY, Z_EAR_H, ARM, 0.0)
    m = m + _cyl(BOSS_R, T_TOP - 0.01, SH, *T_LOC) + _cyl(PIN_T, SH - 0.01, PIN_TOP, *T_LOC)
    return m - _cyl(K.FIT_D / 2, EB0, Z_L[1] + 1, *T_LOC, 32)


@lru_cache(None)
def cou_local():
    """연결봉: 원점 = 크랭크 쪽 눈, +x 가 위 팔 쪽 눈. 두 눈이 같은 모양(돋을 속에 고리가 얹히는 층)"""
    g = unary_union([K.stadium((0, 0), (COU, 0), COU_W), circ(EYE_R), circ(EYE_R, (COU, 0.0))])
    m = K.prism(g, *Z_L)
    for x in (0.0, COU):
        m = m + _cyl(EYE_R - 0.05, Z_L[1] - 0.01, EYE_TOP, x, 0.0)
    for x in (0.0, COU):
        m = m - _step_bore(x, 0.0, PIN_A, PIN_TOP, EYE_TOP)
    return m


@lru_cache(None)
def han_plan():
    g = unary_union([K.stadium((0, 0), (ROD, 0), HAN_W), circ(EYE_H), circ(EYE_H, (ROD, 0.0))]).buffer(2.0).buffer(-2.0)
    return g.difference(key_hole(PIN_E, E_NOTCH)).difference(key_hole(PIN_B, B_NOTCH, (ROD, 0.0)))


@lru_cache(None)
def han_local():
    """매단 막대: 원점 = 위 눈(옆 팔 핀), +x 가 아래 눈(토막 핀)"""
    return K.prism(han_plan(), *Z_H)


@lru_cache(None)
def slider_local():
    """미끄럼 토막: 원점 = 핀. 기운 옆면이 레일 턱 밑에 물림. 어깨·핀·귀"""
    m = along_y(SL_PROF, *SL_Y)
    return m + _cyl(BOSS_S, W1 - 0.01, SH_H) + _cyl(PIN_B, SH_H - 0.01, ear_top(Z_EAR_H)) + ear(PIN_B, B_KEY, Z_EAR_H)


BEAM_HW = 21.0


@lru_cache(None)
def base_plan():
    pegs = [K.hole(h) for h in H_ANCH]
    g = [circ(BEAM_HW, O), box(O[0], O[1] - BEAM_HW, P[0], O[1] + BEAM_HW), circ(19.0, P),
         box(P[0], P[1] - 17.0, GX, RAIL_YR), box(GX - RAIL_XO, RAIL_Y0 - 2.0, GX + RAIL_XO, RAIL_YR)]
    g += [circ(6.7, p) for p in pegs] + [box(min(GX, p[0]), p[1] - 6.7, max(GX, p[0]), p[1] + 6.7) for p in pegs if p[1] < O[1] - BEAM_HW - 7.0]
    return unary_union(g).buffer(3.0).buffer(-3.0)


def slot_plan():
    """굴대 통 빗장 홈의 단면(위아래, 앞뒤): 바닥에서 곧게, 그 위는 50도 비탈로 좁아져 빗장이 앞으로 못 나옴"""
    dy = (HEAD_TOP + 1.0 - SLOT1) / math.tan(CONE * DEG)
    return Polygon([(-SLOT_HW, SLOT0), (SLOT_HW, SLOT0), (SLOT_HW, SLOT1), (SLOT_HW - dy, HEAD_TOP + 1.0), (-SLOT_HW + dy, HEAD_TOP + 1.0), (-SLOT_HW, SLOT1)])


def bar_slot():
    return K.prism(slot_plan(), -15.0, 15.0).rotate((90.0, 0.0, 90.0))


# 빗장이 앞으로 밀리면 비탈에 걸리는 높이까지 움직임. 원판이 앞으로 노는 양 = 그만큼 + 빗장과 허브 사이
BAR_UP = SLOT1 + (SLOT_HW - CAP_HW) * math.tan(CONE * DEG) - (CAP0 + CAP_T)
DISC_FWD = CAP0 + BAR_UP - TUBE_TOP


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 판 + 원판 굴대 통 + 받침점 굴대(귀) + 레일 둘. 꼬치 구멍 넷"""
    m = K.prism(base_plan(), 0.0, Z_BASE)
    m = m + (_cyl(TUBE_R, Z_BASE - 0.01, HEAD_TOP, 0, 0, 96) - bar_slot()).translate((*O, 0.0))
    m = m + _cyl(SHAFT_P, Z_BASE - 0.01, ear_top(Z_EAR_P), *P) + ear(SHAFT_P, P_KEY, Z_EAR_P, *P)
    m = m + along_y(RAIL_LF, RAIL_Y0, RAIL_YL).translate((GX, 0.0, 0.0)) + along_y(RAIL_R, RAIL_Y0, RAIL_YR).translate((GX, 0.0, 0.0))
    for h in (H_O,) + H_ANCH:
        m = m - _cyl(K.FIT_D / 2, -1.0, HEAD_TOP + 1, *K.hole(h), 32)
    return m


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (H_O,) + H_ANCH:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립(자세마다) ═════════════════
PEG_NAMES = {h: f"받침 꼬치 {i + 1}" for i, h in enumerate(H_ANCH)}
STATIC = ("받침판", "굴대 꼬치", "굴대 빗장", "뒤판", "바닥판") + tuple(PEG_NAMES.values())


@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "굴대 꼬치": _sk(*O, SK_BACK, SK_BACK + SK_O)}
    for h, n in PEG_NAMES.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN)
    d["굴대 빗장"] = cap_local().translate((O[0], O[1], 0.0))
    d["뒤판"] = board_solid()
    d["바닥판"] = base_floor()
    return d


def movers(t):
    return {
        "원판": _place(disc_local(), t["phi"] / DEG, *t["O"]),
        "손잡이 꼬치": _sk(*t["A"], HB0, HB0 + SK_HAN),
        "손잡이 고리": _ring(*t["A"], RING_L),
        "연결봉": _place(cou_local(), t["cou"] / DEG, *t["A"]),
        "벨 크랭크": _place(bell_local(), t["lev"] / DEG, *t["P"]),
        "마개 꼬치": _sk(*t["T"], EB0, EB0 + SK_CAP),
        "마개 고리": _ring(*t["T"], RING_L),
        "매단 막대": _place(han_local(), t["han"] / DEG, *t["E"]),
        "미끄럼 토막": slider_local().translate((t["B"][0], t["B"][1], 0.0)),
    }


def all_solids(t):
    d = movers(t)
    d.update(statics())
    return d


# 맞닿아 움직이거나 끼워진 짝: 놀음 여유 셈에서만 뺌(겹침 검사에는 모두 넣음)
JOINTS = {frozenset(p) for p in [
    ("받침판", "원판"), ("굴대 빗장", "원판"), ("굴대 꼬치", "원판"), ("원판", "연결봉"), ("원판", "손잡이 꼬치"), ("연결봉", "손잡이 꼬치"), ("연결봉", "손잡이 고리"),
    ("손잡이 꼬치", "손잡이 고리"), ("원판", "손잡이 고리"), ("연결봉", "벨 크랭크"), ("벨 크랭크", "마개 꼬치"), ("연결봉", "마개 꼬치"), ("연결봉", "마개 고리"), ("벨 크랭크", "마개 고리"),
    ("마개 꼬치", "마개 고리"), ("받침판", "벨 크랭크"), ("벨 크랭크", "매단 막대"), ("매단 막대", "미끄럼 토막"), ("받침판", "미끄럼 토막")]}


def overlaps(d):
    keys = list(d)
    worst, who = 0.0, ""
    for i in range(len(keys)):
        for j in range(i + 1, len(keys)):
            if keys[i] == "뒤판" and keys[j] == "바닥판":      # 무대끼리(뒤판이 바닥판 홈에 꽂힘)
                continue
            v = hit(d[keys[i]], d[keys[j]])
            if v > worst:
                worst, who = v, f"{keys[i]}~{keys[j]}"
    return worst, who


@lru_cache(None)
def nominal_overlaps():
    worst, who, n = 0.0, "", 0
    for a in range(0, 360, 10):
        v, w = overlaps(all_solids(kin(math.radians(a))))
        n += 1
        if v > worst:
            worst, who = v, f"{w}(크랭크 {a}도)"
    return worst, who, n


# ═════════════════ 놀음 ═════════════════
CLR_J = dict(O=CLR, A=CLR, T=CLR, P=CLR, E=CLR, B=CLR, G=RG)


def _notch_slack(which, ang):
    """열쇠 홈이 있는 구멍에서 핀이 ang(도, 구멍 부품에서 잰 각) 쪽으로 갈 수 있는 거리. 구멍 모양에서 잼(홈 쪽으로는 핀이 홈 입구에 조금 더 들어감)"""
    r, notch = {"P": (SHAFT_P, P_NOTCH), "E": (PIN_E, E_NOTCH), "B": (PIN_B, B_NOTCH)}[which]
    solid = circ(r + 6.0).difference(key_hole(r, notch))
    lo, hi = 0.0, 1.0
    for _ in range(14):
        m = (lo + hi) / 2
        if solid.intersection(circ(r, (m * math.cos(ang * DEG), m * math.sin(ang * DEG)))).area > 1e-3:
            hi = m
        else:
            lo = m
    return lo


NOTCH_MORE = _notch_slack("E", E_NOTCH) - CLR                # 홈 쪽으로 더 노는 양


def _worst_off(ph, sgn):
    """토막이 sgn 쪽(위 +1, 아래 -1)으로 가장 멀리 가게 마디마다 틈을 준 어긋남"""
    h, off = 1e-4, {}
    for j, c in CLR_J.items():
        if j == "G":                                       # 레일은 옆으로만 놂
            d = kin(ph, {j: (h, 0.0)})["B"][1] - kin(ph, {j: (-h, 0.0)})["B"][1]
            off[j] = (math.copysign(c, d * sgn), 0.0)
            continue
        g = [(kin(ph, {j: u})["B"][1] - kin(ph, {j: (-u[0], -u[1])})["B"][1]) / (2 * h) for u in ((h, 0.0), (0.0, h))]
        n = math.hypot(*g) or 1.0
        if j in ("P", "E", "B"):                           # 구멍 부품에서 본 핀의 쪽(몸이 가는 쪽의 반대. 토막 핀은 막대 눈이 핀에서 비켜남)
            t0 = kin(ph)
            body = t0["lev"] if j == "P" else t0["han"]
            c = _notch_slack(j, math.degrees(math.atan2(-sgn * g[1], -sgn * g[0]) - body))
        off[j] = (sgn * c * g[0] / n, sgn * c * g[1] / n)
    return off


@lru_cache(None)
def play_curves(step=2):
    """크랭크 각마다 토막 핀 높이: (각, 제자리, 가장 위, 가장 아래)"""
    return [(a, kin(a * DEG)["B"][1], kin(a * DEG, _worst_off(a * DEG, 1))["B"][1], kin(a * DEG, _worst_off(a * DEG, -1))["B"][1]) for a in range(0, 360, step)]


@lru_cache(None)
def backlash():
    """[(크랭크 각, 손잡이를 붙잡았을 때 토막이 노는 폭 mm, 토막을 붙잡았을 때 손잡이가 헛도는 각 도)].
    헛도는 각 = 토막 높이를 제자리에 두고 「가장 위」 곡선과 「가장 아래」 곡선이 그 높이를 지나는 두 크랭크 각의 차(되돌아서는 자리 둘레는 999)"""
    c = play_curves()
    n, st = len(c), c[1][0] - c[0][0]
    rows = []
    for i, (a, y, up, dn) in enumerate(c):
        span = []
        for k in (2, 3):
            best = {}
            for sg in (1, -1):
                for m in range(0, 25):
                    u, v = c[(i + sg * m) % n][k] - y, c[(i + sg * (m + 1)) % n][k] - y
                    if u * v <= 0 and u != v:
                        best[sg] = sg * (m + u / (u - v)) * st
                        break
            span.append(min(best.values(), key=abs) if best else None)
        rows.append((a, up - dn, abs(span[0] - span[1]) if None not in span and span[0] * span[1] <= 0 else 999.0))
    return rows


def movers_off(t, off):
    """어긋남 off 를 준 자세의 입체(핀이 구멍 속에서 그만큼 비켜남)"""
    g = lambda k: off.get(k, (0.0, 0.0))   # noqa: E731
    d = movers(t)
    d["연결봉"] = _place(cou_local(), t["cou"] / DEG, t["A"][0] + g("A")[0], t["A"][1] + g("A")[1])
    d["매단 막대"] = _place(han_local(), t["han"] / DEG, t["E"][0] + g("E")[0], t["E"][1] + g("E")[1])
    return d


@lru_cache(None)
def play_solid():
    """놀음 셈을 실제 입체로 확인: 틈을 거의 다 쓴 자세(0.95배)에서는 부품·고리끼리 겹침이 0, 틈보다 더 간 자세(1.3배)에서는 마디 일곱이 모두 파고듦.
    돌려줌: (겹침 최대, 어디, 1.3배에서 파고든 부피의 최솟값, 입체에서 잰 토막 폭 최댓값과 셈의 차)"""
    joints = (("O", "받침판", "원판"), ("A", "원판", "연결봉"), ("T", "벨 크랭크", "연결봉"), ("P", "받침판", "벨 크랭크"), ("E", "벨 크랭크", "매단 막대"), ("B", "매단 막대", "미끄럼 토막"), ("G", "받침판", "미끄럼 토막"))
    st = statics()
    worst, who, bite, dif = 0.0, "", 1e9, 0.0
    for a in range(0, 360, 30):
        tops = []
        for sg in (1, -1):
            off = _worst_off(a * DEG, sg)
            o1 = {k: (0.95 * v[0], 0.95 * v[1]) for k, v in off.items()}
            t = kin(a * DEG, o1)
            d = movers_off(t, o1)
            tops.append(d["미끄럼 토막"].bounding_box()[4])
            for p, q in itertools.combinations(("원판", "연결봉", "벨 크랭크", "매단 막대", "미끄럼 토막", "받침판", "굴대 빗장", "굴대 꼬치"), 2):
                v = hit(d.get(p) or st[p], d.get(q) or st[q])
                if v > worst:
                    worst, who = v, f"{p}~{q}(크랭크 {a}도)"
            o2 = {k: (1.3 * v[0], 1.3 * v[1]) for k, v in off.items()}
            d = movers_off(kin(a * DEG, o2), o2)
            bite = min([bite] + [hit(d.get(p) or st[p], d.get(q) or st[q]) for _, p, q in joints])
            tops.append(t["B"][1])
        dif = max(dif, abs((tops[0] - tops[2]) - (tops[1] - tops[3])))
    return worst, who, bite, dif


# ═════════════════ 원판이 앞으로 빠지지 않음 ═════════════════
@lru_cache(None)
def disc_hold():
    """입체를 실제로 움직임: 원판을 앞으로 당기면 빗장에, 빗장을 앞으로 밀면 굴대 통의 비탈 홈에, 빗장을 옆으로 밀면 굴대 꼬치에 걸림(한 바퀴 12자세).
    돌려줌: (놀음만큼 갔을 때 겹침, 원판이 0.3 더 가서 10 까지 갈 때 빗장과 겹침의 최솟값, 빗장이 0.2 더 가서 1.8 까지 갈 때 받침판과의 최솟값, 빗장이 옆으로 0.4~3 갈 때 꼬치와의 최솟값)"""
    st = statics()
    bar, base, sk = st["굴대 빗장"], st["받침판"], st["굴대 꼬치"]
    up = lambda m, z: m.translate((0.0, 0.0, float(z)))   # noqa: E731
    free, d1 = hit(up(bar, BAR_UP - 0.02), base), 1e9
    for a in range(0, 360, 30):
        w = _place(disc_local(), a, *O)
        free = max(free, hit(up(w, DISC_FWD - 0.02), up(bar, BAR_UP)), hit(up(w, DISC_FWD - 0.02), base))
        d1 = min([d1] + [hit(up(w, DISC_FWD + z), up(bar, BAR_UP)) for z in (0.3, 1.0, 2.0)])
    d2 = min(hit(up(bar, BAR_UP + z), base) for z in (0.2, 0.6, 1.2, 1.8))
    d3 = min(hit(bar.translate((sg * x, 0.0, 0.0)), sk) for sg in (1, -1) for x in (0.4, 1.0, 2.0, 3.0))
    return free, d1, d2, d3


def bar_force(r_front):
    """손 10 뉴턴이 원판을 가장 나쁘게 기울일 때 빗장이 받는 힘(뒤는 받침판 가장자리, 앞은 빗장의 r_front 자리에 닿음). 앞으로 당기는 몫과 옆으로 미는 몫이 가장 나쁘게 섞인 방향"""
    pull = HAND * (CR + BEAM_HW) / (BEAM_HW + r_front)
    push = HAND * (Z_HAND - (W0 + TUBE_TOP) / 2) / (BEAM_HW + r_front)
    return math.hypot(pull, push)


def section_props(poly):
    """단면의 (넓이, 가운데 높이, 관성 모멘트, 아래쪽·위쪽 단면 계수). GLM 이 짠 함수(네모·원으로 대조해 씀)"""
    c = np.asarray(orient(poly).exterior.coords, dtype=float)
    x, y = c[:-1, 0], c[:-1, 1]
    xn, yn = c[1:, 0], c[1:, 1]
    cr = x * yn - xn * y
    area = cr.sum() / 2.0
    cy = ((y + yn) * cr).sum() / 6.0 / area
    ixx = ((y * y + y * yn + yn * yn) * cr).sum() / 12.0 - area * cy * cy
    return area, cy, ixx, ixx / (cy - y.min()), ixx / (y.max() - cy)


@lru_cache(None)
def bar_stress():
    """(굴대 통 끝 두 뿔 뿌리, 빗장 휨). 뿔은 한쪽이 힘을 다 받고, 비탈이 바깥으로 벌리는 몫까지 더함"""
    seg = circ(TUBE_R).intersection(box(-20.0, SLOT_HW, 20.0, 20.0))
    ar, cy, _, wl, _ = section_props(seg)
    n1 = bar_force(CAP_HW)
    horn = n1 / ar + n1 * (math.tan(CONE * DEG) * (CAP0 + CAP_T + BAR_UP - SLOT0) + cy - CAP_HW) / wl
    n2 = bar_force(CAP_R)
    xe = math.sqrt(TUBE_R ** 2 - SLOT_HW ** 2)             # 뿔이 빗장을 누르는 끝
    m = n2 * (CAP_R - xe)
    solid, holed = 2 * CAP_HW * CAP_T ** 2 / 6, (2 * CAP_HW - K.FIT_D) * CAP_T ** 2 / 6
    return horn, max(m / solid, m * TUBE_R / (xe + TUBE_R) / holed), n1


# ═════════════════ 빨리 돌리기·치우친 손 힘 ═════════════════
@lru_cache(None)
def fast_load():
    """1초에 두 바퀴로 돌릴 때 토막에 걸린 셈 치는 짐(뉴턴): 원판을 뺀 움직이는 부품을 꽉 찬 무게로 모두 토막에 얹고, 무게와 토막의 가장 큰 빨라짐을 더함. (짐, 무게 그램, 빨라짐 m/s2)"""
    s, w = sweep(), 4 * math.pi
    dph = 2 * math.pi / len(s)
    ys = np.array([t["B"][1] for t in s])
    acc = float(np.abs(np.roll(ys, -1) - 2 * ys + np.roll(ys, 1)).max()) / dph ** 2 * w * w / 1000.0
    d = movers(s[0])
    g = sum(float(d[k].volume()) for k in d if k != "원판") * 1.24e-3
    return g / 1000.0 * (9.81 + acc), g, acc


def side_arm(z):
    """손가락 하나가 높이 z 에서 옆으로만 밀 때, 마찰 계수 1 마다 손 힘 1 뉴턴이 만드는 막는 돌림힘(mm). 원판은 미는 쪽으로 기울어 구멍 앞끝(허브 윗면)이 굴대 통에 닿음.
    그 높이에서 잰 기울이는 힘을 받침판(뒤)과 빗장(앞)이 짝으로 받고, 그 마찰은 기울이는 힘 곱하기 마찰(닿는 반지름과 상관없음). 굴대 통 옆면 마찰을 더함"""
    return (z - TUBE_TOP) + TUBE_R + CLR


def side_push(z, mu):
    """옆으로만 밀 때 원판을 돌리는 데 남는 돌림힘(뉴턴밀리미터)"""
    return HAND * (CR - mu * side_arm(z))


def side_lock(z):
    """옆으로만 밀 때 잠기기 시작하는 마찰 계수"""
    return CR / side_arm(z)


# ═════════════════ 기울기를 실제 입체로 ═════════════════
def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(라디안)만큼 기울임"""
    t = th / DEG
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((t, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


@lru_cache(None)
def tilt_gaps():
    """원판(손잡이와 함께)과 벨 크랭크(마개와 함께)를 구멍 틈만큼 여덟 방향으로 실제로 기울여, 맞닿아 움직이는 짝 밖의 부품과 레일까지 가장 가까운 거리. [(거리, 무엇, 각)]"""
    st = statics()
    rail = along_y(RAIL_LF, RAIL_Y0, RAIL_YL).translate((GX, 0.0, 0.0)) + along_y(RAIL_R, RAIL_Y0, RAIL_YR).translate((GX, 0.0, 0.0))
    groups = ((("원판", "손잡이 꼬치", "손잡이 고리"), disc_tilt(), (*O, (W0 + TUBE_TOP) / 2)),
              (("벨 크랭크", "마개 꼬치", "마개 고리"), 2 * CLR / (HUB_TOP - W0), (*P, (W0 + HUB_TOP) / 2)))
    out = []
    for names, th, c in groups:
        best = (1e9, "", 0)
        for a in range(0, 360, 20):
            d = movers(kin(a * DEG))
            oth = {k: m for k, m in {**d, **st, "레일": rail}.items() if k not in names}
            for az in range(0, 360, 45):
                for n in names:
                    m = tilt_solid(d[n], th, az, c)
                    for k, q in oth.items():
                        if frozenset((n, k)) in JOINTS or not _bb_hit(m, q, 3.0):
                            continue
                        g = float(m.min_gap(q, 3.0))
                        if g < best[0]:
                            best = (g, f"{n}~{k}", a)
        out.append((*best, th / DEG))
    return out


def disc_tilt():
    """원판이 굴대 통 위에서 가장 많이 기우는 각(라디안): 구멍 틈과, 뒤는 받침판 가장자리(반지름 BEAM_HW)·앞은 빗장 옆 가장자리(반폭)에 닿을 때까지 중 작은 값"""
    return min(2 * CLR / (TUBE_TOP - W0), (W0 - Z_BASE + DISC_FWD) / (BEAM_HW + CAP_HW))


def _deltas():
    """부품마다 놀음으로 움직일 수 있는 가장 큰 거리(mm): (옆, 앞, 뒤). 받치는 부품이 움직인 만큼 더함"""
    tw = disc_tilt()
    tb = 2 * CLR / (HUB_TOP - W0)
    d = {k: (0.1, 0.1, 0.1) for k in STATIC}
    d["뒤판"] = d["바닥판"] = (0.0, 0.0, 0.0)
    ro = CR + BOSS_R
    d["굴대 빗장"] = (0.3, BAR_UP, 0.1)
    d["원판"] = (CLR + tw * (Z_L[1] - W0), DISC_FWD + tw * ro, W0 - Z_BASE)
    d["손잡이 꼬치"] = (CLR + tw * (TIP - W0), d["원판"][1], d["원판"][2])
    d["손잡이 고리"] = d["손잡이 꼬치"]
    rb = ROC + BOSS_R
    d["벨 크랭크"] = (CLR + tb * (Z_L[1] - W0), 0.4 + tb * rb, W0 - Z_BASE)
    d["마개 꼬치"] = d["마개 고리"] = (CLR + tb * (EB0 + SK_CAP - W0), d["벨 크랭크"][1], d["벨 크랭크"][2])
    roll = 2 * CLR / (Z_H[1] - Z_H[0])
    roll_l = 2 * CLR / (PIN_TOP + 0.4 - Z_L[0])               # 연결봉 구멍이 핀을 무는 길이
    lift = RG / math.cos(LIP * DEG) + (SL0 - Z_BASE)
    ty = lift / (min(RAIL_YL - (kin_stats()["yhi"] + SL_Y[0]), 1e9)) * 1.0
    yaw = 2 * RG / (RAIL_YL - (kin_stats()["yhi"] + SL_Y[0]))
    d["미끄럼 토막"] = (RG + yaw * 40.0, lift + ty * 30.0, SL0 - Z_BASE)
    d["연결봉"] = (CLR + max(d["원판"][0], d["벨 크랭크"][0]), 0.4 + max(d["원판"][1], d["벨 크랭크"][1]) + roll_l * EYE_R, 0.4 + max(d["원판"][2], d["벨 크랭크"][2]))
    d["매단 막대"] = (CLR + NOTCH_MORE + max(d["벨 크랭크"][0], d["미끄럼 토막"][0]), 0.4 + max(d["벨 크랭크"][1], d["미끄럼 토막"][1]) + roll * EYE_H,
                  Z_H[0] - SH_H + max(d["벨 크랭크"][2], d["미끄럼 토막"][2]))
    return d


@lru_cache(None)
def play_margins():
    """맞닿아 움직이는 짝 밖의 모든 쌍, 한 바퀴 10도마다(n145 와 같은 셈). 가장 빠듯한 셋"""
    dl = _deltas()
    best = {}
    for a in range(0, 360, 10):
        d = all_solids(kin(math.radians(a)))
        names = list(d)
        for i, p in enumerate(names):
            for q in names[i + 1:]:
                if frozenset((p, q)) in JOINTS or (p in STATIC and q in STATIC) or not _bb_hit(d[p], d[q], 8.0):
                    continue
                g = float(d[p].min_gap(d[q], 8.0))
                if g >= 8.0:
                    continue
                bp, bq = d[p].bounding_box(), d[q].bounding_box()
                over = min(bp[3], bq[3]) - max(bp[0], bq[0]) > 0 and min(bp[4], bq[4]) - max(bp[1], bq[1]) > 0 and \
                    K.D.man_project(d[p]).intersection(K.D.man_project(d[q])).area > 0.5
                if over:
                    lo, hi = (p, q) if bp[2] + bp[5] < bq[2] + bq[5] else (q, p)
                    need = dl[lo][1] + dl[hi][2]
                else:
                    need = dl[p][0] + dl[q][0]
                m = g - need
                if m < best.get((p, q), (1e9,))[0]:
                    best[(p, q)] = (m, g, need, a)
    return sorted(best.items(), key=lambda kv: kv[1][0])[:4], dl


# ═════════════════ 귀 ═════════════════
@lru_cache(None)
def ear_report():
    """귀 셋: 끼우는 각에서 상대 판에 걸리는 넓이(0 이어야 함), 일하는 한 바퀴 내내(그리고 조립하며 돌리는 동안) 덮는 넓이의 최솟값(mm²)"""
    s = sweep()[::4]
    cov = lambda e, pl: e.intersection(pl).area   # noqa: E731
    rot = lambda g, deg: affinity.rotate(g, deg, origin=(0, 0))   # noqa: E731
    hub = circ(HUB_BR).difference(key_hole(SHAFT_P, P_NOTCH))
    ep = ear_plan(SHAFT_P, P_KEY)
    e1 = circ(EYE_H).difference(key_hole(PIN_E, E_NOTCH))
    ee = ear_plan(PIN_E, E_KEY)
    e2 = circ(EYE_H).difference(key_hole(PIN_B, B_NOTCH))
    eb = ear_plan(PIN_B, B_KEY)
    k = KEY_POSE
    out = {
        "받침점 굴대": (cov(ep, rot(hub, LEV_KEY)), min(cov(ep, rot(hub, t["lev"] / DEG)) for t in s)),
        "옆 팔 핀": (cov(ee, rot(e1, E_REL)), min([cov(ee, rot(e1, (t["han"] - t["lev"]) / DEG)) for t in s] + [cov(ee, rot(e1, k["han"] / DEG - LEV_KEY))])),
        "토막 핀": (cov(eb, rot(e2, k["han"] / DEG)), min(cov(eb, rot(e2, t["han"] / DEG)) for t in s)),
    }
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
disc_make = lru_cache(None)(lambda: _flat(disc_local()))
cap_make = lru_cache(None)(lambda: _flat(cap_local()))
bell_make = lru_cache(None)(lambda: _flat(bell_local()))
cou_make = lru_cache(None)(lambda: _flat(cou_local()))
han_make = lru_cache(None)(lambda: _flat(han_local()))
slider_make = lru_cache(None)(lambda: _flat(slider_local()))

PARTS = [
    dict(file="157-base.stl", label="받침판(원판 굴대 통, 벨 크랭크 굴대와 귀, 레일 둘 한 몸)", count=1, make=base_make,
         pose="뒤판에 닿는 면을 바닥에 놓고 굴대가 위로 서게 뽑아요. 레일 턱과 귀 밑면이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="157-disc.stl", label="원판(크랭크 핀과 손잡이 구멍 한 몸)", count=1, make=disc_make,
         pose="뒷면을 바닥에 놓고 크랭크 핀이 위로 서게 뽑아요"),
    dict(file="157-bar.stl", label="굴대 빗장(문빗장처럼 가로질러 원판을 막는 작은 막대)", count=1, make=cap_make, pose="납작하게 놓고 뽑아요"),
    dict(file="157-bell.stl", label="벨 크랭크(ㄴ자로 꺾인 지레, 핀 둘과 귀 한 몸)", count=1, make=bell_make,
         pose="뒷면을 바닥에 놓고 핀 둘이 위로 서게 뽑아요"),
    dict(file="157-rod.stl", label="연결봉(양쪽 끝 모양이 같은 막대)", count=1, make=cou_make,
         pose="납작한 면을 바닥에 놓고 볼록한 두 끝이 위를 보게 뽑아요. 구멍 속 천장이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="157-hanger.stl", label="매단 막대(열쇠 홈 구멍 둘)", count=1, make=han_make, pose="납작하게 놓고 뽑아요"),
    dict(file="157-slider.stl", label="미끄럼 토막(핀과 귀 한 몸)", count=1, make=slider_make, pose="넓은 면을 바닥에 놓고 핀이 위로 서게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_HAN, count=1, use="손잡이(연결봉 왼쪽 구멍을 지나 크랭크 핀 속 끝까지)", at=[]),
    dict(len=SK_O, count=1, use="원판 굴대 꼬치(빗장과 굴대 통 속을 지나 뒤판에)", at=[H_O]),
    dict(len=SK_CAP, count=1, use="마개(연결봉 오른쪽 구멍을 지나 위 팔 끝 핀 속 끝까지)", at=[]),
    dict(len=SK_AN, count=len(H_ANCH), use="받침판 꼬치(받침판을 지나 뒤판에)", at=list(H_ANCH)),
]
RINGS = {2: 2, 4: 0}
BUY = []

# ═════════════════ 응력 ═════════════════
Z_HAND = HB0 + SK_HAN - FING_L / 2                 # 손가락이 미는 높이(꼬치 끝 15 mm 의 가운데)


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def section_width(plan, c, r_off, ang_deg):
    """판 위 점 c 에서 ang_deg 쪽으로 r_off 떨어진 곳을 직각으로 자른 폭. GLM 이 짠 함수(검토해 줄여 씀)"""
    from shapely.geometry import LineString
    a = math.radians(ang_deg)
    p = Point(c[0] + r_off * math.cos(a), c[1] + r_off * math.sin(a))
    ux, uy = -math.sin(a) * 400.0, math.cos(a) * 400.0
    cut = LineString([(p.x - ux, p.y - uy), (p.x + ux, p.y + uy)]).intersection(plan)
    return next((g.length for g in getattr(cut, "geoms", (cut,)) if g.distance(p) < 1e-6), 0.0)


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계). 마디 힘은 hold_cases 의 자세마다 방향 그대로, 손잡이 손 10 N 은 가장 나쁜 쪽으로 더함"""
    fit = K.FIT_D
    w_o, w_p = _w(2 * TUBE_R, fit), _w(2 * SHAFT_P)
    mo = mp_ = tarm = sarm = rail = 0.0
    side, top, _ = bell_plans()
    z_t, z_s = (W0 + T_TOP) / 2, (W0 + W1) / 2
    wt = section_width(top, (0.0, 0.0), HUB_BR, M_BEND)
    ws = section_width(side, (0.0, 0.0), HUB_BR, 0.0)
    ht, hs = T_TOP - W0, W1 - W0
    for i, mu, dirn, qm, q, s in hold_cases():
        a, b = np.array(s["T"]) * q, np.array(s["B"]) * q
        mo = max(mo, float(np.hypot(*a)) * (ZL_ - Z_BASE))
        mp_ = max(mp_, float(np.hypot(*(a * (ZL_ - Z_BASE) - b * (ZH_ - Z_BASE)))))
        t = s["t"]
        for f, z, L, w, h, end, kind in ((a, ZL_ - z_t, ROC, wt, ht, "T", 0), (b, ZH_ - z_s, ARM, ws, hs, "E", 1)):
            u = np.array([t[end][0] - t["P"][0], t[end][1] - t["P"][1]]) / L
            fl, fn = abs(float(f @ u)), abs(float(f[0] * u[1] - f[1] * u[0]))
            sg = fl / (w * h) + fn * (L - HUB_BR) / (h * w * w / 6) + fl * z / (w * h * h / 6) + fn * z / (w * h * h / 6)
            if kind:
                sarm = max(sarm, sg)
            else:
                tarm = max(tarm, sg)
        sd, yaw, pit, rol = (x * q for x in slider_parts(t["B"][1], s["B"][0], s["B"][1], mu))
        rail = max(rail, (LAM * (pit + rol) * (W1 - Z_BASE) + (sd + yaw) * (Z_SIDE - Z_BASE)) / (2 * (W1 - Z_BASE) * RAIL_W ** 2 / 6))
    h = hold_forces()
    mh = HAND * (Z_HAND - Z_BASE)
    wid = 2 * BEAM_HW
    w_eo = min([wid] + [section_width(base_plan(), O, TUBE_R, a) for a in (0, 90, 270)])
    w_ep = min([wid] + [section_width(base_plan(), P, SHAFT_P, a) for a in (0, 90, 180, 270)])
    zs = _w(K.SKEWER_D)
    return [
        ("원판 굴대 통 뿌리", (mo + mh) / w_o, LIM_X),
        ("크랭크 돋을 뿌리", (h["A"] * (ZL_ - W1) + HAND * (Z_HAND - W1)) / _w(2 * BOSS_R, fit), LIM_X),
        ("크랭크 핀 뿌리", (h["A"] * (ZL_ - SH) + HAND * (Z_HAND - SH)) / _w(2 * PIN_A, fit), LIM_X),
        ("벨 크랭크 굴대 뿌리", mp_ / w_p, LIM_X),
        ("위 팔 끝 돋을 뿌리", h["A"] * (ZL_ - T_TOP) / _w(2 * BOSS_R), LIM_X),
        ("위 팔 끝 핀 뿌리", h["A"] * (ZL_ - SH) / _w(2 * PIN_T, fit), LIM_X),
        ("옆 팔 핀·토막 핀 뿌리", h["E"] * (ZH_ - SH_H) / _w(2 * PIN_E), LIM_X),
        ("레일 뿌리", rail, LIM_X),
        ("귀(앞으로 10 뉴턴으로 잡아당겨 지렛대로 20 뉴턴)", 20.0 * EAR_OUT / (EAR_W * (EAR_OUT * math.tan(CONE * DEG) + 1.0) ** 2 / 6), LIM_X),
        ("받침판 판(원판 굴대 둘레)", (mo + mh) / (w_eo * Z_BASE ** 2 / 6), LIM_P),
        ("받침판 판(벨 크랭크 굴대 둘레)", mp_ / (w_ep * Z_BASE ** 2 / 6), LIM_P),
        ("벨 크랭크 위 팔", tarm, LIM_P),
        ("벨 크랭크 옆 팔", sarm, LIM_P),
        ("연결봉 눈 벽(당김, 굽은 벽이라 2.5배)", 2.5 * h["A"] / (2 * (EYE_R - PIN_A - CLR) * (PIN_TOP - Z_L[0])), LIM_P),
        ("매단 막대 눈 벽(당김, 2.5배)", 2.5 * h["E"] / (2 * (EYE_H - PIN_E - CLR) * (Z_H[1] - Z_H[0])), LIM_P),
        ("굴대 통 끝 빗장 홈 뿔", bar_stress()[0], LIM_X),
        ("굴대 빗장 휨", bar_stress()[1], LIM_P),
        ("손잡이 꼬치 휨", HAND * (Z_HAND - Z_L[1]) / zs, LIM_SK),
    ]


def buckle():
    ii = COU_W * (Z_L[1] - Z_L[0]) ** 3 / 12.0
    return math.pi ** 2 * 2000.0 * ii / COU ** 2


# ═════════════════ 받침판 꼬치 뽑힘(n134 의 peg_pull_multi 그대로) ═════════════════
def peg_pull_multi(poly, pegs, loads):
    """판은 뒤판에 납작이 대여 있고 꼬치만 판을 붙잡음(뽑는 힘만). loads = [((x, y, z), (Fx, Fy, Fz))] 가 함께 걸릴 때
    판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 하면 꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 최댓값과 그 변"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F in loads)
    best = (Fz / len(pegs) if Fz > 0 else 0.0, "앞으로 곧게")
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(p, float) - a, np.array(F, float)))) for p, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(x * x for x in ds)
        T = M * max(ds) / den if den > 0 else float("inf")
        if T > best[0]:
            best = (T, f"변 {k}")
    return best


@lru_cache(None)
def anchor_pull():
    """손잡이 손 10 N(비스듬한 쪽까지 26 방향, 12 자세) 만 / 토막을 손으로 HOLD 까지 붙잡은 채(위·아래) / 토막 핀·벨 크랭크 끝을 앞으로 10 N 당김"""
    plan = base_plan().simplify(0.2)
    pegs = [K.hole(h) for h in (H_O,) + H_ANCH]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {"손잡이만": 0.0, "토막을 붙잡고 손잡이를 돌림": 0.0, "벨 크랭크·토막을 앞으로 당김": 0.0}
    for k in range(12):
        t = kin(2 * math.pi * k / 12)
        for dv in dirs:
            hand = ((*t["A"], Z_HAND), tuple(HAND * x for x in dv))
            out["손잡이만"] = max(out["손잡이만"], peg_pull_multi(plan, pegs, [hand])[0])
            for s in (1, -1):
                hold = ((*t["B"], ear_top(Z_EAR_H)), (0.0, s * HOLD, 0.0))
                out["토막을 붙잡고 손잡이를 돌림"] = max(out["토막을 붙잡고 손잡이를 돌림"], peg_pull_multi(plan, pegs, [hand, hold])[0])
        for p in (t["B"], t["E"], t["T"]):
            v = peg_pull_multi(plan, pegs, [((*p, 20.0), (0.0, 0.0, HAND))])[0]
            out["벨 크랭크·토막을 앞으로 당김"] = max(out["벨 크랭크·토막을 앞으로 당김"], v)
    return out


# ═════════════════ 손가락·끼임 ═════════════════
@lru_cache(None)
def finger_scan():
    best, who = 1e9, ""
    tip = HB0 + SK_HAN
    for a in range(0, 360, 10):
        t = kin(math.radians(a))
        fz = _cyl(FING_D / 2, tip - FING_L, tip, *t["A"], 48)
        for k, m in all_solids(t).items():
            if k == "손잡이 꼬치":
                continue
            g = float(fz.min_gap(m, 40.0))
            if g < best:
                best, who = g, k
    return best, who, tip


@lru_cache(None)
def _plans():
    pj = lambda m: K.D.man_project(m).simplify(0.1)   # noqa: E731
    return dict(disc=pj(disc_local()), bell=pj(bell_local()), cou=pj(cou_local()), han=pj(han_local()), sl=pj(slider_local()))


def _front(t):
    pl = _plans()
    rot = lambda g, a, c: affinity.translate(affinity.rotate(g, a / DEG, origin=(0, 0)), *c)   # noqa: E731
    fr = {"원판": rot(pl["disc"], t["phi"], t["O"]), "벨 크랭크": rot(pl["bell"], t["lev"], t["P"]), "연결봉": rot(pl["cou"], t["cou"], t["A"]),
          "매단 막대": rot(pl["han"], t["han"], t["E"]), "미끄럼 토막": affinity.translate(pl["sl"], *t["B"]),
          "손잡이": circ(K.RING_OD / 2, t["A"], 32), "마개 고리": circ(K.RING_OD / 2, t["T"], 32),
          "벨 크랭크 가운데 통": circ(HUB_BR, P), "굴대 빗장": circ(CAP_R, O),
          "레일": unary_union([box(GX - RAIL_XO, RAIL_Y0, GX - RAIL_XO + RAIL_W + 2.5, RAIL_YL), box(GX + RAIL_XO - RAIL_W - 2.5, RAIL_Y0, GX + RAIL_XO, RAIL_YR)]),
          "바닥판": box(K.BOARD_X[0], 0.0, K.BOARD_X[1], K.BASE_TOP)}
    for h, n in PEG_NAMES.items():
        fr[n] = circ(K.SKEWER_D / 2, K.hole(h), 24)
    return fr


@lru_cache(None)
def pinch():
    """손가락(지름 16)이 끼는 틈(n130·n145 와 같은 셈): 앞에서 본 두 부품 사이 거리가 한 바퀴 동안 CLOSE_NEED 아래로 닫히는 쌍마다 (가, 나, 가장 좁은 틈, 가장 넓은 틈, 틈 12 에서 누르는 힘).
    누르는 힘 = 손 돌림힘 ÷ (틈이 줄어드는 빠르기, mm/rad). 핀으로 이어진 짝은 핀 둘레 반지름 11 을 뺌"""
    n = 360
    ts = [kin(2 * math.pi * i / n) for i in range(n)]
    fr = [_front(t) for t in ts]
    mov = ["원판", "벨 크랭크", "연결봉", "매단 막대", "미끄럼 토막", "손잡이", "마개 고리"]
    fixed = ["벨 크랭크 가운데 통", "굴대 빗장", "레일", "바닥판"] + list(PEG_NAMES.values())
    jo = {("원판", "연결봉"): "A", ("원판", "손잡이"): "A", ("연결봉", "손잡이"): "A", ("벨 크랭크", "연결봉"): "T", ("연결봉", "마개 고리"): "T", ("벨 크랭크", "마개 고리"): "T",
          ("벨 크랭크", "매단 막대"): "E", ("매단 막대", "미끄럼 토막"): "B"}
    skip = {("벨 크랭크", "벨 크랭크 가운데 통"), ("원판", "굴대 빗장"), ("미끄럼 토막", "레일")}     # 한 몸이거나 늘 겹쳐 도는 짝
    out = []
    for i, a in enumerate(mov):
        for b in mov[i + 1:] + fixed:
            if (a, b) in skip:
                continue
            j = jo.get((a, b))
            g = []
            for k in range(n):
                ga, gb = fr[k][a], fr[k][b]
                if j:
                    c = circ(11.0, ts[k][j], 24)
                    ga, gb = ga.difference(c), gb.difference(c)
                g.append(float(ga.distance(gb)) if not (ga.is_empty or gb.is_empty) else 99.0)
            if min(g) >= CLOSE_NEED or max(g) - min(g) <= 0.5:
                continue
            f12 = 0.0
            if max(g) >= FING_D and min(g) < 12.0:
                for k in range(n):
                    x, y = g[k], g[(k + 1) % n]
                    if (x - 12.0) * (y - 12.0) <= 0 and abs(x - y) > 1e-9:
                        f12 = max(f12, HAND * CR / (abs(x - y) / (2 * math.pi / n)))
            out.append((a, b, min(g), max(g), f12))
    return out


# ═════════════════ 조립 길 ═════════════════
PHI_ASM = 92.86 * DEG           # 판화 자세(옆 팔이 수평)


def _hits(m, others):
    return max([hit(m, o) for o in others] or [0.0])


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, t = statics(), kin(PHI_ASM)
    mv = movers(t)
    out = []
    down = lambda m, oth, z0, step=1.0: max(_hits(m.translate((0.0, 0.0, z)), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    stage = [st["뒤판"], st["바닥판"]]
    out.append(("받침판", down(st["받침판"], stage, 30.0)))
    pegs = [st[n] for n in PEG_NAMES.values()]
    for p in pegs:
        out.append(("꼬치", down(p, stage + [st["받침판"]], 40.0, 2.0)))
    cur = stage + [st["받침판"]] + pegs
    out.append(("원판", down(mv["원판"], cur, 25.0)))
    cur.append(mv["원판"])
    out.append(("굴대 빗장을 왼쪽에서 옆으로", max(_hits(st["굴대 빗장"].translate((-x, 0.0, 0.0)), cur) for x in np.arange(0.0, 30.1, 0.5))))
    cur.append(st["굴대 빗장"])
    out.append(("굴대 꼬치", down(st["굴대 꼬치"], cur, 40.0, 2.0)))
    cur.append(st["굴대 꼬치"])
    kb = KEY_POSE["B"]
    out.append(("토막을 레일 위에서 아래로", max(_hits(slider_local().translate((kb[0], kb[1] + y, 0.0)), cur) for y in np.arange(0.0, 60.1, 2.0))))
    # 책상: 매단 막대를 옆 팔 핀에, 돌리기
    b0 = bell_local()
    out.append(("매단 막대를 옆 팔 핀에(책상)", down(_place(han_local(), E_REL, ARM, 0.0), [b0], 14.0, 0.5)))
    r1 = (KEY_POSE["han"] / DEG) - LEV_KEY
    out.append(("매단 막대 돌리기(책상)", max(hit(_place(han_local(), E_REL + (r1 - E_REL) * k / 40, ARM, 0.0), b0) for k in range(41))))
    # 벨 크랭크 + 막대를 앞에서 밀어 끼우고 내리기
    unit = b0 + _place(han_local(), r1, ARM, 0.0)
    sl = slider_local().translate((kb[0], kb[1], 0.0))
    out.append(("벨 크랭크와 막대를 굴대·토막 핀에", down(_place(unit, LEV_KEY, *P), cur + [sl], 20.0, 0.5)))
    w = 0.0
    l1 = t["lev"] / DEG
    for k in range(61):
        q = pose_lever((LEV_KEY + (l1 - LEV_KEY) * k / 60) * DEG)
        be, ha = _place(b0, q["lev"] / DEG, *P), _place(han_local(), q["han"] / DEG, *q["E"])
        s_ = slider_local().translate((*q["B"], 0.0))
        w = max(w, _hits(be, cur + [ha, s_]), _hits(ha, cur + [s_]), _hits(s_, cur))
    out.append(("옆 팔을 오른쪽으로 내리기", w))
    cur += [mv["벨 크랭크"], mv["매단 막대"], mv["미끄럼 토막"]]
    for k in ("연결봉", "손잡이 꼬치", "손잡이 고리", "마개 꼬치", "마개 고리"):
        out.append((k, down(mv[k], cur, 25.0)))
        cur.append(mv[k])
    return out


# ═════════════════ 학생에게 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


_KS = kin_stats()
CUT_TXT = _cut_text()
_BL = backlash()
LASH_MM = max(b for _, b, _ in _BL)                # 토막이 노는 폭(가장 클 때)
LASH_DEG = min(c for _, _, c in _BL)               # 손잡이가 헛도는 각(토막이 가장 빠른 자리)
SWING = _KS["hi"] - _KS["lo"]

GUIDE = dict(
    principle="벨 크랭크는 ㄴ자로 꺾인 지레예요. 꺾인 자리가 굴대(축이 되는 기둥)에 꽂혀 흔들려요. "
              "원판을 돌리면 크랭크 핀(축에서 비껴난 곳에 박힌 핀)이 원을 그려요. 연결봉이 이 핀과 벨 크랭크의 위 팔을 이어요. "
              f"그래서 원판이 한 바퀴 돌 때 벨 크랭크가 한 번 갔다 와요. 흔들리는 각은 모두 {SWING:.0f}도쯤이에요. "
              f"옆 팔 끝에는 매단 막대가 달려 있어요. 이 막대가 레일 속의 미끄럼 토막을 위아래로 {_KS['stroke']:.0f} mm 움직여요. "
              "도는 움직임이 옆으로 흔들리는 움직임을 거쳐 오르내리는 움직임으로 바뀌어요. "
              "바로 앞 번호 156은 벨 크랭크에 홈을 파서 핀이 미끄러지게 해요. 157은 홈 대신 연결봉을 써요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 얇은 고리(2 mm) {RINGS[2]}개도 준비해요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 레일(토막이 미끄러지는 길)이 오른쪽에 오게 해요. {SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침판 구멍을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. "
        "꼬치가 뒤판 뒤로 2 mm 나오게 밀어요. 왼쪽 굴대 통(원판이 끼워질 굵은 기둥)은 아직 비워 둬요.",
        f"원판을 굴대 통에 끼워요. 굴대 빗장(문빗장처럼 가로질러 막는 막대)을 굴대 통 끝의 홈에 왼쪽에서 밀어 넣어요. 구멍이 가운데에 오면 {SK_O} mm 꼬치를 빗장과 굴대 통 속으로 넣어 {H_O} 구멍에 꽂아요. "
        "꼬치 앞 끝이 굴대 통 끝과 거의 나란해질 때까지 밀어요. 이제 빗장도 원판도 빠지지 않아요. 원판이 술술 도는지 돌려 봐요.",
        "미끄럼 토막을 레일 위쪽 끝에서 아래로 밀어 넣어요. 핀이 앞을 보고, 핀이 토막의 위쪽에 오게 해요. 놓으면 바닥판까지 내려가지만 레일에서 빠지지 않아요.",
        "책상에서 해요. 핀 끝에는 귀(작은 혀)가 있고 막대 구멍에는 열쇠 홈(귀가 지나는 좁은 홈)이 있어요. "
        "매단 막대의 한쪽 구멍을 벨 크랭크 옆 팔 핀에 끼워요. 옆 팔은 귀가 달린 가는 핀이 있는 팔이에요. 막대를 팔 바깥쪽으로 뻗고 위 팔 쪽으로 조금 꺾으면 귀가 홈을 지나요. 끼운 뒤 막대를 위 팔 반대쪽으로 접어요. 이제 빠지지 않아요. 입체 그림은 다음 단계까지 마친 모습이에요.",
        "무대를 뒤로 눕혀요. 그러면 토막을 어디에 두어도 흘러내리지 않아요. 토막을 레일 위쪽으로 올려 둬요. 벨 크랭크의 옆 팔을 위로 세우고 왼쪽으로 조금 더 기울여요. 가운데 구멍의 홈은 굴대의 귀에, 막대 아래 구멍의 홈은 토막 핀의 귀에 맞춰요. "
        "한 손으로 토막을 조금씩 움직여 맞추고, 다른 손으로 벨 크랭크와 막대를 함께 눌러 끼워요. 그다음 옆 팔을 오른쪽으로 눕혀요. 이제 벨 크랭크와 토막은 빠지지 않아요.",
        f"크랭크 핀이 맨 위에 오게 원판을 돌려요. 연결봉의 볼록한 면이 앞을 보게 해요. 연결봉 왼쪽 구멍은 크랭크 핀에, 오른쪽 구멍은 위 팔 끝 핀에 끼워요. "
        f"{SK_CAP} mm 꼬치를 오른쪽 구멍으로 끝까지 밀어 넣어요. 얇은 고리를 끼워요. 고리와 연결봉 사이는 종이 두 장 두께만큼 띄워요.",
        f"{SK_HAN} mm 꼬치를 왼쪽 구멍으로 끝까지 밀어 넣어요. 이 꼬치가 손잡이예요. 얇은 고리를 끼우고 똑같이 종이 두 장 두께만큼 띄워요.",
        f"무대를 다시 세워요. 손잡이를 고리 가까이에서 두 손가락으로 쥐고 천천히 돌려요. 끝만 밀면 원판이 기울어 뻑뻑해져요. 어느 쪽으로 돌려도 돼요. 한 바퀴에 미끄럼 토막이 한 번 올라갔다 내려와요. 핀마다 틈이 있어서 손잡이는 {LASH_DEG:.0f}도쯤 헛돌고 나서 토막을 움직여요. "
        "원판과 벨 크랭크 사이, 토막 위쪽과 벨 크랭크 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["토막이 맨 위에 있을 때와 맨 아래에 있을 때 크랭크 핀은 어디에 있나요? 올라가는 동안과 내려가는 동안 원판이 돈 각은 똑같은가요?",
         "손잡이를 놓고 미끄럼 토막을 손으로 밀어 원판을 돌려 보세요. 어느 자리에서 안 돌아가나요? 그때 크랭크 핀과 연결봉은 어떤 모양으로 놓여 있나요?"],
    simplify=[
        f"길이의 비율은 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 크기만 이 사이트의 다른 번호보다 {SC / 50:.2f}배쯤 키웠어요. 손잡이가 축에서 {CR:.0f} mm 떨어져 손으로 돌리기 쉬워요. "
        f"원판 지름은 {2 * R_D:.0f} mm, 연결봉은 {COU:.0f} mm, 위 팔은 {ROC:.0f} mm, 옆 팔은 {ARM:.0f} mm, 매단 막대는 {ROD:.0f} mm예요.",
        "책의 그림은 두 축 사이가 더 가까워요. 그대로 만들면 원판이 한 바퀴를 못 돌아요. 그래서 3D 설계가 두 축을 더 멀리 떼어 놓았고, 여기서도 그 거리를 따랐어요.",
        "책의 그림에는 매단 막대의 아래쪽이 잘려 있어요. 레일과 미끄럼 토막은 3D 설계에서 더한 것이에요. 여기서는 레일 턱을 비스듬하게 만들어 토막이 앞으로 빠지지 않게 했어요.",
        "3D 설계에서는 매단 막대와 연결봉이 같은 높이에 있어요. 여기서는 매단 막대를 레일 가까이 뒤로 옮겼어요. 토막을 미는 힘이 레일에 가까워야 토막이 비틀려 끼지 않아요.",
        "3D 설계에는 손잡이가 없어요. 여기서는 크랭크 핀 속에 꼬치를 꽂아 손잡이로 써요.",
        f"도는 핀에는 둘레에 틈이 조금씩 있어요. 여섯 곳의 틈과 레일 틈이 모여서 토막은 손잡이를 꽉 잡아도 많게는 {LASH_MM:.0f} mm쯤 놀아요. 움직이는 순서와 거리는 그대로예요.",
    ],
    note="일곱 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 레일 턱과 귀 밑면이 비탈이기 때문이에요. "
         "굴대와 핀에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. "
         "토막을 올리고 내리는 일은 막대가 직접 해요. 무게에 맡기는 곳은 없어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for a in range(0, 360, 10) for m in movers(kin(math.radians(a))).values()] + [base_asm().bounding_box()]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


def _walls():
    out = {}
    for p in PARTS:
        m = p["make"]()
        top, w, z = m.bounding_box()[5], 99.0, 0.25
        while z < top:
            sl = K.D.man_slice(m, z)
            if not sl.is_empty:
                w = min(w, K.min_wall(sl) or 99.0)
            z += 0.5
        out[p["file"]] = w
    return out


@lru_cache(None)
def solid_kin_error():
    """실제 부품 입체의 핀·구멍 가운데 대조: 조립 자세의 입체를 핀 높이에서 잘라, 핀 단면의 가운데와 짝 구멍 단면의 가운데 사이 거리의 최댓값(mm)"""
    def pin_c(m, z, c):
        g = K.D.man_slice(m, z).intersection(circ(6.4, c))
        return g.centroid.coords[0]

    def hole_c(m, z, c, r):
        ring = circ(r + 1.0, c).difference(K.D.man_slice(m, z))
        ring = max(getattr(ring, "geoms", [ring]), key=lambda q: q.area)
        x0, y0, x1, y1 = ring.bounds
        return ring, ((x0 + x1) / 2, (y0 + y1) / 2)
    worst = 0.0
    for a in range(0, 360, 30):
        t = kin(math.radians(a))
        d = movers(t)
        for pin, hole, z, k, r in (("원판", "연결봉", ZL_, "A", PIN_A), ("벨 크랭크", "연결봉", ZL_, "T", PIN_T)):
            c1 = pin_c(d[pin], z, t[k])
            _, c2 = hole_c(d[hole], z, t[k], r + CLR)
            worst = max(worst, math.dist(c1, c2))
        # 열쇠 홈이 있는 구멍은 가운데 대신 핀과 구멍 벽의 틈으로
        for pin, hole, k, r in (("벨 크랭크", "매단 막대", "E", PIN_E), ("미끄럼 토막", "매단 막대", "B", PIN_B)):
            gap = K.D.man_slice(d[pin], ZH_).intersection(circ(6.0, t[k])).distance(K.D.man_slice(d[hole], ZH_))
            worst = max(worst, abs(gap - CLR))
    return worst


def check():
    rows = []
    ks = _KS
    lo_x, hi_x, lo_y, hi_y = extent()
    holes = (H_O,) + H_ANCH
    ok = all(K.name_of(*K.hole(n)) == n for n in holes) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 뒤판 안", ok,
                      f"원판 축 {H_O}, 받침판 꼬치 {'·'.join(H_ANCH)}, 두 축 사이 가로 {D_OP[0]:.2f}·세로 {D_OP[1]:.2f} mm(모델 비율 그대로, 배율 {SC / 50:.3f}). "
                      f"한 바퀴 동안 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})"))
    ref = dict(lo=(-40.37, 0.03), hi=(56.95, 0.03), mu_lo=(35.63, 0.03), mu_hi=(136.19, 0.03), tilt=(16.8, 0.05))
    ok = all(abs(ks[k] - v) <= tol for k, (v, tol) in ref.items()) and abs(ks["stroke"] / SC - 0.683) < 0.001 and ks["turns"] == 2 and abs(kin(PHI_ASM)["lev"] / DEG) < 0.05
    err = solid_kin_error()
    rows.append(K.row("원본과 같은 움직임(설계표 값): 한 바퀴에 벨 크랭크가 한 번 흔들리고 토막이 한 번 오르내림", ok and err < 0.03,
                      f"벨 크랭크 {ks['lo']:.2f}~{ks['hi']:.2f}도(설계표 -40.37~56.95), 연결봉과 위 팔 사이 각 {ks['mu_lo']:.1f}~{ks['mu_hi']:.1f}도(35.6~136.2), 막대 기울기 {ks['tilt']:.1f}도(16.8), "
                      f"토막 행정 {ks['stroke']:.2f} mm(설계표 0.683 곱하기 배율 = {0.683 * SC:.2f}), 방향 바뀜 {ks['turns']}곳. 크랭크 핀 92.86도에서 옆 팔 {kin(PHI_ASM)['lev'] / DEG:.2f}도(판화 자세). "
                      f"실제 부품 입체를 핀 높이에서 잘라 핀과 구멍 자리를 대조한 어긋남 최대 {err:.3f} mm(12자세, 핀 넷)"))
    v1, w1, n1 = nominal_overlaps()
    rows.append(K.row("실제 입체끼리 겹침 0(한 바퀴)", v1 <= TOL_V, f"{n1}자세(10도마다) 모든 부품·꼬치·고리·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {('(' + w1 + ')') if v1 > 1e-6 else ''}"))
    pm, dl = play_margins()
    rows.append(K.row("놀음: 부품마다 따로 가장 나쁜 쪽으로 움직이고 기울어도 이웃과 맞닿지 않음", all(m >= 0 for _, (m, *_) in pm),
                      "움직일 수 있는 거리(옆·앞·뒤 mm): " + ", ".join(f"{k} {v[0]:.1f}·{v[1]:.1f}·{v[2]:.1f}" for k, v in dl.items() if max(v) > 0.15) + ". 가장 빠듯한 쌍: "
                      + "; ".join(f"{a}~{b} 거리 {g:.2f}, 놀음 합 {nd:.2f}, 남는 {m:.2f}(크랭크 {at}도)" for (a, b), (m, g, nd, at) in pm)))
    pv, pw, pb, pd = play_solid()
    rows.append(K.row("헛도는 양을 입체로 확인하고 학생 글에 적음", f"{LASH_DEG:.0f}도" in GUIDE["steps"][8] and f"{LASH_MM:.0f} mm" in GUIDE["simplify"][5] and pv <= TOL_V and pb > TOL_V and pd < 0.01,
                      f"핀·굴대 여섯 곳(틈 한쪽 {CLR:g} mm, 열쇠 홈 쪽으로는 {CLR + NOTCH_MORE:.2f})과 레일(틈 한쪽 {RG:g} mm)을 모두 토막이 가장 많이 가는 쪽으로 옮긴 자세: 손잡이를 붙잡으면 토막이 {min(b for _, b, _ in _BL):.1f}~{LASH_MM:.1f} mm 놀고, "
                      f"토막을 붙잡으면 손잡이가 가장 적은 자리에서 {LASH_DEG:.1f}도 헛돎(되돌아서는 두 자리 둘레는 더 큼). 그 자세의 실제 입체: 틈의 0.95배에서 겹침 {pv:.4f} {pw}, 1.3배에서는 일곱 마디가 모두 {pb:.2f} 세제곱 mm 넘게 파고듦(12자세, 위아래 두 쪽)"))
    tg = tilt_gaps()
    rows.append(K.row("실제 입체를 기울여도 이웃에 안 닿음(여덟 방향, 20도마다)", all(g[0] >= 0.3 for g in tg),
                      "; ".join(f"{nm} {th:.2f}도 기울 때 가장 가까운 것 {w} {g:.2f} mm(크랭크 {a}도)" for nm, (g, w, a, th) in zip(("원판과 손잡이", "벨 크랭크와 마개"), tg)) + ". 3 mm 넘게 먼 것은 3 으로 적음"))
    fr, d1, d2, d3 = disc_hold()
    rows.append(K.row("원판이 앞으로 안 빠짐: 뻑뻑한 끼움이 아니라 모양이 막음(입체를 움직여 봄)", fr <= TOL_V and min(d1, d2, d3) > 0.3,
                      f"원판은 앞으로 {DISC_FWD:.1f} mm 만 놀고(그때 겹침 {fr:.4f}) 더 가면 빗장에 {d1:.1f}, 빗장은 굴대 통의 비탈 홈에 {d2:.1f}, 옆으로 가면 굴대 꼬치에 {d3:.1f} 세제곱 mm 넘게 걸림. "
                      f"손 10 뉴턴이 가장 나쁘게 걸릴 때 빗장이 받는 힘 {bar_stress()[2]:.0f} 뉴턴. 굴대 꼬치를 앞으로 당기는 부품은 없음"))
    lm, at = lock_mu()
    rows.append(K.row(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", lm >= LOCK_NEED,
                      f"모든 접촉(핀·굴대 여섯, 레일 옆면·바닥·턱)에 같은 마찰을 주고 두 방향, 한 바퀴 {N_F}자세를 푼 값 {lm:.3f}(가장 먼저 잠기는 자리 크랭크 {at[1]}도). "
                      f"막대는 레일 바닥에서 {ZH_ - Z_BASE:.1f} mm 앞에서 밀고, 토막 길이 {SL_Y[1] - SL_Y[0]:.1f}·폭 {2 * SL_HW:g} mm. 토막의 비틀림 셋을 나쁜 쪽으로 더함"))
    dt = drive_torque()
    th = HAND * CR
    e0 = max(abs(solve(i, 0.0, 1.0, 1, 1)["Tq"] - abs(rates(i)["vy"])) for i in range(0, N_F, 5))
    rows.append(K.row("손 10 뉴턴으로 넉넉히 돌아감", th / dt[0.5] >= 1.5 and e0 < 1e-5,
                      f"손 돌림힘 {th:.0f} 뉴턴밀리미터. 토막에 1 뉴턴 짐(부품 무게보다 큼)을 걸 때 드는 돌림힘: 마찰 0.2 에서 {dt[0.2]:.0f}, 0.3 에서 {dt[0.3]:.0f}, 0.5 에서 {dt[0.5]:.0f}. "
                      f"마찰 0 일 때 풀이가 일의 양(짐 곱하기 토막 빠르기)과 어긋나는 값 {e0:.6f}"))
    fl, fg, fa = fast_load()
    zr, need = RING_L + 2.0 + FING_L / 2, {mu: fl * dt[mu] for mu in (0.3, 0.5)}
    rows.append(K.row(f"1초에 두 바퀴로 돌려도, 손가락 하나가 옆으로만 밀어 원판이 기울어도 돌아감(손잡이를 고리 가까이 잡을 때, 마찰 0.3·0.5), 이때 잠기기 시작하는 마찰 {SIDE_NEED:g} 이상",
                      fl < 1.0 and side_lock(zr) >= SIDE_NEED and all(side_push(zr, mu) > 1.1 * need[mu] for mu in need) and "고리 가까이" in GUIDE["steps"][8],
                      f"부품 무게 {fg:.0f} 그램과 빨라짐 {fa:.1f} 미터 매 초 매 초를 모두 토막에 얹은 짐 {fl:.2f} 뉴턴, 드는 돌림힘 {need[0.3]:.0f}·{need[0.5]:.0f}. 고리 가까이 밀 때 마찰을 빼고 남는 돌림힘 {side_push(zr, 0.3):.0f}·{side_push(zr, 0.5):.0f} 뉴턴밀리미터. "
                      f"옆으로만 밀 때 잠기기 시작하는 마찰은 고리 가까이({zr:.1f} mm) {side_lock(zr):.3f}, 꼬치 끝({Z_HAND:.1f} mm) {side_lock(Z_HAND):.3f}. 꼬치 끝 값은 {SIDE_NEED:g} 에 못 미쳐서 학생 글에 고리 가까이 두 손가락으로 쥐라고 적음. "
                      f"원판은 구멍 틈({2 * CLR / (TUBE_TOP - W0) / DEG:.1f}도)보다 앞뒤 틈({disc_tilt() / DEG:.1f}도)에 먼저 걸려 받침판과 빗장에 기댐"))
    h, st, pc = hold_forces(), stress_rows(), buckle()
    rows.append(K.row(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in st) and pc >= 3 * h["A"],
                      f"경우: 토막을 손으로 {HOLD:g} 뉴턴(손가락 두 곳 곱하기 마찰 0.5 곱하기 집는 힘 50 뉴턴, n145 와 같음)까지 붙잡고 손잡이를 10 뉴턴으로 억지로 돌림, 원판 테를 붙잡고 토막을 {HOLD:g} 뉴턴으로 밂. "
                      f"마디 힘 최대: 연결봉 {h['A']:.0f}, 매단 막대 {h['E']:.0f}, 벨 크랭크 굴대 {h['P']:.0f} 뉴턴. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in st)
                      + f"; 연결봉이 휘어지기 시작하는 힘 {pc:.0f} 뉴턴(걸리는 힘의 {pc / h['A']:.1f}배)"))
    ap_ = anchor_pull()
    rows.append(K.row(f"받침판 꼬치({'·'.join(holes)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1,
                      "받침판 둘레의 변마다 들리려 할 때 가장 많이 받는 꼬치: " + ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + f". 손 10 뉴턴은 비스듬한 쪽까지 26방향·12자세, 손잡이 높이 {Z_HAND:.1f} mm"))
    fd, fw, ftip = finger_scan()
    rows.append(K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", CR >= 18 and PIN_TOP - HB0 >= 8 and ftip <= TIP and fd >= FING_NEED,
                      f"축에서 {CR:.1f}, 물림 {PIN_TOP - HB0:.1f}, 꼬치 끝 {ftip:.1f}, 한 바퀴(10도마다) 가장 가까운 것 {fw} {fd:.1f} mm"))
    pn = pinch()
    bad = [p for p in pn if p[3] >= FING_D and p[2] < 12.0 and p[4] > LIM_SK]
    rows.append(K.row(f"손가락 끼임(n130 방식): 손가락(지름 16)이 들어갔다가 닫히는 틈은 틈 12 mm 에서 누르는 힘 {PAIN / 4 / 1.1:.1f} 뉴턴 아래", not bad,
                      "닫히는 쌍: " + "; ".join(f"{a}~{b} {mn:.1f}~{mx:.1f}" + (f"(틈 12 에서 {f:.0f} 뉴턴)" if f > 0 else ("(손가락이 못 들어감)" if mx < FING_D else "(12 아래로 안 좁아짐)")) for a, b, mn, mx, f in pn)))
    er = ear_report()
    rows.append(K.row("귀: 끼우는 각에서만 열쇠 홈을 지나고, 일하는 동안 늘 5 제곱 mm 넘게 덮음", all(a < 0.01 and b >= 5.0 for a, b in er.values()),
                      "; ".join(f"{k} 끼우는 각에서 걸림 {a:.2f}, 일할 때 덮음 {b:.1f}" for k, (a, b) in er.items()) + f". 벨 크랭크를 끼우는 각 {LEV_KEY:g}도(일하는 각 {ks['lo']:.0f}~{ks['hi']:.0f}도)"))
    ap = assembly_path()
    w = max(v for _, v in ap)
    drop = K.BASE_TOP - SL_Y[0]                                # 토막이 바닥판까지 떨어졌을 때 핀 높이
    eng = drop + SL_Y[1] - RAIL_Y0
    rows.append(K.row("조립 순서대로 끼우고 돌릴 때 걸리는 데 없음, 떨어뜨린 토막이 레일에서 안 빠짐", w <= TOL_V and eng >= 20.0,
                      ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm. 토막이 바닥판에 닿아도 레일에 {eng:.1f} mm 물려 있음"))
    wl = _walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p['file']] < 90)))
    tips = dict(손잡이=(HB0 + SK_HAN, RING_L + 2.0), 마개=(EB0 + SK_CAP, RING_L + 2.0), 굴대=(SK_BACK + SK_O, CAP0 + CAP_T))
    n_rings = len([k for k in all_solids(kin(0.0)) if "고리" in k])
    ok = all(a <= TIP and a - b >= 1.0 for a, b in tips.values()) and n_rings == RINGS[2] and all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 고리와 빗장 앞으로 1 mm 넘게 나옴, 고리 수", ok,
                      f"{CUT_TXT}; " + ", ".join(f"{k} 꼬치 끝 {a:.1f}(고리·빗장 앞으로 {a - b:.1f})" for k, (a, b) in tips.items()) + f"; 얇은 고리 {n_rings}개. 굴대 꼬치는 앞에서 붙잡는 것이 없어(빗장이 옆으로 못 나가게만 함) 굴대 통 앞으로 조금만 나오면 됨"))
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt = _watertight(m)
        ok = ok and wt and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs)))
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    used = [int(x) for t_ in GUIDE["steps"][1:] for x in re.findall(r"(\d+) mm 꼬치", t_)]
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q['count'] == len(q['at']) for q in SKEWERS if q['at']) and f"{SK_AN} mm 꼬치 {len(H_ANCH)}개" in GUIDE['steps'][1] and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and sorted(used) == sorted(q["len"] for q in SKEWERS) and 5 <= len(GUIDE["steps"]) <= 9 and all(h in GUIDE["steps"][1] + GUIDE["steps"][2] for h in holes)
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    """앞에서 본 모양"""
    return K.D.man_project(m)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def rail_fronts():
    """앞에서 본 레일 둘(윗면)"""
    tip = RAIL_R.bounds[0]
    return [box(GX - RAIL_XO, RAIL_Y0, GX - tip, RAIL_YL), box(GX + tip, RAIL_Y0, GX + RAIL_XO, RAIL_YR)]


def horn_fronts():
    """앞에서 본 굴대 통 끝의 두 뿔"""
    y = SLOT_HW - (HEAD_TOP - SLOT1) / math.tan(CONE * DEG)
    return [circ(TUBE_R, O).intersection(box(O[0] - 20, O[1] + a, O[0] + 20, O[1] + b)) for a, b in ((y, 20.0), (-20.0, -y))]


SKC, RGC = ("#c8a165", "#6b4f2a"), ("#dbe3ec", "#64748b")
COL = {"받침판": ("#fde3c4", "#b45309"), "원판": ("#fbbf24", "#92400e"), "미끄럼 토막": ("#86efac", "#166534"), "벨 크랭크": ("#93c5fd", "#1e40af"),
       "매단 막대": ("#c4b5fd", "#5b21b6"), "연결봉": ("#fca5a5", "#991b1b"), "굴대 빗장": RGC, "손잡이 고리": RGC, "마개 고리": RGC}


def _paint(f, d, proj, op=0.95):
    for k in ("받침판", "받침 꼬치 1", "받침 꼬치 2", "받침 꼬치 3", "원판", "미끄럼 토막", "굴대 빗장", "굴대 꼬치", "벨 크랭크", "매단 막대", "연결봉", "손잡이 고리", "마개 고리", "손잡이 꼬치", "마개 꼬치"):
        f.path(proj(d[k]), *COL.get(k, SKC), 0.9, op)
        if k == "굴대 빗장" and proj is front_proj:                # 굴대 통 끝의 두 뿔이 빗장 옆을 앞에서 덮음
            for g in horn_fronts():
                f.path(g, "#fdba74", "#b45309", 0.9, op)
        if k == "미끄럼 토막" and proj is front_proj:
            for g in rail_fronts():                            # 레일 턱이 토막 가장자리를 앞에서 덮음
                f.path(g, "#fdba74", "#b45309", 0.9, op)


def draw_assembly():
    f = K.Fig(1200, 740)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 옆 팔이 수평인 모습. 점선 = 토막이 맨 위일 때와 맨 아래일 때의 벨 크랭크", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    t = kin(PHI_ASM)
    d = all_solids(t)
    _paint(f, d, front_proj)
    s = sweep()
    for tt in (max(s, key=lambda q: q["B"][1]), min(s, key=lambda q: q["B"][1])):
        f.path(front_proj(_place(bell_local(), tt["lev"] / DEG, *P)), "none", "#1e40af", 0.8, 0.9, dash="4 3")
    for h in H_ANCH:
        f.skewer_end(*K.hole(h), h, dy=-6.5)
    A, T, E, B = t["A"], t["T"], t["E"], t["B"]
    f.label(A[0], A[1], -112, 166, "손잡이 꼬치(크랭크 핀 속)", "start")
    f.label((A[0] + T[0]) / 2, (A[1] + T[1]) / 2 + 3, -46, 169, "연결봉", "start")
    f.label(T[0], T[1], 40, 169, "마개 꼬치와 고리", "start")
    f.label(O[0] - 18, O[1] + 14, -112, 138, "원판", "start")
    f.label(O[0], O[1] - 4, -112, 96, f"굴대 빗장과 꼬치({H_O})", "start")
    f.label(P[0] - 6, P[1] - 6, -46, 84, "벨 크랭크(ㄴ자 지레)", "start")
    f.label(E[0], (E[1] + B[1]) / 2, 78, 124, "매단 막대", "start")
    f.label(B[0] + 6, B[1] - 14, 78, 88, "미끄럼 토막", "start")
    f.label(GX + RAIL_XO - 2, 34, 74, 30, "레일(받침판 한 몸)", "start")
    f.arc_arrow(O[0], O[1], CR + 12, 125, 200)
    f.text(O[0] - 38, O[1] - 4, "돌려요", "s", "end")
    f.line(6, _KS["ylo"], 6, _KS["yhi"], "dim", True, True)
    f.text(3, (_KS["ylo"] + _KS["yhi"]) / 2 - 20, f"토막이 오르내리는 길 {_KS['stroke']:.0f} mm", "s", "end")
    f.text(800, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(850, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, side_proj, 0.8)
    f.label(52, A[1], 66, 166, "손잡이", "start")
    f.label(21, T[1] - 4, 40, 140, "연결봉", "start")
    f.label(14, (E[1] + B[1]) / 2 - 4, 40, 112, "매단 막대", "start")
    f.label(8, 60, 40, 70, "레일과 토막", "start")
    K.notes(f, 680, [f"● 손잡이를 한 바퀴 돌리면 벨 크랭크가 {SWING:.0f}도 흔들렸다 돌아오고, 매단 막대가 토막을 위아래로 {_KS['stroke']:.0f} mm 움직여요.",
                     "● 뒤에서 앞으로: 받침판, 원판과 토막과 벨 크랭크, 매단 막대, 연결봉, 손잡이. 귀가 달린 핀과 굴대는 고리 없이 잡혀요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.2

    def put(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, tx, "s", "middle", px=True)

    put(base_make(), 230, 240, "받침판", [f"굴대 통 지름 {2 * TUBE_R:g}, 벨 크랭크 굴대 지름 {2 * SHAFT_P:g}(끝에 귀)", "오른쪽에 레일 둘, 꼬치 구멍 넷"])
    put(disc_make(), 590, 180, "원판", [f"지름 {2 * R_D:.0f}, 크랭크 핀은 축에서 {CR:.1f}", "핀 속에 손잡이 꼬치 구멍"])
    put(cap_make(), 590, 400, "굴대 빗장", [f"길이 {2 * CAP_R:.1f}, 폭 {2 * CAP_HW:.1f}, 두께 {CAP_T:g}"])
    put(bell_make(), 930, 180, "벨 크랭크", [f"옆 팔 {ARM:.1f}, 위 팔 {ROC:.1f}, 두 팔 사이 {M_BEND:g}도", "옆 팔 핀에 귀, 위 팔 핀 속에 마개 꼬치 구멍"])
    put(cou_make(), 240, 590, "연결봉", [f"구멍 사이 {COU:.1f}, 폭 {COU_W:g}. 양쪽이 같은 모양"])
    put(han_make(), 590, 590, "매단 막대", [f"구멍 사이 {ROD:.1f}, 폭 {HAN_W:g}. 구멍마다 열쇠 홈"])
    put(slider_make(), 930, 560, "미끄럼 토막", [f"길이 {SL_Y[1] - SL_Y[0]:.1f}, 핀 지름 {2 * PIN_B:g}(끝에 귀)", "옆면은 레일 턱 밑에 물리는 비탈"])
    K.notes(g, 840, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def _key_solids():
    q = KEY_POSE
    return _place(bell_local(), LEV_KEY, *P), _place(han_local(), q["han"] / DEG, *q["E"]), slider_local().translate((*q["B"], 0.0))


def draw_steps():
    t = kin(PHI_ASM)
    d = {k: front_proj(m) for k, m in all_solids(t).items()}
    kb, kh, ks_ = (front_proj(m) for m in _key_solids())
    pegs, sks = list(H_ANCH), list(H_ANCH) + [H_O]
    clip = lambda g: g.difference(unary_union(rail_fronts()))   # noqa: E731
    d["미끄럼 토막"], ks_ = clip(d["미끄럼 토막"]), clip(ks_)
    pin = lambda r, c: circ(r, c)   # noqa: E731
    T = GUIDE["steps"]
    o2 = [d["받침판"]] + rail_fronts()
    o3 = o2 + [d["원판"], pin(PIN_A, t["A"]), d["굴대 빗장"]]
    o6 = o3 + [d["미끄럼 토막"], d["벨 크랭크"], d["매단 막대"]]
    o7 = o6 + [d["연결봉"], d["마개 고리"], d["마개 꼬치"]]
    o8 = o7 + [d["손잡이 고리"], d["손잡이 꼬치"]]
    desk = affinity.translate
    r1 = _place(han_local(), E_REL, ARM, 0.0)
    b0, h0 = desk(front_proj(bell_local()), 0.0, 85.0), desk(front_proj(r1), 0.0, 85.0)
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=o2 + [pin(TUBE_R, O), pin(SHAFT_P, P)], sk=pegs),
        dict(cap=T[2], new=[d["원판"], pin(PIN_A, t["A"]), d["굴대 빗장"]] + horn_fronts(), old=o2, sk=[H_O], sk_old=pegs, arrows=[(O[0] - 34, O[1], O[0] - 14, O[1])],
             stack=[("뒤판", 6.0, "board"), ("받침판", Z_BASE, "old"), ("틈", W0 - Z_BASE, "gap"), ("원판", TUBE_TOP - W0, "new"), ("틈", CAP0 - TUBE_TOP, "gap"), ("빗장", CAP_T, "new")],
             stack_title="굴대 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[3], new=[ks_, pin(PIN_B, KEY_POSE["B"])], old=o3, sk_old=sks, arrows=[(GX + 28, 165, GX + 28, 130)]),
        dict(cap=T[4], new=[b0, h0, pin(PIN_T, (T_LOC[0], T_LOC[1] + 85.0)), pin(SHAFT_P + CLR, (0.0, 85.0))], text=[(10, 145, "책상에서")]),
        dict(cap=T[5], new=[ks_, kb, kh], old=o3, sk_old=sks, spin=[(P[0], P[1], 37, 80, 5)]),
        dict(cap=T[6], new=[d["연결봉"], d["마개 고리"], d["마개 꼬치"]], old=o6, sk_old=sks),
        dict(cap=T[7], new=[d["손잡이 고리"], d["손잡이 꼬치"]], old=o7, sk_old=sks,
             stack=[("크랭크 핀", PIN_TOP - HB0, "old"), ("연결봉", RING_L - Z_L[1], "old"), ("고리", 2.0, "ring"), ("손잡이", HB0 + SK_HAN - RING_L - 2.0, "gap")],
             stack_title="손잡이 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[8], old=o8, sk_old=sks, spin=[(O[0], O[1], CR + 12, 110, 200)], arrows=[(GX + 42, 70, GX + 42, 110)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.",
                              "5단계는 판 위에 그렸지만 책상에서 해요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    t = kin(PHI_ASM)
    mv, st = movers(t), statics()
    pr = lambda f_, m: dict(kind="print", file=f"157-{f_}.stl", solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])]
             + [dict(kind="skewer", len=SK_AN, at=h, solid=st[n]) for h, n in PEG_NAMES.items()]),
        dict(text=T[2], add=[pr("disc", mv["원판"]), pr("bar", st["굴대 빗장"]), dict(kind="skewer", len=SK_O, at=H_O, solid=st["굴대 꼬치"])]),
        dict(text=T[3], add=[pr("slider", mv["미끄럼 토막"])]),
        dict(text=T[4], add=[pr("bell", mv["벨 크랭크"]), pr("hanger", mv["매단 막대"])]),
        dict(text=T[5], add=[]),
        dict(text=T[6], add=[pr("rod", mv["연결봉"]), dict(kind="skewer", len=SK_CAP, at="위 팔 끝", solid=mv["마개 꼬치"]), dict(kind="ring", t=2, solid=mv["마개 고리"])]),
        dict(text=T[7], add=[dict(kind="skewer", len=SK_HAN, at="손잡이", solid=mv["손잡이 꼬치"]), dict(kind="ring", t=2, solid=mv["손잡이 고리"])]),
        dict(text=T[8], add=[]),
    ])
