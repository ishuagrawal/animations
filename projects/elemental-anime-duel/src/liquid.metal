// Thin surface transport. The opaque set seen through the liquid is
// captured separately for the eye and for the reflected eye. UVs in foam
// stay in the liquid's rest space through the expansion and breakup.
fragment Output caustic(Payload in [[stage_in]],constant Uniforms& u [[buffer(1)]],
     depth2d<float> map [[texture(0)]],texture2d<float> mirror [[texture(1)]],
     texture2d<float> background [[texture(2)]],texture2d<float> range [[texture(3)]]) {
    float3 p=in.world;
    if(u.film.z==1.&&dot(p,u.plane.xyz)<u.plane.w-.002)discard_fragment();
    int mat=int(in.style.x+.1);
    float2 uv=in.pos.xy/u.film.xy;
    float2 full=u.film.xy/float2(background.get_width(),background.get_height());
    float3 toEye=u.eye.xyz-p;
    float d=dot(-toEye,u.front.xyz);
    float3 v=normalize(toEye),n=normalize(in.n+float3(1.e-8));
    if(dot(n,v)<0.)n=-n;
    float t=u.weather.x;
    float mask=in.q.z;
    float r=in.q.w;
    float spray=0.,micro=0.,lightFoam=0.;
    float3 tint=in.tint.rgb;
    if(mat==SPUME){
        // Bilinear screen footprint for droplets beyond the mesh threshold.
        float2 xy=in.q.xy*2.-1.;
        float l=dot(xy,xy);if(l>1.)discard_fragment();
        float3 edge=u.right.xyz*xy.x+u.up.xyz*xy.y;
        n=normalize(edge+v*sqrt(1.-l));
        lightFoam=saturate(mask);
    }
    if(mat==MENISCUS){
        // Material coordinates move with the separating sheet, keeping the
        // thinner streaks and perforations from swimming in world space.
        float2 s=in.q.xy*float2(10.5,4.1);
        float k=fb(s+float2(r,-.17*t));
        float m=fb(s*2.56+float2(1.38*k,.86*k+r-.19*t));
        float2 p2=s*float2(5.83,3.31)+m*1.43+k*1.26;
        float bubbles=voronoi(p2+r);
        float z=fb(p2*1.41+r);
        float wear=mask+.361*(k-.5)+.477*(m-.5)+.262*(z-.5);
        if(wear>1.183)discard_fragment();
        spray=ss(.523,.807,wear)*ss(.34,.61,m*.413+z*.587);
        micro=ss(.042,.013,bubbles)*ss(.53,.84,wear);
        lightFoam=ss(.78,1.,wear)*.74+ss(1.03,1.17,wear)*.89;
        // Small-scale facets live on top of the analytic surface normals.
        float3 move=float3(.89*k+.11*z-.49,m-.51,z-.51);
        n=normalize(n+move*(.215+.234*ss(.4,.96,mask)));
        if(dot(n,v)<0)n=-n;
        r=in.tint.w;
    }
    if(mat==JET){
        // Circumferential and longitudinal material coordinates keep the
        // caustic streaks attached to the moving and rotating stream.
        float a=TAU*(in.q.x+.37*t+1.93*in.q.y);
        float y=in.q.y-.119*t;
        float3 phase=float3(cos(a),sin(a),y*6.73);
        float large=noise3(phase*2.61);
        float fine=noise3(phase*6.94+large*1.21);
        float pit=noise3(phase*13.66+.7*fine);
        float3 ripple=float3(large,fine,pit)-.5;
        n=normalize(n+ripple*(.13+.16*mask));
        if(dot(n,v)<0)n=-n;
        float oxygen=mask+.381*ripple.y+.29*ripple.x+.271*ripple.z;
        lightFoam=.264*ss(.6,.87,oxygen);
        spray=ss(.71,.961,oxygen);
        micro=ss(.711,.897,pit)*ss(.413,.761,oxygen);
        tint+=float3(.116,.627,.773)*ss(.644,.877,.76*large+.24*fine);
    }
    if(mat==POUR){
        float k=in.q.x;
        float3 uvw=(p+float3(0.,-2.7*k,0.))*float3(3.,2.1,3.);
        float ripple=noise3(uvw+float3(.9*k,.13,.97));
        float swell=noise3(uvw*2.67+float3(-k,k,k));
        float detail=noise3(uvw*6.4+float3(13.,-.71*k,7.6));
        n=normalize(n+float3(ripple-.5,swell-.5,detail-.5)*.123);
        if(dot(n,v)<0)n=-n;
        float oxygen=mask+.441*(detail-.5)+.35*(swell-.5)+.147*(ripple-.5);
        spray=ss(.597,.873,oxygen)*.88;
        micro=ss(.426,.813,mask)*ss(.67,.811,detail);
        lightFoam=ss(.54,.994,oxygen)*.681;
    }
    float edge=1.-saturate(dot(n,v));
    float schlick=.024+.943*pow(edge,4.37);
    float3 refl=reflect(-v,n);
    float3 bend=refract(-v,n,.75);
    // Reject refraction that would pull a nearer silhouette over the water.
    float lens=clamp(r*(1.21+.71*edge),.00027,.392);
    // For the fire caught inside the drop, the ray only travels to
    // the centre. A full background sample would extinguish the core.
    float seed=mat==RAIN?saturate(-mask):0.;
    lens=mix(lens,r*.347,seed);
    float2 uvr=project(p+bend*lens,u);
    float2 off=uvr-uv;
    float distance=range.sample(ns,uvr*full).x;
    off*=ss(-.01,.01,distance-d);
    float chroma=.054;
    float3 raw=float3(background.sample(sm,full*saturate(uv+off*(1.-chroma))).r,
                      background.sample(sm,full*saturate(uv+off)).g,
                      background.sample(sm,full*saturate(uv+off*(1.+chroma))).b);
    
    float3 absorb=exp(-r*float3(5.5,2.13,.731));
    float3 transmit=raw*absorb+tint*(1.-absorb);
    if(mat==JET){
        transmit=mix(transmit,tint,.076);
        transmit+=float3(.013,.196,.371)*ss(.11,.61,edge);
    }
    if(mat==RAIN)transmit=mix(transmit,tint,.143);
    if(mat==PRISMICE){
        // Thin parallel inclusions sit on different planes inside the ice.
        // The shader tracks a facet through tumbling and fragmentation.
        float2 s=2.71*in.q.xy+mask;
        float k=fb(s*1.3);
        float fibre=fb(float2(s.x+s.y*.37,s.y*.157)*7.3+k);
        float dust=voronoi(s*7.1+k);
        float fractures=ss(.011,.0,dust)*ss(.54,.79,k);
        float frost=ss(.59,.83,fibre);
        float glisten=saturate(edge*edge+.09);
        transmit=mix(transmit,tint,.384);
        transmit+=float3(.034,.143,.291)*(.391+1.06*frost+.48*glisten);
        transmit+=float3(.46,.87,.96)*(fractures*.717+.12*ss(.59,.631,fibre));
        transmit+=.19*float3(.817,.32,.46)*ss(.74,.967,sin(k*14.+refl.x*4.));
    }
    // Sample the upper hemisphere against the same sky and the lower
    // hemisphere against a short reflected ray across the arena floor.
    float3 horizon=mix(u.sea.xyz,u.haze.xyz,.33);
    float3 sky=mix(horizon,skyColor(refl,u),ss(-.23,.36,refl.y));
    if(u.film.z==0.&&u.cloud.w>0.){
        float2 at=project(p+.91*refl,u);
        float fall=ss(.0,.12,min(min(at.x,at.y),min(1.-at.x,1.-at.y)));
        float3 low=mirror.sample(sm,at).rgb;
        sky=mix(sky,low*(.861+.23*refl.y),fall*ss(.23,-.43,refl.y));
    }
    float vis=visibility(p,n,u,map);
    Illum energy=nearLights(p,n,v,u);
    float3 source=mix(u.low.xyz,float3(1.4,1.13,.94),.57);
    float bright=dot(refl,u.sun.xyz);
    float sun=ss(.861,.979,bright)*.37+ss(.975,.996,bright)*1.39;
    float edgeKey=dot(n,normalize(u.key.xyz+v));
    float specular=ss(.89,.966,edgeKey)*.29+ss(.968,.989,edgeKey)*.56+ss(.99,.998,edgeKey)*1.41;
    float3 white=float3(.913,1.139,1.241);
    float3 c=mix(transmit,sky,.164+.783*schlick);
    c+=source*sun+white*specular*(.41+.59*vis);
    c+=energy.hot*.743+energy.scatter*(.053+.136*ss(.71,.99,edge));
    c+=tint*(.176+.39*ss(.26,.81,-n.y))*(1.-schlick);
    c+=white*(.311*ss(.61,.74,edge)+.36*ss(.91,.967,edge));
    float sheen=ss(.26,.33,refl.y)*ss(.54,.42,refl.y)+ss(-.53,-.58,refl.y)*ss(-.686,-.637,refl.y);
    c+=float3(.17,.36,.51)*sheen;
    float3 froth=mix(float3(.41,.731,.944),white,.28+.69*ss(-.22,.74,n.y));
    froth+=energy.diffuse*.571+energy.hot*.36+sky*.079;
    c=mix(c,froth,saturate(lightFoam+spray*.671+micro*.527));
    c+=white*.316*ss(.87,1.1,lightFoam);
    if(mat==JET){
        float3 gel=mix(raw*float3(.467,.873,1.),sky,.21+.693*schlick);
        gel+=tint*(.131+.442*ss(.13,.58,edge)+.18*ss(.19,.84,-n.y));
        gel+=white*(specular*.91+.26*sheen+.673*ss(.66,.83,edge));
        gel+=source*sun+.31*energy.hot;
        gel=mix(gel,froth,saturate(lightFoam+spray*.853+micro*.443));
        c=mix(c,gel,.866);
    }
    if(mat==MENISCUS&&mask<.51)c=mix(background.sample(sm,uv*full).rgb,c,saturate(.186+mask+.23*r));
    if(seed>0.){
        float3 body=raw*float3(1.057,.943,.941);
        float3 deep=float3(.021,.333,.861);
        float internal=ss(.089,.49,edge);
        float3 water=mix(body,deep,.081+.436*internal);
        water=mix(water,sky,.031+schlick*.521);
        water+=float3(.046,.36,.67)*ss(.0,.891,edge);
        water+=float3(.071,.261,.319)*ss(.31,.91,-n.y);
        water+=white*(.123*sun+specular*.349+.249*sheen+.79*ss(.59,.87,edge));
        c=mix(c,water,seed);
    }
    if(mat==SPUME)c+=float3(.17,.29,.36)*(.47+lightFoam);
    if(d>2.5)c=haze(c,p,d,u);
    return {float4(max(0.,c),1.),float4(d,dot(n,u.right.xyz),dot(n,u.up.xyz),-1.)};
}
