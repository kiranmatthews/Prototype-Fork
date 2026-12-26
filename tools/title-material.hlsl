// Unreal Material Custom node, Float3. Paste the entire generated file.
// See README.md for input pin names, texture settings and clock wiring.
struct FBoneManTitle {
  Texture2D uMark;
  SamplerState uSampler;
  float2 vUv, uExtent;
  float4 uBox, uActions, uPose;
  float3 uSkyTime;
  float uHeight, uAspect, uBeam, uSweep, uShine, uStrength, uWorld, uMenu;

  float4 artwork(float2 p, float mip) {
    float2 uv = .5 + p / uExtent;
    return uMark.SampleLevel(uSampler, float2(uv.x, 1. - uv.y), mip);
  }
  float markHeight() { return uHeight; }

  // @shared-math
};

FBoneManTitle ink;
ink.uMark = Mark;
ink.uSampler = MarkSampler;
uint texWidth, texHeight;
Mark.GetDimensions(texWidth, texHeight);
ink.uHeight = float(texHeight);
ink.uExtent = 1.125 * float2(float(texWidth) / float(texHeight), 1.);
ink.uAspect = ViewSize.x / ViewSize.y;
ink.vUv = float2(ScreenUV.x, 1. - ScreenUV.y);
ink.uWorld = WorldReveal;
ink.uPose = Pose;
ink.uBeam = Lighting.x;
ink.uSweep = Lighting.y;
ink.uShine = Lighting.z;
ink.uStrength = Lighting.w;
ink.uMenu = MenuProgress;
ink.uSkyTime = SkyTime;

// Both boxes use centre X, centre Y, width, height in top-left viewport UV.
ink.uBox = float4(LogoBox.x, 1. - LogoBox.y, LogoBox.zw);
ink.uActions = float4(ActionBox.x, 1. - ActionBox.y, min(.56, .34 / ink.uAspect), .81 * ActionBox.w);
return ink.titleColour(Background);
