interface Props {
  tamano?: 'sm' | 'md';
}

export function LogoAuraDent({ tamano = 'md' }: Props) {
  const dimensiones = tamano === 'sm' ? 'w-8 h-8' : 'w-10 h-10';
  return (
    <span
      className={`inline-flex items-center justify-center ${dimensiones} rounded-full bg-white p-0.5 overflow-hidden border border-deep-ink/10 shrink-0`}
    >
      <img
        src="/logo-pollo.png"
        alt="Aura-Dent"
        className="w-full h-full object-contain"
      />
    </span>
  );
}
