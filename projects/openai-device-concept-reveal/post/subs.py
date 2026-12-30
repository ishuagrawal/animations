"""subtitles from the recorded words.  python post/subs.py writes out/openai-device-concept-reveal.srt"""
import os, sys, json; R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0] = [R]; import lines, cut
P = json.load(open(R+'/audio/voice.json'))
BREAK = {'q4': [['Move your finger right,', 'to the black key next to it.']], 'd5': [['Dot, play something', 'from when Dad was twenty.']]}
TOP = set()                      # while the printed music fills the lower half, the words stand above it
def build():
    S = []; prev = None
    for id, t, who, tx, rm, far, pan in lines.L:
        p = P[id]; W = p['words']; at = p['at']; i = 0
        for j_, ln in enumerate(BREAK.get(id, [[tx]])):
            n = len(' '.join(ln).split()); a = at+W[i][1]; b = at+W[min(len(W), i+n)-1][2]; i += n; L = list(ln)
            if who == 'dot' and prev != 'dot': L[0] = 'Dot:  '+L[0]
            prev = who; S.append([a-.03, b+.32, who, L, (id, j_) in TOP])
    for x, y in zip(S, S[1:]): x[1] = max(x[1], x[0]+.9); x[1] = min(x[1], y[0]-.09)
    return S
def ts(t): h, m = int(t//3600), int(t//60) % 60; s = t % 60; return f'{h:02}:{m:02}:{int(s):02},{int(round((s-int(s))*1000)) % 1000:03}'
C_ = cut; FX = ((2.0, 2.6, '[a few soft piano notes]'), (C_.SUN-.1, 2.2, '[the first chord, sunlight]'), (C_.SPIN, 1.6, '[music gets going]'), (C_.BAD, 1.6, '[a piano in the next room]'), (C_.WRONG, 1.1, '[wrong note]'), (C_.RIGHTC, .9, '[one piano note]'), (C_.RIGHT, 2.8, '[Maya plays the Canon in D again, right this time]'), (C_.LIFT+.05, 3., '[a band joins in]'), (C_.SONG, 1.6, '[disco plays quietly]'), (C_.DROP, 3., '[disco fills the room]'), (C_.END_SONG+.1, 1.6, '[the music stops]'), (C_.OUT+.1, 1.2, '[the lamp goes out]'), (C_.ROOMS[0]+.5, 1.0, '[another lamp clicks off]'), (C_.ROOMS[1]+.5, 1.1, '[the front door locks]'), (C_.ROOMS[2]+.7, 2.2, '[a window shade comes down]'), (C_.LAST+.2, 2.6, '[the first piano notes again]'))
if __name__ == '__main__':
    X = [(a, b, '\n'.join(L)) for a, b, w, L, _ in build()]+[(a, a+d, t) for a, d, t in FX if t]; X.sort(); X = [(x, min(y, X[i+1][0]-.01) if i+1 < len(X) and X[i+1][0]-.01 > x+.5 else y, t) for i, (x, y, t) in enumerate(X)]; open(R+'/out/openai-device-concept-reveal.srt', 'w').write('\n'.join(f'{i+1}\n{ts(a)} --> {ts(b)}\n{t}\n' for i, (a, b, t) in enumerate(X))); [print(f'{a:6.2f}-{b:6.2f} {(b-a):.2f}s', w, '|', ' / '.join(L)) for a, b, w, L, _ in build()]
