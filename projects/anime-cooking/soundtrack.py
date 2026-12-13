"""Evening Local • original score and effects. All instruments, ambience, reflections and
foley are synthesized at 48 kHz using oscillators, impulses and filtered noise only."""

import numpy as np
from scipy import signal
from scipy.io import wavfile
from pathlib import Path
from functools import lru_cache
import random
import sys

Path("sound").mkdir(exist_ok=True)
random.seed(78)
rng = np.random.default_rng(3445)
sr = 48000
length = 68
N = sr * length
sin, exp, pi = np.sin, np.exp, np.pi
tau = 2 * pi
R = random.uniform


def silence():
    return np.zeros((N, 2), np.float32)


def filt(x, freq, kind="lowpass", n=2):
    return signal.sosfilt(signal.butter(n, freq, kind, fs=sr, output="sos"), x, axis=0)


def norm(x):
    return x / (np.max(np.abs(x)) + 1.0e-9)


def rms(x):
    return np.sqrt(np.mean(x * x) + 1.0e-12)


def avg(x):
    return x / rms(x)


def time(d):
    return np.arange(round(d * sr)) / sr


def white(d):
    return rng.standard_normal(round(d * sr))


def ramp(t, d, a=0.006, b=0.012):
    return np.clip(t / a, 0, 1) * np.clip((d - t) / b, 0, 1)


def shape(t, p):
    return np.interp(t, *zip(*p))


def put(track, start, x, amplitude=1, pan=0):
    i = round(sr * start)
    if i < 0:
        x = x[-i:]
        i = 0
    n = min(len(x), N - i)
    if n <= 0:
        return
    a = x[:n]
    if a.ndim == 1:
        a = a[:, None]
    track[i : i + n] += a * (amplitude * np.sqrt([1 - pan, 1 + pan]))


def save(name, x):
    print(name, "peak %.3f RMS %.3f" % (np.max(abs(x)), rms(x)))
    wavfile.write(
        "sound/" + name + ".wav", sr, (np.clip(x, -1, 1) * 32766).astype(np.int16)
    )


def reverb(x, duration=0.9, wet=0.18, predelay=0.025):
    response = rng.normal(size=(int(sr * duration), 2))
    response *= np.exp(-np.arange(len(response)) * 7 / duration / sr)[:, None]
    response = filt(response, 4750)
    response /= np.linalg.norm(response[:, 0])
    response = np.pad(response, ((int(sr * predelay), 0), (0, 0)))
    for a in range(2):
        for dt in [0.013, 0.021, 0.033, 0.065]:
            response[int(sr * (dt + R(-0.001, 0.001))), a] += R(0.18, 0.38)
    a = signal.oaconvolve(0.65 * x + 0.35 * x[:, ::-1], response, axes=0)[:N]
    return x + wet * a


def hz(n):
    return 440 * 2 ** ((n - 69) / 12)


@lru_cache(None)
def pluck(n, inst):
    f = hz(n)
    piano = inst == "p"
    bass = inst == "b"
    life = 3.25 if piano else 2.62
    t = time(life)
    x = t * 0
    pos = 0.148 if piano else 0.237 if not bass else 0.312
    for j in range(1, min(19, int(10900 / f))):
        partial = f * j * (1 + (2.8e-5 if piano else 4.0e-6) * j * j)
        am = np.sin(pos * pi * j) / (j**1.45)
        if piano:
            am *= 1.36 if j == 2 else 0.67 if j == 3 else 1
        if bass:
            am *= 0.79 if j == 1 else 0.61
        angle = tau * partial * t
        decay = (
            (0.82 + j * 0.29 + f * 0.0007)
            if piano
            else (1.8 + 0.21 * j + 0.003 * f if bass else 1.53 + j * 0.34 + 0.0011 * f)
        )
        ef = exp(-decay * t) + 0.24 * exp(-(3.3 + decay * 2) * t)
        vib = sin(angle + 0.14 * j + 0.25 * exp(-t * 26))
        if piano:
            vib += 0.64 * sin(angle * (1 + 0.00085) + 0.34 * j) + 0.5 * sin(
                angle * (1 - 0.00139) - 0.2
            )
        x += am * ef * vib
    x *= 1 - exp(-t * (230 if piano else 600))
    # wood and string noise
    mech = avg(filt(white(life), [180, 1230 if piano else 3700], "bandpass")) * exp(
        -t * (63 if piano else 105)
    )
    x += mech * rms(x) * (0.51 if piano else 0.57)
    x = norm(filt(x, 4350 if piano else 5450))
    return x


