// When this build was made and its number, from the git history. Used by vite.config.js (the app) and release.mjs.
// What people read in "What's new" is written by hand in src/changelog.js, never taken from commits.
import { execFileSync } from 'node:child_process'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()

/** `build` counts commits, so it grows with every push. It is null where the history is cut short (Vercel). */
export function readBuild() {
  try {
    return {
      updatedAt: git('log', '-1', '--format=%cI'),
      build: git('rev-parse', '--is-shallow-repository') === 'false' ? Number(git('rev-list', '--count', 'HEAD')) : null,
    }
  } catch { // built without a git checkout
    return { updatedAt: new Date().toISOString(), build: null }
  }
}
