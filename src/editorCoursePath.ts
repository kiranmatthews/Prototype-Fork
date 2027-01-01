import type { ProjectRows } from "./editorMinefields";

export type CoursePoint = [number, number, number];
export const planDistance = (a: CoursePoint, b: CoursePoint) => Math.hypot(b[0]-a[0],b[2]-a[2]);
export const between = (a: CoursePoint, b: CoursePoint, t: number): CoursePoint =>
  [a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1]), a[2]+t*(b[2]-a[2])];

// Both native routes measure progress horizontally, independent of grade.
export function planLength(path: CoursePoint[]): number {
  return path.reduce((s,p,i) => i ? s + planDistance(path[i-1],p) : 0, 0);
}

export function coursePoint(rows: ProjectRows, label: string, get: () => CoursePoint) {
  const {num, button, focus, change, at} = rows;
  for (const [i,axis] of ["x","y","z"].entries())
    num(label+" "+axis, () => get()[i], v => { get()[i] = v; }, .5);
  button("focus "+label, () => focus(get()));
  button("move "+label+" here", () => change(() => {
    const p = at();
    for (let i=0;i<3;i++) get()[i] = p[i];
  }));
}

/** Keep the row callbacks pointing at the current document, including after
 * undo or an invalid edit. The point at the cursor is on the playing floor. */
export class CourseNodes {
  index = 0;
  render(rows: ProjectRows, label: string, path: () => CoursePoint[], limit: number, pointLabel = label+" node") {
    const {list, button, change} = rows;
    const count = path().length;
    this.index = Math.min(this.index,count-1);
    const node = () => path()[this.index];
    list(label+" node",count,this.index,i => { this.index = i; });
    coursePoint(rows, pointLabel, node);
    if (count < limit) button(this.index+1<count ? "insert "+label+" node" : "extend "+label, () => change(() => {
      const i = this.index;
      const p = i+1<count ? between(node(),path()[i+1],.5) :
        between(path()[i-1],node(),1+12/planDistance(path()[i-1],node()));
      path().splice(++this.index,0,p);
    }));
    if (count>2) button("remove "+label+" node", () => change(() => {
      path().splice(this.index,1);
      this.index = Math.min(this.index,path().length-1);
    }));
  }
}
