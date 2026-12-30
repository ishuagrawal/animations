import subprocess, numpy as np
def size(p):
    o = subprocess.run(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height,pix_fmt','-of','csv=p=0',str(p)],capture_output=True,text=True).stdout.strip().split(',')
    return int(o[0]), int(o[1]), o[2]
def unpack(b, w, h, pf):
    """Native pixel format only: letting ffmpeg convert would clip everything above 1.0"""
    t = np.float16 if 'f16' in pf else np.float32; n = 4 if 'gbrap' in pf else 3; a = np.frombuffer(b, t).reshape(n, h, w).astype(np.float32)
    return np.nan_to_num(np.stack([a[2], a[0], a[1]], -1), posinf=1000)
def read(p):
    w, h, pf = size(p); b = subprocess.run(['ffmpeg','-v','error','-i',str(p),'-f','rawvideo','-pix_fmt',pf,'-'],capture_output=True).stdout
    return unpack(b, w, h, pf)
