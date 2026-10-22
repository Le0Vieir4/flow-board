import Link from "next/link";
import { Icons } from "@flow/ui/icons";

export type LandingViewKey = "features" | "docs" | "changelog";

type IconName = keyof typeof Icons;

const features: { icon: IconName; title: string; description: string }[] = [
  {
    icon: "UsersIcon",
    title: "Real-time collaboration",
    description: "Board updates, comments, and presence appear the moment they happen.",
  },
  {
    icon: "BoardIcon",
    title: "Kanban that stays clear",
    description: "Columns, cards, and priorities keep every task readable at a glance.",
  },
  {
    icon: "BellIcon",
    title: "Smart notifications",
    description: "Only the updates that involve you, delivered without the noise.",
  },
  {
    icon: "GridIcon",
    title: "Unlimited boards",
    description: "One workspace for every product, client, or side project.",
  },
  {
    icon: "ChecklistIcon",
    title: "Checklists in context",
    description: "Break work down and watch progress update as the team ships.",
  },
  {
    icon: "ClockIcon",
    title: "Activity timeline",
    description: "See who moved what, and when, without asking in chat.",
  },
];

const quickStart: { title: string; description: string }[] = [
  {
    title: "Create your account",
    description: "Sign up with email, Google, or GitHub — no credit card required.",
  },
  {
    title: "Build your first board",
    description: "Add columns for your workflow, then drop tasks into the right stage.",
  },
  {
    title: "Invite your team",
    description: "Share the board and collaborate live. Every change syncs instantly.",
  },
];

const guides: { icon: IconName; title: string; description: string }[] = [
  { icon: "BoardIcon", title: "Boards & columns", description: "Shape a workflow that matches how your team works." },
  { icon: "ChecklistIcon", title: "Tasks & checklists", description: "Capture details, assign owners, and track progress." },
  { icon: "UsersIcon", title: "Collaboration", description: "Work simultaneously with presence and live updates." },
  { icon: "BellIcon", title: "Notifications", description: "Stay on top of mentions, moves, and comments." },
  { icon: "CalendarIcon", title: "List & calendar views", description: "Switch perspectives without losing context." },
  { icon: "LockIcon", title: "Account & security", description: "Manage your profile, password, and verification." },
];

const releases: { version: string; title: string; description: string; latest?: boolean }[] = [
  {
    version: "v0.4",
    title: "Public boards, list & calendar views",
    description:
      "Share boards with a read-only link and switch between kanban, list, and calendar perspectives.",
    latest: true,
  },
  {
    version: "v0.3",
    title: "Email verification & password reset",
    description:
      "Verify your email, recover a forgotten password, and change your password from settings.",
  },
  {
    version: "v0.2",
    title: "Comments & checklists",
    description:
      "Discuss work directly on tasks and track checklist progress without leaving the board.",
  },
  {
    version: "v0.1",
    title: "Real-time collaboration",
    description:
      "Task moves, presence, and notifications sync across every open board over WebSocket.",
  },
];

function ViewHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <>
      <span className="inline-flex items-center gap-2 text-[12px] tracking-[0.12em] uppercase text-muted-foreground font-semibold">
        <span className="w-[6px] h-[6px] rounded-full bg-primary" aria-hidden="true" />
        {eyebrow}
      </span>
      <h1 className="mt-4 text-[40px] leading-[1.1] font-extrabold tracking-tight text-white max-w-[720px] max-lg:text-[32px]">
        {title}
      </h1>
      <p className="mt-4 text-[15.5px] leading-[1.65] text-muted max-w-[620px]">{description}</p>
    </>
  );
}

function SignupCta() {
  return (
    <div className="mt-12 flex items-center justify-between gap-6 rounded-[14px] border border-line bg-panel-2 p-6 max-sm:flex-col max-sm:items-start">
      <div>
        <h2 className="text-[16px] font-semibold text-white">Put your first board together today.</h2>
        <p className="mt-1 text-[13px] leading-[1.5] text-muted-foreground">
          Free for teams up to 10 · No credit card required
        </p>
      </div>
      <Link
        href="/register"
        className="inline-flex flex-shrink-0 items-center gap-2 font-semibold text-[14px] px-5 py-[11px] rounded-[10px] bg-gradient-to-br from-[#5b76ff] to-[#3f56e8] text-white shadow-[0_6px_20px_rgba(63,90,255,0.35)] hover:-translate-y-px hover:shadow-[0_8px_24px_rgba(63,90,255,0.5)] transition-all duration-150"
      >
        Start for free
        <Icons.ArrowRightIcon size={15} />
      </Link>
    </div>
  );
}

