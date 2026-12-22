import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Camera, LogOut, Trophy, UserRound, X, RefreshCw } from "lucide-react";
import {
  editProfile,
  leaderboard,
  loadSession,
  login,
  logout,
  useAccount,
  type Board,
  type Player,
} from "../game/accounts";
import "./players.css";

type GoogleIdentity = {
  initialize(config: {
    client_id: string;
    callback: (response: { credential: string }) => void;
  }): void;
  renderButton(element: HTMLElement, config: Record<string, string>): void;
  disableAutoSelect(): void;
};
declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdentity } };
  }
}
let googleScript: Promise<void> | undefined;
function loadGoogle() {
  return (googleScript ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      googleScript = undefined;
      script.remove();
      reject();
    };
    document.head.appendChild(script);
  }));
}
function SignIn() {
  const { clientId, status } = useAccount();
  const ref = useRef<HTMLDivElement>(null);
  const [message, set] = useState("Loading Google sign-in…");
  useEffect(() => {
    if (!clientId) return;
    let active = true;
    loadGoogle()
      .then(() => {
        if (!active || !ref.current) return;
        const google = window.google!.accounts.id;
        google.initialize({
          client_id: clientId,
          callback: ({ credential }) => {
            if (!active) return;
            set("Signing in…");
            login(credential).catch(() =>
              set("Sign-in failed. Please try again."),
            );
          },
        });
        ref.current.replaceChildren();
        google.renderButton(ref.current, {
          theme: "outline",
          size: "large",
          shape: "pill",
          text: "continue_with",
        });
        set("");
      })
      .catch(() =>
        set("Google sign-in couldn’t load. Reopen this panel to retry."),
      );
    return () => {
      active = false;
    };
  }, [clientId]);
  return (
    <div className="signin">
      <UserRound size={40} aria-hidden />
      <h3>Playing as a guest</h3>
      <p>
        Sign in to choose your name and photo and join the leaderboard. Your
        first sign-in on this device copies your guest tree.
      </p>
      {status === "loading" ? (
        <p>Checking account…</p>
      ) : status === "offline" ? (
        <button className="player-action" onClick={loadSession}>
          Reconnect
        </button>
      ) : clientId ? (
        <>
          <div ref={ref} className="google-button" />
          <p role="status">{message}</p>
        </>
      ) : (
        <p className="notice">
          Google sign-in hasn’t been configured on this server yet. Your guest
          game is saved on this device.
        </p>
      )}
    </div>
  );
}
function Avatar({ value }: { value: string }) {
  return (
    <span className="avatar">
      {value.startsWith("data:image/jpeg;base64,") ? (
        <img alt="" src={value} />
      ) : (
        value
      )}
    </span>
  );
}
async function picture(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 5 * 1024 * 1024
  )
    throw new Error();
  const bitmap = await createImageBitmap(file);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 192;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffedca";
    ctx.fillRect(0, 0, 192, 192);
    ctx.drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      192,
      192,
    );
    return canvas.toDataURL("image/jpeg", 0.88);
  } finally {
    bitmap.close();
  }
}
function Editor({ player }: { player: Player }) {
  const [name, setName] = useState(player.name);
  const [avatar, setAvatar] = useState(player.avatar);
  const [message, set] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  async function run(task: () => Promise<void>, failure: string) {
    setBusy(true);
    set("");
    try {
      await task();
    } catch {
      set(failure);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        void run(async () => {
          await editProfile(name, avatar);
          setName(name.trim());
          set("Profile saved!");
        }, "Couldn’t save your profile. Check the name and try again.");
      }}
    >
      <div className="portrait">
        <Avatar value={avatar} />
      </div>
      <input
        ref={file}
        hidden
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          e.target.value = "";
          if (chosen)
            void run(
              async () => setAvatar(await picture(chosen)),
              "Choose a JPG, PNG or WebP up to 5 MB.",
            );
        }}
      />
      <button
        type="button"
        disabled={busy}
        className="upload"
        onClick={() => file.current?.click()}
      >
        <Camera size={17} /> Choose photo
      </button>
      <div className="faces">
        {["🎄", "⛄", "🦌", "🎅", "🎁", "🐧"].map((face) => (
          <button
            type="button"
            disabled={busy}
            aria-pressed={avatar === face}
            key={face}
            onClick={() => {
              setAvatar(face);
              set("");
            }}
          >
            {face}
          </button>
        ))}
      </div>
      <label>
        Display name
        <input
          className="player-name"
          maxLength={24}
          required
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            set("");
          }}
        />
      </label>
      <p>
        Your name and picture are public on the leaderboard. Your tree stays on
        this device.
      </p>
      <button className="player-action" disabled={busy || !name.trim()}>
        Save profile
      </button>
      <p role="status">{message}</p>
      <button
        type="button"
        className="upload"
        disabled={busy}
        onClick={() =>
          run(async () => {
            await logout();
            window.google?.accounts.id.disableAutoSelect();
          }, "Couldn’t sign out. Please retry.")
        }
      >
        <LogOut size={16} /> Sign out
      </button>
    </form>
  );
}
function Rankings() {
  const [data, setData] = useState<Board>();
  const [error, setError] = useState(false);
  const [revision, refresh] = useState(0);
  const syncError = useAccount((s) => s.syncError);
  useEffect(() => {
    let active = true;
    const update = () =>
      leaderboard()
        .then((board) => {
          if (active) {
            setData(board);
            setError(false);
          }
        })
        .catch(() => {
          if (active) setError(true);
        });
    void update();
    const interval = setInterval(update, 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [revision]);
  return (
    <>
      <div className="board-caption">
        All-time tree taps{" "}
        <button
          aria-label="Refresh leaderboard"
          onClick={() => refresh((n) => n + 1)}
        >
          <RefreshCw size={18} />
        </button>
      </div>
      {error ? (
        <p role="alert">Leaderboard unavailable. Try refreshing.</p>
      ) : !data ? (
        <p>Loading scores…</p>
      ) : (
        <>
          {data.me && (
            <div className="my-rank">
              Your rank {data.rank ? "#" + data.rank : "—"} ·{" "}
              {data.me.taps.toLocaleString()} {data.me.taps === 1 ? "tap" : "taps"}
            </div>
          )}
          {syncError && <p>Some taps couldn’t be counted.</p>}
          {data.rows.length === 0 ? (
            <p>
              No scores yet. Sign in and tap the tree to set the first score!
            </p>
          ) : (
            <ol>
              {data.rows.map((row, index) => (
                <li
                  key={row.id}
                  className={data.me?.id === row.id ? "mine" : ""}
                >
                  <b>{index + 1}</b>
                  <Avatar value={row.avatar} />
                  <span className="truncate">{row.name}</span>
                  <b>{row.taps.toLocaleString()}</b>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      <p>
        Top 50 players. Each signed-in tree tap counts once. Spending snowflakes
        and resetting your tree won’t change your rank.
      </p>
    </>
  );
}
export function Players() {
  const player = useAccount((s) => s.player);
  const [tab, set] = useState<"Profile" | "Leaderboard" | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const open = tab !== null;
  useLayoutEffect(() => {
    if (open) ref.current?.showModal();
  }, [open]);
  return (
    <>
      <nav className="players" aria-label="Players">
        <button
          className="panel"
          aria-label="Profile"
          title="Profile"
          onClick={() => set("Profile")}
        >
          {player ? <Avatar value={player.avatar} /> : <UserRound />}
        </button>
        <button
          className="panel"
          aria-label="Leaderboard"
          title="Leaderboard"
          onClick={() => set("Leaderboard")}
        >
          <Trophy />
        </button>
      </nav>
      {tab && (
        <dialog
          className="panel player-dialog"
          aria-label="Players"
          ref={ref}
          onCancel={() => set(null)}
        >
          <div className="player-tabs">
            {(["Profile", "Leaderboard"] as const).map((label) => (
              <button
                key={label}
                aria-pressed={label === tab}
                onClick={() => set(label)}
              >
                {label}
              </button>
            ))}
            <button
              aria-label="Close players"
              onClick={() => set(null)}
            >
              <X size={20} />
            </button>
          </div>
          {tab === "Leaderboard" ? (
            <Rankings />
          ) : player ? (
            <Editor key={player.id} player={player} />
          ) : (
            <SignIn />
          )}
        </dialog>
      )}
    </>
  );
}
