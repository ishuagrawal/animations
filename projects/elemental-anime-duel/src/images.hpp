#pragma once
#include "dial.hpp"
namespace FX {
// Three short-lived reflections. Each owns an articulated rig and a
// separate takeoff, approach, follow-through, and point of contact.
struct Image {
    int i;
    float birth,hit;
    explicit Image(int which):i(which),birth(264.5f+i),hit(268.f+i){}
    Point where()const{return i==0?LHAND:i==1?LBACK:LFOOT;}
    V near()const{return i==0?V{7.282f,3.36f,1.86f}:i==1?V{8.417f,5.381f,-.16f}:V{7.113f,3.195f,-1.869f};}
    V aim()const{return i==0?V{-1,0,-.131f}:i==1?V{-.75f,-.81f,.26f}:V{-1,.197f,.052f};}
    V pos(float b,V end)const{
        float u=b-birth;
        V a={7.86f+.19f*i,3.571f,0};
        V c=near()+V{0,.18f*wave(b*.43f+i*.41f),.263f*wave(.37f*b+.31f*i)};
        V base=lerp(a,c,out((u+.012f)*1.377f));
        float v=ss(hit-1.123f,hit,b);
        V swing=i==0?V{0,.52f,1.087f}:i==1?V{.421f,1.372f,.01f}:V{0,-.37f,-1.31f};
        return lerp(base,end,v)+swing*arc(v)+aim()*.44f*ss(0,.451f,b-hit);
    }
    void draw(const Duo& d){
        using namespace Move;
        float b=d.b;
        if(b<birth-.08f||b>hit+.537f)return;
        float t=film.anim;
        float form=d.s(birth-.061f,birth+.476f);
        float fall=d.s(hit+.037f,hit+.529f);
        float alpha=form*(1-fall);
        if(alpha<.003f)return;
        Ax spin=basis(d.turn*DEG);
        const Duo key=sample(music.sec(hit));
        const V target=basis(key.turn*DEG).inv(key.point(where()));
        float approach=d.s(hit-1.19f,hit-.217f);
        float flick=d.s(hit-.67f,hit);
        float theTurn=d.s(birth+.13f,birth+.81f);
        V axis=unit(aim());
        Player p;
        p.ice=true;
        p.angle.y=-90+lerp(i==0?21.f:i==1?-8.f:-26.f,i==0?-14.f:i==1?7.f:9.f,flick);
        p.angle.y+=(1-theTurn)*(i==0?-99.f:i==1?117.f:63.f);
        p.angle.z=(i==0?-31.f:i==1?17.f:29.f)*(1-.61f*flick);
        p.angle.x=i==1?17.f*approach:i==2?-13.f*approach:2.f;
        Pose z=i==0?wide(true):i==1?moonsault(true):airborne(set(true),fly(true));
        z.head.x=i==1?28.f:9.f;
        Pose coil=i==0?airborne(rear(true),fly(true)):i==1?hipTurn(true):airborne(chamber(true),dive(true));
        Pose strike=i==0?airborne(punch(true,.27f),fly(true)):i==1?cutDown(true,21):splitKick(true,.374f);
        strike.wind=1.29f;
        p.pose=chain(b,{{birth,z},{birth+.477f,z},{hit-.71f,coil},{hit,strike},{hit+.4f,flung(true)}});
        p.flow={-.21f,.37f,-1.843f};
        focus(p.face,1,.83f,.317f+.667f*flick,1);
        Rig dummy;dummy.solve(p);
        auto contact=[&](const Rig& r){return i==2?r.foot():r.hand();};
        V q=target-contact(dummy)-axis*.083f;
        V place=pos(b,q);
        p.origin=spin(place);p.angle.y+=d.turn;
        p.lookAt={d.l.eyes(),.41f};
        Rig rig;rig.solve(p);
        V to=contact(rig);
        LayerScope layers(MAGIC);
        u32 start=pen->size();
        costume(rig);
        V center=rig.core();
        // Geometry, local expression and shading remain those of the fighter
        // until the shell of ice takes over and the image disintegrates.
        for(u32 j=start;j<pen->size();j++){
            auto& v=pen->v[j];
            v.c.w=45+v.c.w;
            v.n.w=alpha;
        }
        float tension=d.h(birth-.034f,birth+.274f,birth+.823f);
        float attack=d.h(hit-1.13f,hit,hit+.47f);
        float width=.097f+.026f*attack;
        if(tension>.021f){
            V a=d.r.core()+spin.x*.131f;
            V e=spin(near());
            auto path=[&](float v){return bez(center,lerp(a,e,.37f)+Y*.48f,a,v);};
            ribbon(path,[&](float v){return (.09f+.28f*v)*sqrtf(arc(v));},-1,8.64f+i,4,tension);
            shell(center,spin(aim()),-1,.444f+.533f*(1-tension),.019f,.81f*tension);
            gleam(center+cam.ax.z*.16f,-1,1.096f,.81f*tension,.68f);
        }
        if(approach>.013f&&fall<1){
            for(int j=0;j<3;j++){
                auto path=[&](float v){
                    float a=j/3.f+v*.774f-t*.393f;
                    V rail=spin(pos(b-.95f*v,q));
                    V base=lerp(center,rail+Y*.972f,ss(.0f,.736f,v));
                    return base+crossSect(facing(spin(axis)),a)*(.261f+.23f*v)*sqrtf(arc(v));
                };
                ribbon(path,[&](float v){return width*(1-v*.61f)*pwr(arc(v),.61f);},-1,j*.291f+i*3.72f,3,approach*(1-fall),38);
            }
            V dir=spin(axis);
            if(cam.dist(to)>.53f)halo(to,-1,.438f,attack*.463f);
            if(fall<.97f)quill([&](float u){return to-dir*.71f*u+Y*(.066f*wave(u*.73f));},.019f*alpha,-1,.72f);
        }
        if(b>hit){
            V dir=spin(-axis);
            float age=film.t-music.sec(hit);
            shatter(center,dir,-1,age,.827f,i*3+541,.483f,62);
            shatter(to,dir,-1,age,.43f,i*3+316,.513f,51);
        }
        Rand rd(723+i*89);
        for(int j=0;j<62;j++){
            V go=rd.box();
            V offset=go*V{.425f,.793f,.497f};
            V drift=spin(-axis*rd.range(.0f,.61f));
            V pos=center+offset+drift+go*(1-alpha)*.645f;
            float phase=rd.f()*TAU;
            V dir=unit(go+drift+rig.base.y*.39f);
            float w=rd.range(.009f,.069f)*(.23f+.97f*(1-alpha));
            if(cam.dist(pos)<.537f)continue;
            flake(pos,dir*w*1.743f,w,-1,phase+t*.893f);
        }
    }
};
inline void echoes(const Duo& d){
    if(d.b<264.32f||d.b>270.55f)return;
    for(int i=0;i<3;i++)Image(i).draw(d);
}
}
