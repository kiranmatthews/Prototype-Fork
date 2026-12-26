// Unreal Material Custom node, Float3. Paste the entire generated file.
// See README.md for input pin names, texture settings and clock wiring.
struct FBoneManTitle {
  Texture2D uMark;
  SamplerState uSampler;
  float2 vUv, uExtent;
  float3 uLogo;
  float4 uActions;
  float2 uGlints[4];
  float uHeight, uAspect, uSeconds, uBeam, uFace, uShine, uStrength, uWorld;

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
ink.uExtent = float2(float(texWidth) / float(texHeight), 1.);
ink.uAspect = ViewSize.x / ViewSize.y;
ink.vUv = float2(ScreenUV.x, 1. - ScreenUV.y);
ink.uSeconds = TitleTime;
ink.uWorld = WorldReveal;
ink.uBeam = Lighting.y;
ink.uFace = Lighting.x;
ink.uShine = Lighting.z;
ink.uStrength = Lighting.w;
// @art-settings

// Both boxes use centre X, centre Y, width, height in top-left viewport UV.
float h = min(LogoBox.w, LogoBox.z * ink.uAspect / ink.uExtent.x);
ink.uLogo = float3(LogoBox.x, lerp(.5, 1. - LogoBox.y, Pose.y), h * Pose.x);
ink.uActions = float4(ActionBox.x, 1. - ActionBox.y, min(.56, .34 / ink.uAspect), .81 * ActionBox.w);
return ink.titleColour(Background);
