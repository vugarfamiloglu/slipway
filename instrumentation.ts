export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { resumeWatchers } = await import("./lib/watcher");
    const { startScheduler } = await import("./lib/scheduler");
    resumeWatchers();
    startScheduler();
  }
}
