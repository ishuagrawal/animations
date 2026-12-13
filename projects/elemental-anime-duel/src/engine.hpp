#pragma once
#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#import <CoreGraphics/CoreGraphics.h>
#import <ImageIO/ImageIO.h>
#include "scene.hpp"

namespace GPU {
using Tex=id<MTLTexture>;
using Buf=id<MTLBuffer>;
using Enc=id<MTLRenderCommandEncoder>;
using CB=id<MTLCommandBuffer>;
using RP=id<MTLRenderPipelineState>;
using CP=id<MTLComputePipelineState>;
constexpr auto half4=MTLPixelFormatRGBA16Float;
constexpr auto depth=MTLPixelFormatDepth32Float;
struct Store {
    Buf v=nil,i=nil;u32 count=0;
    void fill(id<MTLDevice> dev,Mesh& m){
        auto assign=[&](Buf __strong &b,void* ptr,size_t size){
            if(!b||b.length<size)b=[dev newBufferWithLength:(size+size/4+8191)/4096*4096 options:MTLResourceStorageModeShared];
            if(!b)throw std::runtime_error("Out of buffer storage");
            memcpy(b.contents,ptr,size);
        };
        count=m.index.size();
        if(!count)return;
        assign(v,m.v.data(),m.v.size()*sizeof(Vertex));assign(i,m.index.data(),count*sizeof(u32));
    }
    void draw(Enc e){
        if(!count)return;
        [e setVertexBuffer:v offset:0 atIndex:0];
        [e drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:count indexType:MTLIndexTypeUInt32 indexBuffer:i indexBufferOffset:0];
    }
};
struct Target {Tex color=nil,aux=nil,z=nil;};
inline string readSrc(const char *file){
    std::ifstream f(file);if(!f)throw std::runtime_error(file);return {std::istreambuf_iterator<char>(f),{}};
}
inline void writePNG(const string& file,void* buf,int w,int h){
    CFURLRef url=(__bridge CFURLRef)[NSURL fileURLWithPath:[NSString stringWithUTF8String:file.c_str()]];
    CGColorSpaceRef cs=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    CGDataProviderRef src=CGDataProviderCreateWithData(nullptr,buf,w*h*4,nullptr);
    CGImageRef im=CGImageCreate(w,h,8,32,w*4,cs,CGBitmapInfo(kCGBitmapByteOrder32Big)|CGBitmapInfo(kCGImageAlphaNoneSkipLast),src,nullptr,false,kCGRenderingIntentDefault);
    CGImageDestinationRef dest=CGImageDestinationCreateWithURL(url,CFSTR("public.png"),1,nullptr);
    if(!dest)throw std::runtime_error("Cannot open output image "+file);
    CGImageDestinationAddImage(dest,im,nullptr);
    if(!CGImageDestinationFinalize(dest))throw std::runtime_error("PNG write failed "+file);
    CFRelease(dest);CGImageRelease(im);CGDataProviderRelease(src);CGColorSpaceRelease(cs);
}
struct Engine {
    int w,h,sw,sh,ssize;
    id<MTLDevice> dev;
    id<MTLCommandQueue> queue;
    id<MTLLibrary> lib;
    id<MTLDepthStencilState> closer,read,always,shadow;
    RP solid,liquid,sky,shadowPass,alpha,add,over;
    CP ink,blur,glow,compose,sample,resolve,volumeMap,clouds;
    Target full,refl;
    Tex shadowMap,paint,focus,bloom,out,accum,placeholder,cloudField,cloudColor;
    int cw=0,ch=0;
    Buf screen;
    array<Store,LAYERS> buffers;
    Store landscape;
    bool useStatic=false;
    int samples;
    bool verbose;
    Engine(int width,int height,int sc,int spp,bool verbose):w(width),h(height),sw(w*sc),sh(h*sc),ssize(width>1600?3072:2048),samples(spp),verbose(verbose){
        dev=MTLCreateSystemDefaultDevice();
        if(!dev)throw std::runtime_error("A Metal-capable device is required. Run outside a GPU-restricted sandbox.");
        queue=[dev newCommandQueue];
        string body="#include <metal_stdlib>\nusing namespace metal;\ntypedef float4 F4;\n"+readSrc("src/shared.h")+"\n"+readSrc("src/noise.metal")+"\n"+readSrc("src/air.metal")+"\n"+readSrc("src/ocean.metal")+"\n"+readSrc("src/taiko.metal")+"\n"+readSrc("src/calendar.metal")+"\n"+readSrc("src/spirits.metal")+"\n"+readSrc("src/firelight.metal")+"\n"+readSrc("src/surface.metal")+"\n"+readSrc("src/liquid.metal")+"\n"+readSrc("src/lens.metal");
        NSError *err=nil;
        lib=[dev newLibraryWithSource:[NSString stringWithUTF8String:body.c_str()] options:nil error:&err];
        if(!lib)throw std::runtime_error(err.localizedDescription.UTF8String);
        auto rp=[&](NSString *vs,NSString *fs,int mode=0)->RP{
            auto d=[MTLRenderPipelineDescriptor new];d.vertexFunction=[lib newFunctionWithName:vs];
            if(fs){
                d.fragmentFunction=[lib newFunctionWithName:fs];
                d.colorAttachments[0].pixelFormat=half4;d.colorAttachments[1].pixelFormat=half4;
                if(mode){
                    auto a=d.colorAttachments[0];a.blendingEnabled=YES;
                    a.sourceRGBBlendFactor=MTLBlendFactorSourceAlpha;
                    a.destinationRGBBlendFactor=(mode==2?MTLBlendFactorOne:MTLBlendFactorOneMinusSourceAlpha);
                    a.sourceAlphaBlendFactor=MTLBlendFactorZero;a.destinationAlphaBlendFactor=MTLBlendFactorOne;
                    d.colorAttachments[1].writeMask=MTLColorWriteMaskNone;
                }
            }
            d.depthAttachmentPixelFormat=depth;
            NSError* e=nil;RP p=[dev newRenderPipelineStateWithDescriptor:d error:&e];
            if(!p)throw std::runtime_error(e.localizedDescription.UTF8String);return p;
        };
        auto cp=[&](NSString* name)->CP{
            NSError* e=nil;auto fn=[lib newFunctionWithName:name];if(!fn)throw std::runtime_error(name.UTF8String);
            CP p=[dev newComputePipelineStateWithFunction:fn error:&e];
            if(!p)throw std::runtime_error(e.localizedDescription.UTF8String);return p;
        };
        auto depthMode=[&](MTLCompareFunction f,bool write){
            auto d=[MTLDepthStencilDescriptor new];d.depthCompareFunction=f;d.depthWriteEnabled=write;
            return [dev newDepthStencilStateWithDescriptor:d];
        };
        closer=depthMode(MTLCompareFunctionGreaterEqual,true);read=depthMode(MTLCompareFunctionGreaterEqual,false);
        always=depthMode(MTLCompareFunctionAlways,false);shadow=depthMode(MTLCompareFunctionLess,true);
        solid=rp(@"perspective",@"surface");liquid=rp(@"perspective",@"caustic");sky=rp(@"panorama",@"skyscape");
        shadowPass=rp(@"occluder",nil);alpha=rp(@"perspective",@"lightFX",1);
        add=rp(@"perspective",@"lightFX",2);over=rp(@"perspective",@"lightFX",1);
        ink=cp(@"ink");blur=cp(@"lens");glow=cp(@"bloom");compose=cp(@"compose");
        sample=cp(@"accumulate");resolve=cp(@"resolve");
        volumeMap=cp(@"cellMap");clouds=cp(@"nimbus");
        auto make=[&](int x,int y,MTLPixelFormat fmt,bool mips=false,bool target=false){
            auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:fmt width:x height:y mipmapped:mips];
            d.usage=MTLTextureUsageShaderRead|(target?MTLTextureUsageRenderTarget:MTLTextureUsageShaderWrite);
            d.storageMode=MTLStorageModePrivate;Tex t=[dev newTextureWithDescriptor:d];
            if(!t)throw std::runtime_error("Out of texture storage");
            return t;
        };
        auto target=[&](int x,int y){return Target{make(x,y,half4,false,true),make(x,y,half4,false,true),make(x,y,depth,false,true)};};
        full=target(sw,sh);refl=target(max(1,sw/2),max(1,sh/2));
        shadowMap=make(ssize,ssize,depth,false,true);placeholder=make(2,2,half4);
        paint=make(sw,sh,half4);focus=make(sw,sh,half4);bloom=make(sw/2,sh/2,half4,true);
        out=make(w,h,MTLPixelFormatRGBA8Unorm);
        cw=clamp(sw/2,192,1920);ch=max(2,cw*sh/sw);
        cloudColor=make(cw,ch,half4);
        if(samples>1)accum=make(w,h,half4);else accum=make(1,1,half4);
        screen=[dev newBufferWithLength:w*h*4 options:MTLResourceStorageModeShared];
        if(verbose)fprintf(stderr,"%s • %d x %d → %d x %d  • %dx temporal\n",dev.name.UTF8String,sw,sh,w,h,samples);
    }
    void world(Mesh& m){landscape.fill(dev,m);useStatic=landscape.count>0;}
    void uniforms(Enc enc,Uniforms& u){
        [enc setVertexBytes:&u length:sizeof(u) atIndex:1];
        [enc setFragmentBytes:&u length:sizeof(u) atIndex:1];
    }
    void cast(CB cb){
        auto d=[MTLRenderPassDescriptor renderPassDescriptor];d.depthAttachment.texture=shadowMap;
        d.depthAttachment.loadAction=MTLLoadActionClear;d.depthAttachment.clearDepth=1;
        d.depthAttachment.storeAction=MTLStoreActionStore;
        Enc e=[cb renderCommandEncoderWithDescriptor:d];[e setRenderPipelineState:shadowPass];
        [e setDepthStencilState:shadow];[e setDepthBias:.00003 slopeScale:1.25 clamp:.001];
        Uniforms u=film.uniforms(ssize,ssize,2);[e setVertexBytes:&u length:sizeof(u) atIndex:1];
        if(look.shadows){
            if(useStatic)landscape.draw(e);
            buffers[LAND].draw(e);buffers[ACTORS].draw(e);
        }
        [e endEncoding];
    }
#include "survey.inc"
    void mainpass(CB cb,Target& tgt,int pass,bool isolated=false){
        auto d=[MTLRenderPassDescriptor renderPassDescriptor];d.depthAttachment.texture=tgt.z;
        d.depthAttachment.loadAction=MTLLoadActionClear;d.depthAttachment.clearDepth=0;
        bool refract=!isolated&&buffers[LIQUID].count>0;
        d.depthAttachment.storeAction=refract?MTLStoreActionStore:MTLStoreActionDontCare;
        for(int i=0;i<2;i++){
            d.colorAttachments[i].texture=i?tgt.aux:tgt.color;
            d.colorAttachments[i].loadAction=MTLLoadActionDontCare;
            d.colorAttachments[i].storeAction=MTLStoreActionStore;
        }
        Enc e=[cb renderCommandEncoderWithDescriptor:d];
        auto u=film.uniforms(tgt.z.width,tgt.z.height,pass);uniforms(e,u);
        [e setRenderPipelineState:sky];[e setDepthStencilState:always];[e drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
        [e setRenderPipelineState:solid];[e setDepthStencilState:closer];
        [e setFragmentTexture:shadowMap atIndex:0];
        [e setFragmentTexture:pass||!look.reflect?placeholder:refl.color atIndex:1];
        buffers[ACTORS].draw(e);if(isolated){[e endEncoding];return;}
        buffers[MAGIC].draw(e);
        if(!pass)buffers[OCEAN].draw(e);
        buffers[LAND].draw(e);
        if(useStatic)landscape.draw(e);
        if(refract){
            // Finish the opaque set and snapshot it ahead of the moving
            // water. Reuse the lens targets before their post pass.
            [e endEncoding];
            auto copy=[cb blitCommandEncoder];
            auto cp=[&](Tex src,Tex dst){
                [copy copyFromTexture:src sourceSlice:0 sourceLevel:0 sourceOrigin:MTLOriginMake(0,0,0)
                 sourceSize:MTLSizeMake(src.width,src.height,1) toTexture:dst destinationSlice:0 destinationLevel:0
                 destinationOrigin:MTLOriginMake(0,0,0)];
            };
            cp(tgt.color,paint);cp(tgt.aux,focus);
            [copy endEncoding];
            d.depthAttachment.loadAction=MTLLoadActionLoad;
            d.depthAttachment.storeAction=MTLStoreActionDontCare;
            for(int j=0;j<2;j++)d.colorAttachments[j].loadAction=MTLLoadActionLoad;
            e=[cb renderCommandEncoderWithDescriptor:d];uniforms(e,u);
            [e setRenderPipelineState:liquid];[e setDepthStencilState:closer];
            [e setFragmentTexture:shadowMap atIndex:0];
            [e setFragmentTexture:pass||!look.reflect?placeholder:refl.color atIndex:1];
            [e setFragmentTexture:paint atIndex:2];
            [e setFragmentTexture:focus atIndex:3];
            buffers[LIQUID].draw(e);
        }
        [e setDepthStencilState:read];[e setRenderPipelineState:alpha];buffers[TRANSLUCENT].draw(e);
        [e setRenderPipelineState:add];buffers[LIGHTS].draw(e);
        if(!pass){[e setDepthStencilState:always];[e setRenderPipelineState:over];buffers[OVERLAY].draw(e);}
        [e endEncoding];
    }
    void post(CB cb,int s){
        auto u=film.uniforms(sw,sh,0);
        u.weather.z=s;u.weather.w=samples;
        auto compute=[&](CP p,int x,int y,std::initializer_list<Tex> ts){
            auto c=[cb computeCommandEncoder];[c setComputePipelineState:p];
            [c setBytes:&u length:sizeof(u) atIndex:0];
            int i=0;for(auto t:ts){[c setTexture:t atIndex:i++];}
            [c dispatchThreads:MTLSizeMake(x,y,1) threadsPerThreadgroup:MTLSizeMake(16,8,1)];
            [c endEncoding];
        };
        if(look.cloudSea>0){
            if(!cloudField){
                const int size=112;
                auto d=[MTLTextureDescriptor new];
                d.textureType=MTLTextureType3D;d.pixelFormat=MTLPixelFormatRGBA8Unorm;
                d.width=size;d.height=size;d.depth=size;
                d.usage=MTLTextureUsageShaderRead|MTLTextureUsageShaderWrite;
                d.storageMode=MTLStorageModePrivate;
                cloudField=[dev newTextureWithDescriptor:d];
                auto c=[cb computeCommandEncoder];[c setComputePipelineState:volumeMap];
                [c setTexture:cloudField atIndex:0];
                [c dispatchThreads:MTLSizeMake(size,size,size) threadsPerThreadgroup:MTLSizeMake(8,4,4)];
                [c endEncoding];
            }
            compute(clouds,cw,ch,{full.aux,cloudField,cloudColor});
        }
        compute(ink,sw,sh,{full.color,full.aux,paint,cloudColor});
        compute(blur,sw,sh,{paint,full.aux,focus});
        compute(glow,sw/2,sh/2,{focus,bloom});
        auto m=[cb blitCommandEncoder];[m generateMipmapsForTexture:bloom];[m endEncoding];
        compute(compose,w,h,{focus,bloom,full.aux,out});
        if(samples>1){
            compute(sample,w,h,{out,accum});
            if(s==samples-1)compute(resolve,w,h,{accum,out});
        }
        if(s==samples-1){
            auto b=[cb blitCommandEncoder];
            [b copyFromTexture:out sourceSlice:0 sourceLevel:0 sourceOrigin:MTLOriginMake(0,0,0) sourceSize:MTLSizeMake(w,h,1) toBuffer:screen destinationOffset:0 destinationBytesPerRow:w*4 destinationBytesPerImage:w*h*4];
            [b endEncoding];
        }
    }
    void draw(int s=0,bool audit=false){
        for(int i=0;i<LAYERS;i++){if(audit)layers[i].check();buffers[i].fill(dev,layers[i]);}
        CB cb=[queue commandBuffer];
        cast(cb);if(look.reflect)mainpass(cb,refl,1);
        if(clean&&s==samples-1){mainpass(cb,full,0,true);capture(cb,clean);}
        mainpass(cb,full,0);
        if(print&&s==samples-1)capture(cb,print);
        post(cb,s);
        [cb commit];[cb waitUntilCompleted];
        if(cb.status==MTLCommandBufferStatusError)throw std::runtime_error(cb.error.localizedDescription.UTF8String);
        if(clean&&s==samples-1)measure();
    }
    void save(string path){
        if(path=="-"){if(fwrite(screen.contents,1,w*h*4,stdout)!=size_t(w*h*4))throw std::runtime_error("Video pipe closed");}
        else if(!path.empty())writePNG(path,screen.contents,w,h);
    }
};
}
