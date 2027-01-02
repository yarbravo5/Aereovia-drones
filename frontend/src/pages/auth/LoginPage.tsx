import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { LogIn, ShieldCheck } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { apiErrorMessage } from "../../utils/apiErrors";
import { Button } from "../../components/ui/Button";
import { Field, Input } from "../../components/ui/Input";

const DEMO_ACCOUNTS = [
  { label: "Almacenista", email: "warehouse@aereovia.local", password: "almacenista-demo-2026" },
  { label: "Planificador", email: "planner@aereovia.local", password: "planner-demo-2026" },
  { label: "Solicitante", email: "requester@aereovia.local", password: "solicitante-demo-2026" },
];

/** Beta entry door: JWT login against POST /api/v1/auth/login. */
export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err, "Credenciales incorrectas."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-canvas flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-frost bg-surface/60 p-6 shadow-[0_18px_50px_-12px_rgba(20,43,74,0.35)] backdrop-blur-xl"
        >
          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-xl border border-frost bg-surface/70">
              <img src="/logo.svg" alt="Aereovia" className="h-11 w-11" />
            </div>
            <h1 className="mt-4 text-xl font-bold tracking-tight text-primary">{"Aereov\u00eda"}</h1>
            <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-soft">
              {"Log\u00edstica m\u00e9dica simulada"}
            </p>
          </div>

          <div className="my-5 h-px bg-linear-to-r from-transparent via-line to-transparent" />

          <h2 className="text-sm font-semibold text-ink">Iniciar {"sesi\u00f3n"}</h2>
          <p className="mt-0.5 text-[11px] text-ink-soft">
            {"Autenticaci\u00f3n JWT contra la API del backend."}
          </p>

          <div className="mt-4 space-y-3.5">
            <Field label={"Correo electr\u00f3nico"}>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="usuario@aereovia.local"
                autoComplete="email"
                required
              />
            </Field>
            <Field label={"Contrase\u00f1a"}>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="********"
                autoComplete="current-password"
                required
              />
            </Field>
          </div>

          {error ? (
            <p className="mt-3 rounded-[3px] bg-red-50 px-3 py-2 text-[11px] font-medium text-danger">
              {error}
            </p>
          ) : null}

          <Button
            type="submit"
            variant="primary"
            className="mt-4 w-full justify-center"
            disabled={submitting}
          >
            <LogIn size={15} />
            {submitting ? "Ingresando\u2026" : "Ingresar"}
          </Button>

          <div className="mt-5 border-t border-line/70 pt-4">
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-ink">
              <ShieldCheck size={13} className="text-success" />
              Cuentas demo (datos sembrados en la base local)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(account.password);
                    setError(null);
                  }}
                  className="rounded-[3px] border border-frost bg-surface/70 px-2.5 py-1 font-mono text-[10px] text-ink-soft transition-colors hover:border-accent/60 hover:text-accent"
                >
                  {account.label}
                </button>
              ))}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
