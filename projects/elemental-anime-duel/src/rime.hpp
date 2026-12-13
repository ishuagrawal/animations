#pragma once
#include "resonance.hpp"
namespace FX {
struct IceGarden {
    int id;
    V root;
    Ax spin;
    float t,b,rise,fall,grow;
    explicit IceGarden(int i):id(i),spin(basis(slabAxis*DEG)),t(film.anim),b(film.b){
        root=spin(facetRoot(i));
        rise=film.t-music.sec(birthOf(i));fall=film.t-music.sec(fallOf(i));
        grow=ss(-.027f,.13f,rise);
    }
    void splinter(Frame f,float h,float r,float life,int seed,bool large=false){
        if(life<.002f)return;
        V ice=rgb(0x1975b8),dark=rgb(0x102568),whitecap=V{.636f,1.31f,1.48f};
        const int rows=large?7:3;
        const int n=6;
        float age=max(.0f,fall);
        auto point=[&](int i,int j){
            int k=i%n;
            float a=k/float(n);
            float q=float(j)/rows;
            if(j==rows)return Y*h;
            float slice=.516f*q+.312f*sq(q);
            float gap=(hashf(seed+23*j+391*k)-.5f)*.126f;
            slice+=gap*ss(0,.26f,q);
            float radius=r*(.761f+.33f*arc(q)+.12f*hashf(k+17*seed));
            return hor(TAU*a)*radius+Y*(slice*h);
        };
        for(int j=0;j<rows;j++){
            float key=j/float(rows);
            V axis=(point(0,j)+point(3,j))*.5f;
            V upper=(point(0,j+1)+point(3,j+1))*.5f;
            for(int k=0;k<n;k++){
                Rand g(seed*163+j*178+k);
                V a=point(k,j),c=point(k+1,j);
                V e=point(k,j+1),d=point(k+1,j+1);
                float delay=g.range(.0f,.041f)+.049f*fabsf(key-.61f);
                float u=max(.0f,age-delay);
                float flight=u*g.range(.56f,1.07f);
                V normal=f(unit(hor((k+.5f)*TAU/n)));
                V dir=unit(normal+g.box()*.61f+spin.x*.77f+Y*(1.095f*key-.371f));
                V vel=dir*g.range(2.788f,8.171f)+Y*(.237f+1.92f*key);
                V delta=vel*flight-Y*(9.81f*sq(flight));
                V center=(a+c+e+d+axis+upper)/6.f;
                V anchor=f.at(center*life)+delta;
                if(cam.dist(anchor)<.06f)continue;
                float color=ss(.008f,.117f,u);
                float blend=.91f*ss(.0f,.038f,age)*ss(.24f,.06f,age);
                float size=ss(.698f,.117f,flight)*ss(.42f,1.074f,cam.dist(anchor));
                // A field of fine chips breaks away from the larger flying facets.
                // Thin the wall as the runner comes through the other side.
                if(age>0){
                    float veil=ss(.066f,.284f,age)*ss(.168f,.591f,dot(anchor-root,spin.z));
                    size*=1.f-.717f*veil;
                    size*=ss(.531f,.176f,age)*lerp(1.f,.627f,ss(.052f,.169f,age));
                    float pull=ss(.0f,.177f,age);
                    anchor+=spin.z*(normal.z<0?.227f:-.213f)*pull+Y*.14f*pull;
                }
                if(size<.017f||anchor.y<-.113f)continue;
                V rotAxis=unit(g.box());
                Ax turn=f.turn(rotAxis,g.sym()*flight*12.33f);
                auto place=[&](V q){return anchor+turn(q-center)*(life*size);};
                V A=place(a),B=place(c),C=place(d),D=place(e),O=place(axis),P=place(upper);
                V base=lerp(dark,ice,.12f+.51f*key)*g.range(.71f,1.241f);
                V tip=lerp(ice,whitecap,.24f+.31f*key);
                V col=lerp(base,light(-1),blend*.73f);
                float noise=g.range(.09f,.42f);
                V top=lerp(col,tip,(j==rows-1?.95f:noise));
                tri({A,col},{B,col*.9f},{D,top},CRYSTAL);
                if(j!=rows-1)tri({C,top},{D,top*1.12f},{B,col*1.14f},CRYSTAL);
                if(age>0){
                    V u=lerp(dark,hue(-1),color*.47f);
                    tri({O,dark},{A,u},{B,col},CRYSTAL);
                    if(j!=rows-1)tri({P,whitecap},{C,top},{D,tip},CRYSTAL);
                    quad({O,dark},{P,tip},{D,top},{A,u},CRYSTAL);
                    quad({O,u},{P,col},{C,top},{B,base},CRYSTAL);
                }
                float w=life*size*(.002f+r*.014f);
                if(j==rows-1||k%2==0)line(A,D,w,whitecap*(.792f+.28f*key),GLOW);
                if(blend>.016f)line(A,B,w*1.85f*blend,white(0),PLAIN);
                if(j!=rows-1&&g.f()>.39){
                    V w0=lerp(A,B,noise);
                    V w1=lerp(lerp(C,D,.51f),D,.63f);
                    V bias=normal*.0034f;
                    line(w0+bias,lerp(w1,w0,g.range(.01f,.66f))+bias,w*.61f,light(-1)*.87f,PLAIN);
                }
            }
        }
        if(age<=.069f){
            V tip=f.at(0,h*life,0);
            gleam(tip,-1,r*1.711f,.53f*life,-.3f,.516f);
        }
    }
    void draw(){
        if(rise<-.416f||fall>1.407f)return;
        LayerScope l(MAGIC);InkGroup idGroup(-1);
        float k=ss(-.43f,.0f,rise)*ss(.881f,.098f,fall);
        float contact=ss(-.041f,.036f,rise)*ss(.369f,.077f,rise);
        float heat=ss(-.066f,.044f,fall)*ss(.318f,.023f,fall);
        V p=root+Y*.037f;
        if(k>.003f){
            wheel(p,Y,.579f,-1,.639f*k,t*.64f,.637f);
            shell(p,Y,-1,.54f+.619f*contact,.012f,k);
            halo(p,-1,1.41f,.284f*k+.511f*contact);
            look.light(p+Y*.277f,hue(-1),1.591f,.34f*k+.79f*contact);
        }
        if(grow<=.003f)return;
        float h=id==0?1.88f:id==1?2.46f:2.85f;
        V axis=unit(Y-spin.x*.061f+spin.z*(.103f*wave(id*.411f)));
        splinter(Frame(root,upright(axis,spin.z)),h,.269f+.023f*id,grow,731+id*42,true);
        for(int j=0;j<13;j++){
            Rand g(9321+id*217+j);
            V u=spin(hor(TAU*(j/13.f+.012f*g.sym())));
            V v=unit(Y+u*g.range(.186f,.83f));
            float length=h*g.range(.21f,.84f)*(1-.49f*max(.0f,dot(spin.z,u)));
            float life=ss(.061f*g.f(),.172f+g.f()*.062f,rise);
            V b=root+u*.184f;
            splinter(Frame(b,upright(v,spin.z).yaw(g.f()*TAU)),length,g.range(.047f,.137f),life,779+id*63+j);
        }
        if(contact>.01f){
            shatter(p,Y,-1,rise,.826f,274+id,.593f,114,.831f);
            for(int j=0;j<4;j++){
                float a=j*.25f+.314f*t;
                auto curve=[&](float q){
                    float u=h*q*grow;
                    float w=q*.603f+a;
                    return p+Y*(u*1.21f)+hor(TAU*w)*(.116f+.613f*sq(1-q));
                };
                quill(curve,.013f*contact,-1,1.127f,29);
            }
        }
        if(fall>-.018f&&fall<.912f){
            V at=p+Y*1.27f;
            look.light(at,hue(1),1.81f,.67f*heat);
            shatter(at,unit(spin.x+Y*.518f),-1,fall,.989f,372+id,1.061f,192);
            float scatter=ss(.426f,.028f,fall);
            if(heat>.014f){
                motes(at,spin.x,1,1.74f,heat,4.38f+id,48);
                shell(at,spin.x,1,.54f+1.214f*out(fall*3.648f),.018f,scatter);
            }
        }
    }
};
inline void rime(const Duo& d){
    if(d.b<286.943f||d.b>297.871f)return;
    float b=film.b;
    Ax spin=basis(slabAxis*DEG);
    float path=d.w(286.968,287.153,290.31,291.6);
    if(path>.001f){
        V start=spin(2.813f,.034f,.011f);
        float advance=curve(b,{{286.98,.0f},{287.26,.183f,.491f},{288.5,.471f,.319f},
            {289.5,.762f,.317f},{290.5,1},{291,1}});
        for(int i=0;i<12;i++){
            Rand rd(i+193);
            float f=rd.range(1.387f,4.664f);
            float amp=rd.range(.137f,.692f);
            float q=rd.f();
            auto line=[&](float u){
                float v=advance*(1-u);
                V c=lerp(start,spin(facetRoot(2)+Y*.027f),v);
                float width=ss(.0f,.11f,v)*amp;
                return c+spin(0,.029f+.026f*wave(4*v+q)+.09f*sq(1-u),wave(v*f+q)*width);
            };
            if(i%4==0)ribbon(line,[](float v){return .038f*pwr(arc(v),.411f);},-1,i*1.734f,3,path,65);
            else quill(line,.011f*path,-1,1.17f,46);
        }
    }
    for(int i=0;i<3;i++)IceGarden(i).draw();
    if(b>=291.2f&&b<294.756f){
        float power=d.w(291.23,291.84,294.17,294.74);
        V p=d.l.core()-.216f*spin.x;
        plume(p,-spin.x,1.631f,1,.31f,.674f*power,7.609f,8);
        motes(p,-spin.x,1,1.37f,power*.661f,2.762f,113);
    }
    accent(1,band(294.956f,295.01f,295.201f,295.52f,film.b),d.point(MEET));
}
}
