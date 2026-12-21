import { Howl, Howler } from "howler";
import { useGame } from "./store";
function applyVolume() {
  const { sound, volume } = useGame.getState();
  Howler.volume(sound ? volume / 100 : 0);
}
applyVolume();
const bells = ["tap", "buy"].map(
  (name) => new Howl({ src: [`/${name}.wav`], volume: 0.32 }),
);
export function chime(success = false) {
  if (useGame.getState().sound && useGame.getState().volume)
    bells[+success].play();
}

const music = new Howl({
  src: ["/winter.mp3"],
  loop: true,
  volume: 0,
  preload: false,
  onload: syncMusic,
});
let unlocked = false;
let voice: number | undefined;
function syncMusic() {
  if (!unlocked) return;
  if (
    !useGame.getState().sound ||
    !useGame.getState().volume ||
    document.hidden
  ) {
    if (voice !== undefined) music.pause(voice);
    return;
  }
  if (music.state() === "unloaded") music.load();
  if (music.state() !== "loaded" || music.playing(voice)) return;
  voice = music.play(voice);
  music.fade(0, 0.24, 1600, voice);
}
function unlock() {
  unlocked = true;
  document.removeEventListener("pointerup", unlock);
  document.removeEventListener("keydown", unlock);
  syncMusic();
}
document.addEventListener("pointerup", unlock);
document.addEventListener("keydown", unlock);
document.addEventListener("visibilitychange", syncMusic);
const unsubscribe = useGame.subscribe((s, prev) => {
  if (s.sound !== prev.sound || s.volume !== prev.volume) {
    applyVolume();
    syncMusic();
  }
});
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    unsubscribe();
    document.removeEventListener("pointerup", unlock);
    document.removeEventListener("keydown", unlock);
    document.removeEventListener("visibilitychange", syncMusic);
    music.unload();
    bells.forEach((b) => b.unload());
  });
