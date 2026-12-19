"use client";

import { useEffect, useState, useRef } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { Camera, Save, Lock, User, AtSign } from "lucide-react";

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

  if (loading) return <div className="h-screen bg-[#070a12] flex items-center justify-center text-brand-cream">Cargando...</div>;

  return (
    <div className="flex h-screen bg-[#070a12] overflow-hidden">

      <main className="flex-1 flex flex-col h-full overflow-y-auto">
        <PanelNavbar title="Mi Perfil" />

        <div className="p-8 max-w-4xl mx-auto w-full space-y-8">
          
          {/* SECCIÓN 1: DATOS PERSONALES */}
          <div className="bg-[#19212f] rounded-3xl p-8 border border-white/5 shadow-lg">
            <h2 className="text-xl font-display font-semibold text-brand-cream mb-6">Información Personal</h2>
            
            <div className="flex flex-col md:flex-row gap-8">
              
              {/* Foto de perfil */}
              <div className="flex flex-col items-center gap-3">
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="relative group cursor-pointer w-32 h-32 rounded-full border-2 border-dashed border-white/20 hover:border-blue-500 transition-colors flex items-center justify-center overflow-hidden bg-[#070a12]"
                >
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <Camera className="h-10 w-10 text-gray-500 group-hover:text-blue-500 transition-colors" />
                  )}
                  {uploading && <div className="absolute inset-0 bg-black/60 flex items-center justify-center"><span className="text-xs text-white">Subiendo...</span></div>}
                </div>
                <input type="file" accept="image/*" ref={fileInputRef} onChange={handleUploadAvatar} className="hidden" />
                <p className="text-xs text-gray-500 text-center">Clic para cambiar foto</p>
              </div>

              {/* Formulario */}
              <form onSubmit={handleUpdateProfile} className="flex-1 space-y-4">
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
                  <label className="block text-sm text-gray-400 mb-1">Correo (No editable)</label>
                  <input disabled type="email" value={email} className="w-full bg-[#070a12]/50 border border-white/5 rounded-xl px-4 py-3 text-sm text-gray-500 cursor-not-allowed" />
                </div>

                <button disabled={isSaving} type="submit" className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3 px-6 rounded-xl transition-colors disabled:opacity-50">
                  <Save className="h-4 w-4" /> {isSaving ? "Guardando..." : "Guardar Datos"}
                </button>
              </form>
            </div>
          </div>

          {/* SECCIÓN 2: CONTRASEÑA */}
          <div className="bg-[#19212f] rounded-3xl p-8 border border-white/5 shadow-lg">
            <h2 className="text-xl font-display font-semibold text-brand-cream mb-6">Seguridad</h2>
            
            <form onSubmit={handleUpdatePassword} className="max-w-md space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1">Nueva Contraseña</label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                  <input required type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="••••••••" className="w-full bg-[#070a12] border border-white/10 rounded-xl pl-11 pr-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                </div>
              </div>
              
              <button disabled={isChangingPass} type="submit" className="bg-white/10 hover:bg-white/20 text-white font-semibold py-3 px-6 rounded-xl transition-colors disabled:opacity-50">
                {isChangingPass ? "Actualizando..." : "Cambiar Contraseña"}
              </button>
            </form>
          </div>

        </div>
      </main>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}