    // An optional pair of object-ID mattes for checking the cut. Compare the
    // figures alone and in the environment, excluding translucent effects.
    Buf clean=nil,print=nil;
    std::ofstream survey;
    void startSurvey(string path){
        if(sw%4)throw std::runtime_error("Survey needs width divisible by 4");
        survey.open(path);
        if(!survey)throw std::runtime_error("Cannot create survey table");
        clean=[dev newBufferWithLength:sw*sh*8 options:MTLResourceStorageModeShared];
        print=[dev newBufferWithLength:sw*sh*8 options:MTLResourceStorageModeShared];
        survey<<"s,b,cut,coverage,view,face,faceseen,land,fx,near,foreground,clip,lights,level,contrast,lbody,lseen,lface,lfseen,rbody,rseen,rface,rfseen\n";
    }
    void capture(CB cb,Buf target){
        auto b=[cb blitCommandEncoder];
        [b copyFromTexture:full.aux sourceSlice:0 sourceLevel:0 sourceOrigin:MTLOriginMake(0,0,0) sourceSize:MTLSizeMake(sw,sh,1) toBuffer:target destinationOffset:0 destinationBytesPerRow:sw*8 destinationBytesPerImage:sw*sh*8];
        [b endEncoding];
    }
    void measure(){
        struct LayerID{__fp16 depth,x,y,id;};
        auto a=(const LayerID*)clean.contents;
        auto b=(const LayerID*)print.contents;
        int body[2]={},seen[2]={},face[2]={},head[2]={};
        int land=0,magic=0,foreground=0;
        float minimum=9999;
        float floor=.416f*min(len(cam.eye-cam.aim),5.f);
        for(int i=0;i<sw*sh;i++){
            float id=a[i].id,mid=b[i].id;
            if(mid==0){
                minimum=min(minimum,float(b[i].depth));
                foreground+=(b[i].depth<floor);
            }
            if(id>0&&id<40){
                bool ice=id>=20;
                bool isFace=id==(ice?21:1);
                body[ice]++;face[ice]+=isFace;
                if(id==mid){seen[ice]++;head[ice]+=isFace;}
                else if(mid==0)land++;
                else magic++;
            }
        }
        int clip=0,light=0;
        double mean=0,sum=0;
        auto c=(const unsigned char*)screen.contents;
        for(int i=0;i<w*h;i++){
            float t=(.24f*c[4*i]+.66f*c[4*i+1]+.10f*c[4*i+2])*(1.f/255.f);
            mean+=t;sum+=t*t;
            light+=t>.846f;clip+=t>.979f;
        }
        mean/=w*h;sum/=w*h;
        float scale=1.f/(sw*sh),area=1.f/(w*h);
        survey<<film.t<<','<<film.b<<','<<film.id;
        for(int x:{body[0]+body[1],seen[0]+seen[1],face[0]+face[1],head[0]+head[1],land,magic})
            survey<<','<<scale*x;
        survey<<','<<minimum<<','<<foreground*scale<<','<<area*clip<<','<<area*light<<','<<mean<<','<<sqrt(std::max(0.,sum-mean*mean));
        for(int k:{0,1})for(int x:{body[k],seen[k],face[k],head[k]})survey<<','<<x*scale;
        survey<<'\n';
    }
