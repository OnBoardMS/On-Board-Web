"use client";

import { useEffect, useState, useRef } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { Camera, Save, Lock, AtSign, Mail } from "lucide-react";

export default function ProfilePage() {
  const supabase = createClient();
  const { refreshProfile } = useSession();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  // Estados del perfil
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [email, setEmail] = useState("");

  // Estados de contraseña
  const [newPassword, setNewPassword] = useState("");
  const [isChangingPass, setIsChangingPass] = useState(false);

  const [toast, setToast] = useState<{ message: string, type: "success" | "error" } | null>(null);

  useEffect(() => {
    const getProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setEmail(user.email || "");
        const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
        if (data) {
          setFirstName(data.first_name || "");
          setLastName(data.last_name || "");
          setUsername(data.username || "");
          setAvatarUrl(data.avatar_url || "");
        }
      }
      setLoading(false);
    };
    getProfile();
  }, [supabase]);

  const handleUploadAvatar = async (event: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploading(true);
      if (!event.target.files || event.target.files.length === 0) return;

      const file = event.target.files[0];
      const fileExt = file.name.split('.').pop();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.');
      // Carpeta con el id del usuario: Storage solo deja subir a la carpeta propia (sql/t7_paso2_storage_permisos.sql)
      const fileName = `${user.id}/${Math.random()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage.from('avatars').upload(fileName, file, { upsert: true });
      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from('avatars').getPublicUrl(fileName);
      setAvatarUrl(data.publicUrl);
      
      // Guardar en la tabla inmediatamente
      await supabase.from("profiles").update({ avatar_url: data.publicUrl }).eq("id", user.id);
      await refreshProfile(); // actualiza el Navbar al instante
      
      setToast({ message: "Foto de perfil actualizada", type: "success" });
    } catch (error: any) {
      setToast({ message: error.message, type: "error" });
    } finally {
      setUploading(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    
    if (user) {
      const { error } = await supabase.from("profiles").update({
        first_name: firstName,
        last_name: lastName,
        username: username
      }).eq("id", user.id);

      if (error) {
        setToast({ message: "Error al actualizar: " + error.message, type: "error" });
      } else {
        await refreshProfile(); // actualiza el Navbar al instante
        setToast({ message: "Perfil actualizado correctamente", type: "success" });
      }
    }
    setIsSaving(false);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setToast({ message: "La contraseña debe tener al menos 6 caracteres", type: "error" });
      return;
    }
    
    setIsChangingPass(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    
    if (error) {
      setToast({ message: error.message, type: "error" });
    } else {
      setToast({ message: "Contraseña actualizada con éxito", type: "success" });
      setNewPassword("");
    }
    setIsChangingPass(false);
  };

  if (loading) return (
    <>
      <PanelNavbar title="Mi Perfil" />
      <div className="px-4 pt-8 pb-24 md:px-10 md:py-10 max-w-4xl mx-auto w-full space-y-6">
        <div className="h-[340px] rounded-2xl bg-panel-surface shadow-card animate-pulse" />
        <div className="h-[220px] rounded-2xl bg-panel-surface shadow-card animate-pulse" />
      </div>
    </>
  );

  const initial = (firstName || username || email || '?').charAt(0).toUpperCase();

  return (
    <>
      <PanelNavbar title="Mi Perfil" />

      <div className="px-4 pt-8 pb-24 md:px-10 md:py-10 max-w-4xl mx-auto w-full space-y-6">

        {/* SECCIÓN 1: DATOS PERSONALES */}
        <section className="panel-card p-6 md:p-8">
          <h2 className="font-display text-xl font-bold tracking-[-0.01em] text-brand-cream mb-6">Información Personal</h2>
          

          <div className="flex flex-col md:flex-row gap-8">

            {/* Foto de perfil */}
            <div className="flex flex-col items-center gap-3 md:pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                aria-label="Cambiar foto de perfil"
                className="relative group w-32 h-32 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/70 focus-visible:ring-offset-4 focus-visible:ring-offset-panel-surface"
              >
                <span className="absolute inset-0 rounded-full overflow-hidden bg-panel-raised ring-1 ring-panel-line2 flex items-center justify-center">
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-display text-4xl font-bold text-blue-400">{initial}</span>
                  )}
                  <span className="absolute inset-0 flex items-center justify-center bg-panel-bg/55 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                    <Camera className="h-7 w-7 text-brand-cream" />
                  </span>
                  {uploading && (
                    <span className="absolute inset-0 flex items-center justify-center bg-panel-bg/75">
                      <span className="text-xs font-medium text-brand-cream">Subiendo...</span>
                    </span>
                  )}
                </span>
                <span className="absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-full bg-blue-500 text-white shadow-cta ring-4 ring-panel-surface">
                  <Camera className="h-4 w-4" />
                </span>
              </button>
              <input type="file" accept="image/*" ref={fileInputRef} onChange={handleUploadAvatar} className="hidden" />
              <p className="text-xs text-panel-dim text-center">Clic para cambiar foto</p>
            </div>

            {/* Formulario */}
            <form onSubmit={handleUpdateProfile} className="flex-1 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="panel-label">Nombre</label>
                  <input required type="text" value={firstName} onChange={e => setFirstName(e.target.value)} className="panel-input" />
                </div>
                <div>
                  <label className="panel-label">Apellido</label>
                  <input required type="text" value={lastName} onChange={e => setLastName(e.target.value)} className="panel-input" />
                </div>
              </div>

              <div>
                <label className="panel-label">Nombre de Usuario</label>
                <div className="relative">
                  <AtSign className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
                  <input required type="text" value={username} onChange={e => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))} className="panel-input pl-11" />
                </div>
              </div>

              <div>
                <label className="panel-label">Correo (No editable)</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
                  <input disabled type="email" value={email} className="panel-input pl-11 bg-white/[0.02] text-panel-muted cursor-not-allowed disabled:opacity-100" />
                </div>
              </div>

              <div className="pt-2">
                <button disabled={isSaving} type="submit" className="panel-btn-primary w-full sm:w-auto px-6">
                  <Save className="h-4 w-4" /> {isSaving ? "Guardando..." : "Guardar Datos"}
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* SECCIÓN 2: CONTRASEÑA */}
        <section className="panel-card p-6 md:p-8">
          <h2 className="font-display text-xl font-bold tracking-[-0.01em] text-brand-cream">Seguridad</h2>
          <p className="mt-1 mb-6 text-sm text-panel-muted">Usa al menos 6 caracteres.</p>

          <form onSubmit={handleUpdatePassword} className="max-w-md space-y-4">
            <div>
              <label className="panel-label">Nueva Contraseña</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
                <input required type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="••••••••" className="panel-input pl-11" />
              </div>
            </div>

            <button disabled={isChangingPass} type="submit" className="panel-btn-secondary w-full sm:w-auto px-6">
              {isChangingPass ? "Actualizando..." : "Cambiar Contraseña"}
            </button>
          </form>
        </section>

      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
