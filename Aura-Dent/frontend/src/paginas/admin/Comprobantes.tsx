import { useCallback, useEffect, useState } from 'react';
import { useConfirmacion } from '../../componentes/Confirmacion';
import { combinarSinDuplicados, LIMITE_LISTADO, VerMas } from '../../componentes/VerMas';
import { ModalPdfComprobante } from '../../componentes/ModalPdfComprobante';
import { anularComprobante, listarComprobantesAdmin } from '../../api/recepcion';
import { formatearSoles } from '../../catalogo_servicios';
import { formatearFechaCorta } from '../../formato';
import { Comprobante } from '../../tipos';
import { generarPdfComprobante, PdfComprobanteGenerado } from '../../utilidades/comprobantePdf';

export function ComprobantesAdmin() {
  const [pagina, setPagina] = useState(1);
  const [busqueda, setBusqueda] = useState('');
  const [hayMas, setHayMas] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const confirmar = useConfirmacion();
  const [comprobantes, setComprobantes] = useState<Comprobante[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [anulandoId, setAnulandoId] = useState<string | null>(null);
  const [pdfActivo, setPdfActivo] = useState<(PdfComprobanteGenerado & { titulo: string }) | null>(
    null
  );

  const cargar = useCallback(async () => {
    if (pagina > 1) setCargandoMas(true);
    try {
      const resultado = await listarComprobantesAdmin(pagina, busqueda, LIMITE_LISTADO);
      setComprobantes((prev) => (pagina === 1 ? resultado : combinarSinDuplicados(prev, resultado)));
      setHayMas(resultado.length === LIMITE_LISTADO);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
      setCargandoMas(false);
    }
  }, [pagina, busqueda]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(() => {
    return () => {
      if (pdfActivo) {
        URL.revokeObjectURL(pdfActivo.url);
      }
    };
  }, [pdfActivo]);

  const recargar = () => {
    if (pagina !== 1) setPagina(1);
    else void cargar();
  };

  const abrirPdf = (comprobante: Comprobante) => {
    if (pdfActivo) {
      URL.revokeObjectURL(pdfActivo.url);
    }
    const generado = generarPdfComprobante(comprobante);
    const numero = `${comprobante.serie}-${String(comprobante.correlativo).padStart(6, '0')}`;
    setPdfActivo({
      ...generado,
      titulo: `${comprobante.tipo === 'FACTURA' ? 'Factura' : 'Boleta'} ${numero}`
    });
  };

  const cerrarPdf = () => {
    if (pdfActivo) {
      URL.revokeObjectURL(pdfActivo.url);
    }
    setPdfActivo(null);
  };

  async function manejarAnular(comprobante: Comprobante) {
    confirmar(
      {
        titulo: 'Anular comprobante',
        descripcion:
          '¿Anular el comprobante ' +
          comprobante.serie +
          '-' +
          String(comprobante.correlativo).padStart(6, '0') +
          '?',
        accion: 'Anular comprobante'
      },
      async () => {
        setAnulandoId(comprobante.id);
        setError(null);
        setMensaje(null);
        try {
          await anularComprobante(comprobante.id);
          setMensaje('Comprobante anulado correctamente.');
          recargar();
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setAnulandoId(null);
        }
      }
    );
  }

  return (
    <section className="panel">
      <div className="encabezado-seccion">
        <div>
          <h1>Comprobantes</h1>
          <p className="subtitulo">Consulta todos los comprobantes electrónicos emitidos.</p>
        </div>
        <button type="button" className="boton-secundario" onClick={recargar}>
          Actualizar
        </button>
      </div>

      <label className="campo-busqueda mb-4">
        Buscar comprobante
        <input
          type="search"
          value={busqueda}
          onChange={(e) => {
            setPagina(1);
            setBusqueda(e.target.value);
          }}
          placeholder="Serie, correlativo, paciente, DNI o RUC..."
        />
      </label>

      {mensaje && <p className="exito">{mensaje}</p>}
      {error && <p className="error">{error}</p>}

      {cargando ? (
        <p className="subtitulo">Cargando comprobantes...</p>
      ) : comprobantes.length === 0 ? (
        <p className="subtitulo">
          {busqueda.trim()
            ? 'No hay comprobantes que coincidan con la búsqueda.'
            : 'Aún no hay comprobantes emitidos.'}
        </p>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Serie - Correlativo</th>
                <th>Tipo</th>
                <th>Pago</th>
                <th>Total</th>
                <th>Estado</th>
                <th>Emitido</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {comprobantes.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>
                      {c.serie}-{String(c.correlativo).padStart(6, '0')}
                    </strong>
                  </td>
                  <td>{c.tipo === 'FACTURA' ? 'Factura' : 'Boleta'}</td>
                  <td>{c.pagoId}</td>
                  <td>{formatearSoles(c.total)}</td>
                  <td>
                    <span className={`estado ${c.estado.toLowerCase()}`}>
                      {c.estado === 'EMITIDO' ? 'Emitido' : 'Anulado'}
                    </span>
                  </td>
                  <td>{formatearFechaCorta(c.emitidoEn)}</td>
                  <td>
                    <div className="tabla-acciones">
                      <button
                        type="button"
                        className="boton-secundario"
                        onClick={() => abrirPdf(c)}
                      >
                        Ver PDF
                      </button>
                      {c.estado === 'EMITIDO' && (
                        <button
                          type="button"
                          className="boton-peligro"
                          onClick={() => manejarAnular(c)}
                          disabled={anulandoId === c.id}
                        >
                          {anulandoId === c.id ? 'Anulando...' : 'Anular'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <VerMas
        hayMas={hayMas}
        cargando={cargandoMas}
        cantidadMostrada={comprobantes.length}
        onVerMas={() => setPagina((p) => p + 1)}
      />
      <ModalPdfComprobante pdf={pdfActivo} onCerrar={cerrarPdf} />
    </section>
  );
}
