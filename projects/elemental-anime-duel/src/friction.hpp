#pragma once
#include "astrolabe.hpp"
namespace FX::Almanac {
inline void channel(V a,V b,V bend,float width,float hue,float life,int side,float t){
    if(life<.007f||len(b-a)<.033f)return;
    Ax ax=facing(b-a,X);
    for(int j=0;j<5;j++){
        float s=hue+j/5.f;
        auto path=[&](float u){
            float twist=s+u*.86f-.91f*t*side;
            float open=width*(.73f+.38f*wave(t*.57f+u*1.81f+s));
            return lerp(a,b,u)+(bend+crossSect(ax,twist)*open)*sqrtf(arc(u));
        };
        if(j<3)ribbon(path,[&](float v){return width*(.164f+.137f*wave(hue+.16f*j+v))*(.47f+.717f*arc(v));},side,s,2,life,41);
        quill(path,width*(j<3?.047f:.021f)*life,side,.991f,39);
    }
    motes(b,unit(a-b)*2.73f,side,width*2.14f,life,hue*2,47);
}
inline void fall(const Performance& action){
    const Duo& d=action.d;
    float b=d.b,t=d.sec;
    if(b<419.38f||b>430.187f)return;
    if(b<422.479f){
        float pull=d.w(419.356,419.953,420.33,420.83);
        V at=d.l.hand();
        if(pull>.001f){
            V fore=d.l.arms[0].lower.y;
            wreath(at-fore*.074f,fore,.117f,.039f,1,1.273f,1.173f,1.13f,.71f,.71f*pull);
            scald(at,fore,-fore*.413f,.274f,t-music.sec(419.63),.421f,.493f,517,19);
        }
        float cut=d.w(420.356,420.911,421.171,421.793);
        if(cut>.002f){
            array<V,7> points;
            points[0]=d.r.foot(0);
            V main=upPhase(b).o;
            for(int i=0;i<6;i++){
                auto& prev=action.previous[i];
                points[i+1]=prev.r.foot(0)+(main-upPhase(prev.b).o)*.87f;
            }
            auto axis=d.r.legs[0].tip.x;
            for(int j=0;j<4;j++){
                auto trail=[&](float u){return through(points,u)+axis*((j-1.3f)*.069f*sqrtf(u));};
                if(j==0)ribbon(trail,[&](float u){return pwr(arc(u),.69f)*.147f;},-1,6.947f,4,cut,44);
                quill(trail,(j%2?.0147f:.007f)*cut,-1,.913f);
            }
            motes(points[1],unit(points[4]-points[0]),-1,1.17f,.87f*cut,41.13f,66);
        }
    }
    if(b>421.7f&&b<425.371f){
        V node=spot(423,CRACK);
        float split=d.w(422.241,422.943,423.451,424.417);
        V head=d.point(MEET);
        float build=d.w(421.969,422.841,423,423.29);
        for(int i:{0,1}){
            V palm=d.r.hand(i);
            V start=d.r.arms[i].a;
            float send=d.s(422.041+i*.121f,422.946);
            V p=lerp(start,palm,send);
            if(build>.01f){
                discharge(start,p,.0087f,.093f,i*179+61,t,3,.691f*build,-1);
                look.light(p,light(-1),.822f,.659f*build);
                gleam(p,-1,.276f,build*.77f,.284f);
            }
        }
        if(b>422.86f){
            float impact=d.h(422.89,423.046,423.517);
            float lift=d.s(423.047,423.547);
            V joint=lerp(head,node,lift*.673f);
            V dir=d.r.base.z;
            V fore=unit(joint-d.r.core());
            scald(joint,dir,-fore*2.17f,.794f,t-music.sec(423),.431f,.66f,42,47);
            gleam(joint,0,.644f,.767f*impact,.59f,.183f);
            halo(joint,-1,.592f,.67f*impact);
            wreath(joint,dir,.181f+.536f*lift,.047f,-1,.149f,1.329f,.873f,.31f,split*.57f);
            if(b>423.114f){
                auto f=calendar(b);
                V dest=f.at(.0f,.079f,0);
                float span=d.s(423.164,424.159);
                float k=d.w(423.107,423.79,424.177,424.793);
                V stream=lerp(joint,dest,span);
                V base=lerp(joint,stream,d.s(424.116,424.867));
                V a=unit(stream-base,-Y);
                for(int s:{1,-1}){
                    V bend=f.z*(s*.974f);
                    channel(base,stream,bend,.19f+.31f*span,7.43f+s,k*.83f,s,t);
                    if(s<0)discharge(base,stream,.026f,1.117f,37,t,6,.91f*k);
                }
                gleam(stream,0,1.693f,k,.041f,.414f);
                float land=d.w(424.08,424.222,424.553,425.091);
                V core=f.o+Y*.186f;
                shell(core,f.y,0,.317f+3.69f*d.s(424.119,425.447),.067f,land);
                motes(core,-a*1.43f,0,3.16f,land,3.577f,131);
                look.light(core,light(0),5.31f,.977f*land);
            }
        }
        if(b>=423.71f){
            float lift=d.w(423.694,424.306,424.69,425.32);
            float age=t-music.sec(423.28);
            for(int j=0;j<31;j++){
                Rand rd(j*131);
                float phi=TAU*(j+.294f*wave(j*.286f))/31.f;
                V r=hor(phi);
                V at=r*(18.f+rd.sym()*1.971f)+Y*(ringRise(b)-1.277f);
                V up=unit(Y*1.073f+r*rd.sym());
                scald(at,up,up*1.367f,rd.range(2.16f,5.163f),age-.16f*rd.f(),.823f,.836f*lift,j*91,18,
                        {.31f,.451f,.746f});
            }
        }
    }
    if(b>424.18f&&b<427.636f){
        float impulse=d.w(424.917,425.173,425.89,426.941);
        Frame f=calendar(b);
        V core=f.at(.0f,.137f,.0f);
        V palm=d.l.hand();
        float run=d.s(424.944,425.51);
        V at=lerp(palm,core,run);
        V source=lerp(palm,at,d.s(425.69,426.893));
        channel(source,at,f.z*1.61f,.421f,.173f,impulse,1,t);
        float grow=d.s(425.446,426.543);
        if(b>=425.412f){
            for(int i:{-1,1}){
                V x=f.x*i;
                V tip=core+x*(1.37f*grow);
                auto path=[&](float u){return core+f.x*i*(u*grow*2.37f)+f.y*(.167f*arc(u));};
                quill(path,.027f*impulse,i,1,29);
                plume(tip,unit(x*.413f+f.y),1.641f,i,.371f,.87f*impulse,13.679f+i*.23f,6);
            }
            float bloom=d.w(425.463,425.676,426.194,426.81);
            look.light(core,light(1),4.391f,.731f*bloom);
            shell(core,Y,1,.239f+grow*3.641f,.037f,bloom);
            halo(core,1,1.873f,.39f*bloom);
        }
    }
    if(b>=426.871f){
        float age=t-music.sec(427);
        auto f=calendar(b);
        for(int s:{1,-1}){
            V foot=f.at(.831f*s,.076f,-.097f*s);
            V out=s*f.x;
            float k=d.w(426.87,427.129,427.52,428.129);
            V eject=unit(.61f*out+Y);
            shatter(foot,eject,s,age,.971f,s==1?736:1473,.914f,131);
            scald(foot,eject,out*2.41f,1.19f,age,.881f,.89f,s==1?14:31,23,s==1?V{.89,.49,.291}:V{.614,.91,1.17});
            shell(foot,Y,s,.095f+2.11f*d.s(426.977,428.273),.023f,.737f*k);
            gleam(foot,s,.591f,.77f*k,.13f,.261f);
            look.light(foot,light(s),1.73f,.77f*k);
        }
    }
}
}
