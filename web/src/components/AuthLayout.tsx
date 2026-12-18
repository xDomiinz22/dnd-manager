import { useState, type ComponentProps, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide";
import { Icon } from "./ui/Icon";
import { TextField } from "./ui/TextField";
import { ThemeToggle } from "./ui/ThemeToggle";
import { StarRule, Wordmark } from "./ui/BrandMark";
import { GoogleSignInButton } from "./GoogleSignInButton";
import "./auth.css";

const scenes = [
  {
    image: "ciudadela",
    title: "Tu mesa,",
    emphasis: "tu historia.",
    description: "Reúne a tu grupo y gestiona tus campañas de D&D 5e en un solo lugar.",
  },
  {
    image: "umbral",
    title: "Cada paso,",
    emphasis: "un recuerdo.",
    description: "Traza rutas en el mapa y enlaza cada lugar con las crónicas del grupo.",
  },
  {
    image: "valle",
    title: "La suerte,",
    emphasis: "en tus manos.",
    description: "Tira los dados desde tu ficha y comparte el resultado con toda la mesa.",
  },
];

function Cover({ signup }: { signup: boolean }) {
  const [index, setIndex] = useState(signup ? 1 : 0);
  const scene = scenes[index]!;
  return (
    <aside className="cover" aria-label="Descubre Umbral">
      <img
        key={scene.image}
        className={`cover-art art-${scene.image}`}
        alt=""
        src={`/art/${scene.image}.webp`}
        fetchPriority="high"
      />
      <Wordmark />
      <div className="cover-copy">
        <div aria-live="polite" aria-atomic="true">
          <p className="cover-title">
            {scene.title} <em>{scene.emphasis}</em>
          </p>
          <p className="cover-description">{scene.description}</p>
        </div>
        <div className="scene-selector" role="group" aria-label="Ilustraciones de Umbral">
          {scenes.map((item, i) => (
            <button
              type="button"
              key={item.image}
              aria-label={`${item.title} ${item.emphasis}`}
              aria-pressed={index === i}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
      </div>
    </aside>
  );
}

/** Dado de veinte caras con los ejes de una rosa de los vientos. */
function D20() {
  return (
    <svg
      className="auth-die"
      viewBox="0 0 240 86"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
    >
      <path d="M2 43H67m106 0h65" strokeOpacity=".4" />
      <path d="m60 43 4-3 4 3-4 3zM172 43l4-3 4 3-4 3z" fill="currentColor" stroke="none" />
      <g transform="translate(120 43)">
        <circle r="34" strokeOpacity=".36" />
        <circle r="38" strokeDasharray="1 4.97" strokeOpacity=".45" />
        <path d="M-32-19-39-23M32-19 39-23M-32 19-39 23M32 19 39 23M0-35V-43M0 35V43" />
        <path
          d="M-45-6Q-44 0-39 0Q-44 0-45 6Q-46 0-51 0Q-46 0-45-6M45-6Q46 0 51 0Q46 0 45 6Q44 0 39 0Q44 0 45-6"
          fill="currentColor"
        />
        <g strokeLinejoin="round" strokeWidth="1.5">
          <path d="M0-28 25-14V14L0 28-25 14V-14Z" fill="currentColor" fillOpacity=".06" />
          <path d="M0-20 18 11H-18ZM0-28V-20L-25-14-18 11-25 14M25-14 0-20M25-14 18 11 25 14M18 11 0 28-18 11" />
        </g>
        <text
          y="6"
          textAnchor="middle"
          fill="currentColor"
          stroke="none"
          fontFamily="var(--font-display)"
          fontSize="13"
          fontWeight="600"
        >
          20
        </text>
      </g>
    </svg>
  );
}

export function AuthField({ type, ...props }: ComponentProps<typeof TextField>) {
  const [revealed, setRevealed] = useState(false);
  const secret = type === "password";
  return (
    <div className="auth-field">
      <Icon icon={secret ? LockKeyhole : type === "email" ? Mail : UserRound} size={19} />
      <TextField {...props} type={secret && revealed ? "text" : type} wrapperClassName="" />
      {secret && (
        <button
          type="button"
          className="icon-btn"
          onClick={() => setRevealed(!revealed)}
          aria-label={revealed ? "Ocultar contraseña" : "Mostrar contraseña"}
        >
          <Icon icon={revealed ? EyeOff : Eye} size={19} />
        </button>
      )}
    </div>
  );
}

export function AuthLayout({
  children,
  signup = false,
}: {
  children: ReactNode;
  signup?: boolean;
}) {
  return (
    <main className={`auth ${signup ? "signup" : ""}`}>
      <Cover signup={signup} />
      <section className="access">
        <ThemeToggle />
        <div className="access-inner">
          <div className="access-heading">
            <D20 />
            <h1>{signup ? "Crear cuenta" : "Iniciar sesión"}</h1>
            <p>
              {signup ? "Reúne a tu grupo para jugar a D&D 5e." : "Vuelve a tu mesa de D&D 5e."}
            </p>
          </div>
          {children}
          <GoogleSignInButton text={signup ? "signup_with" : "signin_with"} />
          <StarRule />
          <p className="text-center text-[.9375rem] text-ink-muted">
            {signup ? "¿Ya tienes cuenta?" : "¿No tienes cuenta?"}{" "}
            <Link
              to={signup ? "/login" : "/register"}
              className="ml-1 font-semibold text-accent hover:underline underline-offset-4"
            >
              {signup ? "Inicia sesión" : "Regístrate"}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