def perform(track, inst, n, start, d, vol=0.12, pan=0):
    if inst == "c":
        t = time(d + 0.3)
        f = hz(n)
        e = (1 - exp(-t * 16)) * np.minimum(1, exp(-24 * (t - d)))
        air = avg(filt(white(d + 0.3), [500, 2600], "bandpass"))
        phase = (
            tau * f * t
            + 0.19 * sin(t * 30 + start) * (1 - exp(-7 * t))
            + 0.48 * exp(-t * 28)
        )
        x = (
            (
                sin(phase)
                + 0.21 * sin(phase * 3)
                + 0.044 * sin(phase * 2)
                + 0.043 * sin(phase * 5)
                + 0.007 * air
            )
            * e
            * (1 + 0.035 * sin(t * 25))
        )
        put(track, start, norm(x), vol, pan)
        return
    if inst == "m":
        t = time(2.2)
        u = tau * hz(n) * t
        x = (
            sin(u) * exp(-3 * t)
            + 0.31 * sin(u * 3.016) * exp(-6 * t)
            + 0.17 * sin(u * 5.98) * exp(-11 * t)
        ) * (1 - exp(-t * 240))
        put(track, start, x, vol, pan)
        return
    x = pluck(n, inst)
    x = x[: min(len(x), round((d + 0.6) * sr))]
    t = np.arange(len(x)) / sr
    envelope = exp(-np.maximum(0, t - d) * (7 if inst == "p" else 17))
    put(track, start, x * envelope, vol, pan)


# meter in 6/8. Each cell holds root, fifth, and a three-note upper voicing.
voicings = {
    "D": (38, 45, 54, 61, 64),
    "D6": (38, 45, 54, 59, 62),
    "F": (42, 49, 57, 61, 64),
    "G": (43, 50, 59, 62, 66),
    "g": (43, 50, 58, 62, 64),
    "E": (40, 47, 55, 62, 66),
    "A": (33, 45, 55, 59, 62),
    "A7": (33, 45, 55, 61, 64),
    "B": (35, 47, 54, 57, 62),
    "B7": (35, 42, 51, 57, 63),
    "C": (37, 45, 52, 57, 64),
    "D7": (38, 45, 54, 60, 64),
    "G6": (43, 50, 55, 59, 64),
    "H": (34, 41, 53, 56, 62),
    "E7": (40, 47, 56, 62, 66),
    "D9": (38, 45, 52, 59, 66),
}
chords = "D G F B E A7 D D7 G F E A7 D C B E7 G g F B7 E A D D7 G g D6 A7 D9".split()
# pickup, phrase and response. Spaces in the melodic line leave room for the sound of the kitchen.
tune = [
    [(2, 69, 1), (3, 74, 1.9), (5, 76, 0.9)],
    [(0, 78, 3.7), (4, 76, 1), (5, 74, 0.9)],
    [(0, 73, 3), (3.5, 69, 1), (5, 66, 0.8)],
    [(0, 71, 4.9)],
    [(1, 67, 1.5), (3, 71, 1.87), (5, 74, 0.9)],
    [(0, 73, 2.4), (3, 71, 1.27), (4.5, 69, 1.3)],
    [(0, 66, 3), (3, 64, 1), (4, 66, 2)],
    [(0, 69, 2), (3, 72, 2.72)],
    [(0, 71, 2.8), (3, 74, 1.4), (5, 76, 1)],
    [(0, 73, 2.2), (2.5, 69, 2.45)],
    [(0, 67, 2.4), (3, 66, 1.7), (5, 64, 1)],
    [(0, 64, 3.2)],
    [(2, 69, 1), (3, 74, 1.7), (5, 76, 0.8)],
    [(0, 76, 2.5), (3, 73, 1.8), (5, 69, 0.87)],
    [(0, 71, 4.35), (5, 69, 0.75)],
    [(0, 68, 3), (3, 66, 1.3), (5, 64, 0.78)],
    [(0, 67, 2.78), (3, 71, 1.85), (5, 74, 0.85)],
    [(0, 76, 3.66), (4, 74, 0.77), (5, 70, 0.84)],
    [(0, 69, 3.91), (4, 66, 1.76)],
    [(0, 63, 3.62)],
    [(1, 66, 1.45), (3, 67, 1.95), (5, 71, 1)],
    [(0, 69, 3.02), (3, 73, 1.45), (4.5, 76, 1.35)],
    [(0, 78, 3.2), (3.5, 76, 1.12), (5, 74, 0.85)],
    [(0, 72, 3.62), (4, 69, 1.8)],
    [(0, 71, 2.48), (3, 74, 1.6), (5, 78, 0.9)],
    [(0, 79, 2.65), (3, 76, 2.95)],
    [(0, 74, 3.14), (3, 71, 2.2)],
    [(0, 69, 2.1), (2.5, 64, 1.27), (4, 73, 1.45)],
    [(0, 74, 6), (2.5, 69, 2), (4.25, 76, 3), (5.5, 78, 3)],
]


