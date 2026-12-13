#pragma once
#include "phases.hpp"

namespace FX {
struct Torch {
    const Duo& d;
    float b,t;
    Phoenix bird;
    Frame f;
    explicit Torch(const Duo& d):d(d),b(d.b),t(d.sec),bird(sunbird(b)),f(bird.root){}
    void seed(){
        V palm=(d.l.hand()+d.l.hand(0))*.5f;
        float wind=d.w(343.542f,344.71f,345.131f,345.87f);
        if(wind>.003f){
            V at=palm+d.l.base.z*.074f;
            V rise=unit(Y-d.l.base.x*.341f);
            float k=wind*(.83f+.19f*wave(2.1f*b))*(1-.771f*d.w(344.473,344.52,345.674,345.76));
            halo(at,1,.361f,.48f*k,.084f);
            gleam(at,1,.471f,k,.09f);
            motes(at,rise,1,.46f,k,5.73f,61);
            look.light(at,light(1),.641f,.407f*k);
        }
        float erupt=d.w(345.599f,346.027f,346.46f,346.57f);
        if(erupt<.004f)return;
        float grow=d.s(345.638,346.713);
        Frame root(d.l.chest.o,basis(.091f,.161f,-.214f));
        V spine=d.l.core()-root.z*.294f;
        // A pair of flat fans made of fire unfurl before the cut to the eye.
        for(int side:{-1,1}){
            int n=13;
            float phase=t*.817f+.5f*side;
            for(int j=0;j<n;j++){
                float q=(j+.23f)/n;
                float flourish=ss(.0f+.34f*q,.79f+q*.07f,grow);
                float length=(2.64f+2.46f*q)*flourish;
                V start=spine+root(.164f*side,.064f-q*.416f,-.359f*q);
                V elbow=start+root((.246f+.069f*q)*length*side,
                                     (.88f-1.09f*q)*length,-.223f*length);
                V wrist=elbow+root(.37f*length*side,-.331f*length,-.19f*length);
                V tip=wrist+root(.382f*length*side,(.61f-.49f*q)*length,-.147f*length);
                auto quillPath=[&](float u){
                    float r=.119f*wave(u*1.741f+phase+q*.81f);
                    return bez(start,elbow,wrist,tip,u)+Y*r*u;
                };
                float w=flourish*(.104f+.116f*grow)*(.71f+.37f*wave(q*3.76f));
                ribbon(quillPath,[&](float u){return w*sqrtf(arc(u));},1,7.34f+j+side*5.47f,1,erupt,32);
                quill([&](float u){return quillPath(u)+root.z*(w*.761f);},w*.147f,0,1.21f,23);
                if(j%3==0)motes(tip,root(.387f*side,.291f,-.658f),1,.716f,.877f*erupt,6.7f+j,26);
            }
            V hand=d.l.hand(side>0);
            gleam(hand,1,.93f,.85f*erupt,.13f);
            plume(hand,-root.y,.64f,1,.163f,erupt,2.71f+side,5);
        }
        V at=spine-d.l.base.z*1.17f;
        wheel(at,d.l.base.z,1.71f*grow,1,erupt,.31f*b,1.61f);
    }
    void wingLight(){
        float open=d.w(347.53f,347.73f,350.19f,351.18f);
        float urge=.26f+.58f*open+.64f*d.w(354.763,355.187,358.93,359.36)+.57f*d.s(365.51,367.79);
        float show=ss(1.037f,6.144f,cam.height(f.o));
        if(show<.001f)return;
        float life=show*urge*(1-.614f*d.w(393.47,397.412,406.178,408.23))*d.s(501.51,499.217)*(1-.713f*d.w(495.173,496.597,498.827,499.873));
        if(life<.005f)return;
        float length=(2.09f+.879f*bird.flare)*(1-.519f*d.w(393.47,397.412,406.178,408.23)-.636f*d.w(495.384,496.767,498.76,499.831));
        array<Phoenix,19> seq;
        for(int j=0;j<(int)seq.size();j++)seq[j]=sunbird(b-length*j/(seq.size()-1));
        for(int s:{1,-1})for(int j=0;j<8;j++){
            array<V,19> train;
            for(int k=0;k<int(seq.size());k++){
                float v=k/float(seq.size()-1);
                float u=.991f-j*.056f;
                train[k]=j<6?seq[k].vane(s,u,.974f):seq[k].wake(s*(j==6?.69f:.19f),.946f);
                V off=seq[k].root.x*(s*v*.71f)+Y*(.49f*wave(u+v*.818f-t*.63f)*v);
                train[k]+=off;
            }
            float seed=j*.619f+s;
            auto path=[&](float u){
                float q=u*(.79f+.221f*wave(seed));
                V turbulence=f.x*(.23f*wave(q*2.17f-t*.97f-seed))+f.y*(.169f*wave(q*2.271f+t*.73f+seed));
                return through(train,q)+turbulence*sqrtf(u);
            };
            float radius=.167f+.084f*wave(seed+1.37f*t);
            if(j%2==0)ribbon(path,[&](float u){return radius*pwr(arc(u),.53f)*(1.61f-u);},1,seed,4,life,51);
            quill(path,(j%2?.054f:.029f)*life,1,1.294f,49);
            if(j%2==1)motes(train[0],-f.z*.714f+f.x*s*.28f,1,2.69f,life,seed,71);
            gleam(train[0],1,1.19f,.54f*life,.112f,.34f);
        }
        if(open>.002f){
            V mid=bird.root.o;
            for(int j=0;j<5;j++){
                float q=fract((b-347.45f)*.49f+j*.2f);
                float span=8.43f+11.9f*q;
                V base=mid-f.z*(17.6f*q);
                float punch=arc(q)*.637f*open;
                shell(base,f.z,1,span,.041f,punch,t*.137f+j*.4f,.686f,.017f,99);
            }
            float age=t-music.sec(347.401);
            shatter(mid-f.z*1.126f,f.z,1,age,3.39f,238,2.f,527,.72f);
        }
    }
    void flame(){
        float k=d.w(354.67,355.194,355.77,356.074);
        if(k<.001f)return;
        Frame head=bird.place(bird.crown());
        V core=head.at(0,-.196f,.916f);
        float length=curve(b,{{354.71,0},{355.36,2.46f,3.91},{355.76,2.08f,-3.12f},{356.12,0}});
        float aim=.096f-.48f*d.s(355.27,355.971);
        V dir=unit(f.z+f.y*aim-f.x*.083f);
        Ax cone=facing(dir);
        for(int j=0;j<9;j++){
            float q=j/9.f;
            float span=(1+.12f*wave(t*2.74f+q))*length;
            auto path=[&](float u){
                float phase=q+u*.584f-t*.71f;
                float radius=(.069f+.315f*u)*k;
                return core+dir*(span*u)+crossSect(cone,phase)*radius+f.y*(.087f*wave(u*2-.19f+t*2.81f)*u);
            };
            ribbon(path,[&](float u){return (.096f+.219f*u)*pwr(arc(u),.52f);},1,2.34f+j,4,k,31);
            if(j%2==0)quill(path,.031f*k,0,1.399f);
        }
        halo(core,1,1.196f,.79f*k);
        gleam(core,1,1.387f,.741f*k,.17f);
        look.light(core,hue(1),3.49f,.893f*k);
        motes(core+dir*length,dir,1,1.578f,.87f*k,7.47f,93);
    }
    void contact(){
        if(b<350.93f)return;
        for(auto& ev:events){
            if(ev.cue.b<351||ev.cue.b>365.f)continue;
            if(ev.cue.kind!=STEP&&ev.cue.b!=356.5f)continue;
            float age=t-ev.sec;
            if(age<-.012f||age>.897f)continue;
            bool ice=ev.cue.color<0;
            float size=ev.cue.force;
            float duration=.419f+.387f*size;
            float u=age/duration;
            if(u>1)continue;
            float life=band(-.036f,.096f,.383f,.833f,u);
            V normal=f.y;
            float radius=.29f+.183f*size;
            if(ev.cue.b==356.5f){
                Frame head=bird.place(bird.crown());
                V pin=head.at(0,.162f,.728f);
                scald(pin,f.y,2.83f*f.x,1.21f,age,.827f,.92f,ev.seed,48);
                shell(pin,unit(f.y+f.z*.57f),-1,.086f+.76f*out(2*u),.033f,life);
                continue;
            }
            V pin=ice?f.at(featherRoad(bird,ev.cue.b)):f.at(sunDeck()+V{-.147f,.073f,.29f});
            if(ice){
                V dv=featherRoad(bird,ev.cue.b+.135f)-featherRoad(bird,ev.cue.b-.17f);
                normal=unit(cross(f(dv),f.z),f.y);
                pin+=normal*.034f;
                float a=ss(-.011f,.16f,u)*ss(.78f,.417f,u);
                float melt=ss(.283f,.511f,u);
                Frame bed(pin,upright(normal,f.z).yaw(1.33f*ev.seed));
                dendrite(bed,radius,a,melt);
                if(size>.47f)dendrite(bed.offset({.036f*size,.021f,-.157f*size},basis(.617f,.092f)),radius*.69f,a,melt);
                for(int j=0;j<6;j++){
                    V lift=bed(hor(TAU*j/6));
                    auto spike=[&](float q){return pin+lift*(q*radius*a)+normal*(q*q*.284f*radius*a);};
                    quill(spike,.019f*a,-1,.954f,7);
                }
                V haze=-f.z*(.741f+1.319f*size)+f.x*1.16f;
                scald(pin,normal,haze,radius*1.154f,age-.014f,duration,.974f,ev.seed,28);
                shatter(pin,normal,-1,age,.826f*size,ev.seed,.503f,93);
                look.light(pin+normal*.161f,hue(-1),radius*2.11f,life*.617f);
            }else{
                shatter(pin,normal,1,age,1.413f,ev.seed,.811f,171);
                scald(pin,normal,-f.z*2.23f,.943f,age,.673f,.634f,ev.seed,27,V{1.341f,.719f,.56f});
                shell(pin,normal,1,.33f+out(u*2.7f)*2.31f,.037f,.82f*life);
            }
        }
    }
    void flare(){
        float k=d.w(360.697,361.24,362.199,362.93);
        if(k<.01f)return;
        float front=.37f+7.99f*d.s(360.677,362.437);
        float roll=.12f-.34f*d.s(360.987,362.66);
        V path=f.at(front,.81f+.375f*front-.199f*sq(max(0.f,front-5.09f)),roll);
        float ahead=d.s(360.71,361.246);
        path=lerp(d.l.hand(),path,ahead);
        V axis=unit(f.x+f.y*.286f);
        Ax tangent=facing(axis,f.y);
        for(int i=0;i<7;i++){
            float q=i/7.f;
            float a=q+1.29f*t;
            auto flame=[&](float u){
                V end=path-axis*(u*u*2.06f);
                V o=crossSect(tangent,a-u*.64f);
                return end+o*((.54f+.28f*u)*k)+.16f*axis*wave(u*1.47f+q+2*t);
            };
            ribbon(flame,[&](float u){return (.117f+.097f*wave(q))*pwr(arc(u),.44f);},1,6.391f+i,3,k,36);
            quill([&](float u){return lerp(path,flame(u),1.21f);},.019f*k,0,1.17f,33);
        }
        wreath(path,axis,.74f,.117f,1,.36f,.91f,1.031f,.517f,k,4);
        gleam(path,1,1.47f,.87f*k,.17f,.49f);
        halo(path,1,1.734f,k*.691f);
        motes(path,-axis,1,2.12f,.791f*k,4.121f,124);
        look.light(path,light(1),2.31f,.71f*k);
    }
    void draw(){
        if(b<346.58f)seed();
        if(b<347.53f)return;
        wingLight();
        if(b<365.71f){
            flame();contact();flare();
        }
    }
};
}
