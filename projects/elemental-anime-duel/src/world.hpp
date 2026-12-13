#pragma once
#include "realms.hpp"
enum Setting { VOID, COURT, SKYREALM, DEEP, RUIN, CORONA };
struct Landscape {
    Setting setting=VOID,loaded=VOID;
    Mesh world;
    vector<Valley::Build::Lamp> lamps;
    bool update(){
        if(loaded==setting)return false;
        world.clear();LayerScope bank(world);Valley::Realms set;
        switch(setting){
            case COURT:set.shore();set.vista();break;
            case SKYREALM:set.cloudSea();break;
            case DEEP:set.reef();break;
            case RUIN:set.belfry();break;
            case CORONA:set.horizon();break;
            default:break;
        }
        lamps=std::move(set.lamps);
        loaded=setting;return true;
    }
} landscape;
void lake(){
    look.reflect=true;look.planeD=look.ground;
    LayerScope pen(OCEAN);
    float y=look.ground;
    float a=film.anim-music.sec(28.5f)-.049f;
    if(a>.0f&&a<3.27f&&!film.noFX){
        // An outward wave packet, followed by slower and shorter waves.
        grid(237,367,WATER,[&](float u,float v){
            float r=.046f*v*367;
            V radial=hor(TAU*u);
            float gap=6.93f*a/(1+.081f*a)-r;
            float near=ss(-1.21f,-.027f,gap)*ss(6.79f,.477f,gap);
            float strength=.103f*near*ss(.0f,.293f,a)*ss(3.27f,.62f,a)*ss(0,.713f,r);
            float q=gap+.083f*wave(4*u)+.071f*wave(11*u+.743f*a)+.043f*wave(19*u-.621f*a);
            float wavelet=cosf(q*(5.76f+.897f*q))+.26f*cosf(11.3f*q+.263f*wave(u*23.0f+a));
            float ridges=wavelet*strength*(.81f+.191f*wave(u*9));
            if(v>.999f)r=210.f;
            return Pt{radial*r+V{0,y+ridges,.108f},look.sea};
        },true);
    }else flat({-161,y,-161},{161,y,-161},{161,y,161},{-161,y,161},WATER,look.sea);
}
void lightCourt(){
    look.key=unit({-.51f,.61f,.43f});
    look.ambient=rgb(0xffebe4);look.fog=rgb(0x394278);
    look.fogDensity=.032f;look.skyPower=.98f;look.low=rgb(0xe66d7c);look.cloud=rgb(0x734483);look.high=rgb(0x080e2c);look.extra=.26f;
    look.shadowSize=8;
    look.sea=rgb(0x081832);look.bloom=.355;look.clouds=.28;look.fringe=.45;look.vignette=.49;
    look.sun=unit({.089f,.425f,-1});
    look.sunSize=.184f;look.eclipse=.924;
}

