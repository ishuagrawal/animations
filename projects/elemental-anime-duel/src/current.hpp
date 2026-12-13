#pragma once
#include "koi.hpp"
namespace FX {
struct Stream {
    const Duo& d;
    bool ice;
    float b,t;
    int side;
    V pos,front;
    Ax s;
    Stream(const Duo& q,bool which):d(q),ice(which),b(q.b),t(film.anim),side(ice?-1:1){
        pos=(ice?d.r:d.l).waist.o;
        front=heading(ice,b);
        s=facing(front);
    }
    V prev(float back)const{return pos+(shoalPath(ice,b-back)-shoalPath(ice,b));}
    void draw(){
        float z=ice?d.w(177.27,178.67,188.71,191.57):d.w(179.4,181.61,191.58,193.29);
        if(z<.018f)return;
        float speed=sat(len(prev(.24f)-pos)/.762f);
        Rand rd(451+side);
        float k=z*sqrtf(speed);
        // Trails follow the path through the arches. The short clear centre
        // keeps the face and the split tails of the jackets visible.
        V sea=ice?V{.132f,1.07f,1.33f}:V{1.28f,.53f,.26f};
        for(int j=0;j<6;j++){
            float a=j/6.f+rd.range(-.048f,.048f);
            float turn=rd.range(.31f,.71f),span=rd.range(.871f,1.611f);
            float width=rd.range(.006f,.022f)*k;
            auto path=[&](float u){
                float phi=a+u*turn+.094f*t;
                float bend=.054f*wave(phi*2.371f+u*3.3f-t*1.321f);
                V delta=crossSect(s,phi)*(bend+.208f+.461f*u);
                return prev(.166f+u*span)+delta+Y*(.261f*sq(u));
            };
            if(j%3==1)quill(path,width,side,.886f,33);
            else {
                LayerScope l(LIGHTS);
                brush(33,PARTICLE,[&](float v){
                    V p=path(v);
                    float m=k*ss(.35f,1.33f,cam.dist(p))*.81f;
                    return Knot{p,width*1.61f*sqrtf(arc(v)),sea,m,.81f,.48f};
                });
            }
        }
        LayerScope glow(LIGHTS);
        for(int i=0;i<318;i++){
            float age=fract(.681f*t+rd.f());
            float r=rd.range(.138f,.579f)+age*.231f;
            float width=rd.range(.0031f,.0191f);
            V x=crossSect(s,rd.f()+age*.31f);
            V p=prev(.107f+age*1.362f)+x*r+Y*(.73f*age*age);
            V direction=unit(prev(.139f+age*1.362f)-prev(.107f+age*1.362f)+Y*.032f*age);
            float y=wave(.3f*t+i*.74f);
            float alpha=k*pwr(arc(age),.43f)*ss(.36,1.26,cam.dist(p))*(.78f+.21f*y);
            if(alpha<.03f)continue;
            V c=i%4==0?white(side):sea;
            streak(p,direction*width*(1+.9f*speed),width,c,alpha*.92f,PARTICLE,.38f,.33f);
            if(i%9==0)gleam(p,side,width*13,alpha*.76f);
            if(i%7==0){
                V q=p-x*width*2;
                sprite(q,width*3.8f,width*3.87f,0,V{.389f,.849f,1.011f},alpha*.64f,SHOCK,.164f);
                gleam(q+cam.ax(-width*1.89f,width*1.63f,0),-1,width*3.86f,alpha*.87f);
            }
        }
    }
};
// Armillary rings hang at a fixed point behind the floor. Glowing bearings
// are paired across the axis and move independently of the camera orbit.
inline void dial(float b,float t,float charge){
    if(b<176||charge<.005f)return;
    V center=nave+V{0,3.22f,-11.264f};
    for(int i=0;i<3;i++){
        float angle=wave(.057f*t+i*.376f)*(.69f+i*.26f);
        Ax a=basis(angle,.57f*wave(.081f*t+i*.149f),i*.31f);
        V col=i==0?V{.166f,.98f,1.21f}:i==1?V{.97f,.218f,.686f}:V{1.24f,.745f,.198f};
        float r=(5.014f-1.314f*i)*charge;
        LayerScope l(MAGIC);InkGroup g(0);
        for(int s:{-1,1}){
            ring(center+a.z*.093f*s,a.z,r,.038f,Valley::gold,METAL,97,6);
            ring(center+a.z*.039f*s,a.z,r-.092f,.016f,col,PLAIN,97,4);
        }
        for(int j=0;j<16;j++){
            V p=center+crossSect(a,j/16.f+t*.119f*(i%2?1:-1))*r;
            V n=unit(p-center);
            float w=j%4?.069f:.163f;
            ell(p,{w,w*1.43f,w},col*1.11f,GEM,upright(n),9,5);
            if(j%4==0)gleam(p+unit(cam.eye-p)*w*1.17f,i?1:-1,w*8.4f,.761f);
        }
    }
    pearl(center,1.461f*charge,-1,t,.879f);
}
inline void waterStars(const Duo& d,float k){
    if(k<.001f)return;
    float t=film.anim;
    // A separate deep scattering layer is suspended in the sunlit shaft.
    LayerScope l(LIGHTS);
    Rand rd(19337);
    for(int j=0;j<1513;j++){
        float x=rd.f(),y=rd.f(),w=rd.f(),v=rd.f(),z=rd.f();
        V p=nave+V{(x-.5f)*23+.79f*wave(t*.13f+v),(fract(y+t*(.033f+.081f*w))*17-6.51f),27*z-9.f};
        float radius=rd.range(.005f,.041f);
        V c=lerp(V{.18f,.716f,1.42f},V{.872f,1.33f,1.31f},z);
        if(j%9==0)c=V{1.227f,.36f,.25f};
        float dist=cam.dist(p);
        if(dist<.362f||dist>20)continue;
        float life=ss(20,3,dist)*k*(.61f+.39f*wave(.38f*t+y));
        if(j%7==0){
            float q=radius*2.08f;
            sprite(p,q,q*1.083f,.0f,c,.49f*life,SHOCK,.116f);
            sprite(p+cam.ax(-q*.42f,q*.49f,.01f),q*.23f,q*.21f,0,c,life,PARTICLE);
        }else sprite(p,radius,radius,0,c,life,PARTICLE,.46f,.36f);
        if(j%11==0)sprite(p,radius*7,radius*7,0,c,life*.31f,HAZE);
    }
}
inline void current(const Duo& d){
    if(d.realm!=DEEP)return;
    float t=film.anim,b=d.b;
    dial(b,t,1);
    waterStars(d,d.s(181,188));
    for(auto& f:flights)if(f.form==1)lanternRun(f,d.b);
    if(b>200.67f)accent(-1,d.w(200.989,201.01,201.24,201.43),d.point(MEET));
    if(b<176.34f||b>201.77f)return;
    for(bool ice:{true,false})Stream(d,ice).draw();
    if(b>177.67&&b<181.37){
        float a=d.w(177.67,178.6,180.24,181.37);
        V p=d.r.core();
        motes(p,-d.r.base.z-Y*.13f,-1,1.04f,.93f*a,1.61f);
        float wh=d.h(179.16,179.56,180.66);
        V q=d.l.foot();
        if(wh>.004f)halo(q,1,.457f,.39f*wh);
    }
    if(b>190.27f&&b<193.81f){
        float energy=d.w(190.27,190.89,193.24,193.81);
        V p=lerp(d.r.core(),d.r.hand(),.827f);
        V dir=unit(d.r.hand()-d.r.core());
        wheel(p,dir,.392f,-1,energy*.597f,t*.47f);
        motes(p,dir,-1,.47f,energy,6.36f);
    }
    // On the linking notes between the three catches an ember pulse breaks
    // out of the water and runs ahead of the swimmer.
    for(int i=0;i<3;i++){
        float at=193+2*i;
        float k=d.w(at-.287f,at+.04f,at+.27f,at+1.31f);
        if(k<.008f)continue;
        const auto& f=flightFrom(i==0?191:i==1?191.5:193);
        V end=f.end;
        V axis=f.tangent(1);
        float rad=.21f+d.s(at,at+.813f)*1.16f;
        shell(end,axis,-1,rad,.012f,k,.0f,.99f,.061f);
        shatter(end,axis,-1,t-music.sec(at),.891f,417+i,1.344f,73);
    }
}
}
