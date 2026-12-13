#pragma once
#include "current.hpp"
namespace FX {
inline void silt(V at,float size,float age,int side,int seed){
    if(age<.001f||age>2.95f)return;
    LayerScope mist(TRANSLUCENT);Rand rd(seed);InkGroup g(-1);
    V center={at.x,floorTile,at.z};
    float k=ss(2.76,.32,age)*ss(0,.107f,age);
    if(k<.001f)return;
    auto direction=[&](int j){return hor(TAU*fract(j*.6180341f+.24f*hashf(seed+j)));};
    V base={.238f,.393f,.609f};
    for(int i=0;i<54;i++){
        V dir=direction(i);
        float duration=rd.range(.486f,1.73f),v=sat(age/duration);
        float radius=size*rd.range(.127f,.59f)*out(v);
        V p=center+(dir*rd.range(.43f,1.73f)*out(v)+Y*rd.range(.027f,.71f)*v)*size;
        p+=Y*radius*.47f;
        V c=lerp(base,hue(side),.164f+hashf(seed-i)*.193f);
        if(cam.dist(p)>.339f)sprite(p,radius*1.47f,radius,rd.f(),c,.21f*k*sqrtf(arc(v)),MIST,rd.f()*1.58f,rd.f());
    }
    LayerScope lightLayer(LIGHTS);
    for(int i=0;i<213;i++){
        V dir=direction(i+463);
        float q=sat(age/rd.range(.43f,2.43f));
        float r=size*rd.range(.0026f,.0197f);
        V p=center+dir*(size*rd.range(.26f,2.13f)*(1-expf(-3.61f*q)))+Y*size*(.074f+q*rd.range(.43f,2.1f));
        if(q>=1||cam.dist(p)<.196f)continue;
        V c=i%3==0?white(side):hue(-1);
        float a=sqrtf(arc(q))*k;
        sprite(p,r*1.093f,r,0,c,a,i%5==0?SHOCK:PARTICLE,.381f,.34f);
        if(i%11==0)gleam(p,side,r*13,a);
    }
    for(int i:{0,1,2}){
        float a=age-i*.093f;
        if(a>0)shell(center+Y*.013f,Y,i==1?-1:side,size*(.147f+1.983f*sqrtf(a)),.019f,k*.68f,.04f,1,.087f);
    }
}
inline void wakeTurn(const Duo& d){
    float t=film.anim,b=d.b;
    for(auto &n:events){
        auto q=n.cue;
        if(q.b==205.53f||q.b==213||q.b==216.5f||q.b==212)
            silt(n.p,q.force*(q.b==213?1.18f:.86f),t-n.sec,q.color,n.seed*719);
    }
    if(b>=206.41f&&b<211.6f){
        float r=d.w(206.77,207.54,209.88,210.94);
        V p=d.r.hand();
        Ax phase=basis(d.turn*DEG);
        float k=d.w(206.46,206.61,209.56,210.1);
        float dress=d.s(206.633,207.23);
        wreath(p,phase.x,.146f,.009f+.013f*dress,-1,1.62f,-.71f,1.69f,1.116f,(.26f+.61f*dress)*k);
        if(r>.001f){
            V c=nave+Y*floorTile;
            wheel(c+Y*.019f,Y,1.32f+.441f*r,-1,.68f*r,t*.51f);
            for(int s:{1,-1}){
                const auto& a=s>0?d.l:d.r;
                V o=s>0?a.head.o:a.hand(0);
                auto path=[&](float u){
                    V x=basis(-u*2.147f)(o-c);
                    return c+V{x.x,.073f+(.17f+1.51f*(1-u)*.69f)+.26f*wave(.53f*u+s*.31f+t*.36f),x.z}*(1+u*.633f);
                };
                ribbon(path,[&](float u){return .071f*pwr(arc(u),.639f);},s,s*2.41f,3,r);
            }
            accent(-1,d.w(209.81,209.99,210.11,210.39),p);
        }
    }
    if(b>210&&b<214){
        float k=d.w(210.11,210.64,211.9,213.21);
        V x=basis(d.turn*DEG).x;
        motes(d.l.waist.o,x,1,1.716f,k,1.87f,134);
        V ankle=d.r.foot();
        spume(ankle,-x+Y*.243f,1.47f,.79f,-1,d.w(211.47,212.3,213.28,213.99)*.59f,light(-1),679);
    }
    if(b>213.73&&b<216.77){
        float fire=d.w(213.91,214.76,215.36,216.11);
        float water=d.w(213.86,214.38,215.74,216.56);
        V pivot=d.l.waist.o;
        V norm=unit(Y+.17f*d.l.base.z);
        float diameter=len(pivot-d.l.foot());
        wreath(pivot-norm*.166f,norm,diameter,.097f,1,3.89f,.791f,.673f,.239f,fire);
        V q=d.r.waist.o;
        wreath(q-d.r.base.z*.32f,d.r.base.x,1.046f,.0931f,-1,3.87f,.827f,.61f,.142f,water,3);
        motes(q,d.r.base.y,-1,.626f,water,6.44f,93);
    }
}
inline V laggedSwirl(float b,float back,int side){
    auto at=Nautilus(max(222.5f,b-back));
    return at.pos(side)+Y*(.78f+.11f*wave(.27f*b));
}
inline void followSwarm(const Duo& d,int side,float k){
    if(k<.01f)return;
    float b=d.b,t=film.anim;
    auto f=Nautilus(b);
    Ax spin=basis(f.turn*DEG);
    V base=nave+Y*f.y;
    V core=side>0?d.l.waist.o:d.r.waist.o;
    float extent=(1.551f+.763f*d.s(225.25,227.71))*d.s(223.32,225.64);
    float charge=d.w(224.16,226.33,228.76,229.66);
    auto path=[&](float v){
        return lerp(core,laggedSwirl(b,v*extent,side),ss(.03,.15,v));
    };
    for(int i=0;i<4;i++){
        float j=i/4.f;
        auto curve=[&](float v){
            auto n=path(v);
            V lateral=unit((n-base)*V{1,0,1},spin.x);
            float a=j+.611f*v+t*.417f;
            return n+(Y*wave(a)+lateral*cosw(a))*(.113f+.53f*sqrtf(v));
        };
        float w=(i==0?.121f:i==3?.026f:.049f)+.182f*charge*(i==0);
        ribbon(curve,[&](float v){return w*pwr(arc(v),.49f)*ss(.029,.17,v);},side,j*7.41f,5,k,79);
    }
    if(charge>.001f){
        look.light(core,hue(side),4.12f,.727f*charge);
        halo(core,side,.727f,.357f*charge);
    }
    Rand rd(4169+side);
    for(int j=0;j<27;j++){
        float v=(j+rd.f()*.87f)/27.f;
        float u=.13f+.83f*v;
        V center=path(u);
        V tangent=unit(path(u-.011f)-path(u+.011f));
        Ax a=facing(tangent);
        V x=crossSect(a,rd.f()+.27f*t);
        V p=center+x*rd.range(.54f,1.317f);
        float length=rd.range(.11f,.411f);
        float weight=ss(.073f,.67f,extent)*k*ss(1,.63,v)*ss(.7f,2.16f,cam.dist(p));
        if(weight<.01f)continue;
        Frame fish(p,a.roll(wave(1.66f*t+v)*.4f));
        carp(fish,length*weight,rd.f()+t*2.51f,false,side==1).draw();
        if(j%3==0)gleam(p,side,length*weight*.718f,.84f);
    }
}
inline void riseStream(const Duo& d){
    float t=film.anim,b=d.b;
    float q=d.s(231,234.51);
    float k=d.w(230.31,231.71,234.91,235.1);
    if(k<.002f)return;
    V center=d.center();
    // Helical pressure fronts around the two swimmers, under the held riser.
    for(int side:{-1,1}){
        auto& hero=side==1?d.l:d.r;
        auto& r=hero.waist;
        V down=unit(-Y+.13f*hero.base.z);
        motes(r.o,down,side,2.061f,k,side*5.31f,213);
        float base=side==1?.5f:0.f;
        for(int i=0;i<3;i++){
            auto helical=[&](float u){
                float phase=base+.062f*i+.22f*t+u*(.79f+q*.32f);
                V o=center+hor(TAU*phase)*(2.1f+.211f*i+(.74f+3.71f*u*q)*u);
                V start=hero.waist.o-Y*.17f;
                V p=lerp(start,o,ss(-.04f,.599f,u));
                return p-Y*u*(3.181f+5.97f*q);
            };
            float width=(i==0?.177f:i==1?.07f:.036f)*k;
            ribbon(helical,[&](float u){return width*pwr(arc(u),.637f);},side,5.12f+i*.39f,3,.89f,59);
        }
    }
    V root=nave+Y*floorTile;
    surgingColumn(center-Y*1.39f,root,0,1.21f,d.s(230.91,232.71),1733);
    for(int i=0;i<8;i++){
        float at=231+i*.5f;
        float h=ss(at-.3f,at+.93f,b);
        float w=pulse(at-.27f,at+.18f,at+1.41f,b);
        if(w<.01f)continue;
        int side=i%2?1:-1;
        V pos=nave+Y*(Nautilus(at).y+.61f);
        V tilt=unit(Y+hor(i*1.71f)*.211f);
        shell(pos,tilt,side,.37f+3.42f*h,.041f,w,.11f,1,.041f,97);
        if(i%3==0)wheel(pos,tilt,.414f+h*2.877f,side,.69f*w,t*.27f);
    }
    for(int j=0;j<3;j++){
        float weight=d.w(232.09f+j*.64f,232.56f+j*.64f,234.4,235);
        if(weight>.001f){
            V pos=center-Y*(j*.81f+.813f);
            spume(pos,-Y,2.27f,1.041f,-1,weight*.61f,V{.614f,1.f,1.11f},6723+j);
        }
    }
    look.flashColor={.72f,.889f,1.11f};
    look.flash=max(look.flash,.78f*d.s(234.53,234.91));
}
inline void undercity(const Duo& d){
    if(d.realm!=DEEP||d.b<199.67)return;
    float b=d.b,t=film.anim;
    if(b<222.5)wakeTurn(d);
    if(b>221.38f&&b<231.01f){
        float draw=d.w(221.59,223.31,224.22,225.71);
        for(int side:{1,-1}){
            auto& hero=side==1?d.l:d.r;
            if(draw>.01f){
                V p=hero.hand();V axis=hero.base.z;
                wheel(p+axis*.239f,axis,.69f*draw,side,.71f*draw,t*.44f);
                wreath(hero.core(),axis,.94f,.064f,side,2.86f,side*.47f,.86f,1.743f,draw,4);
                motes(hero.hand(),axis,side,.938f,draw,2.646f);
            }
            followSwarm(d,side,d.w(223.23f,224.46f,228.91f,230.24f));
        }
        float wake=d.w(224.41,226.69,228.77,229.91);
        if(wake>.001f){
            V p=nave+Y*floorTile;
            wheel(p+Y*.13f,Y,4.23f,-1,wake*.68f,.73f+t*.29f);
            wheel(p+Y*.19f,Y,1.89f,1,wake,.73f-t*.21f);
            look.light(p+Y*1.12f,hue(-1),6.83f,1.11f*wake);
        }
    }
    if(b>230.31f)riseStream(d);
}
}
