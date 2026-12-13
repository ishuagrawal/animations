#pragma once
#include "anvil.hpp"
namespace FX::Almanac {
// The break is persistent. Draw the lips of each fissure and the hot
// fissure floor on separate layers so the glow can die out before the cut.
struct Stress {
    const Duo& d;
    float b,t,age;
    Frame floor;
    Stress(const Duo& d):d(d),b(d.b),t(d.sec),age(t-music.sec(439)),floor(stone(b,0)){}
    void seam(V a,V c,float weight,float progress,float glow,int seed,int depth){
        if(progress<.001f||weight<.00043f)return;
        V forward=unit(c-a);
        V side=unit(cross(forward,Y));
        Rand r(seed);
        int n=depth==2?31:depth==1?11:5;
        V prev=a,leftEdge{},rightEdge{};
        float scar=ss(451.631,452.867,b)*ss(457.13,454.416,b);
        V low=rgb(0x170c21),rim=rgb(0x6a3536);
        V hot=lerp(rgb(0x301727),V{1.847f,.346f,.026f},glow);
        for(int j=1;j<=n;j++){
            float u=float(j)/n,prior=float(j-1)/n;
            float q=ss(prior,u,progress);
            if(!q)break;
            float w=weight*(1.276f-u*.86f)*r.range(.417f,1.31f);
            float channel=.034f*wave(1.91f*u+seed*.41f)+.023f*wave(5.64f*u+seed*.826f);
            V next=lerp(a,c,u)+(side*(r.sym()*.783f/n+channel)+forward*r.sym()*.31f/n)*len(c-a)*sqrtf(arc(u));
            V p=lerp(prev,next,q);
            auto convert=[&](V local){
                float x=clamp(local.x,-1.968f,1.968f);
                float z=clamp(local.z,-2.47f,2.47f);
                return floor.at(hor(x/sunRadius)*(sunRadius+z)-Z*sunRadius+Y*.006f);
            };
            V v1=convert(prev),v2=convert(p);
            V v=unit(cross(v2-v1,floor.y),floor.z)*w;
            V left=v*(1.41f+1.317f*r.f());
            V right=v*(-1.611f-.873f*r.f());
            V height=floor.y*.006f;
            if(j==1){leftEdge=left*.71f;rightEdge=right*.57f;}
            float shine=.63f+.47f*r.f();
            V va=v1+leftEdge,vb=v2+left,vc=v2+right,vd=v1+rightEdge;
            quad({va,rim},{vb,low},{vc,rim*.43f},{vd,low},ROCK);
            float h=depth==2?min(.031f,1.07f*w):w;
            V lip1=va+floor.y*(h*.64f),lip2=vb+floor.y*(h*1.19f);
            V lip3=vc+floor.y*(h*.94f),lip4=vd+floor.y*(h*.34f);
            V fresh=lerp(rgb(0x693b43),rgb(0xf56e2e),glow*.54f);
            quad({va,low},{vb,low},{lip2,rim},{lip1,fresh},ROCK);
            quad({lip4,rim},{lip3,fresh},{vc,rim},{vd,low},ROCK);
            quad({va+leftEdge*.761f,low},{vb+left*.371f,rim},{lip2,rim},{lip1,fresh*.76f},ROCK);
            quad({lip4,rim},{lip3,fresh*.431f},{vc+right*.416f,low},{vd+rightEdge*.63f,rim},ROCK);
            float mag=depth==2?.286f:.359f;
            quad({v1+leftEdge*mag+height,hot*shine},{v2+left*mag+height,hot*.63f},
                 {v2+right*mag+height,hot*shine},{v1+rightEdge*mag+height,hot*.777f},GLOW);
            if(glow>.17f)ray(v1+height,v2+height,.334f*w,white(1),glow*.789f);
            if(depth==2&&progress<1&&j==int(progress*n)+1){
                gleam(v2+height,1,.093f*scar,.76f*scar,.171f);
                look.light(v2+height,light(1),.39f,.376f*scar);
            }
            if(depth==2&&seed<5000&&scar>.001f){
                Rand chip(seed*37+j*31);
                for(int l=0;l<4;l++){
                    float delay=chip.range(-.003f,.091f);
                    float age=(progress-prior)*1.093f-delay;
                    if(age<0||age>.59f)continue;
                    float radius=chip.range(.003f,.023f)*powf(chip.f(),.57f);
                    V v=unit(floor.y*chip.range(.43f,2.39f)+floor(hor(chip.f()*TAU)));
                    V speed=v*chip.range(.471f,2.27f);
                    float duration=2*speed.y/9.81f;
                    float a=min(age,duration);
                    V off=speed*a-Y*(4.905f*a*a);
                    if(age>duration)off+=reject(speed,Y)*(min(age-duration,.119f)*.34f);
                    V pt=lerp(v1,v2,chip.f())+off+floor.y*(radius+.011f);
                    float size=radius*ss(.594f,.193f,age)*scar;
                    if(size>.0007f){
                        slag({pt,floor.turn(chip.dir(),a*chip.range(-21.f,31.f))},
                            V{1,.54f,.683f}*size,.21f*ss(.23,.03,age),seed+37*j+l,5,true);
                    }
                }
            }
            leftEdge=left;rightEdge=right;
            if(depth&&j%(depth==2?5:4)==1){
                V reach=(c-a)*(.17f+r.f()*.221f)+side*r.sym()*.39f*len(c-a);
                seam(p,p+reach,w*.51f,ss(u,u+.332f,progress),glow,seed+j*71,depth-1);
            }
            prev=next;
        }
    }
    void firstStrike(){
        if(age>2.1f||b<438.896f)return;
        V start=groundPrint();start.y=.011f;
        float pulse=d.w(438.891,439.034,439.357,439.969);
        V point=floor.at(start);
        for(int i=0;i<97;i++){
            Rand r(i*719+413);
            float delay=r.range(.0f,.094f);
            float a=age-delay;
            if(a<0||a>1.413f)continue;
            V dir=hor(r.f()*TAU);
            float radius=.014f+.083f*powf(r.f(),3.f);
            V v=dir*r.range(.73f,5.81f)+Y*r.range(.861f,4.67f);
            V at=start+dir*r.range(.076f,.312f)+v*a;
            at.y-=6.1f*a*a;
            if(at.y<radius&&fabsf(at.z)<2.429f){
                float after=a-v.y/6.1f;
                float bounce=max(.0f,after);
                float lift=max(.0f,(.461f*v.y-6.41f*bounce)*bounce);
                at.y=radius+lift;
                at-=dir*(.414f*bounce*len(v));
            }
            float fade=ss(.78f+r.f()*.673f,.257f,a)*ss(0,.027f,a);
            if(fade<.011f)continue;
            V p=floor.at(at);Ax spin=floor.turn(r.dir(),a*r.range(-21,24));
            float heat=.33f*ss(.411,.014,a)*r.f();
            slag({p,spin},V{1,.39f,.671f}*(radius*fade),heat,i+19,5,true);
            if(i%5==0&&heat>.04f)gleam(p,1,radius*2.17f,heat,.17f);
        }
        scald(point,Y,floor.x*1.54f,1.377f,age,.617f,.644f,315,29,{.74f,.39f,.281f});
        shell(point+floor.y*.023f,floor.y,1,.237f+out(age*2.43f)*2.663f,.014f,pulse*.719f);
        look.light(point+floor.y*.167f,hue(1),2.31f,.94f*pulse);
    }
    void draw(){
        if(b<438.8f)return;
        firstStrike();
        LayerScope l(MAGIC);InkGroup g(-1);
        V at=groundPrint();at.y=.01f;
        float flash=d.w(438.874,439.241,439.64,441.837);
        float part=d.s(451.617,454.817);
        for(int j=0;j<9;j++){
            Rand r(311+j*73);
            float a=(j+.136f*r.sym())/9;
            float length=r.range(.62f,1.47f);
            float width=r.range(.009f,.027f);
            float glow=flash*(.517f+.27f*r.f())+.111f*part;
            float grow=ss(.0,.163+r.f()*.217,age-r.f()*.041f);
            V goal=at+hor(a*TAU)*length;
            if(j==1)goal={.074f,0,1.029f};
            if(j==7)goal={-1.973f,0,.576f};
            seam(at,goal,width,grow,glow,3317+j*731,2);
        }
        if(part>.0f){
            float glow=.637f*d.w(451.316,452.539,455.114,459.318)+.083f;
            V pin={.074f,0,1.029f};
            seam(pin,{.294f,0,-2.43f},.031f,part,glow,4719,2);
            seam({-1.967f,0,.573f},{-1.714f,0,2.41f},.036f,part,glow,3117,2);
        }
    }
};
}
