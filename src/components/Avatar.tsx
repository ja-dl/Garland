// Round profile picture, or the username's initial when there's none.

export function Avatar({
  username,
  url,
  size = 32,
  className = "",
}: {
  username: string;
  url: string | null;
  size?: number;
  className?: string;
}) {
  const style = { width: size, height: size };
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- private, already 256px; nothing for next/image to optimize
      <img src={url} alt="" width={size} height={size} style={style} className={`shrink-0 rounded-full object-cover ${className}`} />
    );
  }
  return (
    <span
      aria-hidden
      style={{ ...style, fontSize: size * 0.42 }}
      className={`flex shrink-0 items-center justify-center rounded-full bg-amber-300 font-bold uppercase text-zinc-950 ${className}`}
    >
      {username.charAt(0)}
    </span>
  );
}
