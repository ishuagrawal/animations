#pragma once
#include "staccato.hpp"
namespace Score {
struct Flight {
    float start,finish;
    Point from,to;
    V o,end,lift,sweep;
    int side;
    float power;
    int seed,form=0;
    float frac(float b)const{return (b-start)/(finish-start);}
    V at(float u)const{
        float q=arc(u);
        return lerp(o,end,u)+(lift+sweep*(2*u-1))*q;
    }
    V tangent(float u)const{return unit(at(u+.01f)-at(u-.01f));}
};
vector<Flight> flights;
inline void summon(){
    auto fling=[](int color,float from,float to,Point launch,Point contact,V aim,V curve,V sway,float power){
        Flight j{from,to,launch,contact,{},aim,curve,sway,color,power,int(flights.size()+372)};
        flights.push_back(j);
    };
    for(int j=0;j<3;j++){
        Point left=j==1?LBACK:LHAND;
        Point right=j==2?RFOOT:RHAND;
        float s=j-1;
        fling(-1,66.5f+j,68+j,RHAND,left,{},Y*(j==1?.75f:.13f)+Z*s*.738f,-Z*.49f+Y*.38f*s,.842f+j*.067f);
        fling(1,74.5f+j,76+j,left,right,{},Y*(.743f-.76f*j)+Z*s*.69f,Z*.61f+Y*.21f*s,.91f+.143f*j);
        for(int co:{-1,1}){
            float at=j==2?93.29f:j==1?92.11f:91.37f;
            fling(co,at,92+j,co==1?LHAND:RHAND,FIXED,midpointArc(j),Y*(.39f+.44f*j)+basis(45*DEG).z*(s*.67f),Y*-.457f,j==2?1.45f:1.17f);
        }
    }
    fling(1,16.41,18,LHAND,RHAND,{},Y*.79f,-Z*1.28f,1.03f);
    fling(-1,18.71,19.85,RHAND,LHAND,{},Y*.43f-Z*1.19f,Y*.72f,.92f);
    fling(-1,20.31,22.02,RHAND,FIXED,{-6.7f,.06f,.57f},Y*1.33f,Y*.45f,.84f);
    fling(-1,22.27,24,RHAND,LHAND,{},Y*.23f+Z*1.11f,Z*.21f,.71f);
    for(int side:{-1,1}){
        fling(side,side>0?27.25f:27.33f,28.5f,side>0?LHAND:RHAND,FIXED,{0,1.24f,.108f},Y*.81f+Z*side*.228f,Y*.62f,1.2f);
    }
    fling(1,99.5,101,LHAND,RHAND,{},Y*.42f,-Z*.73f,.66f);
    fling(-1,101.04f,102.49f,RHAND,FIXED,{-4.56f,.09f,-.86f},Y*.37f,Z*1.67f,.37f);
    fling(1,107.5f,108.79f,LBACK,FIXED,{3.18f,.05f,-.31f},Y*.47f,-Z*.73f,.49f);
    fling(-1,109.f,110.86f,RHAND,LHAND,{},Y*.19f,Z*.84f,.664f);
    for(int side:{-1,1})fling(side,249,249.5,side==1?LHAND:RHAND,FIXED,{.211f,2.39f,-.273f},Y*.61f*side,Z*.66f,1.07f);
    auto koi=[](float launch,float touch,Point a,Point b,V arc,V counter,float scale){
        flights.push_back({launch,touch,a,b,{},{},arc,counter,-1,scale,int(flights.size())+377,1});
    };
    koi(191,193,RHAND,LHAND,{.461f,1.021f,1.651f},{-.426f,-1.127f,1.134f},1.013f);
    koi(191.5,195,RBACK,LBACK,{.098f,1.87f,-1.144f},{-.828f,.891f,-.64f},1.162f);
    koi(193,197,RHAND,LFOOT,{1.863f,-2.37f,.991f},{.172f,-1.417f,-1.174f},1.317f);
}
inline const Flight& flightFrom(float at){
    for(const auto& f:flights)if(fabsf(f.start-at)<.001f)return f;
    throw std::runtime_error("missing flight");
}
}
