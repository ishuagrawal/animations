#pragma once
#include "rig.hpp"
struct Atelier {
    const Rig& r;
    bool ice;
    Palette p;
    int offset;
    float t,bill;
    float curl[2]{};
    V cloth,trim,pants,boots,metal;
    Atelier(const Rig& rig):r(rig),ice(r.pl.ice),p(ice),offset(ice?20:0),t(film.anim){
        bill=r.pl.pose.wind;
        cloth=ice?rgb(0xfafbff):rgb(0x291d34);
        trim=ice?rgb(0x113456):rgb(0xffa52a);
        pants=ice?rgb(0x28214c):rgb(0x302237);
        boots=ice?rgb(0x1a2045):rgb(0x241729);
        metal=ice?rgb(0xffdfa2):rgb(0xffb13c);
    }
    Frame alongSpine(float h){
        float k=ss(.034,.336,h);
        Ax w=r.waist,c=r.chest;
        Ax a=upright(lerp(w.y,c.y,k),lerp(w.z,c.z,k));
        V pos;
        if(h<.127f)pos=r.waist.at(0,h,0);
        else if(h<.256f)pos=herm(r.waist.at(0,.127f,0),r.chest.o,w.y*.129f,c.y*.129f,(h-.127f)/.129f);
        else pos=r.chest.at(0,h-.256f,0);
        return Frame(pos,a);
    }
    void torso(){
        InkGroup layer(offset+12);
        // Neck continues inside the collar on both sides of the clavicle.
        loft(r.neck,{{-.091,.102,.091},{-.019,.069,.075},{.064,.063,.061},{.142,.068,.068}},p.skin,SKIN,24);
        vector<Section> sections={
            {-.095,.086,.087,-.025},{-.057,.139,.115,-.021},{.012,.169,.122,-.009},{.067,.157,.115},
            {.122,.15,.105},{.16,.139,.101},{.214,.148,.108},{.27,.165,.114,.002},
            {.301,.159,.117,.004},{.352,.176,.131,.008},{.383,.192,.128,.011},{.42,.204,.113,.006},
            {.452,.209,.107},{.477,.192,.088},{.496,.137,.079},{.521,.096,.071},{.532,.072,.062}
        };
        if(ice)for(auto& q:sections){
            q.rx*=.944f-.092f*ss(.09,.20,q.y)*ss(.342,.22,q.y);
            q.rz*=.96f+.069f*ss(.32,.38,q.y)*ss(.46,.39,q.y);
        }
        float k=sections.size()-1;
        auto body=[&](float a,float v,float off){
            Section q=section(sections,v);
            Frame f=alongSpine(q.y);
            float crease=(.0036f*sinf(7*a+v*5)+.0027f*cosf(13*a-v*11))*(1-ss(.76,1,v));
            return f.at((q.rx+off+crease)*sinf(a),.0f,q.z+(q.rz+off+crease)*cosf(a));
        };
        grid(48,32,SILK,[&](float u,float v){
            float a=u*TAU;
            V c=ice?lerp(p.deep,p.dark,ss(.33,.92,v)):lerp(pants,cloth,v);
            return Pt{body(a,v,0),c,1,ice?2.f:0.f,1};
        },true);
        for(int s:{-1,1}){
            InkGroup wrap(offset+12.125f+.03125f*s);
            V primary=ice?p.white:(s<0?p.main:rgb(0x601633));
            // Overlap of the two fronts of a short wrap jacket.
            auto flap=[&](float u,float v,float extra){
                float w=mixf(4.8f,14.9f,v)/k;
                float bias=lerp(-.72f,.66f,ss(.02f,.89f,v));
                float a=mixf(bias,PI+.13f,u)*s;
                return body(a,w,.006f+extra+(s==1?.011f:0.f)+.004f*wave(u*4-v*.7f)*ss(.2,.65,u));
            };
            grid(27,24,SILK,[&](float u,float v){
                V col=lerp(ice?p.main:p.deep,primary,ss(.06,.44,v));
                return Pt{flap(u,v,0),col,1,ice?4.f:1.f,1};
            });
            auto trimLine=[&](float a,float b,float d,V c,int mat){
                grid(2,32,mat,[&](float u,float v){return Pt{flap(lerp(a,b,u),v,d),c};});
            };
            trimLine(-.007f,.102f,.004f,ice?p.deep:p.dark,LACQUER);
            trimLine(.009f,.024f,.0063f,metal,METAL);
            trimLine(.07f,.081f,.0063f,ice?p.light:p.light,SATIN);
            for(int i=0;i<4;i++){
                float v=.39f+i*.134f;
                V position=flap(.125f,v,.0045f);
                ell(position,{.008f,.008f,.006f},metal,METAL,r.chest,9,5);
            }
        }
        // Pleated obi. Laces go all the way around the waist.
        Frame belt=r.waist.offset({0,.132f,0});
        float w=ice?.154f:.17f;
        float z=.128f;
        {
            InkGroup band(offset+13);
            loft(belt,{{-.082,w-.018f,z-.014f},{-.071,w,z},{-.038,w+.004f,z+.003f},{.026,w-.006f,z-.003f},{.066,w-.007f,z-.01f},{.069,w-.02f,z-.02f}},ice?p.deep:p.white,SATIN,32,.026,9);
            for(int i=0;i<6;i++){
                float y=-.054f+.019f*i;
                grid(54,2,i==1||i==4?METAL:CLOTH,[&](float u,float v){
                    float a=TAU*u;
                    float delta=.004f*sinf(a*4+i*1.3f);
                    float rx=w+.003f-y*.102f+delta;
                    V pos=belt.at(rx*sinf(a),y+(v-.5f)*.012f+.012f*sinf(a*1.f+i*.42f),(z+.004f-y*.081f+delta)*cosf(a));
                    return Pt{pos,i==1||i==4?metal:(ice?p.main:rgb(0xe9b895))};
                },true);
            }
            cuff(belt,.0f,.024f,w+.008f,z+.007f,ice?p.dark:p.deep,LACQUER,34,.005);
            for(int j:{-1,1})cuff(belt,.024f*j,.002f,w+.009f,z+.009f,metal,METAL,32,.001);
            buckle(belt.offset({0,0,z+.022f}),.057f,p,ice?8:12);
            for(float s:{-1.f,1.f}){
                V a=belt.at(s*.048f,-.002f,z+.003f),b=belt.at(s*w,-.014f,.029f);
                for(int j=0;j<2;j++){
                    V c=belt.at(s*.118f,-.116f-.035f*j,z+.038f+j*.024f);
                    strand(18,5,METAL,[&](float u){return Knot{bez(a,c,b,u),.0034f,metal};});
                    for(int k=1;k<6;k++)ball(bez(a,c,b,k/6.f),.006f,k%2?p.light:p.gold,GEM,7);
                }
            }
        }
        Frame collar=r.chest.offset({0,.227f,-.006f});
        {
            InkGroup band(offset+15);
            cuff(collar,.02f,.054f,.102f,.099f,p.dark,LACQUER,24,.007f);
            cuff(collar,.074f,.004f,.106f,.10f,metal,METAL,24,.003f);
            if(!ice){
                // Gathered flame scarf.
                for(int j=0;j<4;j++){
                    grid(64,8,SATIN,[&](float u,float v){
                        float a=TAU*u+.5f*j;
                        float radius=.146f+.013f*sinf(a*5+j*.7f)+.019f*arc(v)+j*.004f;
                        float y=.068f-.024f*j+(v-.5f)*.052f+.027f*cosf(a*2-.52f*j)-.014f*cosf(a);
                        // The roll under the jaw compresses as he tucks
                        // his chin and opens again when he lifts his head.
                        V where=collar.at(radius*sinf(a),y,(radius-.014f)*cosf(a));
                        V local=r.head.inv(where-r.head.o);
                        float compress=ss(.156f,.079f,len(V{local.x,0,local.z-.067f}));
                        float shift=ss(-.15f,-.056f,local.y)*compress;
                        y-=.069f*shift;
                        radius+=.013f*shift;
                        V c=lerp(rgb(0x981135),rgb(0xff4f19),.91f*v);
                        return Pt{collar.at(radius*sinf(a),y,(radius-.014f)*cosf(a)),c};
                    },true);
                }
                Frame knot=collar.offset({-.128f,.01f,-.098f});
                ell(knot.o,{.082f,.055f,.061f},p.main,CLOTH,knot,16,10);
                buckle(collar.offset({.126f,-.022f,.108f},basis(.71f)),.044f,p,12);
            }else{
                auto cape=[&](float u,float v){
                    float a=TAU*u;
                    float side=fabsf(sinf(a));
                    float end=.213f+.063f*side;
                    float rw=lerp(.09f,end,v);
                    float drop=.149f-.041f*side+.078f*pwr(.5f-.5f*cosf(a),4);
                    return collar.at(rw*sinf(a),.053f-v*v*drop+.009f*wave(u*9)*v,(.104f+.086f*v)*cosf(a)-.043f*v*side);
                };
                grid(54,11,SILK,[&](float u,float v){
                    return Pt{cape(u,v),lerp(p.white,p.main,sq(v)*.84f),1,4,1};
                },true);
                for(float v:{.15f,.81f,.993f})
                    strand(56,5,METAL,[&](float u){return Knot{cape(u,v),v==.15f?.0065f:.0048f,p.gold};});
                buckle(collar.offset({0,-.055f,.194f}),.047f,p,8);
                diamond(collar.offset({0,-.136f,.19f}),.021f,.046f,.018f,p.orb);
            }
        }
        // Emblem on the reverse of the tunic.
        Frame emblem=r.chest.offset({0,.076f,-.126f},basis(PI));
        buckle(emblem,.076f,p,ice?8:12);
    }
    // Small changes in the taper, nail beds and dark underside of each
    // joint read on the insert shots. Dimensions are expressed in metres.
    void fingerEnd(Frame f,float length,float radius,V skin,bool detail){
        float w=radius,h=length;
        V pad=lerp(skin,p.cheek,ice?.129f:.164f);
        if(detail){
            loft(f,{{-.47f*w,.741f*w,.71f*w,0,0,.872f},{0,w,.962f*w},
                {h*.29f,w*.92f,w*.91f,0,0,.974f},{h*.739f,.898f*w,.932f*w,-.073f*w},
                {h,.83f*w,.807f*w,-.132f*w},{h+.491f*w,.671f*w,.575f*w,-.153f*w},
                {h+.704f*w,.279f*w,.324f*w,-.114f*w},{h+.791f*w,.023f*w,.041f*w}},pad,SKIN,14);
            V color=ice?rgb(0xcaf2fc):rgb(0xffd0b2);
            V base=ice?rgb(0x56a5cd):rgb(0xd87968);
            grid(10,8,SATIN,[&](float u,float v){
                float k=2*u-1;
                float x=.661f*k*(.793f+.207f*pwr(arc(v),.31f));
                float y=h-.432f*w+1.486f*w*(v-.5f)+.214f*w*sq(k)*(1-2*v);
                float z=(.873f-.244f*sq(x)-.08f*sq(v)-.126f*v)*w;
                float tip=ss(.776f,.871f,v);
                float gleam=ss(.18f,.039f,fabsf(u-.301f))*ss(.22f,.58f,v)*ss(.919f,.639f,v);
                V c=lerp(base,color,.29f+.699f*ss(0,.614f,v));
                return Pt{f.at(x*w,y,z),lerp(c,one,.246f*tip+.557f*gleam)};
            });
        }else{
            rod(f.o,f.at(0,h,0),w,w*.854f,skin,SKIN,8,false);
            ball(f.at(0,h,0),w*.86f,pad,SKIN,8);
        }
    }
    void hand(int i){
        int s=2*i-1;
        const auto& arm=r.arms[i];const Arm& act=r.pl.pose.arm[i];
        InkGroup g(offset+17.5f+.0625f*s);
        Frame wrist=arm.tip;
        float grip=sat(act.grip);
        float change=clamp(curl[i],-.387f,.387f);
        V glove=ice?rgb(0x242149):rgb(0x28162b);
        V skin=p.skin;
        float close=cam.height(wrist.o);
        bool detail=close<2.163f&&close>.001f;
        int sides=detail?24:16;
        loft(wrist,{{-.016,.029,.032},{.002,.034,.028},{.038,.044,.027},{.064,.05,.024},{.084,.049,.021},{.095,.032,.011},{.098,.005,.003}},glove,LACQUER,sides);
        ell(wrist.at(.023f*s,.041f,-.011f),{.027f,.039f,.021f},glove,CLOTH,wrist.roll(-s*.36f),sides,10);
        V scale=ice?rgb(0x71dcf9):rgb(0xd63831);
        ell(wrist.at(0,.05f,.021f),{.034f,.034f,.008f},scale,LACQUER,wrist,sides,9);
        if(detail){
            // Twin rows of piping around the setting. A narrow enamel
            // bezel sits between the stitching and the stone.
            for(int j:{-1,1}){
                auto line=[&](float v){
                    float x=.026f+.017f*sin(v*PI)+.0026f*v;
                    return wrist.at(x*j,.009f+.074f*v,.018f-.009f*arc(v));
                };
                strand(18,4,CLOTH,[&](float v){return Knot{line(v),.00144f,lerp(glove,scale,.4f)};});
                for(int k=0;k<8;k++){
                    V a=line((k+.21f)/8),b=line((k+.758f)/8);
                    rod(a+wrist.z*.0012f,b+wrist.z*.0012f,.00059f,.00053f,metal,SATIN,5);
                }
            }
            grid(42,4,METAL,[&](float u,float v){
                float d=TAU*u;
                float radius=.0243f+.00241f*arc(v)+.0008f*cosw(u*8);
                return Pt{wrist.at(radius*sinf(d),.05f+radius*cosf(d),.022f+v*.007f),metal};
            },true);
            for(int j:{-1,1})diamond(wrist.offset({.021f*j,.046f,.028f}),.003f,.006f,.002f,metal,METAL);
        }
        diamond(wrist.offset({0,.046f,.029f}),.014f,.026f,.005f,metal,METAL);
        V knuckle=ice?p.main:p.deep;
        for(int k=0;k<4;k++){
            float q=(1.5f-k)/1.5f;
            V a=wrist.at(s*q*.0351f,.08f-.006f*sq(q)+.004f*q,.004f);
            // On the way in, the little finger moves first. On release
            // the index opens first. Preserve the palm's solved contact.
            float delay=.13f+.211f*(change<0?3-k:k);
            float hold=sat(grip+delay*change-.058f*q*arc(grip));
            float flex=(.049f+.044f*k)*(1-hold);
            flex+=.031f*wave(t*1.143f+.153f*k+i*.369f)*(1-hold);
            float fan=-s*q*(.174f+.019f*wave(t*.819f+i))*(1-hold);
            Ax f=wrist.roll(fan);
            float size=(ice?.948f:1.f)*(k==3?.813f:k==1?1.056f:k==2?.989f:.966f);
            float rad=.0122f*(ice?.951f:1.f)*(k==3?.85f:1.f);
            for(int j=0;j<3;j++){
                float angle=j==0?1.269f:j==1?1.62f:.973f;
                float bend=hold*angle+flex*(j==0?.806f:j==1?1.46f:.564f);
                f=f.pitch(-bend);
                float h=(j==0?.037f:j==1?.024f:.021f)*size;
                V b=a+f.y*h;
                V col=j==0?knuckle:lerp(skin,p.cheek,.053f);
                Frame seg(a,f);
                if(j==2){
                    fingerEnd(seg,h,rad,skin,detail);
                }else if(detail){
                    loft(seg,{{-.57f*rad,rad*.651f,.683f*rad},{0,rad,rad*.97f},
                         {h*.236f,rad*.98f,rad},{h*.617f,.929f*rad,.879f*rad},
                         {h*.93f,.901f*rad,.881f*rad,0,0,.94f},{h,.888f*rad,.847f*rad,0,0,.839f}},
                         col,j==0?CLOTH:SKIN,14);
                }else rod(a,b,rad,rad*.906f,col,j==0?CLOTH:SKIN,9,false);
                ball(a,rad*1.016f,col,j==0?LACQUER:SKIN,detail?14:8);
                if(j==0){
                    cuff(seg,.737f*h,.00236f,rad*1.018f,rad*1.033f,metal,METAL,detail?16:8,.00059f);
                    if(detail)cuff(seg,.516f*h,.00144f,.983f*rad,.988f*rad,glove,CLOTH,16,.00043f);
                }else if(detail){
                    V crease=lerp(skin,p.lip,.537f);
                    stroke(9,.00047f,crease,[&](float u){
                        float x=(u-.5f)*1.38f;
                        return seg.at(rad*x,rad*(.251f-.171f*sq(x)),rad*(1.006f-.581f*sq(x)));
                    },INK);
                }
                rad*=.897f;a=b;
            }
        }
        float thumb=sat(grip+.282f*change);
        V a=wrist.at(.027f*s,.022f,-.002f);
        V b=wrist.at((.052f+.004f*thumb)*s,.045f,-.021f-.019f*thumb);
        V c=wrist.at((.067f-.026f*thumb)*s,.066f,-.031f-.031f*thumb);
        V tip=wrist.at((.077f-.062f*thumb)*s,.087f-.011f*thumb,-.037f-.031f*thumb);
        V nail=unit(wrist.x*s+wrist.z*(.71f-2.06f*thumb));
        rod(a,b,.021f,.016f,glove,CLOTH,detail?16:10);
        ball(b,.0153f,knuckle,CLOTH,detail?14:9);
        rod(b,c,.0148f,.012f,knuckle,CLOTH,detail?13:9,false);
        rod(lerp(b,c,.61f),lerp(b,c,.78f),.0139f,.0137f,metal,METAL,detail?14:8,false);
        ball(c,.0123f,skin,SKIN,detail?14:9);
        fingerEnd({c,upright(tip-c,nail)},len(tip-c),.012f,skin,detail);
    }
    void arm(int i){
        float s=2*i-1;
        const Link& h=r.arms[i];
        Frame top=h.upper,fore=h.lower;
        float a=len(h.b-h.a),b=len(h.c-h.b);
        InkGroup group(offset+16+.125f*s);
        V sleeve=ice?rgb(0xebf7ff):rgb(0x431735);
        // The shoulder transitions into a bunched sleeve. Alternating radii
        // vary with compression at the elbow.
        float bend=ss(.95,-.52,dot(h.upper.y,h.lower.y));
        float fit=ice?.875f:1.f;
        ell(top.at(.0f,.018f,.0f),{.093f,.108f,.097f},ice?p.deep:sleeve,CLOTH,top,18,12);
        V shell=ice?p.deep:(i?p.main:p.deep);
        u32 start=pen->size();
        loft(top,{{-.056,.062,.074},{-.007,.101,.108},{a*.19f,.111,.113},
                  {a*.37f,.093,.097},{a*.44f,.089,.091},{a*.50f,.097f+.008f*bend,.09},
                  {a*.62f,.086,.078},{a*.73f,.079,.077},{a*.744f,.058,.057}},shell,SILK,28,.072f,7,ice?2:1,1);
        cuff(top,a*.675f,.018f,.09f,.087f,ice?p.white:cloth,LACQUER);
        cuff(top,a*.625f,.005f,.095f,.088f,metal,METAL);
        cuff(top,a*.74f,.006f,.085f,.084f,metal,METAL);
        cuff(top,a*.197f,.007f,.121f,.12f,ice?p.main:metal,SATIN);
        for(int j=0;j<5;j++){
            float angle=j*TAU/5;
            Frame m=top.offset(hor(angle)*.104f+Y*(a*.36f),basis(angle));
            diamond(m,.014f,.029f,.007f,metal,METAL);
        }
        for(u32 i=start;i<pen->size();i++){
            auto& v=pen->v[i];V delta=v.p.xyz()-top.o;
            v.p=F4(v.p.xyz()+reject(delta,top.y)*(fit-1),v.p.w);
        }
        loft(top,{{a*.68f,.064,.066},{a*.81f,.061,.054},{a*.86f,.066,.064},
                 {a*.93f,.062,.055},{a,.054,.052},{a+.024f,.047,.046}},p.dark,CLOTH,18,.063f);
        ell(h.b,{.058f,.061f,.059f},p.dark,CLOTH,top,15,9);
        {
            InkGroup g(offset+17+s*.125f);
            V wrap=ice?p.main:rgb(0x742038);
            loft(fore,{{-.025,.049,.052},{.023,.061,.064},{.057,.064,.059},{.099,.061,.059},
                    {b*.66f,.048,.054},{b*.84f,.038,.043},{b,.036,.032},{b+.012f,.031,.029}},wrap,SILK,24,.026f,6,ice?9.f:8.f,1.f);
            cuff(fore,b*.22f,.019f,.072f,.071f,p.dark,LACQUER);
            cuff(fore,b*.22f-.022f,.005f,.072f,.073f,metal,METAL);
            cuff(fore,b*.22f+.019f,.004f,.072f,.072f,metal,METAL);
            cuff(fore,b*.924f,.02f,.045f,.044f,p.dark,LACQUER);
            cuff(fore,b*.924f,.006f,.048f,.047f,metal,METAL);
            // Inlaid guard down the outer forearm.
            Frame plate=fore.offset({0,b*.556f,.058f},basis(0,-.145f));
            diamond(plate,.042f,.105f,.018f,p.dark,LACQUER);
            diamond(plate.offset({0,0,.007f}),.034f,.092f,.016f,metal,METAL);
            diamond(plate.offset({0,0,.014f}),.027f,.084f,.015f,p.deep,LACQUER);
            diamond(plate.offset({0,0,.021f}),.012f,.048f,.012f,p.orb,GEM);
            if(ice){
                // Wind fins.
                for(int j=0;j<3;j++){
                    V origin=fore.at(.028f*s,b*(.22f+.131f*j),.061f);
                    Ax ax=fore.pitch(-.72f-.22f*j).roll(-.31f*s);
                    diamond(Frame(origin-ax.y*.068f,ax),.024f,.099f-j*.011f,.012f,j==0?p.light:p.white,GEM);
                }
            }
        }

        hand(i);
    }
    void leg(int i){
        float s=2*i-1;
        const auto& l=r.legs[i];
        float a=len(l.b-l.a),b=len(l.c-l.b);
        Frame thigh,calf;
        // Orient local +Y down the limb while preserving a front seam.
        thigh=Frame(l.a,upright(l.b-l.a,l.upper.z));calf=Frame(l.b,upright(l.c-l.b,l.lower.z));
        InkGroup group(offset+18+.0625f*s);
        if(ice){
            loft(thigh,{{-.078,.068,.076},{.018,.096,.108},{.093,.096,.104},{.175,.083,.097},
              {.262,.073,.075},{a*.73f,.060,.065},{a*.87f,.051,.054},{a*.94f,.054,.052},{a,.055,.053}},
              pants,SILK,26,.027f,6,2,.54);
            cuff(thigh,.158,.029,.097,.11,p.dark,LACQUER);
            cuff(thigh,.184,.006,.099,.109,metal,METAL);
            cuff(thigh,a*.77f,.041,.065,.069,p.white,LACQUER);
            cuff(thigh,a*.685f,.011,.076,.079,p.main,SATIN);
            cuff(thigh,a*.68f,.003,.079,.082,metal,METAL);
        }else{
            vector<Section> prof={{-.09,.079,.088},{.013,.116,.116},{.083,.124,.128},
                {.19,.117,.119,-.012},{.25,.104,.122},{.283,.116,.12,-.013},
                {a*.77f,.091,.103},{a*.84f,.103,.11,-.012f},{a*.92f,.086,.084},
                {a,.087,.084},{a+.047f,.065,.06}};
            loft(thigh,prof,pants,CLOTH,26,.104f,7);
            for(int k=0;k<3;k++){
                float u=-s*(1.43f+.18f*k);
                grid(2,21,CLOTH,[&](float x,float y){
                    auto p=section(prof,.12f+.78f*y);
                    float h=1.084f+.035f*cosf(y*18);
                    float angle=u+.058f*x+.12f*sinf(5*y);
                    return Pt{thigh.at(p.rx*sinf(angle)*h,p.y,p.z+p.rz*cosf(angle)*h),k==1?metal:cloth};
                });
            }
            cuff(thigh,.171f,.022f,.128f,.136f,p.deep,SATIN);
            cuff(thigh,.193f,.004f,.131f,.135f,metal,METAL);
        }
        ell(l.b,one*(ice?.061f:.081f),pants,CLOTH,thigh,16,9);
        {
            InkGroup g(offset+18.25f+.0625f*s);
            if(!ice){
                loft(calf,{{-.026,.071,.076},{.032,.091,.082},{.065,.096,.09,-.017},
                    {.095,.074,.076},{.127,.088,.087,-.008},{.142,.078,.079},{.164,.061,.065}},
                    pants,CLOTH,26,.112f);
                cuff(calf,.157,.021,.078,.081,p.deep,LACQUER);
                cuff(calf,.163,.006,.081,.083,metal,METAL);
            }
            loft(calf,{{0,.047,.051},{.077,.063,.069,-.014},{.131,.071,.077,-.013},
                {.174,.067,.072,-.012},{.224,.061,.064,-.01},{b*.78f,.044,.053},{b,.044,.047}},
                ice?p.white:boots,LACQUER,24,.022f);
            if(ice){
                Frame cap(l.b+l.lower.z*.067f,l.lower);
                diamond(cap,.062f,.101f,.022f,p.white,LACQUER);
                diamond(cap.offset({0,0,.011f}),.041f,.074f,.018f,p.main,GEM);
                diamond(cap.offset({0,0,.022f}),.026f,.043f,.014f,p.gold,METAL);
                cuff(calf,.098f,.012f,.075f,.084f,p.deep,LACQUER);
                cuff(calf,.087f,.006f,.077f,.086f,metal,METAL);
                cuff(calf,.19f,.015f,.069f,.076f,p.light,SILK);
            }
            loft(calf,{{.165,.067,.074,-.011},{.192,.07,.077,-.011},{.233,.066,.072,-.009},
                   {.281,.057,.065,-.004},{.324,.054,.061,-.002},{b-.037f,.052,.056}},ice?p.deep:rgb(0x9a6a5a),SILK,24,.02f,6,10,1);
            Frame shin=calf.offset({0,b*.65f,.058f},basis(0,-.086f,0));
            diamond(shin,.044f,.125f,.014f,ice?p.white:p.deep,LACQUER);
            diamond(shin.offset({0,0,.01f}),.021f,.111f,.008f,metal,METAL);
            diamond(shin.offset({0,0,.015f}),.013f,.076f,.008f,ice?p.main:p.dark,LACQUER);
            cuff(calf,b-.033f,.041f,.052f,.054f,boots,LACQUER);
            cuff(calf,b-.05f,.008f,.055f,.058f,metal,METAL);
        }
        {
            InkGroup id(offset+18.5f+s*.0625f);
            Frame f=l.tip;
            // Toe-box, instep, counter and sole follow one profile to avoid
            // disconnected spheres at extreme ankle angles.
            const vector<Section> shell={
                {-.089,.047,.115,.056},{-.064,.05,.123,.057},{-.054,.051,.124,.056},
                {-.038,.049,.124,.056},{-.018,.046,.104,.039},{.007,.041,.069,.01},
                {.038,.044,.055,-.002},{.062,.048,.055}};
            loft(f,shell,boots,LACQUER,24);
            loft(f,{{-.091,.047,.114,.057},{-.087,.052,.122,.057},{-.074,.053,.125,.057},{-.067,.052,.126,.057}},
                 p.dark,CLOTH,24);
            cuff(f.offset({0,0,.057f}),-.067f,.0034f,.052f,.128f,p.main,LACQUER,24,.0014f);
            loft(f,{{-.06,.05,.064,.119},{-.042,.051,.067,.117},{-.024,.046,.062,.113},{-.014,.03,.041,.096}},
                 ice?p.white:p.deep,LACQUER,18);
            for(float v:{-.02f,.0f,.02f}){
                float k=ss(.022f,-.02f,v);
                cuff(f.offset({0,0,.003f+.038f*k}),v,.004f,.046f,.065f+.044f*k,metal,METAL,22,.001f);
            }
            diamond(f.offset({0,.013f,.065f},basis(0,-.87f,0)),.023f,.039f,.009f,p.orb,GEM);
        }
    }
    void draw(){
        if(!r.pl.visible)return;
        torso();leg(0);leg(1);arm(0);arm(1);drawHead(r.head,ice,r.pl.face,r.draft,r.down);
        int j=ice?1:0;
        look.roots[j]=r.waist.o;look.rootsW[j]=bill;
        for(int i=0;i<2;i++)look.feet[2*j+i]=r.legs[i].tip.at(0,-.091f,.035f);
    }
};
