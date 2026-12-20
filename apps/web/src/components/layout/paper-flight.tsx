/** Inline so the folds follow the selected theme without a second asset. */
export function PaperFlight() {
  const ink = '#17191e',
    paper = '#fffdf3',
    peach = '#ffbb8f',
    gold = '#ffc44c';
  return (
    <svg
      viewBox="0 0 600 466"
      aria-hidden="true"
      className="w-full"
      stroke={ink}
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <g stroke="var(--ui-ink)" strokeWidth="2.6">
        <path
          d="M36 137h98c-2-13-12-19-25-18-5-34-58-34-57 1q-16 1-16 17Zm426 195h107q-2-18-23-18c-5-40-62-36-62 1q-18-2-22 17Z"
          fill="var(--ui-subtle)"
        />
        <path d="m10 326 100-26m-66 36 84-22M162 424l81-27m-24 31 71-24M509 110l24-20m-12 35 32-10" />
        <path
          d="M179 38q2 24 21 25-19 3-21 25-3-22-21-25 18-2 21-25Zm284 345q2 18 18 21-17 3-18 21-3-18-19-21 16-3 19-21Z"
          fill={gold}
        />
      </g>
      {/* Far wing and underside */}
      <path d="M48 248 578 145 248 321Z" fill="var(--ui-primary)" />
      <path d="M48 248 226 303 578 145 223 313Z" fill={ink} />
      <path d="M224 306 578 145 259 396Z" fill="var(--ui-chart-primary)" />
      <path d="m259 396 66-115 253-136Z" fill={ink} />
      {/* Rear passenger */}
      <g transform="rotate(-10 221 200)">
        <path
          d="M243 152c-14-63-61-66-93-40-18 15-19 32-47 31-26-1-37 24-24 39-22 23 14 59 39 42 16 19 53 15 62-3l44-28Z"
          fill={ink}
        />
        <path
          d="M111 157q-15-3-21 12m34-9q31-3 42-28"
          stroke={paper}
          strokeWidth="2"
        />
        <path d="M147 265q9-61 45-77l35-7q33 6 50 58l-59 47Z" fill="#ff835f" />
        <path d="m190 167 3 27q23 22 36-3l-5-21" fill={peach} />
        <path
          d="M177 146c16-1 32-9 36-26q11 17 29 18l2 15 8 10-8 4c0 28-30 25-48 10l-11-16c-24 5-23-25-8-15Z"
          fill={peach}
        />
        <ellipse cx="231" cy="152" rx="3" ry="5" fill={ink} stroke="none" />
        <path d="M218 164q4 9 13 7m-56-17 5 2M219 138l8 1" strokeWidth="2.6" />
        <path d="m177 227-7 30 42 15m-76-45q7-29 43-28" />
        <path d="M190 262h47l16-51h71l-18 61-111 1Z" fill="#b5cbff" />
        <path d="M243 261h59" />
        <circle cx="280" cy="237" r="6" fill={paper} strokeWidth="2.4" />
        <path
          d="M196 263q2-21 22-16 22 7 15 16Zm24-9 4 8m-13-7 3 7"
          fill={peach}
          strokeWidth="2.7"
        />
      </g>
      {/* Scout */}
      <g transform="rotate(-8 364 139)">
        <path d="M282 256q3-80 45-108l50-4q29 8 53 63l-80 32Z" fill="#81acfa" />
        <path d="M320 148q25 16 61 0l-1-13-60-4Z" fill={gold} />
        <path
          d="M313 108q-20-5-18-20-12-19 13-27l68-8 10 55-57 20Z"
          fill={ink}
        />
        <path
          d="M328 111c-30 6-27-30-7-20l3-22h55l11 35-7 5q0 32-28 28l1 8-27-7Z"
          fill="#b96b42"
        />
        <path d="M362 115q4 7 13 7m-59-23 5 3" strokeWidth="2.5" />
        <path d="M296 73q-4-40 34-48 36-7 51 31l-43 21Z" fill={gold} />
        <path
          d="M339 25q-23 0-19 39M305 85q-19 1-15-14 0-8 15-9l75-16q15 0 11 16l-7 5Z"
          fill={gold}
        />
        <path d="m303 73 2 8m10-12 2 9m10-11 2 8m10-11 2 8" strokeWidth="2.4" />
        <path d="M334 85 431 61l8 45-93 4Z" fill={ink} />
        <ellipse cx="438" cy="82" rx="17" ry="24" fill="#b6d8ff" />
        <path d="M349 92 409 77l8 45-65-3Z" fill={ink} />
        <ellipse cx="414" cy="99" rx="18" ry="24" fill="#b6d8ff" />
        <path
          d="m410 94 6-7m-6 18 12-13m16-14 6-7"
          stroke={paper}
          strokeWidth="3"
        />
        <path
          d="M342 153q20-17 14-39-2-21 6-23 2-13 11-11 5-11 12-5 7-6 11 3l3 12q-9 1-8 11l-9 20q-4 27-19 49"
          fill="#b96b42"
        />
        <path d="m362 91 1 11m10-22 2 18m10-23 2 18" strokeWidth="2.5" />
        <path
          d="M308 167q-28 42 14 49 36 4 67-65l-39-20-23 36"
          fill="#81acfa"
        />
        <path d="m347 140 37 20m-62 14 7-9" />
      </g>
      {/* Close wing */}
      <path d="m224 306 354-161-301 151-18 100Z" fill={paper} />
      <path d="M277 296 578 145 411 391Z" fill="var(--ui-primary)" />
      <path d="m281 295 130 90 167-240-167 246Z" fill={ink} />
      <path d="m376 297 19 12 31-39" strokeWidth="10" />
    </svg>
  );
}
