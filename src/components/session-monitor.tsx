"use client";

import { useEffect, useRef, useState } from "react";
import { signOutWithReason } from "@/app/dashboard/actions";

const IDLE_TIMEOUT_MS = 1000 * 60 * 30; // RF10 / CA05
const SESSION_MAX_MS = 1000 * 60 * 60 * 8; // RF09
const EXPIRY_WARNING_MS = 1000 * 60 * 15; // 15min antes (RF09)

type Props = {
  loginAt: number | null;
  keepSignedIn: boolean;
};

export function SessionMonitor({ loginAt, keepSignedIn }: Props) {
  // Com "manter conectado" ativo (RF08/CA06), a sessão vive 30 dias e
  // os timers de idle/expiry não se aplicam.
  if (keepSignedIn || loginAt == null) {
    return null;
  }
  return <SessionTimers loginAt={loginAt} />;
}

function SessionTimers({ loginAt }: { loginAt: number }) {
  const lastActivityRef = useRef<number | null>(null);
  const signingOutRef = useRef(false);
  const [minutesUntilExpiry, setMinutesUntilExpiry] = useState<number | null>(
    null,
  );

  useEffect(() => {
    lastActivityRef.current = Date.now();

    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    const windowEvents: Array<keyof WindowEventMap> = [
      "mousemove",
      "mousedown",
      "keydown",
      "touchstart",
      "scroll",
    ];
    windowEvents.forEach((e) =>
      window.addEventListener(e, bump, { passive: true }),
    );
    document.addEventListener("visibilitychange", bump);
    return () => {
      windowEvents.forEach((e) => window.removeEventListener(e, bump));
      document.removeEventListener("visibilitychange", bump);
    };
  }, []);

  useEffect(() => {
    const tick = window.setInterval(() => {
      if (signingOutRef.current) return;
      const now = Date.now();
      const lastActivity = lastActivityRef.current ?? now;
      const idleFor = now - lastActivity;
      const sessionAge = now - loginAt;
      const sessionRemaining = SESSION_MAX_MS - sessionAge;

      if (idleFor >= IDLE_TIMEOUT_MS) {
        signingOutRef.current = true;
        void signOutWithReason("idle");
        return;
      }
      if (sessionRemaining <= 0) {
        signingOutRef.current = true;
        void signOutWithReason("expired");
        return;
      }
      if (sessionRemaining <= EXPIRY_WARNING_MS) {
        setMinutesUntilExpiry(Math.max(1, Math.ceil(sessionRemaining / 60000)));
      } else {
        setMinutesUntilExpiry(null);
      }
    }, 15_000);
    return () => window.clearInterval(tick);
  }, [loginAt]);

  if (minutesUntilExpiry == null) return null;

  return (
    <div
      role="alert"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 max-w-sm rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 shadow-md"
    >
      <p className="font-semibold">Sua sessão está prestes a expirar</p>
      <p className="mt-1">
        Por segurança, você será desconectado em aproximadamente{" "}
        {minutesUntilExpiry} min. Salve seu trabalho.
      </p>
    </div>
  );
}
