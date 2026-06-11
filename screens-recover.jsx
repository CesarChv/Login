// screens-recover.jsx — Forgot, Verify (2FA), Reset, Success
const { useState: useStateR, useEffect: useEffectR } = React;

/* ===================== FORGOT PASSWORD ===================== */
function Forgot({ nav, data, setData }) {
  const [touched, setTouched] = useStateR(false);
  const [loading, setLoading] = useStateR(false);
  const email = data.email;
  const err = !email ? "Introduce tu correo" : !window.isEmail(email) ? "Correo no válido" : "";

  const submit = async () => {
    setTouched(true);
    if (err) return;
    setLoading(true);
    await window.wait(1100);
    setLoading(false);
    nav("verify", { flow: "recover" });
  };

  return (
    <div className="screen">
      <button className="back-link" onClick={() => nav("signin")}>{window.Icon.arrowLeft({})} Volver</button>
      <div className="card-head" style={{ alignItems: "flex-start", textAlign: "left" }}>
        <div className="brand" style={{ alignItems: "flex-start", marginBottom: "16px" }}>
          <span className="step-badge">{window.Icon.key({})}</span>
        </div>
        <h1 className="card-title">¿Olvidaste tu contraseña?</h1>
        <p className="card-sub" style={{ maxWidth: "34ch" }}>Introduce el correo de tu cuenta y te enviaremos un código para restablecerla.</p>
      </div>

      <div className="form">
        <window.Field label="Correo electrónico" icon="mail" type="email" autoFocus
          autoComplete="username" placeholder="tu@empresa.com" value={email}
          onChange={(v) => setData({ email: v })} onBlur={() => setTouched(true)}
          error={err} touched={touched} onEnter={submit} />

        <Button variant="primary" loading={loading} onClick={submit} icon="arrowRight">Enviar código</Button>
      </div>

      <p className="foot">¿Recordaste tu contraseña? <button className="link" onClick={() => nav("signin")}>Inicia sesión</button></p>
    </div>
  );
}

