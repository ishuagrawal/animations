        }else if(cut(377.321f)){
            auto p=sunbird(d.b);
            V at=lerp(d.center(),p.root.o,k(.084f,.311f));
            orbit(at,k(12,-17),k(17,53),k(14.79f,19.68f),k(13.79f,18.72f),k(-17,9),1.3f);
        }else if(cut(378.376f)){
            V at=lerp(l.eyes(),l.core(),k(.34f,.861f));
            orbit(at,k(-31,-67),k(-37,9),k(2.41f,3.29f),k(1.811f,3.17f),k(13,-22),2.71f,-.163f);
            look.lines=.61f;
        }else if(cut(379.155f)){
            auto p=sunbird(d.b);
            V at=lerp(l.core(),p.root.at(sunDeck()),k(.077f,.21f));
            aboard(p.root,at,k(-143,-192),k(36,7),k(3.546f,2.534f),k(3.54f,2.07f),k(-13,8),3.44f);
        }else if(cut(380.367f)){
            V at=lerp(r.eyes(),r.core(),.497f);
            orbit(at,k(37,58),k(17,-17),k(3.83f,3.59f),k(2.49f,2.507f),k(-11,13),2.07f,-.219f);
        }else if(cut(382.531f)){
            auto p=sunbird(d.b);
            V at=lerp(p.beak(),r.core(),k(.36f,.14f));
            orbit(at,k(19,44),k(8,23),k(13.91f,7.79f),k(9.06f,4.21f),k(-5,17),1.06f);
            look.lines=.542f;
        }else if(cut(383.513f)){
            auto p=sunbird(d.b);
            V at=lerp(p.beak(),r.eyes(),k(.591f,.217f));
            aboard(p.root,at,k(83,103),k(3,7),k(2.584f,3.33f),k(1.969f,2.813f),k(-9,17),2.13f);
        }else if(cut(385.341f)){
            auto p=sunbird(d.b);
            V at=lerp(r.core(),p.root.o,k(.226f,.391f));
            aboard(p.root,at,k(86,149),k(37,79),k(9.24f,16.72f),k(6.75f,12.31f),k(19,-19),1.31f);
        }else if(cut(386.45f)){

            close(true,k(-26,-13),k(8,-7),k(.589f,.417f),k(22,-12),k(.076f,-.121f),-.09f);
        }else if(cut(387.783f)){
            V at=lerp(r.hand(),r.eyes(),k(.463f,.137f));
            aboard(r.base,at,k(-71,-42),k(-9,21),k(1.61f,1.172f),k(1.129f,.892f),k(-17,11),2.74f);
        }else if(cut(389.46f)){
            auto p=sunbird(d.b);
            V at=lerp(r.core(),fireTip(p),k(.247f,.041f));
            aboard(p.root,at,k(137,111),k(-12,27),k(3.973f,6.87f),k(2.891f,4.913f),k(-16,24),2.19f);
        }else if(cut(390.529f)){
            auto p=sunbird(d.b);
            V at=lerp(r.core(),p.root.o,k(.311f,.514f));
            orbit(at,k(-134,-102),k(6,21),k(18.31f,21.81f),k(13.131f,14.72f),k(-11,9),1.39f);
        }else if(cut(391.386f)){
            V at=lerp(r.eyes(),r.hand(),.21f);
            orbit(at,k(23,4),k(7,-23),k(1.33f,1.86f),k(1.116f,1.749f),k(14,-12),3.73f,-.094f);
