# CREW — `frontend` (React + TypeScript + Vite + Tailwind CSS)

Interfaz web accesible (**WCAG 2.2 Nivel AA**) desplegable en **Vercel**.

## Regla de arquitectura
- Utiliza únicamente `firebase/auth` para inicio de sesión y obtención del **Firebase ID Token**.
- **Nunca** importa ni consulta Firestore directamente: todos los perfiles, salas y mensajes pasan por `backend-api` y `backend-realtime`.

## Ejecución local
```bash
npm install
cp .env.example .env
# Configura VITE_API_URL, VITE_REALTIME_URL y tus llaves de Firebase Authentication
npm run dev
```

## Build de producción (Vercel)
```bash
npm run build
```
