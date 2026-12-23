interface PortraitCircleProps {
  url: string | null;
  name: string;
  size?: number;
  sizeClassName?: string;
}

export function PortraitCircle({ url, name, size = 96, sizeClassName }: PortraitCircleProps) {
  const style = sizeClassName ? undefined : { width: size, height: size };
  const border = `shrink-0 rounded-full border border-accent/35 ${sizeClassName ?? ""}`;
  if (url) return <img src={url} alt={name} style={style} className={`${border} object-cover`} />;

  return (
    <div
      aria-hidden="true"
      className={`${border} grid place-items-center bg-accent/10 font-display font-semibold text-accent`}
      style={{ ...style, containerType: "inline-size" }}
    >
      <span className="text-[43cqw] leading-none">{name.charAt(0).toUpperCase()}</span>
    </div>
  );
}