def music():
    m = silence()
    beat = 0.375
    for j, (ch, phrase) in enumerate(zip(chords, tune)):
        start = 1.54 + 2.25 * j
        root, fifth, a, b, c = voicings[ch]
        energy = np.interp(
            j,
            [0, 3, 6, 9, 11, 13, 16, 18, 19, 21, 24, 26, 28],
            [0.5, 0.7, 0.83, 0.81, 0.55, 0.72, 0.84, 0.69, 0.37, 0.78, 1, 0.83, 0.68],
        )

        def note(k, n, d, v, ins="g", pan=-0.22):
            swing = 0.017 if k % 2 == 1 else 0
            perform(
                m,
                ins,
                n,
                start + k * beat + R(-0.007, 0.012) + swing,
                d * beat,
                v * energy * R(0.91, 1.08),
                pan,
            )

        if j > 2:
            note(0, root, 4.35, 0.24, "b", 0.015)
        else:
            note(0, root + 12, 5, 0.12, "p")
        if j in (0, 1, 2, 11, 19, 28):
            for k, n in enumerate((fifth, a, b, c)):
                note(k * 0.32, n, 5.44, 0.082, "p")
        elif j in [3, 4, 7, 8, 10, 13, 14, 16, 21, 23, 25, 27]:
            for k, n in enumerate([root + 12, a, b, c, b, a]):
                note(k, n, 2.35, 0.097 if k % 3 else 0.132)
        else:
            note(0, root + 12, 2.58, 0.133)
            note(1.5, a, 1.5, 0.093)
            for k, n in enumerate([a, b, c]):
                note(2.92 + k * 0.066, n, 1.38, 0.112 - 0.008 * k)
            note(5, fifth + 12, 0.81, 0.07)
        if j in [6, 7, 9, 15, 16, 22, 23, 24, 26]:
            note(4.51, fifth - 12, 1, 0.126, "b", 0)
        for k, n, d in phrase:
            note(
                k,
                n,
                d + 0.2,
                0.215 if j not in [8, 9, 10, 16, 17, 18] else 0.121,
                "p",
                0.18,
            )
            if j in [8, 9, 10, 16, 17, 18, 22, 23, 24, 25, 26, 27]:
                note(k + 0.01, n - 12, d - 0.07, 0.061, "c", 0.28)
            if j in [0, 1, 11, 20, 22, 24, 28] and d > 1.35:
                note(k + 0.03, n + 12, d, 0.029, "m", -0.14)
        if j in (4, 8, 12, 16, 21, 24, 26):
            for k, n in enumerate([c, b, a]):
                note(3.51 + k * 0.53, n + 12, 1, 0.045, "p", -0.4)
    perform(m, "p", 86, 66.91, 0.58, 0.067, 0.25)
    m = filt(m, 47, "highpass")
    m = reverb(m, 2.41, 0.36, 0.03)
    m *= shape(time(length), [(0, 1), (66.49, 1), (67.75, 0.16), (67.99, 0)])[:, None]
    return norm(m) * 0.68


if __name__ == "__main__" and not {"fx", "mix"}.intersection(sys.argv):
    save("Waltz", music())


def noise(d, lo, hi):
    return avg(filt(white(d), [lo, hi], "bandpass"))


def tinted(d, lo, hi, attack=0.01, release=0.01):
    return noise(d, lo, hi) * ramp(time(d), d, attack, release)


