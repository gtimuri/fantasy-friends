"use client"

import * as React from "react"
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  EllipsisIcon,
  TrendingDown,
  TrendingUp,
} from "lucide-react"

export interface LeaderboardRankingItem {
  userId: string
  userName: string | null
  rank: number
  value: number
  byline?: string | null
  avatarUrl?: string | null
  rankChange?: number
  displayed?: boolean
}

export interface LeaderboardRankingsProps extends React.HTMLAttributes<HTMLDivElement> {
  rankings: LeaderboardRankingItem[]
  onUserClick?: (ranking: LeaderboardRankingItem) => void
  currentUserId?: string
  showPagination?: boolean
  defaultPageSize?: 10 | 25 | 50 | 100
}

const crownColorMap = {
  1: "text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]",
  2: "text-zinc-300 drop-shadow-[0_0_8px_rgba(212,212,216,0.5)]",
  3: "text-amber-600 drop-shadow-[0_0_8px_rgba(217,119,6,0.5)]",
} as const

const pageSizeOptions = [10, 25, 50, 100] as const

type LeaderboardRow =
  | { type: "ranking"; ranking: LeaderboardRankingItem }
  | { type: "ellipsis"; key: string }

function formatLeaderboardValue(value: number) {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}m`
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`
  return value.toLocaleString()
}

const LeaderboardRankings = React.forwardRef<HTMLDivElement, LeaderboardRankingsProps>(
  (
    {
      className,
      rankings,
      onUserClick,
      currentUserId,
      showPagination = false,
      defaultPageSize = 10,
      ...props
    },
    ref
  ) => {
    const [pageSize, setPageSize] = React.useState<10 | 25 | 50 | 100>(defaultPageSize)
    const [currentPage, setCurrentPage] = React.useState(1)

    const totalPages = Math.max(1, Math.ceil(rankings.length / pageSize))

    React.useEffect(() => {
      setCurrentPage(1)
    }, [pageSize])

    React.useEffect(() => {
      if (currentPage > totalPages) {
        setCurrentPage(totalPages)
      }
    }, [currentPage, totalPages])

    const pagedRankings = showPagination
      ? rankings.slice((currentPage - 1) * pageSize, currentPage * pageSize)
      : rankings

    const rows = React.useMemo<LeaderboardRow[]>(() => {
      const nextRows: LeaderboardRow[] = []
      let hiddenRunCount = 0

      pagedRankings.forEach((ranking, index) => {
        const isDisplayed = ranking.displayed !== false
        if (!isDisplayed) {
          hiddenRunCount += 1
          return
        }

        if (hiddenRunCount > 0) {
          nextRows.push({ type: "ellipsis", key: `ellipsis-${index}` })
          hiddenRunCount = 0
        }

        nextRows.push({ type: "ranking", ranking })
      })

      if (hiddenRunCount > 0) {
        nextRows.push({ type: "ellipsis", key: "ellipsis-tail" })
      }

      return nextRows
    }, [pagedRankings])

    return (
      <div
        ref={ref}
        className={`w-full rounded-2xl bg-[#12141a]/80 backdrop-blur-xl border border-white/[0.06] shadow-2xl overflow-hidden flex flex-col ${className || ""}`.trim()}
        {...props}
      >
        <div role="list" aria-label="Leaderboard rankings" className="divide-y divide-white/[0.06]">
          {rows.map((row) => {
            if (row.type === "ellipsis") {
              return (
                <div
                  key={row.key}
                  role="listitem"
                  aria-label="Collapsed leaderboard rows"
                  className="text-zinc-600 flex items-center justify-center px-4 py-3"
                >
                  <EllipsisIcon className="h-5 w-5" />
                </div>
              )
            }

            const ranking = row.ranking
            const displayName = ranking.userName || `Менеджер ${ranking.userId.slice(0, 6)}`
            const showCrown = ranking.rank <= 3
            const crownColor = crownColorMap[ranking.rank as 1 | 2 | 3]
            const isCurrentUser = currentUserId === ranking.userId

            return (
              <div
                key={ranking.userId}
                role="listitem"
                tabIndex={onUserClick ? 0 : undefined}
                onClick={() => onUserClick?.(ranking)}
                onKeyDown={
                  onUserClick
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          onUserClick(ranking)
                        }
                      }
                    : undefined
                }
                className={[
                  "relative flex items-center gap-3 px-4 py-3 transition-colors",
                  isCurrentUser ? "bg-[#00e676]/5 before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1 before:bg-[#00e676]" : "",
                  onUserClick ? "cursor-pointer hover:bg-white/[0.05]" : ""
                ].filter(Boolean).join(" ")}
              >
                <div className="flex w-12 items-center gap-1.5 shrink-0">
                  <span
                    className={`w-5 text-sm font-black tabular-nums text-right ${showCrown ? crownColor : "text-zinc-500"}`}
                  >
                    {ranking.rank}
                  </span>
                  {showCrown ? (
                    <Crown className={`h-4 w-4 ${crownColor}`} aria-hidden="true" />
                  ) : null}
                </div>

                {ranking.avatarUrl ? (
                  <img
                    src={ranking.avatarUrl}
                    alt={`${displayName} avatar`}
                    className="h-10 w-10 object-contain shrink-0 drop-shadow-[0_4px_12px_rgba(0,0,0,0.7)]"
                    style={{ background: 'transparent' }}
                  />
                ) : (
                  <div className="bg-[#060709] border border-white/[0.08] text-zinc-400 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-black uppercase shadow-inner">
                    {(ranking.userName ?? ranking.userId).charAt(0)}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-white truncate font-extrabold text-sm">{displayName}</p>
                  {ranking.byline && (
                    <p className="text-zinc-400 truncate text-[10px] font-bold uppercase tracking-widest mt-0.5">
                      {ranking.byline}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 text-right shrink-0">
                  {typeof ranking.rankChange === "number" && ranking.rankChange !== 0 ? (
                    <div
                      className={`flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md ${ranking.rankChange > 0 ? "text-[#00e676] bg-[#00e676]/10" : "text-red-400 bg-red-500/10"}`}
                    >
                      {ranking.rankChange > 0 ? (
                        <TrendingUp className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <TrendingDown className="h-3 w-3" aria-hidden="true" />
                      )}
                      {Math.abs(ranking.rankChange)}
                    </div>
                  ) : null}
                  <div className="leading-none font-black text-white tabular-nums text-base sm:text-lg">
                    {formatLeaderboardValue(ranking.value)}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {showPagination && totalPages > 1 ? (
          <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] bg-[#060709]/50 px-4 py-3 mt-auto">
            <div className="flex items-center gap-2">
              <label htmlFor="leaderboard-page-size" className="text-zinc-500 text-[10px] font-black uppercase tracking-widest">
                Показывать
              </label>
              <select
                id="leaderboard-page-size"
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value) as 10 | 25 | 50 | 100)}
                className="bg-[#12141a] text-white border border-white/[0.08] rounded-lg px-2 py-1 text-xs font-bold outline-none focus:border-[#00e676] transition-colors cursor-pointer"
              >
                {pageSizeOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-zinc-500 text-[10px] font-black uppercase tracking-widest hidden sm:inline-block">
                Стр. {currentPage} из {totalPages}
              </span>
              <div className="flex gap-1">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="flex items-center justify-center p-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  aria-label="Next page"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="flex items-center justify-center p-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    )
  }
)

LeaderboardRankings.displayName = "LeaderboardRankings"

export { LeaderboardRankings }