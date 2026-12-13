#pragma once
#include "collapse.hpp"
namespace FX::Almanac {
struct Daybreak{
    const Duo& d;
    float t,b;
    Frame dial;
    V axis=unit({.046f,.241f,-1.f});
    V heart=V{-.14f,16.911f,28.17f}+axis*98.f;
    Daybreak(const Duo& d):d(d),t(d.sec),b(d.b),dial(calendar(b)){}
    void kindle(int s){
        float life=d.w(495.413,496.526,497.236,497.837);
        if(life<.002f)return;
        auto& r=s>0?d.l:d.r;
        auto arm=r.arms[r.pl.lead];
        V wrist=r.hand();
        float store=d.h(495.717,497.017,497.751);
        Ax k=facing(wrist-arm.b);
        for(int i=0;i<5;++i){
            float phase=i*.2f-.613f*t+.11f*s;
            auto path=[&](float u){
                V p=bez(wrist+arm.tip.z*.036f,arm.c,arm.b,arm.a,u);
                float w=.047f+.026f*arc(u)+.042f*u;
                return p+crossSect(k,phase+u*.591f)*w*(.711f+life*.467f);
            };
            auto stretch=[&](float u){return path(u*(.51f+.361f*store));};
            if(i==0||i==3)ribbon(stretch,[&](float u){return (.0037f+.011f*store)*arc(u);},s,312.f+s*.6f+i,2,life,19);
            quill(stretch,.0039f*life,s,1.181f,31);
        }
        float heat=.139f+.186f*store;
        halo(wrist,s,heat,.549f*life,.063f);
        motes(wrist,axis+.39f*Y,s,.397f,life,9.317f*s,34);
        look.light(wrist+arm.tip.z*.076f,light(s),heat*1.564f,.876f*life);
    }
    // Two legs in the trajectory. The first rising attack gives each
    // guardian a wake from the fighter's palm. On the pickup the beak
    // and the brow lead a second, much faster arc to the same point.
    void relay(int s,bool toSun){
        float start=toSun?498.049f:496.944f;
        float end=toSun?498.976f:498.154f;
        float lag=toSun?.891f:.704f;
        if(b<start||b>end+lag)return;
        auto& r=s>0?d.l:d.r;
        V head=s>0?sunbird(b).beak():moonray(b).brow();
        V root=s>0?sunbird(b).root.o:moonray(b).root.o;
        V source=toSun?head:r.hand();
        V target=toSun?heart:root;
        V h=toSun?source+V{16.11f*-s,13.71f,-17}:source+V{-.577f*s,4.173f,-1.451f};
        V a=toSun?heart+V{16.317f*-s,-9.71f,-2.316f}:root+V{.447f*s,2.41f,11.97f};
        float front=ramp(start,end,b),rear=ramp(end-.096f,end+lag,b);
        float life=d.w(start,start+.216f,end+.117f,end+lag);
        float radius=toSun?1.06f:.159f;
        auto track=[&](float u){
            float v=lerp(front,rear,u);
            return bez(source,h,a,target,v);
        };
        auto frame=[&](float u){
            float v=lerp(front,rear,u);
            V a1=lerp(h-source,a-h,v),a2=lerp(a-h,target-a,v);
            return facing(lerp(a1,a2,v),X);
        };
        auto thickness=[&](float u){
            float v=lerp(front,rear,u);
            return radius*pwr(arc(u),.387f)*(.311f+.976f*pwr(v,.657f))*(1.06f-u*.573f);
        };
        ribbon(track,thickness,s,19.457f+s,6,life,73);
        for(int i=0;i<7;i++){
            float phase=i/7.f-.94f*t+s*.359f;
            auto path=[&](float u){
                float v=lerp(front,rear,u);
                float rot=phase+s*v*(1.337f+.073f*i)+.073f*wave(2*v+phase);
                float w=radius*arc(u)*life*(1.47f+.331f*i)*(.396f+v);
                return track(u)+crossSect(frame(u),rot)*w;
            };
            if(i%3==0)ribbon(path,[&](float u){return thickness(u)*.207f;},s,7.49f*i+s,2,life,73);
            quill(path,radius*life*(i%3?.069f:.133f),s,1.53f,71);
        }
        V lead=track(0);
        float tip=life*ss(end+.17f,end-.011f,b);
        if(tip>.001f){
            float fire=tip*(.43f+.67f*front);
            gleam(lead,s,radius*7.029f,.831f*fire,.117f*s,.491f);
            halo(lead,s,radius*5.17f,.71f*fire);
            motes(lead,-frame(0).z,s,radius*4.971f,fire,19.17f+s,79);
        }
        Rand rd(7321+s*127);
        for(int i=0;i<141;i++){
            float u=fract(rd.f()+t*rd.range(.331f,1.717f));
            float phi=rd.f();
            Ax q=frame(u);
            V m=crossSect(q,phi+u*.44f);
            float z=radius*life*arc(u)*rd.range(.019f,.094f);
            V p=track(u)+m*(thickness(u)*rd.range(1.5f,6.3f));
            if(s>0||i%3)diamondSpark(p,(q.z+m*.81f)*(z*rd.range(1.37f,4.641f)),z,s,.76f);
            else flake(p,q.z*z*1.76f,z,s,phi*TAU+t,1.316f);
        }
    }
    void mantles(){
        if(b<497.49f||b>501.847f)return;
        auto p=sunbird(b);
        auto m=moonray(b);
        float beat=d.h(497.69,498.183,498.716);
        float rest=d.h(499.244,500.709,501.734);
        for(int s:{1,-1}){
            V o=s>0?p.root.o:m.root.o;
            Ax r=s>0?p.root:m.root;
            halo(o-r.z*1.931f,s,7.12f,.741f*beat);
            for(int j=0;j<3;++j){
                float z=d.u(497.834f+j*.076f,498.731f+j*.083f);
                shell(o-r.z*z*6.71f,r.z,s,z*9.71f,.087f,.77f*arc(z),t*.14f+j*.391f,.734f,.069f,113);
            }
            for(int j:{-1,1}){
                V tip=s>0?p.vane(j,.931f,.876f):m.wing(j,.927f,.45f);
                gleam(tip,s,3.971f,.69f*beat,.391f*j);
                halo(tip,s,2.71f,.471f*beat);
            }
            float glow=rest*ss(500.1,500.627,b);
            gleam(o,s,7.441f*rest,.87f*glow,.31f*s,.739f);
            halo(o,s,3.17f,.276f*glow);
        }
    }
    void breakLight(){
        if(b<498.786f||b>501.91f)return;
        float k=d.h(498.787,499.107,499.859);
        float age=t-music.sec(498.98);
        auto front=facing(axis);
        gleam(heart,0,30.137f,k*.83f,.041f,.464f);
        for(int i=0;i<9;i++){
            float v=sat((age-.043f*i)/(.741f+.086f*i));
            float reach=7.17f+63.f*out(v);
            V at=heart-axis*(v*26.37f);
            int s=i%3==0?0:i%3==1?-1:1;
            shell(at,axis,s,reach,.319f,.791f*arc(v),.117f*t+i*.189f,.441f+.319f*wave(i*.71f),.027f,149);
        }
        if(age<0)return;
        Rand rd(791342);
        for(int i=0;i<693;i++){
            float pause=rd.range(.0f,.159f);
            float v=sat((age-pause)/rd.range(.73f,1.563f));
            float az=rd.f();
            float r=(.197f+out(v))*rd.range(17.f,63.f);
            V radial=crossSect(front,az-.023f*v);
            float z=arc(v)*rd.range(.029f,.169f);
            V p=heart+radial*r-axis*(v*rd.range(12.f,83.f));
            V kick=unit(radial*.793f-axis);
            if(i%5==0)flake(p,kick*z*rd.range(1.31f,3.17f),z,i%2?1:-1,az*TAU+3*t);
            else diamondSpark(p,kick*z*rd.range(1.97f,9.37f),z,i%4==0?0:i%2?1:-1,.69f);
        }
        // Pressure wave crossing the ring. Guide the eye back to the two
        // bodies with the little gold wave reflected from the inner lip.
        float z=d.u(499.023,500.749);
        float clock=t*.113f;
        V origin=dial.at(0,.19f,0);
        for(int i=0;i<7;i++){
            float start=clock+i*.144f;
            shell(origin,Y,i%2?0:-1,21.13f*out(z),.041f,.319f*arc(z),start,.156f,.016f,57);
        }
        look.light(origin+Y*2.438f,white(0),12.619f,.577f*arc(z));
    }
    void returning(){
        float settle=d.s(500.024,501.087);
        if(settle<.003f)return;
        // The last descending sparks orbit in real space and appear at
        // the same heights in the reverse angles.
        Rand rd(37819);
        for(int j=0;j<497;j++){
            float theta=rd.f();
            float speed=rd.range(.09f,.293f);
            float u=fract(rd.f()+speed*t);
            float x=theta+u*rd.range(-.32f,.31f);
            float w=rd.range(.46f,4.74f);
            float h=3.77f*(1-u)+.19f*wave(theta+u*.913f);
            V p=dial.at(hor(x*TAU)*w+V{-.587f,h,-.34f});
            float r=rd.range(.00077f,.0093f)*arc(u)*settle;
            V n=unit(V{.07f-.64f*wave(x),-1,.67f*cosw(x)});
            float scale=ss(.13f,1.31f,cam.dist(p));
            int hue=j%3==0?-1:j%3==1?1:0;
            if(j%7==0)gleam(p,hue,.114f,.46f*scale*arc(u),theta);
            if(j%11==0)flake(p,n*r*2.f,r*scale,hue,theta*TAU+u*7.43f);
            else diamondSpark(p,n*r*1.177f,r*scale*.613f,hue,.81f);
        }
    }
    void seed(){
        float arrival=d.s(502.57,503.637);
        if(arrival<.001f)return;
        V o=d.point(MEET);
        float h=.117f+.056f*d.s(504.183,505.573);
        float hover=.0077f*wave(1.141f*t);
        V end=o+Y*(h+hover);
        float release=d.s(504.263,505.467);
        auto lead=[&](int s){
            V p=(s>0?d.l.hand():d.r.hand())+Y*.059f;
            V mid=p+V{-.161f*s,.097f,.037f*s};
            return bez(p,mid,end+V{-.041f*s,.043f,.043f*s},end,d.s(503.339,504.277));
        };
        float size=arrival*(1+.371f*release);
        V heat=lead(1)-Y*(.043f*size),orb=lead(-1);
        lamplight(heat,size*.087f,t,Y*.89f+X*.057f,.491f);
        pearl(orb,size*.067f,t,.713f,unit(Y+V{.147f,.0f,-.061f}),.104f*d.h(503.883,504.261,504.651),.51f+.49f*d.s(503.67,504.161));
        float m=d.h(504.099,504.31,504.766);
        gleam(orb-Y*.013f+cam.ax.z*.064f,0,.146f,m*.331f,.21f,.769f);
        halo(orb+cam.ax.z*.059f,0,.169f,m*.126f);
        for(int s:{1,-1}){
            V pt=s>0?heat:orb;
            float turn=s*.37f*t;
            float life=arrival*(.429f+.61f*m);
            for(int j=0;j<2;j++){
                float spin=turn+j*.5f;
                Ax axis=Ax{}.pitch(.67f*s).roll(.71f*s);
                V n=axis.y;
                shell(pt,n,s,size*(.083f+j*.018f),.0017f,.57f*life,spin,.417f,.031f,63);
            }
        }
    }
    void draw(){
        if(b<495.37f)return;
        for(int side:{1,-1}){
            kindle(side);
            relay(side,false);
            relay(side,true);
        }
        mantles();
        breakLight();
        returning();
        seed();
    }
};
}
