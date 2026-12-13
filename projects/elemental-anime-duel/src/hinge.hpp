#pragma once
#include "descent.hpp"
namespace Score {
constexpr int stones=28;
constexpr float tileArc=TAU/stones;
// One articulated solid for the enamel, seam, ankles, loose stones and
// hand on the ground. The first jolt takes up the play in the pivot. Its
// last pin shears under the second load. From there it falls ballistically.
inline Frame dialStone(float b,int id){
    float k=ss(426.717f,424.13f,b);
    float n=abs(id);
    float lag=k*n*.051f;
    float echo=pulse(427+n*.114f,427.27f+n*.114f,427.97f+n*.114f,b);
    float az=rad(ringAz(b))+tileArc*id;
    V axis=hor(az);
    float jump=(id==0?.0f:.276f*echo);
    float hover=ringRise(b-lag)+.261f*k*wave(id*4.76f+b*.44f)+jump;
    float r=sunRadius+.281f*k*(1+.37f*wave(id*.31f-b*.37f));
    float tilt=k*.07f*wave(id*2.13f+b*.198f);
    Frame start(axis*r+Y*hover,basis(az,tilt,-tilt*.69f));
    if(id!=-1||b<484.061f)return start;
    float slip=ss(486.759,487.317,b);
    float shock=pulse(484.06,484.357,484.73,b);
    float strain=curve(b,{{484.117,0},{484.381,.041},{484.559,.006},{484.879,.017},
                           {486.621,.024},{487,.077,.33},{487.219,.137},{487.477,.106},
                           {487.953,.119},{488.394,.137},{488.89,.116},{489.093,.134,.11}});
    float t=clamp(music.sec(b)-music.sec(489.093f),.0f,4.67f);
    float depth=2.104f*strain+.13f*slip+.049f*shock+t*(.913f+8.11f*t);
    float turn=strain+t*(.291f+.769f*ss(.189f,.719f,t));
    float out=ss(.33,.67,t);
    float pitch=.031f*slip+.017f*shock-out*(t*.86f);
    float yaw=out*1.61f*t;
    V move={-.023f*slip-t*.419f*out,-depth,.039f*shock-out*1.67f*t};
    return start.offset(move,basis(yaw,pitch,turn));
}
// Place feet in level dial space once. Store the rest-space position so
// the sole stays on its mark through the spring and the drop.
inline Frame looseDeck(float b){
    auto flat=calendar(b);
    auto rest=dialStone(483,-1);
    auto tile=dialStone(b,-1);
    float angle=tileArc;
    return Frame(tile.at(rest.inv(flat.o-rest.o)),tile.yaw(angle));
}
}
