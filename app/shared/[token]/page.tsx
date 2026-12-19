// app/shared/[token]/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import { Loader2, Download, FileText, Folder, ChevronRight, AlertTriangle } from "lucide-react";

type SharedData =
  | { type: 'file'; file: any }
  | { type: 'folder'; folder: any; is_root: boolean; root_folder_id: string; files: any[]; subfolders: any[] }
  | { error: string };

export default function SharedPage() {
  const params = useParams();
  const token = String(params.token);

  const [data, setData] = useState<SharedData | null>(null);
  const [loading, setLoading] = useState(true);
  const [breadcrumb, setBreadcrumb] = useState<Array<{ id: string; name: string }>>([]);

  const fetchContent = async (folderId: string | null = null) => {
    setLoading(true);
    // El servidor valida el enlace y devuelve URLs firmadas que caducan con él (el bucket es privado)
    try {
      const qs = folderId ? `?folder=${encodeURIComponent(folderId)}` : '';
      const res = await fetch(`/api/shared/${encodeURIComponent(token)}${qs}`, { cache: 'no-store' });
      setData(res.ok ? ((await res.json()) as SharedData) : { error: 'connection_error' });
    } catch {
      setData({ error: 'connection_error' });
    }
    setLoading(false);
  };

  useEffect(() => { fetchContent(null); }, [token]);

  const openSubfolder = (folder: { id: string; name: string }) => {
    setBreadcrumb(prev => [...prev, { id: folder.id, name: folder.name }]);
    fetchContent(folder.id);
  };

  const navigateToRoot = () => {
    setBreadcrumb([]);
    fetchContent(null);
  };

  const navigateToCrumb = (index: number) => {
    if (index === -1) { navigateToRoot(); return; }
    const target = breadcrumb[index];
    setBreadcrumb(breadcrumb.slice(0, index + 1));
    fetchContent(target.id);
  };

  const handleDownload = (file: { download_url: string | null }) => {
    if (!file.download_url) return;
    // URL firmada con ?download=: se descarga sin salir de la página
    const link = document.createElement('a');
    link.href = file.download_url;
    link.click();
  };

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-[#070a12] flex items-center justify-center">
        <Loader2 className="h-10 w-10 text-blue-500 animate-spin" />
      </div>
    );
  }

  if (!data || 'error' in data) {
    const msg = data && 'error' in data && data.error === 'invalid_or_expired'
      ? 'Este enlace ha expirado o no es válido.'
      : 'No se pudo cargar el contenido.';
    return (
      <div className="min-h-screen bg-[#070a12] flex flex-col items-center justify-center p-6 text-center">
        <AlertTriangle className="h-16 w-16 text-red-400 mb-4" />
        <h1 className="text-2xl font-bold text-brand-cream mb-2">Enlace no disponible</h1>
        <p className="text-gray-400 max-w-md">{msg}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070a12] py-12 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-center mb-8">
          <div className="relative w-48 h-24">
            <Image src="/img/logo-secundario.svg" alt="On Board" fill className="object-contain" />
          </div>
        </div>

        {data.type === 'file' ? (
          <div className="bg-[#19212f] rounded-3xl border border-white/10 p-8 text-center">
            <div className="mb-6">
              {data.file.file_type?.includes('image') && data.file.file_url ? (
                <img src={data.file.file_url} alt={data.file.name} className="max-w-full max-h-[60vh] mx-auto rounded-xl" />
              ) : (
                <FileText className="h-24 w-24 text-gray-500 mx-auto" />
              )}
            </div>
            <h2 className="text-2xl font-bold text-brand-cream mb-2">{data.file.name}</h2>
            <p className="text-sm text-gray-500 mb-6">{(data.file.size / 1024 / 1024).toFixed(2)} MB</p>
            <button
              onClick={() => handleDownload(data.file)}
              className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-xl font-medium"
            >
              <Download className="h-4 w-4" /> Descargar
            </button>
          </div>
        ) : (
          <div className="bg-[#19212f] rounded-3xl border border-white/10 p-8">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-sm mb-6 text-gray-400 flex-wrap">
              <button onClick={navigateToRoot} className="hover:text-white">
                {data.is_root ? data.folder.name : (breadcrumb[0]?.name || data.folder.name)}
              </button>
              {breadcrumb.slice(1).map((crumb, i) => (
                <div key={crumb.id} className="flex items-center gap-2">
                  <ChevronRight className="h-3 w-3" />
                  <button
                    onClick={() => navigateToCrumb(i + 1)}
                    className={`hover:text-white ${i === breadcrumb.length - 2 ? 'text-brand-cream' : ''}`}
                  >
                    {crumb.name}
                  </button>
                </div>
              ))}
            </div>

            {data.is_root && (
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-brand-cream mb-2">{data.folder.name}</h1>
                <p className="text-sm text-gray-500">Carpeta compartida</p>
              </div>
            )}

            {data.subfolders.length > 0 && (
              <div className="mb-8">
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Carpetas</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {data.subfolders.map((sub: any) => (
                    <button
                      key={sub.id}
                      onClick={() => openSubfolder(sub)}
                      className="bg-[#070a12] p-4 rounded-xl border border-white/5 hover:border-blue-500/30 flex items-center gap-3 text-left transition-colors"
                    >
                      <Folder className="h-8 w-8 text-blue-400 fill-blue-400/20 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-brand-cream font-medium truncate">{sub.name}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Archivos</h3>
              {data.files.length === 0 ? (
                <p className="text-center text-sm text-gray-500 py-8">No hay archivos en esta carpeta.</p>
              ) : (
                <div className="space-y-2">
                  {data.files.map((file: any) => {
                    const isImage = file.file_type?.includes('image');
                    return (
                      <div key={file.id} className="bg-[#070a12] p-4 rounded-xl border border-white/5 flex items-center gap-4">
                        {isImage && file.file_url ? (
                          <img src={file.file_url} alt={file.name} className="w-16 h-16 object-cover rounded-lg shrink-0" />
                        ) : (
                          <div className="w-16 h-16 bg-white/5 rounded-lg flex items-center justify-center shrink-0">
                            <FileText className="h-6 w-6 text-gray-500" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-brand-cream font-medium truncate">{file.name}</p>
                          <p className="text-xs text-gray-500">
                            {(file.size / 1024 / 1024).toFixed(2)} MB · {file.file_type?.split('/')[1] || 'archivo'}
                          </p>
                        </div>
                        <button
                          onClick={() => handleDownload(file)}
                          className="p-2 bg-blue-600/90 hover:bg-blue-600 text-white rounded-lg transition-colors shrink-0"
                          title="Descargar"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="text-center mt-8 text-xs text-gray-600">
          Compartido desde On Board
        </div>
      </div>
    </div>
  );
}