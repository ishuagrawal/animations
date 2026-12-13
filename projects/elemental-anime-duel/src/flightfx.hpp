#pragma once
#include "entrance.hpp"
#include "runnel.hpp"
namespace FX {
inline void comet(const Flight& f,float b){
    float u=f.frac(b);if(u<0||u>1.43f)return;
    if(f.side<0&&f.start<25){runnel(f,b);return;}
    bool power=f.from!=FIXED&&f.to==FIXED;
    float len=power?1.04f:.63f;
    int side=f.side;
    float fade=ss(1.41f,.89f,u)*ss(-.012f,.137f,u);
    if(f.start<25)fade*=ss(1.177f,1.f,u);
    if(fade<.001f)return;
    float scale=f.power*(f.start<25?.57f:f.start<28?.82f:1.f);
    V p=f.at(sat(u));V front=f.tangent(sat(u));
    Ax frame=facing(front);
    bool water=side<0;float t=film.anim;
    float radius=scale*(power?.238f:.162f);
    float start=min(u,1.f),end=max(0.f,u-len);
    auto path=[&](float v){
        float x=lerp(start,end,v);
        return f.at(x)+Y*.095f*wave(f.seed-x*1.47f)*v;
    };
    auto width=[&](float v){return radius*(power?1.76f:1.33f)*(1.f-v*.82f)*ss(.0f,.093f,v);};
    ribbon(path,width,side,float(f.seed)*.0443f,6,fade,61);
    float flash=ss(1.11f,.974f,u)*fade;
    if(flash>.012f){
        LayerScope l(MAGIC);InkGroup ink(-1);
        V core=p-front*radius*.63f;
        look.light(p,light(side),scale*1.31f,flash*1.3f);
        halo(p,side,radius*3.66f,.52f*flash,radius*.4f);
        gleam(p,side,radius*2.14f,.71f*flash,.15f);
        if(water){
            flake(core,front*radius*1.65f,radius*.78f*flash,side,t*16+f.seed);
            for(int j=0;j<6;j++){
                float a=float(j)/6+t*1.371f;
                V x=crossSect(frame,a);
                V q=core+(x-front*.91f)*radius;
                flake(q,unit(front-x*.392f)*radius*1.08f,radius*.27f*flash,side,t*7+a);
            }
            if(!power&&f.start>30)wheel(p-front*.29f,front,radius*1.87f,side,.66f*flash,f.seed*.17f);
        }else{
            for(int j=0;j<8;j++){
                float a=float(j)/8+t*1.073f;
                V x=crossSect(frame,a);
                auto petal=[&](float v){
                    float phi=a+v*.317f;
                    V r=crossSect(frame,phi);
                    V tip=p+front*radius*.44f;
                    return tip-front*(radius*4.37f*v)+(r*1.09f+x*.62f)*(radius*sqrtf(arc(v))*(.83f+.21f*wave(a*6)));
                };
                quill(petal,flash*radius*(j%2?.203f:.117f),side,1.f,19);
            }
            ell(core,V{.69f,.69f,1.13f}*(radius*flash),white(side),PLAIN,frame,19,9);
        }
        if(power&&f.start>30)wreath(p-front*radius,front,radius*1.43f,.067f*scale,side,3.172f,.874f,1.07f,1.61f,flash);
    }
    if(u<1.28f){
        Rand rd(f.seed);
        for(int i=0;i<64;i++){
            float j=fract(t*rd.range(1.67f,3.91f)+rd.f());
            V x=crossSect(frame,rd.f());
            V at=path(j)+x*radius*(.46f+rd.range(.56f,2.51f)*sqrtf(j));
            float size=rd.range(.002f,.019f)*scale*fade*arc(j);
            diamondSpark(at,unit(front-x*.21f)*size*rd.range(1.36f,8.76f),size,side,rd.f());
        }
    }
    for(int j:{0,1,2}){
        float delta=j/3.f+f.seed*.042f;
        auto wick=[&](float v){
            float phase=delta+.742f*v-1.39f*t;
            return path(v)+crossSect(frame,phase)*radius*(.77f+.73f*v);
        };
        if(f.start>30||u<1)quill(wick,.011f*fade*scale,side,1.2f,33);
    }
}
inline void replies(const Duo& d){
    float b=d.b,t=film.anim;
    if(b<64.5f||b>112.5f)return;
    if(b<66.94f){
        float x=d.w(64.87,65.48,66.22,66.93);
        V p=d.r.hand()+d.r.base.z*.21f;
        wheel(p,d.r.base.z,.478f,-1,x,t*.31f,.49f);
        for(int j=0;j<3;j++){
            V at=p+crossSect(facing(d.r.base.z),j/3.f+t*.26f)*.31f;
            flake(at,d.r.base.z*.18f*x,.051f*x,-1,t*4.21f+j);
        }
    }
    if(b>67&&b<71.37f){
        for(int j=0;j<3;j++){
            float k=d.h(67.42f+j,68.f+j,68.81f+j);
            V p=j==1?d.l.hand(0):d.l.hand();
            if(k>.014f)shell(p,d.l.base.z,1,.361f*k,.019f,k,-.12f*k,1,.03f);
        }
    }
    if(b>71.6&&b<74.7){
        float f=d.w(71.68,72.51,73.97,74.63);
        V p=d.l.hand();motes(p,unit({.39f,1,.072f}),1,.66f,f,14.28f);
        plume(p,Y,.437f,1,.118f,f,14.217f);
        V origin=d.a.origin+Y*.029f;
        wheel(origin,Y,1.04f+f*.45f,1,f,t*.074f);
        wreath(origin,Y,.744f,.12f,1,7.49f,.72f,.81f,.067f,f);
    }
    if(b>76.4&&b<79.76f){
        V p=d.r.waist.o;float f=d.w(76.55,77.32,78.75,79.59);
        wreath(p,d.r.base.x,.795f,.107f,-1,.31f,-.876f,.646f,.37f,f,4);
        for(int j=0;j<3;j++){
            float a=j/3.f-t*.506f;V o=p+(d.r.base.y*cosw(a)+d.r.base.z*wave(a))*.81f;
            motes(o,Y*.97f,-1,.677f,f,j*1.61f+17.34f);
        }
    }
    if(b>79.31f&&b<83.96f){
        V p=d.l.core();
        motes(p,-d.l.base.z*.95f,1,1.34f,d.w(79.36,80.48,82.64,83.92),17.34f,112);
        V a=d.r.waist.o-Y*.52f;
        float f=d.w(80.81,81.47,82.04,83.93);
        auto path=[&](float u){
            float k=u*.74f+t*.47f;
            return lerp(a,d.beta.origin-Y*d.beta.origin.y,u)+hor(TAU*k)*(.27f+.41f*arc(u));
        };
        ribbon(path,[](float u){return sqrtf(arc(u))*.212f;},-1,11.93f,5,f);
    }
    if(b>81.94f&&b<84.45f){
        float w=d.w(82.18f,83.26f,83.74f,84.24f);
        wreath(d.l.waist.o,unit({.091f,1,.52f}),.916f,.118f,1,8.61f,1.19f,.951f,.88f,w);
    }
    if(b>89.41f&&b<95.6f){
        for(int side:{1,-1}){
            const auto& r=side==1?d.l:d.r;
            V p=r.base.o;p.y=.018f;
            float k=d.w(89.47f,90.7f,93.91f,95.53f);
            wheel(p,Y,1.53f,side,k,.17f*t);
            wreath(p,Y,.968f,.157f,side,7.753f,side*.637f,.882f,.09f,k);
            motes(p,Y,side,1.9f,k,side+196.11f,114);
            float f=d.h(89.68f,91,91.77f);
            V at=r.hand();
            V base=r.base.o-r.base.z*.67f+Y*.097f;
            auto path=[&](float u){
                V q=lerp(at,base,u);
                return q+hor(3.11f*u+.7f*t)*arc(u)*.978f+Y*(.56f*arc(u));
            };
            ribbon(path,[&](float u){return .16f*pwr(arc(u),.619f);},side,1.31f,5,f,38);
            if(b>91.52&&b<93)splash(p,t-music.sec(91.52),1.53f,side,13+side,r.base.z*1.41f);
        }
    }
    if(b>94&&b<103){
        // Steam suspended where opposing currents meet, feathered at the edges.
        float f=d.w(94.11,95.71,96.37,102.87);
        float age=t-music.sec(94);
        LayerScope layer(TRANSLUCENT);
        Rand rd(7891);
        for(int i=0;i<39;i++){
            float s=rd.range(.61f,2.33f);
            V c=rd.box()*1.96f;c.y=2.1f*rd.f();
            V p=c*(.39f+.65f*age)+Y*.43f*age;
            if(cam.dist(p)>1.17f) sprite(p,s,s*.773f,rd.f()*2,lerp(look.fog,one,.37f),.349f*f,MIST,i*.12f);
        }
    }
    if(b>96.52f&&b<112.42f){
        for(int side:{1,-1}){
            float start=side==1?98.94f:100.51f;
            float span=d.w(start,start+.54f,start+.91f,start+2.31f);
            auto& r=side==1?d.l:d.r;
            motes(r.hand(),r.base.z*.71f-Y*.23f,side,.8f,span,side*6.31f,46);
            if(b>106.3f&&b<111.71f){
                float k=side==1?d.h(106.34,107.47,108.29):d.h(107.79,108.93,109.97);
                V p=r.hand();V dir=r.base.z;
                if(k>0)wreath(p,dir,.392f,.056f,side,.183f,.89f,.74f,1.23f,k,4);
            }
        }
    }
}
inline void projectiles(const Duo& d){
    for(auto& f:flights)if(!f.form&&(f.start<66.4||f.start>76.6))comet(f,d.b);
}
}
