import { useState } from "react";
import {
  Building2,
  FlaskConical,
  Info,
  Layers,
  MapPin,
  Settings,
  Shield,
  SlidersHorizontal,
  Tag,
  Users,
} from "lucide-react";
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

const SECTIONS = [
  { id: "general", label: "Información", icon: Info },
  { id: "usuarios", label: "Usuarios", icon: Users },
  { id: "roles", label: "Roles", icon: Shield },
  { id: "parametros", label: "Parámetros", icon: SlidersHorizontal },
  { id: "ubicaciones", label: "Ubicaciones", icon: MapPin },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

const GENERAL_INFO = [
  { icon: Layers, label: "Plataforma", value: "Aereovía" },
  { icon: Tag, label: "Versión", value: "0.1.0 (prototipo)" },
  { icon: FlaskConical, label: "Entorno", value: "Simulación" },
  { icon: MapPin, label: "Alcance", value: "Hospital de Nazareth" },
];

/** Visual settings console: section nav + one panel per section (no persistence). */
export default function SettingsPage() {
  const [section, setSection] = useState<SectionId>("general");

  return (
    <div>
      <PageHeader
        title="Configuración"
        description="Administración del sistema, usuarios, roles, parámetros y ubicaciones (visual)."
      />

      <div className="grid items-start gap-4 lg:grid-cols-[212px_1fr]">
        {/* Section nav: vertical on desktop (sticky), scrollable chips on mobile */}
        <aside className="lg:sticky lg:top-2">
          <nav className="av-nav-scroll flex gap-1 overflow-x-auto rounded-[4px] border border-line bg-surface p-1.5 lg:flex-col lg:overflow-visible">
            {SECTIONS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  aria-pressed={active}
                  className={`flex shrink-0 items-center gap-2 rounded-[3px] px-3 py-2 text-left text-[12px] font-medium transition-colors ${
                    active
                      ? "bg-primary text-white"
                      : "text-ink-soft hover:bg-canvas hover:text-ink"
                  }`}
                >
                  <item.icon size={14} strokeWidth={1.9} />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-2 rounded-[4px] border border-line/70 bg-surface/70 p-3">
            <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-ink-soft">
              <Settings size={12} className="mt-0.5 shrink-0" />
              Pantalla visual del prototipo: la edición y persistencia de parámetros se
              implementan en fases posteriores del roadmap.
            </p>
            <p className="mt-2 flex items-center gap-1.5 font-mono text-[10px] text-ink-soft">
              <Users size={12} />
              {USERS.length} usuarios demo.
            </p>
          </div>
        </aside>

        <div className="min-w-0">
          <div key={section} className="av-page-enter">
            {section === "general" ? (
              <Card>
                <CardHeader
                  title="Información general del sistema"
                  description="Datos de la plataforma"
                />
                <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {GENERAL_INFO.map((info) => (
                    <div key={info.label} className="rounded-[3px] border border-line bg-canvas/70 p-3">
                      <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-ink-soft">
                        <info.icon size={12} className="text-accent" />
                        {info.label}
                      </p>
                      <p className="mt-1 text-sm font-bold text-ink">{info.value}</p>
                    </div>
                  ))}
                  <p className="text-[11px] leading-relaxed text-ink-soft sm:col-span-2 lg:col-span-4">
                    Plataforma exclusiva de simulación: no se conecta con drones físicos,
                    controladores de vuelo ni sistemas reales de navegación. Las operaciones de
                    administración completas se implementan en fases posteriores.
                  </p>
                </CardContent>
              </Card>
            ) : null}

            {section === "usuarios" ? (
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
            ) : null}

            {section === "roles" ? (
              <Card>
                <CardHeader title="Roles del sistema" description="Perfiles y permisos previstos" />
                <CardContent className="grid gap-3 sm:grid-cols-2">
                  {ROLES.map((role) => (
                    <div
                      key={role.name}
                      className="rounded-[3px] border border-line p-4 transition-colors hover:border-accent/50"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] bg-accent-soft/70 text-primary">
                          <Shield size={14} />
                        </span>
                        <p className="text-xs font-bold text-ink">{role.name}</p>
                      </div>
                      <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
                        {role.description}
                      </p>
                      <ul className="mt-2.5 space-y-1 border-t border-line/60 pt-2.5">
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
            ) : null}

            {section === "parametros" ? (
              <Card>
                <CardHeader
                  title="Parámetros generales"
                  description="Valores de referencia de la simulación (visual, sin persistencia)"
                />
                <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="rounded-[3px] border border-line p-3">
                    <Field label="Escala temporal de simulación" hint="60 = 1 s real equivale a 60 s simulados">
                      <Input defaultValue="60" type="number" min="1" />
                    </Field>
                  </div>
                  <div className="rounded-[3px] border border-line p-3">
                    <Field label="Umbral de stock bajo" hint="Porcentaje sobre el stock mínimo">
                      <Input defaultValue="100" type="number" min="1" />
                    </Field>
                  </div>
                  <div className="rounded-[3px] border border-line p-3">
                    <Field label="Margen de batería de seguridad" hint="Porcentaje mínimo al aterrizar">
                      <Input defaultValue="20" type="number" min="0" />
                    </Field>
                  </div>
                  <div className="rounded-[3px] border border-line p-3">
                    <Field label="Unidades del sistema">
                      <Input defaultValue="Métrico (km, kg)" disabled readOnly />
                    </Field>
                  </div>
                  <div className="rounded-[3px] border border-line p-3">
                    <Field label="Zona horaria de reportes">
                      <Input defaultValue="America/Bogota" disabled readOnly />
                    </Field>
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {section === "ubicaciones" ? (
              <Card>
                <CardHeader
                  title="Configuración de ubicaciones"
                  description="Puntos del escenario con coordenadas verificadas y configurables"
                />
                <CardContent className="grid gap-3 lg:grid-cols-2">
                  {[ORIGIN_LOCATION, DESTINATION_LOCATION].map((loc) => (
                    <div key={loc.id} className="rounded-[3px] border border-line p-4">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] ${
                            loc.kind === "origin"
                              ? "bg-accent-soft/70 text-primary"
                              : "bg-red-50 text-danger"
                          }`}
                        >
                          <Building2 size={14} />
                        </span>
                        <p className="text-xs font-bold text-ink">{loc.name}</p>
                      </div>
                      <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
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
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
