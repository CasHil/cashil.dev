import type { PrivacyTranslations } from "../../types";

export const enPrivacy: PrivacyTranslations = {
  title: "Privacy statement",
  intro: "This statement covers cashil.dev and every site under it, such as blog.cashil.dev. Last updated on 25 December 2026.",
  footerLink: "Privacy",
  sections: [
    {
      heading: "Who is responsible",
      text: "Casper Hildebrand is the controller for the personal data described here. You can send questions about it by email.",
      link: { text: "hello@cashil.dev", url: "mailto:hello@cashil.dev" },
    },
    {
      heading: "Visitor statistics",
      text: "Cloudflare Web Analytics records the page visited, the referring site, country, browser, operating system, device type and loading times. It uses no cookies, and Cloudflare discards the IP address. The statistics are available for up to six months.",
    },
    {
      heading: "CV downloads",
      text: "For each download I record the file, its language, the referring site, country, device type, and whether the request appears to come from a bot. These records contain no IP address and are deleted after three months.",
    },
    {
      heading: "Email",
      text: "If you email me, I use your address and message to reply and to handle your question. I keep them for as long as that requires. Google (Gmail) handles my email.",
    },
    {
      heading: "Cookies and browser storage",
      text: "Cloudflare may place the security cookie cf_clearance, which records the result of a check for automated traffic and expires within one year. Your choice of language and theme is stored in your browser and is not sent to me.",
    },
    {
      heading: "Legal basis",
      text: "I process this data on the basis of legitimate interests (Article 6(1)(f) GDPR): understanding how the sites are used, keeping them secure and answering messages. I do not use it for advertising, profiling or automated decisions.",
    },
    {
      heading: "Cloudflare",
      text: "Cloudflare hosts and secures the sites and processes visitors' IP addresses on my behalf to do so. This may take place outside the European Economic Area, under the EU-US Data Privacy Framework or the EU's standard contractual clauses.",
      link: { text: "Cloudflare's data processing terms", url: "https://www.cloudflare.com/cloudflare-customer-dpa/" },
    },
    {
      heading: "Your rights",
      text: "You may ask for access to your personal data, or for its correction, deletion or restriction, and you may object to its use. The visitor statistics and download records cannot be linked to a person, so in practice this concerns emails you have sent. Send your request to hello@cashil.dev. You may also lodge a complaint with the Dutch data protection authority.",
      link: { text: "Autoriteit Persoonsgegevens", url: "https://www.autoriteitpersoonsgegevens.nl/en" },
    },
  ],
};
