#pragma once
#include "elements.hpp"

namespace FX {
inline void wheel(V p,V axis,float radius,int side,float charge,float phase,float speed=1){
    if(charge<.005f||radius<.001f)return;
    Ax a=facing(axis);
    float t=film.anim*speed;
    auto node=[&](float u,float r){return p+crossSect(a,u+phase)*radius*r;};
    shell(p,axis,side,radius,.012f*radius,.7f*charge);
    shell(p,axis,side,radius*.831f,.0076f*radius,.99f*charge);
    shell(p,axis,side,radius*.416f,.008f*radius,.7f*charge);
    LayerScope l(LIGHTS);int cnt=side==1?12:8;
    for(int j=0;j<cnt;j++){
        float u=float(j)/cnt+t*.079f;
        V c=white(side);V outer=node(u,1.146f);
        V inner=node(u,.876f);
        V mid=node(u,.996f);
        V dir=unit(cross(axis,mid-p));
        for(int s:{-1,1}){
            V q=mid+dir*radius*.034f*s;
            line(outer,q,radius*.0054f,c*charge,PLAIN);line(q,inner,radius*.004f,hue(side)*charge,PLAIN);
            line(mid,node(u+s*.024f,.838f),radius*.003f,c*charge,PLAIN);
        }
        for(int i=1;i<7;i++){
            float z=u+float(i)/(7*cnt);
            line(node(z,.883f),node(z,i%2?.92f:.97f),radius*.004f,c*charge,PLAIN);
        }
        float th=u-.176f*t;
        if(j%2==0){
            line(node(th,.831f),node(th+4.f/cnt,.831f),radius*.0034f,light(side)*charge,PLAIN);
            line(node(th,.831f),node(th+2.f/cnt,.831f),radius*.0029f,c*charge,PLAIN);
        }
        gleam(mid,side,radius*.195f,.75f*charge,phase,1);
    }
}
// Arc of luminous brushwork revolving through an actual 3D spiral.
inline void wreath(V p,V axis,float radius,float w,int side,float seed,float rate,float extent,float bend,float life,int branches=3){
    if(life<=.005f||radius<.004f)return;
    Ax a=facing(axis);
    float t=film.anim*rate;
    auto path=[&](float u){
        float beta=seed-t+u*extent;
        V x=crossSect(a,beta);
        float size=radius*(.91f+.157f*wave(beta*3.f+seed+t*.6f)*u);
        return p+x*size+a.z*radius*(bend*(u-.5f)+.055f*wave(u*2.f+seed+t*.37f));
    };
    ribbon(path,[&](float u){return w*pwr(arc(u),.66f)*(1.21f-u*.53f);},side,seed,branches,life,47);
    quill([&](float u){return lerp(p,path(.92f*u+.08f),1.19f);},w*.083f*life,side,1,38);
}
inline void motes(V p,V stream,int side,float size,float alpha,float seed,int n=57){
    if(alpha<.01f)return;
    LayerScope lightLayer(LIGHTS);
    Rand rnd(int(3871*seed));
    float t=film.anim;
    Ax ax=facing(stream,X);
    for(int i=0;i<n;i++){
        float speed=rnd.range(.76f,2.68f);
        float k=fract(rnd.f()+t*speed);float life=arc(k)*alpha;
        float angle=rnd.f()+rnd.range(-.23f,.23f)*k;
        if(i%3==1)angle+=.66f*k;
        float r=rnd.range(.081f,.58f);
        V x=crossSect(ax,angle);
        V o=p+(x*r*(.13f+k)+stream*k)*size;
        V vel=(stream+x*r*.78f)*rnd.range(.36f,1.f)*size*speed;
        float w=size*rnd.range(.0023f,.014f)*life;
        float brightness=rnd.range(.31f,1.f);
        if(cam.dist(o)<.16f||w<.0001f)continue;
        streak(o,vel*.015f,w,lerp(hue(side),white(side),brightness),life*.92f,PARTICLE,.29f,.67f);
        if(i%4==0)gleam(o,side,w*13,life*.83f,angle);
        if(i%5==0)diamondSpark(o,vel*.027f,w*1.3f,side,brightness);
    }
}
inline void plume(V o,V dir,float length,int side,float size,float strength,float seed,int cnt=6){
    if(strength<=.009f)return;
    float t=film.anim;
    Ax a=facing(dir,unit({.48f,.77f,.56f}));
    Rand rd(int(319*seed));
    for(int i=0;i<cnt;i++){
        float rotate=rd.f();
        float freq=rd.range(.9f,2.87f);
        float t0=rotate+t*freq;
        float height=length*rd.range(.48f,1.19f)*(.78f+.24f*wave(t0));
        float root=rd.range(.12f,.94f);
        float w=size*rd.range(.19f,.76f);
        float rate=rd.range(-.72f,.72f);
        auto path=[&](float u){
            V sideDir=crossSect(a,rotate+u*rate+t*.27f);
            V x=crossSect(a,rotate+.75f);
            V offset=sideDir*root*(.49f+u*.93f)*size;
            return o+offset+dir*(height*u)+x*size*u*(.72f*wave(1.41f*u-t0)+.3f*wave(2.17f*u-t0));
        };
        ribbon(path,[&](float u){return w*pwr(arc(u),.356f)*(1.38f-u);},side,seed+.093f*i,i==0?3:0,strength,22);
    }
}
struct Aura {
    const Performance& action;
    const Duo& d;
    float t,b;
    Aura(const Performance& x):action(x),d(x.d),t(film.anim),b(d.b){}
    void limb(bool ice,int which,bool foot){
        const Rig& r=ice?d.r:d.l;
        int idx=r.pl.hand(which);
        const Pose& pose=r.pl.pose;
        const Link& h=foot?r.legs[idx]:r.arms[idx];
        float amt=foot?pose.leg[idx].charge:pose.arm[idx].charge;
        if(amt<.18f||b<(ice?18.57f:16.27f))return;
        int side=ice?-1:1;
        array<V,7> path;
        auto node=[&](const Rig& r){return foot?r.foot(which):r.hand(which);};
        path[0]=node(r);
        int i=0;
        for(auto& prev:action.previous){
            V p=node(ice?prev.r:prev.l);
            if(b>335.48f&&b<342.74f)
                p+=Y*((climb(b)-climb(prev.b))*.831f*d.w(335.48f,336.79f,341.79f,342.74f));
            if(b>365&&b<376.1f)
                p+=(spindle(b).o-spindle(prev.b).o)*(.837f*d.w(365,365.53,375.583,376.1));
            if(b>376.44f&&b<391.3f){
                float z=ice?.824f:.687f;
                p+=(r.core()-(ice?prev.r.core():prev.l.core()))*(z*d.w(376.44f,377,390.56,391.3));
            }
            if(b>391.1f){
                // Keep the hot trail attached to the moving mass of air the
                // rider displaces. A planted hand should not draw a stroke.
                float slip=ice?.852f:.896f;
                float travel=d.w(391.1f,391.704f,437.f,439.f);
                p+=(r.core()-(ice?prev.r.core():prev.l.core()))*(slip*travel);
            }
            path[++i]=p;
        }
        auto p=path[0];
        if(cam.dist(p)<.139f)return;
        float close=ss(.21f,.77f,cam.height(r.eyes()));
        float start=ice?d.s(11.24,12.91):d.s(8.35,8.93);
        float gain=ss(.18f,.94f,amt)*start;
        if(gain<=.003f)return;
        if(!foot)gain*=1-(ice?.746f*d.w(471.39,471.891,472.87,473.39):.817f*d.w(469.32,469.583,470.317,470.97));
        gain*=1-.49f*d.w(468.72,469.01,469.37,469.83)-.744f*d.w(469.941,470.51,471.39,471.97);
        gain*=1-.81f*d.w(472.079,472.591,473.347,474.021)-.81f*d.w(474.417,474.794,475.179,475.97);
        gain*=1-.619f*d.w(459.416,459.77,460.14,460.787);
        gain*=1-.837f*d.w(454.411,455.03,458.876,459.471)-.679f*d.w(466.317,466.776,467.67,468.6);
        if(!foot)gain*=1-.724f*d.w(432.991,433.457,437.277,437.866)-.76f*d.w(438.41,438.941,439.717,440.736);
        if(!foot)gain*=1-.76f*d.w(430.317,430.826,431.67,432.346);
        if(!ice&&!foot)gain*=1-.789f*d.w(414.21,414.66,415.711,416.28);
        if(ice&&!foot)gain*=1-.919f*d.w(407.892,408.263,410.367,410.77);
        if(ice)gain*=1-d.w(262.86,262.94,264.31,264.46);
        if(ice&&b>146.78f&&b<152)gain*=1-.83f*d.w(146.78,147,151.36,152);
        if((ice&&!foot)||(!ice&&foot))gain*=1-.726f*d.w(206.19,206.362,207.114,207.68);
        if(!foot)gain*=1-.643f*d.w(325.27,325.611,326.491,326.873);
        if(ice)gain*=1-.536f*d.w(330.174,330.319,331.027,331.352);
        gain*=1-.949f*d.w(344.493,344.59,345.704,345.791);
        if(ice)gain*=1-.882f*d.w(390.384,390.519,391.263,391.713);
        gain*=1-.733f*d.w(378.35,378.876,383.793,384.81);
        gain*=1-.942f*d.w(385.317,385.68,389.771,390.569);
        gain*=1-.47f*d.w(353.767,354.069,354.779,355.097);
        if(!ice&&!foot&&which==1)gain*=1-.951f*(d.w(46.392,46.81,48.827,49.534)+d.w(52.54,53.43,55.741,56.218));
        if(ice&&!foot)gain*=1-.874f*d.w(46.71,47.389,48.63,49.26);
        if(ice&&!foot)gain*=1-.81f*d.w(60.55,60.94,62.31,62.72);
        gain*=1-.651f*(ice?d.w(12.011f,12.76f,14.57f,14.949f):d.w(8.401f,8.873f,11.491f,11.811f));
        if(!foot&&!ice)gain*=1-.369f*d.w(72.369,72.779,74.131,74.46)-.49f*d.w(89.694,90.029,90.401,90.858);
        gain*=.243f+.757f*d.s(24.3,41.47);
        float strength=gain*(.66f+.29f*film.amp+.13f*film.hit);
        float pulse=1+.113f*wave(t*2.46f)+.069f*wave(t*5.8f);
        float a=strength*pulse;
        float seed=6.f+11*ice+which*.354f+foot*2.17f;
        float pass=d.w(31.68,32.76,44.98,46.37);
        float forward=len(path[3]-p);
        float walk=ss(.08f,.46f,forward);
        float radius=(.061f+.056f*walk)*(foot?1.37f:1.f)*pulse;
        look.light(p+Y*.018f,hue(side),.83f,a*.63f);
        halo(p,side,.37f*sqrtf(gain),.37f*a,.052f);
        if(close>.015f&&!foot){
            V front=h.tip.y;
            float scale=(.79f+.21f*close)*a;
            // Two loose streamers clasp the wrist. Stagger their phases.
            for(int j=0;j<2;j++){
                auto coil=[&](float u){
                    float phase=j*.5f+u*.83f-t*1.37f;
                    V origin=lerp(p+front*.055f,h.c-h.lower.y*.165f,u);
                    float radius=.073f+.018f*wave(u*.5f);
                    return origin+(h.lower.x*cosw(phase)+h.lower.z*wave(phase))*radius;
                };
                quill(coil,scale*(j?.006f:.010f),side,1.f,24);
            }
        }
        // Motion trail follows the solved pose history, with buoyant
        // turbulence and wind drag left behind the point of contact.
        float trail=(d.realm==DEEP?.354f:1.f)*(.28f+.72f*max(walk,pass))*close*(1-.76f*d.w(44.17,44.75,45.27,45.91));
        trail*=1-.94f*d.w(325.26,325.561,326.662,326.941);
        if(ice&&!foot)trail*=1-.75f*d.w(317.187,317.459,318.21,318.587)-.68f*d.w(258.52,258.781,259.171,259.501);
        if(!foot)trail*=1-.457f*d.w(139.169,139.432,139.592,139.846)-.476f*d.w(258.681,258.891,259.21,259.536);
        trail*=1-.74f*d.w(146.18,146.94,151.17,151.68)-.83f*d.w(161.99,162.69,163.81,164.29);
        trail*=1-.843f*d.w(368.728,368.943,369.246,369.39)-.78f*d.w(370.599,370.941,371.473,371.87);
        if(!foot)trail*=1-.914f*d.w(374.06f,374.391f,375.371f,375.81f);
        else trail*=1-.42f*d.w(374.572,374.896,375.357,375.86);
        if(foot)trail*=1-.613f*d.w(365.797,366.361,366.951,367.51);
        if(b>391){
            float riding=d.w(391,392.1,436.3,439);
            trail*=1-(foot?.92f:.611f)*riding;
            if(b>=394&&b<396&&ice)trail*=.24f;
        }
        if(!foot&&!ice)trail*=1-.636f*d.w(72.498,72.801,74.267,74.537)-.709f*d.w(89.759,90.01,90.372,90.873);
        trail*=d.s(24.7,39.16);
        if(trail>.026f){
            V drag=-r.base.z*(.19f+.39f*pass)+Y*(ice?.143f:.29f);
            auto pathAt=[&](float u){
                V s=through(path,u);
                return s+drag*u+r.base.x*(.033f*u*wave(1.37f*u-2.07f*t+seed));
            };
            auto width=[&](float u){return radius*(1-u*.76f)*sqrtf(arc(u))*1.34f;};
            ribbon(pathAt,width,side,seed,4,gain*trail,31);
            if(!ice&&a>.24f)plume(p,unit(drag),.308f,side,.066f,a*.71f,seed,4);
            for(int k=0;k<25;k++){
                float v=fract(hashf(k+837)+t*1.864f);
                V u=pathAt(v)+(r.base.x*wave(k*1.336f)+Y*wave(k*.74f))*radius*v;
                float w=(.0015f+.0091f*hashf(k*73))*arc(v)*trail*gain;
                V dir=unit(p-pathAt(min(1.f,v+.079f)));
                diamondSpark(u,dir*w*(1.1f+4*hashf(k)),w,side,.73f);
            }
        }
    }
    void draw(){
        for(bool ice:{false,true})for(int e:{0,1}){
            limb(ice,e,false);limb(ice,e,true);
        }
    }
};
}
