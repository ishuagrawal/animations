#include "audit.hpp"
int main(int argc, char**argv){
    music.read();Score::record();
    if(argc>1&&string(argv[1])=="marks"){
        for(int i=2;i<argc;i++){
            float b=std::stof(argv[i]);
            auto d=Score::sample(music.sec(b));
            Ax r=basis(d.turn*DEG);
            auto print=[&](V p){V a=r.inv(p-d.pivot);std::printf("  %5.2f %5.2f %5.2f",a.x,a.y,a.z);};
            printf("%.2f   waist             core              eyes               shoulder          hand              toes\n",b);
            for(auto x:{d.l,d.r}){
                printf("%c    ",x.pl.ice?'R':'L');print(x.waist.o);print(x.core());print(x.head.o);print(x.arms[x.pl.lead].a);print(x.hand());print(x.foot());printf("\n");
            }
        }
        return 0;
    }
    Score::report(argc>=2?argv[1]:"build",2,argc>=3?std::atoi(argv[2]):24);
}
