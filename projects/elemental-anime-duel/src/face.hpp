#pragma once
#include "geo.hpp"

struct Expression {
    float anger=.68f, wide=.02f, squint=0,blink=0;
    float mouth=.02f,teeth=.0f,smile=.0f,side=0;
    float gx=.0f,gy=.0f,flare=0,scar=0,wind=.1f,stress=.1f;
};
struct Palette {
    bool cool;
    V skin,cheek,ink,lip,brow,lash,hair,hairLo,hairHi,tip;
    V light,deep,main,dark,lining,gold,white,orb;
    Palette(bool blue):cool(blue){
        if(blue){
            skin=rgb(0xffe1d7);cheek=rgb(0xed908a);ink=rgb(0x2a162f);lip=rgb(0x752744);
            brow=rgb(0x433561);lash=rgb(0x140e31);
            hair=rgb(0xe4eafa);hairLo=rgb(0x7884bf);hairHi=rgb(0xffffff);tip=rgb(0x57e9ff);
            light=rgb(0x62efff);deep=rgb(0x332575);main=rgb(0x1e9ece);dark=rgb(0x131632);
            lining=rgb(0x5f48aa);gold=rgb(0xffcf82);white=rgb(0xeffafa);orb={.12f,1.09f,1.44f};
        }else{
            skin=rgb(0xffc798);cheek=rgb(0xdb644b);ink=rgb(0x311028);lip=rgb(0x7a2a27);
            brow=rgb(0x271325);lash=rgb(0x1b0b1b);
            hair=rgb(0x3b162c);hairLo=rgb(0x110f23);hairHi=rgb(0x96263c);tip=rgb(0xff5526);
            light=rgb(0xffaa3d);deep=rgb(0x881338);main=rgb(0xea342e);dark=rgb(0x1e152e);
            lining=rgb(0x892341);gold=rgb(0xffce5d);white=rgb(0xffeac6);orb={1.52f,.59f,.055f};
        }
    }
};
constexpr float HEAD=.123f;
struct LocalSpace {
    Frame F;float scale;V eye;u32 start[LAYERS];
    LocalSpace(Frame F,float scale):F(F),scale(scale),eye(cam.eye){
        for(int i=0;i<LAYERS;i++)start[i]=layers[i].size();
        cam.eye=F.inv(eye-F.o)/scale;
    }
    ~LocalSpace(){
        for(int i=0;i<LAYERS;i++){
            auto& verts=layers[i].v;
            for(int j=start[i];j<int(verts.size());j++){
                auto& v=verts[j];
                v.p=F4(F.at(v.p.xyz()*scale),v.p.w);
                v.n=F4(F(v.n.xyz()),v.n.w);
            }
        }
        cam.eye=eye;
    }
};
struct Face {
    Palette p;
    Expression e;
    V gravity=-Y,air{};
    bool cool;
    float time;
    float jaw;
    explicit Face(bool cold,Expression expression):p(cold),e(expression),cool(cold),time(film.anim),jaw(expression.mouth*.103f){
        e.scar=max(e.scar,film.wear[cold].soot);
    }
    struct Slice { float y,w,front,back; };
    static constexpr Slice profile[]={
        {-1.152,.008,.591,.57},{-1.13,.098,.677,.45},{-1.04,.277,.774,.135},
        {-.88,.524,.826,-.215},{-.675,.733,.855,-.571},{-.481,.827,.884,-.794},
        {-.315,.89,.921,-.943},{-.13,.924,.938,-1.033},{.11,.942,.965,-1.098},
        {.36,.944,.973,-1.105},{.56,.924,.906,-1.022},{.737,.847,.807,-.943},
        {.922,.681,.623,-.786},{1.08,.397,.322,-.524},{1.14,.02,-.054,-.091}
    };
    Slice slice(float y)const{
        int n=std::size(profile)-1;int i=1;
        float q=y+jaw*ss(-.53,-1.12,y);
        while(i<n&&profile[i].y<q)i++;
        auto a=profile[max(0,i-2)],b=profile[i-1],c=profile[i],d=profile[min(n,i+1)];
        float w=c.y-b.y,u=ramp(b.y,c.y,q);
        auto smooth=[&](float m,float l,float r,float k){
            return herm(l,r,w*(r-m)/(c.y-a.y),w*(k-l)/(d.y-b.y),u);
        };
        return {y,smooth(a.w,b.w,c.w,d.w),smooth(a.front,b.front,c.front,d.front),smooth(a.back,b.back,c.back,d.back)};
    }
    float form(float x,float y,Slice sl)const{
        float k=min(1.f,fabsf(x)/max(.0001f,sl.w));
        float front=sl.front;
        // A flatter facial mask, narrow bridge and a pointed nose for the profile.
        float mask=1.f-pwr(k,2.43f);
        float z=.5f*(front+sl.back+(front-sl.back)*sqrtf(max(0.f,mask)));
        float nose=ss(.085,-.43,y)*ss(-.539,-.426,y);
        z+=nose*(cool?.155f:.188f)*pwr(1-fabsf(x)/(.106f+.033f*nose),1.8f);
        z+=.016f*expf(-sq(x*4)-sq((y+.67f)*19));
        z-=.019f*expf(-sq((fabsf(x)-.421f)*3.6f)-sq((y+.105f)*6.7f));
        return z;
    }
    V mask(float x,float y,float bias=.0f)const{
        return {x,y,form(x,y,slice(y))+bias*(1-.71f*ss(.47,.08,unit(cam.eye).z))};
    }
    void sculpt(){
        InkGroup g(cool?21:1);
        grid(112,86,SKIN,[&](float u,float v){
            float a=(u-.5f)*TAU;
            float y=lerp(-1.152f-jaw,1.14f,v);
            auto s=slice(y);
            float x=s.w*sinf(a);
            float z=cosf(a)>=0?form(x,y,s):.5f*(s.front+s.back+(s.front-s.back)*cosf(a));
            float blush=expf(-sq((fabsf(x)-.547f)*4.3f)-sq((y+.347f)*8.9f))*ss(.35,.72,z);
            float temple=ss(.46,.86,y)*ss(1.15,.93,y);
            V col=lerp(p.skin,p.cheek,(cool?.38f:.3f)*blush+.26f*temple);
            if(e.scar>.0f&&z>.36f){
                float u0=x*(cool?-1:1);
                float rub=expf(-sq((u0+.534f)*5.12f)-sq((y+.544f+.328f*(u0+.59f))*10.7f));
                float dust=expf(-sq((u0-.361f)*4.67f)-sq((y+.704f-.33f*u0)*14.6f));
                col=lerp(col,p.ink,.214f*e.scar*rub+.161f*film.wear[cool].dust*dust);
            }
            return Pt{{x,y,z},col};
        },true);
        // Follow the actual skull under the separate moving locks. A cap
        // based on an ellipsoid alone can expose skin on a profile turn.
        {
            InkGroup base(cool?22:2);
            grid(96,22,HAIR,[&](float u,float v){
                float a=(u-.5f)*TAU,z0=cosf(a),x0=sinf(a);
                float front=.203f+.526f*ss(.873f,.444f,fabsf(x0));
                float line=lerp(-.353f,front,ss(-.56,.17,z0));
                line+=.022f*wave(u*20)+.013f*wave(u*13);
                float y=lerp(line,1.14f,v);
                auto sl=slice(y);
                float x=sl.w*x0;
                float z=z0>0?form(x,y,sl):.5f*(sl.front+sl.back+(sl.front-sl.back)*z0);
                V at=V{x,y,z}*1.019f;
                return Pt{at,lerp(p.hairLo,p.hair,.096f+.29f*ss(.09,.87,v)),1,2.68f,0};
            },true);
        }
        for(float s:{-1.f,1.f}){
            Ax earAx=basis(s*.75f,0,-s*.3f);
            V at{s*.917f,-.258f,-.025f};
            ell(at,{.152f,.255f,.09f},p.skin,SKIN,earAx,22,18);
            ell(at+earAx.z*.045f,{.106f,.199f,.055f},lerp(p.skin,p.cheek,.65f),SKIN,earAx,18,16);
            V o=at+earAx.z*.108f;
            cubic(o+earAx(-s*.052f,.062f,0),o+earAx(.06f*s,.292f,0),o+earAx(.087f*s,.045f,0),o+earAx(.02f*s,-.07f,0),.012f,p.lip);
            cubic(o+earAx(s*.021f,-.078f,0),o+earAx(-s*.047f,-.055f,0),o+earAx(-s*.01f,.051f,0),o+earAx(s*.038f,.012f,0),.008f,p.lip);
        }
    }
    template<class F> void ink(F xy,float thick,V color,float bias=.009f,int seg=14,float tip=.025f,int mat=INK){
        stroke(seg,thick,color,[&](float u){V a=xy(u);return mask(a.x,a.y,bias+a.z);},mat,tip,.001f);
    }
    void mark(V a,V b,float width,V col,float bias=.008f){
        ink([&](float u){return lerp(a,b,u);},width,col,bias,5);
    }
    void eye(float s){
        float close=sat(e.blink), anger=e.anger;
        float open=1-close;
        float inner=cool?.152f:.134f;
        float outer=cool?.754f:.752f;
        float wide=e.wide;
        float gx=e.gx,gy=e.gy;
        float eyeA=-.095f+(cool?.012f:0);
        float lift=(cool?.073f:.052f)+.109f*anger-.057f*wide;
        float focus=ss(0,1,e.squint);
        float lineY=eyeA-.079f;
        auto yi=[&](float u){return lineY+lift*(u-.42f)+.013f*arc(u);};
        auto upper=[&](float u){
            float fold=(cool?.17f:.175f)+wide*.098f-.085f*focus-.044f*anger;
            return yi(u)+(fold*pwr(arc(u),.69f)*(.83f+.35f*u)+.028f*u)*open;
        };
        auto lower=[&](float u){
            float dip=(cool?.106f:.128f)+wide*.027f-.026f*anger-.065f*focus;
            return yi(u)-(dip*pwr(arc(u),.57f)+.042f*ss(.1,.86,u)-.035f*ss(.84,1,u))*open;
        };
        auto x=[&](float u){return s*lerp(inner,outer,u);};
        auto P=[&](float u,float v,float z=0.f){
            float y=lerp(lower(u),upper(u),v);
            return mask(x(u),y,.009f+z+arc(u)*arc(v)*.041f*open);
        };
        float irisX=(cool?.427f:.428f)+s*gx*.123f;
        float irisY=(cool?-.112f:-.129f)+.092f*gy+.01f*wide;
        float irisR=(cool?.154f:.151f)-wide*.019f-e.stress*.008f;
        if(open>.028f){
            u32 k=pen->size();
            // Reflection moves over the iris independently of the gaze.
            V view=unit(cam.eye-V{s*irisX,irisY,.917f});
            float glintX=sat(.5f+.42f*view.x-.24f*gx);
            float glintY=sat(.5f+.39f*view.y-.18f*gy);
            grid(44,16,EYE,[&](float u,float v){
                V pos=P(u,v);
                V c=lerp(rgb(0xfff4eb),rgb(0xada6c8),.45f*ss(.62,1,v));
                return Pt{pos,c,1,cool?-1.f:1.f,e.flare};
            });
            for(u32 i=k;i<pen->size();i++){
                auto& vert=pen->v[i];
                float u=vert.q.x,v=vert.q.y;
                float a=(x(u)-s*irisX)/irisR,b=(vert.p.y-irisY)/irisR;
                vert.q={a,b/1.13f,(1.f+glintY)*(cool?-1.f:1.f),e.flare};
                vert.n=F4(unit({x(u)*.55f,(v-.5f)*.12f,1}),glintX);
            }
        }
        // Thin pencilled lower lash and broken contour.
        ink([&](float u){float q=.055f+.926f*u;return V{x(q),lower(q)-.004f,0};},cool?.008f:.0067f,p.lash,.014f,25);
        ink([&](float u){float q=.64f+.35f*u;return V{x(q),lower(q)-.009f,0};},.012f,p.lash,.016f,14);
        // Soft cast on the lid, then a calligraphic silhouette with an outer point.
        grid(32,1,SKIN,[&](float u,float v){
            float y=upper(u)+.017f+v*(.033f+.044f*arc(u));
            return Pt{mask(x(u),y,.007f),lerp(p.skin,p.cheek,.33f*(1-v)+.047f)};
        });
        grid(40,3,INK,[&](float u,float v){
            float width=(cool?.052f:.034f)*pwr(arc(u),.58f)*(.5f+.92f*u)+.012f*u;
            float y=upper(u)+width*(v-.19f);
            return Pt{mask(x(u),y,.017f+.002f*v),p.lash};
        });
        float ey=upper(.94f);
        auto wing=[&](float u,float dx,float dy,float bend=.0f){return V{x(u)+s*dx,upper(u)+dy,bend};};
        float extra=cool?.055f:.025f;
        for(int k=0;k<(cool?3:1);k++){
            float t=.83f+.053f*k;
            V a=wing(t,0,.019f),b=wing(min(1.f,t+.136f),.006f,-.01f);
            V end{s*(outer+extra+.013f*k),ey+.078f-.046f*k,.0f};
            grid(10,2,INK,[&](float u,float v){
                V q=bez(lerp(a,b,v),lerp(lerp(a,b,v),end,.6f)-Y*.021f,end,u);
                return Pt{mask(q.x,q.y,.019f),p.lash};
            });
        }
        if(cool)for(int k=0;k<3;k++){
            float t=.81f+k*.064f;
            mark({x(t),lower(t),0},{x(t)+s*(.027f+k*.005f),lower(t)-.029f,0},.006f,p.lash,.014f);
        }
        ink([&](float t){float u=.014f+.76f*t;return V{x(u),upper(u)+.084f-.015f*t,0};},.0068f,p.lip,.01f,22);
        ink([&](float t){float u=.37f+.56f*t;return V{x(u),lower(u)-.043f-.017f*arc(t),0};},.005f,lerp(p.lip,p.cheek,.36f));
        if(e.stress>.02f)for(int k=0;k<4;k++){
            float u=.14f+k*.057f;float y=lower(u)-.037f;
            mark({x(u),y,0},{x(u)-s*.037f,y-.056f*e.stress,0},.002f+.0029f*e.stress,p.lip,.013f);
        }
        // Eyebrow shape follows the corrugator muscle. Inner endpoints can cross the lid.
        auto brow=[&](float t){
            V a{s*(.106f-.029f*anger),.193f-.31f*anger+.13f*wide+.018f*e.side*s,0};
            V b{s*.33f,.244f-.125f*anger+.12f*wide,0};
            V c{s*.605f,.302f+.079f*anger+.11f*wide,0};
            V d{s*.787f,.186f+.096f*anger+.053f*wide,0};
            return bez(a,b,c,d,t);
        };
        grid(32,2,INK,[&](float u,float v){
            float w=(cool?.054f:.089f)*pwr(1-u,.52f)*(.6f+.5f*ss(.0,.22,u));
            V b=brow(u);
            b+=V{-s*(.035f+.025f*anger)*v*(1-u),w*(v-.33f),0};
            return Pt{mask(b.x,b.y,.029f),p.brow};
        });
        if(!cool){
            ink([&](float t){V q=brow(.037f+.72f*t);return q+Y*(.048f+.035f*(1-t));},.011f,p.brow,.03f);
        }
        if(anger>.24f){
            V a=brow(0),b=a+V{-s*.032f,-.046f,0},c={s*.095f,a.y-.089f,0};
            ink([&](float t){return bez(a,b,c,t);},.009f*anger,p.lip,.025f);
            mark(a+V{-s*.02f,.013f,0},a+V{-s*.053f,.117f,0},.006f*anger,p.lip,.01f);
        }
        if(cool){
            float baseY=lower(.77f)-.111f;
            V c{.627f*s,baseY,0};
            grid(8,8,INK,[&](float u,float v){
                V q=c+V{s*(.026f*(u*2-1)*arc(v)-.043f*v),(.5f-v)*.118f,0};
                return Pt{mask(q.x,q.y,.009f),lerp(p.deep,p.main,v)};
            });
            for(int j=0;j<2;j++)ell(mask(s*(.675f+.042f*j),baseY+.041f*j,.017f),one*(.017f-.003f*j),p.light,GLOW,{},9,6);
        }else{
            for(int i=0;i<5;i++){
                V q{s*(.46f+.033f*i),-.362f+.009f*i,0};
                mark(q,q+V{.047f*s,.054f-.003f*i,0},.0038f,rgb(0xad5049));
            }
        }
    }
    void nose(){
        V dark=lerp(p.lip,p.cheek,.48f);
        // Shape of the nose shadow is drawn on the actual projecting bridge.
        float s=cam.eye.x>0?-1:1;
        if(unit(cam.eye).z<.31f)return;
        grid(14,9,SKIN,[&](float u,float v){
            float x=s*(u*.085f+.006f)*pwr(arc(v),.8f);
            float y=lerp(-.488f,-.337f,v)-.014f*u;
            return Pt{mask(x,y,.009f),lerp(p.skin,dark,.42f*ss(1,.18f,v))};
        });
        ink([&](float t){return V{-.003f*s+.029f*s*t,-.42f-.049f*t,0};},.009f,p.lip,.018f);
        mark({-.067f*s,-.48f,0},{-.035f*s,-.483f,0},.0047f,p.lip,.012f);
        mark({0,-.382f,0},{0,-.407f,0},.008f,rgb(0xfff1d5),.018f);
    }
    void mouth(){
        float m=e.mouth,sm=e.smile,gr=e.teeth;
        float profileShift=ss(.58,.04,unit(cam.eye).z)*sign(cam.eye.x)*.14f;
        float wid=mixf(.183f,.299f,ss(.0f,.92f,m))+.057f*fabsf(sm)+.037f*gr;
        float gap=.325f*m+.09f*gr;
        auto point=[&](float u,float v){
            float half=2*u-1,t=pwr(arc(u),.63f);
            float mid=-.703f+.028f*e.side*half+sm*.093f*(1-t)-.029f*(1-t)*e.anger;
            float dy=gap*(v-.69f)*t;
            float snarl=.011f*sin(u*PI*3)*e.anger*(.28f+gr)*t;
            float y=mid+dy+snarl+.015f*abs(half)*m;
            return V{wid*half+profileShift,y,0};
        };
        if(gap>.006f){
            grid(34,10,INK,[&](float u,float v){
                V a=point(u,v);
                return Pt{mask(a.x,a.y,.012f),lerp(rgb(0xba3f4b),rgb(0x330e29),ss(.03,.59,v))};
            });
            if(m>.1){
                grid(29,6,INK,[&](float u,float v){
                    float t=.12f+u*.76f;
                    V a=point(t,.034f+v*arc(u)*.31f);
                    return Pt{mask(a.x,a.y,.015f),lerp(rgb(0xbe4455),rgb(0xfe8884),v)};
                });
            }
            if(gr>.02f||m>.1f){
                float ht=min(.58f,.059f/max(.02f,gap))*(.64f+.36f*gr);
                float hb=min(1-ht-.022f,.048f/max(.02f,gap))*gr;
                for(int j=0;j<2;j++){
                    grid(40,4,WHITE,[&](float u,float v){
                        float t=.032f+u*.936f;
                        float f=ss(0,.09f,u)*ss(1,.91f,u);
                        float w=j?hb:ht;
                        float fang=(cool?.102f:.024f)*(1-ss(.0,.046f,abs(abs(u-.5f)-.27f)))*m;
                        float q=j?.055f+v*w*f:.96f-v*(w+fang)*f;
                        V a=point(t,q);
                        V color=lerp(rgb(0xcbb8c0),rgb(0xfff9e9),ss(.01f,.18f,u)*ss(.99f,.82f,u)*(.66f+.34f*v));
                        return Pt{mask(a.x,a.y,.018f),color};
                    });
                }
            }
        }
        for(float v:{.0f,1.f}){
            ink([&](float u){return point(u,v);},(v>.5?.0105f:.0077f)+m*.005f,p.ink,.022f,30);
        }
        V q=point(.5f,0);
        ink([&](float u){return V{.143f*(u-.5f),q.y-.062f-.012f*arc(u),0};},.0056f,lerp(p.lip,p.skin,.23f),.014f);
        if(cool)mark(q+V{.036f,-.035f,0},q+V{.064f,-.033f,0},.006f,rgb(0xfff2e8));
    }
    #include "complexion.inc"
    void draw(){
        sculpt();
        if(cam.eye.z<-.95f*len(cam.eye))return;
        LayerScope lay(MAGIC);
        InkGroup g(cool?21:1);
        eye(-1);eye(1);nose();mouth();weather();
    }
};
