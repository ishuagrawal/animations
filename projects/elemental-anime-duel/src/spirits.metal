// Graded vanes. u follows the width, v follows the flexible rachis.
float3 phoenixInk(float2 uv,float2 mark,float3 base,float3 n,float3 viewer,float vis,constant Uniforms& scene){
    float u=uv.x*2.-1.;
    float v=uv.y;
    float fin=abs(u);
    float type=mark.x,seed=mark.y;
    bool flight=type<.5;
    bool train=type>1.5&&type<2.5;
    bool crown=type>2.5&&type<3.5;
    float speed=scene.weather.x;
    float side=sign(u);
    float hash=noise(float2(seed*36.+4.141,seed*.49));
    float bend=fin*(.16-.072*v)+.026*sin(v*11.+seed)+.014*side;
    float barbs=v-bend;
    float f=length(fwidth(uv));
    float fine=ss(.36,.034,f);
    float m=fin*fin;
    float shaft=ss(.071,.016,fin)*ss(.98,.411,v);
    float feather=ss(.19,.025,abs(fract(barbs*57.)-.5))*fine;
    float ray=ss(.91,.98,sin(barbs*81.31))*ss(.68,.16,v);
    float curl=.071*sin(v*16.+seed*11.)+.033*sin(v*31.+seed*3.);
    float inscribe=v-.128*fin+curl*fin;
    float hot=ss(.577,.638,inscribe+.127*hash)*ss(.991,.74,v);
    float ember=ss(.85,.93,fin-.91*curl+.18*v)+.414*ss(.93,.99,v);
    float hem=ss(.076,.021,abs(inscribe-.794+.193*hash))*fine;
    float blade=ss(.87,.96,v+.093*u);
    float3 gold=float3(1.39,.651,.086);
    float3 pale=float3(1.586,1.17,.412);
    float3 red=float3(1.061,.055,.013);
    float3 ink=float3(.111,.012,.061);
    float3 dark=float3(.229,.011,.063);
    float3 col=base;
    if(flight) {
        col=mix(col,max(col,red),hot*.69);
        col=mix(col,gold,blade*.631);
        col+=float3(.442,.127,.025)*ss(.042,.0,abs(inscribe-.487))*fine;
    }
    if(crown){
        col+=gold*.29*ss(.619,.93,v);
        col+=.21*base*ss(.81,.041,fin);
    }
    if(train) {
        float2 oval=float2(u*.76,(v-.791)*4.19);
        float eye=length(oval);
        float l=abs(eye-.49);
        col=mix(col,dark,ss(.72,.54,eye));
        col=mix(col,gold,ss(.12,.01,abs(eye-.61))+.44*ss(.103,.0,abs(eye-.38)));
        col=mix(col,float3(.042,.071,.144),ss(.361,.299,eye));
        col+=float3(.114,.914,1.371)*ss(.24,.186,eye+.039*sin(atan2(oval.y,oval.x)*4.));
        col+=pale*ss(.182,.0,length(oval+float2(.04,-.017)));
        col+=.71*gold*ss(.069,.016,l);
        shaft*=ss(.64,.49,v);
    }
    if(type<3.51){
        float ridge=saturate(.113*ray+.134*feather+.76*shaft+.13*m);
        col=col*(.969+.081*fin+.051*hash)+ridge*gold*mix(.54,.891,hash);
        col+=hem*gold*(flight?.337:train?.151:.112);
        col=mix(col,red+.27*gold,saturate(ember*.45));
    }else{
        col+=.121*(shaft+ray)*base;
    }
    float tear=ss(.823,.896,fin+.041*ray)*ss(.79,.974,cos(23.*barbs+33.*hash))*fine;
    if(type<3.51)col=mix(col,ink,tear*.782);
    float rim=1.-saturate(dot(viewer,n));
    float key=dot(n,scene.key.xyz);
    float light=.693+.243*ss(-.113,.02,key)*vis+.065*key;
    float3 shadow=mix(float3(.72,.401,.691),float3(1.134,1.041,1.172),light);
    float waves=ss(.61,.935,cos(v*8.-speed*4.13+hash*4.71));
    float color=type>3.5?.11:.262;
    col*=shadow*(light+.21);
    col+=waves*gold*(.063+.091*fin)*color;
    col+=.271*ss(.72,.897,rim)*float3(1.37,.39,.047);
    if(train&&type>2.0001){
        float cold=(type-2.)/.37;
        float fracture=voronoi(float2(u*4.,v*36.));
        float front=ss(.937-.261*cold,.987-.216*cold,v+.021*hash+.011*ray);
        float3 ice=float3(.013,.241,.561)+float3(.017,.41,.73)*(fin+.3*feather+.47*shaft);
        ice+=float3(.681,.914,1.31)*ss(.037,.009,fracture)*ss(.33,.63,hash+v*.21);
        ice+=.49*ss(.797,.973,rim);
        col=mix(col,ice,front*ss(.0,.37,cold));
        col+=float3(.217,.831,.976)*4.*front*(1.-front)*ss(.0,.317,cold);
    }
    return col;
}

