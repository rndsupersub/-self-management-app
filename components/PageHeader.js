// components/PageHeader.js
// Judul halaman yang konsisten. Header tidak ikut tercetak ke PDF; yang
// diekspor cukup isi halamannya.
export default function PageHeader({
  icon: Icon,
  title,
  description,
  actions,
  ignore = true,
  className = "",
}) {
  return (
    <div
      className={`mb-6 flex flex-wrap items-center justify-between gap-3 ${className}`}
      data-html2canvas-ignore={ignore ? "true" : undefined}
    >
      <div className="flex min-w-0 items-center gap-3">
        {Icon ? (
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-stone-200 bg-white text-stone-700 shadow-sm">
            <Icon size={20} strokeWidth={1.8} />
          </span>
        ) : null}
        <div className="min-w-0">
          <h1
            className="truncate text-xl font-semibold tracking-tight text-stone-900 md:text-[22px]"
            title={typeof title === "string" ? title : undefined}
          >
            {title}
          </h1>
          {description ? (
            <p className="mt-0.5 text-xs leading-relaxed text-stone-500">{description}</p>
          ) : null}
        </div>
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center justify-end gap-2">{actions}</div>
      ) : null}
    </div>
  );
}
