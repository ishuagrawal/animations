#pragma once
#include "gyration.hpp"

namespace FX::Almanac {
// Build each transfer from the moving spirit to the palm. The flicker and
// vortices move in material coordinates so the stream can grow, remain
// attached, and finish flowing after the spirit closes its mouth.
struct Inheritance {
    const Duo& d;
    const Performance& action;
    float b,t;
    Frame floor;
    Inheritance(const Performance& a):d(a.d),action(a),b(d.b),t(d.sec),floor(calendar(b)){}
    void heel(){
        if(b<468.791f||b>470.369f)return;
        V at=spot(469,HIT,1);
        float dt=t-music.sec(469),open=d.s(468.973,469.877);
        V force=unit(floor(.319f,-1,.713f));
        float life=d.h(468.791,469.127,469.991);
        if(life>.003f){
            Ax plane=upright(force);
            dendrite(Frame(at+force*.056f,plane),(.11f+.261f*open)*life,ss(468.79,468.989,b),open,1);
            shell(at,force,-1,.067f+.89f*open,.019f,.691f*life,.771f,.931f,.067f);
            look.light(at,hue(-1),.814f,.871f*life);
        }
        if(dt>0){
            shatter(at,-force,-1,dt,.679f,413,.76f,97);
            scald(at,force,-force*.417f,.461f,dt,.36f,.47f,183,19);
        }
    }
    void breathe(int s){
        bool fire=s==1;
        float count=fire?470:472;
        float u=b-count;
        if(u<-.671f||u>1.839f)return;
        const Rig& r=fire?d.l:d.r;
        V palm=r.hand();
        float send=band(-.639f,-.341f,.173f,.607f,u);
        float held=band(-.134f,.031f,.776f,1.41f,u);
        V head=fire?sunbird(b).beak():moonray(b).cleft();
        V aim=unit(palm-head);
        V stream=-aim;
        Ax crossAxis=facing(aim);
        if(send>.004f){
            float reach=ss(-.574f,-.01f,u);
            float tail=ss(.057f,.541f,u);
            float front=max(.017f,reach);
            auto track=[&](float v,float swirl=0.f){
                float tilt=v+.117f*wave(t*1.84f-2.f*v+.14f*s);
                float span=(.29f+.521f*(1-v))*arc(v);
                V bow=floor(.317f*s,.711f,-.096f);
                V bend=crossSect(crossAxis,swirl+tilt*s-1.474f*t)*span;
                return lerp(head,palm,v)+bow*(arc(v)*(fire?.76f:1.37f))+bend;
            };
            float seed=fire?4.11f:7.37f;
            for(int j=0;j<9;j++){
                Rand rd(j*613+309);
                float phase=j/9.f;
                auto path=[&](float v){
                    float f=lerp(front,tail,v);
                    return track(f,phase);
                };
                float thickness=(fire?.213f:.086f)*rd.range(.391f,1.094f);
                if(j%2==0)ribbon(path,[&](float v){
                    return (v+.314f)*thickness*sqrtf(arc(v))*(.71f+.276f*wave(v*2.91f-t*2.03f+phase));
                },s,seed+phase,3,send*.909f,59);
                quill(path,(j%3==0?.031f:.0091f)*send,s,.793f,61);
            }
            if(!fire){
                discharge(track(tail),track(front),.016f,.493f,319,t,5,send*.69f);
                for(int j=0;j<5;j++){
                    float phase=j*.2f;
                    {
                        LayerScope h(LIQUID);
                        strand(107,11,POUR,[&](float v){
                            float a=lerp(tail,front,v);
                            float q=phase+.037f*wave(4.6f*a-2.741f*t);
                            float bubble=.41f+.591f*sq(.461f+.53f*wave(4.31f*a-4.147f*t+j*.61f));
                            float width=(.221f-.159f*a)*send*pwr(arc(v),.273f)*bubble;
                            float churn=.29f+.307f*wave(t*3.37f-a*2.317f+j);
                            return Knot{track(a,q),width,{.073f,.391f,.764f},1,churn,2.37f*width};
                        });
                    }
                    for(int h=0;h<49;h++){
                        Rand rd(j*613+h*5437);
                        float k=fract(rd.f()+t*rd.range(2.68f,3.91f));
                        float a=lerp(tail,front,k);
                        float size=send*rd.range(.003f,.046f)*(.376f+.87f*(1-a))*arc(k);
                        V pos=track(a,phase)+rd.dir()*rd.range(.017f,.417f)*arc(a);
                        drop(pos,size,aim*9.3f,rd.f());
                    }
                }
            }else{
                for(int j=0;j<7;j++){
                    float h=fract(t*4.163f+j/7.f);
                    V p=track(lerp(tail,front,h),j*.136f);
                    float size=send*(.151f+1.036f*(1-h))*arc(h);
                    plume(p,-aim,size*2.137f,s,size*.447f,.714f*send,j+2.73f,5);
                }
            }
            V frontEnd=track(front);
            gleam(head,s,1.361f,send,.237f,.41f);
            gleam(frontEnd,s,.413f+1.137f*(1-reach),.871f*send,.19f,.513f);
            look.light(head+aim*.711f,hue(s),2.33f,.847f*send);
            motes(frontEnd,-aim,s,1.47f-1.069f*reach,.841f*send,seed+.51f,71);
        }
        if(held<.006f)return;
        auto& a=r.arms[r.pl.lead];
        V fore=unit(a.c-a.b);
        float k=ss(.041f,.687f,u);
        V tangent=unit(lerp(stream,fire?unit(-fore+Y):unit(r.hand(0)-palm),k));
        float flash=pulse(-.079f,.08f,.361f,u);
        V core=palm+tangent*.071f;
        look.light(core+Y*.06f,hue(s),.916f,(.631f+.419f*flash)*held);
        gleam(core,s,.176f+.3f*flash,held*.941f,.13f,.211f);
        if(fire){
            lamplight(palm,.447f*held,t,tangent,held*.674f);
            wreath(palm,fore,.123f,.029f,s,.347f,1.89f,1.17f,.77f,held*.87f);
        }else{
            float flow=ss(.063f,.869f,u);
            auto course=[&](float v){
                return bez(palm,a.b+Y*.14f,r.chest.at(-.162f,.071f,.214f),r.hand(0),v);
            };
            V arcStart=course(ss(.437f,1.123f,u));
            V arcEnd=course(flow);
            pearl(arcEnd,.078f*held,t,.04f,tangent,.16f);
            discharge(arcStart,arcEnd,.009f,.141f,443,t,5,held);
            V dev=course(flow*.43f)-lerp(arcStart,arcEnd,.43f);
            channel(arcStart,arcEnd,dev,.112f,37.119f,held,-1,t);
            gleam(arcEnd,-1,.263f,held*.813f,.413f,.271f);
            dendrite(Frame(arcEnd,upright(tangent).yaw(t*4.37f)),held*(.147f+.069f*flow),held,.093f,1);
            look.light(arcEnd+Y*.15f,light(s),.717f,held*.81f);
        }
    }
    void caldera(){
        if(b<470.92f)return;
        float age=t-music.sec(471);
        V p=floor.at(hotStone());
        float heat=d.w(470.93,471.093,471.317,472.663);
        if(heat>.001f){
            look.light(p+Y*.241f,hue(1),2.1f,1.134f*heat);
            float blast=d.s(470.953,471.91);
            shell(p,Y,1,.111f+2.41f*blast,.043f,heat*.69f,.139f,.879f,.064f);
            // A pressure front rather than a continuous fountain. Break
            // the initial sheet into hotter fine shards on faster paths.
            float ignition=ss(.231f,.029f,age);
            for(int i=0;i<327;i++){
                Rand rd(i*719+213);
                float a=age-rd.range(-.003f,.089f);
                if(a<=0)continue;
                float theta=(i+.41f*rd.sym())/327.f;
                V radial=hor(theta*TAU);
                float soak=rd.f();
                float speed=rd.range(1.77f,10.3f);
                float lift=rd.range(.517f,4.871f)*(.68f+.41f*soak);
                float span=rd.range(.13f,.391f);
                float power=ss(.0,.017,a)*ss(span,span*.213f,a);
                if(power<.012f)continue;
                V start=p+radial*rd.range(.019f,.187f)-Y*.033f;
                V velocity=radial*speed+Y*lift;
                auto point=[&](float dt){
                    return start+velocity*((1-expf(-2.596f*dt))/2.596f)-Y*(6.93f*sq(dt));
                };
                V end=point(a);
                if(end.y<floor.o.y+.007f)continue;
                float size=power*(.004f+.031f*powf(soak,4));
                float trail=min(a,rd.range(.014f,.113f));
                if(i%7==0){
                    LayerScope glow(MAGIC);
                    strand(19,6,TORCH,[&](float u){
                        float rad=size*sqrtf(arc(u))*(2.4f-1.371f*u);
                        V loc=point(a-trail*u)+Y*(size*.67f*wave(3*u+i));
                        return Knot{loc,rad,{1.141f,.921f,.91f},1,theta*3.19f,1.13f};
                    });
                }
                if(i%3==0)slag({end,floor.turn(rd.dir(),a*(14+28*soak))},V{1.39f,.791f,1.61f}*size,power,i*17+141,5);
                else diamondSpark(end,(end-point(a-.009f))*.83f,size*.53f,1,.97f*power);
                if(i%37==0)gleam(end,1,.116f,power*.71f,.261f,.374f);
            }
            for(int i=0;i<15;i++){
                Rand r(i*619+1539);
                float theta=r.f();
                V dir=hor(theta*TAU);
                V root=p+dir*r.range(.047f,.33f)-Y*.057f;
                float column=r.range(.147f,.391f);
                V drift=dir*r.range(1.37f,4.07f)+Y*r.range(.113f,1.417f);
                scald(root,unit(drift),drift,r.range(.197f,.641f),age-.017f*r.f(),.359f,.661f,171+i,17,
                      lerp(V{.319f,.146f,.116f},V{1.63f,.487f,.119f},ignition));
                if(i%3==0)lamplight(root,column*heat*(.43f+.57f*ignition),t+theta,unit(Y+dir*1.69f),heat*.557f,false);
            }
        }
        if(age<0||age>1.467f)return;
        for(int i=0;i<159;i++){
            Rand rd(47+i*317);
            float a=age-rd.range(.0f,.121f);
            if(a<=0)continue;
            V radial=hor(rd.f()*TAU);
            float speed=rd.range(1.14f,5.74f);
            float lift=rd.range(1.131f,6.413f);
            float size=(.008f+.079f*sq(rd.f()))*ss(1.187f,.239f,a);
            V origin=p+radial*rd.range(.053f,.394f);
            V point=origin+radial*(speed*a)+Y*(a*lift-6.627f*sq(a));
            float bounce=a-lift/6.627f;
            if(bounce>0&&fabsf(point.z-floor.o.z)<2.49f){
                point.y=origin.y+max(.0f,bounce*(.39f*lift-6.13f*bounce));
                point-=radial*(bounce*speed*.471f);
                size*=ss(.47f,.034f,bounce);
            }
            if(size<.002f)continue;
            float warmth=ss(.997f,.113f,a);
            if(i%3==0)diamondSpark(point,(radial*speed+Y*(lift-13.254f*a))*.021f,size*.233f,1,warmth);
            else slag({point,floor.turn(rd.dir(),a*rd.range(14,34))},V{.711f,.478f,.936f}*size,warmth,i*71+19,5);
        }
        scald(p,Y,X*1.17f,.771f,age,.417f,.786f,274,31,{1.177f,.481f,.274f});
    }
    void torrent(){
        if(b<472.93f||b>475.81f)return;
        V start=spot(473,HIT,-1);
        float age=t-music.sec(473);
        float shock=d.h(472.93,473.117,473.471);
        float press=d.w(472.941,473.067,473.197,474.51);
        V dir=unit(floor(-1,.131f,-.316f));
        Ax plane=facing(dir);
        float reach=out(d.u(472.99,474.29));
        if(press>.002f){
            look.light(start+Y*.317f,hue(-1),1.173f,press*.876f);
            gleam(start,-1,.631f,shock*.977f,.49f,.314f);
            V c=start+dir*(.061f+.067f*reach);
            dendrite(Frame(c,upright(dir)),.179f+reach*.486f,press,1-press,2);
            shell(c,dir,-1,.134f+1.117f*reach,.021f,.681f*press,.471f,.91f,.056f);
            for(int j=0;j<21;j++){
                Rand rd(613+j*419);
                float phi=(j+.319f*rd.sym())/21.f;
                
                float radius=reach*rd.range(.77f,1.663f);
                float len=rd.range(.741f,2.113f);
                auto jet=[&](float v){
                    float h=lerp(.119f+.577f*reach,1.f,v);
                    V radial=crossSect(plane,phi+.097f*v);
                    return start+radial*(sqrtf(h)*radius)+dir*(len*reach*sq(h))-Y*(.317f*sq(reach*h));
                };
                if(j%2==0)ribbon(jet,[&](float v){return .073f*sqrtf(arc(v));},-1,7.714f+phi,3,press,21);
                if(j%3==0)discharge(start,jet(.93f),.007f,.191f,319+j,t,2,press);
                else quill(jet,.016f*press,-1,.873f,21);
            }
        }
        if(age<0)return;
        for(int i=0;i<229;i++){
            Rand rd(1931+i*79);
            V vel=(dir*.77f+crossSect(plane,rd.f()))*rd.range(1.87f,7.997f)+Y*.73f;
            float u=age-rd.range(.0f,.061f);
            if(u<0)continue;
            V p=start+vel*((1-expf(-1.23f*u))/1.23f)-Y*(6.27f*sq(u));
            float r=rd.range(.004f,.031f)*ss(.789f,.111f,u);
            if(p.y<floor.o.y+r||r<.001f)continue;
            if(i%3)drop(p,r,vel-Y*(12.54f*u),rd.range(.16f,.81f));
            else flake(p,unit(vel-Y*(12.54f*u))*r*4.19f,r,-1,u*7+i*.33f);
        }
        scald(start,dir,dir*1.421f,.661f,age,.341f,.571f,101,36,{.41f,.739f,1.18f});
    }
#include "quench.inc"
    void draw(){
        if(b<468.77f||b>485.347f)return;
        InkGroup g(-1);
        heel();breathe(1);breathe(-1);caldera();torrent();quench();counter();
    }
};
}
