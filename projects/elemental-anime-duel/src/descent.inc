        }else if(cut(420.374f)){
            auto f=descentSpace(d.b);
            V at=lerp(l.hand(),l.eyes(),k(.13f,.41f));
            aboard(f,at,k(-17,-61),k(29,-3),k(1.79f,2.713f),k(1.071f,1.781f),k(9,-19),3.91f,.131f);
        }else if(cut(421.647f)){
            auto f=descentSpace(d.b);
            V at=lerp(l.core(),r.core(),k(.43f,.57f));
            aboard(f,at,k(14,51),k(-9,16),k(4.17f,5.79f),k(2.631f,4.497f),k(33,-14),2.17f);
            look.lines=.27f;
        }else if(cut(422.692f)){
            V at=lerp(r.eyes(),r.core(),.337f);
            auto f=descentSpace(d.b);
            aboard(f,at,k(-57,-95),k(31,3),k(2.39f,1.327f),k(1.871f,1.097f),k(9,-4),3.373f,.107f);
        }else if(cut(423.679f)){
            auto f=descentSpace(d.b);
            V at=lerp(d.center(),d.point(MEET),.151f);
            aboard(f,at,k(-16,17),k(13,-3),k(4.173f,2.749f),k(2.878f,2.091f),k(-9,-31),2.13f);
        }else if(cut(424.871f)){
            V at=lerp(d.center(),calendar(d.b).o,k(.09f,.38f));
            orbit(at,k(16,71),k(49,64),k(9.93f,18.826f),k(7.869f,15.169f),k(41,-7),1.34f);
            look.lines=.37f;
        }else if(cut(426.379f)){
            V at=lerp(d.center(),calendar(d.b).o,k(.27f,.39f));
            orbit(at,k(82,135),k(17,23),k(14.13f,9.79f),k(14.71f,8.89f),k(-17,7),1.167f);
            look.lines=.26f;
        }else if(cut(427.516f)){
            auto c=calendar(d.b);
            V at=lerp(d.center(),c.o,k(.13f,.25f));
            aboard(c,at,k(181,199),k(17,5),k(5.761f,4.312f),k(4.419f,2.811f),k(13,6),2.16f);
