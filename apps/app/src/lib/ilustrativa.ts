/**
 * Foto ilustrativa por tipo de comida e bebida (D-093): restaurante, café ou bar sem foto conferida
 * mostra uma foto do que se come ou bebe lá (pizza, sushi, café…), marcada "Foto ilustrativa".
 * Nunca para outros tipos de lugar: uma praia, um museu ou um hotel "genéricos" enganariam.
 * As fotos vêm de `tools/dados/ilustrativas.mjs` (Wikimedia Commons, com autor e licença).
 */
import FOTOS from '../dados/fotos-tipos.json';

/** 26/12 (fundadora): as fotos ilustrativas não combinavam com os lugares. Desligadas: só foto real do lugar. */
export const ILUSTRATIVAS_LIGADAS = false;

export interface FotoTipo { arquivo: string; titulo: string; autor: string; licenca: string; licencaUrl: string | null; pagina: string }

const fotos = FOTOS as Record<string, FotoTipo>;

/** Palavra da cozinha (OSM ou CNPJ, já em minúsculas e sem acento) → chave da foto. */
const COZINHA: Record<string, string> = {
  pizza: 'pizza', 'italian pizza': 'pizza', pizzaria: 'pizza',
  hamburguer: 'hamburguer', burger: 'hamburguer', 'hot dog': 'americana', american: 'americana', diner: 'americana',
  cafe: 'cafe', coffee: 'cafe', coffee_shop: 'cafe',
  sanduiche: 'sanduiche', sandwich: 'sanduiche', bagel: 'padaria',
  italiana: 'italiana', italian: 'italiana', pasta: 'italiana',
  japonesa: 'japonesa', japanese: 'japonesa', sushi: 'japonesa',
  brasileira: 'brasileira', brazilian: 'brasileira', regional: 'regional', local: 'prato',
  chinesa: 'chinesa', chinese: 'chinesa',
  churrascaria: 'churrasco', churrasco: 'churrasco', steak_house: 'churrasco', grill: 'churrasco', argentinian: 'argentina', empanada: 'argentina',
  frango: 'frango', chicken: 'frango',
  francesa: 'francesa', french: 'francesa', crepe: 'doces',
  'frutos do mar': 'frutos-do-mar', seafood: 'frutos-do-mar', peixe: 'frutos-do-mar', fish: 'frutos-do-mar',
  portuguesa: 'portuguesa', portuguese: 'portuguesa',
  sorvete: 'sorvete', ice_cream: 'sorvete', gelato: 'sorvete',
  breakfast: 'cafe-da-manha', brunch: 'cafe-da-manha',
  mexicana: 'mexicana', mexican: 'mexicana',
  spanish: 'espanhola', espanhola: 'espanhola', tapas: 'espanhola',
  asian: 'asiatica', thai: 'asiatica', korean: 'asiatica', vietnamese: 'asiatica', ramen: 'asiatica',
  indian: 'indiana', indiana: 'indiana',
  kebab: 'kebab', turkish: 'kebab',
  arabe: 'arabe', lebanese: 'arabe', 'middle eastern': 'arabe', mediterranean: 'arabe',
  cake: 'doces', dessert: 'doces', donut: 'doces', pastry: 'doces',
  acai: 'acai', juice: 'suco', tea: 'cha', 'bubble tea': 'cha', salad: 'salada',
  peruvian: 'peruana', 'fish and chips': 'fritas', friture: 'fritas', pastel: 'pastel', german: 'alema',
  internacional: 'prato',
  doces: 'doces', confeitaria: 'doces', bolos: 'doces', padaria: 'padaria', sorveteria: 'sorvete', cafeteria: 'cafe', cervejaria: 'cerveja',
  lanches: 'sanduiche', massas: 'italiana', petiscos: 'bar', bar: 'bar', drinks: 'bar', cocktails: 'bar', beer: 'cerveja',
};
/** Tipo do lugar (OSM) quando a cozinha não diz nada. */
const TIPO: Record<string, string> = {
  fast_food: 'hamburguer', ice_cream: 'sorvete', cafe: 'cafe', bakery: 'padaria', pastry: 'doces', confectionery: 'doces',
  chocolate: 'doces', bar: 'bar', pub: 'cerveja', biergarten: 'cerveja', restaurant: 'prato',
};
const CATEGORIA: Record<string, string> = { restaurantes: 'prato', cafes: 'cafe', bares: 'bar' };
/** Tipos que dizem mais que a cozinha (uma chocolateria com cozinha "brasileira" não é feijoada). */
const TIPO_FORTE = new Set(['ice_cream', 'chocolate', 'bakery', 'pastry', 'confectionery', 'pub', 'biergarten']);

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export interface LugarTipado { id?: string; categoria: string; tipo?: string | null; cozinha?: string | null }

/** Mesmo lugar, mesma foto; lugares vizinhos na lista tendem a variar. */
function variante(chave: string, id: string | undefined): string {
  const opcoes = [chave, `${chave}-2`, `${chave}-3`].filter((c) => fotos[c]);
  if (!id || opcoes.length < 2) return chave;
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return opcoes[h % opcoes.length]!;
}

/** Chave da foto ilustrativa deste lugar, ou null (outra categoria ou foto ainda não escolhida). */
export function chaveIlustrativa(l: LugarTipado): string | null {
  if (!CATEGORIA[l.categoria]) return null;
  const tipo = semAcento(l.tipo ?? '');
  const candidatas = [
    TIPO_FORTE.has(tipo) ? TIPO[tipo] : undefined,
    ...(l.cozinha ?? '').split(/[;,]/).map((t) => COZINHA[semAcento(t)]),
    TIPO[tipo],
    CATEGORIA[l.categoria],
  ];
  const chave = candidatas.find((c): c is string => Boolean(c && fotos[c]));
  return chave ? variante(chave, l.id) : null;
}

/** Foto ilustrativa do lugar (arquivo embutido e crédito), ou null. */
export function fotoIlustrativa(l: LugarTipado): (FotoTipo & { chave: string }) | null {
  const chave = chaveIlustrativa(l);
  return chave ? { ...fotos[chave]!, chave } : null;
}
