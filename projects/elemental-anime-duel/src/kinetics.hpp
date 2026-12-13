#pragma once
#include "score.hpp"

namespace Score {
// The contact frame is a boundary condition. On either side of it the
// hips, ribs, head, free hand and trailing heel respond at different times.
// Express the delay in seconds, even when the conductor changes tempo.
inline void reaction(Player& player,const Cue& cue,float dt,float gate){
    int tone=player.ice?-1:1;
    auto& p=player.pose;
    bool defending=cue.color!=0&&tone!=cue.color;
    bool tied=cue.color==0;
    bool foot=cue.where==RFOOT||cue.where==LFOOT||cue.where==RHEEL||cue.where==LHEEL;
    float side=(hashf(int(cue.b*31))*2>1?1.f:-1.f)*(cue.color==0?tone:1);
    float w=gate*clamp(cue.force,.34f,1.36f);
    // A held hand or a standing shin is part of the support polygon.
    float fixed=max(player.ankles[1].amount,player.ankles[0].amount);
    float pin=max(player.hands[0].amount,player.hands[1].amount);
    float free=w*(1-.79f*max(fixed,pin));
    float arm=w*(1-.87f*player.hands[1].amount);
    float back=w*(1-.856f*player.hands[0].amount);
    float prepare=pulse(-.243,-.111,-.019,dt);
    float gather=pulse(-.172,-.077,-.004,dt);
    float brake=pulse(0,.058,.198,dt);
    float give=pulse(.016,.113,.296,dt);
    float bounce=pulse(.102,.219,.353,dt);
    float late=pulse(.061,.154,.316,dt);
    float retract=pulse(.11,.208,.371,dt);
    if(!defending){
        float k=foot?.637f:1;
        // Coil from the hips. A faster release sends the unused arm back.
        p.pelvis+=V{.027f*side*prepare,-.042f*prepare-.027f*brake,-.062f*prepare+.063f*brake-.046f*retract}*free;
        p.hips+=V{-5*prepare+4*brake,13*prepare-9*brake,5*side*(prepare-give)}*free;
        p.chest+=V{-8*gather+9*brake-4*bounce,19*gather-17*give+9*retract,side*(6*prepare-8*give)}*(k*free);
        p.head+=V{6*gather-7*give+4*retract,-9*prepare+7*late,side*(4*gather-8*late)}*w;
        p.arm[0].reach+=V{-.09f*(prepare+late),.098f*prepare-.12f*give,.16f*prepare-.151f*give}*back;
        p.arm[0].twist+=24.f*back*(prepare-late);
        p.arm[1].reach+=V{.077f*gather-.107f*give,-.036f*gather-.034f*late,-.173f*gather-.115f*retract}*(arm*k);
        p.arm[1].pole+=V{.17f*gather,.42f*gather,-.45f*gather}*arm;
        p.arm[1].twist+=arm*(21*gather-31*give);
        if(foot){
            auto& kick=p.leg[1];
            float r=ss(.19,.89,kick.goal.y)*free;
            kick.goal+=V{.112f*prepare-.123f*give,.064f*prepare+.031f*brake,-.128f*gather-.113f*retract}*r;
            kick.angle.x+=r*(11*prepare-17*late);
        }
        player.face.squint+=.231f*prepare*w;
    }
    if(defending||tied){
        float a=tied?.72f:1.f;
        float recoil=brake+.317f*give;
        // The hands check the blow first, then the thorax is displaced,
        // then the head. Preserve a little balance in the lower body.
        p.pelvis+=V{.051f*side*give,-.037f*prepare-.062f*give,.033f*prepare-.082f*recoil+.041f*bounce}*(a*free);
        p.hips+=V{3*prepare-9*recoil,side*(7*brake-4*bounce),side*6*give}*(free*a);
        p.chest+=V{6*gather-17*give+11*bounce,side*(18*recoil-7*bounce),side*(11*give-5*bounce)}*(free*a);
        p.head+=V{4*gather-18*late+8*retract,side*(17*late-6*retract),side*(12*late-7*retract)}*(w*a);
        p.arm[0].reach+=V{-.119f*recoil,.073f*prepare+.151f*give,.116f*gather-.124f*brake}*(a*back);
        p.arm[1].reach+=V{.077f*side*recoil,.059f*prepare+.107f*give,-.139f*brake+.071f*bounce}*(a*arm);
        p.arm[1].bend+=a*arm*(17*brake-11*bounce);
        player.face.squint+=.381f*a*w*brake;
        player.face.blink=max(player.face.blink,.71f*a*w*give*ss(.67,1.093,cue.force));
        player.face.stress+=.271f*recoil*w;
        player.flow.z+=2.462f*w*give;
    }
    p.wind+=.231f*w*(gather+give);
    player.flow.x+=.641f*side*late*w;
}
inline void kinetics(Duo& d,float t){
    // A breath under the longer poses. Keep the eye darts short and
    // detached from the slower motion of the skull.
    for(Player* actor:{&d.a,&d.beta}){
        auto& p=actor->pose;
        float seed=actor->ice?.273f:.861f;
        float air=wave(t*.519f+seed)+.263f*wave(t*1.021f-seed);
        float unbound=1-max(max(actor->hands[0].amount,actor->hands[1].amount),
                            max(actor->ankles[0].amount,actor->ankles[1].amount));
        p.chest.x+=air*unbound*1.53f;
        p.chest.z+=.82f*wave(t*.783f-seed)*unbound;
        p.head.z+=1.263f*wave(t*.607f+seed);
        p.head.x-=1.82f*wave(.515f*t+seed-.11f);
        p.arm[0].reach.y+=.0131f*unbound*wave(.557f*t+seed);
        p.arm[1].reach.x+=.0091f*unbound*wave(.639f*t+seed);
        p.wind+=.0314f*wave(.741f*t+seed);
        float q=fract(t*.673f+seed);
        actor->face.gx+=sign(wave(t*.383f+seed))*.146f*band(.06,.105,.18,.266,q);
    }
    // An accented transit is prepared with a shoulder roll. High-energy
    // accelerations on either side of a contact cannot move the contact.
    float nearest=999.f;
    auto it=std::lower_bound(track.notes.begin(),track.notes.end(),t-.42f,
                            [](const Cue& c,float x){return c.sec()<x;});
    auto end=it;
    while(end!=track.notes.end()&&end->sec()<t+.32f){
        if(end->kind==HIT||end->kind==BREAK||end->kind==CRACK)
            nearest=min(nearest,fabsf(t-end->sec()));
        ++end;
    }
    float gate=ss(.002f,.052f,nearest);
    for(;it!=end;it++){
        const Cue& cue=*it;
        float dt=t-cue.sec();
        if(cue.kind==HIT||cue.kind==BREAK||cue.kind==CRACK){
            float w=gate;
            if(cue.b<28||cue.b==28.5f||(cue.b>=65&&cue.b<79)||(cue.b>=91&&cue.b<=94)||cue.b==101||
               (cue.b>=191&&cue.b<200)||(cue.b>=315&&cue.b<322))w*=.618f;
            if(cue.b>439&&cue.b<455)w*=.38f;
            if(cue.b>=467&&cue.b<=475)w*=.539f;
            if(cue.b>475)w*=.311f;
            if(cue.b==261||cue.b==262||cue.b==328.5f||cue.b==330.5f||cue.b==334.5f)w*=.46f;
            for(Player* actor:{&d.a,&d.beta})reaction(*actor,cue,dt,w);
        }else if(cue.kind==CAST||cue.kind==CALL){
            auto& a=cue.color<0?d.beta:d.a;
            auto& p=a.pose;
            float pressure=pulse(-.254f,-.117f,-.003f,dt);
            float wake=pulse(.0f,.082f,.263f,dt);
            float curl=pulse(.021f,.143f,.339f,dt);
            float load=cue.force*gate*(1-.79f*max(a.hands[1].amount,a.hands[0].amount));
            float cast=cue.kind==CAST?load:load*.57f;
            p.hips.y+=cast*(11*pressure-7*wake);
            p.chest+=V{10*(wake-pressure),17*(pressure-wake),7*curl}*cast;
            p.arm[1].reach+=V{.071f*pressure-.049f*wake,.067f*curl,-.112f*pressure+.054f*wake}*cast;
            p.arm[1].twist+=cast*(29*pressure-23*curl);
            p.arm[0].reach+=V{-.073f*curl,-.066f*pressure,.134f*pressure-.141f*wake}*cast;
            p.head.x-=cast*9*curl;
            p.wind+=load*.174f*wake;
        }
    }
}
}
