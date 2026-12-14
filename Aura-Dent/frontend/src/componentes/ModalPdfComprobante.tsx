import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { PdfComprobanteGenerado } from '../utilidades/comprobantePdf';

interface Props {
  pdf: (PdfComprobanteGenerado & { titulo: string }) | null;
  onCerrar: () => void;
}

export function ModalPdfComprobante({ pdf, onCerrar }: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!pdf) return;
    const alTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar();
    };
    window.addEventListener('keydown', alTecla);
    return () => window.removeEventListener('keydown', alTecla);
  }, [pdf, onCerrar]);

  if (!pdf) return null;

  const imprimir = () => {
    const ventana = iframeRef.current?.contentWindow;
    if (ventana) {
      ventana.focus();
      ventana.print();
    } else {
      window.open(pdf.url, '_blank', 'noopener,noreferrer');
    }
  };

  return createPortal(
    <div className="modal-fondo" onClick={onCerrar}>
      <div className="modal modal-pdf" onClick={(evento) => evento.stopPropagation()}>
        <div className="encabezado-seccion">
          <h3>{pdf.titulo}</h3>
          <button type="button" className="modal-cerrar" onClick={onCerrar} aria-label="Cerrar PDF">
            ✕
          </button>
        </div>
        <iframe ref={iframeRef} className="visor-pdf" src={pdf.url} title={pdf.titulo} />
        <div className="modal-acciones">
          <button type="button" className="boton-secundario" onClick={imprimir}>
            Imprimir
          </button>
          <a href={pdf.url} download={pdf.nombreArchivo} className="boton-primario">
            Descargar PDF
          </a>
          <button type="button" className="boton-secundario" onClick={onCerrar}>
            Cerrar
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
