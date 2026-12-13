#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <limits>
#include <numeric>
#include <sstream>
#include <string>
#include <utility>
#include <vector>
#include <functional>
#include <chrono>
#include <stdexcept>

using std::vector, std::array, std::string, std::min, std::max, std::clamp, std::pair;
using u32 = uint32_t;
constexpr float PI=3.141592653589793f, TAU=2*PI, DEG=PI/180;
inline float sq(float x){return x*x;}
inline float sat(float x){return clamp(x,0.f,1.f);}
inline float ramp(float a,float b,float x){return sat((x-a)/(b-a));}
inline float ease(float a){a=sat(a); return a*a*(3-2*a);}
inline float ss(float a,float b,float x){return ease((x-a)/(b-a));}
inline float pulse(float a,float b,float c,float x){return ss(a,b,x)*ss(c,b,x);}
inline float band(float a,float b,float c,float d,float x){return ss(a,b,x)*ss(d,c,x);}
inline float out(float x){return 1-sq(1-sat(x))*(1-sat(x));}
inline float in(float x){x=sat(x);return x*x*x;}
inline float arc(float x){x=sat(x);return 4*x*(1-x);}
inline float fract(float x){return x-floorf(x);}
inline float wave(float cycles){return sinf(cycles*TAU);}
inline float cosw(float cycles){return cosf(cycles*TAU);}
inline float sign(float x){return x<0?-1:1;}
inline float pwr(float x,float e){return powf(max(0.f,x),e);}
inline float spow(float x,float e){return copysignf(pwr(fabsf(x),e),x);}
inline float rad(float degrees){return degrees*DEG;}
template<class T> inline T lerp(T a,T b,float t){return a+(b-a)*t;}
inline float mixf(float a,float b,float t){return a+(b-a)*t;}
inline float shortest(float x){return x-TAU*floorf(x/TAU+.5f);}
struct V {
    float x=0,y=0,z=0;
    constexpr V()=default;
    constexpr V(float x,float y,float z):x(x),y(y),z(z){}
    float& operator[](int i){return (&x)[i];}
    float operator[](int i)const{return (&x)[i];}
    constexpr V operator-()const{return {-x,-y,-z};}
    constexpr V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
    constexpr V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
    constexpr V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
    constexpr V operator*(float f)const{return {x*f,y*f,z*f};}
    constexpr V operator/(float f)const{return *this*(1/f);}
    V& operator+=(V b){return *this=*this+b;}
    V& operator-=(V b){return *this=*this-b;}
    V& operator*=(float f){return *this=*this*f;}
    V& operator*=(V b){return *this=*this*b;}
};
constexpr V X{1,0,0},Y{0,1,0},Z{0,0,1},one{1,1,1},zero{};
inline V operator*(float a,V b){return b*a;}
inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
inline V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
inline float len2(V a){return dot(a,a);}
inline float len(V a){return sqrtf(len2(a));}
inline V unit(V a,V fallback=Y){float n=len2(a);return n>1e-17f?a*(1/sqrtf(n)):fallback;}
inline V reject(V a,V n){return a-n*dot(a,n);}
inline V ortho(V a){return unit(cross(a,fabsf(a.y)>.92f?X:Y));}
inline V rot(V p,V n,float r){
    float s=sinf(r),c=cosf(r);
    return p*c+cross(n,p)*s+n*((1-c)*dot(n,p));
}
inline V hor(float a){return {sinf(a),0,cosf(a)};}
inline V polar(float a,float el){return hor(a)*cosf(el)+Y*sinf(el);}
inline V vmin(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
inline V vmax(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
inline V rgb(unsigned hex){return V{float((hex>>16)&255),float((hex>>8)&255),float(hex&255)}*(1.f/255);}
struct alignas(16) F4 {
    float x=0,y=0,z=0,w=0;
    F4()=default;
    F4(float x,float y,float z,float w=0):x(x),y(y),z(z),w(w){}
    F4(V a,float b=0):x(a.x),y(a.y),z(a.z),w(b){}
    V xyz()const{return {x,y,z};}
};
struct Ax {
    V x=X,y=Y,z=Z;
    V operator()(float u,float v,float w) const {return x*u+y*v+z*w;}
    V operator()(V v) const {return (*this)(v.x,v.y,v.z);}
    Ax operator*(const Ax& b)const{return {(*this)(b.x),(*this)(b.y),(*this)(b.z)};}
    Ax turn(V axis,float r)const{return {rot(x,axis,r),rot(y,axis,r),rot(z,axis,r)};}
    Ax yaw(float a)const{return turn(y,a);}
    Ax pitch(float a)const{return turn(x,a);}
    Ax roll(float a)const{return turn(z,a);}
    V inv(V v)const{return {dot(v,x),dot(v,y),dot(v,z)};}
};
inline Ax upright(V up,V front=Z){
    V y=unit(up),x=unit(cross(y,front),ortho(y));return {x,y,cross(x,y)};
}
inline Ax facing(V look,V up=Y){
    V z=unit(look,Z),x=unit(cross(up,z),ortho(z));return {x,cross(z,x),z};
}
inline Ax basis(float yaw,float pitch=0,float roll=0){return Ax{}.yaw(yaw).pitch(pitch).roll(roll);}
struct Frame : Ax {
    V o;
    Frame(V pos=zero,Ax orientation={}):Ax(orientation),o(pos){}
    V at(float a=0,float b=0,float c=0)const{return o+(*this)(a,b,c);}
    V at(V p)const{return o+(*this)(p);}
    Frame offset(V t,Ax a={})const{return {at(t),(*this)*a};}
};
template<class T> T bez(T a,T b,T c,T d,float u){
    float v=1-u;return (a*v+b*(3*u))*(v*v)+(c*(3*v)+d*u)*(u*u);
}
template<class T> T bez(T a,T b,T c,float t){
    float v=1-t;return a*(v*v)+b*(2*t*v)+c*(t*t);
}
template<class T> T herm(T a,T b,T da,T db,float t){
    return lerp(a,b,ease(t))+(da*(1-t)-db*t)*(t*(1-t));
}
template<class T> T cat(T a,T b,T c,T d,float t){
    return herm(b,c,(c-a)*.5f,(d-b)*.5f,t);
}
template<class C> auto through(const C& pts,float t){
    int n=int(pts.size())-1;float v=sat(t)*n;int i=min(int(v),n-1);
    return cat(pts[max(i-1,0)],pts[i],pts[i+1],pts[min(i+2,n)],v-i);
}
inline u32 hash32(u32 a){
    a^=a>>16;a*=0x7feb352du;a^=a>>15;a*=0x846ca68bu;return a^(a>>16);
}
inline float hashf(u32 a){return float(hash32(a)>>8)*(1.f/16777216.f);}
struct Rand {
    u32 i;
    explicit Rand(u32 seed):i(hash32(1+seed)){}
    float f(){return hashf(i++);}
    float range(float a,float b){return mixf(a,b,f());}
    float sym(){return f()*2-1;}
    int pick(int count){return int(f()*count);}
    V box(){return {sym(),sym(),sym()};}
    V dir(){float y=sym();return hor(TAU*f())*sqrtf(1-y*y)+Y*y;}
};
inline float noise1(float x,u32 seed=7382){
    int i=int(floorf(x));return lerp(hashf(i+seed),hashf(i+seed+1),ease(x-i));
}
inline float noise2(float x,float y,u32 seed=6721){
    int i=int(floorf(y));return lerp(noise1(x,seed+317*i),noise1(x,seed+317*(i+1)),ease(y-i));
}
inline float fbm(float x,float y,int levels=5){
    float a=0,w=.5;for(int i=0;i<levels;i++){
        a+=noise2(x,y)*w;
        float t=x*1.68f-y*1.17f+33.1f;y=x*1.17f+y*1.68f+75.f;x=t;w*=.53f;
    }return a;
}