def body(d, f, decay=0.5):
    return sin(tau * f * time(d)) * exp(-time(d) * 6 / decay)


def event(x, lo, hi, attack=0.002):
    t = time(x)
    return noise(x, lo, hi) * (1 - exp(-t / attack)) * exp(-5 * t / x)


def bell(track, a, f, v, p=0.3, size=1):
    t = time(3.3 * size)
    y = 0
    for ratio, weight, life in [
        (1, 1, 1.3),
        (1.003, 0.56, 1.6),
        (2.66, 0.16, 0.5),
        (3.86, 0.13, 0.3),
        (4.94, 0.088, 0.22),
    ]:
        y += weight * sin(tau * f * ratio * t) * exp(-t / (life * size))
    put(track, a, norm(y * ramp(t, 3.3 * size, 0.001, 0.16)), v, p)


def waterSound(tr, a, d, rate, vol, f, pan=0):
    # Rayleigh-type pitch rise of resonating bubbles. Layer many short independent events.
    for j in range(round(d * rate)):
        u = R(0, d)
        freq = f * 2 ** R(-1.1, 1.2)
        dur = 0.038 * (700 / freq) ** 0.61 * R(0.52, 1.24)
        t = time(dur)
        wave = (
            sin(tau * freq * (t + t * t * R(0.024, 0.195) / dur))
            * exp(-t / dur * 5)
            * (1 - exp(-t * freq * 4))
        )
        put(
            tr,
            a + u,
            wave,
            vol * R(0.23, 1.3) * min(1, (d - u) * 21, u * 43),
            pan + R(-0.29, 0.29),
        )


def ceramic(tr, a, v, pitch=1, pan=0.08):
    t = time(0.44)
    y = 0.47 * event(0.44, 184, 1389) + 0.15 * event(0.44, 2810, 9800)
    for f, w, d in [
        (175, 0.77, 0.12),
        (640, 0.32, 0.17),
        (1224, 0.41, 0.32),
        (2261, 0.63, 0.33),
        (3460, 0.28, 0.23),
        (5786, 0.18, 0.15),
    ]:
        y += body(0.44, f * pitch, d) * w
    put(tr, a, norm(y), v, pan)


