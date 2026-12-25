import type { PrivacyTranslations } from "../../types";

export const enPrivacy: PrivacyTranslations = {
  title: "Privacy",
  intro: "What cashil.dev, my blog and my other sites under this address keep about your visit.",
  footerLink: "Privacy",
  sections: [
    {
      heading: "Visitor counts",
      text: "I count visits with Cloudflare Web Analytics: the page, the site you came from, your country, browser and type of device, and how fast the page loaded. It sets no cookies, and Cloudflare discards your IP address.",
    },
    {
      heading: "One security cookie",
      text: "Cloudflare, which hosts these sites, checks whether a visitor is a person or a bot. It keeps the result in a cookie called cf_clearance, for up to a year. I don't use it to follow you.",
    },
    {
      heading: "CV downloads",
      text: "When someone downloads my CV, I count the file, the site they came from, their country, whether they use a phone or a computer, and whether it looks like a bot. Those counts disappear after three months.",
    },
    {
      heading: "Your settings",
      text: "Your choice of language and theme stays in your own browser.",
    },
    {
      heading: "Questions",
      text: "Email me if you want to know more, or if you want something removed.",
    },
  ],
};
