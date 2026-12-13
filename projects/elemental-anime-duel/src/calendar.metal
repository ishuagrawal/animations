// A fired enamel dial with beaten gold, tiny cut indices and two chasing
// waves. All marks are local to a keystone, including after its release.
float cutline(float d,float w,float px){
    return ss(w+px,w-px,abs(d));
}
float3 dialFace(float2 uv,float tile,float glow,float3 p,float3 n,float3 v,
                float3 state,float vis,constant Uniforms& u){
    float b=u.clock.y;
    float2 delta=(uv-.5)*float2(4.033,4.99);
    float2 st=delta;
    float2 q=delta;
    q.x*=1.+delta.y/18.;
    float az=atan2(q.y,q.x)/TAU+.5;
    float r=length(q);
    float px=max(.00031,.69*length(fwidth(st)));
    float detail=ss(.072,.007,px);
    float2 rock=st+tile*float2(2.5,.317);
    float coarse=fb(rock*1.21);
    float vein=fb(rock*float2(4.11,3.27)+coarse*1.79);
    float fine=noise(rock*116.+17.*coarse);
    float gouge=ss(.491,.483,vein+.213*coarse)-ss(.459,.451,vein+.213*coarse);
    float grit=.51*coarse+.31*vein+.18*fine;
    float2 edge=float2(2.016,2.495)-abs(st);
    float d=min(edge.x,edge.y);
    float3 slate=mix(float3(.037,.056,.127),float3(.113,.213,.377),coarse);
    float3 glaze=mix(float3(.073,.246,.331),float3(.197,.429,.514),vein);
    float3 red=mix(float3(.297,.047,.113),float3(.587,.103,.049),coarse);
    float3 ivory=mix(float3(.444,.451,.589),float3(.711,.641,.611),coarse);
    float3 electrum=float3(1.037,.589,.217);
    float3 base=mix(slate,ivory,ss(1.831,1.804,r)*.473);
    float side=abs(st.y);
    // The inner and outer tracks carry differing amounts of wear.
    base=mix(base,glaze,ss(1.617,1.636,side));
    base=mix(base,slate*.63,ss(1.961,1.986,side));
    base=mix(base,red,ss(2.267,2.296,side));
    float hairline=.0;
    float leaf=0.,insetLight=0.;
    float4 bands=abs(side-float4(1.627,1.934,2.014,2.26));
    leaf+=cutline(min(min(bands.x,bands.y),min(bands.z,bands.w)),.021,px);
    hairline+=cutline(abs(side-1.781)-.102,.008,px);
    float wave=seigaiha(float2(uv.x*17.,side*7.8)+.211);
    hairline+=wave*.747*ss(.14,.122,abs(side-1.781));
    float2 tooth=float2(fract(uv.x*36.)-.5,abs(side-2.133));
    float longTick=ss(.17,.127,abs(fract(uv.x*9.-.125)-.5));
    leaf+=cutline(tooth.x,.057+.04*longTick,px*8.91)*ss(.079+.04*longTick,.061+.04*longTick,tooth.y);
    insetLight+=cutline(side-2.31,.012,px)+cutline(side-1.979,.009,px);
    float border=min(edge.x,.911*edge.y);
    leaf+=cutline(border-.048,.023,px)+cutline(border-.147,.0087,px);
    // A brass astrolabe surrounds a split sun and moon. Copper arcs
    // share one centre with the boss rivets around the twelve divisions.
    float sector=abs(fract(az*12.+.5)-.5);
    float filigree=abs(fract(az*24.)-.5);
    float petal=sqrt(max(0.,1.-sq(2.*sector)));
    float tip=.877+.691*pow(saturate(petal),4.);
    float r0=.573+petal*.59;
    float core=ss(.661,.633,r);
    float annulus=ss(1.594,1.572,r)*ss(.47,.519,r);
    float merlon=ss(tip+px,tip-px,r);
    float sideLight=ss(.02,-.02,st.x);
    float3 dye=mix(glaze,red,sideLight);
    float3 disc=mix(glaze*.81,red,ss(-.041,.041,.27*sin(3.97*q.y)-q.x));
    base=mix(base,slate*.741,annulus);
    base=mix(base,mix(dye,ivory,.197),merlon*annulus);
    base=mix(base,disc,core);
    float moon=ss(.336,.32,r)*ss(.299,.314,length(q-float2(.16,.063)));
    leaf+=moon+cutline(r-.383,.011,px);
    leaf+=cutline(r-.65,.027,px)+cutline(r-.547,.013,px);
    leaf+=cutline(r-1.58,.017,px)+cutline(r-1.546,.006,px)*detail;
    leaf+=cutline(tip-r,.021,px)*annulus;
    hairline+=cutline(r0-r,.0091,px)*annulus;
    hairline+=cutline(r-(.747+.14*petal),.008,px)*annulus;
    hairline+=cutline(az*12.-floor(az*12.+.5),.011,px/.28)*ss(.751,.816,r)*merlon;
    float x=filigree*(TAU/24.)*r;
    float jewel=length(float2(x,r-1.359));
    leaf+=cutline(jewel-.071,.014,px);
    insetLight+=ss(.046+px,.036-px,jewel);
    insetLight+=cutline(r-.617,.009,px)+cutline(r-1.506,.008,px)*ss(.476,.343,sector);
    float rim=ss(.196,.143,d);
    base*=.921+.276*grit-.122*gouge-.127*rim;
    float streak=abs(fract(st.x*2.714+.077*st.y+.041*vein)-.5);
    base*=1.-.176*cutline(streak,.004,px)*detail;
    float3 ray=reflect(-v,n);
    float sheen=ss(.58,.90,dot(ray,normalize(u.key.xyz)));
    float calcine=abs(vein-.433)-coarse*.176+.14*fine;
    float inlay=saturate(leaf+.97*hairline*detail);
    float bright=.927+.191*grit-.211*ss(.026,.0,calcine)+.371*sheen;
    float patina=ss(.74,.953,coarse+.136*vein+.011*fine);
    base=mix(base,electrum*bright,inlay*(.92-.391*patina));
    base+=inlay*(.173+.081*detail)*ss(.19,.044,abs(vein-.5));
    base*=.61+.39*ss(0.,.028,d);
    float3 shadow=mix(u.shade.xyz*float3(.636,.621,.82),u.ambient.xyz,ss(.061,.813,vis)*.844+.123);
    float ao=1.;
    float3 ambient=0.;
    for(int i=0;i<4;i++){
        float3 dv=p-u.foot[i].xyz;
        float a=ss(.276,.014,length(dv.xz))*ss(.37,.01,abs(dv.y));
        ao*=1.-.663*a;
    }
    for(int j=0;j<2;j++){
        float3 dv=p-u.roots[j].xyz;
        float a=exp(-dot(dv.xz,dv.xz)*1.49-max(.0,-dv.y-.64)*2.);
        ao*=1.-.29*a;
        ambient+=a*(j==0?u.fire.xyz:u.ice.xyz)*.119;
    }
    float grazing=pow(1.-saturate(dot(n,v)),3.);
    float3 raised=base*shadow*(.799+.313*dot(n,u.key.xyz))*ao + ambient;
    raised+=vis*sheen*sheen*(.086+.241*inlay)*float3(.864,.721,.427);
    raised+=mix(u.low.xyz,u.high.xyz,ss(.08,.66,ray.y))*grazing*.211;
    float3 aqua=float3(.037,1.223,1.721);
    float3 fire=float3(1.69,.547,.06);
    float3 path=mix(aqua,fire,ss(-.1,.1,sideLight-.5));
    float spin=ss(.611,.972,cos(TAU*(2.*az-u.clock.x*1.413)));
    raised+=path*insetLight*(.237+glow*(.84+.593*spin))*ao;
    raised+=electrum*state.x*(.43+.373*inlay)*(.331+.894*ss(.17,.0,abs(vein-.5)));
    if(state.y>.0001){
        float2 v=q*1.781+float2(tile,.186);
        float cleft=voronoi(v+.07*vein+.13*coarse+.026*noise(v*14.53));
        float2 origin=float2(-1.134,.437);
        float delta=length(q-origin+float2(tile*4.039,.0));
        float mask=ss(.0,.454,state.y-.487*grit-.066*vein)*ss(1.1,0.,delta);
        float edge=ss(.273,.02,cleft)*mask;
        float hollow=ss(.039+px,.021-px,cleft)*mask;
        raised*=1.-.761*hollow;
        raised+=float3(1.71,.364,.017)*edge*(.281+.361*state.z);
        raised+=float3(1.71,.923,.174)*hollow*(.36+.61*state.z);
    }
    float whorl=ss(435.49,436.62,b)*ss(438.71,437.61,b);
    float center=ss(2.517,1.169,length(float2(q.x+tile*4.036,q.y)));
    float part=ss(452.1,452.77,b)*ss(455.73,454.07,b);
    float fly=ss(458.9,459.57,b)*ss(463.76,461.77,b);
    return raised*(1.-center*(.562*whorl+.321*part))*(1.-.41*fly);
}
