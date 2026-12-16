import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import Header from '../components/Header';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen w-full bg-[#050b17] text-white flex flex-col">
      <a href="#main-content" className="skip-link">
        Saltar al contenido principal
      </a>
      <Header />

      <main id="main-content" className="flex-1 flex items-center justify-center px-6 py-12">
        <section
          aria-labelledby="not-found-title"
          className="max-w-[440px] text-center rounded-[12px] bg-[#2e3138] border border-white/[0.08] p-8 shadow-[0_24px_64px_rgba(0,0,0,0.6)]"
        >
          <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#8f9ef0]">
            ERROR 404
          </p>
          <h1 id="not-found-title" className="mt-2 text-[28px] font-bold text-white">
            Página no encontrada
          </h1>
          <p className="mt-2 text-[13px] text-[#b5bac6] leading-relaxed">
            La ruta que buscas no existe o fue movida. Puedes regresar al inicio de CREW.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center justify-center gap-2 h-[40px] px-5 rounded-[5px] bg-[#5865f2] hover:bg-[#4c58db] text-[13px] font-semibold text-white transition"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Volver al inicio</span>
          </Link>
        </section>
      </main>
    </div>
  );
}
