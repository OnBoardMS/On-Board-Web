"use client";

import PreviewImage from "@/components/PreviewImage";
import { LONG_CACHE_SECONDS } from "@/utils/imageResize";
import { uploadPreview } from "@/utils/storagePreview";
import { useEffect, useState, useRef } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { Camera, Save, Lock, AtSign, Mail } from "lucide-react";
import { usePanelT } from "@/hooks/usePanelT";
import PushSettings from "@/components/PushSettings";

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
  const { t } = usePanelT();
  const P = t.profile;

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

      // La foto se sube tal cual; aparte, una copia liviana para mostrarla en el panel (utils/storagePreview.ts)
      const file = event.target.files[0];
      const fileExt = file.name.split('.').pop();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error(P.sessionExpired);
      // Carpeta con el id del usuario: Storage solo deja subir a la carpeta propia (sql/t7_paso2_storage_permisos.sql)
      const fileName = `${user.id}/${Math.random()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage.from('avatars').upload(fileName, file, { upsert: true, cacheControl: LONG_CACHE_SECONDS, contentType: file.type || undefined });
      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from('avatars').getPublicUrl(fileName);
      await uploadPreview(supabase, data.publicUrl, file);
      setAvatarUrl(data.publicUrl);
      
      // Guardar en la tabla inmediatamente
      await supabase.from("profiles").update({ avatar_url: data.publicUrl }).eq("id", user.id);
      await refreshProfile(); // actualiza el Navbar al instante
      
      setToast({ message: P.photoUpdated, type: "success" });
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
        setToast({ message: P.updateError + error.message, type: "error" });
      } else {
        await refreshProfile(); // actualiza el Navbar al instante
        setToast({ message: P.updated, type: "success" });
      }
    }
    setIsSaving(false);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setToast({ message: P.passwordShort, type: "error" });
      return;
    }
    
    setIsChangingPass(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    
    if (error) {
      setToast({ message: error.message, type: "error" });
    } else {
      setToast({ message: P.passwordUpdated, type: "success" });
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
          <h2 className="font-display text-xl font-bold tracking-[-0.01em] text-brand-cream mb-6">{P.personalInfo}</h2>
          

          <div className="flex flex-col md:flex-row gap-8">

            {/* Foto de perfil */}
            <div className="flex flex-col items-center gap-3 md:pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                aria-label={P.changePhoto}
                className="relative group w-32 h-32 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/70 focus-visible:ring-offset-4 focus-visible:ring-offset-panel-surface"
              >
                <span className="absolute inset-0 rounded-full overflow-hidden bg-panel-raised ring-1 ring-panel-line2 flex items-center justify-center">
                  {avatarUrl ? (
                    <PreviewImage src={avatarUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-display text-4xl font-bold text-blue-400">{initial}</span>
                  )}
                  <span className="absolute inset-0 flex items-center justify-center bg-panel-bg/55 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                    <Camera className="h-7 w-7 text-brand-cream" />
                  </span>
                  {uploading && (
                    <span className="absolute inset-0 flex items-center justify-center bg-panel-bg/75">
                      <span className="text-xs font-medium text-brand-cream">{P.uploading}</span>
                    </span>
                  )}
                </span>
                <span className="absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-full bg-blue-500 text-white shadow-cta ring-4 ring-panel-surface">
                  <Camera className="h-4 w-4" />
                </span>
              </button>
              <input type="file" accept="image/*" ref={fileInputRef} onChange={handleUploadAvatar} className="hidden" />
              <p className="text-xs text-panel-dim text-center">{P.clickToChange}</p>
            </div>

            {/* Formulario */}
            <form onSubmit={handleUpdateProfile} className="flex-1 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="panel-label">{t.users.firstName}</label>
                  <input required type="text" value={firstName} onChange={e => setFirstName(e.target.value)} className="panel-input" />
                </div>
                <div>
                  <label className="panel-label">{t.users.lastName}</label>
                  <input required type="text" value={lastName} onChange={e => setLastName(e.target.value)} className="panel-input" />
                </div>
              </div>

              <div>
                <label className="panel-label">{t.users.username}</label>
                <div className="relative">
                  <AtSign className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
                  <input required type="text" value={username} onChange={e => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))} className="panel-input pl-11" />
                </div>
              </div>

              <div>
                <label className="panel-label">{P.emailReadOnly}</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
                  <input disabled type="email" value={email} className="panel-input pl-11 bg-white/[0.02] text-panel-muted cursor-not-allowed disabled:opacity-100" />
                </div>
              </div>

              <div className="pt-2">
                <button disabled={isSaving} type="submit" className="panel-btn-primary w-full sm:w-auto px-6">
                  <Save className="h-4 w-4" /> {isSaving ? t.common.saving : P.saveData}
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* SECCIÓN 2: CONTRASEÑA */}
        <section className="panel-card p-6 md:p-8">
          <h2 className="font-display text-xl font-bold tracking-[-0.01em] text-brand-cream">{P.security}</h2>
          <p className="mt-1 mb-6 text-sm text-panel-muted">{P.securityHint}</p>

          <form onSubmit={handleUpdatePassword} className="max-w-md space-y-4">
            <div>
              <label className="panel-label">{P.newPassword}</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
                <input required type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="••••••••" className="panel-input pl-11" />
              </div>
            </div>

            <button disabled={isChangingPass} type="submit" className="panel-btn-secondary w-full sm:w-auto px-6">
              {isChangingPass ? P.updating : P.changePassword}
            </button>
          </form>
        </section>

        {/* SECCIÓN 3: NOTIFICACIONES PUSH (por dispositivo) */}
        <PushSettings onToast={setToast} />

      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
