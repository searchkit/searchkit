import useSWR from 'swr'

// One shared request: the API route caches the count, so the browser only
// ever hits our server. Undefined until loaded, so SSR and hydration match.
const fetchStars = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(`stars ${r.status}`)
    return r.json() as Promise<{ stars: number }>
  })

export function useGithubStars(): number | undefined {
  const { data } = useSWR('/api/github-stars', fetchStars, {
    revalidateOnFocus: false,
    shouldRetryOnError: false
  })
  return data?.stars
}
