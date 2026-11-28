#!/usr/bin/env python3
"""Offline renderer for the shrine music box (R46).
Mixes real recorded General-MIDI "Music Box" samples (FluidR3_GM, MIT licence)
at note onsets, adds a light wooden-box reverb, wraps the tail onto the start
(so the file loops seamlessly) and encodes a 64 kbps mp3 (< 1 MB each). No live synthesis in the app.
Usage: python3 scripts/render-musicbox.py [out_dir]
"""
import os, re, subprocess, sys, tempfile
import numpy as np
from scipy.signal import fftconvolve, butter, lfilter

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
SAMP = os.path.join(HERE, '..', 'assets', 'soundfont', 'music_box')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'public', 'music')
os.makedirs(OUT, exist_ok=True)

NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
BASE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def midi(n):
    m = re.fullmatch(r'([A-G])([#b]?)(\d)', n)
    v = BASE[m.group(1)] + (1 if m.group(2) == '#' else -1 if m.group(2) == 'b' else 0)
    return 12 * (int(m.group(3)) + 1) + v


_cache = {}


def sample(m):
    if m in _cache:
        return _cache[m]
    name = NAMES[m % 12] + str(m // 12 - 1)
    p = os.path.join(SAMP, name + '.mp3')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    a = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()
    a /= max(1e-6, np.abs(a).max())
    _cache[m] = a
    return a


def seq(spec, shift=0):
    """'E5:1 G5:.5 R:1 [C4,E4]:2' -> list of (start_beat, [midi...], beats)"""
    out, t = [], 0.0
    for tok in spec.split():
        n, d = tok.rsplit(':', 1)
        d = float(d)
        if n != 'R':
            ns = n.strip('[]').split(',')
            out.append((t, [midi(x) + shift for x in ns], d))
        t += d
    return out, t


def render(voices, total_beats, bpm, name, wet=0.30, ceiling=0.70):
    spb = 60.0 / bpm
    L = int(round(total_beats * spb * SR))
    tail = SR * 4
    buf = np.zeros((L + tail, 2), dtype=np.float64)
    for notes, gain in voices:
        for (t0, ms, dur) in notes:
            for m in ms:
                s = sample(m)
                i = int(round(t0 * spb * SR))
                # let long notes ring; slight natural fade at 3.1 s is already in the sample
                n = min(len(s), len(buf) - i)
                buf[i:i + n] += s[:n] * gain
    # wrap pre-reverb tail circularly (notes ringing past the end)
    dry = buf[:L].copy()
    dry[:tail] += 0  # no-op, keep shape
    over = buf[L:]
    k = min(len(over), L)
    dry[:k] += over[:k]
    # wooden-box reverb: short dense decaying noise, low-passed
    rng = np.random.default_rng(7)
    n_ir = int(SR * 1.4)
    t = np.arange(n_ir) / SR
    ir = np.stack([rng.standard_normal(n_ir), rng.standard_normal(n_ir)], 1) * np.exp(-t / 0.28)[:, None]
    b, a = butter(2, 4200 / (SR / 2))
    ir = lfilter(b, a, ir, axis=0)
    ir[:int(0.004 * SR)] *= 0.0
    ir /= np.sqrt((ir ** 2).sum(0)).max()
    # periodic convolution (circular) => the reverb tail wraps onto the start: seamless loop
    reps = 2
    ext = np.concatenate([dry] * reps, 0)
    wetsig = np.stack([fftconvolve(ext[:, c], ir[:, c])[:len(ext)] for c in range(2)], 1)[L:2 * L]
    mix = dry * (1 - wet * 0.5) + wetsig * wet * 2.2
    # gentle high shelf trim against hiss: lowpass 11 kHz
    b2, a2 = butter(2, 11000 / (SR / 2))
    mix = lfilter(b2, a2, np.concatenate([mix, mix, mix], 0), axis=0)[L:2 * L]
    peak = np.abs(mix).max()
    mix *= ceiling / peak
    return mix.astype(np.float32), L / SR


def encode(mix, name):
    with tempfile.NamedTemporaryFile(suffix='.f32', delete=False) as f:
        mix.tofile(f.name)
        raw = f.name
    base = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', raw]
    subprocess.run(base + ['-c:a', 'libmp3lame', '-b:a', '64k', os.path.join(OUT, name + '.mp3')], check=True)
    os.unlink(raw)


def join(*parts):
    return ' '.join(parts)


# ---------------------------------------------------------------- scores
def accomp_pattern(chords, unit, bass_oct_shift=0, mel_gain=1.0):
    """chords: list of (bass, [upper...]) one per `unit` beats; bass on beat 1, uppers after."""
    out, t = [], 0.0
    for bass, up in chords:
        out.append((t, [midi(bass) + bass_oct_shift], unit))
        for j, u in enumerate(up):
            out.append((t + unit * (j + 1) / (len(up) + 1), [midi(u)], unit))
        t += unit
    return out


def song_t1():  # Brahms lullaby (Wiegenlied) - C major written, 3/4
    pu = 'E5:.5 E5:.5'
    body = 'G5:2 E5:.5 E5:.5  G5:2 E5:.5 G5:.5  C6:2 B5:.5 A5:.5  A5:2 G5:1  D5:1 E5:1 F5:1  E5:2 D5:1  C5:2'
    mel_spec = pu + ' ' + body
    mel1, tot = seq(mel_spec)           # 21 beats = 7 bars (pickup completes the previous bar)
    mel_hi, _ = seq(mel_spec, 12)
    # harmony per bar (3 beats) incl. pickup bar offset: bar0 holds the pickup (1 beat) + nothing
    bars = [('C3', ['E4', 'G4']), ('C3', ['E4', 'G4']), ('F3', ['A4', 'C5']), ('F3', ['A4', 'C5']),
            ('G3', ['B3', 'D4']), ('G3', ['B3', 'D4']), ('C3', ['E4', 'G4'])]
    acc1 = accomp_pattern(bars, 3)
    acc1 = [(t + 1, m, d) for (t, m, d) in acc1][:]  # starts after pickup
    # last bar shortened to 2 beats by loop wrap; fine
    voices, off = [], 0.0
    reps = 4
    for r in range(reps):
        m = mel_hi if r % 2 == 1 else mel1
        voices.append(([(t + off, ms, d) for (t, ms, d) in m], 1.0))
        voices.append(([(t + off, ms, d) for (t, ms, d) in acc1 if t + 0 < 21], 0.42))
        off += tot
    return voices, reps * tot, 66


def song_t2():  # Twinkle twinkle - 4/4
    line = {
        1: 'C5:1 C5:1 G5:1 G5:1 A5:1 A5:1 G5:2',
        2: 'F5:1 F5:1 E5:1 E5:1 D5:1 D5:1 C5:2',
        3: 'G5:1 G5:1 F5:1 F5:1 E5:1 E5:1 D5:2',
    }
    spec = join(line[1], line[2], line[3], line[3], line[1], line[2])
    mel, tot = seq(spec)
    mel_hi, _ = seq(spec, 12)
    # bass per 2 beats
    prog = ['C', 'C', 'F', 'C',  'F', 'C', 'G', 'C',  'C', 'F', 'C', 'G',  'C', 'F', 'C', 'G',  'C', 'C', 'F', 'C',  'F', 'C', 'G', 'C']
    ch = {'C': ('C3', ['E4', 'G4']), 'F': ('F3', ['A3', 'C4']), 'G': ('G3', ['B3', 'D4'])}
    acc = accomp_pattern([ch[x] for x in prog], 2)
    voices, off = [], 0.0
    for r, m in enumerate([mel, mel_hi, mel]):
        voices.append(([(t + off, ms, d) for (t, ms, d) in m], 1.0))
        voices.append(([(t + off, ms, d) for (t, ms, d) in acc], 0.40))
        off += tot
    return voices, 3 * tot, 80


def song_t3():  # Satie Gymnopedie No.1 style - D major 3/4, slow
    bars_total = 26
    G = ('G3', ['B3', 'D4', 'F#4'])
    D = ('D3', ['A3', 'C#4', 'F#4'])
    acc = []
    for b in range(bars_total):
        bass, up = G if b % 2 == 0 else D
        t = b * 3
        acc.append((t, [midi(bass)], 3))
        acc.append((t + 1, [midi(u) for u in up], 2))
    phrase = 'F#5:3  A5:2 G5:1  F#5:2 C#5:1  B4:2 C#5:1  D5:3'
    phrase2 = 'F#5:3  A5:2 G5:1  F#5:2 C#5:1  B4:2 C#5:1  A4:3'
    p1, d1 = seq(phrase)
    p2, d2 = seq(phrase2)
    lo, _ = seq(phrase, -12)
    melody, t = [], 6.0  # two bars of intro
    for ph in (p1, p2, p1, lo):
        melody += [(tt + t, ms, d) for (tt, ms, d) in ph]
        t += 15 + 3  # 5 bars + 1 bar answer rest
    return [(melody, 1.0), (acc, 0.50)], bars_total * 3, 56


def song_t4():  # Pachelbel Canon in D - main melody over the ground bass
    bass = ['D3', 'A3', 'B3', 'F#3', 'G3', 'D3', 'G3', 'A3']
    chords = [['D4', 'F#4', 'A4'], ['A3', 'C#4', 'E4'], ['B3', 'D4', 'F#4'], ['F#3', 'A3', 'C#4'],
              ['G3', 'B3', 'D4'], ['D4', 'F#4', 'A4'], ['G3', 'B3', 'D4'], ['A3', 'C#4', 'E4']]
    theme = ['F#5', 'E5', 'D5', 'C#5', 'B4', 'A4', 'B4', 'C#5']
    arp = [['D5', 'F#5', 'A5'], ['E5', 'A5', 'C#6'], ['D5', 'F#5', 'B5'], ['C#5', 'F#5', 'A5'],
           ['B4', 'D5', 'G5'], ['A4', 'D5', 'F#5'], ['B4', 'D5', 'G5'], ['C#5', 'E5', 'A5']]
    quarters = [['F#5', 'A5'], ['E5', 'C#6'], ['D5', 'B5'], ['C#5', 'A5'], ['B4', 'G5'], ['A4', 'F#5'], ['B4', 'G5'], ['C#5', 'A5']]
    bassv, melv, accv = [], [], []
    for c in range(6):
        t0 = c * 16
        for i in range(8):
            bassv.append((t0 + 2 * i, [midi(bass[i])], 2))
            accv.append((t0 + 2 * i + 1, [midi(x) for x in chords[i][1:]], 1))
        if c in (0, 3, 5):
            for i in range(8):
                melv.append((t0 + 2 * i, [midi(theme[i])], 2))
        elif c == 4:
            for i in range(8):
                melv.append((t0 + 2 * i, [midi(theme[i]) + 12], 2))
        elif c == 1:
            for i in range(8):
                melv.append((t0 + 2 * i, [midi(quarters[i][0])], 1))
                melv.append((t0 + 2 * i + 1, [midi(quarters[i][1])], 1))
        else:
            for i in range(8):
                for j in range(4):
                    melv.append((t0 + 2 * i + j * 0.5, [midi(arp[i][[0, 1, 2, 1][j]])], 0.5))
    return [(bassv, 0.62), (accv, 0.30), (melv, 1.0)], 96, 60


def song_t5():  # Greensleeves - A minor 3/4
    pu = 'A4:1'
    v1 = ('C5:2 D5:1  E5:1.5 F5:.5 E5:1  D5:1.5 B4:.5 G4:1  A4:1 B4:1 C5:1  A4:1.5 A4:.5 G#4:1  '
          'A4:1 B4:1.5 G#4:.5  E4:3')
    v1 = v1.replace('A4:1 B4:1.5 G#4:.5  E4:3', 'B4:1.5 G#4:.5 E4:1  A4:2')
    v2 = ('C5:2 D5:1  E5:1.5 F5:.5 E5:1  D5:1.5 B4:.5 G4:1  A4:.5 B4:.5 C5:.5 B4:.5 A4:.5 G#4:.5  F#4:1 G#4:1 A4:1  A4:2')
    s1 = pu + ' ' + v1   # 1 + 6 bars*3 + 2 = 21
    s2 = pu + ' ' + v2   # 1 + 15 + 2
    s1c, t1 = seq(s1)
    s2c, t2 = seq(s2)

    def harm(spec_bars):
        out, t = [], 1.0
        ch = {'Am': ('A3', ['C4', 'E4']), 'C': ('C3', ['E4', 'G4']), 'G': ('G3', ['B3', 'D4']), 'E': ('E3', ['G#3', 'B3'])}
        for k in spec_bars:
            b, up = ch[k]
            out.append((t, [midi(b)], 3))
            for j, u in enumerate(up):
                out.append((t + 1 + j, [midi(u)], 1))
            t += 3
        return out
    h1 = harm(['Am', 'C', 'G', 'Am', 'Am', 'E', 'Am'])
    h2 = harm(['Am', 'C', 'G', 'Am', 'E', 'Am'])
    voices, off = [], 0.0
    for r, sh in enumerate([12, 0, 12]):
        for (m, h, tt) in ((s1c, h1, t1), (s2c, h2, t2)):
            mm = [(t + off, [x + sh for x in ms], d) for (t, ms, d) in m]
            voices.append((mm, 1.0))
            voices.append(([(t + off, ms, d) for (t, ms, d) in h], 0.42))
            off += tt
    return voices, off, 66


SONGS = {'t1': song_t1, 't2': song_t2, 't3': song_t3, 't4': song_t4, 't5': song_t5}

if __name__ == '__main__':
    only = sys.argv[2:] or list(SONGS)
    for k in only:
        voices, beats, bpm = SONGS[k]()
        mix, secs = render(voices, beats, bpm, k)
        encode(mix, k)
        print(k, 'beats', beats, 'bpm', bpm, 'secs %.1f' % secs, 'peak %.3f' % np.abs(mix).max())
