type AnansiFigureProps = {
  readonly blinking: boolean;
};

/**
 * Inline Anansi storyteller so the eyes can be animated from CSS.
 * Mirrors public/anansi-storyteller.svg (used unchanged on secondary pages).
 */
export function AnansiFigure({ blinking }: AnansiFigureProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 260 310"
      className={blinking ? 'anansi-peek is-blinking' : 'anansi-peek'}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="anansi-shirt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3f8fe0" />
          <stop offset=".55" stopColor="#2366b1" />
          <stop offset="1" stopColor="#184b86" />
        </linearGradient>
        <linearGradient id="anansi-abdomen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d4f84" />
          <stop offset="1" stopColor="#102a47" />
        </linearGradient>
        <linearGradient id="anansi-face" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e8f2fb" />
        </linearGradient>
        <linearGradient id="anansi-kente-shade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#11233a" stopOpacity=".28" />
          <stop offset=".16" stopColor="#11233a" stopOpacity="0" />
          <stop offset=".84" stopColor="#11233a" stopOpacity="0" />
          <stop offset="1" stopColor="#11233a" stopOpacity=".3" />
        </linearGradient>
        <pattern id="anansi-kente" width="38" height="84" patternUnits="userSpaceOnUse">
          <rect width="38" height="84" fill="#e9b72f" />
          <rect y="0" width="38" height="13" fill="#156c49" />
          <rect y="13" width="19" height="13" fill="#b9352d" />
          <rect x="19" y="13" width="19" height="13" fill="#f3c843" />
          <rect y="26" width="38" height="4" fill="#12233c" />
          <rect y="30" width="38" height="16" fill="#1b6a47" />
          <rect x="8" y="32" width="10" height="12" fill="#f3c843" />
          <rect x="27" y="32" width="10" height="12" fill="#f3c843" />
          <rect y="46" width="38" height="2" fill="#12233c" />
          <rect y="48" width="16" height="17" fill="#b9352d" />
          <rect x="16" y="48" width="22" height="17" fill="#e9b72f" />
          <rect x="24" y="51" width="6" height="11" fill="#12233c" />
          <rect y="65" width="38" height="2" fill="#f3c843" />
          <rect y="67" width="38" height="17" fill="#156c49" />
          <path d="M0 75l9-6 9 6 10-6 10 6" fill="none" stroke="#f3c843" strokeWidth="2" />
        </pattern>
        <clipPath id="anansi-kente-clip">
          <path d="M82 162Q130 150 178 162L191 199Q184 231 164 246Q130 258 96 246Q76 231 69 199Z" />
        </clipPath>
      </defs>

      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g stroke="#12365b" strokeWidth="8.5">
          <path d="M101 135C72 99 32 102 17 139 9 160 8 181 7 197" />
          <path d="M96 153C59 140 32 164 24 193 17 221 13 244 8 263" />
          <path d="M95 173C63 174 44 205 37 232 31 259 24 282 21 300" />
          <path d="M159 135C188 99 228 102 243 139 251 160 252 181 253 197" />
          <path d="M164 153C201 140 228 164 236 193 243 221 247 244 252 263" />
          <path d="M165 173C197 174 216 205 223 232 229 259 236 282 239 300" />
        </g>
        <g stroke="#4f91d1" strokeWidth="2.8" opacity=".85">
          <path d="M101 135C72 99 32 102 17 139 9 160 8 181 7 197" />
          <path d="M96 153C59 140 32 164 24 193 17 221 13 244 8 263" />
          <path d="M95 173C63 174 44 205 37 232 31 259 24 282 21 300" />
          <path d="M159 135C188 99 228 102 243 139 251 160 252 181 253 197" />
          <path d="M164 153C201 140 228 164 236 193 243 221 247 244 252 263" />
          <path d="M165 173C197 174 216 205 223 232 229 259 236 282 239 300" />
        </g>
      </g>

      <path
        d="M100 195C86 225 94 272 130 299 166 272 174 225 160 195Z"
        fill="url(#anansi-abdomen)"
        stroke="#12365b"
        strokeWidth="2.5"
      />
      <path
        d="M115 268Q130 281 145 268"
        fill="none"
        stroke="#8fc0ee"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity=".55"
      />

      <path
        d="M96 103C108 95 152 95 164 103 173 127 177 149 174 170 156 180 104 180 86 170 83 148 87 126 96 103Z"
        fill="url(#anansi-shirt)"
        stroke="#12365b"
        strokeWidth="2.5"
      />
      <path d="M108 100Q130 122 152 100L144 96Q130 112 116 96Z" fill="#f8fbff" />
      <path d="M130 114V169" fill="none" stroke="#d9ebff" strokeWidth="1.4" opacity=".55" />
      <circle cx="130" cy="127" r="1.8" fill="#eef6ff" opacity=".9" />
      <circle cx="130" cy="143" r="1.8" fill="#eef6ff" opacity=".9" />
      <circle cx="130" cy="159" r="1.8" fill="#eef6ff" opacity=".9" />

      <path d="M82 162Q130 150 178 162L191 199Q184 231 164 246Q130 258 96 246Q76 231 69 199Z" fill="#e9b72f" />
      <g clipPath="url(#anansi-kente-clip)">
        <rect x="64" y="146" width="132" height="116" fill="url(#anansi-kente)" />
        <rect x="64" y="146" width="132" height="116" fill="url(#anansi-kente-shade)" />
        <path
          d="M111 157Q106 205 115 251M149 157Q156 204 146 250"
          fill="none"
          stroke="#704800"
          strokeWidth="1.3"
          opacity=".28"
        />
      </g>
      <path
        d="M82 162Q130 150 178 162L191 199Q184 231 164 246Q130 258 96 246Q76 231 69 199Z"
        fill="none"
        stroke="#12365b"
        strokeWidth="2.5"
      />
      <path
        d="M83 163Q130 152 177 163"
        fill="none"
        stroke="#f8d65a"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g stroke="#12365b" strokeWidth="9">
          <path d="M98 127C78 132 43 126 27 107 15 92 10 78 10 63" />
          <path d="M162 127C182 132 217 126 233 107 245 92 250 78 250 63" />
        </g>
        <g stroke="#5a9fe0" strokeWidth="3">
          <path d="M98 127C78 132 43 126 27 107 15 92 10 78 10 63" />
          <path d="M162 127C182 132 217 126 233 107 245 92 250 78 250 63" />
        </g>
      </g>

      <rect x="119" y="92" width="22" height="16" rx="7" fill="#f3f8fd" stroke="#12365b" strokeWidth="2" />
      <ellipse cx="130" cy="66" rx="37" ry="35" fill="url(#anansi-face)" stroke="#12365b" strokeWidth="2.5" />
      <path
        d="M108 53Q116 49 123 53M137 53Q144 49 152 53"
        fill="none"
        stroke="#285076"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <g className="anansi-eyes">
        <ellipse cx="116" cy="65" rx="6" ry="8" fill="#12365b" />
        <ellipse cx="144" cy="65" rx="6" ry="8" fill="#12365b" />
        <circle cx="118" cy="62" r="2" fill="#ffffff" />
        <circle cx="146" cy="62" r="2" fill="#ffffff" />
      </g>
      <path d="M129 69Q127 74 132 74" fill="none" stroke="#35536f" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M116 80Q130 91 145 79" fill="none" stroke="#12365b" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="105" cy="79" r="5" fill="#d9867c" opacity=".22" />
      <circle cx="155" cy="79" r="5" fill="#d9867c" opacity=".22" />
    </svg>
  );
}
