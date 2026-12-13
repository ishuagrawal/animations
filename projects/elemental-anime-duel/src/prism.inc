        }else if(cut(290.821)){
            V a=lerp(l.waist.o,l.core(),.56f);a+=basis(d.turn*DEG).x*.718f;a.y=max(1.117f,a.y);
            orbit(a,k(-29,-3),k(-7,14),k(4.19f,4.84f),k(3.04f,3.86f),k(-13,11),2.32f);
        }else if(cut(291.413)){
            V a=lerp(l.core(),l.eyes(),.694f);
            orbit(a,k(44,72),k(8,-6),k(1.493f,.978f),k(1.114f,.543f),k(17,6),4.193f,-.192f);
        }else if(cut(294.48)){
            V a=lerp(l.core(),l.waist.o,.411f)+basis(d.turn*DEG).x*.454f;
            a.y=1.311f+.21f*wave(.38f*x);
            orbit(a,k(-19,11),k(14,-4),k(3.59f,2.883f),k(2.981f,2.073f),k(-11,8),2.871f,-.123f,.021f);
        }else if(cut(295.76)){
            duo(k(-29,11),k(-9,7),k(2.67f,2.39f),k(2.03f,1.416f),k(13,-4),0,.137f,3.08f);
        }else if(cut(296.61)){
            V p=lerp(l.hand(),r.hand(),.471f);
            orbit(p,k(6,19),k(-9,2),k(.891f,.736f),k(.59f,.36f),k(-8,6),4.37f);
