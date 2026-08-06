import * as React from "react"
import { cn } from "@/lib/utils"

export interface LeaderboardRankingItem {
  userId: string
  userName: string
  rank: number
  value: number
  avatarUrl?: string | null
}

interface LeaderboardRankingsProps extends React.HTMLAttributes<HTMLDivElement> {
  rankings: LeaderboardRankingItem[]
  currentUserId?: string
  showPagination?: boolean
  defaultPageSize?: number
}

export function LeaderboardRankings({
  rankings,
  currentUserId,
  showPagination = true,
  defaultPageSize = 10,
  className,
  ...props
}: LeaderboardRankingsProps) {
  const [page, setPage] = React.useState(1)
  const totalPages = Math.ceil(rankings.length / defaultPageSize)

  const paginatedData = React.useMemo(() => {
    if (!showPagination) return rankings
    const start = (page - 1) * defaultPageSize
    return rankings.slice(start, start + defaultPageSize)
  }, [rankings, page, showPagination, defaultPageSize])

  return (
    <div className={cn("space-y-3", className)} {...props}>
      <div className="flex flex-col gap-2">
        {paginatedData.map((item) => {
          const isMe = item.userId === currentUserId
          return (
            <div
              key={item.userId}
              className={cn(
                "flex items-center justify-between p-3.5 rounded-xl border transition",
                isMe ? "bg-[#00e676]/10 border-[#00e676]/40" : "bg-[#060709] border-white/[0.04] hover:border-white/10"
              )}
            >
              <div className="flex items-center gap-3">
                <span className="font-black text-xs w-6 text-center text-zinc-500">{item.rank}</span>
                <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
                  {item.avatarUrl ? (
                    <img src={item.avatarUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-xs font-bold text-[#00e676]">{item.userName[0]}</span>
                  )}
                </div>
                <span className="font-extrabold text-white text-xs">
                  {item.userName} {isMe && <span className="text-[#00e676] ml-1">(Вы)</span>}
                </span>
              </div>
              <div className="text-[#00e676] font-black text-xs">{item.value} очков</div>
            </div>
          )
        })}
      </div>

      {showPagination && totalPages > 1 && (
        <div className="flex justify-between items-center pt-3 text-xs font-bold text-zinc-400">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-1.5 bg-black/50 border border-white/10 rounded-lg disabled:opacity-30"
          >
            Назад
          </button>
          <span>{page} / {totalPages}</span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-3 py-1.5 bg-black/50 border border-white/10 rounded-lg disabled:opacity-30"
          >
            Вперед
          </button>
        </div>
      )}
    </div>
  )
}