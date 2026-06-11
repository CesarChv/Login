// Cliente HTTP mínimo para la API del backend (FastAPI).
// Los errores se normalizan a { status, message } para mostrarlos en la UI.

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details; // lista de incumplimientos (422) si aplica
  }
}

async function request(path, body) {
  let res;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "No se pudo conectar con el servidor. ¿Está el backend en marcha?");
  }

  let data = {};
  try { data = await res.json(); } catch { /* respuesta sin cuerpo */ }

  if (!res.ok) {
    const detail = data.detail;
    if (Array.isArray(detail)) {
      // 422 de validación: puede ser nuestra lista de strings o la de Pydantic
      const msgs = detail.map((d) => (typeof d === "string" ? d : d.msg)).filter(Boolean);
      throw new ApiError(res.status, msgs[0] || "Datos no válidos.", msgs);
    }
    throw new ApiError(res.status, detail || "Ocurrió un error inesperado.");
  }
  return data;
}

export const api = {
  register: (body) => request("/api/auth/register", body),
  login: (body) => request("/api/auth/login", body),
  forgot: (body) => request("/api/auth/forgot", body),
  verify: (body) => request("/api/auth/verify", body),
  resend: (body) => request("/api/auth/resend", body),
  reset: (body) => request("/api/auth/reset", body),
};
