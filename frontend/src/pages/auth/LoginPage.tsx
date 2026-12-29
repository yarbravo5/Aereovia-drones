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
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <img src="/logo.svg" alt="Aereovia" className="mx-auto h-14 w-14" />
          <h1 className="mt-3 text-xl font-bold tracking-tight text-primary">{"Aereov\u00eda"}</h1>
          <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-soft">
            {"Log\u00edstica m\u00e9dica simulada"}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-lg border border-line bg-surface p-5 shadow-sm"
        >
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
        </form>

        <div className="mt-4 rounded-[4px] border border-line/70 bg-surface/60 p-3">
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
                className="rounded-[3px] border border-line bg-surface px-2.5 py-1 font-mono text-[10px] text-ink-soft transition-colors hover:border-accent/60 hover:text-accent"
              >
                {account.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}