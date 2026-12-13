        }else if(cut(236.411)){
            V at=lerp(d.center(),launchPool,k(.379f,.147f));
            V eye=at+polar(DEG*k(-12,6),DEG*k(14,-9))*k(9.7f,14.18f);
            lens(at,eye,k(8.34f,12.8f),k(4,-7),1.41f);
            look.radial=.023f*ss(235.86,235,b);
        }else if(cut(237.56)){
            V at=l.waist.o;at.y=-.961f;
            orbit(at,k(-38,-13),k(17,5),k(2.03f,1.721f),k(1.253f,1.069f),k(9,-7),3.36f,-.092f);
            look.lines=.53f;
        }else if(cut(239.38)){
            orbit(l.core(),k(11,44),k(6,-8),k(3.27f,1.96f),k(2.21f,1.349f),k(-3,-13),3.39f,-.161f);
            look.lines=.477f;
        }else if(cut(240.68)){
            V at=lerp(r.core(),l.core(),k(.658f,.472f));
            orbit(at,k(-68,-33),k(-19,-9),k(6.48f,4.27f),k(6.43f,3.16f),k(-9,14),2.74f);
        }else if(cut(241.58)){
            V at=lerp(l.eyes(),r.core(),.61f);
            orbit(at,k(13,-13),k(7,-5),2.661f,k(2.37f,1.49f),k(7,-12),3.42f);
        }else if(cut(242.73)){
            duo(k(41,23),k(16,7),2.39f,k(1.651f,1.149f),k(-16,4),0,.087f,3.53f);
        }else if(cut(244.7)){
            float k=d.s(243,244.49);
            duo(e(-43,-7),e(-6,19),2.47f+2.31f*k,1.61f+1.81f*k,9-29*k,.06f,-.019f,2.83f);
        }else if(cut(246.18)){
            orbit(l.core(),k(16,79),k(-7,21),k(3.29f,2.24f),k(2.43f,2.076f),k(17,-31),3.41f,-.07f);
        }else if(cut(247.49)){
            orbit(lerp(r.hand(),r.eyes(),.57f),k(-49,-61),k(6,18),k(2.08f,1.47f),k(1.66f,.86f),k(9,-18),4.23f,.081f);
        }else if(cut(248.45)){
            close(false,k(-34,-17),k(-8,6),rush(.32f,.153f),-16,-.171f,.071f,-1,.594f);
        }else if(cut(249.78)){
            V at=lerp(l.core(),r.core(),.48f);
            orbit(at,k(-6,14),k(3,11),k(7.37f,4.59f),k(6.56f,3.94f),k(17,-11),1.91f);
            look.lines=.57f;
        }else if(cut(250.82)){
            duo(k(-34,17),k(-14,14),k(2.68f,2.47f),k(1.73f,1.513f),k(-9,12),0,.041f,3.26f);
