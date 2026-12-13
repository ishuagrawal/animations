// Periodic cellular noise for a volume. All of the octaves are tileable,
// permitting long camera moves without boundaries or changes of random seed.
float3 hashCell(float3 p){
    float3 a=fract(p*float3(.1031,.1030,.0973));
    a+=dot(a,a.yxz+33.33);
    return fract((a.xxy+a.yxx)*a.zyx);
}
float cell3(float3 p,float n){
    p*=n;
    float3 base=floor(p),f=fract(p);
    float d=2.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){
        float3 g=float3(i,j,k);
        float3 r=hashCell(fmod(base+g+n,n)+n);
        float3 x=g+.06+.88*r-f;
        d=min(d,dot(x,x));
    }
    return 1.-saturate(sqrt(d)*.93);
}
kernel void cellMap(texture3d<float,access::write> volume [[texture(0)]],
                    uint3 pix [[thread_position_in_grid]]){
    float3 q=(float3(pix)+.5)/volume.get_width();
    float4 a=float4(cell3(q,5.),cell3(q,9.),cell3(q,17.),cell3(q,31.));
    volume.write(a,pix);
}
constexpr sampler softVolume(coord::normalized,address::repeat,filter::linear);
typedef texture3d<float,access::sample> Volume;
float cumulus(float3 p,float t,float belt,Volume v,bool detail,float beat){
    float radius=length(p.xz);
    float distance=saturate((radius-6.)*.117);
    float birth=beat>=388.71&&beat<401.?ss(388.71,391.12,beat)*ss(401.,394.,beat):0.;
    float ring=0.,spiral=0.;
    if(birth>.001){
        float2 p2=p.xz-float2(-4.17,1.819);
        float dist=length(p2);
        float out=ss(391.,394.6,beat);
        float wall=exp(-.103*pow(abs(dist-(4.31+out*9.429)),2.));
        float eye=ss(13.,1.,dist);
        ring=birth*wall;
        spiral=atan2(p2.y,p2.x)*3.+dist*.69-t*2.79;
        p.y-=birth*(5.76*wall+.81*cos(spiral)*eye-4.27*out*eye);
        float turn=birth*ss(22.,.0,dist)*(.479+.919*out);
        p.xz+=float2(-p2.y,p2.x)*turn;
        distance=mix(distance,1.,saturate(birth*(eye+wall)));
    }
    if(distance<=.001)return 0.;
    float H=p.y-belt;
    float2 dir=normalize(p.xz+.01);
    float ridge=.33*(dir.x+.75*dir.y);
    float3 u=p*float3(.014,.018,.014)+float3(t*.0037,-t*.0011,.0034*t);
    float4 s=v.sample(softVolume,u);
    // Tall towers at the outside, with a lower rolling deck between them.
    float lane=.32+.68*ss(.07,.91,dir.x*dir.x+ridge*.37);
    float peak=7.47*lane*ss(12.,29.,radius)+ss(29.,64.,radius)*6.;
    float layer=ss(-22.,-7.,H)*ss(6.+peak,-7.,H-pow(s.x,1.53)*6.);
    float cloud=dot(s,float4(.55,.28,.119,.051));
    float mass=(cloud-.273)*layer+.316*layer-.422;
    mass+=ring*(.157+.067*cos(spiral));
    if(mass<-.12)return 0.;
    if(detail){
        float4 w=v.sample(softVolume,u*2.85+float3(t*.0014,t*.0031,.073));
        float ripples=dot(w,float4(.52,.266,.149,.065));
        mass+=(ripples-.52)*.192;
        mass+=.071*(v.sample(softVolume,u*8.78+.008*t).b-.51);
    }
    return distance*ss(-.082,.202,mass)*ss(102.,72.,radius);
}
// Front-to-back integration. Keep a smooth falloff where a cloud intersects
// the landscape and use several short transmittance probes toward the sun.
kernel void nimbus(texture2d<float,access::sample> depths [[texture(0)]],
                   Volume cells [[texture(1)]],
                   texture2d<float,access::write> vapor [[texture(2)]],
                   constant Uniforms& u [[buffer(0)]],uint2 pix [[thread_position_in_grid]]){
    float2 size=float2(vapor.get_width(),vapor.get_height());
    float2 uv=(float2(pix)+.5)/size;
    float4 id=depths.sample(ns,uv);
    float3 ray=rayUV(uv,u);
    float end=min(92.,id.x/max(.24,dot(ray,u.front.xyz)));
    float belt=u.air.y;
    float3 eye=u.eye.xyz;
    float t=u.clock.x;
    float3 sun=normalize(u.sun.xyz+float3(-.08,.655,.073));
    float sunward=saturate(dot(ray,u.sun.xyz));
    float storm=u.sky.w,dawn=u.air.w;
    float3 warm=mix(float3(1.363,.665,.368),float3(1.45,.993,.574),dawn);
    float3 rose=mix(float3(.704,.312,.454),float3(.82,.436,.48),dawn);
    float3 dark=mix(float3(.198,.158,.397),float3(.239,.233,.523),dawn);
    warm=mix(warm,float3(.494,.793,1.34),storm);
    rose=mix(rose,float3(.237,.347,.623),storm);
    dark=mix(dark,float3(.067,.106,.254),storm);
    float tint=pow(sunward,4.)*.59;
    float remain=1.;float3 c=0.;
    float j=hash21(float2(pix))*.35;
    float r=.64+j;
    float step=.661;
    if((ray.y>.006&&eye.y>belt+23.)||end<.81){
        vapor.write(float4(0.),pix);return;
    }
    if(eye.y>belt+23.&&ray.y<-.006)r=max(r,(belt+23.-eye.y)/ray.y);
    for(int i=0;i<47&&r<end&&remain>.013;i++){
        float3 p=eye+r*ray;
        float height=p.y-belt;
        if(height<22.&&height>-22.){
            float den=cumulus(p,t,belt,cells,true,u.clock.y);
            if(den>.002){
                float m=cumulus(p+sun*1.13,t,belt,cells,false,u.clock.y);
                float n=cumulus(p+sun*3.77,t,belt,cells,false,u.clock.y);
                float f=cumulus(p+sun*7.83,t,belt,cells,false,u.clock.y);
                float light=exp(-(m*.91+n*1.24+f*.71));
                float rim=ss(.51,.086,den)*ss(.52,.87,light);
                float band=.33*ss(.31,.36,light)+.162*ss(.68,.731,light)+.44*light;
                float lift=ss(-9.,11.,height);
                float3 col=mix(dark,rose,(.186+.67*band)*(.46+.68*lift)+tint*.18);
                col=mix(col,warm,saturate(band*.47+rim*.18+tint*.53)*(.61+lift*.39));
                col+=warm*(rim*.089+pow(sunward,18.)*.193)*(.54+.46*light);
                col=mix(col,mix(u.haze.xyz,u.low.xyz,.26),ss(33.,95.,r)*.61);
                if(u.clock.y>389.36&&u.clock.y<397.7){
                    // A descending leader lights the underside of the column,
                    // followed by a broader cold pulse as the ray breaches.
                    float q=u.clock.y;
                    float3 dif=p-float3(-4.17,belt+max(0.,q-391.)*3.,1.819);
                    float jolt=ss(389.36,391.,q)*ss(391.931,391.24,q);
                    float pulse=ss(391.315,392.807,q)*ss(397.7,393.06,q);
                    float fall=exp(-.019*dot(dif,dif));
                    float flicker=.79+.21*cos(61.*q);
                    float halo=exp(-.006*dot(dif,dif));
                    float calm=ss(389.36,391.25,q)*ss(396.96,393.6,q);
                    float3 spun=mix(float3(.081,.098,.283),float3(.193,.438,.627),lift*band);
                    col=mix(col,spun,calm*halo*.921);
                    col+=float3(.106,.417,.931)*fall*flicker*(.87*jolt+.593*pulse);
                }
                float alpha=1.-exp(-u.air.z*den*min(step,end-r));
                c+=col*(remain*alpha);
                remain*=1.-alpha;
            }
        }
        r+=step;
        step=min(3.4,step*1.055);
    }
    vapor.write(float4(c,1.-remain),pix);
}
