    // At the last elemental collision the incoming sheets of opposite
    // colour separate into two faces of a rotating disc. Its surface boils
    // away from the centre, then the moving sleeve tears the steam apart.
    void quench(){
        if(b<473.861f||b>478.796f)return;
        V middle=floor.at(farClash());
        float dt=t-music.sec(475);
        float pin=d.w(474.32,474.883,475.069,475.617);
        float pull=d.w(473.919,474.411,474.743,475.221);
        if(pull>.001f){
            for(int side:{-1,1}){
                const Rig& r=side==1?d.l:d.r;
                V a=r.hand();
                auto& h=r.arms[r.pl.lead];
                array<V,7> path;
                path[0]=a;
                for(int j=0;j<6;j++){
                    auto& prev=action.previous[j];
                    path[j+1]=(side==1?prev.l:prev.r).hand();
                }
                V dir=unit(h.b-h.c);
                for(int n=0;n<6;n++){
                    float u=n/6.f;
                    auto trail=[&](float v){
                        V drift=dir*(.241f*v)-Y*(v*.394f);
                        float coil=u+side*(.61f*v-t*1.73f)+.07f*wave(1.79f*v+t*2.73f+n);
                        float w=(.09f+.143f*v)*(.87f+.16f*wave(t*2.69f-1.11f*v+n));
                        return through(path,v*.711f)+drift+crossSect(facing(dir),coil)*w;
                    };
                    if(n%2==0)ribbon(trail,[&](float v){return pwr(arc(v),.613f)*.047f;},side,7.13f+u,3,pull*.841f,31);
                    if(side<0&&n%2)discharge(trail(0),trail(.731f),.0057f,.096f,491+n,t,2,pull);
                    else quill(trail,.009f*pull,side,.971f,27);
                }
                motes(a,dir-Y*.071f,side,.44f,pull*.91f,211+side,59);
                look.light(a,hue(side),.943f,pull*.741f);
            }
        }
        float life=d.w(474.91,475.061,475.434,476.061);
        float open=1-expf(-6.73f*max(.0f,dt));
        float radius=.063f+2.077f*open;
        V normal=unit(floor(.84f,.31f,-.46f));
        Ax plane=facing(normal);
        if(pin>.002f)gleam(middle,0,.147f+pin*.59f,pin*.921f,.03f,.29f);
        if(life>.001f){
            float strength=d.h(474.91,475.133,475.67);
            for(int s:{-1,1}){
                V origin=middle-normal*(.117f*open*s);
                look.light(origin+Y*.173f,hue(s),radius+.517f,strength*1.33f);
                float phase=dt*.87f+.25f*(s+1);
                shell(origin,normal,s,radius,.017f+.026f*open,life*.893f,phase,.493f,.017f,127);
                for(int k=0;k<19;k++){
                    Rand rd(k*611+311);
                    float angle=phase+.473f*(k+rd.f())/19;
                    float extent=rd.range(.397f,1.11f);
                    float rise=rd.range(.13f,.617f)*strength;
                    float arm=rd.range(.46f,1.617f);
                    float offset=rd.range(-.23f,.41f);
                    auto stroke=[&](float v){
                        float u=lerp(1.f,.171f+.416f*open,v);
                        float q=angle+.227f*v+.016f*wave(1.47f*v+t*2.887f+k*.371f);
                        V spoke=crossSect(plane,q);
                        return origin+spoke*(u*radius*extent)-normal*(radius*s*(rise*sq(v)+offset*v*.317f));
                    };
                    if(k%2==0)ribbon(stroke,[&](float u){
                        return radius*.039f*arm*sqrtf(arc(u));},s,angle+7+k,3,life*.823f,35);
                    quill(stroke,.013f*arm*life,s,.986f,27);
                }
                halo(middle,s,.227f+radius*.77f,.39f*life);
            }
        }
        if(dt<0)return;
        for(int i=0;i<347;i++){
            Rand rd(641+i*319);
            float a=dt-rd.range(.009f,.149f);
            if(a<0||a>.744f)continue;
            float az=rd.f();
            int s=az<.5f?1:-1;
            V axis=crossSect(plane,az);
            float acc=rd.range(1.19f,5.79f);
            float h=(1-expf(-a*acc))/acc;
            float force=rd.range(1.73f,16.41f);
            V dir=(normal*rd.sym()*.574f+axis)*force;
            V point=middle+dir*h-Y*(6.7f*a*a);
            float w=rd.range(.0049f,.027f)*ss(.747f,.119f,a);
            if(point.y<floor.o.y&&fabsf(point.z-floor.o.z)<2.51f)continue;
            V v=dir*expf(-a*acc)-Y*(13.4f*a);
            if((i%3==0||s<0)&&a<.337f)drop(point,w,v,.49f);
            else diamondSpark(point,v*.017f,.591f*w,s,.81f);
        }
        for(int j=0;j<21;j++){
            Rand rd(j*993+433);
            float az=(j+rd.f())/21;
            V dir=crossSect(plane,az);
            float expansion=rd.range(1.9f,4.91f);
            float delay=rd.range(.0f,.17f);
            float age=dt-delay;
            float span=rd.range(.439f,.779f);
            if(age<0||age>span)continue;
            V speed=dir*expansion+normal*rd.sym()*1.66f;
            V color=lerp(V{1.317f,.744f,.391f},V{.343f,.771f,1.293f},ss(-.16,.31,cosw(az)));
            V start=middle+dir*rd.range(.17f,.637f);
            if(start.y+speed.y*age<floor.o.y){
                float touch=(floor.o.y-start.y)/speed.y;
                start+=speed*touch;
                age-=touch;span-=touch;speed.y*=-.41f;
            }
            scald(start,dir,speed,rd.range(.393f,1.247f),age,span,.53f*(1-.42f*ss(.0f,.34f,dir.x)),441+j,21,color);
        }
        // Drift that lasts through the close cut. Its motion is pushed off
        // the stroke by the displaced volume around the incoming forearm.
        if(dt>.051f){
            for(int j=0;j<19;j++){
                Rand rd(j*913+61);
                float a=dt-rd.range(.047f,.317f);
                float height=rd.range(-.913f,.431f);
                float depth=rd.range(-1.31f,.117f);
                V p=middle+floor(rd.sym()*.79f,height,depth);
                V rise=Y*rd.range(.316f,1.116f)+Z*rd.range(-.913f,.74f);
                V offset=floor(1.113f,.147f,-2.39f);
                V gust=offset*(d.s(476.876,477.451)*ss(.619,.0,fabsf(height)));
                scald(p+gust,Y,rise,.531f,a,.937f,.233f,751+j,9,{1.11f,.861f,1.091f});
            }
        }
    }
    void counter(){
        if(b<476.75f||b>485.3f)return;
        if(b<478.146f){
            float strength=d.w(476.737,477.083,477.293,478.113);
            if(strength>.009f){
                // Condensation follows the fist's actual curved path.
                array<V,7> points;
                points[0]=d.l.hand();
                for(int j=0;j<6;j++)points[j+1]=action.previous[j].l.hand();
                LayerScope layer(TRANSLUCENT);
                for(int i=0;i<15;i++){
                    Rand r(i*713+198);
                    V offset=r.box()*.079f;
                    float drift=r.range(.003f,.083f);
                    brush(47,STREAM,[&](float u){
                        float age=lerp(.01f,.947f,u);
                        V p=through(points,age)+offset+Y*(drift*age);
                        return Knot{p,.0037f*sqrtf(arc(u)),{.84f,.917f,1.116f},strength*.39f,-1,i*.371f};
                    });
                }
                for(int i=0;i<74;i++){
                    Rand r(i*317+6841);
                    float u=fract(t*r.range(.94f,1.19f)+r.f());
                    V p=through(points,u)+r.box()*(.067f+.186f*u);
                    drop(p,r.range(.001f,.011f)*arc(u)*strength,unit(points[0]-points[4])*6,.54f);
                }
            }
        }
        for(int j:{479,481,483}){
            float age=t-music.sec(j);
            if(age<-.047f||age>.721f)continue;
            bool final=j==483;
            V p=spot(j,final?BREAK:HIT);
            V dir=unit(j==479?floor(-1,.31f,-.13f):final?floor(-1,.149f,.171f):floor(.146f,-1,.31f));
            if(final){
                float wall=film.t-music.sec(j);
                accent(-1,.943f*band(-.024f,-.003f,.029f,.068f,wall),p);
                float shift=ss(.0,.373,age);
                float life=ss(.0,.031,age)*ss(.333,.051,age);
                V wave=p+dir*(.47f*shift);
                if(life>.002f){
                    Ax side=facing(dir);
                    for(int i=0;i<61;i++){
                        Rand rd(719*i+719);
                        float az=(i+rd.sym()*.37f)/61;
                        V cross=crossSect(side,az);
                        float r=rd.range(.617f,1.437f)*sqrtf(shift);
                        float launch=rd.range(-1.13f,.17f);
                        V at=wave+cross*r;
                        V tangent=dir*(r*launch)-cross*r;
                        brush(19,GLOW,[&](float v){
                            float h=arc(v);
                            V now=at+tangent*(v*.413f)+cross*(.047f*h*rd.f());
                            return Knot{now,.017f*r*life*h,{1.107f,1.141f,1.243f}};
                        });
                    }
                    shell(wave,dir,-1,1.593f*sqrtf(shift),.031f,.914f*life,.14f,.94f,.073f);
                    shell(wave+dir*.114f,dir,0,.79f*sqrtf(shift),.011f,life,.063f,.911f);
                }
            }
            if(age<0)continue;
            if(j==481)shatter(p,dir,1,age,.379f,919,.471f,71);
            int count=final?213:51;
            for(int i=0;i<count;i++){
                Rand rd(i*317+913*j);
                V vel=(rd.dir()+dir*rd.range(.117f,1.231f))*rd.range(1.119f,final?6.113f:3.71f);
                float a=age-rd.range(.0f,.046f);
                if(a<=0)continue;
                float w=rd.range(.0011f,.011f)*ss(.47f,.064f,a);
                V x=p+vel*a-Y*(6.27f*a*a);
                if(x.y<floor.o.y+.017f||w<.0007f)continue;
                if(i%4)drop(x,w,vel-Y*(12.54f*a),.413f);
                else diamondSpark(x,vel*.016f,.44f*w,i%8?1:-1,.53f);
            }
            scald(p,dir,dir*1.173f,final?.729f:.227f,age,final?.421f:.197f,final?.573f:.411f,711+j,final?37:21);
        }
    }
