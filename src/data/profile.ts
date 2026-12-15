// Single source of truth for portfolio content.
// To add project links later, fill in `live` / `repo` on each project.

export const profile = {
  name: "Eahiya A",
  firstName: "Eahiya",
  number: 13,
  role: "AI & ML Engineer · Data Scientist",
  tagline:
    "I turn raw data into race-winning decisions — from 47 million telemetry points to models that call the pit stop.",
  location: "Coimbatore, Tamil Nadu, India",
  email: "eahiyaazad@gmail.com",
  linkedin: "https://www.linkedin.com/in/eahiya-azad",
  github: "https://github.com/Eahiya",
  githubUser: "Eahiya",
  resume: "/Eahiya-A-Resume.pdf",
  seeking: "Data Analyst · Data Science · Machine Learning internships",
  summary:
    "B.E. Computer Science and Engineering (AI & ML) student at Sri Krishna College of Technology with hands-on experience building end-to-end machine learning applications: data preprocessing, predictive modelling, exploratory data analysis, FastAPI REST APIs and React front ends. Proficient in Python, SQL, scikit-learn, PyTorch and NLP.",
  languages: ["English", "Tamil", "Hindi", "Urdu"],
};

export const stats = [
  { value: "8.15", unit: "/10", label: "CGPA" },
  { value: "47M", unit: "", label: "data points / race" },
  { value: "17.5", unit: "%", label: "strategy accuracy gain" },
  { value: "SIH", unit: "", label: "National Finalist" },
];

export type Project = {
  slug: string;
  name: string;
  date: string;
  featured?: boolean;
  category: string;
  summary: string;
  bullets: string[];
  metric: { value: string; label: string };
  stack: string[];
  live?: string;
  repo?: string;
  /** Screenshot in /public/images, e.g. "/images/telemetry.webp". Falls back to a generated poster. */
  image?: string;
  /** Case study page (/projects/[slug]). Anything left out falls back to the summary and bullets. */
  problem?: string;
  approach?: string[];
  results?: string[];
  /** Extra screenshots for the case study, in /public/images. */
  screenshots?: { src: string; caption: string }[];
};

