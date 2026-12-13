// Where the main motive repeats, advance the opposition with it. Prepare
// the unused hand and transfer the support leg through the handoff.
inline void counterBalance(Duo& d){
    using namespace Move;
    float b=d.b;
    auto& a=d.a;auto& c=d.beta;
    if(b>=64.5f&&b<79.5f){
        Pose coil=guard(true,.3f);
        coil.pelvis.y=.614f;coil.hips.y=21.f;coil.chest={28,6,-14};
        coil.arm[1].reach={.264f,.163f,-.127f};
        coil.arm[0].reach={-.267f,-.14f,.32f};
        a.angle.y-=21.f*d.h(64.5,65.69,66.94);
        c.angle.y+=21.f*d.h(65.4,66.049,66.493)-31.f*d.h(66.51,67.27,67.84);
        c.pose=via(c.pose,coil,68.53,69.334,70.16,b);
        c.pose=via(c.pose,scythe(true,-.56f),69.539,70.371,71.31,b);
        c.pose=via(c.pose,spring(true),70.423,71.19,72.346,b);
        c.pose=via(c.pose,swapGuard(true,.31f),71.443,72.391,73.416,b);
        c.pose=via(c.pose,conjure(true,.67f),72.791,73.638,74.353,b);
        c.pose=via(c.pose,openHand(woundUp(true)),73.78,74.419,75.339,b);
        c.pose=via(c.pose,fold(true),74.699,75.361,75.971,b);
        c.angle.y-=29*d.h(68.579,69.6,70.55)-21*d.h(70.66,71.391,72.511);
        c.origin.x+=.391f*d.h(69.03,71.3,74.78);
        c.origin.z+=.237f*d.h(71.3,73.87,75.994);
        a.pose.arm[1].reach+=V{.027f,-.126f,.036f}*d.h(72.639,73.174,73.481);
        c.pose.arm[1].reach+=V{.041f,.05f,.088f}*d.w(75.739,76.006,76.313,76.644);
        a.pose=via(a.pose,release(false),70.76,71.356,72.37,b);
        a.pose=via(a.pose,conjure(false,.35f),71.59,72.367,73.476,b);
        a.pose=via(a.pose,scythe(false,-.38f),72.517,73.17,73.67,b);
        a.angle.y-=31*d.h(70.64,72.21,73.79);
        a.pose=via(a.pose,duck(false),76.84,77.631,78.56,b);
        a.face.smile+=.393f*d.h(71.24,73.04,74.57);
        a.face.gy-=.463f*d.h(70.991,71.52,72.713);
        c.face.squint+=.463f*d.h(69.117,70.41,72.373);
        return;
    }
    if(b>=87.74f&&b<96.5f){
        a.pose.arm[1].reach+=V{.17f,-.133f,-.051f}*d.h(89.75,90.217,90.786);
        a.pose.head.y+=11.5f*d.h(89.91,90.68,91.51);
        c.pose=via(c.pose,release(true),88.13,88.937,89.87,b);
        a.pose=via(a.pose,stagger(false,-1),89.03,89.67,90.269,b);
        Pose vent=hook(false,-.381f);
        vent.chest={51,-61,-22};vent.arm[1].reach={-.177f,-.472f,.331f};
        a.pose=via(a.pose,vent,91.67,92.41,93.014,b);
        c.pose=via(c.pose,swapGuard(true,.23f),91.713,92.18,92.95,b);
        c.angle.y+=29*d.h(91.62,92.49,93.57);
        return;
    }
    if(b>=96.5f&&b<112.5f){
        // This is the pause between retorts. Their eyes and posture have
        // to do the acting here while the lower brass repeats its question.
        float surprise=d.h(101.74,102.9,104.751);
        float follow=d.h(100.47,101.58,102.4);
        a.pose=via(a.pose,slip(false),101.056,101.946,102.799,b);
        c.pose=via(c.pose,conjure(true,.27f),101.451,102.2,102.931,b);
        a.angle.y+=24*follow;
        a.pose.head+=V{-6,-23,-11}*surprise;
        a.pose.arm[0].reach+=V{-.09,-.036,.15}*surprise;
        a.pose.arm[1].reach+=V{-.138f,.113f,.093f}*d.h(103.91,104.678,105.97);
        a.pose.head.z+=13*d.h(104.183,105.261,106.431);
        a.pose.head.x-=14*d.h(104.539,105.07,105.847);
        a.face.squint+=.394f*d.h(104.763,105.392,105.919);
        a.face.gx-=.416f*follow;c.face.gy+=.38f*surprise;
        c.pose.head+=V{11,9,15}*d.h(102.55,103.14,104.32);
        c.pose.head.x-=8*d.h(103.19,103.863,104.53);
        c.pose.arm[1].reach+=V{-.17f,.249f,.071f}*d.h(102.97,103.867,105.089);
        c.pose.arm[1].twist-=38*d.h(102.811,103.98,105.273);
        c.face.side=.516f*surprise;
        return;
    }
    if(b>112.5f&&b<145){
        a.angle.y-=17*d.h(115.579,116.321,117.43);
        c.pose.arm[0].reach+=V{-.193f,.056f,.182f}*d.h(115.31,115.981,116.68);
        c.pose=via(c.pose,duck(true),120.114,120.934,121.961,b);
        a.pose=via(a.pose,spring(false),119.78,120.434,121.336,b);
        c.pose.arm[0].reach+=V{.273,.14,.173}*d.h(123.85,124.51,125);
        float lift=d.h(125,125.59,126.78);
        a.pose.chest.x-=16*lift;a.pose.head.x-=19*lift;
        a.pose.arm[0].reach+=V{-.191f,.213f,-.063f}*lift;
        a.pose=via(a.pose,hipTurn(false),128.916,129.611,130.719,b);
        c.pose=via(c.pose,airborne(fold(true),hover(true,b)),131.66,132.521,132.98,b);
        a.pose=via(a.pose,duck(false),133.899,134.293,135.405,b);
        float load=d.h(139.469,140.08,140.91);
        for(Player* actor:{&a,&c}){
            float side=actor->ice?-1:1;
            auto& p=actor->pose;
            p.arm[0].reach+=V{-.261f,.083f*side,-.26f}*load;
            p.head.x+=load*16;p.head.z+=load*side*10;
            p.leg[0].goal+=V{-.143f,.271f,.158f}*load;
            p.leg[1].goal+=V{.097f,.224f,-.14f}*load;
        }
        return;
    }
    if(b>=145&&b<166.93f){
        float deflect=d.h(147.13,148.11,149.31);
        a.pose.arm[0].reach+=V{-.157f,.264f,.216f}*deflect;
        a.pose.head+=V{13,-9,-22}*deflect;
        a.pose.leg[0].goal+=V{-.251f,.181f,.177f}*deflect;
        c.pose.head+=V{16,12,17}*deflect;
        c.pose.arm[0].reach+=V{.176f,-.337f,-.263f}*deflect;
        for(int j=0;j<4;j++){
            float down=149.5f+j*.5f;
            float k=d.h(down-.11,down+.134,down+.464);
            float s=j%2?-1:1;
            c.pose.head+=V{-10,s*13,s*9}*k;
            c.pose.arm[0].reach+=V{-.167f*s,.101f*s,.213f}*k;
            c.pose.leg[j%2].goal+=V{.146f*s,.249f,.126f*s}*k;
            c.face.squint+=k*.229f;
        }
        c.pose.arm[0].reach+=V{-.137f,.124f,-.188f}*d.w(148.997,149.387,150.681,151.234);
        c.pose.arm[0].reach+=V{-.166f,-.109f,-.273f}*d.w(162.406,162.793,163.165,163.715);
        a.pose.arm[0].reach+=V{-.224f,.048f,-.079f}*d.h(163.258,163.974,165.034);
        for(Player* actor:{&a,&c}){
            auto& p=actor->pose;
            float side=actor->ice?1:-1;
            float twist=d.h(163.16,163.986,165.04);
            p.arm[0].reach+=V{-.241f*side,-.321f,-.216f}*twist;
            p.head+=V{12,11*side,16*side}*twist;
            p.leg[0].goal+=V{-.087f,.387f,.27f}*twist;
            p.leg[1].goal+=V{.17f,-.197f,-.214f}*twist;
        }
    }
}
