import { FAQ_ITEMS } from "@/lib/constants";

export function FaqSection() {
  return (
    <section className="kk-sec" id="faq">
      <div className="kk-head">
        <div>
          <h2>Pertanyaan umum</h2>
        </div>
      </div>
      <div className="kk-faq">
        {FAQ_ITEMS.map((item) => (
          <details key={item.question}>
            <summary>{item.question}</summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
