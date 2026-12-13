        }else if(cut(202.28)){
            float swell=ss(200.93,201.61,b);
            duo(k(11,-9),k(7,-17),k(3.22f,2.16f),k(2.16f,1.01f)+.34f*swell,k(11,-16),0,-.015f,3.66f);
        }else if(cut(204.26)){
            V at=lerp(l.core(),r.core(),.432f)+Y*.093f;
            orbit(at,k(52,27),k(19,-3),2.39f,k(1.091f,.962f),k(12,-14),4.4f);
        }else if(cut(205.61)){
            duo(k(-41,-19),k(-17,-8),2.41f,k(1.07f,1.89f),k(-14,7),.03f,.067f,3.936f);
        }else if(cut(206.36)){
            V at=lerp(l.core(),l.foot(),.416f);
            orbit(at,k(48,31),k(-7,6),k(2.43f,1.869f),k(1.86f,1.417f),k(12,-9),3.8f,-.163f);
        }else if(cut(207.09)){
            V at=lerp(r.hand(),r.eyes(),.284f);
            orbit(at,k(-28,-44),k(21,15),1.629f,k(.983f,.791f),-11,2.56f,-.067f);
        }else if(cut(207.96)){
            close(false,k(-16,-27),k(17,12),k(.261f,.179f),-17,-.116f,-.077f);
        }else if(cut(209.87)){
            float yaw=lerp(71.f,-41.f,ease(x));
            V at=lerp(l.core(),r.core(),.57f);
            orbit(at,yaw,k(19,67),k(3.41f,4.79f),k(2.67f,3.461f),k(-11,46),2.44f);
            look.lines=.613f*d.s(208,209.66);look.radial=.014f*d.s(208,209.66);
        }else if(cut(211.47)){
            V at=lerp(l.core(),r.core(),k(.47f,.36f));
            orbit(at,k(-24,16),k(6,26),k(3.58f,5.37f),k(2.61f,3.8f),k(9,-21),2.31f);
            look.lines=.46f;
        }else if(cut(213.81)){
            V at=lerp(l.core(),l.hand(),.19f);
            orbit(at,k(61,49),k(-6,1),k(3.62f,2.21f),rush(2.62f,1.761f),k(-11,11),3.1f,-.12f);
            look.lines=ss(213.5,212,b)*.618f;
        }else if(cut(215.61)){
            float h=arc(x);
            V at=lerp(l.core(),r.core(),.52f)-Y*.061f;
            orbit(at,k(-33,-17),k(-8,2),3.789f,k(2.456f,2.931f)+.43f*h,k(6,-8),2.9f,-.029f);
        }else if(cut(216.74)){
            V at=lerp(r.core(),r.eyes(),.21f);
            orbit(at,k(-23,-19),k(-8,8),2.31f,k(1.98f,1.29f),k(28,2),3.91f,.162f,-.038f);
        }else if(cut(218.24)){
            duo(k(27,11),k(-16,7),k(2.57f,2.36f),k(1.654f,1.447f),k(9,-8),.024f,.046f,4.17f);
        }else if(cut(219.79)){
            duo(k(-6,-41),k(4,19),k(1.89f,2.17f),k(.993f,1.13f),k(7,-11),.083f,.136f,4.37f);
        }else if(cut(222.5)){
            float lift=d.u(220.87,222.5);
            float jump=out(lift);
            V at=lerp(l.core(),r.core(),.5f);
            orbit(at,k(7,-31),k(-23,29),2.4f+3.61f*jump,1.837f+2.572f*jump,k(19,-22),2.9f);
