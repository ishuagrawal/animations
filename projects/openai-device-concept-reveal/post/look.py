"""python post/look.py OUT.png EV file.exr ...   graded, no haze.  DOT_BLOOM in the environment sets the bloom (.055 if it is not there; the piano set asks for .008, or its sunlit paper glows into the print)"""
import os, sys; sys.path[:0]=['post','post']
import cv2, numpy as np; from exr import read; from grade import grade
ims=[]
for p in sys.argv[3:]:
    ev=float(sys.argv[2]); 
    if '@' in p: p,e=p.split('@'); ev=float(e)
    i=grade(read(p),ev=ev,contrast=1.20,sat=1.04,vig=.10,bl=float(os.environ.get('DOT_BLOOM', .055)),lift=0.,grain=.004).copy(); ims.append(i)
cols=1 if len(ims)==1 else 2; h,w=ims[0].shape[:2]; k=min(1,1900/(cols*w)); ims=[cv2.resize(i,(int(w*k),int(h*k)),interpolation=cv2.INTER_AREA) if k<1 else i for i in ims]
while len(ims)%cols: ims.append(np.zeros_like(ims[0]))
cv2.imwrite(sys.argv[1],np.vstack([np.hstack(ims[r:r+cols]) for r in range(0,len(ims),cols)])[...,::-1])
