import type { BankCategory, BankLevel, BankQuestion } from "./practice-bank";

/**
 * English copy for the curated bank. The Indonesian entries stay the source of truth for ids and categories;
 * this file only replaces the words shown to an English reader.
 */
export const PRACTICE_BANK_EN: Record<string, Pick<BankQuestion, "text" | "why" | "rubric" | "followUps">> = {
	"umum-proyek-bangga": {
		text: "Tell me about the project you're proudest of. What was your role, and how did you measure the result?",
		why: "Tests whether you can state your role, own the work, and measure outcomes instead of listing technologies.",
		rubric: [
			"Describes the situation and goal briefly, without circling.",
			"Makes your own role clear: what you did versus the team's contribution.",
			"Gives a concrete measure of the result (time, errors, users, cost), not just 'it worked'.",
			"Ends with a lesson or a decision you changed after the project.",
		],
		followUps: ["If you did it again, what would you do differently?", "Which part was hardest, and why?"],
	},
	"umum-konflik": {
		text: "Tell me about a technical disagreement with a teammate. How did you resolve it?",
		why: "Looks at how you handle disagreement without putting others down, and whether decisions rest on evidence.",
		rubric: [
			"Focuses on the problem and the decision, not on the teammate's character.",
			"States both sides fairly.",
			"Names a concrete resolution: data, a small experiment, or an agreed compromise.",
			"Shows the result and a working relationship that stayed healthy.",
		],
		followUps: ["What do you do if the teammate still disagrees?", "Who made the final call?"],
	},
	"umum-tugas-baru": {
		text: "You're given a task you've never done before, with one week to deliver. What do you do?",
		why: "Tests how you learn quickly, break down a problem, and ask for help before it's too late.",
		rubric: [
			"Breaks the task into parts you can do and test.",
			"Names the learning sources you'd use (docs, existing code, someone who knows more).",
			"Describes how you'd validate your understanding along the way, not only at the end.",
			"Is honest about limits and how you'd communicate risk to your manager.",
		],
		followUps: ["How do you know you understand enough to start?", "What if it clearly won't be done in a week?"],
	},
	"umum-kegagalan": {
		text: "Tell me about your biggest project failure. What did you learn, and what changed afterwards?",
		why: "Tests honesty, ownership of mistakes, and whether the lesson actually changed how you work.",
		rubric: [
			"Admits your own mistake instead of hiding behind outside factors.",
			"Explains the real impact and how you stopped the damage.",
			"Describes a process change that survived after the incident.",
			"Doesn't pick a 'fake failure' that is really a humblebrag.",
		],
		followUps: ["Who was affected, and how did you tell them?", "How do you keep the same thing from happening again?"],
	},
	"umum-kenapa-posisi": {
		text: "Why are you interested in this role, and how do you judge whether it fits?",
		why: "Checks whether you've read the role and the company, or are applying in bulk.",
		rubric: [
			"Mentions something specific about the role or product, not generic praise.",
			"Connects your experience to what the role needs.",
			"Names an area you still need to learn, honestly.",
			"Asks a relevant question back about the team or the work.",
		],
		followUps: ["Which part of this role would challenge you most?", "What do you expect from a direct manager?"],
	},
	"umum-perkenalan": {
		text: "Introduce yourself in two minutes.",
		why: "Almost every interview opens this way. Tests whether you can sum yourself up for this role instead of reciting your biodata.",
		rubric: [
			"Starts from who you are now (latest study or job), not where you were born.",
			"Picks the two or three experiences most relevant to the role.",
			"Gives one concrete result or example, not a list of traits ('I'm a hard worker').",
			"Ends with a short reason for applying to this role.",
		],
		followUps: [
			"Of what you just mentioned, which matters most for this role?",
			"What isn't on your CV that we should know?",
		],
	},
	"umum-alasan-resign": {
		text: "Why do you want to leave (or why did you leave) your previous job?",
		why: "Checks whether you left for a sensible reason and can talk about a past employer without running it down.",
		rubric: [
			"Gives an honest, brief reason.",
			"Doesn't run down the old manager, colleagues, or company.",
			"Points to what you're looking for now, not only what you're avoiding.",
			"Stays consistent with your CV (tenure, moves).",
		],
		followUps: [
			"What would make you stay longer at your next job?",
			"If we called your old manager, what would they say?",
		],
	},
	"fg-tanpa-pengalaman": {
		text: "You don't have full-time work experience yet. Why should we choose you?",
		why: "Tests whether a new graduate can show evidence from organisations, university projects, internships, or part-time work.",
		rubric: [
			"Uses real experience outside full-time work as evidence, instead of asking for allowance.",
			"Connects that experience to what the role needs.",
			"Shows how you learn, with examples (courses, certificates, personal projects).",
			"Sounds confident without overstating.",
		],
		followUps: [
			"What do you think will be hardest in your first month?",
			"How will you adjust to a work rhythm that differs from university?",
		],
	},
	"fg-organisasi": {
		text: "Tell me about the student organisation or event committee that stuck with you most. What were you responsible for?",
		why: "For new graduates, organisations are often the only evidence of teamwork and responsibility.",
		rubric: [
			"Covers situation, task, action, and result in order.",
			"Makes your own role clear, not just 'we' throughout.",
			"Names a visible result (event delivered, attendance, funds raised) without exaggerating.",
			"Mentions a problem that came up and how you handled it.",
		],
		followUps: ["Did a member ever not do their part? What did you do?", "If you did it again, what would you change?"],
	},
	"fg-titik-lemah-cv": {
		text: "Part of your CV is weaker, such as your GPA or taking longer to graduate. How do you explain it?",
		why: "Tests honesty and whether you can steer toward your strengths without dodging.",
		rubric: [
			"Acknowledges it briefly, without a tangle of excuses.",
			"Doesn't blame lecturers, the university, or circumstances.",
			"Shows what you did during that time (work, organisations, family, projects).",
			"Steers back to evidence of ability relevant to the role.",
		],
		followUps: ["What did you learn from that period?", "How do we know the same thing won't affect your work?"],
	},
	"fg-penempatan": {
		text: "Are you willing to be placed in another city or to work shifts?",
		why: "Common in management trainee, retail, and operations roles. The company wants an answer it can rely on.",
		rubric: [
			"Answers honestly for your situation, rather than agreeing and backing out after the offer.",
			"Asks reasonable details: location, length of placement, shift schedule.",
			"If there are limits, gives the reason and offers an alternative.",
			"Shows you've thought through the consequences.",
		],
		followUps: [
			"What if your first placement is in a city you didn't choose?",
			"How do you look after yourself when shifts keep changing?",
		],
	},
	"admin-prioritas": {
		text: "In one day you get requests from three people, and each wants to go first. How do you order them?",
		why: "Admin and operations work is full of competing requests. Tests how you prioritise and communicate.",
		rubric: [
			"Asks for each request's deadline and impact before deciding.",
			"Tells each requester when their work will be done.",
			"Keeps a record of every request so nothing is forgotten.",
			"Brings in the manager when priorities truly clash.",
		],
		followUps: [
			"What if your manager and a senior colleague both want to go first?",
			"What do you use to track your work?",
		],
	},
	"admin-salah-data": {
		text: "You find a data entry mistake that has already been sent to another team. What do you do?",
		why: "Tests accuracy, honesty, and how quickly you fix things before the mistake grows.",
		rubric: [
			"Tells the manager and the recipients right away, rather than waiting to be found out.",
			"Checks how far the impact goes (reports, payments, stock).",
			"Fixes it at the source and resends correct data with a short explanation.",
			"Names a way to prevent it: double checks, templates, or validation.",
		],
		followUps: ["What if a colleague made the mistake, not you?", "Has this happened to you? Tell me about it."],
	},
	"admin-spreadsheet": {
		text: "How good are you with Excel or spreadsheets? Give an example of real work you finished with them.",
		why: "'Proficient in Microsoft Office' is on almost every CV. Interviewers want evidence, and sometimes give a practical test on the spot.",
		rubric: [
			"Gives a real example: a recap, a monthly report, matching records.",
			"Names functions you actually use (lookup, pivot, filter, conditional formatting).",
			"Explains the result, such as the work becoming faster or tidier.",
			"Is honest about limits and ready to be tested.",
		],
		followUps: [
			"How would you match records from two different tables?",
			"How do you make sure your formulas are right?",
		],
	},
	"admin-data-rahasia": {
		text: "How do you protect confidential documents or data, such as employee salaries or customer records?",
		why: "Admin, HR, and finance staff handle sensitive data. Tests habits, not just good intentions.",
		rubric: [
			"Opens and shares data only with people entitled to it.",
			"Doesn't send data through personal chat or email.",
			"Keeps basic habits: lock the screen, restricted folders, paper files stored away.",
			"Knows whom to report to if data leaks or goes to the wrong person.",
		],
		followUps: [
			"What if someone from another division asks for that data, saying it's urgent?",
			"What do you do if you send a file to the wrong person?",
		],
	},
	"cs-pelanggan-marah": {
		text: "A customer is angry that their order is late and demands a refund. How do you handle it?",
		why: "The most common situation in customer service. Tests composure, empathy, and sticking to policy.",
		rubric: [
			"Listens to the end and acknowledges the customer's frustration.",
			"Checks the order facts before promising anything.",
			"Offers a solution within policy, never promising beyond your authority.",
			"Follows up until it's resolved and logs the case.",
		],
		followUps: [
			"What if policy doesn't allow a refund?",
			"What if the customer threatens to post about it on social media?",
		],
	},
	"cs-tidak-tahu": {
		text: "A customer asks something you don't know the answer to. What do you do?",
		why: "Tests honesty. A wrong guess does more harm than 'let me check'.",
		rubric: [
			"Says honestly that you need to confirm, instead of guessing.",
			"Finds the answer from the right source: guides, your manager, a colleague who knows.",
			"Gives an estimate of when the customer will hear back.",
			"Actually gets back to them, then notes the answer for next time.",
		],
		followUps: ["What if nobody knows the answer?", "How do you keep a customer who won't wait?"],
	},
	"sales-meyakinkan": {
		text: "Tell me about a time you won over someone who said no at first.",
		why: "Tests how you uncover needs and handle objections, not just how smoothly you talk.",
		rubric: [
			"Finds out why they said no first.",
			"Answers objections with facts or examples, not pressure.",
			"Doesn't oversell the product or promise what can't be delivered.",
			"Has a clear result, and the relationship stays good even if they didn't buy.",
		],
		followUps: ["Have you failed to win someone over? What did you learn?", "When do you stop pursuing a prospect?"],
	},
	"sales-target": {
		text: "Halfway through the month you've reached only a third of your target. What do you do?",
		why: "Tests whether you read your own numbers and act early instead of waiting for month-end.",
		rubric: [
			"Breaks down the cause: too few prospects, or too many who don't buy.",
			"Makes a concrete daily plan for the rest of the month.",
			"Learns from colleagues with strong results or asks for coaching.",
			"Reports honestly to the manager before month-end.",
		],
		followUps: ["What if the target felt unrealistic from the start?", "Have you ever missed a target? What happened?"],
	},
	"backend-sql-nosql": {
		text: "Explain the difference between SQL and NoSQL, and when you'd choose each.",
		why: "Tests your understanding of data models and trade-offs, not memorised database names.",
		rubric: [
			"Explains the difference in data model and consistency, not just 'tables vs documents'.",
			"Gives real examples: financial transactions versus content whose shape keeps changing.",
			"Acknowledges that scale isn't the only reason to choose NoSQL.",
			"Can explain the operational consequences (migrations, queries, cost).",
		],
		followUps: [
			"What if the data needs relations but the volume is large?",
			"What's hardest when migrating between models?",
		],
	},
	"backend-desain-api": {
		text: "How would you design one API used by both a mobile app and the web app?",
		why: "Tests design decisions around different clients, versions, and network failure.",
		rubric: [
			"Keeps a stable contract: versioning, error format, consistent naming.",
			"Covers pagination, filters, and field selection for different clients.",
			"Separates authentication and authorisation from business logic.",
			"Plans changes that don't break old clients (deprecation, versioning).",
		],
		followUps: [
			"How do you handle clients still on an old version?",
			"Where do you put logic that differs between mobile and web?",
		],
	},
	"backend-url": {
		text: "What happens from the moment you type a URL until the page appears?",
		why: "Tests your understanding of the request chain and whether you can choose the right depth for the role.",
		rubric: [
			"Gives the order: DNS, connection, TLS, HTTP request, server, response, render.",
			"Names where each stage can fail or slow down.",
			"Doesn't stop at 'the browser sends a request'; explains the server and caches.",
			"Goes deeper on the part relevant to the role (e.g. caching, load balancing).",
		],
		followUps: ["Where does caching matter most?", "What changes if the site uses a CDN?"],
	},
	"backend-pembayaran": {
		text: "How do you handle a payment that fails midway through the process?",
		why: "Tests idempotency, status consistency, and reconciliation with a third party.",
		rubric: [
			"Keeps transaction status explicit; nothing is ever 'half done'.",
			"Makes retries safe with an idempotency key.",
			"Reconciles with the payment provider instead of trusting callbacks alone.",
			"Gives the user a clear status and never charges twice.",
		],
		followUps: ["How do you handle a callback that arrives twice?", "What if the provider is down during checkout?"],
	},
	"frontend-ssr-csr": {
		text: "Explain SSR, SSG, and CSR, and when you'd choose each.",
		why: "Tests how you weigh SEO, load time, and complexity, not short definitions.",
		rubric: [
			"Explains where the HTML is built and what that means for first paint and SEO.",
			"Uses real cases: a marketing page versus a dashboard that needs user data.",
			"Understands the costs: servers, caching, and hydration.",
			"Doesn't claim one approach is always better.",
		],
		followUps: [
			"Which page in your last project did you render on the server, and why?",
			"What usually goes wrong during hydration?",
		],
	},
	"frontend-performa": {
		text: "How do you keep a page fast as components and data keep growing?",
		why: "Tests whether you measure before optimising and understand the cost of JavaScript.",
		rubric: [
			"Measures first: Lighthouse, Web Vitals, or a profiler, not a guess.",
			"Names real strategies: code splitting, lazy loading, targeted memoisation, data caching.",
			"Separates bundle-size problems from rendering problems.",
			"Sets a performance budget and monitors it after release.",
		],
		followUps: ["Which metrics do you watch after release?", "When does memoisation make things worse?"],
	},
	"frontend-state": {
		text: "How do you manage state in a fairly large React app?",
		why: "Tests whether you can separate local state, server state, and global state without piling on libraries.",
		rubric: [
			"Separates server state (query cache) from local UI state.",
			"Explains when global state is truly necessary.",
			"Avoids duplicate sources of truth.",
			"Names the consequences: re-renders, debugging, and team onboarding.",
		],
		followUps: [
			"When do you choose Context over a state library?",
			"How do you avoid prop drilling without making everything global?",
		],
	},
	"frontend-layout": {
		text: "A layout breaks at only one screen size. How do you find and fix it?",
		why: "Tests a systematic debugging process and the habit of preventing regressions.",
		rubric: [
			"Reproduces it first with a clear viewport and device.",
			"Uses DevTools to find the element and CSS rule responsible.",
			"Fixes the root cause instead of adding random overrides.",
			"Adds a regression check after the fix.",
		],
		followUps: [
			"How do you test breakpoints without a physical device?",
			"What if the bug only appears in one browser?",
		],
	},
	"data-validasi": {
		text: "How do you make sure the numbers in an analysis can be trusted?",
		why: "Tests care with metric definitions, data quality, and conclusion bias.",
		rubric: [
			"States the data source and metric definition explicitly.",
			"Runs sanity checks against a reference number or the raw data.",
			"Names possible bias: sampling, missing data, incomparable periods.",
			"Separates correlation from causation.",
		],
		followUps: ["How do you handle missing data?", "When do you run an experiment instead of historical analysis?"],
	},
	"data-indeks": {
		text: "Explain how a database index works and when an index makes things slower.",
		why: "Tests understanding of data structures and write cost, not just 'add an index to make it fast'.",
		rubric: [
			"Explains an index as an ordered structure that speeds up certain lookups.",
			"Names the costs: storage and write/update time.",
			"Knows an index is unused when the query doesn't match or selectivity is low.",
			"Can read an execution plan to confirm the index is used.",
		],
		followUps: ["How do you choose column order in a composite index?", "When is a partial index the better choice?"],
	},
	"data-anomali": {
		text: "A dashboard number drops 30% overnight. How do you investigate?",
		why: "Tests your order of investigation: data pipeline, definitions, then the business reality.",
		rubric: [
			"Checks the pipeline and data freshness before concluding the business is broken.",
			"Compares with another source and smaller segments.",
			"Separates a real drop from a definition or tracking change.",
			"Communicates findings with an honest level of confidence.",
		],
		followUps: ["If the data is correct, what next?", "How do you stop the same panic from repeating?"],
	},
	"qa-otomatis-manual": {
		text: "How do you decide what to test automatically and what to test manually?",
		why: "Tests risk-based prioritisation and cost awareness, not a chase for 100% coverage.",
		rubric: [
			"Prioritises critical flows and regressions that are expensive to miss.",
			"Weighs change frequency and the maintenance cost of tests.",
			"Explains when manual exploration is worth more (UX, odd cases).",
			"Defines when a test should be deleted or rewritten.",
		],
		followUps: ["Which tests have given you the most value?", "How do you handle flaky tests?"],
	},
	"qa-login": {
		text: "List the test scenarios for a login feature.",
		why: "Tests completeness of thought: happy path, invalid input, security, and accessibility.",
		rubric: [
			"Happy path: correct credentials, session created, correct redirect.",
			"Negative cases: wrong password, no account, empty input, repeated attempts.",
			"Security: rate limits, error messages that don't leak accounts, session expiry.",
			"Accessibility and experience: focus, labels, readable error messages.",
		],
		followUps: ["How do you test 'forgot password'?", "What do you check after a successful login?"],
	},
	"qa-produksi": {
		text: "A bug is found in production. What's your first step?",
		why: "Tests calmness, mitigation priority, and the habit of learning from incidents.",
		rubric: [
			"Assesses impact and scope before fixing.",
			"Mitigates quickly (rollback, feature flag) before finding the root cause.",
			"Reproduces and records evidence, then fixes with a test that prevents recurrence.",
			"Writes a blameless postmortem.",
		],
		followUps: ["When do you choose rollback over a hotfix?", "Who do you tell first?"],
	},
	"karier-gaji": {
		text: "What are your salary expectations?",
		why: "Tests market research and whether you can explain a number with reasons, not guess.",
		rubric: [
			"Gives a range based on market research and the role level.",
			"Explains total compensation: base, allowances, bonus, equity.",
			"Stays open to discussion without reflexively lowering the number.",
			"Asks for the range the company has budgeted when possible.",
		],
		followUps: ["What if the offer is below your range?", "Which components besides salary matter to you?"],
	},
	"karier-dua-tawaran": {
		text: "You have two job offers. How do you decide?",
		why: "Tests career priorities and whether you can judge a job holistically, not only by the number.",
		rubric: [
			"Sets criteria before comparing: learning, manager, stability, compensation.",
			"Judges team quality through questions during interviews, not assumptions.",
			"Considers risks: probation, workload, promotion path.",
			"Explains the decision with consistent reasons.",
		],
		followUps: ["What won't you sacrifice?", "How do you verify the company's claims before accepting?"],
	},
	"karier-rencana": {
		text: "What's your plan for the next two to three years?",
		why: "Looks for a realistic direction and whether this role makes sense for that goal.",
		rubric: [
			"Shows a clear direction without being rigid.",
			"Connects the plan to the role you're applying for.",
			"Names skills you want to deepen and how you'll do it.",
			"Doesn't answer 'become a manager' without a reason.",
		],
		followUps: [
			"If this role can't provide that path, what will you do?",
			"Who do you admire professionally, and why?",
		],
	},
};

export const BANK_CATEGORY_EN: Record<BankCategory, string> = {
	"Umum & perilaku": "General & behavioural",
	"Fresh graduate & magang": "New graduates & internships",
	"Administrasi & operasional": "Admin & operations",
	"Sales & layanan pelanggan": "Sales & customer service",
	Backend: "Backend",
	Frontend: "Frontend",
	Data: "Data",
	"QA & testing": "QA & testing",
	"Negosiasi & karier": "Negotiation & career",
};

export const BANK_LEVEL_EN: Record<BankLevel, string> = {
	Dasar: "Basic",
	Menengah: "Intermediate",
	Lanjut: "Advanced",
};
