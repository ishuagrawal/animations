#pragma once
#include "bloom.hpp"
#include "firebird.hpp"
namespace Celestial {
using namespace FX;
const V wine=rgb(0x461235),onyx=rgb(0x260f29),claret=rgb(0x821337),scarlet=rgb(0xe1291d),
        red=rgb(0xff4019),tangerine=rgb(0xff8628),lemon=V{1.29f,.643f,.126f},whiteGold=V{1.481f,1.13f,.49f},
        teal=V{.034f,.824f,1.17f};
struct Plumage {
    const Phoenix& bird;
    float phase,time,power;
    bool full;
    explicit Plumage(const Phoenix& bird):bird(bird),phase(bird.phase),time(bird.t),power(bird.flare){
        full=cam.height(bird.root.o)<12.667f*bird.scale;
    }
    void quill(const Feather& f,V base,V high,float seed,int type,int steps=13,bool detailed=true){
        int n=steps;
        if(!full&&!detailed)n=max(5,n/2);
        int width=full||detailed?6:4;
        // Each vane has its own width, centre ridge, sheared barbs and a
        // little asymmetric nick. Both edges follow the animated quill.
        u32 start=pen->size();
        for(int k=0;k<=n;k++){
            float v=k/float(n);
            V point=f.at(v),x=f.tangent(v),y=f.normal(v),z=f.dir(v);
            float thickness=.74f+.291f*ss(.08f,.417f,v)-.329f*ss(.31f,1,v);
            float w=f.width*pwr(arc(v),type==3?.427f:.462f)*thickness;
            float notch=hashf(int(seed*131)+k*881);
            float incise=ss(.28f,.017f,fabsf(.773f+.036f*wave(seed)-v));
            V color=lerp(base,high,ss(.09f,.98f,v));
            for(int i=0;i<=width;i++){
                float u=i/float(width);
                float t=2*u-1;
                float d=fabsf(t);
                float serrate=i==0||i==width?.073f*notch+.341f*ss(.857f,.98f,notch)*incise:0;
                float spread=w*t*(1+f.bias*sign(t))*(1-serrate);
                float ridge=w*(.227f*(1-d)+.066f*(1-d*d));
                V p=point+x*spread+y*ridge+z*(d*w*(.171f+.227f*v));
                V c=lerp(color,color*(t<0?.719f:1.091f),ss(.16f,.71f,d));
                if(type==1&&p.y>.34f&&p.z<-.07f&&fabsf(p.x)<.713f){
                    float h=bird.mantle(p.x*bird.scale,p.z*bird.scale)/bird.scale-.031f;
                    float hold=ss(.694f,.411f,abs(p.x))*ss(-.106f,-.331f,p.z)*ss(-1.491f,-1.22f,p.z);
                    p.y=lerp(p.y,min(p.y,h),hold);
                }
                Pt a={p,c,1,float(type),seed};
                pen->v.push_back(vx(a,FEATHER,u,v));
            }
        }
        finishGrid(start,width,n,false,true);
    }
    void wing(int side){
        Wing wing=bird.wing(side);
        float s=side;
        InkGroup g(92+s);
        grid(31,12,FEATHER,[&](float u,float v){
            V c=lerp(claret,scarlet,.63f*arc(u)+.117f*wave(v));
            return Pt{wing.web(u,v),c,1,4,3.971f};
        });
        strand(38,12,FEATHER,[&](float u){
            V c=lerp(wine,red,.17f+.49f*u);
            return Knot{wing.point(u),.32f*(1-u*.74f),c,1,4.f,9.183f};
        });
        int lanes=28;
        for(int j=0;j<lanes;j++){
            float u=j/float(lanes-1);
            float w=hashf(j+367);
            auto plume=wing.spread(u);
            plume.d+=plume.dir(.918f)*(.094f*wave(u*9.4f)+.041f*w);
            V base=lerp(wine,claret,w*.86f);
            V tip=lerp(scarlet,tangerine,.177f+.56f*w+.19f*u);
            quill(plume,base,tip,7.91f+j*1.137f,0,21,true);
            if(j%2==1||j<6||power>.83f){
                V at=plume.d;
                float k=.577f+.423f*wave(phase-j*.091f);
                V tangent=plume.dir(.83f);
                auto tip=[&](float u){
                    V p=lerp(plume.at(.74f+.26f*min(1.f,u*1.91f)),at,ss(.33f,.74f,u));
                    return p+(tangent-Z*.93f+Y*(.27f+.216f*wave(phase+u*.93f+j*.31f)))*ss(.49f,1.f,u)*(.217f+.712f*k)*(.414f+power);
                };
                FX::quill(tip,.069f*(.391f+power)*(.83f+k),1,1.271f,13);
                gleam(at,1,.192f+.278f*power,.367f+.267f*k,.07f);
                halo(at,1,.271f+.23f*power,.141f+.211f*power);
            }
            if(j%3==0){
                auto path=[&](float u){return plume.at(.96f*u)+plume.tangent(u)*(plume.width*.42f*arc(u)*s);};
                FX::quill(path,.014f,0,1.211f,16);
            }
        }
        for(int k=0;k<4;k++){
            bool low=k==3;
            float q=low?.74f:1.f-k*.391f;
            for(int j=0;j<19;j++){
                float v=(j+.6f+.317f*(k%2))/19.f;
                float seed=hashf(8733+j+39*k);
                auto a=wing.covert(v,q,low);
                a.width*=1.19f;
                V base=k==0?wine:k==1?claret:k==2?red:claret;
                V tip=k==0?lerp(scarlet,red,.541f+seed*.31f):k==1?lerp(tangerine,lemon,.71f*seed):
                    k==2?lerp(whiteGold,tangerine,seed):lerp(red,lemon,.14f+.47f*seed);
                quill(a,base,tip,seed,1,13,false);
            }
        }
        auto rim=[&](float v){
            return wing.point(v)+Z*(.314f*(1-v*.74f))+.087f*wing.normal(v);
        };
        strand(43,7,METAL,[&](float v){
            return Knot{rim(v),.061f*sqrtf(1-v),lemon};
        });
        FX::quill([&](float u){return rim(u)+Z*.063f;},.03f,0,1.36f,47);
        // Set amber cabochons over the main joint, with trailing gold barbs.
        for(float x:{.082f,.31f,.681f}){
            V p=rim(x);
            Ax ax=facing(unit(Z+Y*.39f),wing.tangent(x)*s);
            ring(p,ax.z,.137f,.037f,lemon,METAL,21,7);
            ell(p+ax.z*.036f,{.091f,.161f,.081f},x<.17f?teal:whiteGold,GEM,ax,14,8);
            gleam(p+ax.z*.091f,0,.284f,.731f,.14f);
        }
        for(int j=0;j<8;j++){
            float k=.113f*j;
            float a=1.14f+k*.659f;
            V p=wing.point(.131f+.57f*k)+Y*.08f;
            V high=wing.normal(.23f+.49f*k);
            V q=p+wing.tangent(k)*(.493f+.317f*k)+high*(.369f+.117f*k);
            V z=q+wing.tangent(k)*(a*.627f)-Z*(1.17f-k*.16f);
            Feather fold={p,q,z,z+high*.137f-Z*.267f,high+Z*.49f,.241f,.167f*s,.081f};
            quill(fold,scarlet,lemon,.137f+j,3,17,false);
        }
    }
    void train(){
        InkGroup i(95);
        for(int j=-6;j<=6;j++){
            float k=j/6.f;
            float key=hashf(j*811+61);
            V base=lerp(wine,claret,key);
            V tip=lerp(red,lemon,key*.76f);
            float cold=j==6?bird.frost:0;
            float loss=j==6?.149f*bird.broken:0;
            auto at=[&](float v){return bird.plume(k,v*(1-loss));};
            auto axis=[&](float v){return unit(at(v+.008f)-at(v-.008f),-Z);};
            auto right=[&](float v){
                return rot(unit(cross(axis(v),Y),X),axis(v),k*.57f+.344f*wave(time*.36f-v*.673f));
            };
            grid(8,full?48:34,FEATHER,[&](float u,float v){
                float w=.29f*powf(arc(v),.541f);
                w+=.289f*ss(.24f,.09f,fabsf(v-.789f))*ss(.999f,.83f,v);
                float t=u*2-1;
                V x=right(v);
                V n=unit(cross(x,axis(v)),Y);
                V pos=at(v)+x*(t*w)+n*(w*.263f*(1-t*t));
                V col=lerp(base,tip,ss(.073f,.91f,v));
                return Pt{pos,col,1,2+.37f*cold,key};
            });
            if(j%2==0){
                strand(37,4,GLOW,[&](float v){
                    V p=at(v)+right(v)*.177f*sin(PI*v);
                    return Knot{p,.019f*ss(.83f,.05f,v),lemon};
                });
            }
            auto wisp=[&](float u){
                float v=.891f+u*.469f;
                return at(v)+Y*(.167f*wave(phase-v*3.71f)*u);
            };
            float pilot=1.f-.827f*band(385.06,385.361,387.93,388.69,film.b);
            if(j==6)pilot*=1-.941f*cold;
            FX::quill(wisp,(.042f+.051f*power)*pilot,1,1.217f,28);
            if(j%2)ribbon(wisp,[&](float u){return .178f*sqrtf(arc(u));},1,9.17f+k,3,power*pilot,33);
            halo(at(1),1,.592f,.53f*power*pilot);
            gleam(at(1),1,.396f,.53f*power*pilot,.1f);
        }
    }
    void body(){
        InkGroup main(96);
        Frame head=bird.crown();
        auto back=[&](float v){
            V end=head.at(.02f,-.093f,-.167f);
            V mid={0,.139f,.92f};
            return bez(V{0,-.063f,-1.614f},V{0,-.081f,-.71f},mid,end,v);
        };
        auto point=[&](float u,float v,float amount=1.f){
            float length=wave(v*.5f);
            float w=.227f+.47f*length+.121f*ss(.43f,.72f,v);
            float h=w*(1.13f+.061f*wave(u));
            float y=wave(u)*h;
            return back(v)+V{cosw(u)*w,y*.937f-.079f*arc(v),.0f}*amount;
        };
        grid(44,38,FEATHER,[&](float u,float v){
            float q=wave(u);
            float m=ss(-.17f,-.91f,q);
            V top=lerp(wine,red,.421f+.164f*wave(v));
            V color=lerp(top,lemon,m);
            return Pt{point(u,v),color,1,4,.18f};
        },true);
        // A ruff is built in seven rings, overlapped toward the back.
        for(int j=0;j<7;j++){
            float v=.179f+j*.126f;
            int num=18+j%3;
            for(int i=0;i<num;i++){
                float u=(i+(j%2)*.5f)/num;
                float seed=hashf(19*i+j*211);
                V n=unit({cosw(u),wave(u),-.082f});
                V p=point(u,v);
                V dir=unit(n*(.171f+.749f*ss(.61f,.97f,v))+V{0,-.067f,-1});
                float length=(.747f+.349f*seed)*(1+.461f*ss(.59f,1,v));
                V a=point(u,max(.07f,v-.084f),1.219f);
                V b=point(u,max(.0f,v-.179f),1.27f)+dir*.21f;
                V e=p+dir*length+n*(seed*.133f-.093f);
                float s=wave(u);
                if(s>.437f){a.y-=.043f;b.y-=.059f;e.y-=.121f;}
                float bib=ss(-.17f,-.94f,s);
                V base=lerp(claret,scarlet,bib);
                V tip=lerp(lerp(scarlet,tangerine,seed*.79f),whiteGold,bib);
                quill({p,a,b,e,n,.173f+.047f*seed,0,.31f*(seed-.5f)},base,tip,seed,1,12,false);
            }
        }
        // Bands under the throat and a suspended jewel.
        Frame base(back(.849f),basis(0,.146f,-.03f));
        auto band=[&](float u,float z){
            float k=2.f*u-1;
            return base.at(.742f*k,-.8f+.659f*k*k+.084f*fabsf(k),z+.21f*k*k);
        };
        for(int i=0;i<2;i++){
            strand(29,7,METAL,[&](float v){
                return Knot{band(v,-.136f*i),i?.024f:.049f,lemon};
            });
        }
        V med=band(.5f,.101f)-Y*.071f;
        Ax seal=basis(0,.524f);
        diamond(Frame(med,seal),.227f,.319f,.107f,wine,METAL);
        diamond(Frame(med+seal.z*.078f,seal),.189f,.261f,.073f,lemon,METAL);
        diamond(Frame(med+seal.z*.126f,seal),.123f,.184f,.069f,teal,GEM);
        gleam(med+seal.z*.197f,-1,.264f,.76f,.16f);
    }
    void feet(int side){
        InkGroup foot(97);
        float s=side;
        V hip={.34f*s,-.39f,-.479f};
        V heel={.29f*s,-.712f-.069f*wave(phase+.1f),-1.081f};
        V palm=heel+V{.046f*s,-.196f-.104f*bird.lift,-.296f};
        V shin=unit(palm-heel);
        ell((hip+heel)*.5f,{.264f,.417f,.22f},claret,FEATHER,upright(heel-hip),18,10,4);
        rod(heel,lerp(heel,palm,.76f),.118f,.076f,rgb(0xc33918),LACQUER,12);
        ball(palm,.132f,tangerine,METAL,11);
        rod(heel,palm,.099f,.081f,tangerine,METAL,9);
        for(int j=0;j<6;j++){
            float v=j/6.f;
            ring(lerp(heel,palm,v),shin,.109f-v*.037f,.013f,lemon,METAL,12,6);
        }
        for(int i=-1;i<=2;i++){
            float spread=i==2?-.187f:.119f*i;
            V a=palm+V{s*spread*.41f,-.041f,.0f};
            V b=palm+V{s*spread,-.061f,i==2?.173f:-.219f};
            V c=b+V{s*.009f,-.216f,.02f};
            V d=c+V{-s*spread*.48f,.04f,i==2?-.161f:.143f};
            strand(14,8,METAL,[&](float v){
                return Knot{bez(a,b,c,d,v),(.06f-.036f*v)*ss(1,.607f,v),lerp(lemon,wine,ss(.54f,.68f,v))};
            });
        }
    }
#include "firemask.inc"
    void mantle(){
        InkGroup group(96);
        // Overlap the rows down the spine. At the edges they dive under
        // the ruff. At the centre they flex a few mm under the boots.
        auto bed=[&](float x,float z,float relief){
            float y=bird.mantle(x*bird.scale,z*bird.scale)/bird.scale;
            float fall=.27f*ss(.413f,.636f,fabsf(x))+.161f*ss(-1.204f,-1.512f,z)+.14f*ss(-.237f,-.011f,z);
            return V{x,y-fall+relief,z};
        };
        grid(28,32,FEATHER,[&](float u,float v){
            V p=bed(1.203f*(u-.5f),lerp(-1.478f,-.073f,v),-.057f);
            return Pt{p,claret,1,4,.381f};
        });
        for(int j=0;j<7;j++){
            float z=-.093f-j*.171f;
            for(int i=-4;i<=4;i++){
                float x=i*.129f+(j%2?.029f:-.029f);
                V a=bed(x,z,-.066f);
                V b=bed(x*1.02f,z-.096f,.029f);
                V c=bed(x*1.07f,z-.236f,.016f);
                V d=bed(x*1.11f,z-.386f,-.061f);
                float k=hashf(j*73+i);
                quill({a,b,c,d,unit({.27f*x,1,-.28f}),.107f,.34f*x},lerp(wine,red,k*.69f),
                      (i==0||j==3)?lemon:tangerine,.37f+k,2,10,false);
            }
        }
    }
    void draw(){
        if(bird.scale<.003f)return;
        LocalSpace local(bird.root,bird.scale);
        LayerScope object(ACTORS);
        body();mantle();train();
        for(int s:{-1,1}){wing(s);feet(s);}
        mask();
    }
};
}
