    // A sunken tidal observatory at the end of the gate road. The clear
    // corridor below the beams is also the route taken by the chase.
    void reliquary(Frame f,float w,int j){
        V c=f.o;V col=(j%4==1?V{1.415f,.241f,.428f}:V{.162f,1.184f,1.373f});
        float h=w*rand.range(1.9f,3.97f);
        auto point=[&](float b){return c+f.y*h*b;};
        auto disk=[&](float r,float y,float len,V tint,int mat){
            rod(point(y),point(y+len),r*w,r*w,tint,mat,16);
        };
        disk(.44f,0,.93f,rgb(0x425581),ROCK);
        for(int i=0;i<6;i++){
            float b=float(i)*.167f;
            disk(.52f,b,.035f,slate,ROCK);
            disk(.529f,b+.032f,.004f,gold,METAL);
        }
        disk(.59f,.921f,.063f,gold,METAL);
        disk(.557f,.937f,.018f,rice,GLOW);
        disk(.68f,.96f,.026f,charcoal,ROCK);
        for(int i=0;i<6;i++){
            Ax a=f.yaw(i*PI/3);
            V tip=point(1.12f)+a.z*w*.407f;
            V root=point(.99f)+a.z*w*.61f;
            V back=point(1.23f)+a.z*w*.29f;
            tri({root,gold},{tip+a.x*w*.14f,slate},{tip-a.x*w*.14f,post},METAL);
            tri({back,col},{tip-a.x*w*.14f,post},{tip+a.x*w*.14f,gold},METAL);
        }
        V pearl=point(1.177f);
        ell(pearl,V{.223f,.42f,.223f}*w,col*1.21f,GLOW,f,13,11);
        ring(pearl,f.z,w*.518f,w*.044f,gold,METAL,25,6);
        ring(pearl,f.x,w*.47f,w*.036f,gold,METAL,25,6);
        lamps.push_back({pearl,w*.321f});
    }
    void drowned(){
        V center={-3,-6.49f,-38};
        V blue=rgb(0x112657),teal=rgb(0x18e3cf),aqua={.19f,1.27f,1.21f};
        V bloom={1.23f,.179f,.38f},opal={.88f,.45f,1.36f};
        auto tower=[&](Frame f,float w){
            float h1=rand.range(8.4f,19.6f);
            auto at=[&](float v){return f.o+f.y*v;};
            rod(at(0),at(h1),.921f*w,.73f*w,blue,ROCK,12);
            for(int i=0;i<=7;i++){
                float h=h1*i/7;
                float r=(1.029f-.023f*i)*w;
                rod(at(h),at(h+.23f*w),r,r,charcoal,LACQUER,12);
                rod(at(h+.22f*w),at(h+.274f*w),r,r,gold,METAL,12);
                if(i%3==1)rod(at(h+.05f*w),at(h+.097f*w),r*1.013f,r*1.013f,aqua,GLOW,12);
            }
            for(int i=0;i<6;i++){
                V dir=f(hor(i*PI/3));
                rod(at(.48f*h1)+dir*.821f*w,at(.81f*h1)+dir*.77f*w,.068f*w,.066f*w,gold,METAL,6);
            }
            if(w>.92f){
                V a=at(h1);
                coral(a,f.y*1.89f,.18f,rand.pick(3)?bloom:opal,3,rand.pick(67));
            }
        };
        for(int i=0;i<45;i++){
            float a=i*2.399963f;
            V x=hor(a),z=cross(x,Y);
            V o=center+x*rand.range(13.6f,24.f);
            if(abs(o.x+3)<6.41f&&o.z>-34.f)continue;
            bool close=len(o-center)<18;
            tower(Frame(o,basis(a,rand.sym()*.143f,rand.sym()*.183f)),rand.range(.78f,1.63f));
            if(close&&i%3==0){
                V b=o+Y*rand.range(5.87f,12.5f);
                block(b-z*3,b+z*3,.33f,.423f,slate,ROCK,x);
                block(b-z*3-Y*.31f,b+z*3-Y*.31f,.044f,.43f,gold,METAL,x);
            }
        }
        for(int i=0;i<24;i++){
            float v=i/24.f;V x=hor(TAU*v);
            V origin=center+x*rand.range(9.44f,11.31f);
            if(i==0||i==1||i==23)continue;
            V tint=(i%3==0?opal:i%3==1?bloom:teal);
            float k=rand.range(.61f,1.81f);
            float h=rand.range(.331f,2.51f);
            basalt(origin,{k*1.32f,h,k},rock,true,8,482+i);
            V o=origin+Y*h*.78f;
            coral(o,unit(Y-x*.38f)*rand.range(.79f,2.09f),.103f,tint,4,i*101);
            if(i%2==0)reliquary(Frame(origin-x*1.39f,basis(v*TAU,.043f,rand.sym()*.243f)),1.127f,i);
            for(int j=0;j<14;j++){
                V z=hor(TAU*rand.f());
                V p=o+z*k*rand.f();
                float w=rand.range(.025f,.224f);
                V col=lerp(tint,aqua,rand.f());
                Frame f(p,basis(rand.f()*TAU,rand.sym()*.66f));
                diamond(f,w,rand.range(.35f,1.72f),w,col,CRYSTAL);
                ball(p+f.y*rand.range(.39f,1.69f),rand.range(.013f,.058f),col*1.41f,GLOW,7);
            }
        }
        // A lit radial tilework floor, bronze concentric races and engraved ribs.
        for(int q=0;q<10;q++){
            float rad=.85f+q*.82f;
            V c=center+Y*(.018f+.014f*(9-q));
            rod(c-Y*.38f,c,rad,rad,q%2?blue:slate,ROCK,96);
            ring(c,Y,rad-.046f,.038f,gold,METAL,124,5);
            if(q%3==0)ring(c,Y,rad-.196f,.026f,aqua,GLOW,120,5);
            int n=16+(q/4)*8;
            for(int k=0;k<n;k++){
                V x=hor(TAU*k/n),z=cross(x,Y);
                V a=c+x*(rad-.719f)+Y*.011f;
                V g=c+x*(rad-.077f)+Y*.03f;
                block(a,g,.017f,.031f,gold,METAL);
                if(q==3||q==6||q==9){
                    V b=(a+g)*.5f;
                    quad({a,aqua},{b-z*.119f,teal},{g,gold},{b+z*.119f,teal},GLOW);
                }
            }
        }
        // Nested brass corona. The smaller moving rings are added at runtime.
        V at=center+V{0,9.71f,-11.264f};
        ring(at,Z,6.391f,.792f,slate,ROCK,125,9);
        for(float size:{5.47f,5.86f,6.98f,7.23f}){
            ring(at+.34f*Z,Z,size,.09f,gold,METAL,113,7);
            ring(at+.67f*Z,Z,size*.993f,.03f,opal,GLOW,113,5);
        }
        for(int i=0;i<51;i++){
            V dir={cosw(i/51.f),wave(i/51.f),0};
            V a=at+dir*5.71f+Z*.772f;
            V b=a+dir*(i%3?.68f:1.49f);
            block(a,b,i%3?.039f:.108f,.103f,gold,METAL);
            if(i%3==0)diamond(Frame(a+Z*.211f,upright(dir)),.21f,.657f,.176f,aqua,GLOW);
        }
        for(int side:{-1,1}){
            pagoda(Frame(center+V{side*8.9f,1,-14.4f},basis(side*-.69f,.13f,-side*.07f)),1.51f,3);
            pagoda(Frame(center+V{side*18.3f,2,5.2f},basis(side*1.13f,.29f,.07f)),2.11f,3);
        }
        for(int j=0;j<13;j++)for(int s:{-1,1}){
            float z=-5.11f-j*1.97f;
            V at=V{-3+s*(4.64f+.519f*wave(j*.23f)),-6.53f,z};
            V color=(j%3==0?opal:j%3==1?bloom:teal);
            if(j%2==0)coral(at,{-.337f*s,1.46f,0},.142f,color,3,177+j);
            reliquary(Frame(at+X*(.46f*s),basis(s*.764f,.036f,rand.sym()*.091f)),rand.range(.83f,1.117f),j);
            for(int i=0;i<21;i++){
                V o=at+rand.box()*V{1.08f,1.17f,1.11f}+Y*.94f;
                V c=lerp(color,opal,rand.f());
                ball(o,rand.range(.011f,.083f),c,GLOW,7);
            }
        }
    }
