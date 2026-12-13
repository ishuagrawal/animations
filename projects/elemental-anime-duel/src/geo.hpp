#pragma once
#include "scene.hpp"

inline void ell(V at,V r,V c,int mat=CLOTH,Ax ax={},int nu=14,int nv=9,float f=0,float g=0){
    grid(nu,nv,mat,[&](float u,float v){
        V n=polar(TAU*u,PI*(v-.5f));
        V N=unit(ax(n.x/r.x,n.y/r.y,n.z/r.z));
        return Pt{at+ax(n*r),c,1,f,g,N};
    },true,false);
}
inline void ball(V at,float r,V c,int mat=CLOTH,int n=10){ell(at,one*r,c,mat,{},n,max(5,n/2));}
inline void box(V o,V h,V c,int mat=CLOTH,Ax ax={}){
    V x=ax.x*h.x,y=ax.y*h.y,z=ax.z*h.z;
    for(float s:{-1.f,1.f}){
        auto side=[&](V n,V a,V b){V p=o+n*s;flat(p-a-b,p+a-b,p+a+b,p-a+b,mat,c);};
        side(x,y,z);side(y,z,x);side(z,x,y);
    }
}
inline void block(V a,V b,float w,float d,V c,int mat=CLOTH,V forward=Z){
    box((a+b)*.5f,{w,len(a-b)*.5f,d},c,mat,upright(b-a,forward));
}
inline void rod(V a,V b,float r0,float r1,V c,int mat=CLOTH,int sides=9,bool ends=true){
    V axis=unit(b-a);
    Ax ax=upright(axis,ortho(axis));
    u32 base=pen->size();
    grid(sides,1,mat,[&](float u,float v){V n=ax(hor(TAU*u));return Pt{lerp(a,b,v)+n*lerp(r0,r1,v),c,1,0,0,n};},true,false);
    if(ends)for(int j:{0,1}){
        u32 k=pen->size();
        for(int i=0;i<sides;i++){
            auto p=pen->v[base+(sides+1)*j+i];
            p.n=F4(j?axis:-axis,1);pen->v.push_back(p);
            if(i>=2)pen->tri(k,k+i-1,k+i);
        }
    }
}
inline void ring(V c,V axis,float radius,float tube,V color,int mat=METAL,int count=36,int sides=6,float begin=0,float end=TAU,V first=zero){
    V x=len2(first)<.1f?ortho(axis):unit(reject(first,axis));V y=cross(axis,x);
    grid(sides,count,mat,[&](float u,float v){
        float a=lerp(begin,end,v);
        V h=x*cosf(a)+y*sinf(a),n=h*cosw(u)+axis*wave(u);
        return Pt{c+h*radius+n*tube,color,1,0,0,n};
    },true,false);
}
struct Knot {V p;float r;V col;float a=1,f=0,g=0;};
template<class F> void strand(int segments,int sides,int mat,F f,V start=zero){
    u32 k=pen->size();Knot prev=f(0),mid=prev,next=f(1.f/segments);
    V w=unit(next.p-mid.p),x=unit(reject(start,w),ortho(w));
    for(int i=0;i<=segments;i++){
        float v=float(i)/segments;
        w=unit(next.p-prev.p,w);x=unit(reject(x,w),ortho(w));V y=cross(w,x);
        for(int j=0;j<=sides;j++){
            float u=float(j)/sides;
            V n=x*cosw(u)+y*wave(u);
            pen->v.push_back(vx(Pt{mid.p+n*mid.r,mid.col,mid.a,mid.f,mid.g,n},mat,u,v));
        }
        prev=mid;mid=next;if(i+2<=segments)next=f(float(i+2)/segments);
    }
    finishGrid(k,sides,segments,true,false);
}
// Camera-facing strokes have actual depth and maintain their taper on profiles.
template<class F> void brush(int steps,int mat,F f){
    u32 k=pen->size();Knot prev=f(0),mid=prev,next=f(1.f/steps);
    V w=cam.ax.y;
    for(int i=0;i<=steps;i++){
        float v=float(i)/steps;
        V n=unit(cam.eye-mid.p);V tangent=next.p-prev.p;
        w=unit(cross(tangent,n),w);
        for(float u:{0.f,1.f}){
            V p=mid.p+w*((u*2-1)*mid.r);
            pen->v.push_back(vx(Pt{p,mid.col,mid.a,mid.f,mid.g,n},mat,u,v));
        }
        prev=mid;mid=next;if(i+2<=steps)next=f(float(i+2)/steps);
    }
    finishGrid(k,1,steps,false,false);
}
template<class F> void stroke(int steps,float width,V color,F path,int mat=INK,float tip=.05f,float bias=0){
    brush(steps,mat,[&](float t){
        V p=path(t);return Knot{p+unit(cam.eye-p)*bias,width*lerp(tip,1.f,sqrtf(arc(t))),color};
    });
}
inline void line(V a,V b,float radius,V c,int mat=INK){
    brush(1,mat,[&](float v){return Knot{lerp(a,b,v),radius,c};});
}
inline void cubic(V a,V b,V c,V d,float radius,V color,int mat=INK,int n=12,float tip=.02){
    stroke(n,radius,color,[&](float t){return bez(a,b,c,d,t);},mat,tip);
}
struct Section {float y,rx,rz,z=0,x=0,mult=1;};
inline Section interp(const Section& a,const Section& b,float u){
    return {lerp(a.y,b.y,u),lerp(a.rx,b.rx,u),lerp(a.rz,b.rz,u),lerp(a.z,b.z,u),lerp(a.x,b.x,u),lerp(a.mult,b.mult,u)};
}
inline Section section(const vector<Section>& prof,float v){
    float q=sat(v)*(prof.size()-1);int i=min((int)q,(int)prof.size()-2);
    return interp(prof[i],prof[i+1],q-i);
}
inline void loft(Frame F,const vector<Section>& profile,V col,int mat=CLOTH,int sides=20,float crease=0,float freq=8,float param=0,float aux=0){
    grid(sides,int(profile.size())-1,mat,[&](float u,float v){
        auto p=profile[lroundf(v*(profile.size()-1))];
        float r=1+crease*(.55f*wave(freq*u+.5f*v)+.25f*cosw(u*(freq+3)-.4f*v)+.22f*wave(u*3+v));
        V pos=F.at(p.x+sinf(TAU*u)*p.rx*r,p.y,p.z+cosf(TAU*u)*p.rz*r);
        return Pt{pos,col*p.mult,1,param,aux};
    },true);
}
inline void cuff(Frame F,float y,float h,float rx,float rz,V col,int mat=METAL,int sides=18,float lip=.003){
    loft(F,{{y-h,rx-lip,rz-lip},{y-h,rx,rz},{y-h*.84f,rx+lip*.33f,rz+lip*.33f},{y+h*.84f,rx+lip*.33f,rz+lip*.33f},{y+h,rx,rz},{y+h,rx-lip,rz-lip}},col,mat,sides);
}
inline void billboard(V p,V x,V y,V c,float alpha,int mat,float f=0,float g=0){
    auto P=[&](V q){return Pt{q,c,alpha,f,g,-cam.ax.z};};
    quad(P(p-x-y),P(p+x-y),P(p+x+y),P(p-x+y),mat);
}
inline void sprite(V p,float rx,float ry,float rot,V col,float alpha,int mat=PARTICLE,float f=0,float g=0){
    float a=cosf(rot),b=sinf(rot);
    billboard(p,cam.ax(a*rx,b*rx,0),cam.ax(-b*ry,a*ry,0),col,alpha,mat,f,g);
}
inline void streak(V p,V v,float r,V color,float alpha,int mat=PARTICLE,float f=0,float g=0){
    V x=unit(cross(v,p-cam.eye),cam.ax.x);
    billboard(p,x*r,v,color,alpha,mat,f,g);
}
