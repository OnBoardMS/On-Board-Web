// components/projects/JobCard.tsx
"use client";

import Link from "next/link";
import { X, ArrowLeft, ArrowRight, Calendar, User, Pencil, CheckCircle2, Clock, Shield, AlertTriangle, Flame } from "lucide-react";
import { formatShortMD, toNashvilleDateKey, todayNashville } from "@/utils/formatDate";
import { JOB_STAGES, type Job } from "@/utils/jobs";
import { usePanelT } from "@/hooks/usePanelT";

type Props = {
  job: Job;
  /** Etapa (columna) donde se muestra la tarjeta. */
  col: string;
  colIndex: number;
  isAdminOrCommunity: boolean;
  isDesigner: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onMove: (newState: string) => void;
};

/** Tarjeta de un proyecto en el tablero. */
export default function JobCard({ job, col, colIndex, isAdminOrCommunity, isDesigner, onEdit, onDelete, onMove }: Props) {
  const { t } = usePanelT();
  const p = t.projects;
  const isLate = job.due_date && toNashvilleDateKey(job.due_date) < todayNashville() && col !== 'Entregado';
  const encargadoColor = job.encargado?.color || '#3b82f6';
  // Solo roles con permiso ven el color del encargado
  const showColor = isAdminOrCommunity && !!job.encargado;

  const initials = (p?: { first_name: string; last_name: string }) =>
    p ? `${p.first_name?.[0] ?? ''}${p.last_name?.[0] ?? ''}`.toUpperCase() : '';

  const hasPills = isLate || job.prioridad === 'Alta' || col === 'Entregado';

  return (
    <div
      className="group relative bg-panel-surface rounded-2xl p-5 transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 shadow-card hover:shadow-card-hover"
      style={showColor ? { boxShadow: `0 0 0 1.5px ${encargadoColor}99, 0 24px 44px -32px rgba(0,0,0,1)` } : undefined}
    >
      {/* Estado arriba: vencido / prioridad alta, y acciones a la derecha */}
      {hasPills && (
        <div className={`mb-2.5 flex flex-wrap items-center gap-1.5 ${isAdminOrCommunity ? 'pr-16 md:pr-0' : ''}`}>
          {isLate && (
            <span className="inline-flex items-center gap-1 rounded-full bg-state-danger/15 px-2.5 py-0.5 text-[11.5px] font-semibold text-state-danger">
              <AlertTriangle className="h-3 w-3" /> {p.overdue}
            </span>
          )}
          {job.prioridad === 'Alta' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-state-warn/15 px-2.5 py-0.5 text-[11.5px] font-semibold text-state-warn">
              <Flame className="h-3 w-3" /> {t.priorities.Alta}
            </span>
          )}
          {col === 'Entregado' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-state-ok/15 px-2.5 py-0.5 text-[11.5px] font-semibold text-state-ok">
              <CheckCircle2 className="h-3 w-3" /> {t.jobStages.Entregado}
            </span>
          )}
        </div>
      )}
      {isAdminOrCommunity && (
          <div className="absolute top-3 right-3 flex items-center gap-0.5 rounded-xl md:bg-panel-raised md:ring-1 md:ring-panel-line2 md:shadow-pop md:p-0.5 opacity-100 md:opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
            <button onClick={onEdit} aria-label={p.editProject} className="panel-icon-btn hover:text-blue-400"><Pencil className="h-3.5 w-3.5" /></button>
            <button onClick={onDelete} aria-label={p.deleteProject} className="panel-icon-btn hover:text-state-danger"><X className="h-4 w-4" /></button>
          </div>
      )}

      {/* Título grande, como una cartela */}
      <Link
        href={`/panel/projects/${job.id}`}
        className={`block font-display text-[17px] font-bold leading-snug tracking-[-0.015em] text-brand-cream hover:text-blue-400 transition-colors line-clamp-2 focus-visible:outline-none focus-visible:underline ${isAdminOrCommunity && !hasPills ? 'pr-16 md:pr-0' : ''}`}
      >
        {job.titulo}
      </Link>

      {/* Cliente */}
      <p className="mt-1.5 text-[13.5px] truncate"><span className="font-medium text-blue-400">{job.client?.nombre || t.common.noClient}</span>{job.tipo && <span className="text-panel-dim"> · {t.jobTypes[job.tipo] ?? job.tipo}</span>}</p>

      {(job.assigned || job.encargado || job.due_date) && (
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-panel-line pt-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex shrink-0">
              {job.assigned && (
                <span title={`${p.assignedTip}: ${job.assigned.first_name} ${job.assigned.last_name}`} className="grid h-8 w-8 place-items-center rounded-full bg-blue-500 text-[10px] font-display font-bold text-white ring-2 ring-panel-surface">
                  {initials(job.assigned) || <User className="h-3.5 w-3.5" />}
                </span>
              )}
              {job.encargado && (
                <span
                  title={`${p.supervisorTip}: ${job.encargado.first_name} ${job.encargado.last_name}`}
                  className={`grid h-8 w-8 place-items-center rounded-full text-[10px] font-display font-bold text-white ring-2 ring-panel-surface ${job.assigned ? '-ml-1.5' : ''} ${showColor ? '' : 'bg-panel-hover'}`}
                  style={showColor ? { backgroundColor: encargadoColor } : undefined}
                >
                  {initials(job.encargado) || <Shield className="h-3.5 w-3.5" />}
                </span>
              )}
            </div>
            <div className="min-w-0 text-[12px] leading-tight">
              {job.assigned && <p className="truncate text-brand-cream/90">{job.assigned.first_name}</p>}
              {job.encargado && <p className="truncate text-panel-dim flex items-center gap-1"><Shield className="h-3 w-3 shrink-0" />{job.encargado.first_name}</p>}
            </div>
          </div>
          {job.due_date && (
            <span className={`inline-flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium tabular-nums ${isLate ? 'text-state-danger' : 'text-panel-muted'}`}>
              <Calendar className="h-3.5 w-3.5" /> {formatShortMD(job.due_date)}
            </span>
          )}
        </div>
      )}

      <div className="mt-4">
        {isDesigner ? (
          <div className="w-full">
            {job.estado === 'Por hacer' && (
              <button onClick={() => onMove('En diseño')} className="panel-btn-primary w-full py-2 text-[13px]">
                {p.startDesign}
              </button>
            )}
            {job.estado === 'En diseño' && (
              <button onClick={() => onMove('En revisión')} className="panel-btn w-full py-2 text-[13px] bg-state-warn text-[#241a05] hover:bg-[#efc773]">
                {p.sendToReview}
              </button>
            )}
            {job.estado === 'En revisión' && (
              <div className="w-full py-2 rounded-xl bg-white/[0.04] ring-1 ring-panel-line text-center text-[13px] text-panel-muted font-medium flex items-center justify-center gap-2">
                <Clock className="h-3.5 w-3.5" /> {p.awaitingReview}
              </div>
            )}
            {job.estado === 'Entregado' && (
              <div className="w-full py-2 rounded-xl bg-state-ok/10 text-center text-[13px] text-state-ok font-medium flex items-center justify-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5" /> {t.jobStages.Entregado}
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-xl bg-panel-bg/60 ring-1 ring-panel-line p-1">
            <button onClick={() => onMove(JOB_STAGES[colIndex - 1])} disabled={colIndex === 0} aria-label={p.movePrev} className="panel-icon-btn disabled:opacity-25 disabled:pointer-events-none"><ArrowLeft className="h-4 w-4" /></button>
            <span className="text-[12px] text-panel-muted font-medium">{t.jobStages[col] ?? col}</span>
            <button onClick={() => onMove(JOB_STAGES[colIndex + 1])} disabled={colIndex === JOB_STAGES.length - 1} aria-label={p.moveNext} className="panel-icon-btn disabled:opacity-25 disabled:pointer-events-none"><ArrowRight className="h-4 w-4" /></button>
          </div>
        )}
      </div>
    </div>
  );
}
