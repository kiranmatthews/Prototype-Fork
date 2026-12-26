varying vec2 vUv;
uniform float uSeconds, uAspect, uWorld;
uniform vec4 uActions;
uniform vec3 uSkyTime;
#include <coast>
#include <mark>

void main() {
  vec3 background = vec3(0.);
  if (uWorld > 0.) background = coast();
  gl_FragColor = vec4(titleColour(background),1.);
  #include <colorspace_fragment>
}
