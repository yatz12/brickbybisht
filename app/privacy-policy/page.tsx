import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Draft privacy policy for Brick by Bisht. Owner review is required before launch.",
};

const sections = [
  {
    id: "scope",
    title: "1. Scope",
    body: "This policy describes information handled when you visit the Brick by Bisht website or use its inquiry form. It does not cover third-party websites or any separate services or transactions arranged outside this website.",
  },
  {
    id: "information-we-collect",
    title: "2. Information We Collect",
    body: "When you submit the embedded inquiry form, the information you enter is collected through Google Forms and stored by Google on behalf of the business. Confirm the form fields, Google's data practices, and the business's retention practices before publication.",
  },
  {
    id: "how-we-use-information",
    title: "3. How We Use Information",
    body: "Inquiry details are used to review and respond to your request. Confirm any additional uses before publication.",
  },
  {
    id: "data-sharing",
    title: "4. Data Sharing",
    body: "Google Forms processes and stores inquiry responses. Confirm whether information is shared with any other service providers, property partners, or third parties, and describe the recipients and circumstances before publication.",
  },
  {
    id: "data-security",
    title: "5. Data Security",
    body: "Google's security practices apply to information submitted through Google Forms. Confirm and describe any additional safeguards used by the business to access or retain inquiry responses.",
  },
  {
    id: "cookies-and-analytics",
    title: "6. Cookies and Analytics",
    body: "Confirm whether this website or embedded Google Form uses cookies, analytics, advertising pixels, or similar technologies. Describe each tool and its purpose before publication.",
  },
  {
    id: "your-rights",
    title: "7. Your Rights",
    body: "Depending on applicable law, you may have rights relating to your personal information. Confirm the applicable jurisdiction and describe how to make a privacy request before publication.",
  },
  {
    id: "third-party-links",
    title: "8. Third-Party Links",
    body: "Google Forms and any linked third-party websites are governed by their own privacy policies. Review those policies before submitting information.",
  },
  {
    id: "updates-to-this-policy",
    title: "9. Updates to This Policy",
    body: "Describe how policy updates will be communicated. Last updated: [Date to be confirmed].",
  },
  {
    id: "contact-us",
    title: "10. Contact Us",
    body: "For privacy questions or requests, contact [Business contact email]. Add any other confirmed business contact details, if appropriate.",
  },
];

export default function PrivacyPolicyPage() {
  return (
    <main className="policy-page" id="main-content">
      <header className="policy-hero section-wrap">
        <p className="eyebrow">BRICK BY BISHT · WEBSITE POLICY</p>
        <h1>Privacy Policy</h1>
        <p className="policy-lede">A clear account of how information is handled matters. This draft must be reviewed and completed by the site owner before publication.</p>
        <p className="draft-notice" role="note">DRAFT FOR OWNER REVIEW <span>·</span> Not final legal advice</p>
      </header>
      <div className="policy-layout section-wrap">
        <nav aria-label="Privacy policy sections" className="policy-nav">
          <p className="eyebrow">ON THIS PAGE</p>
          {sections.map((section) => <a href={`#${section.id}`} key={section.id}>{section.title.replace(/^\d+\. /, "")}</a>)}
        </nav>
        <div className="policy-content">
          {sections.map((section) => (
            <section aria-labelledby={`${section.id}-title`} className="policy-section" id={section.id} key={section.id}>
              <h2 id={`${section.id}-title`}>{section.title}</h2>
              <p>{section.body}</p>
            </section>
          ))}
          <p className="policy-reminder">This policy contains placeholders and unverified statements. Confirm actual data practices, applicable legal requirements, and all bracketed details before launch.</p>
        </div>
      </div>
    </main>
  );
}
