        }else if(cut(314.397f)){
            V boot=lerp(r.legs[1].tip.o,r.legs[0].tip.o,.5f);
            V a=lerp(boot,r.core(),e(.167f,.681f));
            a.y=max(a.y,.389f);
            orbit(a,k(84,132),k(4,-6),k(1.72f,2.364f),k(1.287f,1.83f),k(-9,8),3.981f,.189f,.027f);
        }else if(cut(315.703f)){
            V a=lerp(l.eyes(),l.core(),k(.474f,.831f));
            orbit(a,k(37,15),k(-8,16),k(1.839f,2.34f),k(1.261f,1.964f),k(-12,4),3.97f,-.208f);
        }else if(cut(317.27f)){
            const auto& f=flightFrom(315);
            V p=f.at(sat(f.frac(d.b)));
            V at=lerp(p,r.core(),e(.204f,.431f));
            V behind=lerp(p,r.core(),.121f)-f.tangent(sat(f.frac(d.b)))*3.44f;
            V lift=basis(d.turn*DEG)(-.24f,k(3.61f,.694f),k(2.03f,3.486f));
            lens(at,behind+lift,k(3.66f,2.41f),k(-18,8),2.901f);
            look.lines=.27f;
        }else if(cut(318.587f)){
            float turn=ss(317.649,318.423,b);
            orbit(lerp(r.core(),r.eyes(),.419f),k(-77,-96)-73*turn,k(9,15),k(2.01f,1.62f),k(1.614f,.998f),k(16,-9),3.87f,k(.169f,-.088f),.054f);
        }else if(cut(320.317f)){
            orbit(lerp(r.core(),l.core(),k(.074f,.368f)),k(-77,-22),k(3,33),k(3.46f,6.42f),k(2.36f,5.73f),k(8,-23),1.969f,.11f);
        }else if(cut(321.736f)){
            orbit(lerp(l.waist.o,l.eyes(),.487f),k(29,64),k(-12,6),k(3.07f,2.29f),k(2.536f,1.751f),k(-3,17),3.498f,-.169f);
        }else if(cut(323.131f)){
            duo(k(-19,3),k(64,21),k(9.347f,6.46f),k(8.43f,4.587f),k(16,2),0,-.247f,1.84f);
        }else if(cut(323.991f)){
            orbit(lerp(l.eyes(),l.core(),.327f),k(61,79),k(1,-7),1.248f,k(.911f,.514f),k(-16,-9),4.416f,-.234f);
            look.lines=.45;
        }else if(cut(324.551f)){
            orbit(lerp(r.eyes(),r.core(),.311f),k(-46,-63),k(9,-5),1.14f,k(.83f,.487f),k(14,6),4.16f,.191f);
            look.lines=.52;
        }else if(cut(325.69f)){
            duo(k(8,-7),k(-13,-7),k(3.157f,3.77f),k(1.61f,2.941f),k(-6,3),.0f,.019f,3.681f);
