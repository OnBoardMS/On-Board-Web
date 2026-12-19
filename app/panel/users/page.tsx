// app/panel/users/page.tsx
"use client";

import { useEffect, useState, useRef } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useRealtimeRefetch } from "@/hooks/useRealtimeRefetch";
import { sameProfileIgnoringPresence } from "@/utils/profileDiff";
import { Plus, X, Mail, Shield, User, Lock, Pencil, AtSign, Camera, Trash2, AlertTriangle } from "lucide-react";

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
      if (!event.target.files || event.target.files.length === 0) throw new Error("Debes seleccionar una imagen.");
      const file = event.target.files[0];
      const fileExt = file.name.split('.').pop();
      // Carpeta del usuario editado (o "nuevos" si aún no existe); Storage solo deja a developer/admin/supervisor subir fuera de su carpeta
      const fileName = `${editingUser?.id ?? 'nuevos'}/${Math.random()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage.from('avatars').upload(fileName, file, { upsert: true });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from('avatars').getPublicUrl(fileName);
      setAvatarUrl(data.publicUrl);
      setToast({ message: "Foto lista para guardar", type: "success" });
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
      catch { setToast({ message: "Error crítico del servidor.", type: "error" }); setIsSaving(false); return; }

      if (!response.ok) setToast({ message: result.error || "Ocurrió un error", type: "error" });
      else {
        setToast({ message: isEditing ? "Usuario actualizado" : "Usuario creado con éxito", type: "success" });
        setIsModalOpen(false);
        fetchProfiles();
      }
    } catch {
      setToast({ message: "Error de conexión.", type: "error" });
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
        setToast({ message: data.error || 'Error al eliminar', type: 'error' });
      } else {
        setToast({ message: 'Usuario eliminado', type: 'success' });
        setDeleteTarget(null);
        fetchProfiles();
      }
    } catch {
      setToast({ message: 'Error de conexión', type: 'error' });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <PanelNavbar title="Gestión de Usuarios" />
      
      <div className="p-8 max-w-6xl mx-auto w-full">
        <div className="flex justify-end mb-6">
          <button onClick={openCreateModal} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors">
            <Plus className="h-4 w-4" /> Nuevo Usuario
          </button>
        </div>

        <div className="bg-[#19212f] rounded-3xl border border-white/5 shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/5 bg-[#0f1520]">
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Usuario</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Contacto</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Rol</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading && users.length === 0 ? (
                  [1, 2, 3].map(i => (
                    <tr key={i} className="animate-pulse border-b border-white/5">
                      <td colSpan={4} className="px-6 py-4"><div className="h-6 bg-white/5 rounded-md"></div></td>
                    </tr>
                  ))
                ) : (
                  users.map(user => {
                    const roleLabel = ROLE_OPTIONS.find(r => r.value === user.role)?.label || user.role;
                    return (
                      <tr key={user.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="relative">
                              {user.avatar_url ? (
                                <img src={user.avatar_url} alt="Avatar" className="h-10 w-10 rounded-full object-cover border border-white/10" />
                              ) : (
                                <div className="h-10 w-10 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-400 font-bold text-lg border border-white/10">
                                  {user.first_name?.[0] || <User className="h-5 w-5" />}
                                </div>
                              )}
                              <div 
                                className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#19212f]"
                                style={{ backgroundColor: user.color || '#3b82f6' }}
                              />
                            </div>
                            <div>
                              <p className="text-brand-cream font-medium">{user.first_name} {user.last_name}</p>
                              <p className="text-sm text-gray-500 flex items-center gap-1 select-none"><AtSign className="h-3 w-3"/> {user.username || "sin_usuario"}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-gray-300 text-sm">{user.email}</td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white/5 text-gray-300 border border-white/10">
                            <Shield className="h-3 w-3" /> {roleLabel}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => openEditModal(user)} className="text-gray-400 hover:text-blue-400 p-2 transition-colors" title="Editar">
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget({ id: user.id, name: `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email })}
                              className="text-gray-400 hover:text-red-400 p-2 transition-colors"
                              title="Eliminar usuario"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[#19212f] w-full max-w-lg rounded-3xl border border-white/10 shadow-2xl p-8 relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setIsModalOpen(false)} className="absolute top-6 right-6 text-gray-400 hover:text-white"><X className="h-5 w-5" /></button>
            <h2 className="text-2xl font-display font-semibold text-brand-cream mb-6">
              {editingUser ? "Editar Usuario" : "Crear Nuevo Usuario"}
            </h2>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex flex-col items-center justify-center mb-6">
                <div onClick={() => fileInputRef.current?.click()} className="relative group cursor-pointer w-24 h-24 rounded-full border-2 border-dashed border-white/20 hover:border-blue-500 transition-colors flex items-center justify-center overflow-hidden bg-[#070a12]">
                  {avatarUrl ? <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" /> : <Camera className="h-8 w-8 text-gray-500 group-hover:text-blue-500 transition-colors" />}
                  {uploading && <div className="absolute inset-0 bg-black/60 flex items-center justify-center"><span className="text-xs text-white">Subiendo...</span></div>}
                </div>
                <input type="file" accept="image/*" ref={fileInputRef} onChange={handleUploadAvatar} className="hidden" />
                <p className="text-xs text-gray-500 mt-2">Haz clic para subir una foto</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Nombre</label>
                  <input required type="text" value={firstName} onChange={e => setFirstName(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Apellido</label>
                  <input required type="text" value={lastName} onChange={e => setLastName(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                </div>
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">Nombre de Usuario</label>
                <div className="relative">
                  <AtSign className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                  <input required type="text" value={username} onChange={e => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))} className="w-full bg-[#070a12] border border-white/10 rounded-xl pl-11 pr-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                </div>
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">Correo Electrónico</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                  <input required type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl pl-11 pr-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                </div>
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">
                  {editingUser ? "Nueva contraseña (dejar vacío para no cambiar)" : "Contraseña"}
                </label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                  <input
                    required={!editingUser}
                    type="text"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder={editingUser ? "••••••••" : ""}
                    className="w-full bg-[#070a12] border border-white/10 rounded-xl pl-11 pr-4 py-3 text-sm text-brand-cream focus:border-blue-500"
                  />
                </div>
                {editingUser && <p className="text-xs text-gray-500 mt-1">Mínimo 6 caracteres si decides cambiarla.</p>}
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">Rol</label>
                <select value={role} onChange={e => setRole(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500">
                  {ROLE_OPTIONS.map(r => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1.5">Color de identificación</label>
                <p className="text-xs text-gray-500 mb-2">Se usa para distinguir visualmente al encargado en el tablero de proyectos.</p>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PALETTE.map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`w-9 h-9 rounded-full border-2 transition-all flex items-center justify-center ${
                        color === c ? 'border-white scale-110 ring-2 ring-white/30' : 'border-white/20 hover:border-white/50'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <button disabled={isSaving || uploading} type="submit" className="w-full mt-6 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-4 rounded-xl transition-colors disabled:opacity-50">
                {isSaving ? "Guardando..." : (editingUser ? "Guardar Cambios" : "Crear Usuario")}
              </button>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[#19212f] w-full max-w-md rounded-3xl border border-white/10 shadow-2xl p-8 text-center">
            <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="h-8 w-8 text-red-500" />
            </div>
            <h3 className="text-xl font-bold text-brand-cream mb-2">¿Eliminar usuario?</h3>
            <p className="text-sm text-gray-400 mb-2">
              Se eliminará permanentemente a <span className="text-brand-cream font-medium">{deleteTarget.name}</span>.
            </p>
            <p className="text-xs text-gray-500 mb-6">El usuario no podrá volver a acceder. Sus datos quedarán vinculados a &quot;Cuenta eliminada&quot; en chats existentes.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-brand-cream text-sm font-medium rounded-xl">Cancelar</button>
              <button
                onClick={confirmDelete}
                disabled={isDeleting}
                className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white text-sm font-medium rounded-xl disabled:opacity-50"
              >
                {isDeleting ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}