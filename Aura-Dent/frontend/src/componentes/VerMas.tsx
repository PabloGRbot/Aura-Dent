export const LIMITE_LISTADO = 10;

export function combinarSinDuplicados<T extends { id: string }>(anteriores: T[], nuevos: T[]): T[] {
  const existentes = new Set(anteriores.map((item) => item.id));
  return [...anteriores, ...nuevos.filter((item) => !existentes.has(item.id))];
}

interface Props {
  hayMas: boolean;
  cargando?: boolean;
  cantidadMostrada: number;
  onVerMas: () => void;
}

export function VerMas({ hayMas, cargando = false, cantidadMostrada, onVerMas }: Props) {
  if (!hayMas || cantidadMostrada === 0) return null;

  return (
    <div className="aura-ver-mas">
      <span className="dato-secundario">Mostrando {cantidadMostrada} registros</span>
      <button
        type="button"
        className="boton-secundario"
        disabled={cargando}
        onClick={onVerMas}
      >
        {cargando ? 'Cargando...' : 'Ver más'}
      </button>
    </div>
  );
}
