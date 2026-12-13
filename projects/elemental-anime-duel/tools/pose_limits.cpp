#include "camera.hpp"
using namespace Score;
// Look at joints between the camera samples. Adjacent samples can be
// close on screen while the IK pole has traversed a half-circle in 2ms.
// Report only large motions. All distances below are measured in metres.
int main(int argc,char**argv){
    music.read();record();
    double start=argc>1?atof(argv[1]):0, finish=argc>2?atof(argv[2]):music.sec(507);
    float h=argc>3?atof(argv[3]):.002f;
    float threshold=argc>4?atof(argv[4]):.061f;
    auto prev=sample(start);
    puts("time,b,physical,actor,joint,step,total,x,y,height,camera");
    for(double t=start+h;t<=finish;t+=h){
        film.set(t,2);
        auto d=sample(t);
        camera(d);
        for(int i:{1,-1}){
            auto& p=(i<0?prev.r:prev.l);
            auto& r=(i<0?d.r:d.l);
            if(!r.pl.visible||!p.pl.visible)continue;
            V move=r.waist.o-p.waist.o;
            auto diff=[&](string label,V current,V old,bool rel=true){
                float u=len(old-current),k=len(old-current+(rel?move:V{}));
                if(k<threshold)return;
                V screen=cam.project(current);
                printf("%.5f,%.5f,%.5f,%d,%s,%.5f,%.5f,%.3f,%.3f,%.3f,%.3f\n",t,music.beat(t),d.b,i,label.c_str(),k,u,screen.x,screen.y,cam.height(current),cam.dist(current));
            };
            diff("root",r.waist.o,p.waist.o,false);
            diff("head",r.eyes(),p.eyes());diff("face",r.head.at(0,-.02f,.18f),p.head.at(0,-.02f,.18f));
            for(int j:{0,1}){
                int a=r.pl.hand(j),q=p.pl.hand(j);
                string id=std::to_string(j);
                auto& u=r.arms[a];auto& v=p.arms[q];
                auto& x=r.legs[a];auto& y=p.legs[q];
                diff("hand"+id,r.hand(j),p.hand(j));diff("finger"+id,u.tip.at(0,.153f,-.024f),v.tip.at(0,.153f,-.024f));
                diff("elbow"+id,u.b,v.b);diff("sleeve"+id,u.lower.at(0,.197f,.086f),v.lower.at(0,.197f,.086f));
                diff("knee"+id,x.b,y.b);diff("toe"+id,r.foot(j),p.foot(j));diff("ankle"+id,x.c,y.c);
            }
        }
        prev=d;
    }
}
