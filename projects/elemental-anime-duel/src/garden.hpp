#pragma once
#include "cloth.hpp"

namespace Valley {
const V vermilion=rgb(0xc13728), post=rgb(0x86232f),pine=rgb(0x15534d),
      rock=rgb(0x41344c), gold=rgb(0xf8ac46),charcoal=rgb(0x251d36),slate=rgb(0x273046),
      bark=rgb(0x432138),peach=rgb(0xfa5575),moss=rgb(0x21595e),rice=rgb(0xffddad);
const V lamp{2.28f,.94f,.312f},goldLamp{2.19f,1.48f,.72f},roseLamp{1.59f,.236f,.051f};
struct Build {
    Rand rand{9231};
    struct Lamp {V p;float r;bool meridian=false;};
    vector<Lamp> lamps;
    // Low-poly leaves get painted normals of their parent mass so that a stand
    // reads as an illuminated crown in the distance.
    void spray(V at,V size,V c,bool blossom,int qty){
        Ax a=basis(rand.sym()*PI,rand.sym()*.17f,rand.sym()*.17f);
        V above=a.y;
        // Scatter stencil clusters over the crown with a deterministic local
        // sequence, independent of the placement stream for the rest of the set.
        Rand leaf(rand.i++);
        int n=qty<9?10:qty<24?28:qty<46?46:74;
        for(int i=0;i<n;i++){
            V direction=leaf.dir();
            V o=at+a(direction*size*leaf.range(.31f,1.06f));
            float k=leaf.range(.28f,.63f)*(qty>=22?.79f:1.17f);
            float key=dot(direction,unit({-.52f,.82f,.04f}));
            V base=lerp(c*.48f,c*1.17f,ss(-.62,.82,key))*leaf.range(.85f,1.21f);
            base+=blossom?V{.112f,.029f,.069f}:V{.011f,.021f,.024f};
            V x=hor(leaf.f()*TAU)*size.x*k;
            V y=unit(Y*leaf.range(.49f,1.25f)+unit(cross(x,Y))*leaf.sym())*size.x*k;
            if(!blossom)y*=.66f;
            V norm=unit(direction+above*.48f);
            float seed=leaf.f()*271;
            auto point=[&](V p,V c){return Pt{p,c,1,seed,blossom?1.f:0.f,norm};};
            quad(point(o-x-y,base*.68f),point(o+x-y,base*.72f),point(o+x+y,base*1.18f),point(o-x+y,base),BLADES);
        }
    }
    void fir(V o,float h,bool fine){
        float r=h*.039f;
        V end=o+Y*h+X*h*rand.sym()*.15f;
        rod(o,end,r,r*.09f,bark,WOOD,6,false);
        int count=fine?14:9;
        for(int j=0;j<count;j++){
            float f=float(j)/count,y=.22f+.78f*f;
            float w=h*(.28f-.17f*f)*rand.range(.66f,1.11f);
            V root=lerp(o,end,y);
            V z=hor(j*2.399f+rand.sym()*.51f);
            V p=root+z*w;
            V mid=lerp(p,root,.3f)+Y*rand.range(-.029f,.051f)*h;
            V col=lerp(pine,rand.pick(2)?rgb(0x36786d):rgb(0x4e805f),f*.86f);
            rod(root,mid,w*.068f,w*.021f,bark,WOOD,4,false);
            if(fine)spray(mid,{w*.74f,w*.37f,w*.74f},col,false,13);
            else {
                V v=cross(z,Y);
                V n=unit(z+Y),p=mid+z*w*.12f;
                for(int i=0;i<3;i++){
                    V x=hor(TAU*i/3.f+j)*w*.97f;
                    V y=(Y*.64f-z*.48f+v*.31f)*w;
                    float seed=j*23+i*7;
                    auto pt=[&](V p,float l){return Pt{p,col*l,1,seed,0,n};};
                    quad(pt(p-x-y,.54f),pt(p+x-y,.48f),pt(p+x+y,1.12f),pt(p-x+y,1.21f),BLADES);
                }
            }
        }
    }
    void branch(V a,V tangent,float length,float r,int depth,int detail,V blossom){
        V dir=unit(tangent);
        V b=a+(dir+rand.box()*.37f)*length*.34f;
        V c=a+dir*length*.73f+rand.box()*.21f*length;
        V d=a+dir*length;
        if(depth>0||detail>0){
            strand(depth>1?7:3,depth>1?7:4,WOOD,[&](float u){return Knot{bez(a,b,c,d,u),r*(1-.55f*u),bark*(.63f+.42f*u)};});
        }
        if(depth>0){
            int count=depth>2?4:3;
            for(int j=0;j<count;j++){
                float v=rand.range(.46f,.94f);
                if(j==0)v=1;
                V h=hor(TAU*(j+rand.f()*.69f)/count);
                V next=unit(dir*(j?.61f:1.f)+h*(j?.84f:.38f)+Y*rand.range(-.19f,.67f));
                float l=length*rand.range(.49f,.81f);
                branch(bez(a,b,c,d,v),next,l,r*rand.range(.37f,.6f),depth-1,detail,blossom);
            }
        }else{
            float w=rand.range(.46f,.93f)*length;
            float v=rand.range(.76f,1.12f)*ss(-2.f,1.f,d.y);
            V col=lerp(blossom,rgb(0xffc194),rand.f()*.57f)*v;
            spray(d,{w,w*.71f,w},col,true,detail==2?61:detail==1?22:7);
            if(detail>=1)spray(c,{w*.7f,w*.58f,w*.7f},col*.98f,true,detail==2?38:9);
            if(detail>=2){
                for(int i=0;i<27;i++){
                    V o=d+rand.dir()*w*rand.range(.91f,1.25f);
                    float size=.014f+w*.044f;
                    V x=hor(rand.f()*TAU)*size;
                    V y=unit(cross(x,rand.dir()))*size;
                    flat(o-x,o+y,o+x,o-y,LEAF,lerp(blossom,rice,rand.f()*.82f));
                }
            }
        }
    }
    void sakura(V o,float h,float lean,int detail=1,V blossom=peach){
        V d=hor(lean);
        V a=o+Y*.24f*h-d*.12f*h,b=o+Y*.29f*h+d*.19f*h,c=o+Y*.45f*h+d*.135f*h;
        strand(10,10,WOOD,[&](float u){return Knot{bez(o,a,b,c,u),lerp(.081f,.033f,pwr(u,.5f))*h,bark*(.71f+.38f*u)};});
        for(int j=0;j<8;j++){
            V x=hor(TAU*j/8);
            strand(5,6,WOOD,[&](float u){return Knot{bez(o+Y*h*.071f,o+x*h*.104f,o+x*h*.213f-Y*.074f*h,u),h*.031f*(1-u),bark};});
        }
        for(int j=0;j<(detail?7:5);j++){
            float u=rand.range(.39f,.98f);
            V dir=hor(lean+TAU*j/6+.27f*rand.sym());
            branch(bez(o,a,b,c,u),dir*.82f+Y*rand.range(.16f,1.03f)+d*.28f,h*rand.range(.18f,.37f),
                   h*.032f,detail?2:1,detail,blossom);
        }
        branch(c,d*.29f+Y*.79f,h*.325f,h*.032f,detail?2:1,detail,blossom);
    }
    void basalt(V o,V r,V c,bool cap=true,int sides=8,int seed=0){
        float base=hashf(seed+132)*TAU;
        V top=o+Y*r.y;
        for(int j=0;j<sides;j++){
            auto p=[&](int k,float u){
                float q=k*TAU/sides+base;float w=hashf(seed+k%sides);
                V v=hor(q)*r*(.87f+.3f*w);
                return top+v*(.92f+.12f*u)+Y*(.19f*r.x*(w-.58f)-r.y*u*2)+X*(.27f*r.x*u);
            };
            V a=p(j,0),b=p(j+1,0),d=p(j,.24f),e=p(j+1,.21f);
            V c0=c*(.7f+hashf(j+seed+992)*.47f);
            quad({a,c0*1.4f},{b,c0*1.21f},{e,c0},{d,c0},ROCK);
            quad({d,c0},{e,c0},{p(j+1,1),c0*.41f},{p(j,1),c0*.53f},ROCK);
            V green=cap?moss*1.22f:c*1.24f;
            tri({top,green*1.2f},{a,green*.93f},{b,green},cap?MOSS:ROCK);
        }
    }
    void curtain(V o,float width,float drop,V outward,int quality=1){
        V side=unit(cross(Y,outward));
        for(int j=0;j<quality*3+2;j++){
            float shift=rand.range(-.5f,.5f);
            float r=j==0?width*.52f:width*rand.range(.026f,.27f);
            if(!j)shift=0;
            V q=o+side*(shift*width)+outward*rand.range(-.07f,.14f)*width;
            float power=rand.range(.71f,1.03f);
            float arc=rand.range(.08f,.33f)*width;
            float seed=rand.f()*511.f;
            grid(j?3:8,12,FALL,[&](float u,float v){
                float f=v*v;
                V p=q+side*((u*2-1)*r*(1+f*.41f))-Y*f*drop+outward*(arc*(1-expf(-4*v))+.036f*width*sinf(u*13));
                V col=lerp(rgb(0xaffdfa),rgb(0x4287b6),ss(.0,.74,v))*power;
                return Pt{p,col,1,seed,0};
            });
        }
    }
    void lantern(V o,float r,bool upright=false){
        if(upright){
            rod(o-Y*r*3.9f,o-Y*r*.59f,r*.27f,r*.22f,charcoal,WOOD,7);
            rod(o-Y*r*4.06f,o-Y*r*3.29f,r*.96f,r*.66f,slate,ROCK,7);
        }
        lamps.push_back({o,r});
        V a=o-Y*.94f*r,b=o+Y*.94f*r;
        ell(o,{r*.89f,r*1.21f,r*.89f},lamp,GLOW,{},10,7);
        for(V c:{a,b}){
            rod(c-Y*.14f*r,c+Y*.14f*r,.65f*r,.65f*r,charcoal,WOOD,9);
            rod(c,c+Y*.041f*r,.72f*r,.72f*r,gold,METAL,9);
        }
        for(float v:{-.63f,0.f,.63f}){
            float w=sqrtf(1-sq(v/1.21f))*.9f*r;
            rod(o+Y*r*(v-.021f),o+Y*r*(v+.021f),w,w,post,WOOD,10,false);
        }
        if(upright){
            rod(b,b+Y*r*.64f,1.36f*r,.42f*r,charcoal,ROOF,6);
            ball(b+Y*r*.72f,.24f*r,gold,METAL,7);
        }else{
            rod(a-Y*r*1.39f,a,r*.17f,r*.06f,vermilion,SATIN,6);
            ball(a-Y*r*.36f,.21f*r,gold,METAL,6);
        }
    }
    void lights(V a,V b,float sag,int count,float r){
        auto point=[&](float u){return lerp(a,b,u)-Y*(arc(u)*sag);};
        strand(20,4,WOOD,[&](float u){return Knot{point(u),r*.077f,bark};});
        for(int i=1;i<=count;i++){
            float q=float(i)/(count+1);
            V top=point(q);V o=top-Y*r*(i%2?1.73f:2.27f);
            rod(o,top,.063f*r,.04f*r,charcoal,WOOD,4,false);
            lantern(o,r*(.83f+.14f*(i%2)));
        }
    }
    void gate(Frame f,float size,bool detail){
        auto pt=[&](float x,float y,float z=0){return f.at(x*size,y*size,z*size);};
        for(int j:{-1,1}){
            V a=pt(j*2.83f,-.35f),b=pt(j*2.51f,5.61f);
            rod(a,b,.296f*size,.238f*size,vermilion,WOOD,18);
            for(float y:{.025f,.143f,.736f,.84f,.922f}){
                V c=lerp(a,b,y);
                float w=.303f*size;
                rod(c-Y*size*.084f,c+Y*size*.084f,w,w,charcoal,LACQUER,16);
                rod(c,c+Y*size*.022f,w*1.026f,w*1.026f,gold,METAL,16);
            }
            rod(a,lerp(a,b,.132f),size*.328f,size*.308f,charcoal,WOOD,16);
            if(detail){
                for(int k:{-1,1})for(float y:{.779f,.882f}){
                    V c=lerp(a,b,y)+f.z*(.277f*k*size);
                    ell(c,one*.063f*size,gold,METAL,{},10,6);
                }
                for(int side:{-1,1}){
                    V top=pt(j*3.18f,4.52f,side*.083f),pos=top-Y*size*.62f;
                    rod(top,pos,.019f*size,.015f*size,charcoal,WOOD,4);
                    lantern(pos,.233f*size);
                }
            }
        }
        box(pt(0,4.45),V{3.5,.17,.145}*size,post,WOOD,f);
        box(pt(0,4.61),V{3.61,.045,.161}*size,vermilion,WOOD,f);
        box(pt(0,4.931),V{.228,.56,.153}*size,vermilion,WOOD,f);
        for(int j:{-1,1}){
            Frame badge(pt(0,4.872,.213f*j),f.yaw(j<0?PI:0));
            box(badge.o,V{.263,.404,.056}*size,charcoal,LACQUER,badge);
            ring(badge.at(0,0,size*.07f),badge.z,.181f*size,.018f*size,gold,METAL,18,5);
            starMotif(badge.offset({0,0,size*.092f}),10,size*.155f,gold);
        }
        auto beam=[&](float h,float height,float length,float width,V c,int mat){
            for(int i=0;i<18;i++){
                auto pos=[&](int j,int k){float u=j/9.f-1;
                    return pt(length*u,h+pwr(fabsf(u),3.4f)*.49f,k*width);};
                V v=Y*(height*size);
                for(int k:{-1,1}){
                    V a=pos(i,k),b=pos(i+1,k);
                    flat(a,b,b+v,a+v,mat,c);
                    V z=k==1?v:zero;
                    flat(pos(i,-1)+z,pos(i+1,-1)+z,pos(i+1,1)+z,pos(i,1)+z,mat,c);
                }
            }
        };
        beam(5.322f,.322f,3.97f,.24f,vermilion,WOOD);
        beam(5.618f,.19f,4.19f,.344f,charcoal,WOOD);
        beam(5.769f,.046f,4.26f,.372f,gold,METAL);
        if(!detail)return;
        auto rope=[&](float u){return pt((u-.5f)*5.16f,4.272f-arc(u)*.815f,.164f);};
        for(int i=0;i<3;i++)
            strand(120,6,CLOTH,[&](float u){
                V a=rope(u)+f(0,.043f*size*wave(u*18.f+i/3.f),.043f*size*cosw(u*18.f+i/3.f));
                return Knot{a,.049f*size,lerp(gold,rice,i*.39f)};
            });
        for(int j=1;j<14;j++){
            float u=j/14.f;V root=rope(u);
            if(j%2==1){
                tassel(root,root-Y*.56f*size,.096f*size,rgb(0xbd7139),gold,rice,.14f);
            }else{
                for(int k=0;k<3;k++){
                    V a=root+f(.024f*k,-.122f*k,.026f*k)*size;
                    V d=f(.109f,-.181f,.04f)*size;
                    flat(a-f.x*.109f*size,a,a+d,a+d-f.x*.109f*size,CLOTH,rice);
                }
            }
        }
    }
    void pagoda(Frame f,float scale,int floors,bool detail=false){
        float y=0;
        auto stone=rgb(0x615467);
        box(f.o,V{2.1,.37,2.1}*scale,stone,ROCK,f);
        box(f.at(0,.36f*scale,0),V{2.23,.116,2.23}*scale,rock,ROCK,f);
        y=.48f*scale;
        for(int j=0;j<floors;j++){
            float size=scale*(1-j*.47f/floors);
            float w=1.52f*size,h=1.79f*size;
            Frame g=f.offset({0,y,0});
            box(g.at(0,h*.48f,0),{w,h*.54f,w},charcoal,WOOD,g);
            box(g.at(0,h*.24f,0),{w*1.29f,h*.057f,w*1.29f},post,WOOD,g);
            box(g.at(0,h*.33f,0),{w*1.21f,h*.025f,w*1.21f},gold,METAL,g);
            for(int side=0;side<4;side++){
                Frame a=g.offset({},basis(side*PI*.5f));
                int panes=detail?11:7;
                for(int i=0;i<panes;i++){
                    float u=(i+.5f)/panes;
                    float x=(2*u-1)*w;
                    if(rand.f()<.87f){
                        V c=lerp(roseLamp,goldLamp,rand.f())*rand.range(.58f,.97f);
                        float sw=w*.81f/panes;
                        V p=a.at(x,.655f*h,w+.02f*size);
                        flat(p-a.x*sw-Y*.22f*h,p+a.x*sw-Y*.22f*h,p+a.x*sw+Y*.22f*h,p-a.x*sw+Y*.22f*h,GLOW,c);
                    }
                    if(i%2==0)box(a.at(x,.59f*h,w+.07f*size),{.046f*size,h*.38f,.049f*size},vermilion,WOOD,a);
                    if(detail){
                        float xx=x*1.26f;
                        box(a.at(xx,h*.433f,w*1.27f),{.027f*size,h*.163f,.028f*size},vermilion,WOOD,a);
                    }
                }
                box(a.at(0,h*.54f,w+.066f*size),{w,.033f*size,.038f*size},charcoal,WOOD,a);
                if(detail){
                    box(a.at(0,h*.56f,w*1.266f),{w*1.27f,.039f*size,.045f*size},post,WOOD,a);
                    box(a.at(0,h*.885f,w*1.045f),{w*1.18f,.1f*size,.13f*size},vermilion,WOOD,a);
                    lantern(a.at(1.45f*w,h*.86f,1.45f*w),.12f*size);
                }
                auto roof=[&](float u,float v){
                    float x=u*2-1;float l=lerp(1.61f,j==floors-1?.026f:.624f,v);
                    float y=h*(.965f+.238f*pwr(fabsf(x),3)*sq(1-v)+.18f*v+(j==floors-1?1.04f:.36f)*v*v);
                    return a.at(x*l*w,y,l*w);
                };
                grid(16,7,ROOF,[&](float u,float v){
                    V c=lerp(slate,charcoal,v);
                    return Pt{roof(u,v),c};
                });
                for(float v:{0.f,1.f}){
                    strand(17,5,WOOD,[&](float u){return Knot{roof(u,v)-Y*size*.062f,.087f*size,vermilion};});
                    strand(17,4,METAL,[&](float u){return Knot{roof(u,v),.04f*size,gold};});
                }
                strand(8,5,METAL,[&](float v){return Knot{roof(0,v),size*.073f,slate*1.66f};});
                V peak=roof(0,0);rod(peak,peak+Y*.231f*size,.057f*size,.014f*size,gold,METAL,7);
            }
            y+=h*1.382f;
        }
        V pos=f.o+Y*y;
        rod(pos,pos+Y*2.77f*scale,.073f*scale,.018f*scale,gold,METAL,7);
        for(int j=0;j<9;j++){
            V c=pos+Y*(1.06f+j*.151f)*scale;
            rod(c,c+Y*.079f*scale,(.28f-.019f*j)*scale,.089f*scale,slate,ROOF,9);
        }
        ball(pos+Y*2.71f*scale,.131f*scale,lamp,GLOW,9);
    }
    void island(V top,float w,float h,int n,int detail=0){
        const int seg=19;
        float seed=rand.f()*206;
        auto edge=[&](float u){
            V n=hor(TAU*u);
            return n*w*(.93f+.24f*noise2(n.x*3+seed,n.z*3));
        };
        grid(seg,9,ROCK,[&](float u,float v){
            float r=1.-.88f*pwr(v,1.74f);
            float z=fbm(cosw(u)*3.f+seed,wave(u)*3.f+v);
            V o=top+edge(u)*r*(.64f+z*.52f)-Y*(h*v+.062f*w*z);
            V c=lerp(rock,rgb(0x221d38),v)*(.44f+z);
            return Pt{o,c};
        },true);
        for(int i=0;i<seg;i++){
            V a=top+edge(float(i)/seg)*.87f,b=top+edge(float(i+1)/seg)*.87f;
            tri({top,moss},{a,moss*.83f},{b,moss*.71f},MOSS);
        }
        for(int j=0;j<29;j++){
            V delta=edge(rand.f())*rand.range(.64f,.98f);
            float H=h*rand.range(.16f,.48f),r=w*rand.range(.095f,.264f);
            V q=top+delta+Y*rand.range(-.095f,.057f)*w;
            basalt(q-Y*H,{r,H,r},rock*rand.range(.7f,1.21f),true,7,rand.i++);
            if(j%3==0)fir(q,w*rand.range(.308f,.73f),detail&&j%2);
        }
        for(int j=0;j<n;j++){
            V o=top+(j?hor(j*2.9f+rand.f()*.4f)*w*.68f:zero);
            float scale=w*(j?.082f:.163f);
            pagoda(Frame(o,basis(rand.sym()*PI)),scale,j?2:4,detail&&j==0);
        }
        if(detail)sakura(top+edge(.12f)*.59f,w*.84f,1.34f,1);
        V front=unit(V{-top.x,0,-top.z},Z);
        for(int j=0;j<(detail?3:1);j++){
            V n=rot(front,Y,rand.sym()*1.2f);
            curtain(top+n*w*1.022f,w*rand.range(.061f,.19f),h*rand.range(2.f,3.5f),n,detail);
        }
    }
    void range(){
        for(int k=0;k<3;k++){
            float radius=71+36*k;
            auto ridge=[&](float u,float v){
                V vdir=hor(TAU*u);
                float a=fbm(vdir.x*6.3f+16*k+4,vdir.z*6.3f+v*.72f,6);
                float b=fbm(vdir.x*27.4f-33,vdir.z*27.4f+v*.85f,4);
                float breakInRidge=ss(.18,.55,fabsf(vdir.x));
                float h=radius*(.013f+.42f*sq(a)+.09f*b+.051f*k)*(.42f+.58f*breakInRidge);
                h+=radius*.049f*fbm(vdir.x*93.65f,vdir.z*111.f+v);
                float r=radius*(.79f+.28f*v+.132f*b+.12f*a);
                return vdir*r+Y*lerp(-14.f,h,v);
            };
            grid(871,25,RIDGE,[&](float u,float v){
                V q=ridge(u,v);
                float ice=ss(.239f,.38f,q.y/radius+.08f*noise2(q.x*.23f,q.z*.24f));
                return Pt{q,lerp(rgb(0x273450),rgb(0xbfbbe4),ice),1,float(k),0};
            },true);
        }
    }
    void vista(){
        range();
        island({-23,3,-33},8,19,3,1);
        island({21,6,-36},8,17,2,1);
        island({-13,14,-58},4.8f,9,1);
        island({-36,9,-9},7.7f,15,1);
        island({37,7,4},7.2f,13,1);
        island({-21,1,24},7.8f,14,1);
        island({9,7,39},9.1f,21,3);
        island({31,3,26},6.8f,14,1);
        for(int j=0;j<19;j++){
            V center=hor(j*TAU/19+.041f)*rand.range(44.f,69.f)+Y*rand.range(1.f,19.f);
            float w=rand.range(1.19f,4.11f);
            if(fabsf(center.x)>13)island(center,w,w*rand.range(1.2f,3.1f),(j%5==0)?1:0);
        }
    }
    void shore(){
        for(int j=0;j<38;j++){
            float a=TAU*j/38,far=rand.range(19.f,25.f);
            if(fabsf(sinf(a))<.31f)continue;
            V q=hor(a)*far;
            float y=rand.range(.29f,3.34f);
            basalt(q+Y*(y-1.99f),{3.46f,2.f,3.26f},rock,true,9,319*j);
            if(j%4==2||j%4==0)sakura(q+Y*y,rand.range(3.75f,7.05f),a-PI,0,j%4==0?peach:rgb(0xf34734));
            for(int k=0;k<6;k++){
                V base=q+V{rand.sym()*2.1f,y,rand.sym()*2.1f};
                fir(base,rand.range(1.9f,6.2f),false);
                basalt(q*.79f+V{rand.sym()*2.4f,-.35f,rand.sym()*2.4f},V{1.36f,rand.range(.39f,.94f),1.04f},rock,true,6,j*421+k);
            }
        }
        for(int s:{-1,1}){
            for(int j=0;j<5;j++){
                V q={s*(8.6f+j*1.23f),.0f,-8.7f+j*3.82f};
                basalt(q-Y*.43f,{1.62f,.61f,1.48f},rock,true,6,j*51+s);
                if(j==0||j==4)sakura(q,5.92f,PI*.5f*-s,2);
                else if(j==3)fir(q,3.7f,true);
                else spray(q+Y*.33f,{1.5f,.75f,1.33f},moss,false,90);
            }
            for(int j=0;j<8;j++){
                V q=V{float(j*2.3f-8),.0f,9.1f*s};
                if(fabsf(q.x)<3.6f)continue;
                basalt(q-Y*.19f,{.61f,.36f,.58f},rock,false,7,j*17+s);
                lantern(q+Y*.93f,.21f,true);
            }
        }
        pagoda(Frame({-14.6f,1.46f,-10.2f},basis(.8f)),1.65f,4,true);
        pagoda(Frame({15.4f,1.12f,8.5f},basis(-.5f)),1.38f,4,true);
        pagoda(Frame({-6.7f,1.47f,18.5f},basis(.35f)),1.15f,3,true);
        gate(Frame({0,0,-10.5f}),1.38f,true);
        gate(Frame({0,0,12.5f}),1.13f,true);
        for(int j=0;j<4;j++){
            gate(Frame({0,-.69f,-16.2f-4.35f*j}),1.07f-.103f*j,false);
        }
        for(int i:{-1,1}){
            lights({3.6f*i,5.87f,-10.5f},{11.7f*i,4.2f,-7.1f},1.74f,7,.162f);
            lights({11.7f*i,4.2f,-7.1f},{14.2f*i,6.82f,1.1f},1.07f,8,.16f);
            lights({3.1f*i,5.07f,12.5f},{11.08f*i,4.76f,7.4f},1.42f,6,.181f);
            for(int k=0;k<3;k++){
                V a={i*(8.2f+.87f*k),0,-6.5f+6.87f*k};
                if(k!=1)gate(Frame(a,basis(PI*.5f)),.72f,false);
            }
        }
        // A submerged ceremonial stair under the avenue of gates.
        for(int j=0;j<26;j++){
            box({0,-.17f+j*.122f,-10.53f-j*.536f},{3.36f,.117f,.296f},slate,ROCK);
        }
        for(int s:{-1,1})for(int j=0;j<13;j++){
            V o={s*3.19f,.035f+j*.245f,-10.52f-j*1.07f};
            box(o,{.167f,.47f,.167f},rock,ROCK);
            lantern(o+Y*.85f,.141f,true);
        }
    }
};
}
