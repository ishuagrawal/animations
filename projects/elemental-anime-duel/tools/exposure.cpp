#include "story.hpp"
#include "shutter.hpp"
int main(int argc,char**argv){
    music.read();Score::record();
    float shutter=argc>1?atof(argv[1]):.222f;
    puts("frame,sec,b,shot,travel,span,first,last");
    for(int j=0;j<4572;j++){
        float t=float(j)/24;
        Score::Exposure e(t,2,shutter/24.f,15,true);
        if(e.width<=0||e.at(0)>t||e.at(14)<t||!std::isfinite(e.at(14)+e.at(0)))return 1;
        printf("%d,%.7f,%.6f,%d,%.7f,%.7f,%.7f,%.7f\n",j,t,music.beat(t),film.id,e.travel,e.width*24,e.at(0),e.at(14));
    }
}
