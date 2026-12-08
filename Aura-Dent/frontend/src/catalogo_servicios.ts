export interface Servicio {
  nombre: string;
  categoria: string;
  detalle: string;
  duracion: string;
  imagen: string;
  precio: number;
}

export const ADELANTO_RESERVA = 10;

export const CATALOGO_SERVICIOS: Servicio[] = [
  {
    nombre: 'Consulta general',
    categoria: 'Diagnóstico',
    detalle:
      'Evaluación integral de tu salud bucal con un plan de tratamiento personalizado y precios claros.',
    duracion: '30 min',
    imagen: '/servicios/consulta-general.jpg',
    precio: 50
  },
  {
    nombre: 'Limpieza dental',
    categoria: 'Prevención',
    detalle:
      'Profilaxis profesional, control de placa bacteriana y técnicas de higiene para prevenir caries y sarro.',
    duracion: '45 min',
    imagen: '/servicios/limpieza-dental.jpg',
    precio: 120
  },
  {
    nombre: 'Ortodoncia',
    categoria: 'Alineación',
    detalle:
      'Brackets y alineadores transparentes para corregir la posición dental en niños, jóvenes y adultos.',
    duracion: '45 min',
    imagen: '/servicios/ortodoncia.jpg',
    precio: 350
  },
  {
    nombre: 'Blanqueamiento',
    categoria: 'Estética',
    detalle:
      'Aclaramiento dental seguro con resultados visibles desde la primera sesión y seguimiento profesional.',
    duracion: '60 min',
    imagen: '/servicios/blanqueamiento.jpg',
    precio: 350
  },
  {
    nombre: 'Endodoncia',
    categoria: 'Especialidad',
    detalle:
      'Tratamiento de conducto que elimina la infección y alivia el dolor conservando tu pieza dental.',
    duracion: '60 min',
    imagen: '/servicios/endodoncia.jpg',
    precio: 400
  },
  {
    nombre: 'Implantes',
    categoria: 'Rehabilitación',
    detalle:
      'Reemplazo de piezas dentales perdidas con implantes fijos de titanio y coronas de alta estética.',
    duracion: '90 min',
    imagen: '/servicios/implantes.jpg',
    precio: 1500
  },
  {
    nombre: 'Odontopediatría',
    categoria: 'Niños',
    detalle:
      'Atención especializada y cercana para los más pequeños, enfocada en prevención y hábitos saludables.',
    duracion: '40 min',
    imagen: '/servicios/odontopediatria.jpg',
    precio: 80
  }
];

export function formatearSoles(monto: number | string): string {
  return `S/ ${Number(monto).toFixed(2)}`;
}
