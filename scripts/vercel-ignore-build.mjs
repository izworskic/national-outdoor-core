#!/usr/bin/env node
// Vercel "Ignored Build Step" (vercel.json ignoreCommand). Exit 0 skips the build, exit 1 builds.
// Preview builds cost build minutes on every branch push and nothing reads them: pull requests are
// checked by the Verify workflow on GitHub. Production (main) always builds, and an unknown
// environment builds too, so a misread variable can never stop a release.
export function shouldSkip(env = process.env) {
  return env.VERCEL_ENV === 'preview';
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const skip = shouldSkip();
  console.log(skip ? 'Skipping the Vercel preview build (previews are off for this project).' : `Building (VERCEL_ENV=${process.env.VERCEL_ENV || 'unset'}).`);
  process.exit(skip ? 0 : 1);
}
