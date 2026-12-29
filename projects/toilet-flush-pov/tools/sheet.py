"""sheet.py OUT.png COLS WIDTH img..."""
import sys
from PIL import Image
o,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); im=[Image.open(f).convert('RGB') for f in sys.argv[4:]]; im=[a.resize((w,round(a.height*w/a.width)),Image.LANCZOS) for a in im]; h=max(a.height for a in im); r=-(-len(im)//c); S=Image.new('RGB',(c*w,r*h))
for i,a in enumerate(im): S.paste(a,(i%c*w,i//c*h))
S.save(o)
