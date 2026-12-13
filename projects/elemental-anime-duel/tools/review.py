"""Flag runs of frames to check. Values refer to fractions of the whole frame."""
import numpy as np,sys
path=sys.argv[1] if len(sys.argv)>1 else 'build/monitor.csv'
x=np.genfromtxt(path,delimiter=',',names=True)
if len(sys.argv)>2:
    x=x[(x['b']>=float(sys.argv[2]))&(x['b']<float(sys.argv[3]))]
def runs(name,mask,minimum=1):
    idx=np.flatnonzero(mask)
    if not len(idx):return
    groups=[part for part in np.split(idx,np.flatnonzero(np.diff(idx)>1)+1) if len(part)>=minimum]
    if not groups:return
    print(name, len(groups))
    print('  '+' '.join('%.2f-%.2f'%(x['b'][idx[0]],x['b'][idx[-1]]) if len(idx)>1 else '%.2f'%x['b'][idx[0]] for idx in groups))
runs('foreground architecture',x['land']>np.maximum(.00022,x['coverage']*.079))
runs('near geometry', (x['foreground']>.09)|(x['near']<.18))
runs('body vs magic',x['fx']>.41*x['coverage'])
runs('face vs magic',(x['face']>.009)&(x['faceseen']<.62*x['face']))
runs('absent',x['view']<.004,2)
runs('clipped',(x['clip']>.12)|(x['lights']>.434))
runs('dark',(x['level']<.10)|(x['contrast']<.066))
