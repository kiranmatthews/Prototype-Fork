import { failStartup } from "./startupScreen";
import { deferHomeScreenCover } from "./homeScreen";
import { isGreyboxLevel, loadGreyboxLevel } from "./greyboxLevels";

// Keep heavy course construction out of the initial module graph. Two frame
// boundaries let the static status paint before evaluation occupies the thread.
async function start(): Promise<void> {
  // Fetch an explicitly linked greybox alongside the engine. The main game
  // awaits this same cached request before building its first scene.
  const query = new URLSearchParams(location.search);
  const id = query.get("level");
  if (query.has("playtest") && id && isGreyboxLevel(id)) void loadGreyboxLevel(id);
  if (!document.hidden) {
    const applyCover = deferHomeScreenCover();
    await new Promise<void>(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
    applyCover?.();
  }
  await import("./main");
}

void start().catch(error => {
  failStartup();
  console.error("Game startup failed.", error);
});
