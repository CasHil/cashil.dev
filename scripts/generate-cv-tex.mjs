// Turns the site copy in src/i18n into the LaTeX source of the PDF CVs, so the PDF and
// the web CV cannot drift apart. Run through scripts/build-cv.mjs (pnpm run build:cv).
import fs from "node:fs";
import path from "node:path";
import { loadSiteData, root } from "./load-translations.mjs";

const tex = (text) =>
  text
    .replace(/\\/g, "\\textbackslash{}")
    .replace(/([&%$#_{}])/g, "\\$1")
    .replace(/~/g, "\\textasciitilde{}")
    .replace(/\^/g, "\\textasciicircum{}");

const cvLine = (line) => tex(line.replace(/\*\*(.+?)\*\*/g, "$1"));

function entry(heading, dates, subheading, lines) {
  const items = lines.map((line) => `      \\item ${cvLine(line)}`).join("\n");
  return [
    "  \\resumeSubheading",
    `    {${tex(heading)}}{${tex(dates)}}`,
    `    {${tex(subheading)}}`,
    "    \\resumeItemListStart",
    items,
    "    \\resumeItemListEnd",
  ].join("\n");
}

function document(site, language) {
  const t = site.translations[language];
  const { EMAIL, GITHUB_URL, LINKEDIN_URL, SITE_URL } = site;
  const bare = (url) => url.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "");
  const dates = (item) => `${item.startDate} ${t.workExperience.to} ${item.endDate}`;

  const experience = t.workExperience.items
    .map((role) => entry(role.title, dates(role), role.subtitle, role.text.split("\n")))
    .join("\n\n");

  const education = t.education.items
    .map((item) => {
      const lines = item.text.split("\n");
      if (item.hasThesis) lines.push(t.education.thesis.cvLine);
      return entry(item.subtitle, dates(item), item.title, lines);
    })
    .join("\n\n");

  const skills = t.cv.skills
    .map((group) => `  \\textbf{${tex(group.category)}} & ${tex(group.items)} \\\\`)
    .join("\n");

  return `% -----------------------------------------------------------------------------
% GENERATED FILE. Do not edit by hand.
% Source: src/i18n/locales/${language}/ (cv.ts, experience.ts, education.ts)
% Regenerate and compile with: pnpm run build:cv
% CONSTRAINT: this document must compile to exactly one page.
% -----------------------------------------------------------------------------
\\documentclass[10pt,a4paper]{article}

\\usepackage[utf8]{inputenc}
\\usepackage{titlesec}
\\usepackage[usenames,dvipsnames]{xcolor}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage[margin=0.55in, top=0.5in, bottom=0.5in]{geometry}
\\usepackage{tabularx}

\\definecolor{primary}{RGB}{17, 24, 39}
\\definecolor{accent}{RGB}{74, 107, 86}
\\definecolor{subtle}{RGB}{75, 85, 99}
\\definecolor{rulecolor}{RGB}{229, 231, 235}

\\urlstyle{same}
\\pagestyle{empty}

\\titleformat{\\section}{
  \\vspace{-2pt}\\raggedright\\normalsize\\bfseries\\color{primary}
}{}{0em}{}[\\color{rulecolor}\\titlerule \\vspace{-2pt}]

\\newcommand{\\resumeSubheading}[3]{
  \\vspace{1pt}
  \\item[]
  \\begin{tabular*}{\\linewidth}{@{}l@{\\extracolsep{\\fill}}r@{}}
    \\textbf{#1} & \\footnotesize \\color{subtle} #2 \\\\
    \\small #3 & \\\\
  \\end{tabular*}\\vspace{-2pt}
}

\\newcommand{\\resumeItemListStart}{\\begin{itemize}[leftmargin=1.1em, label=\\textcolor{accent}{\\scriptsize$\\bullet$}, itemsep=1.5pt, topsep=1.5pt]\\footnotesize}
\\newcommand{\\resumeItemListEnd}{\\end{itemize}\\vspace{-2pt}}

\\begin{document}

\\begin{center}
  {\\LARGE \\textbf{${tex(t.sidebar.name)}}} \\\\ \\vspace{3pt}
  \\small ${tex(t.cv.headline)}, ${tex(t.sidebar.location)} \\\\ \\vspace{3pt}
  \\footnotesize
  \\href{mailto:${EMAIL}}{${EMAIL}} \\quad$\\vert$\\quad
  \\href{${SITE_URL}}{${bare(SITE_URL)}} \\quad$\\vert$\\quad
  \\href{${GITHUB_URL}}{${bare(GITHUB_URL)}} \\quad$\\vert$\\quad
  \\href{${LINKEDIN_URL}}{${bare(LINKEDIN_URL)}}
\\end{center}
\\vspace{-4pt}

\\section{${tex(t.cv.profileHeading)}}
{\\footnotesize ${tex(t.cv.profile)}}

\\section{${tex(t.cv.experienceHeading)}}
\\begin{itemize}[leftmargin=0em, label={}]

${experience}

\\end{itemize}

\\section{${tex(t.cv.educationHeading)}}
\\begin{itemize}[leftmargin=0em, label={}]

${education}

\\end{itemize}

\\section{${tex(t.cv.skillsHeading)}}
\\begingroup
\\footnotesize
\\begin{tabularx}{\\linewidth}{@{}l X@{}}
${skills}
\\end{tabularx}
\\endgroup

\\end{document}
`;
}

/** Writes both .tex files and returns their paths. */
export async function writeCvTex() {
  const site = await loadSiteData();
  fs.mkdirSync(path.join(root, "cv"), { recursive: true });
  return ["en", "nl"].map((language) => {
    const file = path.join(root, "cv", site.cvPdf(language).fileName.replace(/\.pdf$/, ".tex"));
    fs.writeFileSync(file, document(site, language), "utf-8");
    return file;
  });
}
