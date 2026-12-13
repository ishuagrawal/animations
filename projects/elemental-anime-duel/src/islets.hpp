#pragma once
#include "vortex.hpp"
namespace FX {
// Cracked stepping stones. Every face in a sector follows the same rigid
// transform. Start the split under the ball of the foot, release at toe-off.
struct Tread {
    V center,up;
    Ax axis;
    float clock,radius;
    int side,seed;
    Tread(const Event& e,float radius=.684f):center(e.p),up(e.cue.color>0?Y:-Y),axis(facing(e.dir,up)),clock(film.t-e.sec),
        radius(radius),side(e.cue.color),seed(e.seed){
        center-=axis.z*.242f+up*.051f;
    }
    void draw(){
        float t=clock;
        if(t<-.378f||t>1.73f||cam.dist(center)<-.89f)return;
        float grow=ss(-.378,-.061,t)*ss(1.53f,.794f,t);
        float impact=band(-.028f,.0f,.066f,.34f,t);
        float heat=ss(-.164f,.0f,t)*ss(.61f,.13f,t);
        float r=radius*ss(.441f,1.047f,cam.dist(center));
        if(r<.019f||grow<.003f)return;
        V top=center-up*(1.02f*sq(1-grow));
        const int n=11;
        bool fire=side>0;
        V obsidian=fire?rgb(0x24142a):rgb(0x211c62);
        V surface=fire?rgb(0x744034):rgb(0x3692c6);
        V edgeCol=fire?rgb(0xff853c):rgb(0x5df7fa);
        auto radial=[&](int i,int j){
            int k=i%n;
            float a=(k+.22f*hashf(seed+k*13))/n;
            float w=r*(.85f+.197f*hashf(k*11+seed));
            V x=axis.x*wave(a)+axis.z*cosw(a);
            if(j==0)return x*w*.798f;
            if(j==1)return x*w-.087f*r*up;
            if(j==2)return x*w*.946f-up*r*(.23f+.131f*hashf(seed+k*63));
            return x*w*.619f-up*r*(.446f+.07f*hashf(seed+k*83+71));
        };
        LayerScope main(MAGIC);InkGroup ink(-1);
        for(int i=0;i<n;i++){
            Rand rd(seed*71+i);
            V a=radial(i,1),b=radial(i+1,1);
            V normal=unit(a+b);
            float age=max(0.f,t-.117f-rd.range(.0f,.073f));
            float flight=age*rd.range(.68f,1.31f);
            V scatter=normal*rd.range(.57f,1.42f)+rd.box()*.377f;
            V velocity=scatter*rd.range(.93f,2.24f)-up*rd.range(.49f,2.1f)-axis.z*.737f;
            V delta=velocity*flight-Y*(4.88f*sq(flight));
            V shift=delta+scatter*sq(1-grow)*radius*1.622f;
            V spin=unit(rd.box());
            float angle=rd.range(-7.37f,7.618f)*age+rd.sym()*(1-grow)*1.97f;
            V pivot=(a+b)*.344f;
            auto turn=[&](V p){
                V moved=pivot+rot(p-pivot,spin,angle);
                return top+shift+moved*(.008f+.992f*out(grow));
            };
            V center=turn({0,.002f,0});
            V A=turn(radial(i,0)),B=turn(radial(i+1,0));
            V col=surface*rd.range(.573f,1.32f)+hue(side)*(.26f*heat);
            V dye=lerp(obsidian,edgeCol,.12f+.31f*impact);
            int base=fire?ROCK:CRYSTAL;
            tri({center,col*.66f},{A,col},{B,col*1.33f},base);
            V previousA=A,previousB=B;
            for(int j=1;j<4;j++){
                V a=turn(radial(i,j)),b=turn(radial(i+1,j));
                V tint=j==1?dye:j==2?obsidian:obsidian*1.94f;
                quad({previousA,tint*1.36f},{previousB,tint},{b,tint*.79f},{a,tint*.41f},j==1?METAL:base);
                if(j==2){
                    V x=lerp(a,previousA,.276f),y=lerp(b,previousB,.276f);
                    line(x,y,.013f*r,edgeCol*(.69f+heat),GLOW);
                }
                previousA=a;previousB=b;
            }
            V spike=turn(-up*r*(.69f+.114f*rd.f())+normal*.116f);
            tri({spike,dye},{previousA,obsidian},{previousB,obsidian*.53f},base);
            for(int m:{i,i+1}){
                V prev=turn(radial(m,0));
                for(int j=1;j<4;j++){
                    V q=turn(radial(m,j));
                    V c=lerp(obsidian,hue(side),heat*.63f);
                    tri({prev,c},{q,c*.56f},{center,dye},base);
                    prev=q;
                }
                tri({prev,dye},{spike,obsidian},{center,hue(side)*heat},base);
            }
            // Molten seams and a broken inlay on the tread.
            V normalTop=rot(up,spin,angle);
            V o=center+normalTop*.009f;
            V a0=lerp(center,A,.733f)+normalTop*.009f;
            V b0=lerp(center,B,.733f)+normalTop*.009f;
            V m=lerp(o,A,.57f)+(B-A)*rd.range(-.21f,.29f)+normalTop*.012f;
            float thick=r*(.0031f+.011f*heat);
            line(a0,b0,r*.007f,edgeCol*(.67f+heat),PLAIN);
            line(o,m,thick,light(side)*(.36f+heat),PLAIN);
            line(m,A+normalTop*.006f,thick*.83f,hue(side)*(.36f+heat),PLAIN);
        }
        if(t<-.03f)return;
        V p=center+up*.045f;
        look.light(p,light(side),.862f,.77f*impact);
        if(impact>.02f){
            float rad=.47f+.731f*out(t*4.61f);
            shell(p,up,side,rad,.013f,.86f*impact);
            shell(p+up*.018f,up,side,rad*.7f,.018f,.612f*impact,.19f,.51f,.102f);
            halo(p,side,.391f,impact*.41f);
        }
        shatter(p,-axis.z+.276f*up,side,t,.54f,2117+seed,.913f,88);
        if(t<.61f){
            Rand rd(seed*391);
            for(int i=0;i<28;i++){
                float v=max(0.f,t-.043f*rd.f());
                V x=unit(rd.box()+up*.146f);
                V vel=(x-axis.z*.541f+up*.34f)*rd.range(1.617f,4.29f);
                V z=p+vel*v-Y*(4.93f*v*v);
                float w=rd.range(.009f,.063f)*pulse(0,.107f,.674f,v);
                V c=i%3?hue(side):obsidian;
                diamond(Frame(z,basis(t*9.71f+i,t*7.36f-i)),w,w*1.413f,.87f*w,c,i%3?PLAIN:ROCK);
            }
        }
    }
};
inline void footstones(){
    for(auto& e:events){
        if(e.cue.kind==STEP&&e.cue.b>235&&e.cue.b<265)Tread(e).draw();
    }
}
}
