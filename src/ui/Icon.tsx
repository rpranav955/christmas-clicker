import { helpers, isHelper, type Item } from "../game/config";
export function Icon({ item }: { item: Item }) {
  if (isHelper(item))
    return (
      <span aria-hidden="true" className="helper-icon">
        {helpers[item].icon}
      </span>
    );
  return (
    <svg
      viewBox="0 0 48 48"
      width="42"
      height="42"
      className="shrink-0 drop-shadow-md"
    >
      {item === "power" && (
        <g strokeLinejoin="round">
          <path
            d="M17 35 10 8 36 23 25 26 32 37 26 41 19 29Z"
            fill="#effaff"
            stroke="#7ccfff"
            strokeWidth="2"
          />
          <path
            d="M33 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM9 28l2 4 4 2-4 1-2 5-1-5-5-1 5-2Z"
            fill="#ffdc69"
          />
        </g>
      )}
      {item === "growth" && (
        <>
          <path fill="#b56237" d="M20 34h8v10h-8z" />
          {[0, 1, 2].map((i) => (
            <path
              key={i}
              d={`M24 ${17 - i * 7} L${4 + i * 4} ${38 - i * 9} Q24 ${44 - i * 9} ${44 - i * 4} ${38 - i * 9}Z`}
              fill={["#129566", "#34c477", "#81e790"][i]}
            />
          ))}
        </>
      )}
      {item === "red" && (
        <>
          <circle
            cx="24"
            cy="8"
            r="5"
            fill="none"
            stroke="#ffda76"
            strokeWidth="2"
          />
          <rect x="18" y="10" width="12" height="7" rx="2" fill="#ffc448" />
          <circle cx="24" cy="29" r="15" fill="#c91240" />
          <circle cx="22" cy="27" r="13" fill="#ff334d" />
          <ellipse cx="17" cy="22" rx="3" ry="4" fill="#ffbba9" />
        </>
      )}
      {item === "candy" && (
        <g
          transform="rotate(26 24 24)"
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
        >
          <path stroke="white" d="M16 43V15a9 9 0 0 1 18 0" />
          <path
            stroke="#ff364c"
            strokeDasharray="5 6"
            strokeLinecap="butt"
            d="M16 43V15a9 9 0 0 1 18 0"
          />
        </g>
      )}
      {item === "lights" && (
        <>
          <path
            stroke="#43c593"
            strokeWidth="3"
            fill="none"
            d="M2 8Q22 36 46 8"
          />
          {["#ff5259", "#ffda58", "#5beaff"].map((c, i) => (
            <ellipse
              key={c}
              cx={9 + i * 15}
              cy={i === 1 ? 32 : 24}
              rx="5"
              ry="8"
              fill={c}
              style={{ filter: `drop-shadow(0 0 3px ${c})` }}
            />
          ))}
        </>
      )}
      {item === "star" && (
        <path
          fill="#ffcd39"
          stroke="#ffe894"
          strokeLinejoin="round"
          strokeWidth="2"
          d="M24 3l6 14 15 1-12 10 4 15-13-8-13 8 4-15L3 18l15-1Z"
        />
      )}
    </svg>
  );
}
