import { Check, Trash, Undo } from './Icons'

interface Props {
  ready: boolean
  onUndo: () => void
  onClear: () => void
  onDone: () => void
}

const tool =
  'flex h-24 flex-col items-center justify-center gap-[6px] rounded-[26px] border-[3px] border-line bg-white text-[18px] font-medium text-ink active:bg-pink-pale'

export function ToolRail({ ready, onUndo, onClear, onDone }: Props) {
  return (
    <div className="flex w-[104px] flex-none flex-col items-stretch gap-[14px]">
      <button className={tool} onClick={onUndo}><Undo />Undo</button>
      <button className={tool} onClick={onClear}><Trash />Clear</button>
      <button
        onClick={onDone}
        className={`mt-auto flex h-[132px] flex-col items-center justify-center gap-2 rounded-[30px] border-[3px] border-pink text-[22px] font-semibold ${
          ready ? 'bg-pink text-white shadow-[0_0_0_8px_#F8C6D8]' : 'bg-white text-pink'
        }`}
      >
        <Check />Done
      </button>
    </div>
  )
}
