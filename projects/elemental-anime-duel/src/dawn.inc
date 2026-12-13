        }else if(cut(344.539f)){
            V at=lerp(l.core(),l.eyes(),k(.08f,.51f));
            orbit(at,k(-2,53),k(-13,13),k(3.211f,1.419f),rush(2.39f,.81f),k(16,-9),4.37f,-.17f,.02f);
        }else if(cut(345.713f)){
            look.bloom=.142f; look.exposure*=.86f;look.skyPower*=.597f;
            close(false,k(-37,-6),k(11,3),k(.263f,.167f),k(-3,-14),-.153f,.066f,0,.49f);
        }else if(cut(346.487f)){
            orbit(l.core(),k(19,-9),k(-12,16),rush(1.631f,3.966f),rush(1.389f,3.784f),k(-17,19),2.711f,0,.0f);
        }else if(cut(347.643f)){
            auto p=sunbird(d.b);
            Frame f=p.place(p.crown());
            V at=f.at(.363f,.094f,.429f);
            aboard(f,at,k(61,38),k(-9,2),k(.93f,1.32f),k(.311f,.833f),k(17,6),4.81f,.077f);
        }else if(cut(349.639f)){
            auto p=sunbird(d.b);
            V target=lerp(p.root.o,p.beak(),k(.76f,.19f))+Y*1.481f;
            orbit(target,rush(57,18),k(42,9),rush(9.676f,18.479f),rush(6.47f,12.31f),k(-14,7),1.447f,.011f);
        }else if(cut(351.517f)){
            auto p=sunbird(d.b);
            V at=lerp(l.core(),p.root.at(-.18f,.58f,.624f),k(.17f,.43f));
            aboard(p.root,at,k(102,66),k(16,7),k(6.437f,4.76f),k(4.483f,2.46f),k(12,-3),2.871f,.113f);
        }else if(cut(353.42f)){
            V at=lerp(l.eyes(),l.core(),k(.346f,.141f));
            auto p=sunbird(d.b);
            aboard(p.root,at,k(-29,9),k(4,-4),k(1.71f,1.137f),k(.986f,.573f),k(-14,7),4.27f,-.167f);
        }else if(cut(354.793f)){
            close(true,k(24,13),k(4,-2),rush(.58f,.259f),k(17,8),.183f,.069f,0,.712f);
        }else if(cut(356.22f)){
            auto p=sunbird(d.b);
            V to=lerp(p.beak(),r.core(),.716f);
            aboard(p.root,to,k(103,57),k(16,-8),k(9.41f,6.118f),k(6.391f,4.379f),k(-16,11),1.93f,.13f);
            look.lines=.626f;
        }else if(cut(357.146f)){
            auto p=sunbird(d.b);
            V at=lerp(p.beak(),r.core(),k(.608f,.81f));
            aboard(p.root,at,k(76,39),k(2,-13),k(3.37f,3.84f),k(2.348f,3.411f),k(13,-14),3.672f,.093f);
        }else if(cut(359.25f)){
            auto p=sunbird(d.b);
            V target=lerp(p.root.o,r.core(),k(.578f,.735f));
            aboard(p.root,target,k(-21,13),k(23,8),k(12.418f,8.939f),k(8.776f,5.841f),k(13,-8),1.279f);
        }else if(cut(360.669f)){
            auto p=sunbird(d.b);
            V at=lerp((r.foot(0)+r.foot(1))*.5f,r.waist.o,.32f);
            aboard(p.root,at,k(12,-14),k(16,13),k(2.91f,1.641f),k(1.561f,1.238f),k(-21,11),4.861f,.046f,.152f);
        }else if(cut(362.91f)){
            auto p=sunbird(d.b);
            V at=lerp(l.core(),r.core(),k(.546f,.76f));
            aboard(p.root,at,k(-17,44),k(16,22),k(6.27f,6.07f),k(5.36f,4.439f),k(-8,1),2.19f,0,.081f);
        }else if(cut(364.713f)){
            auto p=sunbird(d.b);
            V at=lerp(r.eyes(),r.core(),k(.673f,.168f));
            aboard(p.root,at,k(-39,-57),k(22,2),k(2.137f,1.37f),k(1.49f,.571f),k(21,-11),4.32f,.17f);
            look.lines=.377f;
        }else if(cut(365.17)){
            close(false,-31,1,k(.33f,.189f),-11,-.093f);
