/**
 * 28/12 (fundadora): endereço do hotel já reservado vira ponto no mapa, para o roteiro começar perto dele.
 * Busca no OpenStreetMap (Nominatim, grátis, dado aberto ODbL), só perto da cidade da viagem.
 * Uso leve: uma busca quando a pessoa confirma (a política do Nominatim pede no máximo 1 por segundo).
 */
export interface Ponto { lat: number; lon: number; endereco: string }

export async function localizarEndereco(texto: string, perto: { lat: number; lon: number }): Promise<Ponto | null> {
  const q = texto.trim();
  if (q.length < 5) return null;
  const caixa = [perto.lon - 0.6, perto.lat + 0.6, perto.lon + 0.6, perto.lat - 0.6].join(',');
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&bounded=1&viewbox=${caixa}&accept-language=pt-BR&q=${encodeURIComponent(q)}`);
    if (!r.ok) return null;
    const [a] = (await r.json()) as { lat: string; lon: string; display_name: string }[];
    if (!a) return null;
    return { lat: Number(a.lat), lon: Number(a.lon), endereco: a.display_name.split(',').slice(0, 4).join(',').trim() };
  } catch { return null; }
}
