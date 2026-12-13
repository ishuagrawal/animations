        }else if(cut(456.581f)){
            close(false,k(34,11),k(3,-7),k(.266f,.193f),k(-11,7),-.041f,.0f,-.03f,.681f);
        }else if(cut(457.796f)){
            auto f=calendar(d.b);
            V at=lerp(d.point(MEET),lerp(l.eyes(),r.eyes(),.47f),.41f);
            aboard(f,at,k(-21,3),k(14,2),k(1.919f,2.183f),k(.841f,1.213f),k(13,4),4.116f);
        }else if(cut(459.276f)){
            auto f=calendar(d.b);
            float w=ease(x);
            V at=d.center()+Y*(.373f+2.261f*w);
            aboard(f,at,k(1,4),-9.61f+3.94f*w,lerp(3.743f,10.761f,w),lerp(3.041f,10.861f,w),k(3,1),1.174f);
        }else if(cut(460.721f)){
            V at=d.center();
            orbit(at,k(19,-9),k(68,51),rush(7.7f,14.273f),5.761f+.367f*len(r.core()-l.core()),k(-12,4),1.417f);
        }else if(cut(461.594f)){
            auto f=racingLane(d.b,false);
            V at=lerp(l.hand(),l.eyes(),k(.461f,.763f));
            aboard(f,at,k(41,63),k(13,1),k(2.477f,1.917f),k(1.712f,1.241f),k(-16,-1),4.117f);
        }else if(cut(463.149f)){
            auto f=racingLane(d.b,true);
            V at=lerp(r.core()+Y*.137f,r.eyes(),k(.07f,.51f));
            aboard(f,at,k(-54,-26),k(9,-7),k(2.34f,2.936f),k(1.19f,1.971f),k(17,6),3.761f);
        }else if(cut(464.431f)){
            V at=lerp(l.core(),l.eyes(),e(.09f,.613f));
            orbit(at,k(146,113),e(-6,-9),k(3.041f,1.849f),k(2.793f,1.107f),k(-13,7),3.863f);
            look.lines=.314f;
        }else if(cut(465.634f)){
            V at=lerp(r.core(),r.waist.o,e(.367f,.034f));
            orbit(at,k(236,261),k(-9,19),k(3.13f,2.41f),k(2.536f,1.751f),k(19,-16),3.534f);
            look.lines=.31f;
        }else if(cut(466.47f)){
            V at=d.center()+Y*k(.397f,.031f);
            orbit(at,k(163,186),k(-3,7),k(8.883f,6.91f),k(6.016f,4.217f),k(7,-9),1.381f);
        }else if(cut(467.391f)){
            V at=lerp(d.center(),d.point(MEET),.311f)+Y*.061f;
            orbit(at,k(153,184),k(-11,13),rush(5.016f,2.991f),rush(3.936f,1.664f),k(9,-11),3.113f);
            look.lines=.317f;