// The pale belly has a different pattern from the night sky on the back.
// Pattern coordinates are intrinsic to the wing, including the distal edge.
float3 stormInk(float2 uv,float2 mark,float3 n,float3 v,float vis,constant Uniforms& scene){
    float t=scene.weather.x;
    float u=uv.x, a=uv.y;
    float ink=mark.x,charge=mark.y;
    bool top=ink>.5;
    float width=length(fwidth(uv));
    float fine=ss(.031,.001,width);
    float edge=ss(.031,.0,a)+ss(.931,1.,a)+ss(.94,1.,u);
    float3 midnight=float3(.018,.015,.122);
    float3 blue=float3(.043,.122,.406);
    float3 lagoon=float3(.032,.558,.843);
    float3 pale=float3(.713,.923,1.096);
    float3 glow=float3(.109,1.271,1.406);
    float3 spirit=float3(.171,.634,1.406);
    float3 lilac=float3(.818,.346,1.241);
    float wave=sin(20.*u-5.*a-.14*cos(11.*a));
    float w=cos(9.*u+2.21*a);
    float bend=u+.029*sin(11.*a+16.*u)*a+.018*cos(a*4.-u*17.);
    float2 cloth=float2(bend*10.,a*(5.-u*2.9));
    float hash=fb(cloth*.83);
    float night=fb(cloth*3.219+hash*.133);
    float r=length(float2((u-.198)*6.8,(a-.431)*1.711));
    float fineEdge=ss(.07,.02,abs(fract(17.*a-.43*wave)-.5))*fine;
    float3 col;
    if(top){
        float shadow=ss(.41,.02,u)*ss(.796,.427,a);
        col=mix(midnight,blue,saturate(.141+.371*hash+.231*a+.183*wave*ss(.286,1.,u)));
        col=mix(col,lagoon,ss(.29,1.,u)*(.37+.57*a));
        col+=.091*night*float3(.413,.287,.739);
        float aurora=ss(.49,.73,a+.043*wave+.11*w)*ss(.97,.81,a)*ss(.017,.183,u);
        col=mix(col,lagoon,aurora*(.316+.33*night));
        col=mix(col,midnight,shadow*.576);
        float mantle=r+.13*wave-.191*ss(.3,.51,a);
        col=mix(col,spirit,ss(.16,.011,abs(mantle-.67))*.387);
        // Nested sweeping wave crests.
        float stream=bend*15.36+a*.31+.041*wave;
        float ray=abs(fract(stream)-.5);
        float strip=ss(.36,.153,ray)*ss(.17,.66,a)*ss(.071,.217,u);
        float chevron=ss(.099,.016,abs(ray-.32))*ss(.171,.643,a)*fine;
        col+=float3(.141,.264,.463)*strip+.46*lagoon*chevron;
        float hem=a-.077*sin(stream*TAU)-.041*wave;
        col+=spirit*(.427*ss(.051,.019,abs(hem-.793))+.316*ss(.016,.0,abs(hem-.618))*fine);
        float ripple=ss(.017,.001,abs(a-.181-.067*wave-.026*sin(bend*72.)));
        col+=glow*ripple*ss(.171,.451,u)*.671;
    }else{
        col=mix(pale,float3(.423,.681,.97),.091+.517*a+.124*w);
        float cape=ss(.717,.911,a+.074*wave)+ss(.609,.891,u)*.713+ss(.093,.0,a)*.97;
        col=mix(col,blue,saturate(cape));
        float bands=ss(.246,.04,abs(fract(17.*bend+a*.326)-.5))*ss(.214,.91,a);
        col=mix(col,lagoon,.346*bands);
        col+=spirit*ss(.036,.011,abs(a-.667-.092*wave))*.713;
    }
    // Each moving spot is surrounded by a rim and a dimmer field of stars.
    float2 cell=float2(29.*u,14.*a*(1.-.48*u));
    float2 seed=hash22(floor(cell));
    float2 d=(fract(cell)-.5)-(seed-.5)*.42;
    float radius=.073+.164*seed.x;
    float nodule=length(d);
    float stars=ss(radius,radius*.66,nodule);
    float glowring=ss(.058,.012,abs(nodule-radius*1.22));
    float speck=ss(.44,.671,seed.y)*ss(.511,.73,night+.11*hash);
    float lit=ss(.51,.96,cos(16.*u+3.3*a-5.136*t));
    if(top){
        col+=mix(lilac,glow,seed.x)*(stars+.37*glowring)*speck*(.21+lit)*charge;
        col+=.016*fineEdge*glow;
    }else{
        col=mix(col,blue,.571*speck*stars);
    }
    // Fine branching electrical veins expand outwards from the shoulders.
    float bolt=voronoi(cloth*2.3+night*.56+wave*.17);
    float flow=ss(.18,.02,abs(fract(a*.311+bend*1.074-t*.68)-.5));
    float line=ss(.078,.011,bolt)*flow*ss(.28,.81,hash);
    col+=mix(spirit,glow,lit)*line*charge*(top?.841:.263)*fine;
    float facing=dot(n,scene.key.xyz);
    col*=.714+.279*ss(-.089,.114,facing)*vis+.096*n.y;
    float highlight=reflect(-v,n).y;
    float gloss=ss(.636,.674,highlight)*ss(.921,.878,highlight);
    float rim=1.-saturate(dot(n,v));
    col+=.081*gloss*(pale+night)+.15*ss(.061,.009,abs(highlight-.357))*lagoon;
    col+=ss(.58,.89,rim)*glow*(.291+.163*charge);
    col+=edge*(.39*spirit+.357*lilac+.197*flow*glow);
    col+=ss(.97,1.,a)*glow*.49;
    return col;
}
float3 moonEye(float2 uv,float2 mark,float3 n,float3 viewer,constant Uniforms& scene){
    float2 p=(uv-.5)*float2(4.49,1.673);
    p.x+=mark.x;
    float d=length(p);
    float a=atan2(p.y,p.x);
    float3 dusk=float3(.036,.016,.126),sun=float3(1.63,.693,.103);
    float3 sky=float3(.017,.734,1.323),halo=float3(.331,1.42,1.626);
    float3 c=mix(float3(.029,.043,.211),float3(.13,.313,.666),ss(.318,1.,uv.y));
    c=mix(c,dusk,ss(.91,.781,d));
    float feather=.81+.319*noise(float2(cos(a)*38.,sin(a)*38.)+.73*d);
    float3 pigment=mix(sun,float3(.904,.073,.182),ss(-.63,.49,p.y));
    pigment+=.32*sun*ss(.37,.06,abs(d-.539));
    c=mix(c,feather*pigment,ss(.774,.684,d));
    c+=halo*.617*ss(.063,.021,abs(d-.807));
    c+=sun*ss(.06,.009,abs(d-.471));
    float pupil=length(p*float2(1.43,1.));
    c=mix(c,dusk,ss(.49,.371,pupil));
    c=mix(c,sky,ss(.327,.071,pupil)*.18);
    float gleam=ss(.137,.094,length(p-float2(-.181,.291)));
    gleam+=ss(.091,.056,length(p-float2(.271,.231)))+.416*ss(.097,.062,length(p-float2(.106,-.331)));
    c+=float3(1.867)*gleam;
    c+=sky*ss(.81,.961,1.-saturate(dot(n,viewer)))*.39;
    return c;
}
