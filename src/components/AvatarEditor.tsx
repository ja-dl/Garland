"use client";

// Profile picture: pick an image, then drag / zoom / rotate it inside a round
// frame. The crop is drawn to a 256×256 canvas in the browser and only that
// small image is uploaded, so the original photo (and its metadata, such as
// GPS location) never leaves the device.

import { useEffect, useRef, useState, useTransition, type PointerEvent as ReactPointerEvent } from "react";
import { removeAvatar, uploadAvatar } from "@/app/actions/profile";
import type { FormState } from "@/app/actions/auth";
import { AVATAR_SIZE, AVATAR_SOURCE_MAX_BYTES } from "@/lib/profile";
import { Avatar } from "./Avatar";
import { FormMessage, primaryButton, secondaryButton } from "./ui";

const VIEW = 240; // crop frame size in CSS pixels
const MAX_ZOOM = 4;

type Crop = { zoom: number; x: number; y: number; rotation: 0 | 90 | 180 | 270 };
const INITIAL: Crop = { zoom: 1, x: 0, y: 0, rotation: 0 };

/** Size of the image as laid out in the frame (before rotation), and its rotated bounding box. */
function layout(img: HTMLImageElement, crop: Crop) {
  const sideways = crop.rotation === 90 || crop.rotation === 270;
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const bw = sideways ? h : w;
  const bh = sideways ? w : h;
  const scale = Math.max(VIEW / bw, VIEW / bh) * crop.zoom; // "cover" the frame, then zoom
  return { width: w * scale, height: h * scale, boxW: bw * scale, boxH: bh * scale };
}

/** Keeps the image covering the whole frame. */
function clamp(img: HTMLImageElement, crop: Crop): Crop {
  const { boxW, boxH } = layout(img, crop);
  const maxX = (boxW - VIEW) / 2;
  const maxY = (boxH - VIEW) / 2;
  return {
    ...crop,
    x: Math.min(maxX, Math.max(-maxX, crop.x)),
    y: Math.min(maxY, Math.max(-maxY, crop.y)),
  };
}

function toBlob(canvas: HTMLCanvasElement, type: string) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
}

async function exportCrop(img: HTMLImageElement, crop: Crop): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext("2d")!;
  const k = AVATAR_SIZE / VIEW;
  const { width, height } = layout(img, crop);
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#18181b"; // behind transparent PNGs when saved as JPEG
  ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
  ctx.translate(AVATAR_SIZE / 2 + crop.x * k, AVATAR_SIZE / 2 + crop.y * k);
  ctx.rotate((crop.rotation * Math.PI) / 180);
  ctx.drawImage(img, (-width * k) / 2, (-height * k) / 2, width * k, height * k);
  // WebP where the browser can encode it, else JPEG.
  const webp = await toBlob(canvas, "image/webp");
  if (webp?.type === "image/webp") return webp;
  const jpeg = await toBlob(canvas, "image/jpeg");
  if (!jpeg) throw new Error("Could not encode image");
  return jpeg;
}

