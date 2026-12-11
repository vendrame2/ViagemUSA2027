// Ícones de traço (Lucide) no lugar dos emojis do catálogo e dos trechos
import {
  Star, Baby, Armchair, CloudRain, Sparkles, Repeat, Footprints, TrainFront, CarTaxiFront, Ship,
  Coffee, Utensils, UtensilsCrossed, Cookie, Sofa, Sun, BedDouble, LogIn, LogOut, Bus, PlaneTakeoff, Plane, Users, ShoppingBag, Ticket,
} from 'lucide-vue-next'

export const ICONE_MARCA = { '⭐': Star, '🧒': Baby, '🪑': Armchair, '🌧️': CloudRain, '🆕': Sparkles, '🔁': Repeat }
export const NOME_MARCA = { '⭐': 'Prioridade', '🧒': 'Criança', '🪑': 'Descanso', '🌧️': 'Bom com chuva', '🆕': 'Novo', '🔁': '2014' }
export const ORDEM_MARCAS = ['⭐', '🧒', '🪑', '🌧️', '🆕', '🔁']

export const ICONE_MODO = { walk: Footprints, subway: TrainFront, car: CarTaxiFront, ferry: Ship }

// Ícone de cada tipo de atividade (no lugar do número da parada)
export const ICONE_ATIVIDADE = {
  cafe: Coffee, almoco: Utensils, jantar: UtensilsCrossed, lanche: Cookie, descanso: Sofa,
  livre: Sun, hotel: BedDouble, checkin: LogIn, checkout: LogOut, transfer: Bus,
  aeroporto: PlaneTakeoff, voo: Plane, encontro: Users, compras: ShoppingBag, evento: Ticket,
}
