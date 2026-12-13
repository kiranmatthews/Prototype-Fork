import { failStartup } from "./startupScreen";
import { deferHomeScreenCover } from "./homeScreen";

// Keep heavy course construction out of the initial module graph. Two frame
// boundaries let the static status paint before evaluation occupies the thread.
async function start(): Promise<void> {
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
