#pragma once
#include "friction.hpp"
namespace FX::Almanac {
// Long crystals grow up through a moving layer of hoarfrost. The top face
// is load-bearing. Slanted cleavage planes keep the broken pieces matched.
struct Anvil {
    const Duo& d;float t,b,age;
    Frame f;
    Anvil(const Duo& d):d(d),t(d.sec),b(d.b),age(t-music.sec(431)),f(calendar(b)){}
    void prism(int j,V base,V cap,float width,int key,float jitter,bool main){
        if(width<.004f||cap.y<.023f)return;
        float height=cap.y-base.y;
        V axis=unit(cap-base);
        Ax local=upright(axis).yaw(jitter);
        int n=main?10:6;
        int num=main?7:4;
        float rise=ss(.0,.37,height);
        V end=f.at(cap);
        float birth=ss(.12,.84,height)*ss(431.3f,430.96f,b);
        if(main&&birth>.01f){
            V hit=end+f.y*.003f;
            float light=ss(.21,.91,wave(t*2.11f+j*.43f));
            gleam(hit,-1,width*1.117f,birth*(.173f+.31f*light),.48f,.34f);
        }
        auto wall=[&](int i,int k){
            float v=float(i)/num;
            float a=float(k%n)/n;
            float capRadius=(j==0&&main)?.411f:.032f;
            float height=uplift(i,k%n)%1000*.001f;
            float q=clamp(v+(height-.5f)*.117f*arc(v),0.f,1.f);
            V across=local(hor(TAU*a));
            float radius=width*(1-.241f*q)*(1.f-(1-capRadius)*ss(.761f,1.f,q));
            radius*=.937f+.16f*wave(3*a+.29f+v*.13f);
            V shift=local.z*(width*(.137f+.176f*std::abs(j))+.019f);
            return lerp(base,cap,q)+across*radius+shift*arc(q);
        };
        float crack=age-.016f*std::abs(j);
        for(int p=0;p<num;p++){
            Rand rd(key+p*5813);
            float u=(p+.5f)/num;
            V core=lerp(base,cap,u);
            float since=max(.0f,crack-(1-u)*.047f);
            float decay=ss(rd.range(.471f,1.283f),.091f,since);
            if(decay<.017f)continue;
            V momentum={rd.sym()*2.3f,rd.range(.27f,3.14f),.47f*j+rd.sym()*4.14f};
            float loose=1-expf(-since*3.217f);
            V move=momentum*loose*.853f-Y*(7.19f*sq(since));
            float floor=core.y+move.y;
            if(floor<.037f&&fabsf(move.z+core.z)<2.361f){
                float hitTime=(sqrtf(sq(momentum.y)+28.76f*core.y)+momentum.y)/14.38f;
                float phase=max(.0f,since-hitTime);
                move.y=.044f-core.y+.176f*fabsf(wave(phase*2.88f))*expf(-phase*2.31f);
            }
            Ax spin=f.turn(f(rd.dir()),rd.sym()*loose*13.179f);
            V at=f.at(core+move);
            if(cam.dist(at)<.156f+width)continue;
            float scale=(.994f-.193f*loose)*decay;
            float salt=rd.f()*47;
            V colour=lerp(V{.036f,.573f,.743f},V{.093f,.84f,1.47f},rd.f());
            auto pt=[&](int index,int k,float fac){
                V q=wall(index,k);
                V p=at+spin(q-core)*scale;
                return Pt{p,colour*fac,1,salt,.917f*width*scale};
            };
            LayerScope l(LIQUID);InkGroup g(-1);
            for(int k=0;k<n;k++){
                float fac=rd.range(.77f,1.167f);
                Pt a=pt(p,k,fac),b=pt(p,k+1,fac);
                Pt c=pt(p+1,k+1,fac),e=pt(p+1,k,fac);
                quad(a,b,c,e,PRISMICE);
                if(since>.0001f||p==num-1){
                    if(k>0&&k<n-1)tri(pt(p+1,0,.81f),e,c,PRISMICE);
                }
                if(since>.0001f&&k>0&&k<n-1)tri(pt(p,0,.716f),b,a,PRISMICE);
                float heat=ss(.079f,.016f,since)*ss(-.06f,.0f,crack);
                if(k%3==0||p==num-1||heat>.01f){
                    V tint=lerp(white(-1),white(1),heat);
                    if(p==num-1||since>.0f)ray(e.p,c.p,.009f*rise*scale,tint,.517f);
                    if(k==0||k==4||heat>.09f)
                        ray(a.p,e.p,(.004f+.009f*heat)*scale,tint,.437f);
                }
            }
            if(since>.07f&&rd.f()>.53f)gleam(at,-1,width*1.63f,.684f*decay*loose,rd.f());
        }
    }
    int uplift(int i,int k){return (i*4321+(k%7)*8637+i*i*167);}
    void draw(){
        if(b<427.41f||b>=435.17f)return;
        float spread=d.s(427.613,428.449);
        float settle=d.w(427.491,427.843,430.781,431.436);
        V palm=kneeHand(true);
        V mark=f.at(palm);
        V foot=f.at(iceBase(b,0));
        if(b<429){
            float charge=d.w(427.509,427.94,428.214,428.996);
            channel(mark,lerp(mark,foot,spread),f.x*.131f+Y*.11f,.079f,1.23f,charge,-1,t);
            halo(mark,-1,.327f,.66f*charge);
            motes(mark,f.x*.77f,-1,.431f,charge,1.717f,47);
            look.light(mark,light(-1),1.361f,charge*.79f);
        }
        if(b>428.017f&&b<430.89f){
            V skate=d.r.foot(0)-d.r.legs[0].tip.y*.046f;
            float cut=d.w(428.04,428.49,430.223,430.693);
            motes(skate,-f.x*1.431f,-1,.716f,cut,2.96f,64);
            scald(skate,unit(f.y-f.x),-3.01f*f.x,.611f,t-music.sec(428.23f),.941f,cut*.76f,64,24,{.47f,.826f,1.18f});
        }
        float fade=d.s(432.84,431.193);
        for(int j=-4;j<=3;j++){
            V a=iceBase(b,j),z=finTop(b,j);
            float size=(j==0?.171f:.123f)*(1-.11f*std::abs(j));
            if(z.y<.01f||age>1.431f)continue;
            float steam=d.h(428.106f+.23f*abs(j),428.71f+.23f*abs(j),429.67f+.23f*abs(j));
            float strength=ss(.0f,.379f,z.y);
            float w=size*strength;
            prism(j,a,z,w,12742+j*103,j*.476f,true);
            for(int i:{-1,1}){
                Rand rd(31766+j*371+i*17);
                V off={w*i*.67f,0,rd.sym()*.1f};
                V top=lerp(a,z,rd.range(.34f,.79f))+off+X*(w*i*.917f);
                prism(j,a+off,top,w*.57f,8181+j*181+i*37,.261f*i,false);
            }
            if(steam>.0f){
                V top=f.at(z);
                motes(top,Y,-1,.317f,.841f*steam,1.811f+j*.07f,23);
                scald(f.at(a),f.y,f.z*.97f,.457f,t-music.sec(428.184f+.231f*std::abs(j)),.531f,.767f,213+j,19);
            }
            if(fade>.0f){
                Frame plate=f.offset(a+Y*.033f,basis(j*.391f));
                dendrite(plate,.447f*fade,strength,.27f*d.s(431.21,431.73),2);
            }
        }
        if(settle>.01f){
            V cap=f.at(finTop(b));
            look.light(lerp(foot,cap,.63f),light(-1),1.787f,settle*.41f);
            float pressure=d.w(429.253,429.461,429.579,429.897);
            wreath(cap,Y,.131f,.031f,-1,.184f,1.419f,.916f,.073f,pressure,1);
            motes(cap,f.z,-1,.331f,pressure,6.34f,39);
        }
        if(age>=0&&age<1.741f){
            V at=f.at(.016f,1.217f,-.171f);
            float k=d.w(430.91,431.14,431.277,431.69);
            for(int s:{1,-1}){
                V dir=unit(f.z*s+Y*.31f);
                shatter(at,dir,-1,age,1.127f,s==1?279:953,.931f,113);
                scald(at,dir,dir*1.87f,.941f,age,.467f,.467f,s==1?311:617,29);
                plume(at,dir,1.564f,s,.133f,.614f*k,s*.618f+1.491f,5);
            }
            gleam(at,0,.741f,.716f*k,.091f,.21f);
            look.light(at,light(1),2.171f,.731f*k);
        }
    }
};
}
