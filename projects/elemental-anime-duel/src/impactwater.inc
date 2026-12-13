// Pressure pulse at the collision: a hollow ejecta sheet, slower crown
// underneath, and a vertical rebound jet as the centre closes over.
inline void rainwheel(V p,float age,int seed){
    if(age<0||age>1.956f)return;
    float h=film.draft?.044f:.027f;
    Fluid::Surface field(p,h,age);
    auto add=[&](V x,V v,float radius,float a,float air,int id){
        if(radius<.001f||x.y<-.017f-radius)return;
        if(radius>h*.413f){
            field.fill(x,radius,air);
        }
        if(radius<h*1.01f){
            drop(x,max(.0001f,radius*ss(h*1.01,h*.557f,radius)),v,air);
        }
        if(id%59==0&&air>.3f&&x.y>.07f){
            float sun=sq(.5f+.5f*wave(id*.8231f+3.91f*a));
            gleam(x+unit(cam.eye-x)*radius,-1,radius*4.3f,sun*air*.713f,.18f,.91f);
        }
    };
    // A material point is ejected from the rim of a spreading pressure
    // front. Earlier points leave at a steeper angle. The lip develops
    // narrow finger jets where two modes of the front coincide.
    for(int j=0;j<31;j++){
        Rand rd(7511*j+seed);
        float delay=rd.range(.011f,.166f);
        float a=age-delay;
        if(a<0||a>1.51f)continue;
        float theta=rd.sym()*.023f+j/31.f;
        float outward=fabsf(wave(theta));
        float psi=rd.range(.014f,.067f);
        float phi=rd.f(),key=rd.f();
        // The casts arrive from opposite directions, at different heights.
        // One peels across the surface, the other drives a higher wake.
        float direction=wave(theta);
        float slant=wave(theta*3.0f+.114f);
        float lift=rd.range(3.81f,6.58f)*(.587f+.49f*outward)*(1-.079f*direction+.049f*slant);
        float radial=rd.range(3.1f,6.81f)*(1+.084f*direction+.039f*slant);
        float spin=rd.range(-1.87f,1.87f);
        float speed=rd.range(3.77f,5.38f);
        float radius=rd.range(.026f,.055f);
        float release=rd.range(.182f,.398f);
        float offset=rd.range(.123f,.39f);
        float wavelet=rd.range(.87f,2.791f);
        int rows=39,cols=28;
        for(int i=0;i<=cols;i++){
            float u=i/float(cols);
            float sinuous=wave(2.07f*u+phi)+.416f*wave(5.17f*u-key)+.24f*wave(9.719f*u+key);
            float envelope=pwr(arc(u),.43f);
            float stem=.618f+.257f*envelope+.173f*sinuous;
            float tendril=sq(ss(.52f,1.13f,sinuous));
            float angle=theta+psi*(u-.5f);
            V out=hor(TAU*angle),across=cross(Y,out);
            float spin2=spin*(.83f+.51f*wave(u+.21f))+sinuous*.294f;
            float speed2=radial*(.779f+.22f*stem+.031f*wave(u*4.f-key));
            float airStart=lift*stem;
            for(int k=0;k<=rows;k++){
                float v=k/float(rows);
                float tau=a-release*(1-v);
                if(tau<0)continue;
                float push=1.421f*(1-expf(-.713f*tau));
                float time=push*(.94f+.06f*wave(key+u*2+v*.617f));
                float dissipate=ss(.0f,.071f,tau);
                float crest=ss(.739f,1,v);
                float foot=ss(.2f,.0f,v);
                float vy=airStart*(.377f+.581f*v)+.149f*wave(2*u+3.13f*v+key)*arc(v);
                float y=tau*(vy-4.905f*tau);
                if(y<-.069f)continue;
                float vx=speed2*(.723f+.19f*sq(v)+.114f*crest*crest-.117f*arc(v));
                float travel=offset+time*vx+speed*release*(1-v);
                float ruffle=(.086f*sinuous+.029f*wave(v*1.71f+phi+3.37f*u))*(.47f+arc(v))*dissipate;
                float swim=.061f*wave(u*wavelet+key+.284f*v)*arc(v);
                V at=p+out*(travel+ruffle)+Y*y+across*(spin2*push+swim);
                if(at.y<-.09f)continue;
                V vel=Y*(vy-9.81f*tau)+(out*vx+across*spin2)*expf(-.713f*tau);
                float cap=.73f+.71f*ss(.74f,1.f,v)+.26f*foot;
                cap+=.13f*sinuous+.271f*wave(u*2.24f+v*.93f+key);
                float filament=.11f+.89f*envelope;
                float weight=.812f+.26f*wave(u*4.19f+v+phi)+.14f*wave(u*7.f-4*v+key);
                float r=radius*cap*filament*weight*min(1.1f,1.104f-tau*.76f)*dissipate;
                float bubbles=.216f+.36f*crest+.53f*foot+.079f*sinuous+.14f*tau;
                int id=i*18183+k*571+j*1187;
                if(at.y>-.021f)add(at,vel,r,tau,sat(bubbles),id);
                if(k!=rows||(!tendril&&i%7))continue;
                // Break at the lip. Surface tension rounds the detached
                // fingers while gravity brings their centres back down.
                for(int l=0;l<18;l++){
                    Rand bead(713*l+i*8591+j*39);
                    float s=l/17.f;
                    V launch=out*(.811f+.54f*envelope)+Y*(.581f+1.17f*tendril)+across*.37f*sinuous;
                    V stretch=launch*(s*push)+bead.box()*(sq(s)*time*.383f);
                    float rr=radius*(1.01f-.743f*s)*bead.range(.313f,1.079f)*dissipate*ss(1.1f,.433f,tau);
                    if(i%3==0&&l<7)rr*=1.087f;
                    if(tau>.31f&&bead.f()<tau*.28f&&l>6)continue;
                    add(at+stretch,vel+launch*s,rr,tau,.587f+.39f*bead.f(),id+l);
                }
            }
            for(int m=0;m<6;m++){
                Rand droplet(seed+j*18241+i*932+m*211);
                float t=a-droplet.range(.0f,.234f);
                if(t<=0)continue;
                V q=p+out*droplet.range(offset,.72f);
                V v=out*(speed2*droplet.range(.71f,1.359f))+across*droplet.range(-1.1f,1.1f)+Y*(airStart*droplet.range(.74f,1.538f));
                float r=lerp(.0041f,.028f,sq(droplet.f()));
                float gravity=9.81f;
                sprayDot(q,v,t,r,gravity,droplet.range(.11f,.724f),i+j*7+m*61,droplet.f());
            }
        }
    }
    // Cavity collapse and returning impulse at the centre.
    float a=age-.147f;
    if(a>.0f&&a<1.5f){
        for(int i=0;i<26;i++){
            Rand rd(seed+i*481);
            float start=rd.range(0,.144f);
            V radial=hor(TAU*i/26.f);
            float rise=rd.range(4.37f,6.22f);
            float drift=rd.range(.34f,2.31f);
            // A high jet necks, then sheds small satellite drops as it
            // separates. Let the still-connected mass fall in behind it.
            float neck=rd.range(.19f,.51f),pinch=rd.f();
            float spin=rd.sym();
            V side=cross(Y,radial);
            float duration=rd.range(.26f,.64f);
            float w=rd.range(.063f,.131f);
            float f=rd.f(),g=rd.f();
            for(int j=0;j<63;j++){
                float u=j/62.f;
                float tau=a-start-u*duration;
                if(tau<0)continue;
                float vel=rise*(1-.49f*u+.061f*wave(1.74f*u+f));
                V v=Y*vel+radial*(drift*(1-.541f*u+.043f*wave(u*2.76f+g)))+side*(spin*(1.169f-u));
                V x=p+v*tau-Y*(4.905f*tau*tau)+radial*.086f;
                x+=V{.36f,.0f,-.14f}*tau+side*(.029f*wave(u*4.38f+pinch)*ss(.083f,.35f,tau));
                float r=w*(.42f+.51f*u+.184f*wave(2.471f*u+f)+.111f*wave(8.607f*u+g));
                r*=ss(1.067f,.27f,tau)*ss(.0f,.066f,tau);
                float tear=ss(neck*.46f,neck,tau)*ss(.27f,.83f,wave(6.79f*u+pinch)+.21f*wave(13*u+g));
                r*=1-.96f*tear;
                add(x,v-9.81f*tau*Y,r,tau,.358f+.27f*wave(f+u)+.331f*tear,i*229+j);
                if(j%4==0&&u<.637f){
                    for(int m=0;m<5;m++){
                        Rand tracer(seed+i*997+j*13+m*4741);
                        V sp=side*tracer.sym()*.97f+Y*tracer.range(.17f,1.64f)+radial*tracer.sym()*.76f;
                        float d=tracer.range(.003f,.018f)*ss(.17f,.374f,tau)*ss(.96f,.61f,tau);
                        drop(x+sp*tau,d,v+sp-9.81f*tau*Y,tracer.f());
                    }
                }
            }
        }
    }
    field.draw();
}
