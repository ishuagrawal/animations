    void weather(){
        if(cam.eye.z<-.38f*len(cam.eye)||len2(cam.eye)>sq(63.f))return;
        auto wear=film.wear[cool];
        float s=cool?-1.f:1.f;
        if(e.scar>.017f){
            // Thin, broken lines sit on the actual curve of the cheek.
            float grit=e.scar;
            V deep=lerp(p.cheek,p.ink,.731f);
            V rub=lerp(p.skin,deep,.51f+.326f*grit);
            for(int j=0;j<4;j++){
                V a{s*(-.657f+.026f*j),-.484f-.027f*j,0};
                V b=a+V{s*(j==0?.126f:j==1?.201f:j==2?.116f:.071f),-.039f-.013f*j,0};
                V bend=(a+b)*.5f-Y*.016f;
                ink([&](float u){return bez(a,bend,b,u);},(.004f+(j==1?.0046f:.0012f))*grit,rub,.013f,12);
            }
            for(int j=0;j<23;j++){
                Rand rd((cool?31:91)+j*17);
                bool far=j>12;
                float amount=far?wear.dust:grit;
                float offset=rd.sym();
                V a{s*(far?.539f:-.581f)+.123f*offset,
                    (far?-.512f:-.534f)-offset*.054f*s+rd.sym()*.118f,0};
                V delta{s*rd.range(.007f,.056f),rd.range(-.008f,-.023f),0};
                float w=.007f*amount*rd.range(.61f,1.236f);
                if(w>.00061f)mark(a,a+delta,w,lerp(p.skin,deep,.541f+.286f*amount),.0092f);
            }
        }
        // Surface tension holds a drop on a cheek. It gathers mass, slips,
        // then leaves a much thinner, short-lived trail behind it.
        float water=wear.water*(1-band(166.481,166.881,234.81,235.39,film.b));
        if(water+wear.sweat<.006f)return;
        for(int j=0;j<12;j++){
            Rand rd(17291+137*j+771*cool);
            bool brow=j==3||j==6||j==9;
            bool principal=j<2;
            float side=j%2?s:-s;
            float damp=j<4?max(.837f*wear.sweat,water):water;
            if(damp<.051f)continue;
            float startX=(principal?(j?.679f:.593f):rd.range(.357f,.704f))*side;
            float startY=principal?(j?-.261f:-.393f):rd.range(-.487f,-.313f);
            if(brow){startX=side*rd.range(.106f,.46f);startY=rd.range(.337f,.524f);}
            float phase=fract(rd.f()+time*rd.range(.337f,.716f));
            float size=principal?(j?.016f:.02f):rd.range(.005f,.0137f);
            float weight=ss(.0f,.269f,phase)*ss(1.f,.777f,phase);
            float radius=size*weight*damp;
            if(radius<.0018f)continue;
            float movement=(principal?.301f:.147f)*ss(.24,.936,phase);
            if(brow)movement*=.46f;
            V drift=gravity+air*.239f;
            float dx=clamp(drift.x*.091f,-.164f,.164f)-.124f*side;
            float dy=min(-.093f,drift.y);
            auto at=[&](float t){
                float x=startX+dx*t+.0061f*sin(j*3.1f+51*t);
                float y=startY+dy*t;
                float edge=slice(y).w-.033f;
                return mask(clamp(x,-edge,edge),y,.0022f);
            };
            V place=at(movement);
            V ex=mask(place.x+.003f,place.y)-mask(place.x-.003f,place.y);
            V ey=mask(place.x,place.y+.003f)-mask(place.x,place.y-.003f);
            V normal=unit(cross(ex,ey),Z);
            if(dot(normal,unit(cam.eye-place))<-.06f)continue;
            V dir=unit(at(movement-.004f)-place,Y);
            Ax ax=upright(dir,normal);
            float slip=ss(.19f,.57f,phase)*ss(.98f,.77f,phase);
            float stretch=1.17f+.874f*slip;
            if(principal&&movement>.031f){
                float tail=min(movement,.149f);
                stroke(17,.0043f*weight*damp,lerp(p.skin,one,.417f),
                    [&](float t){return at(movement-t*tail)+normal*.0014f;},SKIN,.013f);
            }
            grid(14,10,BEAD,[&](float u,float v){
                V n=polar(TAU*u,(v-.5f)*PI);
                float shrink=1-.544f*slip*ss(.0f,.81f,n.y);
                V o=ax(n.x*shrink,n.y*stretch,n.z*shrink*.709f);
                return Pt{place+o*radius,p.skin,1,0,0,unit(ax(n.x,n.y/stretch,n.z/.709f))};
            },true,false);
        }
    }
