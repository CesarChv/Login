"""Prueba de punta a punta contra la base de datos real de Supabase.

Ejecuta todo el flujo: registro -> verificación -> login -> case-sensitive ->
bloqueo por intentos -> recuperación -> desbloqueo. Limpia el usuario al final.

Uso (desde backend/):  .venv\\Scripts\\python.exe e2e_test.py
"""
from fastapi.testclient import TestClient

from app import emailer
from app.db import get_db
from app.main import app

# Capturamos los códigos en memoria en lugar de "enviarlos"
sent_codes: dict[str, str] = {}
emailer.send_code = lambda email, code, purpose, **kw: sent_codes.update({purpose: code})

client = TestClient(app)
USERNAME = "TestUserE2E"
EMAIL = "test.e2e@example.com"
PASSWORD = "Xk9#mPq2!wZ"
NEW_PASSWORD = "Nv7$tRq4!pY"

passed = 0
failed = 0


def check(name: str, ok: bool, extra: str = ""):
    global passed, failed
    mark = "OK " if ok else "FALLO"
    print(f"  [{mark}] {name}" + (f"  -> {extra}" if extra else ""))
    passed += ok
    failed += not ok


def cleanup():
    db = get_db()
    db.table("app_users").delete().eq("username", USERNAME).execute()


print("== Limpieza previa ==")
cleanup()

print("== 1. Registro ==")
r = client.post("/api/auth/register", json={
    "full_name": "Usuario De Prueba", "username": USERNAME,
    "email": EMAIL, "password": PASSWORD,
})
check("crear cuenta", r.status_code == 201, str(r.json()))

r = client.post("/api/auth/register", json={
    "full_name": "Otro", "username": USERNAME.lower(),
    "email": "otro@example.com", "password": PASSWORD,
})
check("rechaza username duplicado aunque cambie el case", r.status_code == 409)

r = client.post("/api/auth/register", json={
    "full_name": "Otro", "username": "OtroUsuario",
    "email": EMAIL, "password": "debil",
})
check("rechaza contraseña débil", r.status_code == 422)

print("== 2. Verificación de correo ==")
r = client.post("/api/auth/login", json={"username": USERNAME, "password": PASSWORD})
check("login sin verificar correo -> 403", r.status_code == 403)

r = client.post("/api/auth/verify", json={"email": EMAIL, "purpose": "signup", "code": "999999"})
check("rechaza código incorrecto", r.status_code == 400)

r = client.post("/api/auth/verify", json={"email": EMAIL, "purpose": "signup", "code": sent_codes["signup"]})
check("verifica correo con el código real", r.status_code == 200)

print("== 3. Login ==")
r = client.post("/api/auth/login", json={"username": USERNAME, "password": PASSWORD})
check("login correcto devuelve JWT", r.status_code == 200 and "access_token" in r.json())
token = r.json().get("access_token", "")

r = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
check("/me con el token", r.status_code == 200 and r.json()["username"] == USERNAME)

print("== 4. Case-sensitive y bloqueo ==")
r = client.post("/api/auth/login", json={"username": USERNAME.lower(), "password": PASSWORD})
check("username con case incorrecto -> rechazado y descuenta intento",
      r.status_code == 401 and "intento" in r.json()["detail"])

for i in range(3):
    r = client.post("/api/auth/login", json={"username": USERNAME, "password": "MalaClave1!"})
check("contraseña mala 3 veces más -> sigue 401", r.status_code == 401)

r = client.post("/api/auth/login", json={"username": USERNAME, "password": "MalaClave1!"})
check("5.º intento fallido -> cuenta bloqueada (423, contacta a soporte)",
      r.status_code == 423 and "soporte" in r.json()["detail"].lower(), r.json()["detail"])

r = client.post("/api/auth/login", json={"username": USERNAME, "password": PASSWORD})
check("incluso con contraseña correcta sigue bloqueada", r.status_code == 423)

print("== 5. Recuperación de cuenta ==")
r = client.post("/api/auth/forgot", json={"email": EMAIL})
check("solicitar recuperación", r.status_code == 200)

r = client.post("/api/auth/forgot", json={"email": "noexiste@example.com"})
check("correo inexistente -> misma respuesta (anti-enumeración)", r.status_code == 200)

r = client.post("/api/auth/verify", json={"email": EMAIL, "purpose": "recover", "code": sent_codes["recover"]})
check("código de recuperación válido -> reset_token", r.status_code == 200 and "reset_token" in r.json())
reset_token = r.json().get("reset_token", "")

r = client.post("/api/auth/reset", json={"reset_token": reset_token, "new_password": PASSWORD})
check("rechaza reutilizar la contraseña anterior", r.status_code == 422)

# El token de reset es de un solo uso a nivel de código; pedimos otro
client.post("/api/auth/forgot", json={"email": EMAIL})
r = client.post("/api/auth/verify", json={"email": EMAIL, "purpose": "recover", "code": sent_codes["recover"]})
reset_token = r.json().get("reset_token", "")
r = client.post("/api/auth/reset", json={"reset_token": reset_token, "new_password": NEW_PASSWORD})
check("restablecer con contraseña nueva", r.status_code == 200)

r = client.post("/api/auth/login", json={"username": USERNAME, "password": NEW_PASSWORD})
check("login con la nueva contraseña (cuenta desbloqueada)", r.status_code == 200)

print("== Limpieza final ==")
cleanup()
print(f"\nResultado: {passed} pruebas OK, {failed} fallos")
raise SystemExit(1 if failed else 0)
