// Accelerate the answer between the two horn calls. The three changes
// of footing anticipate, then release the fire and the tide respectively.
inline void flourishes(Duo& d){
    using namespace Move;
    float b=d.b;
    auto &l=d.a,&r=d.beta;
    // Link the gaze and free hand to the passage of the first wave.
    Pose rake=scythe(false,-.373f);
    rake.arm[1].reach={-.218f,.197f,.382f};
    rake.arm[0].reach={-.347f,-.153f,-.23f};
    Pose bank=duck(false);
    bank.chest.z=51;bank.head.z=24;bank.hips.y=-21;
    bank.arm[0].reach={-.273f,-.299f,-.253f};
    bank.arm[1].reach={.241f,.271f,.271f};
    l.pose=via(l.pose,rake,16.44,17.1,17.91,b);
    l.pose=via(l.pose,fold(false),17.09,18.15,19.41,b);
    l.pose=via(l.pose,woundUp(false),18.0,18.94,19.77,b);
    l.pose=via(l.pose,bank,19.86,20.777,21.64,b);
    l.pose=via(l.pose,stagger(false,-1),21.97,22.575,23.746,b);
    l.pose=via(l.pose,duck(false),24.07,24.886,25.58,b);
    l.pose=via(l.pose,conjure(false,.341f),25.012,25.824,26.893,b);
    r.pose=via(r.pose,fold(true),15.63,16.79,17.86,b);
    r.pose=via(r.pose,openHand(woundUp(true)),18.79,19.692,20.295,b);
    r.pose=via(r.pose,release(true),20.36,21.074,21.91,b);
    r.pose=via(r.pose,openHand(rear(true)),22.39,23.568,24.31,b);
    r.pose=via(r.pose,scythe(true,1),23.61,24.32,25.18,b);
    r.pose=via(r.pose,fold(true),24.56,25.299,26.26,b);
    r.pose=via(r.pose,woundUp(true),25.41,26.48,27.32,b);
    float h=d.h(20.91,21.7,22.68);
    l.origin.z-=.573f*h;l.origin.x-=.34f*d.h(21.36,22.59,23.93);
    l.angle.y+=16*d.h(16.3,17.8,19.38)-32*d.h(19.76,20.97,22.85)+18*d.h(22,22.71,23.85);
    r.angle.y+=42*d.h(18.74,19.38,20.4)-31*d.h(20.3,21.37,22.19);
    r.pose.head.x+=12*d.h(20.61,21.09,21.97);
    l.face.wide=.447f*h;
    l.face.gy-=.513f*h;
    l.face.blink=max(l.face.blink,d.h(22,22.19,22.44));
    r.face.teeth=.763f*d.h(18.7,22.31,23.7);
    r.face.gx+=.43f*d.h(22.35,23.63,25.1);
    for(Player* f:{&l,&r}){
        bool ice=f->ice;
        float side=ice?1.f:-1.f;
        // The concussion pushes the pair apart, so the run-in has real depth.
        float skid=curve(b,{{28.5,0},{28.77,.21f,1.42f},{29.51,1.62f,1.77f},
                             {30.51,2.344f,.44f},{31.611,2.586f},{32.25,2.56f,-.18f}});
        f->origin.x+=side*skid;
        f->origin.z+=(ice?.09f:-.13f)*d.s(28.637,31.291);
        f->origin.y+=(ice?.423f:.287f)*arc(d.u(28.561,29.953));
        float slip=d.h(28.63,29.231,30.19);
        f->pose=via(f->pose,airborne(stagger(ice,side),fly(ice)),28.483,29.17,29.969,b);
        f->pose=via(f->pose,Move::skid(ice),29.247,30.107,30.873,b);
        f->pose=via(f->pose,fold(ice),30.177,30.931,31.777,b);
        f->pose=via(f->pose,spring(ice),31.118,32.249,32.578,b);
        f->flow.z+=3.37f*d.w(28.6,29.3,30.44,32.11);
        f->face.blink=max(f->face.blink,d.h(28.59,28.94,29.6));
        f->angle.y+=side*42*slip;
        if(b>29.61f){
            // Rear heel carves a skid in the lake. Front sole holds while
            // the hips come forward. The heel rises first for the restart.
            float plant=d.w(29.631,29.953,32.113,32.249);
            float drag=d.u(29.951,30.878),decel=1-sq(1-drag);
            float push=d.s(31.69,32.417);
            float front=d.w(30.301,30.82,32.062,32.249);
            V rear={side*(8.729f+.639f*decel),.094f+.102f*push,-.341f+.146f*decel};
            V toe={side*8.281f,.092f,.184f};
            f->pose.leg[0].angle=lerp(f->pose.leg[0].angle,V{2.f+39*push,-37,1},plant);
            f->pose.leg[1].angle=lerp(f->pose.leg[1].angle,V{0,11,0},front);
            d.boot(ice,rear,plant,0);d.boot(ice,toe,front);
            f->pose.pelvis.y-=.079f*d.h(29.871,30.237,30.837);
            f->pose.chest.x+=9*d.h(29.826,30.158,30.776);
        }
    }
}
inline void crossing(Duo& d,Player& a,float phase){
    using namespace Move;
    bool ice=a.ice;
    float b=d.b,sg=ice?1.f:-1.f;
    float runIn=d.w(32.39,32.727,38.347,38.96);
    if(runIn>.001f){
        // Short planted phase against the water, with the ankle lifting as
        // the toes rotate under. Differentiate the two running silhouettes.
        for(int j:{0,1}){
            float f=fract(phase+.5f*(ice+1-j));
            auto& leg=a.pose.leg[j];
            float brush=ss(.459,.271,f)+ss(.86,.986,f);
            leg.goal.z*=1-.219f*brush*runIn;
            leg.goal.y+=.071f*runIn*pulse(.25,.54,.77,f);
            float through=wave(f+.172f);
            auto& arm=a.pose.arm[j];
            arm.reach.y+=.103f*through*runIn;
            arm.reach.z-=.067f*runIn*wave(f-.045f);
            arm.twist+=23*through*runIn;
        }
        a.pose.pelvis.y+=.047f*wave(phase*2-.317f)*runIn;
        a.pose.chest.z+=6*wave(phase+.141f)*runIn;
        a.pose.head.x-=7*ss(35,38,b)*runIn;
    }
    // Two different shapes in silhouette. Sun whips his trailing arm
    // overhead. Tide rolls underneath, crossing the halo she just raised.
    float burst=d.h(38.58,39.67,41.24);
    if(ice){
        Pose cat=tuck(true);
        cat.arm[1].reach={.318,.014,.44};cat.arm[0].reach={-.14,-.28,.421};
        cat.leg[0]=fly(true).leg[0];cat.chest={32,19,2};
        a.pose=via(a.pose,cat,38.53,39.67,40.68,b);
        a.pose=via(a.pose,fly(true),40.035,40.933,41.771,b);
        turnOver(a,{-18*burst,0,-360*d.s(38.679,40.948)},.787f);
    }else{
        Pose raise=leap(false);
        raise.chest={15,-26,12};raise.head={2,11,9};
        raise.arm[0].reach={-.171f,-.143f,.541f};raise.arm[1].reach={.241f,.496f,-.117f};
        raise.arm[1].charge=.971f;
        a.pose=via(a.pose,raise,38.561,39.51,40.387,b);
        a.pose=via(a.pose,dive(false),39.84,40.62,41.63,b);
        turnOver(a,{7*burst,47*burst,-38*burst},.729f);
    }
    a.origin.y+=(ice?.716f:.974f)*arc(d.u(38.61,41.67))+.22f*d.h(41.77,43.132,44.867);
    a.origin.z+=sg*.356f*d.h(38.72,40.42,43.96);
    float tuckK=d.h(40.841,41.799,42.816);
    auto ready=airborne(woundUp(ice),leap(ice));
    ready.arm[1].reach={.179f,.393f,-.137f};
    ready.chest.z=ice?-27.f:21.f;
    ready.head={11,5,sg*13};
    a.pose=via(a.pose,ready,40.917,41.921,43.47,b);
    a.pose=via(a.pose,airborne(rear(ice),fly(ice)),42.016,42.846,43.85,b);
    a.pose.head.x+=7*tuckK-9*d.h(42.47,43.339,44.17);
    a.face.squint=.391f*d.h(40.93,41.587,42.229)+.431f*d.h(42.47,42.991,43.77);
    a.face.wide=.461f*d.h(41.66,42.161,42.676)+.344f*d.h(42.947,43.631,44.287);
}
// Carry the first landing through the hips. Give the two guards a job
// between hits, catching, throwing off and re-forming a broken halo.
inline void against(Duo& d){
    using namespace Move;
    float b=d.b;
    auto &a=d.a,&c=d.beta;
    Pose scoop=release(false);
    scoop.pelvis.y=.403f;scoop.chest={46,12,-23};scoop.arm[1].reach={.218f,-.459f,.263f};
    scoop.arm[0].reach={-.362f,.214f,-.224f};
    scoop.head={18,-9,-9};
    Pose turn=hook(false,.43f);
    turn.chest={32,-67,-22};turn.arm[1].reach={-.246f,.133f,.358f};
    turn.arm[0]=punch(false).arm[0];
    Pose cross=swapGuard(true,-.33f);
    cross.chest.x=21;cross.head={8,-17,14};
    cross.arm[1]={{.33f,.174f,.217f},{.86,-.63,-.51},.06,-48,27,.97};
    cross.arm[0]={{.149,.243,.431},{-.36,-.89,-.22},.38,-38,18,.88};
    Pose curl=challenge(true,0);
    curl.pelvis.y=.667f;curl.leg[0]=set(true).leg[0];curl.leg[1]=set(true).leg[1];
    curl.chest={28,-34,17};curl.head={8,14,4};curl.hips={11,-7,5};
    curl.arm[1]={{-.06f,.11f,.46f},{.71,-.576,.069},.013f,-46,33,1};
    curl.arm[0]=guard(true).arm[0];
    a.pose=via(a.pose,turn,45.41,46.094,46.72,b);
    a.pose=via(a.pose,scoop,46.21,46.833,47.571,b);
    d.strike(false,{-1.32f,.071f,.531f},d.h(46.51,46.86,47.159));
    a.pose=via(a.pose,woundUp(false),46.897,47.517,48.49,b);
    a.origin.x-=.161f*d.h(47.331,48.133,48.493)+.09f*d.h(54.963,55.117,55.491);
    a.angle.y+=39*d.h(45.36,46.1,46.93)-27*d.h(46.12,47.14,48.48);
    c.pose=via(c.pose,stagger(true,-1),45.076,45.592,46.31,b);
    c.pose=via(c.pose,fold(true),45.57,46.29,47.1,b);
    c.pose=via(c.pose,cross,46.21,46.893,47.56,b);
    c.pose=via(c.pose,curl,47.114,47.79,48.49,b);
    c.origin.z-=.234f*d.h(45.32,46.74,48.5);
    c.angle.y+=23*d.h(45.59,46.86,47.87)-19*d.h(47.06,47.84,48.59);
    // Tide turns the fist past her ear, pivots on her planted foot, and
    // drops below the returning elbow. Sun has to take a catching step.
    float deflect=d.h(48.51,48.986,49.71);
    a.pose.chest.z+=19*deflect;
    a.pose.arm[1].reach.y+=.134f*deflect;
    c.pose.arm[1].reach.x-=.163f*deflect;
    c.pose.arm[1].twist+=48*deflect;
    c.angle.y-=28*deflect;
    c.origin.z+=.219f*deflect;
    c.pose=via(c.pose,rear(true),49.447,50.086,50.814,b);
    c.pose.head.z-=18*d.h(49.414,49.883,50.673);
    a.pose=via(a.pose,swapGuard(false,.784f),49.611,50.161,50.843,b);
    a.pose=via(a.pose,fold(false),50.249,50.941,51.5,b);
    a.origin.z+=.237f*d.h(49.46,50.399,51.5);
    float recoil=d.h(51.59,52.047,52.649);
    a.angle.y-=31*recoil;
    a.origin.x-=.174f*recoil;
    a.pose.arm[1].reach.x+=.219f*recoil;
    a.pose.arm[0].reach.x-=.13f*recoil;
    c.pose=via(c.pose,chamber(true),51.737,52.319,52.992,b);
    c.angle.y-=22*d.h(51.56,52.177,53.286);
    c.pose=via(c.pose,swapGuard(true,.44f),52.34,52.96,53.88,b);
    // Break the second exchange across the axis. Hips load before the
    // turn and the loose arm stays behind the direction of travel.
    c.pose=via(c.pose,duck(true),53.91,54.55,55.383,b);
    c.origin.z-=.246f*d.h(53.412,54.127,55.5);
    c.angle.y+=29*d.h(53.481,54.067,55.46);
    a.angle.y+=21*d.h(53.35,54.287,55.19);
    a.pose=via(a.pose,openHand(scythe(false,.81f)),55.607,56.169,56.593,b);
    a.pose.head.z+=12*d.h(55.71,56.27,56.78);
    a.pose.arm[0].reach.z+=.15f*d.h(56.62,57.013,57.62);
    c.pose=via(c.pose,fold(true),56.309,56.903,57.46,b);
    c.pose=via(c.pose,scythe(true,-.67f),57.6,58.009,58.716,b);
    c.pose=via(c.pose,slip(true),58.169,58.831,59.51,b);
    c.origin.x+=.181f*d.h(58.08,58.719,59.44);
    c.angle.y+=38*d.h(57.396,58.107,59.39);
    a.origin.y+=.263f*arc(d.u(58.028,60.52));
    // Contact pins already keep the toe on the guard. Lower the root
    // locally at the landing to keep the kick inside the leg's range.
    a.origin.y-=.223f*d.h(59.051,59.499,59.991);
    a.pose=via(a.pose,chamber(false),59.641,60.151,60.688,b);
    float ricochet=d.h(59.513,60.09,60.758);
    c.origin.x+=.288f*ricochet;c.origin.z-=.209f*ricochet;
    c.pose=via(c.pose,stagger(true,1),59.513,59.937,60.501,b);
    c.pose=via(c.pose,conjure(true,.27f),60.21,60.633,61.27,b);
    c.pose.arm[1].twist+=69*d.h(60.62,61.077,61.75);
    c.pose.arm[1].reach.z+=.121f*d.h(60.865,61.34,61.85);
    c.pose.arm[0].reach.x-=.183f*d.h(60.81,61.703,62.484);
    c.pose.head.x-=11*d.h(60.695,61.283,61.869);
    a.pose=via(a.pose,fold(false),60.9,61.49,62.39,b);
    a.pose=via(a.pose,stagger(false,-1),62.551,63.016,63.727,b);
    c.pose=via(c.pose,scythe(true,-1),62.5,63.21,63.961,b);
    c.angle.y-=31*d.h(62.5,63.48,64.5);
    a.face.squint+=.331f*d.h(45.281,46.689,47.531);
    c.face.wide+=.53f*d.h(45.28,46.089,47.315)+.63f*d.h(58.69,59.324,59.54);
    c.face.smile+=.691f*d.h(49.56,50.3,51.311);
    a.face.blink=max(a.face.blink,d.h(57.526,57.701,58.02));
    c.face.blink=max(c.face.blink,d.h(48.55,48.756,49.1));
    a.face.mouth+=.53f*d.h(46.6,47.72,48.98)+.371f*d.h(53.27,54.16,54.64);
}
