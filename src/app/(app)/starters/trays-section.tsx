import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ChevronDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { TrayGrid } from "./tray-grid";
import type { getTraysForUser } from "./trays/actions";
import type { SeedMetadataSummary } from "@/lib/seed-metadata";

type Trays = Awaited<ReturnType<typeof getTraysForUser>>;

async function TrayCards({
  trays,
  metadataByName,
  muted,
}: {
  trays: Trays;
  metadataByName: Record<string, SeedMetadataSummary>;
  muted?: boolean;
}) {
  const t = await getTranslations("traysSection");

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {trays.map((tray) => (
        <Link key={tray.id} href={`/starters/trays/${tray.id}`}>
          <Card className={cn("h-full transition-colors hover:border-primary", muted && "opacity-70 hover:opacity-100")}>
            <CardHeader>
              <CardTitle className="text-base">{tray.name}</CardTitle>
              <p className="text-xs text-muted-foreground">
                {t("summary", {
                  rows: tray.rows,
                  cols: tray.cols,
                  count: tray.starters.length,
                })}
              </p>
            </CardHeader>
            <CardContent>
              <TrayGrid
                rows={tray.rows}
                cols={tray.cols}
                starters={tray.starters}
                size="sm"
                linkify={false}
                metadataByName={metadataByName}
              />
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}

export async function TraysSection({
  trays,
  metadataByName,
}: {
  trays: Trays;
  metadataByName: Record<string, SeedMetadataSummary>;
}) {
  if (trays.length === 0) return null;

  const t = await getTranslations("traysSection");
  const active = trays.filter((tray) => !tray.archivedAt);
  // Most recently used up first.
  const past = trays
    .filter((tray) => tray.archivedAt)
    .sort((a, b) => b.archivedAt!.getTime() - a.archivedAt!.getTime());

  return (
    <div className="mb-8 space-y-4">
      <h2 className="text-lg font-semibold tracking-tight">{t("heading")}</h2>
      {active.length > 0 ? (
        <TrayCards trays={active} metadataByName={metadataByName} />
      ) : (
        <p className="text-sm text-muted-foreground">{t("noActive")}</p>
      )}
      {past.length > 0 && (
        <details className="group pt-2">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
            {t("pastHeading", { count: past.length })}
          </summary>
          <div className="mt-4">
            <TrayCards trays={past} metadataByName={metadataByName} muted />
          </div>
        </details>
      )}
    </div>
  );
}
