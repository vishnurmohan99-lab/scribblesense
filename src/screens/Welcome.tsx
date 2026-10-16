import { Arrow } from '../components/Icons'

const STARS = [
  { x: 330, y: 230, s: 38, c: '#F5B342' }, { x: 840, y: 250, s: 30, c: '#F5B342' },
  { x: 1060, y: 520, s: 44, c: '#F5B342' }, { x: 120, y: 640, s: 28, c: '#F5B342' },
]
const SQUARES = [
  { x: 80, y: 210, c: '#F26B21', r: 20 }, { x: 1010, y: 190, c: '#E14578', r: -10 },
  { x: 60, y: 440, c: '#2CC8C0', r: 30 }, { x: 1120, y: 360, c: '#2CC8C0', r: -20 },
  { x: 700, y: 540, c: '#E14578', r: 15 }, { x: 150, y: 700, c: '#7ED957', r: 10 },
]
const STAR_CLIP = 'polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)'

const ACTIVITIES = [
  { img: 'm5.png', label: 'Write the alphabet', ring: '#7B2FBF', x: 190, y: 225, h: 140 },
  { img: 'm3.png', label: 'Copy a sentence', ring: '#E14578', x: 150, y: 445, h: 150 },
  { img: 'm6.png', label: 'Listen and write', ring: '#2D7EE8', x: 780, y: 225, h: 140 },
  { img: 'm4.png', label: 'Free writing', ring: '#D9232D', x: 820, y: 445, h: 130 },
]

export function WelcomeScreen({ name, onStart }: { name: string; onStart: () => void }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#F6FAFD]">
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#E9F1F8] to-transparent" />
      {STARS.map((s, i) => (
        <div key={i} className="absolute" style={{ left: s.x, top: s.y, width: s.s, height: s.s, background: s.c, clipPath: STAR_CLIP }} />
      ))}
      {SQUARES.map((s, i) => (
        <div key={i} className="absolute h-[26px] w-[26px] rounded-[4px]" style={{ left: s.x, top: s.y, background: s.c, transform: `rotate(${s.r}deg)` }} />
      ))}

      <div className="absolute left-10 top-5 h-[49px] w-[150px] overflow-hidden">
        <img src="/assets/scribblesense-logo.png" alt="ScribbleSense" className="absolute max-w-none" style={{ width: 257, left: -49, top: -40 }} />
      </div>

      <div className="absolute inset-x-10 top-[84px] flex h-[104px] items-center justify-between rounded-md bg-[#E14578] px-8 text-white">
        <div>
          <div className="text-[40px] font-bold leading-tight">Let's start your writing adventure, {name}!</div>
          <div className="text-[20px]">Four fun writing games. Use your pencil and do your best.</div>
        </div>
        <div className="flex h-[84px] w-[84px] flex-none items-center justify-center rounded-[22px] bg-white">
          <div className="h-[38px] w-[60px] overflow-hidden relative">
            <img src="/assets/scribblesense-logo.png" alt="" className="absolute max-w-none" style={{ width: 160, left: -30, top: -25 }} />
          </div>
        </div>
      </div>

      {ACTIVITIES.map((a) => (
        <div key={a.label} className="absolute flex w-[230px] flex-col items-center gap-2" style={{ left: a.x, top: a.y }}>
          <div className="flex h-[160px] w-[190px] items-center justify-center rounded-[48%_52%_46%_54%/55%_45%_55%_45%] border-[3px] bg-white/60" style={{ borderColor: a.ring }}>
            <img src={`/assets/${a.img}`} alt="" style={{ height: a.h }} className="object-contain" />
          </div>
          <div className="text-center text-[24px] font-bold text-ink">{a.label}</div>
        </div>
      ))}

      <img src="/assets/m7.png" alt="" className="absolute left-1/2 top-[290px] w-[300px] -translate-x-1/2 mix-blend-multiply" />

      <div className="absolute inset-x-0 bottom-[28px] flex flex-col items-center gap-2">
        <div className="text-[20px] text-ink">Help us to understand your child's needs better</div>
        <button onClick={onStart} className="flex h-[72px] w-[370px] items-center justify-center gap-3 rounded-full bg-[#E14578] text-[30px] font-bold text-white shadow-lg">
          Start <Arrow size={30} />
        </button>
      </div>
    </div>
  )
}
