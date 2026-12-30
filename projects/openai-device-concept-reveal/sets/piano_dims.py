"""Shared measurements of the upright piano, centimetres.  Dot stands at the origin on the closed rear half of the top lid (z = 0).  x to the right (treble), y away from the player towards the wall, z up.
The player sits at -y.  The front half of the lid is folded back, so the piano is open from y = -24 to y = -7 and one looks down on to the hammers."""
PITCH = 1.375                                   # one semitone along the hammer row and the strings
def X(m): return (m-72.5)*PITCH                 # the hammer and the strings of midi note m (C5 = 72 at -.69, C sharp 5 = 73 at +.69)
LO, HI = 21, 108; X0, X1 = X(LO)-4.5, X(HI)+5.5  # inside faces of the case
LID_FRONT = -7.                                 # front edge of the rear lid, on which Dot stands (its feet reach y = -5.6)
OPEN = (-24., -7.)                              # the opening, front to back
YS = -9.0                                       # the front of the strings (they stand nearly upright; the hammers strike towards +y)
ZH = -15.5                                      # height at which the hammers strike
REST = 4.6                                      # distance from a resting hammer's nose to the strings
RADIUS = 13.0; PIVOT = (YS-1.4, ZH-RADIUS)      # (y, z) of the axle the hammer swings on, measured with the nose touching the string at YS
FRONT = -24.5                                   # inner face of the upper front board; its top edge is at z = -1.5; it is 2 cm thick
DESK = (-27.2, -22.0)                           # (y, z) where the lower edge of the sheet music stands on the desk; the sheet leans back 12 degrees against the front board
KEY_Z = -46.; KEY_BACK, KEY_FRONT = -29.5, -44.5 # top of the white keys; from the red felt to the player's edge.  Octave 16.5 cm
def KX(m):                                      # centre of key m, white or black, lined up so that C5 and C sharp 5 sit near x = 0
    o, k = divmod(m-60, 12); w = 16.5/7; p = {0:0, 2:1, 4:2, 5:3, 7:4, 9:5, 11:6}
    if k in p: return (o*7+p[k]+.5)*w-16.5-w*.5-.7
    return (o*7+{1:.96, 3:2.04, 6:3.93, 8:5., 10:6.07}[k])*w-16.5-w*.5-.7
# THE MUSIC IS AN OBLONG ALBUM (landscape): each page 27 wide, 19 high, standing at DESK, so its top edge ends BELOW the top of the front board (z about -3.5) and never hides Dot or the hammers.
SHEET = (27., 19.); SHEET_X = 0.                 # width and height of the page that shows; x of its middle
