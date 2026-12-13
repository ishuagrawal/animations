struct Payload {
    float4 pos [[position]];
    float3 world;
    float3 n;
    float4 tint;
    float4 q;
    float2 style [[flat]];
};
struct Output {float4 col [[color(0)]];float4 aux [[color(1)]];};
struct ScreenPos {float4 pos [[position]];};
vertex ScreenPos panorama(uint id [[vertex_id]]){
    float2 uv=float2((id<<1u)&2u,id&2u);
    return {float4(uv*2.-1.,.0,1.)};
}
fragment Output skyscape(ScreenPos in [[stage_in]],constant Uniforms& u [[buffer(1)]]){
    float2 uv=in.pos.xy/u.film.xy;float3 d=rayUV(uv,u);
    float3 color=skyColor(d,u);
    if(u.plate.w>0.)color=mix(color,impactPlate(uv,u),u.plate.w);
    return {float4(color,1),float4(2000.,0.,0.,0.)};
}
float3 shadowPos(float3 p,constant Uniforms &u){
    float3 v=p-u.orthoO.xyz;
    return float3(dot(v,u.orthoX.xyz),dot(v,u.orthoY.xyz),.5+dot(v,u.orthoZ.xyz));
}
void unlockMeridian(thread Vertex& v,constant Uniforms& u){
    if(v.c.w!=-713.)return;
    v.c.w=0.;
    if(u.clock.y<=496.914)return;
    float theta=-.617*ss(496.914,499.816,u.clock.y);
    v.p.xz=rot2(v.p.xz,theta);
    v.n.xz=rot2(v.n.xz,theta);
}
vertex float4 occluder(const device Vertex* v [[buffer(0)]],constant Uniforms& u [[buffer(1)]],uint id [[vertex_id]]){
    Vertex a=v[id];unlockMeridian(a,u);
    return float4(shadowPos(a.p.xyz,u),1.);
}
vertex Payload perspective(const device Vertex* v [[buffer(0)]],constant Uniforms& u [[buffer(1)]],uint id [[vertex_id]]){
    Vertex a=v[id];unlockMeridian(a,u);
    float3 world=a.p.xyz;
    float3 p=world-u.eye.xyz;
    float d=dot(p,u.front.xyz);
    float2 xy=float2(dot(p,u.right.xyz)*u.right.w,dot(p,u.up.xyz)*u.up.w)+u.option.xy*d;
    Payload o;
    o.pos=float4(xy,u.eye.w,d);
    o.world=world;o.n=a.n.xyz;o.tint=float4(a.c.xyz,a.n.w);o.q=a.q;
    o.style=float2(a.p.w,a.c.w);
    return o;
}
float visibility(float3 p,float3 n,constant Uniforms& u,depth2d<float> map,bool fine=false){
    if(u.low.w<.5)return 1.;
    float3 coord=shadowPos(p+n*.00063*u.orthoO.w,u);
    float f=ss(.998,.85,max(abs(coord.x),abs(coord.y)));
    if(f<=0||coord.z<=.0||coord.z>1.)return 1.;
    float2 st=coord.xy*float2(.5,-.5)+.5;
    constexpr sampler cmp(coord::normalized,filter::linear,address::clamp_to_edge,compare_func::less_equal);
    float value=0;
    if(fine){
        // Filter a moving five-texel penumbra using nine hardware
        // comparisons. Phase follows the projection at subtexel precision.
        float size=float(map.get_width());
        float2 pixel=st*size-.5;
        float2 phase=fract(pixel);
        float2 anchor=floor(pixel)+.5;
        float2 w[3]={4.-3.*phase,float2(7.),1.+3.*phase};
        float2 tap[3]={anchor-2.+(3.-2.*phase)/w[0],
                       anchor+(3.+phase)/7.,anchor+2.+phase/w[2]};
        for(int y=0;y<3;y++)for(int x=0;x<3;x++){
            float2 uv=float2(tap[x].x,tap[y].y)/size;
            value+=w[x].x*w[y].y*map.sample_compare(cmp,uv,coord.z-.000167);
        }
        return mix(1.,value/144.,f);
    }
    for(int i=0;i<4;i++){
        float2 o=float2(i%2,i/2)-.5;
        value+=map.sample_compare(cmp,st+o*(1.54/map.get_width()),coord.z-.000155);
    }
    return mix(1.,value*.25,f);
}
struct Illum {float3 diffuse,hot,scatter;};
Illum nearLights(float3 p,float3 n,float3 v,constant Uniforms& u){
    float3 c=0,hot=0,h=0;
    for(int i=0;i<8;i++){
        SunLight l=u.lights[i];if(l.color.w<=0.)continue;
        float3 d=l.pos.xyz-p;
        float dist=dot(d,d)/sq(l.pos.w);
        if(dist>6.25)continue;
        float3 lv=normalize(d+float3(.000001));
        float3 energy=l.color.rgb*(l.color.w*ss(6.25,1.,dist)/(.55+dist*3.3));
        float nd=dot(n,lv);
        c+=energy*(.06+.26*saturate(nd)+.56*ss(.22,.31,nd));
        float fres=1.-saturate(dot(n,v));
        hot+=energy*(smoothstep(.64,.94,dot(n,normalize(lv+v)))*.56+.8*sq(fres)*ss(-.15,.53,nd));
        h+=energy;
    }
    return {c,hot,h};
}
float3 water(float3 p,float3 v,float3 macro,float2 uv,float depth,float vis,constant Uniforms& u,texture2d<float> mirror){
    float t=u.weather.x;
    float2 q=p.xz*.82;
    float d=fb(q*float2(2.,4.)+float2(t*.31,t*.17))-.5;
    float s=fb(q*float2(4.,13.)+d*1.9-float2(t*.48,0.))-.5;
    float2 st=float2(d,s*.62+d*.5);
    float r=0;float contact=1.;
    for(int i=0;i<4;i++){
        float3 foot=u.foot[i].xyz;
        float l=length(p.xz-foot.xz);
        float wet=ss(.32,.035,abs(foot.y-u.ice.w));
        contact*=1.-.71*exp(-l*l*19.)*wet;
        float radius=l+.035*d+.043*s;
        float cap=sin(radius*46.-t*9.4+.91*d)+.32*sin(radius*61.7-t*15.+1.1*s);
        r+=cap*wet*exp(-l*3.7)*(.701+.39*d+.247*s);
    }
    for(int i=0;i<2;i++){
        float3 a=p-u.roots[i].xyz;
        float k=exp(-dot(a.xz,a.xz)*2.-.76*max(0.,-a.y-.7));
        contact*=1.-.49*k;
    }
    st+=r*.43;
    float3 wide=macro.y>0.?macro:-macro;
    if(abs(wide.y)<.26)wide=float3(0,1,0);
    st+=wide.xz*1.79;
    float head=0.,aerate=0.;
    for(int i=0;i<12;i++){
        float4 impulse=u.surge[i];
        float size=abs(impulse.w);
        if(size<.001)break;
        float2 rel=p.xz-impulse.xy;
        float dist=length(rel);
        float2 x=rel/max(.0001,dist);
        float paper=d*.213+s*.117;
        if(impulse.w<0){
            float a=impulse.z;
            float y=6.93*a/(1.+.081*a)-dist;
            float q=y+paper*.51;
            float gain=ss(.006,.29,a)*ss(3.18,1.12,a);
            float wake=ss(-.497,.46,q)*ss(5.87,1.2,q)*gain;
            float ruffle=cos(q*13.+d*2.49)*wake;
            st+=x*(ruffle*.446+sin(y*9.51+paper)*wake*.244);
            head+=wake*ss(.14,.69,ruffle)*ss(.11,.81,.37+d*2.41);
            float scatter=ss(.31,1.23,a)*ss(2.69,1.67,a)*ss(9.4,2.7,dist);
            float2 cell=p.xz*2.13;
            float2 pt=floor(cell);
            float value=hash21(pt);
            float age=a-.44-.99*value;
            float len=length(fract(cell)-.5);
            float k=ss(.0,.04,age)*ss(.45,.063,age);
            float circle=len-age*1.6;
            st+=k*scatter*normalize(fract(cell)-.5001)*ss(.081,.011,abs(circle))*.54;
            head+=k*scatter*ss(.054,.011,abs(circle))*.46;
        }else{
            float scale=sqrt(size);
            float a=impulse.z/(.621*scale+.076);
            float front=size*(.105+2.43*(sqrt(.11+a)-.332));
            float gap=(front-dist)/(.117+size*.834)+paper*.113;
            float k=ss(.0,.116,a)*ss(2.393,.497,a);
            float crest=k*ss(-.21,.137,gap)*ss(1.43,.137,gap);
            float q=cos(gap*(21.719+3.*gap)+.613*s);
            st+=x*crest*(1.+q)*.893;
            head+=ss(.23,.87,q)*crest*.721;
            aerate+=ss(.721,.01,dist/size)*ss(.57,.06,a);
        }
    }
    float3 normal=normalize(float3(st.x*.23,1.,st.y*.31));
    float3 refl=reflect(-v,normal);
    float3 mir=u.sea.rgb;
    if(u.cloud.w>0.){
        float2 suv=uv+st*float2(.013,.041)*mix(.45,1.,ss(.0,5.,depth));
        mir=mirror.sample(sm,suv).rgb;
        mir=mix(mir,u.haze.xyz,ss(.96,1.1,suv.y)*.27);
    }else mir=mix(u.high.xyz,u.haze.xyz,.4+.3*d);
    float F=pow(1.-abs(v.y),3.);
    float3 col=mix(u.sea.rgb,mir*float3(.83,.92,1.),.38+.47*F);
    float2 tile=p.xz*.94;
    float2 grid=abs(fract(tile)-.5);
    float grout=ss(.475,.499,max(grid.x,grid.y));
    float sc=fb(tile*4.);
    col+=float3(.04,.075,.10)*(sc-.3)*1.7;
    col=mix(col,col*.66,grout*ss(15.,5.,depth)*(1.-F));
    float spec=saturate(dot(u.sun.xyz,refl));
    col+=float3(1.1,.57,.29)*ss(.96,.997,spec)*ss(-.04,.19,s)*.78;
    col*=mix(.69,1.,vis)*contact;
    for(int i=0;i<8;i++){
        SunLight l=u.lights[i];if(l.color.w<=0.)continue;
        float3 w=l.pos.xyz-p;
        float dl=length(w)/l.pos.w;
        float power=l.color.w/(1.+dl*dl*4.);
        float hl=pow(saturate(dot(refl,normalize(w))),16.);
        col+=l.color.xyz*power*(.23+hl*.57)*(.89+st.y);
    }
    if(head>.01||aerate>.01){
        float spray=fb(13.*q+float2(.917*t,2.86*t));
        float whitecap=ss(.32,.981,head*(spray+.27)+aerate*spray);
        col+=float3(.68,.818,1.13)*(.49*whitecap+.067*head);
        col+=float3(.257,.534,.699)*(.47*ss(.49,.83,head)*ss(.93,.42,spray));
    }
    col+=float3(.21,.59,.71)*(.224*ss(.16,.53,r)+.29*ss(.26,.36,s));
    return col;
}
float3 energyFX(float2 st,float2 param,float3 c,int mat,constant Uniforms& u,thread float& ink){
    float t=u.weather.x;
    float z=param.x;
    if(mat==STREAM){
        // Long, nearly parallel bands in the water; independent whitecap ridges.
        float2 uv=st*float2(5,4.1)+float2(param.y*67.,param.y*31.-t*2.7);
        float n=fb(uv);
        float n2=fb(uv*float2(2.2,1.1)+n*2.);
        float m=st.x+.31*(n-.5)+.086*(n2-.5);
        float k=min(m,1.-m);
        float edge=(.055+.068*st.y);
        if(k<edge-.051||min(st.x,1.-st.x)<.018)discard_fragment();
        float foam=ss(.032,.011,abs(k-edge-.023))+.78*ss(.068,.062,abs(m-.63+n*.28));
        float crest=ss(.58,.62,.3*n+.7*n2)*ss(.49,.18,k);
        float bands=ss(.40,.44,fract(m*4.+n*1.9+st.y*1.67));
        c=mix(float3(.047,.019,.29),float3(.035,.193,.81),ss(-.03,.006,k-edge));
        c=mix(c,float3(.016,.57,1.17),ss(.071,.096,k-edge+.046*bands));
        c=mix(c,float3(.061,.94,1.16),ss(.195,.22,k-edge+.21*n2-.06));
        c=mix(c,float3(.90,1.27,1.37),saturate(foam+crest));
    }else if(mat==POWER){
        float v=st.y;
        float m=st.x;
        float wt=param.y;
        float seed=wt*12.;
        float2 uv=float2(m*4.2,v*9.-t*3.7+seed);
        float broad=fb(uv*float2(.75,.56)+seed);
        float small=fb(uv*float2(2.,1.43)+broad*2.);
        float edge=m+.39*(broad-.5)+.24*(small-.5);
        float taper=ss(.0,.48,v);
        float shape=1.-abs(edge*2.-1.);
        if(shape<.39*taper-.12||min(m,1.-m)<.021*taper) discard_fragment();
        float band=shape-.326*taper;
        float wh=ss(.71,.734,band+.15*small);
        float mid=ss(.36,.387,band+.245*small);
        float dark=ss(-.03,.055,band+.12*broad);
        float shine=ss(.053,.024,abs(band-.57+.14*small));
        if(z<0){
            c=mix(float3(.14,.027,.24),float3(.19,.19,.91),dark);
            c=mix(c,float3(.022,.77,1.32),mid);
            c=mix(c,float3(.70,1.31,1.51),max(wh,shine));
        }else{
            c=mix(float3(.22,.015,.14),float3(.98,.025,.084),dark);
            c=mix(c,float3(1.19,.26,.015),mid);
            c=mix(c,float3(1.38,.76,.059),max(wh,shine));
        }
        c=mix(c,float3(1.61,1.31,.87),ss(.87,.90,band+.125*broad)*.89);
        c*=.73+.27*abs(z);
    }else if(mat==FOAM){
        float n=fb(st*float2(4,16)-float2(.7,t)*2.1);
        if(n<.23+.51*abs(st.x-.5))discard_fragment();
        c*=.48+.75*ss(.4,.55,n);
    }
    return c;
}
float3 iris(float3 sclera,float2 p,float cold,float flare,float gx,constant Uniforms& u){
    float r=length(p);
    float aa=clamp(fwidth(r)*.64,.008,.047);
    float detail=ss(.093,.022,aa);
    if(r>1.+aa)return sclera;
    float phi=atan2(p.y,p.x);
    bool ice=cold<0.;
    float2 parallax=float2(gx-.5,abs(cold)-1.5);
    float charge=saturate(flare);
    float3 midnight=ice?float3(.024,.043,.146):float3(.137,.016,.067);
    float3 heart=ice?float3(.037,.314,.669):float3(.807,.163,.021);
    float3 bottom=ice?float3(.125,1.073,1.19):float3(1.28,.744,.079);
    float3 opal=ice?float3(.63,1.37,1.41):float3(1.61,1.11,.46);
    float3 ink=ice?float3(.016,.013,.069):float3(.062,.006,.043);
    float2 radial=p/max(.001,r);
    float lower=ss(.25,-.71,p.y);
    float hill=ss(.59,-.053,p.y);
    float rim=ss(.823,1.,r);
    float3 c=mix(midnight,heart,hill);
    c=mix(c,bottom,lower*.964);
    // Concentric iris fibres with smaller angular breaks and a dark limbus.
    // Computing the noise along a circle keeps the seam out of the iris.
    float broad=noise(radial*8.9+r*.214);
    float fibre=noise(radial*41.1+float2(r*3.91,r*2.63));
    float ring=noise(radial*18.6+1.48);
    float fleck=ss(.616,.849,fibre)*ss(.51,.76,broad);
    float strands=(.24*(broad-.5)+.42*(fibre-.51)+.16*(ring-.35));
    float arc=ss(.68,.811,r)*ss(.968,.824,r);
    float gleam=ss(.276,.014,abs(r-.727+.052*(broad-.5)));
    c*=1.+detail*strands*(.31+.69*ss(.37,.54,r));
    c+=bottom*gleam*lower*(.35+.27*charge);
    c+=opal*(.44*fleck+.071*arc)*detail;
    float radius=.426-.081*charge;
    float pupil=length(p*float2(1.12,1.));
    float spoke=radius+.099+.083*(ring-.5)+.087*(fibre-.48);
    c=mix(c,ink,ss(spoke,radius-.013,pupil));
    c+=bottom*ss(.056+aa,.0,abs(pupil-radius-.069))*(.156+.58*charge);
    c=mix(c,ink,rim);
    c+=heart*ss(.014+aa,.002,abs(r-.923))*.32;
    // A narrower echo of the flare on the two axes of the pupil.
    float starDistance=min(abs(p.x),abs(p.y));
    float star=ss(.055+aa,.003,starDistance)*ss(.713,.07,r);
    c+=bottom*charge*(.537*star+.071);
    // Split refracted light into a field of irregular radial facets.
    float turns=ice?12.:15.;
    float tile=abs(fract(phi*turns/TAU+ring*.191)-.5);
    float crystal=ss(.33,.01,tile)*ss(.62,.693,r)*ss(.86,.72,r);
    c+=opal*.399*crystal*lower*detail;
    float2 lit=p-parallax*.433;
    float dist=length(lit-float2(-.28,.318));
    float3 sky=ice?float3(.32,.893,1.4):float3(1.29,.832,.51);
    float crescent=ss(.022+aa,.003,abs(dist-.251))*ss(.207,.51,lit.y);
    float horizon=lit.y-.199+.257*sq(lit.x+.042);
    c+=sky*(.17*crescent+.059*ss(.136,.026,abs(horizon)))*detail;
    float water=u.high.w;
    float2 catchLight=(lit-float2(-.371,.331))*float2(.93,1.27);
    catchLight.y+=.023*water*sin(7.21*u.weather.x+p.x*5.2);
    float delta=length(catchLight);
    c+=float3(1.52,1.49,1.515)*ss(.189+aa,.151-aa,delta);
    c+=sky*.31*ss(.327,.16,delta);
    c+=float3(.941,1.143,1.17)*ss(.083+aa,.042,length(lit-float2(-.077,.513)));
    float2 gem=lit-float2(.383,-.484);
    c+=opal*ss(.116+aa,.084-aa,length(gem*float2(1.1,1.)));
    c+=opal*.73*ss(.046+aa,.017,length(gem+float2(.143,.079)));
    // Small windows of reflected light from the other fighter.
    float2 glint=lit-float2(.475,.161);
    float reflection=ss(.079+aa,.029,abs(glint.x)+abs(glint.y)*.746);
    float3 opponent=ice?float3(1.51,.719,.264):float3(.371,1.05,1.37);
    c+=opponent*reflection*(.47+.216*charge);
    return mix(sclera,c,ss(1.+aa,.989-aa,r));
}

