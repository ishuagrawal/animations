#pragma once
#include "continuity.hpp"
namespace Score {
struct Director {
    const Duo& d;
    const Rig &l,&r;
    float b,t;
    int shot=0;
    float start=-.5f,end=507.f;
    float x=0,q=0;
    float yawOffset=0;
    Director(const Duo& d,float count):d(d),l(d.l),r(d.r),b(count),t(music.sec(count)),yawOffset(d.turn){}
    bool cut(float to){
        if(to<=b){start=to;shot++;return false;}
        end=to;x=ramp(start,to,b);q=ease(x);return true;
    }
    float k(float a,float b)const{return lerp(a,b,x);}
    float e(float a,float b)const{return lerp(a,b,q);}
    float rush(float a,float b)const{return lerp(a,b,out(x));}
    void lens(V at,V eye,float height,float roll=0,float dof=3.7f,float dx=0,float dy=0){
        cam.eye=eye;cam.aim=at;
        cam.fov=clamp(2*atan2f(height*.5f,len(eye-at))/DEG,4.f,117.f);
        cam.roll=roll*DEG;cam.dof=dof;cam.offsetX=dx;cam.offsetY=dy;
        if(d.realm==COURT&&cam.eye.y<.075f)cam.eye.y=.075f;
    }
    void orbit(V at,float yaw,float elevation,float dist,float height,float roll=0,float dof=3.4f,float dx=0,float dy=0){
        lens(at,at+polar(DEG*(yaw+yawOffset),DEG*elevation)*dist,height,roll,dof,dx,dy);
    }
    void close(bool ice,float angle,float elevation,float height,float roll=0,float dx=0,float dy=0,float eye=0,float distance=.66f){
        const Rig& a=ice?r:l;
        V at=a.head.at(.054f*eye,-.012f,.092f+.017f*fabsf(eye));
        V axis=a.head(polar(DEG*angle,DEG*elevation));
        lens(at,at+axis*distance,height,roll,clamp(height*29,.46f,8.f),dx,dy);
        cam.focus=distance-.009f;
    }
    void duo(float angle,float el,float dist,float h,float roll=0,float bias=0,float y=.0f,float dof=2.4f){
        V target=lerp(l.core(),r.core(),.5f+bias)+Y*y;
        orbit(target,angle,el,dist,h,roll,dof);
    }
    void aboard(const Ax& ax,V at,float yaw,float el,float dist,float height,float roll=0,float dof=2.44f,float dx=0,float dy=0){
        V dir=ax(polar(yaw*DEG,el*DEG));
        cam.worldUp=ax.y;
        lens(at,at+dir*dist,height,roll,dof,dx,dy);
    }
    void scene(){
        if(cut(2)){
            float a=out(x);
            V target={0,2.18f+.79f*(1-a),-.16f};
            orbit(target,-1.6f+a*1.6f,-8.3f,lerp(11.46f,9.22f,a),lerp(10.87f,8.17f,a),-1.+a,1.25f);
        }else if(cut(4)){
            close(false,k(-33,-20),e(6,2),rush(.18f,.094f),k(-14,-9),-.093f,0,-1,.41f);
        }else if(cut(6.5)){
            close(true,k(33,19),e(4,1),rush(.35f,.218f),k(12,6),.21f,-.051f);
        }else if(cut(8.5)){
            orbit(lerp(l.eyes(),l.core(),.36f)+V{.137f,0,0},k(32,21),e(0,-8),1.63f,rush(1.54f,1.037f),-8,6,-.15f);
        }else if(cut(11.5)){
            V at=lerp(l.hand(),l.eyes(),k(.184f,.347f))+Y*.119f;
            orbit(at,k(24,9),k(2,-5),k(1.19f,1.29f),e(.701f,.761f),k(-12,-6),2.3f,.05f);
        }else if(cut(14.5)){
            float lead=d.s(11.596f,12.911f);
            V at=lerp(r.hand(),r.eyes(),lerp(.051f,.366f,lead))+Y*(.129f-1.412f*(1-lead));
            orbit(at,k(-33,-17),lerp(8.f,.7f,lead),lerp(.934f,1.254f,lead),lerp(.734f,.801f,lead),k(-11,7),2.2f,-.079f);
        }else if(cut(16.34f)){
            close(true,e(33,43),5,k(.34f,.275f),-6,.17f,0,0,.525f);
        }else if(cut(17.664f)){
            auto& jet=flightFrom(16.41f);
            V p=jet.at(sat(jet.frac(d.b)));
            V at=lerp(lerp(l.core(),l.hand(),.57f),p,.151f+.831f*x);
            orbit(at,k(33,-33),k(-5,16),k(2.737f,4.661f),k(2.318f,3.681f),k(13,-14),2.4f,-.14f);
        }else if(cut(18.913f)){
            V at=lerp(r.eyes(),r.hand(),.57f)-Y*.073f;
            orbit(at,k(-27,-51),k(9,-11),k(1.94f,1.64f),k(1.629f,1.173f),k(-12,16),3.4f,.094f);
        }else if(cut(20.146f)){
            // Start with the distance between the two of them. Close in along
            // the curve of Tide's first return, stopping short at the guard.
            auto& f=flightFrom(18.71f);
            float u=sat(f.frac(d.b));
            float q=ss(18.987,19.893,b);
            V at=lerp(lerp(l.core(),r.core(),.455f),lerp(l.hand(),l.core(),.376f),q);
            at=lerp(at,f.at(u),.297f*arc(q));
            orbit(at,k(-27,19),k(-4,19),lerp(11.2f,3.714f,q),lerp(8.493f,2.613f,q),k(9,-13),1.4f+1.433f*q,k(0,-.136f));
        }else if(cut(21.46)){
            V at=lerp(r.core(),l.core(),.012f);
            orbit(at,k(-29,-7),e(17,-7.6f),k(2.6f,2.091f),k(2.12f,1.578f),k(12,-6),4.7f,.21f,-.175f);
        }else if(cut(22.83)){
            orbit(l.core()-Y*.171f,k(33,-4),k(24,3),k(3.14f,2.89f),k(2.31f,2.19f),k(-11,9),3.71f,-.18f);
            look.lines=.52;
        }else if(cut(24)){
            // Ride behind the last drop until Sun is close enough to see
            // him turn the open hand inward.
            const auto& f=flightFrom(22.27f);
            float u=sat(f.frac(d.b));
            V p=f.at(u),forward=f.tangent(u);
            V eye=p-forward*k(1.243f,1.693f)+V{0,k(.171f,.327f),k(.343f,.979f)};
            V at=lerp(p+forward*.143f,lerp(l.eyes(),l.hand(),.59f),k(.064f,.893f));
            lens(at,eye,k(1.012f,1.31f),k(-13,9),2.014f,k(.14f,-.09f));
            look.lines=.238f;
        }else if(cut(26)){
            orbit(lerp(l.eyes(),l.core(),.37f),k(27,48),-13.5,1.78f,k(1.49f,.92f),k(-7,-15),4.1f,-.15f);
        }else if(cut(27.25)){
            close(false,-37,9,k(.29f,.24f),-12,-.16f);
        }else if(cut(28.11)){
            close(true,29,7,k(.264f,.21f),11,.15f);
        }else if(cut(30.5)){
            float move=ramp(28.386f,30.493f,b);
            V at=V{0,lerp(1.164f,.946f,move),.11f};
            orbit(at,k(13,-3),lerp(-.711f,14.f,ease(move)),lerp(6.641f,10.34f,out(move)),
                  lerp(6.887f,10.25f,out(move)),k(-8,3),1.34f);
        }else if(cut(32.5)){
            V at=(l.legs[0].tip.at(0,-.026,.061)+l.legs[1].tip.at(0,-.04,.048))*.5f;
            orbit(at,-19,k(7,10),1.24f,k(.99f,.846f),k(5,7),4.7f,-.028f,-.29f);
        }else if(cut(34.5)){
            orbit(l.core()-Y*.102f,k(-11,12),2.7f,2.23f,k(1.58f,1.87f),-9,4.2f,-.24f);look.lines=.45;
        }else if(cut(36.5)){
            orbit(r.core()-Y*.034f,k(-29,-10),k(5,-6),1.94f,k(1.47f,1.64f),8,4.2f,.24f);look.lines=.44;
        }else if(cut(38.5)){
            V pos=l.core()+V{.14f,.152f,.073f};
            orbit(pos,k(53,71),k(7,-5),1.17f,k(.797f,.621f),k(-6,-16),6.3f,-.16f);
        }else if(cut(41)){
            float w=len(d.a.origin-d.beta.origin);
            duo(k(-36,-11),k(22,6),k(7.16f,4.84f),w*.561f+1.19f,k(-16,5),0,.018f,1.33f);
        }else if(cut(42.55)){
            close(true,k(38,19),6,k(.344f,.262f),14,.196f);
        }else if(cut(44)){
            close(false,k(-32,-20),8,k(.33f,.23f),-17,-.19f);
        }else if(cut(46.55)){
            float j=ss(44.87,45.48,b);
            duo(k(13,-11),k(8,-7),4.17f,k(2.26f,2.f)+.39f*j,k(-7,5),.024f,-.12f,3.8f);
        }else if(cut(47.43)){
            V at=lerp(l.hand(),l.arms[l.pl.lead].b,.17f)+Y*.024f;
            orbit(at,k(19,-7),k(24,3),k(1.143f,1.42f),k(.731f,.934f),k(9,-17),5.3f,-.043f,.026f);
        }else if(cut(49.5)){
            duo(k(-36,-17),k(9,-6),k(2.821f,2.394f),k(1.69f,1.181f),k(-11,6),.068f,.043f,4.1f);
        }else if(cut(51)){
            V target=lerp(r.eyes(),l.hand(),.11f);
            orbit(target,k(-26,-51),k(17,7),1.55f,k(.894f,1.06f),k(16,-6),4,.16f);
        }else if(cut(53.5)){
            duo(k(14,-15),-17.1f,k(3.29f,2.62f),k(2.22f,1.81f),k(4,-9),-.057f,-.162f,3.7f);
        }else if(cut(56.25)){
            duo(k(23,57),k(17,6),k(2.58f,2.33f),k(1.72f,1.23f),k(7,18),0,-.016f,2.7f);
        }else if(cut(58.05)){
            duo(k(19,3),k(11,-6),k(2.16f,1.85f),k(1.21f,1.14f),k(6,-6),.05f,.012f,4.1f);
        }else if(cut(60.66)){
            duo(k(-34,28),k(24,-8),3.23f,k(2.41f,2.14f),k(-15,16),.037f,-.085f,2.7f);
        }else if(cut(61.89)){
            orbit(lerp(r.core(),r.eyes(),.62f),k(-7,-29),k(5,-6),1.44f,k(.976f,1.042f),k(14,-11),5,.14f);
        }else if(cut(64.5)){
            float j=ss(62.49,64.5,b);duo(k(4,-6),k(-6,-3),k(3.,4.2),1.97f+1.17f*j,k(-7,2),0,-.18f,2.93f);
#include "answer.inc"
#include "vault.inc"
#include "tides.inc"
#include "shoal.inc"
#include "clockwork.inc"
#include "gyre.inc"
#include "skyward.inc"
#include "mirror.inc"
#include "fugue.inc"
#include "rebound.inc"
#include "skin.inc"
#include "prism.inc"
#include "oath.inc"
#include "circuit.inc"
#include "pivot.inc"
#include "release.inc"
#include "dawn.inc"
#include "axle.inc"
#include "molt.inc"
#include "cloudhunt.inc"
#include "updraft.inc"
#include "descent.inc"
#include "keystone.inc"
#include "trill.inc"
#include "pianissimo.inc"
#include "crescendo.inc"
#include "aphelion.inc"
#include "terminus.inc"
#include "fault.inc"
#include "lifeline.inc"
#include "together.inc"
        }else{
            cut(507.25);duo(0,-5,4,2.6,0,0,-.19f);
        }
        film.id=shot;
    }
};
inline void camera(const Duo& d){
    Director dp(d,film.b);
    dp.scene();
    if(film.scout)cam.eye=cam.aim+rot(cam.eye-cam.aim,cam.worldUp,film.scout);
    cam.solve(cam.aspect);
}
}
