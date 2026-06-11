// App.jsx — shell: tema, navegación entre pantallas
import { useEffect, useState } from "react";
import Icon from "./icons.jsx";
import { SignIn, SignUp } from "./screens/Auth.jsx";
import { Forgot, Reset, Success, Verify } from "./screens/Recover.jsx";

export default function App() {
  const [dark, setDark] = useState(true);
  const [screen, setScreen] = useState("signin");
  const [flow, setFlow] = useState("login");
  const [variant, setVariant] = useState("login");
  const [data, setDataState] = useState({ email: "", name: "" });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }, [dark]);

  const setData = (patch) => setDataState((d) => ({ ...d, ...patch }));

  const nav = (next, extra = {}) => {
    if (extra.flow) setFlow(extra.flow);
    if (extra.variant) setVariant(extra.variant);
    if (extra.reset) setDataState({ email: "", name: "" });
    setScreen(next);
  };

  const common = { nav, data, setData };

  let view;
  if (screen === "signin") view = <SignIn {...common} />;
  else if (screen === "signup") view = <SignUp {...common} />;
  else if (screen === "forgot") view = <Forgot {...common} />;
  else if (screen === "verify") view = <Verify {...common} flow={flow} />;
  else if (screen === "reset") view = <Reset {...common} />;
  else if (screen === "success") view = <Success {...common} variant={variant} />;

  return (
    <div className="stage">
      <div className="topbar">
        <button className="theme-toggle" onClick={() => setDark(!dark)}>
          {dark ? Icon.moon({}) : Icon.sun({})}
          {dark ? "Oscuro" : "Claro"}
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
    </div>
  );
}
