export const HOTEL = { name: 'New Yorker by Lotte Hotels', lat: 40.7527, lng: -73.9935 }

export const COLORS = ['#e11d48', '#2563eb', '#16a34a', '#d97706', '#9333ea', '#0891b2', '#db2777', '#65a30d', '#ea580c', '#4f46e5']

export const PRIOS = ['Alta', 'Média', 'Opcional', 'Logística']
export const EFFORTS = ['Baixo', 'Moderado', 'Alto', 'Variável']

export const FLAG_DEFS = [
  { k: '⭐', short: 'prioridade', label: 'Prioridade alta para a família' },
  { k: '🧒', short: 'criança', label: 'Especialmente interessante para a criança' },
  { k: '🪑', short: 'descanso', label: 'Descanso ativo / contemplativo, bom para os avós' },
  { k: '🌧️', short: 'chuva', label: 'Alternativa para dia de chuva' },
  { k: '🆕', short: 'novo', label: 'Nova inclusão em relação a 2014' },
  { k: '🔁', short: '2014', label: 'Presente no planejamento de 2014' },
]

export const MODES = [
  { k: 'walk', icon: '🚶', label: 'a pé' },
  { k: 'subway', icon: '🚇', label: 'metrô/ônibus' },
  { k: 'car', icon: '🚕', label: 'táxi/Uber' },
  { k: 'ferry', icon: '⛴️', label: 'barco/ferry' },
]

// Tiles: somente OpenStreetMap
export const OSM_TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
export const OSM_ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
