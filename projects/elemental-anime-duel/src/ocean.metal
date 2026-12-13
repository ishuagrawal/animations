// Ink printed through the background during a held impact. The foreground
// comes from the regular depth-tested performance and the same camera.
float3 impactPlate(float2 uv,constant Uniforms& u){
    float2 q=(uv-u.center.xy)*float2(u.film.x/u.film.y,1.);
    float a=atan2(q.y,q.x)/TAU;
    float r=length(q);
    float tick=floor(u.clock.x*18.);
    float n=noise(float2(a*394,tick))+.32*noise(float2(a*721,tick));
    float e=ss(.62,.91,n)*ss(.26,.89,r);
    float3 c=u.plate.xyz*(.88+.16*noise(uv*19.)-.41*e);
    float speed=ss(.412,.38,abs(.41-r+noise(float2(a*54,tick))*.026));
    c=mix(c,c*.49,ss(.215,.68,r)*ss(.71,1.,n));
    c+=float3(.12,.11,.07)*ss(.52,.03,r);
    c+=.068*ss(.008,.0,abs(r-.45+n*.012))*speed;
    return c;
}
float3 tidalInk(float2 uv,float3 tint,float3 normal,float rim,float2 spec,constant Uniforms& u){
    float t=u.weather.x;
    float seed=spec.x;
    float v=uv.y;
    float2 p=uv*float2(25.,6.7)+float2(seed,-1.23*t);
    float3 deep=float3(.039,.024,.208);
    float3 indigo=float3(.047,.124,.504);
    float3 sea=float3(.018,.403,.763);
    float3 aqua=float3(.022,.758,.929);
    float3 foam=float3(.672,1.057,1.193);
    float striation=fb(p*float2(.69,.47)+2.51);
    float2 q=p+float2(striation*1.95+v*2.2,.76*striation);
    float broad=fb(q);
    float secondary=fb(q*float2(3.71,1.29)+2.23*broad);
    float micro=fb(q*float2(12.7,4.51)+4.9*secondary);
    float light=.47*saturate(dot(normal,u.key.xyz))+.37*rim;
    float score=light*.69+.56*broad+.29*secondary+.14*micro+.25*ss(.27,.93,v);
    float3 c=mix(deep,indigo,ss(.504,.539,score));
    c=mix(c,sea,ss(.74,.761,score));
    c=mix(c,aqua,ss(.872,.896,score));
    float channels=sin((uv.x+.018*striation+.008*secondary+.007*sin(v*12.))*430.+v*13.);
    c+=float3(.012,.113,.123)*channels*(.46+.5*ss(.35,.56,broad));
    float m=ss(.013,.0038,abs(score-.709))*.43+.78*ss(.025,.011,abs(score-.897));
    float3 streak=mix(aqua,foam,ss(.38,.64,micro));
    c=mix(c,streak,saturate(m)*ss(.22,.5,secondary));
    float2 capV=uv*float2(44.,28.)+float2(0,-3.97*t)+seed;
    float cloud=fb(capV+3.*fb(capV*float2(.57,.34)))+.186*micro;
    float cap=ss(.814,.969,v)+.57*ss(.0,.13,1.-v)+.69*ss(.123,.02,v);
    float foaminess=cloud+cap*.33-.23*ss(.43,.81,1.-v);
    float cells=voronoi(capV*1.23+secondary*2.);
    float froth=ss(.78,.817,foaminess)+ss(.052,.021,cells)*ss(.529,.883,foaminess);
    c=mix(c,foam*(.72+.41*micro),saturate(froth));
    c+=foam*ss(.79,.864,rim)*.212;
    return c*tint;
}
