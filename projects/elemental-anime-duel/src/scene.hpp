#pragma once
#include "math.hpp"
#include "shared.h"

struct Conductor {
    vector<float> times, accents, power;
    void read(){
        std::ifstream file("music/pulse.csv");
        string line;std::getline(file,line);
        while(std::getline(file,line)){
            float b,t,h,a,l;
            if(std::sscanf(line.c_str(),"%f,%f,%f,%f,%f",&b,&t,&h,&a,&l)!=5)throw std::runtime_error("Broken cue data");
            if(!times.empty()&&t<=times.back())throw std::runtime_error("Non-monotonic music cues");
            times.push_back(t);accents.push_back(a);power.push_back(l);
        }
        if(times.size()!=2031)throw std::runtime_error("Please run from the project root");
    }
    float step(const vector<float>& data,float b)const{
        float x=clamp((b+.5f)*4,0.f,float(data.size()-1));int i=min((int)x,(int)data.size()-2);
        return lerp(data[i],data[i+1],x-i);
    }
    float sec(float b)const{return step(times,b);}
    float beat(float t)const{
        int i=clamp(int(std::upper_bound(times.begin(),times.end(),t)-times.begin()),1,int(times.size())-1);
        return .25f*(i-3+ramp(times[i-1],times[i],t));
    }
    float impulse(float t)const{
        int i=int((beat(t)+.5f)*4.f);float p=0;
        for(int k=max(0,i-4);k<=min((int)times.size()-1,i+1);++k){
            float age=t-times[k];p+=accents[k]*expf(-max(age,0.f)*16)*ss(-.024f,0,age);
        }return p;
    }
} music;
struct Lens {
    V eye{0,1.35f,3.7f}, aim{0,1.25f,0}, worldUp=Y;
    float fov=34, roll=0, focus=0, dof=.0, aspect=2, near=.015;
    float zoom=0,shake=0,offsetX=0,offsetY=0;
    Ax ax;
    float sx=1,sy=1;
    void solve(float aspectRatio){
        aspect=aspectRatio;
        ax=facing(eye-aim,worldUp).roll(roll);
        sy=1/tanf(.5f*DEG*fov);sx=sy/aspect;
    }
    V project(V p)const{
        V x=ax.inv(p-eye);float d=max(.0001f,-x.z);return {.5f+.5f*(x.x*sx/d+offsetX),.5f-.5f*(x.y*sy/d+offsetY),-x.z};
    }
    V unproject(float u,float v,float d)const{
        return eye+ax((2*u-1-offsetX)/sx,(1-2*v-offsetY)/sy,-1)*d;
    }
    float dist(V p)const{return dot(eye-p,ax.z);}
    float height(V p)const{return 2*dist(p)/sy;}
} cam;
struct Light {
    V where{},color{};
    float radius=1,strength=0;
};
struct Look {
    V sun=unit({.39f,.29f,-1}),key=unit({-.52f,.72f,.65f});
    V shade=rgb(0x73679c),ambient=rgb(0xffe6e6),fog=rgb(0x8478c1);
    V high=rgb(0x16143f),low=rgb(0xff8869),cloud=rgb(0xa85aa0),sea=rgb(0x07314d);
    V fire{1,.305f,.07f},ice{.06f,.77f,1},grade=one;
    V flashColor{1,.87f,.68f},alt{};
    float sunSize=.16,keyPower=1,exposure=1,fogBase=.025,fogDensity=.042,skyPower=1;
    float bloom=.21f,grain=.015f,vignette=.27f,fringe=.2f,ink=1;
    float flash=0,impact=0,radial=0,flare=0,fade=1,eclipse=.91;
    float clouds=0,stars=1,storm=0,under=0,shadowSize=7,ground=0,extra=0;
    V background{};float block=0;
    float vault=0,haloPower=0,aurora=0,crack=0;
    float cloudSea=0,cloudHeight=-11,cloudExtinction=.781f,dawn=0;
    float screenX=.5,screenY=.5,lines=0,focusMix=0;
    bool reflect=false, shadows=true;
    V plane=Y;float planeD=0;
    V feet[4]={V(0,-1e3f,0),V(0,-1e3f,0),V(0,-1e3f,0),V(0,-1e3f,0)};
    V roots[2]={V(0,-1e3f,0),V(0,-1e3f,0)};
    float rootsW[2]={0,0};
    array<Light,8> lights{};
    array<F4,12> surge{};int waveCount=0;
    void light(V p,V c,float r,float power){
        if(power<.001f)return;
        auto which=std::min_element(lights.begin(),lights.end(),[](Light a,Light b){return a.strength<b.strength;});
        if(which->strength<power)*which={p,c,r,power};
    }
} look;
// All marks live in character space and follow the same timeline across
// camera cuts. The returning light carries away the loose dust. The rubbed
// fabric and fine nicks underneath remain visible through the last shot.
struct Wear {
    float water=0,sweat=0,soot=0,dust=0;
    void at(float b,bool cold){
        float release=ss(497.746f,500.471f,b);
        float wash=band(28.86,30.217,34.63,cold?64:49,b);
        water=.394f*wash+ss(163.214,167,b)*ss(cold?289:266,cold?246:238,b);
        water+=.629f*band(144.87,148.16,156.43,164,b);
        water+=.59f*band(381.94,383.44,388.1,398,b);
        water+=.61f*band(414.68,415.667,417.438,429.2,b);
        sweat=(.396f*band(57,78,147.71,154,b)+.41f*ss(283.6,323.4,b)+
              .29f*ss(372.62,389,b)+.293f*ss(433.96,457.3,b))*(1-.72f*release);
        soot=(cold?.192f*ss(260.864,261.53,b):.13f*ss(267.3,268.4,b))+
             .297f*ss(294.168,295.324,b)+.193f*ss(335,336.099,b)+.178f*ss(404.8,406.3,b)+
             .11f*ss(459,462.3,b);
        soot*=1-.387f*release;
        dust=(.156f*ss(427,427.84,b)+.17f*ss(459,460.81,b)+
              (cold?.373f:.647f)*ss(483.19,486.34,b))*(1-.83f*release);
    }
};
struct Scene {
    float t=0,b=0,amp=0,hit=0,anim=0;
    float scout=0;
    int id=0,style=0;
    bool draft=false,test=false;
    bool noWorld=false,noFX=false;
    string testMode;
    float arg[16]{};
    Wear wear[2]{};
    void set(float time,float ratio){
        t=time;b=music.beat(t);amp=music.step(music.power,b);hit=music.impulse(t);anim=t;
        cam=Lens{};cam.solve(ratio);look=Look{};
        if(!test)for(int i:{0,1})wear[i].at(b,i==1);
    }
    Uniforms uniforms(int w,int h,int pass){
        Uniforms u{};
        V eye=cam.eye,right=cam.ax.x,up=cam.ax.y,front=-cam.ax.z;
        u.plane=F4(look.plane,look.planeD);
        if(pass==1){
            V n=look.plane;
            eye-=n*(2*(dot(n,eye)-look.planeD));
            for(V* axis:{&right,&up,&front})*axis-=n*(2*dot(n,*axis));
        }
        u.eye=F4(eye,cam.near);u.right=F4(right,cam.sx);u.up=F4(up,cam.sy);
        u.front=F4(front,cam.focus>0?cam.focus:len(cam.eye-cam.aim));
        u.key=F4(unit(look.key),look.keyPower);u.shade=F4(look.shade,look.exposure);
        u.ambient=F4(look.ambient,look.fogBase);u.haze=F4(look.fog,look.fogDensity);
        u.fire=F4(look.fire,look.eclipse);u.ice=F4(look.ice,look.ground);
        u.sun=F4(unit(look.sun),look.sunSize);u.sky={look.skyPower,look.stars,look.clouds,look.storm};
        u.high=F4(look.high,look.under);u.low=F4(look.low,look.shadows);
        u.cloud=F4(look.cloud,look.reflect);u.sea=F4(look.sea,look.extra);u.grade=F4(look.grade,look.fade);
        u.clock={t,b,amp,hit};u.film={float(w),float(h),float(pass),cam.dof};
        u.fx={look.bloom,look.grain,look.vignette,look.fringe};
        u.center={look.screenX,look.screenY,look.radial,look.lines};
        u.flash=F4(look.flashColor,look.flash);u.alt=F4(look.alt,look.impact);
        u.plate=F4(look.background,look.block);
        u.option={cam.offsetX,cam.offsetY,look.ink,look.flare};
        // Keep individual bangs and lashes sharp in an insert. The
        // shadow frustum grows continuously back to its full stage size.
        Ax lightAxis=facing(look.key);
        float d=min(look.shadowSize,1.126f+1.49f*cam.height(cam.aim));
        u.orthoX=F4(lightAxis.x/d);u.orthoY=F4(lightAxis.y/d);
        u.orthoZ=F4(-lightAxis.z/(d*5.f));u.orthoO=F4(cam.aim,d);
        for(int i=0;i<8;i++){auto l=look.lights[i];u.lights[i]={F4(l.where,l.radius),F4(l.color,l.strength)};}
        for(int i=0;i<4;i++)u.foot[i]=F4(look.feet[i],.11);
        for(int i=0;i<2;i++)u.roots[i]=F4(look.roots[i],look.rootsW[i]);
        u.weather={anim,look.focusMix,0,0};
        u.ephemeris={look.vault,look.haloPower,look.aurora,look.crack};
        for(int i=0;i<12;i++)u.surge[i]=look.surge[i];
        for(int j:{0,1}){
            auto s=wear[j];
            u.wear[j]={s.water,s.sweat,s.soot,s.dust};
        }
        u.air={look.cloudSea,look.cloudHeight,look.cloudExtinction,look.dawn};
        return u;
    }
} film;
struct Mesh {
    vector<Vertex> v;
    vector<u32> index;
    u32 size()const{return u32(v.size());}
    void clear(){v.clear();index.clear();}
    void tri(u32 a,u32 b,u32 c){index.push_back(a);index.push_back(b);index.push_back(c);}
    void quad(u32 a,u32 b,u32 c,u32 d){tri(a,b,c);tri(a,c,d);}
    void check()const{
        for(auto& vert:v)for(const auto& f:{vert.p,vert.n,vert.c,vert.q})
            if(!std::isfinite(f.x+f.y+f.z+f.w))throw std::runtime_error("invalid vertex");
        for(auto i:index)if(i>=size())throw std::runtime_error("invalid index");
    }
};
enum Layer { LAND, ACTORS, OCEAN, MAGIC, TRANSLUCENT, LIGHTS, OVERLAY, LIQUID, LAYERS };
array<Mesh,LAYERS> layers;
Mesh* pen=&layers[ACTORS];
struct LayerScope {
    Mesh* old;
    LayerScope(int i):old(pen){pen=&layers[i];}
    LayerScope(Mesh& m):old(pen){pen=&m;}
    ~LayerScope(){pen=old;}
};
struct Pt {
    V p,c;
    float a=1,f=0,g=0;
    V n{};
    Pt()=default;
    Pt(V p,V color,float alpha=1,float f=0,float g=0,V normal={}):p(p),c(color),a(alpha),f(f),g(g),n(normal){}
};
float groupID=0;
struct InkGroup {
    float old;
    InkGroup(float f):old(groupID){groupID=f;}
    ~InkGroup(){groupID=old;}
};
inline Vertex vx(const Pt& a,int mat,float u,float v){
    return {F4(a.p,mat),F4(a.n,a.a),F4(a.c,groupID),F4(u,v,a.f,a.g)};
}
inline void quad(const Pt& a,const Pt& b,const Pt& c,const Pt& d,int mat){
    u32 k=pen->size();V n=unit(cross(c.p-a.p,d.p-b.p));
    for(auto p:{vx(a,mat,0,0),vx(b,mat,1,0),vx(c,mat,1,1),vx(d,mat,0,1)}){
        if(len2(p.n.xyz())<.0001f)p.n=F4(n,p.n.w);
        pen->v.push_back(p);
    }
    pen->quad(k,k+1,k+2,k+3);
}
inline void tri(const Pt& a,const Pt& b,const Pt& c,int mat){
    u32 k=pen->size();V n=unit(cross(b.p-a.p,c.p-a.p));
    for(auto p:{vx(a,mat,0,0),vx(b,mat,.5f,1),vx(c,mat,1,0)}){
        if(len2(p.n.xyz())<.0001f)p.n=F4(n,p.n.w);
        pen->v.push_back(p);
    }
    pen->tri(k,k+1,k+2);
}
inline void flat(V a,V b,V c,V d,int mat,V col){quad({a,col},{b,col},{c,col},{d,col},mat);}
inline void finishGrid(u32 base,int nu,int nv,bool wrap,bool normals){
    auto ptr=pen->v.data()+base;
    int stride=nu+1;
    for(int j=0;j<=nv;j++)for(int i=0;i<=nu;i++){
        int k=j*stride+i;
        if(normals&&len2(ptr[k].n.xyz())<1.e-10f){
            V a=ptr[k+(i<nu?1:wrap?1-nu:0)].p.xyz()-ptr[k+(i>0?-1:wrap?nu-1:0)].p.xyz();
            V b=ptr[k+(j<nv?stride:0)].p.xyz()-ptr[k-(j>0?stride:0)].p.xyz();
            ptr[k].n=F4(unit(cross(a,b),Z),ptr[k].n.w);
        }
        if(i<nu&&j<nv)pen->quad(base+k,base+k+1,base+k+1+stride,base+k+stride);
    }
}
template<class F> void grid(int nu,int nv,int mat,F f,bool wrap=false,bool normals=true){
    u32 k=pen->size();
    for(int j=0;j<=nv;j++)for(int i=0;i<=nu;i++){
        float u=float(i)/nu,v=float(j)/nv;
        pen->v.push_back(vx(f(u,v),mat,u,v));
    }
    finishGrid(k,nu,nv,wrap,normals);
}
