# CREW — `frontend` (React + TypeScript + Vite + Tailwind CSS)

Interfaz web colaborativa y accesible (**WCAG 2.2 Nivel AA**, foco en usuarios con ceguera total) desplegable en **Vercel** y contenerizada con **Docker + Nginx**.

---

## 1. Regla de Arquitectura (Sprint 0 en adelante)

- Usa **exclusivamente** `firebase/auth` para inicio de sesión (correo/contraseña y Google) y obtención del **Firebase ID Token**.
- **Nunca** importa ni consulta `firebase/firestore` directamente: todos los datos (ping Sprint 0, perfil, salas, lista blanca, historial de chat y señales en tiempo real) pasan por `backend-api` y `backend-realtime`.

---

## 2. Requisitos Previos

- **Node.js 20+** y **npm 10+** (o **Docker** para ejecución en contenedor).
- Servicios `backend-api` (puerto `4000`) y `backend-realtime` (puerto `4001`) activos en local o desplegados en Render.

---

## 3. Variables de Entorno

Copia `.env.example` a `.env`:

```bash
cp .env.example .env
```

| Variable | Requerida | Ejemplo | Descripción |
|---|---|---|---|
| `VITE_API_URL` | Sí | `http://localhost:4000/api` | URL base de `backend-api` (sin barra final). En Vercel apunta a Render. |
| `VITE_REALTIME_URL` | Sí | `http://localhost:4001` | URL base de `backend-realtime` (Socket.IO / WebRTC). |
| `VITE_FIREBASE_API_KEY` | Sí | `AIzaSy...` | API Key de la app web de Firebase (solo Auth). |
| `VITE_FIREBASE_AUTH_DOMAIN` | Sí | `crew-c3899.firebaseapp.com` | Dominio de Firebase Authentication. |
| `VITE_FIREBASE_PROJECT_ID` | Sí | `crew-c3899` | ID del proyecto Firebase. |
| `VITE_FIREBASE_APP_ID` | Sí | `1:1844...:web:...` | App ID de Firebase Web. |

---

## 4. Cómo Ejecutar el Servicio

### Modo desarrollo local (Vite HMR)
```bash
cd frontend
npm install
npm run dev
```
Disponible en **`http://localhost:5173`**.

### Modo contenedor Docker (Nginx — producción local)
```bash
cd frontend
docker build \
  --build-arg VITE_API_URL=http://localhost:4000/api \
  --build-arg VITE_REALTIME_URL=http://localhost:4001 \
  -t crew-frontend .

docker run -p 3000:80 crew-frontend
```
Disponible en **`http://localhost:3000`** (Nginx incluye fallback SPA `try_files $uri /index.html` para rutas como `/dashboard` y `/404`).

---

## 5. Rutas del Frontend (incluyendo Página 404 — Sprint 0)

| Ruta | Protección | Componente | Propósito |
|---|---|---|---|
| `/` y `/login` | Pública | `AuthPage.tsx` | Pantalla principal: Login, Registro (*Crea tu identidad*) con avatar, recuperación de contraseña y Google Sign-In. |
| `/complete-profile` | Firebase Auth | `CompleteProfilePage.tsx` | Paso obligatorio (`US-02`) para asignar `@usuario` único tras primer ingreso con Google. |
| `/restore-account` | Firebase Auth | `RestoreAccountPage.tsx` | Restauración de cuenta desactivada lógicamente dentro de los 30 días (`US-05`). |
| `/dashboard` | Protegida | `DashboardPage.tsx` | Espacio de trabajo: burbujas de canales de voz, sidebar con `#subcanales`, videollamada WebRTC, chat/DM, lista blanca, horario y papelera. |
| `/salas/:roomId` | Protegida | `DashboardPage.tsx` | Enlace directo a una sala (`US-08`): si hay sesión ingresa automáticamente; si no, autentica y regresa a la sala (`US-03`). |
| `/profile` | Protegida | `ProfilePage.tsx` | Edición de perfil (`US-04`) y desactivación lógica con confirmación modal (`US-05`). |
| `/home` | Redirección | `Navigate → /dashboard` | Alias hacia el espacio de trabajo. |
| `*` (cualquier otra) | Pública | `NotFoundPage.tsx` | **Página 404 accesible** (entregable obligatorio Sprint 0) con enlace de regreso al inicio. |

---

## 6. Verificación Sprint 0 (E2E Frontend → API → Firestore → Frontend)

Al iniciar sesión en `/dashboard`, el cliente consulta `GET ${VITE_API_URL}/ping` (`services/api.ts → pingApiFirestore()`), que lee/escribe en Cloud Firestore desde `backend-api` y muestra el indicador **«Firestore · CREW API ↔ Firestore operativo»** en `WorkspaceTopBar.tsx`.

---

## 7. Pruebas, Accesibilidad y Build

```bash
# Pruebas automatizadas WCAG 2.2 Nivel AA (axe-core + operación solo con teclado)
npm run test:a11y

# Compilación TypeScript estricta + bundle de producción
npm run build

# Previsualizar build de producción localmente
npm run preview
```

---

## 8. Despliegue en Vercel

1. En Vercel, importa el repositorio de GitHub y establece **Root Directory: `frontend`**.
2. Framework Preset: **Vite** (`npm run build`, output `dist`). `frontend/vercel.json` configura el rewrite SPA para que todas las rutas (incluida la página 404) funcionen sin errores de refresco.
3. Configura las 6 variables `VITE_*` en *Project Settings → Environment Variables* apuntando a las URLs HTTPS de Render.
