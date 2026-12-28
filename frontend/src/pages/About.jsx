import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BookOpenCheck, ExternalLink, GraduationCap, Info, LogIn, ShieldCheck, UserRound } from 'lucide-react';
import { COLLEGE_PHOTOS } from '@/data/collegePhotos.js';

const ROLES = [
  {
    name: 'Admin', icon: ShieldCheck,
    features: ['Manage students, teachers, departments, courses and semesters', 'Assign teachers and enrol students', 'Publish results and approve corrections', 'See reports, download CSV files and check the audit log'],
  },
  {
    name: 'Teacher', icon: BookOpenCheck,
    features: ['See only the courses they teach', 'Mark and correct attendance', 'Create exams and enter marks', 'Post announcements to their own courses'],
  },
  {
    name: 'Student', icon: UserRound,
    features: ['See their own courses and attendance', 'Check upcoming exams', 'View published results and grades', 'Read announcements and notifications'],
  },
];

const TECH = [
  ['Frontend', 'React, Vite, Tailwind CSS, React Router, Recharts'],
  ['Backend', 'Node.js, Express, Mongoose, JWT, Zod'],
  ['Database', 'MongoDB'],
  ['Testing', 'Vitest, Supertest, React Testing Library, GitHub Actions'],
];

const LINKS = [
  ['GitHub repository', 'https://github.com/sayakpari/smart-campus'],
  ['My portfolio', 'https://sayakpari.github.io/Potfolio/'],
];

function External({ href, className = 'text-primary-700 underline hover:text-primary-900', children }) {
  return <a href={href} target="_blank" rel="noreferrer" className={className}>{children}</a>;
}

function PhotoCredit({ photo }) {
  return (
    <figcaption className="px-4 py-3 text-sm text-slate-700">
      <p className="font-medium">{photo.caption}</p>
      <p className="mt-1 text-xs leading-5 text-slate-500">
        &ldquo;{photo.title}&rdquo; by {photo.author}, <External href={photo.source}>Wikimedia Commons</External>,{' '}
        <External href={photo.licence.url}>{photo.licence.name}</External>. Changes: {photo.changes}.
      </p>
    </figcaption>
  );
}

/** Public page about the project and the college that inspired it. */
export default function About() {
  const [hero, ...gallery] = COLLEGE_PHOTOS;
  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <div className="min-h-screen">
      <header className="bg-primary-950 text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-3">
            <span className="rounded-lg bg-primary-700 p-1.5"><GraduationCap className="h-5 w-5" aria-hidden /></span>
            <span className="font-semibold">Smart Campus</span>
          </Link>
          <Link to="/login" className="btn-secondary btn-sm"><LogIn className="h-4 w-4" aria-hidden /> Sign in</Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-10 px-4 py-6 sm:px-6 sm:py-8">
        <div className="space-y-4">
          <p role="note" className="flex gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>This is a personal student project. It is not an official website of Netaji Subhash Engineering College.</span>
          </p>

          <figure className="card overflow-hidden">
            <div className="relative">
              <img src={hero.src} alt={hero.alt} width={hero.width} height={hero.height} fetchPriority="high" className="h-80 w-full object-cover object-left sm:h-[28rem]" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-primary-950 via-primary-950/80 to-transparent px-4 pb-5 pt-24 text-white sm:px-8 sm:pb-8">
                <h1 className="text-3xl font-semibold sm:text-4xl">Inspired by my college</h1>
                <p className="mt-2 text-lg">Netaji Subhash Engineering College, Kolkata</p>
                <p className="mt-1 text-sm text-primary-100">Built by Sayak Pari, B.Tech CSBS, 2021-2025</p>
              </div>
            </div>
            <PhotoCredit photo={hero} />
          </figure>
        </div>

        <section aria-labelledby="features">
          <h2 id="features" className="text-xl font-semibold text-slate-900">What Smart Campus does</h2>
          <p className="mt-1 text-sm text-slate-600">A web app for running a college, with a separate area for each role. All people and records in the demo are fictional.</p>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {ROLES.map(({ name, icon: Icon, features }) => (
              <div key={name} className="card p-5">
                <h3 className="flex items-center gap-2 font-semibold text-slate-900"><Icon className="h-5 w-5 text-primary-700" aria-hidden /> {name}</h3>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-600">{features.map((f) => <li key={f}>{f}</li>)}</ul>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="tech">
          <h2 id="tech" className="text-xl font-semibold text-slate-900">Tech stack</h2>
          <dl className="card mt-4 divide-y divide-slate-100 text-sm">
            {TECH.map(([label, value]) => (
              <div key={label} className="gap-4 px-5 py-3 sm:flex">
                <dt className="w-32 shrink-0 font-medium text-slate-900">{label}</dt>
                <dd className="text-slate-600">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex flex-wrap gap-3">
            {LINKS.map(([label, href]) => <External key={href} href={href} className="btn-primary"><ExternalLink className="h-4 w-4" aria-hidden /> {label}</External>)}
          </div>
        </section>

        <section aria-labelledby="photos">
          <h2 id="photos" className="text-xl font-semibold text-slate-900">Campus photos</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {gallery.map((photo) => (
              <figure key={photo.src} className="card overflow-hidden">
                <img src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" />
                <PhotoCredit photo={photo} />
              </figure>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