export function AvatarEditor({ username, url }: { username: string; url: string | null }) {
  const [source, setSource] = useState<{ img: HTMLImageElement; revoke?: () => void } | null>(null);
  const [crop, setCrop] = useState<Crop>(INITIAL);
  const [state, setState] = useState<FormState>({});
  const [pending, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const drag = useRef<{ id: number; startX: number; startY: number; crop: Crop } | null>(null);

  // Release the object URL of a picked file when it's no longer shown.
  useEffect(() => () => source?.revoke?.(), [source]);

  function open(src: string, revoke?: () => void) {
    const img = new Image();
    img.onload = () => {
      setCrop(INITIAL);
      setSource({ img, revoke });
      setState({});
    };
    img.onerror = () => {
      revoke?.();
      setState({ error: "That file couldn’t be opened as an image." });
    };
    img.src = src;
  }

  function onPick(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif|avif|bmp)$/.test(file.type)) {
      setState({ error: "Choose a JPEG, PNG, WebP, GIF or AVIF image." });
      return;
    }
    if (file.size > AVATAR_SOURCE_MAX_BYTES) {
      setState({ error: "That image is over 15 MB. Choose a smaller one." });
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    open(objectUrl, () => URL.revokeObjectURL(objectUrl));
  }

  function update(next: Partial<Crop>) {
    if (!source) return;
    setCrop((c) => clamp(source.img, { ...c, ...next }));
  }

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY, crop };
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || !source) return;
    setCrop(clamp(source.img, { ...d.crop, x: d.crop.x + e.clientX - d.startX, y: d.crop.y + e.clientY - d.startY }));
  }

  function save() {
    if (!source) return;
    startTransition(async () => {
      try {
        const blob = await exportCrop(source.img, crop);
        const data = new FormData();
        data.set("avatar", new File([blob], `avatar.${blob.type === "image/webp" ? "webp" : "jpg"}`, { type: blob.type }));
        const result = await uploadAvatar(data);
        setState(result);
        if (!result.error) setSource(null);
      } catch {
        setState({ error: "Couldn’t save that picture. Try another image." });
      }
    });
  }

  function remove() {
    startTransition(async () => setState(await removeAvatar()));
  }

  if (source) {
    const { width, height } = layout(source.img, crop);
    return (
      <div className="space-y-4">
        <FormMessage error={state.error} />
        <p className="text-sm text-zinc-400">Drag to reposition. Use the slider to zoom.</p>
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <div
            role="application"
            aria-label="Crop area. Use arrow keys to move the picture, plus and minus to zoom."
            tabIndex={0}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 20 : 5;
              const moves: Record<string, Partial<Crop>> = {
                ArrowLeft: { x: crop.x - step },
                ArrowRight: { x: crop.x + step },
                ArrowUp: { y: crop.y - step },
                ArrowDown: { y: crop.y + step },
                "+": { zoom: Math.min(MAX_ZOOM, crop.zoom + 0.1) },
                "=": { zoom: Math.min(MAX_ZOOM, crop.zoom + 0.1) },
                "-": { zoom: Math.max(1, crop.zoom - 0.1) },
              };
              if (moves[e.key]) {
                e.preventDefault();
                update(moves[e.key]);
              }
            }}
            className="relative shrink-0 cursor-grab touch-none select-none overflow-hidden rounded-xl bg-zinc-800 outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:cursor-grabbing"
            style={{ width: VIEW, height: VIEW }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- local object URL being cropped */}
            <img
              src={source.img.src}
              alt=""
              draggable={false}
              className="pointer-events-none absolute left-1/2 top-1/2 max-w-none"
              style={{
                width,
                height,
                transform: `translate(-50%, -50%) translate(${crop.x}px, ${crop.y}px) rotate(${crop.rotation}deg)`,
              }}
            />
            {/* Dim everything outside the round crop. */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{ boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.55)", outline: "2px solid rgb(255 255 255 / 0.8)" }}
            />
          </div>

          <div className="w-full space-y-4">
            <label className="block space-y-1">
              <span className="text-sm font-medium text-zinc-300">Zoom</span>
              <input
                type="range"
                min={1}
                max={MAX_ZOOM}
                step={0.01}
                value={crop.zoom}
                onChange={(e) => update({ zoom: Number(e.target.value) })}
                className="w-full accent-amber-300"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={secondaryButton}
                onClick={() => update({ rotation: ((crop.rotation + 90) % 360) as Crop["rotation"], x: 0, y: 0 })}
              >
                Rotate
              </button>
              <button type="button" className={secondaryButton} onClick={() => setCrop(INITIAL)}>
                Reset
              </button>
            </div>
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={save} disabled={pending} className={primaryButton}>
                {pending ? "Saving…" : "Save picture"}
              </button>
              <button type="button" onClick={() => setSource(null)} disabled={pending} className={secondaryButton}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <FormMessage error={state.error} success={state.success} />
      <div className="flex items-center gap-4">
        <Avatar username={username} url={url} size={72} />
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => fileInput.current?.click()} className={secondaryButton}>
            {url ? "Change picture" : "Upload picture"}
          </button>
          {url && (
            <>
              <button type="button" onClick={() => open(url)} className={secondaryButton}>
                Adjust
              </button>
              <button type="button" onClick={remove} disabled={pending} className={`${secondaryButton} text-zinc-400`}>
                {pending ? "Removing…" : "Remove"}
              </button>
            </>
          )}
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            onPick(e.target.files?.[0]);
            e.target.value = ""; // allow picking the same file again
          }}
        />
      </div>
      <p className="text-xs text-zinc-500">JPEG, PNG, WebP, GIF or AVIF. Only you can see it.</p>
    </div>
  );
}
