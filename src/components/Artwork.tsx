/* Decorative packaging motif for the fictional sample, independent of the data views. */
export function Artwork() {
  return (
    <svg className="art" viewBox="0 0 460 220" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="leftSide" x2=".2" y2="1">
          <stop stopColor="#EAE6FF" />
          <stop offset="1" stopColor="#C4BCFD" />
        </linearGradient>
        <linearGradient id="darkSide" x2=".85" y2="1">
          <stop stopColor="#ADA2FA" />
          <stop offset="1" stopColor="#8579E9" />
        </linearGradient>
        <linearGradient id="lid" x2="1" y2=".5">
          <stop stopColor="#F7F6FF" />
          <stop offset="1" stopColor="#DFDAFF" />
        </linearGradient>
        <linearGradient id="warehouse" x1="0" x2="1">
          <stop stopColor="#aaa1f1" stopOpacity="0" />
          <stop offset=".5" stopColor="#aba2ed" />
          <stop offset="1" stopColor="#a9a2ec" stopOpacity=".5" />
        </linearGradient>
        <pattern id="industrial" width="6" height="5" patternUnits="userSpaceOnUse">
          <path d="M1 0v5" stroke="#bfb6f4" />
        </pattern>
        <pattern id="dots" width="10" height="10" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1.1" fill="#cdc6fa" />
        </pattern>
        <g id="box" stroke="#6657CE" strokeWidth="1.35" strokeLinejoin="round">
          <path d="m0 33 71-33 76 33-72 34z" fill="url(#lid)" />
          <path d="m0 33 75 34v78L0 110z" fill="url(#leftSide)" />
          <path d="m75 67 72-34v78l-72 34z" fill="url(#darkSide)" />
          <path d="m34 17 76 34v23l11-5V46L45 12z" fill="#7564DF" strokeWidth=".75" />
          <path d="M109.8 51 121 46v23l-11 5z" fill="#5546B3" stroke="none" />
          <path d="m10 59 34 15v23L10 82z" fill="#fff" strokeWidth=".65" />
          <g transform="translate(14,66) skewY(24)" stroke="#5445B5">
            <path d="M0 0v9m3-9v9m4-9v9m7-9v9m5-9v9m5-9v9" strokeWidth="1.8" />
            <path d="M5 0v9m5-9v9m2-9v9m4-9v9m6-9v9M0 12h15m2 0h5" strokeWidth=".8" />
          </g>
          <g
            transform="translate(121 90) skewY(-25)"
            strokeWidth="2.1"
            strokeLinecap="round"
            stroke="#5042b9"
          >
            <path d="M0 15h16M4 11V0L1 4M4 0l3 4m5 7V0L9 4m3-4 3 4" />
          </g>
          <path d="m5 104 64 30m13 1 60-28" strokeWidth=".6" opacity=".58" />
        </g>
      </defs>
      <g stroke="url(#warehouse)" strokeWidth="1.1" strokeLinejoin="round">
        <path
          fill="#eeeafd"
          fillOpacity=".6"
          d="M4 157h442M32 157v-35l54-22v22l50-22v22l52-22v58m-97-39 2-48h12l2 41m4-2 2-64h12l2 60m199 51V94l30-17 27 17v63m-17-74V57h16v36l22-13v77M69 119v-7m24-36h12m8-24h12M147 88V76h46v55m-49-54 25-24 27 24m192 40h38v41"
        />
        <path
          d="M36 131h144v13H36zm153-43h-30v13h30zm152 13h30v12h-30zm-2 23h30v33h-30zm53 2h23v17h-23z"
          fill="url(#industrial)"
        />
        <path d="M41 136h133m168-29h27M78 157v-25m58 0v25m-65-3v-26M4 164h118m-47 6h100m168-3h110M141 42h13q2-10 13-8 6-18 23-4 12-4 15 6h17m124 7h11q5-10 14-7 12-16 22 0 14-2 17 7h23" />
      </g>
      <path d="M167 143 269 100l162 67-120 48-72-19-87 8-69-26z" fill="#dcd7fa" opacity=".57" />
      <path d="M125 164 259 116l140 48-86 39-79-14-66 8-59-25z" fill="#c2baf9" opacity=".57" />
      <path fill="url(#dots)" d="M185 19h140v91H185z" />
      <g stroke="#9386ee" strokeWidth="1.4" strokeLinecap="round">
        <path
          d="M32 101C75 52 112 75 84 88 50 105 62 9 174 21M338 32q73-19 89 38"
          strokeDasharray="3 5"
        />
        <circle cx="32" cy="101" r="3" fill="#bfb7fe" />
        <path d="M423 66l5 6 3-8" />
      </g>
      <use href="#box" transform="translate(192 15) scale(1.11 1.1)" />
      <use href="#box" transform="translate(112 79) scale(.85 .83)" />
      <use href="#box" transform="translate(255 99) scale(.84 .8)" />
      <path
        d="M165 62h13m-6-6v12m209-3h12m-6-6v12M85 150h10m-5-5v10"
        stroke="#9084ec"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}
