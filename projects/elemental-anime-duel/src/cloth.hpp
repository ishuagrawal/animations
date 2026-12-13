#pragma once
#include "costume.hpp"

// The strips are solved in world space. Their roots follow the rig exactly.
// Each subsequent point consumes a fixed length of fabric and follows the air
// at its own delay. Previous positions of the rig supply the inertial pull.
struct Wake {
    V pull[6]{};
    float curl[2]{};
    V at(float u)const{return through(std::array<V,6>{pull[0],pull[1],pull[2],pull[3],pull[4],pull[5]},u);}
};
struct Drapery {
    const Rig& r;
    Palette p;
    bool ice;
    int id;
    float t,w;
    V draft,side,up,fw;
    Wake wake;
    Drapery(const Rig& rig,Wake trail={}):r(rig),p(rig.pl.ice),ice(rig.pl.ice),id(ice?33:13),
        t(film.anim),w(r.pl.pose.wind),draft(r.wind),side(r.waist.x),up(r.waist.y),fw(r.waist.z),wake(trail){}
    V avoid(V v,const Link& l,float rad,float u)const{
        V a=l.a,b=l.b;
        V nearest=lerp(a,b,sat(dot(v-a,b-a)/max(.0001f,len2(b-a))));
        V delta=v-nearest;
        float gap=len(delta);
        if(gap<rad)v+=unit(delta,-fw)*(rad-gap)*ss(.012,.15,u);
        return v;
    }
    void coat(float s,int part){
        InkGroup pane(id+.25f+part*.125f+s*.03125f);
        // Cut from the waist in overlapping curved panels, with a longer centre.
        Frame f=r.waist;
        int cols=15,rows=18;
        float base=part==0?.83f:part==1?1.71f:2.45f;
        float span=part==0?1.27f:part==1?1.13f:.94f;
        float len=ice?(part==0?.433f:part==1?.728f:.865f):(part==0?.352f:part==1?.483f:.552f);
        float time=t*5.2f+.3f*s+part*.41f;
        V col=ice?(part==1?p.main:p.white):(part==0?p.main:part==1?p.deep:p.main);
        V bottom=ice?(part==1?p.deep:p.main):(part==1?p.main:rgb(0xff8427));
        vector<V> pts((cols+1)*(rows+1));
        auto at=[&](int i,int j)->V&{return pts[i+j*(cols+1)];};
        for(int i=0;i<=cols;i++){
            float u=float(i)/cols;
            float a=(base+u*span)*s;
            V radial=f(hor(a));
            V pos=f.at(.157f*sinf(a),.086f,.126f*cosf(a));
            float length=len*(.87f+.125f*u+.091f*arc(u)-.089f*ss(.87,1,u));
            float drape=1+.06f*cosf(6*PI*u);
            float away=s*(.23f+.14f*part+.093f*wave(1.6f*u));
            at(i,0)=pos;
            for(int j=1;j<=rows;j++){
                float v=float(j)/rows,phi=time+u*.75f-v*3.5f;
                float gust=ss(0,.62,v);
                V tail=r.base.x*away-drape*r.base.y*.75f-drape*r.base.z*.21f;
                V flow=draft*(.87f+.25f*part)+wake.at(v)*.47f;
                tail+=flow*(.48f+.71f*gust)+Y*(-.29f+.25f*w);
                tail+=radial*(.31f+.58f*(1-gust)+.17f*wave(u*2.7f+.22f*v));
                tail+=r.base.y*((.25f+.18f*w)*sinf(phi)*gust);
                tail+=r.base.x*((.21f+.12f*w)*cosf(phi*.87f)*v);
                V outward=radial*.91f-f.y*.62f;
                V tangent=unit(lerp(outward,tail,ss(.005,.26,v)));
                V end=pos+tangent*(length/rows);
                end=avoid(end,r.legs[s>0?1:0],ice?.113f:.143f,v);
                pos=end;if(look.reflect&&pos.y<look.ground+.01f)pos.y=look.ground+.01f;
                at(i,j)=pos;
            }
        }
        auto sample=[&](float u,float v){
            float a=sat(u)*cols,b=sat(v)*rows;int i=min(int(a),cols-1),j=min(int(b),rows-1);
            V x=lerp(at(i,j),at(i+1,j),a-i),y=lerp(at(i,j+1),at(i+1,j+1),a-i);
            return lerp(x,y,b-j);
        };
        grid(cols,rows,SILK,[&](float u,float v){
            V c=lerp(col,bottom,ss(.36,1,v));
            if(u<.044f||u>.956f||v>.966f)c=p.dark;
            return Pt{sample(u,v),c,1,ice?7.f:6.f,len*2};
        });
        for(float u:{0.f,1.f}){
            strand(rows,5,SATIN,[&](float v){return Knot{sample(u,v),.005f,p.dark};});
            strand(rows,4,METAL,[&](float v){return Knot{sample(lerp(u,.5f,.093f),v),.0026f,p.gold};});
        }
        for(float v:{.923f,.988f})
            strand(cols,5,v>.95f?METAL:LACQUER,[&](float u){return Knot{sample(u,v),v>.95f?.0035f:.004f,v>.95f?p.gold:p.deep};});
        if(ice&&part==1){
            for(float u:{.04f,.98f}){
                V a=sample(u,1),b=a+unit(a-sample(u,.92f))*.047f;
                rod(a,b,.002f,.002f,p.gold,METAL,5);
                diamond(Frame(b,upright(a-b,side)),.011f,.025f,.008f,p.light,GEM);
            }
        }
    }
    void streamer(V root,V launch,V widthAxis,float length,float width,float s,int type){
        InkGroup group(id+.6875f+s*.03125f+(type==2?.125f:0));
        const int N=36;
        array<V,N+1> centers,sides,normals;
        V d=unit(launch),pt=root;
        V initial=unit(reject(widthAxis,d),ortho(d)),edge=initial;
        float phase=t*6.8f+s*1.1f+type;
        for(int i=0;i<=N;i++){
            float v=float(i)/N;
            float fl=phase-v*(6.2f+.8f*w);
            float curl=sinf(fl*.77f)*(.64f+.59f*w);
            V dir=-r.base.z*(.7f+.23f*w)+Y*(-.66f+.42f*w+curl)+r.base.x*(.38f*cosf(fl)+s*.33f);
            if(type==1)dir+=r.base.x*s*.32f+Y*(.27f+.33f*sinf(fl*1.4f));
            if(type==2)dir+=r.base.x*.31f*s-Y*.54f;
            dir+=draft*.86f+wake.at(v)*.87f;
            dir=unit(dir);
            V turn=unit(lerp(launch,dir,ss(.02f,.32f,v)));
            if(i>0){
                d=unit(lerp(d,turn,.54f));
                pt+=d*(length/N);
            }
            centers[i]=pt;
            edge=unit(reject(edge,d),ortho(d));
            sides[i]=rot(edge,d,(.85f*sinf(fl*.86f)+.57f*s*v)*ss(.0,.38,v));
            normals[i]=cross(d,sides[i]);
        }
        auto surface=[&](float u,float v){
            float q=u*2-1;
            if(type!=2)v*=1-.14f*(1-fabsf(q))*ss(.65,1,v);
            float w0=width*(.75f+.23f*ss(0,.18,v)+.091f*sinf(v*8));
            if(type==2)w0*=.89f*pwr(1-v,.39f)+.01f;
            float crease=.12f*sinf(13*u+v*4+phase)*v;
            return through(centers,v)+through(sides,v)*(q*w0)+through(normals,v)*w0*(crease+.21f*arc(u));
        };
        grid(12,N,SILK,[&](float u,float v){
            V c=ice?lerp(p.white,p.light,ss(.06,1,v)):lerp(p.main,rgb(0xff7c23),ss(.29,.98,v));
            if(type==2)c=lerp(p.deep,p.light,v);
            if(type==1&&s<0)c=ice?lerp(p.main,p.deep,v):lerp(p.deep,p.main,v);
            return Pt{surface(u,v),c*(.94f+.06f*wave(u*3+v)),1,type==2?0.f:5.f,1};
        });
        for(float u:{0.f,1.f})
            strand(N,4,SATIN,[&](float v){return Knot{surface(u,v),.0023f,p.deep};});
    }
    void draw(){
        for(float s:{-1.f,1.f}){
            for(int j=0;j<3;j++)coat(s,j);
            if(!ice){
                V pos=r.chest.at(-.11f,.237f,-.113f);
                streamer(pos,unit(-r.chest.z+.14f*up+s*.39f*side),up,
                         s<0?1.16f:1.48f,s<0?.061f:.086f,s,1);
            }else{
                V pos=r.chest.at(s*.106f,.221f,-.086f);
                streamer(pos,unit(-r.chest.z+s*.512f*side+.16f*up),up,1.08f,.069f,s,1);
                V o=r.head.at(.068f*s,.036f,-.116f);
                ball(o,.031f,p.deep,LACQUER);ring(o,r.head.z,.032,.004,p.gold,METAL,20);
                streamer(o,unit(-r.head.z+.26f*r.head.y+s*r.head.x*.65f),r.head.y,.88f,.051f,s,2);
            }
        }
        V knot=r.waist.at(.14f,.127f,.071f);
        V flow=unit(-r.waist.y+r.waist.x*.34f+draft*.73f+wake.at(.52f)*.47f);
        V end=knot+flow*.205f;
        strand(14,5,LACQUER,[&](float u){return Knot{bez(knot,knot+side*.127f-Y*.06f,end,u),.0055f,p.main};});
        ball(end,.02f,metal(),METAL);
        tassel(end,end+flow*.121f,.021f,p.main,metal(),p.light,.36f);
    }
    V metal()const{return p.gold;}
};
inline void costume(const Rig& r,Wake trail={}){
    if(!r.pl.visible)return;
    Atelier outfit(r);
    for(int j:{0,1})outfit.curl[j]=trail.curl[j];
    outfit.draw();Drapery(r,trail).draw();
}
