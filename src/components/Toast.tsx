export function Toast({ text }: { text: string }) {
  if (!text) return null
  return (
    <div className="absolute bottom-[90px] left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-[30px] bg-[#1d1a2b] px-7 py-[14px] text-[22px] text-white">{text}</div>
  )
}
