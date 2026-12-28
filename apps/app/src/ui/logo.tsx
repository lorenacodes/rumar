/**
 * Logo da voalar (marca de 28/12/2026, versão sem a linha no "o", escolhida pela fundadora).
 * principal: sobre creme ou branco. branca: sobre foto. creme: sobre terracota.
 * animada: a branca desenhando o nome uma vez (parada quando o aparelho pede menos movimento).
 */
const ARQ = { principal: 'voalar.svg', branca: 'voalar-branca.svg', creme: 'voalar-creme.svg', animada: 'voalar-animada-branca.svg', animadaPrincipal: 'voalar-animada-principal.svg', preta: 'voalar-preta.svg' } as const;

export function Logo({ versao = 'principal', altura = 26, className, style }: { versao?: keyof typeof ARQ; altura?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <img src={`${import.meta.env.BASE_URL}marca/${ARQ[versao]}`} alt="voalar" className={className} draggable={false}
      style={{ display: 'block', height: `${altura}px`, width: `${Math.round(altura * 3.2)}px`, ...style }} />
  );
}
