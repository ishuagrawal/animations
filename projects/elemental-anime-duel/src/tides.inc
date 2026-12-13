        }else if(cut(146.49)){
            float travel=d.s(145,146.5);
            V p=l.core()+Y*.01f;
            orbit(p,k(-12,19),k(-3,2),k(2.77f,1.87f),k(1.89f,1.38f),k(7,-13),3.7f,-.183f);
            look.lines=.69f*travel;look.radial=.017f*travel;
        }else if(cut(148.72)){
            float pop=d.s(146.81,147.67);
            float gap=ss(146.94,146.48,b);
            duo(k(15,-16),k(-9,16),k(4.27f,4.17f),2.39f+.633f*pop+.64f*gap,k(-7,13),.009f,-.137f,2.81f);
        }else if(cut(149.31)){
            close(true,k(41,35),7,k(.304f,.201f),-14,.156f,.01f,1,.468f);
        }else if(cut(151.29)){
            V p=lerp(l.core(),r.core(),.463f)+Y*.146f;
            orbit(p,k(-51,-19),k(17,1),2.73f,k(1.57f,1.799f),k(9,-12),3.44f);
        }else if(cut(153.77)){
            V p=lerp(l.core(),r.core(),.62f)+Y*k(-.119f,.318f);
            orbit(p,k(-12,-4),k(-8,6),k(4.7f,8.11f),k(2.36f,5.31f),k(-8,3),1.62f);
        }else if(cut(155.02)){
            close(false,k(-43,-18),k(9,-6),rush(.42f,.227f),-11,-.136f);
        }else if(cut(157.62)){
            orbit(lerp(l.core(),r.core(),k(.17f,.27f))+Y*k(.113f,.617f),k(-38,-14),k(-15,2),k(4.96f,5.26f),k(3.687f,4.133f),k(-16,14),2.79f);
            look.lines=.4f;
        }else if(cut(160.09)){
            V p=lerp(r.core(),l.core(),.41f)-Y*.33f;
            orbit(p,k(1,13),k(-12,-17),rush(5.829f,7.96f),rush(4.86f,6.27f),k(-12,4),1.33f);
        }else if(cut(161.3)){
            V at=lerp(r.eyes(),r.core(),.33f);
            orbit(at,k(-69,-28),k(-16,11),2.13f,k(.889f,2.06f),k(8,21),4.8f,.132f);
        }else if(cut(162.58)){
            V at=lerp(l.eyes(),l.hand(),.104f);
            orbit(at,k(28,63),k(-9,4),1.63f,k(1.058f,.719f),-11,5.2f,-.11f);
            look.lines=.62f;
        }else if(cut(165.51)){
            float spread=out(d.u(163,165.5));
            duo(k(-18,13),k(-12,11),3.33f+2.53f*spread,2.17f+2.17f*spread,k(-12,19),0,-.06f,2.1f);
        }else if(cut(167.5)){
            V at=lerp(l.core(),r.core(),.46f)+Y*.044f;
            at.y=max(.41f,at.y);
            orbit(at,k(28,2),k(38,4),k(6.9f,4.11f),k(4.61f,2.82f),rush(-19,7),1.61f);
            look.lines=.57f;
        }else if(cut(170.22)){
            V at=lerp(l.core(),r.core(),.416f);
            orbit(at,k(6,-22),k(-54,-21),k(5.13f,5.68f),k(4.67f,4.729f),rush(8,-9),1.83f);
        }else if(cut(172.71)){
            close(true,e(42,15),3,rush(.537f,.256f),k(18,2),.117f);
        }else if(cut(174.84)){
            close(false,k(-37,-19),-7,rush(.281f,.213f),-11,-.137f);
        }else if(cut(177)){
            duo(k(52,19),k(18,-14),k(4.3f,5.79f),k(3.41f,4.71f),k(-27,-8),0,.11f,2.37f);
