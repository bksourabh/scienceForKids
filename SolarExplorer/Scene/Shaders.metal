#include <metal_stdlib>
#include <RealityKit/RealityKit.h>

using namespace metal;

// All bodies use the unlit lighting model and compute sunlight themselves.
// That keeps the day/night line crisp and identical in AR and in the 3D view,
// independent of room lighting or distance from the Sun.
//
// custom_parameter():
//   xyz = unit vector from the body towards the Sun (world space)
//   w   = night-lights strength (0 = body has no night texture)
// material emissive colour constant = atmosphere tint (black = no atmosphere)

constexpr sampler mapSampler(coord::normalized,
                             s_address::repeat,
                             t_address::clamp_to_edge,
                             filter::linear,
                             mip_filter::linear);

static inline float hash21(float2 p)
{
    p = fract(p * float2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

static inline float valueNoise(float2 p)
{
    float2 i = floor(p);
    float2 f = fract(p);
    float2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + float2(1, 0));
    float c = hash21(i + float2(0, 1));
    float d = hash21(i + float2(1, 1));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

static inline float fbm(float2 p)
{
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
        v += a * valueNoise(p);
        p *= 2.03;
        a *= 0.5;
    }
    return v;
}

// MARK: Planets & moons

[[visible]]
void planetSurface(realitykit::surface_parameters params)
{
    float2 uv = params.geometry().uv0();
    uv.y = 1.0 - uv.y;

    float4 custom = params.uniforms().custom_parameter();
    float3 L = normalize(custom.xyz);
    float3 N = normalize(params.geometry().normal());
    float3 V = normalize(params.geometry().view_direction());

    float ndl = dot(N, L);
    float ndv = abs(dot(N, V));

    half3 albedo = params.textures().base_color().sample(mapSampler, uv).rgb;
    float3 atmosphere = float3(params.material_constants().emissive_color());
    float atmoAmount = max(max(atmosphere.r, atmosphere.g), atmosphere.b);

    // Soft terminator; planets with air scatter light a little past the edge.
    float soft = mix(0.04, 0.16, saturate(atmoAmount * 2.0));
    float day = smoothstep(-soft, soft * 1.6, ndl);
    float diffuse = saturate(ndl * 0.92 + 0.08) * day;

    float3 color = float3(albedo) * (diffuse * 1.12 + 0.03);

    // City lights only where it is dark.
    if (custom.w > 0.001) {
        half3 night = params.textures().emissive_color().sample(mapSampler, uv).rgb;
        float dark = 1.0 - smoothstep(-0.25, 0.05, ndl);
        color += float3(night) * float3(1.0, 0.86, 0.62) * dark * custom.w;
    }

    // Atmospheric rim on the sunlit limb, warm tint at the terminator.
    if (atmoAmount > 0.001) {
        float fresnel = pow(1.0 - ndv, 3.0);
        float lit = smoothstep(-0.25, 0.35, ndl);
        color += atmosphere * fresnel * lit * 1.5;
        float twilight = exp(-pow(ndl / 0.12, 2.0));
        color += float3(1.0, 0.45, 0.2) * twilight * 0.05 * atmoAmount;
    }

    params.surface().set_base_color(half3(0.0));
    params.surface().set_emissive_color(half3(color));
}

// Spacecraft and asteroids: plain colour, sunlight from a point, and a soft fill so the shaded side can still be seen.
// custom_parameter(): xyz = the Sun's position (world space), w = shine (0...1 for spacecraft, negative for rock)
// material emissive colour constant = paint colour
[[visible]]
void craftSurface(realitykit::surface_parameters params)
{
    float4 custom = params.uniforms().custom_parameter();
    float3 L = normalize(custom.xyz - params.geometry().world_position());
    float3 N = normalize(params.geometry().normal());
    float3 V = normalize(params.geometry().view_direction());
    float3 tint = float3(params.material_constants().emissive_color());
    float ndl = saturate(dot(N, L));
    float ndv = abs(dot(N, V));

    float3 color;
    if (custom.w < 0.0) {
        color = tint * (0.1 + 0.08 * ndv + 1.1 * ndl);
    } else {
        color = tint * (0.12 + 0.42 * ndv + 0.75 * ndl);
        float glint = pow(saturate(dot(N, normalize(L + V))), 36.0);
        color += mix(tint, float3(1.0), 0.4) * custom.w * (glint * 0.7 + pow(1.0 - ndv, 3.0) * 0.12);
    }
    params.surface().set_base_color(half3(0.0));
    params.surface().set_emissive_color(half3(color));
}

// Cloud layer: a slightly larger sphere, opacity taken from the cloud map.
[[visible]]
void cloudSurface(realitykit::surface_parameters params)
{
    float2 uv = params.geometry().uv0();
    uv.y = 1.0 - uv.y;

    float4 custom = params.uniforms().custom_parameter();
    float3 L = normalize(custom.xyz);
    float3 N = normalize(params.geometry().normal());

    float ndl = dot(N, L);
    float cloud = float(params.textures().base_color().sample(mapSampler, uv).r);
    float day = smoothstep(-0.12, 0.3, ndl);

    float3 color = mix(float3(1.0, 0.62, 0.42), float3(1.0), smoothstep(0.0, 0.35, ndl)) * (day * 1.05 + 0.01);

    params.surface().set_base_color(half3(0.0));
    params.surface().set_emissive_color(half3(color));
    params.surface().set_opacity(half(saturate(cloud * 0.92)));
}

// Glowing shell just outside a planet: bright at the limb, fading into space.
[[visible]]
void atmosphereSurface(realitykit::surface_parameters params)
{
    float4 custom = params.uniforms().custom_parameter();
    float3 L = normalize(custom.xyz);
    float3 N = normalize(params.geometry().normal());
    float3 V = normalize(params.geometry().view_direction());

    float ndv = abs(dot(N, V));
    float ndl = dot(N, L);

    // custom.w = ndv value at which the shell crosses the planet's limb.
    float limb = max(custom.w, 0.05);
    float outside = pow(saturate(ndv / limb), 2.6);
    float inside = 1.0 - smoothstep(limb, min(limb + 0.45, 1.0), ndv);
    float lit = smoothstep(-0.35, 0.4, ndl);

    float3 tint = float3(params.material_constants().emissive_color());

    params.surface().set_base_color(half3(0.0));
    params.surface().set_emissive_color(half3(tint * 1.25));
    params.surface().set_opacity(half(saturate(outside * inside * lit * 0.85)));
}

// MARK: Sun

[[visible]]
void sunSurface(realitykit::surface_parameters params)
{
    float2 uv = params.geometry().uv0();
    uv.y = 1.0 - uv.y;
    float t = params.uniforms().time();

    float3 N = normalize(params.geometry().normal());
    float3 V = normalize(params.geometry().view_direction());
    float ndv = abs(dot(N, V));

    // Slowly churning plasma: warp the texture lookup with drifting noise.
    float2 p = uv * float2(16.0, 8.0);
    float2 warp = float2(fbm(p + float2(t * 0.11, t * 0.07)),
                         fbm(p + float2(-t * 0.09, t * 0.05) + 7.3)) - 0.5;
    float3 tex = float3(params.textures().base_color().sample(mapSampler, uv + warp * 0.012).rgb);

    float cells = fbm(p * 3.0 + warp * 2.0 + float2(0.0, t * 0.16));
    float3 color = tex * (1.05 + 0.6 * cells);

    // Limb darkening, as on the real Sun.
    color *= mix(0.62, 1.12, pow(ndv, 0.55));
    color += float3(1.0, 0.42, 0.08) * pow(1.0 - ndv, 2.5) * 0.35;

    params.surface().set_base_color(half3(0.0));
    params.surface().set_emissive_color(half3(color * 1.25));
}

// MARK: Star of any colour

// The Sun's churning surface in a colour of its own (red dwarf, blue giant, ...).
// custom.xyz = the star's colour.
[[visible]]
void starSurface(realitykit::surface_parameters params)
{
    float2 uv = params.geometry().uv0();
    uv.y = 1.0 - uv.y;
    float t = params.uniforms().time();
    float3 tint = params.uniforms().custom_parameter().xyz;

    float3 N = normalize(params.geometry().normal());
    float3 V = normalize(params.geometry().view_direction());
    float ndv = abs(dot(N, V));

    float2 p = uv * float2(16.0, 8.0);
    float2 warp = float2(fbm(p + float2(t * 0.11, t * 0.07)),
                         fbm(p + float2(-t * 0.09, t * 0.05) + 7.3)) - 0.5;
    float3 tex = float3(params.textures().base_color().sample(mapSampler, uv + warp * 0.012).rgb);
    float cells = fbm(p * 3.0 + warp * 2.0 + float2(0.0, t * 0.16));

    // The Sun's picture gives the pattern of light and dark; the colour comes from the tint.
    float pattern = dot(tex, float3(0.5, 0.4, 0.1));
    float3 color = tint * (0.35 + 0.8 * pattern) * (0.8 + 0.75 * cells);
    // The brightest patches run towards white, as glowing-hot things do.
    color = mix(color, float3(1.0), saturate(pattern * cells - 0.42) * 0.6);

    color *= mix(0.6, 1.12, pow(ndv, 0.55));
    color += tint * pow(1.0 - ndv, 2.5) * 0.25;

    params.surface().set_base_color(half3(0.0));
    params.surface().set_emissive_color(half3(color * 1.25));
}

// Camera-facing quad behind the Sun: corona glow with slow streamers.
// custom.x = fraction of the quad's half-size covered by the Sun's disc.
[[visible]]
void coronaSurface(realitykit::surface_parameters params)
{
    float2 uv = params.geometry().uv0() - 0.5;
    float t = params.uniforms().time();
    float disc = max(params.uniforms().custom_parameter().x, 0.05);

    float d = length(uv) * 2.0;
    float angle = atan2(uv.y, uv.x);

    float x = max(d - disc * 0.9, 0.0) / (1.0 - disc * 0.9);
    float glow = exp(-x * 5.5) * 0.9 + exp(-x * 16.0) * 0.8;

    float rays = fbm(float2(angle * 3.2, t * 0.07 + d * 1.5));
    rays = 0.72 + 0.56 * rays;

    float edge = 1.0 - smoothstep(0.78, 1.0, d);
    float alpha = saturate(glow * rays * edge);

    float3 color = mix(float3(1.0, 0.5, 0.12), float3(1.0, 0.88, 0.6), saturate(glow));

    params.surface().set_base_color(half3(0.0));
    params.surface().set_emissive_color(half3(color * 1.3));
    params.surface().set_opacity(half(alpha));
}

// MARK: Saturn's rings

// uv.x runs from the inner edge (0) to the outer edge (1).
// custom.xyz = direction to the Sun, custom.w = planet radius / outer ring radius.
[[visible]]
void ringSurface(realitykit::surface_parameters params)
{
    float2 uv = params.geometry().uv0();
    half4 tex = params.textures().base_color().sample(mapSampler, float2(uv.x, 0.5));

    float4 custom = params.uniforms().custom_parameter();
    float3 L = normalize(custom.xyz);
    float3 N = normalize(params.geometry().normal());
    float facing = abs(dot(N, L));
    float lit = 0.55 + 0.6 * smoothstep(0.0, 0.5, facing);

    params.surface().set_base_color(half3(0.0));
    params.surface().set_emissive_color(half3(float3(tex.rgb) * lit));
    params.surface().set_opacity(tex.a * half(0.95));
}

// MARK: Soft glow (galaxy cores, nebula gas, hot discs)

// A round glow on a quad that fades to nothing at the edge.
// Emissive colour constant = tint. custom.x = strength, custom.y = falloff sharpness,
// custom.z = how much the centre whitens.
[[visible]]
void glowSurface(realitykit::surface_parameters params)
{
    float2 uv = params.geometry().uv0() - 0.5;
    float4 custom = params.uniforms().custom_parameter();
    float d = saturate(length(uv) * 2.0);
    float fall = pow(1.0 - d, max(custom.y, 0.1));
    float3 tint = float3(params.material_constants().emissive_color());
    float3 color = mix(tint, float3(1.0), saturate(custom.z * fall * fall));

    params.surface().set_base_color(half3(0.0));
    params.surface().set_emissive_color(half3(color));
    params.surface().set_opacity(half(saturate(fall * custom.x)));
}