/* ===================== VERIFY CODE (2FA) ===================== */
function Verify({ nav, data, flow }) {
  const [code, setCode] = useStateR("");
  const [touched, setTouched] = useStateR(false);
  const [loading, setLoading] = useStateR(false);
  const [error, setError] = useStateR("");
  const [shake, setShake] = useStateR(false);
  const [secs, setSecs] = useStateR(30);

  useEffectR(() => {
    if (secs <= 0) return;
    const id = setTimeout(() => setSecs((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [secs]);

  const proceed = () => {
    if (flow === "recover") nav("reset");
    else nav("success", { variant: flow });
  };

  const submit = async (val) => {
    const c = (val || code);
    setTouched(true);
    if (c.length !== 6) { setError("Introduce los 6 dígitos"); return; }
    setLoading(true);
    setError("");
    await window.wait(1000);
    setLoading(false);
    if (c === "000000") {
      setError("Código incorrecto. Inténtalo de nuevo.");
      setShake(true);
      setCode("");
      setTimeout(() => setShake(false), 400);
      return;
    }
    proceed();
  };

  const titleByFlow = {
    login:   "Verificación en dos pasos",
    signup:  "Verifica tu correo",
    recover: "Introduce el código",
  };
  const subByFlow = {
    login:   <>Por seguridad, introduce el código de tu app de autenticación.</>,
    signup:  <>Enviamos un código de 6 dígitos a <b>{data.email || "tu correo"}</b>.</>,
    recover: <>Enviamos un código de 6 dígitos a <b>{data.email || "tu correo"}</b>.</>,
  };

  return (
    <div className="screen">
      <button className="back-link" onClick={() => nav(flow === "login" ? "signin" : flow === "signup" ? "signup" : "forgot")}>
        {window.Icon.arrowLeft({})} Volver
      </button>
      <div className="card-head">
        <span className="step-badge">{(flow === "login" ? window.Icon.shield : window.Icon.mail)({})}</span>
        <h1 className="card-title" style={{ marginTop: "16px" }}>{titleByFlow[flow]}</h1>
        <p className="card-sub">{subByFlow[flow]}</p>
      </div>

      <div className="form">
        <div className={shake ? "shake" : ""}>
          <window.OtpInput length={6} value={code} invalid={touched && !!error}
            onChange={(v) => { setCode(v); setError(""); }} onComplete={(v) => submit(v)} />
        </div>
        {error && <div className="field-msg error" style={{ justifyContent: "center" }}>{window.Icon.alert({})}<span>{error}</span></div>}

        <Button variant="primary" loading={loading} onClick={() => submit()}>
          {flow === "recover" ? "Continuar" : "Verificar"}
        </Button>

        <div className="resend">
          {secs > 0
            ? <>Reenviar código en <span className="timer">0:{String(secs).padStart(2, "0")}</span></>
            : <button className="link" onClick={() => { setSecs(30); }}>Reenviar código</button>}
        </div>
        <p style={{ textAlign: "center", fontSize: "11px", color: "var(--text-faint)", fontFamily: "var(--font-mono)", margin: 0 }}>
          Demo: usa cualquier código. <b style={{color:"var(--text-muted)"}}>000000</b> = error
        </p>
      </div>
    </div>
  );
}

/* ===================== RESET PASSWORD ===================== */
function Reset({ nav }) {
  const [pw, setPw] = useStateR("");
  const [confirm, setConfirm] = useStateR("");
  const [touched, setTouched] = useStateR({});
  const [loading, setLoading] = useStateR(false);
  const { score } = window.passwordScore(pw);

  const errs = {
    pw: !pw ? "Crea una contraseña" : score < 2 ? "Demasiado débil" : "",
    confirm: !confirm ? "Repite la contraseña" : confirm !== pw ? "Las contraseñas no coinciden" : "",
  };
  const submit = async () => {
    setTouched({ pw: true, confirm: true });
    if (errs.pw || errs.confirm) return;
    setLoading(true);
    await window.wait(1100);
    setLoading(false);
    nav("success", { variant: "reset" });
  };

  return (
    <div className="screen">
      <div className="card-head">
        <span className="step-badge">{window.Icon.lock({})}</span>
        <h1 className="card-title" style={{ marginTop: "16px" }}>Nueva contraseña</h1>
        <p className="card-sub">Elige una contraseña segura que no uses en otro sitio.</p>
      </div>

      <div className="form">
        <div className="field">
          <window.Field label="Nueva contraseña" icon="lock" type="password" autoFocus
            autoComplete="new-password" placeholder="Crea una contraseña" value={pw}
            onChange={setPw} onBlur={() => setTouched((t) => ({ ...t, pw: true }))}
            error={touched.pw ? errs.pw : ""} touched={touched.pw} onEnter={submit} />
          {pw && <window.Strength pw={pw} />}
        </div>

        <window.Field label="Confirmar contraseña" icon="lock" type="password"
          autoComplete="new-password" placeholder="Repite la contraseña" value={confirm}
          onChange={setConfirm} onBlur={() => setTouched((t) => ({ ...t, confirm: true }))}
          error={errs.confirm} touched={touched.confirm} onEnter={submit} />

        <Button variant="primary" loading={loading} onClick={submit}>Restablecer contraseña</Button>
      </div>
    </div>
  );
}

/* ===================== SUCCESS ===================== */
function Success({ nav, data, variant }) {
  const conf = {
    signup:  { title: "¡Cuenta creada!", msg: <>Tu cuenta está lista{data.name ? <>, <b>{data.name.split(" ")[0]}</b></> : ""}. Ya puedes empezar a trabajar.</>, cta: "Ir al panel" },
    login:   { title: "Sesión iniciada", msg: <>Verificación completada. Te estamos redirigiendo a tu panel.</>, cta: "Continuar" },
    reset:   { title: "Contraseña restablecida", msg: <>Tu contraseña se actualizó correctamente. Inicia sesión con tus nuevas credenciales.</>, cta: "Ir a iniciar sesión" },
  }[variant] || { title: "Listo", msg: "Operación completada.", cta: "Continuar" };

  return (
    <div className="screen">
      <div className="success-wrap">
        <div className="success-mark" style={{ position: "relative" }}>{window.Icon.check({})}</div>
        <h1 className="card-title">{conf.title}</h1>
        <p className="card-sub" style={{ marginBottom: "26px" }}>{conf.msg}</p>
        <Button variant="primary" onClick={() => nav("signin", { reset: true })}>{conf.cta}</Button>
      </div>
    </div>
  );
}

Object.assign(window, { Forgot, Verify, Reset, Success });
