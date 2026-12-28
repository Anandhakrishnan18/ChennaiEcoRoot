import { MapPin, Construction } from "lucide-react";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-emerald-50/60 via-slate-50 to-white px-6 py-16">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-800">
          <MapPin className="h-3.5 w-3.5" />
          <span>Chennai, Tamil Nadu</span>
        </div>

        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Chennai Eco Roots
        </h1>

        <p className="mt-3 text-base leading-relaxed text-slate-600 sm:text-lg">
          Intelligent Travel and Route Planning for Chennai.
        </p>

        <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50/70 p-5">
          <div className="flex items-start gap-3">
            <Construction className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Application Under Development
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                The project foundation is initialized. Route discovery, Chennai
                MTC bus transfers, traffic monitoring, and local shortcut
                features will be added in upcoming releases.
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
