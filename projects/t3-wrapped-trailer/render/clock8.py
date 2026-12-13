"""The film's clock: the bars of its music ("Neon Reverie", 115 BPM, see music/track8.py). Everything
that matters lands on one: liftoff as the drums drop out (bar 7), the journey into the first chapter
on the drop (bar 8), a chapter every three bars, the answer on the second drop, the card on the last."""

BAR = 4 * 60 / 115.0
FIRST = 0.026  # the track's first downbeat


def bar(n):
    return FIRST + n * BAR


LIFT, DROP_IN = bar(7), bar(8)  # liftoff; the beat drops and the slideshow sets off
CHAPTER0, CHAPTER_BARS = 9.5, 3
QUESTION, ANSWER, HIT, HOME = bar(33.5), bar(36), bar(40), bar(44)
LAST = 100.0