export const projects: Project[] = [
  {
    slug: "telemetry",
    name: "Motorsport Telemetry Intelligence Platform",
    date: "Nov 2026",
    featured: true,
    category: "Real-time analytics",
    summary:
      "A real-time telemetry engine that reconstructs entire races and explains where time was won or lost.",
    bullets: [
      "Processes 2.5 GB of raw timing data per race at 25 FPS on a 5 Hz deterministic grid.",
      "Deterministic state machines with hysteresis classify every overtake — on-track pass, pit cycle, retirement, race control.",
      "Attributes lap-time deltas to track sections to separate strategy from pure pace.",
    ],
    metric: { value: "47M", label: "data points per race" },
    stack: ["Python", "PySide6", "Matplotlib", "TCP streaming"],
    repo: "https://github.com/Eahiya/f1-race-replay",
    problem:
      "A race produces gigabytes of raw timing data, but the result sheet only says who finished where. The goal: replay the whole race and explain where each driver actually won or lost time.",
    approach: [
      "Resample 2.5 GB of raw timing data per race onto a deterministic 5 Hz grid, played back at 25 FPS.",
      "Classify every position change with deterministic state machines using hysteresis: on-track pass, pit cycle, retirement or race control.",
      "Attribute lap-time deltas to individual track sections, separating strategy effects from pure pace.",
    ],
    results: [
      "47 million data points per race reconstructed and replayable.",
      "Every overtake labelled with its cause, so a position change can be explained rather than just counted.",
    ],
  },
  {
    slug: "pit-strategy",
    name: "F1 Optimal Pit Strategy Predictor",
    date: "Mar – May 2026",
    featured: true,
    category: "Machine learning",
    summary:
      "A full-stack race strategy simulator that predicts the optimal pit-stop window.",
    bullets: [
      "Random Forest and XGBoost models predict optimal pit-stop timing.",
      "FastAPI inference endpoints with a React front end, deployed live on Vercel.",
    ],
    metric: { value: "+17.5%", label: "strategy accuracy" },
    stack: ["XGBoost", "Random Forest", "FastAPI", "React", "Vercel"],
    live: "https://f1-strategy-platform.vercel.app/lab",
    repo: "https://github.com/Eahiya/f1-strategy-intelligence",
    problem:
      "When to pit is the biggest strategy call in a race. The goal: predict the optimal pit-stop window from race data, and make it usable from a browser.",
    approach: [
      "Train Random Forest and XGBoost models to predict optimal pit-stop timing.",
      "Serve the models through FastAPI inference endpoints.",
      "Build a React front end on top and deploy it live on Vercel.",
    ],
    results: ["+17.5% strategy accuracy.", "A full-stack simulator anyone can run in the browser."],
  },
  {
    slug: "ats",
    name: "AI Career Intelligence & ATS Score Checker",
    date: "Sep – Oct 2025",
    category: "NLP",
    summary:
      "NLP-powered resume analysis that scores ATS compatibility, measures job-description alignment and recommends targeted fixes.",
    bullets: [],
    metric: { value: "NLP", label: "resume ↔ JD alignment" },
    stack: ["Python", "NLP", "LLMs", "Vercel"],
    live: "https://neurahire-career-intelligence.vercel.app/",
    repo: "https://github.com/Eahiya/neurahire-career-intelligence",
  },
  {
    slug: "uber",
    name: "Uber Ride Analytics, Greater Delhi",
    date: "Sep 2025",
    category: "Data analysis",
    summary:
      "Cleaned and analysed 100,000+ ride records to find peak-demand windows and hot zones for driver allocation.",
    bullets: [],
    metric: { value: "100K+", label: "ride records" },
    stack: ["Pandas", "NumPy", "Matplotlib"],
    live: "https://uberlytics.netlify.app/",
  },
  {
    slug: "auto",
    name: "Automotive Discovery Platform",
    date: "Aug – Sep 2025",
    category: "Full-stack",
    summary:
      "Responsive vehicle discovery with real-time search and multi-criteria filtering across 500+ vehicles.",
    bullets: [],
    metric: { value: "500+", label: "vehicles indexed" },
    stack: ["React", "Node.js"],
  },
  {
    slug: "stelvio",
    name: "Stelvio — Productivity Dashboard",
    date: "Jun – Aug 2025",
    category: "Front-end",
    summary:
      "Browser-based dashboard combining task tracking, a Pomodoro timer and usage analytics for 25-minute focus sessions.",
    bullets: [],
    metric: { value: "25′", label: "focus sessions" },
    stack: ["React", "JavaScript"],
  },
];

// Skill "channels" — level is a self-assessed 0–100 used to draw the gauges.
export const skillGroups = [
  {
    channel: "CH1",
    name: "Programming & Databases",
    skills: [
      { name: "Python", level: 92 },
      { name: "SQL", level: 85 },
      { name: "C++", level: 70 },
      { name: "Java", level: 65 },
    ],
  },
  {
    channel: "CH2",
    name: "Machine Learning",
    skills: [
      { name: "scikit-learn", level: 88 },
      { name: "XGBoost / Random Forest", level: 86 },
      { name: "PyTorch", level: 72 },
      { name: "Model Evaluation", level: 84 },
    ],
  },
  {
    channel: "CH3",
    name: "NLP & Generative AI",
    skills: [
      { name: "NLP", level: 80 },
      { name: "LLMs", level: 76 },
      { name: "Prompt Engineering", level: 85 },
    ],
  },
  {
    channel: "CH4",
    name: "Data Analysis & Viz",
    skills: [
      { name: "Pandas / NumPy", level: 90 },
      { name: "EDA & Cleaning", level: 88 },
      { name: "Matplotlib", level: 85 },
      { name: "Power BI / Excel", level: 75 },
    ],
  },
  {
    channel: "CH5",
    name: "Deployment & Tools",
    skills: [
      { name: "FastAPI / REST", level: 82 },
      { name: "React.js", level: 78 },
      { name: "Git / GitHub", level: 85 },
      { name: "Vercel", level: 80 },
    ],
  },
];

