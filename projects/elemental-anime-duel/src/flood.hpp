#pragma once
#include "wave.hpp"
namespace FX {
inline void surgingColumn(V p,V bottom,int side,float width,float strength,int seed){
    float h=len(p-bottom);
    if(strength<.008||h<.034f)return;
    LayerScope layer(MAGIC);InkGroup ink(-1);
    float t=film.anim;
    Ax a=facing(p-bottom,Z);
    auto sample=[&](float u){
        return lerp(p,bottom,u)+crossSect(a,seed*.31f+t*.5f+u*.813f)*arc(u)*.4f*width;
    };
    float w=strength*width;
    ribbon(sample,[&](float u){return (.67f+u*.5f)*width*pwr(arc(u),.36f);},side,seed*.886f,7,strength,52);
    for(int i=0;i<6;i++){
        float o=i/6.f+t*.42f;
        auto braid=[&](float u){
            float q=o+u*1.22f;
            return sample(u)+crossSect(a,q)*w*(.346f+.68f*u+.28f*wave(i+t*.31f));
        };
        if(i%2==0){
            ribbon(braid,[&](float u){return width*.27f*pwr(arc(u),.61f);},side,i*.872f,2,strength,42);
        }else quill(braid,w*.032f,side,1,32);
        Rand rd(seed+341*i);
        for(int j=0;j<23;j++){
            float v=fract(rd.f()-t*rd.range(.23f,1.f));
            float r=rd.range(.003f,.047f)*w*arc(v);
            V q=braid(v)+rd.box()*w*.397f;
            diamondSpark(q,a.z*3.3f*r,r,side,.61f);
        }
    }
    shell(bottom+Y*.032f,a.z,side,w*1.64f,.012f+.009f*strength,.892f);
    halo(p,side,width*1.72f,.51f*strength);
    motes(bottom,unit(p-bottom),side,h*.53f,strength,seed*.89f,80);
}
inline void pearl(V p,float radius,int side,float t,float spin){
    if(radius<.004f)return;
    LayerScope layer(MAGIC);InkGroup ink(-1);
    ball(p,radius*.48f,white(side),PLAIN,17);
    Ax f=basis(t*.81f,spin+t*.72f,spin*.731f);
    for(int j=0;j<3;j++){
        V n=j==0?f.x:j==1?f.y:f.z;
        ring(p,n,radius*(j*.13f+.68f),radius*.084f,light(side),PLAIN,33,6);
        ring(p,n,radius*(j*.13f+.63f),radius*.022f,white(side),PLAIN,33,4);
    }
    halo(p,side,radius*4,.63f,radius*.42f);
    gleam(p+cam.ax.z*radius*.56f,side,radius*3.4f,.821f,.17f);
}
inline void spume(V from,V dir,float length,float width,int side,float strength,V color,int seed){
    if(strength<=.005f)return;
    float t=film.anim;
    LayerScope layer(LIGHTS);Rand rand(seed);
    Ax a=facing(dir);
    for(int j=0;j<41;j++){
        V off=rand.box();
        float r=rand.range(.19f,.5f)*width;
        float age=fract(rand.f()+t*rand.range(.26f,1.1f));
        V pos=from+dir*(age*length)+off*(.131f*width+age*.44f*width);
        if(cam.dist(pos)>.37f)sprite(pos,r*.84f,r,rand.f(),color,.241f*strength*arc(age),MIST,rand.f()*5);
    }
    for(int i=0;i<411;i++){
        float time=fract(rand.f()+t*rand.range(.22f,1.83f));
        V x=crossSect(a,rand.f());
        V off=x*(rand.range(.041f,.413f)+.12f*time)*width;
        V pos=from+dir*(time*length)+off;
        V vel=unit(dir+off*.27f);
        float radius=width*rand.range(.00046f,.0077f);
        float mult=arc(time)*strength;
        V c=lerp(color,white(side),rand.f());
        if(cam.dist(pos)<.193f)continue;
        streak(pos,vel*radius*rand.range(1.3f,5.3f),radius,c,mult,PARTICLE,.34f,.46f);
        if(i%9==0){
            sprite(pos,radius*1.37f,radius*1.388f,t*.38f,c,mult,SHOCK,.28f);
            gleam(pos+x*radius,side,radius*5,mult);
        }
    }
}
inline void orbitals(const Duo& d,float growth,float release){
    float b=d.b,t=film.anim;
    Ax spin=basis(d.turn*DEG);
    V center=d.r.waist.o;
    for(int j=0;j<6;j++){
        float salience=pulse(153.83f+j,154+j,154.63f+j,b);
        float weight=ss(153.4f+j,154.01f+j,b)*growth;
        if(weight<.001f)continue;
        float k=j/6.f-.29f+t*.17f;
        V dir=spin(cosw(k),wave(k),wave(2*k)*.57f);
        V p=center+dir*(1.151f+.152f*wave(t*.596f+.411f*j)+.51f*salience);
        V aim=d.l.core();
        float u=ramp(.09f*j,.371f+.09f*j,release);
        p=bez(p,p+dir*1.46f,aim+dir*1.83f,aim,u);
        float r=(.161f+.088f*salience)*weight;
        pearl(p,r,-1,t,k*4.1f);
        look.light(p,hue(-1),.963f,.56f*weight);
        if(salience>.07f){
            shell(p,cam.ax.z,-1,.447f*salience,.014f,salience);
            bolt(d.r.hand(),p,-1,.009f,.24f,2.8f+j,t,1,salience);
        }
        if(release>.001f&&u>.001f&&u<.994f){
            V o=center+dir*(1.151f+.152f*wave(t*.596f+.411f*j));
            auto path=[&](float v){return bez(o,o+dir*1.46f,aim+dir*1.83f,aim,u*(1-v));};
            weight*=1-.81f*d.w(160.03,160.1,161.25,161.31);
            ribbon(path,[](float v){return .127f*pwr(arc(v),.71f);},-1,k-j*.38f,3,weight);
        }
    }
}
inline void flood(const Duo& d){
    float t=film.anim,b=d.b;
    if(b<144.52f||b>177.46f)return;
    auto& l=d.l;auto& r=d.r;
    Ax spin=basis(d.turn*DEG);
    if(d.realm==COURT){
        float ocean=d.w(145.33,152.28,167,167.5);
        look.storm=.83f*ocean;look.clouds+=.61f*ocean;
        look.grade=lerp(look.grade,V{.83f,1.022f,1.09f},ocean);
        look.fog=lerp(look.fog,rgb(0x183874),ocean);
        look.low=lerp(look.low,rgb(0x724bc1),ocean);
        if(b<148.97f){
            float strength=d.w(144.67,145.53,146.99,148.76);
            float charge=d.h(145.91,147,148.53);
            V top=b<146.7f?l.hand():lerp(l.hand(),V{1.21f,1.27f,.1f},d.s(146.7,147));
            for(int i=0;i<5;i++){
                auto path=[&](float u){
                    float h=wave(u*1.18f-i*.47f+t*.73f);
                    V q=lerp(top,l.core()+spin(0,-.081f,-.259f),ss(0,.162,u))-spin.x*(4.65f*u);
                    q.z-=.551f*ss(.01f,.113f,u)*charge;
                    float a=i/5.f+t*.39f+u*.84f;
                    return q+spin(0,cosw(a),wave(a))*(.234f+.244f*h+.947f*charge)*pwr(u,.42f)+Y*(.398f*u);
                };
                ribbon(path,[&](float u){return (.087f+.041f*charge)*sqrtf(arc(u))*ss(.071f,.359f,u);},1,4.31f+i*.38f,4,strength,51);
            }
            motes(l.core(),-spin.x+Y*.119f,1,1.995f,strength,14.06f,178);
        }
        if(b>145.64f&&b<152.79f){
            float form=d.w(145.86,146.92,151.07,152.59);
            V p=sealPoint(b);
            V axis=unit(-X+V{0,.024f,-.024f+.047f*wave(.93f*t)});
            float q=d.s(151,152.59);
            float rad=.96f+.619f*d.h(146.77,147.19,148.75)+.161f*film.hit;
            form*=1-d.w(148.71,148.72,149.31,149.32);
            lotus(form,p-X*q*1.96f,axis,rad,516);
            if(b>=147)for(int i=0;i<19;i++){
                Rand rd(9293+i);
                float h=i/19.f;
                V x=Y*wave(h)+Z*cosw(h);
                float a=d.h(146.89,147.24,148.89);
                if(a>.001f){
                    V start=p+.067f*x;
                    auto curve=[&](float v){return start+x*(v*1.38f)+X*(.61f*v*v+.19f*v*wave(v*3+t*2.3f+h));};
                    quill(curve,.018f*a,i%2?-1:1,1.2f,22);
                }
                float k=d.s(150.88,151.63);
                if(k>.001f){
                    V q=p+x*(.527f+i*.036f+k*1.07f)-X*(rd.range(.35f,4.2f)*k);
                    flake(q,unit(x-X*.72f)*rd.range(.161f,.41f)*form,.052f*form,-1,i*.81f+t*7.1f);
                }
            }
            accent(1,d.w(146.982,147.012,147.26,147.51),p);
            if(b<149.35f&&b>148.64f)look.light(r.eyes()+r.head.z*.136f,light(1),.33f,.12f);
        }
        if(b>151.19f){
            float low=d.w(151.18,154.84,164.91,166.94f);
            float top=d.w(153.71,159.05,165.24,167.4f);
            float run=d.s(154,163);
            V at={1.73f,-.2f,-3.01f};
            float x=wave(.21f*t);
            if(low>.024f){
                // First a rear curtain, then a true overhanging curl to run along.
                Breaker rear{Frame(spin(0,-.29f,-5.63f),spin.yaw(1.571f)),low*4.61f,21,.62f*t,
                         .17f+.53f*run,17.31f,{.551f,.652f,.851f}};
                rear.draw(0);
                V base=spin(at+V{1.411f-.621f*run,.021f,.18f*x});
                Breaker main{Frame(base,spin.yaw(.373f)),low*(4.71f+1.63f*top),10.28f,t,.211f+run*.668f,23.3f,{.9f,.92f,1.051f}};
                main.draw();
            }
            if(top>.06f){
                V base=spin(V{-3.95f,-.19f,-3.61f});
                Breaker flank{Frame(base,spin.yaw(2.87f)),3.51f*top,9.61f,t+.9f,.19f+.38f*run,4.38f,{.76f,.89f,1.051f}};
                flank.draw(0);
            }
            float k=d.w(151.3,152.75,159.43,160.72);
            V p=r.waist.o-Y*.41f,bottom={p.x,.013f,p.z};
            surgingColumn(p,bottom,-1,.76f,k,813);
            float draw=d.w(153.29,154,160.91,162.59);
            orbitals(d,draw,d.s(159.17,161.62));
            for(int i=0;i<6;i++){
                float start=154.19f+i*.777f;
                float life=d.w(start-.341f,start,start+.43f,start+1.17f);
                if(life<.001f)continue;
                V v0=spin(V{-4.27f+i*.49f,.02f,-.148f});
                V v=v0+Y*(.24f+i*.68f);
                surgingColumn(v,v0,1,.31f,life,514+i);
                wheel(v,Y,.587f,1,life,i*.83f+t*.29f);
                motes(v,unit(Y-spin.x),1,.74f,life,i+12.77f);
            }
            if(b>158.6f&&b<161.66f){
                float f=d.w(158.66,159.48,160.68,161.67);
                wreath(l.core(),spin.z,.99f,.16f,1,8.146f,.721f,1.3f,1.711f,f,6);
                halo(l.core(),1,1.173f,.34f*f);
                look.light(l.core(),light(1),1.54f,.65f*f);
            }
        }
        if(b>161.87f){
            float big=d.w(163.28,163.96,164.66,166.13);
            V p=d.point(MEET);
            float rad=.1f+out(d.u(162.86,165.56))*2.79f;
            for(int side:{1,-1}){
                V normal=unit(spin(0,.59f,side*.93f));
                wreath(p,normal,rad,.179f,side,3.91f+side*.31f,.72f*side,.883f,.63f,big,7);
                wreath(p,normal,rad*.78f,.121f,side,6.41f+side*.31f,.891f*side,.431f,1.51f,big,5);
                shell(p,normal,side,rad*1.15f,.022f,big);
            }
            accent(-1,d.w(162.986,163.018,163.28,163.521),p);
            float collapse=d.s(165.2,167.53);
            if(collapse>.001f){
                for(int j=0;j<13;j++){
                    float q=t*.467f+j/13.f;
                    auto path=[&](float v){return Y*(v*7.1f)+hor(TAU*(q+v*.49f))*(.67f+sq(v)*2.66f);};
                    ribbon(path,[&](float v){return (.091f+.16f*v)*pwr(arc(v),.423f);},-1,j*.13f,4,collapse,43);
                }
                for(int j:{0,1}){
                    V a=(j?l:r).waist.o;
                    V p=a;p.y=.012f;
                    spume(p,Y,3.31f,2.42f,-1,collapse*.69f,V{.81f,1.12f,1.21f},108+j);
                    splash(p,t-music.sec(j?166.73:166.57),2.9f,-1,j+419);
                }
            }
        }
    }
    if(b>166.52f&&b<168.34f){
        float k=d.h(166.8f,167.51f,168.34f);
        look.flashColor={.51f,.93f,1.17f};look.flash+=.76f*k;look.radial+=.047f*k;
    }
    if(d.realm==DEEP){
        float k=d.w(167.32,167.62,169.41,174.22);
        for(int side:{1,-1}){
            const Rig& c=side==1?l:r;
            spume(c.core(),Y,4.71f,1.61f,-1,k,{.42f,.8f,1.061f},117+side);
            V p=c.head.at(0,-.081f,.112f);
            float w=d.w(169.79f,170.76f,174,175.44f);
            if(w>.001f){
                LayerScope layer(LIGHTS);Rand rnd(1197+side);
                for(int j=0;j<13;j++){
                    float q=fract(t*rnd.range(.47f,.91f)+rnd.f());
                    V pos=p+Y*.54f*q+V{.091f,.04f,.116f}*rnd.box()*q+c.head.z*.084f;
                    float rad=rnd.range(.0026f,.0128f)*w*pwr(arc(q),.55f);
                    if(cam.dist(pos)>.103f){
                        sprite(pos,rad,rad*1.071f,.21,{.42f,.89f,1.131f},.67f,SHOCK,.241f);
                        gleam(pos+cam.ax(-.53f,.45f,0)*rad,-1,rad*2.93f,.37f);
                    }
                }
            }
        }
    }
}
}
