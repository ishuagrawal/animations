        }else if(cut(497.611f)){
            V at=lerp(d.center(),d.point(MEET),k(.137f,.893f));
            orbit(at,k(17,-7),k(3,-36),k(3.346f,1.47f),k(2.234f,1.149f),k(-11,11),1.511f);
        }else if(cut(501.363f)){
            // One crane move tracks the released light. Slow on the gap
            // immediately before the cymbal, then let the pressure wave
            // catch the lens and reveal the full circumference of the dial.
            float h=ss(497.572,498.973,b);
            float w=ss(498.967,500.73,b);
            float drag=out(ramp(498.98,501.663,b));
            float step=out(ramp(497.611,498.779,b));
            float r=4.33f+6.347f*step+12.57f*drag;
            V at=V{-.586f+.461f*h,14.793f+.579f*step+.813f*h+4.47f*drag,17.93f};
            orbit(at,2-5*h+3.917f*drag,-7.f+6.07f*step-1.37f*drag,r,
                  3.176f+3.054f*step+1.617f*h+13.114f*drag,
                  6.37f-9.73f*h+4.019f*w,1.171f);
        }else if(cut(502.416f)){
            close(false,k(29,11),k(7,-4),k(.531f,.373f),k(-7,4),-.103f,-.019f,-1,.639f);
        }else if(cut(503.411f)){
            close(true,k(-17,-31),k(-3,7),k(.443f,.391f),k(6,-3),.107f,-.019f,1,.674f);
        }else if(cut(504.83f)){
            V at=d.point(MEET)+Y*.119f;
            orbit(at,k(9,-8),k(21,9),k(1.089f,.656f),k(.526f,.347f),k(-7,1),2.77f);
        }else if(cut(507.25f)){
            V at=d.center()+Y*e(.107f,2.077f);
            orbit(at,e(-7,0),e(3,-2.131f),e(4.111f,15.29f),e(2.97f,9.271f),e(-4,0),3.753f);
