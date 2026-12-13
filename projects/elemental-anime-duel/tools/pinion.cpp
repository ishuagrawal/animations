#include "vane.hpp"
using namespace Score;
int main(int argc,char**argv){
    music.read();Score::record();
    printf("beat    x    y    z  R boot against pinion     R ankle error      L against back    Palm\n");
    for(float count=std::stof(argv[1]);count<=std::stof(argv[2])+.001f;count+=std::stof(argv[3])){
        float t=music.sec(count);
        film.set(t,2);auto d=sample(t);camera(d);
        auto bird=sunbird(d.b);
        for(auto& m:layers)m.clear();
        Celestial::Plumage(bird).draw();
        auto local=[&](V p){return bird.root.inv(p-bird.root.o);};
        auto& geo=layers[ACTORS];
        for(auto& v:geo.v)v.p=F4(local(v.p.xyz()),v.p.w);
        auto y=[&](V p){
            float h=-100;
            for(int i=0;i<int(geo.index.size());i+=3){
                auto point=[&](int k){return geo.v[geo.index[i+k]].p.xyz();};
                V a=point(0),b=point(1),c=point(2);
                if(max(a.x,max(b.x,c.x))<p.x||min(a.x,min(b.x,c.x))>p.x)continue;
                if(max(a.z,max(b.z,c.z))<p.z||min(a.z,min(b.z,c.z))>p.z)continue;
                auto area=[](V a,V b){return a.x*b.z-a.z*b.x;};
                V u=b-a,v=c-a,w=p-a;float den=area(u,v);
                if(fabsf(den)<1.e-6)continue;
                float x=area(w,v)/den,z=area(u,w)/den;
                if(x>=0&&z>=0&&x+z<=1)h=max(h,a.y+u.y*x+v.y*z);
            }
            return h;
        };
        if(argc>4){
            for(int k=0;k<=21;k++){
                for(int n=0;n<=50;n++){
                    float x=n*.18f,z=2.f-k*.2f;
                    float v=y({x,0,z});
                    if(v<-9.9f)printf("   .");
                    else printf("%4d",int(roundf(v*100)));
                }printf(" z=%.1f\n",2.f-k*.2f);
            }
            continue;
        }
        auto diff=[&](const Link& l){
            float k=100;
            for(float z:{-.03f,.09f,.17f}){
                V q=local(l.tip.at(0,-.084f,z));
                k=min(k,q.y-y(q));
            }return k;
        };
        V root=local(d.r.base.o);
        printf("%6.2f  %4.2f %4.2f %5.2f     %5.2f %5.2f           %4.2f %4.2f     %5.2f  %5.2f    %5.2f\n",
              count,root.x,root.y,root.z,diff(d.r.legs[1]),diff(d.r.legs[0]),d.r.legs[1].reachError,d.r.legs[0].reachError,
              diff(d.l.legs[0]),diff(d.l.legs[1]),d.r.arms[1].reachError);
    }
}
