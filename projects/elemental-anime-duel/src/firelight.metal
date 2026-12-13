// Front-to-back integration through a bounded plume. Input coordinates
// travel with the hand. Rising gas stretches, curls and sheds its tip.
// The core uses the same stepped amber and ochre as the character art.
float4 fireVolume(float3 position,float3 up,float3 origin,float size,float t,float power,
                  constant Uniforms& u){
    float3 center=origin+up*(size*.614);
    float3 surface=(position-center)/size;
    float3 direction=normalize(position-u.eye.xyz);
    float face=dot(-direction,surface);
    if(face<=0.)discard_fragment();
    float3 right=normalize(cross(up,abs(up.z)<.996?float3(0,0,1):float3(1,0,0)));
    float3 front=cross(right,up);
    float3x3 basis=transpose(float3x3(right,up,front));
    float3 axis=basis*direction;
    float3 near=basis*surface+float3(0,.614,0);
    float3 mid=near+axis*face;
    // Outside the occupied cylinder, avoid evaluating the noise field.
    float shift=clamp(-dot(mid.xz,axis.xz)/max(.00001,dot(axis.xz,axis.xz)),-face,face);
    float3 closest=mid+axis*shift;
    if(length(closest.xz)>.604||abs(mid.y-.632)>.74+abs(axis.y*face))discard_fragment();
    float a=0.,burn=0.,veil=0.;
    float stride=2.*face/32.;
    float3 light=0.;
    float flicker=1.+.106*sin(TAU*(2.81*t+.011))+.065*sin(TAU*(t*4.81+1.17));
    float3 phase=float3(t*.419,-t*2.75,t*.487);
    for(int i=0;i<32;i++){
        float3 p=near+axis*((float(i)+.5)*stride);
        float h=p.y/flicker;
        if(h<.013||h>1.272)continue;
        p.x-=.147*sin(10.74*t-5.*h)*h+.116*h*h*h;
        p.z-=.09*sin(TAU*(h*1.14-2.28*t))*h;
        float3 q=p*float3(4.08,2.21,4.08)+phase;
        float flow=noise3(q)-.5;
        float lobe=noise3(q*1.77+float3(14.7,flow*1.2,-2.04))-.5;
        p.xz+=float2(lobe,flow)*(.041+.166*h);
        float edge=length(p.xz);
        float tip=saturate(.973-h);
        float belt=ss(.0,.31,h);
        float width=(.041+.237*sqrt(belt))*sqrt(tip)*1.197;
        float proximity=width+.16*flow+.11*lobe-edge;
        if(proximity<-.103)continue;
        float fine=noise3(q*4.331+float3(lobe,.3*t,flow)*1.71)-.5;
        float shape=proximity+fine*.068+(lobe-.06)*flow*.13;
        float temper=ss(1.24,.907,h)*ss(.0,.119,h);
        float body=ss(-.039,.042,shape)*temper;
        float wisp=ss(-.084,-.008,shape)*ss(.517,1.1,h)*ss(.014,.36,flow+fine);
        float density=saturate(1.-exp(-stride*(body*8.14+wisp*6.41)));
        float heat=.389+.433*ss(.0,.159,shape)-.36*h+.321*flow+.289*lobe+.183*fine;
        float3 c=mix(float3(1.176,.023,.008),float3(1.726,.242,.013),ss(.297,.428,heat));
        c=mix(c,float3(1.817,.687,.052),ss(.465,.556,heat));
        c=mix(c,float3(1.98,1.187,.521),ss(.601,.717,heat));
        c=mix(c,float3(.537,.214,1.41),ss(.199,.051,h)*.84);
        float part=(1.-a)*density;
        light+=c*part;
        burn=max(burn,heat*body);
        veil+=stride*ss(-.099,.041,shape)*temper;
        a+=part;
        if(a>.991)break;
    }
    if(a<.001)discard_fragment();
    light=light/max(a,.001);
    light+=float3(.224,.183,.048)*ss(.59,.876,burn);
    light+=float3(.183,.022,.011)*ss(.118,.412,veil);
    light+=float3(.057,.331,.217)*ss(.781,.827,burn)*ss(.147,.317,veil);
    return float4(light,saturate(a*(.74*power+.131)));
}
