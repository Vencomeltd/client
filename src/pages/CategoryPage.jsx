import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate, useLoaderData, Link } from "react-router-dom";
import { data, redirect } from "react-router";
import { edgeCached } from "../utils/edgeCache";
import { fetchForPage, UNAVAILABLE } from "../utils/fetchForPage";
import NotFound from "./NotFound";
import { optimizedImageUrl } from "../utils/responsiveImage";
import { Sparkles, Building2 } from "lucide-react";
import { apiFetch } from "../utils/api";
import PropertyCard from "../components/PropertyCard";
import VencomeLoader from "../components/Loader";
import TagList from "../components/TagList";
import { getLowestWeeklyRate, lowestHourlyRate } from "../utils/dayPricing";
import useSiteText from "../hooks/useSiteText";
import FormattedText from "../components/FormattedText";
import CategoryFaqs from "../components/CategoryFaqs";
import { shortDescription, stripFormatting } from "../utils/formatText";

const SORT_OPTIONS = ["Relevance", "Price: Low to High", "Price: High to Low"];

// A long description starts folded to a few lines with a Read more button, so
// the listings stay near the top. The full text is always in the page.
function CategoryDescription({ text }) {
  const [open, setOpen] = useState(false);
  const long = stripFormatting(text).length > 500;
  const folded = long && !open;
  const fade = "linear-gradient(to bottom, black 55%, transparent)";
  return (
    <div className="max-w-3xl text-base leading-7 text-gray-600">
      <div
        id="category-description"
        className={folded ? "max-h-44 overflow-hidden" : undefined}
        style={folded ? { WebkitMaskImage: fade, maskImage: fade } : undefined}
      >
        <FormattedText text={text} />
      </div>
      {long && (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="category-description"
          className="mt-2 min-h-[44px] text-[15px] font-semibold text-[#305CDE] hover:underline"
        >
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </div>
  );
}

export async function loader({ params }) {
  const { body, unavailable } = await fetchForPage(
    `${import.meta.env.VITE_API_URL}/categories/${encodeURIComponent(params.id)}`
  );
  // The component fetches again in the browser when category is null.
  if (unavailable) return data({ category: null, properties: [] }, UNAVAILABLE);
  const category = body?.category || null;
  if (!category) return data({ category: null, properties: [], notFound: true }, { status: 404 });
  // Canonicalize old ObjectId links to the slug URL once one exists, so
  // search engines index a single URL per category instead of two.
  if (category?.slug && params.id !== category.slug) {
    return redirect(`/category/${category.slug}`, 301);
  }
  const properties = body.properties || [];
  // Nothing listed yet: visitors still get the "launching soon" page, but the
  // status is 404 so search engines don't record an empty page (soft 404). It
  // turns into a normal 200 page with its first live listing.
  if (properties.length === 0) return data({ category, properties }, { status: 404 });
  return edgeCached({ category, properties });
}

// Pass the loader's headers through so edgeCached() responses carry their
// Cache-Control on both the HTML and the /<page>.data navigation response.
export function headers({ loaderHeaders }) {
  return loaderHeaders;
}

// Skip refetching when returning to the *same* category (e.g. navigating
// back after briefly leaving) -- still fetches fresh data whenever the id
// actually changes, i.e. a real switch to a different category.
export function shouldRevalidate({ currentParams, nextParams, defaultShouldRevalidate }) {
  if (currentParams.id === nextParams.id) return false;
  return defaultShouldRevalidate;
}

export function meta({ data }) {
  const category = data?.category;
  if (!category) return [{ title: data?.notFound ? "Page not found | VenCome" : "Category | VenCome" }, { name: "robots", content: "noindex, follow" }];
  const title = `${category.name} Spaces | VenCome`;
  const description = category.description
    ? shortDescription(category.description)
    : `Browse ${category.name} spaces available to book on VenCome.`;
  const url = `https://www.vencome.com/category/${category.slug || category._id}`;
  const isEmpty = (data?.properties?.length || 0) === 0;
  return [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    { tagName: "link", rel: "canonical", href: url },
    {
      "script:ld+json": {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://www.vencome.com/" },
          { "@type": "ListItem", position: 2, name: category.name, item: url },
        ],
      },
    },
    ...(category.faqs?.length
      ? [
          {
            "script:ld+json": {
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: category.faqs.map((faq) => ({
                "@type": "Question",
                name: faq.question,
                acceptedAnswer: { "@type": "Answer", text: stripFormatting(faq.answer) },
              })),
            },
          },
        ]
      : []),
    // Empty categories render boilerplate "launching soon" copy -- keep
    // them crawlable (follow, so link equity still flows) but out of the
    // index until real listings exist, so they don't compete with real
    // category pages as near-duplicate thin content.
    ...(isEmpty ? [{ name: "robots", content: "noindex, follow" }] : []),
  ];
}

const CategoryPage = () => {
  const t = useSiteText();
  const { id } = useParams();
  const navigate = useNavigate();
  const loaderData = useLoaderData();
  const [category, setCategory] = useState(loaderData?.category || null);
  const [properties, setProperties] = useState(loaderData?.properties || []);
  const [loading, setLoading] = useState(!loaderData?.category);
  const [error, setError] = useState("");
  const [sortBy, setSortBy] = useState("Relevance");

  const sortedProperties = useMemo(() => {
    if (sortBy === "Relevance") return properties;

    const getListingPrice = (listing) => {
      // || not ?? -- an inactive pricing tier defaults to 0 (not
      // null/undefined), which nullish coalescing would treat as "set" and
      // stop right there.
      const base = Number(
        listing.pricing?.hourly ||
          listing.pricing?.hourlyPrice ||
          listing.pricing?.daily ||
          listing.pricing?.weekdayPrice ||
          0
      );
      return listing.pricing?.hourly || listing.pricing?.hourlyPrice
        ? lowestHourlyRate(listing.pricing)
        : getLowestWeeklyRate(base, listing.pricing?.customDayPricing);
    };

    return [...properties].sort((a, b) =>
      sortBy === "Price: Low to High"
        ? getListingPrice(a) - getListingPrice(b)
        : getListingPrice(b) - getListingPrice(a)
    );
  }, [properties, sortBy]);

  useEffect(() => {
    // The SSR loader already fetched this exact category server-side --
    // refetching it again here on mount was forcing loading back to true
    // and flashing the spinner even though the data was already correct,
    // adding a whole redundant network round-trip before the page felt
    // usable. Only hit the API here as a fallback when the loader didn't
    // provide a category (e.g. it failed).
    if (loaderData?.category || loaderData?.notFound) return;
    const fetchData = async () => {
      try {
        setLoading(true);
        const catData = await apiFetch({ endpoint: `/categories/${id}` });
        setCategory(catData.category);
        setProperties(catData.properties);
        setError("");
      } catch (err) {
        setError("Failed to load category");
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id, loaderData]);

  if (loaderData?.notFound) return <NotFound />;

  if (loading) {
    return <VencomeLoader />;
  }

  if (!category) {
    return (
      <div className="container mx-auto px-4 py-24 text-center">
        <p className="mb-2 text-lg text-gray-800">This page is temporarily unavailable.</p>
        <p className="text-sm text-gray-500">Please try again in a moment.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {category.image && (
        <div className="relative h-[220px] w-full overflow-hidden sm:h-[280px] lg:h-[340px]">
          <img
            src={optimizedImageUrl(category.image, 1600)}
            alt={category.name}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-4 pb-6 sm:px-6 sm:pb-8 lg:px-8">
            <h1 className="text-3xl font-bold text-white sm:text-4xl">
              {category.name}
            </h1>
          </div>
        </div>
      )}

      <div className="container w-full mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Category Header */}
        <div className="mb-8">
          {!category.image && (
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-800 mb-2">
              {category.name}
            </h1>
          )}
          {category.description && <CategoryDescription text={category.description} />}
          {category.subcategories?.length > 0 && (
            <div className="mt-4">
              <TagList
                tags={category.subcategories.map((sub) => sub.name)}
                type="cat"
                activeTags={[]}
                onToggle={(subName) =>
                  navigate(
                    `/search?${new URLSearchParams({ category: category._id, subcategory: subName }).toString()}`
                  )
                }
              />
            </div>
          )}
        </div>

        {/* Properties Grid */}
        {properties.length > 0 && (
          <div className="mb-6 flex justify-end">
            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
              className="min-h-[44px] rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#111827] outline-none"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        )}
        {properties.length === 0 ? (
          <div className="mx-auto flex max-w-lg flex-col items-center py-16 text-center">
            <span className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[#F4F7FF] text-[#305CDE]">
              <Sparkles size={28} />
            </span>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#305CDE]">
              {t("category.soon.eyebrow")}
            </p>
            <h2 className="mb-4 text-[clamp(22px,4vw,30px)] font-extrabold text-[#0A1628]">
              {category.name} is launching soon
            </h2>
            <p className="mb-8 text-[15px] leading-7 text-[#6B7280]">
              {t("category.soon.body")}
            </p>
            <Link
              to="/create-space"
              className="inline-flex items-center gap-2 rounded-full bg-[#305CDE] px-8 py-4 text-[15px] font-semibold text-white shadow-[0_8px_24px_rgba(48,92,222,0.35)] transition hover:bg-[#254FC7]"
            >
              <Building2 size={18} />
              Start Listing Your Space
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
            {sortedProperties.map((property) => (
              <PropertyCard
                key={property._id}
                id={property._id}
                image={property.coverImage}
                title={property.title}
                location={`${property.location?.city || ""}, ${property.location?.country || ""}`}
                category={property.category?.name || category.name}
                property={property}
              />
            ))}
          </div>
        )}

        <CategoryFaqs name={category.name} faqs={category.faqs} />
      </div>
    </div>
  );
};

export default CategoryPage;
