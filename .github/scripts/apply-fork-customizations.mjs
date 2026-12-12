// Run from the repository root to apply fork customizations before building.
import { execFileSync } from 'node:child_process'
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

const SITE_TITLE = 'CSSA Copenhagen Links'
const patches = ['.github/patches/admin-email-list.patch']

execFileSync('git', ['apply', '--check', ...patches], { stdio: 'inherit' })
execFileSync('git', ['apply', ...patches], { stdio: 'inherit' })

function patch(file, from, to) {
  const source = readFileSync(file, 'utf8')
  if (!source.includes(from))
    throw new Error(`Cannot patch ${file}: anchor not found: ${from}`)
  writeFileSync(file, source.replace(from, to))
  console.log(`Patched ${file}`)
}

patch('app/app.config.ts', 'title: \'Sink\',', `title: '${SITE_TITLE}',`)
// The page title is `<site title> - Link Shortener with Analytics` upstream; keep only the site title.
// eslint-disable-next-line no-template-curly-in-string -- the anchor is source code, not a template
patch('app/app.vue', 'title: `${title} - Link Shortener with Analytics`,', 'title,')

// Replaces Sink's icons in public/ (tab icon, Apple touch icon, logo) with the fork's own.
for (const name of readdirSync('.github/cloudflare/icons')) {
  copyFileSync(`.github/cloudflare/icons/${name}`, `public/${name}`)
  console.log(`Replaced public/${name}`)
}

// Removes the "buy the author a coffee" button from the dashboard sidebar. The pattern spans the
// whole menu item, from its opening tag to the closing tag that follows the coffee tooltip.
const sidebarFile = 'app/components/dashboard/sidebar/NavSecondary.vue'
const sidebar = readFileSync(sidebarFile, 'utf8')
const coffeeItem = /[ \t]*<SidebarMenuItem>\s*<SidebarMenuButton[^>]*sidebar\.coffee[\s\S]*?<\/SidebarMenuItem>\n\n?/
if (!coffeeItem.test(sidebar))
  throw new Error(`Cannot patch ${sidebarFile}: coffee menu item not found`)
writeFileSync(sidebarFile, sidebar.replace(coffeeItem, ''))
console.log(`Patched ${sidebarFile}`)

// The "new version" button points at this fork's upstream sync workflow instead of upstream's releases.
patch(sidebarFile, 'href="https://github.com/ccbikai/Sink/releases"', 'href="https://github.com/CSSA-Copenhagen/link-shortener/actions/workflows/sync_upstream.yml"')

// Drops the outbound origin allowlist (NUXT_OUTBOUND_TRUSTED_ORIGINS) so the link test page and the
// reverse proxy can reach any target. fetchRedirects still rejects non-public addresses on every hop.
patch(
  'server/utils/trusted-outbound.ts',
  '    if (!origins.includes(target.origin))\n      throw new Error(\'Outbound origin is not trusted\')\n',
  '',
)

// Opens the link list sorted A-Z instead of newest first. The route state treats the default as
// "omitted from the URL", so both the store and the query helper must agree on it.
patch('app/composables/links.ts', 'ref<DashboardLinkSort>(\'newest\')', 'ref<DashboardLinkSort>(\'az\')')
patch('app/utils/dashboard-query.ts', 'DEFAULT_LINK_SORT: DashboardLinkSort = \'newest\'', 'DEFAULT_LINK_SORT: DashboardLinkSort = \'az\'')
