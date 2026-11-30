/** Intitulé de section présenté comme un repère de plan : indice, filet, titre. */
export default function Repere({
  indice,
  titre,
  chapo,
  sombre = false,
}: {
  indice: string;
  titre: string;
  chapo?: string;
  sombre?: boolean;
}) {
  return (
    <div className="max-w-3xl mb-12">
      <div className="flex items-center gap-4 mb-6">
        <span
          className={`font-mono text-[11px] tracking-[0.25em] ${
            sombre ? "text-blue-200/70" : "text-[#1e3a8a]/70"
          }`}
        >
          {indice}
        </span>
        <span className={`h-px flex-1 ${sombre ? "bg-blue-200/20" : "bg-[#1e3a8a]/15"}`} />
      </div>
      <h2
        className={`text-4xl lg:text-5xl font-bold mb-5 leading-none ${
          sombre ? "text-white" : "text-[#0a1a3c]"
        }`}
      >
        {titre}
      </h2>
      {chapo && (
        <p className={`text-lg lg:text-xl ${sombre ? "text-blue-100/75" : "text-[#0a1a3c]/70"}`}>
          {chapo}
        </p>
      )}
    </div>
  );
}
