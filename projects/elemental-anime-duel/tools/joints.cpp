#include "camera.hpp"
using namespace Score;
// Probe a joint in choreography space. Print reach errors solely for
// pinned locations, since an unpinned goal only provides direction.
int main(int argc,char**argv){
    music.read();record();
    if(argc<4)return 1;
    while(argc>=4){
    int end=4;
    while(end<argc&&string(argv[end])!="/")end++;
    for(int j=4;j<end;j++)printf("  %17s",argv[j]);puts("");
    for(double n=atof(argv[1]);n<=atof(argv[2])+.0001;n+=atof(argv[3])){
        film.set(music.sec(n),2);
        auto d=sample(music.sec(n));camera(d);
        auto f=basis(d.turn*DEG).roll(d.bank*DEG);
        auto orient=[&](V p){return f.inv(p);};
        auto at=[&](V p){return orient(p-d.pivot);};
        auto put=[](V v){printf("  %5.2f %5.2f %5.2f",v.x,v.y,v.z);};
        printf("%7.3f",n);
        for(int j=4;j<end;j++){
            string name(argv[j]);
            auto& r=name[0]=='l'?d.l:d.r;
            int i=r.pl.hand(name.size()<3||name[2]!='0');
            auto& a=r.arms[i];auto& k=r.legs[i];
            switch(name[1]){
                case 'w':put(at(a.c));break;
                case 'h':put(at(r.fists[i]));break;
                case 'n':put(orient(a.tip.z));break;
                case 'v':put(orient(a.tip.y));break;
                case 'e':put(at(a.b));break;
                case 's':put(at(a.a));break;
                case 'p':put(at(r.waist.o));break;
                case 'a':put(at(k.c));break;
                case 'b':put(at(k.tip.at(0,-.037f,.093f)));break;
                case 'f':put(at(r.toes[i]));break;
                case 'd':put(orient(k.tip.z));break;
                case 't':put(at(k.a));break;
                case 'k':put(at(k.b));break;
                case 'c':put(at(r.core()));break;
                case 'y':put(at(r.eyes()));break;
                case 'g':put(V{r.pl.hands[i].amount,a.reachError,k.reachError});break;
                case 'o':put(at(r.base.o));break;
                case 'H':put(cam.project(r.fists[i]));break;
                case 'F':put(cam.project(a.tip.at(0,.139f,-.013f)));break;
                case 'Y':put(cam.project(r.eyes()));break;
                case 'E':put(cam.project(a.b));break;
                case 'j':put(r.base.inv(k.c-k.a));break;
                case 'q':put(r.base.inv(a.goal-a.a));break;
                case 'r':put(r.base.inv(a.b-a.a));break;
                case 'i':put(r.base.inv(k.b-k.a));break;
                case 'u':put(orient(r.base.z));break;
            }
        }puts("");
    }
    argc-=end;argv+=end;
    }
}
