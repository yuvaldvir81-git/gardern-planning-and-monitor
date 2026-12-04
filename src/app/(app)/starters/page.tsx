import { getStartersForUser } from "./actions";
import { getTraysForUser } from "./trays/actions";
import { getSeedTypeMetadataMap } from "./seed-types/actions";
import { getReplantSchedule } from "./replant-schedule-actions";
import { StartersTable } from "./starters-table";
import { TraysSection } from "./trays-section";
import { ReplantOrderWidget } from "./replant-order-widget";

export default async function StartersPage() {
  const [starters, trays, metadataByName, replantSchedule] = await Promise.all([
    getStartersForUser(),
    getTraysForUser(),
    getSeedTypeMetadataMap(),
    getReplantSchedule(),
  ]);

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <ReplantOrderWidget initialEntries={replantSchedule} />
      <TraysSection trays={trays} metadataByName={metadataByName} />
      <StartersTable starters={starters} />
    </div>
  );
}
