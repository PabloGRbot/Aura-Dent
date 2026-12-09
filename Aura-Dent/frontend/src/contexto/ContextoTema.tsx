import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

export type Tema = 'claro' | 'oscuro';

export const CLAVE_TEMA = 'auradent_tema';

interface EstadoTema {
  tema: Tema;
  esOscuro: boolean;
  alternarTema: () => void;
  establecerTema: (tema: Tema) => void;
}

const ContextoTema = createContext<EstadoTema | undefined>(undefined);

function leerTemaInicial(): Tema {
  if (typeof window === 'undefined') {
    return 'claro';
  }
  try {
    const guardado = window.localStorage.getItem(CLAVE_TEMA);
    if (guardado === 'oscuro' || guardado === 'claro') {
      return guardado;
    }
  } catch {
    // Ignorar errores de almacenamiento (modo privado / restricciones)
  }
  return 'claro';
}

function aplicarTemaAlDocumento(tema: Tema): void {
  if (typeof document === 'undefined') {
    return;
  }
  document.documentElement.classList.toggle('dark', tema === 'oscuro');
}

export function ProveedorTema({ children }: { children: ReactNode }) {
  const [tema, setTema] = useState<Tema>(leerTemaInicial);

  useEffect(() => {
    aplicarTemaAlDocumento(tema);
    try {
      window.localStorage.setItem(CLAVE_TEMA, tema);
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [tema]);

  useEffect(() => {
    function alCambiarAlmacenamiento(evento: StorageEvent) {
      if (evento.key !== CLAVE_TEMA) return;
      if (evento.newValue === 'oscuro' || evento.newValue === 'claro') {
        setTema(evento.newValue);
      }
    }
    window.addEventListener('storage', alCambiarAlmacenamiento);
    return () => window.removeEventListener('storage', alCambiarAlmacenamiento);
  }, []);

  function alternarTema(): void {
    setTema((actual) => (actual === 'oscuro' ? 'claro' : 'oscuro'));
  }

  function establecerTema(nuevo: Tema): void {
    setTema(nuevo);
  }

  return (
    <ContextoTema.Provider
      value={{
        tema,
        esOscuro: tema === 'oscuro',
        alternarTema,
        establecerTema
      }}
    >
      {children}
    </ContextoTema.Provider>
  );
}

export function useTema(): EstadoTema {
  const contexto = useContext(ContextoTema);
  if (!contexto) {
    throw new Error('useTema debe usarse dentro de ProveedorTema');
  }
  return contexto;
}
