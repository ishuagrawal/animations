        }else if(cut(178.46)){
            V at=lerp(r.eyes(),r.core(),.26f);
            V eye=at+polar(DEG*k(-39,-16),DEG*k(2,-16))*k(1.87f,1.34f);
            lens(at,eye,rush(1.19f,.662f),k(9,-14),4,.17f);
        }else if(cut(180.44)){
            V p=lerp(r.core(),l.core(),.44f);
            float w=len(r.core()-l.core());
            orbit(p,k(6,-23),k(-11,3),k(4.66f,4.26f),1.64f+.397f*w,k(12,-13),3.4f,-.03f,-.06f);
        }else if(cut(182.67)){
            V aim=lerp(l.core(),r.core(),.24f);
            V back=lerp(V{1.17f,.93f,.17f},V{1.08f,.84f,.49f},x);
            lens(aim,l.core()+back*k(2.26f,2.09f),k(2.87f,2.889f),k(-21,10),2.61f,.083f);
        }else if(cut(185)){
            V at=lerp(l.core(),r.core(),.49f);
            orbit(at,k(19,63),k(-9,13),k(6.06f,6.31f),k(4.03f,4.33f),k(11,7),2.2f);
        }else if(cut(186.61)){
            V aim=lerp(l.eyes(),l.core(),.27f);
            lens(aim,aim+polar(DEG*k(190,166),DEG*k(8,3))*k(1.17f,1.78f),k(.663f,1.018f),k(11,-12),4.4f,-.096f);
            look.lines=.61f;
        }else if(cut(189.83)){
            V pos=flarePath(d.b);
            V fore=l.core();
            V eye=pos+V{k(1.49f,-1.47f),k(2.33f,1.83f),1.36f};
            V target=lerp(fore,r.core(),.153f);
            lens(target,eye,k(3.37f,2.89f),k(-8,10),1.06f,.04f,.11f);
            look.lines=.61f;look.radial=.012f;
        }else if(cut(191.63)){
            V target=lerp(r.eyes(),r.hand(),.27f);
            orbit(target,k(-32,4),k(-16,27),k(2.83f,1.71f),k(2.26f,1.14f),rush(-31,7),3.26f);
        }else if(cut(192.57)){
            const auto& fl=flightFrom(191);
            float fraction=sat(fl.frac(d.b));
            V front=fl.tangent(fraction);
            V mid=fl.at(fraction)-front*.348f;
            orbit(mid,k(1,42),k(-16,7),k(1.53f,2.74f),k(.89f,2.32f),k(13,-17),4.58f,-.128f);
        }else if(cut(194.52)){
            V at=lerp(l.eyes(),l.hand(),.29f);
            orbit(at,k(42,76),k(12,-2),k(2.67f,2.48f),k(1.88f,1.44f),k(6,-13),3.2f,-.114f);
        }else if(cut(196.35)){
            V at=lerp(l.core(),l.hand(0),.49f);
            orbit(at,k(124,156),k(14,-4),k(2.17f,3.53f),k(1.61f,2.13f),k(-13,11),4.1f,.17f);
        }else if(cut(198.41)){
            V at=lerp(l.core(),l.foot(),k(.31f,.042f));
            orbit(at,k(4,32),k(-16,2),k(2.47f,4.01f),k(1.97f,2.9f),k(-9,33),2.7f,-.21f);
        }else if(cut(200.57)){
            duo(k(-21,9),k(14,-24),k(6.36f,3.61f),k(6.89f,2.81f),k(14,-11),.02f,.17f,1.93f);
            look.lines=.487f;
