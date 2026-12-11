/** Close a uniformly sampled cycle with a short cubic bridge. The two
 * outside samples give the incoming and outgoing tangents. Both endpoints
 * share the midpoint, so the source clock and the rest of the keys stay
 * untouched. The mixer must use the short arc for rotations. */
export function closeLoop<T>(
  last:number, radius:number, read:(i:number)=>T, write:(i:number,v:T)=>void,
  mix:(a:T,b:T,t:number)=>T,
):void {
  if(radius<2 || last<2*radius+2)return;
  const a=read(last-radius),d=read(radius);
  const b=mix(a,read(last-radius-1),-2*radius/3);
  const c=mix(d,read(radius+1),-2*radius/3);
  for(let i=1-radius;i<radius;i++){
    const t=(i+radius)/(2*radius);
    const ab=mix(a,b,t),bc=mix(b,c,t),cd=mix(c,d,t);
    const value=mix(mix(ab,bc,t),mix(bc,cd,t),t);
    write(i<0?last+i:i,value);
    if(i===0)write(last,value);
  }
}
