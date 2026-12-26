import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <Card className="max-w-md p-10 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-[4px] bg-accent/10 text-accent">
          <Compass size={24} />
        </div>
        <h1 className="text-3xl font-bold text-primary">404</h1>
        <p className="mt-2 text-sm text-ink-soft">
          La sección que buscás no existe en el prototipo.
        </p>
        <Link to="/dashboard" className="mt-6 inline-block">
          <Button variant="primary">Volver al Dashboard</Button>
        </Link>
      </Card>
    </div>
  );
}