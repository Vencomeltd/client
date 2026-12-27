import { ChevronDown } from "lucide-react";
import FormattedText from "./FormattedText";

// The FAQ an admin wrote for one category, as dropdowns. Native details
// elements: keyboard and screen-reader friendly, and the answers stay in the
// page for search engines.
export default function CategoryFaqs({ name, faqs }) {
  if (!faqs?.length) return null;
  return (
    <section className="mt-14 max-w-3xl" aria-labelledby="category-faq-heading">
      <h2 id="category-faq-heading" className="mb-4 text-2xl font-bold text-[#0A1628]">
        Frequently asked questions about {name}
      </h2>
      <div className="divide-y divide-[#E5E7EB] rounded-2xl border border-[#E5E7EB] bg-white">
        {faqs.map((faq, index) => (
          <details key={index} className="group">
            <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[15px] font-semibold text-[#0A1628] [&::-webkit-details-marker]:hidden">
              {faq.question}
              <ChevronDown className="h-5 w-5 shrink-0 text-[#6B7280] transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="px-5 pb-5 text-[15px] leading-7 text-[#4B5563]">
              <FormattedText text={faq.answer} />
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
