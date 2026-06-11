# Lng "Sésamo" — Sistema de Login Profesional

Aplicación full-stack de autenticación construida con (React + Vite) (frontend), (Python + FastAPI) (backend) y (Supabase/PostgreSQL) (base de datos).

--Características--

-Registro de cuentas: con verificación de correo por código de 6 dígitos
-Inicio de sesión con JWT: y contraseñas cifradas con bcrypt
-Recuperación de cuenta: código por correo → token de un solo uso → nueva contraseña
-Usuario sensible a mayúsculas/minúsculas: `Psw` - `psw`; si el case no coincide, cuenta como intento fallido
-Bloqueo automático: tras 5 intentos fallidos con mensaje "Contacta a soporte"
-Validaciones de nivel profesional:
  - Política de contraseñas fuerte: 8+ caracteres, mayúscula, minúscula, número, símbolo, sin espacios, no puede contener tu usuario ni tu correo, rechaza contraseñas comunes y la nueva no puede ser igual a la anterior
  - Mensajes genéricos anti-enumeración de usuarios
  - Rate limiting por IP (60 peticiones/min)
  - Códigos con hash HMAC, caducidad de 10 min y máximo 5 intentos por código
  - Auditoría de todos los intentos de inicio de sesión en base de datos
  - RLS (Row Level Security) activado en todas las tablas
  - Aviso de Bloq Mayús activado en la interfaz

## Stack

| Capa          | Tecnología                    |
|---------------|-------------------------------|
| Frontend      | React 18 + Vite               |
| Backend       | Python 3 + FastAPI            |
| Base de datos | Supabase (PostgreSQL)         |
| Seguridad     | bcrypt · JWT · HMAC · slowapi |

##Estructura
  ```
    Login/
    ├─ frontend/          # React + Vite (UI en español)
    ├─ backend/           # FastAPI: registro, login, bloqueo, recuperación
    ├─ supabase/
    │  ├─ schema.sql      # Esquema: usuarios, intentos, códigos de verificación
    │  └─ unlock.sql      # Para soporte: desbloquear una cuenta manualmente
    └─ (raíz)             # Prototipo estático original (referencia de diseño)
  ```

##Instalación
  
  ### Requisitos previos
    - [Python 3.11+](https://www.python.org/downloads/)
    - [Node.js 18+](https://nodejs.org/)
    - Una cuenta gratuita en [Supabase](https://supabase.com)

  ### 1. Configurar Supabase
    1. Crea un proyecto nuevo en [supabase.com](https://supabase.com).
    2. Abre SQL Editor → New query, pega el contenido de `supabase/schema.sql` y pulsa Run.
    3. En Project Settings → API copia la `Project URL` y la **service_role key** (la secreta, no la anon).
    
  ### 2. Backend (FastAPI)
    ```powershell
      cd backend
      python -m venv .venv
      .venv\Scripts\Activate.ps1        # En Linux/Mac: source .venv/bin/activate
      pip install -r requirements.txt
      copy .env.example .env            # En Linux/Mac: cp .env.example .env
    ```
Edita `backend/.env` y completa:

  | Variable               | Valor                                                  |
  |------------------------|--------------------------------------------------------|
  | `SUPABASE_URL`         | La Project URL de tu proyecto                          |
  | `SUPABASE_SERVICE_KEY` | La service_role key                                    |
  | `JWT_SECRET`           | Una cadena aleatoria larga (mínimo 32 caracteres)      |

Arranca el servidor:
  ```powershell
    uvicorn app.main:app --reload --port 8000
  ```
>  `DEV_MODE=true` (valor por defecto) los códigos de verificación **se imprimen en la consola del backend**, así que no necesitas configurar SMTP para probar.

### 3. Frontend (React + Vite)
  ```powershell
    cd frontend
    npm install
    npm run dev
  ```

##Probar el flujo completo
  
  1. **Crear cuenta** → mira la consola del backend para ver el código → verifica el correo.
  2. **Iniciar sesión** con el usuario exacto. Prueba escribirlo con otra capitalización: lo rechaza y descuenta intentos.
  3. Falla la contraseña 5 veces → la cuenta se bloquea con el mensaje de soporte.
  4. **¿Olvidaste tu contraseña?** → código por correo → nueva contraseña (también desbloquea la cuenta).
  
  ## 📡 API
  
  | Método | Ruta                 | Descripción                                  |
  |--------|----------------------|----------------------------------------------|
  | POST   | `/api/auth/register` | Crear cuenta (envía código de verificación)  |
  | POST   | `/api/auth/login`    | Iniciar sesión (devuelve JWT)                |
  | POST   | `/api/auth/verify`   | Validar código (signup o recover)            |
  | POST   | `/api/auth/resend`   | Reenviar código                              |
  | POST   | `/api/auth/forgot`   | Solicitar recuperación de cuenta             |
  | POST   | `/api/auth/reset`    | Restablecer contraseña con token             |
  | GET    | `/api/auth/me`       | Usuario actual (Bearer token)                |
  | GET    | `/api/health`        | Estado del servicio                          |

##Seguridad de las credenciales
