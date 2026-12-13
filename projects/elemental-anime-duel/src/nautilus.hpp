#pragma once
#include "manta.hpp"
#include "vane.hpp"

namespace Celestial {
struct Naiad {
    const Manta& ray;
    bool full;
    float t,charge;
    const V night=rgb(0x141038),blue=rgb(0x15369b),silver=rgb(0xdbeafe),indigo=rgb(0x231b79),
            pearl={.819f,1.014f,1.189f},shimmer={.081f,1.18f,1.413f},rose={1.222f,.373f,.817f},
            lavender={.627f,.462f,1.28f},bronze={.951f,.53f,.158f},gold={1.273f,.73f,.22f};
    explicit Naiad(const Manta& p):ray(p),full(cam.height(p.root.o)<p.scale*12.1f),t(p.t),charge(p.spark){}
    // Thin setting around a coloured stone, in the local XY plane.
    void drop(Frame f,float w,float h,V tint,float speed=0){
        auto place=[&](float u){return f.at(sinf(u*TAU)*w,cosf(u*TAU)*h,0);};
        V center=f.at(0,0,w*.381f);
        InkGroup id(95);
        for(int i=0;i<8;i++){
            V a=place(i/8.f),b=place((i+1)/8.f);
            V c=i<4?tint:lerp(tint,blue,.39f);
            tri({a,c*.41f},{b,c*.67f},{center,lerp(blue,c,.609f)},LACQUER);
        }
        strand(16,full?6:4,METAL,[&](float u){return Knot{place(u),w*.093f,bronze};});
        if(w>.092f&&speed>.01f){
            float shine=ss(.71f,.97f,cosw(t*speed+.09f));
            ball(center,w*(.171f+.083f*shine),shimmer*(1+shine),GLOW,8);
        }
    }
    void wings(int s){
        InkGroup id(91);
        for(bool back:{true,false})grid(full?114:74,full?68:47,NIMBUS,[&](float u,float v){
            return Pt{ray.sheet(s,u,v,back),one,1,back?1.f:0.f,charge};
        });
        // The crest follows the front edge. The recessed groove and the
        // brighter inlay move together even where the fin bends sharply.
        auto hem=[&](float v,float w,V color,float h,int mat){
            strand(full?112:81,5,mat,[&](float u){
                return Knot{ray.sheet(s,u,v,true,h),w*pwr(arc(u),.271f)*(.863f+.36f*u),color};
            });
        };
        hem(.016f,.037f,indigo,-.008f,METAL);
        hem(.015f,.013f,shimmer,.028f,GLOW);
        hem(.036f,.017f,bronze,.014f,METAL);
        hem(.049f,.007f,shimmer,.011f,GLOW);
        hem(.963f,.014f,pale(),.014f,GLOW);
        for(int j=0;j<14;j++){
            float at=.171f+.055f*j;
            float span=.72f+.21f*wave(j*.319f);
            auto path=[&](float k,int sign=0){
                float v=.064f+span*k;
                float u=at+.041f*wave(.513f*k-.08f)*k+.021f*k+.011f*sign*arc(k);
                return ray.sheet(s,u,v,true,.023f);
            };
            strand(29,4,METAL,[&](float v){return Knot{path(v),.014f*sqrtf(arc(v)),j%3?blue:gold};});
            if(j%2==1)stroke(27,.0087f,teal,[&](float v){return path(v,-1);},GLOW);
            if(j<10){
                float q=.244f+.057f*wave(.37f*j);
                V p=path(q),y=unit(path(q+.01f)-p),x=unit(path(q,1)-path(q,-1))*s;
                V f=unit(cross(x,y));
                drop(Frame(p,upright(y,f)),.097f+.023f*wave(j*.34f),.171f+.061f*cosw(j*.317f),j%3?lavender:shimmer,.614f+j*.111f);
                for(int i=0;i<5;i++){
                    V o=path(q+.089f+.045f*i);
                    float illumination=.77f+.33f*wave(t*1.463f-.21f*i-.073f*j);
                    ball(o,.031f-.0031f*i,shimmer*illumination,GLOW,full?9:6);
                }
            }
        }
        // Five curved gill arches, dark against the milky underside.
        for(int j=0;j<5;j++){
            float v=.187f+.045f*j;
            auto arcg=[&](float u){
                float x=.031f+u*.136f-.009f*j*u;
                return ray.sheet(s,x,v+sq(u)*.067f-.027f*arc(u),false,.016f);
            };
            strand(18,6,INK,[&](float u){return Knot{arcg(u),.054f*pwr(arc(u),.67f),blue};});
            stroke(18,.011f,shimmer,[&](float u){return arcg(u)-Y*.043f+Z*.023f;},GLOW);
        }
    }
    V pale()const{return lerp(pearl,shimmer,.617f);}
    void streamers(int side){
        InkGroup id(94);
        auto lineAt=[&](float v){return ray.streamer(side,v);};
        float w=side==0?.271f:.176f;
        strand(74,full?11:8,LACQUER,[&](float v){
            float r=w*(1.171f-1.12f*pwr(v,.37f));
            return Knot{lineAt(v),r,lerp(blue,lavender,ss(.57f,1.f,v))};
        });
        for(int j:{-1,1}){
            auto fin=[&](float u,float v){
                V p=lineAt(v);
                V z=unit(lineAt(min(1.f,v+.003f))-lineAt(max(.0f,v-.003f)));
                Ax a=facing(z).roll(.561f*wave(ray.phase-v+.02f*side)+v*4.67f);
                float spread=w*(.91f+2.881f*ss(.64f,.973f,v)+.93f*ss(.49f,.103f,v))*pwr(arc(v),.466f);
                float bend=.277f*wave(ray.phase-v*1.787f);
                return p+a.x*(u*spread*j)+a.y*(u*spread*bend)+z*(.237f*u*arc(v));
            };
            grid(6,74,SILK,[&](float u,float v){
                V sky=lerp(indigo,teal,.31f+.21f*wave(v*2.57f-ray.phase));
                V edge=lerp(lavender,shimmer,ss(.27f,.61f,v));
                return Pt{fin(u,v),lerp(sky,edge,pwr(u,1.713f)),1,1,.17f};
            });
            stroke(74,.013f,shimmer,[&](float v){return fin(.997f,v);},GLOW);
        }
        for(int j=0;j<9;j++){
            float k=.1f+.081f*j;
            V p=lineAt(k),axis=unit(lineAt(k+.005f)-p);
            float r=w*(1.171f-1.12f*pwr(k,.37f));
            ring(p,axis,r*1.057f,.016f,gold,METAL,14,5);
            if(j%2)ball(p,.86f*r,shimmer,GLOW,7);
        }
        V p=lineAt(.966f);
        V z=unit(lineAt(.981f)-p);
        drop(Frame(p,upright(z,Y)),w*.821f,w*2.11f,side?lavender:shimmer,1.467f);
    }
    void cephalic(int s){
        InkGroup id(93);
        auto center=[&](float u){return ray.palp(s,u);};
        auto fan=[&](float u,float v){
            V p=center(v);
            V dir=unit(center(min(v+.022f,1.f))-center(max(v-.022f,0.f)));
            Ax f=upright(dir,X*s);
            float k=ss(.37f,.964f,v);
            float roll=TAU*(u-.51f)+s*(.67f-2.611f*v);
            float r=(.38f-.281f*v)*(1-k*.927f)*(1+.11f*wave(u*4.41f));
            return p+f.z*(cosf(roll)*r*1.06f)+f.x*(sinf(roll)*r*.756f);
        };
        grid(22,32,LACQUER,[&](float u,float v){
            float w=wave(u*2.77f-.157f);
            V col=lerp(night,lavender,.23f+.227f*w);
            col=lerp(col,pearl,ss(.427f,.61f,u)*ss(.957f,.81f,u));
            return Pt{fan(u,v),col};
        },true);
        for(int j=0;j<5;j++){
            float u=.1f+.179f*j;
            strand(29,5,j%2?GLOW:METAL,[&](float v){
                return Knot{fan(u,v),.019f*ss(1,.731f,v),j%2?shimmer:bronze};
            });
        }
        for(int n=0;n<3;n++){
            V a=center(.11f+n*.105f),b=a+V{.36f*s,.17f,.187f};
            V end=b+V{(.61f-n*.13f)*s,.454f+n*.163f,-.61f-.34f*n};
            auto edge=[&](float v){return bez(a,b,end,v);};
            strand(23,7,CRYSTAL,[&](float v){
                return Knot{edge(v),(.099f+.071f*arc(v))*(1-v),lerp(blue,teal,v)};
            });
            stroke(19,.013f,pearl,[&](float v){return edge(v)+Y*(.119f*(1-v));},GLOW);
        }
    }
#include "mooneye.inc"
    void draw(){
        if(ray.scale<.003f)return;
        LocalSpace local(ray.root,ray.scale);
        LayerScope object(ACTORS);
        for(int s:{-1,1}){wings(s);cephalic(s);}
        for(int j:{-1,0,1})streamers(j);
        mask();
    }
};
}
