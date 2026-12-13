#pragma once
#include "scene.hpp"
namespace Celestial {
// The ray's disc is continuous from its nose out to each wingtip. A
// progressive flexion wave runs outward across each span and then aft.
// Integrate local angles so a stroke preserves the length of the wing.
struct Manta {
    Frame root;
    float phase=.273f,t=0,scale=1;
    float flap=.911f,curl=.21f,lean=0,fold=0,sweep=0;
    float rise=0,billow=0,voice=0,spark=.76f,blink=0,gaze=0;
    V world(V p)const{return root.at(p*scale);}
    float angle(float u,float v,int side)const{
        float stroke=phase-.306f*u-(.069f+.013f*u)*v;
        float active=ss(.087f,.41f,u);
        float bend=wave(stroke)*flap*(.916f-.096f*v);
        float pulse=.137f*wave(stroke*2-.16f);
        float tip=ss(.537f,.987f,u);
        return active*(bend+.077f+pulse*flap-.393f*fold-.22f*lean*side+rise*.49f)
                 +tip*(curl*.847f+.331f*wave(stroke-.211f)+.17f*side*lean);
    }
    V sheet(int s,float u,float v,bool back=true,float offset=0)const{
        u=sat(u);v=sat(v);
        float sweepBack=.73f*fold+.38f*s*sweep;
        V arm{};
        // Simpson integration at six sections.
        for(int i=0;i<=6;i++){
            float w=u*i/6;
            float a=angle(w,lerp(v,.444f,ss(.297f,.997f,u)),s),c=cosf(a);
            float bend=ss(.067f,.97f,w)*sweepBack;
            float weight=(i==0||i==6)?1:(i%2?4:2);
            arm+=V{c*cosf(bend)*s,sinf(a),-c*sinf(bend)}*weight;
        }
        arm*=9.19f*u/18;
        float fore=2.974f-ss(.024f,.359f,u)*.919f-3.526f*sq(u)+
                   .204f*pulse(.07f,.235f,.396f,u);
        float chord=7.174f*pwr(1-pwr(u,1.176f),1.431f)+.008f;
        float tip=ss(.0f,.536f,u)*ss(.972f,.753f,u);
        arm.z+=.737f*ss(.56f,.994f,u);
        float behind=ss(.087f,.38f,u)*ss(.964f,.881f,u)*ss(.76f,1.f,v);
        arm.z+=fore-v*chord+tip*.173f*wave(phase-.571f*u-v*.171f);
        arm.z-=behind*(.033f+.069f*wave(u*18.5f));
        float nose=ss(.26f,.087f,u);
        float belly=ss(.379f,.021f,u);
        float thick=(.277f*ss(1,.47f,u)+.643f*belly)*pwr(arc(pwr(v,.77f)),.467f);
        thick+=.211f*nose*pwr(arc(v),.147f);
        float mantle=.064f*wave(phase-v*.63f)*ss(.41,.167,u);
        mantle+=.119f*ss(.99f,.69f,u)*wave(phase-.28f-u*.4f)*arc(v)+.117f*tip*arc(v);
        mantle-=.263f*ss(.43,0,u)*ss(.491f,1,v);
        mantle+=.512f*billow*arc(v)*ss(.897f,.164f,u);
        mantle+=.101f*behind*wave(2*phase-u*6.13f);
        arm.y+=mantle;
        float a=angle(u,lerp(v,.444f,ss(.297f,.997f,u)),s);
        V normal={-s*sinf(a),cosf(a),0};
        float muscle=(1-.13f*wave(u*16.73f+v*1.213f)*tip*ss(.184f,.89f,v));
        return arm+normal*((back?1:-.761f)*thick*muscle+(back?offset:-offset));
    }
    // The central ridge and face follow smaller respiratory movements.
    Frame face()const{
        float heave=.064f*wave(phase);
        return Frame(V{0,heave+.008f,2.23f},basis(0,-.031f*wave(phase+.13f),.017f*lean));
    }
    Frame gazeAt(int s)const{
        return face().offset({s*.851f,.184f,.523f},basis(s*.529f,-.197f,.086f*s));
    }
    V eye(int s)const{return world(gazeAt(s).at(.031f*s,.027f,.224f));}
    V brow()const{return world(face().at(.0f,.719f,.0f));}
    V cleft()const{return world(face().at(0,-.087f,.793f));}
    V wing(int s,float u,float v=.55f)const{return world(sheet(s,u,v,true));}
    V streamer(int s,float u)const{
        float t0=phase*.731f;
        V start=sheet(s<0?-1:1,std::abs(s)*.105f,s==0?.923f:.887f,true,.011f);
        float side=s;
        float w=wave(t0-u*.877f+.168f*side);
        float size=s==0?1.43f:1;
        V p=start+V{side*2.793f*out(u)+2.063f*w*u+.367f*lean*u*u,
            -.39f*ss(0,.17f,u)+1.657f*u*wave(t0-u*1.184f+side*.193f+.216f),
            -u*8.67f*size};
        p.y+=.49f*sq(u)+.96f*billow*u+.813f*sq(u)*wave(t0*1.81f-u*.73f-side*.153f);
        return p;
    }
    V palp(int s,float u)const{
        float swing=.43f*voice+.141f*wave(phase-.368f*u)+.124f*lean*s;
        float nod=.211f*wave(phase-.49f*u)+.099f*voice;
        V a={1.19f*s,-.211f,.089f};
        V b={1.764f*s,-.312f,.716f};
        V c={(2.023f+swing)*s,-.79f+nod,1.71f};
        V e={(1.491f+swing)*s,.511f+nod,2.169f};
        return face().at(bez(a,b,c,e,u));
    }
    V horn(int s)const{return world(palp(s,1));}
};
}
