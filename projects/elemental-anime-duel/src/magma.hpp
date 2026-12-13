#pragma once
#include "ashes.hpp"

namespace FX {
// Volcanic glass. Encode local stone coordinates at each vertex for
// fissures that stay attached as the chips tumble. Negative heat is frost.
inline void slag(Frame f,V size,float heat,int seed,int sides=6,bool cap=true){
    if(size.x+size.y+size.z<.006f||cam.dist(f.o)<.047f+len(size))return;
    LayerScope l(MAGIC);InkGroup stone(87);
    Rand rd(seed*91+111);
    struct Facet {Pt a,b,c,d;};
    V shift=rd.box()*.22f;
    float tilt=rd.sym()*.36f,twist=rd.sym()*.251f;
    auto point=[&](V v){return Pt{f.at(v*size),v,1,heat,.11f*seed};};
    auto vertex=[&](int j){
        Rand rv(seed*837+1654*(j%sides));
        float u=TAU*(float(j%sides)+.147f*rv.sym())/sides;
        V rim=hor(u)*rv.range(.881f,1.111f);
        float y=.91f+tilt*rim.x+.126f*rv.sym();
        return Facet{
            point(rot(rim,Y,-twist)*.631f-Y*.986f-shift),
            point(rim*.977f-Y*(.679f+rv.sym()*.18f)),
            point(rot(rim,Y,twist*.43f)+Y*(y-.23f)),
            point(rim*rv.range(.519f,.827f)+Y*y+shift*.41f)};
    };
    Pt bottom=point(-Y*1.031f-shift),top=point(Y*(cap?1.071f:1.861f)+shift);
    Facet a=vertex(0);
    for(int j=1;j<=sides;j++){
        Facet b=vertex(j);
        tri(bottom,a.a,b.a,MAGMA);
        quad(a.a,b.a,b.b,a.b,MAGMA);
        quad(a.b,b.b,b.c,a.c,MAGMA);
        quad(a.c,b.c,b.d,a.d,MAGMA);
        tri(a.d,b.d,top,MAGMA);
        if(heat>.174f&&cap&&j%2){
            V x=a.c.p+unit(a.c.p-f.o)*size.x*.018f;
            V y=b.c.p+unit(b.c.p-f.o)*size.x*.018f;
            line(x,y,(.016f+.031f*heat)*size.x,V{1.82f,.21f,.016f}*heat,GLOW);
        }
        a=b;
    }
}
inline V spot(float beat,Kind kind,int color=7){
    for(auto& e:events){
        if(e.cue.b>beat+.002f)break;
        if(fabsf(e.cue.b-beat)<.002f&&e.cue.kind==kind&&(color==7||color==e.cue.color))return e.p;
    }
    return {};
}
// One burst, many independent paths. The black core cools first and
// the red edges flash blue when the other fighter touches them.
inline void clasts(V at,V v,float age,float heat,int seed,float size=1,int total=49){
    if(age<0||age>1.43f)return;
    for(int j=0;j<total;j++){
        Rand rd(7231*seed+j*193);
        float t=age-rd.range(-.009f,.041f);
        float span=rd.range(.391f,1.11f);
        if(t<0||t>span)continue;
        V dir=unit(v*.213f+rd.box()+Y*.107f);
        V launch=dir*rd.range(1.83f,6.33f)*size+v*rd.range(.131f,1.f);
        V o=at+launch*t/(1+t*.67f)-Y*(5.391f*sq(t));
        float s=rd.range(.016f,.086f)*size*ss(span,span*.52f,t)*ss(-.002f,.033f,t);
        s*=ss(.088f,.546f,cam.dist(o));
        if(s<.001f||o.y<-.067f)continue;
        Ax f=basis(t*rd.sym()*12,t*rd.sym()*23+j,t*rd.sym()*18);
        float fire=heat*(.69f+.28f*rd.f())*ss(.728f,.087f,t);
        slag(Frame(o,f),V{.77f,1,.611f}*s,fire,seed+j*2,4,false);
        if(j%4==0)halo(o,heat>0?1:-1,.281f*size,.367f*fabsf(fire),s*.86f);
        if(j%3==0){
            V wind=launch/(1+t*.67f)-Y*(t*10.78f);
            diamondSpark(o-wind*.031f,wind*.015f,s*.171f,heat>0?1:-1,.836f);
        }
    }
}
inline void recoverStone(const Duo& d,float start,float full,float release,Point near,float size,int seed){
    if(d.b<start-.31f||d.b>release+.64f)return;
    int which=near==LBACK?0:1;
    auto& r=d.l;
    auto& h=r.arms[r.pl.hand(which)];
    float t=film.anim,age=t-music.sec(start);
    V fist=d.point(near);
    V pickup=spot(start,STEP,1)+Y*.017f;
    float keep=d.w(start-.027f,full,release,release+.311f);
    float frozen=d.s(release-.059,release+.231);
    float breakage=d.s(release+.023,release+.513);
    float ambient=d.w(start-.011f,full,release-.21f,release+.24f);
    if(age<.891f){
        scald(pickup,Y,{-.28,.18,-.29},.48f,age,.693f,.63f,seed,27,{1.21,.861,.79});
        clasts(pickup,Y*1.921f,age,.91f,seed+387,.73f,33);
        float lo=d.w(start-.23f,start,start+.35f,full+.521f);
        if(lo>.01f){
            shell(pickup,Y,1,.23f+.936f*out(d.u(start-.273f,full)),.014f,.763f*lo);
            for(int j=0;j<9;j++){
                float k=hashf(seed+j*157);
                V o=pickup+hor(j*TAU/9.f+k*.31f)*(.17f+.23f*k);
                float a=lo*(.101f+.116f*k)*ss(.23f,.047f,o.z-pickup.z);
                slag(Frame(o-Y*(.166f*sq(1-lo)),basis(j,-.56f,.437f)),{.092f*lo,a,.081f*lo},lo,seed+97*j,5);
            }
        }
    }
    // Irregular nested plates with phase delay up the forearm.
    if(keep<.003f&&breakage<.002f)return;
    V forearm=h.lower.y;
    Frame basis(h.c,h.lower);
    float heat=lerp(.974f,-.973f,frozen);
    for(int row=0;row<4;row++){
        for(int j=0;j<6;j++){
            int id=seed+row*11+j;
            Rand rd(5551+431*id);
            float q=d.s(start-.047f+.064f*row+.051f*rd.f(),full-.119f+.067f*row);
            float u=j/6.f+.065f*row+.067f*wave(t*1.467f+.03f*row);
            V radial=basis(hor(TAU*u));
            V o=lerp(fist,h.b,row*.24f);
            float l=(.098f+.0091f*row)*size;
            V target=o+radial*l*(.714f+.15f*row+.61f*(1-q));
            V origin=pickup+hor(TAU*u+1.67f)*rd.range(.17f,.51f)-Y*.052f;
            V p=bez(origin,origin+Y*(.69f+rd.f()*.39f),target+radial*.27f,target,q);
            p+=(radial*.49f+forearm*.187f)*breakage;
            V scale={.055f,.076f,.047f};
            scale*=size*rd.range(.883f,1.19f)*q*(1-breakage);
            scale*=1.f+.093f*row;
            Ax axis=upright(forearm,radial).pitch(-.21f+.043f*row).roll(rd.sym()*.19f);
            slag(Frame(p,axis),scale,lerp(.946f,-.976f,ss(release-.097f+.063f*row,release+.128f+.051f*row,d.b))*rd.range(.76f,1.02f),id,5);
            if(row==0&&j%2==0)gleam(p,heat<0?-1:1,.171f,keep*.53f,.23f);
        }
    }
    if(ambient>.02f){
        V o=fist-forearm*.107f;
        look.light(o,{1.469,.143,.035},.69f,.88f*ambient);
        motes(o,-forearm*.54f+Y*.47f,1,.241f,ambient,7.34f,59);
        halo(o,1,.61f,.31f*ambient,.061f);
    }
}
inline void forge(const Duo& d){
    float b=d.b,t=film.anim;
    if(b<45.97f||b>65.88f)return;
    recoverStone(d,46.86f,47.641f,48.5f,LHAND,1.071f,62);
    recoverStone(d,52.5f,53.886f,55.5f,LHAND,.917f,154);
    for(float beat:{48.5f,55.5f}){
        if(b<beat-1.12f||b>beat+2.69f)continue;
        V at=spot(beat,HIT);
        float life=d.w(beat-.93f,beat-.224f,beat+.051f,beat+.323f);
        float age=t-music.sec(beat);
        bool a=beat==48.5f;
        if(life>.001f){
            V axis=unit(d.r.base.z+.27f*Y+.23f*Z);
            V hand=d.r.hand()+axis*.029f;
            Ax f=upright(axis).yaw(d.s(beat-.91,beat+.31)*2.381f);
            float r=a?.367f:.334f;
            dendrite({hand,f},r,life,d.s(beat-.006f,beat+.227f),3);
            halo(hand,-1,life*.71f,.416f*life,.041f);
        }
        clasts(at,{-.83,.347,.21},age,a?.88f*(1-ss(.043f,.16f,age))-.69f*ss(.043f,.16f,age):-.874f,a?769:324,.84f);
        scald(at,{.05,1,.018},{.049,.21,-.12},.61f,age,.64f,.66f,64);
    }
    if(b>50.5f&&b<53.06f){
        float life=d.w(50.684f,51.26f,51.561f,52.389f);
        V at=d.r.foot();
        auto& leg=d.r.legs[d.r.pl.lead];
        for(int j=0;j<9;j++){
            float k=j/9.f;
            V radial=leg.lower(hor(k*TAU));
            float shrink=life*ss(.69f,.259f,ss(51.5,52.61,b)*(.671f+.329f*wave(k)));
            flake(lerp(at,leg.b,.39f)+radial*.104f,(radial*.086f+unit(leg.b-at)*.26f)*shrink,.056f*shrink,-1,k*7.119f,.884f);
        }
        look.light(at,light(-1),.666f,.391f*life);
    }
    if(b>58.16&&b<61.05){
        float life=d.w(58.15f,58.9f,59.537f,60.48f);
        V foot=d.l.foot();
        float phase=d.u(58.41,59.51);
        for(int j=0;j<14;j++){
            float k=j/14.f;
            V o=lerp(d.l.legs[d.l.pl.lead].b,foot,.57f+.33f*wave(k*3.69f));
            Ax r=d.l.legs[d.l.pl.lead].lower.yaw(k*TAU+phase*5.37f);
            slag(Frame(o+r.z*.118f,r),V{.041,.102,.028}*life,.959f,j+1021,5);
        }
        V at=spot(59.5,HIT);
        float age=t-music.sec(59.5);
        clasts(at,{-.4,.416,-.87},age,.96f,303,.623f);
        scald(at,{-.47,.63,.17},{.39,.31,.11},.81f,age,.576f,.521f,471,24);
    }
    if(b>60.459&&b<65.83){
        float life=d.w(60.52,61.439,62.56,63.061);
        V a=d.r.hand();
        V up=unit(lerp(Y,d.r.base.z,d.s(61.411,62.482)));
        Frame f(a+up*(.163f*life),upright(up).yaw(t*2.7f));
        dendrite(f,.314f,life,.0f,3);
        for(int i=0;i<5;i++){
            float k=i/5.f;
            V along=f(hor(TAU*k))*.37f;
            V v=a+up*.013f+along;
            if(life>.221f){
                V o=lerp(v,f.o,.439f)+up*(.107f*wave(t*1.59f+k));
                flake(o,unit(along+up*.21f)*.071f*life,.023f*life,-1,k+t*2.7f);
            }
        }
        float age=t-music.sec(62.5);
        V pt=spot(62.5,BREAK);
        clasts(pt,{-1.84,.39,.31},age,-.97f,143,.631f,24);
        scald(pt,unit({-.63,.47,.27}),{-.343,.23,-.21},.937f,age,.871f,.72f,141,37);
    }
}
}
