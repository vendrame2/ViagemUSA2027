// Fotos da Wikimedia Commons + resumo da Wikipédia (APIs públicas, sem chave, CORS com origin=*)

// Termos de busca melhores que o nome do local, quando o nome sozinho dá resultado ruim
const PHOTO_Q = {
  'NYC-06-15': 'Sheep Meadow Central Park', 'NYC-11-06': 'Manhattan skyline sunset boat', 'NYC-12-03': 'Yankee Stadium game', 'NYC-12-02': 'Yankee Stadium',
  'NYC-01-11': 'Lion King Minskoff Theatre', 'NYC-01-12': 'Aladdin New Amsterdam Theatre', 'NYC-06-08': 'Conservatory Water model boats', 'NYC-09-04': 'Manhattan Bridge Washington Street DUMBO',
  'NYC-08-05': 'Roosevelt Island red bus', 'NYC-11-05': 'NYC Ferry boat', 'NYC-11-04': 'Pier 83 Circle Line', 'NYC-05-12': "Delmonico's restaurant", 'NYC-02-20': 'Shake Shack Madison Square Park',
  'NYC-01-21': 'Sephora Times Square', 'NYC-04-03': 'Greenwich Village street', 'NYC-04-04': 'West Village street', 'NYC-04-09': 'SoHo cast iron Manhattan', 'NYC-10-02': 'Williamsburg Brooklyn street',
}

export const photoQuery = item => PHOTO_Q[item.id] || item.name.replace(/[–—]/g, ' ') + ' New York'

export const googleMaps = i => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(i.name + ' New York City')
export const googleImagens = i => 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(i.name + ' New York City')

const stripHtml = s => (s || '').replace(/<[^>]*>/g, '').trim()
const cache = {}

// Retorna { list:[{big,thumb,title,page,artist}], extract, wiki }
export async function buscarFotos(item) {
  if (cache[item.id]) return cache[item.id]
  const query = photoQuery(item)
  const cu = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=24'
    + '&gsrsearch=' + encodeURIComponent(query + ' filetype:bitmap') + '&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1200'
  const wu = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=1&gsrsearch=' + encodeURIComponent(query)
    + '&prop=pageimages|extracts|info&inprop=url&piprop=thumbnail&pithumbsize=1200&exintro=1&explaintext=1&exsentences=3'
  const [c, w] = await Promise.all([
    fetch(cu).then(r => r.json()).catch(() => null),
    fetch(wu).then(r => r.json()).catch(() => null),
  ])
  if (!c && !w) throw new Error('sem conexão com a Wikimedia')
  const list = []
  const wp = w && w.query && Object.values(w.query.pages)[0]
  if (wp && wp.thumbnail) list.push({ big: wp.thumbnail.source, thumb: wp.thumbnail.source, title: wp.title + ' (Wikipédia)', page: wp.fullurl, artist: '' })
  if (c && c.query) {
    Object.values(c.query.pages).sort((a, b) => a.index - b.index).forEach(p => {
      const ii = p.imageinfo && p.imageinfo[0]
      if (!ii || !ii.thumburl) return
      const md = ii.extmetadata || {}
      list.push({
        big: ii.thumburl,
        thumb: ii.thumburl.replace(/\/\d+px-/, '/330px-'),
        title: p.title.replace(/^File:/, ''),
        page: ii.descriptionurl,
        artist: stripHtml(md.Artist && md.Artist.value).slice(0, 60),
      })
    })
  }
  const res = { list, extract: wp ? wp.extract : '', wiki: wp ? wp.fullurl : '' }
  cache[item.id] = res
  return res
}
