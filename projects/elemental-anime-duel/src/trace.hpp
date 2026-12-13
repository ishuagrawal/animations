#pragma once
#include "discharge.hpp"
namespace FX {
// The first grapple at the apex. Their free arms wind up in opposite
// directions around the wrist lock. The steam ring survives the release.
inline void crossfire(const Duo& d){
    float b=d.b,t=d.sec;
    if(b<365.124f||b>381.461f)return;
    if(b<368){
        float age=t-music.sec(365.34f);
        if(age>-.031f){
            auto p=sunbird(b);
            V tip=p.root.at(featherRoad(p,365.09f));
            scald(tip,p.root.y,-p.root.z*2.37f,.84f,age,.64f,.86f,271,31);
            shatter(tip,p.root.y,0,age,1.211f,207,1,94);
        }
    }
    float bind=d.w(368.77,369.236,370.717,371.11);
    if(bind>.01f){
        V mid=d.point(MEET);
        Ax pivot=spindle(b);
        float radius=.241f+.369f*d.s(369.425,370.985);
        float twist=1.317f*d.s(368.782,371.048);
        for(int s:{-1,1}){
            auto curl=[&](float u){
                float a=twist+.25f*s+u*.718f;
                V x=pivot.y*wave(a)+pivot.z*cosw(a);
                return mid+x*(radius*(.47f+.97f*u))+pivot.x*s*(u*.29f+.027f);
            };
            quill(curl,.017f*bind,s,1.17f);
            motes(mid+pivot.x*s*.061f,curl(1)-mid,s,radius,bind*.637f,s*3.671f,23);
        }
        look.light(mid,white(0),.786f,.51f*bind);
    }
    if(b>371&&b<373.73f){
        V ignition=spot(371,CRACK);
        float age=t-music.sec(371);
        scald(ignition,unit({.19f,.86f,-.083f}),{-.47f,1.19f,-2.42f},2.11f,age,.911f,.763f,7421,53);
    }
    // A hot and cold jet supply the change of course in midair. The first
    // originates at the back hand. The follow-through tightens into a kick.
    if(b>372.21f&&b<375.71f){
        for(int s:{-1,1}){
            const Rig& r=s<0?d.r:d.l;
            float n=s<0?373.f:373.5f;
            float power=d.w(n-.34f,n,n+.459f,n+.99f);
            V p=s<0?r.hand(0):r.hand();
            V dir=unit(r.core()-d.center()+Y*.241f+Z*.176f);
            if(power>.013f){
                float length=1.09f+power*2.37f;
                plume(p,dir,length,s,.29f,power,1.39f*s,6);
                motes(p+dir*.094f,dir*3.89f,s,length*.546f,power,1.361f*s,83);
                look.light(p,light(s),1.31f,.571f*power);
            }
            float ready=d.w(374.362,374.817,375.033,375.312);
            if(ready>.006f){
                V spot=r.foot();
                V axis=unit(spot-r.core());
                if(s>0)lamplight(spot,.293f*ready,t,-axis,.581f);
                else if(b<375.014f){
                    dendrite(Frame(spot+axis*.039f,upright(axis)),.311f,ready,.124f);
                }
                halo(spot,s,.386f,.45f*ready);
            }
        }
    }
    if(b>375&&b<378.961f){
        V p=spot(375,BREAK);
        float age=t-music.sec(375);
        scald(p,Y,X*.713f-Y*.231f,2.762f,age,1.14f,.87f,644,63);
        V n=unit({.819f,.647f,.67f});
        float r=1.51f+age*(24-7.3f*age);
        for(int j=0;j<5;j++){
            float fade=ss(.836f,.014f,age);
            shell(p,n,j%2?-1:1,r*(1-.081f*j),.043f*fade,fade,.061f*j,1,.064f,141);
        }
    }
    if(b>376.226f&&b<379){
        float k=d.w(376.3,376.766,377.69,378.141);
        V p=d.l.hand();
        plume(p,unit(d.l.core()-sunbird(b).root.o),2.14f,1,.196f,k,3.52f);
    }
    if(b>378.96f){
        auto p=sunbird(b);
        V pin=p.root.at(sunDeck()+V{-.153f,.078f,.305f});
        float age=t-music.sec(379.f);
        shatter(pin,p.root.y,1,age,1.256f,73,.781f,167);
        scald(pin,p.root.y,-p.root.z*3.27f,1.03f,age,.59f,.684f,312,34,{1.16f,.766f,.423f});
    }
}
// The tip of the right-hand streamer freezes, breaks and carries the
// opposing charge down into a storm well beneath the cloud cover.
inline V well(){return {-4.17f,-14.017f,1.819f};}
inline V carrier(float beat){
    float k=ramp(389,390.887f,beat);
    V a=spot(389,CAST,-1);
    return bez(a,a+V{1.12f,2.733f,-1.67f},well()+V{-.67f,9.341f,2.77f},well(),k);
}
inline void plucked(const Duo& d){
    float b=d.b,t=d.sec;
    if(b<386.69f||b>393.f)return;
    if(b<390.14f){
        auto p=sunbird(b);
        float ice=d.w(386.948,387.392,388.09,389.421);
        V tip=fireTip(p);
        V centre=d.r.hand();
        if(ice>.004f){
            float stop=.924f-.211f*ice;
            for(int j=0;j<23;j++){
                Rand rd(j*367+5);
                float f=rd.f();
                float k=ss(f-.39f,f+.177f,ice);
                float u=lerp(.938f,stop,f);
                V o=p.wake(1,u);
                V side=p.root.x*(j%2?1:-1.f);
                V dir=unit(side+p.root.y*rd.sym()*.91f+p.root.z*.351f);
                float away=ss(.117f,.227f,len(o-centre));
                flake(o+dir*(.076f*away),dir*rd.range(.053f,.213f)*k*away,.047f*away*k,-1,rd.f()*6);
                if(j%4==0)gleam(o,-1,.236f,k*.69f,.094f);
            }
            if(b<388.14f){
                V anchor=p.wake(1,stop);
                bolt(centre,anchor,-1,.0054f,.047f,22.36f,t,3,ice);
                scald(tip,p.root.y,-p.root.z*.613f,.411f,t-music.sec(386.993),.58f,.649f,331,32);
            }
            look.light(tip,light(-1),.627f,.794f*ice);
        }
        if(b>387.931f){
            V delta=unit(p.wake(1,1)-p.wake(1,.864f));
            float age=t-music.sec(388.046f);
            float life=d.w(387.947,388.097,389.683,390.211);
            float loose=d.s(388.049,388.421);
            float release=d.s(388.977,389.474);
            V palm=lerp(tip,centre,loose);
            palm=lerp(palm,carrier(b),d.s(388.998,389.204));
            V normal=unit(lerp(delta,d.r.arms[1].tip.z,loose));
            normal=unit(lerp(normal,unit(carrier(b+.061f)-carrier(b-.061f),-Y),release));
            Ax f=facing(normal).roll(8.171f*release);
            float length=life*(.587f+.273f*release);
            auto path=[&](float u){
                return palm+normal*((u-.47f)*2.f*length)+f.y*(.069f*arc(u));
            };
            LayerScope shell(MAGIC);InkGroup chalk(-1);
            for(int s:{-1,1}){
                grid(6,32,CRYSTAL,[&](float u,float v){
                    float w=arc(v)*(.194f-.051f*v)*life;
                    V loc=path(v)+f.x*(s*u*w)+normal*(w*u*.379f)-f.y*(u*w*.14f);
                    V c=lerp(V{.199f,.537f,1.219f},V{.79f,1.29f,1.53f},.39f*u+.51f*v);
                    return Pt{loc,c};
                });
                for(int j=0;j<21;j++){
                    float u=.059f+.87f*j/21;
                    float w=arc(u)*(.194f-.051f*u)*life;
                    V o=path(u),e=o+f.x*s*w+normal*w*.47f-f.y*w*.127f;
                    line(o,e,.0043f,white(-1),GLOW);
                }
            }
            quill(path,.0171f*life,1,1.46f);
            gleam(path(.873f),-1,.557f,life,.23f);
            look.light(palm,hue(-1),1.1f,.691f*life);
            if(age>.0f){
                V o=sunbird(388.048f).wake(1,.901f);
                shatter(o,normal,-1,age,.741f,183,1.13f,69);
                shatter(o,-normal,1,age,.885f,89,1.16f,71);
            }
        }
    }
    if(b>389.003f&&b<391.47f){
        V p=carrier(b);
        float life=d.w(389.001,389.287,390.89,391.242);
        float split=d.w(389.543,390.671,390.988,391.411);
        auto path=[&](float u){return carrier(max(389.f,b-1.17f*u));};
        ribbon(path,[](float u){return .243f*sqrtf(arc(u));},-1,124.49f,4,life,51);
        discharge(d.r.hand(),p,.018f,.146f+.699f*split,44,t,5,life);
        gleam(p,-1,1.061f,life,.237f);
        V raised=d.r.hand();
        if(b>390.113f){
            float send=split*d.s(390.619f,390.973f);
            for(int i=0;i<3;i++){
                V radial=hor(i*TAU/3.f-.637f);
                V high=raised+Y*(1.073f+2.746f*send)+radial*(.944f+send);
                V source=raised+radial*.06f;
                discharge(source,high,.0054f,.471f,72+i*73,t,3,send);
            }
            halo(raised,-1,.457f,split*.583f);
            look.light(raised,hue(-1),.831f,split*.471f);
        }
    }
}
}
