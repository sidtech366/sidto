"""Sidto — 9 और मौलिक भक्ति धुनें (देवता / व्रत-त्योहार अनुसार)। सब कुछ शून्य से संश्लेषित —
कोई सैंपल या रिकॉर्डिंग नहीं, इसलिए किसी और का कॉपीराइट नहीं।
Usage: python3 make_music2.py <output-folder>
"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_music as M
from make_music import SR, N, DUR, note, place, env_adsr, lowpass, highpass, bandpass, tanpura, bell, bansuri, shehnai, swarmandal, dholak_dha, dholak_na, dholak_ge, manjira, pad, master

rng = np.random.default_rng(11)

# ---------------------------------------------------------------- नए वाद्य
def shankh(dur=2.8, f0=233, amp=.32):
    """शंख — धीमी उठान, भारी हार्मोनिक, साँस की हवा, अंत में हल्का ऊपर उठता सुर"""
    n = int(dur * SR); t = np.arange(n) / SR
    f = f0 * (1 + .015 * np.clip((t - dur * .55) / (dur * .45), 0, 1) ** 2) * (1 + .004 * np.sin(2 * np.pi * 5.5 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = sum(np.sin(h * ph) * (1 / h ** .6) * (1 + .4 * np.sin(2 * np.pi * (.7 + h * .13) * t)) for h in range(1, 14))
    tone = bandpass(tone, 180, 4200)
    air = bandpass(rng.normal(0, 1, n), 800, 5000) * .12
    e = env_adsr(n, .45, .2, .9, .7) * (1 + .15 * np.sin(2 * np.pi * .9 * t))
    s = (tone / np.max(np.abs(tone)) + air) * e
    return amp * s / np.max(np.abs(s))

def damru(t0, buf, bursts=8, rate=12.0, amp=.22):
    """डमरू — तेज़ दोतरफ़ा थाप"""
    for k in range(bursts):
        for j in range(5):
            tt = t0 + k * .52 + j / rate
            n = int(.12 * SR); t = np.arange(n) / SR
            f = (300 if j % 2 else 250) * (1 + .2 * np.exp(-t * 40))
            hit = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 32) + highpass(rng.normal(0, 1, n), 2500) * np.exp(-t * 80) * .3
            place(buf, amp * (1 - .1 * j) * hit, tt)

def nagara(amp=.6):
    n = int(1.1 * SR); t = np.arange(n) / SR
    f = 48 + 45 * np.exp(-t * 9)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.2)
    skin = bandpass(rng.normal(0, 1, n), 200, 1800) * np.exp(-t * 25) * .35
    return amp * (body + skin)

def harmonium(buf, chord_notes, start, dur, amp=.08):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.zeros(n)
    for f in chord_notes:
        for det in (0, .0025):                           # दो रीड
            ph = 2 * np.pi * f * (1 + det) * t
            s += sum(np.sin(h * ph) / h for h in range(1, 10))
    s = lowpass(s, 3200) * env_adsr(n, .12, .1, .9, .35) * (1 + .06 * np.sin(2 * np.pi * 4.8 * t))   # धौंकनी
    place(buf, amp * s / np.max(np.abs(s)), start)

def sitar_pluck(f, dur=1.6, amp=.2, meend=0.0):
    n = int(dur * SR); t = np.arange(n) / SR
    ff = f * (1 + meend * np.clip(t / .25, 0, 1))
    ph = 2 * np.pi * np.cumsum(ff) / SR
    s = sum(np.sin(h * ph) * np.exp(-t * (1.6 + h * .55)) * (1.2 if h in (2, 3) else 1) / h ** .8 for h in range(1, 18))
    buzz = np.sign(np.sin(ph)) * np.exp(-t * 9) * .05                 # जवारी की झनक
    s = (s + buzz) * env_adsr(n, .002, .03, 1, .2)
    return amp * s / np.max(np.abs(s))

def sitar(buf, phrase, start, beat=.36, amp=.2, octave=0):
    t = start
    for item in phrase:
        sw, beats = item[0], item[1]; o = item[2] if len(item) > 2 else 0
        if sw != "-": place(buf, sitar_pluck(note(sw, octave + o), dur=max(.7, beats * beat + .6), amp=amp), t)
        t += beats * beat

def ghanta_roll(buf, start, end, gap=.9, f=980, amp=.06):
    t = start
    while t < end:
        place(buf, bell(f * (1 + rng.uniform(-.02, .02)), dur=3, amp=amp * rng.uniform(.7, 1)), t); t += gap * rng.uniform(.8, 1.2)

def keherwa(buf, start, end, bpm=96, amp=1.0):
    beat = 60 / bpm / 2; pat = ["dha", "ge", "na", "ti", "na", "ka", "dhi", "na"]; t = start; k = 0
    while t < end:
        s = pat[k % 8]
        if s in ("dha", "dhi"): place(buf, dholak_dha(.5 * amp), t); place(buf, dholak_na(.16 * amp), t)
        elif s == "ge": place(buf, dholak_ge(.38 * amp), t)
        else: place(buf, dholak_na((.24 if s == "na" else .16) * amp), t)
        if k % 2 == 0: place(buf, manjira(.06 * amp if k % 4 else .09 * amp), t)
        t += beat; k += 1

def dadra(buf, start, end, bpm=132, amp=1.0, nagara_on=False):
    beat = 60 / bpm; pat = ["dha", "dhi", "na", "dha", "ti", "na"]; t = start; k = 0
    while t < end:
        s = pat[k % 6]
        if s in ("dha", "dhi"): place(buf, dholak_dha(.55 * amp), t)
        else: place(buf, dholak_na(.25 * amp), t)
        if nagara_on and k % 6 == 0: place(buf, nagara(.45 * amp), t)
        place(buf, manjira(.07 * amp if k % 3 else .1 * amp), t)
        t += beat; k += 1

# ---------------------------------------------------------------- धुनें (24 सेकंड)
def track_shiv():          # महादेव — शंख, डमरू, भारी तानपूरा, भैरव ठाठ
    b = np.zeros(N + SR * 5)
    place(b, shankh(3.2, 233, .34), 0.0)
    tanpura(b, 2.2, DUR, cycle=4.8, amp=.24)
    pad(b, [note("S", -2), note("P", -2), note("S", -1)], 2.0, DUR - 2, amp=.07)
    damru(3.0, b, bursts=6); damru(14.5, b, bursts=5, amp=.18)
    for t in (3.0, 9.0, 15.0, 21.0): place(b, bell(700, dur=5, amp=.1), t)
    p = [("S", 2), ("r", 1), ("G", 1), ("m", 2), ("P", 3), ("-", 1), ("d", 2), ("P", 2), ("m", 1), ("G", 1), ("r", 2), ("S", 4), ("-", 1),
         ("G", 1), ("m", 1), ("P", 2), ("d", 1), ("N", 1), ("S", 4, 1), ("N", 1), ("d", 1), ("P", 2), ("m", 1), ("G", 1), ("r", 1), ("S", 5)]
    bansuri(b, p, 5.0, amp=.22, octave=0, vib=4.6, bright=.12)
    return b[:N]

def track_krishna():       # कृष्ण — बाँसुरी (यमन), हल्का केहरवा
    b = np.zeros(N + SR * 5)
    swarmandal(b, 0.0, amp=.1)
    tanpura(b, 0.3, DUR, cycle=4.4, amp=.17)
    keherwa(b, 6.0, DUR - 1.2, bpm=88, amp=.65)
    p1 = [("N", 1, -1), ("R", 1), ("G", 2), ("M", 1), ("D", 1), ("N", 2), ("D", 1), ("P", 1), ("M", 1), ("G", 1), ("R", 2), ("S", 3), ("-", 1),
          ("G", 1), ("M", 1), ("D", 2), ("N", 1), ("S", 1, 1), ("R", 2, 1), ("S", 2, 1), ("N", 1), ("D", 1), ("P", 2), ("M", 1), ("G", 1), ("R", 1), ("S", 4)]
    bansuri(b, p1, 1.2, amp=.26, vib=5.4, bright=.2)
    bansuri(b, p1[:14] + [("S", 6)], 14.8, amp=.24, vib=5.4, bright=.2)
    for t in (1.0, 12.5): place(b, bell(1320, amp=.06), t)
    return b[:N]

def track_ganesh():        # गणपति वंदना — हारमोनियम, ढोलक, मंजीरा (भूपाली)
    b = np.zeros(N + SR * 5)
    place(b, shankh(2.4, 233, .26), 0.0)
    tanpura(b, 1.6, DUR, amp=.12)
    chords = [[note("S", -1), note("G", -1), note("P", -1)], [note("P", -2), note("R", -1), note("P", -1)]]
    t = 2.0; k = 0
    while t < DUR - 1: harmonium(b, chords[k % 2], t, 2.6, amp=.06); t += 2.5; k += 1
    keherwa(b, 2.0, DUR - 1.0, bpm=100)
    ph = [("S", 2), ("R", 2), ("G", 4), ("P", 2), ("G", 2), ("R", 2), ("S", 2), ("R", 2), ("G", 2), ("P", 4), ("D", 2), ("P", 2), ("G", 4), ("-", 2),
          ("G", 2), ("P", 2), ("D", 2), ("S", 4, 1), ("D", 2), ("P", 2), ("G", 2), ("R", 2), ("S", 6)]
    shehnai(b, ph, 2.4, amp=.17); shehnai(b, ph, 13.4, amp=.16)
    ghanta_roll(b, 2.0, 5.0, gap=.5, amp=.05)
    return b[:N]

def track_lakshmi():       # लक्ष्मी / दीपावली — सितार, शहनाई, घंटियाँ (खमाज)
    b = np.zeros(N + SR * 5)
    swarmandal(b, 0.0, amp=.12)
    tanpura(b, 0.2, DUR, amp=.14)
    sp = [("S", 1), ("G", 1), ("m", 1), ("P", 2), ("D", 1), ("n", 1), ("D", 1), ("P", 2), ("m", 1), ("G", 2), ("-", 1),
          ("G", 1), ("m", 1), ("P", 1), ("D", 1), ("N", 1), ("S", 3, 1), ("n", 1), ("D", 1), ("P", 1), ("m", 1), ("G", 1), ("R", 1), ("S", 3)]
    sitar(b, sp, 1.0, amp=.22); sitar(b, sp, 9.8, amp=.2)
    keherwa(b, 9.6, DUR - 1.0, bpm=104, amp=.8)
    sh = [("G", 2), ("m", 2), ("P", 4), ("D", 2), ("n", 2), ("D", 2), ("P", 2), ("m", 2), ("G", 2), ("R", 2), ("S", 6)]
    shehnai(b, sh, 18.0, amp=.15)
    ghanta_roll(b, 0.4, DUR - 2, gap=1.6, f=1240, amp=.05)
    return b[:N]

def track_durga():         # माँ दुर्गा / नवरात्रि — नगाड़ा, दादरा (गरबा), शंख, शहनाई
    b = np.zeros(N + SR * 5)
    place(b, shankh(2.6, 247, .32), 0.0)
    for t in (2.4, 2.9, 3.4): place(b, nagara(.55), t)
    tanpura(b, 2.4, DUR, amp=.12)
    dadra(b, 3.9, DUR - 1.0, bpm=138, nagara_on=True)
    ph = [("S", 1), ("R", 1), ("g", 2), ("m", 1), ("P", 1), ("g", 2), ("R", 1), ("g", 1), ("m", 2), ("P", 2), ("d", 2), ("P", 2), ("m", 1), ("g", 1), ("R", 1), ("S", 3),
          ("P", 1), ("d", 1), ("n", 2), ("S", 2, 1), ("n", 1), ("d", 1), ("P", 2), ("m", 1), ("g", 1), ("R", 2), ("S", 4)]
    shehnai(b, ph, 4.0, amp=.18); shehnai(b, ph, 14.0, amp=.18)
    return b[:N]

def track_ram():           # राम धुन / हनुमान — हारमोनियम, धीमा ढोलक, बाँसुरी (बिलावल)
    b = np.zeros(N + SR * 5)
    tanpura(b, 0.0, DUR, amp=.15)
    chords = [[note("S", -1), note("G", -1), note("P", -1)], [note("m", -2), note("S", -1), note("D", -1)], [note("P", -2), note("N", -2), note("R", -1)]]
    t = 0.4; k = 0
    while t < DUR - 1: harmonium(b, chords[k % 3], t, 2.2, amp=.07); t += 2.0; k += 1
    keherwa(b, 4.4, DUR - 1.2, bpm=84, amp=.75)
    p = [("S", 2), ("R", 1), ("G", 1), ("m", 2), ("P", 2), ("D", 1), ("P", 1), ("m", 1), ("G", 1), ("R", 2), ("S", 2), ("-", 1),
         ("G", 1), ("P", 2), ("D", 1), ("N", 1), ("S", 2, 1), ("N", 1), ("D", 1), ("P", 2), ("m", 1), ("G", 1), ("R", 1), ("S", 4)]
    bansuri(b, p, 1.6, amp=.24, vib=5.0); bansuri(b, p[:12] + [("S", 4)], 14.0, amp=.22, vib=5.0)
    for t in (0.4, 12.0): place(b, bell(880, amp=.08), t)
    return b[:N]

def track_vishnu():        # विष्णु / एकादशी / पूर्णिमा — शंख, घंटा, शांत बाँसुरी (यमन)
    b = np.zeros(N + SR * 5)
    place(b, shankh(3.0, 233, .3), 0.0)
    tanpura(b, 1.8, DUR, cycle=5.0, amp=.2)
    pad(b, [note("S", -1), note("G", -1), note("P", -1), note("N", -1)], 1.6, DUR - 1.6, amp=.06)
    for t, f in ((2.2, 800), (8.4, 1200), (14.6, 800), (20.0, 1200)): place(b, bell(f, dur=5, amp=.08), t)
    p = [("G", 2), ("R", 1), ("S", 1), ("N", 2, -1), ("R", 2), ("G", 4), ("M", 2), ("D", 2), ("P", 4), ("-", 1),
         ("M", 1), ("G", 2), ("R", 2), ("S", 3), ("-", 1), ("N", 1, -1), ("R", 1), ("G", 2), ("M", 2), ("D", 2), ("N", 2), ("S", 6, 1)]
    bansuri(b, p, 3.2, amp=.22, vib=4.8, bright=.12)
    return b[:N]

def track_surya():         # सूर्य / संक्रांति / सुप्रभात — भैरव, सितार, तानपूरा, पक्षी-सी घंटियाँ
    b = np.zeros(N + SR * 5)
    tanpura(b, 0.0, DUR, cycle=4.6, amp=.2)
    sp = [("S", 2), ("r", 1), ("G", 1), ("m", 2), ("P", 2), ("d", 2), ("P", 2), ("m", 1), ("G", 1), ("r", 2), ("S", 3), ("-", 1),
          ("G", 1), ("m", 1), ("d", 2), ("N", 1), ("S", 3, 1), ("N", 1), ("d", 1), ("P", 2), ("m", 1), ("G", 1), ("r", 1), ("S", 4)]
    sitar(b, sp, 1.0, beat=.42, amp=.22)
    for t in np.arange(2.0, DUR - 3, 3.1): place(b, bell(2100 + rng.uniform(-200, 200), dur=1.6, amp=.03), t)
    pad(b, [note("S", -1), note("P", -1)], 0.5, DUR - .5, amp=.05)
    return b[:N]

def track_aarti():         # आरती — लगातार घंटा, मंजीरा, ढोलक, हारमोनियम (भक्तिमय उत्सव)
    b = np.zeros(N + SR * 5)
    place(b, shankh(2.2, 233, .28), 0.0)
    tanpura(b, 1.4, DUR, amp=.1)
    ghanta_roll(b, 1.4, DUR - 2.2, gap=.42, f=1050, amp=.05)
    keherwa(b, 1.6, DUR - 1.0, bpm=112)
    chords = [[note("S", -1), note("G", -1), note("P", -1)], [note("S", -1), note("m", -1), note("D", -1)]]
    t = 1.6; k = 0
    while t < DUR - 1: harmonium(b, chords[k % 2], t, 2.3, amp=.06); t += 2.14; k += 1
    ph = [("S", 2), ("S", 1), ("R", 1), ("G", 2), ("G", 2), ("m", 2), ("G", 2), ("R", 2), ("S", 2), ("R", 2), ("G", 2), ("P", 4), ("-", 2),
          ("P", 2), ("D", 2), ("P", 2), ("m", 2), ("G", 2), ("R", 2), ("G", 2), ("S", 6)]
    shehnai(b, ph, 2.0, amp=.16); shehnai(b, ph, 13.0, amp=.16)
    return b[:N]

TRACKS = [("shiv-damru", track_shiv), ("krishna-bansuri", track_krishna), ("ganesh-vandana", track_ganesh), ("lakshmi-deep", track_lakshmi),
          ("durga-nagara", track_durga), ("ram-dhun", track_ram), ("vishnu-shankh", track_vishnu), ("surya-prabhat", track_surya), ("aarti-ghanta", track_aarti)]

if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "."
    os.makedirs(out, exist_ok=True)
    only = sys.argv[2:]
    for name, fn in TRACKS:
        if only and name not in only: continue
        M.rng = np.random.default_rng(abs(hash(name)) % 1000)
        master(fn(), name, out); print("ok", name)