float3 textile(float3 base,float2 uv,float2 param,constant Uniforms& u){
    int pattern=int(param.x+.5);
    if(!pattern)return base;
    if(pattern==8||pattern==9||pattern==10){
        float a=uv.y;
        float v=pattern==10?(a-.54)*20.:(a-.31)*14.;
        float arc=sin(TAU*uv.x+.418*v);
        float f=v+.37*arc;
        float x=fract(f);float amount=ss(.015,.045,x)*ss(.992,.952,x);
        float3 wrap=pattern==9?float3(.92,.96,1.):pattern==8?float3(.94,.18,.115):float3(.99,.818,.623);
        float tone=pattern==10?(floor(f)*.057):.48*cos(floor(f)*PI);
        float3 color=mix(base,wrap,pattern==10?.78+tone*.17:.49+tone*.73);
        float shaded=1.-ss(.74,1.,x)*.25;
        color*=mix(.43,shaded,amount);
        return mix(base,color,ss(.16,.23,a)*ss(.92,.85,a));
    }
    float2 q=uv*float2(9.,5.)*float2(1.,max(.1,param.y));
    float line=0.;
    float3 dye=float3(1.0,.76,.31);
    if(pattern==1||pattern==6){
        // Concentric scallops with staggered centres.
        q.y*=1.45;
        float row=floor(q.y);
        float2 f=fract(q+float2(row*.5,0.));
        float rr=length(float2(f.x-.5,f.y*.5));
        if(rr>.5)rr=length(float2(.5-abs(f.x-.5),(f.y-1.)*.5));
        float h=abs(fract(rr*7.8)-.5);
        line=ss(.45,.38,h)*ss(.048,.129,rr);
        line+=ss(.039,.026,abs(rr-.46))*.52;
        line*=pattern==6?.27:.19;
    }else if(pattern==2||pattern==4||pattern==7){
        float2 p=float2(q.x,q.y*.866);
        float3 t=float3(p.x,.5*p.x+.866*p.y,-.5*p.x+.866*p.y);
        float3 delta=abs(fract(t)-.5);
        float d=max(delta.x,max(delta.y,delta.z));
        float centre=length(fract(p)-.5);
        line=ss(.446,.49,d)*.66+.33*ss(.038,.022,abs(centre-.16));
        dye=pattern==4?float3(.12,.57,.78):float3(.61,.93,1.);
        line*=pattern==7?.42:.24;
    }
    if(pattern==5){
        float a=abs(uv.x-.5);
        float d0=abs(a-.414);
        float d1=abs(a-.372);
        float2 q=float2(uv.x*3.,uv.y*10.);
        float e=abs(fract(q.y)*2.-1.);
        line=.44*ss(.015,.006,d1)+.94*ss(.022,.011,d0)+.53*ss(.026,.017,abs(a*.85-.17*e))*ss(.65,.82,uv.y);
    }
    float dist=length(fwidth(q));
    return mix(base,dye,saturate(line*ss(.31,.083,dist)));
}

