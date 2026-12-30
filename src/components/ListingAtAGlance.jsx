import { Link } from "react-router-dom";

function LinkRow({ title, links }) {
  if (!links?.length) return null;
  return (
    <div className="mt-5">
      <h3 className="text-[14px] font-semibold text-[#0A1628]">{title}</h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {links.map((link) => (
          <li key={link.path}>
            <Link
              to={link.path}
              className="inline-block rounded-full border border-[#E5E7EB] px-3 py-1.5 text-[13px] text-[#374151] transition hover:border-[#305CDE] hover:text-[#305CDE]"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

// The listing's main facts in a sentence or two, and links to the pages it
// belongs to (city, space type, category, other rooms in the building).
export default function ListingAtAGlance({ summary, links, rooms }) {
  if (!summary && !links?.length && !rooms?.length) return null;
  return (
    <div className="border-b border-[#E5E7EB] py-6">
      <h2 className="text-[20px] font-bold text-[#0A1628]">At a glance</h2>
      {summary ? <p className="mt-4 text-[15px] leading-7 text-[#374151]">{summary}</p> : null}
      <LinkRow title="Other rooms in this building" links={rooms} />
      <LinkRow title="Browse more spaces" links={links} />
    </div>
  );
}
