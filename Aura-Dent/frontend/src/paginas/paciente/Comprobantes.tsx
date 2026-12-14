import { useEffect, useState } from 'react';
import { listarMisComprobantes } from '../../api/recepcion';
import { formatearSoles } from '../../catalogo_servicios';
import { formatearFechaCorta } from '../../formato';
import { Comprobante } from '../../tipos';
import { Paginador } from '../../componentes/Paginador';
import { useAutenticacion } from '../../contexto/ContextoAutenticacion';
import { generarPdfComprobante, PdfComprobanteGenerado } from '../../utilidades/comprobantePdf';
import { ModalPdfComprobante } from '../../componentes/ModalPdfComprobante';

export function ComprobantesPaciente() {
  const { usuario } = useAutenticacion();
  const [pagina, setPagina] = useState(1);
  const [comprobantes, setComprobantes] = useState<Comprobante[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfActivo, setPdfActivo] = useState<(PdfComprobanteGenerado & { titulo: string }) | null>(
    null
  );

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(null);
    listarMisComprobantes(pagina)
      .then((datos) => {
        if (activo) setComprobantes(datos);
      })
      .catch((e) => {
        if (activo) setError((e as Error).message);
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, [pagina]);

  useEffect(() => {
    return () => {
      if (pdfActivo) {
        URL.revokeObjectURL(pdfActivo.url);
      }
    };
  }, [pdfActivo]);

  const abrirPdf = (comprobante: Comprobante) => {
    if (pdfActivo) {
      URL.revokeObjectURL(pdfActivo.url);
    }
    const generado = generarPdfComprobante(
      comprobante,
      usuario
        ? {
            pacienteNombre: `${usuario.nombres} ${usuario.apellidos}`,
            pacienteDni: usuario.dniCe
          }
        : null
    );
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

  return (
    <section className="panel">
      <div className="encabezado-seccion">
        <div>
          <h1>Mis comprobantes</h1>
          <p className="subtitulo">Boletas y facturas electrónicas de tus atenciones.</p>
        </div>
      </div>

      {cargando ? (
        <p className="subtitulo">Cargando tus comprobantes...</p>
      ) : error ? (
        <p className="error">{error}</p>
      ) : comprobantes.length === 0 ? (
        <p className="subtitulo">Aún no tienes comprobantes emitidos.</p>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Serie - Correlativo</th>
                <th>Tipo</th>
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
                        Ver / Imprimir PDF
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Paginador pagina={pagina} cantidad={comprobantes.length} onCambiar={setPagina} />
      <ModalPdfComprobante pdf={pdfActivo} onCerrar={cerrarPdf} />
    </section>
  );
}
