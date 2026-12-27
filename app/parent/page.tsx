import { household } from "@/lib/mock-household";

export default function ParentDashboard() {
  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="text-pine text-3xl font-bold">Parent Dashboard</h1>
      <p className="mt-2">Placeholder for {household.parentName} (fictional). No sign-in yet.</p>
      <ul className="mt-4 list-disc pl-6">
        {household.children.map((child) => (
          <li key={child.id}>{child.nickname}</li>
        ))}
      </ul>
    </main>
  );
}
