// Fotos da Wikimedia Commons + resumo da Wikipédia (APIs públicas, sem chave, CORS com origin=*)

// Termos de busca melhores que o nome do local, quando o nome sozinho dá resultado ruim
const PHOTO_Q = {
  'NYC-06-15': 'Sheep Meadow Central Park', 'NYC-11-06': 'Manhattan skyline sunset boat', 'NYC-12-03': 'Yankee Stadium game', 'NYC-12-02': 'Yankee Stadium',
  'NYC-01-11': 'Lion King Minskoff Theatre', 'NYC-01-12': 'Aladdin New Amsterdam Theatre', 'NYC-06-08': 'Conservatory Water model boats', 'NYC-09-04': 'Manhattan Bridge Washington Street DUMBO',
  'NYC-08-05': 'Roosevelt Island red bus', 'NYC-11-05': 'NYC Ferry boat', 'NYC-11-04': 'Pier 83 Circle Line', 'NYC-05-12': "Delmonico's restaurant", 'NYC-02-20': 'Shake Shack Madison Square Park',
  'NYC-01-21': 'Sephora Times Square', 'NYC-04-03': 'Greenwich Village street', 'NYC-04-04': 'West Village street', 'NYC-04-09': 'SoHo cast iron Manhattan', 'NYC-10-02': 'Williamsburg Brooklyn street',
}

export const photoQuery = item => PHOTO_Q[item.id] || item.name.replace(/[–—]/g, ' ') + ' New York'


const stripHtml = s => (s || '').replace(/<[^>]*>/g, '').trim()
const cache = {}

// Retorna { list:[{big,thumb,title,page,artist}], extract, wiki }
// a mesma busca em andamento é reaproveitada (a ficha e a capa pedem juntas); falha não fica em cache
export function buscarFotos(item) {
  if (!cache[item.id]) cache[item.id] = buscarFotosRede(item).catch(e => { delete cache[item.id]; throw e })
  return cache[item.id]
}
async function buscarFotosRede(item) {
  const query = photoQuery(item)
  const cu = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=24'
    + '&gsrsearch=' + encodeURIComponent(query + ' filetype:bitmap') + '&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=960'
  const wu = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=1&gsrsearch=' + encodeURIComponent(query)
    + '&prop=pageimages|extracts|info&inprop=url&piprop=thumbnail&pithumbsize=960&exintro=1&explaintext=1&exsentences=3'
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
        licenca: stripHtml(md.LicenseShortName && md.LicenseShortName.value).slice(0, 40),
      })
    })
  }
  // a foto da Wikipédia que também veio da Commons aparece uma vez só (fica a da Commons, com autor e licença)
  const daCommons = new Set(list.slice(wp && wp.thumbnail ? 1 : 0).map(f => chaveFoto(f.big)))
  const unica = wp && wp.thumbnail && daCommons.has(chaveFoto(list[0].big)) ? list.slice(1) : list
  return { list: unica, extract: wp ? wp.extract : '', wiki: wp ? wp.fullurl : '' }
}

// Chave de uma foto: o nome do arquivo, sem a largura da miniatura ("960px-") nem parâmetros — a mesma
// foto da Wikipédia e da Commons, em qualquer largura, tem a mesma chave (para esconder a "foto errada")
export function chaveFoto(url) {
  const ultimo = semQuery(url || '').split('/').pop() || ''
  const PREFIXO = /^(?:lossy-|lossless-)?(?:page\d+-)?\d+px-/ // largura e página da miniatura (PDF/TIFF/DjVu)
  try { return decodeURIComponent(ultimo).replace(PREFIXO, '') } catch { return ultimo.replace(PREFIXO, '') }
}

// ---------- capa de cada local ----------
// A Wikimedia só serve miniaturas em larguras padrão (120, 250, 330, 500, 960, 1280…)
const CAPA_CACHE = 'nyc2027-covers-cache-v1'
const SEM_IMAGEM_VALIDADE = 7 * 24 * 3600 * 1000

const semQuery = u => (u || '').split('?')[0]
export const derivarThumb = url => semQuery(url).replace(/\/\d+px-/, '/250px-')

function lerCache() { try { return JSON.parse(localStorage.getItem(CAPA_CACHE)) || {} } catch { return {} } }
function gravarCache(id, valor) {
  try { const c = lerCache(); c[id] = valor; localStorage.setItem(CAPA_CACHE, JSON.stringify(c)) } catch { /* cache é opcional */ }
}

// Fila simples: no máximo 3 buscas de capa ao mesmo tempo (rolar a lista rápido
// dispararia dezenas de chamadas e a Wikimedia responde 429)
const MAX_SIMULTANEAS = 3
let emVoo = 0
const fila = []
function naFila(fn) {
  return new Promise((resolve, reject) => {
    const rodar = () => { emVoo++; fn().then(resolve, reject).finally(() => { emVoo--; fila.shift()?.() }) }
    emVoo < MAX_SIMULTANEAS ? rodar() : fila.push(rodar)
  })
}

const getJson = url => fetch(url).then(r => (r.ok ? r.json() : null)).catch(() => null)

// Capa automática: imagem principal da Wikipédia; se não houver, a 1ª da Commons.
// Retorna { big, thumb, page } ou null. Falha de rede não fica em cache; "sem imagem" vale 7 dias.
export async function buscarCapa(item) {
  const c = lerCache()[item.id]
  if (c && c.none && Date.now() - c.at < SEM_IMAGEM_VALIDADE) return null
  if (c && c.big) return c
  return naFila(() => buscarCapaRede(item))
}

async function buscarCapaRede(item) {
  const c = lerCache()[item.id]
  if (c && c.none && Date.now() - c.at < SEM_IMAGEM_VALIDADE) return null
  if (c && c.big) return c

  const query = photoQuery(item)
  const w = await getJson('https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=1&gsrsearch='
    + encodeURIComponent(query) + '&prop=pageimages|info&inprop=url&piprop=thumbnail&pithumbsize=960')
  const wp = w && w.query && Object.values(w.query.pages)[0]
  if (wp && wp.thumbnail) {
    const big = semQuery(wp.thumbnail.source)
    const capa = { big, thumb: derivarThumb(big), page: wp.fullurl }
    gravarCache(item.id, capa)
    return capa
  }
  const cm = await getJson('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=1'
    + '&gsrsearch=' + encodeURIComponent(query + ' filetype:bitmap') + '&prop=imageinfo&iiprop=url&iiurlwidth=960')
  const ii = cm && cm.query && Object.values(cm.query.pages)[0]?.imageinfo?.[0]
  if (ii && ii.thumburl) {
    const capa = { big: semQuery(ii.thumburl), thumb: derivarThumb(ii.thumburl), page: ii.descriptionurl }
    gravarCache(item.id, capa)
    return capa
  }
  if (w && cm) gravarCache(item.id, { none: true, at: Date.now() }) // respondeu, mas sem imagem
  return null
}
