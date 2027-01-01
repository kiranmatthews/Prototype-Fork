import { COURSE_VERSIONS } from '../courseVersions';

export interface CompetitionCourse {
  id:string;
  name:string;
  island:string;
  overviewEye:readonly [number,number,number];
  overviewTarget:readonly [number,number,number];
}

export const MOTU_COMPETITION_ID = COURSE_VERSIONS['jungle-cup'].id;
const motu: CompetitionCourse = {
  id: MOTU_COMPETITION_ID, name: 'Motu Beach Invitational', island: 'MOTU MOTU',
  overviewEye: [90,85,54], overviewTarget: [0,1,-46],
};
const deadwater: CompetitionCourse = {
  id: COURSE_VERSIONS['waterpark-cup'].id, name: 'Deadwater Cup', island: 'SPOOKY SHORES',
  overviewEye: [245,150,155], overviewTarget: [28,10,-60],
};
// The older parks can still run competitions from the debug picker. Only
// the current IDs have campaign entries, so only those runs award cups.
export const COMPETITION_COURSES: Readonly<Record<string,CompetitionCourse>> = {
  [motu.id]: motu,
  [deadwater.id]: deadwater,
  'jungle-cup': { ...motu, id: 'jungle-cup', name: `${motu.name}-old version` },
  'waterpark-cup': { ...deadwater, id: 'waterpark-cup', name: `${deadwater.name}-old version` },
};
export const isCompetitionLevel = (id:string): boolean => Object.prototype.hasOwnProperty.call(COMPETITION_COURSES,id);
export const competitionCourse = (id:string): CompetitionCourse => isCompetitionLevel(id) ? COMPETITION_COURSES[id] : motu;
