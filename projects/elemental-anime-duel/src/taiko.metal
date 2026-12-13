// Dye and gold leaf on a taut hide. All decoration is in object space and
// moves with the membrane. Fine ink is bandwidth limited at grazing angles.
float seigaiha(float2 p){
    float s=floor(p.y);
    float2 st=fract(p+.5*float2(s,0.));
    float2 q=float2(st.x-.5,st.y*.5);
    float r=length(q);
    if(r>.5)r=length(float2(.5-abs(q.x),q.y-.5));
    float line=abs(fract(8.*r)-.5);
    return ss(.171,.064,line)*ss(.5,.38,r)+ss(.499,.478,r)*ss(.436,.467,r);
}
float3 drumDye(float2 st,float3 p,float3 n,float3 v,float vis,float pulse,float pressure,constant Uniforms& u){
    float2 xy=st;
    float theta=atan2(xy.y,xy.x)/TAU;
    float2 grain=p.xz*14.3;
    float rough=fb(grain*.069+.33);
    float detail=fb(grain*.31+rough*.29);
    float tiny=noise(grain*2.94+.26*detail);
    float2 mark=xy+float2(.0019*rough-.0009,.0023*detail-.00086);
    float rad=length(mark);
    float c=cos(TAU*theta*12.);
    float A=abs(fract(theta*12.+.5)-.5);
    float B=abs(fract(theta*24.+.5)-.5);
    float C=abs(fract(theta*48.+.5)-.5);
    float4 k=abs(rad-float4(.211,.318,.722,.824));
    float ring=min(min(k.x,k.y),min(k.z,k.w));
    float border=min(abs(rad-.953),abs(rad-.965));
    float2 silk=xy*4.39;
    float spot=fb(silk+detail*.28);
    float mottling=.43*rough+.39*detail+.18*tiny;
    float3 parchment=mix(float3(.762,.459,.307),float3(1.03,.886,.638),.57*spot+.79*rough-.18);
    float3 ink=float3(.253,.124,.149);
    float3 vermilion=float3(.642,.119,.097);
    float3 ultramarine=float3(.074,.121,.219);
    float3 gold=float3(1.12,.627,.257);
    float3 base=parchment*(.83+.31*mottling);
    float goldInk=.0;
    float falloff=length(fwidth(xy));
    float crisp=ss(.014,.002,falloff);
    // A sun disc, a pair of crescent sails and interlocking petals.
    
    float floral=abs(fract(theta*8.+.5)-.5);
    float r0=.378+.257*sq(1.-2.*floral);
    float thick=rad-r0;
    float rf=.421+.236*sqrt(1.-A*1.86);
    float arc=rad-rf;
    float inside=ss(.009,.0,thick)*ss(.28,.35,rad);
    float rayMask=ss(.008,.001,abs(arc))+ss(.007,.001,abs(thick-.018));
    float split=sin(theta*TAU+15.1*rad);
    float sail=ss(-.36,-.31,split);
    float twist=abs(fract(theta*2.+2.11*rad)-.5);
    
    float inner=ss(.275,.266,rad);
    float join=ss(.031,.009,abs(split+.34));
    float2 reef=mark*float2(22.,38.);
    float fans=seigaiha(reef);
    float paper=seigaiha(reef*.61+.73);
    base=mix(base,ink,.139*paper*crisp);
    float3 back=mix(ultramarine,vermilion,sail)*(.78+.26*spot);
    float sheen=ss(.039,.001,abs(fract(twist*7.)-.5));
    float2 hook0=mark-float2(.191,-.008);
    float2 hook1=mark+float2(.191,-.008);
    float hook=min(length(hook0),length(hook1));
    float medallion=ss(.053,.041,hook);
    back=mix(back,gold,.31*fans*crisp+.67*medallion+.41*sheen*ss(.161,.117,rad));
    back=mix(back,ultramarine,ss(.034,.027,hook));
    back=mix(back,vermilion,ss(.017,.012,hook));
    base=mix(base,back,.94*inner);
    float clover=ss(.011,.005,abs(rad-.292+.013*cos(theta*TAU*8.)));
    float rays=ss(.13,.06,abs(sin(theta*TAU*23.)))*ss(.24,.267,rad)*ss(.315,.283,rad);
    float jewel=ss(.059,.054,rad);
    base=mix(base,gold,.83*jewel+.26*rays);
    base=mix(base,ink,ss(.046,.042,rad));
    base=mix(base,vermilion,ss(.037,.029,rad));
    goldInk+=inner*(join+ss(.005,.001,abs(rad-.264))+ss(.006,.003,abs(hook-.058)));
    goldInk+=ss(.006,.001,abs(rad-.311))+clover;
    goldInk+=ss(.009,.004,abs(rad-.372+.021*cos(theta*TAU*12.)));
    float fold=.5+.5*cos(theta*TAU*8.);
    float notch=.397+.233*pow(fold,3.);
    float point=ss(.01,.004,abs(rad-notch));
    base=mix(base,ink,.37*inside+.35*point);
    float petal=ss(.82,.96,fold)*ss(.371,.485,rad)*ss(.619,.473,rad);
    base=mix(base,vermilion,.43*ss(.296,.329,rad)*ss(.69,.43,rad)*(.37+.63*saturate(c))+.26*petal);
    float diamond0=abs(rad-.676)+.31*B;
    float beading=ss(.022,.014,diamond0);
    float filigree=ss(.33,.37,rad)*ss(.739,.699,rad);
    float curve=abs(rad-.621+.166*pow(abs(sin(theta*TAU*8.)),1.67));
    float sub=ss(.037,.017,abs(fract(theta*16.+.5)-.5))*ss(.437,.467,rad)*ss(.649,.611,rad);
    goldInk+=filigree*(ss(.004,.0007,curve)+.61*point+.72*sub)+beading;
    base=mix(base,ink,.73*ss(.005,.0,ring)+.47*rayMask+.47*beading);
    base=mix(base,ultramarine,.613*ss(.713,.725,rad)*ss(.832,.796,rad));
    float flower=abs(rad-.76-.043*cos(theta*24.*TAU));
    goldInk+=ss(.004,.001,flower)+ss(.008,.001,abs(rad-.798));
    goldInk+=ss(.008,.002,abs(thick-.032))*.71;
    float collar=ss(.817,.828,rad)*ss(.962,.954,rad);
    float chevron=abs(rad-.844-.071*(1.-B*2.));
    float diamonds=length(float2(.137*B,rad-.892));
    base=mix(base,ultramarine,collar*.87);
    base=mix(base,vermilion,.77*ss(.025,.019,diamonds));
    base=mix(base,vermilion,ss(.969,.983,rad));
    float detail0=ss(.0043,.001,abs(chevron-.0165))+.93*ss(.0037,.0,abs(chevron-.0225));
    float ticks=ss(.035,.012,C)*ss(.744,.76,rad)*ss(.819,.793,rad);
    goldInk+=ss(.004,.0,abs(diamonds-.034))+ticks;
    goldInk+=detail0*collar+.71*ss(.005,.001,abs(ring-.009));
    goldInk+=ss(.005,.001,border);
    float ridge=saturate(goldInk*(.55+.61*crisp));
    float wear=ss(.363,.471,mottling);
    base=mix(base,parchment,.286*(1.-wear)+.073);
    float goldness=ss(.57,.93,dot(reflect(-v,n),normalize(u.key.xyz)));
    base=mix(base,gold*(.86+.32*goldness),ridge*(.78+.21*wear));
    base+=.036*(tiny-.5)*crisp;
    // Occlusion and reflected colour from the two pairs of boots.
    float shadeGround=1.;
    float3 glow=float3(0);
    for(int i=0;i<4;i++){
        float3 delta=p-u.foot[i].xyz;
        float d=length(delta.xz);
        float near=ss(.391,.0,abs(delta.y));
        shadeGround*=1.-.713*ss(.22,.024,d)*near;
    }
    for(int j=0;j<2;j++){
        float3 delta=p-u.roots[j].xyz;
        float k=exp(-dot(delta.xz,delta.xz)*2.68-1.54*max(.0,-delta.y-.752));
        shadeGround*=1.-k*.37;
        glow+=k*(j==0?u.fire.xyz:u.ice.xyz)*.116;
    }
    float az=sin(theta*TAU*12.+1.1);
    float fall=.073*az*ss(.237,.732,rad)+.96-.261*ss(.19,1.,rad);
    float lambert=.61+.49*dot(n,u.key.xyz);
    float3 shade=mix(u.shade.xyz*float3(.533,.471,.61),u.ambient.xyz,ss(.052,.661,vis)*.87+.09);
    base=base*lambert*(shade+.12)*fall*shadeGround*1.21;
    base+=glow+.084*gold*ridge*(.4+goldness);
    float glint=.96-.19*cos(theta*TAU*3.+.61*u.weather.x);
    base+=.17*gold*ridge*glint;
    base+=gold*.064*ss(.967,.813,rad)*(1.-inner);
    base+=.306*gold*ss(.63,.98,rad)*(.77+.26*az);
    base+=saturate(abs(pulse))*mix(float3(1.34,.41,.048),float3(.053,.982,1.46),ss(0.,-.3,pressure))*.41;
    return base;
}
