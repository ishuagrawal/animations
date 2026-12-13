#pragma once
#include "images.hpp"
namespace FX {
struct Membrane {
    struct Contact {V where;float t,power;int side;};
    vector<Contact> notes;
    static constexpr float R=Valley::Realms::headRadius;
    Membrane(){
        if(film.test)return;
        for(const auto& e:events){
            auto& c=e.cue;
            float t=film.t-e.sec;
            if(c.b<272.4f||c.b>344||t<0||t>1.51f)continue;
            float weight=c.kind==STEP?1.04f:c.kind==BREAK||c.kind==CRACK?1.41f:c.kind==HIT?.23f:0;
            float p=c.force*weight*ss(1.9f,.19f,e.p.y);
            if(p>.016f)notes.push_back({{e.p.x,0,e.p.z},t,p,c.color});
        }
    }
    Pt at(V p,float r)const{
        float signal=0,w=0,d=0;
        for(const auto& op:notes){
            float q=len(p-op.where);
            float delay=op.t-q/15.3f;
            if(delay<-.053f||delay>.77f)continue;
            float k=ss(-.053f,.014f,delay)*ss(.771f,-.026f,delay);
            float amp=op.power*k*k/(1+.28f*q);
            float osc=-cosw(7.11f*delay)*amp;
            signal+=osc;
            float h=op.power*ss(-.041f,.03f,delay)*ss(.208f,.043f,delay);
            w+=h;d+=h*op.side;
        }
        float height=signal*.052f*ss(1,.77f,r);
        if(film.b>332.35f){
            float a=Score::plunge(film.b);
            float u=ss(1,.071f,r);
            float ring=wave(2.64f*r-.418f*film.b)*u*ss(.051f,.567f,r);
            height*=1-ss(334.33f,334.79f,film.b);
            height+=(.61f*sq(u)+.39f*u)*a+.287f*a*ring;
        }
        return {p+Y*height,{p.x/R,p.z/R,1},1,w,d,r<.001f?Y:zero};
    }
    // A rising wave rips the cloth into uneven gores. Each tab remains
    // attached at the outer rim. Keep its dye coordinates as it curls.
    void split(){
        constexpr int count=19;
        float t=film.t-music.sec(335);
        float front=ss(-.008f,.146f,t);
        auto edge=[&](int i,float r){
            i=(i+count)%count;
            float a=hashf(718*i);
            float shift=.171f*wave(r*2.31f+a)+.097f*wave(r*6.16f+a*11)+.0471f*wave(r*21.f+a*3);
            float fray=.049f*(hashf(int(r*77)+i*173)-.5f)*ss(.9f,.01f,r);
            return (i+shift+.31f*a+.7f*r+fray)/count;
        };
        for(int i=0;i<count;i++){
            float seed=hashf(i*159+3);
            float phase=t*(2.12f+.41f*seed)-seed;
            float curl=ss(-.009f+.033f*seed,.18f+.119f*seed,t);
            float settle=ss(.169f+seed*.178f,1.416f,t);
            auto at2=[&](float u,float r){
                float a=lerp(edge(i,r),edge(i+1,r)+(i==count-1?1.f:0.f),u);
                V dir=hor(TAU*a);
                float tear=ss(.903f,.69f,r);
                float ang=.15f*wave(phase+r*2.06f)*curl+.74f*seed;
                float whip=ss(.978f,.0f,r)*curl;
                float fast=ss(-.012f,.057f+.131f*r,t);
                V p=dir*r*R;
                auto v=at(p,r);
                // Tension pulls the inner edges out from under both boots
                // first. The torn hide then whips up outside the jump.
                float retract=ss(-.006f+.004f*seed,.058f+.017f*seed,t);
                float core=(.21f+.03f*seed)*retract;
                float distance=r+(1-r)*(core+(.67f+.21f*seed-core)*curl);
                float teeth=(hashf(137*i+int(u*37))-.5f)*.021f+.008f*wave(u*11+seed);
                distance+=teeth*ss(.167f,.0f,r)*retract;
                float gap=ss(1,.31f,r)*.613f*tear*fast;
                float scale=ss(1,.01f,r);
                float flutter=wave(phase+r*1.78f+.1f*u);
                float prom=(1.69f+2.36f*seed+1.154f*flutter)*(.73f+u*(1-u)*.71f);
                float split=(.913f+3.516f*curl)*fast*(.17f+.83f*scale);
                float kick=ss(.143f,.33f,distance)*ss(.009f,.139f,t);
                float y=lerp(v.p.y,min(v.p.y,.211f),retract*ss(.79f,.17f,r))
                       +ss(1,.0f,r)*prom*split*(.36f*kick);
                y=lerp(y,(.491f+1.47f*flutter-5.18f*(1-r))*scale,settle);
                dir=hor(TAU*(a+(gap*(.5f-u)+.39f*whip*ang)/count));
                v.p=dir*(distance*R)+Y*y;
                v.f+=ss(.31f,.047f,t)*scale;
                return v;
            };
            grid(36,76,TAIKO,at2,false);
            if(t<1.321f){
                float weight=front*ss(1.321f,.264f,t);
                for(int side:{-1,1}){
                    auto rim=[&](float r){return at2(side==1?0.f:1.f,r*.861f).p;};
                    int s=i%2?1:-1;
                    quill(rim,.021f*weight,s,1.2f,55);
                    Rand g(1371+i*49+side);
                    for(int j=0;j<23;j++){
                        float r=g.f();
                        V p=rim(r),q=unit(p+Y*2);
                        V end=p+(g.box()*.174f-q*.091f)*weight;
                        V m=lerp(p,end,.36f)+Y*.067f*weight;
                        cubic(p,m,end+q*.052f,end,.008f*weight,rgb(0xe1c185),SILK,6);
                    }
                }
            }
        }
    }
    void draw(){
        LayerScope ground(LAND);InkGroup id(0);
        if(film.b>=334.978f&&!film.test){split();return;}
        int u=notes.empty()?168:336,v=notes.empty()?4:112;
        grid(u,v,TAIKO,[&](float a,float r){
            return at(hor(a*TAU)*r*R,r);
        },true);
    }
};
inline void banners(){
    using namespace Valley;
    LayerScope layer(LAND);
    float t=film.anim;
    for(int j=0;j<12;j++){
        float d=.0208333f+(j+.5f)/12.f;
        float phi=d*TAU;
        Ax a=basis(phi);
        V anchor=a.z*(18.43f+3.16f*(j%2))+Y*14.66f;
        if(cam.dist(anchor)<-15.f)continue;
        float q=j*.71f+t*.21f;
        for(int i=0;i<3;i++){
            float w=i==1?1.102f:.43f;
            float length=i==1?11.81f:14.34f;
            V from=anchor+a.x*((i-1)*1.86f);
            V red=lerp(rgb(0x6f1234),vermilion,.27f+.221f*wave(phi));
            grid(13,42,SILK,[&](float u,float v){
                float phase=q+v*.59f-u*.047f+i*.021f;
                float z=.163f*wave(3*u+v+.28f*q)+v*(1.03f*wave(phase)+.164f*wave(v*4-q*.53f));
                float y=-v*length+.566f*ss(.85f,1,v)*sin(PI*u);
                float x=(2*u-1)*w+1.69f*sq(v)*cosw(phase+.13f);
                V p=from+a(x,y,z);
                V c=(u<.081f||u>.919f||fabsf(v-.871f)<.016f)?gold:i==1?red:rgb(0x2f2453);
                return Pt{p,c,1,i==1?1.f:6.f,length/(2*w)};
            });
        }
    }
}
inline void belfry(){
    Membrane skin;skin.draw();
    banners();
}
}
