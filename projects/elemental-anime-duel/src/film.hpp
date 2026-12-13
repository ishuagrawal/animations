#pragma once
#include "pollen.hpp"
#include "shedding.hpp"
namespace Score {
inline void drawScene(){
    Performance action(film.t);
    const auto& d=action.d;
    film.anim=track.physical(film.t);
    if(!film.noWorld)landscape.setting=d.realm;
    switch(d.realm){
        case COURT:lightCourt();if(!film.noWorld)lake();break;
        case SKYREALM:lightSky();break;
        case DEEP:lightReef();break;
        case RUIN:lightBelfry();break;
        case CORONA:lightCorona(d.b);break;
        default:break;
    }
    camera(d);
    FX::followImpact(d);
    if(!film.noWorld&&d.realm==CORONA&&d.b>=420)FX::Almanac::Wheel(d).draw();
    if(d.realm==CORONA&&d.b>=346.486f&&d.b<508.0f)Celestial::Plumage(sunbird(d.b)).draw();
    if(d.realm==CORONA&&d.b>390.7f&&d.b<508.0f)Celestial::Naiad(moonray(d.b)).draw();
    if(!film.noWorld&&d.realm==RUIN)FX::belfry();
    if(!film.noFX&&d.realm==CORONA&&d.b<508.0f)FX::Torch(d).draw();
    if(!film.noFX&&d.realm==CORONA&&d.b>390.7f&&d.b<508.0f)FX::Storm(d).draw();
    if(!film.noFX&&d.realm==CORONA){FX::glasshouse(d);FX::crossfire(d);FX::plucked(d);FX::backdraft(d);FX::Almanac::fall(action);FX::Almanac::Anvil(d).draw();FX::Almanac::Stress(d).draw();FX::Almanac::filigree(d);FX::Almanac::Recoil(d).draw();FX::Almanac::Inheritance(action).draw();FX::Almanac::FaultLine(d).draw();FX::Almanac::Daybreak(d).draw();}
    if(!film.noFX){FX::Aura(action).draw();FX::eventInk(d);FX::opening(d);FX::forge(d);FX::promise(d);FX::canopy(d);FX::snowAndAsh(d);FX::projectiles(d);FX::replies(d);FX::flood(d);FX::current(d);FX::undercity(d);FX::footstones();FX::Breach(d).draw();FX::Hour::sundial(d);FX::echoes(d);FX::rime(d);if(d.realm==RUIN){FX::powder();FX::accord(d);FX::launched(d);}}
    if(!film.noWorld)ambience();
    if(!film.noFX)FX::shedWater(d);
    costume(d.l,action.motion(false));costume(d.r,action.motion(true));
}
}
