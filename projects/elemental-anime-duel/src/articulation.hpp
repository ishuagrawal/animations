#pragma once
#include "score.hpp"
namespace Score {
// Resolve the plane of each two-bone chain in character space. When a
// target passes through a pole, simply projecting the pole onto the plane
// normal to the chain can flip the elbow to the other side in one sample.
// Transport that plane with the direction of the chain. Only filter its
// remaining rotation, symmetrically about the current time. The shoulder,
// pelvis, wrist and ankle targets retain their precise authored timing.
struct Articulation {
    static constexpr int hz=192;
    using Guide=array<BendPlane,2>;
    vector<Guide> table;
    struct Plane {
        V axis,ray;
        float phase=0;
        // Turn v with the shortest rotation from unit a to unit b.
        static V carry(V v,V a,V b){
            float c=1+dot(a,b);
            if(c<.001f)return unit(reject(v,b),ortho(b));
            return v-(a+b)*(dot(v,b)/c);
        }
        void set(V direction,V pole){
            axis=unit(direction);
            ray=unit(reject(pole,axis),ortho(axis));
        }
    };
    struct ArmData {
        V up;
        float radius,dist;
        V facing{};
        float turn=0,weight=0;
    };
    struct Goal {
        V desired;
        float free;
    };
    // Round a passing arm or boot around its own joint. A straight
    // in-between through the hip would fold the shin flat against the
    // thigh and swap its direction almost instantly. Relax the path
    // between contacts, keeping planted soles and grips fixed.
    void arcs(vector<Goal>& path,int j){
        bool foot=j>=4;
        int n=int(path.size()),i=j%2;
        float clearance=foot?.256f:.188f;
        float sign=i?1.f:-1.f;
        V outward=foot?V{.64f*sign,-.71f,.11f}:V{.87f*sign,-.29f,.38f};
        vector<V> a(n),b(n);
        for(int k=0;k<n;k++){
            auto& g=path[k];
            a[k]=b[k]=g.desired;
            float close=ss(clearance*1.26f,.0f,len(g.desired));
            a[k]+=outward*(g.free*close*.139f);
        }
        for(int pass=0;pass<22;pass++){
            for(int k=1;k<n-1;k++){
                auto& g=path[k];V q=g.desired;
                if(g.free<.0001f){b[k]=q;continue;}
                V p=(a[k-1]+a[k+1])*.431f+a[k]*.061f+q*.077f;
                float h=len(p);
                // A slightly rounded boundary avoids a crease as the limb
                // leaves the exclusion sphere.
                float gap=h-clearance;
                p+=unit(p,outward)*(.5f*(sqrtf(gap*gap+.000361f)-gap));
                b[k]=lerp(q,p,g.free);
            }
            a.swap(b);
        }
        for(int k=0;k<n;k++){
            auto& s=table[k][(j%4)/2];
            V& delta=foot?s.footArc[i]:s.handArc[i];
            delta=a[k]-path[k].desired;
        }
    }
    template<class Sample>
    void roundPasses(const Sample& pose,int n){
        array<vector<Goal>,8> path;
        for(auto& v:path)v.resize(n);
        for(int k=0;k<n;k++){
            Duo d=pose(k/float(hz));
            for(int j=0;j<4;j++){
                auto& r=j<2?d.l:d.r;int i=j%2;
                auto& a=r.arms[i];auto& f=r.legs[i];
                auto& p=r.pl;
                float hold=max(p.hands[i].amount,p.support[i].amount);
                if(i==p.lead)hold=max(hold,max(p.clasp.amount,p.offer));
                float plant=max(p.ankles[i].amount,ss(.374f,.207f,p.pose.leg[i].goal.y));
                float s=i?.185f:-.185f;
                V shoulder=r.chest.at(s*(p.ice?.168f/.185f:1),.197f,-.001f);
                path[j][k]={r.base.inv(a.request-shoulder),ss(.94f,.13f,hold)};
                path[j+4][k]={r.base.inv(f.request-f.a),ss(.94f,.13f,plant)};
            }
        }
        table.resize(n);
        for(int j=0;j<8;j++)arcs(path[j],j);
    }
    static void smooth(vector<Plane>& v,float sigma){
        int count=int(v.size());
        for(int i=1;i<count;i++){
            auto& a=v[i-1];auto& b=v[i];
            V u=Plane::carry(a.ray,a.axis,b.axis);
            b.phase=a.phase+atan2f(dot(b.axis,cross(u,b.ray)),dot(u,b.ray));
        }
        int r=ceilf(hz*3.f*sigma);
        vector<float> weight(r+1);
        float sum=0;
        for(int i=0;i<=r;i++){
            weight[i]=expf(-.5f*sq(i/(hz*sigma)));
            sum+=weight[i]*(i?2:1);
        }
        for(int i=0;i<count;i++){
            auto& s=v[i];
            float a=0;
            for(int j=1;j<=r;j++){
                float prev=v[max(0,i-j)].phase;
                float next=v[min(count-1,i+j)].phase;
                a+=weight[j]*((prev-s.phase)+(next-s.phase));
            }
            s.ray=rot(s.ray,s.axis,a/sum);
        }
    }
    template<class Sample>
    void trace(const Sample& pose,float seconds){
        table.clear();
        int n=2+int(ceilf(seconds*hz));
        roundPasses(pose,n);
        array<vector<Plane>,8> path;
        array<vector<ArmData>,4> elbow;
        for(auto& v:path)v.resize(n);
        for(auto& v:elbow)v.resize(n);
        for(int k=0;k<n;k++){
            Duo d=pose(k/float(hz));
            for(int j=0;j<4;j++){
                auto& r=j<2?d.l:d.r;
                int i=j%2;
                float s=i?1:-1;
                auto& a=r.arms[i];auto& l=r.legs[i];
                auto& arm=path[j][k];
                arm.set(r.base.inv(a.goal-a.a),r.pl.pose.arm[i].pole);
                path[4+j][k].set(r.base.inv(l.goal-l.a),r.pl.pose.leg[i].pole);
                V direction=r.base.inv(a.goal-a.b);
                elbow[j][k]={
                    r.base.inv(r.chest.x*s*.56f+r.chest.y*.46f)+Y*.31f-Z*.23f,
                    len(reject(direction,arm.axis)),dot(direction,arm.axis)
                };
                if(i==r.pl.lead){
                    auto& v=elbow[j][k];
                    v.turn=-s*r.pl.pose.arm[i].twist*DEG;
                    v.weight=max(r.pl.clasp.amount,r.pl.offer);
                    v.facing=r.pl.offer>0?-Y:r.base.inv(r.pl.clasp.p);
                }
            }
        }
        table.resize(n);
        for(int j=0;j<4;j++){
            int i=j%2;
            auto& arm=path[j];
            auto& leg=path[j+4];
            smooth(arm,.0227f);
            smooth(leg,.0261f);
            vector<Plane> hand(n);
            for(int k=0;k<n;k++){
                auto& a=arm[k];auto& data=elbow[j][k];
                V fore=unit(a.axis*data.dist-a.ray*data.radius);
                V up=unit(reject(data.up,fore),ortho(fore));
                V side=unit(reject(i?X:-X,fore),up);
                hand[k].set(fore,lerp(up,side,.4f));
            }
            smooth(hand,.0237f);
            int begin=-1;
            float sum=0,weight=0,prev=0;
            // Choose the shorter continuous roll for each transition.
            // At full contact both possible turns have the same orientation.
            auto endRoll=[&](int end){
                if(begin<0)return;
                float offset=TAU*roundf(sum/(TAU*max(weight,.00001f)));
                for(int a=begin;a<end;a++)table[a][j/2].turn[i]-=offset;
                begin=-1;sum=weight=0;
            };
            for(int k=0;k<n;k++){
                auto& v=table[k][j/2];
                v.elbow[i]=arm[k].ray;v.knee[i]=leg[k].ray;v.wrist[i]=hand[k].ray;
                auto& data=elbow[j][k];
                float w=arc(data.weight);
                if(w<=.0001f){endRoll(k);continue;}
                V axis=hand[k].axis;
                V back=rot(hand[k].ray,axis,data.turn);
                V desired=unit(reject(data.facing,axis),back);
                float turn=atan2f(dot(cross(back,desired),axis),dot(back,desired));
                if(begin<0)begin=k;
                else turn+=TAU*roundf((prev-turn)/TAU);
                weight+=w;sum+=w*turn;prev=turn;
                v.turn[i]=turn;
            }
            endRoll(n);
        }
    }
    Guide at(float t)const{
        if(table.empty())return {};
        float k=clamp(t*hz,0.f,float(table.size()-1));
        int i=min(int(k),int(table.size()-2));
        Guide a=table[i];auto& b=table[i+1];
        for(int j:{0,1})for(int z:{0,1}){
            a[j].elbow[z]=lerp(a[j].elbow[z],b[j].elbow[z],k-i);
            a[j].knee[z]=lerp(a[j].knee[z],b[j].knee[z],k-i);
            a[j].wrist[z]=lerp(a[j].wrist[z],b[j].wrist[z],k-i);
            a[j].turn[z]=lerp(a[j].turn[z],b[j].turn[z],k-i);
            a[j].handArc[z]=lerp(a[j].handArc[z],b[j].handArc[z],k-i);
            a[j].footArc[z]=lerp(a[j].footArc[z],b[j].footArc[z],k-i);
        }
        return a;
    }
} swivel;
}
