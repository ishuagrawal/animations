#pragma once
#include "geo.hpp"
#include <unordered_map>

namespace Fluid {
// Compact-support particle field. Only 8-cubed regions touched by a
// particle are evaluated. A halo on the low faces of each tile means
// identical surface positions on both sides, including the field normals.
struct Sample {
    V pos;
    float inverseRange2,foam;
};
struct Tile {
    int x,y,z;
    vector<int> samples;
};
struct Surface {
    float cell;
    V origin;
    vector<Sample> points;
    vector<Tile> tiles;
    std::unordered_map<uint64_t,int> lookup;
    float age=0;
    Surface(V centre,float h,float q):cell(h),origin(centre),age(q){
        lookup.reserve(3907);points.reserve(16081);tiles.reserve(2841);
    }
    // Kernel radius at the .21 contour, in metres
    void fill(V position,float radius,float air){
        if(radius<cell*.31f||position.y+radius*2<look.ground)return;
        V q=(position-origin)/cell;
        float r=radius*1.576f/cell;
        int id=(int)points.size();
        points.push_back({q,1.f/(r*r),air});
        auto index=[](float x){return int(floorf(x*.125f));};
        for(int z=index(q.z-r-1);z<=index(q.z+r+2);z++)
        for(int y=index(q.y-r-1);y<=index(q.y+r+2);y++)
        for(int x=index(q.x-r-1);x<=index(q.x+r+2);x++){
            V delta=V{float(x*8+4),float(y*8+4),float(z*8+4)}-q;
            V gap={max(0.f,fabsf(delta.x)-6),max(0.f,fabsf(delta.y)-6),max(0.f,fabsf(delta.z)-6)};
            if(len2(gap)>r*r)continue;
            uint64_t key=uint64_t(x+16384)+(uint64_t(y+16384)<<16)+(uint64_t(z+16384)<<32);
            auto added=lookup.emplace(key,int(tiles.size()));
            if(added.second)tiles.push_back({8*x,8*y,8*z,{}});
            tiles[added.first->second].samples.push_back(id);
        }
    }
    struct Field {float m=0,air=0;};
    static constexpr int L=12,H=L*L;
    void triangulate(const Tile& tile){
        constexpr float iso=.203f;
        Field density[L*L*L]{};
        V base={float(tile.x-2),float(tile.y-2),float(tile.z-2)};
        for(int id:tile.samples){
            const auto& pt=points[id];V p=pt.pos-base;
            float r=1/sqrtf(pt.inverseRange2);
            int a=max(0,int(ceilf(p.x-r))),b=min(L-1,int(floorf(p.x+r)));
            int c=max(0,int(ceilf(p.y-r))),d=min(L-1,int(floorf(p.y+r)));
            for(int z=max(0,int(ceilf(p.z-r)));z<=min(L-1,int(floorf(p.z+r)));z++){
                float zz=sq(p.z-z);
                for(int y=c;y<=d;y++){
                    float yz=sq(p.y-y)+zz;if(yz*pt.inverseRange2>=1)continue;
                    Field* row=density+z*H+y*L;
                    for(int x=a;x<=b;x++){
                        float h=max(0.f,1-(sq(p.x-x)+yz)*pt.inverseRange2);
                        float w=h*h*h;row[x].m+=w;row[x].air+=pt.foam*w;
                    }
                }
            }
        }
        constexpr int stride[]={1,L,H};
        constexpr int offsets[]={0,1,L,L+1,H,H+1,H+L,H+L+1};
        constexpr int first[]={0,2,4,6,0,1,4,5,0,1,2,3};
        u32 ix[L*L*L]{};
        for(int z=1;z<=9;z++)for(int y=1;y<=9;y++)for(int x=1;x<=9;x++){
            int i=x+y*L+z*H;
            const Field* f=density+i;
            bool inside=f[0].m>iso;
            int flags=0;
            for(int j=0;j<8;j++)flags|=int(f[offsets[j]].m>iso)<<j;
            if(flags==0||flags==255)continue;
            // One representative for the crossings of a dual cell.
            V pos,grad;int count=0;
            float air=0;
            for(int edge=0;edge<12;edge++){
                int axis=edge>>2;
                int v=first[edge];
                if(((flags>>v)^(flags>>(v+(1<<axis))))%2==0)continue;
                int a=offsets[v],b=a+stride[axis];
                float k=(iso-f[a].m)/(f[b].m-f[a].m);
                V offset{float(v&1),float((v>>1)&1),float((v>>2)&1)};
                offset[axis]=k;
                pos+=offset;
                for(int j=0;j<3;j++){
                    int s=stride[j];
                    grad[j]+=lerp(f[a-s].m-f[a+s].m,f[b-s].m-f[b+s].m,k);
                }
                air+=lerp(f[a].air,f[b].air,k)/iso;
                count++;
            }
            if(!count)continue;
            float fraction=1.f/count;
            V o=(base+V{float(x),float(y),float(z)}+pos*fraction)*cell+origin;
            float bubble=sat(air*fraction);
            V n=unit(grad);
            float thickness=cell*(2.03f+2.47f*ss(.09f,3.f,len(grad)*fraction));
            V blue={.026f,.339f,.631f};
            ix[i]=pen->size();
            pen->v.push_back(vx(Pt{o,blue,1,bubble,thickness,n},POUR,age,0));
            if(x<2||y<2||z<2)continue;
            for(int j=0;j<3;j++){
                if(inside==(f[stride[j]].m>iso))continue;
                int a=stride[(j+1)%3],b=stride[(j+2)%3];
                if(inside)std::swap(a,b);
                pen->quad(ix[i],ix[i-a],ix[i-a-b],ix[i-b]);
            }
        }
    }
    void draw(){
        LayerScope l(LIQUID);InkGroup id(-1);
        for(auto& tile:tiles)triangulate(tile);
    }
};
}
