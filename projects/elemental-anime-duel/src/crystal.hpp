#pragma once
#include "promise.hpp"
namespace FX {
// A bulged ice window. The unbroken faces are the very same pieces that
// leave the surface: each cell has a matching seam, a bevel and thickness.
// Growth and failure propagate from the struck centre to the perimeter.
struct Glaze {
    Frame face;
    float radius,thickness,growth,age;
    int seed;
    float kick=1,gravity=9.81f;
    V push{};
    using Poly=vector<V>;
    static Poly bisect(const Poly& p,V n,float distance){
        if(p.empty())return {};
        Poly out;
        V a=p.back();float u=dot(n,a)-distance;
        for(V b:p){
            float v=dot(n,b)-distance;
            if((u>0)!=(v>0))out.push_back(lerp(a,b,u/(u-v)));
            if(v<=0)out.push_back(b);
            a=b;u=v;
        }
        return out;
    }
    void cell(const Poly& poly,V centre,int key)const{
        Rand rd(key*7543+seed*929);
        float norm=len(centre);
        float reach=ss(.17f*norm,.43f+.573f*norm,growth);
        if(reach<=.017f)return;
        V axis=unit(centre,X);
        float y=radius*reach;
        float travel=max(0.f,age-norm*.034f);
        float life=ss(rd.range(.767f,1.343f),.091f,travel);
        if(life<.01f)return;
        float weight=1-expf(-travel*rd.range(1.971f,3.16f));
        V along=axis*rd.range(.753f,1.974f)+Z*rd.range(-1.419f,.216f)+rd.box()*.417f;
        V momentum=(face(along)*radius+push)*kick;
        V ejection=momentum*weight-Y*(.5f*gravity*travel*travel);
        V at=face.at(centre*y)+ejection;
        if(cam.dist(at)<radius*.24f+.14f)return;
        Ax spin=face.turn(face(rd.dir()),rd.range(-13.37f,13.71f)*weight);
        V normal=spin.z;
        V color=lerp(V{.023f,.321f,.69f},V{.126f,.78f,1.26f},rd.f());
        float depth=thickness*rd.range(.71f,1.13f)*life*reach;
        float salt=rd.f()*116.7f;
        float size=y*life;
        float advance=ss(.0f,.064f,travel+norm*.009f);
        float gap=(.004f+.21f*advance+(1-reach)*.981f);
        auto vertex=[&](V v,float inset,float z,float fac){
            V q=lerp(v,centre,min(.993f,inset+gap));
            V p=at+spin(q-centre)*size+normal*(-len2(q)*size*.113f+z*depth);
            return Pt{p,color*fac,1,salt,depth*2.31f};
        };
        float glaze=rd.range(.047f,.122f);
        float bevel=rd.range(.394f,.768f);
        LayerScope glass(LIQUID);InkGroup g(-1);
        Pt top=vertex(centre,0,1.036f,.843f);
        Pt foot=vertex(centre,0,-1,.369f);
        for(int i=0;i<int(poly.size());i++){
            V a=poly[i],b=poly[(i+1)%poly.size()];
            Pt l=vertex(a,glaze,1,1),r=vertex(b,glaze,1,1);
            Pt m=vertex(a,0,bevel,1.437f),n=vertex(b,0,bevel,1.437f);
            Pt A=vertex(a,0,-1,.54f),B=vertex(b,0,-1,.54f);
            tri(top,l,r,PRISMICE);quad(l,m,n,r,PRISMICE);
            quad(A,B,n,m,PRISMICE);tri(foot,B,A,PRISMICE);
            float edge=ss(.923f,.992f,min(len(a),len(b)));
            float flash=(.5f+.5f*wave(salt+.957f*i+travel*2.17f));
            float burn=pulse(-.083f,.024f,.167f,age-norm*.047f);
            if(edge>.137f||flash>.839f||burn>.1f){
                V v0=l.p+unit(cam.eye-l.p)*depth*.24f;
                V v1=r.p+unit(cam.eye-r.p)*depth*.24f;
                ray(v0,v1,size*(.005f+.011f*edge+.0081f*burn),white(-1),life*(.17f+.377f*edge+.517f*burn));
            }
            if(i==0&&flash>.873f)gleam(m.p,-1,size*.129f,flash*life,-.17f);
        }
    }
    void draw(int count=54)const{
        if(growth<.018f||radius<.023f||age>1.411f)return;
        Poly rim,sites;
        Rand rd(seed*771);
        for(int i=0;i<36;i++){
            float u=i/36.f;
            float angle=roundf(6*u)/6.f;
            float r=.886f/cosf(TAU*(u-angle));
            rim.push_back((X*cosw(u)+Y*wave(u))*r);
        }
        for(int i=0;i<count;i++){
            float u=i*.618034f+rd.sym()*.034f;
            float r=i==0?.001f:(i+rd.range(-.312f,.324f))/count;
            sites.push_back((X*cosw(u)+Y*wave(u))*pwr(r,.623f));
        }
        for(int i=0;i<count;i++){
            V v=sites[i];Poly polygon=rim;
            for(int j=0;j<count;j++)if(i!=j){
                V u=sites[j];
                if(len2(v-u)>.381f)continue;
                polygon=bisect(polygon,u-v,(len2(u)-len2(v))*.5f);
            }
            if(polygon.size()<3)continue;
            V c={};
            for(auto& v:polygon)c+=v;
            cell(polygon,c/float(polygon.size()),i);
        }
    }
};
inline void glasshouse(const Duo& d){
    float b=d.b;
    if(b<378.531f||b>386.591f)return;
    for(int j=0;j<3;j++){
        float meet=glassNote[j],start=meet-2.f;
        float age=d.sec-music.sec(meet);
        if(b<start-.08f||age>1.37f)continue;
        float grow=ss(start-.079f,meet-.316f,b);
        V from=spot(start,CAST,-1);
        V to=glassCentre(j);
        Ax tangent=j<2?glassPlane(j):facing(-sunbird(meet).root.z);
        float sign=(j==1?-1.f:1.f);
        V twist=tangent.x*(sign*(1.461f-.251f*j))+tangent.y*(.639f+.541f*j);
        auto sail=[&](float u){
            return lerp(from,to,u)+twist*arc(u)+tangent.z*(.531f*wave(u)*arc(u));
        };
        float u=ramp(start,meet-.263f,b);
        float k=u*(1+u*(1-u));
        V position=sail(k);
        Ax plane=tangent.roll(sign*1.87f*(1-k)).yaw(sign*1.067f*(1-k)).pitch(1.41f*(1-k));
        // The final guard stays with the pair of braced hands. Its centre
        // only settles into world space when the beak actually breaks it.
        if(j==2&&age<0){
            auto p=sunbird(b);
            float brace=ss(382.131f,382.946f,b);
            V reach=lerp(d.r.hand(),(d.r.hand()+d.r.hand(0))*.5f,ss(382.61f,382.946f,b));
            V normal=unit(lerp(unit(p.beak()-d.r.core()),tangent.z,brace));
            plane=facing(normal).roll((1-brace)*.987f);
            V guard=reach+normal*(.094f+.137f*(1-brace));
            position=lerp(guard,to,ss(382.967f,383.f,b));
            position+=plane.y*(.173f*(1-brace));
        }
        float widen=ss(.0f,.83f,grow);
        float radius=(j==0?1.189f:j==1?1.347f:.743f);
        float fade=ss(.217f,.0f,age);
        float life=fade*widen;
        float size=lerp(.67f,1.f,widen)*radius;
        Frame plate(position,plane);
        Glaze pane{plate,size,radius*.036f,grow,age,771+j*211,1.247f,9.81f,-plane.z*1.437f};
        pane.draw(j==2?69:51);
        if(life>.01f){
            float h=ss(.047f,-.04f,age);
            Frame top{plate.at(0,0,.053f*size),upright(plane.z,plane.y)};
            dendrite(top,size*.897f*sqrtf(grow),widen*h,1-fade,3);
            V q=position+plane.z*.041f;
            halo(q,-1,radius*1.337f,.37f*life);
            look.light(q,hue(-1),2.37f*radius,.811f*life);
            for(int i=0;i<6;i++){
                float w=i/6.f;
                V radial=crossSect(plane,w);
                V tip=position+(radial-plane.z*.091f)*radius*grow;
                flake(tip,radial*(.273f*life*h),.083f*life*h,-1,k*11+w);
                if(i%2)gleam(tip,-1,.427f*radius,life,.136f);
            }
        }
        if(age<.07f&&j<2){
            for(int i=0;i<5;i++){
                auto spiral=[&](float s){
                    float v=lerp(k,max(0.f,k-.296f),s);
                    V n=crossSect(plane,i*.2f+v*.47f-.31f*s);
                    return sail(v)+n*(grow*radius*(.237f+.53f*sq(1-s)));
                };
                quill(spiral,.0147f*life,-1,1.07f,23);
            }
        }
        if(j<2&&age<.013f){
            float strength=band(start-.028f,start+.087f,start+.73f,meet-.191f,b);
            float sweep=max(.0f,k-.661f);
            auto wake=[&](float s){
                float y=lerp(k,sweep,s);
                return sail(y)+crossSect(tangent,.71f*s+d.sec*.71f)*(.076f*arc(s));
            };
            ribbon(wake,[&](float u){return .084f*sqrtf(arc(u));},-1,17.1f+j,4,strength,33);
        }
        if(age>=0){
            shatter(to,-plane.z,-1,age,1.476f,456+j,1.23f,163);
            scald(to,-plane.z,plane.x*1.01f,radius*1.291f,age,.92f,.67f,113+j,37);
            if(age<.41f){
                float span=radius*(.23f+2.721f*out(age*2.52f));
                shell(to,plane.z,-1,span,.031f,ss(.373f,.013f,age),.091f,1,.056f,115);
            }
        }
    }
}
}
