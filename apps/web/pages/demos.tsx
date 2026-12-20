import Head from 'next/head'
import Link from 'next/link'
import { demoLayout } from '../components/demo/DemoShell'

// Decorative posters for the movies tile: background colour and three shapes each.
const POSTERS: { bg: string; shapes: [d: string, fill: string][] }[] = [
  {
    bg: '#1D3557',
    shapes: [
      ['M30 300V150a70 70 0 0 1 140 0V300z', '#E4572E'],
      ['M84 300V190h32v110z', '#FFFFFF'],
      ['M100 110q34 38 0 66q-34-28 0-66z', '#F2B134']
    ]
  },
  {
    bg: '#E4572E',
    shapes: [
      ['M22 44h104v104H22z M74 156h104v104H74z', '#FFFFFF'],
      [
        'M59 96a15 15 0 1 0 30 0a15 15 0 1 0 -30 0zM111 208a15 15 0 1 0 30 0a15 15 0 1 0 -30 0z',
        '#16181D'
      ]
    ]
  },
  {
    bg: '#C6D4EA',
    shapes: [
      ['M44 132a56 56 0 1 0 112 0a56 56 0 1 0 -112 0z', '#E4572E'],
      ['M0 170h200v130H0z', '#1D3557'],
      ['M0 206q25-16 50 0t50 0 50 0 50 0v14q-25 16-50 0t-50 0-50 0-50 0z', '#FFFFFF']
    ]
  },
  {
    bg: '#F2B134',
    shapes: [
      ['M30 210l-10-110 44 46 36-74 36 74 44-46-10 110z', '#16181D'],
      ['M30 222h140v18H30z', '#E4572E']
    ]
  }
]

function Tile({
  href,
  title,
  text,
  art,
  artClass = '',
  background,
  size
}: {
  href: string
  title: string
  text: string
  art: React.ReactNode
  artClass?: string
  background: string
  size?: 'wide' | 'medium'
}) {
  return (
    <Link href={href} className={`sk-tile${size ? ` sk-tile--${size}` : ''}`}>
      <span className={`sk-tile-art ${artClass}`} style={{ background }}>
        {art}
      </span>
      <span>
        <span className="sk-tile-title">{title}</span>
        <span className="sk-tile-text">{text}</span>
      </span>
    </Link>
  )
}

const SANDBOXES = [
  {
    title: 'Semantic search',
    text: 'Hybrid search using a sentence transformer model',
    href: 'https://codesandbox.io/p/sandbox/github/searchkit/searchkit/tree/main/examples/with-semantic-search-nextjs'
  },
  {
    title: 'Next.js',
    text: 'Ecommerce example with Next.js',
    href: 'https://codesandbox.io/p/sandbox/github/searchkit/searchkit/tree/main/examples/with-ui-nextjs-react'
  },
  {
    title: 'JavaScript widgets',
    text: 'Search experience using plain JavaScript widgets',
    href: 'https://codesandbox.io/p/sandbox/github/searchkit/searchkit/tree/main/examples/with-ui-instantsearchjs'
  },
  {
    title: 'Vue and Vite',
    text: 'Ecommerce example with Vue and Vite',
    href: 'https://codesandbox.io/p/sandbox/github/searchkit/searchkit/tree/main/examples/with-ui-vue'
  }
]

const TUTORIALS = [
  {
    title: 'Searchkit intro',
    text: 'With Instantsearch.js',
    href: 'https://www.youtube.com/watch?v=R6iYpEuCdVs'
  },
  {
    title: 'Searchkit proxy',
    text: 'Keeping Elasticsearch behind your own API',
    href: 'https://www.youtube.com/watch?v=8ztvn1-VZ_U'
  }
]

