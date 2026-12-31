"use client";

import { useEffect, useRef } from "react";

export default function BackgroundMusic() {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.volume = 0.35;

    let unlocked = false;

    const removeListeners = () => {
      window.removeEventListener("pointerdown", tryPlay);
      window.removeEventListener("touchstart", tryPlay);
      window.removeEventListener("click", tryPlay);
      window.removeEventListener("keydown", tryPlay);
    };

    const tryPlay = () => {
      if (unlocked || !audioRef.current) return;

      const playPromise = audioRef.current.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            unlocked = true;
            removeListeners();
          })
          .catch(() => {
            // Browser blocked autoplay until first user gesture
          });
      }
    };

    // Attempt immediate autoplay on load
    tryPlay();

    // Fallback: start seamlessly on the very first interaction anywhere on the page
    window.addEventListener("pointerdown", tryPlay, { passive: true });
    window.addEventListener("touchstart", tryPlay, { passive: true });
    window.addEventListener("click", tryPlay, { passive: true });
    window.addEventListener("keydown", tryPlay, { passive: true });

    return () => {
      removeListeners();
    };
  }, []);

  return (
    <audio
      ref={audioRef}
      src="/bgm.mp3"
      loop
      autoPlay
      preload="auto"
      playsInline
      aria-hidden="true"
      className="hidden"
    />
  );
}
