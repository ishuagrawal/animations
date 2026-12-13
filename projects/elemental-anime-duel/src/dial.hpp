#pragma once
#include "through.hpp"
namespace FX {
namespace Hour {
constexpr float R=3.26f;
// The glass is a pre-tessellated disc. A clipped Voronoi cell owns all
// faces of one piece, with local coordinates kept for the engraved dial.
struct Cell {
    V mid;
    vector<V> poly;
    int seed;
};
inline vector<Cell> plane(){
    vector<V> sites;
    vector<Cell> output;
    Rand random(4277);
    constexpr int n=231;
    for(int i=0;i<n;i++){
        float t=(i+random.f())/n;
        float a=(.61803399f*i+random.sym()*.042f)*TAU;
        sites.push_back((X*cosf(a)+Y*sinf(a))*R*pwr(t,.713f));
    }
    vector<V> circle;
    for(int i=0;i<156;i++){
        float h=i/156.f;
        circle.push_back((X*cosw(h)+Y*wave(h))*R);
    }
    vector<V> temp;temp.reserve(175);
    for(int j=0;j<n;j++){
        vector<V> poly=circle;
        V p=sites[j];
        for(int k=0;k<n;k++){
            if(k==j)continue;
            V mid=(p+sites[k])*.5f;
            V n=p-sites[k];
            temp.clear();
            V a=poly.back();
            float da=dot(n,a-mid);
            for(V b:poly){
                float db=dot(n,b-mid);
                if((da>=0)!=(db>=0))temp.push_back(lerp(a,b,da/(da-db)));
                if(db>=0)temp.push_back(b);
                a=b;da=db;
            }
            poly.swap(temp);
        }
        output.push_back({p,std::move(poly),j+433});
    }
    return output;
}
inline void scatter(const Cell& cell,const Frame& frame,float through,float bang,float grip,float cast){
    Rand rd(cell.seed*79);
    float r=len(cell.mid)/R;
    V dir=unit(cell.mid);
    float delay=rd.range(-.003f,.033f)+pwr(r,1.78f)*.36f;
    float t=max(0.f,through-delay);
    float h=max(0.f,bang-.041f*rd.f());
    float breakage=ss(.0f,.142f,t);
    float crack=band(-.051f,.022f,.24f,.66f,t);
    float scatter=rd.range(.78f,1.37f);
    V vel=dir*rd.range(1.21f,3.45f)-Z*(5.11f-3.72f*r)+rd.box()*1.24f;
    V delta=(vel*t+dir*4.07f*h-Y*4.21f*sq(t))*scatter;
    V spin=unit(rd.box());
    float tilt=rd.range(-9.261f,9.462f)*t+rd.sym()*6.3f*h;
    V pivot=cell.mid+delta;
    V orb={2.11f*dir.x,2.11f*dir.y,-1.27f};
    float a=(film.anim-music.sec(263))*.34f;
    float rad=rd.range(1.37f,3.61f);
    float j=rd.f();
    orb=rot(dir,Z,TAU*(a*rd.range(.68f,1.24f)+j*.37f))*rad;
    orb.z=-1.01f+rd.sym()*.76f+wave(j+2*a)*.264f;
    orb.y-=.863f;
    float gather=ss(rd.range(.0f,.391f),1.f,grip);
    float fly=ss(.041f+.39f*j,1.f,cast);
    pivot=lerp(pivot,orb,gather);
    pivot+=fly*(unit(orb+Y*.81f)*rd.range(2.31f,11.f)+Z*rd.range(1.4f,7.27f)-Y*rd.range(.21f,4.77f));
    float size=(1-.119f*breakage-.379f*gather)*(1-sq(fly));
    V v=frame.at(pivot);
    size*=ss(.44f,2.f,len(v-cam.eye));
    if(cam.dist(v)<-.64f||size<.004f)return;
    V fx=rot(X,spin,tilt);
    V fy=rot(Y,spin,tilt);
    V n=frame(cross(fx,fy));
    Ax rot{frame(fx),frame(fy),n};
    float thickness=(.037f+rd.f()*.014f)*size;
    V c=lerp(one,V{.72f,1.013f,1.038f},breakage);
    auto vertex=[&](V p){
        V q=v+rot(p-cell.mid)*size;
        return Pt{q,c,ss(0,.19f,t),p.x/R,p.y/R,n};
    };
    Pt center=vertex(cell.mid);
    float side=dot(cam.eye-v,n)>=0?1.f:-1.f;
    V lineColor=lerp(V{.24f,.559f,.782f},white(-1),crack);
    V inColor=lerp(rgb(0x302854),light(-1),crack);
    Pt a1=vertex(cell.poly.back());
    for(V corner:cell.poly){
        Pt b1=vertex(corner);
        tri(center,a1,b1,SPECULUM);
        if(t>.0f){
            V a=a1.p,b=b1.p;
            V shift=-n*(side*thickness);
            quad({a,lineColor},{b,lineColor},{b+shift,inColor},{a+shift,inColor},CRYSTAL);
            if(crack>.07f){
                V d=n*(side*.009f);
                line(a+d,b+d,.007f*size*crack,white(-1)*.875f,GLOW);
            }
        }
        a1=b1;
    }
    if(t>.01f){
        float s=powf(sat(fabsf(dot(n,unit(cam.eye-v+look.sun*2)))),8.41f);
        if(s>.21f)gleam(a1.p,-1,.417f*size*(.39f+s),.82f*s,.08f*spin.z);
    }
}
struct FrameWork {
    Frame f;
    float t;
    void arcBand(float a,float z,float w,float tube,float u0,float u1,V col,int mat=METAL,int count=9,int sides=6){
        ring(f.at(0,0,z),f.z,w,tube,col,mat,count,sides,TAU*(u0+a),TAU*(u1+a),f.x);
    }
    void corona(){
        using namespace Valley;
        float shake=ss(.11f,.01f,fabsf(t));
        float clear=ss(1.281f,.632f,t);
        float phase=.017f*film.anim;
        for(int j=0;j<24;j++){
            Rand rd(394+j);
            float v=j/24.f+phase;
            float d=max(.0f,t-.074f*rd.f());
            float a=v+.021f+.09f*rd.sym()*d;
            V tone=j%2?gold:rice;
            V radial=X*cosw(a)+Y*wave(a);
            V tangent=-X*wave(a)+Y*cosw(a);
            V shift=radial*(d*rd.range(1.41f,3.47f))-Z*(d*rd.range(-.56f,2.17f))-Y*(4.59f*sq(d));
            V k=radial*(R+.221f)+shift;
            V axis=rd.box();
            Ax axes={tangent,radial,-Z};
            axes=axes.turn(unit(axis),rd.sym()*d*5.13f);
            Frame piece(f.at(k),f*axes);
            if(cam.dist(piece.o)<0||len(piece.o-cam.eye)<1.37f||clear<.03f)continue;
            if(t<=0){
                // The frame is continuous until the stronger outer wave arrives.
                float u0=v,u1=v+1.f/24.f;
                arcBand(0,0,R+.196f,.236f,u0,u1,post,WOOD,7,11);
                arcBand(0,.183f,R+.187f,.059f,u0,u1,gold);
                arcBand(0,-.183f,R+.187f,.059f,u0,u1,gold);
                arcBand(0,0,R+.414f,.059f,u0,u1,charcoal);
                arcBand(0,0,R+.564f,.021f,u0+.003f,u1-.003f,gold,GLOW);
                arcBand(0,0,R,.053f,u0,u1,rice);
            }else{
                box(piece.o,{.438f*clear,.168f*clear,.171f*clear},post,WOOD,piece);
                for(float side:{-1.f,1.f}){
                    box(piece.at(0,.147f,.128f*side),{.436f*clear,.026f,.027f},gold,METAL,piece);
                }
            }
            if(clear<.01f)continue;
            float r=(j%3==0?1.37f:.82f)*clear;
            for(int side:{-1,1}){
                V o=piece.at(0,.033f,side*.211f);
                diamond(Frame(o,piece),.178f*r,.399f*r,.143f*r,slate,METAL);
                V q=o+piece.z*(.112f*r*side);
                ring(q,piece.z,.119f*r,.021f*r,tone,METAL,20,5);
                ell(q,{.082f*r,.115f*r,.061f*r},j%3==0?hour(j):lamp,GLOW,piece,8,5);
                if(side==1)gleam(o+piece.z*.233f*r,0,.222f*r,.41f+.4f*shake,.1f);
                if(j%3==0){
                    for(float s:{-1.f,1.f}){
                        V q=piece.at(s*.149f,.27f,side*.087f);
                        diamond(Frame(q,piece.roll(-.373f*s)),.082f*r,.324f*r,.051f*r,gold,METAL);
                    }
                }
            }
            for(int i=1;i<6;i++){
                float u=(i-3)*.136f;
                float y=i%2?.061f:.128f;
                V q=piece.at(u,.263f-u*u*.137f,0);
                box(q,{.012f,y*clear,.052f*clear},gold,METAL,piece.roll(-u/3.417f));
            }
        }
    }
    V hour(int j){return j%2?white(-1):light(1);}
    void cords(){
        using namespace Valley;
        float fade=ss(1.64f,.332f,t);
        float w=max(0.f,t);
        if(fade<.024f)return;
        for(int side:{-1,1}){
            for(int j=0;j<3;j++){
                float u=.55f+.14f*j;
                V p=f.at(side*R*u,-R*sqrtf(1.f-u*u)-.17f,0);
                p+=f.x*(w*side*(1.31f+.431f*j))-Y*(4.6f*sq(w));
                float h=1.31f+.723f*j;
                auto cord=[&](float s){
                    float phase=s*.33f+side*.273f+film.anim*.4f;
                    return p+f(s*s*(.413f*wave(phase)+.057f*side),-s*h,s*.197f*cosw(phase));
                };
                stroke(14,.024f*fade,charcoal,cord,LACQUER,1.f);
                for(int i=0;i<4;i++){
                    V a=cord(.17f+.214f*i);
                    ball(a,.056f*fade,gold,METAL,8);
                }
                V a=cord(1);
                ring(a,f.z,.173f*fade,.021f*fade,gold,METAL,24,6);
                diamond(Frame(a,f),.081f*fade,.239f*fade,.073f*fade,lamp,GLOW);
                gleam(a,1,.274f*fade,.58f,-.14f);
            }
        }
    }
};
inline void sundial(const Duo& d){
    if(d.b<255.46f||d.b>268.01f)return;
    static const auto disc=plane();
    Frame f=Score::dial();
    f.o.y-=12*sq(d.s(258.78,255.46));
    float through=film.t-music.sec(261);
    float bang=film.t-music.sec(262);
    float grip=d.s(262.66,264.31);
    float fly=d.u(264.14,266.49);
    if(through<=.71f&&cam.dist(f.o)>-R){
        look.reflect=true;
        look.plane=f.z*sign(dot(cam.eye-f.o,f.z));
        look.planeD=dot(look.plane,f.o);
    }
    InkGroup ink(-1);
    if(fly<1){
        LayerScope glass(OCEAN);
        for(auto& cell:disc)scatter(cell,f,through,bang,grip,fly);
    }
    if(bang<2.33f){
        LayerScope structure(LAND);
        FrameWork rim{f,bang};
        rim.corona();rim.cords();
    }
    if(through>=0&&through<.38f){
        float k=ss(.397f,.046f,through);
        float r=.17f+out(through*3.f)*R;
        shell(f.o+f.z*.077f,f.z,-1,r,.054f,k);
        for(int j=0;j<9;j++){
            float a=.11111f*j;
            V q=f.at(cosw(a)*r,wave(a)*r,.067f);
            bolt(f.o+f.z*.074f,q,-1,.009f,.181f,7.33f*j,film.t,2,.823f*k);
        }
    }
    if(grip>0&&fly<1&&d.b>=264.32f){
        float a=grip*(1-fly);
        V p=d.r.hand();
        V axis=f.z;
        wheel(p,axis,.31f,-1,.61f*a,film.anim*.67f);
        halo(p,-1,.33f,.32f*a);
        if(d.b>264.24f){
            float u=d.s(264.23,264.87);
            V q=d.r.core()-f.z*.406f;
            wreath(q,axis,1.58f+1.44f*u,.079f,-1,5.33f,.78f,.67f,1.13f,a,5);
            motes(q,axis,-1,2.31f,a,18.f,180);
        }
    }
}
}
}
