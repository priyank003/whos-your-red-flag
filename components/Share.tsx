"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { track } from "@/lib/track";
import { sfx } from "@/lib/sfx";
import { facebookLink, linkedinLink, whatsappLink, withoutLink, xLink } from "@/lib/share";

/** Falling flags or sparkles. Change `burst` to fire again. */
export function Confetti({ burst, pieces }: { burst: number; pieces: string[] }) {
  const [items, setItems] = useState<{ id: string; left: number; delay: number; time: number; dx: number; size: number; glyph: string }[]>([]);

  useEffect(() => {
    if (burst === 0) return;
    const start = setTimeout(() => {
      setItems(
        Array.from({ length: 30 }, (_, i) => ({
          id: `${burst}-${i}`,
          left: Math.random() * 100,
          delay: Math.random() * 0.5,
          time: 1.6 + Math.random() * 1.4,
          dx: Math.round((Math.random() - 0.5) * 120),
          size: 18 + Math.round(Math.random() * 18),
          glyph: pieces[i % pieces.length],
        })),
      );
    }, 0);
    const stop = setTimeout(() => setItems([]), 3600);
    return () => {
      clearTimeout(start);
      clearTimeout(stop);
    };
  }, [burst, pieces]);

  if (items.length === 0) return null;
  return (
    <div className="confetti" aria-hidden="true">
      {items.map((p) => (
        <i
          key={p.id}
          style={
            {
              left: `${p.left}%`,
              fontSize: p.size,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.time}s`,
              "--dx": `${p.dx}px`,
            } as React.CSSProperties
          }
        >
          {p.glyph}
        </i>
      ))}
    </div>
  );
}

function WhatsAppGlyph() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 2a10 10 0 0 0-8.7 14.9L2 22l5.2-1.3A10 10 0 1 0 12 2Z" />
      <path
        fill="#1fae54"
        d="M8.7 7.1c-.3 0-.6.1-.8.4-.5.6-.9 1.3-.9 2.2 0 2.2 2.8 5.4 6 6.6 1.1.4 2 .3 2.7-.2.5-.4.9-1 .9-1.6 0-.2-.1-.4-.3-.5l-2-1c-.3-.1-.5 0-.7.2l-.6.8c-.1.2-.4.2-.6.1-1.3-.6-2.4-1.7-3-3-.1-.2 0-.4.1-.6l.6-.7c.2-.2.2-.5.1-.7l-.8-1.7c-.1-.2-.3-.3-.7-.3Z"
      />
    </svg>
  );
}

const noSubscribe = () => () => {};

/**
 * Share buttons, in the order people actually use them here: WhatsApp first,
 * then the Instagram story image and copy link, then X, Facebook and
 * LinkedIn. On phones a "More" button opens the phone's own share menu, which
 * covers Instagram messages, Telegram, Snapchat and everything else installed.
 */
export function ShareButtons({
  text,
  url,
  storyUrl,
  storyName,
}: {
  /** Full WhatsApp message, link included. */
  text: string;
  /** Link that "Copy link" copies. */
  url: string;
  /** Server-rendered 1080x1920 image. */
  storyUrl: string;
  /** File name for the downloaded image, without extension. */
  storyName: string;
}) {
  const [copied, setCopied] = useState(false);
  const [story, setStory] = useState<"idle" | "busy" | "saved" | "failed">("idle");
  const canShare = useSyncExternalStore(
    noSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );
  const line = withoutLink(text, url);
  // Any button or link in this block is a share of some kind.
  const countShare = (event: { target: EventTarget }) => {
    if (event.target instanceof Element && event.target.closest("a, button")) track("share");
  };
  const shareMore = () => {
    // Closing the share menu rejects the promise; that is not an error.
    void navigator.share({ text: line, url }).catch(() => {});
  };
  const reset = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (reset.current && clearTimeout(reset.current)), []);

  const later = (fn: () => void) => {
    if (reset.current) clearTimeout(reset.current);
    reset.current = setTimeout(fn, 2600);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const area = document.createElement("textarea");
      area.value = url;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    later(() => setCopied(false));
  };

  const saveStory = async () => {
    setStory("busy");
    try {
      const response = await fetch(storyUrl);
      if (!response.ok) throw new Error(`story image ${response.status}`);
      const blob = await response.blob();
      const file = new File([blob], `${storyName}.png`, { type: "image/png" });
      // On phones, hand the image to the share sheet so it can go straight to Instagram.
      const touch = window.matchMedia("(pointer: coarse)").matches;
      if (touch && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          setStory("saved");
          sfx("ding");
          later(() => setStory("idle"));
          return;
        } catch (error) {
          if ((error as Error).name === "AbortError") {
            setStory("idle");
            return;
          }
        }
      }
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = href;
      link.download = `${storyName}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(href), 4000);
      setStory("saved");
      sfx("ding");
    } catch {
      setStory("failed");
      sfx("bonk");
    }
    later(() => setStory("idle"));
  };

  return (
    <div className="flex flex-col gap-3" onClickCapture={countShare}>
      <a
        className="btn btn-whatsapp w-full text-xl"
        data-sfx="swoosh"
        href={whatsappLink(text)}
        target="_blank"
        rel="noopener noreferrer"
      >
        <WhatsAppGlyph />
        Share on WhatsApp
      </a>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" data-sfx="pop" className="btn btn-pink text-base" onClick={saveStory} disabled={story === "busy"}>
          {story === "busy"
            ? "Making image..."
            : story === "saved"
              ? "Saved. Post it!"
              : story === "failed"
                ? "Failed. Try again"
                : "Instagram story image"}
        </button>
        <button type="button" data-sfx="blip" className={`btn text-base ${copied ? "pop-in" : ""}`} onClick={copy}>
          {copied ? "Link copied!" : "Copy link"}
        </button>
      </div>
      <div className={`grid gap-2 ${canShare ? "grid-cols-4" : "grid-cols-3"}`}>
        <a
          className="share-chip"
          data-sfx="swoosh"
          href={xLink(line, url)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on X"
        >
          X
        </a>
        <a
          className="share-chip"
          data-sfx="swoosh"
          href={facebookLink(url)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on Facebook"
        >
          Facebook
        </a>
        <a
          className="share-chip"
          data-sfx="swoosh"
          href={linkedinLink(url)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on LinkedIn"
        >
          LinkedIn
        </a>
        {canShare && (
          <button type="button" data-sfx="swoosh" className="share-chip" onClick={shareMore} aria-label="More ways to share">
            More
          </button>
        )}
      </div>
    </div>
  );
}
