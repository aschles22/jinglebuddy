import { ParentGate } from "@/components/parent-gate";

export default function ParentLayout({ children }: { children: React.ReactNode }) {
  return <ParentGate>{children}</ParentGate>;
}
