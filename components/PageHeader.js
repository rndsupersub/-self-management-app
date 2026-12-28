// components/PageHeader.js
// Judul halaman yang konsisten. Header tidak ikut tercetak ke PDF; yang
// diekspor cukup isi halamannya. Hierarki lewat tipografi, bukan kotak ikon.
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
      className={`mb-6 flex flex-wrap items-end justify-between gap-4 ${className}`}
      data-html2canvas-ignore={ignore ? "true" : undefined}
    >
      <div className="flex min-w-0 items-start gap-3">
        {Icon ? (
          <Icon
            size={20}
            strokeWidth={1.6}
            className="mt-2 shrink-0 text-stone-400"
            aria-hidden="true"
          />
        ) : null}
        <div className="min-w-0">
          <h1
            className="break-words font-display text-[44px] font-black leading-[0.88] tracking-normal text-stone-900 md:text-[56px]"
            title={typeof title === "string" ? title : undefined}
          >
            {title}
          </h1>
          {description ? (
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-stone-500">{description}</p>
          ) : null}
        </div>
      </div>
      {actions ? (
        <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">{actions}</div>
      ) : null}
    </div>
  );
}
