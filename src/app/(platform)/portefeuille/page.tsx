import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { TokenAmount } from "@/components/ui/TokenAmount";
import { DailyBonusCard } from "@/components/wallet/DailyBonusCard";
import { TransactionList } from "@/components/wallet/TransactionList";
import { gameNames } from "@/games/registry";
import { requireUser } from "@/server/session";
import { listTransactions } from "@/server/wallet/wallet";

export const metadata: Metadata = { title: "Portefeuille" };

export default async function WalletPage() {
  const user = await requireUser("/portefeuille");
  const { items, nextCursor } = await listTransactions(user.id, { limit: 25 });

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8">
      <h1 className="font-display text-3xl font-bold tracking-wide sm:text-4xl">Portefeuille</h1>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="surface ring-gradient relative flex flex-col justify-between gap-6 overflow-hidden rounded-2xl p-6">
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-10 size-56 rounded-full bg-gold-400/10 blur-3xl" />
          <p className="relative text-sm font-medium tracking-wide text-muted uppercase">Solde disponible</p>
          <TokenAmount value={user.balance} className="relative text-4xl text-gold-200 sm:text-5xl [&_svg]:size-9" />
          <p className="relative text-xs text-faint">Monnaie virtuelle sans valeur réelle : ni achat, ni échange, ni retrait.</p>
        </div>
        <DailyBonusCard {...user.dailyBonus} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Historique des transactions</CardTitle>
          <CardDescription>Chaque mouvement de jetons, du plus récent au plus ancien.</CardDescription>
        </CardHeader>
        <CardContent className="pt-4 sm:pt-4">
          <TransactionList initialItems={items} initialCursor={nextCursor} gameNames={gameNames()} />
        </CardContent>
      </Card>
    </div>
  );
}
