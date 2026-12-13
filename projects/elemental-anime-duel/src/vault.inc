        }else if(cut(114.09)){
            orbit(l.core()+Y*.032f,k(22,6),k(8,-4),1.891f,k(1.55f,1.39f),-9,4.71f,-.197f);
            look.lines=.59f;
        }else if(cut(117.36)){
            // A continuous move sees the vault change the order of the pair.
            V p=lerp(l.core(),r.core(),.514f);
            float s=ss(114.09,116.93,b);
            orbit(p,-d.turn-e(9,44),k(-13,13),k(4.26f,4.24f),k(3.74f,3.14f)+.32f*arc(s),k(-17,9),2.8f);
        }else if(cut(118.671)){
            V p=r.core()+Y*.037f;
            orbit(p,k(-169,-128),k(-9,3),2.03f,k(1.88f,1.35f),-11.7f,4.1f,-.186f);
        }else if(cut(120.81)){
            V p=d.center()*.53f+lerp(l.foot(),r.foot(),.5f)*.47f;
            orbit(p,k(-153,-193),-7,2.41f,k(1.88f,1.859f),k(-8,6),2.65f);
        }else if(cut(122.5)){
            duo(k(-221,-288),k(24,58),k(3.14f,4.26f),k(2.01f,2.48f),k(11,27),0,-.21f,1.7f);
        }else if(cut(124.51)){
            duo(k(-54,-21),k(12,3),2.44f,k(1.401f,1.218f),-9,.016f,.143f,3.21f);
        }else if(cut(126.41)){
            float q=ss(125,126.41,b);
            duo(k(19,4),k(-9,-21),k(3.661f,3.175f),k(2.302f,2.181f)+q*.744f,k(-11,12),-.032f,-.09f,3.18f);
        }else if(cut(128.89)){
            float g=ss(126.41,128.64,b);
            duo(k(14,69),k(-27,-8),k(4.411f,3.33f),k(3.93f,3.13f),k(19,-21),.082f,.015f,2.4f);
            look.lines=.49f*(1-g);
        }else if(cut(130.39)){
            V at=lerp(l.core(),l.eyes(),.41f);
            orbit(at,k(18,39),k(2,18),k(1.91f,1.94f),k(1.279f,1.046f),k(-19,-12),4.7f,-.157f);
        }else if(cut(132.36)){
            duo(k(-23,11),k(33,15),k(3.61f,3.384f),k(2.21f,2.417f),k(6,17),-.02,-.126,3.1f);
        }else if(cut(134.57)){
            V at=l.core();
            orbit(at,k(-13,24),k(27,3),k(3.213f,2.57f),k(2.75f,1.99f),k(16,-11),3.8f,-.178f);
            look.lines=.47f*ss(133.7,133.1,b);
        }else if(cut(136.6)){
            V at=lerp(l.eyes(),r.core(),.284f);
            orbit(at,k(31,8),k(-18,8),2.64f,k(1.61f,1.73f),k(11,-13),3.72f,-.112f);
        }else if(cut(138.35)){
            V at=r.eyes();
            orbit(at,k(-8,-21),k(-8,19),1.43f,k(.982f,.73f),-9,5.6f,.18f);
        }else if(cut(139.27)){
            close(false,-31,7,k(.351f,.246f),12,-.1f);
        }else if(cut(141.23)){
            duo(k(-14,11),k(9,-17),3.274f,k(1.923f,2.168f)+.31f*d.s(139.48,140.32),k(9,-3),-.011f,-.077,2.16f);
        }else if(cut(143.74)){
            float w=len(l.core()-r.core());
            duo(k(-23,6),k(7,-6),k(5.1f,6.93f),1.99f+w*.438f,k(-15,1),0,-.137f,1.51f);
        }else if(cut(145)){
            V p=lerp(l.eyes(),l.core(),.35f);
            orbit(p,k(32,16),k(4,-4),1.61f,k(1.32f,.911f),k(-11,-6),4.61f,-.21f);
