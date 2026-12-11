// app/panel/users/page.tsx
"use client";

import { useEffect, useState, useRef } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { Plus, X, Mail, Shield, User, Lock, Pencil, AtSign, Camera } from "lucide-react";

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
  const [uploading, setUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [toast, setToast] = useState<{ message: string, type: "success" | "error" } | null>(null);

  useEffect(() => {
    fetchProfiles();
  }, []);

  const fetchProfiles = async () => {
    const { data } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
    if (data) setUsers(data);
    setLoading(false);
  };

  const openCreateModal = () => {
    setEditingUser(null);
    setFirstName(""); setLastName(""); setUsername(""); setEmail(""); setPassword(""); setRole("designer"); setAvatarUrl("");
    setIsModalOpen(true);
  };

  const openEditModal = (user: any) => {
    setEditingUser(user);
    setFirstName(user.first_name || ""); setLastName(user.last_name || ""); setUsername(user.username || ""); setEmail(user.email || ""); setRole(user.role || "designer"); setAvatarUrl(user.avatar_url || "");
    setIsModalOpen(true);
  };

  const handleUploadAvatar = async (event: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploading(true);
      if (!event.target.files || event.target.files.length === 0) throw new Error("Debes seleccionar una imagen.");

      const file = event.target.files[0];
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;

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
    const payload = isEditing 
      ? { userId: editingUser.id, email, role, firstName, lastName, username, avatarUrl }
      : { email, password, role, firstName, lastName, username, avatarUrl };

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const text = await response.text();
      let result;
      
      try {
        result = JSON.parse(text);
      } catch (err) {
        setToast({ message: "Error crítico del servidor.", type: "error" });
        setIsSaving(false);
        return;
      }

      if (!response.ok) {
        setToast({ message: result.error || "Ocurrió un error", type: "error" });
      } else {
        setToast({ message: isEditing ? "Usuario actualizado" : "Usuario creado con éxito", type: "success" });
        setIsModalOpen(false);
        fetchProfiles();
      }
    } catch (error) {
      setToast({ message: "Error de conexión.", type: "error" });
    } finally {
      setIsSaving(false);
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
                  <th className="px-6 py-4 text-sm font-medium text-gray-400 select-none">Usuario</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400 select-none">Contacto</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400 select-none">Rol</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400 text-right select-none">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {/* 👇 SKELETON LOADER PARA USUARIOS */}
                {loading && users.length === 0 ? (
                  [1, 2, 3, 4, 5].map((i) => (
                    <tr key={i} className="border-b border-white/5 animate-pulse">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-white/5"></div>
                          <div>
                            <div className="w-32 h-4 bg-white/5 rounded-md mb-2"></div>
                            <div className="w-20 h-3 bg-white/5 rounded-md"></div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="w-40 h-4 bg-white/5 rounded-md"></div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="w-24 h-6 bg-white/5 rounded-full"></div>
                      </td>
                      <td className="px-6 py-4 flex justify-end">
                        <div className="w-8 h-8 bg-white/5 rounded-lg"></div>
                      </td>
                    </tr>
                  ))
                ) : (
                  users.map((user) => (
                    <tr key={user.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {user.avatar_url ? (
                            <img src={user.avatar_url} alt="Avatar" className="h-10 w-10 rounded-full object-cover border border-white/10" />
                          ) : (
                            <div className="h-10 w-10 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-400 font-bold text-lg border border-white/10">
                              {user.first_name?.[0] || <User className="h-5 w-5" />}
                            </div>
                          )}
                          <div>
                            <p className="text-brand-cream font-medium">{user.first_name} {user.last_name}</p>
                            <p className="text-sm text-gray-500 flex items-center gap-1 select-none"><AtSign className="h-3 w-3"/> {user.username || "sin_usuario"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-300 text-sm select-none">{user.email}</td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white/5 text-gray-300 border border-white/10 capitalize select-none">
                          <Shield className="h-3 w-3" /> {user.role}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button onClick={() => openEditModal(user)} className="text-gray-400 hover:text-blue-400 p-2 transition-colors">
                          <Pencil className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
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
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="relative group cursor-pointer w-24 h-24 rounded-full border-2 border-dashed border-white/20 hover:border-blue-500 transition-colors flex items-center justify-center overflow-hidden bg-[#070a12]"
                >
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <Camera className="h-8 w-8 text-gray-500 group-hover:text-blue-500 transition-colors" />
                  )}
                  {uploading && <div className="absolute inset-0 bg-black/60 flex items-center justify-center"><span className="text-xs text-white">Subiendo...</span></div>}
                </div>
                <input type="file" accept="image/*" ref={fileInputRef} onChange={handleUploadAvatar} className="hidden" />
                <p className="text-xs text-gray-500 mt-2 select-none">Haz clic para subir una foto</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1 select-none">Nombre</label>
                  <input required type="text" value={firstName} onChange={e => setFirstName(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1 select-none">Apellido</label>
                  <input required type="text" value={lastName} onChange={e => setLastName(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                </div>
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1 select-none">Nombre de Usuario</label>
                <div className="relative">
                  <AtSign className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                  <input required type="text" value={username} onChange={e => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))} className="w-full bg-[#070a12] border border-white/10 rounded-xl pl-11 pr-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                </div>
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1 select-none">Correo Electrónico</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                  <input required type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl pl-11 pr-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                </div>
              </div>

              {!editingUser && (
                <div>
                  <label className="block text-sm text-gray-400 mb-1 select-none">Contraseña Temporal</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                    <input required type="text" value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl pl-11 pr-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm text-gray-400 mb-1 select-none">Rol</label>
                <select value={role} onChange={e => setRole(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500">
                  <option value="admin">Administrador</option>
                  <option value="supervisor">Supervisor</option>
                  <option value="designer">Diseñador</option>
                  <option value="community">Community Manager</option>
                </select>
              </div>

              <button disabled={isSaving || uploading} type="submit" className="w-full mt-6 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-4 rounded-xl transition-colors disabled:opacity-50">
                {isSaving ? "Guardando..." : (editingUser ? "Guardar Cambios" : "Crear Usuario")}
              </button>
            </form>
          </div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}