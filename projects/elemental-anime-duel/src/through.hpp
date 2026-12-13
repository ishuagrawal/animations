#pragma once
#include "islets.hpp"
namespace FX {
// Seen from the far side. A circular pressure wave bowls outwards, while a
// second, much smaller wave follows each body into the sky.
struct Breach {
    const Duo& d;
    float t,h,r,e;
    V p;
    explicit Breach(const Duo& a):d(a),t(film.anim-music.sec(235)),p(launchPool){
        h=ss(-.093f,.317f,t)*ss(1.11f,.27f,t);
        r=3.17f+3.46f*out(ramp(-.09f,.92f,t));
        e=ss(1.07f,.44f,t);
    }
    float rim(float u){
        return 1+.052f*wave(u*7-.193f*t)+.026f*wave(u*13+t*.33f)+.019f*cosw(u*27-t*.68f)+.007f*wave(u*41+t*.77f);
    }
    V surface(float u,float v){
        float q=u+.067f*v+.097f*t;
        float edge=r*rim(q);
        V a=hor(TAU*u);
        float part=.61f-.25f*a.z+.314f*wave(q*4.0f)+.063f*wave(u*27-.71f*t);
        float ridge= .49f+.23f*wave(u*10+t*.25f)+.19f*wave(u*17-.19f*t)+.106f*wave(u*37+.81f*t)+.069f*wave(u*61);
        float lip=ss(.74f,1,v);
        float y= -1.56f*ss(.69f,.0f,v)+.067f*wave(v*4.21f-t*4.03f);
        y+=lip*(.17f+max(.03f,part)*sq(ridge)*3.41f*h);
        y+=h*.693f*pulse(.37f,.66f,.94f,v);
        float k=v-.082f*ss(.65f,.91f,v)+.231f*sq(lip)*h;
        return p+a*(edge*k*e)+Y*y;
    }
    void wall(){
        InkGroup id(-1);LayerScope m(MAGIC);
        grid(237,36,TIDAL,[&](float u,float v){
            return Pt{surface(u,v),V{.78f,.79f,.957f}*(.53f+.51f*v),1,5.3f,v};
        });
        // Hidden reverse, visible just as the camera lifts past the lip.
        grid(134,12,TIDAL,[&](float u,float v){
            V a=surface(u,1);
            float length=.41f+1.4f*pwr(.54f+.29f*wave(31*u)+.193f*wave(13*u),2.f);
            V b=p+hor(TAU*u+.27f*v)*(.79f*r)-Y*(length+3.37f*v);
            return Pt{lerp(a,b,v),V{.693f,.761f,.893f},1,1.6f,v};
        });
        for(int layer=0;layer<5;layer++){
            float f=fract(.86f*t+.2f*layer);
            float a=.06f+.92f*f;
            auto path=[&](float u){
                return surface(u,a+.021f*wave(9*u+.43f*t))+.041f*Y;
            };
            stroke(155,.017f*arc(f),light(-1)*(.51f+.27f*f),path,PLAIN);
        }
        Rand rd(37713);
        for(int i=0;i<89;i++){
            float u0=rd.f(),du=rd.range(.017f,.087f);
            float v0=rd.range(.82f,.981f);
            float amp=rd.range(.003f,.017f);
            auto f=[&](float v){
                float u=u0+du*v;
                V x=surface(u,v0+.01f*wave(u*3-t));
                return x+.056f*Y+hor(u*TAU)*.027f;
            };
            stroke(14,amp,white(-1)*rd.range(.51f,1.046f),f,PLAIN);
        }
        for(int i=0;i<620;i++){
            Rand g(6331+i*71);
            float a=t-g.range(-.049f,.24f);
            if(a<0)continue;
            float u=g.f();
            V radial=hor(TAU*u);
            V o=p+radial*g.range(2.43f,4.66f);
            V v=radial*g.range(1.3f,9.43f)+Y*g.range(.3f,12.1f)*(.811f-.297f*radial.z);
            V pos=o+v*a-Y*6.81f*sq(a);
            V vel=v-Y*13.62f*a;
            float w=g.range(.0037f,.052f)*pulse(0,.11f,1.f,a);
            if(i%4==1)flake(pos,vel*.0173f,w,-1,TAU*(a*1.7f+u));
            else{
                LayerScope l(LIGHTS);
                streak(pos,vel*g.range(.005f,.024f),w,white(-1),.87f,PARTICLE,.44f,.53f);
                if(i%7==3)gleam(pos,-1,w*8,.63f);
            }
        }
    }
    void jet(int side){
        float k=ss(-.035f,.113f,t)*ss(.74f,.36f,t);
        if(k<.004f)return;
        V top=(side==1?d.l:d.r).waist.o;
        V bottom=p-X*(1.09f*side)-Y*.23f;
        V pull=unit(bottom-top);
        top+=pull*.49f;
        // Momentum after separation. The separated jet climbs, curls and
        // drops away before the cut to the boots.
        V a=bottom+Y*4.16f-X*(side*.827f);
        V tip=lerp(top,V{side>0?-6.97f:4.877f,side>0?-1.14f:1.36f,.04f},ss(.327f,.65f,t));
        tip-=Y*sq(ss(.37f,.783f,t))*3.11f;
        V b=lerp(a,tip,.61f)+Y*1.783f-X*side*.47f;
        auto rail=[&](float v){return bez(bottom,a,b,tip,v);};
        auto f=[&](float v){return facing(rail(v+.001f)-rail(v-.001f),Z);};
        LayerScope l(MAGIC);InkGroup id(-1);
        auto surface=[&](float u,float v){
            float q=u+v*.637f-.611f*t;
            float w= (.377f+1.168f*sq(1-v))*pwr(1-v,.41f)*k;
            w*=1+.166f*wave(q*5)+.096f*wave(q*11+v*2)+.063f*cosw(q*17-v*3);
            return rail(v)+crossSect(f(v),u)*w;
        };
        grid(41,48,TIDAL,[&](float u,float v){
            return Pt{surface(u,v),lerp(V{.749f,.893f,.96f},side>0?V{1.147f,.64f,.63f}:white(side)*.873f,v),1,3.71f+side,v};
        });
        for(int j=0;j<8;j++){
            float q=j*.125f+t*.659f;
            auto braid=[&](float u){
                float v=1-u;
                V delta=surface(q-v*.421f,v)-rail(v);
                return rail(v)+delta*(1.27f+.43f*wave(q+.86f*v));
            };
            if(j%3==2||j==3)ribbon(braid,[](float u){return (.164f+.173f*u)*pwr(arc(u),.76f);},side,j*.78f,4,k,42);
            else quill(braid,.017f*k,-1,.713f);
        }
        Rand rd(91+side);
        for(int i=0;i<214;i++){
            float v=fract(t*rd.range(.93f,3.63f)+rd.f());
            V a=rail(v);
            V pos=a+(surface(rd.f(),v)-a)*rd.range(1.21f,2.71f);
            float w=rd.range(.004f,.037f)*k*arc(v);
            diamondSpark(pos,f(v).z*(rd.range(.039f,.336f)*k),w,i%3?-1:side,.51f);
        }
        V a1=(side==1?d.l:d.r).core();
        halo(a1,side,1.71f,k*.48f,.144f);
        look.light(a1+Y*.46f,hue(side),2.48f,k);
    }
    void draw(){
        if(d.b<234.86f||d.b>=236.411f)return;
        float flash=ss(.044f,-.062f,film.t-music.sec(235));
        look.flash+=flash*.81f;
        look.flashColor={.682f,1.03f,1.37f};
        look.radial+=.037f*flash;
        wall();
        for(int side:{1,-1})jet(side);
        float k=ss(-.038,.059,t)*ss(.461,.114,t);
        for(int i=0;i<4;i++){
            float s=t-.032f*i;
            if(s<0)continue;
            shell(p+Y*(.881f+i*.47f),Y,i%2?0:-1,2.17f+8.3f*out(s*2.18f),.019f+.026f*k,k,.291f*i,i==0?1.f:.687f,.024f);
        }
        if(t>-.023f)spume(p+Y*.471f,Y,1.74f+5.86f*out(t*3),8.61f,-1,.38f*k,{.736f,.917f,1.147f},981);
    }
};
}
