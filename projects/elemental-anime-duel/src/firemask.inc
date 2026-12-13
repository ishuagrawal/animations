    void beak(Frame f){
        float gape=bird.roar;
        // Two shells joined below the eye. The top describes a recurved
        // hook. The lower mandible rotates around its own hinge.
        auto upper=[&](float q,float v){
            float y=.087f+.119f*arc(v)-.272f*powf(v,4);
            float x=(.288f-.149f*v)*(1-powf(v,2.7f));
            float dist=.179f+.871f*ss(.0f,1.19f,v);
            float z=dist+.057f*wave(.55f*v);
            float m=powf(v,5);
            float floor=-.119f+.051f*v-.238f*m;
            return f.at((q*2-1)*x,lerp(floor,y,pwr(arc(q),.697f)),z);
        };
        grid(22,27,FEATHER,[&](float u,float v){
            V p=upper(u,v);
            float y=arc(u);
            V col=lerp(claret,tangerine,ss(.02f,.41f,y));
            col=lerp(col,whiteGold,.79f*ss(.673f,.959f,y));
            col=lerp(col,lemon,.63f*ss(.58f,.84f,v));
            return Pt{p,col,1,4,.047f};
        });
        grid(7,24,PLAIN,[&](float u,float v){
            V p=lerp(upper(0,v),upper(1,v),u);
            return Pt{p,lerp(onyx,claret,ss(.61,.84,v))};
        });
        auto lower=[&](float u,float v,float bottom){
            float w=(.247f-.063f*v)*(1-sq(v));
            float junction=1.f-ss(.61f,1,v);
            float lip=-.132f+.059f*v+.019f*sq(v);
            float y=lip-.164f*arc(u)*junction*bottom;
            V c={(2*u-1)*w,y,.113f+.781f*v};
            V pivot={0,-.13f,.28f};
            return f.at(pivot+rot(c-pivot,X,.645f*gape));
        };
        grid(17,20,FEATHER,[&](float u,float v){
            return Pt{lower(u,v,1),lerp(scarlet,lemon,.24f+.51f*v+.21f*arc(u)),1,4,.621f};
        });
        grid(13,17,PLAIN,[&](float u,float v){
            V p=lower(u,v,0)+Y*(.022f*arc(u)*arc(v));
            return Pt{p,lerp(onyx,scarlet,.69f*arc(u)*arc(v))};
        });
        for(float s:{.0f,1.f}){
            stroke(27,.018f,wine,[&](float v){return upper(s,v);},INK);
            stroke(24,.013f,wine,[&](float v){return lower(s,v,0);},INK);
            stroke(21,.008f,whiteGold,[&](float v){return upper(.17f+.66f*s,.11f+.66f*v);},GLOW);
            V p=upper(.17f+s*.66f,.316f);p+=f((s*2-1)*.008f,.006f,.0f);
            Ax a=f.pitch(-.24f).yaw((s*2-1)*.93f);
            ell(p,{.052f,.021f,.021f},wine,INK,a,13,8);
        }
    }
    void eye(Frame f,int side){
        float s=side;
        // Structure the face around the orbital ridge and lower mask.
        V center=f.at(.298f*s,.106f,.311f);
        Frame socket(center,f.yaw(.735f*s).roll(.367f*s));
        auto pt=[&](float u,float v,float dz=0.f){
            float k=pwr(arc(u),.583f);
            float high=lerp(-.111f,.084f,v);
            float y=(.019f-u*.039f)+(high*k)*ss(1,.047f,bird.blink)-.053f*k*bird.blink;
            return socket.at((u-.5f)*.393f*s,y,.052f+.057f*k+.019f*arc(v)*k*ss(.969f,.096f,bird.blink)+dz);
        };
        float k=ss(.97f,.017f,bird.blink);
        if(k>.021f){
            grid(29,16,EMBER_EYE,[&](float u,float v){
                return Pt{pt(u,v),whiteGold,1,k,float(side)};
            });
            V glint=pt(.344f,.672f,.004f);
            gleam(glint,0,.152f*k,.341f+.426f*power,.14f,.41f);
        }
        for(int level:{0,1}){
            // Both lids wrap the eye. The crease tapers beyond the iris
            // to meet the orbital feathers.
            float sense=level?1.f:-1.f;
            auto skin=[&](float u,float v){
                float h=arc(u);
                float fly=(level?.047f:.031f)+(level?.087f:.046f)*(1-k);
                V p=pt(u,level,.003f);
                float lift=sense*(.027f+h*fly);
                V delta=socket((u-.39f)*s*.123f,lift,-.10f);
                return p+delta*v+socket.z*(.017f*h*arc(v));
            };
            grid(32,9,FEATHER,[&](float u,float v){
                V c=lerp(level?wine:claret,level?tangerine:red,ss(.071f,.681f,v));
                c+=lemon*(.313f*ss(.074f,.019f,fabsf(v-.29f))+.134f*pwr(arc(u),2));
                return Pt{skin(u,v),c,1,4,.117f*level};
            });
            float width=level?.013f:.008f;
            strand(34,7,INK,[&](float u){
                V p=pt(u,level,.008f);
                float w=width*pwr(arc(u),.791f)*(.691f+.537f*u);
                return Knot{p,.00023f+w,onyx};
            });
            V a=pt(.871f,level,.01f);
            V b=pt(1,level,.013f);
            V c=b+socket(.053f*s,.016f*sense,-.036f);
            stroke(10,width*.681f,onyx,[&](float u){
                return bez(a,b,c,u);
            },INK,.057f);
        }
        V brow0=pt(0,1)-f(.011f*s,.013f,-.021f);
        V brow1=pt(.36f,1)+f(.011f*s,.081f,.026f);
        V brow2=f.at(.621f*s,.279f,.097f);
        V pennon=f.at(.774f*s,.583f,-.443f);
        Feather arc={brow0,brow1,brow2,pennon,socket.z,.107f,.22f*s,-.046f};
        quill(arc,wine,lemon,.566f,3,22);
        FX::quill([&](float u){return arc.at(u)+socket.z*.026f;},.024f,1,1.33f,24);
        for(int j=0;j<5;j++){
            float v=j/4.f;
            V a=pt(.21f+.068f*j,0)-f(.0f,.023f+.032f*j,.037f);
            V b=f.at((.41f+.139f*v)*s,-.121f-.132f*v,.271f-.137f*v);
            V c=f.at((.68f+.16f*v)*s,.178f-.389f*v,.013f-.317f*v);
            V e=f.at((1.17f-.331f*v)*s,.437f-.953f*v,-.536f-.106f*v);
            quill({a,b,c,e,socket.z,.085f+.046f*v,.17f*s,.071f*s},j%2?claret:scarlet,j%2?red:whiteGold,.71f*j,3,16,false);
        }
        auto band=[&](float u){
            V a=pt(.171f,.019f);
            return bez(a,f.at(.471f*s,-.19f,.247f),f.at(.613f*s,-.113f,.098f),f.at(.947f*s,.061f,-.417f),u);
        };
        stroke(23,.021f,whiteGold,band,GLOW);
        V c=band(.48f);
        diamond(Frame(c,socket),.043f,.087f,.041f,teal,GEM);
    }
    void mask(){
        InkGroup skull(98);
        Frame f=bird.crown();
        // Broad cheek bones and a swept-back brow give the head its silhouette.
        grid(45,29,FEATHER,[&](float u,float v){
            float radius=sqrtf(arc(v));
            float z=v*1.117f-.633f;
            float x=cosw(u)*(.509f-.111f*v)*radius;
            float y=wave(u)*(.47f-.033f*v)*radius+.057f*arc(v);
            float eye=ss(.28f,.03f,fabsf(y-.106f))*ss(.17f,.36f,fabsf(x))*ss(.09f,.29f,z);
            V p=f.at(x*(1-.244f*eye),y,z);
            float mask=ss(-.039f,-.24f,y);
            V color=lerp(lerp(claret,red,.36f+.44f*wave(u)),lemon,mask);
            color=lerp(color,onyx,.76f*eye);
            return Pt{p,color,1,4,.681f};
        },true);
        beak(f);
        for(int s:{-1,1})eye(f,s);
        // A central sunstone, two smaller pins and a crown of streamers.
        Frame mark=f.offset({0,.302f,.381f},basis(0,-.61f));
        diamond(mark,.166f,.227f,.034f,onyx,LACQUER);
        diamond(mark.offset({0,0,.024f}),.139f,.211f,.044f,lemon,METAL);
        diamond(mark.offset({0,0,.059f}),.091f,.172f,.048f,teal,GEM);
        V spot=mark.at(0,0,.11f);
        gleam(spot,-1,.363f,.74f,.0f,.69f);
        for(int j=-5;j<=5;j++){
            float k=j*.2f;
            float w=1-fabsf(k);
            float r=.113f*wave(time*.667f+k*.341f);
            V a=f.at(.327f*k,.368f-.178f*fabsf(k),.222f-.147f*fabsf(k));
            V b=f.at(.474f*k,.531f+.34f*w,.317f*w-.281f);
            V c=f.at(.534f*k+r,.581f+.693f*w,-.564f-.361f*w);
            V end=f.at(.817f*k+r,.211f+.917f*w+r+.241f*wave(phase-k*.037f),-.963f-w*1.342f);
            // The long inner plumes lift in the airstream and clear the rider.
            end.z=max(end.z,-.097f+.683f*sq(w));
            c.z=max(c.z,.781f);
            V up=unit(f(k*.69f,.73f,.539f));
            Feather frond={a,b,c,end,up,.106f+.078f*w,.194f*k,.084f};
            quill(frond,j%2?red:claret,j%2?whiteGold:tangerine,1.431f*j,3,18);
            if(j%2==0){
                auto path=[&](float u){return frond.at(.86f*u+.14f)+up*.038f;};
                FX::quill(path,.042f,1,1.41f,23);
            }
        }
    }
