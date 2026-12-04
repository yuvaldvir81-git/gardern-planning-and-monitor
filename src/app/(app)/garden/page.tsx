import { getGardensForUser } from "./actions";
import { GardenList } from "./garden-list";

export default async function GardenPage() {
  const gardenList = await getGardensForUser();

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <GardenList gardens={gardenList} />
    </div>
  );
}
