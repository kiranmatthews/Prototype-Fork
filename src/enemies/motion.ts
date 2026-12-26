export function ease(x:number):number {
  x=Math.max(0,Math.min(1,x));
  return x*x*(3-2*x);
}
