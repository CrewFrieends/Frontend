import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Error inesperado al renderizar la interfaz.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[CREW ErrorBoundary]', error, info.componentStack);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <main
          role="alert"
          className="min-h-screen w-full bg-[#050b17] text-white flex items-center justify-center p-6"
        >
          <div className="max-w-[480px] w-full rounded-[14px] bg-[#1b202e] border border-[#e04f5f]/45 p-7 shadow-[0_24px_64px_rgba(0,0,0,0.75)] text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#ff8088]">
              RECUPERACIÓN DE SESIÓN · CREW
            </p>
            <h1 className="mt-2 text-[22px] font-bold text-white">
              Ocurrió un error al actualizar la sala
            </h1>
            <p className="mt-2 text-[13px] text-slate-300 leading-relaxed">
              Protegimos tu sesión para evitar una pantalla en blanco. Puedes reintentar o recargar
              el espacio sin perder tus salas ni tus mensajes.
            </p>
            {this.state.errorMessage && (
              <p className="mt-3 rounded-[7px] bg-[#111520] border border-white/10 px-3 py-2 text-[11.5px] font-mono text-[#ffb3b8] break-words">
                {this.state.errorMessage}
              </p>
            )}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleRetry}
                className="h-[40px] px-5 rounded-[7px] bg-[#5865f2] hover:bg-[#4c58db] text-[13px] font-semibold text-white transition cursor-pointer"
              >
                Reintentar vista
              </button>
              <button
                type="button"
                onClick={() => window.location.assign('/dashboard')}
                className="h-[40px] px-5 rounded-[7px] bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-[13px] font-semibold text-slate-100 transition cursor-pointer"
              >
                Volver al panel
              </button>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
