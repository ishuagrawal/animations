#pragma once
#include "coronation.hpp"
namespace FX::Almanac {
struct FaultLine {
    const Duo& d;
    float b,t;
    Frame fixed,falling;
    FaultLine(const Duo& d):d(d),b(d.b),t(d.sec),fixed(calendar(b)),falling(dialStone(b,-1)){}
    // The first blow was off-centre. The track out to the left runs
    // through the smoke and meets the second damaged plate at its hinge.
    void front(){
        if(b<470.961f)return;
        LayerScope solid(MAGIC);InkGroup ink(-1);
        Stress wall(d);
        float hot=d.w(470.971,471.534,472.077,475.531);
        float burn=d.w(485.357,485.781,486.376,487.736);
        float k=d.s(485.633,486.159);
        V joint={-1.973f,0,.576f};
        V from=hotStone(),to=groundPrint();
        wall.seam(from,to,.021f,d.s(471,471.459),hot*.863f+.691f*burn,17903,2);
        wall.seam(from,{.29f,0,-.371f},.011f,d.s(471.03,471.61),hot*.61f,17741,1);
        if(b<484.09f)return;
        float crack=d.s(484.161,484.611);
        float tip=d.w(484.201,484.543,484.874,485.339);
        float shift=d.w(486.123,486.519,487.831,489.381);
        if(k>0){
            wall.seam(to,joint,.039f,k,.97f*burn+.114f,3317+731*7,2);
            float light=burn*(1-d.s(486.117,486.471));
            V at=fixed.at(lerp(to,joint,k)+Y*.029f);
            gleam(at,1,.164f,light,.29f,.37f);
            look.light(at+Y*.093f,hue(1),.537f,1.13f*light);
        }
        wall.floor=falling;
        V heel=falling.inv(looseDeck(b).at(-2.71f,0,-.341f)-falling.o);
        V arcBegin={1.96f,.0f,.576f};
        V arcFront={1.327f,0,.124f};
        V match={-.517f,0,-.317f};
        float grow=d.s(486.113,486.671);
        wall.seam(heel,match,.016f,crack,tip*.571f,19971,2);
        wall.seam(arcBegin,arcFront,.041f,grow,shift*.893f,11349,2);
        wall.seam(arcFront,heel,.047f,d.s(486.479,486.874),.876f*shift,11719,2);
        wall.seam(arcFront,{-1.21f,0,1.379f},.029f,d.s(486.521,487.61),.571f*shift,11731,2);
        wall.seam(arcFront,{.741f,0,-2.417f},.033f,d.s(486.629,487.19),.37f*shift,11973,2);
        for(int i=0;i<7;i++){
            Rand rd(i*119+31);
            V v=hor((i+.167f*rd.sym())*TAU/7);
            wall.seam(heel,heel+v*rd.range(.43f,1.197f),rd.range(.007f,.026f),crack,
                      tip*.46f+.236f*shift,31949+i,1);
        }
        if(grow>0&&b<487.761f){
            float light=d.w(486.08,486.349,486.671,487.337);
            V front=falling.at(lerp(arcBegin,arcFront,grow)+Y*.049f);
            gleam(front,1,.131f,light,.074f,.49f);
            look.light(front+Y*.174f,hue(1),.831f,light*1.157f);
        }
    }
    // The side of each new fracture sheds its own chips. Collision is
    // resolved in coordinates of the plate at the current instant.
    void grit(float begin,float end,Frame base,V from,V to,int seed,int n,float force,bool gap=false){
        if(b<begin||t>music.sec(end)+1.86f)return;
        float birth=music.sec(begin);
        float duration=music.sec(end)-birth;
        for(int j=0;j<n;j++){
            Rand rd(seed*723+j*4731+17);
            float u=(j+rd.f())/n;
            float delay=rd.range(.0f,.036f);
            float launch=birth+u*duration;
            float age=t-launch-delay;
            float endAge=rd.range(.281f,.913f)*(gap?1.946f:1.f);
            if(age<0||age>endAge)continue;
            Frame then=base;
            if(seed!=1)then=seed==3?dialStone(music.beat(launch),-1):looseDeck(music.beat(launch));
            V at=lerp(from,to,u)+hor(TAU*rd.f())*(force*rd.range(.013f,.083f))+Y*.016f;
            V p=then.at(at);
            float phase=rd.f();
            float lift=rd.range(.47f,3.119f)*(gap?1.391f:1.f);
            V velocity=then(hor(TAU*phase)*rd.range(.419f,2.913f)+Y*lift)*force;
            if(gap)velocity+=unit(V{-.17f,.093f,rd.sym()})*1.473f;
            float k=ss(.0,.037,age)*ss(endAge,.66f*endAge,age);
            float size=(.0041f+.051f*powf(rd.f(),3.79f))*force*k;
            if(size<.00051f)continue;
            V point=p+velocity*age-Y*(5.717f*sq(age));
            V local=base.inv(point-base.o);
            float contactTime=age-lift*force/5.717f;
            if(local.y<size&&fabsf(local.z)<2.471f&&!(gap&&(local.x< -1.91f||local.x>1.91f))){
                float a=max(0.f,contactTime);
                float jump=max(.0f,a*(.461f*lift*force-6.11f*a));
                local.y=.013f+size+jump;
                point=base.at(local)-reject(velocity,base.y)*(a*.686f);
                if(fabsf(point.z-fixed.o.z)>2.497f)point-=Y*sq(a)*8.f;
            }
            if(cam.dist(point)<.16f)continue;
            size*=ss(.14f,.61f,cam.dist(point));
            float temp=ss(.53,.019,age)*rd.f();
            Ax spin=then.turn(rd.dir(),min(age,.317f)*rd.range(-34.f,27.f));
            bool bright=j%5==0;
            if(bright){
                box(point,V{.471f,.761f,1.479f}*size,edge*.731f,METAL,spin);
                if(j%2)gleam(point+Y*.011f,1,size*3.94f,.76f*temp,.083f);
            }else{
                slag({point,spin},V{1.163f,.483f,.781f}*size,temp*.589f,j+73*seed,5);
            }
            if(age<.274f&&j%3==1){
                V drift=velocity-Y*(11.47f*age);
                diamondSpark(point,drift*.019f,.0087f*k*force,1,.73f*temp);
            }
        }
    }
    void levers(){
        if(b<484.089f||b>495.39f)return;
        LayerScope stone(LAND);
        Frame f=looseDeck(b);
        grit(484.191,484.41,f,{-2.73f,0,-.311f},{-3.16f,0,-.39f},2,167,1.13f);
        grit(484.44,484.83,f,{-3.1f,0,.334f},lastPrint(),4,74,.84f);
        grit(485.627,486.161,fixed,groundPrint(),{-1.967f,0,.577f},1,173,.631f);
        grit(486.079,486.69,falling,{1.967f,0,.577f},{1.327f,0,.124f},3,119,.756f);
        grit(486.726,487.251,f,{-2.311f,0,-1.74f},{-2.536f,0,2.341f},5,139,1.076f);
        grit(488.914,489.319,fixed,{-1.979f,0,-2.419f},{-2.073f,0,2.44f},1,181,1.176f,true);
        grit(489.014,489.651,f,{-3.61f,0,-2.117f},{-4.419f,0,2.217f},6,171,1.637f,true);
        V contact=f.at(-3.037f,.01f,-.091f);
        scald(contact,f.y,f.x*1.343f,.571f,t-music.sec(484.174f),.431f,.43f,513,41,{.63f,.43f,.391f});
        V slip=f.at(-2.611f,.113f,.327f);
        scald(slip,f.y,f.z*1.419f,.527f,t-music.sec(486.674f),.427f,.71f,431,39,{.731f,.487f,.371f});
        if(b>486.717f){
            for(int i=0;i<17;i++){
                Rand r(431+i*71);
                float z=-2.27f+i*.29f;
                V place=fixed.at(-2.041f-.114f*z,-.081f,z);
                float age=t-music.sec(489.079f)-r.range(-.057f,.137f);
                V drift=fixed(-r.range(.47f,1.61f),r.range(-.87f,1.74f),r.sym()*.651f);
                V color=lerp(V{.47f,.317f,.69f},V{1.141f,.629f,.371f},r.f());
                scald(place,-fixed.x,drift,.467f,age,.879f,.436f,311+i,19,color);
                if(i%2==0){
                    V pin=place-Y*.21f;
                    float radius=r.range(.016f,.063f);
                    float k=ss(.49f,.14f,fabsf(age));
                    rod(pin,pin-X*.093f,radius*1.381f,radius,copper,METAL,7);
                    if(age>0&&age<1.43f){
                        V pos=pin-X*.211f+drift*age-Y*(5.731f*sq(age));
                        Ax a=fixed.turn(r.dir(),r.range(-19.f,23.f)*age);
                        rod(pos-a.z*.11f,pos+a.z*.11f,radius,radius,leaf,METAL,8);
                        box(pos+a.z*.13f,{radius*1.3f,radius*1.3f,.037f},edge,METAL,a);
                        gleam(pos,1,radius*3.91f,k,.22f);
                    }
                }
            }
        }
    }
    void draw(){
        if(b<470.93f)return;
        InkGroup ink(-1);
        front();levers();
    }
};
}
