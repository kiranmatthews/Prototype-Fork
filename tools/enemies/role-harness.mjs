// Pure pose and combat tests don't need a DOM, level assets or a dev socket.
// Keep the module graph stable if an editor saves a file during a long sweep.
import { createServer } from 'vite';

export async function withEnemyModules(check){
  const server=await createServer({
    configFile:false,publicDir:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},
    optimizeDeps:{noDiscovery:true},
  });
  try {
    await check(server);
  } finally {
    await server.close();
  }
}
