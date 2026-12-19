// components/projects/JobFormModal.tsx
"use client";

import { useState } from "react";
import { X, Search, User, Shield } from "lucide-react";
import { DatePickerMDY } from "@/components/DatePickerMDY";
import SearchSelect from "./SearchSelect";
import {
  JOB_STAGES, JOB_TYPES, SUPERVISOR_ROLES,
  type Job, type JobPayload, type ClientOption, type ProfileOption,
} from "@/utils/jobs";

type Props = {
  /** Proyecto a editar, o null para crear uno nuevo. */
  editingJob: Job | null;
  /** Etapa inicial al crear (columna donde se pulsó "Agregar aquí"). */
  presetStatus: string;
  clients: ClientOption[];
  profiles: ProfileOption[];
  isAdminOrCommunity: boolean;
  currentProfileId: string | undefined;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (payload: JobPayload) => void;
};

const fullName = (p: { first_name: string; last_name: string }) => `${p.first_name} ${p.last_name}`;

/** Modal de crear / editar proyecto. Se monta al abrirse, así su estado empieza limpio cada vez. */
export default function JobFormModal({
  editingJob, presetStatus, clients, profiles, isAdminOrCommunity, currentProfileId, isSaving, onClose, onSubmit,
}: Props) {
  // Al crear, el encargado por defecto es quien crea el proyecto (si tiene rol para serlo).
  const defaultEncargado = !editingJob && isAdminOrCommunity
    ? profiles.find(p => p.id === currentProfileId)
    : undefined;

  const [titulo, setTitulo] = useState(editingJob?.titulo ?? "");
  const [clientId, setClientId] = useState(editingJob?.client_id || "");
  const [tipo, setTipo] = useState(editingJob?.tipo || "Diseño");
  const [assignedTo, setAssignedTo] = useState(editingJob?.assigned_to || "");
  const [encargadoId, setEncargadoId] = useState(
    editingJob ? (editingJob.encargado_id || "") : (isAdminOrCommunity ? (currentProfileId || "") : "")
  );
  const [estado, setEstado] = useState(editingJob ? (editingJob.estado || "Por hacer") : presetStatus);
  const [prioridad, setPrioridad] = useState(editingJob?.prioridad || "Normal");
  const [dueDate, setDueDate] = useState(editingJob?.due_date || "");
  const [detalle, setDetalle] = useState(editingJob?.detalle || "");

  const [searchClient, setSearchClient] = useState(editingJob?.client?.nombre || "");
  const [searchUser, setSearchUser] = useState(editingJob?.assigned ? fullName(editingJob.assigned) : "");
  const [searchEncargado, setSearchEncargado] = useState(
    editingJob
      ? (editingJob.encargado ? fullName(editingJob.encargado) : "")
      : (defaultEncargado ? fullName(defaultEncargado) : "")
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      titulo, client_id: clientId || null, tipo,
      assigned_to: assignedTo || null,
      encargado_id: encargadoId || null,
      estado, prioridad, due_date: dueDate || null, detalle: detalle || null,
    });
  };

  const encargadoProfiles = profiles.filter(p => SUPERVISOR_ROLES.includes(p.role));

  return (
    <div className="panel-overlay z-50">
      <div className="panel-modal w-full max-w-2xl p-6 sm:p-8 relative max-h-[90vh] overflow-y-auto">
        <button onClick={onClose} aria-label="Cerrar" className="panel-icon-btn absolute top-5 right-5 h-9 w-9"><X className="h-5 w-5" /></button>
        <h2 className="text-2xl font-display font-bold tracking-[-0.02em] text-brand-cream mb-6 pr-10">
          {editingJob ? "Editar Proyecto" : "Nuevo Proyecto"}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-5">
            <div className="md:col-span-2">
              <label className="panel-label">Título del proyecto *</label>
              <input required type="text" value={titulo} onChange={e => setTitulo(e.target.value)} className="panel-input" />
            </div>

            <SearchSelect
              label="Cliente"
              icon={Search}
              placeholder="Buscar cliente..."
              text={searchClient}
              onTextChange={t => { setSearchClient(t); setClientId(""); }}
              onSelect={o => { setClientId(o.id); setSearchClient(o.label); }}
              options={clients.map(c => ({ id: c.id, label: c.nombre }))}
              emptyText="No encontrado"
            />

            <SearchSelect
              label="Responsable (diseñador)"
              icon={User}
              placeholder="Buscar diseñador..."
              text={searchUser}
              onTextChange={t => { setSearchUser(t); setAssignedTo(""); }}
              onSelect={o => { setAssignedTo(o.id); setSearchUser(o.label); }}
              options={profiles.map(p => ({ id: p.id, label: fullName(p) }))}
              emptyText="No encontrado"
            />

            {/* Encargado (solo roles con permiso) */}
            {isAdminOrCommunity && (
              <SearchSelect
                label={<><Shield className="h-3.5 w-3.5" /> Encargado (supervisa)</>}
                labelClassName="panel-label flex items-center gap-1"
                icon={Shield}
                placeholder="Buscar encargado..."
                text={searchEncargado}
                onTextChange={t => { setSearchEncargado(t); setEncargadoId(""); }}
                onSelect={o => { setEncargadoId(o.id); setSearchEncargado(o.label); }}
                options={encargadoProfiles.map(p => ({ id: p.id, label: fullName(p), color: p.color }))}
                emptyText="No hay encargados disponibles"
                openOnEmpty
                showColor
              />
            )}

            <div>
              <label className="panel-label">Tipo</label>
              <select value={tipo} onChange={e => setTipo(e.target.value)} className="panel-input">
                {JOB_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>

            <div>
              <label className="panel-label">Etapa</label>
              <select value={estado} onChange={e => setEstado(e.target.value)} className="panel-input">
                {JOB_STAGES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div>
              <label className="panel-label">Prioridad</label>
              <select value={prioridad} onChange={e => setPrioridad(e.target.value)} className="panel-input">
                <option value="Normal">Normal</option>
                <option value="Alta">Alta</option>
              </select>
            </div>
            <div>
              <label className="panel-label">Fecha de entrega</label>
              <DatePickerMDY value={dueDate} onChange={setDueDate} />
            </div>

            <div className="md:col-span-2">
              <label className="panel-label">Detalle</label>
              <textarea rows={3} value={detalle} onChange={e => setDetalle(e.target.value)} className="panel-input resize-none" />
            </div>
          </div>

          <button disabled={isSaving} type="submit" className="panel-btn-primary w-full mt-6 py-3.5">
            {isSaving ? "Guardando..." : (editingJob ? "Guardar Cambios" : "Crear Proyecto")}
          </button>
        </form>
      </div>
    </div>
  );
}
