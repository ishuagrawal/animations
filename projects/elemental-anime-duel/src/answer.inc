        }else if(cut(66.68)){
            V at=lerp(r.core(),r.hand(),.46f);
            orbit(at,k(-8,-53),k(8,-9),2.63f,rush(2.33f,1.41f),k(8,-17),4.3f,.198f);
        }else if(cut(67.91)){
            const auto& f=flights[0];float v=f.frac(d.b);
            V p=f.at(v),target=lerp(p,l.core(),.21f);
            V eye=p-f.tangent(v)*1.31f+Z*k(.92f,.86f)+Y*k(.296f,.36f);
            lens(target,eye,k(1.292f,1.55f),k(14,-16),2.8f,.042f);
            look.lines=.66f;
        }else if(cut(70.71)){
            V at=lerp(l.core(),l.eyes(),.26f);
            orbit(at,k(51,9),k(11,-4),k(2.49f,1.99f),k(1.77f,1.326f),k(9,-8),3.94f,-.198f);
        }else if(cut(72.48)){
            orbit(l.core()-Y*.117f,k(-8,17),k(-9,-6),k(3.18f,2.72f),k(2.63f,2.44f),-7,2.91f,-.241f);
        }else if(cut(74.28)){
            V at=lerp(l.hand(),l.eyes(),.62f);
            orbit(at,k(164,88),k(-11,7),k(1.91f,1.52f),k(1.33f,.831f),k(-11,8),3.2f,.076f);
        }else if(cut(75.78)){
            V o=lerp(l.core(),r.core(),.27f);
            orbit(o,k(-71,-53),k(3,13),k(3.43f,4.87f),k(1.73f,2.48f),k(-9,6),1.6f);
            look.lines=.43f;
        }else if(cut(76.61)){
            orbit(lerp(r.hand(),r.eyes(),.417f)+Y*.036f,k(-12,-21),k(8,17),1.914f,1.202f,k(-12,2),3.28f,.073f);
        }else if(cut(79.53)){
            V at=lerp(r.waist.o,r.core(),.48f)-X*.29f;
            orbit(at,k(-14,12),k(-8,9),k(4.62f,3.32f),k(3.07f,2.631f),k(13,-11),2.4f,.13f);
        }else if(cut(81.69)){
            V at=l.core()+Y*.062f;
            orbit(at,k(47,18),k(-11,14),k(1.72f,1.98f),k(1.448f,1.9f),k(11,21),4.2f,-.203f);
            look.lines=.65f;
        }else if(cut(83.46)){
            float w=len(r.core()-l.core());
            duo(k(47,4),k(28,-17),k(5.21f,3.88f),w*.42f+1.62f,k(19,-12),.02,-.023,2);
        }else if(cut(85.57)){
            duo(k(-12,-51),k(-16,-9),k(3.62f,2.81f),k(2.53f,1.866f),k(-13,15),.026f,-.14f,3.91f);
        }else if(cut(87.24)){
            float m=d.s(86,87.21);
            duo(k(32,-8),k(21,8),3.863f,k(1.831f,2.38f)+.29f*m,6,-.012,.056f);
        }else if(cut(89.61)){
            duo(k(19,33),k(-13,3),6.013f,k(3.32f,4.06f),k(-9,0),0,-.113f,2.2f);
        }else if(cut(91.3)){
            V at=lerp(l.core(),l.eyes(),.551f);
            orbit(at,k(96,121),k(19,-12),1.76f,k(.996f,.81f),k(-14,-23),3.613f,-.062f);
        }else if(cut(92.63)){
            V pos=lerp(r.core(),d.center(),rush(.137f,.89f));
            orbit(pos,k(36,17),k(-5,-6),k(2.35f,4.05f),k(1.968f,3.33f),k(14,4),2.2f);
        }else if(cut(94.56)){
            duo(k(-47,-2),k(44,2),k(5.33f,6.18f),k(4.41f,4.872f),k(-13,0),0,.169f,1.53f);
        }else if(cut(97)){
            float q=ss(94.56,96.5,b);
            duo(k(10,-9),k(-4,-6),k(7.3f,9.87f),k(5.11f,6.544f),k(-5,8),0,.62f*q,1.19f);
        }else if(cut(99.67)){
            orbit(lerp(l.core(),l.eyes(),.227f),k(32,13),k(4,-9),2.34f,k(1.82f,1.29f),k(5,-8),4.1f,-.18f);
        }else if(cut(100.86)){
            duo(k(49,26),14,6.5f,k(3.81f,4.36f),-9,0,.024f,2);look.lines=.44f;
        }else if(cut(102.36)){
            orbit(lerp(r.core(),r.eyes(),.42f),k(-12,-49),k(-11,9),2.03f,k(1.771f,1.13f),k(7,3),3.7f,.18f);
        }else if(cut(104.07)){
            close(true,e(41,29),4,k(.411f,.27f),6,.18f,0,0,.59f);
        }else if(cut(106.5)){
            close(false,k(-29,-37),e(7,0),rush(.36f,.27f),-9,-.19f,0,0,.68f);
        }else if(cut(108.33)){
            orbit(l.core()-Y*.22f,k(3,29),k(-14,-10),k(2.55f,3.18f),k(1.946f,2.453f),k(13,6),3.5f,-.24f);
        }else if(cut(110.27)){
            orbit(r.core(),k(-44,-18),k(9,-9),2.52f,k(2.01f,1.864f),k(-8,9),3.53f,.25f);
        }else if(cut(112.5)){
            duo(k(-19,3),k(25,7),4.93f,k(3.93f,3.49f),k(-15,-3),0,-.14f,1.69f);
