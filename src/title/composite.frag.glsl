varying vec2 vUv;
uniform float uSeconds, uAspect;
uniform vec4 uActions;
#include <coast>
#include <mark>

void main() {
  gl_FragColor = vec4(titleColour(coast()), 1.);
  #include <colorspace_fragment>
}
