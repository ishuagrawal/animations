constant float PI=3.14159265,TAU=6.283185307;
constant float3 white=float3(1);
constexpr sampler sm(coord::normalized,address::clamp_to_edge,filter::linear,mip_filter::linear);
constexpr sampler ns(coord::normalized,address::clamp_to_edge,filter::nearest);
float lum(float3 c){return dot(c,float3(.24,.67,.09));}
float sq(float x){return x*x;}
float ss(float a,float b,float x){float t=saturate((x-a)/(b-a));return t*t*(3.-2.*t);}
float3 tint(float3 c,float x){return mix(float3(lum(c)),c,x);}
float2 rot2(float2 x,float a){return x*cos(a)+float2(-x.y,x.x)*sin(a);}
float hash21(float2 p){
    float3 a=fract(float3(p.xyx)*float3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float2 hash22(float2 p){
    float3 a=fract(float3(p.xyx)*float3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);return fract((a.xx+a.yz)*a.zy);
}
float noise(float2 x){
    float2 p=floor(x),f=fract(x);f=f*f*(3.-2.*f);
    float a=mix(hash21(p),hash21(p+float2(1,0)),f.x);
    float b=mix(hash21(p+float2(0,1)),hash21(p+1.),f.x);
    return mix(a,b,f.y);
}
float2 swirl(float2 p){return float2(1.61*p.x-1.24*p.y,1.24*p.x+1.61*p.y)+float2(17.22,11.88);}
float fb(float2 p){
    float s=noise(p)*.545;p=swirl(p);s+=.265*noise(p);p=swirl(p);s+=.134*noise(p);p=swirl(p);
    return s+.065*noise(p);
}
float clouds(float2 p){
    float q=fb(p*.42);p+=q*1.7;
    return fb(p)*.76+fb(p*3.7+37.)*.19+fb(p*14.7)*.05;
}
float voronoi(float2 uv){
    float2 p=floor(uv),f=fract(uv);
    float a=3,b=3;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        float2 o=float2(i,j);float2 d=o+hash22(p+o)-f;
        float k=dot(d,d);b=min(b,max(k,a));a=min(a,k);
    }
    return sqrt(b)-sqrt(a);
}
float noise3(float3 x){
    float z=floor(x.z),u=fract(x.z);float2 p=x.xy+float2(31,17)*z;
    return mix(noise(p),noise(p+float2(31,17)),u*u*(3-2*u));
}
float3 rayUV(float2 uv,constant Uniforms& u){
    float2 n=(uv-.5)*float2(2,-2)-u.option.xy;
    return normalize(u.front.xyz+u.right.xyz*(n.x/u.right.w)+u.up.xyz*(n.y/u.up.w));
}
float2 project(float3 p,constant Uniforms& u){
    float3 v=p-u.eye.xyz;float2 uv=float2(dot(v,u.right.xyz)*u.right.w,dot(v,u.up.xyz)*u.up.w);
    return .5+float2(.5,-.5)*(uv/max(.001,dot(v,u.front.xyz))+u.option.xy);
}
float3 haze(float3 c,float3 p,float d,constant Uniforms& u){
    float fogD=max(0.,d-2.5)*u.haze.w;
    float cloud=exp(-abs(p.y-1)*.044);
    float f=1.-exp(-fogD*(.74+.26*cloud));
    float height=ss(9.,-2.,p.y);
    float3 h=mix(u.haze.xyz,u.low.xyz,.21*cloud*height);
    float hazeRay=pow(saturate(dot(normalize(p-u.eye.xyz),u.sun.xyz)),9.);
    h+=hazeRay*float3(.16,.075,.04)*u.sky.x;
    h+=.08*u.cloud.xyz*ss(.02,.52,f)*ss(.98,.42,f);
    f+=(.24-.19*u.high.w)*ss(4.,18.,d)*height;
    if(u.high.w>0.){
        float light=ss(.49,1.13,max(c.r,max(c.g,c.b)));
        f*=1.-.58*u.high.w*light;
        f*=1.-.3*u.high.w*ss(13.,.42,d);
        h=mix(h,float3(.012,.274,.397),.5*ss(-6.,8.,p.y));
    }
    return mix(c,h,saturate(f+u.ambient.w*ss(1.,12.,d)));
}
float stars(float3 d,float scale,float th,float time){
    float2 p=d.xz*scale/(abs(d.y)+.44);
    float2 c=floor(p);float2 f=fract(p)-.5;
    float2 r=hash22(c);f+=(r-.5)*.63;
    float shape=exp(-dot(f,f)*1250.)+.32*exp(-dot(f,f)*175.);
    return ss(th,1.,r.x)*shape*(.75+.25*sin(time*2.+r.y*76.));
}
float3 skyColor(float3 d,constant Uniforms& u){
    float t=u.clock.x;
    float3 sun=u.sun.xyz;
    float r=max(u.sun.w,.001);float a=length(d-sun)/r;
    float3 dx=normalize(cross(float3(0,1,0),sun));float3 dy=cross(sun,dx);
    float2 coord=float2(dot(dx,d),dot(dy,d))/r;
    float angle=atan2(coord.y,coord.x);
    float h=ss(-.085,.72,d.y);
    float3 col=mix(u.low.rgb,u.high.rgb,pow(h,.48));
    col=mix(col,u.cloud.xyz,.27*ss(.3,.06,d.y)*ss(-.22,.07,d.y));
    col+=.135*exp(-abs(d.y-.04)*7.)*u.low.xyz;
    float mask=u.sky.y*ss(.04,.48,d.y);
    if(mask>.001){
        float st=stars(d,51,.94,t)+stars(d,105,.972,t)*.9;
        float band=exp(-sq((d.x*.52+d.y*.76+d.z*.33-.2)*4));
        float nebula=fb(d.xz*6.+d.y*3.+fb(d.yx*5.));
        col+=mask*(st*mix(float3(.58,.84,1.3),float3(1.,.64,.38),nebula)+
           band*(.42*sq(nebula)+.2*ss(.46,.8,nebula))*float3(.38,.49,.96));
    }
    float3 corona=mix(float3(1.,.37,.14),float3(.23,.75,1.),u.sky.w);
    float3 disc=mix(float3(1.75,1.37,.8),float3(.79,1.22,1.67),u.sky.w);
    float occl=u.fire.w;
    if(dot(d,sun)>.0&&r>.002){
        float2 unitR=coord/max(.001,length(coord));
        float fl=fb(unitR*14.+float2(0,t*.32)+a*1.8);
        float ray=fb(unitR*46.+t*.12);
        col+=corona*(.61+1.1*fl)*exp(-a*.91)*(.66+ray*.48);
        col+=disc*.09*exp(-abs(a-1.)*.93);
        col+=corona*exp(-abs(a-1.)*6.1)*(.21+.95*fl);
        col+=disc*ss(.027+.025*fl,.0,abs(a-1.21))*.22;
        col+=corona*ss(.006,.002,abs(a-1.33))*.23;
        if(a<1.35){
            float prom=fb(unitR*33.+t*.52+a*6.);
            float limb=1.+.024*(prom-.5);
            col=mix(col,disc*(.88+.32*prom+.17*fl),ss(limb+.009,limb-.006,a));
            col+=disc*ss(.08*fl,.0,abs(a-limb))*.6;
            if(occl>.001){
                float z=length(d-normalize(sun+(dx*.052+dy*.042)*r*occl))/r;
                float3 moon=u.high.xyz*.51+float3(.02,.014,.024);
                moon+=corona*(.35*pow(saturate(z/occl),9)+.03)*(.65+.35*cos(angle-1.2));
                moon+=.042*fb(coord*6.);
                float iris=u.ephemeris.w;
                if(iris<.0001){
                    col=mix(col,moon,ss(occl+.004,occl-.004,z));
                    col+=corona*.5*exp(-abs(z-occl)*60.);
                }else if(iris<1.){
                    // Two counter-rotating fissures. They touch at the
                    // centre on the crash and burn through the shadow.
                    float split=ss(.13,.29,iris);
                    float burn=ss(.263,1.,iris);
                    float2 swirlR=rot2(coord,1.84*sq(a)-.998-iris*2.21);
                    float2 edgeR=rot2(coord,1.19+1.4*iris-3.4*a);
                    float granule=fb(14.1*coord+float2(3.4,-1.1)*iris)-.54;
                    float kink=.109*granule+.03*(noise(93.*coord)-.5);
                    float ring=1.41*burn-a+.21*granule*ss(.1,.45,burn);
                    float depth=ss(.019,.26,iris);
                    float2 mask=float2(abs(swirlR.x+kink),abs(edgeR.x-kink*.813));
                    float root=ss(.15,-.05,1.-a-depth*1.29);
                    float fillet=exp(-mask.x*129.)+.39*exp(-mask.y*156.);
                    float glow=(exp(-mask.x*28.)+.463*exp(-mask.y*43.))*root;
                    float3 pair=mix(float3(2.4,.48,.036),float3(.09,1.59,2.41),ss(-.116,.116,swirlR.y));
                    float ash=voronoi(5.73*coord+.53*granule);
                    float seam=(fillet*root+ss(.043,.009,ash)*glow)*depth;
                    float3 enamel=moon+pair*(glow*.56+seam)+disc*(.76*seam);
                    enamel+=disc*(.619*split+.626*depth)*exp(-abs(ring)*14.);
                    enamel+=corona*.51*exp(-abs(z-occl)*61.);
                    col=mix(col,enamel,ss(occl+.005,occl-.003,z)*ss(.047,-.029,ring));
                    col+=disc*(1.74*exp(-abs(ring)*48.)+.73*exp(-a*4.39))*split*(1.-ss(.76,1.,iris));
                }
            }
        }
    }
    if(d.y>-.11){
        float2 p=(d.xz+u.eye.xz*.0008)/max(.155,d.y+.23)*1.85+float2(.015*t,.012*t);
        float n=clouds(p);
        float threshold=.575-.19*u.sky.z+.09*d.y;
        float cov=ss(threshold-.115,threshold+.08,n)*ss(-.11,.1,d.y);
        float3 c=mix(u.cloud.xyz,u.high.xyz,ss(.24,.94,n)*.8);
        float edge=ss(.085,.0,abs(n-threshold-.015));
        c+=u.low.xyz*(.14+.27*edge)*(1.12-.7*h);
        c+=corona*(.28+.31*edge)*exp(-a*.68);
        c=mix(c,u.haze.xyz,.43*ss(.42,-.03,d.y));
        col=mix(col,c,cov*mix(.48,.94,ss(0.,.5,u.sky.z))*(1.-.58*ss(1.7,.88,a)));
    }
    if(d.y<.035){
        float2 p=(d.xz+u.eye.xz*.0007)/max(.16,.14-d.y)*2.5-t*.013;
        float n=clouds(p);float detail=ss(.43,.66,n);
        float3 under=mix(u.high.xyz,u.cloud.xyz,.3+.75*detail)+u.low.xyz*ss(.58,.8,n)*.48;
        col=mix(col,mix(u.haze.xyz,under,.35+.65*ss(.0,-.42,d.y)),ss(.035,-.135,d.y));
    }
    if(u.high.w>0){
        float light=pow(saturate(.5+.5*d.y),3.);
        float2 p=d.xz/(.65+abs(d.y))*.9;
        float w=sin(79.*d.x+fb(p*3.+t*.018)*16.+d.z*18.)*.5+.5;
        float3 deep=mix(float3(.012,.023,.101),float3(.065,.68,.80),light)+
           float3(.25,.8,.91)*light*light*(.25*w+.24*fb(p*12.+t*.12));
        col=mix(col,deep,u.high.w);
    }
    if(u.ephemeris.x>0.) {
        // Upper air made of thin ribbons, traced in the directions of
        // magnetic latitude and longitude. Refine only above the horizon.
        float storm=u.sky.w;
        float3 east=normalize(float3(.816,.193,.811));
        float v=dot(d,east),lat=dot(d,float3(.137,.814,-.622));
        float h=ss(-.136,.57,d.y);
        float angular=angle+.016*t;
        float arc=dot(d,sun)>0.?a:5.;
        float shade=ss(.74,1.58,arc);
        if(h>.026&&shade>.006) {
            float2 p=float2(v,d.z*.61-d.x*.34);
            float cloud=fb(p*4.17+.057*t);
            float field1=fb(p*22.+.217*cloud+.11*t);
            float az=lat+.148*cloud+.084*field1-.119*sin(v*9.-t*.179);
            float curtain=.0;
            float3 glow=0.;
            float3 top=mix(float3(.73,.269,.78),float3(.121,.591,.933),storm);
            float3 low=mix(float3(.326,.71,.93),float3(.129,.971,.82),storm);
            for(int n=0;n<3;n++){
                float s=float(n);
                float phase=az+.112*s+.027*sin(39.*v-1.41*s-t*.16);
                float frequency=fb(p*(64.+s*8.)+s*31.+.04*t);
                float ray=.56+.44*ss(.182,.813,frequency+.31*field1);
                float line=exp(-abs(phase-.33)*12.2);
                float m=ray*(line+.31*exp(-abs(phase-.33)*75.));
                glow+=m*mix(low,top,ss(.17,.382,phase));
                curtain+=m;
            }
            float3 nebula=glow*(.31+.84*cloud)*(.57+field1);
            float haze=ss(.3,.86,field1)*(.81+.19*cloud);
            col+=h*shade*u.ephemeris.z*(nebula*.416+.136*haze*top);
            col+=stars(d,178,.871,t)*ss(.18,.63,h)*(.23+.41*haze);
            col+=stars(d,41.3,.942,t)*u.ephemeris.z*(.68+curtain*.51)*float3(1.,1.,1.26);
        }
        if(dot(d,sun)>0.) {
            float2 spokes=normalize(coord+1.e-5);
            float halo=fb(spokes*6.4+.211*t+.34*a);
            float arm=fb(spokes*84.+.278*t-.112*a);
            float border=fb(spokes*21.-.36*t+float2(a*3.,0));
            float fuzz=ss(.189,.49,arm+.3*halo);
            float edge=exp(-abs(arc-1.081)*8.32);
            float rad=ss(.97,1.007,arc)*ss(2.9,1.14,arc);
            float breakoff=ss(.418,.781,halo)*ss(.46,.72,arm);
            float tear=exp(-abs(a-1.-.611*sq(halo)-.3*border)*8.31)*fuzz;
            float flares=(breakoff*1.131+arm*arm*.342)*rad;
            float thin=.12*ss(.113,.0,abs(arc-1.3-.11*border));
            float rays=.5*tear+edge*.17+flares+thin+.091*ss(.027,.0,abs(a-1.43));
            col+=corona*(rays+arm*.134*rad)*u.ephemeris.y;
            col+=disc*(.233*flares+.21*tear)*u.ephemeris.y;
            col+=.104*corona*ss(.812,.999,a)*ss(1.07,.97,a)*sin(angular*29.);
            float revealed=ss(.237,.889,u.ephemeris.w);
            if(revealed>0.){
                float reach=.517+.8*fb(spokes*4.4-.8*a+.074*t)+.47*arm;
                float shafts=(.057+.383*pow(arm,3.))*ss(reach*3.117,.613,a);
                float sheen=exp(-.031*sq(coord.x)-7.67*abs(coord.y));
                col+=revealed*(disc*shafts+float3(.93,.58,.177)*sheen*.37);
                float arc2=abs(a-2.641+.033*border);
                float3 prism=mix(float3(.49,.68,1.),float3(1.,.53,.277),ss(2.561,2.699,a));
                col+=revealed*.106*prism*ss(.164,.003,arc2)*ss(-.7,.67,spokes.y+.4*arm);
            }
        }
    }
    // Keep the fiery edge legible against the newly exposed surface.
    if(u.ephemeris.w>.25){
        float reveal=ss(.25,.43,u.ephemeris.w);
        float loc=ss(2.33,.36,a);
        float3 pale=max(.0,col-float3(1.09,.77,.39));
        float3 raised=col-pale+pale/(1.+pale*float3(1.3,1.67,3.28));
        col=mix(col,raised,reveal*(.039+.917*loc));
    }
    return col*u.sky.x;
}
