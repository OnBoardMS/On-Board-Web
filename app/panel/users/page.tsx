// app/panel/users/page.tsx
"use client";

import PreviewImage from "@/components/PreviewImage";
import { LONG_CACHE_SECONDS } from "@/utils/imageResize";
import { uploadPreview } from "@/utils/storagePreview";
import { useEffect, useState, useRef } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useRealtimeRefetch } from "@/hooks/useRealtimeRefetch";
import { sameProfileIgnoringPresence } from "@/utils/profileDiff";
import { Plus, X, Mail, Shield, User, Lock, Pencil, AtSign, Camera, Trash2, AlertTriangle } from "lucide-react";
import { usePanelT } from "@/hooks/usePanelT";

const ROLE_OPTIONS = [
  { value: 'developer', label: 'Desarrollador' },
  { value: 'admin', label: 'Administrador' },
  { value: 'supervisor', label: 'Supervisor' },
  { value: 'community', label: 'Community Manager' },
  { value: 'filmmaker', label: 'Filmmaker' },
  { value: 'designer', label: 'Diseñador' },
];

const COLOR_PALETTE = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6',
  '#ec4899', '#06b6d4', '#f97316', '#84cc16', '#6366f1',
];

export default function UsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editingUser, setEditingUser] = useState<any>(null);
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("designer");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [color, setColor] = useState("#3b82f6");
  const [uploading, setUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string, type: "success" | "error" } | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const { t } = usePanelT();
  const U = t.users;
  const roleName = (r: string) => (t.roles as Record<string, string>)[r] || r;

  useEffect(() => { fetchProfiles(); }, []);

  const fetchProfiles = async () => {
    const { data } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
    if (data) setUsers(data);
    setLoading(false);
  };

  // Tiempo real: altas, cambios y bajas de usuarios aparecen sin recargar.
  // Los latidos de "last_seen_at" se ignoran (no provocan re-render).
  useRealtimeRefetch("profiles", [{ table: "profiles" }], (change) => {
    if (change.eventType === "DELETE") {
      setUsers(prev => prev.filter(u => u.id !== change.old.id));
      return;
    }
    const row = change.new;
    setUsers(prev => {
      const current = prev.find(u => u.id === row.id);
      if (current && sameProfileIgnoringPresence(current, row)) return prev;
      return [...prev.filter(u => u.id !== row.id), row].sort((a, b) =>
        String(b.created_at ?? "").localeCompare(String(a.created_at ?? ""))
      );
    });
  }, 0);

  const openCreateModal = () => {
    setEditingUser(null);
    setFirstName(""); setLastName(""); setUsername(""); setEmail(""); setPassword("");
    setRole("designer"); setAvatarUrl(""); setColor("#3b82f6");
    setIsModalOpen(true);
  };

  const openEditModal = (user: any) => {
    setEditingUser(user);
    setFirstName(user.first_name || ""); setLastName(user.last_name || "");
    setUsername(user.username || ""); setEmail(user.email || "");
    setPassword("");
    setRole(user.role || "designer"); setAvatarUrl(user.avatar_url || "");
    setColor(user.color || "#3b82f6");
    setIsModalOpen(true);
  };

  const handleUploadAvatar = async (event: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploading(true);
      if (!event.target.files || event.target.files.length === 0) throw new Error(U.pickImage);
      // La foto se sube tal cual; aparte, una copia liviana para mostrarla en el panel (utils/storagePreview.ts)
      const file = event.target.files[0];
      const fileExt = file.name.split('.').pop();
      // Carpeta del usuario editado (o "nuevos" si aún no existe); Storage solo deja a developer/admin/supervisor subir fuera de su carpeta
      const fileName = `${editingUser?.id ?? 'nuevos'}/${Math.random()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage.from('avatars').upload(fileName, file, { upsert: true, cacheControl: LONG_CACHE_SECONDS, contentType: file.type || undefined });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from('avatars').getPublicUrl(fileName);
      await uploadPreview(supabase, data.publicUrl, file);
      setAvatarUrl(data.publicUrl);
      setToast({ message: U.photoReady, type: "success" });
    } catch (error: any) {
      setToast({ message: error.message, type: "error" });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    const isEditing = !!editingUser;
    const url = isEditing ? '/api/users/update' : '/api/users/create';
    const payload: any = isEditing
      ? { userId: editingUser.id, email, role, firstName, lastName, username, avatarUrl, color }
      : { email, password, role, firstName, lastName, username, avatarUrl, color };

    if (isEditing && password.trim().length >= 6) {
      payload.password = password;
    }

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const text = await response.text();
      let result;
      try { result = JSON.parse(text); }
      catch { setToast({ message: U.serverError, type: "error" }); setIsSaving(false); return; }

      if (!response.ok) setToast({ message: result.error || U.genericError, type: "error" });
      else {
        setToast({ message: isEditing ? U.updated : U.created, type: "success" });
        setIsModalOpen(false);
        fetchProfiles();
      }
    } catch {
      setToast({ message: U.connectionError, type: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await fetch('/api/users/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: deleteTarget.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ message: data.error || U.deleteError, type: 'error' });
      } else {
        setToast({ message: U.deleted, type: 'success' });
        setDeleteTarget(null);
        fetchProfiles();
      }
    } catch {
      setToast({ message: U.connectionError, type: 'error' });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <PanelNavbar title="Gestión de Usuarios" />
      
      <div className="px-4 pt-8 pb-24 md:px-10 md:py-10 max-w-[1180px] mx-auto w-full">
        <div className="flex justify-end mb-6">
          <button onClick={openCreateModal} className="panel-btn-primary w-full md:w-auto">
            <Plus className="h-4 w-4" /> {U.newUser}
          </button>
        </div>

        {/* Celular: tarjetas */}
        <div className="md:hidden space-y-3">
          {loading && users.length === 0 ? (
            [1, 2, 3].map(i => <div key={i} className="h-24 rounded-2xl bg-panel-surface shadow-card animate-pulse" />)
          ) : (
            users.map(user => {
              const roleLabel = roleName(user.role);
              return (
                <div key={user.id} className="panel-card p-4">
                  <div className="flex items-center gap-3">
                    <div className="relative shrink-0">
                              {user.avatar_url ? (
                                <PreviewImage src={user.avatar_url} alt="Avatar" className="h-11 w-11 rounded-full object-cover ring-1 ring-panel-line2" />
                              ) : (
                                <div className="h-11 w-11 rounded-full bg-blue-500/[0.12] flex items-center justify-center text-blue-400 font-display font-bold text-base ring-1 ring-blue-400/20">
                                  {user.first_name?.[0] || <User className="h-5 w-5" />}
                                </div>
                              )}
                              <div 
                                className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-panel-surface"
                                style={{ backgroundColor: user.color || '#3b82f6' }}
                                title={U.idColor}
                              />
                            </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-[16px] font-bold text-brand-cream truncate">{user.first_name} {user.last_name}</p>
                      <p className="text-[12.5px] text-panel-dim flex items-center gap-1 truncate select-none"><AtSign className="h-3 w-3 shrink-0"/> {user.username || U.noUsername}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-[13px] text-brand-cream/85 truncate">{user.email}</p>
                  <div className="mt-3 pt-3 border-t border-panel-line flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/[0.06] text-brand-cream/85 ring-1 ring-panel-line">
                            <Shield className="h-3 w-3 text-blue-400" /> {roleLabel}
                          </span>
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEditModal(user)} aria-label={U.editAria} className="panel-icon-btn h-9 w-9 hover:text-blue-400"><Pencil className="h-4 w-4" /></button>
                      <button onClick={() => setDeleteTarget({ id: user.id, name: `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email })} aria-label={U.deleteAria} className="panel-icon-btn h-9 w-9 hover:text-state-danger"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Computadora: tabla */}
        <div className="hidden md:block bg-panel-surface rounded-2xl shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-panel-line2">
                  <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted">{U.user}</th>
                  <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted">{U.contact}</th>
                  <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted">{U.role}</th>
                  <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted text-right">{U.actions}</th>
                </tr>
              </thead>
              <tbody>
                {loading && users.length === 0 ? (
                  [1, 2, 3].map(i => (
                    <tr key={i} className="animate-pulse border-b border-panel-line">
                      <td colSpan={4} className="px-6 py-4"><div className="h-6 bg-white/[0.04] rounded-md"></div></td>
                    </tr>
                  ))
                ) : (
                  users.map(user => {
                    const roleLabel = roleName(user.role);
                    return (
                      <tr key={user.id} className="border-b border-panel-line last:border-0 hover:bg-white/[0.025] transition-colors group">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="relative shrink-0">
                              {user.avatar_url ? (
                                <PreviewImage src={user.avatar_url} alt="Avatar" className="h-10 w-10 rounded-full object-cover ring-1 ring-panel-line2" />
                              ) : (
                                <div className="h-10 w-10 rounded-full bg-blue-500/[0.12] flex items-center justify-center text-blue-400 font-display font-bold text-base ring-1 ring-blue-400/20">
                                  {user.first_name?.[0] || <User className="h-5 w-5" />}
                                </div>
                              )}
                              <div 
                                className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-panel-surface"
                                style={{ backgroundColor: user.color || '#3b82f6' }}
                                title={U.idColor}
                              />
                            </div>
                            <div>
                              <p className="text-brand-cream font-semibold">{user.first_name} {user.last_name}</p>
                              <p className="text-[13px] text-panel-dim flex items-center gap-1 select-none"><AtSign className="h-3 w-3"/> {user.username || U.noUsername}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-brand-cream/85 text-sm">{user.email}</td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/[0.06] text-brand-cream/85 ring-1 ring-panel-line">
                            <Shield className="h-3 w-3 text-blue-400" /> {roleLabel}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button onClick={() => openEditModal(user)} aria-label={U.editAria} className="panel-icon-btn hover:text-blue-400" title={U.edit}>
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget({ id: user.id, name: `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email })}
                              aria-label={U.deleteAria} className="panel-icon-btn hover:text-state-danger"
                              title={U.deleteAria}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {isModalOpen && (
        <div className="panel-overlay z-50">
          <div className="panel-modal w-full max-w-lg p-6 sm:p-8 relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setIsModalOpen(false)} aria-label={t.common.close} className="panel-icon-btn absolute top-5 right-5"><X className="h-5 w-5" /></button>
            <h2 className="text-2xl font-display font-bold tracking-[-0.02em] text-brand-cream mb-6">
              {editingUser ? U.editTitle : U.createTitle}
            </h2>

            <form onSubmit={handleSave} className="space-y-5">
              <div className="flex flex-col items-center justify-center mb-6">
                <div onClick={() => fileInputRef.current?.click()} className="relative group cursor-pointer w-24 h-24 rounded-full border border-dashed border-panel-line2 hover:border-blue-400/70 transition-colors flex items-center justify-center overflow-hidden bg-panel-bg">
                  {avatarUrl ? <PreviewImage src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" /> : <Camera className="h-7 w-7 text-panel-dim group-hover:text-blue-400 transition-colors" />}
                  {uploading && <div className="absolute inset-0 bg-panel-bg/75 flex items-center justify-center"><span className="text-xs font-medium text-white">{U.uploading}</span></div>}
                </div>
                <input type="file" accept="image/*" ref={fileInputRef} onChange={handleUploadAvatar} className="hidden" />
                <p className="text-xs text-panel-dim mt-2.5">{U.clickToUpload}</p>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-5">
                <div>
                  <label className="panel-label">{U.firstName}</label>
                  <input required type="text" value={firstName} onChange={e => setFirstName(e.target.value)} className="panel-input" />
                </div>
                <div>
                  <label className="panel-label">{U.lastName}</label>
                  <input required type="text" value={lastName} onChange={e => setLastName(e.target.value)} className="panel-input" />
                </div>
              </div>

              <div>
                <label className="panel-label">{U.username}</label>
                <div className="relative">
                  <AtSign className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
                  <input required type="text" value={username} onChange={e => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))} className="panel-input pl-11" />
                </div>
              </div>

              <div>
                <label className="panel-label">{U.email}</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
                  <input required type="email" value={email} onChange={e => setEmail(e.target.value)} className="panel-input pl-11" />
                </div>
              </div>

              <div>
                <label className="panel-label">
                  {editingUser ? U.newPassword : U.password}
                </label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
                  <input
                    required={!editingUser}
                    type="text"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder={editingUser ? "••••••••" : ""}
                    className="panel-input pl-11"
                  />
                </div>
                {editingUser && <p className="text-xs text-panel-dim mt-2">{U.passwordHint}</p>}
              </div>

              <div>
                <label className="panel-label">{U.role}</label>
                <select value={role} onChange={e => setRole(e.target.value)} className="panel-input">
                  {ROLE_OPTIONS.map(r => (
                    <option key={r.value} value={r.value}>{roleName(r.value)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="panel-label">{U.idColor}</label>
                <p className="text-xs text-panel-dim -mt-1 mb-3">{U.colorHint}</p>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PALETTE.map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      aria-label={`Color ${c}`} aria-pressed={color === c}
                      className={`w-9 h-9 rounded-full transition-[transform,box-shadow] duration-150 flex items-center justify-center ${
                        color === c ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-panel-raised' : 'ring-1 ring-white/15 hover:ring-white/40'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <button disabled={isSaving || uploading} type="submit" className="panel-btn-primary w-full mt-2 py-3.5">
                {isSaving ? t.common.saving : (editingUser ? U.saveChanges : U.createUser)}
              </button>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="panel-overlay z-[70]">
          <div className="panel-modal w-full max-w-md p-7 text-center">
            <div className="w-14 h-14 bg-state-danger/[0.12] rounded-2xl ring-1 ring-state-danger/25 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="h-6 w-6 text-state-danger" />
            </div>
            <h3 className="text-xl font-display font-bold tracking-[-0.01em] text-brand-cream mb-2">{U.deleteTitle}</h3>
            <p className="text-sm text-panel-muted mb-2 [overflow-wrap:anywhere]">
              {U.deleteMsg} <span className="text-brand-cream font-medium">{deleteTarget.name}</span>.
            </p>
            <p className="text-xs text-panel-dim mb-6">{U.deleteHint}</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteTarget(null)} className="panel-btn-secondary flex-1 py-3">{t.common.cancel}</button>
              <button
                onClick={confirmDelete}
                disabled={isDeleting}
                className="panel-btn-danger flex-1 py-3"
              >
                {isDeleting ? t.common.deleting : t.common.yesDelete}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}