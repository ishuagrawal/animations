        }else if(cut(392.123f)){
            auto m=moonray(d.b);
            V at=lerp(V{-4.17f,-14.017f,1.819f},m.brow(),k(.1f,.93f));
            orbit(at,k(39,113),k(73,52),k(21.74f,12.93f),k(19.1f,10.871f),k(-11,14),1.26f);
        }else if(cut(393.058f)){
            auto m=moonray(d.b);
            Ax ax=m.root*m.gazeAt(1);
            aboard(ax,m.eye(1),k(33,-9),k(7,-7),k(1.42f,.924f),k(.964f,.537f),k(-16,11),4.1f,.081f);
        }else if(cut(394.474f)){
            auto m=moonray(d.b);
            V at=lerp(m.root.o,m.cleft(),k(.56f,.03f));
            aboard(m.root,at,k(22,-47),k(-11,17),k(15.83f,19.13f),k(11.28f,14.33f),k(8,-7),1.37f);
        }else if(cut(395.604f)){
            auto m=moonray(d.b);
            V at=lerp(r.core(),moonDeck(m),k(.147f,.236f));
            aboard(m.root,at,k(-36,-73),k(36,21),k(3.59f,2.71f),k(3.23f,1.87f),k(-19,4),2.96f,-.134f);
            look.lines=.39f;
        }else if(cut(396.441f)){
            close(true,k(36,19),k(-9,3),k(.563f,.331f),k(13,-8),-.147f);
        }else if(cut(397.911f)){
            auto m=moonray(d.b);
            auto p=sunbird(d.b);
            V at=lerp(m.root.o,p.root.o,k(.47f,.57f));
            orbit(at,k(4,61),k(41,9),k(27.44f,22.11f),k(22.73f,18.42f),k(-8,14),1.37f);
        }else if(cut(399.329f)){
            auto p=sunbird(d.b);
            V at=lerp(l.eyes(),l.core(),k(.271f,.863f));
            aboard(p.root,at,k(-158,-194),k(21,11),k(1.79f,2.87f),k(1.164f,2.307f),k(26,-16),2.93f,-.083f);
        }else if(cut(400.7f)){
            auto p=sunbird(d.b);
            auto m=moonray(d.b);
            V at=lerp(p.root.o,m.root.o,k(.213f,.618f));
            orbit(at,k(46,71),k(61,41),k(22.171f,22.73f),k(20.161f,19.61f),k(-13,7),1.16f);
            look.lines=.33f;
        }else if(cut(402.038f)){
            auto m=moonray(d.b);
            V at=lerp(m.root.o,m.cleft(),k(.536f,.391f));
            orbit(at,k(217,159),k(9,-13),k(17.1f,14.42f),k(15.31f,14.27f),k(-21,-33),1.1f);
            look.lines=.41f;
        }else if(cut(403.337f)){
            auto m=moonray(d.b);
            V at=lerp(m.brow(),r.eyes(),k(.693f,.106f));
            aboard(m.root,at,k(-75,-27),k(27,16),k(5.236f,5.36f),k(3.763f,4.41f),k(22,-4),2.16f);
        }else if(cut(404.611f)){
            auto m=moonray(d.b);
            V at=lerp(r.eyes(),r.hand(),k(.13f,.374f));
            aboard(m.root,at,k(-21,-54),k(19,17),k(1.516f,2.73f),k(1.186f,2.36f),k(-11,23),3.18f,-.19f);
        }else if(cut(405.226f)){
            auto m=moonray(d.b);
            auto p=sunbird(d.b);
            V at=lerp(m.cleft(),lerp(brokenTail(d.b),p.root.o,.207f),e(.033f,.741f));
            orbit(at,k(103,71),k(48,71),k(15.29f,11.045f),k(11.47f,7.69f),k(19,3),1.22f);
        }else if(cut(405.943f)){
            auto p=sunbird(d.b);
            V at=lerp(p.wake(1,.793f),p.wake(1,.48f),k(.07f,.526f));
            aboard(p.root,at,k(106,143),k(43,23),k(4.37f,6.71f),k(3.421f,5.639f),k(-22,7),1.29f);
        }else if(cut(407.251f)){
            auto p=sunbird(d.b);
            V at=lerp(l.eyes(),p.root.o,k(.239f,.911f));
            aboard(p.root,at,k(33,59),k(33,64),k(2.91f,13.17f),k(2.07f,11.67f),k(-26,-59),1.84f);
            look.lines=.57f;
