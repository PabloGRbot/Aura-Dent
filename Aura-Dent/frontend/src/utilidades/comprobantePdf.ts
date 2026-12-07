import { jsPDF } from 'jspdf';
import { Comprobante } from '../tipos';

export interface DatosPdfComprobante {
  pacienteNombre?: string;
  pacienteDni?: string;
  servicio?: string | null;
  metodo?: string;
}

export interface PdfComprobanteGenerado {
  url: string;
  nombreArchivo: string;
}

function formatoMoneda(valor: number, moneda = 'PEN'): string {
  const simbolo = moneda === 'USD' ? '$' : 'S/';
  return `${simbolo} ${Number(valor).toFixed(2)}`;
}

export function generarPdfComprobante(
  comprobante: Comprobante,
  pago?: DatosPdfComprobante | null
): PdfComprobanteGenerado {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const numeroComprobante = `${comprobante.serie}-${String(comprobante.correlativo).padStart(6, '0')}`;
  const tituloTipo =
    comprobante.tipo === 'FACTURA' ? 'FACTURA ELECTRÓNICA' : 'BOLETA DE VENTA ELECTRÓNICA';

  // Encabezado
  doc.setFillColor(24, 34, 28);
  doc.rect(15, 15, 180, 26, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('AURA-DENT', 22, 27);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Clínica Odontológica', 22, 34);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(tituloTipo, 188, 25, { align: 'right' });
  doc.setFontSize(13);
  doc.text(numeroComprobante, 188, 33, { align: 'right' });

  // Datos del comprobante y cliente
  doc.setTextColor(30, 30, 30);
  let y = 52;

  doc.setDrawColor(210, 215, 210);
  doc.roundedRect(15, 46, 180, 44, 2, 2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Fecha de emisión:', 20, y);
  doc.setFont('helvetica', 'normal');
  doc.text(new Date(comprobante.emitidoEn).toLocaleString('es-PE'), 60, y);

  doc.setFont('helvetica', 'bold');
  doc.text('Estado:', 140, y);
  doc.setFont('helvetica', 'normal');
  doc.text(comprobante.estado, 158, y);

  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.text('Paciente:', 20, y);
  doc.setFont('helvetica', 'normal');
  doc.text(pago?.pacienteNombre ?? 'No especificado', 60, y);

  if (pago?.pacienteDni) {
    doc.setFont('helvetica', 'bold');
    doc.text('DNI / CE:', 140, y);
    doc.setFont('helvetica', 'normal');
    doc.text(pago.pacienteDni, 160, y);
  }

  y += 8;
  if (comprobante.razonSocial) {
    doc.setFont('helvetica', 'bold');
    doc.text('Razón social:', 20, y);
    doc.setFont('helvetica', 'normal');
    doc.text(comprobante.razonSocial, 60, y);
    y += 8;
  }

  if (comprobante.rucCliente) {
    doc.setFont('helvetica', 'bold');
    doc.text('RUC:', 20, y);
    doc.setFont('helvetica', 'normal');
    doc.text(comprobante.rucCliente, 60, y);
    y += 8;
  }

  if (pago?.metodo) {
    doc.setFont('helvetica', 'bold');
    doc.text('Método de pago:', 20, y);
    doc.setFont('helvetica', 'normal');
    doc.text(pago.metodo, 60, y);
  }

  // Tabla de detalle
  y = 102;
  doc.setFillColor(238, 244, 238);
  doc.rect(15, y, 180, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Descripción', 20, y + 6);
  doc.text('Cant.', 135, y + 6, { align: 'right' });
  doc.text('Importe', 188, y + 6, { align: 'right' });

  y += 16;
  doc.setFont('helvetica', 'normal');
  const servicio = pago?.servicio || 'Consulta / Atención odontológica';
  doc.text(servicio, 20, y);
  doc.text('1', 135, y, { align: 'right' });
  doc.text(formatoMoneda(comprobante.total, comprobante.moneda), 188, y, { align: 'right' });

  doc.setDrawColor(225, 225, 225);
  doc.line(15, y + 5, 195, y + 5);

  // Totales
  y += 16;
  doc.setFont('helvetica', 'normal');
  doc.text('Subtotal:', 145, y);
  doc.text(formatoMoneda(comprobante.subtotal, comprobante.moneda), 188, y, { align: 'right' });

  y += 7;
  doc.text('IGV (18%):', 145, y);
  doc.text(formatoMoneda(comprobante.igv, comprobante.moneda), 188, y, { align: 'right' });

  y += 9;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Total:', 145, y);
  doc.text(formatoMoneda(comprobante.total, comprobante.moneda), 188, y, { align: 'right' });

  // Pie de página
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(110, 110, 110);
  doc.text(
    `ID Comprobante: ${comprobante.id}  |  ID Pago: ${comprobante.pagoId}`,
    105,
    275,
    { align: 'center' }
  );
  doc.text('Gracias por confiar en Aura-Dent.', 105, 281, { align: 'center' });

  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const nombreArchivo = `${comprobante.tipo.toLowerCase()}-${numeroComprobante}.pdf`;

  return { url, nombreArchivo };
}
