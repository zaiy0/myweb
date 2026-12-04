import { BENEFITS } from "@/lib/constants";

export function Benefits() {
  return (
    <section className="mx-auto max-w-5xl px-4 py-8">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {BENEFITS.map((benefit) => (
          <li key={benefit.title} className="rounded-2xl bg-white p-4 shadow-sm">
            <span aria-hidden className="text-2xl">
              {benefit.icon}
            </span>
            <h3 className="mt-2 font-bold">{benefit.title}</h3>
            <p className="text-sm text-coffee-700">{benefit.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