void lampGlow(){
    if(film.noFX)return;
    LayerScope light(LIGHTS);
    for(auto a:landscape.lamps){
        if(a.meridian&&film.b>496.914f)a.p=basis(.617f*ss(496.914f,499.816f,film.b))(a.p);
        V toward=unit(cam.eye-a.p);
        float light=.82f+.13f*wave(.73f*film.t+a.p.x)+.05f*wave(3.7f*film.t);
        V pos=a.p+toward*a.r*1.08f;
        sprite(pos,a.r*6.6f,a.r*6.6f,0,{1.32f,.33f,.065f},.26f*light,HAZE,1.3f);
        sprite(pos,a.r*3.1f,a.r*3.1f,0,{1,.54f,.19f},.25f*light,HAZE);
        sprite(pos,a.r*4.f,a.r*2.5f,.0f,{1,.78f,.28f},.32f*light,GLINT);
    }
}
void lightSky(){
    look.key=unit({-.47f,.61f,.36f});
    look.sun=unit({.052f,.22f,-1.f});
    look.eclipse=.963f;look.sunSize=.227f;
    look.fogDensity=.014f;look.skyPower=1.14f;look.stars=1.61f;look.cloudSea=1;
    look.fog=rgb(0x554382);look.low=rgb(0xff9165);look.high=rgb(0x0b113b);look.cloud=rgb(0xa94a84);
    look.ambient=rgb(0xffeeeb);look.shade=rgb(0x765b95);
    look.shadowSize=4;look.ground=-200;look.extra=.61f;
    look.bloom=.31f;look.fringe=.61f;look.clouds=.57f;look.vignette=.39f;
}
void lightBelfry(){
    float weather=ss(273,286,film.b)*ss(344,336,film.b);
    if(film.test)weather=.864f;
    look.key=unit({-.39f,.72f,.34f});
    look.sun=unit({.052f,.24f,-1.f});look.eclipse=.975f;
    look.sunSize=.206f;look.skyPower=1.12f;
    look.extra=.76f;look.storm=weather*.96f;look.shadowSize=7.7f;
    look.stars=.85f;look.clouds=.69f+.25f*weather;
    look.bloom=.331f;look.fringe=.54f;look.vignette=.45f;
    look.ambient=lerp(rgb(0xffeeeb),rgb(0xc4defe),weather);
    look.shade=lerp(rgb(0x765b95),rgb(0x4f478a),weather);
    look.cloudSea=1;look.cloudExtinction=1.217f;look.cloudHeight=-7.63f;
    look.ground=0;
    look.fog=lerp(rgb(0x554382),rgb(0x2a477a),weather);
    look.fogDensity=.029f;
    look.low=lerp(rgb(0xff9165),rgb(0x4589af),weather);
    look.high=rgb(0x080a24);
    look.cloud=lerp(rgb(0xa94a84),rgb(0x334279),weather);
}
void lightCorona(float b){
    float storm=ss(389.728f,397.61f,b)*ss(449.f,431.f,b);
    float wake=ss(342.f,349.f,b);
    float dusk=ss(431,452,b);
    look.key=unit({-.421f,.797f,.342f});look.sun=unit({.046f,.241f,-1});
    look.eclipse=.967f+.037f*dusk;look.sunSize=.213f+.047f*wake+.077f*dusk;
    look.shadowSize=14;look.fogBase=.017f;
    look.fogDensity=.0098f;look.ground=-195;look.skyPower=1.163f;
    look.stars=2.361f;look.clouds=.269f+.387f*storm;look.storm=storm*.923f;
    look.bloom=.329f;look.vignette=.431f;look.fringe=.439f;
    look.cloudSea=1;look.cloudHeight=-15.76f;look.cloudExtinction=1.19f;
    look.shade=lerp(rgb(0x8d5d93),rgb(0x47539c),storm);
    look.ambient=lerp(rgb(0xffede3),rgb(0xcceaff),storm);
    look.fog=lerp(rgb(0x64477c),rgb(0x284482),storm);
    look.high=lerp(rgb(0x17133a),rgb(0x080c32),storm);
    look.low=lerp(rgb(0xff9f69),rgb(0x54a7cd),storm);
    look.cloud=lerp(rgb(0xc34b7c),rgb(0x42559d),storm);
    look.extra=.942f;look.dawn=.627f;
    look.vault=1;look.haloPower=.54f+.18f*film.amp;look.aurora=.624f+.41f*storm;
    float black=ss(454.61,459.03,b);
    if(black>0){
        look.haloPower*=1-.531f*black;
        look.skyPower*=1-.21f*black;
        look.fog=lerp(look.fog,rgb(0x342957),black);
        look.low=lerp(look.low,rgb(0xea614d),black);
        look.high=lerp(look.high,rgb(0x100c2d),black);
        look.cloud=lerp(look.cloud,rgb(0x853e74),black);
        look.shade=lerp(look.shade,rgb(0x6e467c),black);
        look.shadowSize+=10.11f*band(459,460,465,467,b);
    }
    if(b>=497){
        // The same light reaches the upper sky, water vapour, faces and
        // enamel in that order. Dawn hangs in the air after the cutoff.
        float wipe=ss(498.891,500.747,b);
        float arcLight=ss(498.947,499.143,b)*ss(500.171,499.207,b);
        float dome=ss(499.176,501.259,b);
        float glint=ss(499.23,501.017,b);
        look.crack=.277f*ss(498.007,498.967,b)+.723f*ss(498.947,499.781,b);
        look.sunSize-=.229f*ss(499.039,500.79,b);
        look.stars*=1-.98f*wipe;
        look.key=unit(lerp(look.key,V{.27f,.79f,-.557f},glint));
        look.ambient=lerp(look.ambient,rgb(0xffefd5),glint);
        look.shade=lerp(look.shade,rgb(0x92689d),glint);
        look.haloPower+=arcLight*.141f+.11f*wipe;
        look.skyPower+=.167f*dome;
        look.clouds+=.189f*dome;
        look.high=lerp(look.high,rgb(0x158ad1),wipe);
        look.low=lerp(look.low,rgb(0xffbc66),wipe);
        look.cloud=lerp(look.cloud,rgb(0xff8567),dome);
        look.fog=lerp(look.fog,rgb(0xe3a5a7),dome);
        look.fogDensity+=.004f*dome;
        look.aurora*=1-.931f*wipe;
        look.dawn+=.373f*glint;
        look.flashColor={1.219f,.864f,.593f};
        look.flash+=.083f*arcLight;
        look.vignette-=.076f*dome;
        look.bloom+=.053f*arcLight-.157f*ss(499.117,499.51,b)+.09f*dome;
        look.fade=1-ss(505.833,506.944,b);
    }
}
void lightReef(){
    look.sun=unit({-.28f,.84f,-.57f});look.sunSize=.13f;look.eclipse=0;
    look.under=1;
    look.ambient=rgb(0xaeedff);look.shade=rgb(0x3b477f);
    look.key=unit({-.36f,.89f,.36f});look.fog=rgb(0x073267);look.low=rgb(0x087386);
    look.cloud=rgb(0x146581);look.high=rgb(0x031031);look.storm=.91f;
    look.fogDensity=.046;look.ground=-7;look.shadowSize=5;look.extra=.19f;
    look.grade={.998f,1.f,1.06f};look.bloom=.393f;look.fringe=.51f;look.vignette=.48f;
}
void mistBank(){
    LayerScope layer(TRANSLUCENT);
    Rand rand(64211);
    bool sky=landscape.setting==SKYREALM||landscape.setting==RUIN||landscape.setting==CORONA, water=landscape.setting==DEEP;
    if(!sky&&!water){
        for(int i=0;i<32;i++){
            float a=TAU*i/32;
            V o=hor(a)*rand.range(8.6f,23.f)+Y*rand.range(.18f,1.12f);
            V right=hor(a+PI*.5f);
            float width=rand.range(3.3f,9.1f),h=rand.range(.47f,2.32f);
            billboard(o+right*wave(.027f*film.t+i),right*width,Y*h,lerp(look.fog,look.low,.26f),.17f,MIST,i,0);
        }
        return;
    }
    for(int i=0;i<77;i++){
        float angle=TAU*i/77;
        V right=hor(angle+PI*.5f);
        float rho=rand.range(14.f,57.f),width=rand.range(6.3f,25.f);
        float y=rand.range(-17.f,5.f);
        float h=rand.range(2.6f,8.2f);
        V o=hor(angle)*rho+Y*y+right*(3.3f*wave(.006f*film.t+i));
        V c=water?look.fog:lerp(look.cloud,look.low,rand.range(.26f,.63f));
        billboard(o,right*width,Y*h,c,water?.112f:.179f,MIST,i*3.6f,0);
    }
}
void petals(){
    LayerScope layer(MAGIC);
    Rand rand(7781);
    bool sky=landscape.setting==SKYREALM;
    float t=film.anim;
    for(int i=0;i<(sky?260:682);i++){
        float a=rand.f(),b=rand.f(),h=rand.f(),rot=rand.f();
        float speed=rand.range(.012f,.056f);
        float y=8.4f*fract(h-t*.053f)+.163f*wave(a*9+t*.45f);
        float x=24.f*(fract(a+speed*t)-.5f);
        float z=20.f*(b-.5f)+.97f*wave(4*h+t*.19f);
        float r=rand.range(.012f,.047f);
        V at{x,y,z};
        if(sky)at.y-=3;
        if(i%3==0&&!sky){
            at.y=.009f+wave(rot*5+t*.51f)*.003f;
            at.x=20.f*(fract(a+t*.0019f)-.5f);
        }
        if(cam.dist(at)<.33f||y<0)continue;
        Ax f=basis(t*2+rot*TAU,i%3==0&&!sky?PI*.5f:t*4.9f+TAU*b,rot*9+t*1.3f);
        V c=lerp(rgb(0xf73462),rgb(0xffb197),a);
        V l=f.x*r,w=f.y*r*.48f;
        V base=at-l;
        V tip=at+l+f.z*r*.38f;
        V edge=at+l*.16f;
        quad({base,c*.52f},{edge-w,c},{tip,c*1.29f},{edge+w,c},SATIN);
    }
}
void fireflies(){
    LayerScope layer(LIGHTS);Rand rand(82913);
    bool sky=landscape.setting==SKYREALM;
    for(int j=0;j<478;j++){
        float v=rand.f(),h=rand.f(),b=rand.f(),rate=rand.f();
        float t=film.anim;
        V o={21*(v-.5f)+.7f*wave(.12f*t+h),8*fract(b+t*(.021f+.031f*rate))-.09f,24*(h-.5f)+1.2f*wave(.093f*t+b)};
        if(sky)o.y-=2;
        float k=rand.range(.004f,.029f);
        float alpha=.58f+.4f*wave(v*10+t*(.35f+.33f*rate));
        if(cam.dist(o)<.31f)continue;
        V c=j%5==0?V{.27f,.81f,.92f}:V{1.41f,.67f,.22f};
        sprite(o,k,k,0,c,alpha,PARTICLE,.23f,.78f);
        if(j%4==0)sprite(o,5*k,5*k,0,c,alpha*.22f,HAZE);
    }
}
void undercurrent(){
    LayerScope layer(MAGIC);
    Rand rand(63183);float t=film.anim;
    for(int j=0;j<9;j++){
        float phase=rand.f()*TAU;
        float speed=rand.range(.13f,.39f);
        float radius=rand.range(3.2f,12.8f);
        float y0=rand.range(-2.4f,4.7f);
        int s=rand.pick(2)?1:-1;
        for(int i=0;i<(j<3?28:14);i++){
            float angle=phase+t*s*speed/radius*5.8f+.69f*rand.sym();
            float w=rand.range(.057f,.224f);
            V v=hor(angle);
            V at=v*(radius+rand.sym())+Y*(y0+rand.sym()*.76f+.49f*sinf(angle*3+2.7f*t));
            if(cam.dist(at)<.27f)continue;
            V front=unit(cross(Y,v)*s+Y*.19f*cosf(angle*3+2.7f*t));
            Ax a=facing(front);
            V color=lerp(rgb(0x0e2572),rgb(0x37cebf),rand.f());
            float beat=wave(t*2.99f+.6f*j+float(i)*.377f);
            auto p=[&](float q){return at+a(sq(1-q)*w*.28f*beat,0,(q-.43f)*1.7f*w);};
            grid(7,9,SATIN,[&](float u,float b){
                float r=w*pwr(arc(b),.81f)*ss(-.13,.38,b);
                V o=p(b)+a(r*.13f*cosw(u),r*.26f*wave(u),0);
                return Pt{o,lerp(color,V{.14f,.74f,.86f},ss(.7f,.13f,b))};
            },true);
            V tail=p(0)-a.z*w*.51f+a.x*w*.29f*beat;
            for(int k:{-1,1}){
                tri({p(.27f),color},{tail+a.y*(w*.37f*k),look.ice},{tail+a.z*w*.21f,color},GLOW);
                tri({p(.8f),color},{p(.47f)+a(k*w*.26f,w*.21f,-w*.23f),look.ice},{p(.34f),color},SATIN);
            }
        }
    }
    LayerScope glow(LIGHTS);
    for(int i=0;i<920;i++){
        float k=rand.f(),b=rand.f();float y=fract(rand.f()+t*(.035f+.048f*b));
        V o={(k-.5f)*18+.312f*wave(y*2+k),y*15-6,(b-.5f)*18};
        float r=rand.range(.006f,.037f);
        if(cam.dist(o)<.29f)continue;
        if(i%5==0){
            sprite(o,r*2.37f,r*2.27f,0,{.27f,.74f,.91f},.57f,SHOCK,.22f);
            sprite(o+cam.ax(-r,r,.01f),r*.61f,r*.55f,0,{.72f,1,1},.95f,PARTICLE);
        }else sprite(o,r,r,0,{.46f,.86f,.91f},.64f,PARTICLE,.49f);
    }
}
void debris(){
    Rand rand(37843);
    LayerScope layer(LAND);
    float t=film.anim;
    for(int j=0;j<216;j++){
        float angle=rand.f()*TAU+t*rand.range(-.053f,.072f);
        float y=rand.range(-12.f,12.f);
        float rho=rand.range(6.2f,24.3f);
        float spin=rand.sym();
        float w=.032f+pwr(rand.f(),3)*.563f;
        V o=hor(angle)*rho+Y*(y+.85f*wave(t*.087f+angle));
        Ax a=basis(angle+t*.24f*spin,t*spin*.46f,y+t*.23f);
        float depth=cam.dist(o);if(depth<.72f)continue;
        V ndc=cam.project(o);
        float central=ss(.24f,.08f,fabsf(ndc.x-.5f))*ss(.34f,.13f,fabsf(ndc.y-.49f));
        float near=ss(cam.focus>0?cam.focus+1.43f:len(cam.eye-cam.aim)+1.29f,.0f,depth);
        w*=ss(.75f,3.86f,depth)*(1-.83f*central*ss(.72f,0.f,1-near));
        w=min(w,cam.height(o)*(.061f-.047f*central));
        if(w<.006f)continue;
        int count=5+j%4;
        for(int k=0;k<count;k++){
            float f=float(k)/count;
            V va=o+a(hor(TAU*f))*(w*(.54f+.73f*hashf(k+17*j)));
            V vb=o+a(hor(TAU*(f+1.f/count)))*(w*(.54f+.73f*hashf((k+1)%count+17*j)));
            V top=o+a.y*w*(.26f+.61f*spin)+a.x*w*.22f,bottom=o-a.y*w*(.37f+hashf(j*37));
            V c=Valley::rock;
            tri({va,c},{vb,c*.86f},{top,c*1.86f},ROCK);
            tri({va,c*.86f},{vb,c*.85f},{bottom,c*.62f},ROCK);
        }
    }
}
void starFalls(){
    LayerScope atmosphere(TRANSLUCENT);
    Rand scatter(16387);
    float t=film.anim;
    for(int j=0;j<47;j++){
        float k=scatter.range(51,108),a=scatter.f()*TAU;
        V o=hor(a)*k+Y*scatter.range(-15,37);
        if(o.z<0&&fabsf(o.x)<17.f)continue;
        float h=scatter.range(.331f,3.169f);
        V r={h*scatter.range(.51f,2.69f),h,h*scatter.range(.63f,1.31f)};
        if(r.x<2.346f||o.y<-4||cam.dist(o)<-9)continue;
        V n=-hor(a);
        V side=cross(n,Y),p=o+Y*r.y+n*.65f*len(r*n);
        Rand plume(j*617+33);
        for(int k=0;k<4;k++){
            float ph=plume.f();
            float L=plume.range(6.4f,11.2f)*h;
            float w=r.x*(k==0?.42f:plume.range(.11f,.31f));
            V q=p+side*(k==0?0.f:plume.sym()*.361f*r.x);
            auto curve=[&](float u,float v){
                V c=q+side*((u*2-1)*w*(.831f+.78f*v));
                c+=n*((.636f+.21f*ph)*h*(1-expf(-19*v)));
                c.y-=L*v;
                return c+X*(6.89f+ph)*sq(v)+side*(v*wave(v*.94f-t*.16f+ph)*.286f);
            };
            grid(6,22,CATARACT,[&](float u,float v){
                V col=lerp(rgb(0x85ccff),look.cloud,.12f+.66f*v);
                return Pt{curve(u,v),col,k?.561f:.76f,ph*411};
            });
            for(int i=0;i<7;i++){
                float x=fract(plume.f()+.469f*t);
                V c=curve(.5f,.329f+x*.616f)+plume.box()*w*(x+.491f);
                float rad=w*(1.161f+2.141f*x);
                sprite(c,rad,rad*1.16f,0,lerp(look.cloud,one,.371f),.229f*arc(x),MIST,j+ph);
            }
        }
    }
}
void ambience(){
    if(film.noFX||film.noWorld)return;
    mistBank();
    if(landscape.setting==DEEP){undercurrent();return;}
    if(landscape.setting==SKYREALM)debris();
    if(landscape.setting==CORONA){starFalls();return;}
    petals();
    fireflies();
}
