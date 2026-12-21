import { useEffect, useState } from "react";
import { Share2, X } from "lucide-react";
import { shareGame } from "../game/share";

export function SharePrompt() {
  const [state, setState] = useState<
    "waiting" | "ready" | "sharing" | "copied" | "manual" | "closed"
  >("waiting");
  const link = location.origin + location.pathname;
  useEffect(() => {
    if (state !== "waiting" && state !== "copied") return;
    const timer = window.setTimeout(
      () => setState(state === "waiting" ? "ready" : "closed"),
      state === "waiting" ? 5000 : 2200,
    );
    return () => window.clearTimeout(timer);
  }, [state]);
  if (state === "waiting" || state === "closed") return null;
  async function share() {
    setState("sharing");
    const result = await shareGame(link);
    setState((current) =>
      current === "closed" || result === "shared"
        ? "closed"
        : result === "cancelled"
          ? "ready"
          : result,
    );
  }
  if (state === "copied")
    return (
      <div className="panel share-prompt" role="status">
        Link copied!
      </div>
    );
  return (
    <aside className="panel share-prompt">
      {state === "ready" && (
        <svg className="share-timer" aria-hidden="true">
          <rect
            pathLength="1"
            rx="20"
            onAnimationEnd={() =>
              setState((current) => (current === "ready" ? "closed" : current))
            }
          />
        </svg>
      )}
      {state === "manual" ? (
        <label>
          Copy the game link
          <input
            aria-label="Game link"
            className="block w-full text-sm"
            readOnly
            value={link}
            onFocus={(e) => e.currentTarget.select()}
          />
        </label>
      ) : (
        <button
          className="share-action"
          disabled={state === "sharing"}
          onClick={share}
        >
          <Share2 size={22} aria-hidden="true" />
          <span>
            Enjoying the game?<small>Share it with your friends!</small>
          </span>
        </button>
      )}
      <button
        className="dismiss-share"
        aria-label="Dismiss sharing prompt"
        onClick={() => setState("closed")}
      >
        <X size={18} />
      </button>
    </aside>
  );
}
