import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { LimiteError } from './componentes/LimiteError';
import { ProveedorAutenticacion } from './contexto/ContextoAutenticacion';
import { ProveedorTema } from './contexto/ContextoTema';
import './index.css';
import { ProveedorConfirmacion } from './componentes/Confirmacion';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <LimiteError>
      <ProveedorTema>
        <BrowserRouter>
          <ProveedorAutenticacion>
            <ProveedorConfirmacion><App /></ProveedorConfirmacion>
          </ProveedorAutenticacion>
        </BrowserRouter>
      </ProveedorTema>
    </LimiteError>
  </React.StrictMode>
);