export const timeline = [
  {
    date: "Sep 2024 → Now",
    title: "B.E. CSE (AI & ML)",
    org: "Sri Krishna College of Technology, Coimbatore",
    detail: "CGPA 8.15 / 10",
    kind: "education" as const,
  },
  {
    date: "Aug 2023 – Feb 2024",
    title: "Higher Secondary Education",
    org: "Holy Cross Matriculation HSS, Salem",
    detail: "90.5% · School Pupil Leader",
    kind: "education" as const,
  },
];

// Headline numbers for the stats card
export const scorecard = [
  { value: "8.15", label: "CGPA · B.E. CSE (AI & ML)" },
  { value: "90.5%", label: "Higher secondary" },
];

export const podium = [
  {
    place: 1,
    title: "Winner",
    detail: "Engineers' Day Project Competition 2026, SKCT",
  },
  {
    place: 2,
    title: "National Finalist",
    detail: "Smart India Hackathon (SIH)",
  },
  {
    place: 3,
    title: "2× Co-author",
    detail: "Research papers on AI & Automation, national-level publication",
  },
];

export const otherAwards = [
  "Multiple cash prizes in technical workshops and intercollegiate competitions",
  "NCC Army Wing Sergeant (Grade A) — TN, Puducherry and A&N Directorate",
  "School Pupil Leader, Holy Cross Institutions (2023–2024)",
];

// `link`: the issuer's verification page, shown as "Verify ↗" on the card.
export const certifications: { name: string; issuer: string; date: string; link?: string }[] = [
  {
    name: "IBM Data Science Professional Certificate",
    issuer: "IBM",
    date: "Aug 2025",
    link: "https://www.coursera.org/account/accomplishments/professional-cert/44AOQMHDW5NX",
  },
  {
    name: "SpaceX Landing Prediction Capstone",
    issuer: "IBM",
    date: "Aug 2025",
    link: "https://www.coursera.org/account/accomplishments/verify/4ANA2L98S8XN",
  },
  {
    name: "Databases and SQL for Data Science with Python",
    issuer: "IBM",
    date: "Jul 2025",
    link: "https://www.coursera.org/account/accomplishments/verify/A1HTQDTLDEIM",
  },
  {
    name: "Practical Machine Learning",
    issuer: "Johns Hopkins University",
    date: "Jan 2025",
    link: "https://www.coursera.org/account/accomplishments/verify/PFMJVJWMR8PA",
  },
  {
    name: "Generative AI with Large Language Models",
    issuer: "DeepLearning.AI & AWS",
    date: "Sep 2024",
    link: "https://www.coursera.org/account/accomplishments/verify/O5SHOXC1U8M8",
  },
  {
    name: "Generative Artificial Intelligence Programme",
    issuer: "IIT Guwahati",
    date: "",
    link: "https://www.coursera.org/account/accomplishments/verify/ORV78ZIU5I66",
  },
];

// Page order = the lap. Each section is a corner on the racing line.
export const nav = [
  { id: "driver", label: "The engineer", sector: "S1", turn: "T1" },
  { id: "stats", label: "Stats & skills", sector: "S1", turn: "T2" },
  { id: "projects", label: "Projects", sector: "S1", turn: "T3" },
  { id: "certifications", label: "Certifications", sector: "S2", turn: "T4" },
  { id: "data-lab", label: "Data lab", sector: "S2", turn: "T5" },
  { id: "strategy", label: "Strategy", sector: "S3", turn: "T6" },
  { id: "github", label: "GitHub", sector: "S3", turn: "T7" },
  { id: "contact", label: "Contact", sector: "S3", turn: "T8" },
];

export const sponsors = [
  "Python", "PyTorch", "scikit-learn", "XGBoost", "Pandas", "NumPy", "SQL",
  "FastAPI", "React", "Next.js", "Power BI", "Matplotlib", "Git", "Vercel",
];
