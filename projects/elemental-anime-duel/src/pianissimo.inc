        }else if(cut(440.881f)){
            auto f=calendar(d.b);
            V at=lerp(l.hand(),l.eyes(),e(.23f,1.014f));
            aboard(f,at,k(13,48),k(17,3),k(1.181f,.892f),k(.801f,.47f),k(-7,6),5.87f);
        }else if(cut(443.724f)){
            auto f=calendar(d.b);
            V at=lerp(r.hand()+f.y*.119f,r.eyes(),e(.457f,.599f));
            aboard(f,at,k(-37,-11),k(11,-7),k(1.917f,1.796f),k(1.218f,1.067f),k(3,-9),4.127f);
        }else if(cut(445.521f)){
            auto f=calendar(d.b);
            V focus=lerp(r.hand()+f.y*.101f,f.at(highToss(d.b)),d.s(443.806,443.962));
            V at=lerp(focus,l.hand()+f.y*.081f,d.s(444.996,445.262));
            aboard(f,at,k(-17,23),k(9,-1),k(1.127f,.867f),k(.647f,.447f),k(-7,8),5.31f);
        }else if(cut(448.244f)){
            auto f=calendar(d.b);
            V at=d.center()+f.y*.147f;
            aboard(f,at,k(11,-11),k(11,-3),k(3.176f,2.67f),k(1.919f,1.656f),k(-7,4),3.31f);
        }else if(cut(450.486f)){
            auto f=calendar(d.b);
            V at=lerp(d.center(),r.foot(),.173f*d.h(448.616,449.119,450.27));
            aboard(f,at,k(-29,21),k(-7,9),k(3.473f,4.113f),k(2.513f,2.767f),k(-11,7),3.191f);
        }else if(cut(451.867f)){
            auto f=calendar(d.b);
            V at=lerp(d.center()+Y*.081f,d.point(MEET),d.s(451.381,451.87)*.491f);
            aboard(f,at,k(21,1),k(17,6),k(3.613f,2.917f),k(2.437f,1.461f),k(9,-7),3.361f);
        }else if(cut(452.911f)){
            auto f=calendar(d.b);
            aboard(f,d.point(MEET),k(-19,11),k(13,31),k(.99f,.81f),k(.531f,.363f),k(7,-13),6.31f);
        }else if(cut(454.106f)){
            auto f=calendar(d.b);
            V at=f.at(.051f,.073f,k(.52f,-.14f));
            aboard(f,at,k(-8,5),k(27,47),k(1.59f,1.73f),k(.791f,1.119f),k(-11,3),4.761f);
        }else if(cut(455.449f)){
            close(true,k(-27,-16),k(-4,-11),k(.277f,.191f),k(-3,7),.031f,.0f,.03f,.679f);
