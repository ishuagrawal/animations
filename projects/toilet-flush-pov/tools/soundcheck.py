"""Sudden steps and holes in a soundtrack: soundcheck.py file..."""
import numpy as np, subprocess, sys
for p in sys.argv[1:]:
    x=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',p,'-f','f32le','-ac','1','-ar','24000','-'],capture_output=True).stdout,np.float32); n=1000; m=len(x)//n; L=10*np.log10((x[:m*n].reshape(m,n)**2).mean(1)+1e-9); k=6; d=np.array([L[i:i+k].mean()-L[i-k:i].mean() for i in range(k,len(L)-k)]); o=[]
    for i in np.argsort(-np.abs(d)):
        if all(abs(i-j)>12 for j,_ in o): o.append((i,d[i]))
        if len(o)==10: break
    q=L<-45; print(p,'steps',[(round(float(i+k)/24,2),round(float(v),1)) for i,v in sorted(o)],'holes',[(round(float(a)/24,2),round(float(b)/24,2)) for a,b in zip(np.flatnonzero(np.diff(np.r_[0,q])==1),np.flatnonzero(np.diff(np.r_[q,0])==-1)+1) if b-a>2])
