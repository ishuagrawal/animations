#pragma once
#include "scene.hpp"

namespace Celestial {
struct Feather {
    V a,b,c,d;            // Bezier spine
    V up;                 // direction of the crown of the vane
    float width;
    float bias=0,curl=0;
    V at(float v)const{return bez(a,b,c,d,v);}
    V dir(float v)const{return unit(bez(b-a,c-b,d-c,v),Z);}
    V tangent(float v)const{
        V t=dir(v);
        return rot(unit(cross(t,up),X),t,curl*v);
    }
    V normal(float v)const{return unit(cross(tangent(v),dir(v)),up);}
};
struct Wing {
    V root,elbow,wrist,thumb,end;
    float s,phase,bend;
    V point(float u)const{
        if(u<.32f)return herm(root,elbow,(elbow-root)*.916f,(wrist-root)*.416f,u/.32f);
        if(u<.69f)return herm(elbow,wrist,(wrist-root)*.499f,(thumb-elbow)*.477f,ramp(.32f,.69f,u));
        return bez(wrist,thumb,end,ramp(.69f,1,u));
    }
    V tangent(float u)const{return unit(point(u+.006f)-point(u-.006f),X*s);}
    V normal(float u)const{return unit(cross(Z,tangent(u)))*s;}
    V web(float u,float v)const{
        float length=.491f+1.91f*pwr(arc(u*.94f+.051f),.66f);
        float sweep=(.087f+u*.164f);
        float angle=wave(phase-.18f*u-.086f);
        V rear=unit({s*sweep,.11f*angle-.126f,-1});
        float h=.216f*arc(v)*ss(1.07f,.341f,u);
        return point(u)+rear*length*v+normal(u)*h;
    }
    // The primaries fan from the wrist. The secondaries are packed more
    // closely on the forearm and follow its changing normal.
    Feather spread(float u)const{
        float aft=ss(.36f,1.f,u);
        float sweep=ss(.421f,.907f,u);
        float fl=wave(phase-.237f*u-.17f);
        float extra=ss(.817f,1.f,u);
        float start=.017f+.952f*u;
        V p=point(start),y=normal(start);
        V q=unit(lerp(V{.11f*s,-.164f,-1},V{s,-.163f,.079f},sweep)+fl*Y*(.42f+.389f*sweep));
        V dir=unit(lerp(q,unit({s,.416f*fl,-.436f}),.442f*aft));
        float L=1.671f+1.31f*pwr(arc(u),.47f)+1.411f*ss(.421f,.811f,u)-extra*.58f;
        float radius=.273f+.117f*ss(.04f,.43f,u)+.061f*sweep-.11f*extra;
        V a=p+V{.0f,-.169f,-.021f};
        V t1=p+dir*(L*.31f)-.036f*y;
        V t2=p+q*(L*.711f)+.159f*fl*y;
        V tip=p+q*L+Y*(.18f+.176f*fl+.19f*extra);
        tip.z+=.144f*wave(phase-u)*sweep;
        tip+=y*(.31f-.36f*bend)*aft;
        return {a,t1,t2,tip,y,radius,.31f*s,s*(.037f-.134f*fl+.219f*extra)};
    }
    Feather covert(float u,float v,bool bottom=false)const{
        float k=bottom?-1.f:1.f;
        V y=normal(u)*k;
        float root=.016f+.334f*v;
        float end=.117f+.78f*v+.086f*arc(u);
        V p=web(u,root)+y*(.23f-.21f*root);
        auto fan=spread(u);
        V tip=lerp(web(u,min(1.f,end+.34f)),fan.at(.817f-.237f*v),.23f+.719f*v)+y*.096f;
        tip+=tangent(u)*(.16f+.239f*u)*(1-v*.81f);
        float q=.079f*wave(phase-u*.33f-v*.17f);
        V a=lerp(p,tip,.31f)+y*(.177f+.096f*v+q);
        V b=lerp(p,tip,.73f)+y*(.197f+.067f*v+q);
        return {p,a,b,tip,y,.272f-.063f*(1-v),.131f*s,.071f*s};
    }
};
struct Phoenix {
    Frame root;
    float scale=1;        // thirteen metres of plumage at scale one
    float phase=0;        // wing cycle in turns, one crest per stroke
    float t=0,fold=0,flap=.93f,flare=.234f,roar=.0f;
    float neck=.0f,lean=0,lift=0,sweep=0,twist=0,tail=1;
    float blink=0;
    float frost=0,broken=0,tension=0;
    V world(V point)const{return root.at(point*scale);}
    Frame place(Frame frame)const{return Frame(world(frame.o),root*frame);}
    Wing wing(int side)const{
        float s=side;
        float q=phase-.016f*s*lean;
        float flutter=wave(q);
        float k=ss(.0f,1.f,fold);
        // The shoulder drives the stroke. An elbow flexes as the wing comes
        // back up. The carpus and individual shafts trail the shoulder.
        float rootRise=.167f+flap*.883f*flutter+.58f*lift+s*lean*.238f;
        float spread=.051f+flap*.872f*wave(q-.096f)-.37f*k+.389f*lift;
        float turn=flap*.699f*wave(q-.143f)+.193f+.271f*lift;
        float flex=.44f*flap*ss(-.4f,.81f,cosw(q));
        V p={.561f*s,.161f,.461f};
        auto arm=[&](float angle,float length,float sweep){
            return V{s*cosf(angle)*cosf(sweep),sinf(angle),cosf(angle)*sinf(sweep)}*length;
        };
        V e=p+arm(rootRise,1.754f,-.184f-k*.644f-.46f*flex);
        V w=e+arm(spread,1.889f,.357f+.536f*flex-.95f*k);
        V m=w+arm(turn,1.167f,-.04f-.89f*k-sweep*.31f);
        V n=m+arm(turn+.466f*wave(q-.218f),.926f,-.326f-.67f*k);
        return {p,e,w,m,n,s,q,k};
    }
    Frame crown()const{
        float a=neck*.371f+.063f*wave(phase+.07f);
        float pitch=.116f-.177f*roar-.317f*neck-.08f*lift+.032f*wave(phase+.14f);
        float yaw=twist*.641f+.081f*wave(t*.371f);
        float roll=lean*.119f+.022f*wave(t*.613f);
        return Frame({.61f*sinf(yaw),.43f+a,1.976f-.191f*neck},basis(yaw,pitch,roll));
    }
    V beak()const{return world(crown().at(0,-.181f,1.026f));}
    V eye(int side)const{return world(crown().at(side*.323f,.106f,.294f));}
    // A curved band of short, stiff coverts carries the rider's weight.
    // This function is shared by the ankle constraints and the feather mesh.
    float mantle(float x,float z)const{
        float a=x/scale,b=z/scale+.709f;
        return (.896f+.293f*b-.244f*a*a-.099f*b*b)*scale;
    }
    V shoulder()const{return world({0,.641f,.117f});}
    V perch()const{return world({0,.631f,-.278f});}
    V vane(int side,float u,float v)const{return world(wing(side).spread(u).at(v));}
    V helm(int side,float u)const{return world(wing(side).point(u));}
    V plume(float fan,float v)const{
        float radius=fabsf(fan);
        float L=(9.017f-2.969f*radius+.537f*wave(1.7f*fan+.317f))*tail;
        float a=t*.486f+.19f*fan-v*.714f;
        float line=wave(a);
        float strength=.076f+.98f*v;
        float lateral=fan*(.436f+3.971f*v)*(.72f+.48f*flare);
        float x=lateral+line*(.463f+.43f*radius)*v+sweep*sq(v)*2.61f;
        float y=.094f*radius-(.18f+.697f*radius)*v+(.68f*wave(a*1.21f-.423f)+.41f*wave(a*2.11f))*strength;
        y+=.61f*v*wave(phase-v*.38f)+(.177f+.636f*lift)*v+.694f*ss(.571f,1,v);
        float tug=tension*ss(.72f,1,fan)*ss(.427f,.957f,v);
        return {x-.081f*tug,y-.591f*tug,-.893f-L*v-.314f*tug};
    }
    V wake(float spread,float u)const{return world(plume(spread,u));}
};
}
