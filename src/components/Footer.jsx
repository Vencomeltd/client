import { Link, useRouteLoaderData } from "react-router-dom";
import { Facebook, Instagram, Linkedin } from "lucide-react";
import useSiteText from "../hooks/useSiteText";
import { openCookieSettings } from "../utils/cookieConsent";

export default function Footer() {
  const rootData = useRouteLoaderData("root");
  const categories = rootData?.footerCategories || [];
  const cities = rootData?.footerCities || [];
  const servicePaths = rootData?.footerServicePaths || {};
  const emptyServices = new Set(rootData?.footerEmptyServices || []);
  const t = useSiteText();

  return (
    <footer className="bg-gray-50 py-8">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-wrap justify-between items-start">
        {/* Company Brand */}
        <div className="mb-6">
          <img src="/logo-blue.png" alt="VenCome" className="w-[10rem]" />
          <p className="text-gray-500 text-sm max-w-xs my-3">
            {t("footer.tagline")}
          </p>

          {/* Social Links (keep <a> for external links) */}
          <div className="flex space-x-3 text-gray-500">
            <a
              href="https://www.instagram.com/Vencomeltd"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="VenCome on Instagram"
              className="hover:text-[#0A1628] transition"
            >
              <Instagram size={20} />
            </a>
            <a
              href="https://www.facebook.com/Vencome"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="VenCome on Facebook"
              className="hover:text-[#0A1628] transition"
            >
              <Facebook size={20} />
            </a>
            <a
              href="https://www.linkedin.com/company/vencome/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="VenCome on LinkedIn"
              className="hover:text-[#0A1628] transition"
            >
              <Linkedin size={20} />
            </a>
          </div>
        </div>

        {/* Footer Links */}
        <div className="flex flex-wrap gap-12">
          <div className="pr-20">
            <div className="font-semibold mb-2">Company</div>
            <ul className="text-gray-500 text-sm space-y-1">
              <li>
                <Link to="/about">About</Link>
              </li>
              <li>
                <Link to="/careers">Careers</Link>
              </li>
              <li>
                <Link to="/press">Press</Link>
              </li>
              <li>
                <Link to="/blog">Blog</Link>
              </li>
              <li>
                <Link to="/partners">Partners</Link>
              </li>
            </ul>
          </div>

          <div className="pr-20">
            <div className="font-semibold mb-2">Support</div>
            <ul className="text-gray-500 text-sm space-y-1">
              <li>
                <Link to="/help-center">Help Center</Link>
              </li>
              <li>
                <Link to="/safety">Safety Information</Link>
              </li>
              <li>
                <Link to="/cancellation-options">Cancellation Options</Link>
              </li>
              <li>
                <Link to="/contact">Contact Us</Link>
              </li>
              <li>
                <Link to="/accessibility">Accessibility</Link>
              </li>
            </ul>
          </div>

          <div className="pr-20">
            <div className="font-semibold mb-2">Resources</div>
            <ul className="text-gray-500 text-sm space-y-1">
              <li>
                <Link to="/faq">FAQs</Link>
              </li>
              <li>
                <Link to="/privacy">Privacy</Link>
              </li>
              <li>
                <Link to="/terms-and-conditions">Terms</Link>
              </li>
              <li>
                <Link to="/sitemap">Sitemap</Link>
              </li>
              <li>
                <Link to="/blog">Blog</Link>
              </li>
            </ul>
          </div>

          {cities.length > 0 && (
            <div className="pr-20">
              <div className="font-semibold mb-2">Browse by City</div>
              <ul className="text-gray-500 text-sm space-y-1">
                {cities
                  .slice()
                  .sort((a, b) => (b.listingCount || 0) - (a.listingCount || 0))
                  .slice(0, 10)
                  .map((city) => (
                    <li key={city.path}>
                      <Link to={city.path}>{city.name}</Link>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {categories.length > 0 && (
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-10 border-t border-gray-200">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-8 gap-y-10">
            {categories.map((category) => {
              const subs = category.subcategories?.length
                ? category.subcategories
                : [{ _id: category._id, name: category.name, slug: category.slug, isCategoryLink: true }];
              return (
                <div key={category._id}>
                  <div className="font-semibold text-[#305CDE] mb-3">{category.name}</div>
                  <ul className="text-gray-500 text-sm space-y-1.5">
                    {subs.map((sub) => (
                      <li key={sub._id}>
                        {emptyServices.has(sub.name) || (sub.isCategoryLink && category.listingCount === 0) ? (
                          <span>{sub.name} to Rent</span>
                        ) : (
                        <Link
                          to={
                            sub.isCategoryLink
                              ? `/category/${category.slug || category._id}`
                              : servicePaths[sub.name] ||
                                `/search?${new URLSearchParams({ category: category._id, subcategory: sub.name }).toString()}`
                          }
                          className="hover:text-[#0A1628] transition"
                        >
                          {sub.name} to Rent
                        </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 flex justify-between items-center border-t border-gray-200 mt-8 pt-6 text-gray-500 text-sm">
        <span>© {new Date().getFullYear()} Vencome Ltd. All rights reserved.</span>

        <div className="space-x-6">
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms-and-conditions">Terms</Link>
          <Link to="/sitemap">Sitemap</Link>
          <button type="button" onClick={openCookieSettings}>Cookie settings</button>
        </div>
      </div>
    </footer>
  );
}
