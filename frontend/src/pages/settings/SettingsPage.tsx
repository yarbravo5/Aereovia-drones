import { Building2, Settings, Shield, Users } from "lucide-react";
import { USERS, USER_ROLE_LABEL } from "../../mocks/users";
import { DESTINATION_LOCATION, ORIGIN_LOCATION } from "../../mocks/locations";
import { Badge } from "../../components/ui/Badge";
import { PageHeader } from "../../components/common/PageHeader";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { Table, TBody, TD, THead, TR, TableWrapper } from "../../components/ui/Table";
import { Field, Input } from "../../components/ui/Input";

const ROLES = [
  {
    name: "Administrador",
    description: "Acceso total: usuarios, roles, parámetros y ubicaciones.",
    permissions: ["Gestionar usuarios y roles", "Configurar parámetros", "Auditar operación"],
  },
  {
    name: "Planificador logístico",
    description: "Planifica rutas, asigna aeronaves y programa misiones.",
    permissions: ["Planificar rutas", "Asignar aeronaves", "Crear misiones"],
  },
  {
    name: "Almacenista",
    description: "Gestiona el inventario del punto de origen y despacha cargas.",
    permissions: ["Registrar medicamentos", "Ajustar stock", "Preparar solicitudes"],
  },
  {
    name: "Auditor",
    description: "Consulta reportes e históricos sin modificar datos operativos.",
    permissions: ["Ver reportes", "Consultar historial", "Exportar indicadores"],
  },
];

export default function SettingsPage() {
  return (
    <div>
      <PageHeader
        title="Configuración"
        description="Administración del sistema, usuarios, roles, parámetros y ubicaciones (visual)."
      />

      <div className="space-y-4">
        <Card>
          <CardHeader
            title="Información general del sistema"
            description="Datos de la plataforma"
          />
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[3px] bg-canvas p-3">
              <p className="text-[10px] uppercase tracking-wide text-ink-soft">Plataforma</p>
              <p className="mt-0.5 text-sm font-bold text-ink">Aereovía</p>
            </div>
            <div className="rounded-[3px] bg-canvas p-3">
              <p className="text-[10px] uppercase tracking-wide text-ink-soft">Versión</p>
              <p className="mt-0.5 text-sm font-bold text-ink">0.1.0 (prototipo)</p>
            </div>
            <div className="rounded-[3px] bg-canvas p-3">
              <p className="text-[10px] uppercase tracking-wide text-ink-soft">Entorno</p>
              <p className="mt-0.5 text-sm font-bold text-ink">Simulación</p>
            </div>
            <div className="rounded-[3px] bg-canvas p-3">
              <p className="text-[10px] uppercase tracking-wide text-ink-soft">Alcance</p>
              <p className="mt-0.5 text-sm font-bold text-ink">Hospital de Nazareth</p>
            </div>
            <p className="text-[11px] leading-relaxed text-ink-soft sm:col-span-2 lg:col-span-4">
              Plataforma exclusiva de simulación: no se conecta con drones físicos,
              controladores de vuelo ni sistemas reales de navegación. Las operaciones de
              administración completas se implementan en fases posteriores.
            </p>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader
            title="Administración de usuarios"
            description="Usuarios del entorno demo (sin operaciones reales)"
          />
          <TableWrapper>
            <Table>
              <THead columns={["Nombre", "Correo", "Rol", "Estado"]} />
              <TBody>
                {USERS.map((u) => (
                  <TR key={u.id}>
                    <TD>
                      <p className="font-medium text-ink">{u.name}</p>
                    </TD>
                    <TD className="text-xs text-ink-soft">{u.email}</TD>
                    <TD className="text-xs text-ink-soft">{USER_ROLE_LABEL[u.role]}</TD>
                    <TD>
                      <Badge tone={u.active ? "success" : "neutral"} dot>
                        {u.active ? "Activo" : "Inactivo"}
                      </Badge>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableWrapper>
        </Card>

        <Card>
          <CardHeader title="Roles del sistema" description="Perfiles y permisos previstos" />
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {ROLES.map((role) => (
              <div key={role.name} className="rounded-[3px] border border-line p-4">
                <div className="flex items-center gap-2">
                  <Shield size={14} className="text-accent" />
                  <p className="text-xs font-bold text-ink">{role.name}</p>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-ink-soft">
                  {role.description}
                </p>
                <ul className="mt-2 space-y-1">
                  {role.permissions.map((p) => (
                    <li key={p} className="flex items-center gap-1.5 text-[11px] text-ink-soft">
                      <span className="h-1 w-1 rounded-full bg-accent" />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Parámetros generales"
            description="Valores de referencia de la simulación (visual, sin persistencia)"
          />
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Escala temporal de simulación" hint="60 = 1 s real equivale a 60 s simulados">
              <Input defaultValue="60" type="number" min="1" />
            </Field>
            <Field label="Umbral de stock bajo" hint="Porcentaje sobre el stock mínimo">
              <Input defaultValue="100" type="number" min="1" />
            </Field>
            <Field label="Margen de batería de seguridad" hint="Porcentaje mínimo al aterrizar">
              <Input defaultValue="20" type="number" min="0" />
            </Field>
            <Field label="Unidades del sistema">
              <Input defaultValue="Métrico (km, kg)" disabled readOnly />
            </Field>
            <Field label="Zona horaria de reportes">
              <Input defaultValue="America/Bogota" disabled readOnly />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Configuración de ubicaciones"
            description="Puntos del escenario con coordenadas verificadas y configurables"
          />
          <CardContent className="grid gap-3 lg:grid-cols-2">
            {[ORIGIN_LOCATION, DESTINATION_LOCATION].map((loc) => (
              <div key={loc.id} className="rounded-[3px] border border-line p-4">
                <div className="flex items-center gap-2">
                  <Building2 size={14} className={loc.kind === "origin" ? "text-accent" : "text-danger"} />
                  <p className="text-xs font-bold text-ink">{loc.name}</p>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-ink-soft">
                  {loc.description}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Field label="Latitud">
                    <Input defaultValue={loc.lat.toFixed(5)} disabled readOnly />
                  </Field>
                  <Field label="Longitud">
                    <Input defaultValue={loc.lng.toFixed(5)} disabled readOnly />
                  </Field>
                </div>
                <p className="mt-2 text-[10px] leading-relaxed text-slate-400">{loc.source}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
          <Settings size={12} />
          Pantalla visual del prototipo: la edición y persistencia de parámetros se
          implementan en fases posteriores del roadmap.
          <Users size={12} className="ml-2" />
          {USERS.length} usuarios demo.
        </p>
      </div>
    </div>
  );
}