fragment Output surface(Payload in [[stage_in]],constant Uniforms& u [[buffer(1)]],
                        depth2d<float> map [[texture(0)]],texture2d<float> mirror [[texture(1)]]){
    if(u.film.z==1.&&dot(in.world,u.plane.xyz)<u.plane.w-.014) discard_fragment();
    int mat=int(in.style.x+.1);float id=in.style.y;
    float3 p=in.world,v=normalize(u.eye.xyz-p);
    float3 n=normalize(in.n+float3(1.e-7,0,0));if(dot(n,v)<0)n=-n;
    float3 base=in.tint.xyz;
    float2 st=in.q.xy;
    float d=dot(p-u.eye.xyz,u.front.xyz);
    float t=u.weather.x;
    float3 c=base;
    float rim=1.-saturate(dot(n,v));
    float vis=visibility(p,n,u,map,id>0.&&id<40.&&u.orthoO.w<5.8);
    if(mat==BEAD){
        // A tiny lens attached to skin or hair. Reflect the warm sky on
        // the upper surface and return a cool caustic at the lower edge.
        float3 back=reflect(-v,n);
        float h=dot(n,u.up.xyz),k=dot(n,u.right.xyz);
        float glint=length((float2(k,h)-float2(-.319,.472))*float2(1.,1.26));
        float sky=ss(-.11,.164,back.y);
        float3 reflection=mix(float3(.17,.21,.53),float3(.564,.874,1.241),sky);
        float edge=ss(.32,.77,rim);
        c=base*(.763+.171*vis);
        c=mix(c,reflection,.146+.681*edge);
        c+=float3(.371,.417,.431)*ss(.18,.047,abs(h+.426))*ss(.83,.117,abs(k));
        c+=ss(.39,.221,glint)*float3(1.114,1.13,1.09);
        c+=ss(.982,.999,dot(back,u.sun.xyz))*float3(1.71,.799,.53);
    }else if(mat==TORCH){
        float h=st.y;
        float f=in.q.z;
        float2 phase=float2(st.x*5.,h*3.81-t*2.61);
        float curl=noise3(2.45*n+float3(f,1.7*h-1.47*t,t*.83))-.5;
        float flow=fb(phase+float2(curl*.93+f*.16,curl*.47));
        float heat=.97-.531*h+.27*flow+.25*curl-.43*rim+.23*in.q.w;
        float3 gold=float3(1.87,.797,.016);
        float3 pure=float3(2.07,1.62,.47);
        c=mix(float3(1.11,.032,.063),float3(1.68,.184,.006),ss(.39,.61,heat));
        c=mix(c,gold,ss(.648,.717,heat));
        c=mix(c,pure,ss(.861,.971,heat));
        c+=float3(.51,.032,.129)*ss(.78,.93,rim);
        c=mix(c,float3(.71,.11,.81),.74*ss(.066,.009,h));
        c*=in.tint.rgb;
    }else if(mat==NIMBUS){
        c=stormInk(st,in.q.zw,n,v,vis,u);
    }else if(mat==RAY_EYE){
        c=moonEye(st,in.q.zw,n,v,u);
    }else if(mat==MAGMA){
        // Local coordinates ride with each stone. A cold shock turns the
        // cracks turquoise before the volcanic glass fragments.
        float2 q=base.xz*float2(.84,1.16)+base.y*float2(.53,-.86)+in.q.w;
        float flow=fb(q*1.367);
        float ink=fb(q*6.6+flow*.619);
        float crack=voronoi(q*1.53+.43*flow+.073*ink);
        float heat=abs(in.q.z),frost=ss(.04,-.13,in.q.z);
        float w=ss(.024,.179,heat)*ss(.045+.073*heat,.019,crack);
        float3 hot=mix(float3(1.39,.024,.014),float3(2.7,1.07,.099),ss(.109,.0,crack)*ss(.349,.7,flow));
        float3 cold=mix(float3(.02,.496,1.03),float3(.739,1.693,1.914),ss(.056,.001,crack));
        float3 ray=mix(hot,cold,frost);
        float spec=reflect(-v,n).y;
        float pick=ss(.81,.86,spec)+ss(.052,.026,abs(spec+.18));
        float3 dark=mix(float3(.038,.019,.071),float3(.263,.156,.247),ss(-.471,.573,n.y)*(.29+.71*ink));
        dark+=float3(.181,.117,.167)*pick+ray*.081*pow(rim,2.);
        c=dark+ray*(.164*ss(.367,.08,crack)*heat+(.91+.159*sin(t*17.+flow*4.))*w*heat);
        c+=frost*float3(.026,.166,.327)*ss(.429,.511,ink);
    }else if(mat==EMBER_EYE){
        float2 q=(st-float2(.413,.48))*float2(4.93,2.13);
        q.y*=in.q.z*(.963+.043*sin(st.x*7.));
        float r=length(q);
        float colat=atan2(q.y,q.x);
        float3 midnight=float3(.012,.009,.047);
        float3 gold=mix(float3(.856,.238,.027),float3(1.416,1.06,.383),st.y);
        float3 iris=mix(float3(.04,.173,.313),float3(.029,1.216,1.374),ss(.51,.941,r));
        iris+=float3(.023,.287,.371)*ss(.22,.83,.563+.26*sin(colat*33.+r*9.))*ss(.97,.41,r);
        iris=mix(iris,midnight,ss(.75,.63,length(q*float2(2.1,1.))));
        iris=mix(iris,midnight,ss(.932,.986,r));
        c=mix(gold,iris,ss(1.074,1.039,r));
        c*=.77+.33*ss(.97,.63,st.y);
        c+=ss(.061,.024,abs(r-.882))*float3(.25,.66,.81);
        c+=ss(.207,.146,length(q+float2(.336,-.416)))*float3(1.9,1.66,1.32);
        c+=ss(.121,.081,length(q-float2(.27,-.507)))*float3(.648,1.229,1.261);
        c=mix(c,midnight,ss(.89,.993,st.y));
    }else if(mat==FEATHER){
        c=phoenixInk(st,in.q.zw,base,n,v,vis,u);
    }else if(mat==SCALE){
        float2 cells=st*float2(23.,15.);
        float v=st.y;
        float a=sin(st.x*TAU);
        float shift=fract(cells.x+.5*fmod(floor(cells.y),2.))-.5;
        float z=fract(cells.y);
        float arc=abs(z*1.03+shift*shift*1.38-.97);
        float row=ss(.05,.014,arc)*ss(.23,.32,v)*ss(.97,.74,v);
        float spot=fb(float2(cos(TAU*st.x)*1.37+v*3.4,a*.73+v*8.2)+.824);
        float gold=ss(.56,.605,spot)*ss(-.33,.041,a);
        float spec=dot(n,normalize(u.key.xyz+v*.02+normalize(u.eye.xyz-p)));
        c=mix(base,float3(.99,.217,.126),gold)*(.695+.204*saturate(dot(n,u.key.xyz)));
        c+=float3(.37,.61,.64)*ss(.893,.97,spec)*.63;
        c+=float3(.72,1.11,1.25)*ss(.718,.756,rim)*.51;
        c+=float3(.22,.46,.487)*row;
        c+=float3(.24,.72,.82)*ss(.38,.86,cos(st.x*TAU*4.-v*13.-t*4.))*.14;
    }else if(mat==BLADES){
        float2 q=st*2.-1.;
        float seed=in.q.z;
        float z=dot(q,q);
        float detail=fb(q*5.6+seed);
        if(z>detail*1.36+.025)discard_fragment();
        float3 warm=mix(u.ambient.xyz,u.low.xyz,.51);
        float sun=ss(-.21,.65,dot(n,u.key.xyz));
        c=base*(.61*u.shade.xyz+.36*warm+.53*sun);
        c*=.66+.43*detail+.43*ss(.56,.61,detail);
        c+=in.q.w*float3(.21,.132,.117)*ss(.54,.64,detail)*sun;
    }else if(mat==RIDGE){
        float3 key=normalize(float3(-.93,.43,.12));
        float k=ss(-.06,.6,dot(n,key));
        float tex=fb(p.xz*float2(.52,.59)+p.y*.028);
        float row=in.q.z;
        c=base*(.62+.61*k+.42*tex);
        c=mix(c,u.haze.xyz,.36+.14*row);
        c=mix(c,u.low.xyz,.057*row+.22*ss(28.,.0,p.y));
    }else if(mat==CALENDAR){
        Illum lit=nearLights(p,n,v,u);
        c=dialFace(st,in.q.z,in.q.w,p,n,v,base,vis,u);
        c=c*(.936+.411*lit.diffuse)+lit.hot*.283;
    }else if(mat==TAIKO){
        Illum lit=nearLights(p,n,v,u);
        float2 xy=in.tint.xy;
        c=drumDye(xy,p,n,v,vis,in.q.z,in.q.w,u);
        c=c*(.83+.417*lit.diffuse)+.24*lit.hot;
    }else if(mat==SPECULUM){
        // Front-silvered glass. The keep side of the plane follows the
        // viewer. Loose pieces reflect the sky along their new normals.
        float2 xy=in.q.zw;
        float r=length(xy);
        float phi=atan2(xy.y,xy.x)/TAU;
        float3 d=reflect(-v,n);
        float3 ice=float3(.18,.88,1.31);
        float3 honey=float3(1.57,.87,.31);
        float2 suv=in.pos.xy/u.film.xy;
        float undulation=fb(xy*float2(8.,9.)+1.4)-.5;
        float3 reflected=skyColor(d,u);
        if(u.cloud.w>0. && in.tint.w<.995){
            float2 q=suv+undulation*.0015+in.tint.w*float2(dot(n,u.right.xyz),dot(n,u.up.xyz))*.34;
            reflected=mix(mirror.sample(sm,q).rgb,reflected,in.tint.w);
        }
        float m=fb(xy*13.+.27*undulation);
        float glow=saturate(.047+.191*m+.16*rim);
        float highlight=ss(.12,.04,abs(dot(d,normalize(float3(.82,-.37,.29)))+.24));
        c=reflected*base*float3(.613,.859,1.02)+ice*glow+float3(.078,.039,.143);
        c+=float3(.42,.67,.87)*highlight*(.21+.51*in.tint.w);
        c+=ice*.21*ss(.46,.48,rim);
        float geo=abs(r-.83+.117*abs(sin(phi*TAU*6.)));
        float rings=min(abs(r-.968),min(geo,abs(r-.331)));
        float2 f=float2(r*3.76,phi*24.);
        float rays=ss(.022,.004,abs(fract(f.y+.5)-.5))*ss(.647,.79,r);
        float halo=ss(.006,.001,rings);
        float gold=max(halo,rays);
        c+=.57*honey*gold;
        c+=ice*ss(.974,.997,r)*.56;
        c+=honey*ss(.069,.011,abs(r-.369))*.171;
        c+=float3(.43,.92,1.17)*ss(.34,.03,abs(dot(d,u.sun.xyz)-1.))*in.tint.w*.27;
    }else if(mat==TIDAL){
        c=tidalInk(st,base,n,rim,in.q.zw,u);id=0.;
    }else if(mat==WATER){
        c=water(p,v,n,in.pos.xy/u.film.xy,d,vis,u,mirror);id=0.;
    }else if(mat==POWER||mat==STREAM||mat==FOAM){
        c=energyFX(st,in.q.zw,c,mat,u,id);
    }else if(mat==GLOW||mat==PLAIN||mat==INK||mat==SEAL){
        if(mat==GLOW)c*=1.+in.q.z*.20;
    }else if(mat==FALL){
        float2 f=st*float2(55.,5.)+float2(in.q.z,t*2.);
        float flow=.65*fb(f)+.35*noise(f*float2(3.,.75));
        c*=.72+.38*flow+.21*ss(.54,.67,flow)+.15*ss(.0,.29,st.y);
    }else{
        Illum l=nearLights(p,n,v,u);
        float key=dot(n,u.key.xyz);
        float bounce=ss(-1.,.72,n.y)*.18;
        float nl=ss(-.1,.02,key)*vis;
        float reflectance=ss(.48,.61,key)*vis;
        float3 shadeColor=u.shade.rgb;
        float3 keyColor=u.ambient.xyz;
        float3 tone=mix(shadeColor,keyColor*(.84+.1*reflectance),nl*u.key.w)+bounce*.74;
        tone+=l.diffuse*.72;
        float3 rimColor=mix(float3(.33,.51,.86),float3(.98,.49,.26),ss(-.4,.63,dot(n,u.sun.xyz)));
        float edge=ss(.75,.85,rim)*ss(-.25,.35,n.y*.55+dot(n,u.sun.xyz)*.65);
        float spec=saturate(dot(n,normalize(u.key.xyz+v)));
        if(mat==SKIN||mat==WHITE||mat==EYE){
            float skin=mat==SKIN?1.:0.;
            float soft=ss(.015,.092,key)*ss(.19,.83,vis);
            float3 shadow=mix(float3(.65,.57,.74),float3(.90,.61,.61),skin);
            shadow=mix(shadow,u.shade.rgb,.27);
            float3 sun=mix(float3(1.045,1.,.98),u.ambient.rgb,.35);
            c=base*mix(shadow,sun,.12+.86*soft);
            if(mat==EYE)c=iris(base*(.89+.105*soft),in.q.xy,in.q.z,in.q.w,in.tint.w,u);
            c+=l.diffuse*base*.29+l.hot*.13+rimColor*edge*.135;
        }else if(mat==HAIR){
            float u1=st.x,v1=st.y;
            float4 wear=u.wear[in.style.y>=20.?1:0];
            float q=v1+.038*sin(u1*6.7+in.q.z)+.064*in.q.w;
            float strand=ss(.32,.36,u1)*ss(.85,.78,u1);
            float highlight=ss(.045,.036,abs(q-.417+.036*step(.29,u1)));
            highlight*=ss(.04,.18,u1)*ss(.52,.38,u1);
            bool silver=in.style.y>=20.;
            float banding=ss(.11,.24,key)*ss(.13,.76,vis);
            float3 ht=mix(u.shade.xyz*.84,u.ambient.xyz*.93,banding)+bounce*.44+l.diffuse*.53;
            c=base*(ht*.935+.061)+l.hot*.31;
            c+=base*strand*.07+(.14+.24*base)*highlight*ss(-.51,.12,n.y)*(.35+.61*vis);
            if(!silver)c+=float3(.074,.009,.0)*ss(.45,.95,v1);
            else c*=float3(.92,.97,1.04);
            c+=edge*rimColor*.23;
            float fine=ss(.037,.004,abs(fwidth(u1)));
            float path=u1*49.+.913*v1+.21*sin(v1*9.6+in.q.z);
            float fiber=noise(float2(path,in.q.z*2.27+v1*1.74));
            float whorl=.51+.49*cos((path+.177*in.q.z)*TAU);
            float glint=ss(.019,.002,abs(q-.491+.063*fiber+.044*whorl));
            float streak=ss(.6,.76,fiber)*ss(.14,.27,u1)*ss(.546,.36,u1);
            c*=1.+fine*((fiber-.5)*.141+.029*(whorl-.5));
            c+=fine*(.32+.68*vis)*(.063+.29*base)*glint*(.32+.68*streak);
            c*=1.-.14*wear.x;
            c+=fine*(.31+.57*base)*wear.x*ss(.59,.87,spec)*(.41+.59*fiber);
        }else if(mat==METAL||mat==GEM||mat==CRYSTAL){
            float shine=reflect(-v,n).y+.1*key;
            float fac=ss(-.14,-.11,shine)*.35+ss(.38,.46,shine)*.36+ss(.74,.75,shine)*.31;
            float sheen=ss(.055,.035,abs(shine+.29))*.5+ss(.07,.022,abs(shine-.62))*.65;
            c=base*(.45*tone+.24+fac*.57)+sheen*(.41+.59*base)+l.hot*.69;
            c+=ss(.91,.98,spec)*float3(.73,.53,.31)*vis+edge*.35*rimColor;
            if(mat!=METAL)c+=base*(.32+.37*rim)+float3(.01,.07,.15);
        }else if(mat==ROCK||mat==WOOD||mat==ROOF||mat==SNOW||mat==MOSS||mat==LEAF){
            float2 q=p.xz+p.y*float2(.42,.84);
            float tex=fb(q*float2(1.8,2.6)+float2(12.2,7.1));
            float micro=fb(q*23.2+tex*1.7);
            float k=mat==WOOD?.16:.31;
            if(mat==ROCK||mat==MOSS){
                base*=1.+(tex-.5)*.64+(micro-.48)*.33;
                base*=.81+.19*ss(.29,.47,micro+tex*.16);
                if(mat==ROCK&&d<26.){
                    float crack=voronoi(q*1.25+tex*.49);
                    base*=1.-.35*ss(.033,.007,crack)*ss(26.,6.,d);
                }
            }else if(mat==ROOF){
                base*=.78+.26*ss(.1,.33,fract(st.x*64.))+.1*tex;
            }else if(mat==WOOD)base*=.91+.2*fb(float2(p.x+p.z,p.y*.09)*31.);
            c=base*(.55*tone+.45*(.64+key*.29+tex*k)+l.diffuse*.48);
            if(mat==LEAF)c+=base*.48*ss(.4,.69,tex);
            c+=l.hot*.22+rimColor*edge*.045;
        }else{
            if(mat==SILK)base=textile(base,st,in.q.zw,u);
            c=base*tone;
            float3 gleam=l.hot*(.09+.31*base);
            c+=gleam+edge*rimColor*(.10+.14*base);
            if(mat==LACQUER||mat==SATIN||mat==SILK){
                float q=ss(.79,.86,spec)*(.11+.14*base.r)*vis;
                c+=q*(.25+.75*base)+l.hot*.19;
                if(mat==LACQUER)c+=.09*ss(.52,.58,rim)+.17*ss(.977,.99,spec);
            }
        }
    }
    if((id>=12.&&id<20.)||(id>=32.&&id<40.)){
        bool cold=id>=32.;
        float4 wear=u.wear[cold?1:0];
        float local=cold?id-20.:id;
        // Fibre, dust and abrasion stay in the garment's pattern space.
        // Filter out the weave before a distant suit becomes subpixel.
        if(mat==SILK||mat==CLOTH||mat==SATIN||mat==LACQUER||mat==METAL){
            float2 tile=st*float2(11.41,6.32);
            float2 coarse=float2(cos(TAU*st.x),sin(TAU*st.x));
            float2 grid=coarse*1.794+float2(local*2.91,st.y*5.7);
            float2 shrink=fwidth(tile);
            float visible=ss(.48,.083,length(shrink));
            float rough=fb(grid+.59*noise(tile*1.34));
            float scratch=noise(tile*float2(3.,21.)+float2(1.,3.)*rough);
            float tint=ss(.386,.67,rough);
            float nick=ss(.733,.839,scratch)*ss(.59,.721,rough)*visible;
            float powder=wear.w*ss(.423,.729,rough)*(.57+.43*scratch);
            float soot=wear.z*(.377*tint+.796*nick);
            float high=pow(saturate(1.-dot(n,v)),2.);
            float damp=wear.x*(.683+.317*tint);
            float run=ss(.569,.738,noise(tile*float2(3.,.93)+.179*rough));
            float3 ambient=pow(max(u.ambient.rgb,.0),float3(.476));
            if(mat==METAL){
                c*=1.-soot*.13;
                c+=ambient*(.083*high+.26*nick*wear.z);
            }else{
                c*=1.-soot*.48;
                if(mat==CLOTH||mat==SILK){
                    float weave=ss(.09,.018,length(shrink));
                    float x=sin(TAU*(tile.x*7.+sin(2.*tile.y)*.47));
                    float y=sin(TAU*(tile.y*9.+sin(3.*tile.x)*.33));
                    c*=1.+weave*(.022*x+.025*y+.028*x*y);
                    c*=1.-.19*damp;
                }
                float shine=ss(.741,.96,dot(n,normalize(u.key.xyz+v)));
                float3 sky=mix(float3(.381,.476,.787),ambient,vis);
                c+=sky*(.164*high+.132*shine+.157*run*visible*high)*damp;
            }
            c=mix(c,float3(.581,.547,.609)*(.56+.341*vis),.32*powder);
        }
    }
    if(id>=41.&&id<85.){
        float progress=in.tint.w;
        float2 st=p.xy*4.6+p.z*float2(1.382,3.452);
        float3 dir=reflect(-v,n);
        float n0=noise(st*.76);
        float m=noise(st*1.47+n0);
        float fracture=voronoi(st+.42*m+.27*t);
        float shape=.14+.37*n0+.38*m+.18*fracture;
        if(progress<shape)discard_fragment();
        float edge=ss(.18,.036,progress-shape);
        float3 low=float3(.033,.154,.417);
        float3 mid=float3(.078,.682,.914);
        float3 high=float3(.59,1.19,1.52);
        float f=dot(c,float3(.183,.646,.171));
        float a=ss(-.7,.3,dir.y+.09*m);
        float3 glass=mix(low,mid,ss(.15,.39,f)*.741+.169*a);
        glass=mix(glass,high,ss(.58,.73,f)*.77);
        glass+=.173*float3(.12,.67,1.11)*ss(.23,.25,dir.y);
        c=glass*float3(.82,.94,.97)+c*.137;
        c+=float3(.21,1.24,1.39)*(.42*ss(.749,.911,rim)+.12*ss(.021,.001,fracture)+edge*.742);
        if(mat==EYE||mat==GLOW)c+=float3(.467,.811,.751);
    }
    if(id==0.&&mat!=WATER&&mat!=RIDGE&&mat!=GLOW&&mat!=FALL&&mat!=PLAIN){
        float3 darken=mix(float3(.26,.32,.56),float3(1.,.95,.94),u.sea.w);
        c*=darken;
        float rimSky=saturate(dot(n,u.sun.xyz));
        c+=u.low.xyz*ss(.68,.95,rimSky)*.115*ss(.4,10.,p.y);
    }
    if(u.high.w>.0&&id>0.&&id<40.){
        c+=float3(.107,.543,.721)*ss(.54,.77,rim)*ss(-.8,.27,dot(n,u.sun.xyz))*.83;
        c+=base*float3(.13,.11,.09)*ss(.08,.91,n.y);
    }
    if(d>2.5&&mat!=RIDGE)c=haze(c,p,d,u);
    if(u.high.w>.0&&d>21.)c=mix(c,skyColor(-v,u),u.high.w*ss(21.,44.,d));
    if(id==0.&&mat==GLOW)c*=1.12;
    if(u.plate.w>.0&&(id==0.||(u.clock.y>482.&&(id<0.||id>=40.))))c=mix(c,impactPlate(in.pos.xy/u.film.xy,u),u.plate.w);
    if(u.alt.w>.01&&id>0.&&id<40.){
        float3 silhouette=u.alt.rgb+base*.034+ss(.88,.94,rim)*float3(.39,.24,.18);
        c=mix(c,silhouette,u.alt.w);
    }
    return {float4(max(c,.0),1.),float4(min(4000.,d),dot(n,u.right.xyz),dot(n,u.up.xyz),id)};
}
fragment float4 lightFX(Payload in [[stage_in]],constant Uniforms& u [[buffer(1)]]){
    if(u.film.z==1.&&dot(in.world,u.plane.xyz)<u.plane.w-.014) discard_fragment();
    int mat=int(in.style.x+.1);
    if(mat==UPFLAME)return fireVolume(in.world,normalize(in.n),in.tint.xyz,in.q.z,in.q.w,in.tint.w,u);
    float2 q=in.q.xy*2.-1.;
    float a=in.tint.w;float3 c=in.tint.xyz;
    float r=dot(q,q);
    float t=u.weather.x;
    if(mat==PARTICLE||mat==DUST){
        float k=ss(.98,.35,r);
        a*=mix(k,exp(-r*4.5),saturate(in.q.z));c*=1.+ss(.48,.1,r)*in.q.w;
    }else if(mat==HAZE){
        a*=max(0.,exp(-r*(4.+in.q.z))-.015);
    }else if(mat==GLINT||mat==FLARE){
        float z=exp(-abs(q.x)*81.)*exp(-abs(q.y)*3.2)+exp(-abs(q.y)*76.)*exp(-abs(q.x)*2.6);
        a*=(exp(-r*21.)*.32+z+exp(-r*620.))*ss(1.,.4,r);
    }else if(mat==VAPOUR){
        // Independent curling billows. q.z is age, q.w a persistent seed.
        float k=in.q.z;
        float2 p=q*1.6+float2(in.q.w*.74,k*.66);
        float w=noise(p+float2(.62*k,.79*k));
        float2 shear=float2(noise(p.yx+1.71),w)-.46;
        float2 pos=p*1.47+1.06*shear-.41*k;
        float a0=fb(pos),a1=fb(pos+.92*shear+.62*float2(1,-1));
        float mass=1.-r+(a0-.52)*.779+.11*w-.366*k*k;
        float soft=ss(.92,.54,r);
        float gap=ss(.096,.216,mass)*ss(.97,.841,r);
        float inner=ss(.387,.447,mass-.18*q.y-.08*q.x);
        float centre=ss(.601,.67,mass+.28*(a1-.5)-.16*q.y);
        float fold=ss(.13,.014,abs(mass-.26))*ss(.49,.82,a1);
        float3 sky=float3(.441,.62,.89);
        float3 low=mix(sky,float3(.932,.489,.211),ss(.04,.62,q.y+.09*w));
        float3 ramp=mix(low,float3(.899,.947,1.16),.56*inner+.22*centre+.084);
        c=mix(c*ramp,c*1.16,.281*fold+.31*ss(.48,.82,k));
        float l=ss(.186,.04,abs(mass-.274));
        c+=l*ss(.27,.61,-q.y+.23*q.x)*float3(.266,.323,.37);
        a*=gap*(.41+.59*soft)*ss(1.,.42,k);
    }else if(mat==MIST){
        float2 e=in.q.xy*3.+float2(in.q.z+t*.15,in.q.w-t*.27);
        float n=clouds(e);
        a*=ss(.92,.13,r)*ss(.2,.68,n);
    }else if(mat==WIND){
        a*=ss(.99,.13,abs(q.x))*ss(1.,.45,abs(q.y));
    }else if(mat==SHOCK){
        float d=abs(sqrt(r)-.79);
        a*=ss(max(.015,in.q.z),0.,d);
    }else if(mat==CATARACT){
        float2 uv=in.q.xy;
        float2 v=float2(uv.x*19.+.184*sin(16.*uv.y-t)+in.q.z,pow(max(.0,uv.y),.637)*6.-t*3.991);
        float noisy=fb(v);
        float f=fb(v*float2(1.929,.369)+.61*noisy);
        float silk=ss(.476,.597,f+.127*noisy);
        float gap=ss(.97,.42,uv.y+noisy*.16+f*.119);
        float lane=ss(.51,.186,abs(uv.x-.5));
        float taper=ss(.06,.43,noisy*.62+f*.38);
        a*=saturate(gap*lane*taper*(.63+.69*silk));
        c=mix(c,white,(.371*silk+.21*f)*(.32+.62*gap));
    }else if(mat==VEIL){
        a*=ss(1.,.12,r);
    }
    return float4(c,max(0.,a));
}
