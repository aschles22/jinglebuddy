import { household } from "@/lib/mock-household";

export default function KidMode() {
  return (
    <main className="mx-auto max-w-xl p-8 text-center">
      <h1 className="text-cranberry text-3xl font-bold">Kid Mode</h1>
      <p className="mt-2">Missions are coming soon.</p>
      <ul className="mt-6 flex justify-center gap-4">
        {household.children.map((child) => (
          <li key={child.id} className="border-pine rounded-xl border-2 px-6 py-4 text-xl">
            {child.nickname}
          </li>
        ))}
      </ul>
    </main>
  );
}
