    void eye(int s){
        InkGroup id(96);
        Frame f=ray.gazeAt(s);
        float open=1-.963f*ray.blink;
        ell(f.at(0,.041f,.016f),{.591,.259,.146},night,LACQUER,f,28,16);
        auto point=[&](float u,float v){
            float a=u*2-1,q=v*2-1;
            float y=(.169f+.063f*ray.voice)*q*pwr(arc(u),.742f)*open+.126f*a*s-.018f*a*a;
            float z=.179f+.079f*arc(u)*(1-.73f*q*q)*open-.147f*a*a;
            return f.at(.483f*a,y,z);
        };
        grid(35,21,RAY_EYE,[&](float u,float v){
            return Pt{point(u,v),whiteGold,1,ray.gaze+.07f*s,0};
        });
        for(int j=0;j<2;j++){
            strand(26,7,INK,[&](float u){
                return Knot{point(u,j),(.014f+(j?.041f:.013f)*pwr(arc(u),.61f)),night};
            });
            strand(26,6,METAL,[&](float u){
                V p=point(u,j)-f.z*.009f+f.y*((j?1:-1)*(.028f+.032f*arc(u)));
                return Knot{p,.024f*pwr(arc(u),.361f),gold};
            });
        }
        for(int j=0;j<3;j++){
            V a=point(s>0?.821f:.179f,1);
            V b=f.at(.59f*s,.23f,.041f),c=f.at((.847f-.11f*j)*s,.567f-.117f*j,-.091f);
            strand(14,5,GLOW,[&](float v){
                return Knot{bez(a,b,c,v),.039f*(1-v),lerp(shimmer,lavender,v)};
            });
        }
        for(int j=0;j<3;j++){
            V p=f.at(s*(.207f+.143f*j),-.197f+j*.039f,.14f);
            drop(Frame(p,f),.047f-.008f*j,.077f-.011f*j,j==0?rose:shimmer);
        }
    }
    void mouth(){
        Frame f=ray.face();
        float expression=ray.voice;
        auto lip=[&](float u,float v){
            float x=u*2-1;
            float depth=.839f-.211f*x*x+.054f*arc(u);
            float y=.061f*x*x-.179f-.009f*arc(u)+(v-.69f)*(.021f+.316f*expression)*arc(u);
            return f.at(.991f*x,y,depth-.046f*arc(v)*arc(u));
        };
        grid(33,11,PLAIN,[&](float u,float v){
            V col=lerp(night,lavender,ss(.59f,.063f,v)*.66f);
            return Pt{lip(u,v),col};
        });
        for(int i=0;i<2;i++){
            strand(34,8,i==0?LACQUER:INK,[&](float u){
                return Knot{lip(u,i),(.016f+.016f*arc(u))*(i?.641f:1.f),i?night:pearl};
            });
        }
        for(int s:{1,-1}){
            V a=f.at(s*.91f,-.196f,.671f);
            V b=f.at(s*.79f,-.413f,.636f),c=f.at(s*.31f,-.62f,.386f);
            strand(16,5,GLOW,[&](float v){
                return Knot{bez(a,b,c,v),.022f*arc(v),shimmer};
            });
        }
    }
    void tiara(int s){
        // Kites and articulated diadem over the brow.
        Frame f=ray.face();
        for(int j=0;j<4;j++){
            float k=j/4.f;
            V a=f.at(s*(.101f+k*.607f),.431f+.054f*j,.619f-.167f*j);
            V b=a+V{s*(.34f+.14f*k),.223f,.211f};
            V c=f.at(s*(1.31f+1.06f*k),.81f+.69f*k,-.341f-.267f*j);
            V tip=f.at(s*(1.312f+1.36f*k),1.314f+.51f*k+.229f*wave(ray.phase-.061f*j),-1.81f-.257f*j);
            tip+=Y*(.28f*ray.voice);
            auto ribbon=[&](float u,float v){
                float x=u*2-1;
                float w=pwr(arc(v),.663f);
                return bez(a,b,c,tip,v)+V{x*s*.126f,.111f*x+.028f*arc(u),.047f*x}*w;
            };
            grid(7,25,CRYSTAL,[&](float u,float v){
                V c=lerp(indigo,j%2?shimmer:lavender,v);
                return Pt{ribbon(u,v),c*(1-.51f*sq(u))};
            });
            for(float u:{.06f,.57f,.947f}){
                strand(26,5,u<.6f?METAL:GLOW,[&](float v){
                    return Knot{ribbon(u,v),pwr(arc(v),.681f)*(u<.6f?.021f:.011f),u<.6f?gold:shimmer};
                });
            }
        }
        for(int j=0;j<11;j++){
            float k=j/11.f;
            V p=ray.sheet(s,.026f+.169f*k,.046f+.311f*sq(k),true,.059f);
            float r=.032f+.016f*wave(.441f*k);
            ball(p,r,lavender,LACQUER,10);
            ring(p,unit(Y+Z*(1-k)),r*1.34f,r*.167f,bronze,METAL,16,5);
        }
    }
    void mask(){
        Frame f=ray.face();
        InkGroup id(93);
        ell(f.at(0,.053f,.017f),{1.608f,.637f,.741f},indigo,LACQUER,f,41,22);
        ell(f.at(0,-.23f,.141f),{1.41f,.364f,.648f},silver,SATIN,f,39,19);
        for(int s:{1,-1}){
            eye(s);tiara(s);
        }
        mouth();
        Frame j=f.offset({0,.551f,.59f},basis(0,-.69f,0));
        drop(j,.206f,.391f,lavender,.417f);
        drop(j.offset({0,.0f,.086f}),.121f,.211f,shimmer,1.241f);
        for(int s:{-1,1})for(int i=0;i<3;i++){
            float u=i/3.f;
            Frame g=f.offset({s*(.314f+.117f*u),.416f+.122f*i,.61f-.181f*i},basis(.16f*s,-.71f,-.067f*s));
            drop(g,.053f-.031f*u,.091f,lavender);
        }
        // A soft, high dorsal fin that rolls with the three tail streamers.
        auto keel=[&](float u,float v){
            V p=ray.sheet(1,0,.596f+.38f*u,true,-.059f);
            float h=pwr(arc(u),.911f);
            return p+V{.037f+.21f*wave(ray.phase-.17f*u)*v,1.114f,-1.117f-.913f*u}*(h*v);
        };
        grid(37,17,CRYSTAL,[&](float u,float v){
            return Pt{keel(u,v),lerp(indigo,teal,sq(v))};
        });
        strand(33,5,METAL,[&](float u){return Knot{keel(u,1),.027f*sqrtf(arc(u)),gold};});
    }
