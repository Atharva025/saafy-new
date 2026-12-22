// Release helpers for the Windows app. The version always comes from the first entry of src/changelog.js.
//
//   node scripts/release.mjs version          copy that version into package.json (tauri.conf.json reads it from there)
//   node scripts/release.mjs check v1.1.0     fail unless the tag, changelog, package.json and updater key line up
//   node scripts/release.mjs files v1.1.0     write latest.json and notes.md next to the built installer
import { execSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const REPO = 'Atharva025/saafy-new'
const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url))
const readJson = (path) => JSON.parse(readFileSync(at(path), 'utf8'))
const fail = (message) => { console.error(`Error: ${message}`); process.exit(1) }

const [command, tag] = process.argv.slice(2)
// package.json is CommonJS, so Node cannot import the app's ES modules by itself.
const { module: { CHANGELOG } } = await runnerImport(at('src/changelog.js'))
const [latest] = CHANGELOG
const { version } = latest
const { pubkey } = readJson('src-tauri/tauri.conf.json').plugins.updater

// Public keys and signatures are minisign files in base64; bytes 2 to 10 of their second line identify the key pair.
const keyId = (encoded) =>
  Buffer.from(Buffer.from(encoded, 'base64').toString('utf8').split('\n')[1] || '', 'base64').subarray(2, 10).toString('hex')

if (command === 'version') {
  if (readJson('package.json').version !== version) {
    execSync(`npm version ${version} --no-git-tag-version`, { cwd: at('.'), stdio: 'inherit' })
  }
  console.log(`Saafy ${version}`)
} else if (command === 'check') {
  const inPackage = readJson('package.json').version
  if (tag !== `v${version}`) fail(`the tag is ${tag}, but the first entry of src/changelog.js is ${version}.`)
  if (inPackage !== version) fail(`package.json says ${inPackage}, the changelog says ${version}. Run "npm run release:version" and commit.`)
  if (keyId(pubkey).length !== 16) fail('plugins.updater.pubkey in src-tauri/tauri.conf.json is not a public key. See "Releasing" in README.md.')
  console.log(`Ready to release ${tag}`)
} else if (command === 'files') {
  const dir = 'src-tauri/target/release/bundle/nsis'
  const installer = `Saafy_${version}_x64-setup.exe`
  if (!existsSync(at(`${dir}/${installer}.sig`))) fail(`${installer}.sig is missing, so the build was not signed.`)
  const signature = readFileSync(at(`${dir}/${installer}.sig`), 'utf8').trim()
  // Installed apps would refuse this update, and could then never update themselves again.
  if (keyId(signature) !== keyId(pubkey)) fail('the TAURI_SIGNING_PRIVATE_KEY secret does not belong to the public key in tauri.conf.json.')

  const notes = [
    ...latest.highlights.map((h) => `- **${h.title}.** ${h.body}`),
    ...(latest.improvements || []).map((line) => `- ${line}`),
  ].join('\n')
  const url = `https://github.com/${REPO}/releases/download/${tag}/${installer}`
  writeFileSync(at(`${dir}/notes.md`), `${notes}\n`)
  writeFileSync(at(`${dir}/latest.json`), JSON.stringify({
    version,
    notes: latest.title,
    pub_date: new Date().toISOString(),
    platforms: { 'windows-x86_64': { signature, url } },
  }, null, 2))
  console.log(`Wrote latest.json for ${installer}`)
} else {
  fail('use version, check <tag> or files <tag>.')
}
