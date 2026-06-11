// Recover.jsx — Olvidé mi contraseña, verificación por código, reset y éxito
import { useEffect, useState } from "react";
import { api } from "../api.js";
import {
  AlertBanner, Button, Field, OtpInput, Strength,
  isEmail, isStrongPassword,
} from "../components.jsx";
import Icon from "../icons.jsx";

/* ===================== OLVIDÉ MI CONTRASEÑA ===================== */
export function Forgot({ nav, data, setData }) {
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");
  const email = data.email || "";
  const err = !email ? "Introduce tu correo" : !isEmail(email) ? "Correo no válido" : "";

  const submit = async () => {
    setTouched(true);
    setServerError("");
    if (err) return;
    setLoading(true);
    try {
      await api.forgot({ email });
      nav("verify", { flow: "recover" });
    } catch (e) {
      setServerError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="screen">
      <button className="back-link" onClick={() => nav("signin")}>{Icon.arrowLeft({})} Volver</button>
      <div className="card-head" style={{ alignItems: "flex-start", textAlign: "left" }}>
        <div className="brand" style={{ alignItems: "flex-start", marginBottom: "16px" }}>
          <span className="step-badge">{Icon.key({})}</span>
        </div>
        <h1 className="card-title">¿Olvidaste tu contraseña?</h1>
        <p className="card-sub" style={{ maxWidth: "34ch" }}>Introduce el correo de tu cuenta y te enviaremos un código para restablecerla.</p>
      </div>

      <div className="form">
        {serverError && <AlertBanner>{serverError}</AlertBanner>}

        <Field label="Correo electrónico" icon="mail" type="email" autoFocus
          autoComplete="email" placeholder="tu@empresa.com" value={email}
          onChange={(v) => setData({ email: v })} onBlur={() => setTouched(true)}
          error={err} touched={touched} onEnter={submit} />

        <Button variant="primary" loading={loading} onClick={submit} icon="arrowRight">Enviar código</Button>
      </div>

      <p className="foot">¿Recordaste tu contraseña? <button className="link" onClick={() => nav("signin")}>Inicia sesión</button></p>
    </div>
  );
}

/* ===================== VERIFICAR CÓDIGO ===================== */
export function Verify({ nav, data, setData, flow }) {
  const [code, setCode] = useState("");
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [shake, setShake] = useState(false);
  const [secs, setSecs] = useState(30);
  const purpose = flow === "recover" ? "recover" : "signup";

  useEffect(() => {
    if (secs <= 0) return;
    const id = setTimeout(() => setSecs((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [secs]);

  const submit = async (val) => {
    const c = val || code;
    setTouched(true);
    if (c.length !== 6) { setError("Introduce los 6 dígitos"); return; }
    setLoading(true);
    setError("");
    try {
      const res = await api.verify({ email: data.email, purpose, code: c });
      if (purpose === "recover") {
        setData({ resetToken: res.reset_token });
        nav("reset");
      } else {
        nav("success", { variant: "signup" });
      }
    } catch (e) {
      setError(e.message);
      setShake(true);
      setCode("");
      setTimeout(() => setShake(false), 400);
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setSecs(30);
    setError("");
    try {
      await api.resend({ email: data.email, purpose });
    } catch (e) {
      setError(e.message);
    }
  };

  const title = purpose === "recover" ? "Introduce el código" : "Verifica tu correo";

  return (
    <div className="screen">
      <button className="back-link" onClick={() => nav(purpose === "signup" ? "signup" : "forgot")}>
        {Icon.arrowLeft({})} Volver
      </button>
      <div className="card-head">
        <span className="step-badge">{Icon.mail({})}</span>
        <h1 className="card-title" style={{ marginTop: "16px" }}>{title}</h1>
        <p className="card-sub">Enviamos un código de 6 dígitos a <b>{data.email || "tu correo"}</b>.</p>
      </div>

      <div className="form">
        <div className={shake ? "shake" : ""}>
          <OtpInput length={6} value={code} invalid={touched && !!error}
            onChange={(v) => { setCode(v); setError(""); }} onComplete={(v) => submit(v)} />
        </div>
        {error && <div className="field-msg error" style={{ justifyContent: "center" }}>{Icon.alert({})}<span>{error}</span></div>}

        <Button variant="primary" loading={loading} onClick={() => submit()}>
          {purpose === "recover" ? "Continuar" : "Verificar"}
        </Button>

        <div className="resend">
          {secs > 0
            ? <>Reenviar código en <span className="timer">0:{String(secs).padStart(2, "0")}</span></>
            : <button className="link" onClick={resend}>Reenviar código</button>}
        </div>
      </div>
    </div>
  );
}

/* ===================== NUEVA CONTRASEÑA ===================== */
export function Reset({ nav, data }) {
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");

  const errs = {
    pw: !pw ? "Crea una contraseña"
      : !isStrongPassword(pw) ? "Debe cumplir todos los requisitos de seguridad" : "",
    confirm: !confirm ? "Repite la contraseña" : confirm !== pw ? "Las contraseñas no coinciden" : "",
  };

  const submit = async () => {
    setTouched({ pw: true, confirm: true });
    setServerError("");
    if (errs.pw || errs.confirm) return;
    setLoading(true);
    try {
      await api.reset({ reset_token: data.resetToken, new_password: pw });
      nav("success", { variant: "reset" });
    } catch (e) {
      setServerError(e.details ? e.details.join(" ") : e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="screen">
      <div className="card-head">
        <span className="step-badge">{Icon.lock({})}</span>
        <h1 className="card-title" style={{ marginTop: "16px" }}>Nueva contraseña</h1>
        <p className="card-sub">Elige una contraseña segura que no uses en otro sitio.</p>
      </div>

      <div className="form">
        {serverError && <AlertBanner>{serverError}</AlertBanner>}

        <div className="field">
          <Field label="Nueva contraseña" icon="lock" type="password" autoFocus
            autoComplete="new-password" placeholder="Crea una contraseña" value={pw}
            onChange={setPw} onBlur={() => setTouched((t) => ({ ...t, pw: true }))}
            error={touched.pw ? errs.pw : ""} touched={touched.pw} onEnter={submit} />
          {pw && <Strength pw={pw} />}
        </div>

        <Field label="Confirmar contraseña" icon="lock" type="password"
          autoComplete="new-password" placeholder="Repite la contraseña" value={confirm}
          onChange={setConfirm} onBlur={() => setTouched((t) => ({ ...t, confirm: true }))}
          error={errs.confirm} touched={touched.confirm} onEnter={submit} />

        <Button variant="primary" loading={loading} onClick={submit}>Restablecer contraseña</Button>
      </div>
    </div>
  );
}

/* ===================== ÉXITO ===================== */
export function Success({ nav, data, variant }) {
  const conf = {
    signup: { title: "¡Correo verificado!", msg: <>Tu cuenta está lista{data.name ? <>, <b>{data.name.split(" ")[0]}</b></> : ""}. Ya puedes iniciar sesión.</>, cta: "Ir a iniciar sesión" },
    login: { title: "Sesión iniciada", msg: <>Bienvenido{data.user ? <>, <b>{data.user.full_name.split(" ")[0]}</b></> : ""}. Has accedido correctamente.</>, cta: "Continuar" },
    reset: { title: "Contraseña restablecida", msg: <>Tu contraseña se actualizó correctamente. Inicia sesión con tus nuevas credenciales.</>, cta: "Ir a iniciar sesión" },
  }[variant] || { title: "Listo", msg: "Operación completada.", cta: "Continuar" };

  return (
    <div className="screen">
      <div className="success-wrap">
        <div className="success-mark" style={{ position: "relative" }}>{Icon.check({})}</div>
        <h1 className="card-title">{conf.title}</h1>
        <p className="card-sub" style={{ marginBottom: "26px" }}>{conf.msg}</p>
        <Button variant="primary" onClick={() => nav("signin", { reset: true })}>{conf.cta}</Button>
      </div>
    </div>
  );
}
