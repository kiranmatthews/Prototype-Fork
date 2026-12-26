// Unreal Material Custom node, Float3. Paste the entire generated file.
// See README.md for input pin names, texture settings and clock wiring.
struct FBoneManTitle {
  Texture2D uMark;
  SamplerState uSampler;
  float2 vUv, uExtent;
  float3 uLogo, uRelief;
  float4 uActions;
  float3x3 uViewToLogo;
  float2 uGlints[3];
  float uHeight, uAspect, uSeconds, uBeam, uGold, uShine, uStrength;

  float4 relief(float2 p, float mip) {
    float2 uv = .5 + p / uExtent;
    return uMark.SampleLevel(uSampler, float2(uv.x, 1. - uv.y), mip);
  }

  float3 toLogo(float3 p) { return mul(uViewToLogo, p); }
  float markHeight() { return uHeight; }

  // @shared-math
};

FBoneManTitle ink;
ink.uMark = Mark;
ink.uSampler = MarkSampler;
uint texWidth, texHeight;
Mark.GetDimensions(texWidth, texHeight);
ink.uHeight = float(texHeight);
ink.uExtent = float2(1.5 * texWidth / texHeight, 1.5);
ink.uAspect = ViewSize.x / ViewSize.y;
ink.vUv = float2(ScreenUV.x, 1. - ScreenUV.y);
ink.uSeconds = TitleTime;
ink.uBeam = Lighting.y;
ink.uGold = Lighting.x;
ink.uShine = Lighting.z;
ink.uStrength = Lighting.w;
// @art-settings

// Both boxes use centre X, centre Y, width, height in top-left viewport UV.
float h = min(LogoBox.w * .74, LogoBox.z * ink.uAspect / (ink.uExtent.x - .14));
ink.uLogo = float3(LogoBox.x, 1. - LogoBox.y + h * Pose.w, h * Pose.x);
ink.uActions = float4(ActionBox.x, 1. - ActionBox.y, min(.48, .29 / ink.uAspect), .7 * ActionBox.w);

// The mark is in local Y-up coordinates. Undo its yaw, then its tilt.
float sY, cY, sX, cX;
sincos(radians(Pose.y), sY, cY);
sincos(radians(Pose.z), sX, cX);
ink.uViewToLogo = float3x3(cY, 0., -sY, sY*sX, cX, cY*sX, sY*cX, -sX, cY*cX);
return ink.titleColour(Background);
