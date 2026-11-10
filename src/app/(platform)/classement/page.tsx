import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, Card } from "@/components/ui";
import { TokenAmount } from "@/components/ui/TokenAmount";
import { cn } from "@/lib/cn";
import { formatSignedTokens, formatTokens } from "@/lib/format";
import {
  getLeaderboard,
  KIND_SLUG,
  LEADERBOARD_KINDS,
  type LeaderboardEntry,
  type LeaderboardKind,
  parseLeaderboardKind,
} from "@/server/social/leaderboard";
import { getCurrentUser } from "@/server/session";

export const metadata: Metadata = { title: "Classement" };

const TABS: Record<LeaderboardKind, { label: string; hint: string }> = {
  balance: { label: "Solde", hint: "Les plus gros tapis du casino." },
  profit: { label: "Gains nets", hint: "Total gagné moins total misé, toutes parties confondues." },
  record: { label: "Plus gros gain", hint: "Le meilleur gain net réalisé sur une seule partie." },
};

function Value({ entry, kind, className }: { entry: LeaderboardEntry; kind: LeaderboardKind; className?: string }) {
  if (kind === "profit") {
    return (
      <span className={cn("font-bold tabular", entry.value > 0 ? "text-success" : entry.value < 0 ? "text-[#ff8fa3]" : "text-text-soft", className)}>
        {formatSignedTokens(entry.value)}
      </span>
    );
  }
  return <TokenAmount value={entry.value} className={cn("text-gold-200", className)} />;
}

const PODIUM_STYLE = [
  { ring: "ring-gold-200 shadow-glow-gold", medal: "from-[#fff2c7] to-[#b8862b] text-[#1a1305]", height: "sm:pt-0", label: "1" },
  { ring: "ring-[#d7dbe6]", medal: "from-[#f4f6fb] to-[#8e95a6] text-[#141720]", height: "sm:pt-10", label: "2" },
  { ring: "ring-[#d9965b]", medal: "from-[#f6c79c] to-[#9a5523] text-[#2a1405]", height: "sm:pt-16", label: "3" },
];

function Podium({ entries, kind }: { entries: LeaderboardEntry[]; kind: LeaderboardKind }) {
  // Ordre visuel : 2e, 1er, 3e (sur mobile : 1er, 2e, 3e).
  const order = [1, 0, 2].filter((i) => entries[i]);
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
      {order.map((i) => {
        const e = entries[i]!;
        const s = PODIUM_STYLE[Math.min(e.rank, 3) - 1]!;
        return (
          <Link
            key={e.username}
            href={`/joueurs/${e.username}`}
            className={cn("group", i === 0 ? "order-first sm:order-none" : "", s.height)}
          >
            <Card glow={i === 0} className={cn("flex flex-col items-center gap-3 p-6 text-center transition-transform group-hover:-translate-y-1", e.isMe && "ring-1 ring-neon-cyan/60")}>
              <div className="relative">
                <span className={cn("block rounded-full ring-2", s.ring)}>
                  <Avatar avatarId={e.avatar} size={i === 0 ? "xl" : "lg"} />
                </span>
                <span className={cn("absolute -bottom-2 left-1/2 flex size-8 -translate-x-1/2 items-center justify-center rounded-full bg-gradient-to-b font-display text-sm font-bold shadow-lg", s.medal)}>
                  {e.rank}
                </span>
              </div>
              <div className="mt-2 min-w-0">
                <p className="truncate font-display text-lg font-bold">{e.displayUsername}</p>
                <p className="text-xs text-muted">{e.gamesPlayed} partie{e.gamesPlayed > 1 ? "s" : ""}</p>
              </div>
              <Value entry={e} kind={kind} className="text-xl" />
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

function Row({ entry, kind }: { entry: LeaderboardEntry; kind: LeaderboardKind }) {
  return (
    <li>
      <Link
        href={`/joueurs/${entry.username}`}
        className={cn(
          "flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03] sm:gap-4 sm:px-6",
          entry.isMe && "bg-neon-cyan/[0.06] shadow-[inset_3px_0_0_var(--color-neon-cyan)]",
        )}
      >
        <span className="w-8 shrink-0 text-center font-display text-sm font-bold text-muted tabular">{entry.rank}</span>
        <Avatar avatarId={entry.avatar} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">
            {entry.displayUsername}
            {entry.isMe ? <span className="ml-2 text-xs font-medium text-neon-cyan">(toi)</span> : null}
          </p>
          <p className="text-xs text-faint">
            {entry.gamesPlayed} partie{entry.gamesPlayed > 1 ? "s" : ""}
            {kind !== "balance" ? <> · solde {formatTokens(entry.balance)}</> : null}
          </p>
        </div>
        <Value entry={entry} kind={kind} className="text-sm sm:text-base" />
      </Link>
    </li>
  );
}

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ tri?: string }> }) {
  const kind = parseLeaderboardKind((await searchParams).tri);
  const user = await getCurrentUser();
  const { entries, me } = await getLeaderboard(kind, { limit: 50, meId: user?.id });
  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold tracking-wide sm:text-4xl">Classement</h1>
        <p className="text-sm text-muted">{TABS[kind].hint}</p>
      </div>

      <nav aria-label="Type de classement" className="flex gap-1 self-start rounded-full border border-white/10 bg-ink-950/50 p-1">
        {LEADERBOARD_KINDS.map((k) => (
          <Link
            key={k}
            href={`/classement?tri=${KIND_SLUG[k]}`}
            aria-current={k === kind ? "page" : undefined}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-semibold transition-colors",
              k === kind ? "bg-gold-400 text-[#1a1305] shadow-glow-gold" : "text-muted hover:text-text",
            )}
          >
            {TABS[k].label}
          </Link>
        ))}
      </nav>

      {entries.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted">Aucun joueur classé pour le moment. Lance une partie !</Card>
      ) : (
        <>
          <Podium entries={podium} kind={kind} />
          {rest.length > 0 ? (
            <Card className="overflow-hidden">
              <ol className="divide-y divide-white/[0.05]">
                {rest.map((e) => (
                  <Row key={e.username} entry={e} kind={kind} />
                ))}
              </ol>
            </Card>
          ) : null}
        </>
      )}

      {me ? (
        <div className="sticky bottom-4 z-10">
          <Card className="overflow-hidden ring-1 ring-neon-cyan/50">
            <p className="px-6 pt-3 text-[11px] font-semibold tracking-wider text-neon-cyan uppercase">Ta position</p>
            <ol>
              <Row entry={me} kind={kind} />
            </ol>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
