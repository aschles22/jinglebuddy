import ReactMarkdown from "react-markdown";
import { getPublishableFaqs } from "@/lib/faq";

export default function FaqPage() {
  const faqs = getPublishableFaqs();

  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-3xl font-bold mb-8">FAQ</h1>

      {faqs.length === 0 ? (
        <p className="text-muted-foreground">
          No published FAQs yet. Mark entries as <code>ready</code> or{" "}
          <code>published</code> in <code>content/faq/</code>.
        </p>
      ) : (
        <ul className="space-y-8">
          {faqs.map((faq) => (
            <li key={faq.id}>
              <h2 className="text-xl font-semibold">{faq.title}</h2>
              <div className="mt-2 prose prose-sm max-w-none">
                <ReactMarkdown>{faq.body}</ReactMarkdown>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}