import { renderToString } from "react-dom/server";
import { BrowserRouter, Link, NavLink, StaticRouter, useLocation, useNavigate } from "react-router-dom";
import { Fragment, createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Fragment as Fragment$1, jsx, jsxs } from "react/jsx-runtime";
//#region src/i18n/locales/en/nav.ts
var enNav = {
	overview: "Overview",
	work: "Work",
	education: "Education",
	cv: "CV",
	blog: "Blog",
	otherSite: "(another site)",
	toDark: "Switch to dark theme",
	toLight: "Switch to light theme",
	skip: "Skip to main content",
	main: "Main navigation"
};
//#endregion
//#region src/i18n/locales/en/sidebar.ts
var enSidebar = {
	name: "Casper Hildebrand",
	role: "Software engineer",
	location: "Amsterdam",
	year: "© 2026 Casper Hildebrand"
};
//#endregion
//#region src/i18n/locales/en/cv.ts
var enCv = {
	title: "CV",
	headline: "Software engineer",
	downloadPdf: "Download PDF",
	otherLanguagePdf: "Dutch version (PDF)",
	profileHeading: "Profile",
	profile: "Software engineer at Tikkie Business (ABN AMRO), working full-stack in TypeScript, React and AWS, mostly on the frontend. I work with AI coding agents every day and train colleagues in using them. I hold a bachelor's and a master's in computer science and a master's in teaching it, all from TU Delft.",
	experienceHeading: "Experience",
	educationHeading: "Education",
	skillsHeading: "Skills",
	skills: [
		{
			category: "Programming languages",
			items: "TypeScript, JavaScript, Java, Kotlin, Python, C#, SQL, HTML and CSS"
		},
		{
			category: "Frontend",
			items: "React, Vue.js, Nuxt.js, Vite, Tailwind CSS"
		},
		{
			category: "Backend and data",
			items: "AWS (Lambda, DynamoDB, S3), .NET, Meteor, PostgreSQL, SQL Server, MongoDB, Docker"
		},
		{
			category: "Practices",
			items: "Agentic engineering, Git, GitHub Actions, CI/CD, unit testing with Vitest and Jest"
		},
		{
			category: "Spoken languages",
			items: "Dutch and English (native), Korean and Swedish (elementary)"
		}
	]
};
//#endregion
//#region src/i18n/career.ts
/** Newest first. */
var roles = [
	{
		id: "tikkie",
		start: "2026-03",
		skills: [
			"TypeScript",
			"React",
			"AWS",
			"Java",
			"Kotlin"
		]
	},
	{
		id: "lageWaard",
		start: "2025-02",
		end: "2025-07",
		url: "https://informatica.cashil.dev"
	},
	{
		id: "bitsized",
		start: "2023-01",
		end: "2025-02",
		skills: [
			"Vue.js",
			"Meteor",
			"JavaScript",
			"MongoDB"
		]
	},
	{
		id: "netcompany",
		start: "2021-09",
		end: "2022-06",
		skills: [
			"C#",
			".NET",
			"React",
			"TypeScript"
		]
	},
	{
		id: "bexter",
		start: "2019-09",
		end: "2021-05",
		skills: [
			"C#",
			".NET",
			"Nuxt.js",
			"Vue.js",
			"JavaScript"
		]
	}
];
/** Newest first. The KTH exchange semester was part of the MSc Computer Science. */
var degrees = [
	{
		id: "mscEducation",
		start: "2024-08",
		end: "2025-01"
	},
	{
		id: "mscComputerScience",
		start: "2021-09",
		end: "2024-06"
	},
	{
		id: "bsc",
		start: "2018-09",
		end: "2021-06"
	}
];
/** The degree the thesis was written for. The CV lists the thesis under it. */
var thesisDegree = "mscComputerScience";
var factsById = new Map([...roles, ...degrees].map((fact) => [fact.id, fact]));
function formatMonth(date, words) {
	const [year, month] = date.split("-");
	return `${words.months[Number(month) - 1]} ${year}`;
}
function entry(fact, copy, words) {
	const end = "end" in fact ? fact.end : void 0;
	const url = "url" in fact ? fact.url : void 0;
	return {
		id: fact.id,
		title: copy.title,
		subtitle: copy.subtitle,
		text: copy.text,
		startDate: formatMonth(fact.start, words),
		endDate: end ? formatMonth(end, words) : words.now,
		current: end === void 0,
		hasThesis: fact.id === thesisDegree,
		skills: "skills" in fact ? fact.skills : [],
		...url && copy.linkLabel ? { link: {
			label: copy.linkLabel,
			url
		} } : {}
	};
}
function roleEntries(copy, words) {
	return roles.map((role) => entry(role, copy[role.id], words));
}
function degreeEntries(copy, words) {
	return degrees.map((degree) => entry(degree, copy[degree.id], words));
}
/** The years a row of the home page's short version covers: "2025", "2023 to 2025" or "Since 2026". */
function yearsOf(ids, words) {
	const facts = ids.map((id) => factsById.get(id));
	const first = Math.min(...facts.map((fact) => Number(fact.start.slice(0, 4))));
	if (facts.some((fact) => !("end" in fact))) return `${words.since} ${first}`;
	const last = Math.max(...facts.map((fact) => Number(("end" in fact ? fact.end : fact.start).slice(0, 4))));
	return first === last ? `${first}` : `${first} ${words.to} ${last}`;
}
function shortVersion(rows, words) {
	return rows.map((row) => ({
		period: yearsOf(row.from, words),
		what: row.what
	}));
}
//#endregion
//#region src/i18n/locales/en/dates.ts
var enDates = {
	months: [
		"Jan",
		"Feb",
		"Mar",
		"Apr",
		"May",
		"Jun",
		"Jul",
		"Aug",
		"Sep",
		"Oct",
		"Nov",
		"Dec"
	],
	to: "to",
	now: "now",
	since: "Since"
};
//#endregion
//#region src/i18n/locales/en/index.ts
var enLocale = {
	meta: {
		home: "Casper Hildebrand, software engineer in Amsterdam",
		work: "Work experience of Casper Hildebrand",
		education: "Education of Casper Hildebrand",
		cv: "CV of Casper Hildebrand",
		description: "Software engineer at Tikkie Business (ABN AMRO), trained as a computer science teacher. TypeScript, React and AWS.",
		notFoundTitle: "Page not found",
		notFoundHome: "To the overview"
	},
	nav: enNav,
	sidebar: enSidebar,
	cv: enCv,
	intro: {
		heroTitle: "I build Tikkie Business, and I still teach: first **500 students**, now my colleagues.",
		heroFacts: "Software engineer in Amsterdam. TypeScript, React and AWS. Dutch and English.",
		story: [
			"The day after I graduated, a secondary school emailed me: their students had gone **months without a computer science teacher**. I said yes and taught all 250 of them until the summer.",
			"But I missed building software, so after some time travelling I joined **Tikkie Business** in March 2026.",
			"Coding agents are changing how software gets built, so I keep up on purpose: I use them daily, and on my blog I show why **the fastest teams built their checks first**.",
			"I still like teaching, so I train colleagues in working with AI agents and gave my team **a talk on agentic engineering**.",
			"Outside work I play bass guitar and chess, and I'm learning Korean."
		],
		highlightsHeading: "Things I work on",
		highlights: {
			blog: {
				title: "Blog",
				text: "What I learn about building software with AI agents, with the slides and every source.",
				button: "Read the blog"
			},
			lessons: {
				title: "Computer science lessons",
				text: "254 free lessons in Dutch for secondary schools, each with slides, a lesson plan and a worksheet.",
				button: "See the lessons"
			}
		},
		workHeading: "The short version",
		timeline: shortVersion([
			{
				from: ["tikkie"],
				what: "Software engineer at Tikkie Business (ABN AMRO)"
			},
			{
				from: ["lageWaard"],
				what: "Computer science teacher at CSG De Lage Waard"
			},
			{
				from: ["bitsized"],
				what: "Co-founder of Bitsized"
			},
			{
				from: ["mscComputerScience", "mscEducation"],
				what: "Two master's degrees at TU Delft: computer science and teaching it"
			},
			{
				from: ["bexter", "netcompany"],
				what: "Part-time developer at Bexter and Netcompany"
			},
			{
				from: ["bsc"],
				what: "Bachelor's in Computer Science and Engineering at TU Delft"
			}
		], enDates),
		workLink: "Full work experience"
	},
	workExperience: {
		title: "Work experience",
		intro: "I build Tikkie Business at ABN AMRO, after teaching computer science, co-founding Bitsized and working part-time as a developer during my studies.",
		to: enDates.to,
		items: roleEntries({
			tikkie: {
				title: "Tikkie Business (ABN AMRO)",
				subtitle: "Software engineer, via the Harvest talent programme",
				text: "I built several pages of the redesigned Tikkie Business portal, where companies manage their payment requests.\nI train colleagues in **working with AI**."
			},
			lageWaard: {
				title: "CSG De Lage Waard",
				subtitle: "Computer science teacher, part-time",
				text: "I taught 10 classes, **250 students** in all: algorithms, digital logic, computer architecture and web development.\nI designed the new programme of tests and examinations (PTA), wrote all its tests and supervised two final-year projects.\nEvery student passed computer science.",
				linkLabel: "My computer science lessons, free online"
			},
			bitsized: {
				title: "Bitsized",
				subtitle: "Co-founder",
				text: "I co-founded a web platform where secondary-school students **wrote and ran code in the browser**.\nI built the frontend in Vue.js on Meteor and worked with teachers on how to explain errors to beginners."
			},
			netcompany: {
				title: "Netcompany",
				subtitle: "Software analyst and consultant, part-time (two days a week)",
				text: "I developed applications for two Dutch education funds, Vervangingsfonds and Participatiefonds.\nI built a government website that shows how to make a house or building more sustainable."
			},
			bexter: {
				title: "Bexter",
				subtitle: "Software developer, then frontend developer, part-time (two days a week)",
				text: "I worked on the backend of TrackOnline, which tracks assets such as containers and dollies, in C# and .NET.\nI built and maintained Bexter's three websites in Nuxt.js, and built new campaigns with the marketing team."
			}
		}, enDates)
	},
	education: {
		title: "Education",
		intro: "A bachelor's in Computer Science and Engineering and two master's degrees from TU Delft: computer science and teaching it.",
		thesis: {
			heading: "Master's thesis",
			title: "Debugging the Divide: Exploring Men's and Women's Motivations and Engagement in Computer Science MOOCs",
			meta: "TU Delft, 2024",
			cvLine: "Thesis: Debugging the Divide, on motivation and engagement in online computer science courses.",
			paragraphs: ["I combined enrolment surveys with clickstream data from four TU Delft online courses. Women more often enrolled **for their career, men out of interest**, and men finished more often. The reason for enrolling didn't predict engagement."],
			repositoryLink: "https://repository.tudelft.nl/record/uuid:f4aceeec-5947-4578-834c-4bb43288c91a",
			repositoryText: "Read the thesis at TU Delft"
		},
		items: degreeEntries({
			mscEducation: {
				title: "Delft University of Technology",
				subtitle: "MSc Science Education and Communication, Computer Science track",
				text: "With the **first-degree (eerstegraads) teaching qualification**, and a semester teaching 150 students at Stanislascollege."
			},
			mscComputerScience: {
				title: "Delft University of Technology",
				subtitle: "MSc Computer Science",
				text: "Data science track, with courses in software architecture and distributed systems.\nAn exchange semester at KTH in Stockholm, with courses in human-computer interaction and UX design.\nStudent member of the bachelor's Board of Studies, and secretary of Valerius, the music association of Sint Jansbrug."
			},
			bsc: {
				title: "Delft University of Technology",
				subtitle: "BSc Computer Science and Engineering",
				text: "Courses in algorithms, software engineering, machine learning, computer networks, databases and mathematics.\nData track: big data processing, data mining and computational intelligence.\nA minor in education, with a semester teaching 100 students at Pieter Groen in Katwijk."
			}
		}, enDates)
	},
	contact: {
		heading: "Get in touch",
		availability: "I'm not looking for a new job, but I'm always happy to talk about how AI is changing engineering.",
		emailBtn: "Email me",
		cvBtn: "Download CV (PDF)",
		copyHint: "Copy",
		copied: "Copied"
	}
};
//#endregion
//#region src/i18n/locales/nl/nav.ts
var nlNav = {
	overview: "Overzicht",
	work: "Werk",
	education: "Opleiding",
	cv: "CV",
	blog: "Blog",
	otherSite: "(andere site)",
	toDark: "Donkere modus aanzetten",
	skip: "Ga naar de inhoud",
	main: "Hoofdnavigatie",
	toLight: "Lichte modus aanzetten"
};
//#endregion
//#region src/i18n/locales/nl/sidebar.ts
var nlSidebar = {
	name: "Casper Hildebrand",
	role: "Software engineer",
	location: "Amsterdam",
	year: "© 2026 Casper Hildebrand"
};
//#endregion
//#region src/i18n/locales/nl/cv.ts
var nlCv = {
	title: "CV",
	headline: "Software engineer",
	downloadPdf: "Download pdf",
	otherLanguagePdf: "Engelse versie (pdf)",
	profileHeading: "Profiel",
	profile: "Software engineer bij Tikkie Zakelijk (ABN AMRO), full-stack met TypeScript, React en AWS, vooral aan de frontend. Ik werk elke dag met AI coding agents en train collega's in het gebruik ervan. Ik heb een bachelor en een master informatica en een master van de lerarenopleiding informatica, alle drie van de TU Delft.",
	experienceHeading: "Werkervaring",
	educationHeading: "Opleiding",
	skillsHeading: "Vaardigheden",
	skills: [
		{
			category: "Programmeertalen",
			items: "TypeScript, JavaScript, Java, Kotlin, Python, C#, SQL, HTML en CSS"
		},
		{
			category: "Frontend",
			items: "React, Vue.js, Nuxt.js, Vite, Tailwind CSS"
		},
		{
			category: "Backend en data",
			items: "AWS (Lambda, DynamoDB, S3), .NET, Meteor, PostgreSQL, SQL Server, MongoDB, Docker"
		},
		{
			category: "Werkwijze",
			items: "Agentic engineering, Git, GitHub Actions, CI/CD, unit tests met Vitest en Jest"
		},
		{
			category: "Talen",
			items: "Nederlands en Engels (moedertaal), Koreaans en Zweeds (basis)"
		}
	]
};
//#endregion
//#region src/i18n/locales/nl/dates.ts
var nlDates = {
	months: [
		"jan",
		"feb",
		"mrt",
		"apr",
		"mei",
		"jun",
		"jul",
		"aug",
		"sep",
		"okt",
		"nov",
		"dec"
	],
	to: "tot",
	now: "heden",
	since: "Sinds"
};
//#endregion
//#region src/i18n/translations.ts
var translations = {
	en: enLocale,
	nl: {
		meta: {
			home: "Casper Hildebrand, software engineer in Amsterdam",
			work: "Werkervaring van Casper Hildebrand",
			education: "Opleiding van Casper Hildebrand",
			cv: "CV van Casper Hildebrand",
			description: "Software engineer bij Tikkie Zakelijk (ABN AMRO), opgeleid als docent informatica. TypeScript, React en AWS.",
			notFoundTitle: "Pagina niet gevonden",
			notFoundHome: "Naar het overzicht"
		},
		nav: nlNav,
		sidebar: nlSidebar,
		cv: nlCv,
		intro: {
			heroTitle: "Ik bouw aan Tikkie Zakelijk en geef nog altijd les: eerst **500 leerlingen**, nu collega's.",
			heroFacts: "Software engineer in Amsterdam. TypeScript, React en AWS. Nederlands en Engels.",
			story: [
				"De dag na mijn afstuderen mailde een middelbare school me: de leerlingen hadden **al maanden geen informaticadocent**. Ik zei ja en gaf ze alle 250 les tot de zomer.",
				"Toch miste ik het programmeren, dus na een tijd op reis begon ik in maart 2026 bij **Tikkie Zakelijk**.",
				"Coding agents veranderen hoe software wordt gebouwd, dus ik houd het vak bewust bij: ik werk er dagelijks mee, en op mijn blog laat ik zien waarom **de snelste teams eerst hun controles bouwden**.",
				"Lesgeven doe ik nog steeds graag, dus ik leer collega's werken met AI-agents en gaf mijn team **een presentatie over agentic engineering**.",
				"Naast mijn werk speel ik basgitaar en schaak en leer ik Koreaans."
			],
			highlightsHeading: "Waar ik aan werk",
			highlights: {
				blog: {
					title: "Blog",
					text: "Wat ik leer over software bouwen met AI-agents, met de slides en alle bronnen.",
					button: "Lees de blog"
				},
				lessons: {
					title: "Informaticalessen",
					text: "254 gratis lessen informatica voor havo en vwo, elk met slides, een lesplan en een werkblad.",
					button: "Bekijk de lessen"
				}
			},
			workHeading: "In het kort",
			timeline: shortVersion([
				{
					from: ["tikkie"],
					what: "Software engineer bij Tikkie Zakelijk (ABN AMRO)"
				},
				{
					from: ["lageWaard"],
					what: "Docent informatica op CSG De Lage Waard"
				},
				{
					from: ["bitsized"],
					what: "Medeoprichter van Bitsized"
				},
				{
					from: ["mscComputerScience", "mscEducation"],
					what: "Twee masters aan de TU Delft: informatica en de lerarenopleiding informatica"
				},
				{
					from: ["bexter", "netcompany"],
					what: "Parttime developer bij Bexter en Netcompany"
				},
				{
					from: ["bsc"],
					what: "Bachelor Computer Science and Engineering aan de TU Delft"
				}
			], nlDates),
			workLink: "Alle werkervaring"
		},
		workExperience: {
			title: "Werkervaring",
			intro: "Ik bouw aan Tikkie Zakelijk, en daarvoor gaf ik informatica, richtte ik Bitsized mee op en werkte ik tijdens mijn studie parttime als developer.",
			to: nlDates.to,
			items: roleEntries({
				tikkie: {
					title: "Tikkie Zakelijk (ABN AMRO)",
					subtitle: "Software engineer, via het talentprogramma van Harvest",
					text: "Ik bouwde meerdere pagina's van het vernieuwde portaal van Tikkie Zakelijk, waar bedrijven hun betaalverzoeken beheren.\nIk train collega's in het **werken met AI**."
				},
				lageWaard: {
					title: "CSG De Lage Waard",
					subtitle: "Docent informatica, parttime",
					text: "Ik gaf 10 klassen les, **250 leerlingen** in totaal: algoritmen, digitale logica, computerarchitectuur en webontwikkeling.\nIk schreef het nieuwe programma van toetsing en afsluiting (PTA) met alle toetsen en begeleidde twee profielwerkstukken.\nAlle leerlingen haalden een voldoende voor informatica.",
					linkLabel: "Mijn informaticalessen, gratis online"
				},
				bitsized: {
					title: "Bitsized",
					subtitle: "Medeoprichter",
					text: "Ik richtte een webplatform mee op waarop middelbare scholieren **code schreven en draaiden in de browser**.\nIk bouwde de frontend in Vue.js op Meteor en bedacht met docenten hoe je foutmeldingen uitlegt aan beginners."
				},
				netcompany: {
					title: "Netcompany",
					subtitle: "Softwareanalist en consultant, parttime (twee dagen per week)",
					text: "Ik ontwikkelde applicaties voor twee Nederlandse onderwijsfondsen: het Vervangingsfonds en het Participatiefonds.\nIk bouwde een overheidswebsite die laat zien hoe je een huis of gebouw duurzamer maakt."
				},
				bexter: {
					title: "Bexter",
					subtitle: "Softwareontwikkelaar, daarna frontendontwikkelaar, parttime (twee dagen per week)",
					text: "Ik werkte aan de backend van TrackOnline, waarmee bedrijven assets als containers en dollies volgen, in C# en .NET.\nIk bouwde en onderhield de drie websites van Bexter in Nuxt.js, en bouwde met het marketingteam nieuwe campagnes."
				}
			}, nlDates)
		},
		education: {
			title: "Opleiding",
			intro: "Een bachelor Computer Science and Engineering en twee masters aan de TU Delft: informatica en de lerarenopleiding informatica.",
			thesis: {
				heading: "Masterscriptie",
				title: "Debugging the Divide: Exploring Men's and Women's Motivations and Engagement in Computer Science MOOCs",
				meta: "TU Delft, 2024",
				cvLine: "Scriptie: Debugging the Divide, over motivatie en betrokkenheid in online informaticacursussen.",
				paragraphs: ["Ik combineerde inschrijfenquêtes met clickstreamdata van vier online cursussen van de TU Delft. Vrouwen schreven zich vaker in **voor hun carrière, mannen uit interesse**, en mannen maakten de cursus vaker af. De reden van inschrijving voorspelde niet hoe actief iemand meedeed."],
				repositoryLink: "https://repository.tudelft.nl/record/uuid:f4aceeec-5947-4578-834c-4bb43288c91a",
				repositoryText: "Lees de scriptie bij de TU Delft"
			},
			items: degreeEntries({
				mscEducation: {
					title: "Technische Universiteit Delft",
					subtitle: "MSc Science Education and Communication, richting informatica",
					text: "Met de **eerstegraads lesbevoegdheid** informatica en een semester lesgeven aan 150 leerlingen op het Stanislascollege."
				},
				mscComputerScience: {
					title: "Technische Universiteit Delft",
					subtitle: "MSc Computer Science",
					text: "Specialisatie data science, met vakken in softwarearchitectuur en gedistribueerde systemen.\nEen uitwisselingssemester aan de KTH in Stockholm, met vakken in mens-computerinteractie en UX-design.\nStudentlid van de opleidingscommissie van de bachelor, en secretaris van Valerius, de muziekvereniging van Sint Jansbrug."
				},
				bsc: {
					title: "Technische Universiteit Delft",
					subtitle: "BSc Computer Science and Engineering",
					text: "Vakken in algoritmen, software engineering, machine learning, computernetwerken, databases en wiskunde.\nSpecialisatie in data: big data processing, data mining en computational intelligence.\nMinor onderwijs, met een semester lesgeven aan 100 leerlingen op Pieter Groen in Katwijk."
				}
			}, nlDates)
		},
		contact: {
			heading: "Neem contact op",
			availability: "Ik zoek geen nieuwe baan, maar praat altijd graag over hoe AI ons vak verandert.",
			emailBtn: "Mail me",
			cvBtn: "Download CV (pdf)",
			copyHint: "Kopiëren",
			copied: "Gekopieerd"
		}
	}
};
//#endregion
//#region src/context/LanguageContext.tsx
function typeset(value) {
	if (typeof value === "string") return value.replace(/(?<=\p{L})'(?=\p{L})/gu, "’").replace(/ABN AMRO/g, "ABN\xA0AMRO").replace(/De Lage Waard/g, "De\xA0Lage\xA0Waard");
	if (Array.isArray(value)) return value.map(typeset);
	if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, typeset(entry)]));
	return value;
}
var typesetTranslations = {
	en: typeset(translations.en),
	nl: typeset(translations.nl)
};
var LanguageContext = createContext(void 0);
function LanguageProvider({ children }) {
	const [language, setLanguageState] = useState(() => {
		if (typeof window === "undefined") return "en";
		const asked = new URLSearchParams(window.location.search).get("lang");
		if (asked === "en" || asked === "nl") return asked;
		const saved = localStorage.getItem("lang");
		if (saved === "en" || saved === "nl") return saved;
		if (navigator.language.toLowerCase().startsWith("nl")) return "nl";
		return "en";
	});
	useEffect(() => {
		document.documentElement.lang = language;
		localStorage.setItem("lang", language);
	}, [language]);
	const setLanguage = (lang) => {
		setLanguageState(lang);
	};
	const t = typesetTranslations[language];
	return /* @__PURE__ */ jsx(LanguageContext.Provider, {
		value: {
			language,
			setLanguage,
			t
		},
		children
	});
}
function useLanguage() {
	const context = useContext(LanguageContext);
	if (!context) throw new Error("useLanguage must be used within a LanguageProvider");
	return context;
}
//#endregion
//#region src/context/ThemeContext.tsx
var ThemeContext = createContext(void 0);
function ThemeProvider({ children }) {
	const [theme, setThemeState] = useState(() => {
		if (typeof window === "undefined") return "light";
		const saved = localStorage.getItem("theme");
		if (saved === "light" || saved === "dark") return saved;
		return "light";
	});
	useEffect(() => {
		const root = document.documentElement;
		if (theme === "dark") {
			root.classList.add("dark");
			root.style.colorScheme = "dark";
		} else {
			root.classList.remove("dark");
			root.style.colorScheme = "light";
		}
		document.querySelector("meta[name=\"theme-color\"]")?.setAttribute("content", theme === "dark" ? "#12112b" : "#fbf7ec");
		localStorage.setItem("theme", theme);
	}, [theme]);
	const toggleTheme = () => {
		setThemeState((prev) => prev === "dark" ? "light" : "dark");
	};
	return /* @__PURE__ */ jsx(ThemeContext.Provider, {
		value: {
			theme,
			toggleTheme
		},
		children
	});
}
function useTheme() {
	const context = useContext(ThemeContext);
	if (!context) throw new Error("useTheme must be used within a ThemeProvider");
	return context;
}
//#endregion
//#region src/components/common/pager.ts
/** The pages in navigation order. The blog is its own site, linked after these. */
var ROUTES = [
	"/",
	"/work-experience",
	"/education",
	"/cv"
];
/** Where a path sits in the row. "/cv/" and "/CV" are the same page as "/cv". */
function routeIndex(pathname) {
	const path = pathname.toLowerCase().replace(/\/+$/, "") || "/";
	return ROUTES.indexOf(path);
}
var MIN_MS = 220;
var MOVE_CURVE = "cubic-bezier(0.32, 0.72, 0, 1)";
var RESIST = .18;
var state = {
	active: -1,
	/** The pages parked beside the active one, or -1. */
	left: -1,
	right: -1,
	/** Where the row is going, or where it is when it rests. */
	heading: -1,
	x: 0,
	moving: false,
	/** A finger is dragging the row. */
	dragging: false,
	/** Each page's own scroll position while it is part of a move. */
	scroll: /* @__PURE__ */ new Map(),
	/** The window's scroll position when the parked pages were last put level. */
	levelledAt: 0,
	timer: 0,
	navigate: (_path) => {}
};
var row = () => document.querySelector("[data-pager-track]");
var pill = () => document.querySelector("[data-nav-pill]");
var page = (el, index) => index < 0 ? null : el.querySelector(`[data-page="${ROUTES[index]}"]`);
/** The distance from one page to the next: the row plus the gutter between pages. */
function width(el) {
	const main = el.parentElement;
	const gap = main ? parseFloat(getComputedStyle(main).paddingLeft) * 2 || 0 : 0;
	return Math.max(1, el.offsetWidth + gap);
}
/** Where the row is drawn right now, also in the middle of a transition. */
function drawnX(el) {
	const transform = getComputedStyle(el).transform;
	if (!transform || transform === "none") return 0;
	const values = transform.slice(transform.indexOf("(") + 1, -1).split(",");
	return parseFloat(values[transform.startsWith("matrix3d") ? 12 : 4]) || 0;
}
/** Scrolls at once, whatever `scroll-behavior` the page has. */
function scrollNow(top) {
	try {
		window.scrollTo({
			top,
			behavior: "instant"
		});
	} catch {
		const root = document.documentElement;
		root.style.scrollBehavior = "auto";
		window.scrollTo(0, top);
		root.style.scrollBehavior = "";
	}
}
var neighbour = (index) => index >= 0 && index < ROUTES.length ? index : -1;
/** The pill's place for a given x: between the active item and the one coming in. */
function pillAt(x, w) {
	const { active, left, right } = state;
	if (x < 0 && right >= 0) return active + -x / w * (right - active);
	if (x > 0 && left >= 0) return active + x / w * (left - active);
	return active;
}
function setPill(position, ms) {
	const el = pill();
	if (!el) return;
	if (position < 0) {
		el.style.removeProperty("--pos");
		return;
	}
	if (ms === null) el.dataset.dragging = "";
	else {
		delete el.dataset.dragging;
		el.style.setProperty("--move-time", `${ms}ms`);
	}
	el.style.setProperty("--pos", position.toFixed(4));
}
/**
* Gives every page its slot. A parked page is shifted down by how far the
* window is scrolled, less its own scroll position, so it shows on screen
* exactly what it will show once it is the active page.
*/
function place(el) {
	const y = Math.max(0, window.scrollY);
	state.levelledAt = y;
	ROUTES.forEach((_, index) => {
		const item = page(el, index);
		if (!item) return;
		const slot = index === state.active ? "active" : index === state.left ? "left" : index === state.right ? "right" : "off";
		item.dataset.slot = slot;
		if (slot === "active") {
			item.removeAttribute("aria-hidden");
			item.removeAttribute("inert");
			item.style.transform = "";
		} else {
			item.setAttribute("aria-hidden", "true");
			item.setAttribute("inert", "");
			item.style.transform = `translate(0, ${y - (state.scroll.get(index) ?? 0)}px)`;
		}
	});
}
function draw(el, x, ms) {
	state.x = x;
	el.style.transition = ms === null ? "none" : `transform ${ms}ms ${MOVE_CURVE}`;
	el.style.transform = x === 0 ? "" : `translate3d(${x.toFixed(1)}px, 0, 0)`;
}
/**
* Makes the page parked on one side the active one, without anything moving
* on screen: the row shifts a page width the other way in the same frame, the
* window takes over the new page's scroll position, and the page that was
* active is parked showing exactly what it showed.
*/
function swap(el, side) {
	const next = state[side];
	if (next < 0) return;
	const w = width(el);
	const before = state.active;
	const scrolled = Math.max(0, window.scrollY);
	const drift = scrolled - state.levelledAt;
	if (page(el, before)?.contains(document.activeElement)) el.parentElement?.focus({ preventScroll: true });
	state.scroll.set(before, scrolled);
	const own = Math.max(0, (state.scroll.get(next) ?? 0) + drift);
	state.active = next;
	if (side === "right") {
		state.left = before;
		state.right = neighbour(next + 1);
		state.x += w;
	} else {
		state.right = before;
		state.left = neighbour(next - 1);
		state.x -= w;
	}
	place(el);
	scrollNow(own);
	place(el);
	draw(el, state.x, null);
}
function stopTimer() {
	window.clearTimeout(state.timer);
}
/** The row has arrived. Everything goes back to its plain resting state. */
function rest() {
	const el = row();
	stopTimer();
	state.moving = false;
	if (!el || !el.isConnected) return;
	const w = width(el);
	if (state.x <= -w / 2) swap(el, "right");
	else if (state.x >= w / 2) swap(el, "left");
	state.heading = state.active;
	state.left = neighbour(state.active - 1);
	state.right = neighbour(state.active + 1);
	state.scroll.clear();
	place(el);
	draw(el, 0, null);
	el.style.willChange = "";
	setPill(state.active, 0);
}
/** Freezes the row where it is drawn, so something else can take over from there. */
function halt(el) {
	stopTimer();
	const x = drawnX(el);
	state.moving = false;
	draw(el, x, null);
	setPill(pillAt(x, width(el)), null);
}
function glide(el, to) {
	const w = width(el);
	const distance = Math.abs(to - state.x);
	if (distance < .5) {
		draw(el, to, null);
		rest();
		return;
	}
	const ms = Math.round(MIN_MS + 340 * Math.min(1, distance / w));
	state.moving = true;
	el.style.willChange = "transform";
	setPill(pillAt(to, w), ms);
	draw(el, to, ms);
	stopTimer();
	state.timer = window.setTimeout(rest, ms + 200);
}
/** Starts the row towards a page, from wherever it is and whatever it was doing. */
function head(el, to) {
	if (state.moving) halt(el);
	else if (state.x === 0) place(el);
	const w = width(el);
	if (to !== state.active && to !== state.left && to !== state.right) {
		if (state.x <= -w / 2 && state.right >= 0) swap(el, "right");
		else if (state.x >= w / 2 && state.left >= 0) swap(el, "left");
		if (to !== state.active && to !== state.left && to !== state.right) {
			if (to > state.active) state.right = to;
			else state.left = to;
			state.scroll.delete(to);
			place(el);
		}
	}
	state.heading = to;
	glide(el, to === state.active ? 0 : to === state.right ? -w : w);
}
function onTransitionEnd(event) {
	if (event.target === row() && event.propertyName === "transform" && state.moving) rest();
}
/**
* Called by Body before paint whenever the path or the set of mounted pages
* changes. The first call, and any call from or to a path outside the
* navigation, puts the page in place without moving anything.
*/
function sync(index) {
	const el = row();
	if (!el) return;
	el.removeEventListener("transitionend", onTransitionEnd);
	el.addEventListener("transitionend", onTransitionEnd);
	if (state.active < 0 || index < 0 || !page(el, state.active)) {
		stopTimer();
		state.moving = false;
		state.active = state.heading = index;
		state.left = neighbour(index < 0 ? -1 : index - 1);
		state.right = index < 0 ? -1 : neighbour(index + 1);
		state.scroll.clear();
		place(el);
		draw(el, 0, null);
		setPill(index, 0);
		return;
	}
	if (state.dragging) return;
	if (index === state.heading) {
		place(el);
		return;
	}
	head(el, index);
}
/** How Body tells the pager which function changes the URL. */
function setNavigate(navigate) {
	state.navigate = navigate;
}
/** Forgets everything, for when the row leaves the document. */
function reset() {
	stopTimer();
	state.active = state.heading = state.left = state.right = -1;
	state.x = 0;
	state.moving = false;
	state.dragging = false;
	state.scroll.clear();
}
/**
* A finger touches the page. A moving row stops under it at once, as it would
* in an app. Returns whether there was something to catch.
*/
function grab() {
	const el = row();
	if (!el || !state.moving) return false;
	halt(el);
	return true;
}
/** The touch turned out to be a tap or a scroll: the row carries on to where it was going. */
function letGo() {
	const el = row();
	if (!el || state.moving || state.active < 0) return;
	if (state.x === 0 && state.heading === state.active) return;
	head(el, state.heading);
}
/**
* The touch turned out to be a sideways drag. The row becomes the row of
* whichever page is most in view, so there is a page to drag to on both sides.
* Returns where the drag starts from, or null when there is no row.
*/
function startDrag() {
	const el = row();
	if (!el || state.active < 0) return null;
	if (state.moving) halt(el);
	const w = width(el);
	if (state.x <= -w / 2) swap(el, "right");
	else if (state.x >= w / 2) swap(el, "left");
	place(el);
	el.style.willChange = "transform";
	state.dragging = true;
	return {
		x: state.x,
		width: w
	};
}
/** The row follows the finger, one to one, and the pill goes with it. */
function drag(x, w) {
	const el = row();
	if (!el) return;
	const to = x > 0 && state.left < 0 || x < 0 && state.right < 0 ? x * RESIST : Math.max(-w, Math.min(w, x));
	draw(el, to, null);
	setPill(pillAt(to, w), null);
}
/**
* The finger lifts. `speed` is in pixels per millisecond, negative to the left.
* A flick goes the way it was flicked; otherwise the page that is most in view
* wins, with a little help for the one being dragged in.
*/
function endDrag(speed) {
	const el = row();
	state.dragging = false;
	if (!el || state.active < 0) return;
	const w = width(el);
	const { x, active, left, right } = state;
	let to = active;
	if (Math.abs(speed) > .35) {
		if (speed < 0) to = x > 0 ? active : right >= 0 ? right : active;
		else to = x < 0 ? active : left >= 0 ? left : active;
	} else if (x < -w * .3 && right >= 0) to = right;
	else if (x > w * .3 && left >= 0) to = left;
	head(el, to);
	if (routeIndex(window.location.pathname) !== to) state.navigate(ROUTES[to]);
}
//#endregion
//#region src/components/common/links.ts
var EMAIL = "hello@cashil.dev";
var LINKEDIN_URL = "https://www.linkedin.com/in/casper-hildebrand/";
var GITHUB_URL = "https://github.com/CasHil";
var SITE_URL = "https://cashil.dev";
/** The blog is its own site, built in Casper's home repo (tooling/projects/blog). */
var BLOG_URL = "https://blog.cashil.dev";
/** His free computer science lessons, a site of their own. */
var LESSONS_URL = "https://informatica.cashil.dev";
function cvPdf(language) {
	const fileName = language === "nl" ? "Casper_Hildebrand_CV_NL.pdf" : "Casper_Hildebrand_CV.pdf";
	return {
		fileName,
		url: `/cv/${fileName}`
	};
}
/** The gap between the sections of a page. */
var pageStack = "space-y-10 sm:space-y-12";
/** The title of a page. Type on the page itself, never in a box. */
var pageTitle = "font-display font-extrabold text-4xl sm:text-6xl leading-[1.04] text-text-primary";
/** The line under a page title. */
var pageLead = "text-lg sm:text-xl leading-snug text-text-secondary";
/** A row of buttons. */
var actionRow = "flex flex-wrap items-center gap-2 sm:gap-3 print:hidden";
var button = "inline-flex items-center justify-center px-4 sm:px-6 min-h-[48px] rounded-full font-semibold text-[15px] sm:text-base whitespace-nowrap border active:opacity-75 transition-[opacity,background-color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand focus-visible:ring-offset-canvas";
/** The filled button: sunflower. */
var primaryButton = `${button} border-accent bg-accent text-ink-fixed hover:opacity-90`;
/** The outlined button. */
var secondaryButton = `${button} border-text-primary/60 text-text-primary hover:bg-text-primary/5`;
/** A link in running text on the cream page. Not a call to action. */
var textLink = "font-semibold whitespace-nowrap underline underline-offset-4 decoration-2 decoration-text-primary/30 dark:decoration-accent transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 text-text-primary hover:decoration-text-primary focus-visible:ring-brand";
//#endregion
//#region src/components/layout/Masthead.tsx
var quiet = "font-semibold text-text-secondary hover:text-text-primary transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand touch-manipulation";
var navLabel = "flex items-center justify-center min-h-[44px] md:min-h-[40px] px-1 lg:px-3 text-[15px] font-semibold";
var navItemClass = `${navLabel} rounded-full text-on-ink md:text-text-secondary md:hover:text-text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-ink md:focus-visible:ring-brand touch-manipulation`;
function Masthead() {
	const { t, language, setLanguage } = useLanguage();
	const { theme, toggleTheme } = useTheme();
	const isDark = theme === "dark";
	const { pathname } = useLocation();
	const other = language === "en" ? {
		code: "nl",
		label: "Nederlands"
	} : {
		code: "en",
		label: "English"
	};
	const labels = {
		"/": t.nav.overview,
		"/work-experience": t.nav.work,
		"/education": t.nav.education,
		"/cv": t.nav.cv
	};
	const navItems = ROUTES.map((to) => ({
		to,
		label: labels[to]
	}));
	const count = navItems.length;
	const activeIndex = routeIndex(pathname);
	return /* @__PURE__ */ jsx("header", {
		className: "w-full bg-canvas print:hidden md:sticky md:top-0 z-40 md:border-b md:border-border-subtle",
		children: /* @__PURE__ */ jsxs("div", {
			className: "max-w-2xl sm:max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 py-2 md:py-3 flex items-center justify-between gap-x-2 md:gap-x-6",
			children: [
				/* @__PURE__ */ jsx(Link, {
					to: "/",
					className: "inline-flex items-center min-h-[44px] whitespace-nowrap font-display text-lg min-[400px]:text-xl font-extrabold text-text-primary rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
					children: t.sidebar.name
				}),
				/* @__PURE__ */ jsx("nav", {
					"aria-label": t.nav.main,
					className: "fixed inset-x-0 bottom-0 z-40 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-canvas md:static md:inset-auto md:ml-auto md:p-0 md:bg-transparent",
					children: /* @__PURE__ */ jsxs("div", {
						className: "relative p-1.5 rounded-full bg-ink md:p-1 md:bg-track md:w-[27rem]",
						style: { "--count": count },
						children: [/* @__PURE__ */ jsx("ul", {
							role: "list",
							className: "grid grid-cols-[repeat(var(--count),minmax(0,1fr))]",
							children: navItems.map((item) => /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(NavLink, {
								to: item.to,
								end: item.to === "/",
								className: navItemClass,
								children: item.label
							}) }, item.to))
						}), activeIndex >= 0 && /* @__PURE__ */ jsx("div", {
							"aria-hidden": "true",
							"data-nav-pill": true,
							className: "nav-pill pointer-events-none absolute inset-y-1.5 left-1.5 w-[calc((100%-0.75rem)/var(--count))] md:inset-y-1 md:left-1 md:w-[calc((100%-0.5rem)/var(--count))] overflow-hidden isolate rounded-full bg-accent text-ink-fixed",
							style: { "--at": activeIndex },
							children: /* @__PURE__ */ jsx("div", {
								className: "nav-pill-labels grid grid-cols-[repeat(var(--count),minmax(0,1fr))]",
								style: { width: `${count * 100}%` },
								children: navItems.map((item) => /* @__PURE__ */ jsx("span", {
									className: navLabel,
									children: item.label
								}, item.to))
							})
						})]
					})
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "flex items-center -mr-3",
					children: [
						/* @__PURE__ */ jsxs("a", {
							href: BLOG_URL,
							"data-external-link": true,
							"aria-label": `${t.nav.blog} ${t.nav.otherSite}`,
							className: `inline-flex items-center gap-1 min-h-[44px] px-2 md:px-3 text-[15px] ${quiet}`,
							children: [t.nav.blog, /* @__PURE__ */ jsx("svg", {
								className: "h-3.5 w-3.5",
								fill: "none",
								viewBox: "0 0 24 24",
								stroke: "currentColor",
								strokeWidth: 2.5,
								"aria-hidden": "true",
								children: /* @__PURE__ */ jsx("path", {
									strokeLinecap: "round",
									strokeLinejoin: "round",
									d: "M7 17L17 7M8 7h9v9"
								})
							})]
						}),
						/* @__PURE__ */ jsxs("button", {
							type: "button",
							lang: other.code,
							onClick: () => setLanguage(other.code),
							className: `inline-flex items-center min-h-[44px] px-2 md:px-3 text-[15px] ${quiet}`,
							children: [/* @__PURE__ */ jsx("span", {
								"aria-hidden": "true",
								className: "min-[400px]:hidden",
								children: other.code.toUpperCase()
							}), /* @__PURE__ */ jsx("span", {
								className: "sr-only min-[400px]:not-sr-only",
								children: other.label
							})]
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: toggleTheme,
							"aria-label": isDark ? t.nav.toLight : t.nav.toDark,
							className: `inline-flex items-center justify-center h-11 w-11 ${quiet}`,
							children: /* @__PURE__ */ jsx("svg", {
								className: "h-5 w-5",
								fill: "none",
								viewBox: "0 0 24 24",
								stroke: "currentColor",
								strokeWidth: 2,
								"aria-hidden": "true",
								children: isDark ? /* @__PURE__ */ jsx("path", {
									strokeLinecap: "round",
									strokeLinejoin: "round",
									d: "M12 3v1.5m0 15V21m9-9h-1.5M4.5 12H3m15.364-6.364l-1.06 1.06M6.697 17.303l-1.06 1.06m12.727 0l-1.06-1.06M6.697 6.697l-1.06-1.06M16 12a4 4 0 11-8 0 4 4 0 018 0z"
								}) : /* @__PURE__ */ jsx("path", {
									strokeLinecap: "round",
									strokeLinejoin: "round",
									d: "M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
								})
							})
						})
					]
				})
			]
		})
	});
}
//#endregion
//#region src/components/common/Marked.tsx
var MARKER = /\*\*(.+?)\*\*/g;
/** Removes the `**marker**` syntax and keeps the words. */
function stripMarkers(text) {
	return text.replace(MARKER, "$1");
}
/**
* Renders copy with the design language's one emphasis: `**words**` becomes
* the sunflower marker. See DESIGN.md, "Mark what matters".
*/
function Marked({ text, plain = false }) {
	if (plain) return /* @__PURE__ */ jsx(Fragment$1, { children: stripMarkers(text) });
	const parts = text.split(MARKER);
	return /* @__PURE__ */ jsx(Fragment$1, { children: parts.map((part, index) => index % 2 === 1 ? /* @__PURE__ */ jsx("mark", {
		className: "marker",
		children: part
	}, index) : /* @__PURE__ */ jsx(Fragment, { children: part }, index)) });
}
//#endregion
//#region src/components/Intro/HeroSection.tsx
function HeroSection() {
	const { t, language } = useLanguage();
	const pdf = cvPdf(language);
	return /* @__PURE__ */ jsxs("section", {
		"aria-labelledby": "hero-title",
		className: pageStack,
		children: [/* @__PURE__ */ jsxs("div", {
			className: "grid gap-6 lg:gap-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start pt-2 sm:pt-6",
			children: [/* @__PURE__ */ jsxs("div", { children: [
				/* @__PURE__ */ jsx("h1", {
					id: "hero-title",
					className: `${pageTitle} max-w-[17ch]`,
					children: /* @__PURE__ */ jsx(Marked, { text: t.intro.heroTitle })
				}),
				/* @__PURE__ */ jsx("p", {
					className: `mt-5 ${pageLead} max-w-[36ch]`,
					children: t.intro.heroFacts
				}),
				/* @__PURE__ */ jsxs("div", {
					className: `mt-6 ${actionRow}`,
					children: [/* @__PURE__ */ jsx("a", {
						href: `mailto:${EMAIL}`,
						className: primaryButton,
						children: t.contact.emailBtn
					}), /* @__PURE__ */ jsx("a", {
						href: pdf.url,
						download: pdf.fileName,
						className: secondaryButton,
						children: t.contact.cvBtn
					})]
				})
			] }), /* @__PURE__ */ jsx("div", {
				className: "order-first lg:order-none h-24 w-24 sm:h-32 sm:w-32 lg:h-56 lg:w-56 lg:mt-3 rounded-full overflow-hidden",
				children: /* @__PURE__ */ jsx("img", {
					src: "/images/profile.jpg",
					alt: "Casper Hildebrand",
					width: 400,
					height: 400,
					className: "h-full w-full object-cover"
				})
			})]
		}), /* @__PURE__ */ jsx("div", {
			className: "space-y-5 text-text-secondary max-w-[62ch]",
			children: t.intro.story.map((paragraph) => /* @__PURE__ */ jsx("p", {
				className: "text-lg sm:text-xl leading-relaxed",
				children: /* @__PURE__ */ jsx(Marked, { text: paragraph })
			}, paragraph))
		})]
	});
}
//#endregion
//#region src/components/Intro/WorkHighlights.tsx
/** The same story as above, as six rows for someone who only has ten seconds. */
function WorkHighlights() {
	const { t } = useLanguage();
	return /* @__PURE__ */ jsxs("section", {
		"aria-labelledby": "work-heading",
		className: "space-y-4",
		children: [
			/* @__PURE__ */ jsx("h2", {
				id: "work-heading",
				className: "font-display text-3xl sm:text-4xl font-extrabold text-text-primary",
				children: t.intro.workHeading
			}),
			/* @__PURE__ */ jsx("dl", {
				className: "border-y border-border-subtle divide-y divide-border-subtle",
				children: t.intro.timeline.map((row) => /* @__PURE__ */ jsxs("div", {
					className: "py-4 grid gap-1 sm:gap-10 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-baseline",
					children: [/* @__PURE__ */ jsx("dt", {
						className: "text-base text-text-muted tabular-nums",
						children: row.period
					}), /* @__PURE__ */ jsx("dd", {
						className: "text-lg sm:text-xl font-semibold text-text-primary",
						children: row.what
					})]
				}, row.what))
			}),
			/* @__PURE__ */ jsx(Link, {
				to: "/work-experience",
				className: `${textLink} text-base inline-flex items-center min-h-[44px]`,
				children: t.intro.workLink
			})
		]
	});
}
//#endregion
//#region src/components/Intro/Highlights.tsx
/**
* His other sites, side by side, after the story: a picture from the site,
* a heading, one line and one outline button that leaves this site. Like the
* highlights on tikkie.me, without a box around them.
*/
function Highlights() {
	const { t } = useLanguage();
	const items = [{
		...t.intro.highlights.blog,
		href: BLOG_URL,
		image: "/images/highlights/blog.jpg",
		hrefLang: "en"
	}, {
		...t.intro.highlights.lessons,
		href: LESSONS_URL,
		image: "/images/highlights/lessons.jpg",
		hrefLang: "nl"
	}];
	return /* @__PURE__ */ jsxs("section", {
		"aria-labelledby": "highlights-heading",
		className: "space-y-6",
		children: [/* @__PURE__ */ jsx("h2", {
			id: "highlights-heading",
			className: "font-display text-3xl sm:text-4xl font-extrabold text-text-primary",
			children: t.intro.highlightsHeading
		}), /* @__PURE__ */ jsx("div", {
			className: "grid gap-10 sm:grid-cols-2 sm:gap-8",
			children: items.map((item) => /* @__PURE__ */ jsxs("div", {
				className: "flex flex-col",
				children: [
					/* @__PURE__ */ jsx("a", {
						href: item.href,
						hrefLang: item.hrefLang,
						tabIndex: -1,
						"aria-hidden": "true",
						className: "group",
						children: /* @__PURE__ */ jsx("img", {
							src: item.image,
							alt: "",
							loading: "lazy",
							className: "w-full aspect-[16/10] object-cover object-left-top rounded-3xl bg-track border border-border-subtle group-hover:border-text-primary/40 transition-colors"
						})
					}),
					/* @__PURE__ */ jsx("h3", {
						className: "mt-5 font-display text-xl sm:text-2xl font-extrabold text-text-primary",
						children: item.title
					}),
					/* @__PURE__ */ jsx("p", {
						className: "mt-2 text-lg leading-relaxed text-text-secondary max-w-[40ch]",
						children: item.text
					}),
					/* @__PURE__ */ jsxs("a", {
						href: item.href,
						hrefLang: item.hrefLang,
						"data-external-link": true,
						"aria-label": `${item.button} ${t.nav.otherSite}`,
						className: `${secondaryButton} mt-5 self-start gap-1.5`,
						children: [item.button, /* @__PURE__ */ jsx("svg", {
							className: "h-3.5 w-3.5",
							fill: "none",
							viewBox: "0 0 24 24",
							stroke: "currentColor",
							strokeWidth: 2.5,
							"aria-hidden": "true",
							children: /* @__PURE__ */ jsx("path", {
								strokeLinecap: "round",
								strokeLinejoin: "round",
								d: "M7 17L17 7M8 7h9v9"
							})
						})]
					})
				]
			}, item.href))
		})]
	});
}
//#endregion
//#region src/components/common/CopyEmail.tsx
var copyIcon = "M9 9h10v10H9zM5 15V5h10";
var checkIcon = "M5 12.5l4.5 4.5L19 7.5";
/**
* The email address in the contact block. A click copies it. A quiet copy
* icon beside the address says it can be copied; after a click the icon turns
* into a check and the word beside it into "Copied", and they stay that way
* until the pointer or focus leaves, so nothing snaps back while you look.
* Without a clipboard (an old browser, an insecure page) the click opens the
* mail app.
*/
function CopyEmail() {
	const { t } = useLanguage();
	const [copied, setCopied] = useState(false);
	const timer = useRef(void 0);
	useEffect(() => () => window.clearTimeout(timer.current), []);
	async function copy() {
		try {
			await navigator.clipboard.writeText(EMAIL);
		} catch {
			window.location.href = `mailto:${EMAIL}`;
			return;
		}
		window.clearTimeout(timer.current);
		setCopied(true);
	}
	function leave() {
		if (!copied) return;
		window.clearTimeout(timer.current);
		timer.current = window.setTimeout(() => setCopied(false), 600);
	}
	return /* @__PURE__ */ jsxs("button", {
		type: "button",
		onClick: copy,
		onPointerLeave: leave,
		onBlur: leave,
		"aria-label": `${EMAIL}, ${t.contact.copyHint}`,
		className: "group inline-flex items-center gap-3 min-h-[44px] text-left rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
		children: [
			/* @__PURE__ */ jsx("span", {
				className: "text-lg sm:text-xl font-semibold text-text-primary underline decoration-2 underline-offset-4 decoration-text-primary/30 dark:decoration-accent group-hover:decoration-text-primary transition-colors",
				children: EMAIL
			}),
			/* @__PURE__ */ jsxs("span", {
				"aria-hidden": "true",
				className: "inline-flex items-center gap-1.5 text-sm font-semibold text-text-muted group-hover:text-text-primary transition-colors",
				children: [/* @__PURE__ */ jsxs("span", {
					className: "relative h-5 w-5",
					children: [/* @__PURE__ */ jsx("svg", {
						viewBox: "0 0 24 24",
						fill: "none",
						stroke: "currentColor",
						strokeWidth: "2",
						strokeLinecap: "round",
						strokeLinejoin: "round",
						className: `absolute inset-0 h-5 w-5 transition-opacity duration-100 ${copied ? "opacity-0" : "opacity-100"}`,
						children: /* @__PURE__ */ jsx("path", { d: copyIcon })
					}), /* @__PURE__ */ jsx("svg", {
						viewBox: "0 0 24 24",
						fill: "none",
						stroke: "currentColor",
						strokeWidth: "2.5",
						strokeLinecap: "round",
						strokeLinejoin: "round",
						className: `absolute inset-0 h-5 w-5 text-text-primary transition-opacity duration-100 ${copied ? "opacity-100" : "opacity-0"}`,
						children: /* @__PURE__ */ jsx("path", { d: checkIcon })
					})]
				}), /* @__PURE__ */ jsxs("span", {
					className: "relative",
					children: [/* @__PURE__ */ jsx("span", {
						className: `transition-opacity duration-100 ${copied ? "opacity-0" : "opacity-100"}`,
						children: t.contact.copyHint
					}), /* @__PURE__ */ jsx("span", {
						className: `absolute left-0 top-0 whitespace-nowrap text-text-primary transition-opacity duration-100 ${copied ? "opacity-100" : "opacity-0"}`,
						children: t.contact.copied
					})]
				})]
			}),
			/* @__PURE__ */ jsx("span", {
				role: "status",
				className: "sr-only",
				children: copied ? t.contact.copied : ""
			})
		]
	});
}
//#endregion
//#region src/components/common/ContactCta.tsx
function ContactCta() {
	const { t, language } = useLanguage();
	const pdf = cvPdf(language);
	const headingId = useId();
	return /* @__PURE__ */ jsxs("section", {
		"aria-labelledby": headingId,
		className: "border-t border-border-subtle pt-10 sm:pt-12 [[data-hairline-list]+&]:border-t-0 [[data-hairline-list]+&]:pt-0 grid gap-6 lg:grid-cols-2 lg:gap-12 lg:items-end",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "space-y-4",
			children: [/* @__PURE__ */ jsx("h2", {
				id: headingId,
				className: pageTitle,
				children: t.contact.heading
			}), /* @__PURE__ */ jsx("p", {
				className: `${pageLead} max-w-[44ch]`,
				children: t.contact.availability
			})]
		}), /* @__PURE__ */ jsxs("div", {
			className: "space-y-5 lg:justify-self-end",
			children: [/* @__PURE__ */ jsx(CopyEmail, {}), /* @__PURE__ */ jsxs("div", {
				className: actionRow,
				children: [/* @__PURE__ */ jsx("a", {
					href: `mailto:${EMAIL}`,
					className: primaryButton,
					children: t.contact.emailBtn
				}), /* @__PURE__ */ jsx("a", {
					href: pdf.url,
					download: pdf.fileName,
					className: secondaryButton,
					children: t.contact.cvBtn
				})]
			})]
		})]
	});
}
//#endregion
//#region src/components/Intro/Intro.tsx
function Intro() {
	return /* @__PURE__ */ jsxs("div", {
		className: pageStack,
		children: [
			/* @__PURE__ */ jsx(HeroSection, {}),
			/* @__PURE__ */ jsx(Highlights, {}),
			/* @__PURE__ */ jsx(WorkHighlights, {}),
			/* @__PURE__ */ jsx(ContactCta, {})
		]
	});
}
//#endregion
//#region src/components/common/FormattedBullet.tsx
function FormattedBullet({ text, plain = false, className = "flex items-start gap-2.5 leading-relaxed text-lg text-text-secondary" }) {
	return /* @__PURE__ */ jsxs("li", {
		className,
		children: [/* @__PURE__ */ jsx("span", {
			className: "w-1.5 h-1.5 rounded-full bg-accent mt-[0.6em] shrink-0",
			"aria-hidden": "true"
		}), /* @__PURE__ */ jsx("span", { children: /* @__PURE__ */ jsx(Marked, {
			text,
			plain
		}) })]
	});
}
//#endregion
//#region src/components/Timeline/TimelineItem.tsx
function TimelineItem({ data, lead }) {
	const { t } = useLanguage();
	const heading = lead === "title" ? data.title : data.subtitle;
	const second = lead === "title" ? data.subtitle : data.title;
	return /* @__PURE__ */ jsxs("article", {
		className: "py-7 grid gap-3 sm:gap-10 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "space-y-1",
			children: [
				/* @__PURE__ */ jsx("h2", {
					className: "font-display text-xl sm:text-2xl font-extrabold text-text-primary leading-tight",
					children: heading
				}),
				/* @__PURE__ */ jsx("p", {
					className: "text-base text-text-secondary",
					children: second
				}),
				/* @__PURE__ */ jsxs("p", {
					className: "text-base text-text-muted tabular-nums",
					children: [
						data.startDate,
						" ",
						t.workExperience.to,
						" ",
						data.endDate
					]
				})
			]
		}), /* @__PURE__ */ jsxs("div", {
			className: "space-y-3 max-w-[62ch]",
			children: [
				data.text && /* @__PURE__ */ jsx("ul", {
					className: "space-y-2",
					children: data.text.split("\n").map((line) => /* @__PURE__ */ jsx(FormattedBullet, { text: line }, line))
				}),
				data.skills.length > 0 && /* @__PURE__ */ jsx("p", {
					className: "text-base text-text-muted",
					children: data.skills.join(", ")
				}),
				data.link && /* @__PURE__ */ jsx("a", {
					href: data.link.url,
					className: `font-semibold whitespace-nowrap underline underline-offset-4 decoration-2 decoration-text-primary/30 dark:decoration-accent transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 text-text-primary hover:decoration-text-primary focus-visible:ring-brand text-base inline-flex items-center min-h-[44px]`,
					children: data.link.label
				})
			]
		})]
	});
}
//#endregion
//#region src/components/Timeline/Timeline.tsx
function Timeline({ data, lead = "title", children }) {
	if (!data || data.length === 0) return null;
	return /* @__PURE__ */ jsxs("div", {
		"data-hairline-list": true,
		className: "border-y border-border-subtle divide-y divide-border-subtle",
		children: [data.map((item) => /* @__PURE__ */ jsx(TimelineItem, {
			data: item,
			lead
		}, item.id)), children]
	});
}
//#endregion
//#region src/components/common/PageHeader.tsx
/**
* The opening of the work, education and CV pages: the title in big type on
* the page itself, no box around it. From 1024px the title is on the left and
* the intro and buttons on the right, so the opening spans the full width.
*/
function PageHeader({ title, intro, actions, screenOnly = false }) {
	return /* @__PURE__ */ jsxs("div", {
		className: `grid gap-5 lg:grid-cols-2 lg:gap-12 lg:items-end pt-2 sm:pt-6 ${screenOnly ? "print:hidden" : ""}`,
		children: [/* @__PURE__ */ jsx("h1", {
			className: pageTitle,
			children: title
		}), (intro || actions) && /* @__PURE__ */ jsxs("div", {
			className: "space-y-6 lg:justify-self-end",
			children: [intro && /* @__PURE__ */ jsx("p", {
				className: `text-lg sm:text-xl leading-snug text-text-secondary max-w-[44ch]`,
				children: intro
			}), actions && /* @__PURE__ */ jsx("div", {
				className: "flex flex-wrap items-center gap-2 sm:gap-3 print:hidden",
				children: actions
			})]
		})]
	});
}
//#endregion
//#region src/components/Education/Education.tsx
function Education() {
	const { t } = useLanguage();
	const thesis = t.education.thesis;
	return /* @__PURE__ */ jsxs("div", {
		className: pageStack,
		children: [
			/* @__PURE__ */ jsx(PageHeader, {
				title: t.education.title,
				intro: t.education.intro
			}),
			/* @__PURE__ */ jsx(Timeline, {
				data: t.education.items,
				lead: "subtitle",
				children: /* @__PURE__ */ jsxs("section", {
					"aria-labelledby": "thesis-title",
					className: "py-7 grid gap-3 sm:gap-10 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]",
					children: [/* @__PURE__ */ jsxs("div", {
						className: "space-y-1",
						children: [/* @__PURE__ */ jsx("h2", {
							id: "thesis-title",
							className: "font-display text-xl sm:text-2xl font-extrabold text-text-primary leading-tight",
							children: thesis.heading
						}), /* @__PURE__ */ jsx("p", {
							className: "text-base text-text-muted",
							children: thesis.meta
						})]
					}), /* @__PURE__ */ jsxs("div", {
						className: "space-y-3 max-w-[62ch]",
						children: [
							/* @__PURE__ */ jsx("p", {
								lang: "en",
								className: "text-lg font-semibold text-text-primary leading-snug",
								children: thesis.title
							}),
							thesis.paragraphs.map((paragraph) => /* @__PURE__ */ jsx("p", {
								className: "text-lg text-text-secondary leading-relaxed",
								children: /* @__PURE__ */ jsx(Marked, { text: paragraph })
							}, paragraph)),
							/* @__PURE__ */ jsx("a", {
								href: thesis.repositoryLink,
								target: "_blank",
								rel: "noopener noreferrer",
								className: `${textLink} text-base inline-flex items-center min-h-[44px]`,
								children: thesis.repositoryText
							})
						]
					})]
				})
			}),
			/* @__PURE__ */ jsx(ContactCta, {})
		]
	});
}
//#endregion
//#region src/components/WorkExperience/WorkExperience.tsx
function WorkExperience() {
	const { t } = useLanguage();
	return /* @__PURE__ */ jsxs("div", {
		className: pageStack,
		children: [
			/* @__PURE__ */ jsx(PageHeader, {
				title: t.workExperience.title,
				intro: t.workExperience.intro
			}),
			/* @__PURE__ */ jsx(Timeline, { data: t.workExperience.items }),
			/* @__PURE__ */ jsx(ContactCta, {})
		]
	});
}
//#endregion
//#region src/components/common/ProfileLinks.tsx
var profiles = [{
	name: "LinkedIn",
	href: LINKEDIN_URL,
	path: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"
}, {
	name: "GitHub",
	href: GITHUB_URL,
	path: "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
}];
function ProfileLinks() {
	const colour = "text-text-muted hover:text-text-primary focus-visible:ring-brand";
	return /* @__PURE__ */ jsx("ul", {
		className: "flex items-center -mr-2.5",
		children: profiles.map((profile) => /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx("a", {
			href: profile.href,
			target: "_blank",
			rel: "noopener noreferrer",
			"aria-label": profile.name,
			title: profile.name,
			className: `inline-flex items-center justify-center w-11 h-11 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 ${colour}`,
			children: /* @__PURE__ */ jsx("svg", {
				viewBox: "0 0 24 24",
				width: "24",
				height: "24",
				fill: "currentColor",
				"aria-hidden": "true",
				children: /* @__PURE__ */ jsx("path", { d: profile.path })
			})
		}) }, profile.name))
	});
}
//#endregion
//#region src/components/Cv/Cv.tsx
var sectionHeading = "font-display text-lg font-extrabold text-text-primary border-b border-border-subtle pb-1.5";
var bulletClass = "flex items-start gap-2.5 leading-relaxed text-sm text-text-secondary";
function Cv() {
	const { t, language } = useLanguage();
	const pdf = cvPdf(language);
	const otherPdf = cvPdf(language === "nl" ? "en" : "nl");
	return /* @__PURE__ */ jsxs("div", {
		className: pageStack,
		children: [/* @__PURE__ */ jsx(PageHeader, {
			title: t.cv.title,
			screenOnly: true,
			actions: /* @__PURE__ */ jsxs(Fragment$1, { children: [/* @__PURE__ */ jsx("a", {
				href: pdf.url,
				download: pdf.fileName,
				className: primaryButton,
				children: t.cv.downloadPdf
			}), /* @__PURE__ */ jsx("a", {
				href: otherPdf.url,
				download: otherPdf.fileName,
				className: secondaryButton,
				children: t.cv.otherLanguagePdf
			})] })
		}), /* @__PURE__ */ jsxs("article", {
			"data-ui": true,
			"aria-label": t.cv.title,
			className: "rounded-3xl p-6 sm:p-10 bg-surface border border-border-subtle shadow-sm space-y-8 print:p-0 print:border-none print:shadow-none",
			children: [
				/* @__PURE__ */ jsxs("header", {
					className: "space-y-2",
					children: [
						/* @__PURE__ */ jsx("h2", {
							className: "font-display text-2xl sm:text-3xl font-extrabold text-text-primary",
							children: t.sidebar.name
						}),
						/* @__PURE__ */ jsxs("p", {
							className: "text-base text-text-secondary",
							children: [
								t.cv.headline,
								", ",
								t.sidebar.location
							]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "flex flex-wrap items-center gap-x-5 text-sm text-text-muted",
							children: [/* @__PURE__ */ jsx("a", {
								href: `mailto:${EMAIL}`,
								className: "inline-flex items-center min-h-[44px] hover:text-text-primary transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
								children: EMAIL
							}), /* @__PURE__ */ jsx(ProfileLinks, {})]
						})
					]
				}),
				/* @__PURE__ */ jsxs("section", {
					"aria-labelledby": "cv-profile-heading",
					className: "space-y-3",
					children: [/* @__PURE__ */ jsx("h3", {
						id: "cv-profile-heading",
						className: sectionHeading,
						children: t.cv.profileHeading
					}), /* @__PURE__ */ jsx("p", {
						className: "text-sm text-text-secondary leading-relaxed max-w-[75ch]",
						children: t.cv.profile
					})]
				}),
				/* @__PURE__ */ jsxs("section", {
					"aria-labelledby": "cv-experience-heading",
					className: "space-y-5",
					children: [/* @__PURE__ */ jsx("h3", {
						id: "cv-experience-heading",
						className: sectionHeading,
						children: t.cv.experienceHeading
					}), t.workExperience.items.map((role) => /* @__PURE__ */ jsxs("div", {
						className: "space-y-2",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-4",
							children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h4", {
								className: "text-base font-medium text-text-primary",
								children: role.title
							}), /* @__PURE__ */ jsx("p", {
								className: "text-sm text-text-secondary",
								children: role.subtitle
							})] }), /* @__PURE__ */ jsxs("span", {
								className: "text-sm text-text-muted shrink-0 tabular-nums",
								children: [
									role.startDate,
									" ",
									t.workExperience.to,
									" ",
									role.endDate
								]
							})]
						}), /* @__PURE__ */ jsx("ul", {
							className: "space-y-1 max-w-[75ch]",
							children: role.text.split("\n").map((line) => /* @__PURE__ */ jsx(FormattedBullet, {
								text: line,
								plain: true,
								className: bulletClass
							}, line))
						})]
					}, role.id))]
				}),
				/* @__PURE__ */ jsxs("section", {
					"aria-labelledby": "cv-education-heading",
					className: "space-y-5",
					children: [/* @__PURE__ */ jsx("h3", {
						id: "cv-education-heading",
						className: sectionHeading,
						children: t.cv.educationHeading
					}), t.education.items.map((edu) => /* @__PURE__ */ jsxs("div", {
						className: "space-y-2",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-4",
							children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h4", {
								className: "text-base font-medium text-text-primary",
								children: edu.subtitle
							}), /* @__PURE__ */ jsx("p", {
								className: "text-sm text-text-secondary",
								children: edu.title
							})] }), /* @__PURE__ */ jsxs("span", {
								className: "text-sm text-text-muted shrink-0 tabular-nums",
								children: [
									edu.startDate,
									" ",
									t.workExperience.to,
									" ",
									edu.endDate
								]
							})]
						}), /* @__PURE__ */ jsx("ul", {
							className: "space-y-1 max-w-[75ch]",
							children: [...edu.text.split("\n"), ...edu.hasThesis ? [t.education.thesis.cvLine] : []].map((line) => /* @__PURE__ */ jsx(FormattedBullet, {
								text: line,
								plain: true,
								className: bulletClass
							}, line))
						})]
					}, edu.id))]
				}),
				/* @__PURE__ */ jsxs("section", {
					"aria-labelledby": "cv-skills-heading",
					className: "space-y-3",
					children: [/* @__PURE__ */ jsx("h3", {
						id: "cv-skills-heading",
						className: sectionHeading,
						children: t.cv.skillsHeading
					}), /* @__PURE__ */ jsx("dl", {
						className: "space-y-2 text-sm",
						children: t.cv.skills.map((group) => /* @__PURE__ */ jsxs("div", {
							className: "grid grid-cols-1 sm:grid-cols-4 gap-0.5 sm:gap-4",
							children: [/* @__PURE__ */ jsx("dt", {
								className: "font-medium text-text-primary",
								children: group.category
							}), /* @__PURE__ */ jsx("dd", {
								className: "sm:col-span-3 text-text-secondary",
								children: group.items
							})]
						}, group.category))
					})]
				})
			]
		})]
	});
}
//#endregion
//#region src/components/NotFound/NotFound.tsx
/** What a path outside the navigation shows: that it doesn't exist, and the way back. */
function NotFound() {
	const { t } = useLanguage();
	return /* @__PURE__ */ jsxs("div", {
		className: "space-y-8 pt-2 sm:pt-6",
		children: [/* @__PURE__ */ jsx("h1", {
			className: pageTitle,
			children: t.meta.notFoundTitle
		}), /* @__PURE__ */ jsx(Link, {
			to: "/",
			className: primaryButton,
			children: t.meta.notFoundHome
		})]
	});
}
//#endregion
//#region src/components/common/head.ts
function meta(selector, content) {
	document.head.querySelector(selector)?.setAttribute("content", content);
}
/** The head of the page at ROUTES[index], or of the 404 page when index is -1. */
function headFor(index, t) {
	const titles = {
		"/": t.meta.home,
		"/work-experience": t.meta.work,
		"/education": t.meta.education,
		"/cv": t.meta.cv
	};
	return {
		title: index < 0 ? t.meta.notFoundTitle : titles[ROUTES[index]],
		description: t.meta.description,
		url: index < 0 ? null : `${SITE_URL}${ROUTES[index]}`
	};
}
function setHead({ title, description, url }) {
	document.title = title;
	meta("meta[name=\"description\"]", description);
	meta("meta[property=\"og:title\"]", title);
	meta("meta[property=\"og:description\"]", description);
	let canonical = document.head.querySelector("link[rel=\"canonical\"]");
	let robots = document.head.querySelector("meta[name=\"robots\"]");
	if (url) {
		if (!canonical) {
			canonical = document.createElement("link");
			canonical.setAttribute("rel", "canonical");
			document.head.appendChild(canonical);
		}
		canonical.setAttribute("href", url);
		meta("meta[property=\"og:url\"]", url);
		robots?.remove();
		return;
	}
	canonical?.remove();
	if (!robots) {
		robots = document.createElement("meta");
		robots.setAttribute("name", "robots");
		robots.setAttribute("content", "noindex");
		document.head.appendChild(robots);
	}
}
//#endregion
//#region src/components/Body/Body.tsx
var onServer = typeof window === "undefined";
var useLayoutEffect$1 = onServer ? useEffect : useLayoutEffect;
var PAGES = {
	"/": /* @__PURE__ */ jsx(Intro, {}),
	"/work-experience": /* @__PURE__ */ jsx(WorkExperience, {}),
	"/education": /* @__PURE__ */ jsx(Education, {}),
	"/cv": /* @__PURE__ */ jsx(Cv, {})
};
function Body() {
	const { pathname } = useLocation();
	const navigate = useNavigate();
	const index = routeIndex(pathname);
	const { t } = useLanguage();
	useEffect(() => {
		setHead(headFor(index, t));
	}, [index, t]);
	const [first] = useState(index);
	const [awake, setAwake] = useState(false);
	const all = awake || index !== first;
	useEffect(() => {
		const events = [
			"pointermove",
			"pointerdown",
			"touchstart",
			"keydown"
		];
		const wake = () => setAwake(true);
		events.forEach((event) => window.addEventListener(event, wake, {
			once: true,
			passive: true
		}));
		window.history.scrollRestoration = "manual";
		return () => events.forEach((event) => window.removeEventListener(event, wake));
	}, []);
	useEffect(() => {
		setNavigate(navigate);
	}, [navigate]);
	useLayoutEffect$1(() => {
		sync(index);
	}, [index, all]);
	useLayoutEffect$1(() => reset, []);
	return /* @__PURE__ */ jsxs("main", {
		id: "main-content",
		tabIndex: -1,
		className: "pager relative min-h-[100dvh] print:min-h-0 pb-8 md:pb-10 -mx-4 px-4 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12 focus:outline-none",
		children: [index < 0 && /* @__PURE__ */ jsx(NotFound, {}), /* @__PURE__ */ jsx("div", {
			"data-pager-track": true,
			className: "relative",
			children: ROUTES.map((route, at) => all || at === index ? /* @__PURE__ */ jsx("div", {
				"data-page": route,
				"data-slot": onServer ? "active" : void 0,
				children: PAGES[route]
			}, route) : null)
		})]
	});
}
//#endregion
//#region src/components/layout/Footer.tsx
function Footer() {
	const { t } = useLanguage();
	return /* @__PURE__ */ jsxs("footer", {
		className: "pb-4 md:pb-10 flex items-center justify-between gap-4 text-sm text-text-muted print:hidden",
		children: [/* @__PURE__ */ jsx("p", { children: t.sidebar.year }), /* @__PURE__ */ jsx(ProfileLinks, {})]
	});
}
//#endregion
//#region src/components/common/SwipeNavigationWrapper.tsx
function SwipeNavigationWrapper({ children }) {
	const wrapper = useRef(null);
	useEffect(() => {
		const el = wrapper.current;
		if (!el) return;
		const touch = {
			mode: "idle",
			/** The row was moving when the finger landed, and is being held still. */
			caught: false,
			x: 0,
			y: 0,
			/** Where the row was when the drag began, and how wide a page is. */
			base: 0,
			width: 1,
			lastX: 0,
			lastTime: 0,
			speed: 0
		};
		const release = () => {
			if (touch.caught) letGo();
			touch.caught = false;
		};
		const onStart = (event) => {
			const target = event.target;
			const startX = event.touches[0].clientX;
			if (event.touches.length !== 1 || (window.visualViewport?.scale ?? 1) > 1.01 || startX < 20 || startX > window.innerWidth - 20 || target?.closest("[data-swipe-ignore], [data-carousel], .overflow-x-auto, pre, code")) {
				if (touch.mode === "horizontal") endDrag(0);
				else release();
				touch.mode = "ignored";
				return;
			}
			touch.mode = "pending";
			touch.caught = grab();
			touch.x = touch.lastX = startX;
			touch.y = event.touches[0].clientY;
			touch.lastTime = event.timeStamp;
			touch.speed = 0;
		};
		const onMove = (event) => {
			if (touch.mode === "idle" || touch.mode === "ignored") return;
			const x = event.touches[0].clientX;
			if (touch.mode === "pending") {
				const dx = x - touch.x;
				const dy = event.touches[0].clientY - touch.y;
				if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
				const start = Math.abs(dx) < Math.abs(dy) * 1.2 || !event.cancelable ? null : startDrag();
				if (!start) {
					touch.mode = "ignored";
					release();
					return;
				}
				touch.mode = "horizontal";
				touch.caught = false;
				touch.base = start.x;
				touch.width = start.width;
				touch.x = x;
			}
			if (event.cancelable) event.preventDefault();
			if (event.timeStamp > touch.lastTime) {
				touch.speed = (x - touch.lastX) / (event.timeStamp - touch.lastTime);
				touch.lastX = x;
				touch.lastTime = event.timeStamp;
			}
			drag(touch.base + x - touch.x, touch.width);
		};
		const onEnd = (event) => {
			const wasHorizontal = touch.mode === "horizontal";
			touch.mode = "idle";
			if (!wasHorizontal) {
				release();
				return;
			}
			endDrag(event.timeStamp - touch.lastTime > 80 ? 0 : touch.speed);
		};
		const onCancel = () => {
			if (touch.mode === "horizontal") endDrag(0);
			else release();
			touch.mode = "idle";
		};
		const viewport = window.visualViewport;
		const setTouchAction = () => {
			el.style.touchAction = (viewport?.scale ?? 1) > 1.01 ? "" : "pan-y pinch-zoom";
		};
		setTouchAction();
		viewport?.addEventListener("resize", setTouchAction);
		el.addEventListener("touchstart", onStart, { passive: true });
		el.addEventListener("touchmove", onMove, { passive: false });
		el.addEventListener("touchend", onEnd);
		el.addEventListener("touchcancel", onCancel);
		return () => {
			viewport?.removeEventListener("resize", setTouchAction);
			el.removeEventListener("touchstart", onStart);
			el.removeEventListener("touchmove", onMove);
			el.removeEventListener("touchend", onEnd);
			el.removeEventListener("touchcancel", onCancel);
		};
	}, []);
	return /* @__PURE__ */ jsx("div", {
		ref: wrapper,
		className: "w-full",
		children
	});
}
//#endregion
//#region src/App.tsx
function AppContent({ url }) {
	const { t } = useLanguage();
	return /* @__PURE__ */ jsx("div", {
		className: "relative min-h-[100dvh] bg-canvas text-text-primary antialiased selection:bg-accent selection:text-ink-fixed overflow-x-clip pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0 print:pb-0 print:min-h-0",
		children: /* @__PURE__ */ jsxs(Router, {
			url,
			children: [
				/* @__PURE__ */ jsx("a", {
					href: "#main-content",
					className: "sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 z-50 focus:inline-flex focus:items-center focus:min-h-[44px] focus:px-5 rounded-full bg-accent text-ink-fixed font-semibold text-[15px] focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 focus:ring-offset-canvas",
					children: t.nav.skip
				}),
				/* @__PURE__ */ jsx(Masthead, {}),
				/* @__PURE__ */ jsxs("div", {
					className: "relative z-10 max-w-2xl sm:max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 pt-6 sm:pt-8",
					children: [/* @__PURE__ */ jsx(SwipeNavigationWrapper, { children: /* @__PURE__ */ jsx(Body, {}) }), /* @__PURE__ */ jsx(Footer, {})]
				})
			]
		})
	});
}
function Router({ url, children }) {
	return url === void 0 ? /* @__PURE__ */ jsx(BrowserRouter, { children }) : /* @__PURE__ */ jsx(StaticRouter, {
		location: url,
		children
	});
}
function App({ url } = {}) {
	return /* @__PURE__ */ jsx(ThemeProvider, { children: /* @__PURE__ */ jsx(LanguageProvider, { children: /* @__PURE__ */ jsx(AppContent, { url }) }) });
}
//#endregion
//#region src/server/render.tsx
/** The English page at `url` (a path, or any unknown path for the 404 page) and its head. */
function render(url) {
	return {
		html: renderToString(/* @__PURE__ */ jsx(App, { url })),
		head: headFor(routeIndex(url), translations.en)
	};
}
//#endregion
export { ROUTES, render };
