#pragma once
#include "hair.hpp"
void diamond(Frame f,float width,float height,float thick,V c,int mat=GEM){
    for(int k:{-1,1}){
        V a=f.at(0,height,0),d=f.at(0,-height,0),o=f.at(.0f,.0f,thick*k);
        for(int j:{-1,1}){
            V b=f.at(j*width,0,0);
            tri({a,c},{b,c*.79f},{o,c*1.12f},mat);
            tri({d,c*.75f},{b,c},{o,c*.96f},mat);
        }
    }
}
void starMotif(Frame f,int rays,float size,V col,int mat=METAL,float ratio=.59f){
    V o=f.o;
    for(int i=0;i<rays;i++){
        float q=i*TAU/rays,r=size*((i%2)?ratio:1);
        V u=(f.x*sinf(q)+f.y*cosf(q))*r,v=(f.x*cosf(q)-f.y*sinf(q))*size*.12f;
        V a=o+u*.39f+v,b=o+u*.39f-v,p=o+u,z=o+f.z*size*.12f;
        tri({a,col},{p,col},{z,col*1.2f},mat);
        tri({b,col*.83f},{p,col},{z,col},mat);
    }
}
void buckle(Frame f,float r,Palette p,int count=10){
    auto at=f.o;
    rod(at-f.z*r*.16f,at,r,r*.89f,p.gold,METAL,20);
    ring(at,f.z,r*.825f,r*.077f,p.deep,LACQUER,22,5);
    starMotif(f.offset({0,0,.06f*r}),count,.84f*r,p.gold,METAL,.92f);
    ring(at+f.z*r*.14f,f.z,r*.39f,r*.06f,p.dark,INK,21,5);
    ell(at+f.z*r*.16f,one*(.315f*r),p.orb,GEM,f,14,9);
}
void tassel(V a,V end,float r,V color,V gold,V accent,float twist){
    Ax f=upright(a-end,X);
    float L=len(a-end);
    loft(Frame(a,f),{{0,.22f*r,.22f*r},{-L*.12f,.64f*r,.64f*r},{-L*.85f,r,r},{-L,1.16f*r,r}},color,SILK,17,.14f,7);
    for(int i=0;i<9;i++){
        float q=i*TAU/9;
        V d=f(hor(q));
        V b=a+d*(.58f*r),c=end+d*1.18f*r;
        stroke(5,.059f*r,i%3?accent:gold,[&](float x){return lerp(b,c,x)+f(hor(q+1.57f))*r*(x*x)*twist;},SATIN,.55f);
    }
    rod(a,a+(end-a)*.19,.64f*r,.77f*r,gold,METAL,10);
}
void headpieces(bool cool,Expression e,V flow,V down){
    Palette p(cool);
    InkGroup id(cool?34:14);
    float t=film.anim;
    if(cool){
        // Moon comb pinned through the left-side locks. The pendants respond
        // to the local gravity vector, acceleration and air moving past the face.
        for(float s:{-1.f,1.f}){
            Frame f({s*1.008f,.401f,.694f},basis(s*.801f,.0f,s*.14f));
            float scale=s<0?1:.67f;
            for(int i=0;i<3;i++){
                Frame l=f.offset({0,.01f,-.023f},basis(-s*.52f,.05f,-s*(.35f+.405f*i)));
                float h=(.83f-.123f*i)*scale;
                V root=l.o,tip=l.at(.072f*s,h,-h*.28f);
                grid(9,12,METAL,[&](float u,float v){
                    float w=pwr(arc(v),.83f)*(.086f-.007f*i)*scale;
                    V pos=lerp(root,tip,v)+l(w*(u-.5f)*2,.0f,w*arc(u)*.47f)-l.x*s*w*.61f;
                    V c=u<.18f||u>.9f?p.gold:lerp(p.deep,p.light,v);
                    return Pt{pos,c};
                });
                cubic(root,l.at(-.028f*s,h*.44f,.081f),l.at(0,h*.52f,-.037f),tip,.008f*scale,p.gold,METAL,12,.4f);
            }
            ring(f.at(0,0,.077f),f.z,.178f*scale,.027f*scale,p.gold,METAL,24,6);
            ring(f.at(0,0,.077f),f.z,.127f*scale,.036f*scale,p.deep,LACQUER,24,7);
            starMotif(f.offset({0,0,.127f}),8,.261f*scale,p.gold);
            diamond(f.offset({0,0,.16f}),.065f*scale,.134f*scale,.052f*scale,p.orb);
            V a=f.at(.028f*s,-.154f*scale,.029f);
            V b=a+unit(down+.28f*flow+.04f*X*sinf(t*4+s)+X*s*.044f)*(.443f*scale);
            rod(a,b,.011f,.009f,p.gold,METAL,6);
            for(float u:{0.f,.26f,.84f,1.f})ball(lerp(a,b,u),.032f,u>.7?p.gold:p.light,GEM,9);
            diamond(Frame(b+(b-a)*.44f,upright(a-b,f.z)),.064f*scale,.181f*scale,.05f*scale,p.main);
        }
    }else{
        for(float s:{-1.f,1.f}){
            V a{s*.984f,-.397f,.053f};
            Frame f(a,basis(s*.762f,.0f,.22f*s));
            ring(f.at(.0f,-.039f,.026f),f.z,.076f,.019f,p.gold,METAL,20,7);
            ball(a+f.z*.075f,.036f,p.orb,GEM);
            if(s>0){
                V x=a+f(.0f,-.109f,.044f);
                V d=unit(down+flow*.44f+X*(.067f*sinf(5.f*t)+.1f));
                V b=x+d*.139f;
                rod(x,b,.011f,.013f,p.gold,METAL,6);
                ell(b,{.05f,.063f,.05f},p.main,GEM,upright(d));
                tassel(b,b+d*.27f,.044f,p.main,p.gold,p.light,.23f);
            }
        }
        for(int k:{0,1}){
            V x{-.873f-k*.063f,.581f-k*.13f,.756f};
            V b=x+V{.227f,.213f,.057f};
            rod(x,b,.016f,.018f,p.gold,METAL,7);
            ball(b,.024f,p.gold,METAL,9);
        }
    }
}
void drawHead(Frame f,bool cool,Expression e,V wind,V down){
    if(cam.dist(f.o)<-.31f)return;
    LocalSpace obj(f,HEAD*(cool?.978f:1.f));
    Face head(cool,e);
    head.gravity=f.inv(down);head.air=f.inv(wind)*e.wind;
    head.draw();
    Coiffure hair(cool,e,f.inv(wind));hair.draw();
    headpieces(cool,e,f.inv(wind)*e.wind,f.inv(down));
}
