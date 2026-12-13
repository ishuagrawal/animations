        }else if(cut(408.126f)){
            auto p=sunbird(d.b);
            V at=lerp(p.root.o,p.wake(1,.516f),.21f);
            orbit(at,k(62,87),k(19,43),k(16.41f,21.7f),k(13.133f,15.71f),k(-26,-41),1.19f);
        }else if(cut(410.273f)){
            auto m=moonray(d.b);
            V at=lerp(r.eyes(),r.hand(),k(.384f,.153f))+.041f*m.root.y;
            aboard(m.root,at,k(-18,7),k(23,9),k(1.691f,1.083f),k(1.023f,.671f),k(-11,17),3.09f,.073f);
        }else if(cut(411.521f)){
            auto p=sunbird(d.b);
            Frame f=p.place(p.crown());
            V at=f.at(.354f,.104f,.374f);
            aboard(f,at,k(67,46),k(.3f,-13),k(.817f,1.493f),k(.318f,.833f),k(21,3),4.11f,.09f);
        }else if(cut(413.391f)){
            auto p=sunbird(d.b);
            V at=lerp(p.beak(),l.core(),k(.381f,.96f));
            aboard(p.root,at,k(44,96),k(9,24),rush(13.19f,4.113f),rush(11.042f,3.331f),k(-19,11),2.413f);
            look.lines=.36f;
        }else if(cut(414.703f)){
            auto m=moonray(d.b);
            V at=lerp(l.core(),finGrip(m,d.b),k(.486f,.174f));
            orbit(at,k(133,146),k(-9,-13),k(13.11f,6.041f),k(12.891f,4.71f),k(-9,-21),1.21f);
            look.lines=.47f;
        }else if(cut(415.461f)){
            auto m=moonray(d.b);
            V at=lerp(l.core(),l.hand(),k(.47f,.674f));
            aboard(m.root,at,k(89,51),k(-21,-11),k(3.041f,1.784f),k(2.346f,1.473f),k(13,21),3.34f);
        }else if(cut(416.66f)){
            auto m=moonray(d.b);
            V at=lerp(l.core(),r.core(),k(.27f,.473f));
            aboard(m.root,at,k(17,29),k(17,31),k(6.791f,8.931f),k(5.344f,4.807f),k(17,-8),1.819f);
        }else if(cut(418.427f)){
            V at=lerp(l.core(),r.core(),k(.47f,.61f));
            aboard(upPhase(d.b),at,k(-37,19),k(-27,17),k(6.176f,4.633f),k(5.178f,2.913f),k(-17,23),1.729f);
            look.lines=.41f;
        }else if(cut(419.41f)){
            auto f=upPhase(d.b);
            V at=lerp(l.core(),r.core(),k(.61f,.41f));
            aboard(f,at,k(9,-19),k(13,-14),k(3.971f,2.911f),k(3.417f,1.997f),k(21,-14),3.611f);
