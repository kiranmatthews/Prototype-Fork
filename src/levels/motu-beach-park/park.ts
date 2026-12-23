import type { CustomLevelData } from '../../level';
import * as C from '../../parkKit/curves';
import { ParkPlan } from '../../parkKit/plan';
import { DAYLIGHT } from './daylight';

/** (a stand-in while the kit is tried out) */
export function motuBeachPark(): CustomLevelData {
  const plan = new ParkPlan(), z = plan.zone('Sample');
  const lip = C.spline([[-15,-3],[-10,-12],[0,-14],[11,-11],[18,-2],[16,8],[7,12],[0,8],[-7,11],[-14,7]], {closed:true, step:1});
  const foot = z.wall('Bowl', { paint:'aqua', bands:[[.5,'tile']] }, lip, { down:'in', to:-3.4, foot:3.0 });
  z.ground('Bowl', 'aqua', foot, [], { spacing:2 });
  z.coping(lip, 'in');
  const qp = C.straight([-30,4,-60],[30,4,-60], 2);
  z.wall('Quarter', 'coral', qp, { down:'right', to:0, foot:3.6 });
  z.coping(qp, 'right');
  const deckN = C.path([[-30,-66],[30,-66],[30,-60],[-30,-60]], {closed:true, y:4});
  z.block('Quarter deck', {top:'sand', side:'sand'}, deckN, 0);
  // a volcano: a cone with a crater
  const rim = C.lift(C.circle(-38,-10,5.5,{pieces:40}), (t)=>4.2+.5*Math.sin(t*Math.PI*2)), out = z.wall('Volcano', 'lava', rim, {down:'out', to:0, foot:5, crown:.8, steepest:48});
  const pit = z.wall('Crater', 'orange', rim, {down:'in', to:2.2, foot:2.2}); z.ground('Crater','orange',pit,[],{spacing:1}); z.coping(rim,'in');
  // a roll-in that flares
  const top = C.spline([[30,20,5],[34,16,5],[38,14,5],[42,16,5],[46,20,5]],{step:.8}), rf = z.wall('Roll-in','timber',top,{down:'left',to:0,foot:7,crown:5,steepest:32});
  void rf; void out;
  const outer = C.path([[-60,-70],[60,-70],[60,60],[-60,60]], {closed:true, y:0});
  z.ground('Plaza', 'sand', outer, [lip], { spacing: 4 });
  z.rail(C.straight([-10,.6,30],[10,.6,30],2));
  z.loft('Ledge',['sand','coral'],C.path([[-20,24],[-8,24,4],[-4,34]],{y:0}),[[-.8,0],[.8,0],[.8,.5],[-.8,.5]]);
  return { v:1, name:'Motu Beach Invitational (Grey Box)', spawn:[0,.2,44], killY:-30, ...DAYLIGHT, skatepark:true, toonPark:{look:'motu-beach'}, components: plan.components(), groups: plan.groups };
}
