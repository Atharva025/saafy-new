import { build, updatedAt } from 'virtual:saafy-build' // made from the git history by scripts/updates.mjs
import { APP_VERSION as BASE } from './changelog'

/** "1.2.0" as people see it: "1.2" */
export const shortVersion = (version) => version.split('.').slice(0, 2).join('.')

// "1.2.87" where the number of commits is known (the Windows app), otherwise "1.2"
export const APP_VERSION = [shortVersion(BASE), ...(build ? [build] : [])].join('.')

export const longDate = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
export const LAST_UPDATED = longDate(updatedAt)
export const LAST_UPDATED_EXACT = new Date(updatedAt).toLocaleString(undefined, { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' })
