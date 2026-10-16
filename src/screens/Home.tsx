const TILES: [string, string, number, number, string, string, number][] = [
  ['Practice Exercise', 'm5', 231, 410, '#7B4FD0', '52% 48% 55% 45% / 48% 55% 45% 52%', -3],
  ['Hear and Select', 'm6', 463, 357, '#3A6FD8', '46% 54% 48% 52% / 55% 45% 55% 45%', 3],
  ['Downloadable Questions', 'm8', 647, 478, '#1E7F7A', '55% 45% 50% 50% / 45% 55% 50% 50%', -4],
  ['Speed Typing', 'm4', 149, 610, '#D0102A', '50% 50% 45% 55% / 52% 48% 52% 48%', 3],
  ['Option Questions', 'm1', 681, 690, '#E14578', '48% 52% 55% 45% / 50% 50% 45% 55%', -2],
  ['Custom Game', 'm3', 255, 823, '#F0607A', '52% 48% 50% 50% / 48% 52% 48% 52%', 4],
  ['Matching Game', 'm2', 507, 830, '#19A8C8', '46% 54% 52% 48% / 55% 45% 55% 45%', -3],
]

/** Child home screen from the design. Tapping "Start Diagnosis" begins the warm-up. */
export function HomeScreen({ onStart }: { onStart: () => void }) {
  return (
    <div className="absolute inset-0">
      <div className="absolute inset-x-[26px] top-[98px] flex h-[107px] items-center justify-between rounded-[10px] bg-pink pl-[14px] pr-[26px] text-white">
        <div className="flex flex-col gap-[6px]">
          <div className="text-[32px] leading-[1.1]">Let’s start your writing adventure!</div>
          <div className="text-[18px]">Build your writing superpower with fun games and practice!</div>
        </div>
        <div className="flex h-20 w-[84px] items-center justify-center rounded-full bg-white">
          <img src="/assets/fig-logo.png" alt="" className="w-[72px]" />
        </div>
      </div>
      {TILES.map(([n, img, cx, cy, c, r, rot], i) => (
        <div key={n} className="absolute flex w-[170px] animate-bob flex-col items-center gap-[10px]" style={{ left: cx - 85, top: cy - 60, animationDelay: `${i * 0.35}s`, animationDuration: `${3 + (i % 3) * 0.6}s` }}>
          <div className="flex h-[120px] w-[132px] items-center justify-center border-[2.5px] bg-white" style={{ borderColor: c, borderRadius: r, transform: `rotate(${rot}deg)` }}>
            <div className="h-[88px] w-[92px] bg-contain bg-center bg-no-repeat" style={{ backgroundImage: `url(/assets/${img}.png)` }} />
          </div>
          <div className="w-[150px] text-center text-[21px] font-bold leading-none text-ink">{n}</div>
        </div>
      ))}
      <img src="/assets/m7.png" alt="" className="absolute left-[232px] top-[442px] w-[340px] animate-bob mix-blend-multiply" style={{ animationDuration: '4.2s' }} />
      <div className="absolute left-[372px] top-[636px] w-[90px] -rotate-[8deg] text-center text-[14px] font-bold leading-none text-white">Continue Learning</div>
      <div className="absolute inset-x-0 top-[988px] text-center text-[18px] text-ink">Help us to understand your child’s needs better</div>
      <button onClick={onStart} className="absolute left-[232px] top-[1026px] flex h-[65px] w-[370px] animate-ring items-center justify-center rounded-[30px] bg-pink text-[26px] font-bold text-white">Start Diagnosis</button>
    </div>
  )
}
