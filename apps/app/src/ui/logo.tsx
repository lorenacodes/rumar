/**
 * Logo da voalá (marca de 28/12/2026, versão sem a linha no "o", escolhida pela fundadora).
 * principal: sobre creme ou branco. branca: sobre foto. creme: sobre terracota.
 * animada: a branca desenhando o nome uma vez (parada quando o aparelho pede menos movimento).
 */
const ARQ = { principal: 'voala.svg', branca: 'voala-branca.svg', creme: 'voala-creme.svg', animada: 'voala-animada-branca.svg' } as const;

export function Logo({ versao = 'principal', altura = 26, className, style }: { versao?: keyof typeof ARQ; altura?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <img src={`${import.meta.env.BASE_URL}marca/${ARQ[versao]}`} alt="voalá" className={className} draggable={false}
      style={{ display: 'block', height: `${altura}px`, width: `${Math.round(altura * 2.8)}px`, ...style }} />
  );
}
