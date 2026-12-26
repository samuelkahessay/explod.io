export default function RocketArt({ snow }: { snow: boolean }) {
  return <svg className="rocket-art" aria-hidden="true" viewBox="0 0 620 550" fill="none">
    <defs>
      <linearGradient id="shell" x2="0" y2="1">
        <stop stopColor="#8ea1ad"/><stop offset=".24" stopColor="#fffbea"/>
        <stop offset=".64" stopColor="#e5dfcb"/><stop offset=".65" stopColor="#b9b6ab"/>
        <stop offset="1" stopColor="#686a71"/>
      </linearGradient>
      <linearGradient id="nose" x2="0" y2="1">
        <stop stopColor="#ffba58"/><stop offset=".35" stopColor="#ff622e"/>
        <stop offset=".68" stopColor="#eb391c"/><stop offset="1" stopColor="#8f2016"/>
      </linearGradient>
      <radialGradient id="heat">
        <stop stopColor="#ff9b24" stopOpacity=".55"/><stop offset="1" stopColor="#ff4917" stopOpacity="0"/>
      </radialGradient>
      <pattern id="dots" width="8" height="8" patternUnits="userSpaceOnUse">
        <circle cx="4" cy="4" r="1.5" fill="#fff9df" opacity=".4"/>
      </pattern>
    </defs>
    <circle cx="325" cy="264" r="213" fill="url(#dots)" opacity=".5"/>
    <circle cx="325" cy="264" r="185" stroke="#ffffff" opacity=".13" strokeDasharray="4 8"/>
    <path d="M80 486L222 298 70 330 233 242 146 120 300 207 388 40 392 156 590 97 457 256 583 337 391 327 355 488 302 359Z" fill="#ff5728" opacity=".18"/>
    <g transform="translate(320 253) rotate(-38)">
      {[-151,-90,-65,82,118,145].map((y,i) => <path key={y} d={'M' + (-340 + i * 21) + ' ' + y + 'h' + (i % 2 ? 230 : 115)} stroke={i % 2 ? '#fb6637' : '#ffbb70'} strokeWidth={i % 3 + 1} opacity=".8"/>)}
      <ellipse cx="-158" rx="272" ry="155" fill="url(#heat)"/>
      <path d="M-138 -32L-345 -56 -266 -30 -493 0 -301 17 -367 46 -138 28Z" fill="#ff4e1f"/>
      <path d="M-139 -23L-253 -22 -215 -13 -425 0 -212 13 -244 23 -139 19Z" fill="#ffe789"/>
      <path d="M-150 -13L-325 0 -150 13" fill="white"/>
      <g stroke="#14151c" strokeWidth="6" strokeLinejoin="round">
        <path d="M-105 -43L-176 -101 -87 -101 -15 -48 M-105 43L-176 101 -87 101 -15 48" fill="url(#nose)"/>
        <path d="M-118 -32L-161 -42V42L-118 32Z" fill="#5a5960"/>
        <path d="M-128 -40Q-54 -72 77 -57L85 57Q-54 72 -128 40Z" fill="url(#shell)"/>
        <path d="M70 -58Q164 -51 237 0Q164 51 70 58Z" fill="url(#nose)"/>
        <path d="M-125 -43L-93 -51V51L-125 43Z" fill="#383940"/>
        <path d="M-88 -53L-65 -57V57L-88 53Z" fill="#ff692e"/>
        <circle cx="17" r="36" fill="#3e4650"/>
        <circle cx="17" r="25" fill="#141921"/>
        <path d="M-145 -7L-37 -12 -18 0 -37 12 -145 7Z" fill="url(#nose)"/>
      </g>
      <path d="M23 -20L1 3H15L10 20 34 -4H19Z" fill="#ffb44c"/>
      <path d="M89 -41Q154 -33 194 -9" stroke="#fff3ae" strokeWidth="6" strokeLinecap="round"/>
      {[-32,-16,0,16,32].map(y => <circle key={y} cx="-107" cy={y} r="2.5" fill="#a6b9c9"/>)}
    </g>
    {Array.from({ length: 46 }, (_, i) => <circle key={i} cx={(i * 157) % 606} cy={(i * 103) % 522} r={1 + i % 3} fill={snow ? '#dff7ff' : '#ff9c58'} opacity={0.3 + i % 6 / 9}/>)}
  </svg>;
}
