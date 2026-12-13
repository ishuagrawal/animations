#pragma once
#include "thermal.hpp"
#include "hinge.hpp"

namespace FX::Almanac {
constexpr int divisions=stones;
constexpr float pitch=TAU/divisions;
const V old=rgb(0x583044),edge=rgb(0xffbd62),copper=rgb(0xb5583b),slate=rgb(0x21314f);
const V wine=rgb(0x781b34),jade=rgb(0x24b5b4),leaf=rgb(0xe19043);
inline Frame stone(float b,int id){return dialStone(b,id);}
// The stepped profile, rivets and suspended index weights give the arc a
// visible thickness even edge-on. Loops on either rail turn independently.
struct Wheel {
    const Duo& d;
    float b,t;
    V center;
    Wheel(const Duo& d):d(d),b(d.b),t(d.sec),center(Y*ringRise(b)){}
    void dial(int id){
        auto f=stone(b,id);
        V to=cam.eye-f.o;float distance=len(to);
        bool near=distance<21.f,fine=distance<9.73f;
        float echo=music.sec(427.f+abs(id)*.317f);
        float hit=t-echo;
        float throb=pulse(-.07,.127,.723,hit);
        float first=d.s(425.17f+abs(id)*.164f,426.874f+abs(id)*.183f);
        float burn=.226f*first+.226f*film.hit*first+.79f*throb;
        float crack=0;
        if(id==0||id==-1){
            float here=id==0?.681f:.79f;
            crack=here*d.s(439.01,439.83)+.127f*d.h(439.53,440.46,443.3);
        }
        V state{.371f*throb,crack,.197f+.73f*throb};
        V colour=lerp(light(-1),light(1),sat(.5f+.541f*wave(.25f*id-b*.13f)));
        auto key=[&](float u,float z,float h=.0f,float shrink=0.f){
            return f.at(hor((u-.5f)*(pitch-.00121f-shrink/sunRadius-(id==-1?.0046f*d.s(484.029,484.317):0)))*(sunRadius+z)-Z*sunRadius+Y*h);
        };
        auto band=[&](float z0,float h0,float z1,float h1,V tint,int mat,float inset=0){
            grid(near?13:5,1,mat,[&](float u,float v){
                return Pt{key(u,lerp(z0,z1,v),lerp(h0,h1,v),inset),tint};
            });
        };
        grid(fine?23:12,1,CALENDAR,[&](float u,float v){
            return Pt{key(u,lerp(-2.49f,2.49f,v)),state,1,float(id),burn,f.y};
        },false,false);
        band(-2.06f,-1.01f,2.06f,-1.01f,slate,ROCK);
        for(float u:{0.f,1.f}){
            auto face=[&](float a,float h,float c,float k,V tint,int mat){
                quad({key(u,a,h),tint},{key(u,-a,h),tint},{key(u,-c,k),tint},{key(u,c,k),tint},mat);
            };
            face(2.49f,0,2.53f,-.076f,leaf,METAL);
            face(2.53f,-.076f,2.53f,-.261f,wine,LACQUER);
            face(2.53f,-.261f,2.36f,-.763f,slate,ROCK);
            face(2.36f,-.763f,2.06f,-1.01f,old,METAL);
        }
        for(int s:{-1,1}){
            auto side=[&](float z0,float y0,float z1,float y1,V c,int mat){band(z0*s,y0,z1*s,y1,c,mat);};
            side(2.49f,0,2.537f,-.068f,edge,METAL);
            side(2.537f,-.068f,2.537f,-.167f,wine,LACQUER);
            side(2.537f,-.167f,2.553f,-.211f,colour*(.331f+burn),GLOW);
            side(2.553f,-.211f,2.521f,-.276f,leaf,METAL);
            side(2.521f,-.276f,2.366f,-.717f,slate,ROCK);
            side(2.366f,-.717f,2.413f,-.793f,copper,METAL);
            side(2.413f,-.793f,2.276f,-.886f,leaf,METAL);
            side(2.276f,-.886f,2.06f,-1.01f,old,LACQUER);
            V normal=f.z*s;
            V boss=f.at(0,-.47f,2.511f*s);
            auto a=f.roll(.25f*PI);
            box(boss,{.371f,.371f,.121f},old,METAL,a);
            box(boss+normal*.129f,{.289f,.289f,.071f},leaf,METAL,a);
            box(boss+normal*.216f,{.209f,.209f,.027f},slate,LACQUER,a);
            ring(boss+normal*.246f,normal,.16f,.019f,edge,METAL,20,5);
            ell(boss+normal*.26f,{.113f,.162f,.069f},colour*(.47f+.687f*burn),GEM,f,9,5);
            if(near){
                for(int i:{-1,1})for(int k=0;k<4;k++){
                    float u=.5f+i*(.151f+.09f*k);
                    V z=key(u,s*2.453f,-.481f);
                    float width=k%2?.183f:.146f;
                    Ax a=f.yaw(pitch*(u-.5f));
                    box(z,V{width,.141f,.017f},k%2?slate:wine,LACQUER,a.roll(.784f));
                    ell(z+a.z*(s*.047f),{.057f,.057f,.063f},leaf,METAL,a,8,5);
                    V stud=key(u,s*2.384f,.0f);
                    ell(stud,{.041f,.019f,.041f},edge,METAL,a,7,4);
                    if(fine)ring(stud+a.y*.004f,a.y,.06f,.009f,old,METAL,11,4);
                }
            }
            // Brass plummets have a delayed swing after the floor strikes.
            float clock=.43f*t+.28f*id;
            float swing=.219f*wave(clock)+.36f*ss(430,426,b);
            Ax rope=f.roll(swing).pitch(s*.141f*wave(clock*.67f));
            V hook=f.at(0,-.866f,s*2.36f);
            float length=1.73f+.53f*wave(.79f*id)+.317f*s;
            V end=hook-rope.y*length;
            rod(hook,end,.036f,.03f,old,METAL,6,false);
            for(float q:{.09f,.74f,.79f,.961f}){
                V p=lerp(hook,end,q);
                rod(p+rope.y*.04f,p-rope.y*.04f,.079f,.067f,leaf,METAL,6);
            }
            V hub=end-rope.y*.21f;
            rod(end,hub,.076f,.179f,leaf,METAL,7,false);
            rod(hub,end-rope.y*.564f,.179f,.013f,jade,GEM,7);
            if(near)ring(hub,rope.z,.287f,.017f,edge,METAL,22,5);
            if(!film.noFX){
                V glow=hub+normal*.114f;
                halo(glow,-1,.341f,.371f+.293f*burn);
                if(first>.63f)gleam(boss+normal*.33f,s,.347f,burn*.54f,.073f);
            }
        }
    }
    void turbines(){
        // Freely turning rings, seen through the oculus and from below.
        for(int s:{-1,1}){
            float r=sunRadius+s*3.017f;
            V p=center-Y*(1.637f+s*.257f);
            ring(p,Y,r,.101f,leaf,METAL,227,7);
            ring(p-Y*.41f,Y,r,.051f,edge,METAL,228,5);
            ring(p-Y*.171f,Y,r,.041f,s>0?hue(1):hue(-1),GLOW,229,4);
            int n=divisions*4;
            for(int j=0;j<n;j++){
                float angle=TAU*j/n+s*.134f*t;
                Ax a=basis(angle);
                V middle=p+a.z*r-Y*.21f;
                box(middle,{.114f,j%4?.246f:.421f,.137f},j%4?old:wine,METAL,a);
                if(j%4==0){
                    box(middle-Y*.374f,{.474f,.063f,.201f},edge,METAL,a);
                    // The rods telescope as the stressed plate slips.
                    float az=atan2f(a.z.x,a.z.z);
                    float pull=d.s(484.31,486.17)*ss(.37f,.19f,fabsf(az+tileArc));
                    rod(middle,middle-a.z*(s*(2.53f-pull*2.36f))+Y*(.329f*(1-pull)),.101f,.217f,copper,METAL,5,false);
                    V pin=middle+a.z*(s*.146f);
                    box(pin,{.116f,.112f,.033f},s>0?hue(1):hue(-1),GLOW,a.roll(PI*.25f));
                }
            }
        }
    }
    void draw(){
        if(b<420)return;
        LayerScope l(LAND);InkGroup g(-1);
        for(int id=-divisions/2;id<divisions/2;id++)dial(id);
        turbines();
    }
};
}
