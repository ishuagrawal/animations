        }else if(cut(326.691f)){
            orbit(lerp(l.eyes(),d.point(MEET),.58f),k(21,4),k(15,-4),k(1.632f,1.374f),k(.941f,.841f),k(-13,-4),3.491f);
        }else if(cut(328.813f)){
            V p=lerp(d.point(MEET),l.waist.o,.016f);
            orbit(p,k(-49,-11),k(27,3),k(4.487f,3.631f),k(3.447f,3.294f)+.856f*ss(327.28,328.43,b),k(17,-9),2.79f);
        }else if(cut(330.276f)){
            V p=lerp(d.point(MEET),d.center(),.457f);
            orbit(p,k(28,49),k(-8,11),k(3.811f,4.933f),k(3.144f,4.091f),k(-17,-39),2.663f);
        }else if(cut(331.192f)){
            V p=lerp(lerp(r.hand(0),r.eyes(),k(.493f,.743f)),d.point(MEET),k(.308f,.103f));
            p.y=max(p.y,.487f);
            orbit(p,k(-52,-6),k(27,11),k(2.38f,3.136f),k(2.131f,2.451f),k(11,-9),2.517f);
        }else if(cut(332.833f)){
            orbit(d.center()-Y*.13f,k(-31,13),k(17,-6),k(4.23f,3.616f),k(3.791f,2.464f),k(16,-8),3.116f);
        }else if(cut(334.249f)){
            duo(k(27,-34),k(-9,6),k(2.94f,2.24f),k(1.59f,1.823f),k(17,-12),.034f,.176f,3.416f);
        }else if(cut(335.067f)){
            float y=lerp(.86f,.513f,ss(334.24,334.648,b))+plunge(b);
            orbit({0,y,.017f},k(-7,14),k(16,17),k(2.87f,4.651f),k(1.78f,3.557f),k(12,-11),3.34f);
