// app.jsx — shell: theme, tweaks, routing, brand
const { useState: useStateApp, useEffect: useEffectApp } = React;

/* ---------- color helpers ---------- */
function luminance(hex) {
  const m = hex.replace("#", "");
  const r = parseInt(m.slice(0,2),16)/255, g = parseInt(m.slice(2,4),16)/255, b = parseInt(m.slice(4,6),16)/255;
  const f = (c) => (c <= 0.03928 ? c/12.92 : Math.pow((c+0.055)/1.055, 2.4));
  return 0.2126*f(r) + 0.7152*f(g) + 0.0722*f(b);
}

/* ---------- Brand (logo + name) ---------- */
function Brand() {
  const name = window.__brandName;
  return (
    <div className="brand">
      <image-slot class="logo" id="brand-logo" shape="rounded" radius="13"
        placeholder="Logo"></image-slot>
      {name ? <span className="brand-name"><b>{name}</b></span> : null}
    </div>
  );
}
window.Brand = Brand;

const PROVIDER_SETS = {
  "Google + GitHub": ["google", "git"],
  "Google + Apple":  ["google", "apple"],
  "Los tres":        ["google", "git", "apple"],
  "Ninguno":         [],
};

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "accent": "#4f7cff",
  "brand": "Octahub",
  "dark": true,
  "providers": "Google + GitHub"
}/*EDITMODE-END*/;

function App() {
  const [t, setTweak] = window.useTweaks(TWEAK_DEFAULTS);
  const [screen, setScreen] = useStateApp("signin");
  const [flow, setFlow] = useStateApp("login");
  const [variant, setVariant] = useStateApp("login");
  const [data, setDataState] = useStateApp({ email: "", name: "" });

  window.__brandName = t.brand;

  // apply theme
  useEffectApp(() => {
    document.documentElement.setAttribute("data-theme", t.dark ? "dark" : "light");
  }, [t.dark]);

  // apply accent
  useEffectApp(() => {
    const c = t.accent;
    const root = document.documentElement.style;
    root.setProperty("--accent", c);
    root.setProperty("--accent-hover", `color-mix(in srgb, ${c}, #fff 16%)`);
    root.setProperty("--accent-press", `color-mix(in srgb, ${c}, #000 12%)`);
    root.setProperty("--accent-glow", `color-mix(in srgb, ${c}, transparent 70%)`);
    root.setProperty("--accent-text", luminance(c) > 0.55 ? "#10131a" : "#ffffff");
  }, [t.accent]);

  const setData = (patch) => setDataState((d) => ({ ...d, ...patch }));

  const nav = (next, extra = {}) => {
    if (extra.flow) setFlow(extra.flow);
    if (extra.variant) setVariant(extra.variant);
    if (extra.reset) setDataState({ email: "", name: "" });
    setScreen(next);
  };

  const providers = PROVIDER_SETS[t.providers] || [];
  const common = { nav, data, setData, providers };

  let view;
  if (screen === "signin")  view = <window.SignIn {...common} />;
  else if (screen === "signup")  view = <window.SignUp {...common} />;
  else if (screen === "forgot")  view = <window.Forgot {...common} />;
  else if (screen === "verify")  view = <window.Verify nav={nav} data={data} flow={flow} />;
  else if (screen === "reset")   view = <window.Reset nav={nav} />;
  else if (screen === "success") view = <window.Success nav={nav} data={data} variant={variant} />;

  return (
    <div className="stage">
      <div className="topbar">
        <button className="theme-toggle" onClick={() => setTweak("dark", !t.dark)}>
          {t.dark ? window.Icon.moon({}) : window.Icon.sun({})}
          {t.dark ? "Oscuro" : "Claro"}
        </button>
      </div>

      <div className="card-wrap">
        <div className="card" key={screen}>
          {view}
        </div>
        <div className="card-meta">
          <a href="#" onClick={(e) => e.preventDefault()}>Términos</a>
          <span className="dot-sep" />
          <a href="#" onClick={(e) => e.preventDefault()}>Privacidad</a>
          <span className="dot-sep" />
          <a href="#" onClick={(e) => e.preventDefault()}>Ayuda</a>
        </div>
      </div>

      <window.TweaksPanel>
        <window.TweakSection label="Marca" />
        <window.TweakText label="Nombre" value={t.brand} placeholder="Tu marca"
          onChange={(v) => setTweak("brand", v)} />
        <div style={{ fontSize: "11px", color: "var(--text-faint)", padding: "2px 2px 6px", lineHeight: 1.4 }}>
          Arrastra una imagen sobre el logo de la tarjeta para personalizarlo.
        </div>

        <window.TweakSection label="Color de acento" />
        <window.TweakColor label="Acento" value={t.accent}
          options={["#4f7cff", "#2ea043", "#8957e5", "#e3a008", "#e5484d", "#ff7a59"]}
          onChange={(v) => setTweak("accent", v)} />

        <window.TweakSection label="Apariencia" />
        <window.TweakToggle label="Modo oscuro" value={t.dark}
          onChange={(v) => setTweak("dark", v)} />

        <window.TweakSection label="Acceso externo" />
        <window.TweakSelect label="Proveedores" value={t.providers}
          options={Object.keys(PROVIDER_SETS)}
          onChange={(v) => setTweak("providers", v)} />
      </window.TweaksPanel>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
