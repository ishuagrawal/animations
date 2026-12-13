        }else if(cut(251.563)){
            float w=ss(251,251.67f,b);
            duo(6-27*w,-21+9*w,3.73f+1.46f*w,2.64f+2.64f*w,-13+31*w,.018f,.061f,2.73f);
        }else if(cut(252.78)){
            V a=lerp(r.waist.o,r.core(),.39f);
            orbit(a,k(-3,-41),k(-18,4),k(4.51f,3.13f),k(3.99f,2.316f),k(-12,13),2.841f,.127f,.14f);
        }else if(cut(254.17)){
            V a=r.waist.o;a.y=4.382f;
            orbit(a,k(-43,14),k(-5,-18),k(2.64f,1.74f),k(2.199f,1.464f),k(11,4),3.373f,.133f);
            look.lines=.426f;
        }else if(cut(255.434)){
            V a=lerp(r.core(),r.eyes(),.667f);
            orbit(a,k(-41,-62),k(-11,-9),k(1.61f,1.088f),k(.985f,.571f),k(-8,-29),4.826f,.18f);
            look.lines=.29f;
        }else if(cut(256.71)){
            V a=lerp(l.eyes(),r.eyes(),.479f);
            orbit(a,k(-28,9),k(24,12),k(5.63f,3.31f),k(5.54f,2.97f),k(-29,7),2.463f);
        }else if(cut(258.61)){
            float u=d.s(257.13,258);
            duo(k(-19,9),k(8,-13),k(2.51f,1.87f),1.496f+.248f*u,k(6,-11),-.031f,.123f,3.116f);
        }else if(cut(259.45)){
            duo(k(-24,16),k(-14,-7),k(3.036f,2.72f),k(2.083f,1.875f),k(-8,13),.021f,.094f,2.917f);
        }else if(cut(260.84)){
            V a=lerp(l.core(),r.core(),k(.717f,.651f));
            orbit(a,k(-54,-42),k(-16,5),k(5.66f,7.34f),k(4.73f,6.44f),k(-12,19),2.03f,-.04f);
            look.lines=.38f;
        }else if(cut(261.611)){
            V a=lerp(r.core(),dial().o,.24f);
            orbit(a,-58+28*x,-12+16*x,2.97f,2.46f+1.514f*q,-9+22*q,3.073f);
        }else if(cut(262.912)){
            V a=lerp(dial().o,r.core(),.569f);
            orbit(a,k(69,103),k(3,-18),k(7.3f,8.77f),k(5.11f,7.69f),k(12,-28),1.98f);
        }else if(cut(264.32)){
            close(true,k(29,9),k(12,5),k(.566f,.213f),k(11,-6),.156f,-.112f,1,.69f);
