import { Section } from "@/components/ui/Section";
import { FAQ_ITEMS } from "@/lib/constants";

export function FaqSection() {
  return (
    <Section id="faq" title="Pertanyaan umum">
      <div className="space-y-2">
        {FAQ_ITEMS.map((item) => (
          <details
            key={item.question}
            className="group rounded-2xl border border-latte bg-white px-4 py-3"
          >
            <summary className="cursor-pointer font-semibold">
              {item.question}
            </summary>
            <p className="mt-2 text-sm text-coffee-700">{item.answer}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}
