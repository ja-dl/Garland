"use client";

import Image, { type ImageLoader, type ImageProps } from "next/image";

// TMDB serves pre-sized images from its CDN. Only these widths exist per kind,
// so the loader picks the smallest one that covers what the browser asked for.
const WIDTHS = {
  poster: [92, 154, 185, 342, 500, 780],
  backdrop: [300, 780, 1280],
  profile: [45, 185],
} as const;

export type TmdbImageKind = keyof typeof WIDTHS;

function loaderFor(kind: TmdbImageKind): ImageLoader {
  return ({ src, width }) => {
    const size = WIDTHS[kind].find((w) => w >= width);
    // `w` is ignored by the CDN; it keeps srcset entries distinct.
    return `https://image.tmdb.org/t/p/${size ? `w${size}` : "original"}${src}?w=${width}`;
  };
}

type Props = Omit<ImageProps, "src" | "loader"> & {
  /** The file path TMDB returns, e.g. "/abc123.jpg". */
  path: string;
  kind: TmdbImageKind;
};

export function TmdbImage({ path, kind, alt, ...rest }: Props) {
  return <Image src={path} loader={loaderFor(kind)} alt={alt} {...rest} />;
}
