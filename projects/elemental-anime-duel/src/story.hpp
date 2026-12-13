#include "world.hpp"
#include "film.hpp"
#pragma once
#include "cloth.hpp"
void study(){
    float *a=film.arg;
    bool cold=a[0]>.5;
    float angle=film.t*DEG;
    cam.eye=polar(angle,a[1]*DEG)*(a[2]>0?a[2]:.76f);
    cam.aim=V{a[3],a[4],a[5]}*HEAD;
    cam.fov=a[6]>0?a[6]:29;
    cam.solve(cam.aspect);
    look.shadowSize=.65;
    look.light({.33f,-.06f,.12f},look.fire,.29,.29);
    look.light({-.23f,.09f,-.20f},look.ice,.27,.53);
    look.key=unit({-.52f,.67f,.63f});
    cam.dof=4.5;cam.focus=len(cam.eye)-.092f;
    Expression e;e.wind=.32f;
    if(a[7]==1){e.mouth=.84f;e.teeth=.97f;e.anger=1;e.stress=1;e.flare=.75f;e.wide=.32f;e.scar=.81f;e.wind=1;}
    if(a[7]==2){e.anger=.01f;e.wide=.1f;e.smile=.82f;e.side=.62f;}
    if(a[7]==3){e.blink=1;e.anger=.1f;e.mouth=0;}
    if(a[7]==4){e.wide=1;e.anger=.11f;e.mouth=.39f;e.stress=.72f;}
    if(a[7]==5){e.teeth=1;e.anger=.85f;e.squint=.65f;e.scar=1;e.stress=.93f;}
    e.gx=a[8];e.gy=a[9];

    drawHead(Frame{},cold,e,V{-.38f,.31f,-1.23f},-Y);
}
void fullStudy(){
    float* a=film.arg;
    Player x;x.ice=a[0]>.5f;
    if(a[7]==1){
        x.pose.pelvis={0,.67,.095};x.pose.hips={8,-26,-4};x.pose.chest={22,-35,6};x.pose.head={2,0,5};
        x.pose.leg[0].goal={-.197,.091,-.46};x.pose.leg[1].goal={.18,.091,.64};
        x.pose.arm[0]={{-.17,-.258,.2},{-.64,-.5,-1},1,15,0,0};
        x.pose.arm[1]={{-.10,-.08,.62},{.44,-.8,-.3},.14,25,37,1};
        x.face.anger=.9;x.face.teeth=.68;x.pose.wind=.85;
    }else if(a[7]==2){
        x.pose.pelvis={0,.91,0};x.pose.chest={11,19,5};x.pose.head={-3,-18,-7};
        x.pose.arm[0]={{-.19,.313,.285},{-.71,-1,-.21},.02,-8,-3,0};
        x.pose.arm[1]={{.27,-.4,-.24},{.6,-1,-.4},.18,-11,0,1};
        x.face.anger=.05;x.face.smile=.36;x.pose.wind=.35;
    }
    if(film.testMode=="pose"){
        x.pose=examinePose(int(film.t),x.ice);if(a[7]>0)x.flip();
    }
    Rig r;r.solve(x);
    V center=a[2]?r.core():V{0,.945,0};
    V at=center+V{a[3],a[4],a[5]};
    float angle=(film.testMode=="pose"?a[8]:film.t)*DEG;
    cam.eye=at+polar(angle,a[1]*DEG)*(a[2]>0?a[2]:3.51f);
    cam.aim=at;cam.fov=a[6]>0?a[6]:35;
    cam.solve(cam.aspect);look.shadowSize=1.67f;
    look.light({1.1f,1.4f,.35f},look.fire,1,.38f);
    look.light({-.88f,1.8f,-.4f},look.ice,1.3f,.78f);
    cam.dof=2.5;
    costume(r);
}
void testSet(){
    float* a=film.arg;float yaw=film.t*DEG;
    cam.aim={a[3],a[4]+1,a[5]};
    cam.eye=cam.aim+polar(yaw,a[1]*DEG)*(a[2]>0?a[2]:5.f);
    cam.fov=a[6]>0?a[6]:45;cam.solve(cam.aspect);cam.dof=a[8];
    if(film.testMode=="sky"){landscape.setting=SKYREALM;lightSky();}
    else if(film.testMode=="reef"){landscape.setting=DEEP;lightReef();}
    else if(film.testMode=="corona"){landscape.setting=CORONA;lightCorona(a[9]>0?a[9]:351);}
    else if(film.testMode=="drum"){landscape.setting=RUIN;lightBelfry();FX::belfry();}
    else {landscape.setting=COURT;lightCourt();lake();}
    ambience();
    if(a[7]>0){
        for(int i=0;i<2;i++){
            Player x;x.ice=i;x.origin={i?1.5f:-1.5f,0,0};x.angle={0,i?-69.f:69.f,0};
            Rig r;r.solve(x);costume(r);
        }
    }
}
void avatarStudy(){
    float *a=film.arg;
    bool sample=a[11]>0;
    float yaw=(sample?a[10]:film.t);
    float phase=sample?film.t:a[0];
    film.t=film.anim=145.0f+phase;
    film.b=351;
    lightCorona(351);cam.dof=a[12];look.shadowSize=11;
    if(!film.noWorld)landscape.setting=CORONA;
    cam.aim={a[3],a[4],a[5]};
    cam.eye=cam.aim+polar(yaw*DEG,a[1]*DEG)*(a[2]>0?a[2]:16.f);
    cam.fov=a[6]>0?a[6]:37.f;cam.solve(cam.aspect);
    if(film.testMode=="bird"){
        Celestial::Phoenix p;p.phase=phase;p.t=phase;
        p.roar=a[7];p.flare=a[8];p.fold=a[9];p.lift=a[13];p.tail=1;
        Celestial::Plumage(p).draw();
    }else if(film.testMode=="ray"){
        Celestial::Manta p;p.phase=phase;p.t=phase;
        p.voice=a[7];p.spark=a[8];p.fold=a[9];p.curl=a[13];p.flap=a[14]>0?a[14]:.823f;
        Celestial::Naiad(p).draw();
    }
    if(!film.noWorld)ambience();
}
void stage(){if(!film.test)Score::drawScene();else if(film.testMode=="bird"||film.testMode=="ray")avatarStudy();else if(film.testMode=="head")study();else if(film.testMode=="body"||film.testMode=="pose")fullStudy();else testSet();}
