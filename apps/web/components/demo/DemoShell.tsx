import Link from 'next/link'
import { Schibsted_Grotesk } from 'next/font/google'
import { useGithubStars } from '../useGithubStars'

const font = Schibsted_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--sk-font',
  display: 'swap'
})

export type DemoId = 'movies' | 'fashion' | 'camping' | 'parks' | 'autocomplete' | 'demos'

const DEMOS: { id: DemoId; label: string; href: string }[] = [
  { id: 'movies', label: 'Movies', href: '/demo' },
  { id: 'fashion', label: 'Fashion', href: '/demo-ecommerce' },
  { id: 'camping', label: 'Camping', href: '/camping-sites-demo' },
  { id: 'parks', label: 'Parks', href: '/geo-search-demo' },
  { id: 'autocomplete', label: 'Autocomplete', href: '/autocomplete' }
]

export function DemoShell({ active, children }: { active: DemoId; children: React.ReactNode }) {
  const stars = useGithubStars()

  return (
    <div className={`sk-demo ${font.variable}`}>
      <header className="sk-header">
        <Link href="/" className="sk-brand">
          Searchkit
        </Link>
        <nav aria-label="Demo sites" className="sk-demo-nav">
          {DEMOS.map((demo) => (
            <Link
              key={demo.id}
              href={demo.href}
              aria-current={demo.id === active ? 'page' : undefined}
            >
              {demo.label}
            </Link>
          ))}
        </nav>
        <nav aria-label="Searchkit" className="sk-site-nav">
          <Link href="/docs/overview">Docs</Link>
          <Link href="/demos" aria-current={active === 'demos' ? 'page' : undefined}>
            Demos
          </Link>
          <Link href="/about">About</Link>
          <a href="https://github.com/searchkit/searchkit/tree/main" className="sk-header-extra">
            GitHub
            {stars !== undefined && (
              <span className="sk-stars">{stars.toLocaleString('en-US')} stars</span>
            )}
          </a>
          <a href="https://discord.gg/CRuWmSQZQx" className="sk-header-extra">
            Discord
          </a>
        </nav>
      </header>
      {children}
    </div>
  )
}

// For a page's getLayout (see pages/_app.js).
export const demoLayout = (active: DemoId) =>
  function DemoLayout(page: React.ReactNode) {
    return <DemoShell active={active}>{page}</DemoShell>
  }
