    // Columnar jointing breaks up at the lower end of each hanging garden.
    // Two uneven shoulders carry the soil. Long tapering keels converge below.
    void tooth(V center,V extent,V color,int seed,float taper=.86f,bool cap=true){
        Rand r(seed);
        int n=6+r.pick(4);
        V top=center+Y*extent.y;
        V shift=V{r.sym(),0,r.sym()}*extent*.51f;
        float phi=r.f();
        auto node=[&](int i,int z){
            int j=i%n;
            float roll=hashf(seed+j*6);
            V toward=hor((phi+float(j)/n+.037f*roll)*TAU);
            float h=hashf(seed+j*142+353);
            float f=hashf(seed+j*313+1737);
            float level[6]={.0f,.061f+.143f*f,.316f+h*.161f,.54f+roll*.142f,.831f+.10f*f,1};
            float v=level[z];
            float swell[6]={.72f,.981f,.931f,1.021f-taper*.26f,.971f-taper*.54f,1.f-taper};
            float radius=(.71f+.52f*roll)*swell[z];
            V point=top+extent*toward*radius+shift*v*v;
            return point-Y*(2.f*extent.y*v+.19f*(roll-.52f)*extent.x+.227f*v*h*extent.y);
        };
        for(int i=0;i<n;i++){
            V a=node(i,0),b=node(i+1,0),c=node(i,5),d=node(i+1,5);
            V grass=(cap?lerp(moss,rgb(0x548245),r.f()):color)*1.29f;
            tri({a,grass},{b,grass},{top,grass},cap?MOSS:ROCK);
            tri({c,color*.38f},{d,color*.53f},{top+shift-Y*(extent.y*2.33f),color*.47f},ROCK);
            for(int j=0;j<5;j++){
                V a=node(i,j),b=node(i+1,j),c=node(i,j+1),d=node(i+1,j+1);
                float base=j==0?1.36f:j==1?.93f:j==2?.98f:j==3?.78f:.51f;
                V shade=color*r.range(.74f,1.27f)*base;
                float edge=j==0?.131f:.063f;
                tri({a,shade+edge*rgb(0xba9294)},{b,shade},{d,shade*.71f},ROCK);
                tri({a,shade},{d,shade*.83f},{c,shade*.78f},ROCK);
            }
        }
    }
    void willow(V origin,float length,float size,int seed){
        Rand rd(seed);
        Ax a=basis(rd.f()*TAU);
        V w=rgb(0x004456);
        V leaf=lerp(rgb(0x557c55),rgb(0x25655a),rd.f());
        auto path=[&](float u){
            return origin-Y*length*u+a(sq(u)*.311f*length+.26f*wave(u*2.3f)*size,0,.67f*u*size);
        };
        strand(13,4,CLOTH,[&](float v){return Knot{path(v),(.057f-.049f*v)*size,w};});
        for(int j=0;j<13;j++){
            float u=rd.f();
            V p=path(u);
            V dir=hor(2.41f*j+rd.sym()*.3f);
            V front=unit(dir-Y)*rd.range(.31f,.76f)*(1-.57f*u)*size;
            V side=unit(cross(dir,Y))*len(front)*.341f;
            V c=lerp(leaf,rgb(0xffb573),rd.range(.014f,.34f));
            quad({p,w},{p+front*.42f-side,c*.64f},{p+front,c*1.38f},{p+front*.47f+side,c},LEAF);
            if(j%5==0)ball(p+front*.61f,.076f*size,lamp,GLOW,6);
        }
    }
    void island(V o,float radius,float height,int towers,int detail=0){
        int seed=rand.pick(500000);
        Rand rnd(seed);
        auto point=[&](float a,float r){
            float noise=.94f+.224f*wave(4*a+.11f)+.091f*wave(9*a+.31f);
            return o+hor(TAU*a)*(r*radius*noise);
        };
        int n=detail?42:19;
        V base=rgb(0x493550);
        for(int i=0;i<n;i++){
            float u=i/float(n);
            float a=u+.018f*rnd.sym();
            float fx=rnd.range(.46f,1.05f);
            V q=point(a,fx);
            float k=rnd.range(.24f,.43f);
            float h=(1.076f-fx*.57f)*height*rnd.range(.33f,1.02f);
            float extra=rnd.range(-.084f,.029f)*radius;
            q.y+=extra;
            tooth(q-Y*h*.5f,V{radius*k,h*.5f,radius*k*.74f},base*rnd.range(.74f,1.13f),511+i*31+seed,.96f);
            if(i%3==0){
                float v=radius*rnd.range(.264f,.59f);
                fir(q,v,detail&&i%4==2);
            }
            if(detail){
                for(int j=0;j<5;j++){
                    float t=rnd.f()*TAU;
                    V at=q+hor(t)*(k*radius*.62f)-Y*radius*.026f;
                    V s=V{.133f,.081f,.109f}*radius*rnd.range(.44f,1.03f);
                    V c=lerp(pine,rgb(0x69a26c),.42f+.36f*wave(a*6));
                    if(i%8==0)c=peach;
                    spray(at,s,c,i%8==0,6);
                }
                if(i%2==1){
                    V dir=unit((q-o)*V{1,0,1});
                    for(int j=0;j<4;j++){
                        V root=q+dir*(radius*k*.731f)+rnd.box()*k*radius*.37f;
                        willow(root,height*rnd.range(.32f,.843f),radius*rnd.range(.031f,.107f),seed*17+83*i+j);
                    }
                }
            }
        }
        tooth(o-Y*height*.518f,{radius*.917f,height*.516f,radius*.91f},rock,seed,.931f);
        rod(o-Y*radius*.17f,o-Y*.048f*radius,radius*.749f,radius*.833f,moss,MOSS,19);
        for(int j=0;j<towers;j++){
            V p=o+(j?hor(2.47f*j+.172f)*radius*.663f:zero);
            float w=radius*(!j?.16f:.078f);
            pagoda(Frame(p,basis(rnd.sym())),w,j==0?(detail?5:3):2,detail&&j==0);
        }
        V facing=unit((-o)*V{1,0,1});
        if(detail){
            float az=atan2f(facing.x,facing.z);
            V right=unit(cross(Y,facing));
            sakura(o+right*radius*.53f,radius*.83f,1.28f,1);
            sakura(o-right*radius*.642f,radius*.62f,.93f,0);
            if(towers<2)gate(Frame(o+facing*radius*.527f,basis(az)),radius*.089f,false);
            for(int i=0;i<23;i++){
                float u=i/23.f;
                V x=hor(TAU*u);
                lantern(o+x*(.647f*radius)+Y*.162f*radius,radius*.037f,true);
            }
        }
        for(int j=0;j<(detail?4:1);j++){
            float a=atan2f(facing.x,facing.z)/TAU+rnd.sym()*.261f;
            V x=hor(a*TAU),q=point(a,1.0f);
            float w=radius*rnd.range(.048f,.191f);
            float d=height*rnd.range(1.33f,3.21f);
            curtain(q-x*w*.51f,w,d,x,detail);
        }
        if(detail){
            float R=radius;
            for(int j=0;j<27;j++){
                V x=hor(rnd.f()*TAU);
                V p=o+x*R*rnd.range(.21f,1.17f)-Y*height*rnd.range(.39f,1.08f);
                float w=R*rnd.range(.017f,.087f);
                tooth(p,{w,w*rnd.range(.68f,2.61f),w*.71f},base,j*367+seed,.91f,false);
            }
            // The iron races and hanging orbs repeat the rings of the sun.
            V c=o-Y*height*.341f;
            V axis=unit(Y+.083f*facing);
            ring(c,axis,R*.878f,R*.013f,gold,METAL,108,6);
            ring(c-Y*height*.036f,axis,R*.879f,R*.014f,charcoal,LACQUER,108,6);
            ring(c-Y*height*.026f,axis,R*.881f,R*.006f,lamp,GLOW,108,5);
            Ax a=upright(axis);
            for(int j=0;j<16;j++){
                V p=c+a(hor(j*TAU/16))*R*.879f;
                V q=p-Y*height*rnd.range(.22f,.67f);
                rod(p,q,R*.0051f,R*.0048f,charcoal,WOOD,5);
                ring(q,a.x,R*.081f,R*.007f,gold,METAL,18,4);
                diamond(Frame(q,a),R*.037f,R*.086f,R*.028f,lamp,GLOW);
                lamps.push_back({q,R*.071f});
            }
        }
    }
    void tether(V a,V b,int index){
        float d=len(b-a);
        auto bridge=[&](float u){
            return lerp(a,b,u)-Y*(d*.186f*arc(u));
        };
        Rand r(77+index*51);
        for(int i=0;i<3;i++){
            strand(50,5,CLOTH,[&](float u){return Knot{bridge(u)+hor(u*26+TAU*i/3.f)*.044f,.038f,lerp(post,gold,i*.31f)};});
        }
        int n=int(d*.669f);
        for(int j=0;j<n;j++){
            float u=(j+.5f)/n;
            V at=bridge(u);
            V bottom=at-Y*r.range(.31f,1.47f);
            rod(at,bottom,.027f,.019f,post,WOOD,5);
            if(j%4==1)lantern(bottom,.314f);
            else {
                diamond(Frame(bottom,basis(u*4)),.178f,.383f,.094f,roseLamp,GLOW);
                ball(bottom-Y*.393f,.108f,gold,METAL,7);
            }
        }
    }