function LinkList({ items }: { items: { title: string; text: string; href: string }[] }) {
  return (
    <ul className="sk-links">
      {items.map((item) => (
        <li key={item.href}>
          <a href={item.href}>
            <span className="sk-links-title">{item.title}</span>
            <span className="sk-links-text">{item.text}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}

export default function Demos() {
  return (
    <>
      <Head>
        <title>Live demos – Searchkit</title>
        <meta
          name="description"
          content="Live demos of Searchkit: movies, fashion ecommerce, camping sites, geo search and autocomplete, all running on Elasticsearch."
        />
      </Head>
      <main className="sk-index sk-pad">
        <h1>Live demos</h1>
        <p className="sk-index-lede">
          Searchkit used for different search experiences, all running on Elasticsearch.
        </p>
        <div className="sk-tiles">
          <Tile
            href="/demo"
            size="wide"
            title="IMDB movies"
            text="Facets, sorting and a metascore range"
            background="var(--sk-tile-movies)"
            artClass="sk-tile-art--movies"
            art={POSTERS.map((poster) => (
              <svg
                key={poster.bg}
                aria-hidden="true"
                viewBox="0 0 200 300"
                style={{ background: poster.bg }}
              >
                {poster.shapes.map(([d, fill]) => (
                  <path key={d} d={d} fill={fill} fillRule="evenodd" />
                ))}
              </svg>
            ))}
          />
          <Tile
            href="/demo-ecommerce"
            size="medium"
            title="Fashion ecommerce"
            text="Categories, designers and stock"
            background="var(--sk-tile-fashion)"
            art={
              <>
                <svg aria-hidden="true" viewBox="0 10 200 220">
                  <path
                    d="M70 40L30 62 14 104 42 116 52 98V204H148V98L158 116 186 104 170 62 130 40Q100 62 70 40z"
                    fill="#A62B3C"
                  />
                  <path d="M70 40L100 72 130 40 122 34H78z M96 70h8v34h-8z" fill="#E9D9B8" />
                </svg>
                <svg aria-hidden="true" viewBox="0 10 200 220">
                  <path
                    d="M70 36L34 56 14 196 42 200 54 112V206H146V112L158 200 186 196 166 56 130 36Q100 54 70 36z"
                    fill="#2F5D4A"
                  />
                  <path
                    d="M98 46h4v160h-4z M54 196H146V206H54z M15 188l28 4-1 8-28-4z M185 188l-28 4 1 8 28-4z M70 36Q100 54 130 36l-5-4Q100 46 75 32z"
                    fill="#E6E2D3"
                  />
                </svg>
              </>
            }
          />
        </div>
        <div className="sk-tiles">
          <Tile
            href="/camping-sites-demo"
            title="Camping sites"
            text="Nested fields and filters for availability"
            background="var(--sk-tile-camping)"
            art={
              <svg aria-hidden="true" viewBox="0 0 300 220">
                <path d="M0 200h300v12H0z" fill="#16181D" />
                <path d="M150 40L262 200H38z" fill="#E4572E" />
                <path d="M150 84L192 200H108z" fill="#16181D" />
                <path d="M244 52a20 20 0 1 0 40 0a20 20 0 1 0-40 0z" fill="#F2B134" />
              </svg>
            }
          />
          <Tile
            href="/geo-search-demo"
            title="Geo search"
            text="US national parks on a map"
            background="var(--sk-tile-parks)"
            art={
              <svg aria-hidden="true" viewBox="0 0 300 220">
                <path d="M0 200h300v12H0z" fill="#16181D" />
                <path
                  d="M40 200V120a100 86 0 0 1 206-6l10 86h-58l-8-66a46 46 0 0 0-92 4v62z"
                  fill="#E4572E"
                />
              </svg>
            }
          />
          <Tile
            href="/autocomplete"
            title="Autocomplete"
            text="Suggestions for IMDB movies"
            background="var(--sk-tile-movies)"
            artClass="sk-tile-art--type"
            art={
              <span aria-hidden="true">
                Baker <mark>Bo</mark>ys
                <br />
                Altar <mark>Bo</mark>ys
              </span>
            }
          />
        </div>
        <h2>Open in a sandbox</h2>
        <LinkList items={SANDBOXES} />
        <h2>Watch a tutorial</h2>
        <LinkList items={TUTORIALS} />
      </main>
    </>
  )
}

Demos.getLayout = demoLayout('demos')
