// An abandoned calendar high above the weather. The race runs inside the
// great circles. Beyond them the suspended city has lost its lower terraces.
    void skyPier(Frame f,float h,float w,bool fine){
        V lead=rgb(0x27233c),white=rgb(0xd4b7ab),saffron=rgb(0xe47c2b);
        loft(f,{{-.63f*h,.14f*w,.14f*w},{-.39f*h,.57f*w,.57f*w},{-.146f*h,w,w},
                {-.041f*h,.97f*w,.97f*w},{0,1.19f*w,1.19f*w},{.033f*h,1.22f*w,1.22f*w},
                {.051f*h,w,w},{.287f*h,.74f*w,.74f*w},{.436f*h,.43f*w,.43f*w},
                {.466f*h,.51f*w,.51f*w},{.497f*h,.28f*w,.28f*w},{.657f*h,.09f*w,.09f*w},
                {.69f*h,.007f*w,.007f*w}},lead,ROCK,12,.076f,6);
        for(auto [y,r]:vector<pair<float,float>>{{-.223f,.861f},{-.051f,1.f},{.016f,1.33f},{.267f,.81f},{.437f,.49f}}){
            cuff(f,h*y,h*.014f,w*r,w*r,saffron,METAL,12);
            cuff(f,h*(y+.017f),h*.0031f,w*(r+.031f),w*(r+.031f),goldLamp,GLOW,12);
        }
        int n=fine?8:4;
        for(int i=0;i<n;i++){
            float phi=i*TAU/n;
            Ax a=f.yaw(phi);
            auto p=[&](float u){
                float r=.633f+sqrtf(arc(u))*.391f;
                return f.at(hor(phi)*(r*w)+Y*lerp(-.241f,.341f,u)*h);
            };
            strand(16,4,SATIN,[&](float u){return Knot{p(u),w*(.017f+.033f*arc(u)),white};});
            Frame b(f.o+a(0,h*.113f,w*.968f),a.pitch(-.113f));
            diamond(b,.231f*w,h*.094f,.121f*w,post,METAL);
            diamond(b.offset({0,0,w*.09f}),.113f*w,h*.059f,.094f*w,goldLamp,GLOW);
            if(fine)ring(b.o,b.z,.28f*w,.039f*w,saffron,METAL,18,5);
        }
        V top=f.at(0,.707f*h,0);
        ball(top,.1f*w,goldLamp,GLOW,8);lamps.push_back({top,w*.113f});
        if(!fine)return;
        ring(f.at(0,h*.53f,0),f.y,1.237f*w,.094f*w,vermilion,LACQUER,48,8);
        ring(f.at(0,h*.53f,0),f.y,1.362f*w,.034f*w,lamp,GLOW,48,5);
        for(int i=0;i<5;i++){
            V o=f.yaw(TAU*i/5.f).z;
            V pt=f.at(o*w*.52f+Y*h*.575f);
            V c=f.at(0,h*.567f,0);
            rod(c-o*.317f*w,pt+o*.821f*w,.11f*w,.023f*w,saffron,METAL,8);
        }
    }
    void armillary(Frame f,float R,float width,int count,bool equal){
        V lapis=rgb(0x1f2351),brass=rgb(0xcd8047),edge=rgb(0xffcd7d);
        V ceramic=rgb(0xde6557);
        int steps=count*9;
        for(float t:{-1.f,1.f}){
            ring(f.o,f.z,R+t*width*.71f,width*.127f,brass,METAL,steps,6);
            ring(f.o,f.z,R+t*width*.496f,width*.019f,goldLamp,GLOW,steps,4);
            ring(f.o+f.z*width*.59f*t,f.z,R,width*.079f,edge,METAL,steps,5);
            ring(f.o+f.z*width*.46f*t,f.z,R-width*.097f,width*.031f,goldLamp,GLOW,steps,4);
            if(equal){
                ring(f.o+f.z*(width*1.11f*t),f.z,R+t*width*1.73f,width*.037f,edge,METAL,steps,5);
                ring(f.o+f.z*(width*.77f*t),f.z,R-width*.717f,width*.029f,lamp,GLOW,steps,5);
            }
        }
        ring(f.o,f.z,R,.186f*width,lapis,LACQUER,steps,9);
        ring(f.o,f.z,R-.222f*width,.019f*width,lamp,GLOW,steps,5);
        for(int j=0;j<count;j++){
            float a=TAU*j/count;
            Ax axis=f.roll(a);
            V c=f.o+axis.y*R;
            Frame g(c,axis);
            bool light=j%3==0;
            if(j%6==0){
                float s=equal?1:.89f;
                diamond(g,1.63f*width*s,2.871f*width*s,width*.517f,lapis,METAL);
                for(float q:{1.f,-1.f}){
                    Frame h=g.offset({0,0,q*width*.254f});
                    diamond(h,1.413f*width*s,2.711f*width*s,width*.511f,brass,METAL);
                    diamond(h.offset({0,0,q*.176f*width}),width*.81f,1.938f*width*s,.461f*width,ceramic,METAL);
                    ball(h.at(0,0,q*.581f*width),.369f*width,lamp,GLOW,8);
                }
                ring(c,f.z,1.671f*width,.071f*width,brass,METAL,28,6);
                lamps.push_back({c,width*.719f});
            }else{
                V size=light?V{.27f,1.126f,.74f}:V{.121f,.86f,.617f};
                box(c,size*width,light?brass:lapis,METAL,g);
                box(g.at(0,-.733f*width,0),size*width*.39f,light?goldLamp:brass,light?GLOW:METAL,g);
            }
            for(int k=1;k<4;k++){
                float phi=a+TAU*k/(count*4);
                auto v=f.roll(phi);
                float height=k%2?.246f:.411f;
                V origin=f.o+v.y*(R-width*.351f);
                box(origin,{.034f*width,height*width,.027f*width},k%2?brass:goldLamp,k%2?METAL:GLOW,v);
            }
            if(j%12==6&&equal){
                V p=c-g.y*width*2;
                V q=p-g.y*width*(5+rand.f()*7);
                rod(p,q,.031f*width,.052f*width,edge,METAL,6);
                Frame u(q,g);
                diamond(u,width*.61f,width*2.113f,width*.56f,brass,METAL);
                ring(q,f.z,width,.061f*width,edge,METAL,18,5);
                lamps.push_back({q,width*.327f});
            }
        }
    }
    void horizon(){
        V basalt0=rgb(0x262140);
        for(int i=0;i<81;i++){
            float alpha=i*2.39996f;
            float r=rand.range(68,139);
            float h=rand.range(8,29);
            if(i%13==5)h*=1.711f;
            float width=rand.range(3.87f,12.41f);
            V p=hor(alpha)*r;
            float y=rand.range(-37.f,-22.f);
            if(p.z<0&&fabsf(p.x)<23)h*=.57f;
            Frame f(p+Y*y,basis(alpha,rand.sym()*.269f,rand.sym()*.163f));
            V c=lerp(basalt0,rgb(0x995572),rand.range(.041f,.349f));
            V dir=unit(f.y+hor(rand.f()*TAU)*.421f);
            for(int j=0;j<5;j++){
                V u=hor((j-2)*2.39f);
                float tall=j==0?h:h*rand.range(.39f,.897f);
                float w=j==0?width:width*rand.range(.16f,.46f);
                V root=f.o+(j!=0?u*width*rand.range(.569f,1.06f):zero);
                Frame col(root,upright(dir,f.z));
                grid(9,9,ROCK,[&](float a,float v){
                    float x=cosw(a),z=wave(a);
                    float k=lerp(1.184f,.061f,v)+.07f*wave(v*3+alpha);
                    float ring=fbm(17.613f+alpha+x*2,4*z+2*v+alpha,3);
                    float rad=w*k*(.728f+ring*.761f);
                    V node=col.at(x*rad,(1.33f*v-.33f)*tall+ring*w*.149f,z*rad*.81f);
                    V base=lerp(c*.471f,c*1.46f,.38f*v+.74f*ring);
                    V v1=lerp(base,rice,.71f*ss(.877f,.991f,v+.34f*(ring-.5f)));
                    return Pt{node,v1};
                },true);
            }
        }
        for(int i=0;i<21;i++){
            float a=TAU*(i+.378f)/21.;
            float rad=rand.range(52.f,79.f);
            float h=rand.range(16.f,51.f);
            if(cosf(a)<-.83f&&fabsf(sinf(a))<.318f)h=13;
            V p=hor(a)*rad+Y*rand.range(-16,1.413f);
            Frame f(p,basis(a));
            if(i%3==0){
                island(p,rand.range(3.78f,7.42f),rand.range(8.3f,18.7f),0,0);
                pagoda(f,rand.range(1.27f,2.363f),3+i%4,false);
            }else skyPier(f,h,rand.range(1.431f,3.375f),i%2);
        }
        armillary(Frame({0,-5,0},basis(-.324f,1.217f,.611f)),65.51f,1.462f,72,true);
        armillary(Frame({0,-9,0},basis(-.648f,.687f,-.327f)),83.71f,1.381f,84,false);
        {
            // Mark the distant hour ring for independent rotation when
            // the mechanism finally opens. Its lanterns follow the hubs.
            auto start=lamps.size();
            InkGroup meridian(-713);
            armillary(Frame({0,-1,0},basis(1.941f,.43f,-1.221f)),109.343f,1.917f,96,false);
            for(auto j=start;j<lamps.size();++j)lamps[j].meridian=true;
        }
        Rand scatter(16387);
        for(int j=0;j<47;j++){
            float k=scatter.range(51,108),a=scatter.f()*TAU;
            V o=hor(a)*k+Y*scatter.range(-15,37);
            if(o.z<0&&fabsf(o.x)<17.f)continue;
            float h=scatter.range(.331f,3.169f);
            V r={h*scatter.range(.51f,2.69f),h,h*scatter.range(.63f,1.31f)};
            tooth(o,r,basalt0,j+7183,.861f,true);
            Rand x(j*881+3);
            for(int m=0;m<8;m++){
                V c=o+x.box()*r*2.17f-Y*h*.57f;
                float tall=h*x.range(.046f,.257f);
                tooth(c,{tall,tall*x.range(.89f,2.73f),tall*.841f},basalt0,(j+3)*38+m,.73f);
            }
            if(r.x>3.153f){
                V p=o+Y*r.y;
                for(int m=0;m<18;m++){
                    V v=x.box()*(r*.621f);v.y=0;
                    fir(p+v,r.y*x.range(.39f,.933f),false);
                }

            }
        }
    }
