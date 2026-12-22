import { useEffect, useRef, useState } from "react";
import {
  RotateCcw,
  Volume2,
  VolumeX,
  Settings,
  Snowflake,
  ShoppingBag,
  ChevronRight,
  X,
  TreePine,
  MousePointerClick,
} from "lucide-react";
import { Players } from "./ui/Players";
import { World } from "./scene/World";
import { useGame, buy, resetProgress } from "./game/store";
import {
  initial,
  playerLevel,
  levelXP,
  helpers,
  isHelper,
  levelBonus,
  graphicsPresets,
  type Graphics,
  items,
  catalog,
  price,
  income,
  clickValue,
} from "./game/config";
import { chime } from "./game/audio";
import { SharePrompt } from "./ui/SharePrompt";
import { Icon } from "./ui/Icon";
import "@fontsource-variable/nunito";
import "@fontsource/mountains-of-christmas/700.css";
import "./style.css";
import "./ui/overlays.css";

function Shop() {
  const [companions, showHelpers] = useState(false);
  const [open, set] = useState(false);
  const panel = useRef<HTMLElement>(null);
  async function closeShop() {
    const node = panel.current;
    if (!node || node.inert) return;
    node.inert = true;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const exit = node.animate(
        [
          { translate: "0 0", opacity: 1 },
          { translate: "110% 0", opacity: 0 },
        ],
        { duration: 220, easing: "ease-in", fill: "forwards" },
      );
      await exit.finished.catch(() => {});
    }
    set(false);
  }
  const s = useGame();
  return open ? (
    <aside ref={panel} id="shop" className="panel shop">
      <header className="flex items-center gap-3">
        <ShoppingBag size={23} />
        Shop
        <button aria-label="Close shop" className="ml-auto" onClick={closeShop}>
          <ChevronRight />
        </button>
      </header>
      <div className="shop-tabs">
        <button aria-pressed={!companions} onClick={() => showHelpers(false)}>
          Tree
        </button>
        <button aria-pressed={companions} onClick={() => showHelpers(true)}>
          Helpers
        </button>
      </div>
      <div className="shop-list" key={String(companions)}>
        {companions && (
          <div className="helper-info">
            <b>
              Player level {playerLevel(s)} ·{" "}
              {Math.floor(s.xp).toLocaleString()} /{" "}
              {levelXP(playerLevel(s) + 1).toLocaleString()} XP
            </b>
            <p>
              Each snowflake earned gives 1 XP. Gain +1 per tap every 5 levels.
            </p>
            <p>
              Helpers tap for {clickValue(s)} ❄ each while you play. Only your
              own taps count on the leaderboard.
            </p>
          </div>
        )}
        {items
          .filter((k) => isHelper(k) === companions)
          .map((k) => {
            const item = catalog[k],
              cost = price(s, k),
              max = s[k] >= item.max;
            const helper = isHelper(k) ? helpers[k] : null;
            const locked = helper && playerLevel(s) < helper.level;
            return (
              <section key={k}>
                {(k === "power" || k === "red") && (
                  <h3>{k === "power" ? "Upgrades" : "Decorations"}</h3>
                )}
                <button
                  className="row"
                  disabled={max || !!locked || s.balance < cost}
                  onClick={() => {
                    buy(k);
                    chime(true);
                  }}
                >
                  <Icon item={k} />
                  <span className="flex-1 text-left">
                    {item.name}
                    <small>
                      {helper
                        ? `${helper.rate} ${helper.rate === 1 ? "tap" : "taps"}/s · +${helper.rate * clickValue(s)} ❄/s`
                        : item.income
                          ? `+${item.income} / sec`
                          : "+1 / click"}
                      {!helper && s[k] > 0 && `  ·  ×${s[k]}`}
                    </small>
                  </span>
                  <b>
                    {locked ? (
                      `Lv. ${helper.level}`
                    ) : max ? (
                      helper ? (
                        "Active"
                      ) : (
                        "MAX"
                      )
                    ) : (
                      <>
                        <Snowflake size={15} />
                        {cost.toLocaleString("en-US")}
                      </>
                    )}
                  </b>
                </button>
              </section>
            );
          })}
        {companions && (
          <p className="helper-next">
            Next click bonus at level {(levelBonus(s) + 1) * 5}
          </p>
        )}
      </div>
    </aside>
  ) : (
    <button
      aria-controls="shop"
      aria-expanded={open}
      className="panel show flex gap-2 items-center"
      onClick={() => set(true)}
    >
      <ShoppingBag size={20} />
      Shop
    </button>
  );
}
function SoundControl() {
  const s = useGame();
  const [expanded, setExpanded] = useState(false);
  const touch = useRef(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!expanded) return;
    const close = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setExpanded(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [expanded]);
  return (
    <div
      className="sound-dock"
      ref={ref}
      data-open={expanded}
      onPointerDown={(e) => {
        touch.current = e.pointerType === "touch";
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setExpanded(false);
          (e.target as HTMLElement).blur();
        }
      }}
    >
      <button
        aria-label="Toggle sound"
        aria-pressed={s.sound && s.volume > 0}
        className="panel"
        onClick={(event) => {
          if (event.detail && touch.current && !expanded) {
            setExpanded(true);
            return;
          }
          useGame.setState({
            sound: !s.sound || !s.volume,
            volume: s.volume || initial.volume,
          });
          chime();
        }}
      >
        {s.sound && s.volume ? <Volume2 /> : <VolumeX />}
      </button>
      <div className="slider-wrap">
        {" "}
        <div className="volume-control panel flex gap-2 items-center">
          <input
            id="volume"
            aria-label="Volume"
            className="accent-emerald-300 cursor-pointer h-6"
            type="range"
            min="0"
            max="100"
            value={s.sound ? s.volume : 0}
            onChange={(e) => {
              const volume = e.currentTarget.valueAsNumber;
              useGame.setState({ volume, sound: volume > 0 });
            }}
          />
          <output htmlFor="volume">{s.sound ? s.volume : 0}%</output>
        </div>
      </div>
    </div>
  );
}
function ResetButton({ onReset }: { onReset: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        className="reset-button"
        onClick={() => dialog.current?.showModal()}
      >
        <RotateCcw size={19} strokeWidth={2.7} aria-hidden="true" /> Reset
        progress
      </button>
      <dialog
        className="panel reset-dialog"
        ref={dialog}
        aria-labelledby="reset-title"
        aria-describedby="reset-description"
      >
        <div className="reset-emblem">
          <RotateCcw size={26} strokeWidth={2.7} aria-hidden="true" />
        </div>
        <h2 id="reset-title">Reset progress?</h2>
        <p id="reset-description">
          Your player and tree will return to level 1. You’ll lose all XP,
          snowflakes, helpers, upgrades and decorations.{" "}
          <strong>This can’t be undone.</strong>
        </p>
        <div className="flex gap-3">
          <button
            className="keep-button"
            autoFocus
            onClick={() => dialog.current?.close()}
          >
            Cancel
          </button>
          <button
            className="reset-button"
            onClick={() => {
              dialog.current?.close();
              resetProgress();
              onReset();
            }}
          >
            Yes, reset
          </button>
        </div>
      </dialog>
    </>
  );
}
function PlayerLevel() {
  const s = useGame();
  const level = playerLevel(s);
  const start = levelXP(level),
    end = levelXP(level + 1);
  const label = `Player level ${level} · ${Math.floor(s.xp).toLocaleString()} / ${end.toLocaleString()} XP · +${levelBonus(s)} per click from levels`;
  return (
    <div className="level-strip" title={label} aria-label={label} role="group">
      <span key={level}>★ Lv. {level}</span>
      <progress aria-label="Player XP" value={s.xp - start} max={end - start} />
      XP
    </div>
  );
}
function Hud() {
  const s = useGame(),
    [settings, set] = useState(false);
  const cost = price(s, "growth"),
    max = s.growth >= catalog.growth.max;
  return (
    <>
      <div className="balance panel">
        <div className="balance-count">
          <Snowflake className="crystal" />
          <div>
            <strong>{Math.floor(s.balance).toLocaleString("en-US")}</strong>
            <small>+{income(s)} / sec</small>
          </div>
        </div>
        <PlayerLevel />
      </div>
      <h1>Christmas Clicker</h1>
      <div className="controls flex gap-2 items-center">
        <SoundControl />
        <button
          aria-label="Settings"
          className="panel"
          onClick={() => set(!settings)}
        >
          <Settings />
        </button>
      </div>
      {settings && (
        <div className="panel settings">
          <div className="flex justify-between mb-3">
            Settings
            <button aria-label="Close settings" onClick={() => set(false)}>
              <X size={20} />
            </button>
          </div>
          <button
            type="button"
            className="snow-switch flex justify-between items-center w-full"
            role="switch"
            aria-label="Snowfall"
            aria-checked={s.snow}
            onClick={() => useGame.setState((state) => ({ snow: !state.snow }))}
          >
            Snowfall <span>{s.snow ? "On" : "Off"}</span>
          </button>
          <fieldset className="mt-4">
            <legend>Graphics</legend>
            <div className="quality flex gap-1 mt-2">
              {(Object.keys(graphicsPresets) as Graphics[]).map((graphics) => (
                <button
                  key={graphics}
                  aria-pressed={graphics === s.graphics}
                  onClick={() => useGame.setState({ graphics })}
                >
                  {graphics}
                </button>
              ))}
            </div>
          </fieldset>
          <ResetButton onReset={() => set(false)} />
          <small className="mt-3">
            Drag to rotate · Scroll or pinch to zoom
          </small>
        </div>
      )}
      <Shop />
      <SharePrompt />
      <button
        className="panel progress"
        disabled={max || s.balance < cost}
        onClick={() => {
          buy("growth");
          chime(true);
        }}
      >
        <div className="flex items-center gap-2">
          <TreePine color="#83efbb" fill="#278e6e" size={22} />
          Tree Level {s.growth + 1}
          <span className="ml-auto flex items-center gap-1">
            <MousePointerClick size={16} />+{clickValue(s)} / click
          </span>
        </div>
        <div className="track">
          <div
            style={{
              width:
                (max ? 100 : Math.min(100, (s.balance / cost) * 100)) + "%",
            }}
          />
        </div>
        <small>
          {max
            ? "Fully grown"
            : s.balance >= cost
              ? `Grow tree · ${cost.toLocaleString("en-US")} ❄`
              : `${Math.floor(s.balance)} / ${cost} ❄`}
        </small>
      </button>
    </>
  );
}
export function App() {
  return (
    <>
      <World />
      <Hud />
      <Players />
      <footer className="creator-credit">Made by Pranav Raj</footer>
    </>
  );
}
