// Auth.jsx — Inicio de sesión y registro (conectados al backend)
import { useState } from "react";
import { api, ApiError } from "../api.js";
import {
  AlertBanner, Brand, Button, Checkbox, Field, Strength,
  isEmail, isStrongPassword, isUsername,
} from "../components.jsx";

/* ===================== INICIAR SESIÓN ===================== */
export function SignIn({ nav, data, setData }) {
  const [username, setUsername] = useState("");
  const [pw, setPw] = useState("");
  const [remember, setRemember] = useState(true);
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");
  const [locked, setLocked] = useState(false);

  const errs = {
    username: !username ? "Introduce tu usuario" : "",
    pw: !pw ? "Introduce tu contraseña" : "",
  };

  const submit = async () => {
    setTouched({ username: true, pw: true });
    setServerError("");
    if (errs.username || errs.pw) return;
    setLoading(true);
    try {
      const res = await api.login({ username, password: pw });
      const storage = remember ? localStorage : sessionStorage;
      storage.setItem("sesamo_token", res.access_token);
      setData({ user: res.user, email: res.user.email });
      nav("success", { variant: "login" });
    } catch (e) {
      if (e instanceof ApiError && e.status === 423) {
        setLocked(true);
        setServerError(e.message); // cuenta bloqueada: contacte a soporte
      } else if (e instanceof ApiError && e.status === 403) {
        // correo sin verificar: el backend ya reenvió un código
        setData({ email: username.includes("@") ? username : data.email });
        setServerError(e.message);
        nav("verify", { flow: "signup" });
      } else {
        setServerError(e.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="screen">
      <div className="card-head">
        <Brand />
        <h1 className="card-title">Inicia sesión</h1>
        <p className="card-sub">Bienvenido de nuevo. Accede a tu cuenta para continuar.</p>
      </div>

      <div className="form">
        {serverError && !locked && <AlertBanner>{serverError}</AlertBanner>}
        {locked && (
          <AlertBanner>
            <b>Cuenta bloqueada.</b> {serverError} Escríbenos a{" "}
            <a className="link" href="mailto:soporte@sesamo.app">soporte@sesamo.app</a>.
          </AlertBanner>
        )}

        <Field label="Usuario" icon="user" name="username"
          autoComplete="username" placeholder="TuUsuario" value={username}
          hint="Distingue mayúsculas y minúsculas"
          onChange={(v) => { setUsername(v); setServerError(""); }}
          onBlur={() => setTouched((t) => ({ ...t, username: true }))}
          error={errs.username} touched={touched.username} onEnter={submit} />

        <Field label="Contraseña" icon="lock" type="password" name="password"
          autoComplete="current-password" placeholder="••••••••" value={pw}
          labelExtra={<button className="link" onClick={() => nav("forgot")}>¿Olvidaste tu contraseña?</button>}
          onChange={(v) => { setPw(v); setServerError(""); }}
          onBlur={() => setTouched((t) => ({ ...t, pw: true }))}
          error={errs.pw} touched={touched.pw} onEnter={submit} />

        <div className="row-between" style={{ marginTop: "-2px" }}>
          <Checkbox checked={remember} onChange={setRemember}>Mantener sesión iniciada</Checkbox>
        </div>

        <Button variant="primary" loading={loading} disabled={locked} onClick={submit}>
          Iniciar sesión
        </Button>
      </div>

      <p className="foot">¿No tienes una cuenta? <button className="link" onClick={() => nav("signup")}>Crear cuenta</button></p>
    </div>
  );
}

/* ===================== CREAR CUENTA ===================== */
export function SignUp({ nav, data, setData }) {
  const [name, setName] = useState(data.name || "");
  const [username, setUsername] = useState("");
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [agree, setAgree] = useState(false);
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");
  const email = data.email || "";

  const errs = {
    name: !name.trim() ? "Introduce tu nombre" : "",
    username: !username ? "Elige un nombre de usuario"
      : !isUsername(username) ? "De 3 a 30 caracteres: letras, números, punto, guion o guion bajo" : "",
    email: !email ? "Introduce tu correo" : !isEmail(email) ? "Correo no válido" : "",
    pw: !pw ? "Crea una contraseña"
      : !isStrongPassword(pw) ? "Debe cumplir todos los requisitos de seguridad" : "",
    confirm: !confirm ? "Repite la contraseña" : confirm !== pw ? "Las contraseñas no coinciden" : "",
    agree: !agree ? "Debes aceptar los términos" : "",
  };

  const submit = async () => {
    setTouched({ name: true, username: true, email: true, pw: true, confirm: true, agree: true });
    setServerError("");
    if (Object.values(errs).some(Boolean)) return;
    setLoading(true);
    try {
      await api.register({ full_name: name.trim(), username, email, password: pw });
      setData({ name: name.trim(), email });
      nav("verify", { flow: "signup" });
    } catch (e) {
      setServerError(e.details ? e.details.join(" ") : e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="screen">
      <div className="card-head">
        <Brand />
        <h1 className="card-title">Crea tu cuenta</h1>
        <p className="card-sub">Empieza gratis. No se requiere tarjeta de crédito.</p>
      </div>

      <div className="form">
        {serverError && <AlertBanner>{serverError}</AlertBanner>}

        <Field label="Nombre completo" icon="user" name="name" autoComplete="name"
          placeholder="Ada Lovelace" value={name} onChange={setName}
          onBlur={() => setTouched((t) => ({ ...t, name: true }))}
          error={errs.name} touched={touched.name} onEnter={submit} />

        <Field label="Usuario" icon="at" name="username" autoComplete="username"
          placeholder="AdaLovelace" value={username}
          hint="Distingue mayúsculas y minúsculas: tendrás que escribirlo exactamente igual"
          onChange={setUsername}
          onBlur={() => setTouched((t) => ({ ...t, username: true }))}
          error={errs.username} touched={touched.username} onEnter={submit} />

        <Field label="Correo electrónico" icon="mail" type="email" name="email"
          autoComplete="email" placeholder="tu@empresa.com" value={email}
          onChange={(v) => setData({ email: v })}
          onBlur={() => setTouched((t) => ({ ...t, email: true }))}
          error={errs.email} touched={touched.email} onEnter={submit} />

        <div className="field">
          <Field label="Contraseña" icon="lock" type="password" name="new-password"
            autoComplete="new-password" placeholder="Crea una contraseña segura" value={pw}
            onChange={setPw} onBlur={() => setTouched((t) => ({ ...t, pw: true }))}
            error={touched.pw ? errs.pw : ""} touched={touched.pw} onEnter={submit} />
          {pw && <Strength pw={pw} />}
        </div>

        <Field label="Confirmar contraseña" icon="lock" type="password"
          autoComplete="new-password" placeholder="Repite la contraseña" value={confirm}
          onChange={setConfirm} onBlur={() => setTouched((t) => ({ ...t, confirm: true }))}
          error={errs.confirm} touched={touched.confirm} onEnter={submit} />

        <div className="field" style={{ gap: "4px" }}>
          <Checkbox checked={agree} onChange={(v) => { setAgree(v); setTouched((t) => ({ ...t, agree: true })); }}>
            Acepto los <a className="link" href="#" onClick={(e) => e.preventDefault()}>Términos</a> y la <a className="link" href="#" onClick={(e) => e.preventDefault()}>Política de privacidad</a>
          </Checkbox>
          {touched.agree && errs.agree && (
            <div className="field-msg error"><span>{errs.agree}</span></div>
          )}
        </div>

        <Button variant="primary" loading={loading} onClick={submit}>Crear cuenta</Button>
      </div>

      <p className="foot">¿Ya tienes una cuenta? <button className="link" onClick={() => nav("signin")}>Inicia sesión</button></p>
    </div>
  );
}
