// Sitemap check (standing rule, 2026-12-21).
//
// Every public page must be in sitemap.xml, with a lastmod date no older than
// the page's last change, and the sitemap must not list a page that has been
// removed or marked noindex. Run before every push:
//
//   node .github/scripts/check-sitemap.cjs          check, exit 1 on any problem
//   node .github/scripts/check-sitemap.cjs --fix    add missing pages, correct dates, drop removed pages
//   node .github/scripts/check-sitemap.cjs --fix --published-since=<commit>
//       as --fix, and every page that differs from <commit> is dated today: the
//       launch job uses this, so a page's date is the day it went live, not the
//       day it was written.
//
// A page is public unless it carries a robots noindex tag or is a search
// engine verification file. Its address is its canonical tag when it has one.
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const ROOT = path.resolve(__dirname, '..', '..')
const SITE = 'https://campaignowl.co.uk'
const FIX = process.argv.includes('--fix')
const SINCE = (process.argv.find(a => a.startsWith('--published-since=')) || '').split('=')[1] || ''
const SKIP_DIRS = new Set(['.git', '.github', 'node_modules', 'assets'])

function htmlFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) htmlFiles(path.join(dir, e.name), out) }
    else if (e.name.endsWith('.html')) out.push(path.relative(ROOT, path.join(dir, e.name)).replace(/\\/g, '/'))
  }
  return out
}

const norm = url => url.replace(/\/+$/, '') || SITE

/** The address a page should be listed under. */
function addressOf(file, html) {
  const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)
  if (canonical) return canonical[1] === SITE ? `${SITE}/` : canonical[1]
  if (file === 'index.html') return `${SITE}/`
  if (file.endsWith('/index.html')) return `${SITE}/${file.slice(0, -'index.html'.length)}`
  return `${SITE}/${file}`
}

function git(args) {
  try { return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim() } catch { return '' }
}
// Local calendar date, to match the dates git records (never toISOString: that is UTC).
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const today = ymd(new Date())
// A commit made just after midnight UK time is still "yesterday" where the check runs.
const tomorrow = ymd(new Date(Date.now() + 86400000))
const publishedNow = new Set(SINCE ? git(['diff', '--name-only', SINCE, 'HEAD']).split('\n').filter(Boolean) : [])
/** The date a page last changed: today when it has changes not yet committed or is being published now, else its last commit. */
function lastChanged(file) {
  if (publishedNow.has(file)) return today
  if (git(['status', '--porcelain', '--', file])) return today
  return git(['log', '-1', '--format=%cs', '--', file]) || today
}

const pages = []
for (const file of htmlFiles(ROOT)) {
  const html = fs.readFileSync(path.join(ROOT, file), 'utf8')
  if (/<meta\s+name="robots"[^>]*noindex/i.test(html)) continue
  if (/^google[0-9a-f]+\.html$/.test(file)) continue
  pages.push({ file, loc: addressOf(file, html), changed: lastChanged(file) })
}

const sitemapPath = path.join(ROOT, 'sitemap.xml')
let xml = fs.readFileSync(sitemapPath, 'utf8')
const entries = [...xml.matchAll(/<url>[\s\S]*?<\/url>/g)].map(m => ({
  block: m[0],
  loc: (m[0].match(/<loc>([^<]+)<\/loc>/) || [])[1],
  lastmod: (m[0].match(/<lastmod>([^<]+)<\/lastmod>/) || [])[1],
}))

const problems = []
const byLoc = new Map(entries.map(e => [norm(e.loc || ''), e]))
const wanted = new Set(pages.map(p => norm(p.loc)))

for (const p of pages) {
  const e = byLoc.get(norm(p.loc))
  if (!e) {
    problems.push(`MISSING  ${p.file} is public but ${p.loc} is not in sitemap.xml`)
    if (FIX) xml = xml.replace('</urlset>', `  <url>\n    <loc>${p.loc}</loc>\n    <lastmod>${p.changed}</lastmod>\n  </url>\n</urlset>`)
  } else if (!e.lastmod || e.lastmod < p.changed) {
    problems.push(`OLD DATE ${p.loc} says ${e.lastmod || 'no date'} but ${p.file} changed on ${p.changed}`)
    if (FIX) {
      const fixed = e.lastmod
        ? e.block.replace(/<lastmod>[^<]+<\/lastmod>/, `<lastmod>${p.changed}</lastmod>`)
        : e.block.replace(/(<loc>[^<]+<\/loc>)/, `$1\n    <lastmod>${p.changed}</lastmod>`)
      xml = xml.replace(e.block, fixed)
    }
  } else if (e.lastmod > tomorrow) {
    problems.push(`FUTURE   ${p.loc} has a lastmod in the future (${e.lastmod})`)
  }
}
for (const e of entries) {
  if (!wanted.has(norm(e.loc || ''))) {
    problems.push(`REMOVED  ${e.loc} is in sitemap.xml but is not a public page (deleted, renamed or noindex)`)
    if (FIX) xml = xml.replace(new RegExp(`\\s*${e.block.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`), '')
  }
}

if (FIX && problems.length) {
  fs.writeFileSync(sitemapPath, xml)
  console.log(`sitemap.xml updated (${problems.length} change${problems.length === 1 ? '' : 's'}):`)
  for (const p of problems) console.log('  ' + p)
  process.exit(0)
}
if (problems.length) {
  console.error(`sitemap.xml is out of date (${problems.length}):`)
  for (const p of problems) console.error('  ' + p)
  console.error('Run: node .github/scripts/check-sitemap.cjs --fix')
  process.exit(1)
}
console.log(`sitemap.xml is up to date: ${pages.length} public pages listed.`)
