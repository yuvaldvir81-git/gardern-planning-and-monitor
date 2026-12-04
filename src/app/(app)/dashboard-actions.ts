"use server";

import * as turf from "@turf/turf";
import { count, desc, eq, inArray, isNull, and } from "drizzle-orm";
import { getDb } from "@/db";
import {
  gardens,
  gardenShapes,
  growthEntries,
  plantStarters,
  seedTypes,
  starterStatus,
  starterTrays,
} from "@/db/schema";
import { requireUserId } from "./starters/actions";
import { getReplantSchedule } from "./starters/replant-schedule-actions";

type StarterStatus = (typeof starterStatus.enumValues)[number];

export type GardenSummary = {
  id: string;
  name: string;
  /** Square meters, or null when no boundary has been drawn. */
  boundaryAreaM2: number | null;
  plotCount: number;
  plotAreaM2: number;
  patchAreaM2: number;
  treeCount: number;
};

/** Geodesic area of a polygon given as lat/lng vertices; 0 for anything that isn't a real polygon yet. */
function polygonAreaM2(points: { lat: number; lng: number }[]) {
  if (points.length < 3) return 0;
  const ring = points.map((p) => [p.lng, p.lat]);
  return turf.area(turf.polygon([[...ring, ring[0]]]));
}

/**
 * Everything the dashboard shows, in one round of parallel queries. Like the
 * replant schedule, it's all computed live from current rows rather than
 * cached — these are small per-user aggregates.
 */
export async function getDashboardStats() {
  const userId = await requireUserId();
  const db = getDb();

  const [statusRows, trays, trayFill, seedTypeRows, userGardens, recentEntries, replant] =
    await Promise.all([
      db
        .select({ status: plantStarters.status, count: count() })
        .from(plantStarters)
        .where(eq(plantStarters.userId, userId))
        .groupBy(plantStarters.status),
      db
        .select({ rows: starterTrays.rows, cols: starterTrays.cols, archivedAt: starterTrays.archivedAt })
        .from(starterTrays)
        .where(eq(starterTrays.userId, userId)),
      db
        .select({ count: count() })
        .from(plantStarters)
        .innerJoin(starterTrays, eq(plantStarters.trayId, starterTrays.id))
        .where(and(eq(plantStarters.userId, userId), isNull(starterTrays.archivedAt))),
      db
        .select({ metadataGeneratedAt: seedTypes.metadataGeneratedAt })
        .from(seedTypes)
        .where(eq(seedTypes.userId, userId)),
      db
        .select({ id: gardens.id, name: gardens.name })
        .from(gardens)
        .where(eq(gardens.userId, userId)),
      db
        .select({
          id: growthEntries.id,
          starterId: growthEntries.starterId,
          starterName: plantStarters.name,
          entryDate: growthEntries.entryDate,
          heightCm: growthEntries.heightCm,
          stage: growthEntries.stage,
        })
        .from(growthEntries)
        .innerJoin(plantStarters, eq(growthEntries.starterId, plantStarters.id))
        .where(eq(plantStarters.userId, userId))
        .orderBy(desc(growthEntries.entryDate), desc(growthEntries.createdAt))
        .limit(5),
      getReplantSchedule(),
    ]);

  const shapes =
    userGardens.length > 0
      ? await db
          .select({ gardenId: gardenShapes.gardenId, type: gardenShapes.type, points: gardenShapes.points })
          .from(gardenShapes)
          .where(
            inArray(
              gardenShapes.gardenId,
              userGardens.map((g) => g.id)
            )
          )
      : [];

  const byStatus = Object.fromEntries(starterStatus.enumValues.map((s) => [s, 0])) as Record<
    StarterStatus,
    number
  >;
  for (const row of statusRows) byStatus[row.status] = row.count;
  const totalStarters = statusRows.reduce((sum, r) => sum + r.count, 0);
  const activeTrays = trays.filter((t) => t.archivedAt === null);

  const gardenSummaries: GardenSummary[] = userGardens.map((g) => {
    const own = shapes.filter((s) => s.gardenId === g.id);
    const ofType = (type: (typeof own)[number]["type"]) => own.filter((s) => s.type === type);
    const boundaries = ofType("boundary");
    const plots = ofType("vegetable_plot");
    return {
      id: g.id,
      name: g.name,
      boundaryAreaM2:
        boundaries.length > 0 ? boundaries.reduce((sum, s) => sum + polygonAreaM2(s.points), 0) : null,
      plotCount: plots.length,
      plotAreaM2: plots.reduce((sum, s) => sum + polygonAreaM2(s.points), 0),
      patchAreaM2: ofType("green_patch").reduce((sum, s) => sum + polygonAreaM2(s.points), 0),
      treeCount: ofType("tree").length,
    };
  });

  return {
    starters: {
      total: totalStarters,
      inTrays: byStatus.seed + byStatus.germinating + byStatus.seedling,
      inGround: byStatus.transplanted + byStatus.growing,
      harvested: byStatus.harvested,
      byStatus,
    },
    trays: {
      count: activeTrays.length,
      past: trays.length - activeTrays.length,
      cells: activeTrays.reduce((sum, t) => sum + t.rows * t.cols, 0),
      filled: trayFill[0]?.count ?? 0,
    },
    seedTypes: {
      count: seedTypeRows.length,
      withMetadata: seedTypeRows.filter((s) => s.metadataGeneratedAt !== null).length,
    },
    replant: {
      readyNow: replant.filter((e) => e.daysUntilReadyMin !== null && e.daysUntilReadyMin <= 0).length,
      thisWeek: replant.filter(
        (e) => e.daysUntilReadyMin !== null && e.daysUntilReadyMin > 0 && e.daysUntilReadyMin <= 7
      ).length,
      upcoming: replant.filter((e) => e.daysUntilReadyMin !== null).slice(0, 5),
    },
    gardens: gardenSummaries,
    recentEntries,
  };
}
