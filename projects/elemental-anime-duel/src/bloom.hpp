#pragma once
#include "chord.hpp"
namespace FX {
inline void linkedLight(const Duo& d){
    float b=d.b;
    float link=d.w(324.875f,325.31f,332.779f,333.341f);
    if(link>.002f){
        V p=d.point(MEET),ax=unit(d.r.core()-d.l.core(),X);
        float force=d.w(326.51f,327.419f,331.713f,332.698f);
        float radius=.117f+.054f*force+.013f*wave(b);
        float heat=.71f+.19f*film.hit;
        gleam(p,0,radius*2.117f,.94f*link,0,.76f);
        halo(p,0,.383f,link*.468f);
        look.light(p,light(0),.847f,.61f*link);
        for(int s:{-1,1}){
            float phase=film.anim*.879f+.25f*s;
            shell(p,unit(ax+Y*.57f),s,radius,.007f,link*.91f,phase,.434f,.0f);
            V t=p+ax*float(s)*.061f;
            motes(t,-ax*s+Y*.47f,s,.288f,link*heat,s*1.412f,45);
            if(force<.01f)continue;
            float scale=force*(.67f+.32f*film.amp);
            auto trace=[&](float u){
                float c=lerp(b,max(326.31f,b-1.17f),u);
                V q=Y*holdY(c);
                Ax a=basis(bearingWheel(c)*DEG).roll(windmill(c)*DEG);
                q+=a(-.651f*s,-.149f,-.36f);
                float w=u*1.17f-b*.19f;
                q+=a(0,.264f*wave(w),.37f*cosw(w))*u;
                return q;
            };
            float seed=2.67f+s;
            ribbon(trace,[](float u){return .113f*pwr(arc(u),.651f);},s,seed,3,scale,38);
            quill([&](float u){return trace(u)-ax*.143f*s;},.012f*scale,s,1.11f,29);
        }
    }
}
inline void rosette(const Duo& d){
    float k=d.w(332.466f,333.4f,336.93f,339.5f);
    if(k<.003f)return;
    float age=film.t-music.sec(335);
    float open=ss(-.089f,.14f,age);
    float shining=ss(-.331f,.124f,age)*ss(1.831f,.237f,age);
    float clock=film.anim;
    V center=Y*(.063f+min(.0f,plunge(d.b)));
    V pupil=Y*(-1.31f+.21f*wave(clock));
    LayerScope layer(MAGIC);
    InkGroup ink(-1);
    if(age>-.045f){
        V dark=rgb(0x221138);
        float radius=1.96f+.449f*cosw(age*1.27f);
        rod(pupil-Y*.61f,pupil,radius,radius*.96f,dark,PLAIN,81);
        for(int i=0;i<8;i++){
            float offset=float(i)/8;
            int s=i%2?1:-1;
            float phase=offset+.317f*age;
            auto path=[&](float u){
                float w=phase-.281f*u;
                float r=1.873f+3.097f*u+.33f*wave(u*1.676f+offset);
                V v=hor(TAU*w);
                return pupil+r*v+Y*(.451f+.53f*cosw(w*3));
            };
            ribbon(path,[](float u){return .514f*pwr(arc(u),.49f);},s,2.477f+i,4,shining,41);
            quill([&](float u){return path(u)*1.11f+Y*.48f;},.066f*shining,s,1.391f,49);
            look.light(path(.61f),hue(s),4.29f,.893f*shining);
        }
        float power=.719f*shining;
        wheel(pupil+Y*.73f,Y,radius,0,power,clock*.46f,1.61f);
        gleam(pupil+Y*1.f,0,6.73f,power,.07f,.57f);
        halo(pupil+Y*1.04f,0,6.89f,power*.73f);
    }
    for(int s:{-1,1}){
        float start=film.anim*.139f+(s==1?0:.5f);
        shell(center+Y*.046f,Y,s,2.127f+.644f*open,.021f,k,start,.513f,.006f,98);
        shell(center+Y*.092f,Y,s,3.657f,.008f,k,start*.377f,.84f,.16f,122);
        if(shining<.02f)continue;
        float life=shining*k;
        V root=center+Y*.21f;
        shatter(root,Y,s,age,2.61f,1972+s,1.544f,248,.906f);
        for(int j=0;j<16;j++){
            float phase=float(j)/16;
            float rot=phase+.173f*age+.0121f*s;
            V n=hor(TAU*rot),bin=cross(Y,n);
            float lookUp=1.491f+.54f*wave(phase*4+.3f*age);
            auto feather=[&](float u){
                float w=u*.5f;
                float r=(3.641f+u*4.41f)*(.73f+.37f*open);
                float spread=.74f*sq(u)+.28f*wave(u+.78f);
                float h=.013f+open*(.52f+u*lookUp+age*1.61f);
                return n*r+bin*(spread*s+1.51f*wave(w)-.62f)+Y*h;
            };
            quill(feather,.082f*life,s,1.17f,23);
            auto tree=[&](float u){return feather(u)+unit(feather(u))*.213f-Y*.249f;};
            quill(tree,.023f*life,s,1.423f,29);
            V a=feather(.627f);
            gleam(a,s,1.21f,.62f*life,.261f);
            motes(a,n*.671f+Y*.73f,s,1.67f,.86f*life,2.074f+j+s*.341f,21);
        }
    }
    float spread=d.w(334.356f,334.506f,335.626f,336.83f);
    if(spread>.01f){
        for(int j=0;j<4;j++){
            float age=film.t-music.sec(334.481f+.241f*j);
            float w=ss(.0f,.671f,age);
            float f=ss(.711f,.146f,age)*ss(-.016f,.046f,age);
            shell(center+Y*(.07f+.316f*j),Y,j%2?1:-1,.41f+14.37f*w,.046f,f,0,.994f,.039f,162);
        }
    }
}
inline void launched(const Duo& d){
    float b=d.b;
    if(b<324.673f||b>343.2f)return;
    linkedLight(d);
    rosette(d);
    float detonate=d.w(334.62f,334.98f,336.76f,338.63f);
    float speed=d.w(334.986f,335.611f,340.96f,342.04f);
    for(int side:{1,-1}){
        auto& r=side==1?d.l:d.r;
        if(detonate>.017f){
            V p=r.core();
            V start=p-Y*.18f;
            float phase=film.anim*1.16f+side*.33f;
            float length=min(2.41f,max(.04f,b-335.069f));
            auto streamer=[&](float u,float offset){
                float q=max(335.f,b-length*u);
                V at=basis(reentry(q)*DEG)(rider(side<0,q))+Y*.677f;
                V v=hor(TAU*(phase-u*.671f+offset))*(.14f+.61f*u);
                return lerp(start,at+v*u,ss(.0f,.249f,u));
            };
            float weight=.91f*detonate;
            for(int i=0;i<6;i++){
                float a=i/6.f;
                auto path=[&](float u){return streamer(u,a);};
                if(i<2)ribbon(path,[&](float u){return (.119f+.29f*u)*sqrtf(arc(u));},side,4.922f+i*side,7,weight,57);
                else quill(path,.073f*weight,side,1.33f,53);
            }
            halo(p,side,1.4f,.417f*detonate);
            motes(start,-Y*1.26f,side,1.99f,.85f*detonate,1.41f+side,129);
            look.light(start-Y*.317f,hue(side),2.146f,.491f*detonate);
        }
    }
    if(speed>.017f){
        float height=cam.height(d.center());
        float life=speed*ss(.84f,3.997f,height);
        Rand rd(8181);
        for(int j=0;j<464;j++){
            float k=fract(rd.f()+film.anim*rd.range(.32f,1.17f));
            float radius=rd.range(1.48f,7.78f);
            V o=d.center()+hor(TAU*rd.f())*radius+Y*(.5f-k)*11.17f;
            int side=j%3==0?1:j%3==1?-1:0;
            float intensity=rd.range(.15f,.86f)*life*arc(k);
            float speed=rd.range(.031f,.732f);
            float w=rd.range(.0021f,.0243f);
            if(cam.dist(o)<.68f)continue;
            LayerScope l(LIGHTS);
            streak(o,Y*speed,w,light(side),.78f*intensity,PARTICLE,.284f,.43f);
            if(j%8==1)gleam(o,side,w*16,intensity,.03f);
        }
    }
}
}
