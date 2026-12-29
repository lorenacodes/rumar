// Fotos de festas (29/12, fundadora: "nas fotos de Carnaval usar fotos de Carnaval mesmo").
// Procura no Wikimedia Commons fotos livres da festa em cada cidade e só IMPRIME o resultado (JSON por linha).
// Quem grava é a curadoria, via SQL, depois de olhar (fotos de festa às vezes mostram pessoas de perto).
// Uso: node tools/dados/fotos-festas.mjs "Carnaval|Salvador" "Carnaval|Recife" ...
const UA = 'voalar/1.0 (fotos de festas; github.com/lorenacodes)';
const LIVRE = /^(cc0|cc[- ]by(-sa)?[- ]?[\d.]*|public domain|pd)/i;
async function busca(termo) {
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  Object.entries({ action: 'query', format: 'json', generator: 'search', gsrsearch: `${termo} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '20',
    prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '900' }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u, { headers: { 'User-Agent': UA } });
  if (!r.ok) return [];
  const j = await r.json();
  return Object.values(j.query?.pages ?? {}).sort((a, b) => a.index - b.index);
}
for (const arg of process.argv.slice(2)) {
  const [festa, cidade] = arg.split('|');
  const achadas = [];
  for (const termo of [`${festa} ${cidade}`, `${festa} de ${cidade}`, `${festa} do ${cidade}`]) {
    for (const p of await busca(termo)) {
      const i = p.imageinfo?.[0]; const m = i?.extmetadata ?? {};
      const lic = (m.LicenseShortName?.value ?? '').trim();
      if (!i || !LIVRE.test(lic) || i.width < 1000 || i.width < i.height * 0.9) continue; // paisagem e grande
      if (!new RegExp(cidade.split(' ')[0], 'i').test(p.title + (m.ImageDescription?.value ?? ''))) continue;
      if (achadas.some((a) => a.arquivo === p.title)) continue;
      const autor = (m.Artist?.value ?? '').replace(/<[^>]+>/g, '').trim().slice(0, 80);
      achadas.push({ arquivo: p.title, url: i.thumburl, pagina: i.descriptionurl, licenca: lic, autor });
      if (achadas.length >= 4) break;
    }
    if (achadas.length >= 4) break;
    await new Promise((r) => setTimeout(r, 1500));
  }
  console.log(JSON.stringify({ festa, cidade, achadas }));
}
