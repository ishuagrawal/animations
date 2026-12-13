#include "story.hpp"
#include "engine.hpp"
#include "shutter.hpp"
#include <filesystem>
namespace fs=std::filesystem;
using Clock=std::chrono::steady_clock;
double elapsed(Clock::time_point a){return std::chrono::duration<double>(Clock::now()-a).count();}
int main(int argc,char**argv){
    @autoreleasepool {
    try{
        music.read();Score::record();
        int w=1440,h=720,scale=1,spp=1,fps=24,first=0,count=1,step=1,scout=1;
        string output="frames/view.png";
        string dest,stats;
        bool audit=false,verbose=true,adaptive=true;
        float origin=0,shutter=.222f;
        vector<float> times;
        for(int i=1;i<argc;i++){
            string a=argv[i];
            auto str=[&](){if(++i>=argc)throw std::runtime_error("Missing value for "+a);return string(argv[i]);};
            auto num=[&](){return std::stof(str());};
            if(a=="--size"||a=="-w"){w=int(num());h=w/2;}
            else if(a=="--height")h=int(num());
            else if(a=="--scale")scale=int(num());
            else if(a=="--spp")spp=int(num());
            else if(a=="--fps")fps=int(num());
            else if(a=="--shutter")shutter=num();
            else if(a=="--fixed")adaptive=false;
            else if(a=="--scout")scout=int(num());
            else if(a=="--output"||a=="-o")output=str();
            else if(a=="--time"||a=="-t")origin=num();
            else if(a=="--count"||a=="-n")count=int(num());
            else if(a=="--first")first=int(num());
            else if(a=="--step")step=int(num());
            else if(a=="--beat"||a=="-b")origin=music.sec(num());
            else if(a=="--beats"||a=="--times"){
                std::istringstream in(str());string el;
                while(std::getline(in,el,','))times.push_back(a=="--beats"?music.sec(std::stof(el)):std::stof(el));
            }
            else if(a=="--test"){film.test=true;film.testMode=str();}
            else if(a=="--arg"){
                std::istringstream in(str());string el;int j=0;
                while(std::getline(in,el,',')&&j<16)film.arg[j++]=std::stof(el);
            }
            else if(a=="--survey")stats=str();
            else if(a=="--draft")film.draft=true;
            else if(a=="--audit")dest=str();
            else if(a=="--check")audit=true;
            else if(a=="--quiet")verbose=false;
            else if(a=="--no-world")film.noWorld=true;
            else if(a=="--no-fx")film.noFX=true;
            else throw std::runtime_error("Unknown option "+a);
        }
        if(!times.empty())count=times.size();
        if(w<32||h<32||w%2||h%2||scale<1||count<1||fps<1||spp<1||shutter<0||shutter>1||scout<1||scout>360)throw std::runtime_error("Invalid output parameters");
        if(!dest.empty()){Score::report(dest,float(w)/h,fps);return 0;}
        GPU::Engine engine(w,h,scale,spp,verbose);
        if(!stats.empty())engine.startSurvey(stats);
        auto start=Clock::now();
        double cpu=0,gpu=0;
        count*=scout;
        for(int j=0;j<count;j++)@autoreleasepool{
            int frame=(first+(j/scout)*step)*scout+j%scout;
            float time=times.empty()?origin+float(frame/scout)/fps:times[j/scout];
            film.scout=TAU*(j%scout)/scout;
            // Keep each shutter wholly inside its own cut, even at non-integer edit frames.
            Score::Exposure exposure(time,float(w)/h,shutter/fps,spp,adaptive);
            for(int k=0;k<spp;k++)@autoreleasepool{
                auto a=Clock::now();
                float t=exposure.at(k);
                for(auto& l:layers)l.clear();
                film.set(t,float(w)/h);
                landscape.setting=VOID;
                stage();
                if(landscape.update()){
                    if(verbose)fprintf(stderr,"Set %d • %u verts\n",landscape.loaded,landscape.world.size());
                    if(audit)landscape.world.check();
                    engine.world(landscape.world);
                }
                lampGlow();
                exposure.subpixel(k,w*scale,h*scale);
                cpu+=elapsed(a);a=Clock::now();
                engine.draw(k,audit);gpu+=elapsed(a);
            }
            string path=output;
            if(count>1&&output!="-"&&!output.empty()){
                fs::path pth(output);char name[48];snprintf(name,sizeof(name),"%05d",frame);path=(pth.parent_path()/(pth.stem().string()+name+pth.extension().string())).string();
            }
            engine.save(path);
            if(verbose&&(j==0||j==count-1||(j+1)%100==0)){
                int verts=0;for(auto& m:layers)verts+=m.size();
                fprintf(stderr,"%d/%d • %.3fs (%.2f) • %d verts • cpu %.2f gpu %.2f ms • %.2f fps\n",j+1,count,time,film.b,verts,cpu*1000/(j+1),gpu*1000/(j+1),(j+1)/elapsed(start));
            }
        }
    }catch(const std::exception& e){
        fprintf(stderr,"SOLSTICE: %s\n",e.what());return 1;
    }
    }
    return 0;
}
