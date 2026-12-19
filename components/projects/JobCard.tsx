// components/projects/JobCard.tsx
"use client";

import Link from "next/link";
import { X, ArrowLeft, ArrowRight, Calendar, User, Pencil, CheckCircle2, Clock, Shield } from "lucide-react";
import { formatShortMD, toNashvilleDateKey, todayNashville } from "@/utils/formatDate";
import { JOB_STAGES, type Job } from "@/utils/jobs";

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
  const isLate = job.due_date && toNashvilleDateKey(job.due_date) < todayNashville() && col !== 'Entregado';
  const encargadoColor = job.encargado?.color || '#3b82f6';
  // Solo roles con permiso ven el color del encargado
  const showColor = isAdminOrCommunity && !!job.encargado;

  return (
    <div
      className={`bg-[#19212f] p-4 rounded-2xl transition-all duration-300 ease-in-out group animate-in fade-in slide-in-from-bottom-2 ${
        showColor ? '' : 'border border-white/5 hover:border-blue-500/30'
      }`}
      style={showColor ? { border: `1.5px solid ${encargadoColor}80` } : undefined}
    >
      <div className="flex justify-between items-start mb-2 gap-2">
        <Link
          href={`/panel/projects/${job.id}`}
          className="text-left font-medium text-brand-cream hover:text-blue-400 transition-colors line-clamp-2 flex-1"
        >
          {job.titulo}
        </Link>
        {isAdminOrCommunity && (
          <div className="flex items-center gap-1 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
            <button onClick={onEdit} className="p-1.5 text-gray-500 hover:text-blue-400 hover:bg-white/5 rounded-md"><Pencil className="h-3.5 w-3.5" /></button>
            <button onClick={onDelete} className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-white/5 rounded-md"><X className="h-4 w-4" /></button>
          </div>
        )}
      </div>
      <p className="text-xs text-gray-400 mb-3">
        {job.client?.nombre || 'Sin cliente'} {job.tipo ? `· ${job.tipo}` : ''}
      </p>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        {job.assigned && (
          <span className="inline-flex items-center gap-1 bg-white/5 text-gray-300 text-[10px] px-2 py-1 rounded-md border border-white/5">
            <User className="h-3 w-3" /> {job.assigned.first_name}
          </span>
        )}
        {job.encargado && (
          <span
            className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-md border"
            style={{
              backgroundColor: `${encargadoColor}15`,
              borderColor: `${encargadoColor}40`,
              color: encargadoColor,
            }}
          >
            <Shield className="h-3 w-3" /> {job.encargado.first_name}
          </span>
        )}
        {job.prioridad === 'Alta' && (
          <span className="bg-red-500/10 text-red-400 text-[10px] px-2 py-1 rounded-md border border-red-500/20">
            Alta
          </span>
        )}
        {job.due_date && (
          <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-md border ${isLate ? 'bg-red-500/10 text-red-400 border-red-500/20' : 'bg-white/5 text-gray-300 border-white/5'}`}>
            <Calendar className="h-3 w-3" /> {formatShortMD(job.due_date)}
          </span>
        )}
      </div>

      <div className="pt-3 border-t border-white/5">
        {isDesigner ? (
          <div className="w-full">
            {job.estado === 'Por hacer' && (
              <button onClick={() => onMove('En diseño')} className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg transition-colors">
                Comenzar a diseñar
              </button>
            )}
            {job.estado === 'En diseño' && (
              <button onClick={() => onMove('En revisión')} className="w-full py-2 bg-yellow-600 hover:bg-yellow-500 text-white text-xs font-semibold rounded-lg transition-colors">
                Enviar a revisión
              </button>
            )}
            {job.estado === 'En revisión' && (
              <div className="w-full py-2 bg-white/5 text-center text-xs text-gray-400 font-medium rounded-lg border border-white/5 flex items-center justify-center gap-2">
                <Clock className="h-3 w-3" /> Esperando revisión
              </div>
            )}
            {job.estado === 'Entregado' && (
              <div className="w-full py-2 bg-green-500/10 text-center text-xs text-green-400 font-medium rounded-lg border border-green-500/20 flex items-center justify-center gap-2">
                <CheckCircle2 className="h-3 w-3" /> Entregado
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <button onClick={() => onMove(JOB_STAGES[colIndex - 1])} disabled={colIndex === 0} className="p-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-gray-400 disabled:opacity-30 transition-colors"><ArrowLeft className="h-4 w-4" /></button>
            <span className="text-[10px] text-gray-500 font-medium uppercase tracking-wider">{col}</span>
            <button onClick={() => onMove(JOB_STAGES[colIndex + 1])} disabled={colIndex === JOB_STAGES.length - 1} className="p-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-gray-400 disabled:opacity-30 transition-colors"><ArrowRight className="h-4 w-4" /></button>
          </div>
        )}
      </div>
    </div>
  );
}
