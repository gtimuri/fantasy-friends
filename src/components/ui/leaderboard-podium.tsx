import * as React from "react"
import { cn } from "@/lib/utils"

export interface LeaderboardRanking {
  userId: string
  userName: string
  rank: number
  value: number
  avatarUrl?: string
}

interface LeaderboardPodiumProps extends React.HTMLAttributes<HTMLDivElement> {
  rankings: LeaderboardRanking[]
}

export function LeaderboardPodium({ rankings, className, ...props }: LeaderboardPodiumProps) {
  const first = rankings.find(r => r.rank === 1)
  const second = rankings.find(r => r.rank === 2)
  const third = rankings.find(r => r.rank === 3)

  return (
    <div className={cn("grid grid-cols-3 gap-3 items-end justify-center pt-8 pb-4", className)} {...props}>
      {/* 2 место */}
      <div className="flex flex-col items-center">
        {second ? (
          <>
            <div className="w-12 h-12 rounded-full border-2 border-slate-300 bg-zinc-800 flex items-center justify-center overflow-hidden mb-2 shadow-lg">
              {second.avatarUrl ? <img src={second.avatarUrl} className="w-full h-full object-cover" /> : <span className="text-sm font-bold text-white">{second.userName[0]}</span>}
            </div>
            <div className="text-xs font-black text-white truncate max-w-[100px]">{second.userName}</div>
            <div className="text-[10px] text-[#00e676] font-bold">{second.value} очков</div>
            <div className="w-full h-20 bg-gradient-to-t from-slate-400/20 to-slate-400/5 rounded-t-xl border-t border-slate-300/30 mt-2 flex items-center justify-center font-black text-slate-300 text-sm">2</div>
          </>
        ) : <div className="h-28" />}
      </div>

      {/* 1 место */}
      <div className="flex flex-col items-center -mt-6">
        {first ? (
          <>
            <div className="w-14 h-14 rounded-full border-2 border-yellow-400 bg-zinc-800 flex items-center justify-center overflow-hidden mb-2 shadow-[0_0_20px_rgba(234,179,8,0.4)]">
              {first.avatarUrl ? <img src={first.avatarUrl} className="w-full h-full object-cover" /> : <span className="text-base font-bold text-white">{first.userName[0]}</span>}
            </div>
            <div className="text-xs font-black text-white truncate max-w-[100px]">{first.userName}</div>
            <div className="text-[10px] text-[#00e676] font-bold">{first.value} очков</div>
            <div className="w-full h-28 bg-gradient-to-t from-yellow-500/20 to-yellow-500/5 rounded-t-xl border-t border-yellow-400/40 mt-2 flex items-center justify-center font-black text-yellow-400 text-base">1</div>
          </>
        ) : <div className="h-36" />}
      </div>

      {/* 3 место */}
      <div className="flex flex-col items-center">
        {third ? (
          <>
            <div className="w-12 h-12 rounded-full border-2 border-amber-600 bg-zinc-800 flex items-center justify-center overflow-hidden mb-2 shadow-lg">
              {third.avatarUrl ? <img src={third.avatarUrl} className="w-full h-full object-cover" /> : <span className="text-sm font-bold text-white">{third.userName[0]}</span>}
            </div>
            <div className="text-xs font-black text-white truncate max-w-[100px]">{third.userName}</div>
            <div className="text-[10px] text-[#00e676] font-bold">{third.value} очков</div>
            <div className="w-full h-16 bg-gradient-to-t from-amber-600/20 to-amber-600/5 rounded-t-xl border-t border-amber-600/30 mt-2 flex items-center justify-center font-black text-amber-600 text-sm">3</div>
          </>
        ) : <div className="h-24" />}
      </div>
    </div>
  )
}