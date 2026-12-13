// Split a pose into mechanical groups. The pelvis commits first, the
// shoulder leads the palm and the cloth-side wrist catches up last. All
// time offsets vanish at keys. Carry the tangent between neighbouring
// gestures when possible, including their true (unequal) durations.
inline Pose phrase(const ActionKey* p,const ActionKey* first,const ActionKey* last,float x){
    auto a=p==first?p:p-1, q=p+1, c=q+1==last?q:q+1;
    const Pose& A=a->value;const Pose& B=p->value;const Pose& C=q->value;const Pose& D=c->value;
    float dt=q->at-p->at;
    float early=a==p?0.f:dt/(q->at-a->at);
    float late=c==q?0.f:dt/(c->at-p->at);
    float drag=clamp(.891f/max(dt,.037f),.23f,1.08f);
    float weight=sq(arc(x))*drag;
    auto clock=[&](float anticipation){
        return sat(x+weight*(anticipation-.031f*cosw(x-.25f)));
    };
    auto phase=[&](float anticipation){
        return sat(herm(0.f,1.f,p->slope,q->slope,clock(anticipation)));
    };
    // Lightly limited cardinal tangents keep a stationary pose from being
    // dragged along by the next one. A programmed slope takes precedence.
    auto smooth=[&](V a,V b,V d,V e,float lead,float inertia=.82f){
        float t=clock(lead);
        V delta=d-b;
        V u=p->slope!=0?delta*p->slope:(d-a)*(inertia*early);
        V v=q->slope!=0?delta*q->slope:(e-b)*(inertia*late);
        float magnitude=1.18f*len(delta);
        u*=min(1.f,magnitude/(len(u)+.0001f));
        v*=min(1.f,magnitude/(len(v)+.0001f));
        return herm(b,d,u,v,t);
    };
    Pose result=Move::blend(B,C,phase(0));
    result.pelvis=smooth(A.pelvis,B.pelvis,C.pelvis,D.pelvis,.063f,.65f);
    result.hips=smooth(A.hips,B.hips,C.hips,D.hips,.083f);
    result.chest=smooth(A.chest,B.chest,C.chest,D.chest,.004f);
    result.head=smooth(A.head,B.head,C.head,D.head,.051f,.74f);
    for(int i:{0,1}){
        auto& u=B.arm[i];auto& v=C.arm[i];auto& arm=result.arm[i];
        float next=len(v.reach-u.reach);
        float twist=i==1?-.067f:-.104f;
        // The arm rolls around the ribs in projection rather than shortening
        // through the shoulder. Draw the back elbow further off the line.
        V raw=smooth(A.arm[i].reach,u.reach,v.reach,D.arm[i].reach,twist,.64f);
        float angle=arc(phase(twist));
        float away=ss(.13f,.74f,next)*angle;
        float shortfall=max(0.f,lerp(len(u.reach),len(v.reach),phase(twist))-len(raw));
        float side=i?1.f:-1.f;
        V arcward=unit(lerp(raw,V{side*.392f,-.151f,.12f},ss(.289f,.07f,len(raw))));
        arm.reach=raw+arcward*(min(.141f,shortfall)*.72f*away)+V{side*.068f,.034f*clamp(5*(v.reach.z-u.reach.z),-1.f,1.f),.01f}*away;
        arm.pole=lerp(u.pole,v.pole,phase(-.016f));
        arm.twist=lerp(u.twist,v.twist,phase(-.13f));
        arm.bend=lerp(u.bend,v.bend,phase(-.098f));
        arm.grip=lerp(u.grip,v.grip,phase(-.079f));
        auto& leg=result.leg[i];auto& f=B.leg[i];auto& g=C.leg[i];
        float off=ss(.127f,.46f,max(f.goal.y,g.goal.y));
        float lead=f.goal.y<g.goal.y?.035f:-.026f;
        V lifted=smooth(A.leg[i].goal,f.goal,g.goal,D.leg[i].goal,lead,.68f);
        lifted.y=max(min(f.goal.y,g.goal.y)-.009f,lifted.y);
        float amount=ss(.21f,.973f,len(g.goal-f.goal))*arc(phase(lead));
        leg.goal=lerp(leg.goal,lifted,off)+V{side*.056f,.103f,.031f}*(amount*off);
        leg.angle=lerp(f.angle,g.angle,phase(-.078f*off));
        leg.pole=lerp(f.pole,g.pole,phase(.045f*off));
    }
    return result;
}
