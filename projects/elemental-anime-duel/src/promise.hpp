#pragma once
#include "magma.hpp"
#include "nautilus.hpp"

namespace FX {
// One flame and one mouthful of water. Both are conserved through the
// reverse angles, the preparation and the release into their flight paths.
inline void lamplight(V o,float size,float time,V draught,float gain=1,bool volume=true){
    if(size<.0008f||gain<.008f)return;
    float flicker=1+.106f*wave(2.81f*time+.011f)+.065f*wave(time*4.81f+1.17f);
    float rise=size*flicker;
    Ax axis=upright(draught,Z);
    auto flame=[&](float y){
        return o+axis(.147f*sin(10.74f*time-5.f*y)*y+.116f*y*sq(y),
                        y*flicker,.09f*wave(y*1.14f-2.28f*time)*y)*size;
    };
    LayerScope l(MAGIC);InkGroup group(-1);
    if(volume){
        LayerScope vapour(TRANSLUCENT);
        V center=o+axis.y*(size*.614f);
        grid(38,23,UPFLAME,[&](float u,float v){
            V p=polar(TAU*u,PI*(v-.5f));
            return Pt{center+p*(size*.873f),o,gain,size,time,axis.y};
        },true,false);
    }
    auto tongue=[&](int j,float angle,float length,float w,float offset,float clock,float k){
        float spin=wave(clock*.69f-j*.36f);
        float lean=.107f+.174f*spin;
        if(volume){
            length*=j?.953f:.87f;
            w*=j?.507f:.606f;
        }
        grid(j==0?47:16,j==0?51:29,TORCH,[&](float u,float v){
            float f=clock*1.74f-v*.84f;
            float q=(offset+length*v);
            V place=flame(q);
            V radial=axis(hor(TAU*(angle+.29f*v+.041f*wave(f))));
            if(j>0)place+=radial*(size*(.113f+.157f*arc(v)+lean*sq(v))*(volume?.92f:1.f));
            float width=w*pwr(arc(v),.639f)*(1.35f-.976f*v);
            width*=1+.13f*wave(v*1.62f-clock)+.14f*wave(u*3.f-v*.723f+clock*.441f);
            width*=1+.06f*wave(5*u+2.91f*v-time*3.1f)+.08f*wave(2*u+.17f);
            if(volume&&j){
                width*=.863f+.253f*wave(f*2.96f+v*4.77f);
                place+=radial*size*v*(.061f*wave(f*1.536f+v));
            }
            float turn=u+v*.46f;
            V point=place+axis(hor(TAU*turn))*(size*width);
            return Pt{point,V{1,1,.94f}*(.79f+.21f*k),1,j*1.436f,k};
        },true);
    };
    tongue(0,0,1,.279f,0,time*1.419f,.37f);
    for(int j=1;j<=9;j++){
        Rand rd(j*7931);
        float phase=rd.f();
        float clock=phase+time*rd.range(1.46f,2.574f);
        float length=.337f+.237f*wave(clock)+.251f*rd.f();
        float w=.068f+.071f*rd.f();
        tongue(j,j/9.f+.036f*time,length,w,.067f+.17f*rd.f(),clock,-.68f+rd.f()*.62f);
    }
    if(volume){
        // Bright curling filaments flare and detach from the edge of the
        // flame. Their roots stay embedded in the moving tongue.
        LayerScope rim(LIGHTS);
        for(int i=0;i<17;++i){
            Rand r(18931+i*671);
            float cycle=fract(r.f()+time*r.range(1.28f,3.49f));
            float base=r.range(.067f,.721f)+.286f*cycle;
            float h=r.range(.12f,.36f)*(.84f+.21f*cycle);
            float angle=i*.0613f+time*.123f+cycle*.12f;
            float roll=r.range(.103f,.339f)*(i%5==0?-1:1);
            float wid=r.range(.0051f,.0217f)*size*arc(cycle);
            brush(26,PARTICLE,[&](float u){
                float q=base+u*h;
                V a=axis(hor(TAU*(angle+roll*u)));
                float spread=.289f-.169f*q+.046f*wave(2*q-1.14f*time);
                V p=flame(q)+a*size*(spread+cycle*.137f+.043f*arc(u));
                V color=lerp(light(1),hue(1),u)*1.39f;
                return Knot{p,wid*sqrtf(arc(u)),color,.623f*gain,.81f,.29f};
            });
        }
    }
    for(int i=0;i<(volume?94:53);i++){
        Rand rd(i*83741);
        float f=fract(rd.f()+time*rd.range(.87f,2.47f));
        float q=rd.f()+.173f*f;
        V dir=axis(hor(q*TAU));
        V point=flame(.21f+f*1.016f)+dir*size*f*rd.range(.19f,.79f);
        float w=rd.range(.0028f,.011f)*size*arc(f);
        V speed=unit(Y+dir*.45f);
        diamondSpark(point,speed*w*(1+rd.f()*1.45f),w,1,rd.range(.44f,1));
    }
    V centre=flame(.37f);
    halo(centre,1,size*1.113f,(volume?.327f:.573f)*gain);
    look.light(centre,light(1),.177f+rise*2.137f,gain*.83f*flicker);
    look.light(o+axis.y*.016f,hue(1),size*1.213f,.377f*gain);
}
inline void pearl(V centre,float r,float t,float heat,V up,float impact=0,float clear=0){
    if(r<.00092f)return;
    Ax axis=upright(up);
    LayerScope l(LIQUID);
    float phase=1.631f*t;
    float pulse=.137f*wave(phase)*(1-.774f*clear);
    grid(42,26,RAIN,[&](float u,float v){
        V n=polar(TAU*u,PI*(v-.5f));
        float w=1-.071f*wave(n.y*.737f-.93f*t+.71f*n.x)
             +.056f*wave(n.z*.961f+.762f*n.y+.881f*t)
             +.026f*wave(n.y*2.071f-.96f*n.z+.91f*t);
        w=lerp(w,1.f,.619f*clear);
        float waist=1-pulse*(.63f+.161f*n.y);
        float bloom=1.f+.477f*impact;
        V p=n*V{waist*bloom,(1.021f+pulse)/(bloom*bloom),waist*bloom};
        p.x+=.091f*sq(n.y)*wave(.44f+1.237f*t);
        return Pt{centre+axis(p*w*r),{.021f,.479f,.889f},1,clear>.0f?-clear:.17f,2.67f*r};
    },true);
    for(int i=0;i<29;i++){
        Rand rd(829+i*13);
        float phase=rd.f(),speed=rd.range(.51f,1.416f);
        float u=fract(phase+speed*t);
        float a=rd.f()+u*rd.range(.19f,.631f);
        float alt=rd.sym();
        V normal=axis(polar(TAU*a,alt*.87f));
        float rise=.513f+.27f*wave(a-.21f*t);
        V pos=centre+normal*(r*(.877f+arc(u)*rise))+axis.y*(r*(u-.49f)*.841f);
        float size=r*rd.range(.019f,.149f)*arc(u);
        drop(pos,size,cross(axis.y,normal)*.217f,.127f);
        if(i%3==0)gleam(pos,-1,size*6,.457f,.31f);
    }
    V d=unit(cam.eye-centre);
    gleam(centre+unit(d*.86f+cam.ax.y*.473f-cam.ax.x*.39f)*(r*1.141f),-1,.831f*r,.677f,-.231f,.73f);
    halo(centre,-1,2.34f*r,.316f*heat);
    look.light(centre,light(-1),.126f+3.43f*r,.583f*heat);
}
inline void promise(const Duo& d){
    float b=d.b;
    if(b<8.153f||b>18.873f)return;
    float t=film.anim;
    for(int side:{1,-1}){
        bool ice=side<0;
        const Rig& body=ice?d.r:d.l;
        V grip=body.hand();
        float release=ice?18.71f:16.41f;
        float first=ice?11.677f:8.374f;
        float grow=ss(first,first+.625f,b);
        float life=grow*ss(release+.119f,release-.057f,b);
        if(life<.001f)continue;
        float clasp=ice?d.w(13.74,14.84,16.43,17.979):d.w(10.691,11.766,15.139,16.429);
        float gather=ice?d.h(17.68,18.15,18.713):d.h(15.133,15.921,16.441);
        float turnBack=ice?d.s(13.94,15.673):d.s(10.67,12.131);
        float rush=ss(release-.47f,release,b);
        float height=ice?.156f:.073f;
        V base=grip+V{side*(.021f+.022f*turnBack),height+.012f*wave(t*1.81f),.011f}*(1-clasp);
        base+=body.base.z*.062f*clasp;
        base=lerp(base,grip,rush);
        float focus=cam.dist(base);
        if(d.w(first-.12f,first+.513f,ice?14.3f:11.28f,ice?14.5f:11.49f)>.1f&&focus>.01f){
            float k=ss(first-.167f,first+.537f,b)*ss(ice?14.5f:11.493f,ice?14.17f:11.164f,b);
            cam.focus=lerp(len(cam.aim-cam.eye),focus,.647f*k);
        }
        if(!ice){
            V draft=unit(Y+body.base.x*(.073f*wave(t*1.39f))-
                body.base.z*(.19f+.041f*wave(t*2.13f)+2.4f*rush));
            float size=life*(.214f-.093f*clasp+.097f*gather+.054f*d.h(8.45,8.883,9.276));
            lamplight(base,size,t,draft,life*(1-.327f*clasp));
        }else{
            float h=d.s(11.619,12.816);
            float z=life*(.079f-.027f*clasp+.039f*gather);
            V root=base-X*.107f-Y*.069f;root.y=.007f;
            auto path=[&](float u){
                return lerp(root,base,u)+V{-.129f-.259f*sq(u),.031f+.139f*sq(u),.026f}*arc(u)
                   +hor(TAU*(t*.7f+u*1.32f))*(.046f*arc(u));
            };
            if(h<1){
                float w=d.w(11.637,11.971,12.476,12.816);
                if(w>.013f){
                    LayerScope l(LIQUID);
                    strand(37,8,RAIN,[&](float u){
                        float f=lerp(max(0.f,h*1.89f-.891f),h,u);
                        V p=path(f);
                        float v=.016f*sqrtf(arc(u))*(1+.37f*wave(4*u-2.34f*t));
                        return Knot{p,w*v,glassBlue,1,.071f,.034f};
                    });
                }
            }
            V c=path(h);
            float catchFire=d.w(17.481,17.936,18.157,18.651);
            V approach=unit({-.988f,.121f,.008f});
            c=lerp(c,grip+approach*(.119f-.034f*gather),catchFire);
            float dent=d.h(17.941,18.066,18.456);
            pearl(c,z,t,life,unit(lerp(Y,approach,catchFire)),dent);
            if(dent>.001f||b>18.066f){
                float a=t-music.sec(18);
                V p=spot(18,HIT)+approach*.087f;
                Ax frame=facing(approach);
                for(int i=0;i<79;i++){
                    Rand rd(317*i+4289);
                    float u=rd.f();
                    V outward=crossSect(frame,u);
                    V v=outward*rd.range(.84f,2.57f)+approach*rd.range(-.311f,2.37f);
                    float birth=rd.range(-.002f,.068f);
                    float radius=rd.range(.0021f,.0132f);
                    sprayDot(p+outward*.078f,v,a-birth,radius*ss(.287,.053,a),9.81f,2.6f,i,.543f);
                }
            }
            if(b>17.1f){
                float k=d.h(17.141,17.991,18.622);
                V shield=d.r.hand()+approach*(.041f+.048f*k);
                for(int i=0;i<31;i++){
                    Rand rd(87349+693*i);
                    float v=rd.f();
                    V radial=crossSect(facing(d.r.base.z),v+t*.366f);
                    V o=shield+radial*(.069f+rd.range(.04f,.159f)*k)
                       +approach*(rd.sym()*.071f+.051f*wave(t*2.13f+i));
                    drop(o,rd.range(.0036f,.016f)*k,radial*(1.16f*wave(t*2.13f+i)),rd.range(.11f,.57f));
                }
            }
        }
    }
}
}
