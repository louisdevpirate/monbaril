import type { InputHTMLAttributes, ReactNode } from "react";

export const champ =
  "w-full h-12 px-4 bg-white border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20";

export function Champ({ label, erreur, aide, ...p }: { label: string; erreur?: string; aide?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = p.id ?? p.name!;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-800 mb-1.5">{label}</label>
      <input id={id} {...p} aria-invalid={!!erreur} aria-describedby={erreur || aide ? `${id}-aide` : undefined} className={`${champ} ${erreur ? "!border-red-600" : ""}`} />
      {(erreur || aide) && <p id={`${id}-aide`} className={`text-xs mt-1.5 ${erreur ? "text-red-700" : "text-gray-600"}`}>{erreur ?? aide}</p>}
    </div>
  );
}

export function Case({ checked, onChange, children, name }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; name: string }) {
  return (
    <label className="flex items-start gap-3 cursor-pointer py-1">
      <input type="checkbox" required name={name} checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 w-5 h-5 shrink-0 accent-orange-500" />
      <span className="text-sm text-gray-700 leading-relaxed">{children}</span>
    </label>
  );
}

export const Alerte = ({ children, ton = "erreur" }: { children: ReactNode; ton?: "erreur" | "info" }) => (
  <p role={ton === "erreur" ? "alert" : "status"} className={`rounded-lg px-4 py-3 text-sm leading-relaxed ${ton === "erreur" ? "bg-red-50 text-red-800" : "bg-[#f5f0ea] text-gray-800"}`}>{children}</p>
);

/** Appel JSON : renvoie la donnée, ou lève un message lisible par le client. */
export async function appeler<T>(url: string, corps?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(url, corps === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
  } catch {
    throw new Error("Connexion interrompue. Vérifiez votre réseau puis réessayez.");
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.erreur ?? "Une erreur est survenue. Réessayez."), { data: d, statut: r.status });
  return d as T;
}
