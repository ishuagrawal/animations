#pragma once
#include "ornament.hpp"

// Character space is metres, +Y up and +Z forward. The stage may rotate
// freely in three dimensions. Joint limits are imposed after blending.
inline Ax euler(V d){return basis(d.y*DEG,d.x*DEG,d.z*DEG);}
inline V eulFlip(V r){return {r.x,-r.y,-r.z};}
inline V mirrorX(V r){return {-r.x,r.y,r.z};}
struct Arm {
    V reach, pole;
    float grip=1,twist=0,bend=0,charge=0;
    Arm mirror()const{return {mirrorX(reach),mirrorX(pole),grip,twist,bend,charge};}
};
struct Leg {
    V goal,angle,pole;
    float charge=0;
    Leg mirror()const{return {mirrorX(goal),eulFlip(angle),mirrorX(pole),charge};}
};
struct Pose {
    V pelvis{0,.927,0},hips{0,0,0},chest{5,0,0},head{0,0,0};
    Arm arm[2]={{{-.077,-.557,.109},{-.7,-1,-1},.39f},{{.077,-.557,.109},{.7,-1,-1},.39f}};
    Leg leg[2]={{{-.175,.091,-.109},{0,-21,0},{-.36,0,1}},{{.175,.091,.109},{0,21,0},{.36,0,1}}};
    float wind=.17f;
    Pose mirror()const{
        Pose o=*this;o.pelvis=mirrorX(pelvis);o.hips=eulFlip(hips);o.chest=eulFlip(chest);o.head=eulFlip(head);
        for(int i=0;i<2;i++){o.leg[i]=leg[1-i].mirror();o.arm[i]=arm[1-i].mirror();}return o;
    }
};
inline Pose mixPose(Pose a,const Pose& b,float h){
    auto blend=[&](auto& l,auto r){l=lerp(l,r,h);};
    blend(a.pelvis,b.pelvis);blend(a.hips,b.hips);blend(a.chest,b.chest);blend(a.head,b.head);blend(a.wind,b.wind);
    for(int i=0;i<2;i++){
        auto& x=a.arm[i];auto& y=b.arm[i];blend(x.reach,y.reach);blend(x.pole,y.pole);
        blend(x.grip,y.grip);blend(x.twist,y.twist);blend(x.bend,y.bend);blend(x.charge,y.charge);
        auto& s=a.leg[i];auto& t=b.leg[i];blend(s.goal,t.goal);blend(s.angle,t.angle);
        blend(s.pole,t.pole);blend(s.charge,t.charge);
    }return a;
}
struct Pin {V p;float amount=0;};
struct Player {
    bool ice=false;
    Pose pose;
    V origin{},angle{};
    V flow{-.33f,.13f,-1};
    Expression face;
    Pin hands[2],ankles[2],support[2],lookAt;
    float offer=0;
    // Direction towards the outside of the interlocking palms. Fingers stay
    // curled around the opposite wrist while the elbows move independently.
    Pin clasp;
    float presence=1;int lead=1;
    bool visible=true;
    Ax parent{};
    Frame stage()const{return Frame(origin,parent*euler(angle));}
    int hand(int which)const{return lead==1?which:1-which;}
    void flip(){lead=1-lead;pose=pose.mirror();}
};
struct BendPlane {
    V knee[2]{},elbow[2]{},wrist[2]{};
    float turn[2]{};
    V handArc[2]{},footArc[2]{};
};
struct Link {
    V a,b,c; // shoulder/elbow/wrist or hip/knee/ankle
    Frame upper,lower,tip;
    V goal{},request{};
    float reachError=0;
};
inline V joint(V a,V c,V hint,float ab,float bc){
    V d=c-a;
    float ac=max(.002f,len(d));V forward=d/ac;
    float along=.5f*(ac+(ab*ab-bc*bc)/ac);
    float height=sqrtf(max(0.f,ab*ab-along*along));
    V side=unit(reject(hint,forward),ortho(forward));
    return a+along*forward+side*height;
}
struct Rig {
    Player pl;
    Frame base,waist,chest,neck,head;
    Link arms[2],legs[2];
    V fists[2],toes[2];
    V down,draft,wind;
    float lean=0;
    // All hard locations needed by the camera, collisions, cloth and effects
    // are evaluated from the same pose at the same instant.
    void solve(const Player& src,const BendPlane& bend={}){
        pl=src;
        Pose p=pl.pose;
        bool ice=pl.ice;
        base=pl.stage();
        Ax hipAxis=base*euler(p.hips);
        Ax ribAxis=base*euler(p.chest);
        float hipWidth=ice?.092f:.087f;
        float shoulderWidth=ice?.168f:.185f;
        V root=base.at(p.pelvis);
        float upper=.435f,lower=.429f;
        V targets[2];
        for(int i=0;i<2;i++)targets[i]=lerp(base.at(p.leg[i].goal),pl.ankles[i].p,pl.ankles[i].amount);
        // Lower the centre of gravity until the support leg can reach the floor.
        for(int j=0;j<2;j++)for(int i=0;i<2;i++){
            V hip=root+hipAxis.x*((2*i-1)*hipWidth);
            V dir=targets[i]-hip;float deficit=len(dir)-upper-lower+.004f;
            if(deficit>0){
                float weight=ss(-.023f,-.24f,dot(dir,base.y))*ss(.363f,.19f,p.leg[i].goal.y);
                root-=base.y*(weight*min(.11f,deficit/max(.54f,-dot(unit(dir),base.y))));
            }
        }
        waist=Frame(root,hipAxis);
        V lumbar=waist.at(0,.128f,.0f);
        V thorax=lumbar+unit(hipAxis.y*.24f+ribAxis.y)*.128f;
        chest=Frame(thorax,ribAxis);
        V n=chest.at(0,.261f,-.006f);
        Ax skull=base*euler(p.head);
        V o=n+unit(ribAxis.y*.53f+skull.y)*.081f+skull(0,.110f,.022f);
        if(pl.lookAt.amount>.0001f){
            V to=unit(pl.lookAt.p-o);
            V q=skull.inv(to);
            // When passing behind the head, let the eyes break
            // contact before picking up the other side of the arc.
            float yaw=atan2f(q.x,max(.279f,q.z))*ss(-.91f,-.06f,q.z);
            float pitch=-asinf(clamp(q.y,-1.f,1.f));
            float yawRot=clamp(yaw,-.69f,.69f)*pl.lookAt.amount;
            float pitchRot=clamp(pitch,-.47f,.54f)*pl.lookAt.amount;
            skull=skull.yaw(yawRot).pitch(pitchRot);
            pl.face.gx+=clamp((yaw-yawRot)*1.44f,-.91f,.91f);
            pl.face.gy+=clamp((pitchRot-pitch)*1.28f,-.8f,.8f);
        }
        head=Frame(o,skull);
        neck=Frame(n,upright(o-n,ribAxis.z));
        down=-Y;
        draft=base(pl.flow);
        wind=draft*p.wind;
        lean=dot(chest.y,base.z);
        pl.face.wind=p.wind;
        for(int i=0;i<2;i++){
            int s=2*i-1;
            const Leg& foot=p.leg[i];auto& l=legs[i];
            l.a=waist.at(s*hipWidth,0,0);
            l.request=targets[i];
            V delta=targets[i]-l.a+base(bend.footArc[i])*(1-pl.ankles[i].amount);
            // A small amount of extension keeps raised foot contacts precise.
            float length=max(len(delta),.001f);
            float lengthScale=clamp(length/(upper+lower-.003f),1.f,1.075f);
            l.c=l.a+unit(delta,-base.y)*clamp(length,.082f,(upper+lower)*lengthScale-.0005f);
            l.reachError=len(l.c-targets[i]);
            V knee=len2(bend.knee[i])>.0001f?bend.knee[i]:foot.pole;
            l.b=joint(l.a,l.c,base(knee),upper*lengthScale,lower*lengthScale);
            l.goal=l.c;
            Ax boot=base*euler(foot.angle);
            V lateral=unit(boot.x+waist.x,waist.x);
            V kneeForward=unit(base(foot.pole),base.z);
            V thigh=unit(l.a-l.b),shin=unit(l.b-l.c);
            l.upper=Frame(l.a,upright(thigh,unit(cross(lateral,thigh),kneeForward)));
            l.lower=Frame(l.b,upright(shin,unit(cross(lateral,shin),kneeForward)));
            l.tip=Frame(l.c,boot);
            toes[i]=l.tip.at(0,-.04f,.177f);
            Arm arm=p.arm[i];
            auto& h=arms[i];
            h.a=chest.at(s*shoulderWidth,.197f,-.001f);
            V intended=lerp(h.a+base(arm.reach),pl.hands[i].p,pl.hands[i].amount);
            // A hand can bear weight on a plane. Solve for the carpus,
            // keeping the heel of the palm down and the fingers grazing it.
            const auto& brace=pl.support[i];
            float flat=brace.amount;
            V ground=unit(brace.p,Y);
            V crawl=unit(reject(base.z+base.x*(s*.44f),ground),base.z);
            V touch=unit(crawl-ground*.11f);
            h.request=intended-touch*(flat*.071f);
            V dir=h.request-h.a+base(bend.handArc[i])*(1-max(flat,pl.hands[i].amount));
            float lenDir=len(dir);
            V to=unit(dir,base.z);
            float ab=ice?.288f:.302f,bc=ice?.264f:.28f,hand=.071f;
            // Scapula travels forward for a fully extended arm.
            hand*=1-flat;
            float ext=clamp(lenDir-(ab+bc+hand-.028f),0.f,.058f);
            h.a+=to*ext;
            float full=bc+hand;
            float scale=clamp((lenDir-ext)/(ab+full-.003f),1.f,1.102f);
            ab*=scale;full*=scale;
            V grasp=h.a+to*clamp(lenDir-ext,.122f,ab+full-.002f);
            h.reachError=len(grasp+touch*(flat*.071f)-intended);
            h.goal=grasp;
            V pole=unit(base(len2(bend.elbow[i])>.0001f?bend.elbow[i]:arm.pole),base.x*s);
            h.b=joint(h.a,grasp,pole,ab,full);
            V fore=unit(grasp-h.b,to);
            h.c=grasp-fore*hand;
            V longAxis=unit(h.b-h.a);
            V up=unit(chest.x*s*.56f+chest.y*.46f+base.y*.31f-base.z*.23f);
            V back=unit(reject(up,fore),unit(cross(fore,pole),base.x*s));
            // Choose a stable back-of-hand direction even when the arm is vertical.
            V side=unit(reject(base.x*s,fore),back);
            back=unit(lerp(back,side,.4f),side);
            if(len2(bend.wrist[i])>.0001f)back=unit(reject(base(bend.wrist[i]),fore),back);
            h.upper=Frame(h.a,upright(longAxis,unit(reject(chest.z,longAxis),chest.x*s)));
            h.lower=Frame(h.b,upright(fore,back).yaw(-s*arm.twist*DEG));
            auto palmTurn=[&](V normal,float weight){
                float twist=atan2f(dot(cross(h.lower.z,normal),fore),dot(h.lower.z,normal));
                // The target palm frame can cross +/-pi during the turn.
                // Follow the winding of the rehearsal instead of switching
                // the direction of travel partway through a gesture.
                twist+=TAU*roundf((bend.turn[i]-twist)/TAU);
                h.lower=Frame(h.b,h.lower.yaw(twist*weight));
            };
            if(pl.clasp.amount>.0001f&&i==pl.lead){
                V normal=unit(reject(pl.clasp.p,fore),h.lower.z);
                palmTurn(normal,pl.clasp.amount);
            }
            Ax fist=h.lower.pitch(-arm.bend*DEG);
            if(pl.offer>0&&i==pl.lead){
                // Rotate the forearm to cup the palm, then let the fingers
                // tilt away from the sensitive centre of the flame.
                float w=pl.offer;
                V normal=unit(reject(-base.y,fore),-base.z);
                palmTurn(normal,w);
                float tip=atan2f(dot(fore,base.y),len(reject(fore,base.y)));
                fist=h.lower.pitch(lerp(-arm.bend*DEG,tip-.153f,w));
            }
            if(flat>.0001f){
                V up=unit(lerp(fist.y,touch,flat),touch);
                V back=unit(lerp(fist.z,ground,flat),ground);
                fist=upright(up,back);
            }
            h.tip=Frame(h.c,fist);
            fists[i]=h.tip.at(0,.071f,0);
        }
    }
    V eyes()const{return head.at(0,-.014f,.098f);}
    V core()const{return chest.at(0,.093f,0);}
    V palm(int i)const{return arms[i].tip.at(0,.082f,-.037f);}
    V hand(int i=1)const{return fists[pl.hand(i)];}
    V foot(int i=1)const{return toes[pl.hand(i)];}
};
