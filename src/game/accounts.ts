import { create } from "zustand";
import { selectPlayer } from "./store";
export type Player = { id: string; name: string; avatar: string; taps: number };
export type Board = { rows: Player[]; me: Player | null; rank: number | null };
type Account = {
  player: Player | null;
  clientId: string;
  status: "loading" | "ready" | "offline";
  syncError: boolean;
};
export const useAccount = create<Account>(() => ({
  player: null,
  clientId: "",
  status: "loading",
  syncError: false,
}));

async function request<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Christmas-Clicker": "1",
          },
          body: JSON.stringify(body),
          keepalive: path === "taps",
        }
      : { cache: "no-store" },
  );
  if (!response.ok) {
    if (response.status === 401 && path !== "login") activate(null);
    throw new Error(
      response.status === 401
        ? "Please sign in again."
        : "Couldn’t reach the game server. Please try again.",
    );
  }
  return response.json();
}
let queued = 0;
let timer: number | undefined;
let pending = Promise.resolve();
export function flushTaps() {
  const { player } = useAccount.getState();
  clearTimeout(timer);
  timer = undefined;
  if (!player || !queued) return pending;
  const count = queued;
  queued = 0;
  pending = request<{ accepted: number }>("taps", { id: player.id, count })
    .then(({ accepted }) => {
      if (useAccount.getState().player?.id === player.id)
        useAccount.setState({ syncError: accepted !== count });
    })
    .catch(() => {
      if (useAccount.getState().player?.id === player.id)
        useAccount.setState({ syncError: true });
    });
  return pending;
}
function activate(player: Player | null) {
  queued = 0;
  clearTimeout(timer);
  timer = undefined;
  useAccount.setState({ player, status: "ready", syncError: false });
  selectPlayer(
    player?.id,
    player
      ? () => {
          queued++;
          if (queued === 30) void flushTaps();
          else timer ??= window.setTimeout(flushTaps, 800);
        }
      : undefined,
  );
}
export async function loadSession() {
  try {
    const { player, clientId } = await request<{
      clientId: string;
      player: Player | null;
    }>("session");
    useAccount.setState({ clientId });
    activate(player);
  } catch {
    useAccount.setState({ status: "offline" });
  }
}
export async function login(credential: string) {
  activate(await request<Player>("login", { credential }));
}
export async function logout() {
  await flushTaps();
  await request("logout", { id: useAccount.getState().player?.id });
  activate(null);
}
export async function editProfile(name: string, avatar: string) {
  const id = useAccount.getState().player?.id;
  const player = await request<Player>("profile", { id, name, avatar });
  if (useAccount.getState().player?.id === id) useAccount.setState({ player });
}
export async function leaderboard() {
  await flushTaps();
  return request<Board>("leaderboard");
}
const hide = () => {
  if (document.hidden) void flushTaps();
};
document.addEventListener("visibilitychange", hide);
window.addEventListener("pagehide", flushTaps);
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    document.removeEventListener("visibilitychange", hide);
    window.removeEventListener("pagehide", flushTaps);
    void flushTaps();
  });
void loadSession();
