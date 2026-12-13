        }else if(cut(276.68)){
            // One plunge. The lens catches the pair in profile on the way past.
            float az=curve(b,{{272.37,26,-12},{273.31,21,-4},{275,-13,-18},{276.68,-23,7}});
            float elevation=curve(b,{{272.37,76,-5},{273.39,64,-18},{274.6,16,-39},{275.439,-8},{276.68,13,29}});
            float distance=curve(b,{{272.37,7.74f,-.129f},{273.49,6.58f,-1.86f},{275.372,2.56f},{276.68,4.64f,2.01f}});
            float height=curve(b,{{272.37,9.77f,-1.39f},{274.177f,4.73f,-3.717f},{275.17,1.98f},
                {275.77,2.543f,1.46f},{276.68,4.31f,2.31f}});
            float roll=curve(b,{{272.37,-7,11},{273.87,25},{275.04,7,-22},{276.08,-11},{276.68,-1,29}});
            float h=curve(d.b,{{272.37,9.071f,.01f},{273.313,9.579f,-.661f},{274.149,8.231f,-1.714f},
                {275,6.943f,-1.64f},{276,4.55f,-2.44f},{276.68,2.674f,-2.07f}});
            V pos=lerp(l.waist.o,r.waist.o,.49f);
            pos.y=h;pos=lerp(pos,d.center(),.36f);
            orbit(pos,az,elevation,distance,height,roll,1.88f+1.51f*d.s(273.74,275));
            look.lines=.316f*d.h(273.16,274.171,274.82);
        }else if(cut(277.42)){
            V a=lerp(r.core(),r.hand(),k(.33f,.502f));
            a.y=max(.516f,a.y);
            orbit(a,k(-19,-46),k(17,2),k(2.13f,2.44f),k(1.67f,1.934f),k(3,-6),3.92f,.129f);
        }else if(cut(278.43)){
            duo(k(-19,13),k(-11,-16),k(3.83f,2.71f),k(4.621f,1.94f),k(-11,17),0,.07f,3.19f);
        }else if(cut(279.644)){
            V a=lerp(l.core(),l.hand(),.26f);
            a.y=max(.55f,a.y);
            orbit(a,k(31,9),k(24,5),k(3.81f,3.25f),k(2.549f,2.178f),k(-11,4),3.16f,-.181f);
        }else if(cut(280.474)){
            orbit(V{0,1.061f,0},k(-9,14),k(32,14),k(7.46f,6.54f),k(5.87f,4.29f),k(4,-7),2.116f);