function FeaturesView() {
  return (
    <section className="animate-toast-in py-[60px] pb-20 max-lg:py-10">
      <div className="max-w-[980px] mx-auto">
        <ViewHeader
          eyebrow="Features"
          title="Everything your team needs to ship faster."
          description="FlowBoard keeps planning, collaboration, and progress in one focused place — so work moves forward instead of getting lost in tabs."
        />

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon, title, description }) => {
            const Icon = Icons[icon];
            return (
              <div
                key={title}
                className="rounded-[14px] border border-line bg-panel-2 p-5 transition-colors duration-150 hover:border-white/[0.16] hover:bg-panel"
              >
                <div className="w-9 h-9 rounded-[9px] bg-white/[0.04] border border-line flex items-center justify-center text-[#9fb0ff]">
                  <Icon size={17} />
                </div>
                <h2 className="mt-4 text-[15px] font-semibold text-foreground">{title}</h2>
                <p className="mt-2 text-[13px] leading-[1.55] text-muted-foreground">{description}</p>
              </div>
            );
          })}
        </div>

        <SignupCta />
      </div>
    </section>
  );
}

function DocsView() {
  return (
    <section className="animate-toast-in py-[60px] pb-20 max-lg:py-10">
      <div className="max-w-[980px] mx-auto">
        <ViewHeader
          eyebrow="Docs"
          title="Get your first board moving in minutes."
          description="A short guide to the essentials. Start with quick start, then explore the features your team will use every day."
        />

        <div className="mt-12 grid items-start gap-4 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="rounded-[14px] border border-line bg-panel-2 p-6">
            <h2 className="text-[16px] font-semibold text-white">Quick start</h2>
            <ol className="mt-6 space-y-5">
              {quickStart.map((step, index) => (
                <li key={step.title} className="flex gap-4">
                  <span className="flex items-center justify-center flex-shrink-0 w-7 h-7 rounded-full bg-white/[0.04] border border-line text-[12px] font-semibold text-[#9fb0ff]">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="text-[14px] font-semibold text-foreground">{step.title}</h3>
                    <p className="mt-1 text-[13px] leading-[1.55] text-muted-foreground">{step.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-[14px] border border-line bg-panel-2 p-6">
            <h2 className="text-[16px] font-semibold text-white">Guides</h2>
            <div className="mt-4 divide-y divide-line-soft">
              {guides.map(({ icon, title, description }) => {
                const Icon = Icons[icon];
                return (
                  <div key={title} className="flex gap-3 py-4 first:pt-0 last:pb-0">
                    <div className="w-8 h-8 rounded-[8px] bg-white/[0.04] border border-line flex flex-shrink-0 items-center justify-center text-[#9fb0ff]">
                      <Icon size={15} />
                    </div>
                    <div>
                      <h3 className="text-[13.5px] font-semibold text-foreground">{title}</h3>
                      <p className="mt-1 text-[12.5px] leading-[1.5] text-muted-foreground">{description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <SignupCta />
      </div>
    </section>
  );
}

function ChangelogView() {
  return (
    <section className="animate-toast-in py-[60px] pb-20 max-lg:py-10">
      <div className="max-w-[980px] mx-auto">
        <ViewHeader
          eyebrow="Changelog"
          title="What's new in FlowBoard."
          description="Product updates, shipped improvements, and the details behind them. Here is how FlowBoard has evolved so far."
        />

        <ol className="mt-12 border-l border-line pl-6 space-y-6">
          {releases.map((release) => (
            <li key={release.version} className="relative">
              <span
                className="absolute -left-[31px] top-6 w-[11px] h-[11px] rounded-full border-2 border-bg bg-primary"
                aria-hidden="true"
              />
              <div className="rounded-[14px] border border-line bg-panel-2 p-5">
                <div className="flex items-center gap-3">
                  <span className="text-[11.5px] font-semibold text-[#9fb0ff]">{release.version}</span>
                  {release.latest && (
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-white bg-primary rounded-[6px] px-2 py-[2px]">
                      Latest
                    </span>
                  )}
                </div>
                <h2 className="mt-2 text-[15px] font-semibold text-foreground">{release.title}</h2>
                <p className="mt-2 text-[13px] leading-[1.55] text-muted-foreground">{release.description}</p>
              </div>
            </li>
          ))}
        </ol>

        <SignupCta />
      </div>
    </section>
  );
}

export function LandingView({ view }: { view: LandingViewKey }) {
  if (view === "features") return <FeaturesView />;
  if (view === "docs") return <DocsView />;
  return <ChangelogView />;
}
