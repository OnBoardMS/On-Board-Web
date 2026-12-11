"use client";

import { useState } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import { Plus, Search, Users } from "lucide-react";

export default function ClientsPage() {
  const [search, setSearch] = useState("");

  return (
    <>
      <PanelNavbar title="Mesa de Trabajo - Clientes" />
      
      <div className="p-8 max-w-7xl mx-auto w-full">
        {/* Barra de herramientas */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
            <input 
              type="text" 
              placeholder="Buscar cliente..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#19212f] border border-white/5 rounded-xl pl-11 pr-4 py-3 text-sm text-brand-cream focus:outline-none focus:border-blue-500"
            />
          </div>
          <button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors shadow-lg shadow-blue-600/20">
            <Plus className="h-4 w-4" /> Nuevo Cliente
          </button>
        </div>

        {/* Tabla de Clientes */}
        <div className="bg-[#19212f] rounded-3xl border border-white/5 shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/5 bg-[#0f1520]">
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Cliente</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Contacto</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Servicios</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Cuota</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Estado</th>
                </tr>
              </thead>
              <tbody>
                {/* Ejemplo de fila (luego lo conectamos a Supabase) */}
                <tr className="border-b border-white/5 hover:bg-white/[0.02] transition-colors cursor-pointer">
                  <td className="px-6 py-4">
                    <p className="text-brand-cream font-medium">Panadería La Espiga</p>
                    <p className="text-xs text-gray-500">Cartera original</p>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-300">
                    Carlos Pérez
                    <p className="text-xs text-gray-500">+1 234 567 890</p>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-300">Reels, fotos</td>
                  <td className="px-6 py-4 text-sm text-gray-300">
                    $150
                    <p className="text-xs text-gray-500">Día 15</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20">
                      Activo
                    </span>
                  </td>
                </tr>
                
                <tr className="border-b border-white/5 hover:bg-white/[0.02] transition-colors cursor-pointer">
                  <td className="px-6 py-4">
                    <p className="text-brand-cream font-medium">Boutique Aurora</p>
                    <p className="text-xs text-gray-500">Cliente nuevo</p>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-300">
                    Ana Gómez
                    <p className="text-xs text-gray-500">+1 987 654 321</p>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-300">Uniformes, logos</td>
                  <td className="px-6 py-4 text-sm text-gray-300">
                    $200
                    <p className="text-xs text-gray-500">Día 1</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
                      Prospecto
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          
          {/* Estado vacío */}
          {false && (
            <div className="flex flex-col items-center justify-center py-20 text-gray-400">
              <Users className="h-12 w-12 mb-4 text-gray-600" />
              <p className="text-lg font-medium text-brand-cream">Aún no hay clientes</p>
              <p className="text-sm">Agrega aquí a los clientes de la cartera original y a los nuevos.</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}