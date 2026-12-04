import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { ArrowRight, MapPinned, Sprout } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { starterStatus } from "@/db/schema";
import { getDashboardStats } from "./dashboard-actions";
import { ReadyBadge } from "./starters/replant-order-widget";

function StatTile({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card size="sm">
      <CardContent className="space-y-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function SectionLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
    >
      {label}
      <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
    </Link>
  );
}

export default async function DashboardPage() {
  const [stats, t, tStatus, tReplant, format] = await Promise.all([
    getDashboardStats(),
    getTranslations("dashboard"),
    getTranslations("status"),
    getTranslations("replantWidget"),
    getFormatter(),
  ]);

  const area = (m2: number) => t("areaM2", { value: format.number(Math.round(m2)) });
  const maxStatusCount = Math.max(1, ...Object.values(stats.starters.byStatus));

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label={t("startersInTrays")}
          value={stats.starters.inTrays}
          hint={t("ofTotal", { total: stats.starters.total })}
        />
        <StatTile label={t("readyToTransplant")} value={stats.replant.readyNow} hint={t("plusThisWeek", { count: stats.replant.thisWeek })} />
        <StatTile label={t("inGround")} value={stats.starters.inGround} hint={t("harvestedCount", { count: stats.starters.harvested })} />
        <StatTile
          label={t("trays")}
          value={stats.trays.count}
          hint={t("cellsFilled", { filled: stats.trays.filled, cells: stats.trays.cells, past: stats.trays.past })}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">{t("byStatus")}</CardTitle>
            <SectionLink href="/starters" label={t("goToTrays")} />
          </CardHeader>
          <CardContent>
            {stats.starters.total === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noStarters")}</p>
            ) : (
              <ul className="space-y-2">
                {starterStatus.enumValues.map((status) => {
                  const value = stats.starters.byStatus[status];
                  return (
                    <li key={status} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3 text-sm">
                      <span className="truncate text-muted-foreground">{tStatus(status)}</span>
                      <div className="h-2 rounded-full bg-muted">
                        {value > 0 && (
                          <div
                            className="h-2 rounded-full bg-primary"
                            style={{ width: `${(value / maxStatusCount) * 100}%` }}
                          />
                        )}
                      </div>
                      <span className="text-end tabular-nums">{value}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">{t("nextToTransplant")}</CardTitle>
            <SectionLink href="/starters" label={t("fullSchedule")} />
          </CardHeader>
          <CardContent>
            {stats.replant.upcoming.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("nothingScheduled")}</p>
            ) : (
              <ul className="divide-y">
                {stats.replant.upcoming.map((entry) => (
                  <li key={entry.starterId} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <Link
                      href={entry.trayId ? `/starters/trays/${entry.trayId}` : `/starters/${entry.starterId}`}
                      className="flex min-w-0 items-center gap-1.5 hover:underline"
                    >
                      <Sprout className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate">{entry.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {entry.trayName ?? tReplant("standalone")}
                      </span>
                    </Link>
                    <ReadyBadge
                      daysUntilReadyMin={entry.daysUntilReadyMin}
                      daysUntilReadyMax={entry.daysUntilReadyMax}
                    />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t("gardensTitle")}</h2>
          <SectionLink href="/garden" label={t("goToGarden")} />
        </div>
        {stats.gardens.length === 0 ? (
          <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
            {t("noGardens")}
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {stats.gardens.map((g) => (
              <Link key={g.id} href={`/garden/${g.id}`} className="group">
                <Card className="h-full transition-colors group-hover:bg-muted/40">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-1.5 text-base">
                      <MapPinned className="h-4 w-4 text-muted-foreground" />
                      {g.name}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                      <dt className="text-muted-foreground">{t("totalArea")}</dt>
                      <dd className="text-end tabular-nums">
                        {g.boundaryAreaM2 === null ? t("noBoundary") : area(g.boundaryAreaM2)}
                      </dd>
                      <dt className="text-muted-foreground">{t("vegetablePlots", { count: g.plotCount })}</dt>
                      <dd className="text-end tabular-nums">{area(g.plotAreaM2)}</dd>
                      <dt className="text-muted-foreground">{t("greenPatches")}</dt>
                      <dd className="text-end tabular-nums">{area(g.patchAreaM2)}</dd>
                      <dt className="text-muted-foreground">{t("treesLabel")}</dt>
                      <dd className="text-end tabular-nums">{g.treeCount}</dd>
                    </dl>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("recentGrowth")}</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.recentEntries.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noGrowthEntries")}</p>
            ) : (
              <ul className="divide-y">
                {stats.recentEntries.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <Link href={`/starters/${entry.starterId}`} className="min-w-0 truncate hover:underline">
                      {entry.starterName}
                    </Link>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {[
                        entry.stage && tStatus(entry.stage),
                        entry.heightCm && t("heightCm", { value: Number(entry.heightCm) }),
                        format.dateTime(new Date(entry.entryDate), { dateStyle: "medium", timeZone: "UTC" }),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">{t("seedBankTitle")}</CardTitle>
            <SectionLink href="/starters/seeds" label={t("goToSeedBank")} />
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-2xl font-semibold tabular-nums">{stats.seedTypes.count}</p>
              <p className="text-xs text-muted-foreground">{t("seedTypes")}</p>
            </div>
            <div>
              <p className="text-2xl font-semibold tabular-nums">
                {stats.seedTypes.count - stats.seedTypes.withMetadata}
              </p>
              <p className="text-xs text-muted-foreground">{t("missingMetadata")}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
