// components.jsx — primitivas de formulario + validadores compartidos
import { useRef, useState } from "react";
import Icon from "./icons.jsx";

/* ---------------- validadores (espejo de la política del backend) ---------------- */
export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export const USERNAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$/;
export const isUsername = (v) => USERNAME_RE.test(v);

export function passwordChecks(pw) {
  return {
    len: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    num: /[0-9]/.test(pw),
    sym: /[^A-Za-z0-9]/.test(pw),
    spaces: !/\s/.test(pw),
  };
}

export function passwordScore(pw) {
  const checks = passwordChecks(pw);
  const groups = [checks.len, checks.upper && checks.lower, checks.num, checks.sym];
  const score = pw.length === 0 ? 0 : Math.max(1, groups.filter(Boolean).length);
  return { checks, score };
}

export const isStrongPassword = (pw) =>
  Object.values(passwordChecks(pw)).every(Boolean);

const STRENGTH = [
  { label: "—", color: "var(--border)" },
  { label: "Débil", color: "#ff6b68" },
  { label: "Aceptable", color: "#f1c453" },
  { label: "Buena", color: "#5fc9ff" },
  { label: "Fuerte", color: "#3fdc7e" },
];

/* ---------------- Field ---------------- */
export function Field({ label, labelExtra, icon, type = "text", value, onChange, onBlur,
                        placeholder, error, touched, autoComplete, hint, name, autoFocus,
                        inputMode, onEnter }) {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const isPw = type === "password";
  const invalid = touched && !!error;
  const I = icon ? Icon[icon] : null;

  return (
    <div className="field">
      {(label || labelExtra) && (
        <div className="field-label">
          <span>{label}</span>
          {labelExtra}
        </div>
      )}
      <div className={"input-shell" + (invalid ? " invalid" : "")}>
        {I && <span className="input-icon">{I({})}</span>}
        <input
          className={"input" + (I ? " has-icon" : "")}
          type={isPw ? (show ? "text" : "password") : type}
          value={value}
          name={name}
          autoFocus={autoFocus}
          inputMode={inputMode}
          autoComplete={autoComplete}
          placeholder={placeholder}
          aria-invalid={invalid}
          onChange={(e) => onChange(e.target.value)}
          onKeyUp={(e) => isPw && setCaps(e.getModifierState && e.getModifierState("CapsLock"))}
          onKeyDown={(e) => { if (e.key === "Enter" && onEnter) onEnter(); }}
          onBlur={() => { setCaps(false); onBlur && onBlur(); }}
        />
        {isPw && (
          <button type="button" className="input-btn" tabIndex={-1}
                  aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
                  onClick={() => setShow((s) => !s)}>
            {show ? Icon.eyeOff({}) : Icon.eye({})}
          </button>
        )}
      </div>
      {(invalid || hint || caps) && (
        <div className={"field-msg" + (invalid ? " error" : "")}>
          {invalid
            ? <>{Icon.alert({})}<span>{error}</span></>
            : caps
              ? <span className="caps-hint">{Icon.caps({})} Bloq Mayús activado</span>
              : <span>{hint}</span>}
        </div>
      )}
    </div>
  );
}

/* ---------------- Checkbox ---------------- */
export function Checkbox({ checked, onChange, children }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="box">{Icon.checkSm({})}</span>
      <span>{children}</span>
    </label>
  );
}

/* ---------------- Button ---------------- */
export function Button({ variant = "primary", loading, disabled, children, type = "button", onClick, icon }) {
  return (
    <button type={type} disabled={disabled || loading} onClick={onClick}
            className={"btn btn-" + variant}>
      {loading ? <span className="spinner" /> : <>{children}{icon && Icon[icon]({})}</>}
    </button>
  );
}

/* ---------------- Aviso global (cuenta bloqueada, errores del servidor) ---------------- */
export function AlertBanner({ children }) {
  if (!children) return null;
  return (
    <div className="alert-banner" role="alert">
      {Icon.alert({})}
      <span>{children}</span>
    </div>
  );
}

/* ---------------- Medidor de seguridad ---------------- */
export function Strength({ pw }) {
  const { checks, score } = passwordScore(pw);
  const s = STRENGTH[score];
  const reqs = [
    { k: "len", t: "8+ caracteres", ok: checks.len },
    { k: "case", t: "May. y min.", ok: checks.upper && checks.lower },
    { k: "num", t: "Un número", ok: checks.num },
    { k: "sym", t: "Un símbolo", ok: checks.sym },
  ];
  return (
    <div className="strength">
      <div className="strength-bars">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} style={{ background: i < score ? s.color : "var(--border)" }} />
        ))}
      </div>
      <div className="strength-meta">
        <span className="strength-label" style={{ color: score ? s.color : "var(--text-faint)" }}>
          {pw ? s.label : "Seguridad"}
        </span>
      </div>
      <div className="req-list">
        {reqs.map((r) => (
          <span key={r.k} className={"req" + (r.ok ? " met" : "")}>
            {r.ok ? Icon.checkSm({}) : Icon.dot({})}
            {r.t}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Entrada OTP ---------------- */
export function OtpInput({ length = 6, value, onChange, invalid, onComplete }) {
  const refs = useRef([]);
  const set = (i, v) => {
    const digit = v.replace(/\D/g, "").slice(-1);
    const arr = value.split("");
    arr[i] = digit;
    const next = arr.join("").slice(0, length);
    onChange(next);
    if (digit && i < length - 1) refs.current[i + 1]?.focus();
    if (next.replace(/\s/g, "").length === length && !next.includes(" ")) onComplete && onComplete(next);
  };
  const key = (i, e) => {
    if (e.key === "Backspace" && !value[i] && i > 0) refs.current[i - 1]?.focus();
    if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
    if (e.key === "ArrowRight" && i < length - 1) refs.current[i + 1]?.focus();
  };
  const paste = (e) => {
    e.preventDefault();
    const txt = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, length);
    if (!txt) return;
    onChange(txt);
    const last = Math.min(txt.length, length - 1);
    refs.current[last]?.focus();
    if (txt.length === length) onComplete && onComplete(txt);
  };
  return (
    <div className={"otp" + (invalid ? " invalid" : "")} onPaste={paste}>
      {Array.from({ length }).map((_, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          className={value[i] ? "filled" : ""}
          inputMode="numeric"
          maxLength={1}
          value={value[i] || ""}
          autoFocus={i === 0}
          onChange={(e) => set(i, e.target.value)}
          onKeyDown={(e) => key(i, e)}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  );
}

/* ---------------- Marca ---------------- */
export function Brand({ name = "Sésamo" }) {
  return (
    <div className="brand">
      <div className="logo">{name[0]}</div>
      <span className="brand-name"><b>{name}</b></span>
    </div>
  );
}
