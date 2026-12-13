#pragma once
#include "trace.hpp"

namespace FX {
// The ray generates two wakes. The fin tips condense moisture out of
// the air. The three tails leave a set of much thinner electric filaments.
struct Storm {
    const Duo& d;
    float b,t;
    Manta m;
    Phoenix p;
    Storm(const Duo& motion):d(motion),b(d.b),t(d.sec),m(moonray(b)),p(sunbird(b)){}
    void arrival(){
        if(b>397)return;
        V eye=well();

        float breath=d.w(390.843,391.296,393.139,394.631);
        float charge=d.w(390.772,391.211,391.786,392.397);
        float far=ss(1.116f,4.f,cam.height(m.brow()));
        float power=breath*far;
        float age=t-music.sec(390.887f);
        if(charge>.003f){
            float travel=ss(.0f,.517f,age);
            float width=3.61f+8.74f*travel;
            for(int i=0;i<11;i++){
                Rand rd(38311+i*283);
                float phase=i/11.f;
                V r=hor(TAU*phase),x=hor(TAU*phase+PI/2);
                V core=eye+r*.317f+Y*1.93f;
                V edge=eye+r*(width*rd.range(.817f,1.69f))+x*rd.sym()*2.41f
                           +Y*rd.range(.73f,4.27f);
                float spark=ss(.47f,.96f,wave(t*6.1f+phase*3.773f));
                if(spark>.043f)discharge(core,edge,.045f,1.57f,i*43+18,t,4,charge*spark);
                scald(eye+r*2.91f,unit(Y+r),r*6.23f,3.47f,age-.016f*i,1.36f,charge,433+i,21,{.756f,.949f,1.23f});
            }
            float reach=ss(.137f,.317f,age);
            discharge(eye+Y,lerp(eye+Y,d.r.hand(),reach),.051f,.91f,638,t,8,charge);
            V center=eye+Y*.87f;
            look.light(center,hue(-1),10.14f,.743f*charge);
            gleam(center,-1,4.79f,.681f*charge,.17f,.393f);
            halo(center,-1,5.417f,.293f*charge);
        }
        if(power>.02f){
            for(int s:{-1,1}){
                V tip=m.wing(s,.975f);
                V antenna=m.horn(s);
                V target=eye+V{s*6.29f,3.829f,-1.9f};
                discharge(tip,target,.023f,1.21f,933+s,t,4,power*.77f);
                V tail=m.world(m.streamer(s,.53f));
                discharge(tail,tip,.017f,.549f,211+132*s,t,4,power*.863f);
                V start=m.wing(s,.257f,.143f);
                float flash=d.h(392.43,393.14,393.894);
                discharge(antenna,start,.013f,.373f,97+27*s,t,4,power);
                glowBurst(antenna,flash);
                scald(tip,-m.root.z,-m.root.z*4.266f,3.17f,age-.519f,1.21f,power*.938f,
                      3162+s,37,{.89f,1.04f,1.26f});
            }
            // Ballistic spray leaving the hollow in the cloud floor. Each
            // drop keeps the angular speed of the parcel it came from.
            for(int j=0;j<588;j++){
                Rand rd(j*1713+101);
                V radial=hor(rd.f()*TAU);
                float r=rd.range(.57f,6.1f),time=age-rd.range(.086f,.536f);
                if(time<0)continue;
                V v=Y*rd.range(9.57f,29.9f)+radial*rd.range(1.1f,6.319f)+cross(radial,Y)*rd.range(1.2f,7.64f);
                V q=eye+radial*r+v*time-Y*9.291f*sq(time);
                if(q.y<eye.y)continue;
                float w=rd.range(.009f,.076f)*power;
                if(j%6==0)diamondSpark(q,unit(v)*w*2.1f,w*.717f,-1,.593f);
                else drop(q,w,v-Y*18.57f*time,rd.range(.48f,.91f));
            }
            scald(eye,Y,Y*2.717f,8.83f,age,2.03f,.279f*power,197,97,{.429f,.947f,1.31f});
            look.light(m.root.o-m.root.z*4.7f,light(-1),8.f,power*.76f);
        }
        float wink=d.h(392.213,392.519,393.17);
        if(wink>.0f){
            for(int s:{-1,1}){
                V iris=m.eye(s);
                V normal=m.root(m.gazeAt(s).z);
                gleam(iris+normal*.046f,-1,.479f,.69f*wink,.127f,.293f);
                look.light(iris+normal*.371f,light(-1),.571f,.433f*wink);
            }
        }
        if(b>394.861f){
            float dt=t-music.sec(395);
            float fade=d.w(394.901,395.012,395.409,396.344);
            if(fade>.001f){
                V o=moonDeck(m);
                for(int s:{1,-1}){
                    V boot=d.r.foot(s>0);
                    for(int j=0;j<4;j++){

                        V p=m.wing(s,.034f+.026f*j,.174f+.137f*j);
                        discharge(boot,p,.0031f,.096f,713+j*11+s,t,2,.764f*fade);
                        float after=dt-.054f*j;
                        if(after>0){
                            V start=o+m.root(.25f*s,.031f,.359f*s);
                            scald(start,m.root.y,m.root({s*.57f,.027f,-1.04f}),.479f,after,.49f,.48f,1071+j+s,12,{.736f,1.059f,1.143f});
                        }
                    }
                    for(int j=0;j<91;j++){
                        Rand rd(91*j+8347+s);
                        float a=dt-rd.range(-.037f,.087f);
                        if(a<=0)continue;
                        V v=hor(rd.f()*TAU)*rd.range(.7f,2.79f)+Y*rd.range(1.1f,4.61f);
                        V p=o+m.root(V{.236f*s,.012f,.341f*s}+v*a-Y*(11.3f*a*a)-Z*(a*a*1.62f));
                        drop(p,rd.range(.002f,.021f)*fade,m.root(v-Y*(22*a)),rd.f());
                    }
                }
                float pin=d.w(395.041,395.17,395.391,395.689);
                V palm=d.r.hand();
                gleam(palm,-1,.53f,.931f*pin,.43f,.621f);
                look.light(palm+m.root.y*.071f,light(-1),.611f,.51f*pin);
                if(pin>.021f)dendrite(Frame(palm-m.root.y*.026f,m.root.yaw(.23f)),.391f,pin,.073f);
            }
        }
    }
    void glowBurst(V o,float f){
        gleam(o,-1,1.616f,f*.9f,-.246f,.31f);
        halo(o,-1,1.21f,f*.61f);
    }
    void slipstream(){
        float show=ss(2.716f,9.114f,cam.height(m.root.o));
        if(show<.006f)return;
        float gain=show*d.s(391.87f,393.51f)*(.577f+.214f*m.voice+.17f*m.spark)*d.s(501.689f,499.17f);
        if(gain<.02f)return;
        constexpr int N=17;
        array<Manta,N> sequence;
        float duration=1.426f+.326f*m.voice;
        for(int j=0;j<N;j++)sequence[j]=moonray(b-duration*j/(N-1));
        for(int s:{-1,1}){
            for(int j=0;j<5;j++){
                array<V,N> coords;
                float seed=j*17.461f+s*57.615f;
                for(int k=0;k<N;k++){
                    const Manta& q=sequence[k];
                    V base=j<=2?q.wing(s,.986f-.053f*j,.583f+.13f*j)
                              :q.world(q.streamer(j==3?s:0,.993f));
                    float u=k/float(N-1);
                    coords[k]=base+Y*(.17f*u*(1+wave(1.82f*u+t+seed)))+q.root.x*(s*u*.319f);
                }
                auto path=[&](float u){return through(coords,u*(.946f+.054f*wave(seed)));};
                auto width=[&](float u){
                    float w=j==0?.106f:j==3?.068f:.026f;
                    return w*pwr(arc(u),.61f)*(1.19f-u*.523f);
                };
                if(j!=4||s==1){
                    if(j==0||j==3)ribbon(path,width,-1,seed,3,gain,44);
                    quill(path,(.031f-.0027f*j)*gain,-1,1.36f,47);
                }
                if(j%2==0)for(int z=0;z<62;z++){
                    Rand rd(38291+j*131+s*774+z*103);
                    float u=fract(rd.f()+t*rd.range(1.47f,2.83f));
                    V a=path(u);
                    float w=rd.range(.0087f,.051f)*gain*arc(u);
                    V v=rd.box()*1.97f-m.root.z*3;
                    V dropAt=a+rd.box()*(.137f+.69f*u)-Y*(.97f*u*u);
                    if(z%4==0)diamondSpark(dropAt,v*w,w*.786f,-1,.79f);
                    else drop(dropAt,w,v,.396f+rd.f()*.44f);
                }
            }
            V tip=m.wing(s,.977f);
            glowBurst(tip,.56f*gain);
            V free=tip-m.root.z*(.516f+3.409f*gain)+m.root.x*(.31f*s);
            float crack=gain*ss(-.04f,.827f,wave(t*2.4f+s*.213f));
            if(crack>.013f)discharge(tip,free,.0237f,.466f,712+s*64,t,4,crack);
        }
    }
    struct Ember{
        int j,s;
        float depart,pass,seed;
        V start,via,crossing,velocity;
        bool catchIt;
        Ember(int i):j(i),s(j%2?-1:1),seed(j*1.79f+.241f),catchIt(i==6){
            depart=j<3?399+.114f*j:j<6?400+.083f*(j-3):400.379f;
            pass=j<3?400.976f+.211f*j:j<6?401.814f+.206f*(j-3):403;
            Phoenix p=sunbird(depart);
            Manta r=moonray(pass);
            start=p.vane(s,catchIt?.386f:.931f-.153f*(j%3),.761f);
            float across=(j%3-1)*3.4f;
            float h=(j%2?-1:1)*((j%2?3.9f:4.36f)+.611f*wave(seed));
            crossing=catchIt?r.brow():r.root.at(across,h,.944f);

            V dir=unit(crossing-start);
            // Split above and below the path of flight. The last plume
            // banks back into the disc and is grounded by the rider.
            velocity=unit(dir+V{.083f*wave(seed),-.21f,.27f})*(7.79f+1.731f*wave(seed));
            via=start+dir*(len(crossing-start)*.31f)+p.root({s*1.67f,2.3f,-1.891f});
            if(catchIt)via+=V{.116f,3.727f,-3.14f};
        }
        V at(float b)const{
            float t=(b-depart)/(pass-depart);
            if(t<0)return start;
            if(t>=1){
                if(catchIt)return crossing;
                float a=b-pass;
                return crossing+velocity*a-Y*(.963f*a*a);
            }
            return bez(start,via,crossing-velocity*((pass-depart)*.331f),crossing,t);
        }
    };
    void plumeFlight(){
        if(b<397.93f||b>404.236f)return;
        if(b<400.64f){
            float k=d.w(398.093,398.779,399.999,400.53);
            for(int s:{-1,1}){
                auto& r=d.l;
                V o=r.hand(s>0);
                float wing=d.w(398.393,399.081,400.137,400.573);
                float shoot=d.h(398.47,399,399.34)+d.h(399.781,400.04,400.349);
                auto path=[&](float q){
                    V loc=p.helm(s,q*.87f);
                    float u=ss(0,.31f,q);
                    return lerp(o,loc+p.root.y*.357f,u)+p.root.z*(.116f*wave(q*1.47f+t));
                };
                quill(path,.039f*wing,1,1.4f,49);
                V f=r.arms[r.pl.hand(s>0)].tip.y;
                if(k>.004f){
                    lamplight(o+f*.07f,.124f*k,t,f,.51f+.31f*shoot);
                    halo(o,1,.461f,k*.627f);
                    gleam(o,1,.874f,shoot*.726f,.061f);
                    motes(o,-p.root.y*.361f-p.root.z*.544f,1,.399f,.671f*k,137+s,37);
                }
            }
        }
        for(int j=0;j<=6;j++){
            Ember c(j);
            bool caught=c.catchIt;
            float fade=caught?403.039f:c.pass+1.29f;
            float k=d.w(c.depart-.117f,c.depart+.074f,caught?402.96f:c.pass+.403f,fade);
            if(k<.006f)continue;
            float strength=caught?1.41f:1.03f;
            float age=max(.0f,b-c.depart);
            V o=c.at(b);
            V axis=unit(c.at(b+.033f)-c.at(b-.033f),c.velocity);
            float cover=ss(.34f,2.13f,cam.dist(o));
            V normal=unit(cross(axis,Y),X);
            Ax a=facing(axis,normal).roll(c.seed+t*(.731f+.479f*wave(c.seed)));
            float w=cover*k*strength;
            float length=(1.691f+.471f*wave(c.seed))*w;
            // Golden centre ridge with serrations, translucent hot edges,
            // a curved spine and a shedding, slightly cooler tail.
            auto spine=[&](float v){
                float shift=.151f*wave(c.seed+v*.714f+1.381f*t)*w;
                return o+axis*(length*(v-1))+a.y*(shift*arc(v));
            };
            if(cover>.004f){
                LayerScope l(MAGIC);InkGroup ink(-1);
                grid(8,27,FEATHER,[&](float u,float v){
                    float x=2*u-1;
                    float rip=.89f+.124f*wave(v*12.87f+u*.74f);
                    float radius=w*(.316f-.136f*v)*pwr(arc(v),.612f);
                    V q=spine(v)+a.x*(radius*x*rip)+a.y*(.273f*radius*(1-x*x))+a.z*(radius*fabsf(x)*.46f);
                    V col=lerp(Celestial::scarlet,Celestial::lemon,v);
                    return Pt{q,col,1,0,c.seed};
                });
                quill(spine,.044f*w,0,1.697f);
                gleam(o,1,1.07f*strength,.619f*k,.193f,.337f);
                halo(o,1,.891f*w,.631f*k);
            }
            float cutoff=min(age,.879f+.16f*wave(c.seed));
            auto trail=[&](float v){return c.at(b-cutoff*v);};
            if(cutoff>.046f){
                ribbon(trail,[&](float v){return .18f*strength*pwr(arc(v),.667f);},
                       1,c.seed,4,.916f*k,43);
                quill(trail,.0541f*k,1,1.51f);
                for(int z=0;z<86;z++){
                    Rand rd(797*j+z*83+716);
                    float v=fract(3.974f*t+rd.f());
                    float r=rd.range(.014f,.19f)+v*.47f;
                    V q=trail(v)+crossSect(a,rd.f())*r;
                    float radius=rd.range(.002f,.041f)*arc(v)*k;
                    diamondSpark(q,axis*radius*rd.range(2,9),radius,1,.713f);
                }
            }
            if(caught||age<.391f)look.light(o,light(1),1.869f,.932f*k);
        }
    }
    void reprise(){
        if(b<402.66f||b>409.133f)return;
        if(b>404.187f&&b<405.9f){
            float show=d.w(404.187,405.05,405.47,405.83);
            V tip=p.wake(1,.819f);
            for(int j=0;j<33;j++){
                Rand rd(8183+313*j);
                float v=rd.range(.71f,.856f);
                float k=ss(.613f,.83f,v);
                V stem=p.wake(1,v);
                V a=unit(p.root(rd.sym(),rd.range(.03f,1.0f),rd.range(-1.1f,.1f)));
                float z=show*k*rd.range(.041f,.233f);
                flake(stem+a*.061f,a*z,z*rd.range(.173f,.73f),-1,rd.f()*6);
                if(j%5==0)gleam(stem,-1,.397f,k*show,.137f);
            }
            V high=p.root.y*1.13f+tip;
            look.light(high,light(-1),2.217f,show*.576f);
        }
        V gather=m.brow(),jaw=m.cleft(),ember=p.wake(1,.819f);
        float power=d.w(402.84,403.017,404.649,405.33);
        if(power>.007f){
            float w=d.s(403.236,404.48);
            V point=lerp(gather,jaw,w);
            V palm=d.r.hand();
            float isolate=ss(.79f,2.433f,cam.height(palm));
            discharge(palm,point,.017f,.283f,301,t,4,power*(.46f+.54f*isolate));
            look.light(palm,light(-1),.847f,.781f*power);
            gleam(palm,-1,.538f,power*.78f,.164f);
            for(int i:{-1,1}){
                V opening=m.horn(i);
                discharge(opening,point,.034f,.36f,142+i,t,4,power);
                discharge(m.wing(i,.731f),opening,.021f,.617f,43+i,t,3,power);
                V seed=opening-m.root.y*.043f;
                gleam(seed,-1,1.34f,power,.14f,.32f);
            }
            float color=d.s(403.069,403.624);
            halo(point,1,1.379f,power*(1-color));
            halo(point,-1,1.611f,power*color);
            motes(point,-m.root.z*1.73f,-1,1.49f,power,6.51f,131);
            scald(gather,m.root.y,-m.root.z*3.471f,1.63f,t-music.sec(403),.657f,.743f,171,63);
            look.light(point+Y*.31f,lerp(light(1),hue(-1),color),2.741f,power);
        }
        float send=d.w(404.453,404.72,405.62,406.066);
        if(send>.002f){
            float advance=d.u(404.481,405.49);
            V connection=lerp(m.horn(-1),jaw,.757f);
            V meet=lerp(connection,ember,advance);
            V crest=lerp(connection,meet,.64f)+Y*arc(advance)*.713f;
            float body=.025f+.046f*d.h(405.271,405.54,405.84);
            discharge(connection,crest,body,.74f,918,t,7,send);
            discharge(crest,meet,body,.599f,582,t,5,send);
            discharge(m.horn(1),crest,.023f,.541f,463,t,5,send*.793f);
            gleam(meet,-1,1.636f,send,-.196f,.49f);
            halo(meet,-1,.861f,send*.61f);
            look.light(meet,light(-1),2.773f,.873f*send);
        }
        float t0=music.sec(405.5f);
        float age=t-t0;
        if(age>-.041f){
            float shock=d.w(405.413,405.51,405.917,407.814);
            for(int s:{-1,1}){
                V join=p.wake(s*.31f,.214f);
                V head=p.helm(s,.91f);
                discharge(ember,join,.024f,.37f,71+s,t,3,shock);
                discharge(join,head,.021f,.541f,312+s,t,4,shock);
                float scorch=d.h(405.481,405.731,406.781);
                gleam(head,-1,1.417f,scorch,.19f);
            }
            V contact=brokenTail(405.5);
            V normal=sunbird(405.5f).root.y;
            scald(contact,normal,Y*2.63f,3.617f,age,1.044f,.841f,1714,71);
            shatter(contact,normal,-1,age,1.36f,4126,1.33f,131);
            float blink=ss(406.41,405.53,b);
            halo(ember,1,1.919f,.57f*blink);
            halo(ember,-1,1.284f,.791f*blink);
            if(shock>.011f)look.light(p.perch()+p.root.y*1.331f,light(-1),3.87f,.611f*shock);
        }
    }
    void draw(){
        arrival();slipstream();plumeFlight();reprise();
    }
};
}
