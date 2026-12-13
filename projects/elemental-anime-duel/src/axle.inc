        }else if(cut(366.197f)){
            auto f=spindle(d.b);
            V at=lerp(d.center(),r.foot(),.17f);
            aboard(f,at,k(21,9),k(59,27),k(2.516f,3.17f),k(2.616f,2.647f),k(-12,16),1.94f);
        }else if(cut(367.368f)){
            auto f=spindle(d.b);
            V at=lerp(d.center(),f.at(0,.21f,0),.44f);
            aboard(f,at,k(21,-14),k(-14,9),k(2.58f,2.72f),k(2.016f,1.683f),k(14,-12),3.92f);
            look.lines=.431f;
        }else if(cut(368.793f)){
            auto f=spindle(d.b);auto p=sunbird(d.b);
            V at=lerp(d.center(),p.root.o,k(.292f,.221f));
            aboard(f,at,k(-24,37),k(12,47),rush(8.41f,11.34f),rush(6.61f,9.43f),k(-11,21),1.34f,0,.01f);
        }else if(cut(369.346f)){
            auto f=spindle(d.b);
            V at=lerp(d.center(),d.point(MEET),k(.48f,.87f));
            aboard(f,at,k(14,-6),k(17,-7),k(1.341f,1.09f),k(.913f,.591f),k(4,22),3.41f);
        }else if(cut(370.84f)){
            auto f=spindle(d.b);V at=lerp(d.center(),d.point(MEET),.631f);
            Ax axis=f.roll(-.823f*TAU*d.s(369.3,371.291));
            aboard(axis,at,k(14,-29),k(21,-21),k(4.03f,3.59f),k(3.58f,3.071f),k(-15,16),2.63f);
        }else if(cut(371.754f)){
            auto f=spindle(d.b);
            V at=lerp(d.center(),(l.hand(0)+r.hand(0))*.5f,.37f);
            aboard(f,at,k(9,-13),k(19,-24),k(2.61f,5.837f),k(1.42f,4.11f),k(9,-16),2.973f);
            look.lines=.569f;
        }else if(cut(373.51f)){
            auto p=sunbird(d.b);
            V at=lerp(d.center(),p.root.o,k(.069f,.339f));
            orbit(at,k(-1,28),k(39,9),k(14.36f,20.91f),k(9.67f,16.173f),k(-12,14),1.23f);
        }else if(cut(374.533f)){
            V at=lerp(r.core(),r.eyes(),k(.373f,.486f));
            aboard(spindle(d.b),at,k(-39,-24),k(12,-12),k(3.47f,2.19f),k(2.433f,1.913f),k(-11,19),3.97f);
            look.lines=.662f;
        }else if(cut(375.783f)){
            auto f=spindle(d.b);
            V at=d.center()+f.y*.019f;
            float arc=d.w(374.6,374.98,375.06,375.79);
            aboard(f,at,k(-19,26),k(-21,16),6.1f-2.37f*arc,3.87f-1.612f*arc,k(-17,19),2.97f);
            look.lines=.441f;
