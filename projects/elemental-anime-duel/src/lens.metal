typedef texture2d<float,access::write> OutputTex;
typedef texture2d<float,access::sample> InputTex;

kernel void ink(InputTex src [[texture(0)]],InputTex aux [[texture(1)]],OutputTex dst [[texture(2)]],InputTex vapor [[texture(3)]],
                constant Uniforms& u [[buffer(0)]],uint2 pix [[thread_position_in_grid]]){
    float2 size=u.film.xy;
    float2 uv=(float2(pix)+.5)/size;
    float4 ch=aux.read(pix);float4 col=src.read(pix);
    float id=ch.w;float z=ch.x;
    if(id>=0.&&z<110.){
        float lines=0.,fold=0.,ao=0.;
        float2 contour=0.;
        float unit=size.y/1080.;
        float thickness=max(1.,unit*(id==0.?.81:mix(1.15,2.7,ss(2.,.21,z))));
        for(int i=0;i<8;i++){
            float2 o=float2(cos(TAU*i/8.),sin(TAU*i/8.))*thickness/size;
            float4 other=aux.sample(ns,uv+o);
            float dz=other.x-z;
            float delta=other.w!=ch.w&&other.w>=0.?1.:0.;
            float edge=ss(.018,.074,dz/max(.06,z));
            bool hairPair=(id>=2.&&id<12.&&other.w>=2.&&other.w<12.)||(id>=22.&&id<32.&&other.w>=22.&&other.w<32.);
            if(hairPair)delta*=ss(.001,.012,abs(dz)/z);
            float weight=max(delta*.92,edge*float(other.w>=0.));
            lines+=weight;
            if(id>0.&&id<40.)contour+=o*size/thickness*ss(.12,.66,dz);
            fold+=ss(.68,1.18,length(ch.yz-other.yz))*float(delta==0.);
            float4 occ=aux.sample(ns,uv+o*4.);
            ao+=ss(.003,.012,(z-occ.x)/z)*ss(.22,.04,(z-occ.x)/z);
        }
        float brush=id>0.?1.:.34*ss(34.,2.,z);
        float outline=ss(.3,2.15,lines)*brush;
        float crease=ss(.7,3.95,fold)*.19*brush;
        float3 c=col.rgb;
        float3 dark=float3(.029,.013,.075)+.087*c;
        float ink=max(crease,outline)*.91*u.option.z;
        c*=1.-ao*.021*brush;
        col.rgb=mix(c,dark,saturate(ink));
        // Keep a narrow rim on wide silhouettes where the outline would
        // otherwise mask the very last pixels of reflected sunlight.
        if(id>0.&&id<40.&&u.alt.w<.02){
            float distance=ss(3.1,8.6,2.*z/u.up.w);
            float2 light=float2(dot(u.sun.xyz,u.right.xyz),-dot(u.sun.xyz,u.up.xyz));
            float2 inward=float2(.5,.34)-uv;
            float2 towards=mix(light,inward,.37)+float2(.0001,-.166);
            float edge=ss(.48,2.34,dot(contour,normalize(towards)));
            float cold=saturate(u.high.w+.4*u.air.x+.18*float(id>=20.));
            float3 scattering=mix(float3(1.197,.746,.369),float3(.33,.821,1.17),cold);
            col.rgb=mix(col.rgb,scattering,.499*distance*edge*saturate(ink));
        }
    }
    if(u.air.x>.0&&z>2.){
        float4 fog=vapor.sample(sm,uv)*u.air.x;
        float k=ss(2.,7.,z);
        if(id>0.&&id<40.)k*=ss(6.,26.,z)*.56;
        if(id<0.)k*=ss(3.,16.,z);
        col.rgb=col.rgb*(1.-fog.a*k)+fog.xyz*k;
    }
    dst.write(col,pix);
}
kernel void lens(InputTex src [[texture(0)]],InputTex aux [[texture(1)]],OutputTex dst [[texture(2)]],
                 constant Uniforms& u [[buffer(0)]],uint2 pix [[thread_position_in_grid]]){
    float2 size=u.film.xy;
    float2 uv=(float2(pix)+.5)/size;
    float z=aux.read(pix).x,focus=u.front.w;
    float signedCoC=(z-focus)/max(.003,z);
    float radius=min(2.1,abs(signedCoC))*u.film.w*size.y/1080.;
    float3 col=src.read(pix).rgb;
    if(radius>.55){
        float weight=1.;
        float2 d=float2(.0,1);
        int count=radius>6.?32:16;
        float3 sum=col;
        for(int i=0;i<count;i++){
            float2 q=uv+d*sqrt((i+.5)/count)*radius/size;
            float depth=aux.sample(ns,q).x;
            float3 c=src.sample(sm,q).rgb;
            float w=1.-.99*ss(.03,.145,(z-depth)/z);
            if(z<focus)w=.7;
            w*=.88+.45*ss(.58,1.3,lum(c));
            sum+=c*w;weight+=w;
            d=float2(-.737369*d.x+.67549*d.y,-.67549*d.x-.737369*d.y);
        }
        col=mix(col,sum/weight,ss(.5,1.2,radius));
    }
    dst.write(float4(col,1.),pix);
}
kernel void bloom(InputTex src [[texture(0)]],OutputTex dst [[texture(1)]],
                  constant Uniforms& u [[buffer(0)]],uint2 pix [[thread_position_in_grid]]){
    float2 size=u.film.xy*.5;
    float2 uv=(float2(pix)+.5)/size;
    float3 c=src.sample(sm,uv).rgb;
    float y=max(lum(c),max(max(c.x,c.y),c.z)*.8);
    c*=ss(.49,1.09,y)*(.5+.8*saturate(y-.7));
    dst.write(float4(min(3.5,c*c),1),pix);
}
float3 halo(InputTex src,float2 uv,float2 size,float lev){
    float2 h=exp2(lev)*.72/size;
    return (src.sample(sm,uv+float2(-h.x,h.y),level(lev)).rgb+
            src.sample(sm,uv+float2(h.x,h.y),level(lev)).rgb+
            src.sample(sm,uv-float2(-h.x,h.y),level(lev)).rgb+
            src.sample(sm,uv-float2(h.x,h.y),level(lev)).rgb)*.25;
}
float3 filmcurve(float3 col){
    float3 bright=max(.0,col-.77);
    return min(.77,col)+.23*(1.-exp(-4.25*bright));
}
kernel void compose(InputTex src [[texture(0)]],InputTex glow [[texture(1)]],InputTex aux [[texture(2)]],OutputTex dst [[texture(3)]],
                    constant Uniforms& u [[buffer(0)]],uint2 pix [[thread_position_in_grid]]){
    float2 size=float2(dst.get_width(),dst.get_height());
    float2 uv=(float2(pix)+.5)/size;
    float2 xy=uv-.5;float2 d=uv-u.center.xy;
    float len=length(xy);
    float2 va=d*float2(size.x/size.y,1.);
    float2 shift=xy*u.fx.w*(.35+5.*len*len)/1080.;
    float3 col=src.sample(sm,uv).rgb;
    col.r=src.sample(sm,uv+shift).r;col.b=src.sample(sm,uv-shift).b;
    float z=aux.sample(ns,uv).x;
    if(u.center.z>.001){
        float3 streak=0;
        for(int i=0;i<12;i++)streak+=src.sample(sm,uv-d*(i+.4)*u.center.z*.09).rgb;
        col=mix(col,streak/12.,ss(.06,.63,length(va))*.85);
    }
    float lev=log2(u.film.y/1080.);
    float3 light=0.;
    for(int i=0;i<5;i++){
        float l=max(.0,lev+.55+i*1.38);
        light+=halo(glow,uv,u.film.xy*.5,l)*(.61-.055*i);
    }
    if(u.option.w>.0){
        float3 horizontal=0.;
        for(int i=-5;i<=5;i++)horizontal+=glow.sample(sm,uv+float2(.022*i,0.),level(max(0.,2.6+lev))).rgb*(1.-abs(i)*.13);
        light+=horizontal*float3(.13,.21,.32)*u.option.w;
    }
    float bright=max(max(col.r,col.g),col.b);
    float3 detail=1.-.66*ss(.63,1.24,bright)*smoothstep(.04,.67,light);
    col+=light*u.fx.x*detail;
    if(u.high.w>.0){
        float3 ray=rayUV(uv,u);
        float3 sun=u.sun.xyz;
        float t=u.clock.x;
        float h=ray.y*.5+.5;
        float s=0;
        for(int i=0;i<6;i++){
            float d=(.32+float(i))*min(z,13.)/6.;
            float3 p=u.eye.xyz+ray*d;
            float2 q=p.xz-p.y*sun.xz/sun.y+float2(.23,.06)*t;
            float density=pow(noise(q*.76+noise(q*.042)),4.);
            s+=density*.078;
        }
        col+=float3(.24,.92,1.23)*s*(.22+h)*u.high.w;
        float near=min(z/max(.28,dot(ray,u.front.xyz)),30.);
        float3 p=u.eye.xyz+ray*near;
        float2 q=1.35*(p.xz-p.y*sun.xz/sun.y)+p.y*.31;
        float caustics=ss(.13,.014,voronoi(q+fb(q*1.22+t*.47)+t*.14));
        float hitID=aux.sample(ns,uv).w;
        float surface=hitID>0.?.38:hitID<0.?.23:1.;
        col+=float3(.121,.53,.63)*caustics*ss(25.,5.,near)*.35*u.high.w*surface;
    }
    if(u.center.w>.001){
        float a=atan2(va.y,va.x)/TAU+.5;
        float m=length(va);
        float rnd=floor(u.clock.x*18.);
        float h1=noise(float2(a*446,rnd));
        float h2=noise(float2(a*1131,rnd+34.));
        float k=ss(.22,.99,m)*ss(.55,.98,h1*.69+h2*.31)*u.center.w;
        col=mix(col,float3(.95,.93,1.),k);
        col*=1.-.8*ss(.31,.88,m)*ss(.75,.93,h2)*u.center.w;
    }
    col*=u.shade.w*u.grade.rgb;
    col=mix(col,u.flash.rgb,saturate(u.flash.w));
    col*=1.-dot(xy,xy)*u.fx.z;
    col=tint(col,1.065);
    col=filmcurve(max(.0,col));
    col+=float3(.006,.008,.024)*(1.-ss(.06,.51,lum(col)));
    float grain=(hash21(float2(pix)+floor(u.clock.x*24.)*float2(3,117))-.5);
    col+=grain*u.fx.y;
    col*=u.grade.w;
    dst.write(float4(col,1),pix);
}
kernel void accumulate(texture2d<float,access::read> src [[texture(0)]],texture2d<float,access::read_write> dst [[texture(1)]],
                       constant Uniforms& u [[buffer(0)]],uint2 pix [[thread_position_in_grid]]){
    float4 c=src.read(pix);float4 a=u.weather.z<.5?float4(0):dst.read(pix);
    dst.write(a+c*c/u.weather.w,pix);
}
kernel void resolve(texture2d<float,access::read> src [[texture(0)]],OutputTex dst [[texture(1)]],
                    constant Uniforms& u [[buffer(0)]],uint2 pix [[thread_position_in_grid]]){
    dst.write(sqrt(src.read(pix)),pix);
}
