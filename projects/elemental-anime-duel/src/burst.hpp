#pragma once
#include "capillary.hpp"
namespace FX {
inline void splash(V source,float age,float size,int side,int seed=11,V bias=zero,float power=1){
    crown(source,age,size,side,seed,bias,power);
}
inline void shatter(V p,V dir,int side,float age,float power,int seed,float longevity=1,int n=130,float spread=.81f){
    if(age<0||power<.008f||longevity<=.0001f)return;
    Ax a=facing(dir);
    for(int i=0;i<n;i++){
        Rand rd(369371*seed+i*18);
        float duration=longevity*rd.range(.192f,.85f)*(.82f+.18f*sqrtf(power));
        float delay=rd.range(.0f,.078f);
        float since=age-delay;
        float life=since/duration;
        if(life<0||life>=1.0f)continue;
        float k=ss(1,.14,life);
        int tint=side==0?(i%2?1:-1):(i%8?side:0);
        float radius=powf(rd.f(),.67f);
        V lateral=crossSect(a,rd.f());
        float impulse=rd.range(1.02f,8.6f)*power;
        float angle=rd.sym();
        V v=unit(lateral*(.42f+radius)+dir*(spread*angle+(side?.21f:0)))*impulse;
        float damping=rd.range(.43f,.96f);
        float elapsed=since*(1.17f-damping*life);
        float gravity=rd.range(.78f,4.47f)*longevity;
        V at=p+v*elapsed-Y*(gravity*sq(since));
        V vel=v*(1.17f-2*damping*life)-Y*2*gravity*age;
        float brightness=rd.range(.45f,1);
        float w=rd.range(.002f,.013f)*power*k;
        if(cam.dist(at)<max(.114f,w*14)||at.y<look.ground-.05f)continue;
        if(i%6==0){
            V tangent=rot(unit(vel),lateral,age*6.3f);
            if(tint<0)flake(at,tangent*min(.149f*power,w*4.2f),w,tint,age*13+angle);
            else diamondSpark(at,tangent*w*3.2f,w,tint,brightness);
        }else{
            float longness=rd.range(.002f,.025f)*k;
            LayerScope layer(LIGHTS);
            streak(at,vel*longness,w,lerp(hue(tint),white(tint),brightness),k*.88f,PARTICLE,.52f,.56f);
            if(i%7==4)sprite(at,w*12,w*12,0,hue(tint),k*.47f,HAZE);
        }
        if(i%11==0)gleam(at,tint,w*19,k*brightness,angle+.36f*age);
    }
}
inline void vortex(V p,V dir,int side,float age,float power,int seed){
    if(age<0||age>.88f)return;
    float q=age/.83f,decay=ss(1,.04,q);
    Ax a=facing(dir);
    float radius=power*(.19f+1.69f*out(q));
    decay*=ss(.87f,.29f,q);
    for(int j=0;j<4;j++){
        int tint=side?side:(j%2?1:-1);
        float offset=.013f*seed+j*.25f-q*.174f;
        auto path=[&](float u){
            float phi=offset+u*.327f;
            float k=.92f+.17f*wave(2*phi+q+seed);
            V x=crossSect(a,phi);
            return p+x*radius*k+a.z*radius*(.066f*wave(u*1.41f+q)+.21f*(u-.5f));
        };
        ribbon(path,[&](float u){return (power*.064f+radius*.012f)*pwr(arc(u),.69f);},tint,j*1.19f+seed*.39f,3,decay,33);
        quill([&](float u){return lerp(p,path(u),1.173f+.08f*u);},.014f*power*decay,tint,.94f);
    }
}
inline void blast(V p,V dir,int side,float age,float power,int seed,bool major=false){
    if(age<-.008f||age>1.29f||power<.005f)return;
    float f=power*(major?.772f:.87f);
    // A sharp, short bloom, directional corona, then a slower debris envelope.
    float u=max(0.f,age-.013f);
    float speed=1/sqrtf(max(.33f,f)),q=speed*u;
    float k=ss(.197f,.007f,q);
    float m=ss(.58f,.018f,q);
    int col=side;
    InkGroup group(-1);
    LayerScope layer(MAGIC);
    float amount=f*ss(.164f,.001f,q);
    // Separate the instant of contact from the expansion. Let the
    // highlight run out along the limbs while the wrists remain visible.
    float kindle=ss(-.002f,major?.055f:.037f,age);
    float scaleOnScreen=f/max(.14f,cam.height(p));
    float close=ss(.134f,.476f,scaleOnScreen);
    float radiance=(.36f+.507f*kindle)*(1-.219f*close);
    float tip=.213f+.535f*kindle;
    float spread=(.48f+.467f*kindle)*(1-.156f*close);
    if(m>.0002f){
        V at=p+dir*(col?.144f*f*q:0);
        look.light(at,light(col),f*2.17f,f*(.84f*k+.47f*m)*(.46f+.47f*kindle));
        halo(at,col,f*(.61f+.32f*arc(q*2))*spread,max(.14f*m,amount)*.52f*radiance,.044f*power);
        gleam(at,col,f*(1.31f+1.49f*out(q*6))*spread,k*.751f*radiance,.43f*wave(seed*.02f),.28f);
        if(k>.027f){
            ball(at,f*(.032f+.102f*arc(.46f+q*2.8f))*k*tip,white(col)*1.28f,PLAIN,16);
            Rand rd(seed);
            for(int i=0;i<(major?19:11);i++){
                float phase=rd.f();
                int tint=side?side:(i%2?1:-1);
                float offset=rd.range(.08f,.421f)+.393f*(1-kindle);
                V x=crossSect(cam.ax,phase);
                float rad=(.14f+out((q+.006f)*4.4f))*rd.range(.46f,1.16f)*power;
                float thick=rd.range(.012f,.038f)*k*f*(.56f+.44f*kindle);
                V a=at+x*rad*offset,b=at+x*rad*(1+offset)+dir*rd.sym()*.14f;
                V c=lerp(a,b,.29f)+cross(x,cam.ax.z)*rd.sym()*.048f*power;
                quill([&](float u){return bez(a,c,b,u);},thick,tint,1.f,8);
            }
        }
        float scale=power*(.083f+2.08f*out(q*1.9f));
        m*=.53f+.47f*kindle;
        shell(p,dir,col,scale,.02f*f,.84f*m,.18f,1,.053f,124);
        shell(p+dir*.062f,dir,col,scale*.846f,.009f*f,.86f*m,0,1,.051f);
        if(major){
            shell(at,cam.ax.z,col,scale*.882f,.031f*f,.57f*m);
            shell(at,cam.ax.z,col,scale*.911f,.009f*f,.88f*m);
            for(int i=0;i<6;i++){
                Rand r(seed+11*i);
                V x=unit(crossSect(facing(dir),r.f())+dir*r.sym()*.77f);
                V b=p+x*power*r.range(.96f,1.883f)*(.198f+.93f*out(q*5));
                int c=side?side:(i%2?1:-1);
                bolt(at+unit(x)*.09f,b,c,.009f*f,m*.173f*f,i+.84f*seed,film.anim,2,m);
            }
        }
    }
    shatter(p,dir,side,u,power*.84f,seed,major?1.31f:.87f,major?366:122);
    if(major&&age>.016f)vortex(p,unit(dir+V{.092f,.29f,-.67f}),side,u,power*.76f,seed);
}
inline float shock(int side,float age,float power,V p,bool major=false){
    if(age<-.051f||age>.5f||power<.13f)return 0;
    float q=max(.001f,age),response=band(-.023f,.0f,.023f,.213f,age);
    float u=ss(.33f,0,q)*ss(-.018f,.011f,age);
    V pos=cam.project(p);
    if(pos.z<=.04f)return 0;
    float f=power*(major?1.f:.69f)*ss(1.21f,.63f,fabsf(pos.x-.5f))*ss(1.03f,.52f,fabsf(pos.y-.5f));
    if(look.lines<response*f*.57f){
        look.screenX=clamp(pos.x,.14f,.86f);look.screenY=clamp(pos.y,.19f,.81f);
    }
    look.lines=max(look.lines,min(.89f,.53f*f*response));
    look.radial=max(look.radial,.023f*f*response*(.27f+.73f*ss(0,.071f,age)));
    look.fringe+=.71f*u*f;
    look.flare+=.37f*response*f;
    float pflash=(major?.084f:.044f)*ss(.083f,.023f,q)*ss(-.012f,.019f,age)*f;
    if(pflash>look.flash){
        look.flashColor=lerp(V{1,.91f,.81f},light(side),.35f);
        look.flash=pflash;
    }
    // Angular reaction on an impact. Never move the focus off its subject.
    float kick=f*u*.697f;
    cam.offsetX+=.023f*wave(q*13.01f+.31f)*kick;
    cam.offsetY+=.046f*wave(q*11.26f+.07f)*kick;
    cam.roll+=.012f*wave(q*9.17f+.127f)*kick;
    cam.fov*=1.f-.074f*kick*wave(q*3.2f+.26f);
    return kick;
}
inline bool isImpact(Kind kind){return kind==HIT||kind==BREAK||kind==CRACK;}
inline void followImpact(const Duo& d){
    if(film.noFX)return;
    for(auto& ev:events){
        auto& c=ev.cue;float age=film.t-ev.sec;
        if(age<-.071f||age>.543f||!isImpact(c.kind))continue;
        bool major=c.kind!=HIT||c.force>1.16f;
        float weight=c.b>483?.153f:c.b==459||(c.b>=467&&c.b<=483)?.41f:c.b>439&&c.b<455?.21f:
            c.b>=433&&c.b<=439?.576f:c.b==431?.553f:c.b==423?.67f:c.b==427?.594f:
            c.b==419?.653f:c.b==415?.573f:c.b==405.5f?.746f:c.b==403?.672f:
            c.b==330.5f?.381f:c.b==328.5f?.67f:c.b>=292&&c.b<=295?.679f:
            c.b==206.5f?.293f:c.b==387?.49f:1.f;
        shock(c.color,age,c.force*weight,ev.p,major);
    }
    cam.solve(cam.aspect);
}
inline void eventInk(const Duo& d){
    for(auto& ev:events){
        auto& c=ev.cue;float age=film.t-ev.sec;
        if(age<-.024f||age>2.67f)continue;
        int co=c.color;float power=c.force;
        if(isImpact(c.kind)){
            bool major=c.kind!=HIT||power>1.16f;
            float visual=power;
            if(c.b==45||c.b==62.5f||c.b==139.5f||c.b==325||c.b==341.75f)visual*=.823f;
            if(c.b==259)visual*=.754f;
            if(c.b==330.5f)visual*=.236f;
            if(c.b==328.5f)visual*=.72f;
            if(c.b>=292&&c.b<=295)visual*=.6f;
            if(c.b<29)visual*=.613f;
            if(c.b==369)visual*=.314f;
            if(c.b>=381&&c.b<=383)visual*=.534f;
            if(c.b==387)visual*=.231f;
            if(c.b==405.5)visual*=.531f;
            if(c.b==415)visual*=.34f;
            if(c.b==419)visual*=.38f;
            if(c.b==423)visual*=.47f;
            if(c.b==427)visual*=.61f;
            if(c.b==431)visual*=.297f;
            if(c.b>=433&&c.b<=435)visual*=.31f;
            if(c.b==439)visual*=.43f;
            if(c.b==459)visual*=.41f;
            if(c.b==467)visual*=.37f;
            if(c.b==469)visual*=.294f;
            if(c.b==471)visual*=.29f;
            if(c.b==473)visual*=.276f;
            if(c.b==475)visual*=.284f;
            if(c.b>475&&c.b<=483)visual*=.123f;
            if(c.b==445||c.b==452||c.b>483)continue;
            if(c.b==449)visual*=.21f;
            if(c.b==403)visual*=.573f;
            if(c.b==371)visual*=.781f;
            if(c.b==261)visual*=.651f;
            if(c.b==262)visual*=.764f;
            if(c.b==206.5f)visual*=.171f;
            if(c.b==201||c.b==217)visual*=.794f;
            blast(ev.p,ev.dir,co,age,visual,ev.seed,major);
            if(d.realm==COURT&&power>.81f&&c.b!=28.5f)splash(ev.p,age-.066f,power*1.04f,co,ev.seed,zero,.86f);
        }else if(c.kind==STEP&&d.realm==COURT){
            splash(ev.p,age,power,co,ev.seed,-ev.dir*.48f);
        }else if(c.kind==CAST||c.kind==CALL){
            if(c.b<16||c.b==470||c.b==472)continue;
            float k=band(-.024f,0,.056f,.357f,age)*power;
            if(k>.001f){
                gleam(ev.p+cam.ax.z*.057f,co,.714f,k*.9f,.12f,.51f);
                shell(ev.p,unit(ev.dir+cam.ax.z*.59f),co,.055f+out(age*2.44f)*.631f,.007f,k);
            }
            if(age<.739f)shatter(ev.p,unit(ev.dir+Y),co,age,power*(c.b<30?.32f:.61f),ev.seed,.77f,77);
        }
    }
}
}
