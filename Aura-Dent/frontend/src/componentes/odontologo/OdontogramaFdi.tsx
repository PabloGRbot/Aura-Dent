import { FormEvent, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Denticion, HallazgoOdontograma } from '../../api/ficha_odontologo';

const PIEZAS_PERMANENTES_SUP = [
  '18', '17', '16', '15', '14', '13', '12', '11',
  '21', '22', '23', '24', '25', '26', '27', '28'
];
const PIEZAS_PERMANENTES_INF = [
  '48', '47', '46', '45', '44', '43', '42', '41',
  '31', '32', '33', '34', '35', '36', '37', '38'
];

const PIEZAS_TEMPORALES_SUP = ['55', '54', '53', '52', '51', '61', '62', '63', '64', '65'];
const PIEZAS_TEMPORALES_INF = ['85', '84', '83', '82', '81', '71', '72', '73', '74', '75'];

interface Props {
  hallazgos: HallazgoOdontograma[];
  onAgregar: (datos: { denticion: Denticion; pieza: string; hallazgo: string }) => Promise<void>;
  onEliminar: (hallazgoId: string) => Promise<void>;
}

export function OdontogramaFdi({ hallazgos, onAgregar, onEliminar }: Props) {
  const [denticion, setDenticion] = useState<Denticion>('PERMANENTE');
  const [piezaActiva, setPiezaActiva] = useState<string>('');
  const [textoHallazgo, setTextoHallazgo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const superiores = denticion === 'PERMANENTE' ? PIEZAS_PERMANENTES_SUP : PIEZAS_TEMPORALES_SUP;
  const inferiores = denticion === 'PERMANENTE' ? PIEZAS_PERMANENTES_INF : PIEZAS_TEMPORALES_INF;

  const conteoPorPieza = useMemo(() => {
    const mapa = new Map<string, HallazgoOdontograma[]>();
    for (const h of hallazgos) {
      if (h.denticion !== denticion) continue;
      const lista = mapa.get(h.pieza) ?? [];
      lista.push(h);
      mapa.set(h.pieza, lista);
    }
    return mapa;
  }, [hallazgos, denticion]);

  const hallazgosFiltrados = useMemo(
    () => hallazgos.filter((h) => h.denticion === denticion),
    [hallazgos, denticion]
  );

  async function manejarAplicar(e: FormEvent) {
    e.preventDefault();
    if (!piezaActiva || !textoHallazgo.trim()) return;
    setError(null);
    setGuardando(true);
    try {
      await onAgregar({
        denticion,
        pieza: piezaActiva,
        hallazgo: textoHallazgo.trim()
      });
      setTextoHallazgo('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  async function manejarEliminar(hallazgoId: string) {
    setError(null);
    try {
      await onEliminar(hallazgoId);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function renderPieza(codigo: string) {
    const tieneHallazgo = conteoPorPieza.has(codigo);
    const seleccionada = piezaActiva === codigo;
    return (
      <button
        key={codigo}
        type="button"
        onClick={() => setPiezaActiva(codigo)}
        className={`odontograma-pieza ${seleccionada ? 'seleccionada' : ''} ${
          tieneHallazgo ? 'con-hallazgo' : ''
        }`}
        title={`Pieza ${codigo}`}
      >
        <span className="odontograma-diente" aria-hidden="true">
          <span className="odontograma-diente-centro" />
        </span>
        <span className="odontograma-codigo">{codigo}</span>
      </button>
    );
  }

  return (
    <div className="ficha-tarjeta">
      <div className="ficha-tarjeta-cabecera">
        <div>
          <span className="ficha-eyebrow">PIEZAS FDI</span>
          <h2>Odontograma</h2>
        </div>
        <div className="odontograma-tabs" role="tablist" aria-label="Tipo de dentición">
          <button
            type="button"
            className={`odontograma-tab ${denticion === 'PERMANENTE' ? 'activo' : ''}`}
            onClick={() => {
              setDenticion('PERMANENTE');
              setPiezaActiva('');
            }}
          >
            Permanente
          </button>
          <button
            type="button"
            className={`odontograma-tab ${denticion === 'TEMPORAL' ? 'activo' : ''}`}
            onClick={() => {
              setDenticion('TEMPORAL');
              setPiezaActiva('');
            }}
          >
            Temporal
          </button>
        </div>
      </div>

      <div className="odontograma-grilla">
        <div className="odontograma-fila">{superiores.map(renderPieza)}</div>
        <div className="odontograma-fila">{inferiores.map(renderPieza)}</div>
      </div>

      <form className="odontograma-form" onSubmit={manejarAplicar}>
        <span className="text-body-sm font-medium text-deep-ink">
          {piezaActiva ? `Pieza seleccionada: #${piezaActiva}` : 'Selecciona una pieza'}
        </span>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 mt-1.5">
          <input
            className="flex-1"
            value={textoHallazgo}
            onChange={(e) => setTextoHallazgo(e.target.value)}
            placeholder="Describe el hallazgo (ej. Caries oclusal, resina, ausencia...)"
            disabled={!piezaActiva || guardando}
          />
          <button
            type="submit"
            className="boton-primario"
            disabled={!piezaActiva || !textoHallazgo.trim() || guardando}
          >
            {guardando ? 'Aplicando...' : 'Aplicar hallazgo'}
          </button>
        </div>
        {error && <p className="error mt-2">{error}</p>}
      </form>

      {hallazgosFiltrados.length > 0 && (
        <div className="mt-4 pt-4 border-t border-deep-ink/10">
          <h3 className="text-body-sm font-semibold text-deep-ink mb-2">
            Hallazgos registrados ({denticion === 'PERMANENTE' ? 'Permanente' : 'Temporal'})
          </h3>
          <ul className="flex flex-col gap-2">
            {hallazgosFiltrados.map((h) => (
              <li
                key={h.id}
                className="flex items-center justify-between gap-3 bg-canvas rounded-card-sm px-3 py-2 text-body-sm"
              >
                <div>
                  <strong className="text-deep-ink">Pieza {h.pieza}:</strong>{' '}
                  <span>{h.hallazgo}</span>
                  <span className="dato-secundario ml-2">
                    ({h.odontologoNombre} · {new Date(h.creadoEn).toLocaleDateString('es-PE')})
                  </span>
                </div>
                <button
                  type="button"
                  className="boton-secundario px-2 py-1"
                  onClick={() => void manejarEliminar(h.id)}
                  title="Eliminar hallazgo"
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
