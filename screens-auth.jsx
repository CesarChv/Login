// screens-auth.jsx — Sign in & Sign up
const { useState: useStateA } = React;

function SocialRow({ providers }) {
  const labels = { google: "Google", git: "GitHub", apple: "Apple" };
  return (
    <div className="social">
      {providers.map((p) => (
        <button key={p} type="button" className="btn-social">
          {window.Icon[p]({})}
          Continuar con {labels[p]}
        </button>
      ))}
    </div>
  );
}

/* ===================== SIGN IN ===================== */
function SignIn({ nav, data, setData, providers }) {
  const [pw, setPw] = useStateA("");
  const [remember, setRemember] = useStateA(true);
  const [touched, setTouched] = useStateA({});
  const [loading, setLoading] = useStateA(false);
  const email = data.email;

  const errs = {
    email: !email ? "Introduce tu correo" : !window.isEmail(email) ? "Correo no válido" : "",
    pw: !pw ? "Introduce tu contraseña" : "",
  };
  const submit = async () => {
    setTouched({ email: true, pw: true });
    if (errs.email || errs.pw) return;
    setLoading(true);
    await window.wait(1100);
    setLoading(false);
    nav("verify", { flow: "login" });
  };

  return (
    <div className="screen">
      <div className="card-head">
        <window.Brand />
        <h1 className="card-title">Inicia sesión</h1>
        <p className="card-sub">Bienvenido de nuevo. Accede a tu cuenta para continuar.</p>
      </div>

      <div className="form">
        <window.Field label="Correo electrónico" icon="mail" type="email" name="email"
          autoComplete="username" placeholder="tu@empresa.com" value={email}
          onChange={(v) => setData({ email: v })} onBlur={() => setTouched((t) => ({ ...t, email: true }))}
          error={errs.email} touched={touched.email} onEnter={submit} />

        <window.Field label="Contraseña" icon="lock" type="password" name="password"
          autoComplete="current-password" placeholder="••••••••" value={pw}
          labelExtra={<button className="link" onClick={() => nav("forgot")}>¿Olvidaste tu contraseña?</button>}
          onChange={setPw} onBlur={() => setTouched((t) => ({ ...t, pw: true }))}
          error={errs.pw} touched={touched.pw} onEnter={submit} />

        <div className="row-between" style={{ marginTop: "-2px" }}>
          <Checkbox checked={remember} onChange={setRemember}>Mantener sesión iniciada</Checkbox>
        </div>

        <Button variant="primary" loading={loading} onClick={submit}>Iniciar sesión</Button>

        <div className="divider">o continúa con</div>
        <SocialRow providers={providers} />
      </div>

      <p className="foot">¿No tienes una cuenta? <button className="link" onClick={() => nav("signup")}>Crear cuenta</button></p>
    </div>
  );
}

/* ===================== SIGN UP ===================== */
function SignUp({ nav, data, setData, providers }) {
  const [name, setName] = useStateA(data.name || "");
  const [pw, setPw] = useStateA("");
  const [agree, setAgree] = useStateA(false);
  const [touched, setTouched] = useStateA({});
  const [loading, setLoading] = useStateA(false);
  const email = data.email;
  const { score } = window.passwordScore(pw);

  const errs = {
    name: !name.trim() ? "Introduce tu nombre" : "",
    email: !email ? "Introduce tu correo" : !window.isEmail(email) ? "Correo no válido" : "",
    pw: !pw ? "Crea una contraseña" : score < 2 ? "La contraseña es demasiado débil" : "",
    agree: !agree ? "Debes aceptar los términos" : "",
  };
  const submit = async () => {
    setTouched({ name: true, email: true, pw: true, agree: true });
    if (errs.name || errs.email || errs.pw || errs.agree) return;
    setLoading(true);
    await window.wait(1200);
    setData({ name });
    setLoading(false);
    nav("verify", { flow: "signup" });
  };

  return (
    <div className="screen">
      <div className="card-head">
        <window.Brand />
        <h1 className="card-title">Crea tu cuenta</h1>
        <p className="card-sub">Empieza gratis. No se requiere tarjeta de crédito.</p>
      </div>

      <div className="form">
        <window.Field label="Nombre completo" icon="user" name="name" autoComplete="name"
          placeholder="Ada Lovelace" value={name} onChange={setName}
          onBlur={() => setTouched((t) => ({ ...t, name: true }))}
          error={errs.name} touched={touched.name} onEnter={submit} />

        <window.Field label="Correo electrónico" icon="mail" type="email" name="email"
          autoComplete="username" placeholder="tu@empresa.com" value={email}
          onChange={(v) => setData({ email: v })} onBlur={() => setTouched((t) => ({ ...t, email: true }))}
          error={errs.email} touched={touched.email} onEnter={submit} />

        <div className="field">
          <window.Field label="Contraseña" icon="lock" type="password" name="new-password"
            autoComplete="new-password" placeholder="Crea una contraseña segura" value={pw}
            onChange={setPw} onBlur={() => setTouched((t) => ({ ...t, pw: true }))}
            error={touched.pw ? errs.pw : ""} touched={touched.pw} onEnter={submit} />
          {pw && <window.Strength pw={pw} />}
        </div>

        <div className="field" style={{ gap: "4px" }}>
          <Checkbox checked={agree} onChange={(v) => { setAgree(v); setTouched((t) => ({ ...t, agree: true })); }}>
            Acepto los <a className="link" href="#" onClick={(e) => e.preventDefault()}>Términos</a> y la <a className="link" href="#" onClick={(e) => e.preventDefault()}>Política de privacidad</a>
          </Checkbox>
          {touched.agree && errs.agree && (
            <div className="field-msg error">{window.Icon.alert({})}<span>{errs.agree}</span></div>
          )}
        </div>

        <Button variant="primary" loading={loading} onClick={submit}>Crear cuenta</Button>

        <div className="divider">o regístrate con</div>
        <SocialRow providers={providers} />
      </div>

      <p className="foot">¿Ya tienes una cuenta? <button className="link" onClick={() => nav("signin")}>Inicia sesión</button></p>
    </div>
  );
}

Object.assign(window, { SignIn, SignUp, SocialRow });
