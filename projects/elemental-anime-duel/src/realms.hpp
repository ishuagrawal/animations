#pragma once
#include "garden.hpp"
namespace Valley {
struct Realms : Build {
#include "grotto.inc"
#include "shrine.inc"
#include "firmament.inc"
    void cloudSea(){
        // Islands float around a central shaft of clear air.
        island({-14,-3,-19},5.2f,8.1f,1,1);
        island({16,2,-28},6.8f,14,2,1);
        island({30,-12,-5},8,14,1,1);
        island({-27,5,9},6,12,2,1);
        island({-18,-11,21},7,15,1,0);
        island({6,-4,32},9,12,2,1);
        island({38,14,25},8,17,1);
        island({-42,8,-28},11.8f,17.1f,2);
        island({5,-20,-49},17.3f,21,3,1);
        for(int j=0;j<18;j++){
            V c=hor(j*2.42f)*rand.range(39.f,69.f)+Y*rand.range(-19.f,9.1f);
            if(c.z<0&&fabsf(c.x)<13)continue;
            float w=rand.range(2.7f,9.1f),h=w*rand.range(1.23f,2.61f);
            island(c,w,h,j%2);
        }
        tether({-14,-3,-19},{-27,5,9},0);
        tether({16,2,-28},{30,-12,-5},1);
        tether({-18,-11,21},{6,-4,32},2);
        tether({-27,5,9},{-18,-11,21},3);
        // Broken arches frame long approaches in the air.
        gate(Frame({-9,-6.7f,5},basis(.81f,-.41f,.28f)),.92f,true);
        gate(Frame({12,-9,8},basis(-.66f,.36f,-.54f)),1.4f,false);
        gate(Frame({-6.3f,-1.9f,-17.3f},basis(-.27f,-.23f,.11f)),.74f,true);
        for(int j=0;j<29;j++){
            V q=hor(TAU*j/29)*rand.range(11.f,37.f)+Y*rand.range(-26.f,7.f);
            float r=rand.range(.25f,1.39f);
            tooth(q,{r,r*rand.range(.64f,1.89f),r*.79f},rock,j*123,.862f,j%3!=1);
        }
    }
    void coral(V o,V d,float w,V col,int depth,int seed){
        V v=unit(d);
        V m=o+d*.39f+rand.box()*w*.82f;
        rod(o,m,w,.71f*w,col*.82f,ROCK,6,false);
        rod(m,o+d,w*.71f,.48f*w,col,LACQUER,6,false);
        if(depth>0){
            int n=depth==1?3:2;
            for(int i=0;i<n;i++){
                float phase=seed*.093f+TAU*i/n;
                V k=unit(v*.65f+hor(phase)*.76f+Y*.21f);
                float r=rand.range(.53f,.92f);
                coral(o+d,k*len(d)*r,w*.66f,col*1.062f,depth-1,seed*17+i*3);
            }
        }else ball(o+d,w*.81f,lerp(col,V{.31f,1.24f,1.31f},.51f),GLOW,6);
    }
#include "drowned.inc"
    void reef(){
        gate(Frame({-3,-6.85f,-13},basis(.19f,.13f,.11f)),1.83f,true);
        gate(Frame({8,-6,-7.2f},basis(-.78f,-.06f,.37f)),.83f,false);
        gate(Frame({-12.1f,-6.8f,6},basis(.78f,.04f,-.31f)),1.03f,false);
        for(int k=0;k<3;k++)gate(Frame({-3,-6.84f,-17.f-k*4.72f},basis(.06f,.014f,.06f)),1.69f-.139f*k,false);
        pagoda(Frame({-17,-6,8},basis(.42f,.15f,.23f)),1.44f,3,true);
        pagoda(Frame({16,-7,9},basis(.94f)),2.17f,4,true);
        box({0,-7.5f,0},{510,1,510},rock,ROCK);
        for(int j=0;j<77;j++){
            float a=j*TAU/77;float r=rand.range(8.f,24.f);
            V q=hor(a)*r-Y*6.71f;
            if(q.z<-4.f&&fabsf(q.x+3.0f)<6.2f)q.x=q.x<-3?-10.f-r*.11f:4.f+r*.11f;
            float high=rand.range(1.02f,3.84f);
            basalt(q,{2.31f,high,2.81f},rock,false,7,j*162);
            V c=q+Y*high;
            V color=rand.pick(2)?rgb(0xfb2866):rgb(0x5474bf);
            if(j%3)coral(c,Y*rand.range(.43f,1.36f),.117f,color,4,73*j);
            for(int k=0;k<9;k++){
                V o=c+hor(k*7.47f)*rand.range(.33f,1.64f);
                float h=rand.range(.48f,2.4f),w=rand.range(.045f,.30f);
                V d=unit(Y+hor(TAU*rand.f())*.43f);
                diamond(Frame(o+d*.3f*h,upright(d)),w,h,w*.78f,rgb(0x0a8287),CRYSTAL);
            }
        }
        for(int j=0;j<39;j++){
            V o=hor(j*2.411f)*rand.range(15.f,35.f)-Y*7.1f;
            float h=rand.range(8.f,23.f);
            if((abs(o.x+3)<6.f&&o.z<0)||len(o-V{-3,-7,-38})<12)continue;
            V d=unit(Y+hor(j*2.77f)*rand.range(-.27f,.27f));
            rod(o,o+d*h,.74f,.52f,slate,ROCK,12);
            for(int i=0;i<6;i++){
                V m=o+d*h*(.031f+.19f*i);
                rod(m,m+d*.26f,.76f,.72f,post,WOOD,12);
                rod(m,m+d*.061f,.78f,.76f,gold,METAL,12);
            }
        }
        drowned();
    }
};
}
