// Shared by the CPU mesh builder and the Metal shading stages.
struct Vertex { F4 p,n,c,q; };
struct SunLight { F4 pos,color; };
struct Uniforms {
    F4 eye, right, up, front;         // w = near, x scale, y scale, focus
    F4 key, shade, ambient, haze;     // w = light strength, exposure, fog base and density
    F4 fire, ice, sun, sky;           // sun.xyz is a world direction, w its radius
    F4 clock, film, fx, center;
    F4 orthoX, orthoY, orthoZ, orthoO;
    F4 high, low, cloud, sea, grade;
    F4 roots[2], foot[4];
    SunLight lights[8];
    F4 weather, flash, alt, option, plate, air, plane, ephemeris;
    F4 surge[12];
    F4 wear[2];                      // water, perspiration, soot, mineral dust
};
enum Surface {
    INK=0, CLOTH, SKIN, HAIR, METAL, WHITE, GLOW, EYE, LACQUER, SATIN,
    ROCK, LEAF, MOSS, WOOD, ROOF, CLOUD, WATER, FALL, SNOW, PLAIN, GEM,
    SEAL, POWER, STREAM, CRYSTAL, WIND, FOAM, WAKE, SCALE, SILK, BLADES, RIDGE, TIDAL, LOTUS, FEATHER, COMET, SPECULUM, TAIKO, EMBER_EYE, MAGMA, NIMBUS, RAY_EYE, MENISCUS, RAIN, TORCH, SPUME, POUR, PRISMICE, CALENDAR,
    BEAD, PARTICLE=50, HAZE, FLARE, GLINT, SHOCK, SPIRAL, MIST, AFTER, DECAL, VEIL,
    SCREEN, DUST, CATARACT, VAPOUR, JET, UPFLAME
};
