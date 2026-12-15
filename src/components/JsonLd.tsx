import { profile, skillGroups } from "@/data/profile";
import { siteUrl } from "@/lib/site";

/** Structured data for search engines, rendered as a JSON-LD script tag. */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      // Escape "<" so no string in the data can close the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

/** Who the site is about: used on the home page and Quick look, and as the author of each case study. */
export const person = {
  "@type": "Person",
  "@id": `${siteUrl}/#person`,
  name: profile.name,
  url: siteUrl,
  image: `${siteUrl}/images/eahiya-portrait.webp`,
  jobTitle: profile.role,
  description: profile.summary,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Coimbatore",
    addressRegion: "Tamil Nadu",
    addressCountry: "IN",
  },
  alumniOf: { "@type": "CollegeOrUniversity", name: "Sri Krishna College of Technology" },
  knowsAbout: skillGroups.flatMap((g) => g.skills.map((s) => s.name)),
  knowsLanguage: profile.languages,
  sameAs: [profile.linkedin, profile.github],
};

export function profilePage(path: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: `${siteUrl}${path}`,
    mainEntity: person,
  };
}
