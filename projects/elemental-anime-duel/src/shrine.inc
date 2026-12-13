    static constexpr float headRadius=7.35f;
    // A laced festival drum. Its moving skin is drawn separately to allow
    // the propagation of pressure waves from individual points of contact.
    void drumBody(){
        const float r=headRadius;
        V leather=rgb(0x963832),bone=rgb(0xffdf9c),deep=rgb(0x431629),oxblood=rgb(0xaa192a);
        Frame f;
        loft(f,{{-3.97,r-.081f,r-.081f},{-3.81,r,r},{-3.37,r+.115f,r+.115f},
              {-2.84,r+.27f,r+.27f},{-1.9,r+.387f,r+.387f},{-1.13,r+.25f,r+.25f},
              {-.62,r+.136f,r+.136f},{-.17,r,r},{-.03,r,r}},oxblood,WOOD,244);
        for(float side:{1.f,-1.f}){
            float y=-2+1.656f*side;
            cuff(f,y,.194f,r+.144f,r+.144f,deep,LACQUER,201,.012f);
            cuff(f,y+side*.136f,.027f,r+.19f,r+.19f,gold,METAL,201,.009f);
            cuff(f,y-side*.167f,.044f,r+.235f,r+.235f,slate,LACQUER,192,.01f);
            cuff(f,y-side*.236f,.031f,r+.248f,r+.248f,bone,METAL,192,.009f);
            float e=y+side*.242f;
            cuff(f,e,.122f,r+.041f,r+.041f,leather,LACQUER,256,.021f);
            for(float j:{-.041f,.041f}){
                ring({0,e+.057f*side,0},Y,r+j+.043f,.031f,j>0?gold:bone,METAL,188,7);
            }
        }
        for(int s:{-1,1}){
            ring({0,-2+s*.46f,0},Y,r+.383f,.074f,charcoal,LACQUER,184,8);
            ring({0,-2+s*.351f,0},Y,r+.406f,.022f,gold,METAL,184,6);
        }
        for(int i=0;i<108;i++){
            float a=i/108.f;
            Frame node(hor(a*TAU)*(r+.19f)-Y*.306f,basis(a*TAU));
            for(int s:{-1,1}){
                V p=node.at(0,(s-1)*1.69f,0);
                rod(p-node.z*.07f,p+node.z*.048f,.099f,.089f,charcoal,LACQUER,10);
                ball(p+node.z*.037f,.067f,gold,METAL,8);
            }
            if(i%2)continue;
            for(int side:{-1,1}){
                auto path=[&](float u){
                    float q=(i+side*u)/108.f;
                    return hor(TAU*q)*(r+.307f+.273f*arc(u))-Y*(.61f+u*2.78f);
                };
                strand(13,6,SATIN,[&](float u){return Knot{path(u),.049f,i%4?rice:bone};});
                for(int j=0;j<2;j++)strand(32,4,LACQUER,[&](float u){
                    float h=u*7.f+j*.5f;
                    V dir=node.x*cosw(h)+node.z*wave(h);
                    return Knot{path(u)+dir*.047f,.008f,leather};
                });
            }
            V point=hor(a*TAU)*(r+.536f)-Y*2.f;
            diamond(Frame(point,node),.213f,.415f,.137f,slate,METAL);
            diamond(Frame(point+node.z*.094f,node),.141f,.267f,.073f,gold,METAL);
            ball(point+node.z*.17f,.079f,i%4?lamp:goldLamp,GLOW,8);
        }
        rod({0,-4,0},{0,-3.97f,0},r,r,leather,WOOD,120);
        for(int i=0;i<8;i++){
            float a=(i+.5f)/8.f;
            V p=hor(TAU*a);
            Frame g(p*(r+.51f)-Y*1.96f,basis(a*TAU));
            box(g.o,{.446f,.831f,.173f},slate,LACQUER,g);
            box(g.at(0,0,.171f),{.431f,.071f,.137f},gold,METAL,g);
            for(int s:{-1,1}){
                diamond(g.offset({0,s*.516f,.181f}),.38f,.537f,.212f,post,LACQUER);
                ball(g.at(0,s*.514f,.37f),.123f,gold,METAL,9);
            }
            V link=g.at(0,.071f,.389f),to=hor(TAU*a)*15.f+Y*8.33f;
            ring(link,g.x,.41f,.088f,gold,METAL,28,8);
            for(int j=0;j<=20;j++){
                float u=j/20.f;
                V c=lerp(link+unit(to-link)*.533f,to,u);
                V n=j%2?g.x:unit(reject(Y,unit(to-link)));
                V tone=j%3?rgb(0x51405e):gold;
                ring(c,n,.387f,.079f,tone,METAL,14,6);
            }
        }
    }
    void hangingBell(Frame f,float s,bool full){
        // The skirt rolls out over the annular lip, with an open mouth below.
        V bronze=rgb(0x916346),green=rgb(0x28615c);
        vector<Section> sections;
        for(auto [a,b]:vector<pair<float,float>>{{.0,.807},{.33,.772},{.75,.658},{1.1,.45},{1.54,.137},
                         {1.74,.133},{1.729,.296},{1.63,.47},{1.47,.567},{.991,.636},{.68,.746},
                         {.38,.808},{.228,.882},{.11,.94},{.04,.941},{.0,.883},{.0,.807}}){
            sections.push_back({a*s,b*s,b*s});
        }
        loft(f,sections,green,METAL,full?40:18,.0f);
        auto band=[&](float y,float r,float w,V tint){ring(f.at(0,y*s,0),f.y,r*s,w*s,tint,METAL,full?36:16,6);};
        band(.077f,.923f,.049f,gold);band(.178f,.882f,.023f,bronze);
        band(.439f,.806f,.039f,gold);
        band(1.41f,.594f,.037f,gold);
        if(full){
            band(.549f,.781f,.014f,rice);
            band(.91f,.671f,.024f,gold);
            band(1.29f,.614f,.016f,rice);
            for(int i=0;i<12;i++){
                Ax a=f.yaw(i*TAU/12.f);
                for(int j=0;j<3;j++){
                    V p=f.o+a(0,(1.01f+.099f*j)*s,(.642f-.024f*j)*s);
                    ball(p,s*.058f,j%2?gold:bronze,METAL,6);
                }
                auto line=[&](float u){
                    float y=.28f+u*.61f;
                    return f.o+a(0,y*s,s*(.873f-.21f*u));
                };
                strand(8,4,METAL,[&](float u){return Knot{line(u),.014f*s,gold};});
                diamond(Frame(f.o+a(0,.708f*s,.742f*s),a.pitch(-.15f)),s*.108f,s*.166f,.027f*s,gold,METAL);
                diamond(Frame(f.o+a(0,.708f*s,.783f*s),a),s*.052f,s*.092f,.03f*s,lamp,GLOW);
            }
        }
        ring(f.at(0,1.86f*s,0),f.z,.257f*s,.074f*s,gold,METAL,19,7);
        rod(f.at(0,.59f*s,0),f.at(0,-.19f*s,0),.039f*s,.083f*s,bronze,METAL,9);
        V ballPos=f.at(0,-.21f*s,0);
        ball(ballPos,.171f*s,lamp,GLOW);
        lamps.push_back({ballPos,.21f*s});
        for(int j=0;j<3;j++){
            float h=(-.31f-j*.49f)*s;
            V p=f.at(0,h,0);
            rod(p,p-f.y*.499f*s,.021f*s,.019f*s,vermilion,SATIN,6);
            ball(p-f.y*.38f*s,.058f*s,gold,METAL,6);
        }
        diamond(f.offset({0,-1.97f*s,0}),.12f*s,.28f*s,.052f*s,gold,METAL);
    }
    void hallPier(Frame f,int seed,bool full){
        V oak=rgb(0x982634),dark=rgb(0x331832),ex=rgb(0xe05432);
        V foot=f.at(0,-13,0);
        float w=full?.601f:.87f;
        rod(foot,f.at(0,19,0),w*1.17f,w*.84f,oak,WOOD,18,false);
        for(float h:{-5.f,-1.2f,4.3f,8.22f,11.36f,14.11f}){
            V a=f.at(0,h,0);
            float rad=w*(1.13f-.008f*h);
            rod(a-f.y*w*.331f,a+f.y*w*.331f,rad,rad,dark,LACQUER,12,false);
            for(float s:{-1.f,1.f}){
                V b=a+f.y*w*.249f*s;
                rod(b-f.y*.037f,b+f.y*.037f,rad*1.033f,rad*1.033f,gold,METAL,12,false);
            }
        }
        if(!full)return;
        for(int i=0;i<10;i++){
            Ax a=f.yaw(TAU*i*.1f);
            V a0=f.o+a(0,-11,.68f),a1=f.o+a(0,17,.52f);
            rod(a0,a1,.054f,.038f,i%2?ex:bark,WOOD,5,false);
        }
        for(float y:{-1.17f,4.31f,8.27f,14.23f}){
            Frame g=f.offset({0,y,-.68f});
            diamond(g,.54f,.938f,.168f,charcoal,LACQUER);
            diamond(g.offset({0,0,-.054f}),.401f,.791f,.18f,gold,METAL);
            diamond(g.offset({0,0,-.131f}),.31f,.573f,.17f,oak,METAL);
            ring(g.at(0,0,-.236f),g.z,.263f,.031f,goldLamp,GLOW,24,6);
            V jewel=g.at(0,0,-.31f);
            ball(jewel,.122f,goldLamp,GLOW,8);lamps.push_back({jewel,.127f});
            for(float d:{1.f,-1.f}){
                V a=g.at(.51f*d,.11f,.49f),b=g.at(1.337f*d,.612f,.089f);
                block(a,b,.123f,.173f,vermilion,WOOD,g.z);
                block(a+Y*.104f,b+Y*.104f,.144f,.016f,gold,METAL,g.z);
                if(y>2){
                    V c=b-Y*(.73f+hashf(int(y*47)+seed)*.631f);
                    rod(c,b,.018f,.022f,dark,SATIN,6);
                    lantern(c,.29f);
                }
            }
        }
    }
    void belfry(){
        drumBody();
        constexpr int n=12;
        float base=1.f/48.f;
        for(int j=0;j<n;j++){
            float k=base+j/float(n);
            V dir=hor(k*TAU);
            V o=dir*15.07f;
            Ax orient=basis(k*TAU);
            Frame f(o,orient);
            V next=hor(TAU*(k+1.f/n))*15.07f;
            hallPier(f,j*37,true);
            V mid=lerp(o,next,.5f);
            V right=unit(next-o);
            Ax ax=facing(unit(mid));
            for(float y:{-2.1f,7.77f,11.33f,14.136f,17.91f}){
                V q=mid+Y*y;
                box(q,{4.49f,.225f,.327f},post,WOOD,ax);
                box(q+Y*.121f,{4.71f,.115f,.368f},vermilion,LACQUER,ax);
                box(q-Y*.117f,{4.57f,.052f,.34f},gold,METAL,ax);
                for(float s:{-1.f,1.f}){
                    block(q+right*(2.83f*s),q+right*(3.96f*s)-Y*1.25f,.193f,.143f,post,WOOD,ax.z);
                    box(q+right*(2.83f*s)-ax.z*.376f,{.11f,.246f,.074f},gold,METAL,ax);
                }
            }
            if(j%3!=1){
                float h=(j%2?1.7f:3.9f)+rand.sym()*.317f;
                float sz=j%2?.947f:1.163f;
                Frame bell(mid+Y*h,basis(k*TAU+.26f,.027f*rand.sym(),rand.sym()*.044f));
                hangingBell(bell,sz,true);
                for(float d:{-1.f,0.f,1.f}){
                    V high=mid+Y*7.86f+right*(1.1f*d);
                    V low=bell.at(0,2.063f*sz,0);
                    rod(low,high,.043f,.044f,rgb(0x3d1a21),LACQUER,8,false);
                    for(float s:{.1f,.46f,.74f,.81f})ball(lerp(low,high,s),.066f,gold,METAL,7);
                }
            }
            V a=Y*(5.33f+.72f*wave(j*.33f)),b=Y*(5.33f+.72f*wave((j+1)*.33f));
            lights(o+a,next+b,1.61f,6,.226f);
            lights(o+Y*10.36f,next+Y*10.69f,1.844f,9,.314f);
            V lane=dir*26.7f;
            hallPier(Frame(lane,orient),j*982,false);
            if(j%3!=1){
                V end=lane-Y*.47f;
                lights(o+Y*2.29f,end+Y*2.71f,2.77f,8,.294f);
            }
            V at=lane-Y*4.041f;
            basalt(at-Y*9.787f,{3.91f,9.84f,4.164f},rock,true,12,j*2871);
            if(j%2==0)pagoda(Frame(lane*.931f-Y*2.372f,orient),1.088f,3,true);
            else{
                gate(Frame(at,orient),1.71f,false);
                sakura(at+orient.x*3,4.8f,.17f);
            }
        }
        for(int i=0;i<17;i++){
            float q=i/17.f;
            float r=rand.range(3.2f,6.81f);
            V pos=hor(TAU*q)*rand.range(43,62)+Y*rand.range(-9.f,18.f);
            island(pos,r,r*1.746f,1);
        }
    }
