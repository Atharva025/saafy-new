// Release helpers for the Windows app.
// Version: the first two numbers come from src/changelog.js, the third is the number of commits, so every push is newer.
//
//   node scripts/release.mjs build            build the installer on this computer (it can't update itself)
//   node scripts/release.mjs build --signed   build and sign it, for a release (done by GitHub Actions)
//   node scripts/release.mjs version          print the version
//   node scripts/release.mjs key              fail unless the updater's public key is set in tauri.conf.json
//   node scripts/release.mjs files            write latest.json and notes.md next to the signed installer
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { readBuild } from './updates.mjs'

const REPO = 'Atharva025/saafy-new'
const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url))
const fail = (message) => { console.error(`Error: ${message}`); process.exit(1) }

const [command, flag] = process.argv.slice(2)
const { runnerImport } = await import('vite')
// package.json is CommonJS, so Node cannot import the app's ES modules by itself.
const { module: { APP_VERSION: base, CHANGELOG } } = await runnerImport(at('src/changelog.js'))
const { build } = readBuild()
if (!build) fail('the full git history is needed to number the version (git fetch --unshallow).')
const version = [...base.split('.').slice(0, 2), build].join('.')
const { pubkey } = JSON.parse(readFileSync(at('src-tauri/tauri.conf.json'), 'utf8')).plugins.updater

// Public keys and signatures are minisign files in base64; bytes 2 to 10 of their second line identify the key pair.
const keyId = (encoded) =>
  Buffer.from(Buffer.from(encoded, 'base64').toString('utf8').split('\n')[1] || '', 'base64').subarray(2, 10).toString('hex')

if (command === 'version') {
  console.log(version)
} else if (command === 'key') {
  if (keyId(pubkey).length !== 16) fail('plugins.updater.pubkey in src-tauri/tauri.conf.json is not a public key. See "Set up signing" in README.md.')
} else if (command === 'build') {
  const args = [at('node_modules/@tauri-apps/cli/tauri.js'), 'build', '--config', JSON.stringify({ version })]
  if (flag === '--signed') args.push('--config', at('src-tauri/tauri.release.conf.json'))
  process.exit(spawnSync(process.execPath, args, { cwd: at('.'), stdio: 'inherit' }).status ?? 1)
} else if (command === 'files') {
  const dir = 'src-tauri/target/release/bundle/nsis'
  const installer = `Saafy_${version}_x64-setup.exe`
  if (!existsSync(at(`${dir}/${installer}.sig`))) fail(`${installer}.sig is missing, so the build was not signed.`)
  const signature = readFileSync(at(`${dir}/${installer}.sig`), 'utf8').trim()
  // Installed apps would refuse this update, and could then never update themselves again.
  if (keyId(signature) !== keyId(pubkey)) fail('the TAURI_SIGNING_PRIVATE_KEY secret does not belong to the public key in tauri.conf.json.')

  const [latest] = CHANGELOG
  const list = (title, items = []) => (items.length ? [`\n### ${title}`, ...items.map((item) => `- ${item.text || item}`)] : [])
  const notes = [
    `## ${latest.title}`, latest.summary,
    ...latest.features.flatMap((f) => [`\n### ${f.title}`, f.body]),
    ...list('Improved', latest.improved), ...list('Fixed', latest.fixed),
  ].join('\n')
  writeFileSync(at(`${dir}/notes.md`), `${notes}\n`)
  writeFileSync(at(`${dir}/latest.json`), JSON.stringify({
    version,
    notes: latest.title,
    pub_date: new Date().toISOString(),
    platforms: { 'windows-x86_64': { signature, url: `https://github.com/${REPO}/releases/download/v${version}/${installer}` } },
  }, null, 2))
  console.log(`Wrote latest.json for ${installer}`)
} else {
  fail('use build, version, key or files.')
}