def ambience():
    amb = silence()
    # Mid-distance shower. Random impact clusters for concrete, tile and an awning.
    for i in [-1, 1]:
        x = (
            noise(length, 670, 4010) * 0.72
            + noise(length, 145, 1660) * 0.73
            + noise(length, 3800, 12700) * 0.37
            + noise(length, 54, 233) * 0.78
        )
        x *= np.interp(
            time(length), np.linspace(0, 68, 181), rng.uniform(0.8, 1.15, 181)
        )
        put(amb, 0, x, 0.01, i * 0.99)
    for j in range(5400):
        f = 2 ** R(8.2, 13)
        d = R(0.009, 0.069)
        t = time(d)
        u = white(d) + sin(tau * f * (t + 0.19 * t * t / d)) * 0.7
        put(
            amb,
            R(0, 68),
            u * exp(-t * 6 / d) * np.clip(t * 6000, 0, 1),
            R(0.002, 0.025),
            R(-1, 1),
        )
    waterSound(amb, 0, 68, 17, 0.007, 1097)
    amb *= shape(
        time(length),
        [
            (0, 0.16),
            (0.42, 1),
            (3.47, 1.2),
            (3.7, 0.5),
            (6.45, 0.5),
            (6.6, 0.19),
            (12, 0.27),
            (23, 0.29),
            (26.86, 0.43),
            (27.35, 1.1),
            (29.17, 0.97),
            (29.36, 0.19),
            (42.41, 0.2),
            (42.68, 0.8),
            (44.98, 0.67),
            (45.2, 0.23),
            (54, 0.23),
            (57, 0.1),
            (61.5, 0.3),
            (64.52, 0.6),
            (65, 1.2),
            (67.67, 1.07),
            (68, 0),
        ],
    )[:, None]
    for a in [-0.8, 63.93]:
        d = 4.11
        t = time(d)
        e = shape(
            t,
            [
                (0, 0.18),
                (0.77, 0.85),
                (1.37, 0.91),
                (1.91, 0.6),
                (2.45, 0.17),
                (4.1, 0),
            ],
        ) * ramp(t, d, 0.26, 0.41)
        motor = sum(
            sin(tau * f * (t - 0.048 * np.log(np.cosh((t - 1.9) * 2.6)))) / k
            for k, f in enumerate([104, 208, 316, 522, 763], 1)
        )
        wind = (
            noise(d, 37, 143) * 0.87
            + noise(d, 97, 536) * 0.52
            + noise(d, 781, 3283) * 0.24
            + noise(d, 5610, 7820) * 0.083
        )
        put(amb, a, (wind + motor * 0.44) * e, 0.073)
        for j in range(13):
            s = 0.14 + 0.423 * (j // 2) + 0.125 * (j % 2)
            w = (
                event(0.165, 70, 473)
                + 0.42 * event(0.165, 440, 3500)
                + body(0.165, 139, 0.074)
            )
            put(amb, a + s, w, R(0.039, 0.105) * np.interp(s, t, e), -0.7 + 0.48 * s)
    # A warm resonant chord on the slowing wheels.
    t = time(3.65)
    squeal = sin(tau * (612 * t - 4 * t * t) + 0.5 * sin(t * 29)) + 0.42 * sin(
        tau * 1220 * t
    )
    put(
        amb,
        3.01,
        noise(3.65, 61, 155) * 0.014 * ramp(t, 3.65, 0.3, 1.3)
        + squeal * 0.007 * ramp(t, 3.65, 1.2, 1.7),
        1,
        0.27,
    )
    put(amb, 4.82, tinted(1.59, 1100, 5880, 0.17, 1.34), 0.012, -0.52)
    bell(amb, 1.91, 1318.5, 0.076, -0.26, 0.99)
    bell(amb, 2.66, 987.8, 0.066, -0.21, 0.98)
    for a in (27.5, 28.09, 28.69, 42.87, 43.25, 66.01):
        bell(amb, a, R(1958, 1993), 0.083 if a < 43 else 0.048, 0.51, 0.58)
    return amb


def foley():
    fx = silence()

    def bed(a, d, v, lo, hi, p=0, attack=0.105, out=0.19):
        put(fx, a, tinted(d, lo, hi, attack, out), v, p)

    def knock(a, scale, v, p):
        y = (
            body(0.158, 164 * scale, 0.091) * 0.7
            + body(0.158, 296 * scale, 0.082) * 0.36
            + body(0.158, 616 * scale, 0.084) * 0.12
            + event(0.158, 281, 1251) * 0.56
            + event(0.158, 2732, 7800) * 0.29
        )
        put(fx, a, norm(y), v, p)

    def fizz(a, d, v, n):
        bed(a, d, 0.012 * v, 814, 5520, 0.2, 0.17, 0.26)
        bed(a, d, 0.009 * v, 3800, 12600, -0.31, 0.051, 0.19)
        for i in range(int(n * d)):
            u = R(0, d)
            dur = R(0.002, 0.041)
            t = time(dur)
            y = white(dur) * exp(-7 * t / dur)
            put(
                fx,
                a + u,
                y * R(0.08, 1) * min(1, (d - u) * 9, u * 30),
                v * R(0.008, 0.058),
                R(-0.7, 0.7),
            )

    # piezo clicks, ignition and the low steady gas hiss
    for a in [6.79, 7.058]:
        put(
            fx,
            a,
            norm(event(0.073, 1550, 11008) + body(0.073, 1969, 0.045) * 0.5),
            0.24,
            -0.12,
        )
        knock(a + 0.012, 1.62, 0.106, -0.13)
    bed(7.1, 0.63, 0.041, 55, 277, 0.07, 0.088, 0.6)
    bed(7.1, 0.52, 0.021, 187, 2418, 0, 0.06, 0.51)
    bed(7.21, 17.4, 0.004, 221, 3199, -0.19, 0.07, 1.82)
    bed(7.24, 1.17, 0.024, 90, 447, 0.23, 0.11, 0.27)
    # running tap
    bed(8.17, 2.77, 0.021, 345, 1862, 0.1, 0.23, 0.34)
    bed(8.26, 2.57, 0.014, 2528, 8900, -0.12)
    waterSound(fx, 8.21, 2.54, 436, 0.039, 1758, 0.18)
    waterSound(fx, 8.22, 2.55, 116, 0.054, 667, -0.2)
    ceramic(fx, 8.22, 0.135, 1.14)
    ceramic(fx, 10.55, 0.1, 0.96)
    # scallions, the blade and wooden board
    for i, a in enumerate(
        [0.375, 0.875, 1.25, 1.542, 1.792, 2.042, 2.292, 2.542, 2.792, 3.125]
    ):
        a += 10.75
        p = R(-0.23, 0.08)
        knock(a, R(0.89, 1.19), R(0.255, 0.405), p)
        bed(a - 0.084, 0.095, 0.018, 1451, 8099, p, 0.061, 0.022)
        for k in range(19):
            t = R(-0.077, 0.041)
            put(fx, a + t, white(0.007) * exp(-time(0.007) * 890), R(0.013, 0.082), p)
        put(fx, a + 0.014, body(0.137, R(1801, 1949), 0.071), 0.019, p)
        for j in range(3):
            knock(a + R(0.065, 0.182), R(2.5, 4.8), R(0.014, 0.039), R(-0.42, 0.42))
    bed(14.39, 0.56, 0.028, 479, 3555, -0.12, 0.276, 0.25)
    knock(14.99, 0.69, 0.46, -0.11)
    bed(15.02, 0.405, 0.021, 371, 5129, 0.29, 0.07, 0.26)
    # vegetable splashes
    for a in (16.48, 16.96, 17.25, 17.74, 30.31, 34.41, 39, 39.48, 40.27):
        scale = 0.46 if a > 38 else 1
        waterSound(fx, a - 0.03, 0.37, 196, 0.071 * scale, R(576, 1145))
        bed(a, 0.28, 0.029 * scale, 579, 3334, 0.06, 0.015, 0.24)
        t = time(0.133)
        put(fx, a, sin(tau * 161 * (t + t * t * 2.68)) * exp(-t * 36), 0.125 * scale)
    bed(16, 7.21, 0.013, 83, 637, -0.14, 0.37, 0.58)
    waterSound(fx, 16.12, 6.95, 53, 0.036, 375)
    waterSound(fx, 18.5, 2.24, 263, 0.033, 1191)
    for a in (18.85, 19.71, 20.63, 22.11):
        ceramic(fx, a, 0.13, 0.79, -0.25)
        bed(a, 0.35, 0.016, 355, 2571, -0.17, 0.11, 0.22)
    # eggshell
    for a in (23.47, 23.65, 23.81):
        knock(a, 1.55, 0.154, 0.04)
    for j in range(45):
        a = 23.8 + R(0, 0.241)
        put(fx, a, event(0.048, 2270, 12100), R(0.012, 0.089), R(-0.25, 0.25))
    waterSound(fx, 24.01, 0.34, 94, 0.068, 840)
    bed(24.23, 0.37, 0.027, 377, 1512, 0.12)
    fry = 24.69
    fizz(21.11, 2.04, 0.31, 41)
    fizz(fry, 2.71, 1.21, 483)
    waterSound(fx, 24.75, 2.46, 250, 0.037, 1206)
    bed(24.74, 1.05, 0.039, 287, 1337, 0.05, 0.045, 0.83)
    # noodles, boiling and draining
    bed(29.21, 6.99, 0.021, 88, 704, 0.01, 0.27, 0.5)
    waterSound(fx, 29.34, 5.3, 331, 0.029, 654)
    bed(29.71, 0.85, 0.02, 2211, 7500, 0.1, 0.16, 0.66)
    bed(30.04, 1.06, 0.03, 376, 1919, 0, 0.23, 0.67)
    waterSound(fx, 30.04, 1.11, 237, 0.062, 1531)
    fizz(31.35, 3.18, 0.93, 206)
    waterSound(fx, 31.66, 2.82, 178, 0.036, 1171, -0.36)
    ceramic(fx, 34.33, 0.225, 0.783)
    waterSound(fx, 34.56, 1.76, 217, 0.042, 1598, 0.18)
    for a in (35.04, 35.48, 35.94):
        ceramic(fx, a, 0.095, 1.5, 0.22)
    # harmonic rise as the ceramic bowl fills
    for j in range(17):
        waterSound(fx, 36.31 + 0.103 * j, 0.14, 633, 0.046, 475 + j * 45)
    bed(36.32, 1.84, 0.028, 237, 1412, 0.02, 0.08, 0.15)
    bed(36.41, 1.71, 0.019, 1590, 5001, -0.11)
    waterSound(fx, 38.14, 0.24, 47, 0.086, 1591)
    bed(40.85, 1.21, 0.011, 3330, 9547, 0.13, 0.3, 0.72)
    for j in range(38):
        knock(40.87 + R(0, 1.26), R(3, 8), R(0.007, 0.027), R(-0.6, 0.6))
    # noren, bowl and chopsticks
    for a in (42.56, 42.88, 47.28, 48.67, 51.86, 56.91, 61.91):
        bed(a, 0.44, 0.017, 379, 2161, -0.23, 0.18, 0.25)
    bed(47.62, 0.81, 0.025, 126, 779, 0.08, 0.46, 0.23)
    knock(48.395, 0.69, 0.207, 0.045)
    ceramic(fx, 48.409, 0.223, 0.93)
    ceramic(fx, 48.445, 0.109, 1.17)
    for a in [51.94, 52.075, 54.18, 56.59, 62.55, 63.24]:
        knock(a, 2.7, 0.099, 0.26)
        ceramic(fx, a, 0.06, 1.69)
    waterSound(fx, 52.25, 0.64, 37, 0.021, 1382, -0.06)
    for a in [53.12, 53.7, 54.03]:
        waterSound(fx, a, 0.08, 66, 0.039, 1710, -0.06)
    # soft inhale and slurping, pulsed flow with changing mouth resonances
    for a, d, v in [(54.73, 1.17, 1), (55.95, 0.27, 0.6)]:
        t = time(d)
        x = (
            noise(d, 671, 916) * 0.48
            + noise(d, 1165, 1954) * 0.68
            + noise(d, 2511, 5573) * 0.33
            + noise(d, 290, 538) * 0.85
        )
        x *= ramp(t, d, 0.17, 0.072) * (0.8 + 0.21 * sin(37 * t) + 0.11 * sin(121 * t))
        put(fx, a, x, 0.016 * v)
        waterSound(fx, a, d, 203, 0.022 * v, 1154)
    # Breath upon swallowing, lighter laugh on the smile, then dad answers.
    # Brush of the sleeve rising, two quiet contacts with hair, then a release.
    bed(61.71, .63, .014, 228, 2310, .21, .16, .28)
    for a in (62.435, 63.065):
        bed(a, .156, .024, 118, 879, -.19, .021, .09)
        bed(a+.021, .206, .015, 1160, 5630, -.19, .048, .147)
    bed(63.49, .592, .013, 429, 1741, .16, .12, .37)
    bed(58.24, .62, .008, 432, 2977, -.11, .17, .21)
    bed(56.97, 0.49, 0.009, 473, 3625, 0, 0.27, 0.19)
    for a, f, k in [
        (58.54, 288, 0.035),
        (58.81, 260, 0.025),
        (59.98, 119, 0.033),
        (60.19, 109, 0.029),
        (60.48, 98, 0.014),
        (62.53, 266, 0.021),
        (63.06, 243, 0.016),
    ]:
        t = time(0.26)
        ph = tau * f * (0.92 * t + 0.070 * sin(t * 13) * t)
        y = (
            0.55 * noise(0.26, 486, 2755)
            + 0.64 * sin(ph)
            + 0.46 * sin(2 * ph)
            + 0.31 * sin(3 * ph)
            + 0.12 * sin(4 * ph)
        )
        put(fx, a, y * exp(-(((t - 0.1) / 0.063) ** 2)), k, -0.09 if f > 200 else 0.29)
    return reverb(fx, 0.62, 0.185, 0.01)


if __name__ == "__main__" and "music" not in sys.argv:
    if "mix" in sys.argv:
        amb, fx = [
            wavfile.read("sound/" + f + ".wav")[1] / 32768 for f in ["Rain", "Kitchen"]
        ]
    else:
        amb = ambience()
        fx = foley()
        save("Rain", amb)
        save("Kitchen", fx)
    m = wavfile.read("sound/Waltz.wav")[1] / 32768
    mix = 0.9 * amb + fx + m * 0.51
    mix = filt(mix, 35, "highpass")
    mix = np.tanh(mix * 1.94) * 0.94
    save("Mix", mix)
