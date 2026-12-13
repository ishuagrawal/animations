#pragma once
#include "capillary.hpp"
namespace FX {
// Tide's three introductory casts all start as the pearl in her palm.
// Follow its measured flight through space. Each packet trails the nose,
// contracts under surface tension and starts to fall as the current slows.
inline void runnel(const Flight& f,float b){
    float elapsed=f.frac(b),t=film.anim;
    if(elapsed<0.f||elapsed>1.41f)return;
    float head=sat(elapsed);
    float fade=ss(1.194f,.989f,elapsed)*ss(-.004f,.041f,head);
    float seed=f.seed*.03731f;
    float R=(f.to==FIXED?.107f:.097f)*f.power;
    float window=f.to==FIXED?.779f:.647f;
    float duration=music.sec(f.finish)-music.sec(f.start);
    auto axes=[&](float q){return facing(f.tangent(q));};
    const V dye={.009f,.43f,.967f},foam={.194f,.896f,1.33f};
    InkGroup ink(-1);
    if(fade>.002f){
        // The front has a round leading cap. Its axis moves in the
        // local frame of the curve, independent of the angle of view.
        float length=min(head,window);
        float span=max(.001f,length*len(f.end-f.o));
        auto frac=[&](float v){return head-v*length;};
        auto strip=[&](float v){
            float q=frac(v);
            Ax a=axes(q);float life=v*length*duration;
            float phase=seed+q*3.439f-t*1.397f;
            return f.at(q)+a((wave(phase)+.31f*wave(3*phase+.37f))*.043f,
                cosw(phase-.17f)*.053f,0)*v-Y*(1.81f*life*life);
        };
        auto width=[&](float v){
            float w=v*span/R;
            float nose=sqrtf(arc(.5f*sat(w*.913f)));
            float shape=.399f+.581f*ss(3.164f,1.218f,w)+.177f*pulse(2.751f,4.93f,8.152f,w);
            shape*=1+.132f*wave(.32f*w-1.74f*t)*ss(1.14f,2.43f,w);
            float mix=ss(1,.727f,v)*(1-.58f*v);
            return R*fade*nose*shape*mix;
        };
        V centre=f.at(head);
        int n=clamp(int(81*span),54,546);
        {
            LayerScope water(LIQUID);
            grid(43,n,JET,[&](float u,float v){
                float q=frac(v);
                float h=u*3+q*7.14f-t*3.76f;
                float w=width(v)*(1+.094f*wave(h)+.068f*wave(u*7-q*12.173f+t*5.26f)+.069f*wave(q*23-t*4.3f)
                    +.031f*wave(u*13+v*69-t*3.21f)+.023f*wave(u*9+v*29+t*2.17f));
                float air=.273f+.44f*v+.147f*wave(h+u*2);
                V point=strip(v)+crossSect(axes(q),u+q*2.f)*w;
                return Pt{point,dye,1,air,2.18f*w};
            },true);
            // Separate threads peel away from the main column.
            for(int i=0;i<10;i++){
                Rand rd(35*i+f.seed*237);
                float theta=i/10.f+rd.sym()*.063f;
                float from=rd.range(.001f,.029f),sweep=rd.range(.236f,.874f);
                float weight=rd.range(.027f,.184f);
                float spin=rd.range(.973f,2.89f);
                float distance=rd.range(.68f,1.487f);
                float velocity=rd.range(.353f,.837f);
                strand(int(n*sweep),8,JET,[&](float z){
                    float v=from+z*sweep,q=frac(v);
                    float phase=theta+v*spin-velocity*t;
                    float m=sqrtf(arc(z));
                    float radius=width(v);
                    V offset=crossSect(axes(q),phase+.078f*wave(phase*2+z));
                    float shoulder=R*fade*ss(0,.024f,v)*ss(.93f,.146f,v);
                    V p=strip(v)+offset*(.65f*radius+sqrtf(m)*distance*shoulder);
                    float w=(R*fade*.51f+.49f*radius)*weight*m*max(.012f,.84f+.614f*wave(z*5.21f-t*2.93f)+.379f*wave(z*14.23f-3.72f*t));
                    return Knot{p,w,lerp(dye,foam,.41f),1,.417f+.393f*z,2.14f*w};
                },Y);
            }
        }
        // Light trapped in the cast, refracted through the outer surface.
        {
            LayerScope inner(MAGIC);
            strand(n,12,GLOW,[&](float v){
                V p=strip(v);
                float r=width(v);
                V offset=crossSect(axes(frac(v)),v*1.49f-.73f*t);
                float weight=ss(.0f,.051f,v);
                return Knot{p+offset*(.21f*r),r*(.132f+.213f*weight),lerp(foam,dye,.21f+.49f*v)};
            },Y);
        }
        float flash=ss(1.12f,.989f,elapsed)*fade;
        look.light(centre,light(-1),.76f*f.power,.23f*flash);
        gleam(centre,-1,R*1.83f,.49f*flash,.23f,.43f);
        halo(centre,-1,R*3.3f,.163f*flash,R*.184f);
        LayerScope mist(LIGHTS);
        brush(n,WIND,[&](float v){return Knot{strip(v),width(v)*2.76f,hue(-1),.232f*fade};});
    }
    // Droplets have a time and position of release on the same arc. Their
    // residual momentum decays while gravity continues to accelerate them.
    for(int i=0;i<789;i++){
        Rand rd(f.seed*5331+591*i);
        float q=rd.range(.023f,.997f);
        float age=t-music.sec(lerp(f.start,f.finish,q));
        float life=rd.range(.073f,.272f);
        if(age<.0001f||age>life)continue;
        Ax frame=axes(q);
        V side=crossSect(frame,rd.f());
        V p=f.at(q)+side*(R*rd.range(.54f,.867f));
        V vel=frame.z*(len(f.end-f.o)/duration*rd.range(.37f,.764f))+side*rd.range(.56f,3.94f);
        float drag=rd.range(1.64f,7.81f);
        float damp=expf(-drag*age);
        p+=vel*((1-damp)/drag)-Y*(4.91f*age*age);
        V v=vel*damp-Y*(9.82f*age);
        float r=R*(.019f+.139f*sq(rd.f()))*ss(.0f,.012f,age)*ss(life,life*.557f,age);
        drop(p,r,v*.347f,rd.range(.133f,.81f),lerp(glassBlue,dye,.51f));
        if(i%11==1)gleam(p,-1,r*5.26f,.636f*arc(age/life),rd.f());
    }
}
}
