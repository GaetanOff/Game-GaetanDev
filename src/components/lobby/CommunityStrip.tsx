import Link from "next/link";
import { Avatar, Card } from "@/components/ui";
import { TokenAmount } from "@/components/ui/TokenAmount";
import { getLeaderboard } from "@/server/social/leaderboard";

/** Encart « Top joueurs » du lobby (top 5 par solde). */
export async function CommunityStrip({ meId }: { meId?: string }) {
  const top = await getLeaderboard("balance", { limit: 5, meId });
  if (top.entries.length === 0) return null;

  return (
    <section aria-labelledby="top-titre">
      <Card className="flex flex-col gap-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h2 id="top-titre" className="font-display text-lg font-bold tracking-wide sm:text-xl">
            Top joueurs
          </h2>
          <Link href="/classement" className="text-sm text-neon-cyan hover:underline">
            Classement complet →
          </Link>
        </div>
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {top.entries.map((e) => (
            <li key={e.username}>
              <Link
                href={`/joueurs/${e.username}`}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors hover:bg-white/[0.04] lg:flex-col lg:gap-2 lg:py-4 lg:text-center ${e.isMe ? "border-neon-cyan/40 bg-neon-cyan/[0.05]" : "border-white/[0.06]"}`}
              >
                <span className="w-5 text-center font-display text-sm font-bold text-gold-200 tabular">{e.rank}</span>
                <Avatar avatarId={e.avatar} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium lg:max-w-full lg:flex-none">
                  {e.displayUsername}
                  {e.isMe ? <span className="ml-1.5 text-xs text-neon-cyan">(toi)</span> : null}
                </span>
                <TokenAmount value={e.balance} className="text-sm text-gold-200" />
              </Link>
            </li>
          ))}
        </ol>
      </Card>
    </section>
  );
}
