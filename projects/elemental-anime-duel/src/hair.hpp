#pragma once
#include "face.hpp"

struct Coiffure {
    Palette p;
    Expression e;
    bool ice;
    float t;
    V wind;
    int num=0;
    Coiffure(bool isIce,Expression exp,V draft):p(isIce),e(exp),ice(isIce),t(film.anim),wind(draft){}
    void crown(){
        InkGroup id(ice?22:2);
        grid(84,29,HAIR,[&](float u,float v){
            float a=TAU*u;float z=cosf(a);
            // A lower, continuous hairline at both temples, even when
            // the longest locks lift clear of the side of the head.
            float edge=lerp(-.917f,-.143f,ss(-.467,.133,z))
                       +.744f*ss(.286f,.83f,z)+.031f*wave(u*19);
            float b=lerp(PI*.498f,edge,v);
            float h=cosf(b)*(1.f+.025f*cosf(a*16+v*6));
            V o={1.038f*sinf(a)*h,.056f+1.235f*sinf(b),-.069f+1.149f*z*h};
            V col=lerp(p.hairLo,p.hair,ss(.94,.15,v));
            return Pt{o,col,1,2,0};
        },true);
    }
    // Teardrop cross section swept along a cubic spine. Bend and twist increase
    // towards the unbound end. The narrow beveled ridge catches the key light.
    void lock(V a,V b,V c,V d,float width,float depth,V norm=Z,
              float tip=.25f,float shade=1,float curl=0,float move=.65f,bool fine=false){
        int k=num++;
        InkGroup id((ice?22:2)+.25f*(1+k%38));
        int sides=fine?8:14,steps=fine?14:22;
        float seed=hashf(k*481+21);
        float phase=t*(3.1f+seed*1.2f)+k*2.62f;
        auto trace=film.wear[ice];
        float wet=trace.water;
        V draft=(wind*.15f+V{.065f*sinf(phase),.086f*cosf(phase*.76f),.052f*wave(phase*.22f)})*(e.wind*move);
        draft=draft*(1-.212f*wet)+V{.021f*sinf(phase),-.076f,-.108f}*wet*move;
        V n=unit(norm),prev=unit(cross(b-a,n),ortho(n));
        auto spine=[&](float v){
            return bez(a,b,c,d,v)+draft*sq(v)+X*(move*e.wind*.032f*arc(v)*sinf(phase-3.1f*v));
        };
        auto center=[&](float v){return spine(v);};
        u32 first=pen->size();
        for(int j=0;j<=steps;j++){
            float v=float(j)/steps;
            V o=center(v),dir=unit(spine(v+.003f)-spine(v-.003f));
            V sx=unit(cross(dir,n),prev);
            if(dot(sx,prev)<0)sx=-sx;
            sx=unit(lerp(sx,unit(reject(prev,dir),sx),.68f),sx);prev=sx;
            sx=rot(sx,dir,curl*(v-.33f));
            V sz=unit(cross(sx,dir));if(dot(sz,n)<0)sz=-sz;
            float profile=(.57f+.43f*ss(0,.32,v))*pwr(1-v*v,ice?.98f:1.15f);
            float w=width*profile+.0003f,h=depth*profile+.0003f;
            V color=lerp(p.hairLo,p.hair,.18f+.82f*ss(.0,.31,v));
            color=lerp(color,p.hairHi,.2f*seed);
            color=lerp(color,p.tip,tip*ss(.38f-.12f*seed,.96f,v));
            color*=shade;
            for(int i=0;i<=sides;i++){
                float u=float(i)/sides;
                float l=cosw(u),f=wave(u);
                V pos=o+sx*(l*w)+sz*(spow(f,1.48f)*h);
                V localColor=color*(.79f+.21f*ss(-.01,.3,f)+.066f*ss(-.52,.64,l));
                if(!fine&&i==sides-1)localColor*=.74f;
                pen->v.push_back(vx(Pt{pos,localColor,1,k*.51f,seed},HAIR,u,v));
            }
        }
        finishGrid(first,sides,steps,true,true);
        if(!fine&&width>.12f&&seed<.85f){
            V color=lerp(p.hairLo,p.ink,ice?.21f:.45f);
            int ridge=seed<.36f?1:6;
            auto sample=[&](float v,int i){
                float j=sat(v)*steps;int h=min(steps-1,(int)j);u32 start=first+h*(sides+1)+i;
                return lerp(pen->v[start].p.xyz(),pen->v[start+sides+1].p.xyz(),j-h);
            };
            auto path=[&](float x){
                float v=lerp(.19f+seed*.24f,.94f,x);
                return lerp(sample(v,ridge),sample(v,ridge+1),x*.5f)+n*.004f;
            };
            stroke(17,.0049f,color,path,INK,.01f,.002f);
            if(seed>.46f&&fabsf(d.y)<1.72f){
                // Peel one fine filament away from the crest of the lock.
                // The base remains anchored while the free tip lags the curl.
                float fly=.034f+.027f*seed+.049f*trace.soot;
                auto wisp=[&](float u){
                    float v=lerp(.26f+seed*.14f,1.f,u);
                    V anchor=sample(v,2+k%3);
                    float f=wave(.53f*t-.28f*v+seed);
                    V loose=(n*(.81f+.17f*f)+prev*(.93f*f-.39f))*fly;
                    return anchor+loose*ss(0,.716f,u)+unit(d-c)*(.048f*sq(u));
                };
                V c0=lerp(color,p.hair,ice?.81f:.47f);
                stroke(21,.0062f,c0,wisp,INK,.016f);
                stroke(13,.00284f,lerp(p.tip,p.hairHi,.47f),[&](float q){
                    return wisp(.329f+.497f*q)+n*.0033f;
                },SATIN,.006f);
            }
            if(wet>.031f&&seed<.39f){
                float v=.661f+.217f*wave(.174f*t+seed*8);
                float r=wet*(.008f+.029f*seed);
                V o=sample(v,3)+n*r*.44f;
                ell(o,{r,r*1.46f,r},lerp(p.hair,p.tip,.28f),BEAD,upright(unit(d-c),n),10,8);
            }
        }
    }
    void sun(){
        Rand rng(1951);
        for(int layer=0;layer<3;layer++){
            int count=layer==0?13:layer==1?12:10;
            for(int i=0;i<count;i++){
                float k=(i+.17f*layer)/(count-1.f);
                float cut=layer==0?1.82f:layer==1?1.19f:.86f;
                float a=lerp(cut,TAU-cut,k)+rng.sym()*.042f;
                V dir=hor(a);
                float back=ss(.86f,-.68f,dir.z);
                V bend=dir*(1.42f+.3f*back)+V{-.05f,.05f,-.36f};
                float q=rng.sym();
                V root,m0,m1,tip;
                if(layer==0){
                    root=dir*.74f+V{0,.03f,-.07f};
                    m0=dir*1.04f+V{0,-.15f,-.11f};m1=dir*1.16f+V{0,-.52f,-.19f};
                    tip=dir*(1.17f+q*.22f)+V{0,-.63f-.42f*back+.182f*q,-.46f};
                }else if(layer==1){
                    root=dir*.63f+V{0,.58f,-.04f};
                    m0=dir*.91f+Y*.75f;m1=dir*1.21f+V{-.08f,.09f,-.14f};
                    tip=bend+V{-.01f,.28f*q+.23f*back+.137f,-.11f};
                }else{
                    root=dir*.26f+Y*.93f;
                    m0=dir*.61f+Y*1.32f;m1=dir*.98f+V{0,.76f,-.2f};
                    tip=bend+V{-.07f,.84f+.31f*q+.35f*back,-.17f};
                }
                V n=unit(dir+Y*(layer*.45f));
                float width=.225f+.12f*rng.f(),height=.125f+.072f*rng.f(),red=.34f+.63f*rng.f(),twist=rng.sym()*1.4f;
                lock(root,m0,m1,tip,width,height,n,red,.71f+layer*.14f,twist);
                if(i%2==1)lock(m0*.87f,m0,m1+V{.02f,.145f,0},tip+V{.08f,.189f,-.17f},.107f,.051f,n,.89f,.86f,.4f,.82f,true);
            }
        }
        lock({-.12,.83,.22},{.15,1.64,.54},{.84,1.04,-.06},{1.34,1.32,-.47},.36,.18,unit(Y+Z),.48f,1.06f,.96f);
        lock({.32,.87,.21},{.08,1.63,.38},{-.54,1.29,.32},{-1.02,1.58,-.22},.38,.18,unit(Y+Z),.41f,1.13f,-.6f);
        lock({.38,.94,.03},{-.05,1.4,.42},{.19,1.57,.23},{.53,1.78,-.29},.215,.124,unit(Y+Z),.62f,1.03f,-1);
        lock({-.18,.86,.2},{-.73,1.56,.23},{-1.32,1.07,-.08},{-1.62,1.16,-.42},.32,.2,unit(Y+Z),.52f,.95f,-.65f);
        lock({-.24,.89,.28},{-.09,1.78,.44},{-.5,1.26,.21},{-.45,1.85,-.46},.201,.126,unit(Z+Y),.81f,1.22f,.36f);
        lock({.22,.95,.21},{.24,1.49,.75},{.85,1.1,.43},{.976,1.53,-.093},.221,.141,Z,.73f,1.08f,.15f);
        lock({-.25,.89,.33},{-.74,1.34,.71},{-.78,.92,.44},{-1.28,1.31,.076},.231,.15,Z,.54f,1.09f,-.8f);
        lock({-.33,1.07,.15},{-.69,1.63,.34},{-.63,1.82,.08},{-.3,1.77,.06},.074,.042,Z,.54f,1,.02f,1,true);
        // Fringe, with clear triangular cuts around the eyes.
        for(float s:{-1.f,1.f}){
            lock({.49f*s,.41,.27},{1.11f*s,.72,.42},{.97f*s,.35f,.21},{1.03f*s,-.25,.23},.145,.114,unit(s*X+.32f*Z),.33f,.84f,.26f);
            lock({.68f*s,.52,.17},{1.24f*s,.91,.09},{.97f*s,.34f,-.18},{1.37f*s,.255f,-.38},.181,.152,unit(s*X+.45f*Y),.6f,.8f,.1f);
            lock({.62f*s,.62,.51},{.98f*s,.41,.68},{.76f*s,-.20,.63},{.822f*s,-.466,.45},.129f,.127f,unit(Z+s*X),.42f,.77f,.36f,.21f);
            lock({.45f*s,.81,.48},{.8f*s,.73,.85},{.95f*s,.36,.59},{1.136f*s,-.025,.44},.225f,.102f,unit(Z+.43f*s*X),.26f,1,-.18f,.44f);
        }
        lock({-.19,.97,.32},{-.4,1.23,.86},{-.85,.56,.89},{-1.22,.26,.57},.25,.16,unit(Z+.31f*Y),.45f,1.04f,.9f);
        lock({-.018,.89,.41},{-.33,1.21,1.04},{-.47,.59,1.02},{-.775,.138,.81},.248,.14,Z,.25f,1.13f,-.46f,.37f);
        lock({.01,.95,.29},{.46,1.35,.92},{.57,.55,1.04},{.91,.224,.78},.282,.132,Z,.26f,1.08f,.41f,.31f);
        lock({-.16,.86,.44},{.12,1.24,1.18},{.292,.844,1.074},{.48,.295,.986},.27,.124,Z,.15f,1.13f,.73f,.49f);
        lock({-.14,.91,.57},{-.44,.99,1.15},{-.156,.428,1.16},{-.343,.044,1.016},.169,.107,Z,.58f,1.17f,-.83f,.63f);
        lock({-.194,.881,.56},{-.243,1.203,1.11},{.11,.721,1.32},{-.024,.168,1.078},.211,.128,Z,.41f,1.16f,-.42f,.61f);
        lock({-.164,1.02,.69},{.06,1.11,1.19},{.25,.542,1.26},{.147,.305,1.16},.045,.03,Z,.7f,1.33f,.15f,.81f,true);
    }
    void tide(){
        Rand rng(473);
        for(int i=0;i<17;i++){
            float a=lerp(1.17f,TAU-1.17f,i/16.f);
            V n=hor(a);
            float side=ss(-.89,.63,n.z);
            V root=n*.36f+Y*.846f;
            V m0=n*1.37f+V{0,1.23f,-.06f};
            V m1=n*(1.16f+.04f*rng.sym())+V{0,-.38f,-.25f};
            V end=n*(.89f+.15f*rng.sym())+V{0,-1.22f+rng.sym()*.17f+.15f*side,-.47f};
            float tip=.23f+rng.f()*.58f,shade=.78f+rng.f()*.21f,twist=rng.sym()*.95f;
            lock(root,m0,m1,end,.261f,.14f,n,tip,shade,twist,1.51f);
            if(i%2==0)lock(root,m0+Y*.09f+n*.067f,m1+n*.147f,end+n*.172f-Y*.08f,.056f,.022f,n,.56f,1.03f,.2f,1.92f,true);
        }
        for(float s:{-1.f,1.f}){
            V n=unit(Z+.68f*s*X);
            lock({.24f*s,1.08,.35},{.98f*s,.924,.931},{.975f*s,-.217,.68},{.725f*s,-1.174,.44},.226,.125,n,.57f,.95f,.13f,.78f);
            lock({.45f*s,1.01,.41},{.95f*s,.83,.99},{.736f*s,-.23,.78},{1.278f*s,-.896,.487},.142,.094,n,.52f,1.02f,-s*.51f,1.4f);
            lock({.66f*s,.72,.32},{1.156f*s,.46,.4},{1.23f*s,-.82,.38},{.946f*s,-1.316,.37},.14,.093,n,.57f,.94f,.63f,1.43f);
            lock({.41f*s,1.03,.46},{1.03f*s,.76,.91},{.74f*s,-.54,.816},{.689f*s,-.95,.66},.039,.03,n,.66f,1.08f,.25f,1.16f,true);
        }
        for(int i=0;i<9;i++){
            V n=hor(lerp(1.07f,TAU-1.07f,i/8.f));float j=rng.sym();
            lock({-.27,1.04,.26},n*.69f+Y*1.68f,n*1.37f+Y*.61f,n*1.08f-Y*(.06f+j*.21f),.34f,.108f,unit(n+Y),.22f,1.02f,.48f,.54f);
        }
        lock({-.26,1.09,.2},{-.66,1.21,.73},{-1.057,.48,.67},{-.91,-.58,.54},.311,.14,unit(Z-.36f*X),.25f,.97f,-.15f,.65f);
        lock({-.36,1.07,.36},{-.95,.93,.81},{-.814,.46,.86},{-.74,-.078,.822},.207,.091,Z,.13f,1.02f,-.23f,.37f);
        lock({-.41,1.052,.37},{-.54,.981,1.06},{-.6,.559,1.066},{-.632,.222,.891},.175,.115,Z,.12f,1.02f,-.18f,.29f);
        lock({-.262,.996,.41},{-.317,1.11,1.046},{-.274,.747,1.085},{-.373,.317,1.004},.22,.124,Z,.16f,1.02f,-.42f,.31f);
        lock({-.29,.94,.51},{-.17,1.16,1.15},{-.26,.45,1.178},{.068,.015,1.117},.145,.099,Z,.19f,1.06f,-.46f,.45f);
        lock({-.25,.97,.48},{-.13,1.32,1.05},{.054,.478,1.19},{.27,.208,1.048},.192,.136,Z,.23f,.98f,.21f,.37f);
        lock({-.28,1.08,.23},{.097,1.26,1.12},{.49,.534,1.06},{.552,.217,.964},.296,.128,Z,.28f,1.05f,-.27f,.38f);
        lock({-.19,1.043,.29},{.55,1.28,.91},{.747,.601,.906},{.875,-.215,.853},.31,.137,Z,.26f,1,.65f,.51f);
        lock({-.138,1.051,.41},{.47,1.18,1.22},{.61,.49,.963},{.978,.085,.782},.104,.061,Z,.23f,1.05f,.62f,.53f);
        // Two stray, free-moving wisps.
        lock({-.36,1.04,.32},{-.51,1.12,1.29},{.086,.5,1.227},{-.126,.237,1.156},.035,.021,Z,.38f,1.09f,.26f,.96f,true);
        lock({-.65,.86,.33},{-.86,1.22,.4},{-1.47,.53,.38},{-1.27,-.26,.48},.026,.017,Z,.41f,1,.39f,1.52f,true);
    }
    void draw(){crown();if(ice)tide();else sun();}
};
